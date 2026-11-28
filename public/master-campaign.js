/* Campaign notebook and public presentation, authenticated by the table API. */
(function(){
'use strict';
const $=id=>document.getElementById(id),physical=()=>OLFirebase.seasonScopedTable(masterTableCode,'temporada');
const categories={sessions:['Sessão',['Planejada','Em andamento','Concluída']],mysteries:['Mistério',['Em aberto','Investigando','Resolvido']],npcs:['NPC',['Ativo','Desaparecido','Falecido','Desconhecido']]};
const rules=[["Combate","Iniciativa","2d10 + DES + Mobilidade. Uma rodada: ação principal, 6m, interação livre e reação."],["Combate","Ataques","Corpo a corpo: POT ou DES + Confronto. Distância: DES + Pontaria. Empates favorecem o defensor."],["Recuperação","Curta","1h segura; 1d6 + CON PV e 1d6 + CNS PM (mínimo 1). Até duas entre longas."],["Recuperação","Longa","8h segura; 2d6 + CON PV e 2d6 + CNS PM, limitados aos máximos."],["Paranormal","Exposição","DT 11, 16 ou 21; perda de 1d4, 1d6 ou 2d6 PM na falha. CNS + Resistência."],["Condições","Acúmulo","Condições idênticas não acumulam. Na mesma natureza, aplica-se a maior penalidade. Sangramento e Queimando podem causar dano simultâneo."],["Físicas","Sangramento","1d4 PV no início do turno, ignorando RD; se Morrendo, +1 falha de morte por turno. Ação principal e Medicina DT 11 encerram."],["Físicas","Queimando","1d6 PV no início do turno, ignorando RD. Ação principal com meios adequados extingue o fogo; sem teste se o método for evidente."],["Físicas","Atordoado","−2 em todos os testes até o fim do próximo turno afetado. Pode agir e se defender."],["Físicas","Imobilizado","Movimento 0; não pode Esquivar nem Contra-Atacar. Ataques e Aparar possíveis: −2. Ação principal para tentar escapar com resistência adequada."],["Físicas","Caído","Levantar custa 3m; ataques próprios −2; ataques corpo a corpo recebidos +2; rastejar custa 2m por metro."],["Físicas","Lento","Movimento 3m; correr concede mais 3m. Até o fim do próximo turno, salvo efeito específico."],["Físicas","Exausto","−2 em testes físicos; não pode correr. Recuperação Longa encerra."],["Físicas","Envenenado","−2 em testes de POT, DES e CON e perícias associadas. No início do turno, CON + Resistência DT 11 pode encerrar; antídoto adequado também."],["Físicas","Cego","−4 em ataques dependentes de visão; testes exclusivamente visuais de Observação falham; movimento 3m. Defesas exigem perceber o ataque."],["Físicas","Surdo","Falha em testes exclusivamente auditivos. Demais ações permanecem possíveis."],["Mentais","Amedrontado","−2 contra a fonte do medo; não se aproxima voluntariamente sem resistir. CNS + Discernimento DT 11; por padrão, até o fim do próximo turno."],["Mentais","Apavorado","−4 contra a fonte do medo; deve afastar-se por rota segura e não se aproximar. CNS + Discernimento DT 16; por padrão, até o fim do próximo turno."],["Mentais","Confuso","−2 em todos os testes; sem reações que exijam decisões complexas. Mantém defesas comuns contra ataques percebidos."],["Mentais","Desorientado","−2 em Observação, Investigação e Mobilidade. Não identifica automaticamente a origem de sons ou ataques."],["Mentais","Dominado","Controlador determina ações válidas, respeitando a economia do turno. CNS + Discernimento resiste conforme DT e duração do efeito."],["Mentais","Perturbado","−2 em testes de RAC e CNS e perícias associadas. Sem perda automática de PM; termina conforme o efeito ou Recuperação Curta. Enquanto PM ≤ 25%, permanece ativo."],["Estados críticos","Incapacitado","Sem ação principal, movimento, interação livre ou reação. RD continua aplicável."],["Estados críticos","Morrendo","0 PV; a cada turno próprio, 2d10 + CON + Resistência. Três falhas acumuladas causam morte. Medicina DT 11 ou DT 16 para estabilizar."],["Estados críticos","Estabilizado","Inconsciente com 1 PV. Desperta após Recuperação Longa e recuperação especial de +5 PV; outras regras de lesão continuam aplicáveis."],["Estados críticos","Inconsciente","Sem ações ou defesas ativas. Ataques recebidos usam DT fixa 11; RD da proteção funciona."],["Estados críticos","Lesão Grave","Golpe após RD causa pelo menos metade dos PV máximos e reduz a 0 PV. Estabilizar: DT 16. −2 físicos até outra Recuperação Longa posterior à do despertar."],["Estados críticos","Colapso Mental","0 PM: Incapacitado até recuperar ao menos 1 PM."]];
let notebook=null,revision='',view='sessions',editing=null,loading=false,writing=false,stage=null,stageRevision='',stageBusy=false,picture='';
const uuid=()=>crypto.randomUUID(),status=t=>$('campaign-sync').textContent=t;
function element(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function button(text,fn,cls){const e=element('button',text,cls);e.type='button';e.onclick=fn;return e;}
function options(select,entries,selected=[]){select.replaceChildren();for(const [value,name] of entries){const option=element('option',name);option.value=value;option.selected=selected.includes(value);select.append(option);}}
function links(){return [...(notebook?.mysteries||[]).map(x=>['mystery:'+x.id,'Mistério · '+x.title]),...(notebook?.npcs||[]).map(x=>['npc:'+x.id,'NPC · '+x.title]),...masterCluesState.map(x=>['clue:'+x.id,'Pista · '+x.title])];}
function linkedLabel(key){return links().find(x=>x[0]===key)?.[1]||'Registro removido';}
function render(){
 const grid=$('campaign-grid');grid.replaceChildren();$('campaign-add').disabled=!notebook||writing;$('campaign-add').textContent='+ '+({sessions:'NOVA SESSÃO',mysteries:'NOVO MISTÉRIO',npcs:'NOVO NPC'}[view]||'NOVO REGISTRO');
 if(!notebook){grid.append(element('p','O arquivo ainda não foi carregado.','campaign-empty'));return;}
 const query=$('campaign-search').value.toLocaleLowerCase('pt-BR');
 const records=(notebook[view]||[]).filter(x=>(x.title+' '+x.detail+' '+x.location+' '+x.status).toLocaleLowerCase('pt-BR').includes(query));
 for(const entry of records){
  const card=element('article',undefined,'campaign-card'),head=element('div',undefined,'campaign-card-head');
  head.append(element('h3',entry.title),element('span',entry.status,'campaign-status'));card.append(head);
  if(entry.date||entry.location)card.append(element('small',[entry.date,entry.location].filter(Boolean).join(' · ')));
  card.append(element('p',entry.detail||'Sem informações adicionais.','campaign-description'));
  if(entry.links?.length){const linked=element('div',undefined,'campaign-links');for(const key of entry.links)linked.append(element('span',linkedLabel(key)));card.append(linked);}
  const actions=element('div',undefined,'campaign-actions');
  actions.append(button('EDITAR',()=>edit(entry)),button('EXCLUIR',()=>{if(confirm('Excluir '+entry.title+'?'))void persist({...notebook,[view]:notebook[view].filter(e=>e.id!==entry.id)});},'campaign-delete'));card.append(actions);grid.append(card);
 }
 if(!records.length)grid.append(element('p',query?'Nenhum resultado.':'Nenhum registro. Adicione o primeiro.','campaign-empty'));
}
async function load(){if(loading||writing)return;loading=true;status('Carregando…');try{const result=await OLNative.readMasterPlanner(physical());notebook=result.data;revision=result.revision;status('Arquivo da mesa salvo');}catch(e){status('Não foi possível carregar · reabra a aba para tentar novamente');}finally{loading=false;render();}}
async function persist(next){
 if(writing||!notebook)return false;writing=true;status('Salvando…');render();$('campaign-editor-save').disabled=true;
 try{const result=await OLNative.writeMasterPlanner(physical(),revision,next);notebook=result.data;revision=result.revision;status('Salvo na nuvem');return true;}
 catch(e){status(e.status===409?'Outro mestre alterou o arquivo. Reabra a aba e revise antes de salvar.':'Falha ao salvar. Seus dados no formulário foram mantidos.');return false;}
 finally{writing=false;$('campaign-editor-save').disabled=false;render();}
}
function edit(entry){
 if(!notebook||writing)return;editing=entry?.id||null;
 const [label,states]=categories[view];$('campaign-editor-title').textContent=(entry?'Editar ':'Novo registro · ')+label;
 $('campaign-record-title').value=entry?.title||'';$('campaign-record-date').value=entry?.date||'';$('campaign-date-wrap').hidden=view!=='sessions';
 $('campaign-record-location').value=entry?.location||'';$('campaign-record-detail').value=entry?.detail||'';
 options($('campaign-record-status'),states.map(x=>[x,x]),[entry?.status||states[0]]);
 options($('campaign-record-links'),links().filter(x=>!x[0].endsWith(':'+editing)),entry?.links||[]);
 $('campaign-editor').showModal();
}
$('campaign-editor-form').onsubmit=async e=>{e.preventDefault();if(writing||!notebook)return;
 const title=$('campaign-record-title').value.trim();if(!title)return;
 const record={id:editing||uuid(),title,date:view==='sessions'?$('campaign-record-date').value:'',location:$('campaign-record-location').value.trim(),status:$('campaign-record-status').value,detail:$('campaign-record-detail').value,links:[...$('campaign-record-links').selectedOptions].map(o=>o.value)};
 const entries=notebook[view];if(!editing&&entries.length>=100){status('Limite de 100 registros por categoria.');return;}
 if(await persist({...notebook,[view]:editing?entries.map(x=>x.id===editing?record:x):[...entries,record]}))$('campaign-editor').close();
};
$('campaign-editor-close').onclick=()=>{if(!writing)$('campaign-editor').close();};$('campaign-add').onclick=()=>edit();$('campaign-search').oninput=render;
function selectView(id){view=id;for(const b of document.querySelectorAll('[data-campaign-view]'))b.setAttribute('aria-pressed',String(b.dataset.campaignView===id));$('campaign-records').hidden=id==='stage';$('campaign-stage').hidden=id!=='stage';if(id==='stage')void loadStage();else render();}
for(const b of document.querySelectorAll('[data-campaign-view]'))b.onclick=()=>selectView(b.dataset.campaignView);
function renderStage(){ $('campaign-scene-status').textContent=stage?.scene?'Ativa: '+stage.scene.title:'Nenhuma cena ativa.';$('campaign-presentation-status').textContent=stage?.presentation?'Em exibição: '+stage.presentation.title:'Nenhum material em exibição.';for(const id of ['campaign-start-scene','campaign-end-scene','campaign-show','campaign-hide'])$(id).disabled=!stage||stageBusy;
 $('campaign-end-scene').disabled||=!stage?.scene;$('campaign-hide').disabled||=!stage?.presentation;
}
async function loadStage(){if(stageBusy)return;stageBusy=true;renderStage();try{const result=await OLNative.readTableStage(physical());stage=result.data;stageRevision=result.revision;options($('campaign-clue'),[['','Selecionar uma pista (opcional)'],...masterCluesState.map(c=>[c.id,c.title])]);}catch(e){status('Falha ao carregar apresentação.');}finally{stageBusy=false;renderStage();}}
async function updateStage(patch){if(!stage||stageBusy)return;stageBusy=true;renderStage();try{const result=await OLNative.writeTableStage(physical(),stageRevision,{...stage,...patch});stage=result.data;stageRevision=result.revision;status('Mesa atualizada');}catch(e){status(e.status===409?'A apresentação mudou em outra janela. Reabra esta aba.':'Não foi possível atualizar a mesa.');}finally{stageBusy=false;renderStage();}}
$('campaign-start-scene').onclick=()=>{const title=$('campaign-scene-title').value.trim();if(!title){$('campaign-scene-title').focus();return;}if(confirm('Iniciar uma nova cena e liberar os usos por cena?'))void updateStage({scene:{id:uuid(),title}});};
$('campaign-end-scene').onclick=()=>{if(confirm('Encerrar a cena atual?'))void updateStage({scene:null});};
function setPicture(value){picture=value;$('campaign-presentation-preview').hidden=!value;$('campaign-clear-image').hidden=!value;if(value)$('campaign-presentation-preview').src=value;else $('campaign-presentation-preview').removeAttribute('src');}
async function compress(src){const img=new Image();img.src=src;await img.decode();const canvas=document.createElement('canvas');const scale=Math.min(1,850/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#111';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);for(let q=.8;q>=.15;q-=.1){const value=canvas.toDataURL('image/jpeg',q);if(value.length<=85000)return value;}throw Error('Imagem grande demais.');}
let pictureVersion=0;
$('campaign-presentation-image').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;const generation=++pictureVersion;if(file.size>20*1024*1024){status('Imagem deve ter até 20 MB.');return;}const url=URL.createObjectURL(file);try{const result=await compress(url);if(generation===pictureVersion)setPicture(result);}catch(_){status('Não foi possível preparar a imagem.');}finally{URL.revokeObjectURL(url);}};
$('campaign-clear-image').onclick=()=>{++pictureVersion;setPicture('');};
$('campaign-clue').onchange=async()=>{const clue=masterCluesState.find(c=>c.id===$('campaign-clue').value);if(!clue)return;const generation=++pictureVersion;$('campaign-presentation-title').value=clue.title.slice(0,120);$('campaign-presentation-text').value='';setPicture('');const src=clue.coverImg||clue.img||clue.pages?.[0]?.img;if(src){try{const value=await compress(src);if(generation===pictureVersion)setPicture(value);}catch(_){status('Imagem não disponível. Escolha um arquivo local.');}}};
$('campaign-show').onclick=()=>{const title=$('campaign-presentation-title').value.trim(),text=$('campaign-presentation-text').value.trim();if(!title||(!text&&!picture)){status('Informe título e texto ou imagem.');return;}if(confirm('Apresentar este material a todos os jogadores desta mesa?'))void updateStage({presentation:{id:uuid(),title,text,image:picture}});};
$('campaign-hide').onclick=()=>void updateStage({presentation:null});
function renderRules(){const grid=$('campaign-rules-grid'),query=$('campaign-rule-search').value.toLocaleLowerCase('pt-BR');grid.replaceChildren();for(const [group,title,detail] of rules.filter(x=>x.join(' ').toLocaleLowerCase('pt-BR').includes(query))){const card=element('article',undefined,'campaign-card');card.append(element('small',group),element('h3',title),element('p',detail));grid.append(card);}if(!grid.children.length)grid.append(element('p','Nenhuma regra encontrada.','campaign-empty'));}
$('campaign-rule-search').oninput=renderRules;
window.MasterCampaign={open(){if(!notebook||!writing)void load();if(view==='stage')void loadStage();},rules:renderRules};
if(document.getElementById('master-tab-campaign').classList.contains('active'))window.MasterCampaign.open();
if(document.getElementById('master-tab-rules').classList.contains('active'))renderRules();
})();
