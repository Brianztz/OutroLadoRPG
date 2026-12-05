const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const html = fs.readFileSync(path.join(__dirname, '../public/mestre-temporada.html'), 'utf8');
const document = new JSDOM(html).window.document;

test('escudo: barra do mestre possui só cinco ações por ícones acessíveis', () => {
  const actions = document.querySelector('.master-top-actions');
  const buttons = [...actions.querySelectorAll('button')];
  assert.equal(buttons.length, 5);
  assert.deepEqual(buttons.map(button => button.id), [
    'master-back-menu',
    'master-saved-sheets-button',
    'master-overlay-button',
    'master-invite-button',
    'combat-mode-button'
  ]);
  for (const button of buttons) {
    assert(button.querySelector('svg[aria-hidden="true"]'), `Ícone ausente em ${button.id}`);
    assert(button.getAttribute('aria-label'), `Descrição acessível ausente em ${button.id}`);
    assert(button.getAttribute('title'), `Tooltip ausente em ${button.id}`);
    assert.equal(button.textContent.trim(), '');
  }
  assert.equal(actions.querySelector('#master-table-button'), null);
  assert.equal(actions.querySelector('.btn-create-catalog-entry'), null);
  assert.equal(document.getElementById('master-table-code'), null);
  assert.equal(document.getElementById('master-invite-table').type, 'text');
});

test('escudo: criação de item/arma está no painel Equipamentos, junto ao catálogo salvo', () => {
  const tab = document.querySelector('[data-master-tab="equipment"]');
  const panel = document.getElementById('master-tab-equipment');
  assert.equal(tab,null);
  assert(panel);
  assert.equal(panel.tagName, 'DIALOG');
  assert.equal(document.querySelector('.players-section #equipment-button').getAttribute('aria-controls'), panel.id);
  assert.equal(panel.querySelectorAll('[data-catalog-filter]').length, 7);
  assert(panel.querySelector('#catalog-grid'));
  assert(panel.querySelector('#catalog-search'));
  assert(panel.querySelector('#catalog-count'));
  assert.equal(panel.querySelector('.btn-create-catalog-entry').getAttribute('onclick'), 'openCatalogCreator()');
  assert.equal(document.querySelector('.master-top-actions .btn-create-catalog-entry'), null);
  assert.equal(document.getElementById('master-items-catalog-legacy'), null);
  assert(html.includes("customCatalogEntries = loadCustomCatalogEntries()"));
  assert(html.includes("...customCatalogEntries"));
});

test('escudo: modo de combate mantém o desenho e atualiza o nome acessível', () => {
  const button = document.getElementById('combat-mode-button');
  assert.equal(button.getAttribute('aria-pressed'), 'false');
  assert(button.querySelector('svg'));
  assert(html.includes("button.setAttribute('aria-pressed', String(combatModeEnabled))"));
  assert(html.includes("button.setAttribute('aria-label', actionLabel)"));
  assert(!html.includes("button.textContent = combatModeEnabled ? '⚔ MODO DE COMBATE"));
});

test('modo de combate do mestre controla todos os retratos, inclusive após reconexão', () => {
  const vm = require('node:vm');
  const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const overlay = read('public/overlay.html');
  const part = (source, start, end) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));
  const grid = document.createElement('div');
  const add = code => {
    const widget = document.createElement('article');
    widget.className = 'player-widget';
    widget.dataset.code = code;
    widget.innerHTML = '<div class="identity"></div><div class="combat-stats"></div>';
    grid.append(widget);
  };
  add('P1');
  add('P2');
  const packets = [];
  const master = vm.createContext({
    document, combatModeEnabled:false, masterTableCode:'MESA', initiativeState:{entries:[]},
    localStorage:{setItem(){}}, masterStorageKey:key=>key, renderInitiative(){},
    socket:{connected:true,emit:(event,data)=>packets.push({event,data})}
  });
  vm.runInContext(part(html,'function setCombatMode(', 'function switchMasterTab(') +
    part(html,'function publishInitiativeState(', 'function sortInitiativeEntries('),master);
  master.toggleCombatMode();
  master.publishInitiativeState();
  master.setCombatMode(false);
  assert.deepEqual(packets.map(p=>p.data.combatMode),[true,true,false]);
  assert(packets.every(p=>p.event==='initiative_state_change' && p.data.mesa==='MESA'));
  for(const file of ['src/worker.js','server.js']){
    const context = vm.createContext({grid, restartTimedEffect(){}});
    vm.runInContext(part(read(file),'function normalizeInitiativeState(', 'function normalizeClueInspectionState(') +
      part(overlay,'function activePlayerCode()', "socket.on('connect'"),context);
    for(const [index,packet] of packets.entries()){
      if(index===1 && grid.children.length===2) add('P3');
      context.initiativeState=context.normalizeInitiativeState(packet.data);
      context.updateTurnHighlight();
      for(const widget of grid.children){
        assert.equal(widget.classList.contains('combat-mode'),index!==2);
        assert.equal(widget.querySelector('.identity').classList.contains('hidden'),index!==2);
        assert.equal(widget.querySelector('.combat-stats').classList.contains('active'),index!==2);
      }
    }
  }
});
