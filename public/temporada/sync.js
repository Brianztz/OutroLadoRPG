/* Vestigios / Exilio 3.0: realtime and Cloudflare native storage adapter. */
const SOLO_PREFIX='ol_temporada_solo_v1:';
function soloFilePicker(input){
  input.value='';
  if(typeof input.showPicker==='function'){
    try{input.showPicker();return;}catch(_){}
  }
  input.click();
}
function validateSoloBackup(data){
  if(data?.version!==1||!data.state?.attrs||!data.state?.skills)throw Error('Escolha um backup JSON válido da ficha da temporada.');
  if(data.portrait?.image&&!/^data:image\/png;base64,/.test(data.portrait.image))throw Error('Imagem de personagem inválida.');
  return data;
}
async function startStandaloneSheet(){
  const api=window.SeasonSheet,portrait=window.SeasonPortrait,$=id=>document.getElementById(id);
  const note=$('season-solo-note'),picker=$('season-import-file');
  note.hidden=false;$('season-join-table').hidden=false;
  $('season-identity').textContent='Ficha avulsa · sem mesa';
  const snapshot=()=>({version:1,state:api.getState(),portrait:portrait.snapshot(),presentation:{}});
  const status=message=>{note.textContent=message;$('season-status').textContent=message;};
  function persist(){
    try{localStorage.setItem(SOLO_PREFIX+'state',JSON.stringify(api.getState()));
      status('SEM MESA · salva neste navegador. Exporte um backup para guardar ou levar a outro dispositivo.');}
    catch(_){status('SEM MESA · armazenamento indisponível. Exporte o backup antes de sair.');}
  }
  function exportSheet(){
    const blob=new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download='ficha-avulsa-exilio.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  $('download-preview').addEventListener('click',event=>{event.stopImmediatePropagation();exportSheet();},true);
  $('season-export').onclick=exportSheet;
  $('import-sheet').onclick=$('season-import').onclick=()=>soloFilePicker(picker);
  picker.onchange=async event=>{
    const file=event.target.files?.[0];event.target.value='';
    if(!file)return;
    try{
      if(file.size>8*1024*1024)throw Error('O arquivo deve ter até 8 MB.');
      const data=validateSoloBackup(JSON.parse(await file.text()));
      if(!window.confirm('Substituir a ficha avulsa atual pelo backup?'))return;
      await portrait.apply(data.portrait);
      api.applyState({...data.state,masterGrantScope:crypto.randomUUID()});
      persist();api.notify('Ficha avulsa importada.');
    }catch(error){api.notify('Não foi possível importar: '+error.message);}
  };
  $('season-retry').onclick=persist;
  $('season-join-table').onclick=()=>{
    persist();
    const url=new URL('./index.html',location.href);url.searchParams.set('entrar','1');
    location.assign(url.href);
  };
  window.addEventListener('season:change',persist);
  persist();
}
// Lê a cópia avulsa deste dispositivo sem modificar seu estado nem suas imagens.
async function readStandaloneBackup(){
  const state=JSON.parse(localStorage.getItem(SOLO_PREFIX+'state')||'null');
  if(!state?.attrs||!state?.skills)throw Error('Não existe ficha avulsa neste navegador.');
  const settings=JSON.parse(localStorage.getItem(SOLO_PREFIX+'outrolado_offline_foto_posicao_v3')||'{}');
  let image=localStorage.getItem(SOLO_PREFIX+'outrolado_offline_foto_png_v1')||'';
  if(window.indexedDB){
    let db;
    try{
      db=await new Promise((resolve,reject)=>{
        const req=indexedDB.open(SOLO_PREFIX+'outrolado_offline_foto_personagem_v1',1);
        req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('photos'))req.result.createObjectStore('photos');};
        req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Banco de imagens bloqueado.'));
      });
      const blob=await new Promise((resolve,reject)=>{
        const tx=db.transaction('photos','readonly'),req=tx.objectStore('photos').get('main');
        req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
      });
      if(blob)image=await new Promise((resolve,reject)=>{
        const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||''));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);
      });
    }catch(error){
      if(!image)throw Error('Não foi possível ler a imagem avulsa. Exporte e importe o backup manualmente.');
    }finally{db?.close();}
  }
  return validateSoloBackup({version:1,state,portrait:{image,settings},presentation:{}});
}
window.startSeasonSync=async function startSeasonSync(){
  const {table,view,user,prefix,stateKey,solo}=window.SeasonContext;
  if(solo)return startStandaloneSheet();
  const api=window.SeasonSheet,portrait=window.SeasonPortrait,$=id=>document.getElementById(id);
  const socket=window.io();window.SeasonSocket=socket;
  const soloCopy=$('season-copy-solo');
  const menu=$('season-tables-menu');
  if(menu&&!view){menu.hidden=false;menu.onclick=async()=>{
    if(dirty&&cloudReady&&!busy)await flush();
    if((dirty||busy)&&!window.confirm('Há alterações ainda não sincronizadas. Elas continuam salvas neste navegador. Voltar mesmo assim?'))return;
    const url=new URL('./index.html',location.href);url.searchParams.set('jogador','1');
    location.assign(url.href);
  };}
  if(soloCopy&&!view){
    try{soloCopy.hidden=!localStorage.getItem(SOLO_PREFIX+'state');}catch(_){}
  }
  let ready=false,cloudReady=false,applying=false,dirty=false,busy=false,timer=null,realtimeTimer=null,lastHash='',closed=false;
  let preferences={color:'#b83b25',combat:false,status:{}};
  const revisionKey=prefix+'masterRevision';
  const revisionOf=value=>Number.isSafeInteger(value?.masterRevision)&&value.masterRevision>0?value.masterRevision:0;
  let masterRevision=view?0:revisionOf({masterRevision:Number(localStorage.getItem(revisionKey)||0)});
  let lastStorageAt=0,masterPublishPending=false;
  function adoptRevision(value){
    masterRevision=Math.max(masterRevision,revisionOf(value));
    if(masterRevision)localStorage.setItem(revisionKey,String(masterRevision));
  }
  function noteStorage(value){lastStorageAt=Math.max(lastStorageAt,Date.parse(value?.storageUpdatedAt||'')||0);}
  const metadataKey=prefix+'presentation',markerKey=prefix+'cloudHash',dirtyKey=prefix+'dirty';
  dirty=localStorage.getItem(dirtyKey)==='1';
  try{preferences={...preferences,...JSON.parse(localStorage.getItem(metadataKey)||'{}')};}catch(_){}
  let code=view||user.code||new URLSearchParams(location.search).get('personagem')||localStorage.getItem('player_sync_code');
  if(!code){code=crypto.randomUUID().replace(/-/g,'').slice(0,8).toUpperCase();localStorage.setItem('player_sync_code',code);}
  if(!view){window.CabinPlayer?.attach(socket,table);window.Mechanics?.attachPlayer(socket,table);socket.on('mechanic_roll',data=>window.MechanicDice?.receive(data));}
  const alwaysEditableAttributes=!view && document.body.classList.contains('season-rulebook-v3');
  const lock=locked=>{
    for(const id of ['page-principal','page-inventario','page-rituais','tools-toggle','sheet-tabs']){
      // Os atributos do novo livro devem funcionar até durante a leitura inicial da nuvem.
      const editable=alwaysEditableAttributes && id==='page-principal';
      document.getElementById(id).inert=Boolean(locked && !editable);
    }
    document.getElementById('season-import').disabled=locked;
    document.getElementById('import-sheet').disabled=locked;
    if(soloCopy)soloCopy.disabled=locked;
  };
  lock(true);
  const status=text=>$('season-status').textContent=text;
  $('season-identity').textContent=(view?'Editando ':'Temporada · ')+code+' · '+table;
  $('season-color').value=preferences.color;
  function snapshot(){return {version:1,state:api.getState(),portrait:portrait.snapshot(),presentation:{...preferences},...(masterRevision?{masterRevision}:{})};}
  function packet(){const snap=snapshot(),d=api.project();d.temporada=snap;d.info.char_img=snap.portrait.image;d.info.char_cor_overlay=preferences.color;d.modoCombate=preferences.combat;d.charStatus=preferences.status;return {codigo:code,id:code,mesa:table,sheetType:'temporada',nome:d.info.char_nome||'Personagem',foto:portrait.avatar(),corOverlay:preferences.color,nex:d.info.char_nex,defesa:d.defense,vida_atual:d.info.vida_atual,vida_max:d.info.vida_max,sani_atual:d.info.sani_atual,sani_max:d.info.sani_max,modoCombate:preferences.combat,armaDisparoAtiva:d.armaDisparoAtiva,status:preferences.status,fullData:d};}
  // A master edit is published only after its snapshot is durably saved.
  // Read-only requests, rolls and incoming updates never emit a master edit.
  function broadcast(){if(!view&&ready&&!applying&&socket.connected)socket.emit('status_change',packet());}
  function publishMaster(){if(view&&ready&&socket.connected&&masterPublishPending&&!dirty){socket.emit('master_update_player',packet());masterPublishPending=false;}}
  // Opening a saved sheet in the master's iframe adds it to the shield's
  // character cards. Unlike an edit, this event never marks the player online
  // or sends the old cloud snapshot to a connected player's own sheet.
  function announceMasterOpenedSheet(){
    if(view&&ready&&!dirty&&!busy&&!applying&&socket.connected)socket.emit('master_open_sheet',packet());
  }
  function storePreferences(){localStorage.setItem(metadataKey,JSON.stringify(preferences));$('season-color').value=preferences.color;}
  async function applySnapshot(value){if(value?.version!==1||!value.state)throw Error('Formato de ficha incompatível.');applying=true;try{api.applyState(value.state);await portrait.apply(value.portrait);preferences={...preferences,...value.presentation};storePreferences();adoptRevision(value);}finally{applying=false;}}
  // Se houver edições locais offline, acrescentar somente as entregas inéditas
  // do mestre, sem substituir atributos, PV, inventário ou outras edições locais.
  async function mergeOfflineMasterDeliveries(remote){
    const local=snapshot();
    const from=remote?.state,to=local.state;
    if(!from||!to)return;
    // Fichas diferentes podem ter o mesmo código de acesso, mas não as mesmas entregas.
    // O marcador vazio representa uma ficha legada, anterior à separação por importação.
    const scopeOf=state=>typeof state.masterGrantScope==='string'?state.masterGrantScope:'';
    if(scopeOf(from)!==scopeOf(to))return;
    const seen=new Set(Array.isArray(to.masterGrantIds)?to.masterGrantIds:[]);
    const delivered=Array.isArray(from.masterGrantIds)?from.masterGrantIds:[];
    let changed=false;
    for(const id of delivered){
      if(seen.has(id))continue;
      const item=Array.isArray(from.inventory?.items)?from.inventory.items.find(i=>i.id==='master_item_'+id):null;
      const clue=Array.isArray(from.clues)?from.clues.find(c=>c.id==='master_clue_'+id):null;
      if(item){
        if(!to.inventory||typeof to.inventory!=='object')to.inventory={items:[],equipped:{weapon:null,armor:null,important:null,backpack:null}};
        if(!Array.isArray(to.inventory.items))to.inventory.items=[];
        if(!to.inventory.items.some(existing=>existing.id===item.id))to.inventory.items.push(item);
      }
      if(clue){
        if(!Array.isArray(to.clues))to.clues=[];
        if(!to.clues.some(existing=>existing.id===clue.id))to.clues.push(clue);
      }
      const remoteConditions = from.exilioManagement?.conditions;
      const condition = Array.isArray(remoteConditions)
        ? remoteConditions.find(entry => entry?.id === 'master_condition_' + id) : null;
      if (condition) {
        to.exilioManagement ??= {};
        const management = to.exilioManagement;
        if (!Array.isArray(management.conditions)) management.conditions = [];
        if (!management.conditions.some(entry => entry?.name === condition.name)) {
          management.conditions.push(condition);
        }
      }
      seen.add(id);changed=true;
    }
    if(changed){to.masterGrantIds=[...seen];await applySnapshot(local);}
  }
  async function flush(){
    clearTimeout(timer);
    if(!ready||applying||busy||closed)return;
    if(!cloudReady){broadcast();status('MODO LOCAL · alterações preservadas; tente sincronizar depois.');return;}
    busy=true;let writingRevision=masterRevision;
    try{
      do{
        dirty=false;const value=snapshot();writingRevision=revisionOf(value);
        if(!view)broadcast();
        const json=JSON.stringify(value),hash=OLFirebase.hashCharacterSheet(json);
        if(hash!==lastHash){
          status('Salvando…');
          const result=await OLFirebase.saveCharacter(table,json,{sheetVariant:'temporada',playerCode:code,characterName:value.state.name||'Personagem',overlayColor:preferences.color});
          if(writingRevision===masterRevision){
            lastHash=result.sheetHash;localStorage.setItem(markerKey,lastHash);noteStorage(result);
            if(view&&!dirty){masterPublishPending=true;publishMaster();}
          }
        }
        if(!dirty)localStorage.removeItem(dirtyKey);
        status(socket.connected?'Salvo · conectado':'Salvo · reconectando');
      }while(dirty&&!closed&&!applying);
    }catch(error){
      if(writingRevision!==masterRevision){
        // A master update arrived while an older write was in flight.
        // Its new revision must never be replaced by the failed old write.
        if(dirty){clearTimeout(timer);timer=setTimeout(flush,220);}
      }else if(!view&&error.status===409){
        dirty=false;clearTimeout(realtimeTimer);
        try{
          const latest=await OLFirebase.loadCharacter(table,'temporada');
          const value=latest?.sheetJson&&JSON.parse(latest.sheetJson);
          await (inbound=inbound.then(async()=>{
            if(value&&revisionOf(value)>masterRevision){
              await applySnapshot(value);lastHash=latest.sheetHash;noteStorage(latest);
              localStorage.setItem(markerKey,lastHash);localStorage.removeItem(dirtyKey);
              status('Atualizado pelo mestre');broadcast();
            }else if(writingRevision===masterRevision){dirty=true;status('Conflito de sincronização · tente novamente.');}
          }));
        }catch(_){dirty=true;status('Não foi possível recuperar a atualização do mestre.');}
      }else{
        dirty=true;
        const quota=/resource.exhausted|quota limit exceeded|cota diária/i.test(String(error?.code||'')+' '+String(error?.message||''));
        status(quota?'SINCRONIZAÇÃO TEMPORARIAMENTE INDISPONÍVEL — alterações locais preservadas.':'Não salvo na nuvem: '+error.message);
      }
    }finally{busy=false;}
  }
  function changed(){
    if(applying)return;
    if(view){masterRevision=Math.max(Date.now(),masterRevision+1);adoptRevision({masterRevision});}
    dirty=true;
    localStorage.setItem(dirtyKey,'1');
    if(!ready)return;
    // Os jogadores continuam vendo as alterações em tempo real pelo socket;
    // a gravação persistente aguarda alguns segundos, reduzindo tráfego.
    if(!view){
      clearTimeout(realtimeTimer);
      realtimeTimer=setTimeout(broadcast,180);
    }
    clearTimeout(timer);
    timer=setTimeout(flush,view?220:3500);
  }
  window.addEventListener('season:change',changed);
  $('season-color').onchange=()=>{preferences.color=$('season-color').value;storePreferences();changed();};
  window.addEventListener('season:roll',event=>{if(!ready)return;const {pool,label,name}=event.detail;broadcast();socket.emit('rolagem_feita',{codigo:code,mesa:table,jogador:api.getState().name||'Personagem',acao:name+' — '+label,d10:event.detail.d10,damageDice:pool.damageDice,resultado:pool.value,cor:label==='FALHA'?'#f16a5b':'#e8b67a'});});
  socket.on('connect',()=>{if(view){publishMaster();socket.emit('request_player',{codigo:code,mesa:table});announceMasterOpenedSheet();}else if(ready){broadcast();if(!cloudReady)void initialize();else if(dirty)void flush();}status(ready?'Conectado à mesa':'Carregando ficha…');});
  window.addEventListener('online',()=>{if(view||closed)return;if(!cloudReady)void initialize();else if(dirty)void flush();});
  socket.on('disconnect',()=>status('Sem conexão · alterações locais preservadas'));
  socket.on('sync_requested',data=>{
    if(data?.codigo!==code||data.mesa!==table)return;
    if(!view&&data.reload){
      inbound=inbound.then(async()=>{
        const latest=await OLFirebase.loadCharacter(table,'temporada');
        if(!latest?.sheetJson)return;
        const value=JSON.parse(latest.sheetJson);
        if(revisionOf(value)>masterRevision){
          clearTimeout(timer);clearTimeout(realtimeTimer);dirty=false;
          await applySnapshot(value);lastHash=latest.sheetHash;noteStorage(latest);
          localStorage.setItem(markerKey,lastHash);localStorage.removeItem(dirtyKey);
        }
        broadcast();
      }).catch(error=>status('Não foi possível atualizar: '+error.message));
    }else broadcast();
  });
  let inbound=Promise.resolve();
  const receive=(data,legacyGrant=false)=>{
    if(!data||String(data.codigo)!==code||OLFirebase.normalizeTableCode(data.mesa)!==table||data.fullData?.sheetType!=='temporada')return;
    inbound=inbound.then(async()=>{
      const remote=data.fullData.temporada,remoteRevision=revisionOf(remote);
      if(!remote?.state||remoteRevision<masterRevision)return;
      if(view&&(dirty||busy||applying))return; // local edit is newer than queued echoes
      if(!view&&!legacyGrant&&remoteRevision>0&&remoteRevision===masterRevision){if(data.syncCorrection)broadcast();return;}
      if(!legacyGrant&&ready&&JSON.stringify(remote)===JSON.stringify(snapshot()))return;
      const wasReady=ready;
      if(!view&&!legacyGrant){
        clearTimeout(timer);clearTimeout(realtimeTimer);dirty=false;
        localStorage.removeItem(dirtyKey);
      }
      applying=true;
      try{
        if(remoteRevision>0&&!legacyGrant){
          // The canonical snapshot is already saved by the master. Do not
          // rebuild it from lossy legacy inventory/status projection fields.
          api.applyState(remote.state);
        }else api.applyMaster(data.fullData);
        await portrait.apply(remote.portrait);
        preferences={...preferences,...remote.presentation,color:data.corOverlay||preferences.color,combat:Boolean(data.modoCombate),status:data.status||{}};
        storePreferences();adoptRevision(remote);ready=true;cloudReady=true;lock(false);
        if(!legacyGrant&&remoteRevision>0){
          lastHash=OLFirebase.hashCharacterSheet(JSON.stringify(remote));
          localStorage.setItem(markerKey,lastHash);
        }
        status('Atualizado pelo mestre');
      }finally{applying=false;}
      if(view){if(!wasReady)announceMasterOpenedSheet();}
      else if(legacyGrant||remoteRevision===0)changed();
      else if(data.syncCorrection)broadcast();
      // A versioned master update is not a player edit: no echo or redundant save.
    }).catch(error=>{applying=false;status('Não foi possível receber a ficha: '+error.message);});
  };
  socket.on(view?'update_mestre':'player_data_updated',data=>receive(data));
  if(!view)socket.on('catalog_item_granted',data=>{if(!data?.item)return;const p=packet();p.fullData.inv.push(data.item);receive(p,true);});
  $('download-preview').addEventListener('click',e=>{e.stopImmediatePropagation();$('season-export').click();},true);
  $('season-export').onclick=()=>{const blob=new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='ficha-temporada-'+code+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  // O seletor fica fora do painel oculto. Abri-lo diretamente pelo clique
  // visível preserva a ativação do usuário (inclusive em navegadores móveis).
  const importPicker=$('season-import-file');
  function openImportPicker(){
    importPicker.value='';
    if(typeof importPicker.showPicker==='function'){
      try{importPicker.showPicker();return;}catch(error){console.warn('Seletor nativo indisponível:',error);}
    }
    importPicker.click();
  }
  $('import-sheet').onclick=openImportPicker;
  $('season-import').onclick=openImportPicker;
  importPicker.onchange=async event=>{
    const file=event.target.files?.[0];
    event.target.value='';
    if(!file)return;
    try{
      if(file.size>8*1024*1024)throw Error('O arquivo deve ter até 8 MB.');
      const data=JSON.parse(await file.text());
      if(data.version!==1||!data.state?.attrs||!data.state?.skills)
        throw Error('Escolha um backup JSON válido da ficha da temporada.');
      // Importar é trocar de personagem: não herdar entregas pendentes
      // da ficha anterior só porque ambas usam o mesmo código de jogador.
      // O backup continua intacto; a geração pertence à cópia importada.
      const imported={...data,state:{...data.state,masterGrantScope:crypto.randomUUID()}};
      await applySnapshot(imported);
      changed();
      await flush();
      api.notify('Ficha importada. Entregas anteriores de outro personagem não serão reaplicadas.');
    }catch(error){
      const message='Não foi possível importar: '+(error?.message||String(error));
      status(message);
      api.notify(message);
    }
  };
  if(soloCopy&&!view)soloCopy.onclick=async()=>{
    if(!ready||!cloudReady||applying||busy){api.notify('Aguarde a sincronização da mesa antes de usar a ficha avulsa.');return;}
    if(!window.confirm('Usar uma cópia da ficha avulsa nesta mesa? Isso substitui a ficha atual da mesa. A ficha avulsa permanece salva neste navegador.'))return;
    soloCopy.disabled=true;
    try{
      const data=await readStandaloneBackup();
      // Uma nova geração não herda entregas pendentes de outra ficha.
      await applySnapshot({...data,state:{...data.state,masterGrantScope:crypto.randomUUID()}});
      changed();await flush();
      api.notify('Cópia da ficha avulsa aplicada à mesa. A original continua no navegador.');
    }catch(error){api.notify('Não foi possível usar a ficha avulsa: '+error.message);}
    finally{soloCopy.disabled=false;}
  };
  let unsubscribe=null;
  let initializing=false;
  async function initialize(){
    if(initializing||closed)return;
    initializing=true;
    try{
    if(view){
      // The player's sheet is stored in Cloudflare even when they are offline.
      // Only the master can supply a different code to loadCharacter.
      status('Carregando ficha salva do personagem…');
      try{
        const cloud=await OLFirebase.loadCharacter(table,'temporada',code);
        if(cloud?.sheetJson){
          // A live player may have sent a newer snapshot while the request was
          // pending. Do not replace that live state with a delayed cloud read.
          await (inbound=inbound.then(async()=>{
            const value=JSON.parse(cloud.sheetJson);
            if(!ready||(!dirty&&!busy&&revisionOf(value)>masterRevision)){
              await applySnapshot(value);dirty=false;localStorage.removeItem(dirtyKey);
            }
            if(revisionOf(value)>=masterRevision&&!dirty&&!busy){
              noteStorage(cloud);lastHash=cloud.sheetHash||OLFirebase.hashCharacterSheet(cloud.sheetJson);
              localStorage.setItem(markerKey,lastHash);
            }
            ready=true;cloudReady=true;lock(false);
          }));
          status('Ficha salva carregada · o mestre pode visualizar e editar');
          announceMasterOpenedSheet();
        }else{
          status('Ainda não há ficha salva na nuvem. Aguardando conexão do jogador…');
        }
      }catch(error){
        console.warn('Não foi possível carregar a ficha salva para o mestre:',error);
        status('Não foi possível consultar a ficha salva. Aguardando conexão do jogador…');
      }
      if(socket.connected)socket.emit('request_player',{codigo:code,mesa:table});
      return;
    }
    status('Carregando a ficha da temporada…');
    try{const cloud=await OLFirebase.loadCharacter(table,'temporada');let conflict=false;await (inbound=inbound.then(async()=>{
      const marker=localStorage.getItem(markerKey);
      if(cloud){const locallyDirty=localStorage.getItem(dirtyKey)==='1';const remote=JSON.parse(cloud.sheetJson);
      if(revisionOf(remote)<masterRevision)return;
      if(locallyDirty&&revisionOf(remote)<=masterRevision&&(!marker||marker!==cloud.sheetHash)){
        // A cópia local continua prevalecendo para mudanças do jogador;
        // presentes do mestre entram mesmo enquanto houver conflito de edição.
        await mergeOfflineMasterDeliveries(JSON.parse(cloud.sheetJson));
        ready=true;cloudReady=false;lock(false);
        status('Alterações locais e da nuvem diferem. Exporte o backup antes de sincronizar; seus atributos continuam editáveis.');
        conflict=true;return;
      }if(!locallyDirty||revisionOf(remote)>masterRevision){await applySnapshot(remote);dirty=false;localStorage.removeItem(dirtyKey);}noteStorage(cloud);lastHash=cloud.sheetHash;localStorage.setItem(markerKey,lastHash);}
      }));if(conflict)return;ready=true;cloudReady=true;lock(false);broadcast();if(!unsubscribe)unsubscribe=await OLFirebase.watchCharacter(table,(next,error)=>{if(error){status('Falha ao acompanhar a nuvem: '+error.message);return;}if(!next||next.sheetHash===lastHash||busy||dirty||applying)return;inbound=inbound.then(async()=>{if(busy||dirty||applying||next.sheetHash===lastHash)return;const value=JSON.parse(next.sheetJson);if(revisionOf(value)<masterRevision||(next.storageUpdatedAt&&(Date.parse(next.storageUpdatedAt)||0)<lastStorageAt))return;await applySnapshot(value);noteStorage(next);lastHash=next.sheetHash;localStorage.setItem(markerKey,lastHash);broadcast();}).catch(error=>status('Ficha remota inválida: '+error.message));},'temporada');await flush();}catch(error){cloudReady=false;ready=true;lock(false);broadcast();status('MODO LOCAL · servidor indisponível. Atributos liberados e preservados neste dispositivo. Abra os ajustes e clique em Tentar novamente quando a nuvem voltar.');}
    }finally{initializing=false;}
  }
  $('season-retry').onclick=()=>cloudReady?flush():initialize();
  window.addEventListener('beforeunload',event=>{if(dirty&&!view){event.preventDefault();event.returnValue='';}});
  window.addEventListener('pagehide',()=>{closed=true;clearTimeout(timer);clearTimeout(realtimeTimer);unsubscribe?.();});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!closed&&!view){if(!cloudReady)void initialize();else if(dirty)void flush();}});
  let inspecting=null,inspectionTimer=null;
  const inspectionButton=document.createElement('button');inspectionButton.type='button';inspectionButton.textContent='Mostrar no overlay';inspectionButton.id='season-inspect-overlay';$('clue-inspect').append(inspectionButton);
  function stopInspection(){if(inspecting)socket.emit('clue_inspection_stop',{mesa:table,codigo:code,clueId:inspecting});inspecting=null;inspectionButton.textContent='Mostrar no overlay';}
  inspectionButton.onclick=()=>{if(inspecting){stopInspection();return;}if(!socket.connected){api.notify('Conecte-se à mesa para mostrar a pista.');return;}const inspection=api.inspection();if(!inspection)return;inspecting=inspection.clue.id;socket.emit('clue_inspection_start',{mesa:table,codigo:code,jogador:api.getState().name,...inspection});inspectionButton.textContent='Parar no overlay';};
  $('clue-inspect').addEventListener('close',stopInspection);
  window.addEventListener('season:clue-view',()=>{if(!inspecting||inspectionTimer)return;inspectionTimer=setTimeout(()=>{inspectionTimer=null;const value=api.inspection();if(!value||value.clue.id!==inspecting){stopInspection();return;}socket.emit('clue_inspection_update',{mesa:table,codigo:code,clueId:inspecting,state:value.state});},40);});
  socket.on('clue_inspection_stopped',data=>{if(data?.codigo===code){inspecting=null;inspectionButton.textContent='Mostrar no overlay';}});
  await initialize();
  // Only connected players consume the explicitly published stage. No master
  // notebook data is requested. A persisted scene id makes resets idempotent.
  if(!view&&typeof window.OLNative?.readTableStage==='function'){
    const stageDialog=document.createElement('dialog');stageDialog.className='exilio-stage-dialog';
    const heading=document.createElement('h2'),image=document.createElement('img'),message=document.createElement('p'),close=document.createElement('button');
    image.alt='Imagem apresentada pelo mestre';close.type='button';close.textContent='FECHAR';close.onclick=()=>stageDialog.close();
    stageDialog.append(heading,image,message,close);document.body.append(stageDialog);
    const reopen=document.createElement('button');reopen.type='button';reopen.className='exilio-stage-reopen';reopen.textContent='MATERIAL DA MESA';reopen.hidden=true;document.body.append(reopen);reopen.onclick=()=>{if(!stageDialog.open)stageDialog.showModal();};
    let revision,stageId='',stageTimer,stageBusy=false;
    async function checkStage(){
      if(closed)return;
      if(stageBusy)return;
      stageBusy=true;
      try{
        if(document.visibilityState!=='hidden'&&ready&&cloudReady&&!applying&&!busy){
          const result=await OLNative.readTableStage(OLFirebase.seasonScopedTable(table,'temporada'),revision);
          if(closed||!cloudReady||applying||busy)return;
          if(!result.unchanged){
            const stage=result.data||{},p=stage.presentation;
            if(stage.scene?.id)api.resetMasterScene?.(stage.scene.id);
            if(!p){stageId='';reopen.hidden=true;if(stageDialog.open)stageDialog.close();}
            else if(p.id!==stageId){
              stageId=p.id;heading.textContent=p.title||'Material da mesa';message.textContent=p.text||'';
              image.hidden=!p.image;if(p.image)image.src=p.image;else image.removeAttribute('src');
              reopen.hidden=false;
              if(!document.querySelector('dialog[open]'))stageDialog.showModal();
            }
            revision=result.revision;
          }
        }
      }catch(_){/* Existing sheet sync status remains independent. */}
      finally{stageBusy=false;if(!closed)stageTimer=setTimeout(checkStage,5000);}
    }
    window.addEventListener('pagehide',()=>clearTimeout(stageTimer),{once:true});void checkStage();
  }
};
