const test = require('node:test');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const sessionUrl = 'data:text/javascript;base64,' + fs.readFileSync(
  path.join(__dirname, '../src/session-api.js')).toString('base64');
const moduleSource = fs.readFileSync(path.join(__dirname, '../src/storage-api.js'), 'utf8')
  .replace("from './session-api.js'", "from '" + sessionUrl + "'");
const moduleUrl = 'data:text/javascript;base64,' + Buffer.from(moduleSource).toString('base64');
const load = () => import(moduleUrl);

function fakeContext() {
  const values = new Map();
  return {
    storage: {
      get: async key => values.get(key),
      put: async (key, value) => { values.set(key, value); },
      delete: async key => { values.delete(key); }
    }
  };
}
function call(method, kind, bearer, body, extra = '') {
  return new Request('https://example.com/api/storage?mesa=MESA&kind=' + kind +
    '&codigo=HERO&edicao=temporada' + extra, {
    method,
    headers: bearer ? { Authorization: 'Bearer ' + bearer } : {},
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}
test('only master may provision player access; player can save and recover JSON', async () => {
  globalThis.crypto = globalThis.crypto || webcrypto;
  const { handleStorageRequest } = await load();
  const ctx = fakeContext(), env = { MASTER_DATA_TOKEN: 'M'.repeat(48) };
  let response = await handleStorageRequest(call('POST', 'player-access', ''), ctx, env);
  assert.equal(response.status, 403);

  response = await handleStorageRequest(call('POST', 'player-access', 'M'.repeat(48)), ctx, env);
  assert.equal(response.status, 200);
  const { playerKey } = await response.json();
  assert.equal(playerKey.length, 96);

  response = await handleStorageRequest(call('PUT', 'character', 'N'.repeat(48), { life: 7 }), ctx, env);
  assert.equal(response.status, 403);
  response = await handleStorageRequest(call('PUT', 'character', playerKey, { life: 7, bag: ['torch'] }), ctx, env);
  assert.equal(response.status, 200);
  response = await handleStorageRequest(call('GET', 'character', playerKey), ctx, env);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).data, { life: 7, bag: ['torch'] });

  response = await handleStorageRequest(call('POST', 'player-access', 'M'.repeat(48)), ctx, env);
  const rotated = (await response.json()).playerKey;
  assert.notEqual(rotated, playerKey);
  response = await handleStorageRequest(call('GET', 'character', playerKey), ctx, env);
  assert.equal(response.status, 403);
  response = await handleStorageRequest(call('GET', 'character', rotated), ctx, env);
  assert.equal(response.status, 200);
});
test('master clues require master secret', async () => {
  globalThis.crypto = globalThis.crypto || webcrypto;
  const { handleStorageRequest } = await load();
  const ctx = fakeContext(), env = { MASTER_DATA_TOKEN: 'M'.repeat(48) };
  let response = await handleStorageRequest(call('PUT', 'clues', 'N'.repeat(48), []), ctx, env);
  assert.equal(response.status, 403);
  response = await handleStorageRequest(call('PUT', 'clues', 'M'.repeat(48), [{ title: 'Clue' }]), ctx, env);
  assert.equal(response.status, 200);
  response = await handleStorageRequest(call('GET', 'clues', 'M'.repeat(48)), ctx, env);
  assert.deepEqual((await response.json()).data, [{ title: 'Clue' }]);
});

test('session login is HttpOnly, player session cannot access another sheet', async () => {
  globalThis.crypto = globalThis.crypto || webcrypto;
  const { handleSessionRequest } = await import(sessionUrl);
  const { handleStorageRequest } = await load();
  const ctx = fakeContext(), env = {
    MASTER_DATA_TOKEN:'M'.repeat(48),
    TABLE_ROOMS:{
      getByName(name){
        assert.equal(name,'SYSTEM_MASTER_PROFILE_V2');
        return {fetch:async req=>{
          const body=await req.json();
          const success=body.role==='master'&&body.username==='mestre'
            &&body.password==='M'.repeat(48);
          return Response.json(success?{ok:true}:{error:'invalid_credentials'},
            {status:success?200:401});
        }};
      }
    }
  };
  const login = async (role, key, code) => handleSessionRequest(
    new Request('https://example.com/api/session?mesa=MESA', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(role==='master'
        ? {role,username:'mestre',password:key,edition:'temporada'}
        : {role,key,code,edition:'temporada'})
    }), ctx, env);
  let res = await login('master', 'wrong');
  assert.equal(res.status, 401);
  res = await login('master', 'M'.repeat(48));
  assert.equal(res.status, 200);
  const cookie = res.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  const authCookie = cookie.split(';')[0];
  res = await handleStorageRequest(new Request('https://example.com/api/storage?mesa=MESA&kind=player-access&codigo=HERO', {
    method: 'POST', headers: { Cookie: authCookie }
  }), ctx, env);
  const key = (await res.json()).playerKey;
  res = await login('player', key, 'HERO');
  assert.equal(res.status, 200);
  const playerCookie = res.headers.get('set-cookie').split(';')[0];
  res = await handleStorageRequest(new Request('https://example.com/api/storage?mesa=MESA&kind=character&codigo=HERO', {
    method: 'PUT', headers: { Cookie: playerCookie },
    body: JSON.stringify({ hp: 10 })
  }), ctx, env);
  assert.equal(res.status, 200);
  res = await handleStorageRequest(new Request('https://example.com/api/storage?mesa=MESA&kind=character&codigo=OTHER', {
    method: 'GET', headers: { Cookie: playerCookie }
  }), ctx, env);
  assert.equal(res.status, 401);
  res = await handleStorageRequest(new Request('https://example.com/api/storage?mesa=MESA&kind=clues', {
    method: 'GET', headers: { Cookie: playerCookie }
  }), ctx, env);
  assert.equal(res.status, 403);
});

test('a delayed player save cannot undo a newer master edit of portrait or vitals', async () => {
  globalThis.crypto = globalThis.crypto || webcrypto;
  const { handleStorageRequest } = await load();
  const ctx = fakeContext(), env = { MASTER_DATA_TOKEN: 'M'.repeat(48) };
  const master = env.MASTER_DATA_TOKEN;
  const provision = await handleStorageRequest(call('POST', 'player-access', master), ctx, env);
  const { playerKey } = await provision.json();
  const save = (key, revision, life, sanity, image) => {
    const snap = {version:1,state:{resources:{life:{current:life},sanity:{current:sanity}}},portrait:{image},...(revision?{masterRevision:revision}:{})};
    return handleStorageRequest(call('PUT','character',key,{sheetJson:JSON.stringify(snap),sheetHash:'test'}),ctx,env);
  };
  assert.equal((await save(playerKey,0,20,10,'old')).status,200);
  assert.equal((await save(master,100,17,7,'new')).status,200);
  assert.equal((await save(playerKey,0,20,10,'old')).status,409);
  assert.equal((await save(playerKey,101,20,10,'old')).status,409);
  let read = await handleStorageRequest(call('GET','character',playerKey),ctx,env);
  let snap = JSON.parse((await read.json()).data.sheetJson);
  assert.equal(snap.masterRevision,100);
  assert.equal(snap.state.resources.life.current,17);
  assert.equal(snap.state.resources.sanity.current,7);
  assert.equal(snap.portrait.image,'new');
  assert.equal((await save(playerKey,100,16,7,'new')).status,200);
  assert.equal((await save(master,99,20,10,'old')).status,409);
  assert.equal((await save(master,102,18,8,'next')).status,200);
  assert.equal((await save(playerKey,100,16,7,'new')).status,409);
  read = await handleStorageRequest(call('GET','character',playerKey),ctx,env);
  snap = JSON.parse((await read.json()).data.sheetJson);
  assert.equal(snap.masterRevision,102);
  assert.equal(snap.portrait.image,'next');
});
