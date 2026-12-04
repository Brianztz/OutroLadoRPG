const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { webcrypto } = require('node:crypto');

const root = path.join(__dirname, '..');
const sessionUrl = 'data:text/javascript;base64,' +
  fs.readFileSync(path.join(root, 'src/session-api.js')).toString('base64');
const storageSource = fs.readFileSync(path.join(root, 'src/storage-api.js'), 'utf8')
  .replace("from './session-api.js'", "from '" + sessionUrl + "'");
const moduleUrl = 'data:text/javascript;base64,' +
  Buffer.from(storageSource).toString('base64');
const load = () => import(moduleUrl);
const MASTER = 'M'.repeat(48);
const env = { MASTER_DATA_TOKEN: MASTER };

function context() {
  const records = new Map();
  const storage = {
    get: async key => records.get(key),
    put: async (key, value) => { records.set(key, value); },
    delete: async key => { records.delete(key); },
    transaction: async fn => fn(storage)
  };
  return { storage, records };
}
function request(method, kind, bearer = MASTER, body, code = 'HERO', edition = 'temporada') {
  return new Request('https://example.test/api/storage?mesa=T2_ROOM&kind=' + kind +
    '&codigo=' + code + '&edicao=' + edition, {
    method, headers: bearer ? { Authorization: 'Bearer ' + bearer } : {},
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}
function character(name = 'Herói') {
  const sheetJson = JSON.stringify({
    version: 1, state: { name, attrs: {}, skills: {},
      inventory: { items: [], equipped: { weapon: null, armor: null } },
      clues: [] }
  });
  return { sheetJson, sheetHash: 'old-hash', characterName: name };
}
async function ready() {
  globalThis.crypto = globalThis.crypto || webcrypto;
  const { handleStorageRequest } = await load();
  const ctx = context();
  await ctx.storage.put('sheet:temporada:HERO:owner-sha256', 'registered');
  return { ctx, handle: (method, kind, bearer, data, code, edition) =>
    handleStorageRequest(request(method, kind, bearer, data, code, edition), ctx, env) };
}

test('somente mestre pode registrar entregas, e apenas para personagens da mesa', async () => {
  const { handle } = await ready();
  let res = await handle('POST', 'grant', 'N'.repeat(48), {
    codes: ['HERO'], type: 'item', payload: { n: 'Lanterna', type: 'comum' }
  });
  assert.equal(res.status, 403);
  res = await handle('POST', 'grant', MASTER, {
    codes: ['OTHER'], type: 'item', payload: { n: 'Lanterna' }
  });
  assert.equal(res.status, 404);
  assert.deepEqual((await res.json()).codes, ['OTHER']);
  res = await handle('POST', 'grant', MASTER, {
    codes: ['HERO'], type: 'item', payload: { n: 'Lanterna' }
  }, 'HERO', 'classic');
  assert.equal(res.status, 400);
});

test('arma enviada offline entra direto na ficha, sobrevive a salvamento desatualizado e não duplica', async () => {
  const { ctx, handle } = await ready();
  const old = character();
  assert.equal((await handle('PUT', 'character', MASTER, old)).status, 200);
  const gift = { codes: ['HERO'], deliveryId: 'gift-unique-001', type: 'item',
    payload: { n: 'Pistola', type: 'arma', w: 1, atk: 2, dmg: '3d8',
      crit: '20/x2', skill: 'PRECISÃO', ammo: 'Curta', capacity: 10, range: 'Curto' } };
  let res = await handle('POST', 'grant', MASTER, gift);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).count, 1);
  // Um segundo clique/reenvio com o mesmo ID não duplica a entrega.
  res = await handle('POST', 'grant', MASTER, gift);
  assert.equal(res.status, 200);
  assert.equal((await ctx.storage.get('sheet:temporada:HERO:master-grant-ids')).length, 1);
  res = await handle('GET', 'character', MASTER);
  let snapshot = JSON.parse((await res.json()).data.sheetJson);
  assert.equal(snapshot.state.inventory.items.length, 1);
  assert.equal(snapshot.state.inventory.items[0].type, 'weapon');
  assert.match(snapshot.state.inventory.items[0].description, /Dano: 3d8/);
  assert.match(snapshot.state.inventory.items[0].description, /Ataques: 2/);
  assert.deepEqual(snapshot.state.masterGrantIds, ['gift-unique-001']);
  // O jogador ainda tinha uma cópia anterior aberta e a salvou depois.
  assert.equal((await handle('PUT', 'character', MASTER, old)).status, 200);
  res = await handle('GET', 'character', MASTER);
  snapshot = JSON.parse((await res.json()).data.sheetJson);
  assert.equal(snapshot.state.inventory.items.length, 1);
});

test('pistas, incluindo livros e áudio, ficam salvas sem exigir websocket ativo', async () => {
  const { handle } = await ready();
  const gift = { codes: ['HERO'], deliveryId: 'clue-unique-001', type: 'clue',
    payload: { title: 'Gravação', desc: 'Áudio encontrado', type: 'audio',
      audioSrc: '/assets/gravação.mp3', img: '/assets/gravador.png' } };
  assert.equal((await handle('POST', 'grant', MASTER, gift)).status, 200);
  // O personagem ainda nem tinha criado a ficha: o presente fica na fila.
  assert.equal((await handle('GET', 'character', MASTER)).status, 404);
  assert.equal((await handle('PUT', 'character', MASTER, character())).status, 200);
  let res = await handle('GET', 'character', MASTER);
  let sheet = JSON.parse((await res.json()).data.sheetJson);
  assert.equal(sheet.state.clues.length, 1);
  assert.equal(sheet.state.clues[0].type, 'audio');
  assert.equal(sheet.state.clues[0].audioSrc, '/assets/gravação.mp3');
  assert.equal(sheet.state.clues[0].text, 'Áudio encontrado');
  assert.equal((await handle('POST', 'grant', MASTER, {
    codes: ['HERO'], deliveryId: 'clue-book-002', type: 'clue',
    payload: { title: 'Diário', type: 'book', img: '/capa.png',
      pages: [{ img: '/p1.png' }, { img: '/p2.png' }] }
  })).status, 200);
  res = await handle('GET', 'character', MASTER);
  sheet = JSON.parse((await res.json()).data.sheetJson);
  assert.equal(sheet.state.clues.length, 2);
  assert.deepEqual(sheet.state.clues[1].pages, ['/p1.png', '/p2.png']);
});

test('conteúdo removido pelo jogador não volta após a remoção ser salva', async () => {
  const { handle } = await ready();
  await handle('PUT', 'character', MASTER, character());
  await handle('POST', 'grant', MASTER, {
    codes: ['HERO'], deliveryId: 'gift-removable-01', type: 'item',
    payload: { n: 'Mapa', type: 'comum', w: 1 }
  });
  const received = await handle('GET', 'character', MASTER);
  const payload = (await received.json()).data;
  const sheet = JSON.parse(payload.sheetJson);
  assert.equal(sheet.state.inventory.items.length, 1);
  sheet.state.inventory.items = [];
  payload.sheetJson = JSON.stringify(sheet);
  assert.equal((await handle('PUT', 'character', MASTER, payload)).status, 200);
  const after = await handle('GET', 'character', MASTER);
  assert.equal(JSON.parse((await after.json()).data.sheetJson).state.inventory.items.length, 0);
});

test('escudo oculta o cabeçalho online e o histórico, mas mantém os cartões e seleciona offline', () => {
  const html = fs.readFileSync(path.join(root, 'public/mestre-temporada.html'), 'utf8');
  const native = fs.readFileSync(path.join(root, 'public/firebase-client.js'), 'utf8');
  const sync = fs.readFileSync(path.join(root, 'public/temporada/sync.js'), 'utf8');
  assert(!html.includes('Jogadores conectados automaticamente'));
  assert(!html.includes('ÚLTIMAS ROLAGENS'));
  assert(!html.includes('id="player-rolls-list"'));
  assert(html.includes('id="players-board"'));
  assert(html.includes('for (const saved of savedPlayerSheets)'));
  assert(html.includes('await sendClueToPlayers('));
  assert(html.includes('await sendCatalogEntryToPlayers('));
  assert(html.includes('OLNative.grantCharacterContent('));
  assert(native.includes("query(table, 'grant', 'temporada')"));
  assert(sync.includes('mergeOfflineMasterDeliveries('));
});

test('importação de outro personagem não reenvia equipamentos e pistas anteriores', async () => {
  const { ctx, handle } = await ready();
  assert.equal((await handle('PUT', 'character', MASTER, character('Antigo'))).status, 200);
  const oldItem = { codes: ['HERO'], deliveryId: 'present-old-001', type: 'item',
    payload: { n: 'Lanterna anterior', type: 'comum' } };
  const oldClue = { codes: ['HERO'], deliveryId: 'clue-old-0001', type: 'clue',
    payload: { title: 'Pista anterior', type: 'object' } };
  assert.equal((await handle('POST', 'grant', MASTER, oldItem)).status, 200);
  assert.equal((await handle('POST', 'grant', MASTER, oldClue)).status, 200);
  let response = await handle('GET', 'character', MASTER);
  let saved = JSON.parse((await response.json()).data.sheetJson);
  assert.deepEqual(saved.state.inventory.items.map(item => item.name), ['Lanterna anterior']);
  assert.deepEqual(saved.state.clues.map(clue => clue.title), ['Pista anterior']);

  // Uma nova ficha importada usa o mesmo código do jogador, mas outra geração.
  const imported = character('Novo personagem');
  const importedState = JSON.parse(imported.sheetJson);
  importedState.state.masterGrantScope = 'new-character-0001';
  imported.sheetJson = JSON.stringify(importedState);
  assert.equal((await handle('PUT', 'character', MASTER, imported)).status, 200);
  response = await handle('GET', 'character', MASTER);
  saved = JSON.parse((await response.json()).data.sheetJson);
  assert.equal(saved.state.name, 'Novo personagem');
  assert.deepEqual(saved.state.inventory.items, []);
  assert.deepEqual(saved.state.clues, []);
  assert.equal(await ctx.storage.get('sheet:temporada:HERO:active-master-grant-scope'),
    'new-character-0001');

  const newItem = { codes: ['HERO'], deliveryId: 'present-new-001', type: 'item',
    payload: { n: 'Kit enviado ao novo personagem', type: 'comum' } };
  assert.equal((await handle('POST', 'grant', MASTER, newItem)).status, 200);
  assert.equal((await handle('POST', 'grant', MASTER, newItem)).status, 200);
  assert.deepEqual(await ctx.storage.get(
    'sheet:temporada:HERO:master-grant-ids:new-character-0001'), ['present-new-001']);
  response = await handle('GET', 'character', MASTER);
  saved = JSON.parse((await response.json()).data.sheetJson);
  assert.deepEqual(saved.state.inventory.items.map(item => item.name),
    ['Kit enviado ao novo personagem']);
  assert.deepEqual(saved.state.masterGrantIds, ['present-new-001']);
  assert.deepEqual(saved.state.clues, []);

  // Um salvamento antigo da MESMA nova ficha deve continuar recebendo seu presente.
  assert.equal((await handle('PUT', 'character', MASTER, imported)).status, 200);
  response = await handle('GET', 'character', MASTER);
  saved = JSON.parse((await response.json()).data.sheetJson);
  assert.deepEqual(saved.state.inventory.items.map(item => item.name),
    ['Kit enviado ao novo personagem']);

  // Uma terceira ficha não deve herdar presentes nem da primeira nem da segunda.
  const next = character('Terceiro personagem');
  const third = JSON.parse(next.sheetJson);
  third.state.masterGrantScope = 'new-character-0002';
  next.sheetJson = JSON.stringify(third);
  assert.equal((await handle('PUT', 'character', MASTER, next)).status, 200);
  response = await handle('GET', 'character', MASTER);
  saved = JSON.parse((await response.json()).data.sheetJson);
  assert.deepEqual(saved.state.inventory.items, []);
  assert.deepEqual(saved.state.clues, []);
});

test('nova ficha pode receber o mesmo ID de entrega antiga quando o mestre enviar novamente', async () => {
  const { handle } = await ready();
  assert.equal((await handle('PUT', 'character', MASTER, character('Anterior'))).status, 200);
  const delivery = { codes: ['HERO'], deliveryId: 'reused-item-001', type: 'item',
    payload: { n: 'Primeiro pacote' } };
  assert.equal((await handle('POST', 'grant', MASTER, delivery)).status, 200);
  const imported = character('Novo');
  const importedState = JSON.parse(imported.sheetJson);
  importedState.state.masterGrantScope = 'new-character-0003';
  imported.sheetJson = JSON.stringify(importedState);
  assert.equal((await handle('PUT', 'character', MASTER, imported)).status, 200);
  assert.equal((await handle('POST', 'grant', MASTER, { ...delivery,
    payload: { n: 'Novo pacote' } })).status, 200);
  const response = await handle('GET', 'character', MASTER);
  const saved = JSON.parse((await response.json()).data.sheetJson);
  assert.deepEqual(saved.state.inventory.items.map(item => item.name), ['Novo pacote']);
});

test('importação troca a geração de entregas e impede a mesclagem offline da ficha anterior', () => {
  const sync = fs.readFileSync(path.join(root, 'public/temporada/sync.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'public/ficha-temporada.html'), 'utf8');
  assert(sync.includes('masterGrantScope:crypto.randomUUID()'));
  assert(sync.includes('if(scopeOf(from)!==scopeOf(to))return;'));
  assert.match(html, /src="\/temporada\/sync\.js\?v=[^"\s]+"/);
});

test('condições do mestre chegam à ficha uma vez e podem ser removidas', async () => {
  const {handle} = await ready();
  const original = character();
  await handle('PUT', 'character', MASTER, original);
  const grant = {codes:['HERO'], type:'condition', deliveryId:'condition-001',
    payload:{name:'Lento', scope:'turno', remaining:2}};
  assert.equal((await handle('POST','grant',MASTER,{...grant,payload:{...grant.payload,name:'Inválida'}})).status,400);
  assert.equal((await handle('POST','grant',MASTER,grant)).status,200);
  await handle('POST','grant',MASTER,{...grant,deliveryId:'condition-002'});
  const read = async () => JSON.parse((await (await handle('GET','character',MASTER)).json()).data.sheetJson);
  const snapshot = await read();
  assert.deepEqual(snapshot.state.exilioManagement.conditions,[{id:'master_condition_condition-001', ...grant.payload}]);
  snapshot.state.exilioManagement.conditions = [];
  await handle('PUT','character',MASTER,{...original,sheetJson:JSON.stringify(snapshot)});
  assert.deepEqual((await read()).state.exilioManagement.conditions,[]);
});
