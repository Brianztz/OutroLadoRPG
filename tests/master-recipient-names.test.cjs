const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {JSDOM}=require('jsdom');
const html=fs.readFileSync(path.join(__dirname,'../public/mestre-temporada.html'),'utf8');
const extract=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i);return html.slice(i,j);};
test('destinatários mostram nomes, mas preservam códigos únicos e seleção offline',()=>{
 const dom=new JSDOM(html);try{
 const {document,Option}=dom.window;const a='J123456789ABC',b='J987654321DEF';
 const select=document.getElementById('condition-player');
 const ctx=vm.createContext({document,Option,conditionPlayer:select,savedPlayerSheets:[{code:a,name:'Carlos'},{code:b,name:b}],connectedPlayers:new Map(),updateCatalogRecipientButton(){},savedPlayerSheetsLoading:false});
 vm.runInContext(extract('function recipientDisplayName(', 'function refreshConditionDuration(')+extract('function renderCatalogRecipients(', 'function toggleAllCatalogRecipients('),ctx);
 ctx.refreshConditionPlayers();assert.deepEqual([...select.options].map(o=>o.textContent),['Escolha um jogador','Carlos','Personagem sem nome']);
 select.value=b;ctx.refreshConditionPlayers();assert.equal(select.value,b);
 ctx.renderCatalogRecipients();const list=document.getElementById('catalog-recipient-list');assert(!list.textContent.includes(a));assert(!list.textContent.includes(b));assert.match(list.textContent,/Carlos/);assert.deepEqual([...list.querySelectorAll('input')].map(x=>x.value).sort(),[a,b].sort());
 assert(html.includes("OLNative.grantCharacterContent(physical, [code], 'condition'"));assert(html.includes("map(input=>input.value)"));
 assert(!html.includes("'Código: ' + code + ' · '"));
 }finally{dom.window.close();}
});
