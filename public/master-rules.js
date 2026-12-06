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
                "Role 4d6. Objetivo: obter três resultados numéricos consecutivos (por exemplo, 2, 3 e 4) entre os quatro dados, em até três rolagens.\nPerícias: Tecnologia ou Ofício. Uma intervenção permite ajustar o valor de um d6 para cima ou para baixo, conforme o grau de treinamento."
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


/* Minigames de Vestígios: estado local do escudo, independente das fichas. */
const freshCabin = () => ({round:0, dice:[], locked:[false,false,false,false], heat:0, smoke:0, hits:0, history:[], pending:null, status:'ready', helpers:[], message:'', sign:1, rank:1, helper:'', target:0, adjust:1});
const cabin = {light:freshCabin(),fire:freshCabin(),water:freshCabin()};
const cabinSpecs = {
    light:{title:'Luz',icon:'ϟ',subtitle:'Circuito elétrico',goal:'3 números consecutivos · até 3 rolagens',limit:3,skills:'Tecnologia ou Ofício'},
    fire:{title:'Lareira',icon:'♨',subtitle:'Calor e ventilação',goal:'12 de calor antes de 8 de fumaça · até 4 rodadas',limit:4,skills:'Sobrevivência ou Ofício'},
    water:{title:'Água',icon:'≈',subtitle:'Pressão da tubulação',goal:'Pressão 7–9 · 2 acertos em 3 rodadas',limit:3,skills:'Ofício ou Tecnologia'}
};
let activeCabin='light';
const die = sides=>1+Math.floor(Math.random()*sides);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const sequence=values=>[1,2,3,4].some(n=>[n,n+1,n+2].every(v=>values.includes(v)));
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
function rollCabin(key, action, repaint){
    const s=cabin[key],spec=cabinSpecs[key];
    if(s.pending||s.status!=='ready'||s.round>=spec.limit)return;
    s.round++;
    if(key==='light'){
        s.dice=Array.from({length:4},(_,i)=>s.locked[i]&&s.dice[i]?s.dice[i]:die(6));
        s.pending={};s.message='Selecione os dados que quer manter ou use uma perícia antes de confirmar.';
    }else if(key==='fire'){
        s.pending=action==='vent'?{action,vent:die(6),heat:0,smoke:0}:{action,heat:die(8),smoke:die(4),vent:0};
        s.message='Confira o resultado e, se quiser, aplique o auxílio antes de confirmar.';
    }else{
        const base=die(12),offset=die(4);
        s.pending={base,offset,pressure:Math.max(0,base+s.sign*offset),sign:s.sign};
        s.message='Confira a pressão antes de confirmar a rodada.';
    }
    repaint();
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
    const name=s.helper.trim(),id=normalize(name);
    if(!id||s.helpers.some(x=>x.id===id)){s.message='Informe um personagem que ainda não ajudou nesta tentativa.';repaint();return;}
    const rank=clamp(Number(s.rank)||1,1,3);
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
    s.helpers.push({id,name});s.helper='';s.message='Auxílio aplicado.';repaint();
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
            const b=cabinButton('',()=>{activeCabin=key;paint();},false,'cabin-tab');
            b.setAttribute('aria-pressed',String(activeCabin===key));
            b.dataset.system=key;
            b.append(element('span',spec.icon,'cabin-symbol'),element('strong',spec.title),element('small',cabin[key].status==='success'?'Restaurado':cabin[key].status==='failure'?'Falhou':cabin[key].round?'Em andamento':'Pendente'));
            tabs.append(b);
        }
        root.append(overview,tabs);
        const key=activeCabin,s=cabin[key],spec=cabinSpecs[key],finished=s.status!=='ready';
        const board=element('div','','cabin-board');board.dataset.system=key;
        const heading=element('div','','cabin-board-head');
        const name=element('div');name.append(element('div',spec.subtitle,'cabin-kicker'),element('h4',spec.title+' · '+spec.goal));
        heading.append(name,cabinButton('Reiniciar',()=>{if(s.round&&!confirm('Reiniciar apenas este desafio?'))return;cabin[key]=freshCabin();paint();},false,'secondary'));
        board.append(heading,cabinMeter(key==='light'?'Rolagens':'Rodadas',s.round,spec.limit,'round'));
        const tray=element('div','','cabin-dice');
        function tile(label,value,kind,click,pressed){
            const t=click?cabinButton('',click,false,'cabin-die'):element('div','','cabin-die');
            if(click)t.setAttribute('aria-pressed',String(pressed));
            t.dataset.kind=kind;t.append(element('small',label),element('strong',value===undefined?'–':String(value)));
            if(click)t.append(element('small',pressed?'Mantido':'Manter'));
            tray.append(t);
        }
        if(key==='light'){
            for(let i=0;i<4;i++)tile('D6',s.dice[i],'light',s.dice.length&&!finished?()=>{s.locked[i]=!s.locked[i];paint();}:null,s.locked[i]);
            if(s.dice.length)board.append(element('p',sequence(s.dice)?'Sequência formada! Confirme a rolagem.':'Busque três números distintos e consecutivos. Clique nos dados para mantê-los.','cabin-note'));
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
        const actions=element('div','','cabin-actions');
        if(key==='light')actions.append(cabinButton('Rolar 4d6',()=>rollCabin(key,'roll',paint),finished||!!s.pending));
        if(key==='fire')actions.append(cabinButton('Alimentar · d8 + d4',()=>rollCabin(key,'feed',paint),finished||!!s.pending),cabinButton('Ventilar · d6',()=>rollCabin(key,'vent',paint),finished||!!s.pending,'secondary'));
        if(key==='water')actions.append(cabinButton('Aumentar · d12 + d4',()=>{s.sign=1;rollCabin(key,'roll',paint);},finished||!!s.pending),cabinButton('Reduzir · d12 − d4',()=>{s.sign=-1;rollCabin(key,'roll',paint);},finished||!!s.pending,'secondary'));
        if(s.pending)actions.append(cabinButton('Confirmar '+(key==='light'?'rolagem':'rodada'),()=>resolveCabin(key,paint),false,'confirm'));
        board.append(actions);
        const help=element('details','','cabin-help');help.open=!!s.pending&&!finished;
        help.append(element('summary','Auxílio de perícias · '+s.helpers.length+'/2 intervenções'),element('p',spec.skills+' · Praticante ±1, Experiente ±2, Referência ±3. Uma intervenção por personagem.','cabin-note'));
        if(s.helpers.length)help.append(element('p','Já ajudaram: '+s.helpers.map(x=>x.name).join(', '),'cabin-note'));
        const fields=element('div','','cabin-help-fields');
        const input=element('input');input.type='text';input.placeholder='Nome do personagem';input.value=s.helper;input.oninput=()=>{s.helper=input.value;};
        const level=element('select');
        for(const [n,label] of [[1,'Praticante (+2)'],[2,'Experiente (+4)'],[3,'Referência (+6)']]){const opt=element('option',label);opt.value=String(n);level.append(opt);}
        level.value=String(s.rank);level.onchange=()=>{s.rank=Number(level.value);s.adjust=1;paint();};
        fields.append(cabinField('Personagem',input),cabinField('Domínio',level));
        if(key==='light'){const select=element('select');for(let i=0;i<4;i++){const opt=element('option','Dado '+(i+1));opt.value=String(i);select.append(opt);}select.value=String(s.target);select.onchange=()=>{s.target=Number(select.value);};fields.append(cabinField('Dado',select));}
        const adjust=element('select');
        for(let n=-s.rank;n<=s.rank;n++){if(!n||key==='fire'&&n>0)continue;const opt=element('option',(n>0?'+':'')+n);opt.value=String(n);adjust.append(opt);}
        if(key==='fire'&&s.adjust>0)s.adjust=-1;
        adjust.value=String(s.adjust);adjust.onchange=()=>{s.adjust=Number(adjust.value);};
        fields.append(cabinField(key==='fire'?'Reduzir fumaça':'Ajuste',adjust));
        help.append(fields,cabinButton('Aplicar auxílio',()=>applyCabinHelp(key,paint),!s.pending||s.helpers.length>=2||finished,'secondary'));
        board.append(help);
        const status=element('div',s.message||'Pronto para iniciar o desafio.','cabin-status');status.dataset.status=s.status;status.setAttribute('role','status');board.append(status);
        if(s.history.length){const history=element('details','','cabin-history');history.append(element('summary','Histórico de resultados'));for(const line of s.history)history.append(element('p',line));board.append(history);}
        root.append(board);
    }
    paint();return root;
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
        if (name === 'Minigame da Cabana') section.classList.add('master-cabin-rules');
        const cards = element('div', '', 'master-rules-entries');
        section.append(element('h3', name));
        if (name === 'Minigame da Cabana') section.append(renderCabinGame());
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
    conditions: groups.filter(([name]) => ['Condições físicas', 'Condições mentais', 'Estados críticos'].includes(name))
};
if (document.getElementById('master-tab-rules').classList.contains('active')) renderRules();
})();
