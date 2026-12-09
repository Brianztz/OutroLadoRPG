const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const load = file => fs.readFileSync(path.join(root, file), 'utf8');
const spaceSource = load('public/season-space.js');
const socketSource = load('public/realtime-client.js');
const adapterSource = load('public/season-socket-adapter.js');

function page(pathname) {
  const window = {location: new URL('https://example.test' + pathname)};
  const context = vm.createContext({window,URL,URLSearchParams,console,setTimeout,clearTimeout,Promise});
  vm.runInContext(spaceSource,context);
  return {window,context};
}

test('Vestigios maps each logical room to an isolated season-two namespace',()=>{
  const season = page('/mestre-temporada.html?mesa=AURORA');
  assert.equal(season.window.OLSeasonSpace.isSeasonPage(),true);
  assert.equal(season.window.OLSeasonSpace.tableId('AURORA'),'T2_AURORA');
  assert.equal(page('/ficha-temporada.html?mesa=AURORA').window.OLSeasonSpace.tableId('AURORA'),'T2_AURORA');
  assert.equal(page('/overlay.html?mesa=AURORA&temporada=2').window.OLSeasonSpace.tableId('AURORA'),'T2_AURORA');
  assert.equal(page('/overlay.html?mesa=AURORA').window.OLSeasonSpace.tableId('AURORA'),'T2_AURORA');
  assert.equal(page('/overlay.html?mesa=OUTRA').window.OLSeasonSpace.tableId('OUTRA'),'T2_OUTRA');
  assert.equal(page('/overlay/?mesa=AURORA&temporada=1').window.OLSeasonSpace.tableId('AURORA'),'T2_AURORA');
  assert.equal(page('/lumina/index.html?mesa=AURORA&temporada=2').window.OLSeasonSpace.tableId('AURORA'),'T2_AURORA');
  const key1=season.window.OLSeasonSpace.tableId('A'.repeat(39)+'X');
  const key2=season.window.OLSeasonSpace.tableId('A'.repeat(39)+'Y');
  assert.notEqual(key1,key2);
  assert(key1.length<=40 && key2.length<=40);
});

test('Cloudflare websocket sends season packets only to season room and translates replies',async()=>{
  const {window,context}=page('/ficha-temporada.html?mesa=AURORA');
  class FakeWebSocket {
    static OPEN=1;
    static CONNECTING=0;
    constructor(url){this.url=new URL(url);this.readyState=0;this.handlers={};this.sent=[];FakeWebSocket.latest=this;}
    addEventListener(name,fn){this.handlers[name]=fn;}
    send(packet){this.sent.push(JSON.parse(packet));}
    open(){this.readyState=1;this.handlers.open();}
    deliver(event,data){this.handlers.message({data:JSON.stringify({e:event,d:data})});}
    close(){}
  }
  window.crypto={randomUUID:()=> '9be87fb6-0000-4000-8000-000000000001'};
  window.sessionStorage={getItem:()=>null};
  window.OLNative={getSession:async()=>({ok:true,role:'player',code:'P1'})};
  context.WebSocket=FakeWebSocket;
  vm.runInContext(socketSource,context);
  const client=window.io();
  await new Promise(resolve=>setTimeout(resolve,10));
  assert.equal(FakeWebSocket.latest.url.searchParams.get('mesa'),'T2_AURORA');
  FakeWebSocket.latest.open();
  client.emit('status_change',{codigo:'P1',mesa:'AURORA',sheetType:'temporada'});
  assert.equal(FakeWebSocket.latest.sent.at(-1).d.mesa,'T2_AURORA');
  let received;
  client.on('update_mestre',data=>{received=data;});
  FakeWebSocket.latest.deliver('update_mestre',{mesa:'T2_AURORA',codigo:'P1'});
  assert.equal(received.mesa,'AURORA');
  assert.equal(client._season,true);
});

test('native Socket.IO adapter scopes traffic to the Vestigios room',()=>{
  const season=page('/mestre-temporada.html?mesa=AURORA');
  const calls=[],handlers={};
  const original=()=>({
    emit(event,data){calls.push({event,data});return this;},
    on(event,handler){handlers[event]=handler;return this;},
  });
  season.window.io=original;
  vm.runInContext(adapterSource,season.context);
  const sock=season.window.io();
  sock.emit('master_ready',{mesa:'AURORA'});
  assert.equal(calls[0].data.mesa,'T2_AURORA');
  let received;
  sock.on('update_mestre',data=>{received=data;});
  handlers.update_mestre({mesa:'T2_AURORA',codigo:'P1',sheetType:'temporada'});
  assert.equal(received.mesa,'AURORA');
});

test('portal and master route only Vestigios invites and embedded player sheets',()=>{
  const portal=load('public/index.html'), master=load('public/mestre-temporada.html');
  assert(portal.includes("'./mestre-temporada.html'"));
  assert(master.includes('/temporada/master-theme.css'));
  assert(portal.includes('OLNative.signInAccount(physicalRoom(table)'));
  assert(portal.includes('OLNative.signInPlayer(physical,edition,normalizedCode,key)'));
  assert(portal.includes("const edition = 'temporada'"));
  assert(portal.includes("next.searchParams.set('temporada','2')"));
  const overlayLink=master.slice(master.indexOf('function openMasterOverlay()'),master.indexOf('function escapeHtml',master.indexOf('function openMasterOverlay()')));
  assert(overlayLink.includes("url.searchParams.set('mesa', masterTableCode)"));
  assert(!overlayLink.includes('temporada'));
  assert(master.includes("const page = 'ficha-temporada.html'"));
  assert(master.includes("if (isSeasonMaster !== fromSeason) return;"));
  assert(master.includes("masterStorageKey('mestre_monsters_state')"));
  assert(!portal.includes('mestre.html'));
});

test('Durable storage separates characters by season and room',()=>{
  const storage=load('src/storage-api.js');
  const compat=load('public/firebase-client.js');
  const worker=load('src/worker.js');
  assert(storage.includes("'sheet:' + edition + ':' + code"));
  assert(compat.includes('function seasonScopedTable(table, edition = null)'));
  assert(compat.includes("global.OLSeasonSpace.tableId(table, 'temporada')"));
  assert(worker.includes("sheetType: 'temporada'"));
});

test('all season realtime entry points load the namespace first',()=>{
  for(const file of ['public/mestre-temporada.html','public/overlay.html','public/lumina/index.html','public/ficha-temporada.html']){
    const html=load(file);
    const space=html.search(/\/season-space\.js\?v=[34]/);
    const socket=html.indexOf('/socket.io/socket.io.js?v=season2-2');
    const adapter=html.indexOf('/season-socket-adapter.js?v=3');
    assert(space>=0&&socket>space&&adapter>socket, file+' missing season-aware transport');
  }
});

test('season master route is guarded, authenticated and season-aware even without URL edition marker',()=>{
 const firebase=load('public/firebase-client.js');
 const realtime=load('public/realtime-client.js');
 const season=page('/mestre-temporada.html?mesa=AURORA');
 assert.equal(season.window.OLSeasonSpace.isSeasonPage(),true);
 assert.equal(season.window.OLSeasonSpace.tableId('AURORA'),'T2_AURORA');
 assert(firebase.includes('async function guardPage(role)'));
 assert(realtime.includes('mestre-temporada'));
 const html=load('public/mestre-temporada.html');
 assert(html.includes('const isSeasonMaster = true;'));
 assert(html.includes('OLFirebase.guardPage(\'master\')'));
});


test('square transparent avatars are reframed from their silhouette, not file ratio',()=>{
  const overlay=load('public/overlay.html');
  const start=overlay.indexOf('function portraitFrame('),end=overlay.indexOf('function applyPortraitFrame(',start);
  assert(start>=0&&end>start);
  const context=vm.createContext({});
  vm.runInContext(overlay.slice(start,end),context);
  const size=192,pixels=new Uint8ClampedArray(size*size*4);
  for(const [left,top,w,h] of [[100,10,32,40],[80,50,72,65],[105,115,26,65]])
    for(let y=top;y<top+h;y++)for(let x=left;x<left+w;x++)pixels[(y*size+x)*4+3]=255;
  const frame=context.portraitFrame(size,size,pixels);
  assert(frame.side<100);
  assert(Math.abs(frame.x+frame.side/2-116)<1);
  assert(frame.y<10 && frame.y+frame.side<115);
  assert(overlay.includes('applyPortraitFrame(nextImage, preload)'));
});


test('already cropped busts retain the whole head and shoulder width',()=>{
  const overlay=load('public/overlay.html');
  const start=overlay.indexOf('function portraitFrame('),end=overlay.indexOf('function applyPortraitFrame(',start);
  const context=vm.createContext({});vm.runInContext(overlay.slice(start,end),context);
  const size=192,pixels=new Uint8ClampedArray(size*size*4);
  for(const [left,top,w,h] of [[55,8,84,104],[28,112,136,80]])
    for(let y=top;y<top+h;y++)for(let x=left;x<left+w;x++)pixels[(y*size+x)*4+3]=255;
  const frame=context.portraitFrame(size,size,pixels);
  assert(frame.x<=28 && frame.x+frame.side>=164);
  assert(frame.y<8 && frame.y+frame.side>=150);
  assert(frame.y+frame.side<192); // lower torso is cropped, not the head
  const opaque=context.portraitFrame(size,size,new Uint8ClampedArray(size*size*4).fill(255));
  assert(opaque.side>=size);
});
