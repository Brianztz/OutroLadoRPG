const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const css=fs.readFileSync(path.join(root,'public/temporada/sheet.css'),'utf8');
const mobile=fs.readFileSync(path.join(root,'public/temporada/mobile.css'),'utf8');
const html=fs.readFileSync(path.join(root,'public/ficha-temporada.html'),'utf8');
test('detalhes de ritual ocupam a coluna direita sem ultrapassar o canvas',()=>{
 const match=css.match(/#ritual-detail-panel\{left:(\d+)px;top:(\d+)px;width:(\d+)px;height:(\d+)px;display:flex;flex-direction:column\}/);
 assert(match);const [,left,top,width,height]=match.map(Number);
 assert(height>=690);assert(top+height<=909);assert(left+width<=1920);
 assert(css.includes('#ritual-canvas:has(#ritual-detail-panel:not(.ritual-detail-closed)) #ritual-cursed{visibility:hidden}'));
 assert(css.includes('#ritual-detail-panel #ritual-detail-content{flex:1 1 auto;min-height:0;max-height:none;overflow-y:auto}'));
 assert.match(html,/id="ritual-detail-panel" class="ritual-detail-closed"/);
 assert.match(mobile,/#ritual-detail-content\{\s*min-height:160px;\s*max-height:none;/);
});

test('painel de conjuração separa modulação, ação principal e remoção',()=>{
 const js=fs.readFileSync(path.join(root,'public/temporada/sheet.js'),'utf8');
 assert(js.includes("controls.className='ritual-control-card'"));
 assert(js.includes("select.id='ritual-modulation-select'"));
 assert(js.includes("label.htmlFor='ritual-modulation-select'"));
 assert(js.includes("actions.append(cast)"));
 assert(js.includes("actions.append(remove);controls.append(actions);panel.append(controls)"));
 for(const klass of ['ritual-control-card','ritual-cast-action','ritual-remove-action','exilio-ritual-modulation'])assert(css.includes('#ritual-detail-content')&&css.includes('.'+klass));
 assert(js.includes("state.resources.sanity.current=current-ritual.costPM-modulationPM"));
});
