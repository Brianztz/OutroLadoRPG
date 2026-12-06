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
                "Lareira · 1d8, 1d4 e 1d6",
                "Dados: 1d8 de Calor, 1d4 de Fumaça e 1d6 de Ventilação.\nDT de Calor: 12. Alcance esse total acumulado antes que a Fumaça acumulada chegue a 8.\nPerícias: Sobrevivência ou Ofício. Uma intervenção reduz a Fumaça conforme o grau de treinamento."
            ],
            [
                "Água · 1d12 + 1d4",
                "Role 1d12 + 1d4 para o desafio da pressão. Faixa de pressão adequada: de 7 a 9. Objetivo: atingir essa faixa em pelo menos duas de três rodadas.\nPerícias: Ofício ou Tecnologia. Uma intervenção ajusta a pressão final para cima ou para baixo conforme o grau de treinamento."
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
        section.append(element('h3', name), cards);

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
