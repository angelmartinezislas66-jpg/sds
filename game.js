// Duelo de Cartas - Arcade 2D
// Main game entry point

import { GameEngine } from './engine.js';
import { Renderer } from './renderer.js';
import { InputManager } from './input.js';
import { AI } from './ai.js';
import { CardDatabase } from './cards.js';

// Global game instance
let game = null;
let renderer = null;
let input = null;
let ai = null;

// DOM elements
const screens = {
  start: document.getElementById('startScreen'),
  deckBuilder: document.getElementById('deckBuilder'),
  gameOver: document.getElementById('gameOverScreen')
};

const elements = {
  deckGrid: document.getElementById('deckGrid'),
  selectedCount: document.getElementById('selectedCount'),
  startBattleBtn: document.getElementById('startBattleBtn'),
  restartBtn: document.getElementById('restartBtn'),
  actionMenu: document.getElementById('actionMenu'),
  benchPanel: document.getElementById('benchPanel'),
  turnIndicator: document.getElementById('turnIndicator'),
  actionLog: document.getElementById('actionLog'),
  winnerText: document.getElementById('winnerText'),
  loserText: document.getElementById('loserText'),
  finalStats: document.getElementById('finalStats'),
  playerName: document.getElementById('playerName'),
  enemyName: document.getElementById('enemyName'),
  playerHpBar: document.getElementById('playerHpBar'),
  enemyHpBar: document.getElementById('enemyHpBar'),
  playerHpText: document.getElementById('playerHpText'),
  enemyHpText: document.getElementById('enemyHpText'),
  playerAtk: document.getElementById('playerAtk'),
  enemyAtk: document.getElementById('enemyAtk'),
  playerSpd: document.getElementById('playerSpd'),
  enemySpd: document.getElementById('enemySpd'),
  btnAttack: document.getElementById('btnAttack'),
  btnSpecial: document.getElementById('btnSpecial'),
  btnSwap: document.getElementById('btnSwap'),
  btnItem: document.getElementById('btnItem'),
  btnPass: document.getElementById('btnPass')
};

// State
let selectedCards = [];
let gameMode = 'single';
let playerDeck = [];
let enemyDeck = [];

// Initialize
async function init() {
  await CardDatabase.load();
  setupEventListeners();
  buildDeckGrid();
  showScreen('start');
}

// Wait for DOM to be ready before initializing
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

function setupEventListeners() {
  // Mode selection
  document.getElementById('modeSingle').addEventListener('click', () => {
    gameMode = 'single';
    showScreen('deckBuilder');
  });
  document.getElementById('modeMulti').addEventListener('click', () => {
    gameMode = 'multi';
    showScreen('deckBuilder');
    log('Modo multijugador no implementado aún', 'system');
  });

  // Deck builder
  elements.startBattleBtn.addEventListener('click', startBattle);
  elements.restartBtn.addEventListener('click', () => {
    showScreen('deckBuilder');
    resetSelection();
  });

  // Action buttons
  elements.btnAttack.addEventListener('click', () => onAction('attack'));
  elements.btnSpecial.addEventListener('click', () => onAction('special'));
  elements.btnSwap.addEventListener('click', () => onAction('swap'));
  elements.btnItem.addEventListener('click', () => onAction('item'));
  elements.btnPass.addEventListener('click', () => onAction('pass'));
}

function showScreen(screenName) {
  Object.values(screens).forEach(s => s.classList.add('hidden'));
  screens[screenName].classList.remove('hidden');
}

function buildDeckGrid() {
  elements.deckGrid.innerHTML = '';
  CardDatabase.allCards.forEach(card => {
    const div = document.createElement('div');
    div.className = 'deckCard';
    div.dataset.name = card.name;
    div.innerHTML = `
      <span class="emoji">${card.emoji}</span>
      <span class="name">${card.name}</span>
      <div class="stats">
        <div class="stat"><span class="statIcon">❤️</span>${card.hp}</div>
        <div class="stat"><span class="statIcon">⚔️</span>${card.atk}</div>
        <div class="stat"><span class="statIcon">⚡</span>${card.spd}</div>
      </div>
      <span class="typeBadge ${card.type === 1 ? 'night' : 'normal'}">${card.type === 1 ? '🌙' : ''}</span>
    `;
    div.addEventListener('click', () => toggleCardSelection(card, div));
    elements.deckGrid.appendChild(div);
  });
}

function toggleCardSelection(card, element) {
  const index = selectedCards.findIndex(c => c.name === card.name);
  if (index >= 0) {
    selectedCards.splice(index, 1);
    element.classList.remove('selected');
  } else if (selectedCards.length < 5) {
    selectedCards.push(card);
    element.classList.add('selected');
  }
  updateSelectionCount();
}

function updateSelectionCount() {
  elements.selectedCount.textContent = `${selectedCards.length} / 5 cartas seleccionadas`;
  elements.startBattleBtn.disabled = selectedCards.length !== 5;
}

function resetSelection() {
  selectedCards = [];
  document.querySelectorAll('.deckCard').forEach(el => el.classList.remove('selected'));
  updateSelectionCount();
}

async function startBattle() {
  playerDeck = selectedCards.map(c => CardDatabase.createCardInstance(c));
  enemyDeck = generateEnemyDeck();

  showScreen('gameOver'); // temporarily hide deck builder
  screens.deckBuilder.classList.add('hidden');
  screens.gameOver.classList.add('hidden');

  // Initialize game engine
  const canvas = document.getElementById('gameCanvas');
  game = new GameEngine(playerDeck, enemyDeck, gameMode);
  renderer = new Renderer(canvas, game);
  input = new InputManager(game, renderer);
  ai = new AI(game);

  // Set up callbacks
  game.onLog = (msg, type) => log(msg, type);
  game.onTurnChange = (player) => showTurnIndicator(player);
  game.onGameOver = (winner) => showGameOver(winner);
  game.onActionMenu = (show, actions) => showActionMenu(show, actions);
  game.onBenchChange = (show, bench, activeIndex, onSelect) => showBench(show, bench, activeIndex, onSelect);

  // Start game loop
  game.start();
  renderer.start();
}

function generateEnemyDeck() {
  const available = CardDatabase.allCards.filter(c => !selectedCards.some(s => s.name === c.name));
  const shuffled = [...available].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 5).map(c => CardDatabase.createCardInstance(c));
}

function log(message, type = 'info') {
  const entry = document.createElement('div');
  entry.className = `logEntry ${type}`;
  entry.textContent = message;
  elements.actionLog.insertBefore(entry, elements.actionLog.firstChild);
  while (elements.actionLog.children.length > 15) {
    elements.actionLog.removeChild(elements.actionLog.lastChild);
  }
}

function showTurnIndicator(player) {
  const indicator = elements.turnIndicator;
  indicator.textContent = player === 0 ? 'TU TURNO' : 'TURNO ENEMIGO';
  indicator.classList.remove('fadeOut', 'hidden');
  indicator.style.opacity = '1';

  setTimeout(() => {
    indicator.classList.add('fadeOut');
    setTimeout(() => indicator.classList.add('hidden'), 300);
  }, 1500);
}

function showActionMenu(show, actions) {
  if (show) {
    elements.actionMenu.classList.remove('hidden');
    // Update button states based on available actions
    elements.btnAttack.disabled = !actions.canAttack;
    elements.btnSpecial.disabled = !actions.canSpecial;
    elements.btnSwap.disabled = !actions.canSwap;
    elements.btnItem.disabled = !actions.canItem;
    elements.btnPass.disabled = !actions.canPass;
  } else {
    elements.actionMenu.classList.add('hidden');
  }
}

function showBench(show, bench, activeIndex, onSelect) {
  if (show) {
    elements.benchPanel.innerHTML = '';
    bench.forEach((card, i) => {
      const div = document.createElement('div');
      div.className = 'benchCard' + (i === activeIndex ? ' active' : '') + (!card.alive ? ' dead' : '');
      div.innerHTML = `
        <div class="benchCardName">${card.emoji} ${card.name}</div>
        <div class="benchCardHP">${card.hp}/${card.maxHp}</div>
      `;
      if (card.alive && i !== activeIndex) {
        div.addEventListener('click', () => onSelect(i));
      }
      elements.benchPanel.appendChild(div);
    });
    elements.benchPanel.classList.remove('hidden');
  } else {
    elements.benchPanel.classList.add('hidden');
  }
}

function onAction(action) {
  if (game && game.currentPlayer === 0) {
    game.playerAction(action);
  }
}

function showGameOver(winner) {
  game.running = false;
  renderer.running = false;

  if (winner === 0) {
    elements.winnerText.textContent = '¡VICTORIA!';
    elements.loserText.textContent = 'Has derrotado al enemigo';
  } else {
    elements.winnerText.textContent = 'DERROTA';
    elements.winnerText.style.color = '#ff3c3c';
    elements.winnerText.style.textShadow = '0 0 20px #ff3c3c';
    elements.loserText.textContent = 'El enemigo te ha vencido';
  }

  elements.finalStats.innerHTML = `
    <div>Turnos jugados: ${game.turnCount}</div>
    <div>Cartas restantes: ${game.players[0].bench.filter(c => c.alive).length} vs ${game.players[1].bench.filter(c => c.alive).length}</div>
  `;

  showScreen('gameOver');
}
