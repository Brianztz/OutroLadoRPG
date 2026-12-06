const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {JSDOM}=require('jsdom');
const html=fs.readFileSync(path.join(__dirname,'../public/mestre-temporada.html'),'utf8');
const extract=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i);return html.slice(i,j);};
test('destinatários mostram nomes, mas preservam códigos únicos e seleção offline',()=>{
 const dom=new JSDOM(html);try{
 const {document}=dom.window;const a='J123456789ABC',b='J987654321DEF';
 const select=document.getElementById('condition-player');
 const cards=document.getElementById('condition-player-cards');const send=document.getElementById('condition-send');
 const ctx=vm.createContext({document,conditionPlayer:select,conditionPlayerCards:cards,conditionSend:send,conditionSending:false,savedPlayerSheets:[{code:a,name:'Carlos'},{code:b,name:b}],connectedPlayers:new Map(),updateCatalogRecipientButton(){},savedPlayerSheetsLoading:false});
 vm.runInContext(extract('function recipientDisplayName(', 'function chooseCondition(')+extract('function renderCatalogRecipients(', 'function toggleAllCatalogRecipients('),ctx);
 ctx.refreshConditionPlayers();assert.deepEqual([...cards.querySelectorAll('strong')].map(o=>o.textContent),['Carlos','Personagem sem nome']);assert(send.disabled);
 assert(!cards.textContent.includes(a));assert(!cards.textContent.includes(b));cards.querySelectorAll('button')[1].click();assert.equal(select.value,b);assert(!send.disabled);ctx.refreshConditionPlayers();assert.equal(select.value,b);assert.equal(cards.querySelectorAll('button')[1].getAttribute('aria-pressed'),'true');
 assert.equal(document.getElementById('condition-scope'),null);assert.equal(document.getElementById('condition-remaining'),null);
 ctx.renderCatalogRecipients();const list=document.getElementById('catalog-recipient-list');assert(!list.textContent.includes(a));assert(!list.textContent.includes(b));assert.match(list.textContent,/Carlos/);assert.deepEqual([...list.querySelectorAll('input')].map(x=>x.value).sort(),[a,b].sort());
 assert.equal(list.querySelectorAll('.condition-player-card').length,2);assert.equal(list.querySelectorAll('.condition-player-info strong').length,2);assert.equal(list.querySelectorAll('.condition-player-info small').length,2);
 const first=list.querySelector('input');first.checked=true;ctx.renderCatalogRecipients();assert.equal(list.querySelector('input:checked').value,first.value);
 assert(html.includes("OLNative.grantCharacterContent(physical, [code], 'condition'"));assert(html.includes("map(input=>input.value)"));
 assert(!html.includes("'Código: ' + code + ' · '"));
 }finally{dom.window.close();}
});
