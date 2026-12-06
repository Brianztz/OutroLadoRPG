/* Mechanics use the original sheet's OLDice 3D renderer, never a second random roll. */
(function(){
'use strict';
const DURATION=1600;
const node=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
const shown=new Set(),presentations=new Map();
function remember(id){shown.add(id);if(shown.size>256)shown.delete(shown.values().next().value);}
function remaining(roll){if(!roll?.id||!Number.isFinite(roll.at))return 0;const elapsed=Date.now()-roll.at;return elapsed< -3000?0:Math.max(0,Math.min(DURATION,DURATION-elapsed));}
function recent(roll){return Boolean(roll?.id&&Number.isFinite(roll.at)&&Math.abs(Date.now()-roll.at)<15000);}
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
function play(canvas,data,reveal){
    if(!window.OLDice){reveal(false);return;}
    if(data.action)window.OLDice.play(canvas,data.roll.dice,()=>reveal(canvas.style.display!=='none'));
    else window.OLDice.playDamage(canvas,data.dice,reveal,data.style);
}
function stageFor(data,scope,done){
    const key=scope+':'+data.roll.id;
    const signature=data.total+'|'+data.dice.map(d=>d.value).join(',');
    let entry=presentations.get(key);
    if(entry&&entry.signature===signature){if(done&&entry.finished)queueMicrotask(done);else if(done)entry.done=done;return entry.stage;}
    // A given roll is animated once per surface; subsequent updates retain the canvas.
    if(entry){window.OLDice?.stop(entry.canvas);presentations.delete(key);}
    const stage=node('div','','mechanic-3d-stage'),canvas=node('canvas'),reveal=node('div','','mechanic-3d-total');
    const values=node('strong',data.total),label=node('small',data.label);
    stage.dataset.diceStyle=data.style;stage.dataset.kind=data.action?'action':'custom';canvas.setAttribute('aria-hidden','true');canvas.width=840;canvas.height=340;
    reveal.append(label,values);reveal.hidden=true;stage.append(canvas,reveal);
    entry={stage,canvas,signature,finished:false,done};presentations.set(key,entry);
    if(presentations.size>100){const oldest=presentations.keys().next().value;window.OLDice?.stop(presentations.get(oldest)?.canvas);presentations.delete(oldest);}
    const finish=()=>{entry.finished=true;stage.classList.add('total-revealed');reveal.hidden=false;const cb=entry.done;entry.done=null;if(cb)cb();};
    if(!recent(data.roll)){canvas.hidden=true;finish();}else play(canvas,data,finish);
    return stage;
}
function popup(data){
    if(!data||!recent(data.roll)||shown.has(data.roll.id))return;
    const dialog=document.getElementById('skill-dice-popup'),canvas=document.getElementById('skill-dice-animation');
    if(!dialog||!canvas)return;
    remember(data.roll.id);
    const title=document.getElementById('skill-dice-title'),reveal=document.getElementById('skill-dice-reveal'),number=document.getElementById('skill-dice-number'),label=document.getElementById('skill-dice-class'),detail=document.getElementById('skill-dice-detail'),kit=document.getElementById('kit-healing-roll');
    if(dialog.open)dialog.close();
    window.OLDice?.stop(canvas);
    if(kit)kit.hidden=true;
    dialog.classList.remove('total-revealed');dialog.classList.toggle('damage-dice-only',!data.action);
    dialog.dataset.diceStyle=data.style;dialog.classList.add('mechanic-sheet-roll');
    title.textContent=data.title;reveal.hidden=true;number.textContent=data.total;label.hidden=false;label.textContent=data.label;label.removeAttribute('data-result');detail.hidden=true;
    dialog.showModal();
    play(canvas,data,()=>{if(!dialog.open)return;dialog.classList.add('total-revealed');reveal.hidden=false;});
    dialog.addEventListener('close',()=>{dialog.classList.remove('mechanic-sheet-roll');},{once:true});
}
function cabin(root,tray,key,game,done){
    const data=cabinData(key,game);if(!data)return;
    const player=Boolean(root.closest?.('#cabin-player-dialog')||root.classList.contains('cabin-p-game'));
    if(player){if(done)setTimeout(()=>{if(root.isConnected)done();},Math.max(0,remaining(data.roll))+30);return;}
    const scope=root.classList.contains('co-body')?'overlay-cabin':'master-cabin';
    const stage=stageFor(data,scope);root.insertBefore(stage,tray.nextSibling);
}
function chase(root,roll){
    const data=chaseData(roll);if(!data)return;
    const stage=stageFor(data,document.getElementById('chase-overlay')?'overlay-chase':document.getElementById('chase-dialog')?'player-chase':'master-chase');root.append(stage);
}
function cabinPopup(key,game){popup(cabinData(key,game));}
function chasePopup(roll,name){popup(chaseData(roll,name+' · Perseguição'));}
window.MechanicDice={remaining,cabin,chase,cabinPopup,chasePopup};
})();
