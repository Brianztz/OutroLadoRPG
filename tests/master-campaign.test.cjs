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
 for(const tab of ['combat','monsters','equipment','clues','lumina','rules'])assert(html.includes('data-master-tab="'+tab+'"'));
 assert(html.indexOf('master-campaign.css?v=paleta-vestigios-20261128')<html.indexOf('</head>'));
 assert(sheet.includes('master-campaign.css?v=paleta-vestigios-20261128'));
});
