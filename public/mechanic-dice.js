/* Mechanics use the original sheet's OLDice 3D renderer, never a second random roll. */
(function(){
'use strict';
const DURATION=1600;
const node=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
const shown=new Set(),presentations=new Map(),receivedAt=new Map(),ledgerKey='ol.mechanic-rolls.seen.v1';
let stored=[];try{const parsed=JSON.parse(sessionStorage.getItem(ledgerKey)||'[]');if(Array.isArray(parsed))stored=parsed.filter(x=>typeof x==='string').slice(-256);}catch(_){}
const historical=new Set(stored),ledger=new Set(stored);
function record(roll){if(!roll?.id)return;ledger.delete(roll.id);ledger.add(roll.id);while(ledger.size>256)ledger.delete(ledger.values().next().value);try{sessionStorage.setItem(ledgerKey,JSON.stringify([...ledger]));}catch(_){}}
function restoreRoll(roll){if(!roll?.id)return;historical.add(roll.id);record(roll);}
function isHistorical(roll){return Boolean(roll?.id&&historical.has(roll.id));}
function remember(id){shown.add(id);if(shown.size>256)shown.delete(shown.values().next().value);}
function remaining(roll){if(!roll?.id||isHistorical(roll))return 0;if(!receivedAt.has(roll.id)){receivedAt.set(roll.id,performance.now());if(receivedAt.size>256)receivedAt.delete(receivedAt.keys().next().value);}return Math.max(0,DURATION-(performance.now()-receivedAt.get(roll.id)));}
function cabinData(key,game){
    const p=game.pending,roll=game.lastRoll;if(!p||!roll)return null;
    let dice=[],total='',label='',title='';
    if(key==='light'){
        dice=(game.dice||[]).map((value,i)=>({sides:6,value,held:Boolean(roll.held?.[i])}));
        total=dice.map(d=>d.value).join(' · ');label='DADOS DO CIRCUITO';title='Luz · 4d6';
    }else if(key==='fire'){
        if(p.action==='vent'){dice=[{sides:6,value:p.vent}];total=String(p.vent);label='VENTILAÇÃO';title='Lareira · Ventilar';}
        else{dice=[{sides:8,value:p.heat},{sides:4,value:p.smoke}];total=p.heat+' / '+p.smoke;label='CALOR / FUMAÇA';title='Lareira · Alimentar';}
    }else{dice=[{sides:12,value:p.base},{sides:4,value:p.offset}];total=String(p.pressure);label='PRESSÃO';title='Água · '+(p.sign===-1?'Reduzir':'Aumentar');}
    if(!dice.length||dice.some(d=>!Number.isInteger(d.value)||d.value<1||d.value>d.sides))return null;
    return {roll,dice,total,label,title,style:'normal',action:false};
}
function chaseData(roll,name='Perseguição'){
    if(!Array.isArray(roll?.dice)||roll.dice.length!==2)return null;
    const delta=Number(roll.delta)||0;
    return {roll,dice:roll.dice.map(value=>({sides:10,value})),total:String(roll.total),label:(delta>0?'+':'')+delta+' DISTÂNCIA',title:name,style:window.OLDice?.actionStyle(roll.dice)||'normal',action:true};
}
function play(canvas,data,reveal,settled=false){
    if(!window.OLDice){reveal(false);return;}
    if(settled){window.OLDice.playDamage(canvas,data.dice,reveal,data.style,true);return;}
    if(data.action)window.OLDice.play(canvas,data.roll.dice,()=>reveal(canvas.style.display!=='none'));
    else window.OLDice.playDamage(canvas,data.dice,reveal,data.style);
}
function stageFor(data,scope,done){
    const key=scope+':'+data.roll.id;
    const signature=data.total+'|'+data.dice.map(d=>d.value).join(',');
    let entry=presentations.get(key);
    if(entry&&entry.signature===signature){if(done&&entry.finished)queueMicrotask(done);else if(done)entry.done=done;return entry.stage;}
    // A given roll is animated once per surface; subsequent updates retain the canvas.
    const previous=Boolean(entry);
    if(entry){window.OLDice?.stop(entry.canvas);presentations.delete(key);}
    const stage=node('div','','mechanic-3d-stage'),canvas=node('canvas'),reveal=node('div','','mechanic-3d-total');
    const values=node('strong',data.total),label=node('small',data.label);
    stage.dataset.diceStyle=data.style;stage.dataset.kind=data.action?'action':'custom';canvas.setAttribute('aria-hidden','true');canvas.width=840;canvas.height=340;
    reveal.append(label,values);reveal.hidden=true;stage.append(canvas,reveal);
    entry={stage,canvas,signature,finished:false,done,previous};presentations.set(key,entry);
    if(presentations.size>100){const oldest=presentations.keys().next().value;window.OLDice?.stop(presentations.get(oldest)?.canvas);presentations.delete(oldest);}
    const finish=()=>{entry.finished=true;stage.classList.add('total-revealed');reveal.hidden=false;const cb=entry.done;entry.done=null;if(cb)cb();};
    record(data.roll);
    play(canvas,data,finish,isHistorical(data.roll)||Boolean(entry.previous));
    return stage;
}
function popup(data){
    if(!data?.roll?.id||shown.has(data.roll.id)||isHistorical(data.roll))return;
    // Use the very same renderer/entry point as an ordinary sheet skill roll.
    if(!document.getElementById('skill-dice-popup'))return;
    remember(data.roll.id);record(data.roll);
    window.dispatchEvent(new CustomEvent('season:mechanic-roll',{detail:{
        name:data.title,label:data.label,pool:data.action?{dice:data.roll.dice,kept:data.roll.dice,value:data.roll.total,detail:'2d10'}:{dice:data.dice.map(d=>d.value),kept:data.dice.map(d=>d.value),value:data.total,damageDice:data.dice,detail:''}
    }}));
    const modal=document.getElementById('skill-dice-popup');
    if(!modal.open){
        const canvas=document.getElementById('skill-dice-animation'),reveal=document.getElementById('skill-dice-reveal');
        document.getElementById('skill-dice-title').textContent=data.title;
        document.getElementById('skill-dice-number').textContent=data.total;
        const label=document.getElementById('skill-dice-class');label.textContent=data.label;label.hidden=false;
        document.getElementById('skill-dice-detail').hidden=true;document.getElementById('kit-healing-roll').hidden=true;
        reveal.hidden=true;modal.classList.remove('total-revealed');modal.classList.toggle('damage-dice-only',!data.action);modal.classList.add('mechanic-sheet-roll');modal.dataset.diceStyle=data.style;
        modal.showModal();play(canvas,data,()=>{if(modal.open){modal.classList.add('total-revealed');reveal.hidden=false;}});
    }
}
function cabin(root,tray,key,game,done){
    const data=cabinData(key,game);if(!data)return;
    const player=Boolean(root.closest?.('#cabin-player-dialog')||root.classList.contains('cabin-p-game'));
    if(player){if(done)setTimeout(()=>{if(root.isConnected)done();},Math.max(0,remaining(data.roll))+30);return;}
    const scope=root.classList.contains('co-body')?'overlay-cabin':'master-cabin';
    const stage=stageFor(data,scope);root.insertBefore(stage,tray.nextSibling);
}
function chase(root,roll,scope){
    const data=chaseData(roll);if(!data)return;
    const stage=stageFor(data,(scope|| (document.getElementById('chase-overlay')?'overlay':document.getElementById('chase-dialog')?'player':'master'))+'-chase');root.append(stage);
}
function cabinPopup(key,game){popup(cabinData(key,game));}
function chasePopup(roll,name){popup(chaseData(roll,(name||'Personagem')+' · Perseguição'));}
function receive(data){if(data?.kind==='cabin')cabinPopup(data.key,data.game);else if(data?.kind==='chase')chasePopup(data.roll,data.name);}
window.MechanicDice={remaining,cabin,chase,cabinPopup,chasePopup,receive,restoreRoll,isHistorical};
})();
