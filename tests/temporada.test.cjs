const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const {JSDOM,VirtualConsole}=require('jsdom');
const root=path.join(__dirname,'..');
const hash=value=>require('node:crypto').createHash('sha256').update(value).digest('hex');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function setup({view='',cloud=null,solo=false,extraQuery='',storage={}}={}){
 const errors=[],writes=[],sent=[],handlers={},authCalls=[];let watcher;
 const console=new VirtualConsole();console.on('jsdomError',e=>errors.push(e));console.on('error',e=>errors.push(e));
 const dom=new JSDOM(fs.readFileSync(path.join(root,'public/ficha-temporada.html'),'utf8'),{url:'https://example.test/ficha-temporada.html?'+(solo?'solo=1':'mesa=TESTE')+(view?'&view='+view:'')+extraQuery,runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:console});
 const w=dom.window;w.matchMedia=()=>({matches:true});w.URL.createObjectURL=()=> 'blob:test';w.URL.revokeObjectURL=()=>{};w.HTMLElement.prototype.animate=()=>({finished:Promise.resolve(),cancel(){}});w.HTMLElement.prototype.getAnimations=()=>[];w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
 for(const [key,value] of Object.entries(storage))w.localStorage.setItem(key,value);
 w.confirm=()=>true;
 w.OLFirebase={guardPage:async role=>{authCalls.push(role);return true;},getCurrentUser:async()=>({uid:'user1'}),normalizeTableCode:s=>(s||'PADRAO').toUpperCase(),hashCharacterSheet:hash,loadCharacter:async(t,v)=>{assert.equal(v,'temporada');return cloud;},saveCharacter:async(t,s,m)=>{assert.equal(m.sheetVariant,'temporada');writes.push(JSON.parse(s));return {sheetHash:hash(s)};},watchCharacter:async(t,fn,v)=>{assert.equal(v,'temporada');watcher=fn;return ()=>{};}};
 w.io=()=>{if(solo)throw Error('Ficha avulsa não deve abrir socket');return {connected:true,on:(e,f)=>handlers[e]=f,emit:(e,d)=>sent.push({e,d})};};
 w.eval(fs.readFileSync(path.join(root,'public/temporada/d10.js'),'utf8'));
 w.eval(fs.readFileSync(path.join(root,'public/temporada/sync.js'),'utf8'));w.eval(fs.readFileSync(path.join(root,'public/temporada/sheet.js'),'utf8'));
 await delay(80);assert.deepEqual(errors,[]);assert(w.SeasonSheet,'sheet initialized');
 return {dom,w,writes,sent,handlers,errors,watcher,authCalls};
}
test('season boots, preserves all panels, sends vitals and rolls to existing master/overlay events',async()=>{const app=await setup();try{const {w,sent,writes}=app;assert.equal(w.document.querySelectorAll('[data-skill]').length,17);assert(w.document.querySelector('[data-skill="CRIME"]'));assert(writes.length);assert.equal(writes[0].version,1);assert.equal(w.localStorage.getItem('ordem_save_local'),null);const last=sent.filter(p=>p.e==='status_change').at(-1);assert.equal(last.d.sheetType,'temporada');const st=w.SeasonSheet.getState(),pv=st.exilioCreationRolls.pv,pm=st.exilioCreationRolls.pm;assert.equal(pv.length,3);assert.equal(pm.length,3);assert([...pv,...pm].every(n=>Number.isInteger(n)&&n>=1&&n<=6));assert.equal(last.d.vida_max,pv.reduce((a,b)=>a+b,0)+8);assert.equal(last.d.sani_max,pm.reduce((a,b)=>a+b,0)+14);w.document.getElementById('life-minus').click();await delay(650);assert.equal(sent.filter(p=>p.e==='status_change').at(-1).d.vida_atual,last.d.vida_max-1);w.document.querySelector('.sheet-skill-details').click();w.document.querySelector('#skill-quick-roll-options button').click();assert(sent.some(p=>p.e==='rolagem_feita'));assert.equal(app.errors.length,0);}finally{app.dom.window.close();}});
test('master changes and grants roundtrip to season without replacing original or duplicating items',async()=>{const app=await setup();try{const {w,handlers,sent}=app;const p=JSON.parse(JSON.stringify(sent.find(p=>p.e==='status_change').d));p.fullData.info.vida_max=40;p.fullData.info.vida_atual=37;p.fullData.inv.push({id:'gift',n:'Lanterna',w:1,d:'Luz',type:'comum',img:''});p.fullData.clues.push({id:'clue',title:'Carta',desc:'Investigue',img:'',type:'object'});handlers.player_data_updated(p);await delay(650);assert.equal(w.SeasonSheet.getState().resources.life.current,37);assert.equal(w.SeasonSheet.getState().resources.life.max,40);assert.equal(w.SeasonSheet.getState().inventory.items.length,1);assert.equal(w.SeasonSheet.getState().clues[0].text,'Investigue');const updated=sent.filter(p=>p.e==='status_change').at(-1).d;handlers.player_data_updated(updated);await delay(40);assert.equal(w.SeasonSheet.getState().inventory.items.length,1);assert.equal(app.errors.length,0);}finally{app.dom.window.close();}});
test('master view requests player and never writes the master own cloud character',async()=>{const app=await setup({view:'ABCD'});try{assert(app.sent.some(p=>p.e==='request_player'));assert.equal(app.writes.length,0);const state=JSON.parse(JSON.stringify(app.w.SeasonSheet.getState()));app.handlers.update_mestre({codigo:'ABCD',mesa:'TESTE',fullData:{sheetType:'temporada',temporada:{version:1,state,portrait:{image:''}},info:{vida_atual:22,vida_max:100,sani_atual:80,sani_max:100},inv:[],clues:[]}});await delay(30);app.w.document.getElementById('life-minus').click();await delay(650);assert(app.sent.some(p=>p.e==='master_update_player'));assert.equal(app.writes.length,0);assert.equal(app.errors.length,0);}finally{app.dom.window.close();}});

test('sync sends cropped avatar while preserving original sheet portrait',async()=>{const app=await setup();try{const {w,sent}=app;w.SeasonPortrait.avatar=()=> 'data:image/png;base64,CROPPED';w.SeasonPortrait.snapshot=()=>({image:'data:image/png;base64,ORIGINAL',settings:{}});w.dispatchEvent(new w.Event('season:change'));await delay(650);const packet=sent.filter(p=>p.e==='status_change').at(-1).d;assert.equal(packet.foto,'data:image/png;base64,CROPPED');assert.equal(packet.fullData.info.char_img,'data:image/png;base64,ORIGINAL');assert.equal(packet.fullData.temporada.portrait.image,'data:image/png;base64,ORIGINAL');}finally{app.dom.window.close();}});

test('level behaves like attributes: left click increases, right click decreases within 1 to 20 and syncs',async()=>{
 const app=await setup();try{
  const {w,writes,sent}=app,button=w.document.getElementById('char-level');
  const rightClick=()=>{const event=new w.MouseEvent('contextmenu',{bubbles:true,cancelable:true});button.dispatchEvent(event);assert.equal(event.defaultPrevented,true);};
  assert.equal(w.SeasonSheet.getState().level,1);
  rightClick();assert.equal(w.SeasonSheet.getState().level,1);
  button.click();assert.equal(button.textContent,'2');assert.equal(w.SeasonSheet.getState().level,2);
  rightClick();assert.equal(button.textContent,'1');assert.equal(w.SeasonSheet.getState().level,1);
  for(let n=0;n<25;n++)button.click();assert.equal(w.SeasonSheet.getState().level,20);
  rightClick();assert.equal(w.SeasonSheet.getState().level,19);
  w.document.getElementById('season-retry').click(); // gravação explícita, sem esperar o debounce de 3,5 s
  await delay(650);
  assert.equal(writes.at(-1).state.level,19);
  assert.equal(sent.filter(p=>p.e==='status_change').at(-1).d.fullData.temporada.state.level,19);
  assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});

test('mobile layout reuses original controls, preserves skills and switches back to desktop',async()=>{
 const app=await setup();try{
  const {w,writes}=app;
  let narrow=true,onChange;
  w.matchMedia=()=>({get matches(){return narrow},addEventListener(event,handler){if(event==='change')onChange=handler;}});
  const originalSkillGrid=w.document.getElementById('sheet-skills-grid');
  const originalAttr=w.document.querySelector('.attr[data-attr="forca"]');
  w.eval(fs.readFileSync(path.join(root,'public/temporada/mobile.js'),'utf8'));
  const mobile=w.document.getElementById('mobile-sheet');
  assert.equal(mobile.hidden,false);
  assert(w.document.body.classList.contains('is-mobile-season'));
  assert.equal(w.document.querySelector('#mobile-skills-mount #sheet-skills-grid'),originalSkillGrid);
  assert.equal(originalSkillGrid.querySelectorAll('[data-skill]').length,17);
  assert(originalAttr,'controle original de Potência');
  assert.equal(w.document.querySelector('#mobile-attrs-mount .attr[data-attr="forca"]'),originalAttr);
  w.document.getElementById('mobile-level-plus').click();
  assert.equal(w.SeasonSheet.getState().level,2);
  w.document.getElementById('mobile-level-minus').click();
  assert.equal(w.SeasonSheet.getState().level,1);
  originalAttr.click();
  assert.equal(w.SeasonSheet.getState().attrs.forca,1);
  w.document.querySelector('[data-mobile-attr="forca"] .mobile-attr-minus').click();
  assert.equal(w.SeasonSheet.getState().attrs.forca,0);
  w.SeasonPortrait.avatar=()=> 'data:image/png;base64,AAAA';
  w.dispatchEvent(new w.Event('season:change'));
  assert(w.document.getElementById('mobile-avatar-img').src.startsWith('data:image/png;base64,AAAA'));
  narrow=false;onChange();
  assert.equal(mobile.hidden,true);
  assert.equal(originalSkillGrid.parentElement.id,'sheet');
  assert.equal(originalAttr.parentElement.id,'sheet');
  narrow=true;onChange();
  assert.equal(w.document.querySelector('#mobile-skills-mount #sheet-skills-grid'),originalSkillGrid);
  w.document.getElementById('season-retry').click();
  await delay(650);
  assert.equal(writes.at(-1).state.attrs.forca,0);
  assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});


test('mobile inventory follows reference without duplicating items or losing clue controls on desktop',async()=>{
 const app=await setup();
 try{
  const {w}=app;
  let narrow=true,onChange;
  w.matchMedia=()=>({get matches(){return narrow;},addEventListener(event,callback){if(event==='change')onChange=callback;}});
  const originalClues=w.document.getElementById('inventory-clues');
  const originalGrid=w.document.getElementById('inventory-grid');
  const originalWeaponSlot=w.document.getElementById('inventory-slot-weapon');
  w.eval(fs.readFileSync(path.join(root,'public/temporada/mobile.js'),'utf8'));
  const details=w.document.getElementById('mobile-inventory-clues');
  assert(details,'clue disclosure should exist on mobile');
  assert.equal(details.open,false);
  assert.equal(details.querySelector('#inventory-clues'),originalClues);
  assert.equal(w.document.getElementById('inventory-grid'),originalGrid);
  assert.equal(w.document.getElementById('inventory-slot-weapon'),originalWeaponSlot);
  const state=w.SeasonSheet.getState();
  state.inventory={items:[{id:'test-weapon',name:'Machete',type:'weapon',location:'equipment',quantity:1,weight:1,image:''}],equipped:{weapon:'test-weapon',armor:null,important:null,backpack:null}};
  w.SeasonSheet.applyState(state);
  assert(originalGrid.textContent.includes('Machete'),'existing inventory grid renders item name');
  assert(originalWeaponSlot.textContent.includes('Machete'),'equipped slot reflects the same item');
  assert(w.document.getElementById('inventory-load-text').textContent.includes('1 / 5'));
  w.document.getElementById('tab-inventario').click();
  await delay(20);
  assert.equal(w.document.getElementById('page-inventario').hidden,false);
  assert.equal(w.document.getElementById('page-principal').hidden,true,'Principal deve ficar oculta no Inventário');
  assert.equal(w.document.getElementById('page-rituais').hidden,true,'Rituais deve ficar oculta no Inventário');
  assert.equal(w.document.getElementById('mobile-sheet').closest('#page-principal').hidden,true);
  narrow=false;onChange();
  assert.equal(w.document.getElementById('mobile-inventory-clues'),null);
  assert.equal(originalClues.parentElement.id,'inventory-ui');
  assert.equal(w.document.getElementById('inventory-grid'),originalGrid);
  narrow=true;onChange();
  assert.equal(w.document.getElementById('mobile-inventory-clues').querySelector('#inventory-clues'),originalClues);
  assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});
test('mobile inventory CSS keeps the desktop untouched with a dedicated breakpoint',()=>{
 const css=fs.readFileSync(path.join(root,'public/temporada/mobile.css'),'utf8');
 assert(css.includes('@media (max-width:1199px), (max-width:1399px) and (orientation:portrait)'));
 assert(css.includes('body.is-mobile-season #page-inventario:not([hidden])'));
 assert(css.includes('body.is-mobile-season .layout#page-principal:not([hidden])'));
 assert(css.includes('body.is-mobile-season #page-principal[hidden]'));
 assert(css.includes('body.is-mobile-season #mobile-sheet:not([hidden])'));
 assert(css.includes('body.is-mobile-season #mobile-sheet[hidden]'));
 assert(css.includes('body.is-mobile-season #inventory-grid .item-slot'));
 assert(css.includes('body.is-mobile-season #inventory-ui .inventory-equipped'));
 assert(css.includes('body.is-mobile-season #mobile-inventory-clues'));
});


test('compact season combat card separates readable attack, damage and critical values',async()=>{
  const app=await setup();
  try{
    const {w}=app;
    const card=w.document.querySelector('#combat-attacks .combat-card-compact');
    assert(card,'expected default unarmed attack card');
    assert.equal(card.querySelector('.combat-card-head strong').textContent,'Ataque Desarmado');
    const metrics=[...card.querySelectorAll('.combat-roll-row > *')];
    assert.equal(metrics.length,3);
    for(const [i,label] of ['ATAQUE','DANO','CRÍTICO'].entries()){
      const item=metrics[i];
      assert(item.querySelector('.combat-metric-value')?.textContent.trim(),'value missing for '+label);
      assert.equal(item.querySelector('.combat-metric-label')?.textContent,label);
      assert(item.getAttribute('aria-label').startsWith(label+': '));
    }
    assert.equal(metrics[0].tagName,'BUTTON','attack action must remain interactive');
    assert.equal(metrics[1].tagName,'BUTTON','damage action must remain interactive');
    assert.equal(metrics[2].tagName,'SPAN','critical is informational');
    const sheetCSS=fs.readFileSync(path.join(root,'public/temporada/sheet.css'),'utf8');
    const mobileCSS=fs.readFileSync(path.join(root,'public/temporada/mobile.css'),'utf8');
    assert(sheetCSS.includes('/* Leitura acessível dos ataques'));
    assert(sheetCSS.includes('.combat-metric-value'));
    assert(sheetCSS.includes('white-space:normal'));
    assert(mobileCSS.includes('/* Cartões de ataque legíveis em telas sensíveis ao toque.'));
    assert(mobileCSS.includes('grid-column:1/-1!important'));
    assert.equal(app.errors.length,0);
  }finally{app.dom.window.close();}
});

test('ficha avulsa funciona sem autenticação, socket, código de mesa ou gravação remota e reabre localmente',async()=>{
 const a=await setup({solo:true,storage:{player_sync_code:'CODIGO-EXISTENTE'}});
 let saved;
 try{
  const {w}=a;
  assert.equal(w.SeasonContext.solo,true);
  assert.equal(w.SeasonContext.stateKey,'ol_temporada_solo_v1:state');
  assert.deepEqual(a.authCalls,[]);assert.deepEqual(a.writes,[]);assert.deepEqual(a.sent,[]);
  assert.equal(w.localStorage.getItem('player_sync_code'),'CODIGO-EXISTENTE');
  assert.equal(w.document.getElementById('season-join-table').hidden,false);
  assert.equal(w.document.getElementById('season-copy-solo').hidden,true);
  const name=w.document.getElementById('char-name');name.value='Clara avulsa';name.dispatchEvent(new w.Event('input',{bubbles:true}));
  name.dispatchEvent(new w.Event('change',{bubbles:true}));
  w.document.querySelector('.v3-attributes[data-attr="forca"]').click();
  saved=w.localStorage.getItem(w.SeasonContext.stateKey);
  assert.equal(JSON.parse(saved).name,'CLARA AVULSA');
  assert.equal(JSON.parse(saved).attrs.forca,1);
 }finally{a.dom.window.close();}
 const b=await setup({solo:true,storage:{'ol_temporada_solo_v1:state':saved}});
 try{assert.equal(b.w.SeasonSheet.getState().name,'CLARA AVULSA');assert.equal(b.w.SeasonSheet.getState().attrs.forca,1);assert.deepEqual(b.authCalls,[]);}
 finally{b.dom.window.close();}
});
test('parâmetro solo junto de mesa não contorna autenticação',async()=>{
 const a=await setup({extraQuery:'&solo=1'});
 try{assert.equal(a.w.SeasonContext.solo,false);assert.deepEqual(a.authCalls,['player']);assert.equal(a.w.SeasonContext.table,'TESTE');}
 finally{a.dom.window.close();}
});
test('jogador copia ficha avulsa mediante confirmação, com geração nova e original intacta',async()=>{
 const draft=JSON.stringify({name:'Clara avulsa',attrs:{forca:2},skills:{},masterGrantScope:'antiga'});
 const a=await setup({storage:{'ol_temporada_solo_v1:state':draft}});
 try{
  const {w}=a,button=w.document.getElementById('season-copy-solo');
  assert.equal(button.hidden,false);
  w.confirm=()=>false;button.click();assert.notEqual(w.SeasonSheet.getState().name,'Clara avulsa');
  w.confirm=()=>true;button.click();await delay(150);
  assert.equal(w.SeasonSheet.getState().name,'Clara avulsa');
  assert.equal(w.SeasonSheet.getState().attrs.forca,2);
  assert.notEqual(w.SeasonSheet.getState().masterGrantScope,'antiga');
  assert.equal(w.localStorage.getItem('ol_temporada_solo_v1:state'),draft);
  assert.equal(a.writes.at(-1).state.name,'Clara avulsa');
 }finally{a.dom.window.close();}
});

test('ocupações usam perícias atuais no texto e mantêm domínios nas chaves históricas',async()=>{
 const a=await setup({solo:true});
 try{
  const {w}=a,api=w.SeasonSheet,doc=w.document;
  const initial=api.getState();
  for(const [occupation,key] of [['Enfermeiro','SENSIBILIDADE'],['Policial','PRECISÃO'],['Criminoso','DISCRIÇÃO']]){
   api.applyState({...initial,occupation,skillDomains:{},skillDomainBases:{},skills:{}});
   assert.equal(api.getState().skillDomains[key],2,occupation);
  }
  assert.equal(doc.querySelector('[data-skill="DISCRIÇÃO"] strong').textContent,'FURTIVIDADE');
  assert.equal(doc.querySelector('[data-skill="PRECISÃO"] strong').textContent,'PONTARIA');
  assert.equal(doc.querySelector('[data-skill="SENSIBILIDADE"] strong').textContent,'DISCERNIMENTO');
 }finally{a.dom.window.close();}
});
test('textos oficiais de vivências e rituais não referenciam nomes antigos de perícia',()=>{
 const code=fs.readFileSync(path.join(root,'public/temporada/sheet.js'),'utf8');
 const occupations=JSON.parse(code.match(/const occupations=(\[.*\]);/)[1]);
 const rituals=JSON.parse(code.match(/const ritualCatalogOffline=(\[.*?\])\.map\(/)[1]);
 const obsolete=/\b(?:Discrição|Precisão|Sensibilidade|Empatia|Ladinagem|Luta)\b/i;
 for(const o of occupations){assert(!obsolete.test(o.domains),o.name);assert(!obsolete.test(o.vivencia),o.name);}
 for(const [name,,,,resistance,desc] of rituals){assert(!obsolete.test(resistance),name);assert(!obsolete.test(desc),name);}
 assert(occupations.some(o=>o.domains.includes('Discernimento')));
 assert(rituals.some(r=>r[4]==='PRE + Discernimento'));
 assert(rituals.some(r=>r[5].includes('Furtividade')));
 assert.match(code,/:displaySkillTerms\(entry\.description\)/);
 const master=fs.readFileSync(path.join(root,'public/mestre-temporada.html'),'utf8');
 assert.match(master,/for="monster-form-skill-sensibilidade">DISCERNIMENTO</);
 assert(!master.includes('value="Luta" placeholder='));
 const bestiary=fs.readFileSync(path.join(root,'public/bestiary-exilio.js'),'utf8');
 assert(bestiary.includes('+2 Furtividade em sombras'));
});

test('vivência e habilidades de classe aparecem juntas na mesma lista, inclusive no celular',async()=>{
 const app=await setup({solo:true});try{
  const {w}=app,doc=w.document,api=w.SeasonSheet;
  const list=doc.getElementById('exilio-abilities-cards');
  const names=()=>[...list.querySelectorAll('.exilio-ability-card')].map(card=>card.querySelector('strong').textContent);
  const count=()=>list.querySelectorAll('.exilio-ability-card').length;
  assert.equal(count(),0);
  assert(list.querySelector('.exilio-ability-empty'));
  const initial=api.getState();
  api.applyState({...initial,occupation:'Acadêmico',origin:'Mundano',paranormalInfluence:0});
  assert.deepEqual(names(),['Pesquisa Metódica']);
  assert.equal(doc.getElementById('exilio-ability-count').textContent,'HABILIDADES · 1');
  api.applyState({...api.getState(),origin:'Vanguarda',paranormalInfluence:1});
  assert(names().includes('Pesquisa Metódica'));assert(names().includes('Posturas de Combate'));
  assert.equal(list.querySelectorAll('[data-ability-source="ocupacao"]').length,1);
  assert(list.querySelector('[data-ability-source="classe"]'));
  assert.equal(doc.getElementById('exilio-ability-count').textContent,'HABILIDADES · '+count());
  assert(!doc.getElementById('exilio-occupation-tab'));assert(!doc.getElementById('exilio-class-tab'));
  const vivencia=list.querySelector('[data-ability-source="ocupacao"]');
  vivencia.click();assert.equal(doc.getElementById('exilio-detail-title').textContent,'Pesquisa Metódica');
  assert.match(doc.getElementById('exilio-detail-tag').textContent,/OCUPAÇÃO/);
  doc.getElementById('exilio-detail-dialog').close();
  const posture=[...list.querySelectorAll('[data-ability-source="classe"]')].find(card=>card.querySelector('strong').textContent==='Posturas de Combate');
  posture.click();assert.equal(doc.getElementById('exilio-detail-title').textContent,'Posturas de Combate');
  doc.getElementById('exilio-detail-dialog').close();
  let narrow=true,change;
  w.matchMedia=()=>({get matches(){return narrow},addEventListener(event,handler){if(event==='change')change=handler;}});
  w.eval(fs.readFileSync(path.join(root,'public/temporada/mobile.js'),'utf8'));
  assert.equal(doc.querySelector('#mobile-abilities-mount #exilio-abilities-cards'),list);
  assert(names().includes('Pesquisa Metódica')&&names().includes('Posturas de Combate'));
  narrow=false;change();
  assert.equal(doc.querySelector('#sheet #exilio-abilities-cards'),list);
  api.applyState({...api.getState(),occupation:'Nenhum'});
  assert(!names().includes('Pesquisa Metódica'));assert(names().includes('Posturas de Combate'));
  api.applyState({...api.getState(),origin:'Mundano',paranormalInfluence:0});
  assert.equal(count(),0);
  assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});

test('gerenciamento registra habilidade adquirida, custo e limite e conserva regras de recuperação',async()=>{
 const app=await setup({solo:true});try{
  const {w}=app,d=w.document,api=w.SeasonSheet,el=id=>d.getElementById(id);
  api.applyState({...api.getState(),occupation:'Acadêmico',origin:'Vanguarda',paranormalInfluence:3,resources:{life:{current:10,max:40},sanity:{current:10,max:40}},exilioResourceLedger:{life:15,sanity:9,ip:3,klass:'Vanguarda'}});
  const card=name=>[...el('exilio-abilities-cards').querySelectorAll('button')].find(b=>b.querySelector('strong')?.textContent===name);
  card('Instinto de Combate').click();
  assert.equal(el('exilio-use-controls').hidden,false);
  assert.equal(el('exilio-use-cost'),null);assert.match(el('exilio-use-ability').textContent,/1 PM$/);
  const before=api.getState().resources.sanity.current;
  el('exilio-use-ability').click();
  assert.equal(api.getState().resources.sanity.current,before-1);
  assert(!el('exilio-detail-dialog').open);
  el('exilio-use-ability').click();assert.equal(api.getState().resources.sanity.current,before-1);
  card('Instinto de Combate').click();assert(el('exilio-use-ability').disabled);
  el('exilio-use-ability').click();
  assert.equal(api.getState().resources.sanity.current,before-1);
  assert.equal(el('exilio-use-reset').hidden,false);
  el('exilio-use-reset').click();
  assert.equal(el('exilio-use-ability').disabled,false);
  assert.equal(el('exilio-use-reset').hidden,true);
  el('exilio-detail-dialog').close();
  card('Pesquisa Metódica').click();const beforeOccupation=api.getState().resources.sanity.current;assert.match(el('exilio-use-ability').textContent,/2 PM$/);el('exilio-use-ability').click();assert.equal(api.getState().resources.sanity.current,beforeOccupation-2);assert(!el('exilio-detail-dialog').open);
  card('Pesquisa Metódica').click();assert(!el('exilio-use-ability').disabled);assert(el('exilio-use-reset').hidden);el('exilio-detail-dialog').close();
  el('exilio-management-open').click();
  assert(el('exilio-recovery-section').hidden);
  el('manage-tab-notes').click();
  assert.equal(el('manage-notes').hidden,false);assert.equal(el('manage-session').hidden,true);
  el('exilio-personal-notes').value='Minha teoria';el('exilio-notes-save').click();
  assert.equal(api.getState().exilioManagement.notes,'Minha teoria');
  el('manage-tab-conditions').click();
  assert.equal(el('manage-conditions').hidden,false);assert.equal(el('manage-notes').hidden,true);
  el('exilio-condition-form').closest('details').open=true;
  el('exilio-condition-name').value='Atordoado';el('exilio-condition-name').dispatchEvent(new w.Event('change'));
  assert.equal(el('exilio-condition-scope'),null);assert.equal(el('exilio-condition-duration'),null);assert.match(el('exilio-condition-preview').textContent,/−2/);
  el('exilio-condition-form').dispatchEvent(new w.Event('submit',{cancelable:true}));
  assert.equal(api.getState().exilioManagement.conditions.length,1);
  assert(Number(el('manage-condition-count').textContent)>=1);
  assert.equal(el('exilio-condition-form').closest('details').open,false);
  assert.equal(api.getState().exilioManagement.conditions[0].scope,'manual');
  assert.equal(el('exilio-conditions-list').querySelectorAll('button').length,1);
  el('exilio-conditions-list').querySelector('button').click();
  assert.equal(api.getState().exilioManagement.conditions.length,0);
  el('manage-tab-session').click();
  assert.equal(d.querySelector('[data-exilio-advance]'),null);
  assert.equal(el('exilio-management-usage'),null);
  el('exilio-manage-rest-short').click();el('exilio-manage-rest-short').click();
  assert.equal(api.getState().exilioShortRests,2);assert(el('exilio-manage-rest-short').disabled);
  el('exilio-manage-rest-long').click();assert.equal(api.getState().exilioShortRests,0);
  assert(api.getState().exilioManagement.history.some(x=>x.message.includes('Instinto de Combate')));
  assert(api.getState().exilioManagement.history.some(x=>x.message.startsWith('PM:')));
  assert(api.getState().exilioManagement.history.some(x=>x.message.includes('Recuperação longa')));
  el('manage-tab-history').click();assert.equal(el('manage-history').hidden,false);assert.equal(el('manage-session').hidden,true);
  assert(el('exilio-history-list').textContent.includes('Recuperação longa'));
  assert(el('manage-tab-access').hidden);
  el('exilio-management-dialog').close();
  el('exilio-advance-direct').click();assert(el('exilio-progress-dialog').open);
  assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});

test('gerenciamento tem abas acessíveis, atalhos compactos e preserva rascunho ao navegar',async()=>{
 const app=await setup({solo:true});try{
  const {w}=app,d=w.document,el=id=>d.getElementById(id);
  el('exilio-management-open').click();
  const tabs=[...d.querySelectorAll('[data-manage-tab]')];
  const visible=()=>tabs.filter(t=>!el('manage-'+t.dataset.manageTab).hidden).map(t=>t.dataset.manageTab);
  assert.deepEqual(visible(),['session']);
  assert.equal(el('manage-tab-session').getAttribute('aria-selected'),'true');
  el('manage-tab-session').dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
  assert.deepEqual(visible(),['conditions']);
  el('manage-tab-notes').click();
  el('exilio-personal-notes').value='Rascunho';
  el('exilio-personal-notes').dispatchEvent(new w.Event('input'));
  el('manage-tab-history').click();el('manage-tab-notes').click();
  assert.equal(el('exilio-personal-notes').value,'Rascunho');
  assert.equal(el('manage-notes-status').textContent,'Alterações não salvas');
  assert.equal(el('exilio-management-open').querySelectorAll('svg').length,1);
  assert.equal(el('exilio-advance-direct').querySelectorAll('svg').length,1);
  assert.equal(el('manage-tab-access').hidden,true);
  assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});

test('condições oficiais são selecionadas do livro, sem campos de penalidade livre e sem duplicatas',async()=>{
 const app=await setup({solo:true});try{
  const {w}=app,d=w.document,api=w.SeasonSheet,el=id=>d.getElementById(id);
  el('exilio-management-open').click();el('manage-tab-conditions').click();
  assert.equal(el('exilio-condition-name').tagName,'SELECT');
  assert.equal(el('exilio-condition-name').querySelectorAll('optgroup').length,3);
  assert.equal(el('exilio-condition-name').querySelectorAll('optgroup option').length,22);
  assert.equal(el('exilio-condition-skill'),null);assert.equal(el('exilio-condition-modifier'),null);
  const apply=name=>{el('exilio-condition-name').value=name;el('exilio-condition-name').dispatchEvent(new w.Event('change'));el('exilio-condition-form').dispatchEvent(new w.Event('submit',{cancelable:true}));};
  apply('Atordoado');apply('Atordoado');apply('Personalizada');
  assert.equal(api.getState().exilioManagement.conditions.length,1);
  assert.match(el('exilio-conditions-list').textContent,/Atordoado/);
  apply('Confuso');assert.equal(api.getState().exilioManagement.conditions.length,2);
  el('exilio-management-dialog').close();
  const rolls=[];w.addEventListener('season:roll',e=>rolls.push(e.detail));
  const attr=d.querySelector('.attr[data-attr="forca"]');
  attr.dispatchEvent(new w.MouseEvent('click',{shiftKey:true,bubbles:true}));
  const pool=rolls.at(-1).pool;
  assert.equal(pool.value,pool.dice[0]+pool.dice[1]+(api.getState().attrs.forca||0)-2);
  assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});

test('cena iniciada pelo mestre libera somente usos por cena e é idempotente',async()=>{
 const app=await setup({solo:true});try{
  const api=app.w.SeasonSheet;
  const current=api.getState();
  api.applyState({...current,exilioManagement:{uses:{'Vanguarda:Domínio Absoluto':{scope:'cena',count:1},'Vanguarda:Instinto de Combate':{scope:'rodada',count:1}},conditions:[],history:[],notes:'Notas'}});
  const before=api.getState().resources;
  assert.equal(api.resetMasterScene('scene-123'),true);
  let next=api.getState();
  assert.equal(next.exilioManagement.uses['Vanguarda:Domínio Absoluto'],undefined);
  assert.equal(next.exilioManagement.uses['Vanguarda:Instinto de Combate'].count,1);
  assert.deepEqual(next.resources,before);
  assert.equal(next.exilioManagement.notes,'Notas');
  assert.equal(api.resetMasterScene('scene-123'),false);
  assert.equal(api.resetMasterScene('scene-456'),true);
  assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});

test('os 30 kits são completos; seleção concede equipamentos uma vez e preserva itens do mestre',async()=>{
 const code=fs.readFileSync(path.join(root,'public/temporada/sheet.js'),'utf8');
 const kits=JSON.parse(code.match(/const occupationStarterKits=(\{.*\});/)[1]);
 const occupations=JSON.parse(code.match(/const occupations=(\[.*\]);/)[1]);
 assert.equal(Object.keys(kits).length,30);
 assert(occupations.every(o=>kits[o.name]?.length>=1&&kits[o.name].length<=3&&new Set(kits[o.name]).size===kits[o.name].length));
 assert.deepEqual(Object.keys(kits).filter(n=>kits[n].includes('Proteção Leve')).sort(),['Militar','Policial','Vigilante']);
 const app=await setup({solo:true});try{
  const {w}=app,api=w.SeasonSheet,d=w.document;
  const pick=name=>{d.getElementById('char-occupation').click();[...d.querySelectorAll('#occupation-list .occupation-card')].find(b=>b.querySelector('strong').textContent===name).click();};
  const starting=api.getState();
  api.applyState({...starting,inventory:{items:[{id:'gift',name:'Pista física',type:'gear',quantity:1,weight:1,location:'equipment',description:'Presente do mestre',image:''}],equipped:{}}});
  for(const name of Object.keys(kits)){
   api.applyState({...starting,inventory:{items:[{id:'gift',name:'Pista física',type:'gear',quantity:1,weight:1,location:'equipment',description:'Presente do mestre',image:''}],equipped:{}}});
   pick(name);const state=api.getState(),inv=state.inventory;
   assert.equal(state.occupation,name);
   assert.deepEqual(Array.from(state.occupationStarterKit.items,x=>x.name),kits[name]);
   assert.equal(inv.items.length,kits[name].length+2);
   assert(inv.equipped.backpack);
   assert.equal(state.occupationStarterKit.version,3);
   assert(inv.items.filter(i=>i.id!=='gift').every(i=>i.image.startsWith('catalog:')));
   assert(!inv.items.some(i=>['Celular','Carteira','Documentos pessoais'].includes(i.name)));
   assert(inv.items.some(i=>i.id==='gift'));
   assert(inv.items.filter(i=>i.location==='equipment').reduce((sum,i)=>sum+i.weight*i.quantity,0)<=5);
  }
  pick('Investigador');let state=api.getState();
  assert.equal(state.occupationStarterKit.occupation,'Investigador');
  assert.equal(state.inventory.items.length,kits.Investigador.length+2);
  pick('Investigador');assert.equal(api.getState().inventory.items.length,kits.Investigador.length+2);
  state=api.getState();api.applyState(state);assert.equal(api.getState().inventory.items.length,kits.Investigador.length+2);
  const used=state.occupationStarterKit.items[0].id;
  state.inventory.items=state.inventory.items.filter(i=>i.id!==used);api.applyState(state);
  pick('Acadêmico');assert.equal(api.getState().occupation,'Acadêmico');assert.equal(api.getState().inventory.items.length,kits['Acadêmico'].length+2);
  assert.equal(api.getState().occupationStarterKit.occupation,'Acadêmico');
  assert(api.getState().inventory.items.some(i=>i.id==='gift'));
  assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});

test('kits iniciais limitados aos equipamentos ilustrados do livro; kit antigo só é trocado por escolha explícita',async()=>{
 const code=fs.readFileSync(path.join(root,'public/temporada/sheet.js'),'utf8');
 const kits=JSON.parse(code.match(/const occupationStarterKits=(\{.*\});/)[1]);
 const catalog=JSON.parse(code.match(/const starterCatalog=(\[.*\]);/)[1]);
 const allowed=new Set(['Lanterna','Proteção Leve','Faca','Soqueira','Martelo','Machete','Pistola Semiautomática','Munição Curta','Ferramentas','Estojo de Primeiro Socorros','Componentes Ritualísticos']);
 assert(Object.values(kits).flat().every(n=>allowed.has(n)));
 for(const item of catalog){assert(allowed.has(item.name));assert(item.image);assert(fs.existsSync(path.join(root,'public',item.image)));}
 const app=await setup({solo:true});try{
   const api=app.w.SeasonSheet,d=app.w.document;
   const oldItems=['Caderno de pesquisas','Livro de referência','Kit de investigação'].map((name,i)=>({id:'old-'+i,name,type:'gear',weight:1,quantity:1,location:'equipment',description:'Item antigo',image:'catalog:starter-gear-'+i}));
   const unrelated={id:'gift-keep',name:'Presente',type:'gear',weight:1,quantity:1,location:'equipment',description:'Preservar',image:''};
   const bag={id:'old-bag',name:'Bolsa equipada',type:'backpack',weight:0,quantity:1,location:'equipment',description:'Bolsa',image:'catalog:exilio3-0'};
   api.applyState({...api.getState(),occupation:'Acadêmico',occupationStarterKit:{occupation:'Acadêmico',items:oldItems},inventory:{items:[bag,unrelated,...oldItems],equipped:{backpack:bag.id}}});
   assert.equal(api.getState().inventory.items.length,5);
   assert(api.getState().inventory.items.some(i=>i.id==='old-0'));
   d.getElementById('char-occupation').click();[...d.querySelectorAll('#occupation-list .occupation-card')].find(b=>b.querySelector('strong').textContent==='Acadêmico').click();
   const state=api.getState();assert.equal(state.occupationStarterKit.version,3);assert.equal(state.inventory.items.length,kits['Acadêmico'].length+2);
   assert.deepEqual(Array.from(state.occupationStarterKit.items,i=>i.name),kits['Acadêmico']);
   assert(state.inventory.items.some(i=>i.id===unrelated.id));
   assert(!state.inventory.items.some(i=>i.id==='old-0'));
 }finally{app.dom.window.close();}
});

test('troca de ocupação substitui kit em qualquer IP e preserva unidades extras e itens externos',async()=>{
 const app=await setup({solo:true});try{
  const {w}=app,api=w.SeasonSheet,d=w.document;
  const pick=name=>{d.getElementById('char-occupation').click();if(name==='Nenhum')d.getElementById('occupation-none').click();else [...d.querySelectorAll('#occupation-list .occupation-card')].find(b=>b.querySelector('strong').textContent===name).click();};
  pick('Policial');
  let s=api.getState();
  const [weapon,ammo,armor]=s.occupationStarterKit.items;
  const bag=s.inventory.equipped.backpack;
  const extra={...weapon,id:'master-gift',name:weapon.name,location:'backpack'};
  s.inventory.items.push(extra);
  s.inventory.items.find(i=>i.id===ammo.id).quantity=2;
  s.inventory.items=s.inventory.items.filter(i=>i.id!==armor.id);
  s.inventory.equipped.weapon=weapon.id;
  s.combat={...s.combat,ammunition:{['equipped:'+weapon.id]:2},weaponSettings:{[weapon.id]:{damage:'1d6'}}};
  s.rituals={...s.rituals,cursedItemId:weapon.id};
  s.paranormalInfluence=3;s.origin='Vanguarda';
  api.applyState(s);
  pick('Mecânico');s=api.getState();
  assert.equal(s.occupation,'Mecânico');assert.equal(s.occupationStarterKit.occupation,'Mecânico');
  assert.equal(s.occupationStarterKit.items.length,2);
  assert(!s.inventory.items.some(i=>i.id===weapon.id||i.id===armor.id));
  assert.equal(s.inventory.items.find(i=>i.id===ammo.id).quantity,1);
  assert(s.inventory.items.some(i=>i.id==='master-gift'));
  assert.equal(s.inventory.equipped.weapon,null);assert.equal(s.inventory.equipped.backpack,bag);
  assert.equal(s.combat.ammunition['equipped:'+weapon.id],undefined);
  assert.equal(s.combat.weaponSettings[weapon.id],undefined);
  assert.equal(s.rituals.cursedItemId,null);
  const newIds=s.occupationStarterKit.items.map(i=>i.id);
  pick('Mecânico');assert.deepEqual(Array.from(api.getState().occupationStarterKit.items,i=>i.id),Array.from(newIds));
  pick('Nenhum');s=api.getState();assert.equal(s.occupation,'Nenhum');assert.equal(s.occupationStarterKit.items.length,0);
  assert(!s.inventory.items.some(i=>newIds.includes(i.id)));assert(s.inventory.items.some(i=>i.id==='master-gift'));
  pick('Explorador');assert.equal(api.getState().occupationStarterKit.items.length,2);
  assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});

test('troca sem espaço suficiente não perde os itens nem muda a ocupação',async()=>{
 const app=await setup({solo:true});try{
  const api=app.w.SeasonSheet,d=app.w.document;
  const pick=name=>{d.getElementById('char-occupation').click();[...d.querySelectorAll('#occupation-list .occupation-card')].find(b=>b.querySelector('strong').textContent===name).click();};
  pick('Policial');let s=api.getState();
  const consumed=s.occupationStarterKit.items[1].id;
  s.inventory.items=s.inventory.items.filter(i=>i.id!==consumed);
  s.inventory.items.push({id:'full-base',name:'Carga pessoal',type:'gear',quantity:3,weight:1,location:'equipment',description:'',image:''},{id:'full-bag',name:'Carga recebida',type:'gear',quantity:15,weight:1,location:'backpack',description:'',image:''});
  api.applyState(s);const before=api.getState();
  pick('Militar');const after=api.getState();
  assert.equal(after.occupation,'Policial');assert.deepEqual(after.occupationStarterKit,before.occupationStarterKit);assert.deepEqual(after.inventory,before.inventory);
 }finally{app.dom.window.close();}
});

test('proteções leve e pesada somam +4 e +8 na defesa, sem duplicar ao editar, sincronizar ou desequipar',async()=>{
 const app=await setup({solo:true});try{
  const {w}=app,api=w.SeasonSheet,d=w.document,el=id=>d.getElementById(id);
  const state=api.getState();
  const armor=(id,name,weight,catalog)=>({id,name,type:'armor',weight,quantity:1,location:'equipment',description:'',image:'catalog:'+catalog});
  state.combat.defense=4;
  state.inventory={items:[armor('light','Proteção Leve',1,'exilio3-1'),armor('medium','Proteção Média',2,'exilio3-2'),armor('heavy','Proteção Pesada',5,'exilio3-3'),armor('legacy','Proteção Leve antiga',2,'catalog-2')],equipped:{}};
  api.applyState(state);
  const equip=name=>{el('inventory-slot-armor').click();[...el('inventory-picker-list').querySelectorAll('button')].find(b=>b.textContent.startsWith(name+' ·')).click();};
  assert.equal(el('combat-defense').value,'4');
  for(const [name,total] of [['Proteção Leve',8],['Proteção Pesada',12],['Proteção Leve antiga',8],['Proteção Leve',8]]){
   equip(name);assert.equal(Number(el('combat-defense').value),total);assert.equal(api.project().defense,total);assert.equal(api.getState().combat.defense,4);
  }
  assert.match(el('combat-defense').title,/\+4 Defesa/);
  el('inventory-slot-armor').click();assert(!el('inventory-picker-list').textContent.includes('Proteção Média'));el('inventory-picker-close').click();
  assert(api.getState().inventory.items.some(i=>i.id==='medium'),'peça antiga preservada');
  el('combat-defense').value='11';el('combat-defense').dispatchEvent(new w.Event('change'));
  assert.equal(api.getState().combat.defense,7);assert.equal(api.project().defense,11);
  const saved=api.getState();api.applyState(saved);assert.equal(api.project().defense,11);
  const projected=api.project();projected.temporada={state:api.getState()};api.applyMaster(projected);
  assert.equal(api.getState().combat.defense,7);assert.equal(api.project().defense,11);
  el('inventory-slot-armor').click();el('inventory-unequip').click();
  assert.equal(el('combat-defense').value,'7');assert.equal(api.project().defense,7);
  assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});

test('revisar kit civil anterior remove proteção e arma de origem sem apagar itens externos ou repor consumidos',async()=>{
 const app=await setup({solo:true});try{
  const {w}=app,api=w.SeasonSheet,d=w.document;
  const oldItems=[{id:'old-light',name:'Lanterna',type:'gear',weight:1,quantity:1,location:'equipment',description:'',image:'catalog:starter-gear-3'},{id:'old-armor',name:'Proteção Leve',type:'armor',weight:1,quantity:1,location:'equipment',description:'',image:'catalog:exilio3-1'},{id:'old-knife',name:'Faca',type:'weapon',weight:1,quantity:1,location:'equipment',description:'',image:'catalog:starter-weapon-60'}];
  const gift={...oldItems[1],id:'gift-armor'};
  const st=api.getState();
  api.applyState({...st,occupation:'Estudante',occupationStarterKit:{version:2,occupation:'Estudante',items:oldItems},inventory:{items:[oldItems[1],oldItems[2],gift],equipped:{armor:'old-armor'}}});
  assert.equal(api.project().defense,4);
  d.getElementById('char-occupation').click();[...d.querySelectorAll('#occupation-list .occupation-card')].find(b=>b.querySelector('strong').textContent==='Estudante').click();
  const s=api.getState();
  assert.equal(s.occupationStarterKit.version,3);assert.equal(s.inventory.items.length,1);assert.equal(s.inventory.items[0].id,'gift-armor');
  assert.equal(s.inventory.equipped.armor,null);assert.equal(api.project().defense,0);
  assert(!s.inventory.items.some(i=>i.name==='Lanterna'),'não repõe item já consumido ou descartado');
 }finally{app.dom.window.close();}
});

test('utilitários aplicam bônus uma vez, separam Reparo e permitem rolar a cura adicional', async () => {
  const app = await setup({solo:true});
  try {
    const {w} = app;
    const doc = w.document;
    const state = w.SeasonSheet.getState();
    state.inventory = {equipped:{},items:['ferramentas','kit-medico'].map(id => ({
      id, name:id, image:'catalog:util-'+id, type:'gear', quantity:2, weight:1, location:'equipment'
    }))};
    w.SeasonSheet.applyState(state);
    const rolls = [];
    w.addEventListener('season:roll', event => rolls.push(event.detail.pool));
    w.Math.random = () => 0;
    function roll(name, checked) {
      doc.querySelector('[data-skill="'+name+'"] .sheet-skill-details').click();
      const options = doc.getElementById('skill-quick-roll-options');
      const box = options.querySelector('input');
      if (checked !== undefined) box.checked = checked;
      options.querySelector('button').click();
      return rolls.at(-1).value;
    }
    const close = () => doc.getElementById('skill-dice-popup').close();
    const crime = roll('CRIME');
    close();
    assert.equal(crime,roll('CRIME',false)+2);
    close();
    const oficio = roll('OFÍCIO');
    close();
    assert.equal(roll('OFÍCIO',true),oficio+2);
    close();
    const medicine = roll('MEDICINA',false);
    close();
    assert.equal(roll('MEDICINA'),medicine+2);
    const heal = doc.getElementById('kit-healing-roll');
    assert.equal(heal.hidden,false);
    heal.click();
    assert.equal(rolls.at(-1).value,1);
    assert.equal(heal.hidden,true);
  } finally { app.dom.window.close(); }
});

test('2d10 animados terminam nos dois valores sorteados sem alterar a soma',async()=>{
  const app=await setup();
  try{
    const {w}=app, doc=w.document;
    let next, pool, faces=[];
    w.CanvasRenderingContext2D=class {};
    const ctx=new Proxy({
      createLinearGradient:()=>({addColorStop(){}}),
      clearRect(){faces=[];},
      fillText(value){if(this.fillStyle==='#fff4d8')faces.push(value);}
    },{get:(obj,key)=>obj[key]??(()=>{})});
    doc.getElementById('skill-dice-animation').getContext=()=>ctx;
    w.requestAnimationFrame=cb=>{next=cb;return 1;};
    w.matchMedia=()=>({matches:false});
    w.addEventListener('season:roll',event=>{pool=event.detail.pool;});
    doc.querySelector('#combat-attacks .combat-roll-row button').click();
    const reveal=doc.getElementById('skill-dice-reveal');
    assert.equal(reveal.hidden,true);
    assert.equal(doc.getElementById('skill-dice-popup').classList.contains('total-revealed'),false);
    next(w.performance.now()+1400);
    assert.equal(reveal.hidden,false);
    assert.equal(doc.getElementById('skill-dice-popup').classList.contains('total-revealed'),true);
    assert.deepEqual(faces,Array.from(pool.dice,String));
    assert.deepEqual(app.sent.filter(p=>p.e==='rolagem_feita').at(-1).d.d10,pool.dice);
    assert.equal(doc.getElementById('skill-dice-number').textContent,String(pool.value));
    assert.equal(app.errors.length,0);
  }finally{app.dom.window.close();}
});

test('damage animation uses the actual types and shows the final total with modifiers',async()=>{
  const app=await setup();
  try{
    const {w}=app,doc=w.document;let faces=[],pool;
    w.CanvasRenderingContext2D=class {};
    const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),clearRect(){faces=[];},fillText(v){if(this.fillStyle==='#fff4d8')faces.push(v);}}, {get:(o,k)=>o[k]??(()=>{})});
    doc.getElementById('skill-dice-animation').getContext=()=>ctx;
    w.matchMedia=()=>({matches:true});
    w.addEventListener('season:roll',event=>{pool=event.detail.pool;});
    const state=w.SeasonSheet.getState();
    state.combat={move:6,defense:0,attacks:[{id:'mixed',name:'Teste de dano',skill:'CONFRONTO',damage:'1d4+2d6+3',attr:'none',mult:2}]};
    w.SeasonSheet.applyState(state);
    doc.querySelector('#combat-attacks .combat-roll-row button:nth-child(2)').click();
    assert.deepEqual(Array.from(pool.damageDice,d=>d.sides),[4,6,6]);
    assert.deepEqual(faces,Array.from(pool.damageDice,d=>String(d.value)));
    assert.equal(pool.value,pool.damageDice.reduce((n,d)=>n+d.value,3));
    assert.equal(doc.getElementById('skill-dice-reveal').hidden,false);
    assert.equal(doc.getElementById('skill-dice-number').textContent,String(pool.value));
    assert.equal(doc.getElementById('skill-dice-class').hidden,true);
    assert.equal(doc.getElementById('skill-dice-detail').hidden,true);
    assert.deepEqual(app.sent.filter(p=>p.e==='rolagem_feita').at(-1).d.damageDice,pool.damageDice);
    assert.equal(app.errors.length,0);
  }finally{app.dom.window.close();}
});

test('faceted damage dice settle on the real face for every common polyhedron',async()=>{
  const app=await setup();
  try{
    const {w}=app,canvas=w.document.getElementById('skill-dice-animation');
    const numbers=[],neighborNumbers=[],polygons=[];let points=0,revealed=false;
    w.CanvasRenderingContext2D=class {};
    const ctx=new Proxy({
      createLinearGradient:()=>({addColorStop(){}}),
      beginPath(){points=0;},moveTo(){points++;},lineTo(){points++;},
      fill(){polygons.push(points);},fillText(v){if(this.fillStyle==='#fff4d8')numbers.push(v);else neighborNumbers.push(v);}
    },{get:(o,k)=>o[k]??(()=>{})});
    canvas.getContext=()=>ctx;w.matchMedia=()=>({matches:true});
    const dice=[{sides:4,value:3},{sides:6,value:5},{sides:8,value:7},{sides:10,value:9},{sides:12,value:11},{sides:20,value:19}];
    w.OLDice.playDamage(canvas,dice,value=>{revealed=value;});
    assert.equal(revealed,true);
    assert.deepEqual(numbers,['3','5','7','9','11','19']);
    assert(polygons.length>=12,'the same solid polyhedra retain shaded facets');
    assert(neighborNumbers.length>0,'visible side-face values remain faint at rest');
    assert.equal(app.errors.length,0);
  }finally{app.dom.window.close();}
});

test('damage final value includes potency and flat modifiers exactly once on a critical',async()=>{
  const app=await setup();
  try{
    const {w}=app,doc=w.document;let pool;
    const state=w.SeasonSheet.getState();state.attrs.forca=3;
    state.combat={move:6,defense:0,attacks:[{id:'crit',name:'Teste crítico',skill:'CONFRONTO',damage:'2d4+2-1',attr:'forca',mult:2}]};
    w.SeasonSheet.applyState(state);w.Math.random=()=>.5;
    w.addEventListener('season:roll',event=>{pool=event.detail.pool;});
    const row=doc.querySelector('#combat-attacks .combat-roll-row');
    row.querySelector('button').click();doc.getElementById('skill-dice-popup').close();
    row.querySelector('button:nth-child(2)').click();
    assert.equal(pool.damageDice.length,4);assert.equal(pool.value,16);
    assert.equal(doc.getElementById('skill-dice-number').textContent,'16');
    assert.equal(doc.getElementById('skill-dice-reveal').hidden,false);
    assert.equal(app.sent.filter(p=>p.e==='rolagem_feita').at(-1).d.resultado,16);
  }finally{app.dom.window.close();}
});

test('damage d10 pair spins and settles with exactly one centered value per die',async()=>{
  const app=await setup();
  try{
    const {w}=app,canvas=w.document.getElementById('skill-dice-animation');
    const marks=[];let next,revealed=false;w.CanvasRenderingContext2D=class {};
    const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),clearRect(){marks.length=0;},translate(x,y){marks.push(['translate',x,y]);},scale(x,y){marks.push(['scale',x,y]);},fillText(v,x,y){marks.push([this.fillStyle==='#fff4d8'?'text':'side',v,x,y]);}}, {get:(o,k)=>o[k]??(()=>{})});
    canvas.getContext=()=>ctx;w.matchMedia=()=>({matches:false});w.requestAnimationFrame=fn=>{next=fn;return 1;};
    w.OLDice.playDamage(canvas,[{sides:10,value:2},{sides:10,value:1}],()=>{revealed=true;});
    assert.equal(revealed,false);assert.equal(typeof next,'function');
    next(w.performance.now()+1500);
    assert.equal(canvas.width,840);assert.equal(canvas.height,340);
    assert.deepEqual(marks.filter(m=>m[0]==='text'),[['text','2',0,0],['text','1',0,0]]);
    assert.equal(revealed,true);
  }finally{app.dom.window.close();}
});

test('damage dice keep one mesh throughout the final frames instead of crossfading icons',async()=>{
  const app=await setup();
  try{
    const {w}=app,canvas=w.document.getElementById('skill-dice-animation');
    let next,polygons=[],points=[],alphas=[],transforms=[];
    w.CanvasRenderingContext2D=class {};
    const ctx=new Proxy({
      createLinearGradient:()=>({addColorStop(){}}),
      clearRect(){polygons=[];transforms=[];},
      beginPath(){points=[];},moveTo(x,y){points.push([x,y]);},lineTo(x,y){points.push([x,y]);},
      fill(){polygons.push(points.slice());},transform(...args){transforms.push(args);}
    },{get:(o,k)=>o[k]??(()=>{}),set(o,k,v){if(k==='globalAlpha')alphas.push(v);o[k]=v;return true;}});
    canvas.getContext=()=>ctx;w.matchMedia=()=>({matches:false});w.requestAnimationFrame=fn=>{next=fn;return 1;};
    w.OLDice.playDamage(canvas,[{sides:6,value:4}],()=>{});
    const start=w.performance.now();
    next(start+1080);
    const before=polygons.find(p=>p.length===4);
    assert(before,'the cube is still made of square faces near rest');
    next(start+1400);
    assert.equal(polygons.length,1,'cube stops facing one square face');
    assert.equal(polygons[0].length,4);
    const [a,b]=polygons[0];assert(Math.abs(a[0]-b[0])<1e-8||Math.abs(a[1]-b[1])<1e-8,'face ends axis aligned');
    assert.equal(alphas.length,0,'no opacity crossfade between meshes');
    assert.equal(transforms.length,1);
    assert(Math.abs(transforms[0][4])<1e-8&&Math.abs(transforms[0][5])<1e-8,'result is centered on the front face');
  }finally{app.dom.window.close();}
});

test('action and damage 2d10 share the exact same settled geometry and centered results',async()=>{
  const app=await setup();
  try{
    const {w}=app,canvas=w.document.getElementById('skill-dice-animation');
    const marks=[];let done=0;w.CanvasRenderingContext2D=class {};
    const ctx=new Proxy({
      createLinearGradient:()=>({addColorStop(){}}),
      clearRect(){marks.length=0;},
      moveTo(...args){marks.push(['move',...args]);},
      lineTo(...args){marks.push(['line',...args]);},
      translate(...args){marks.push(['translate',...args]);},
      transform(...args){marks.push(['transform',...args]);},
      scale(...args){marks.push(['scale',...args]);},
      fillText(...args){marks.push([this.fillStyle==='#fff4d8'?'text':'side',...args]);}
    },{get:(o,k)=>o[k]??(()=>{})});
    canvas.getContext=()=>ctx;w.matchMedia=()=>({matches:true});
    w.OLDice.play(canvas,[3,9],()=>{done++;});
    const action=JSON.stringify(marks),dimensions=[canvas.width,canvas.height];
    assert.deepEqual(marks.filter(m=>m[0]==='text'),[['text','3',0,0],['text','9',0,0]]);
    w.OLDice.playDamage(canvas,[{sides:10,value:3},{sides:10,value:9}],()=>{done++;});
    assert.equal(JSON.stringify(marks),action);
    assert.deepEqual([canvas.width,canvas.height],dimensions);
    assert.equal(done,2);
  }finally{app.dom.window.close();}
});

test('catalogo dos 60 rituais explica efeitos e limitações sem mudar os dados de conjuração',()=>{
  const code=fs.readFileSync(path.join(root,'public/temporada/sheet.js'),'utf8');
  const rituals=JSON.parse(code.match(/const ritualCatalogOffline=(\[.*?\])\.map\(/)[1]);
  assert.equal(rituals.length,60);
  assert.equal(new Set(rituals.map(r=>r[0])).size,60);
  for(const [name,cost,range,duration,resistance,desc] of rituals){
    assert(desc.length>=150,name+' descrição detalhada');
    assert(Number.isInteger(cost)&&cost>0&&range&&duration&&resistance,name+' metadados');
  }
  const find=name=>rituals.find(r=>r[0]===name);
  assert.deepEqual(find('Cicatrização').slice(1,5),[3,'Toque','Instantâneo','—']);
  assert.match(find('Cicatrização')[5],/1d6 PV/);
  assert.match(find('Cicatrização')[5],/não estabiliza.*Morrendo/);
  assert.match(find('Correntes Invisíveis')[5],/Imobilizado.*movimento 0/);
  assert.match(find('Véu de Distorção')[5],/\+2 em Esquiva/);
  assert.match(find('Gravidade da Ausência')[5],/2d6.*Caído.*sucesso evita ambos/);
  assert.match(find('Réquiem dos Quatro Sinos')[5],/2d8.*1d4 PM/);
});

test('os rituais pertencem a uma das seis Matrizes e o catálogo permite filtrar por Matriz e Grau',async()=>{
 const code=fs.readFileSync(path.join(root,'public/temporada/sheet.js'),'utf8');
 const rituals=JSON.parse(code.match(/const ritualCatalogOffline=(\[.*?\])\.map\(/)[1]);
 const matrices=['Medo','Lembrança','Carne','Ruptura','Eco','Vazio'];
 assert.equal(rituals.length,60);
 for(const row of rituals)assert(matrices.includes(row[6]),row[0]);
 for(const m of matrices)assert(rituals.some(row=>row[6]===m),m);
 const app=await setup();
 try{
  const {w}=app,doc=w.document,filter=doc.getElementById('ritual-filter-element'),grade=doc.getElementById('ritual-filter-circle');
  const state=w.SeasonSheet.getState();state.rituals={known:['Cicatrização'],selected:'Cicatrização',cursedItemId:null};w.SeasonSheet.applyState(state);
  assert(doc.getElementById('ritual-saved-list').textContent.includes('Carne'));
  assert(doc.getElementById('ritual-detail-content').textContent.includes('Matriz Paranormal'));
  doc.getElementById('ritual-acquire').click();
  assert.equal(filter.hidden,false);
  assert.equal(doc.querySelectorAll('#ritual-catalog-list .ritual-catalog-entry').length,60);
  for(const m of matrices){
   filter.value=m;filter.dispatchEvent(new w.Event('change'));
   const cards=Array.from(doc.querySelectorAll('#ritual-catalog-list .ritual-catalog-entry'));
   assert.equal(cards.length,rituals.filter(row=>row[6]===m).length);
   assert(cards.every(card=>card.querySelector('.ritual-matrix-chip').textContent===m));
  }
  filter.value='Carne';filter.dispatchEvent(new w.Event('change'));grade.value='1';grade.dispatchEvent(new w.Event('change'));
  const cards=Array.from(doc.querySelectorAll('#ritual-catalog-list .ritual-catalog-entry'));
  assert.equal(cards.length,rituals.slice(0,20).filter(row=>row[6]==='Carne').length);
  cards.find(card=>card.textContent.includes('Cicatrização')).click();
  assert(doc.getElementById('ritual-catalog-preview').textContent.includes('Matriz Paranormal'));
  assert(doc.getElementById('ritual-catalog-preview').textContent.includes('Carne'));
  assert.deepEqual(Array.from(w.SeasonSheet.getState().rituals.known),['Cicatrização']);
  assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});

test('os 60 rituais exibem os seis sigilos de Matriz no catálogo e nos detalhes',async()=>{
 const app=await setup();
 try{
  const {w}=app,doc=w.document,slugs={Medo:'medo',Lembrança:'lembranca',Carne:'carne',Ruptura:'ruptura',Eco:'eco',Vazio:'vazio'};
  for(const slug of Object.values(slugs)){
   const bytes=fs.readFileSync(path.join(root,'public/temporada/assets/matrizes',slug+'-branco.png'));
   assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
   const palette=bytes.indexOf('PLTE');assert(palette>0);assert(bytes.subarray(palette+4,palette+4+bytes.readUInt32BE(palette-4)).every(n=>n===255),'white palette');
   assert(bytes.indexOf('tRNS')>0,'transparent PNG');
   assert(bytes.length>1000&&bytes.length<10000);
  }
  const state=w.SeasonSheet.getState();state.rituals={known:['Cicatrização'],selected:'Cicatrização',cursedItemId:null};w.SeasonSheet.applyState(state);
  assert.equal(doc.querySelector('#ritual-saved-list .ritual-matrix-sigil').getAttribute('src'),'/temporada/assets/matrizes/carne-branco.png');
  assert.equal(doc.querySelector('#ritual-detail-content .ritual-matrix-sigil').alt,'Símbolo de Carne');
  doc.getElementById('ritual-acquire').click();
  const cards=Array.from(doc.querySelectorAll('#ritual-catalog-list .ritual-catalog-entry'));
  assert.equal(cards.length,60);
  for(const card of cards){
   const matrix=card.querySelector('.ritual-matrix-chip').textContent;
   assert.equal(card.querySelector('.ritual-matrix-sigil').getAttribute('src'),'/temporada/assets/matrizes/'+slugs[matrix]+'-branco.png');
  }
  for(const matrix of Object.keys(slugs)){
   const card=Array.from(doc.querySelectorAll('#ritual-catalog-list .ritual-catalog-entry')).find(c=>c.querySelector('.ritual-matrix-chip').textContent===matrix);
   card.click();
   const img=doc.querySelector('#ritual-catalog-preview .ritual-matrix-sigil');
   assert.equal(img.getAttribute('src'),'/temporada/assets/matrizes/'+slugs[matrix]+'-branco.png');
   assert.equal(img.alt,'Símbolo de '+matrix);
  }
  assert.deepEqual(Array.from(w.SeasonSheet.getState().rituals.known),['Cicatrização']);
  assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});

test('action doubles use distinct outlines without affecting damage doubles or values',async()=>{
 const app=await setup();
 try{
  const {w}=app,canvas=w.document.getElementById('skill-dice-animation');
  w.CanvasRenderingContext2D=class {};w.matchMedia=()=>({matches:true});
  const edges=[],main=[],side=[],halos=[],fills=[];
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(stop,color){if(stop===0)fills.push(color);}}),clearRect(){edges.length=main.length=side.length=halos.length=fills.length=0;},stroke(){edges.push(this.strokeStyle);},fillText(v){(this.fillStyle==='#fff4d8'?main:side).push(v);if(this.shadowBlur>0)halos.push([v,this.shadowColor]);}}, {get:(o,k)=>o[k]??(()=>{})});
  canvas.getContext=()=>ctx;
  for(const [pair,style,edge] of [[[2,3],'normal','#f5bc86'],[[5,5],'double','#ff837d'],[[1,1],'double-one','#ff4059']]){
   assert.equal(w.OLDice.actionStyle(pair),style);
   w.OLDice.play(canvas,pair,()=>{});
   assert(edges.every(x=>x===edge));assert.deepEqual(main,pair.map(String));assert(side.length>0);
   assert.deepEqual(halos,style==='normal'?[]:pair.map(v=>[String(v),style==='double-one'?'#ff394a':'#ffada0']));
   assert(fills.length>0);if(style==='double')assert(fills.every(x=>x.startsWith('hsl(1 94% ')));if(style==='double-one')assert(fills.every(x=>x.startsWith('hsl(-10 89% ')));
  }
  w.OLDice.playDamage(canvas,[{sides:10,value:1},{sides:10,value:1}],()=>{});
  assert(edges.every(x=>x==='#f5bc86'));assert.deepEqual(main,['1','1']);assert.deepEqual(halos,[]);assert(fills.every(x=>/^hsl\((12|27) /.test(x)));
  assert.equal(w.OLDice.actionStyle([1]),'normal');
 }finally{app.dom.window.close();}
});

test('habilidades pagas não exigem nova cena e Analista usa PM e Insight',async()=>{
 const app=await setup({solo:true});try{
  const {w}=app,d=w.document,api=w.SeasonSheet,el=id=>d.getElementById(id);
  const card=name=>[...el('exilio-abilities-cards').querySelectorAll('button')].find(b=>b.querySelector('strong')?.textContent===name);
  api.applyState({...api.getState(),origin:'Vanguarda',paranormalInfluence:7,resources:{life:{current:30,max:70},sanity:{current:20,max:70}},exilioResourceLedger:{life:35,sanity:21,ip:7,klass:'Vanguarda'},exilioManagement:{uses:{'Vanguarda:Determinação Inabalável':{scope:'cena',count:1}},conditions:[],history:[],notes:''}});
  card('Determinação Inabalável').click();assert.equal(el('exilio-use-cost'),null);assert.match(el('exilio-use-ability').textContent,/3 PM$/);
  assert(!el('exilio-use-ability').disabled);
  const before=api.getState().resources.sanity.current;
  let prompts=0;w.confirm=()=>{prompts++;return false;};
  el('exilio-use-ability').click();assert(!el('exilio-detail-dialog').open);
  el('exilio-use-ability').click();assert.equal(api.getState().resources.sanity.current,before-3);
  card('Determinação Inabalável').click();el('exilio-use-ability').click();assert(!el('exilio-detail-dialog').open);
  assert.equal(prompts,0,'activation never asks for confirmation');
  assert.equal(api.getState().resources.sanity.current,before-6);assert(el('exilio-use-reset').hidden);
  const depleted=api.getState();depleted.resources.sanity.current=1;api.applyState(depleted);
  card('Determinação Inabalável').click();assert(el('exilio-use-ability').disabled);el('exilio-use-ability').click();assert(el('exilio-detail-dialog').open);assert.equal(api.getState().resources.sanity.current,1);
  assert.equal(prompts,0);w.confirm=()=>true;
  el('exilio-detail-dialog').close();
  api.applyState({...api.getState(),origin:'Analista',paranormalInfluence:1,exilioInsights:0,exilioPD:{current:3},resources:{life:{current:20,max:40},sanity:{current:10,max:40}},exilioResourceLedger:{life:3,sanity:5,ip:1,klass:'Analista'}});
  card('Leitura de Cena').click();assert.match(el('exilio-use-ability').textContent,/2 PM$/);const pm=api.getState().resources.sanity.current;
  el('exilio-use-ability').click();assert.equal(api.getState().resources.sanity.current,pm-2);assert.equal(api.getState().exilioPD.current,3);
  assert(!el('exilio-detail-dialog').open);let insightConfirmCalls=0;const originalConfirm=w.confirm;w.confirm=()=>{insightConfirmCalls++;return false;};try{el('exilio-pd-sheet-plus').click();assert.equal(insightConfirmCalls,0);assert.equal(api.getState().exilioInsights,1);}finally{w.confirm=originalConfirm;}assert.equal(el('exilio-pd-widget').dataset.current,'1');assert.equal(el('exilio-pd-widget').dataset.max,'1');assert.equal(el('exilio-pd-sheet-value').textContent,'1 / 1');
  card('Leitura de Cena').click();assert.match(el('exilio-use-ability').textContent,/0 PM$/);el('exilio-use-ability').click();
  assert.equal(api.getState().resources.sanity.current,pm-2);assert.equal(api.getState().exilioInsights,0);assert.equal(el('exilio-pd-widget').dataset.current,'0');assert(!el('exilio-detail-dialog').open);card('Leitura de Cena').click();assert.match(el('exilio-use-ability').textContent,/2 PM$/);
  assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});

test('fundo novo da primeira aba mantém proporção e atributos identificáveis',()=>{
 const css=fs.readFileSync(path.join(root,'public/temporada/v3-atributos.css'),'utf8');
 const html=fs.readFileSync(path.join(root,'public/ficha-temporada.html'),'utf8');
 const asset=fs.readFileSync(path.join(root,'public/temporada/assets/fundo-vestigios-nucleo.webp'));
 assert.equal(asset.toString('ascii',0,4),'RIFF');
 assert.equal(asset.toString('ascii',8,12),'WEBP');
 assert.equal(asset.toString('ascii',12,16),'VP8X');
 assert.equal(asset.readUIntLE(24,3)+1,1920);
 assert.equal(asset.readUIntLE(27,3)+1,909);
 assert(css.includes("url('/temporada/assets/fundo-vestigios-nucleo.webp') left top/1920px 909px"));
 assert(html.includes('class="sheet vestigios-original vestigios-nucleo"'));
 assert(!css.includes('fundo-exilio-t2-20261111.webp'));
 for(const name of ['FORÇA','AGILIDADE','VIGOR','INTELECTO','PRESENÇA'])assert(html.includes('data-attribute-label="'+name+'"'));
});

test('migra seis atributos para cinco sem apagar recursos nem escolhas de avanço',async()=>{
 const app=await setup({solo:true});try{
  const {w}=app,api=w.SeasonSheet,d=w.document;
  const original={...api.getState(),attributeSchema:undefined,origin:'Vanguarda',paranormalInfluence:3,attrs:{forca:0,agilidade:0,vigor:0,intelecto:0,presenca:0,potencia:2,destreza:1,constituicao:3,raciocinio:1,consciencia:2,expressao:4},resources:{life:{current:17,max:40},sanity:{current:12,max:35}},exilioResourceLedger:{life:15,sanity:9,ip:3,klass:'Vanguarda'},exilioProgression:{attrs:{3:'consciencia'}},combat:{move:6,defense:0,attacks:[{id:'old',name:'Teste',skill:'CONFRONTO',damage:'1d6',attr:'potencia',attackAttribute:'destreza'}]}};
  api.applyState(original);
  const next=api.getState();
  assert.deepEqual(JSON.parse(JSON.stringify(next.attrs)),{forca:2,agilidade:1,vigor:3,intelecto:1,presenca:4});
  assert.equal(next.legacyAttributes.consciencia,2);assert.equal(next.legacyAttributes.expressao,4);
  assert.deepEqual(JSON.parse(JSON.stringify(next.resources)),JSON.parse(JSON.stringify(original.resources)));
  assert.equal(next.exilioProgression.attrs[3],'presenca');
  assert.equal(next.combat.attacks[0].attr,'forca');assert.equal(next.combat.attacks[0].attackAttribute,'agilidade');
  assert.equal(d.querySelectorAll('.v3-attributes').length,5);
  api.applyState(next);assert.deepEqual(JSON.parse(JSON.stringify(api.getState().attrs)),JSON.parse(JSON.stringify(next.attrs)));
  assert.equal(api.project().attrs.attr_pre,4);assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});


test('fundo oficial Núcleo não é sobrescrito por fundo legado importado',async()=>{
 const app=await setup({solo:true});try{
  const {w}=app,api=w.SeasonSheet,sheet=w.document.getElementById('sheet');
  const old='data:image/webp;base64,UklGRg==';
  sheet.style.setProperty('background','red','important');
  api.applyState({...api.getState(),exilioBackground:old,exilioBackgroundVersion:'20261110'});
  assert(sheet.classList.contains('vestigios-nucleo'));
  assert.equal(sheet.style.getPropertyValue('background'),'');
  assert.equal(api.getState().exilioBackground,old);
  assert.equal(api.getState().exilioBackgroundVersion,'20261110');
  assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});


test('kits incluem utilitários pertinentes e revisão explícita não duplica itens',async()=>{
 const app=await setup({solo:true});try{
  const {w}=app,api=w.SeasonSheet,d=w.document;
  const pick=name=>{d.getElementById('char-occupation').click();[...d.querySelectorAll('#occupation-list .occupation-card')].find(b=>b.querySelector('strong').textContent===name).click();};
  pick('Médico');let state=api.getState();assert(state.inventory.items.some(i=>i.image==='catalog:util-kit-medico'));
  state.inventory.items=state.inventory.items.filter(i=>i.name!=='Estojo de Primeiro Socorros');
  state.occupationStarterKit.items=state.occupationStarterKit.items.filter(i=>i.name!=='Estojo de Primeiro Socorros');
  api.applyState(state);assert(!api.getState().inventory.items.some(i=>i.name==='Estojo de Primeiro Socorros'));
  pick('Médico');assert.equal(api.getState().inventory.items.filter(i=>i.name==='Estojo de Primeiro Socorros').length,1);
  pick('Médico');assert.equal(api.getState().inventory.items.filter(i=>i.name==='Estojo de Primeiro Socorros').length,1);
  pick('Mecânico');assert(api.getState().inventory.items.some(i=>i.image==='catalog:util-ferramentas'));
  pick('Religioso');assert(api.getState().inventory.items.some(i=>i.image==='catalog:util-componentes-ritualisticos'));
 }finally{app.dom.window.close();}
});

test('popups separam atributos técnicos da descrição e preservam as regras ao editar',async()=>{
 const app=await setup({solo:true});try{
  const {w}=app,api=w.SeasonSheet,d=w.document,el=id=>d.getElementById(id);
  const stats='Dano: 3d8\nCrítico: ×2\nAtaques: 2\nAlcance: Curto\nPerícia: PONTARIA\nMunição: Curta\nCapacidade: 10\nEspaços: 1';
  const weapon={id:'test-weapon',name:'Pistola Semiautomática',type:'weapon',weight:1,quantity:1,location:'equipment',image:'catalog:18',description:'Item de teste.\n'+stats};
  api.applyState({...api.getState(),inventory:{items:[weapon],equipped:{weapon:weapon.id}}});
  el('inventory-grid').querySelector('.item-slot.filled').click();
  assert(el('inventory-details').open);
  assert.equal(el('inventory-details-description').textContent,'Item de teste.');
  assert.equal(el('inventory-details-stats').children.length,8);
  const stat=(label)=>[...el('inventory-details-stats').children].find(node=>node.querySelector('dt').textContent===label)?.querySelector('dd').textContent;
  assert.equal(stat('Dano'),'3d8');assert.equal(stat('Capacidade'),'10');
  el('inventory-details-edit').click();
  assert.equal(el('inventory-description').value,'Item de teste.');
  assert.equal(el('inventory-editor-stat-fields').querySelector('[data-item-stat="Dano"]').value,'3d8');
  el('inventory-description').value='Observação revisada.';
  el('inventory-form').dispatchEvent(new w.Event('submit',{cancelable:true}));
  const saved=api.getState().inventory.items.find(i=>i.id===weapon.id);
  assert(saved.description.includes('Dano: 3d8'));assert(saved.description.includes('Capacidade: 10'));assert(saved.description.startsWith('Observação revisada.'));
  el('inventory-grid').querySelector('.item-slot.filled').click();
  assert.equal(el('inventory-details-description').textContent,'Observação revisada.');assert.equal(stat('Dano'),'3d8');
  el('inventory-details-close').click();
  el('inventory-grid').querySelector('.add-item').click();
  const card=[...el('item-catalog-list').querySelectorAll('.item-catalog-card')].find(c=>c.querySelector('h3').textContent==='Pistola Semiautomática');
  assert(card.querySelector('.item-stat-grid'));assert.equal(card.querySelector('.item-stat-primary dd').textContent,'3d8');
  assert(card.querySelector('.item-catalog-narrative').hidden);
  assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});


test('estojo renomeado preserva itens antigos, quantidade e concessão inicial; rádio está no catálogo',async()=>{
 const app=await setup({solo:true});try{
  const {w}=app,api=w.SeasonSheet,d=w.document;
  const pick=name=>{d.getElementById('char-occupation').click();[...d.querySelectorAll('#occupation-list .occupation-card')].find(b=>b.querySelector('strong').textContent===name).click();};
  pick('Médico');const state=api.getState();const kit=state.inventory.items.find(i=>i.image==='catalog:util-kit-medico');assert(kit);const id=kit.id;kit.name='Kit Médico';kit.quantity=2;state.occupationStarterKit.items.find(i=>i.id===id).name='Kit Médico';api.applyState(state);
  let next=api.getState();assert.equal(next.inventory.items.find(i=>i.id===id).name,'Estojo de Primeiro Socorros');assert.equal(next.inventory.items.find(i=>i.id===id).quantity,2);assert.equal(next.occupationStarterKit.items.find(i=>i.id===id).name,'Estojo de Primeiro Socorros');
  pick('Médico');next=api.getState();assert.equal(next.inventory.items.filter(i=>i.name==='Estojo de Primeiro Socorros').length,1);assert.equal(next.inventory.items.find(i=>i.id===id).quantity,2);
  d.getElementById('inventory-grid').querySelector('.add-item').click();const cards=[...d.querySelectorAll('#item-catalog-list .item-catalog-card')];const radio=cards.find(c=>c.querySelector('h3').textContent==='Rádio');assert(radio);assert(radio.textContent.includes('mesma frequência'));assert.equal(app.errors.length,0);
 }finally{app.dom.window.close();}
});
