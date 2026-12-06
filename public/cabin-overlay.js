/* Public spectator HUD: rendered from the master's selected cabin system. */
(function(){
'use strict';
const spec={light:{title:'Luz',icon:'ϟ',subtitle:'Circuito elétrico'},fire:{title:'Lareira',icon:'♨',subtitle:'Calor e ventilação'},water:{title:'Água',icon:'≈',subtitle:'Pressão da tubulação'}};
const root=()=>document.getElementById('cabin-overlay');
const node=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
const number=(v,max=100)=>Math.max(0,Math.min(max,Math.floor(Number(v)||0)));
const status=s=>s.status==='success'?'Restaurado':s.status==='failure'?'Falhou':s.round?'Em andamento':'Aguardando';
function meter(label,value,max,kind=''){
    const wrap=node('div','','co-meter '+kind),head=node('div','','co-meter-head'),track=node('div','','co-track'),fill=node('div','','co-fill');
    head.append(node('span',label),node('strong',value+' / '+max));
    fill.style.width=Math.max(0,Math.min(100,100*value/max))+'%';track.append(fill);wrap.append(head,track);return wrap;
}
function diceRow(values,locked=[]){
    const row=node('div','','co-dice');
    for(const [i,[label,value]] of values.entries()){const die=node('div','','co-die');if(locked[i])die.classList.add('held');die.append(node('small',label),node('strong',value==null?'–':String(value)));row.append(die);}
    return row;
}
let overlayBaseline=true,overlayTable='';
function clear(reset=true){if(reset)overlayBaseline=true;const el=root();if(el){el.hidden=true;el.replaceChildren();}}
function render(data){
    const el=root();if(!el)return;
    const all=Array.isArray(data?.systems)?data.systems.filter(s=>Object.hasOwn(spec,s.key)):[];
    if(overlayBaseline||overlayTable!==data?.mesa){overlayBaseline=false;overlayTable=data?.mesa;for(const system of all)window.MechanicDice?.restoreRoll(system.lastRoll);}
    const game=all.find(s=>s.key===data.active);
    if(!data?.visible||!game){clear(false);return;}
    el.dataset.system=game.key;
    el.dataset.status=game.status;
    const head=node('header','','co-header'),brand=node('div');
    brand.append(node('small','VESTÍGIOS  /  CONSERTO DA CABANA','co-kicker'),node('h2',spec[game.key].title));
    head.append(node('span',spec[game.key].icon,'co-icon'),brand,node('span','AO VIVO','co-live'));
    const body=node('div','','co-body');
    body.append(node('p',spec[game.key].subtitle,'co-subtitle'));
    const team=Array.isArray(game.team)?game.team.filter(x=>typeof x==='string').slice(0,2):[];
    body.append(node('p',team.length?team.join('  ·  '):'Aguardando equipe','co-team'));
    const limit=game.key==='fire'?4:3,round=number(game.round,limit);
    body.append(meter(game.key==='light'?'Tentativas utilizadas':'Rodadas',round,limit,'round'));
    const p=game.pending;
    let tray=null;
    if(game.key==='light'){
        const values=Array.isArray(game.dice)?game.dice.slice(0,4).map(v=>number(v,6)):[];
        // Consecutive distinct values, regardless of their positions.
        const unique=new Set(values.filter(n=>Number.isInteger(n)&&n>=1&&n<=6));let run=0;
        for(let start=1;start<=6;start++){let n=start;while(unique.has(n))n++;run=Math.max(run,n-start);}
        tray=diceRow(Array.from({length:4},(_,i)=>['D6',values[i]]),game.locked||[]);
        body.append(meter('Sequência elétrica',Math.min(3,run),3,'light'),tray);
    }else if(game.key==='fire'){
        body.append(meter('Calor',number(game.heat,40)+number(p?.heat,8),12,'heat'),meter('Fumaça',Math.max(0,number(game.smoke,40)+number(p?.smoke,4)-number(p?.vent,30)),8,'smoke'));
        if(p){tray=diceRow([['D8 · CALOR',p.action==='feed'?p.heat:null],['D4 · FUMAÇA',p.action==='feed'?p.smoke:null],['D6 · VENTILAÇÃO',p.action==='vent'?p.vent:null]]);body.append(tray);}
    }else{
        body.append(meter('Rodadas estáveis',number(game.hits,2),2,'water'));
        if(p){tray=diceRow([['D12 · PRESSÃO',p.base],['D4 · AJUSTE',p.offset]]);body.append(tray);}
        const pressure=p?number(p.pressure,24):null,readout=node('div','','co-pressure');
        readout.append(node('small','PRESSÃO  ·  FAIXA IDEAL 7–9'),node('strong',pressure===null?'–':String(pressure)),node('small',pressure===null?'Aguardando rolagem':pressure>=7&&pressure<=9?'ESTÁVEL':pressure<7?'PRESSÃO BAIXA':'PRESSÃO ALTA'));
        const scale=node('div','','co-scale');const max=Math.max(16,pressure||0);
        for(let i=0;i<=max;i++){const tick=node('span',String(i),i>=7&&i<=9?'ideal':'');if(i===pressure)tick.classList.add('current');scale.append(tick);}readout.append(scale);body.append(readout);
    }
    body.append(node('div',game.status==='success'?'SISTEMA RESTABELECIDO':game.status==='failure'?'TENTATIVA ENCERRADA':game.busy?'SINCRONIZANDO':p?'RESULTADO PENDENTE DE CONFIRMAÇÃO':status(game).toUpperCase(),'co-status'));
    const foot=node('footer','','co-footer');
    const summary=node('div','','co-summary-head');summary.append(node('span','CABANA'),node('strong',all.filter(s=>s.status==='success').length+' / 3 SISTEMAS'));foot.append(summary);
    const overview=node('div','','co-overview');
    for(const key of Object.keys(spec)){const s=all.find(x=>x.key===key),item=node('div','','co-system');item.dataset.status=s?.status||'ready';if(key===game.key)item.classList.add('active');item.append(node('span',spec[key].icon),node('strong',spec[key].title),node('small',s?status(s):'Aguardando'));overview.append(item);}
    foot.append(overview);
    el.replaceChildren(head,body,foot);el.hidden=false;
    if(tray)window.MechanicDice?.cabin(body,tray,game.key,game);
}
window.CabinOverlay={render,clear};
})();
