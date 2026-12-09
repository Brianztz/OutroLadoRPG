const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/worker.js'),'utf8');
const revision=source.slice(source.indexOf('function playerMasterRevision('),source.indexOf('function compactPlayer('));
const handler=source.slice(source.indexOf('    async handleEvent('),source.indexOf('    async cleanupSocket('));
const handle=new Function('normalizePlayerCode',revision+'\nreturn ({'+handler+'}).handleEvent;')(value=>String(value||'').toUpperCase());
function harness(){
  let savedRevision=0;
  const master={meta:{authenticated:true,isMaster:true}},player={meta:{authenticated:true,playerCode:'P1'},readyState:1};
  const sent=[],updates=[];
  const room={table:'MESA',players:new Map(),ctx:{storage:{get:async()=>({masterRevision:savedRevision})}},
    meta:ws=>ws.meta,updateMeta:(ws,changes)=>Object.assign(ws.meta,changes),playerSockets:()=>[player],
    persistPlayer:async()=>{},send:(ws,e,d)=>sent.push({e,d}),broadcast:(e,d)=>updates.push({e,d})};
  return {master,player,room,sent,updates,setRevision:value=>{savedRevision=value;}};
}
const packet=(masterRevision,life,sanity,foto)=>({codigo:'P1',id:'P1',foto,vida_atual:life,sani_atual:sanity,fullData:{temporada:{masterRevision}}});
test('delayed player packets cannot undo the master or produce a repeated correction loop',async()=>{
  const h=harness(),send=(ws,e,p)=>handle.call(h.room,ws,e,p);
  await send(h.player,'status_change',packet(0,20,10,'old'));
  h.setRevision(100);
  await send(h.master,'master_update_player',packet(100,15,7,'new'));
  await send(h.player,'status_change',packet(0,20,10,'old'));
  await send(h.player,'status_change',packet(0,20,10,'old'));
  assert.equal(h.room.players.get('P1').foto,'new');
  assert.equal(h.room.players.get('P1').vida_atual,15);
  assert.equal(h.room.players.get('P1').sani_atual,7);
  assert.equal(h.updates.length,2);
  assert.equal(h.sent.filter(x=>x.d.syncCorrection).length,1);
  await send(h.player,'status_change',packet(100,14,8,'new'));
  assert.equal(h.room.players.get('P1').vida_atual,14);
  await send(h.player,'status_change',packet(999,1,1,'bad'));
  assert.equal(h.room.players.get('P1').vida_atual,14);
});
test('an older asynchronous broadcast cannot arrive after a newer master revision',async()=>{
  const h=harness(),send=(ws,e,p)=>handle.call(h.room,ws,e,p);
  let release;
  h.room.persistPlayer=player=>player.vida_atual===20?new Promise(resolve=>{release=resolve;}):Promise.resolve();
  const old=send(h.player,'status_change',packet(0,20,10,'old'));
  h.setRevision(100);
  await send(h.master,'master_update_player',packet(100,15,7,'new'));
  release();await old;
  assert.deepEqual(h.updates.map(x=>x.d.vida_atual),[15]);
});
