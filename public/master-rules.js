/* Referência rápida de regras do Escudo do Mestre. */
(function () {
'use strict';

const groups = [
    [
        "Minigame da Cabana",
        [
            [
                "Objetivo · Conserto da cabana",
                "Restabelecer os três sistemas da cabana: Luz, Lareira e Água. Cada sistema é um desafio independente com dados próprios, sem o teste padrão de 2d10 do Exílio."
            ],
            [
                "Luz · 4d6",
                "Role 4d6. Objetivo: obter três números consecutivos em ordem crescente, em três posições adjacentes da esquerda para a direita, em até três rolagens. Ex.: 2, 3, 4, 2 é válido; 4, 2, 3, 2 não é válido.\nPerícias: Tecnologia ou Ofício. Uma intervenção permite ajustar o valor de um d6 para cima ou para baixo, conforme o grau de treinamento."
            ],
            [
                "Lareira · Calor e fumaça",
                "Alimentar: role 1d8 de Calor e 1d4 de Fumaça. Ventilar: role 1d6 e reduza a Fumaça.\nDT de Calor: 12, antes de Fumaça 8, em até quatro rodadas.\nPerícias: Sobrevivência ou Ofício. Uma intervenção reduz a Fumaça conforme o grau de treinamento."
            ],
            [
                "Água · 1d12 ± 1d4",
                "Escolha aumentar ou reduzir a pressão antes de rolar 1d12 ± 1d4. Faixa de pressão adequada: de 7 a 9. Objetivo: atingir essa faixa em pelo menos duas de três rodadas.\nPerícias: Ofício ou Tecnologia. Uma intervenção ajusta a pressão final para cima ou para baixo conforme o grau de treinamento."
            ],
            [
                "Auxílio de perícias treinadas",
                "Sem treino (+0): sem ajuste.\nPraticante (+2): ajuste de 1 ponto.\nExperiente (+4): ajuste de até 2 pontos.\nReferência (+6): ajuste de até 3 pontos.\nNo máximo duas intervenções por sistema/tentativa, uma por personagem. O auxílio modifica os valores previstos em cada minigame; não concede uma rolagem adicional nem utiliza 2d10."
            ]
        ]
    ],
    ["Combate", [
        ["Iniciativa","2d10 + AGI + Mobilidade. Uma rodada: ação principal, 6m, interação livre e reação."],
        ["Ataques","Corpo a corpo: FOR ou AGI + Confronto. Distância: AGI + Pontaria. Empates favorecem o defensor."]
    ]],
    ["Recuperação", [
        ["Curta","1h segura; 1d6 + VIG PV e 1d6 + PRE PM (mínimo 1). Até duas entre longas."],
        ["Longa","8h segura; 2d6 + VIG PV e 2d6 + PRE PM, limitados aos máximos."]
    ]],
    ["Paranormal", [
        ["Exposição","DT 11, 16 ou 21; perda de 1d4, 1d6 ou 2d6 PM na falha. PRE + Resistência."]
    ]],
    ["Condições", [
        ["Acúmulo","Condições idênticas não acumulam. Na mesma natureza, aplica-se a maior penalidade. Sangramento e Queimando podem causar dano simultâneo."]
    ]],
    ["Condições físicas", [
        ["Sangramento","1d4 PV no início do turno, ignorando RD; se Morrendo, +1 falha de morte por turno. Ação principal e Medicina DT 11 encerram."],
        ["Queimando","1d6 PV no início do turno, ignorando RD. Ação principal com meios adequados extingue o fogo; sem teste se o método for evidente."],
        ["Atordoado","−2 em todos os testes até o fim do próximo turno afetado. Pode agir e se defender."],
        ["Imobilizado","Movimento 0; não pode Esquivar nem Contra-Atacar. Ataques e Aparar possíveis: −2. Ação principal para tentar escapar com resistência adequada."],
        ["Caído","Levantar custa 3m; ataques próprios −2; ataques corpo a corpo recebidos +2; rastejar custa 2m por metro."],
        ["Lento","Movimento 3m; correr concede mais 3m. Até o fim do próximo turno, salvo efeito específico."],
        ["Exausto","−2 em testes físicos; não pode correr. Recuperação Longa encerra."],
        ["Envenenado","−2 em testes de FOR, AGI e VIG e perícias associadas. No início do turno, VIG + Resistência DT 11 pode encerrar; antídoto adequado também."],
        ["Cego","−4 em ataques dependentes de visão; testes exclusivamente visuais de Observação falham; movimento 3m. Defesas exigem perceber o ataque."],
        ["Surdo","Falha em testes exclusivamente auditivos. Demais ações permanecem possíveis."]
    ]],
    ["Condições mentais", [
        ["Amedrontado","−2 contra a fonte do medo; não se aproxima voluntariamente sem resistir. PRE + Discernimento DT 11; por padrão, até o fim do próximo turno."],
        ["Apavorado","−4 contra a fonte do medo; deve afastar-se por rota segura e não se aproximar. PRE + Discernimento DT 16; por padrão, até o fim do próximo turno."],
        ["Confuso","−2 em todos os testes; sem reações que exijam decisões complexas. Mantém defesas comuns contra ataques percebidos."],
        ["Desorientado","−2 em Observação, Investigação e Mobilidade. Não identifica automaticamente a origem de sons ou ataques."],
        ["Dominado","Controlador determina ações válidas, respeitando a economia do turno. PRE + Discernimento resiste conforme DT e duração do efeito."],
        ["Perturbado","−2 em testes de INT e PRE e perícias associadas. Sem perda automática de PM; termina conforme o efeito ou Recuperação Curta. Enquanto PM ≤ 25%, permanece ativo."]
    ]],
    ["Estados críticos", [
        ["Incapacitado","Sem ação principal, movimento, interação livre ou reação. RD continua aplicável."],
        ["Morrendo","0 PV; a cada turno próprio, 2d10 + VIG + Resistência. Três falhas acumuladas causam morte. Medicina DT 11 ou DT 16 para estabilizar."],
        ["Estabilizado","Inconsciente com 1 PV. Desperta após Recuperação Longa e recuperação especial de +5 PV; outras regras de lesão continuam aplicáveis."],
        ["Inconsciente","Sem ações ou defesas ativas. Ataques recebidos usam DT fixa 11; RD da proteção funciona."],
        ["Lesão Grave","Golpe após RD causa pelo menos metade dos PV máximos e reduz a 0 PV. Estabilizar: DT 16. −2 físicos até outra Recuperação Longa posterior à do despertar."],
        ["Colapso Mental","0 PM: Incapacitado até recuperar ao menos 1 PM."]
    ]]
];

const [cabinTitle,cabinRules]=groups.shift();
const search = document.getElementById('campaign-rule-search');
const filters = document.getElementById('master-rules-filters');
const results = document.getElementById('campaign-rules-grid');
let category = '';

function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
}

function normalize(text) {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();
}


/* Minigames de Vestígios: progresso local e equipes vinculadas às fichas. */
const freshCabin = () => ({round:0, dice:[], locked:[false,false,false,false], heat:0, smoke:0, hits:0, history:[], pending:null, lastRoll:null, status:'ready', helpers:[], message:'', sign:1, team:[], training:{}, teamBusy:false, teamError:'', helper:'', target:0, adjust:1});
const cabin = {light:freshCabin(),fire:freshCabin(),water:freshCabin()};
const cabinSpecs = {
    light:{title:'Luz',icon:'ϟ',subtitle:'Circuito elétrico',goal:'3 dados adjacentes em ordem crescente · até 3 rolagens',limit:3,skills:'Tecnologia ou Ofício',domains:['Tecnologia','Ofício']},
    fire:{title:'Lareira',icon:'♨',subtitle:'Calor e ventilação',goal:'12 de calor antes de 8 de fumaça · até 4 rodadas',limit:4,skills:'Sobrevivência ou Ofício',domains:['Sobrevivência','Ofício']},
    water:{title:'Água',icon:'≈',subtitle:'Pressão da tubulação',goal:'Pressão 7–9 · 2 acertos em 3 rodadas',limit:3,skills:'Ofício ou Tecnologia',domains:['Ofício','Tecnologia']}
};
let activeCabin='light';
let cabinRoster=[],cabinRosterBusy=false,cabinRosterLoaded=false,cabinRosterError='';
let cabinRepaint=()=>{};
let cabinRevision='';
let cabinOverlayVisible=Boolean(document.getElementById('master-tab-minigames')?.classList.contains('active'));
function setCabinOverlay(visible){const next=Boolean(visible);if(next===cabinOverlayVisible)return;cabinOverlayVisible=next;publishCabin();}
function publishCabin(){
    cabinRevision=crypto.randomUUID();
    const systems=Object.entries(cabin).map(([key,s])=>({
        key,title:cabinSpecs[key].title,goal:cabinSpecs[key].goal,limit:cabinSpecs[key].limit,
        team:s.team.map(id=>({id,name:cabinMemberName(s,id),training:s.training[id]||null,used:s.helpers.some(x=>x.id===id)})),
        round:s.round,dice:s.dice.slice(),locked:s.locked.slice(),heat:s.heat,smoke:s.smoke,hits:s.hits,
        pending:s.pending?{...s.pending}:null,lastRoll:s.lastRoll,status:s.status,busy:s.teamBusy,message:s.teamError||s.message,
        history:s.history.slice(-12)
    }));
    window.CabinCharacters?.publish?.({revision:cabinRevision,systems,overlay:{visible:cabinOverlayVisible,active:activeCabin}});
}
function repaintCabin(){cabinRepaint();publishCabin();}
function receiveCabinAction(data){
    if(!data||data.revision!==cabinRevision||!Object.hasOwn(cabin,data.key))return;
    const key=data.key,id=data.id,s=cabin[key];
    if(!s.team.includes(id)||s.teamBusy||s.status!=='ready'||(s.lastRoll&&Date.now()-s.lastRoll.at<1600))return;
    const action=data.action;
    if(action==='roll'&&key==='light')void rollCabin(key,'roll',repaintCabin);
    else if(key==='fire'&&['feed','vent'].includes(action))void rollCabin(key,action,repaintCabin);
    else if(key==='water'&&['increase','decrease'].includes(action)&&!s.pending){s.sign=action==='increase'?1:-1;void rollCabin(key,'roll',repaintCabin);}
    else if(action==='confirm'&&s.pending)resolveCabin(key,repaintCabin);
    else if(action==='lock'&&key==='light'&&s.dice.length&&Number.isInteger(data.target)&&data.target>=0&&data.target<4){s.locked[data.target]=!s.locked[data.target];repaintCabin();}
    else if(action==='help'&&s.pending&&cabinAvailableHelpers(s).includes(id)&&Number.isInteger(data.amount)&&data.amount!==0&&Math.abs(data.amount)<=s.training[id].rank&&(key!=='fire'||data.amount<0)){
        s.helper=id;s.adjust=data.amount;s.target=Number.isInteger(data.target)?clamp(data.target,0,3):0;applyCabinHelp(key,repaintCabin);
    }
}

async function refreshCabinRoster(){
    if(cabinRosterBusy)return;
    cabinRosterBusy=true;cabinRosterError='';repaintCabin();
    try{
        cabinRoster=await window.CabinCharacters.list();
        cabinRosterLoaded=true;
    }catch(error){cabinRosterError='Não foi possível carregar os personagens. Tente atualizar.';cabinRosterLoaded=true;}
    finally{cabinRosterBusy=false;repaintCabin();}
}
function cabinTraining(key,profile){
    const values=new Map(Object.entries(profile.domains).map(([skill,value])=>[normalize(skill),Number(value)||0]));
    const skills=cabinSpecs[key].domains.map(skill=>({skill,degree:values.get(normalize(skill))||0})).sort((a,b)=>b.degree-a.degree);
    const best=skills[0];
    return {name:profile.name,skill:best.skill,degree:best.degree,rank:Math.min(3,Math.max(0,Math.floor(best.degree/2)))};
}
async function refreshCabinTraining(key){
    const s=cabin[key];if(s.teamBusy)return false;
    s.teamBusy=true;s.teamError='';repaintCabin();
    const team=[...s.team];
    try{
        const entries=await Promise.all(team.map(async id=>[id,cabinTraining(key,await window.CabinCharacters.read(id))]));
        s.training=Object.fromEntries(entries);return true;
    }catch(error){s.teamError='Não foi possível ler todas as fichas da equipe. Abra ou salve a ficha e tente novamente.';return false;}
    finally{s.teamBusy=false;repaintCabin();}
}
function cabinMemberName(s,id){return s.training[id]?.name||cabinRoster.find(p=>p.id===id)?.name||'Personagem';}
function cabinAvailableHelpers(s){return s.team.filter(id=>s.training[id]?.rank>0&&!s.helpers.some(x=>x.id===id));}
function renderCabinTeam(key){
    const s=cabin[key],section=element('section','','cabin-team');
    const header=element('div','','cabin-team-head');
    header.append(element('strong','Equipe · '+s.team.length+'/2'),cabinButton('Atualizar personagens',refreshCabinRoster,cabinRosterBusy||s.teamBusy,'secondary'));
    section.append(header,element('p','Escolha até dois personagens para '+cabinSpecs[key].title+'. As perícias são lidas das fichas antes de cada rolagem.','cabin-note'));
    const slots=element('div','','cabin-team-slots');
    for(let i=0;i<2;i++){
        const id=s.team[i],slot=element('div','','cabin-team-slot');
        slot.append(element('small','PERSONAGEM '+(i+1)),element('strong',id?cabinMemberName(s,id):'Vaga disponível'));
        if(id){const training=s.training[id];slot.append(element('small',training?training.skill+' +'+training.degree+' · '+(training.rank?'ajuste ±'+training.rank:'sem auxílio treinado'):'Perícias serão carregadas da ficha.'));}
        slots.append(slot);
    }
    section.append(slots);
    if(cabinRosterError)section.append(element('p',cabinRosterError,'cabin-note'));
    if(cabinRosterBusy)section.append(element('p','Carregando personagens da mesa…','cabin-note'));
    const cards=element('div','','cabin-team-cards');cards.setAttribute('role','group');cards.setAttribute('aria-label','Selecionar equipe de '+cabinSpecs[key].title);
    for(const player of cabinRoster){
        const selected=s.team.includes(player.id);
        const card=cabinButton('',()=>{if(s.round||s.teamBusy)return;if(selected){s.team=s.team.filter(id=>id!==player.id);delete s.training[player.id];}else if(s.team.length<2)s.team.push(player.id);s.helper='';s.teamError='';repaintCabin();if(s.team.length)void refreshCabinTraining(key);},s.round>0||s.teamBusy||(!selected&&s.team.length>=2),'cabin-team-card');
        card.setAttribute('aria-pressed',String(selected));
        const avatar=element('span','','cabin-team-avatar');
        if(player.photo){const img=element('img');img.src=player.photo;img.alt='';avatar.append(img);}else avatar.textContent=player.name.charAt(0).toUpperCase();
        const label=element('span','','cabin-team-name');label.append(element('strong',player.name),element('small',player.online?'Online':'Offline'));
        card.append(avatar,label,element('span',selected?'✓':'+','cabin-team-mark'));cards.append(card);
    }
    section.append(cards);
    if(s.round)section.append(element('p','Equipe fixa durante a tentativa. Reinicie para trocar os personagens.','cabin-note'));
    if(s.teamBusy)section.append(element('p','Consultando perícias nas fichas…','cabin-note'));
    if(s.teamError)section.append(element('p',s.teamError,'cabin-note'));
    return section;
}
const die = sides=>1+Math.floor(Math.random()*sides);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const sequence=values=>Array.isArray(values)&&values.some((n,i)=>Number.isInteger(n)&&n>=1&&n<=4&&values[i+1]===n+1&&values[i+2]===n+2);
function cabinButton(label,fn,disabled=false,klass=''){
    const b=element('button',label,'cabin-button '+klass);b.type='button';b.disabled=disabled;b.onclick=fn;return b;
}
function cabinField(label,control){
    const wrap=element('label','','cabin-field');wrap.append(element('span',label),control);return wrap;
}
function cabinMeter(label,value,max,kind){
    const wrap=element('div','','cabin-meter '+kind);
    const heading=element('div','','cabin-meter-heading');heading.append(element('span',label),element('strong',value+' / '+max));
    const bar=element('progress');bar.max=max;bar.value=clamp(value,0,max);bar.setAttribute('aria-label',label);
    wrap.append(heading,bar);return wrap;
}
async function rollCabin(key, action, repaint){
    const s=cabin[key],spec=cabinSpecs[key];
    if(s.pending||s.teamBusy||!s.team.length||s.status!=='ready'||s.round>=spec.limit)return;
    if(!await refreshCabinTraining(key))return;
    if(cabin[key]!==s||s.pending||s.status!=='ready')return;
    s.round++;
    s.lastRoll={id:crypto.randomUUID(),at:Date.now(),held:key==='light'?s.locked.map((v,i)=>Boolean(v&&s.dice[i])):[],kind:action};
    if(key==='light'){
        s.dice=Array.from({length:4},(_,i)=>s.locked[i]&&s.dice[i]?s.dice[i]:die(6));
        s.pending={};s.message='Forme três números consecutivos em posições adjacentes, da esquerda para a direita. Selecione os dados que quer manter ou use uma perícia antes de confirmar.';
    }else if(key==='fire'){
        s.pending=action==='vent'?{action,vent:die(6),heat:0,smoke:0}:{action,heat:die(8),smoke:die(4),vent:0};
        s.message='Confira o resultado e, se quiser, aplique o auxílio antes de confirmar.';
    }else{
        const base=die(12),offset=die(4);
        s.pending={base,offset,pressure:Math.max(0,base+s.sign*offset),sign:s.sign};
        s.message='Confira a pressão antes de confirmar a rodada.';
    }
    repaintCabin();
}
function resolveCabin(key,repaint){
    const s=cabin[key],spec=cabinSpecs[key],p=s.pending;if(!p)return;
    let won=false,lost=false;
    if(key==='light'){
        won=sequence(s.dice);s.history.push('Rolagem '+s.round+': '+s.dice.join(' · '));
    }else if(key==='fire'){
        s.heat+=p.heat;s.smoke=Math.max(0,s.smoke+p.smoke-p.vent);
        s.history.push('Rodada '+s.round+': calor '+s.heat+' · fumaça '+s.smoke);
        lost=s.smoke>=8;won=!lost&&s.heat>=12;
    }else{
        const hit=p.pressure>=7&&p.pressure<=9;s.hits+=Number(hit);
        s.history.push('Rodada '+s.round+': pressão '+p.pressure+' — '+(hit?'estável':'instável'));
        won=s.hits>=2;lost=s.hits+(spec.limit-s.round)<2;
    }
    s.pending=null;
    s.status=won?'success':lost||s.round>=spec.limit?'failure':'ready';
    s.message=s.status==='success'?'Sistema restabelecido!':s.status==='failure'?'Tentativa encerrada. O mestre pode iniciar uma nova tentativa.':'Continue para a próxima rodada.';
    repaint();
}
function applyCabinHelp(key,repaint){
    const s=cabin[key];if(!s.pending||s.helpers.length>=2)return;
    const id=s.helper,training=s.training[id];
    if(!cabinAvailableHelpers(s).includes(id)||!training){s.message='Escolha um personagem treinado da equipe que ainda não ajudou.';repaint();return;}
    const name=training.name,rank=training.rank;
    const amount=clamp(Number(s.adjust)||1,-rank,rank);
    if(!amount)return;
    if(key==='light'){
        const i=clamp(Number(s.target)||0,0,3),old=s.dice[i],value=clamp(old+amount,1,6);
        if(old===value){s.message='Escolha um ajuste que altere o dado.';repaint();return;}
        s.dice[i]=value;
    }else if(key==='fire'){
        const p=s.pending,smoke=Math.max(0,s.smoke+p.smoke-p.vent);
        if(!smoke){s.message='Não há fumaça para reduzir.';repaint();return;}
        p.vent+=Math.min(smoke,Math.abs(amount));
    }else{
        const p=s.pending,next=Math.max(0,p.pressure+amount);
        if(next===p.pressure)return;p.pressure=next;
    }
    s.helpers.push({id,name});s.helper='';s.message='Auxílio aplicado: '+name+' · '+training.skill+' (+'+training.degree+').';s.history.push('Auxílio de '+name+' · '+training.skill+' ('+(amount>0?'+':'')+amount+').');repaint();
}
function renderCabinGame(){
    const root=element('div','','cabin-workbench');
    function paint(){
        root.replaceChildren();
        const overview=element('div','','cabin-overview');
        overview.append(element('div','OPERAÇÃO · RESTAURAR A CABANA','cabin-kicker'),element('h4','Faça a cabana voltar à vida'));
        const repaired=Object.values(cabin).filter(s=>s.status==='success').length;
        overview.append(cabinMeter('Sistemas restaurados',repaired,3,'complete'));
        const tabs=element('div','','cabin-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Sistemas da cabana');
        for(const [key,spec] of Object.entries(cabinSpecs)){
            const b=cabinButton('',()=>{activeCabin=key;repaintCabin();},false,'cabin-tab');
            b.setAttribute('aria-pressed',String(activeCabin===key));
            b.dataset.system=key;
            b.append(element('span',spec.icon,'cabin-symbol'),element('strong',spec.title),element('small',cabin[key].status==='success'?'Restaurado':cabin[key].status==='failure'?'Falhou':cabin[key].round?'Em andamento':cabin[key].team.length+' / 2 personagens'));
            tabs.append(b);
        }
        root.append(overview,tabs);
        const key=activeCabin,s=cabin[key],spec=cabinSpecs[key],finished=s.status!=='ready';
        const board=element('div','','cabin-board');board.dataset.system=key;
        const heading=element('div','','cabin-board-head');
        const name=element('div');name.append(element('div',spec.subtitle,'cabin-kicker'),element('h4',spec.title+' · '+spec.goal));
        heading.append(name,cabinButton('Reiniciar',()=>{if(s.round&&!confirm('Reiniciar apenas este desafio?'))return;cabin[key]={...freshCabin(),team:[...s.team],training:{...s.training}};repaintCabin();},s.teamBusy,'secondary'));
        board.append(heading,renderCabinTeam(key),cabinMeter(key==='light'?'Rolagens':'Rodadas',s.round,spec.limit,'round'));
        const tray=element('div','','cabin-dice');
        function tile(label,value,kind,click,pressed){
            const t=click?cabinButton('',click,false,'cabin-die'):element('div','','cabin-die');
            if(click)t.setAttribute('aria-pressed',String(pressed));
            t.dataset.kind=kind;t.append(element('small',label),element('strong',value===undefined?'–':String(value)));
            if(click)t.append(element('small',pressed?'Mantido':'Manter'));
            tray.append(t);
        }
        if(key==='light'){
            for(let i=0;i<4;i++)tile('D6'+(s.locked[i]?' · Mantido':''),s.dice[i],'light',null,s.locked[i]);
            if(s.dice.length)board.append(element('p',s.status==='success'?'Sequência válida confirmada.':sequence(s.dice)&&s.pending?'Sequência formada! Aguarde a confirmação do jogador.':'Busque três números consecutivos em posições adjacentes, da esquerda para a direita.','cabin-note'));
        }else if(key==='fire'){
            const p=s.pending;
            board.append(cabinMeter('Calor',s.heat+(p?.heat||0),12,'heat'),cabinMeter('Fumaça',Math.max(0,s.smoke+(p?.smoke||0)-(p?.vent||0)),8,'smoke'));
            tile('D8 · Calor',p?.action==='feed'?p.heat:undefined,'fire');
            tile('D4 · Fumaça',p?.action==='feed'?p.smoke:undefined,'smoke');
            tile('D6 · Ventilar',p?.action==='vent'?p.vent:undefined,'water');
        }else{
            const p=s.pending;
            board.append(cabinMeter('Rodadas estáveis',s.hits,2,'water'));
            tile('D12 · Pressão',p?.base,'water');tile('D4 · Ajuste',p?.offset,'water');
            const pressure=element('div','','cabin-pressure');
            const value=p?.pressure;
            pressure.append(element('div','PRESSÃO ATUAL','cabin-kicker'),element('strong',value===undefined?'–':String(value)),element('small',value===undefined?'Faixa ideal: 7–9':value>=7&&value<=9?'Estável':value<7?'Baixa':'Alta'));
            const scale=element('div','','cabin-pressure-scale');
            for(let i=0;i<=16;i++){const tick=element('span',String(i));if(i>=7&&i<=9)tick.classList.add('ideal');if(i===value)tick.classList.add('current');scale.append(tick);}
            pressure.append(scale);board.append(pressure);
        }
        board.append(tray);
        window.MechanicDice?.cabin(board,tray,key,s);
        const spectator=element('div','','cabin-help');
        spectator.append(element('strong','Acompanhamento ao vivo'),element('p',s.team.length?'Os jogadores vinculados controlam as rolagens e os auxílios na própria ficha.':'Vincule personagens para abrir o minigame nas fichas.','cabin-note'));
        spectator.append(element('p','Auxílios utilizados: '+s.helpers.length+'/2'+(s.helpers.length?' · '+s.helpers.map(x=>x.name).join(', '):''),'cabin-note'));
        board.append(spectator);
        const status=element('div',s.message||'Pronto para iniciar o desafio.','cabin-status');status.dataset.status=s.status;status.setAttribute('role','status');board.append(status);
        if(s.history.length){const history=element('details','','cabin-history');history.append(element('summary','Histórico de resultados'));for(const line of s.history)history.append(element('p',line));board.append(history);}
        root.append(board);
    }
    cabinRepaint=paint;paint();if(!cabinRosterLoaded&&!cabinRosterBusy)void refreshCabinRoster();return root;
}

function renderMinigames(){
    const host=document.getElementById('master-minigames-content');
    if(!host)return;
    if(host.querySelector('.cabin-workbench')){cabinRepaint();return;}
    const section=element('section','','master-rules-section master-cabin-rules');
    section.append(element('h3',cabinTitle),renderCabinGame());
    const details=element('details','','cabin-reference');
    details.append(element('summary','Consultar regras da cabana'));
    const cards=element('div','','master-rules-entries');
    for(const [title,detail] of cabinRules){const card=element('article','','master-rule-entry');card.append(element('h4',title),element('p',detail));cards.append(card);}
    details.append(cards);section.append(details);host.replaceChildren(section);
}
function renderRules() {
    const words = normalize(search.value).split(/\s+/).filter(Boolean);
    const sections = [];

    for (const [name, rules] of groups) {
        if (category && name !== category) continue;

        const matches = rules.filter(([title, detail]) => {
            const content = normalize([name, title, detail].join(' '));
            return words.every(word => content.includes(word));
        });
        if (!matches.length) continue;

        const section = element('section', '', 'master-rules-section');
        const cards = element('div', '', 'master-rules-entries');
        section.append(element('h3', name));
        section.append(cards);

        for (const [title, detail] of matches) {
            const card = element('article', '', 'master-rule-entry');
            card.append(element('h4', title), element('p', detail));
            cards.append(card);
        }
        sections.push(section);
    }

    const empty = element('p', 'Nenhuma regra encontrada.', 'master-rules-empty');
    empty.setAttribute('role', 'status');
    results.replaceChildren(...(sections.length ? sections : [empty]));
}

for (const name of ['', ...groups.map(([group]) => group)]) {
    const button = element('button', name || 'Todas', 'master-rule-filter');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(!name));
    button.onclick = () => {
        category = name;
        for (const filter of filters.children) {
            filter.setAttribute('aria-pressed', String(filter === button));
        }
        renderRules();
    };
    filters.append(button);
}

search.oninput = renderRules;
window.MasterRules = {
    render: renderRules,
    publishCabin, receiveCabinAction, renderMinigames, setCabinOverlay,
    conditions: groups.filter(([name]) => ['Condições físicas', 'Condições mentais', 'Estados críticos'].includes(name))
};
if (document.getElementById('master-tab-rules').classList.contains('active')) renderRules();
if(cabinOverlayVisible){renderMinigames();publishCabin();}
})();
