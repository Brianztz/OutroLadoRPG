/* Janela compartilhada: ações do jogador, resolução no Escudo. */
(function(){
'use strict';
function node(tag,text='',cls=''){const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el;}
function button(text,fn,disabled=false,cls=''){const el=node('button',text,'cabin-p-button '+cls);el.type='button';el.onclick=fn;el.disabled=disabled;return el;}
function meter(label,value,max,cls=''){const el=node('div','','cabin-p-meter '+cls),head=node('div','','cabin-p-meter-label'),bar=node('progress');head.append(node('span',label),node('strong',value+' / '+max));bar.max=max;bar.value=Math.max(0,Math.min(max,value));bar.setAttribute('aria-label',label);el.append(head,bar);return el;}
function field(label,input){const el=node('label',label,'cabin-p-field');el.append(input);return el;}
window.CabinPlayer={attach(socket,table){
    if(document.getElementById('cabin-player-dialog'))return;
    const dialog=node('dialog','','cabin-p-dialog');dialog.id='cabin-player-dialog';dialog.setAttribute('aria-label','Minigame da Cabana');
    const reopen=button('↗ CABANA',restore,false,'cabin-p-reopen');reopen.setAttribute('aria-label','Restaurar janela da cabana');reopen.hidden=true;
    document.body.append(dialog,reopen);
    let systems=[],revision='',active='',connected=Boolean(socket.connected),waiting=false,waitTimer=null,previous=new Set(),selectedTarget=0,selectedAmount=1;
    let minimized=false,initialSnapshot=true;
    function syncDock(){reopen.hidden=!systems.length||dialog.open;const game=systems.find(x=>x.key===active);reopen.textContent='↗ CABANA'+(game?' · '+game.title:'');}
    function restore(){if(!systems.length)return;minimized=false;paint();if(!dialog.open)dialog.showModal();syncDock();}
    function minimize(){minimized=true;if(dialog.open)dialog.close();syncDock();}
    dialog.addEventListener('cancel',event=>{event.preventDefault();minimize();});
    dialog.addEventListener('close',syncDock);
    function requestState(){if(socket.connected)socket.emit('cabin_player_ready',{mesa:table});}
    function send(action,extra={}){
        if(!connected||waiting||!active||!revision)return;
        waiting=true;paint();socket.emit('cabin_player_action',{mesa:table,revision,key:active,action,...extra});
        clearTimeout(waitTimer);waitTimer=setTimeout(()=>{waiting=false;requestState();paint();},6000);
    }
    function paint(){
        dialog.replaceChildren();
        const head=node('header','','cabin-p-header'),titles=node('div');
        titles.append(node('small','OUTRO LADO · VESTÍGIOS','cabin-p-kicker'),node('h2','Conserto da cabana'));
        const close=button('− Minimizar',minimize,false,'cabin-p-close mechanic-minimize');close.setAttribute('aria-label','Minimizar minigame');
        head.append(titles,close);dialog.append(head);
        const body=node('div','','cabin-p-body');dialog.append(body);
        const game=systems.find(x=>x.key===active);if(!game){body.append(node('p','Aguardando vínculo com o mestre.'));return;}
        if(systems.length>1){const tabs=node('div','','cabin-p-actions');for(const item of systems){const b=button(item.title,()=>{active=item.key;selectedTarget=0;selectedAmount=1;paint();syncDock();});b.setAttribute('aria-pressed',String(item.key===active));tabs.append(b);}body.append(tabs);}
        const theme=node('section','','cabin-p-game');theme.dataset.system=game.key;
        theme.append(node('small','SUA FUNÇÃO','cabin-p-kicker'),node('h3',game.title),node('p',game.goal,'cabin-p-note'));
        const team=node('div','','cabin-p-team');
        for(const member of game.team){const card=node('div','','cabin-p-member');card.append(node('strong',member.name+(member.self?' · Você':'')),node('small',member.training?member.training.skill+' +'+member.training.degree+(member.used?' · Auxílio usado':''):'Perícias sendo consultadas'));team.append(card);}
        theme.append(team,meter(game.key==='light'?'Rolagens':'Rodadas',game.round,game.limit));
        const p=game.pending,animating=Boolean(window.MechanicDice?.remaining(game.lastRoll)),blocked=!connected||waiting||game.busy||game.status!=='ready'||animating,noRoll=blocked||Boolean(p);
        const tray=node('div','','cabin-p-dice');
        function tile(label,value,fn=null,locked=false){
            const el=fn?button('',fn,blocked,'cabin-p-die'):node('div','','cabin-p-die');
            if(fn)el.setAttribute('aria-pressed',String(locked));
            el.append(node('small',label),node('strong',value===undefined?'–':String(value)));
            if(fn)el.append(node('small',locked?'Mantido':'Manter'));
            tray.append(el);
        }
        if(game.key==='light'){
            for(let i=0;i<4;i++)tile('D6',game.dice?.[i],game.dice?.length?()=>send('lock',{target:i}):null,Boolean(game.locked?.[i]));
        }else if(game.key==='fire'){
            theme.append(meter('Calor',game.heat+(p?.heat||0),12,'heat'),meter('Fumaça',Math.max(0,game.smoke+(p?.smoke||0)-(p?.vent||0)),8,'smoke'));
            tile('D8 · Calor',p?.action==='feed'?p.heat:undefined);tile('D4 · Fumaça',p?.action==='feed'?p.smoke:undefined);tile('D6 · Ventilar',p?.action==='vent'?p.vent:undefined);
        }else{
            theme.append(meter('Rodadas estáveis',game.hits,2,'water'));tile('D12 · Pressão',p?.base);tile('D4 · Ajuste',p?.offset);
            const pressure=node('div','','cabin-p-pressure');pressure.append(node('small','PRESSÃO ATUAL'),node('strong',p?String(p.pressure):'–'),node('small','Faixa ideal: 7–9'));
            const scale=node('div','','cabin-p-scale');for(let i=0;i<=Math.max(16,p?.pressure||0);i++){const tick=node('span',String(i),i>=7&&i<=9?'ideal':'');if(i===p?.pressure)tick.classList.add('current');scale.append(tick);}pressure.append(scale);theme.append(pressure);
        }
        theme.append(tray);
        window.MechanicDice?.cabin(theme,tray,game.key,game,animating?paint:null);
        const actions=node('div','','cabin-p-actions');
        if(game.key==='light')actions.append(button('Rolar 4d6',()=>send('roll'),noRoll));
        if(game.key==='fire')actions.append(button('Alimentar · d8 + d4',()=>send('feed'),noRoll),button('Ventilar · d6',()=>send('vent'),noRoll,'secondary'));
        if(game.key==='water')actions.append(button('Aumentar · d12 + d4',()=>send('increase'),noRoll),button('Reduzir · d12 − d4',()=>send('decrease'),noRoll,'secondary'));
        if(p)actions.append(button('Confirmar resultado',()=>send('confirm'),blocked,'confirm'));
        theme.append(actions);
        const training=game.own?.training,rank=Math.min(3,Math.max(0,Number(training?.rank)||0));
        const help=node('section','','cabin-p-help');help.append(node('strong','Seu auxílio de perícia'),node('p',training?training.skill+' +'+training.degree+' · '+(game.own.used?'Já utilizado nesta tentativa':rank?'Ajuste de até '+rank+' ponto(s)':'Sem treinamento nesta função'):'Aguardando dados da ficha.','cabin-p-note'));
        if(rank&&!game.own.used){
            const fields=node('div','','cabin-p-fields');
            if(game.key==='light'){const select=node('select');for(let i=0;i<4;i++){const op=node('option','Dado '+(i+1));op.value=String(i);select.append(op);}select.value=String(selectedTarget);select.onchange=()=>{selectedTarget=Number(select.value);};fields.append(field('Dado',select));}
            const adjust=node('select');for(let n=-rank;n<=rank;n++){if(!n||game.key==='fire'&&n>0)continue;const op=node('option',(n>0?'+':'')+n);op.value=String(n);adjust.append(op);}
            if(![...adjust.options].some(o=>Number(o.value)===selectedAmount))selectedAmount=game.key==='fire'?-1:1;
            adjust.value=String(selectedAmount);adjust.onchange=()=>{selectedAmount=Number(adjust.value);};
            fields.append(field(game.key==='fire'?'Reduzir fumaça':'Ajuste',adjust));help.append(fields,button('Aplicar meu auxílio',()=>send('help',{target:selectedTarget,amount:selectedAmount}),blocked||!p,'secondary'));
        }
        theme.append(help);
        const status=node('p',!connected?'Sem conexão com o mestre.':animating?'Rolando os dados…':waiting||game.busy?'Sincronizando…':game.status==='success'?'Sistema restabelecido!':game.status==='failure'?'Tentativa encerrada. Aguarde o mestre.':game.message||'Pronto para iniciar.','cabin-p-status');status.dataset.status=game.status;status.setAttribute('role','status');theme.append(status);
        if(game.history?.length){const history=node('details','','cabin-p-help');history.append(node('summary','Histórico da equipe'));for(const line of game.history)history.append(node('p',line,'cabin-p-note'));theme.append(history);}
        body.append(theme);
    }
    socket.on('cabin_player_state',data=>{
        const priorRolls=new Map(systems.map(x=>[x.key,x.lastRoll?.id]));
        const incoming=Array.isArray(data?.systems)?data.systems.filter(x=>['light','fire','water'].includes(x.key)):[],added=incoming.find(x=>!previous.has(x.key));
        const baseline=initialSnapshot;initialSnapshot=false;if(baseline)for(const game of incoming)window.MechanicDice?.restoreRoll(game.lastRoll);
        systems=incoming;revision=String(data?.revision||'');previous=new Set(systems.map(x=>x.key));waiting=false;clearTimeout(waitTimer);
        if(added){active=added.key;selectedTarget=0;selectedAmount=1;}else if(!systems.some(x=>x.key===active)){active=systems[0]?.key||'';selectedTarget=0;selectedAmount=1;}
        paint();
        if(!systems.length){minimized=false;if(dialog.open)dialog.close();syncDock();return;}
        if(added&&!minimized&&!dialog.open)dialog.showModal();
        syncDock();
        // Snapshot fallback: only a genuinely new roll in an already linked system.
        for(const game of systems)if(!baseline&&game.pending&&game.lastRoll?.id&&priorRolls.has(game.key)&&priorRolls.get(game.key)!==game.lastRoll.id)window.MechanicDice?.cabinPopup(game.key,game);
    });
    socket.on('connect',()=>{connected=true;waiting=false;requestState();paint();});
    socket.on('disconnect',()=>{connected=false;waiting=false;initialSnapshot=true;clearTimeout(waitTimer);paint();});
    if(connected)requestState();
}};
})();
