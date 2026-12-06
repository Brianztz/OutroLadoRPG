/* Animated presentation only. Every final value comes from the master's roll. */
(function(){
'use strict';
const DURATION=1600;
const node=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
function remaining(roll){if(!roll?.id||!Number.isFinite(roll.at))return 0;const elapsed=Date.now()-roll.at;return elapsed< -3000?0:Math.max(0,Math.min(DURATION,DURATION-elapsed));}
function animate(root,roll,tiles,done){
    const delay=remaining(roll);
    if(!delay)return;
    const animated=tiles.filter(t=>!t.held&&t.el&&t.faces>0&&Number.isFinite(t.value));
    if(!animated.length){if(done)setTimeout(()=>{if(root.isConnected)done();},delay+20);return;}
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    root.classList.add('mechanic-rolling');
    for(const [i,t] of animated.entries()){
        t.el.classList.add('mechanic-die-rolling');
        t.el.style.setProperty('--md-index',String(i));
        t.el.setAttribute('aria-label','D'+t.faces+' rolando');
    }
    let last=0;const start=performance.now(),end=start+delay;
    function finish(){
        root.classList.remove('mechanic-rolling');
        for(const t of animated){t.number.textContent=String(t.value);t.el.classList.remove('mechanic-die-rolling');t.el.classList.add('mechanic-die-reveal');t.el.removeAttribute('aria-label');}
        if(done&&root.isConnected)done();
    }
    function frame(now){
        if(!root.isConnected)return;
        if(now>=end){finish();return;}
        if(now-last>85){for(const t of animated)t.number.textContent=reduced?'·':String(1+Math.floor(Math.random()*t.faces));last=now;}
        requestAnimationFrame(frame);
    }
    for(const t of animated)t.number.textContent='·';
    requestAnimationFrame(frame);
}
function cabin(root,tray,key,game,done){
    const roll=game.lastRoll;if(!roll||!game.pending)return;
    const faces=key==='light'?[6,6,6,6]:key==='fire'?[8,4,6]:[12,4];
    const tiles=[...tray.children].map((el,i)=>{const number=el.querySelector('strong'),value=Number(number?.textContent);return {el,number,value,faces:faces[i],held:key==='light'&&Boolean(roll.held?.[i])};}).filter(t=>t.number&&Number.isInteger(t.value)&&t.value>=1&&t.value<=t.faces);
    animate(root,roll,tiles,done);
}
function chase(root,roll){
    if(!Array.isArray(roll?.dice)||roll.dice.length!==2)return;
    const summary=node('div','','mechanic-chase-roll');
    const pair=node('div','','mechanic-chase-pair');
    const double=roll.dice[0]===roll.dice[1];if(double)summary.classList.add('mechanic-double');
    const tiles=roll.dice.map(value=>{const el=node('div','','mechanic-chase-die'),number=node('strong',String(value));el.append(node('small','D10'),number);pair.append(el);return {el,number,value,faces:10};});
    const total=node('div','','mechanic-chase-total');const delta=Number(roll.delta)||0;
    total.append(node('small','TOTAL'),node('strong',String(roll.total)),node('small',(delta>0?'+':'')+delta+' distância'));
    summary.append(pair,total);root.append(summary);animate(root,roll,tiles);
}
window.MechanicDice={remaining,cabin,chase};
})();
