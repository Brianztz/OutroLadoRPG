const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
test('Campanha saiu do Escudo e a busca da aba Regras continua funcionando',()=>{
 const dom=new JSDOM(read('public/mestre-temporada.html'),{runScripts:'outside-only'});
 try{
  const w=dom.window,d=w.document;
  assert.equal(d.querySelector('[data-master-tab="campaign"],#master-tab-campaign,#campaign-editor'),null);
  w.eval(read('public/master-rules.js'));
  w.MasterRules.render();
  const search=d.getElementById('campaign-rule-search');
  const results=d.getElementById('campaign-rules-grid');
  const filters=[...d.querySelectorAll('.master-rule-filter')];
  assert.equal(results.querySelectorAll('h3').length,7);
  const combat=filters.find(button=>button.textContent==='Combate');
  combat.click();
  assert.equal(combat.getAttribute('aria-pressed'),'true');
  assert.deepEqual([...results.querySelectorAll('h3')].map(title=>title.textContent),['Combate']);
  search.value='iniciativa';
  search.dispatchEvent(new w.Event('input'));
  assert.deepEqual([...results.querySelectorAll('h4')].map(title=>title.textContent),['Iniciativa']);
  search.value='Sangramento';
  search.dispatchEvent(new w.Event('input'));
  assert.match(results.textContent,/Nenhuma regra encontrada/);
  filters.find(button=>button.textContent==='Todas').click();
  assert.match(results.textContent,/Sangramento/);
 }finally{dom.window.close();}
});

test('novas ferramentas usam a paleta oficial de Vestígios sem mudar as abas existentes',()=>{
 const html=read('public/mestre-temporada.html'),css=read('public/master-campaign.css'),sheet=read('public/ficha-temporada.html');
 const theme=read('public/temporada/master-theme.css');
 for(const token of ['--season-panel','--season-dark','--season-line','--season-cream','--season-red','--season-ember']){
  assert(theme.includes(token+':'));assert(css.includes('var('+token+','));
 }
 assert(!/#(?:090f19|152331|273d50|344b60|111b27|0f1924|3b5164)\b/i.test(css));
 for(const tab of ['combat','monsters','clues','lumina','rules'])assert(html.includes('data-master-tab="'+tab+'"'));
 assert(html.indexOf('master-campaign.css?v=paleta-vestigios-20261128')<html.indexOf('</head>'));
 assert(sheet.includes('master-campaign.css?v=paleta-vestigios-20261128'));
});

test('Condição lista as opções da ficha e envia a duração ao jogador escolhido', async () => {
  const html = read('public/mestre-temporada.html');
  const dom = new JSDOM(html,{runScripts:'outside-only'});
  try {
    const w = dom.window, doc = w.document;
    w.HTMLDialogElement.prototype.showModal = function(){this.open=true;};
    w.eval(read('public/master-rules.js'));
    const calls=[];
    w.savedPlayerSheets=[{code:'P1',name:'Ana'},{code:'P2',name:'Bia'}];
    w.connectedPlayers=new Map();
    w.refreshSavedPlayerSheets=async()=>{};
    w.masterTableCode='MESA';
    w.normalizeCatalogText=value=>value.toLowerCase();
    w.OLFirebase={seasonScopedTable:()=> 'T2_MESA'};
    w.OLNative={grantCharacterContent:async (...args)=>calls.push(args)};
    w.eval(html.slice(html.indexOf('const conditionDialog ='),html.indexOf('const equipmentDialog =')));
    doc.querySelector('.equipment-launch #condition-button').click();
    const cards=[...doc.querySelectorAll('.condition-card')];
    const official=JSON.parse(read('public/temporada/sheet.js').match(/const officialConditions=(.+?)\.map/)[1]);
    assert.deepEqual(cards.map(card=>card.querySelector('strong').textContent),official.map(c=>c[1]));
    assert(cards.every(card=>card.querySelector('span').textContent.length>0));
    assert.equal(calls.length,0);
    doc.querySelector('#condition-filters button:nth-child(2)').click();
    const search=doc.getElementById('condition-search');
    search.value='Lento';
    search.dispatchEvent(new w.Event('input'));
    const card=doc.querySelector('.condition-card');
    card.click();
    assert.equal(doc.getElementById('condition-title').textContent,'Lento');
    assert.equal(doc.getElementById('condition-effect').textContent,card.querySelector('span').textContent);
    assert.equal(calls.length,0);
    doc.getElementById('condition-player').value='P2';
    doc.getElementById('condition-remaining').value='2';
    doc.getElementById('condition-send').click();
    await Promise.resolve();
    assert.deepEqual(JSON.parse(JSON.stringify(calls[0].slice(0,4))),['T2_MESA',['P2'],'condition',{name:'Lento',scope:'turno',remaining:2}]);
  } finally {dom.window.close();}
});
