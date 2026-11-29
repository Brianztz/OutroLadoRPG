const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('campaign notebook creates linked records and stages only explicit public content',async()=>{
 const dom=new JSDOM(read('public/mestre-temporada.html'),{runScripts:'outside-only',url:'https://example.test/mestre-temporada.html?mesa=A'});
 try{
  const w=dom.window,d=w.document,el=id=>d.getElementById(id);
  w.masterTableCode='A';w.masterCluesState=[{id:'clue1',title:'Documento secreto',desc:'Segredo que não deve ser exibido'}];
  w.OLFirebase={seasonScopedTable:table=>'T2_'+table};w.confirm=()=>true;
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;};
  let notebook={sessions:[],mysteries:[],npcs:[]},stage={scene:null,presentation:null},revision='',stageRevision='',writes=[];
  w.OLNative={readMasterPlanner:async table=>({data:notebook,revision}),writeMasterPlanner:async(table,rev,data)=>{assert.equal(table,'T2_A');assert.equal(rev,revision);notebook=JSON.parse(JSON.stringify(data));revision='v1';return {data:notebook,revision};},readTableStage:async()=>({data:stage,revision:stageRevision}),writeTableStage:async(table,rev,data)=>{assert.equal(table,'T2_A');assert.equal(rev,stageRevision);stage=JSON.parse(JSON.stringify(data));stageRevision='stage1';writes.push(stage);return {data:stage,revision:stageRevision};}};
  w.eval(read('public/master-campaign.js'));
  w.MasterCampaign.open();await tick();
  el('campaign-add').click();el('campaign-record-title').value='Primeira sessão';el('campaign-record-detail').value='Cobaia secreta';
  el('campaign-record-links').options[0].selected=true;
  el('campaign-editor-form').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();
  assert.equal(notebook.sessions[0].title,'Primeira sessão');
  assert.deepEqual(notebook.sessions[0].links,['clue:clue1']);
  assert.match(el('campaign-grid').textContent,/Documento secreto/);
  d.querySelector('[data-campaign-view="stage"]').click();await tick();
  el('campaign-clue').value='clue1';el('campaign-clue').dispatchEvent(new w.Event('change'));
  assert.equal(el('campaign-presentation-text').value,'');
  el('campaign-presentation-text').value='Texto revelado';
  el('campaign-show').click();await tick();
  assert.equal(stage.presentation.text,'Texto revelado');assert(!JSON.stringify(writes).includes('Cobaia secreta'));assert(!JSON.stringify(writes).includes('Segredo que não'));
  el('campaign-hide').click();await tick();assert.equal(stage.presentation,null);
  w.MasterCampaign.rules();el('campaign-rule-search').value='Sangramento';el('campaign-rule-search').dispatchEvent(new w.Event('input'));assert.match(el('campaign-rules-grid').textContent,/Sangramento/);
 }finally{dom.window.close();}
});

test('novas ferramentas usam a paleta oficial de Vestígios sem mudar as abas existentes',()=>{
 const html=read('public/mestre-temporada.html'),css=read('public/master-campaign.css'),sheet=read('public/ficha-temporada.html');
 const theme=read('public/temporada/master-theme.css');
 for(const token of ['--season-panel','--season-dark','--season-line','--season-cream','--season-red','--season-ember']){
  assert(theme.includes(token+':'));assert(css.includes('var('+token+','));
 }
 assert(!/#(?:090f19|152331|273d50|344b60|111b27|0f1924|3b5164)\b/i.test(css));
 for(const tab of ['combat','monsters','equipment','clues','lumina','campaign','rules'])assert(html.includes('data-master-tab="'+tab+'"'));
 assert(html.indexOf('master-campaign.css?v=paleta-vestigios-20261128')<html.indexOf('</head>'));
 assert(sheet.includes('master-campaign.css?v=paleta-vestigios-20261128'));
});
