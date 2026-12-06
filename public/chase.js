/* Mecânicas · Perseguição cooperativa. Mestre resolve os testes; ficha envia apenas a ação. */
(function(){
'use strict';
const events=['Caminho livre','Terreno irregular','Passagem estreita','Obstáculo elevado','Bifurcação','Visibilidade reduzida','Caminho bloqueado','Oportunidade de fuga'];
const details=['Nenhum obstáculo adicional.','Raízes, pedras ou entulho.','Atravessar um espaço apertado.','Saltar ou escalar uma barreira.','Escolher rapidamente o caminho.','Escuridão, neblina ou vegetação densa.','Encontrar uma rota alternativa.','Possível atalho ou esconderijo.'];
const actions={run:{label:'Correr',attr:'agilidade',skills:['Mobilidade']},shortcut:{label:'Atalho',attr:'intelecto',skills:['Observação','Sobrevivência']},hide:{label:'Esconder-se',attr:'agilidade',skills:['Furtividade']},aid:{label:'Ajudar aliado',attr:'forca',skills:['Atletismo']},obstacle:{label:'Criar obstáculo',attr:'forca',skills:['Atletismo','Ofício','Tecnologia']}};
const node=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
const btn=(label,fn,disabled=false)=>{const e=node('button',label,'chase-button');e.type='button';e.onclick=fn;e.disabled=disabled;return e;};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const d=s=>1+Math.floor(Math.random()*s);
const norm=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const field=(title,control)=>{const e=node('label',title,'chase-field');e.append(control);return e;};
const select=(options,value,change)=>{const e=node('select');for(const [v,t] of options){const op=node('option',t);op.value=v;e.append(op);}e.value=String(value);e.onchange=()=>change(e.value);return e;};
const live=p=>p.distance>0&&p.distance<6;
function actualRoll(p,round){
    if(p?.roll?.id&&Array.isArray(p.roll.dice)&&p.roll.dice.length===2)return p.roll;
    const result=String(p?.result||'');
    const match=result.match(/^(\d+)\s*\+\s*(\d+)\s*([+−-])\s*(\d+)\s*=\s*(-?\d+)/);
    if(!match)return null;
    const dice=[Number(match[1]),Number(match[2])],bonus=(match[3]==='+'?1:-1)*Number(match[4]),total=Number(match[5]);
    if(dice.some(v=>v<1||v>10)||dice[0]+dice[1]+bonus!==total)return null;
    const movement=result.match(/([+−-]?\d+)\s+distância\s*$/i);
    return {id:'chase-legacy:'+round+':'+String(p.id||p.name)+':'+result, dice,bonus,total,delta:movement?Number(movement[1].replace('−','-')):0};
}
const rendered=new WeakMap();
function visualRoll(parent,roll,scope){
    if(!roll)return;
    // Keep the actual 3D renderer available directly, independent of the generic mechanic event.
    if(typeof window.MechanicDice?.chase==='function'){window.MechanicDice.chase(parent,roll,scope);return;}
    const stage=node('div','','chase-native-stage'),canvas=node('canvas'),total=node('div','','chase-native-total');
    total.hidden=true;total.append(node('small','TOTAL'),node('strong',String(roll.total)),node('small',(roll.delta>0?'+':'')+roll.delta+' DISTÂNCIA'));
    stage.append(canvas,total);parent.append(stage);
    const reveal=()=>{total.hidden=false;stage.classList.add('revealed');};
    if(window.OLDice?.play)window.OLDice.play(canvas,roll.dice,reveal);else{canvas.hidden=true;stage.prepend(node('div',roll.dice.join('  +  '),'chase-native-fallback'));reveal();}
}
function track(p,round=0,scope='master'){const e=node('div','','chase-row');const head=node('div','','chase-row-head');head.append(node('strong',p.name+(p.self?' · Você':'')),node('span',p.distance===0?'ALCANÇADO':p.distance===6?'ESCAPOU':p.distance+'/6 · '+(p.acted?'Pronto':'Em fuga')));const line=node('div','','chase-track');for(let i=0;i<=6;i++){const cell=node('span',String(i));cell.dataset.zone=i===0?'danger':i===6?'safe':i<3?'near':'mid';if(i===p.distance)cell.classList.add('current');line.append(cell);}e.append(head,line);const roll=actualRoll(p,round);if(roll){visualRoll(e,roll,scope);}else if(p.result&&!/\s=\s/.test(p.result))e.append(node('small',p.result,'chase-note'));return e;}
let mode='cabin',visible=false,roster=[],loading=false,error='',state={round:0,dt:13,event:0,phase:'setup',participants:[],message:'',revision:''},host;
const publish=()=>{state.revision=crypto.randomUUID();window.CabinCharacters?.publishChase?.({...state,visible:visible&&mode==='chase'});};
function update(){paint();publish();}
async function refresh(){if(loading)return;loading=true;paint();try{roster=await window.CabinCharacters.list();error='';}catch(e){error='Não foi possível carregar os personagens.';}finally{loading=false;paint();}}
function nextRound(){if(!state.participants.some(live))return;state.round++;state.event=d(8);state.phase='acting';state.message='Escolham suas ações.';for(const p of state.participants){p.acted=!live(p);p.choice=null;p.result='';p.roll=null;}update();}
function start(){if(!state.participants.length)return;nextRound();}
function reset(){if(state.phase!=='setup'&&!confirm('Reiniciar a perseguição?'))return;state={...state,round:0,event:0,phase:'setup',message:'',participants:state.participants.map(p=>({id:p.id,name:p.name,distance:3,acted:false,result:''}))};update();}
function delta(total,dt){return total<dt-4?-2:total<dt?-1:total>=dt+5?2:1;}
async function resolve(){
 if(state.phase!=='acting'||state.participants.some(p=>live(p)&&!p.acted))return;
 const round=state.round;state.phase='resolved';state.message='Consultando fichas e resolvendo ações…';update();
 const active=state.participants.filter(live),profiles=new Map();
 try{await Promise.all(active.map(async p=>profiles.set(p.id,await window.CabinCharacters.read(p.id))));}
 catch(e){if(state.round===round&&state.phase==='resolved'){state.phase='acting';state.message='Não foi possível consultar todas as fichas. Use Resolver rodada para tentar novamente.';update();}return;}
 if(state.round!==round||state.phase!=='resolved')return;
 const support=new Map(),moves=new Map(),rolls=new Map(),obstacles=[];
 function roll(p,extra=0){const a=p.choice,rule=actions[a.action],profile=profiles.get(p.id),skill=rule.skills.includes(a.skill)?a.skill:rule.skills[0],domains=Object.entries(profile.domains||{}),bonuses=Object.entries(profile.bonuses||{});const lookup=entries=>Number(entries.find(([key])=>norm(key)===norm(skill))?.[1])||0;const attr=a.action==='obstacle'&&skill!=='Atletismo'?'intelecto':rule.attr;const bonus=(Number(profile.attrs?.[attr])||0)+lookup(domains)+lookup(bonuses)+extra;const x=d(10),y=d(10),total=x+y+bonus;return {dice:[x,y],bonus,total,detail:x+' + '+y+' '+(bonus>=0?'+ ':'− ')+Math.abs(bonus)+' = '+total+' · '+rule.label};}
 for(const p of active.filter(p=>['aid','obstacle'].includes(p.choice?.action))){
    const a=p.choice,r=roll(p);rolls.set(p.id,r);moves.set(p.id,0);
    if(r.total>=state.dt){if(a.action==='aid'){const target=state.participants[a.target];if(target&&live(target)&&target.id!==p.id)support.set(target.id,(support.get(target.id)||0)+2);}else obstacles.push(p.id);}
 }
 for(const p of active.filter(p=>!['aid','obstacle'].includes(p.choice?.action))){
    const a=p.choice,r=roll(p,support.get(p.id)||0),dt=state.dt+(a.action==='shortcut'?2:0);let change=delta(r.total,dt);
    if(a.action==='hide')change=r.total>=dt?6-p.distance:-2;
    else if(a.action==='shortcut'&&r.total>=dt)change++;
    rolls.set(p.id,{...r,detail:r.detail+' · DT '+dt});moves.set(p.id,change);
 }
 const at=Date.now();
 for(const p of active){const from=p.distance;const extra=obstacles.filter(id=>id!==p.id).length;p.distance=clamp(from+(moves.get(p.id)||0)+extra,0,6);const diff=p.distance-from,r=rolls.get(p.id);p.result=(r?.detail||'')+' · '+(diff>=0?'+':'')+diff+' distância';p.roll=r?{id:crypto.randomUUID(),at,dice:r.dice,bonus:r.bonus,total:r.total,delta:diff}:null;}
 state.message=state.participants.some(live)?'Rodada concluída.':'Perseguição concluída.';if(!state.participants.some(live))state.phase='ended';update();
}
function receive(data){if(!data||state.phase!=='acting'||data.round!==state.round)return;const p=state.participants.find(p=>p.id===data.id);if(!p||!live(p)||p.acted||!Object.hasOwn(actions,data.action)||data.action==='hide'&&p.distance<4)return;if(data.action==='aid'){const target=state.participants[data.target];if(!target||!live(target)||target.id===p.id)return;}p.choice={action:data.action,skill:data.skill,target:data.target};p.acted=true;p.result='Ação escolhida: '+actions[data.action].label;update();if(state.participants.filter(live).every(p=>p.acted))void resolve();}
function paint(){if(!host)return;host.replaceChildren();const panel=node('section','','chase-panel');panel.append(node('h2','Perseguição'));
 const controls=node('div','','chase-controls');const dt=select([[11,'11 · Lento'],[13,'13 · Comum'],[16,'16 · Rápido'],[19,'19 · Muito rápido'],[21,'21 · Sobrenatural']],state.dt,v=>{state.dt=Number(v);update();});dt.disabled=state.phase!=='setup';if(state.phase==='setup')controls.append(field('DT do perseguidor',dt),btn('Atualizar personagens',refresh,loading));controls.append(btn('Reiniciar',reset));panel.append(controls);
 if(state.phase==='setup'){const cards=node('div','','chase-roster');for(const p of roster){const selected=state.participants.some(x=>x.id===p.id),b=btn(p.name+' · '+(p.online?'Online':'Offline'),()=>{if(selected)state.participants=state.participants.filter(x=>x.id!==p.id);else if(state.participants.length<30)state.participants.push({id:p.id,name:p.name,distance:3,acted:false,result:''});update();});b.setAttribute('aria-pressed',String(selected));cards.append(b);}panel.append(node('h3','Participantes'),cards,btn('Iniciar perseguição',start,!state.participants.length));}
 if(error)panel.append(node('p',error,'chase-note'));
 if(state.event){const e=node('div','','chase-event');e.append(node('strong',events[state.event-1]),node('small',details[state.event-1],'chase-note'));panel.append(e);}
 if(state.phase!=='setup')panel.append(node('h3','Rodada '+state.round+' · DT '+state.dt));
 const rows=node('div','','chase-rows');
 for(const p of state.participants){const row=track(p,state.round,'master');if(state.phase==='setup'){const ctr=node('div','','chase-controls');ctr.append(btn('− Distância',()=>{p.distance=clamp(p.distance-1,1,5);update();}),btn('+ Distância',()=>{p.distance=clamp(p.distance+1,1,5);update();}));row.append(ctr);}rows.append(row);}panel.append(rows);
 if(state.phase==='acting')panel.append(btn('Resolver rodada',resolve,state.participants.some(p=>live(p)&&!p.acted)));
 if(state.phase==='resolved'&&state.participants.some(live)){const delay=Math.max(0,...state.participants.map(p=>window.MechanicDice?.remaining(p.roll)||0));panel.append(btn('Próxima rodada',nextRound,state.message.startsWith('Consultando')||delay>0));if(delay>0)setTimeout(paint,delay+50);}
 if(state.phase!=='setup')panel.append(btn('Encerrar perseguição',()=>{if(confirm('Encerrar perseguição?')){state.phase='ended';state.message='Encerrada pelo mestre.';update();}}));
 panel.append(node('p',state.message,'chase-note'));
 const rules=node('details','','chase-rules');rules.append(node('summary','Consultar regras'),node('p','2d10 + atributo + perícia + bônus. DT−5 ou menos: −2 distância; abaixo da DT: −1; sucesso: +1; DT+5 ou mais: +2. Atalho usa INT + Observação/Sobrevivência, DT+2 e +1 distância adicional no sucesso. Esconder-se: AGI + Furtividade, distância mínima 4; sucesso escapa, falha −2. Ajudar: FOR + Atletismo, sucesso +2 no teste do aliado. Obstáculo: FOR + Atletismo ou INT + Ofício/Tecnologia, sucesso +1 distância aos demais. Os eventos são narrativos; o mestre decide se há oportunidade coerente.','chase-note'));panel.append(rules);host.append(panel);}
function switchMode(next){mode=next;document.getElementById('master-minigames-content').hidden=mode!=='cabin';host.hidden=mode!=='chase';for(const b of document.querySelectorAll('#mechanics-menu button'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));window.MasterRules?.setCabinOverlay(visible&&mode==='cabin');if(mode==='chase'){paint();if(!roster.length)void refresh();}publish();}
function initMaster(){host=document.getElementById('master-chase-content');const menu=document.getElementById('mechanics-menu');if(!host||!menu)return;visible=document.getElementById('master-tab-minigames').classList.contains('active');for(const [key,label] of [['cabin','Cabana'],['chase','Perseguição']]){const b=btn(label,()=>switchMode(key));b.dataset.mode=key;menu.append(b);}switchMode('cabin');}
function setVisible(value){visible=Boolean(value);window.MasterRules?.setCabinOverlay(visible&&mode==='cabin');publish();}
function attachPlayer(socket,table){
 const dialog=node('dialog','','chase-dialog');dialog.id='chase-dialog';document.body.append(dialog);
 const reopen=btn('↗ PERSEGUIÇÃO',restore);reopen.classList.add('chase-reopen');reopen.setAttribute('aria-label','Restaurar janela da perseguição');reopen.hidden=true;document.body.append(reopen);
 let snapshot=null,assigned=false,waiting=false,connected=Boolean(socket.connected),action='run',skill='Mobilidade',target=-1,timer;
 let minimized=false;
 function syncDock(){reopen.hidden=!assigned||dialog.open;const own=snapshot?.participants?.find(p=>p.self);reopen.textContent='↗ PERSEGUIÇÃO'+(own?' · '+(own.distance===0?'Alcançado':own.distance===6?'Escapou':own.distance+'/6'):'');}
 function restore(){if(!assigned)return;minimized=false;draw();if(!dialog.open)dialog.showModal();syncDock();}
 function minimize(){minimized=true;if(dialog.open)dialog.close();syncDock();}
 dialog.addEventListener('cancel',event=>{event.preventDefault();minimize();});
 dialog.addEventListener('close',syncDock);
 let initialSnapshot=true;
 const seenRolls=new Set();
 function showOwnRoll(data){const own=data?.participants?.find(p=>p.self),roll=actualRoll(own,data?.round);if(!own||!roll||seenRolls.has(roll.id))return;seenRolls.add(roll.id);if(seenRolls.size>128)seenRolls.delete(seenRolls.values().next().value);window.MechanicDice?.chasePopup(roll,own.name);}
 const request=()=>{if(socket.connected)socket.emit('chase_player_ready',{mesa:table});};
 function draw(){dialog.replaceChildren();const head=node('header','','chase-row-head');const min=btn('− Minimizar',minimize);min.classList.add('mechanic-minimize');min.setAttribute('aria-label','Minimizar perseguição');head.append(node('h2','Perseguição'),min);dialog.append(head);if(!snapshot)return;
 const p=snapshot.participants.find(x=>x.self);dialog.append(node('h3','Rodada '+snapshot.round+' · DT '+snapshot.dt),node('p',events[snapshot.event-1]||'Aguardando rodada','chase-event'));if(p)dialog.append(track(p,snapshot.round,'player'));const others=snapshot.participants.filter(x=>!x.self);if(others.length){const team=node('div','','chase-other-team');for(const member of others){const chip=node('div','','chase-other-chip');chip.append(node('span',member.name),node('strong',member.distance===0?'Alcançado':member.distance===6?'Escapou':member.distance+'/6'));team.append(chip);}dialog.append(team);}
 if(!p||p.acted||!live(p)||snapshot.phase!=='acting'){dialog.append(node('p',snapshot.message||'Aguarde a próxima rodada.','chase-note'));return;}
 const options=Object.entries(actions).filter(([k])=>k!=='hide'||p.distance>=4);if(!options.some(([k])=>k===action))action='run';const rule=actions[action];if(!rule.skills.includes(skill))skill=rule.skills[0];const fields=node('div','','chase-action-fields');fields.append(field('Ação',select(options.map(([k,v])=>[k,v.label]),action,v=>{action=v;draw();})));if(rule.skills.length>1)fields.append(field('Perícia',select(rule.skills.map(v=>[v,v]),skill,v=>{skill=v;})));else fields.append(node('span',rule.skills[0],'chase-skill-caption'));dialog.append(fields);
 if(action==='aid'){const targets=snapshot.participants.map((x,i)=>[x,i]).filter(([x])=>!x.self&&live(x)).map(([x,i])=>[i,x.name]);if(!targets.some(([i])=>i===target))target=targets[0]?.[0]??-1;dialog.append(field('Aliado',select(targets,target,v=>{target=Number(v);})));}
 dialog.append(btn(waiting?'Enviando…':'Confirmar ação e rolar',()=>{waiting=true;draw();socket.emit('chase_player_action',{mesa:table,round:snapshot.round,action,skill,target});clearTimeout(timer);timer=setTimeout(()=>{waiting=false;request();draw();},6000);},waiting||!connected||action==='aid'&&target<0));
 }
 socket.on('chase_player_state',data=>{const was=assigned,baseline=initialSnapshot;initialSnapshot=false;if(baseline)for(const member of data?.participants||[]){const roll=actualRoll(member,data?.round);if(roll)window.MechanicDice?.restoreRoll(roll);}assigned=Boolean(data?.assigned);snapshot=data;waiting=false;clearTimeout(timer);draw();if(!assigned){minimized=false;if(dialog.open)dialog.close();}else if(!was&&!minimized&&!dialog.open)dialog.showModal();syncDock();if(assigned&&!baseline)showOwnRoll(data);});
 socket.on('connect',()=>{connected=true;request();draw();});socket.on('disconnect',()=>{connected=false;waiting=false;initialSnapshot=true;draw();});if(connected)request();
}
let overlayBaseline=true,overlayTable='';
function clearOverlay(reset=true){if(reset)overlayBaseline=true;const e=document.getElementById('chase-overlay');if(e){e.hidden=true;e.replaceChildren();}}
function renderOverlay(data){const e=document.getElementById('chase-overlay');if(!e)return;if(overlayBaseline||overlayTable!==data?.mesa){overlayBaseline=false;overlayTable=data?.mesa;for(const member of data?.participants||[]){const roll=actualRoll(member,data?.round);if(roll)window.MechanicDice?.restoreRoll(roll);}}if(!data?.visible){clearOverlay(false);return;}e.replaceChildren();e.append(node('h2','Perseguição'),node('p','Rodada '+data.round+' · DT '+data.dt,'chase-note'));if(data.event)e.append(node('div',events[data.event-1],'chase-event'));for(const p of data.participants)e.append(track(p,data.round,'overlay'));e.hidden=false;}
window.Mechanics={initMaster,setVisible,publish,receive,attachPlayer,renderOverlay,clearOverlay};
})();
