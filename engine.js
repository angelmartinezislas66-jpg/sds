// Game Engine - Core game logic

export class GameEngine {
  constructor(playerDeck, enemyDeck, mode = 'single') {
    this.mode = mode;
    this.running = false;
    this.turnCount = 0;
    this.currentPlayer = 0; // 0 = player, 1 = enemy
    this.phase = 'start'; // start, action, resolve, end, gameover

    // Players
    this.players = [
      { name: 'Jugador', bench: [...playerDeck], activeIndex: 0, items: [], mana: 0 },
      { name: 'Enemigo', bench: [...enemyDeck], activeIndex: 0, items: [], mana: 0 }
    ];

    // Initialize card ownership
    this.players[0].bench.forEach(c => c.owner = 0);
    this.players[1].bench.forEach(c => c.owner = 1);

    // Position cards
    this.updateCardPositions();

    // Callbacks
    this.onLog = null;
    this.onTurnChange = null;
    this.onGameOver = null;
    this.onActionMenu = null;
    this.onBenchChange = null;

    // Action state
    this.pendingAction = null;
    this.actionQueue = [];
    this.waitingForInput = false;
    this.selectedTarget = null;
    this.selectedBenchIndex = null;
  }

  start() {
    this.running = true;
    this.turnCount = 0;
    this.currentPlayer = 0;
    this.phase = 'start';
    this.nextTurn();
  }

  nextTurn() {
    if (! this.running) return;

    // Check win condition
    const winner = this.checkWinCondition();
    if (winner !== null) {
      this.phase = 'gameover';
      if (this.onGameOver) this.onGameOver(winner);
      return;
    }

    this.turnCount++;
    this.currentPlayer = this.currentPlayer === 0 ? 1 : 0;
    this.phase = 'start';

    const player = this.players[this.currentPlayer];
    const activeCard = this.getActiveCard(this.currentPlayer);

    // Reset turn-based effects
    if (activeCard) {
      activeCard.turnCount++;
      activeCard.chargeTurns = Math.max(0, activeCard.chargeTurns - 1);
      activeCard.block = false;
    }

    // Process status effects
    this.processStatusEffects(this.currentPlayer);

    // Check if active card can act
    if (!activeCard || !activeCard.canAct()) {
      // Skip turn
      this.endTurn();
      return;
    }

    // Notify turn change
    if (this.onTurnChange) this.onTurnChange(this.currentPlayer);

    // Log turn start
    if (this.onLog) this.onLog(`--- Turno ${this.turnCount}: ${player.name} (${activeCard.name}) ---`, 'info');

    this.phase = 'action';

    if (this.currentPlayer === 0) {
      // Human player - show action menu
      this.waitingForInput = true;
      this.showActionMenu();
    } else {
      // AI player
      this.processAITurn();
    }
  }

  processStatusEffects(playerIndex) {
    const player = this.players[playerIndex];
    const activeCard = this.getActiveCard(playerIndex);
    if (!activeCard) return;

    // Poison
    if (activeCard.poison > 0) {
      const dmg = Math.max(1, Math.floor(activeCard.maxHp * 0.0625)); // 1/16
      activeCard.takeDamage(dmg, null, 'poison');
      if (this.onLog) this.onLog(`${activeCard.name} sufre ${dmg} de veneno`, 'damage');
    }

    // Burn
    if (activeCard.burn > 0) {
      const dmg = Math.max(1, Math.floor(activeCard.maxHp * 0.1));
      activeCard.takeDamage(dmg, null, 'burn');
      if (this.onLog) this.onLog(`${activeCard.name} se quema por ${dmg}`, 'damage');
    }

    // Regeneration
    if (activeCard.regen) {
      const heal = Math.max(1, Math.floor(activeCard.maxHp * 0.0625));
      activeCard.heal(heal);
      if (this.onLog) this.onLog(`${activeCard.name} se regenera ${heal}`, 'heal');
    }
  }

  getActiveCard(playerIndex) {
    const player = this.players[playerIndex];
    if (player.activeIndex >= 0 && player.activeIndex < player.bench.length) {
      return player.bench[player.activeIndex];
    }
    return null;
  }

  checkWinCondition() {
    const p0Alive = this.players[0].bench.some(c => c.alive);
    const p1Alive = this.players[1].bench.some(c => c.alive);

    if (!p0Alive && !p1Alive) return 0; // Draw - player wins by default
    if (!p0Alive) return 1;
    if (!p1Alive) return 0;
    return null;
  }

  showActionMenu() {
    const activeCard = this.getActiveCard(0);
    if (!activeCard) return;

    const actions = {
      canAttack: activeCard.canAct() && activeCard.chargeTurns <= 0,
      canSpecial: activeCard.canAct() && activeCard.specialCooldown <= 0,
      canSwap: this.players[0].bench.some((c, i) => c.alive && i !== this.players[0].activeIndex),
      canItem: this.players[0].items.length > 0,
      canPass: true
    };

    if (this.onActionMenu) this.onActionMenu(true, actions);
  }

  playerAction(action) {
    if (!this.waitingForInput || this.currentPlayer !== 0) return;

    const activeCard = this.getActiveCard(0);
    if (!activeCard || !activeCard.canAct()) return;

    this.waitingForInput = false;
    if (this.onActionMenu) this.onActionMenu(false, {});

    switch (action) {
      case 'attack':
        this.queueAction({ type: 'attack', player: 0, card: activeCard });
        break;
      case 'special':
        this.useSpecial(0, activeCard);
        break;
      case 'swap':
        this.showBenchForSwap();
        break;
      case 'item':
        this.showItemMenu();
        break;
      case 'pass':
        this.queueAction({ type: 'pass', player: 0, card: activeCard });
        break;
    }

    this.resolveActions();
  }

  useSpecial(playerIndex, card) {
    // Simplified special - in full version would have specific implementations
    this.queueAction({ type: 'special', player: playerIndex, card: card });
    card.specialCooldown = 2; // Generic cooldown
  }

  showBenchForSwap() {
    const player = this.players[0];
    const aliveBench = player.bench.map((c, i) => ({ card: c, index: i })).filter(x => x.card.alive && x.index !== player.activeIndex);

    if (this.onBenchChange) {
      this.onBenchChange(true, player.bench, player.activeIndex, (index) => {
        this.swapCard(0, index);
        this.onBenchChange(false, [], 0, null);
        this.resolveActions();
      });
    }
  }

  showItemMenu() {
    // Simplified - use first item
    if (this.players[0].items.length > 0) {
      const item = this.players[0].items.shift();
      this.useItem(0, item);
      this.resolveActions();
    }
  }

  useItem(playerIndex, item) {
    const card = this.getActiveCard(playerIndex);
    if (!card) return;

    if (this.onLog) this.onLog(`${card.name} usa ${item.name}`, 'special');

    // Simplified item effects
    if (item.name.includes('Hamburguesa') || item.name.includes('Pastel') || item.name.includes('Vaso de agua')) {
      const heal = item.name.includes('Hamburguesa') ? 100 : item.name.includes('Pastel') ? 50 : Math.floor(card.maxHp * 0.25);
      card.heal(heal);
      if (this.onLog) this.onLog(`${card.name} se cura ${heal} de vida`, 'heal');
    } else if (item.name.includes('Escudo')) {
      card.block = true;
      if (this.onLog) this.onLog(`${card.name} se protege con un escudo`, 'special');
    } else if (item.name.includes('Misil')) {
      const enemy = this.getActiveCard(1 - playerIndex);
      if (enemy) enemy.takeDamage(200, card);
    }
    // ... more items would be implemented
  }

  swapCard(playerIndex, newIndex) {
    const player = this.players[playerIndex];
    const oldCard = player.bench[player.activeIndex];
    const newCard = player.bench[newIndex];

    if (!newCard.alive || newIndex === player.activeIndex) return;

    player.activeIndex = newIndex;
    this.updateCardPositions();

    if (this.onLog) this.onLog(`${player.name} cambia a ${newCard.name}`, 'info');

    // Trigger on-enter effects
    this.triggerEnterEffects(newCard);
  }

  triggerEnterEffects(card) {
    // Simplified - would have specific card enter effects
    if (card.name === 'Cazador') {
      // Trap next enemy
      card.trapSet = true;
    }
    // ... more enter effects
  }

  processAITurn() {
    // Simple AI: attack if can, otherwise special, otherwise pass
    const activeCard = this.getActiveCard(1);
    if (!activeCard || !activeCard.canAct()) {
      this.endTurn();
      return;
    }

    // Simple decision making
    const enemyCard = this.getActiveCard(0);
    let action;

    if (activeCard.chargeTurns > 0) {
      action = { type: 'pass', player: 1, card: activeCard };
    } else if (activeCard.specialCooldown <= 0 && Math.random() < 0.3) {
      action = { type: 'special', player: 1, card: activeCard };
      activeCard.specialCooldown = 2;
    } else {
      action = { type: 'attack', player: 1, card: activeCard };
    }

    this.queueAction(action);

    // Small delay for readability
    setTimeout(() => this.resolveActions(), 800);
  }

  queueAction(action) {
    this.actionQueue.push(action);
  }

  resolveActions() {
    if (this.actionQueue.length === 0) {
      this.endTurn();
      return;
    }

    this.phase = 'resolve';
    const action = this.actionQueue.shift();

    switch (action.type) {
      case 'attack':
        this.resolveAttack(action);
        break;
      case 'special':
        this.resolveSpecial(action);
        break;
      case 'pass':
        if (this.onLog) this.onLog(`${action.card.name} pasa el turno`, 'info');
        break;
    }

    // Continue resolving next action
    setTimeout(() => this.resolveActions(), 500);
  }

  resolveAttack(action) {
    const attacker = action.card;
    const defender = this.getActiveCard(1 - action.player);

    if (!defender || !defender.alive) {
      this.endTurn();
      return;
    }

    // Calculate damage
    let damage = attacker.getEffectiveAtk();

    // Crit check
    const isCrit = Math.random() < attacker.critChance;
    if (isCrit) {
      damage = Math.floor(damage * attacker.critMultiplier);
    }

    // Apply defender modifiers
    if (defender.name === 'Caballero') damage = Math.floor(damage * 0.75);
    if (defender.name === 'Tortuga' && defender.getEffectiveSpd() > attacker.getEffectiveSpd()) damage = Math.floor(damage * 1.5);
    if (defender.name === 'Tortuga' && defender.getEffectiveSpd() <= attacker.getEffectiveSpd()) damage = Math.floor(damage * 0.5);

    // Apply damage
    const actualDamage = defender.takeDamage(damage, attacker);

    // Visual feedback
    attacker.showText(isCrit ? '¡CRÍTICO!' : '-' + actualDamage, isCrit ? '#ffd700' : '#ff3c3c');
    defender.showText('-' + actualDamage, '#ff3c3c');

    // Log
    let logMsg = `${attacker.name} ataca a ${defender.name} por ${actualDamage}`;
    if (isCrit) logMsg += ' ¡CRÍTICO!';
    if (this.onLog) this.onLog(logMsg, 'damage');

    // Trigger on-hit effects
    this.triggerHitEffects(attacker, defender, actualDamage);

    // Check death
    if (!defender.alive) {
      this.onCardDeath(1 - action.player, defender);
    }
  }

  triggerHitEffects(attacker, defender, damage) {
    // Vampiro lifesteal
    if (attacker.name === 'Vampiro') {
      const heal = Math.floor(damage * 0.5);
      attacker.heal(heal);
      if (this.onLog) this.onLog(`${attacker.name} roba ${heal} de vida`, 'heal');
    }

    // Jiangshi stat drain
    if (attacker.name === 'Jiangshi') {
      defender.atk = Math.max(1, defender.atk - 5);
      defender.spd = Math.max(1, defender.spd - 5);
      attacker.atk += 5;
      attacker.spd += 5;
      if (this.onLog) this.onLog(`${attacker.name} drena stats a ${defender.name}`, 'special');
    }

    // Cactus thorns
    if (defender.name === 'Cactus') {
      const reflect = Math.floor(damage * 0.25);
      attacker.takeDamage(reflect, null, 'thorns');
      if (this.onLog) this.onLog(`${defender.name} devuelve ${reflect} de daño`, 'damage');
    }

    // Mucama empowerment
    if (defender.name === 'Mucama') {
      defender.attackBuff += Math.floor(defender.baseAtk * 0.5);
      if (this.onLog) this.onLog(`${defender.name} se empodera`, 'special');
    }

    // Agente explosives
    if (attacker.name === 'Agente') {
      attacker.explosives = (attacker.explosives || 0) + 1;
      if (attacker.explosives > 3) attacker.explosives = 3;
      defender.explosiveCount = (defender.explosiveCount || 0) + 1;
      if (this.onLog) this.onLog(`${attacker.name} coloca explosivo (${attacker.explosives}/3)`, 'special');
    }

    // Payaso multi-hit
    if (attacker.name === 'Payaso') {
      // Queue 2 more attacks
      for (let i = 0; i < 2; i++) {
        this.queueAction({ type: 'attack', player: action.player, card: attacker, multiHit: true });
      }
    }

    // Bailarina double hit
    if (attacker.name === 'Bailarina') {
      this.queueAction({ type: 'attack', player: action.player, card: attacker, multiHit: true });
    }
  }

  triggerEnterEffects(card) {
    // Samurái - immediate half-damage attack and speed boost
    if (card.name === 'Samurái') {
      const enemy = this.getActiveCard(1 - card.owner);
      if (enemy) {
        const dmg = Math.floor(card.getEffectiveAtk() * 0.5);
        enemy.takeDamage(dmg, card);
        if (this.onLog) this.onLog(`${card.name} entra con Tsujiri: ${dmg} de daño`, 'special');
      }
      card.speedBuff += 9999; // Become fastest
    }

    // Salvaje - bush protection
    if (card.name === 'Salvaje') {
      card.bush = true;
    }

    // Mantis - starts as flower
    if (card.name === 'Mantis') {
      card.isFlower = true;
      card.atk = 0;
    }

    // Necromante - summon undead
    if (card.name === 'Necromante') {
      this.summonUndead(card.owner);
    }

    // Carpintera - summon puppet
    if (card.name === 'Carpintera') {
      this.summonPuppet(card.owner);
    }

    // Araña - web on next 3 enemies
    if (card.name === 'Araña') {
      card.webCount = 3;
    }

    // La Cosita - terror
    if (card.name === 'La Cosita') {
      card.terrorActive = true;
    }

    // Alacrán - darkness
    if (card.name === 'Alacrán') {
      this.darknessActive = true;
    }
  }

  summonUndead(owner) {
    const player = this.players[owner];
    // Find empty slot
    const emptyIndex = player.bench.findIndex(c => !c.alive);
    if (emptyIndex >= 0) {
      const undead = {
        name: 'No-Muerto',
        emoji: '💀',
        maxHp: 120, hp: 120, atk: 40, spd: 50,
        alive: true, owner, necro: true,
        position: { x: 0, y: 0 }, targetPosition: { x: 0, y: 0 },
        particles: [], entranceAnim: 1
      };
      player.bench[emptyIndex] = undead;
      this.updateCardPositions();
      if (this.onLog) this.onLog(`${player.bench[player.activeIndex].name} invoca un No-Muerto`, 'special');
    }
  }

  summonPuppet(owner) {
    const player = this.players[owner];
    const emptyIndex = player.bench.findIndex(c => !c.alive);
    if (emptyIndex >= 0) {
      const puppet = {
        name: 'Títere',
        emoji: '🪚',
        maxHp: 100, hp: 100, atk: 50, spd: 60,
        alive: true, owner, puppet: true,
        position: { x: 0, y: 0 }, targetPosition: { x: 0, y: 0 },
        particles: [], entranceAnim: 1
      };
      player.bench[emptyIndex] = puppet;
      this.updateCardPositions();
      if (this.onLog) this.onLog(`${player.bench[player.activeIndex].name} invoca un Títere`, 'special');
    }
  }

  onCardDeath(playerIndex, card) {
    const player = this.players[playerIndex];
    const killer = this.getActiveCard(1 - playerIndex);

    if (this.onLog) this.onLog(`💀 ${card.name} ha caído`, 'damage');

    // Wendigo - full heal on kill
    if (killer && killer.name === 'Wendigo') {
      killer.heal(killer.maxHp);
      if (this.onLog) this.onLog(`${killer.name} devora a su presa y recupera toda su vida`, 'heal');
    }

    // Chupacabras - permanent attack boost
    if (killer && killer.name === 'Chupacabras') {
      killer.atk += 110;
      killer.baseAtk += 110;
      if (this.onLog) this.onLog(`${killer.name} absorbe la sangre: +110 ataque permanente`, 'special');
    }

    // Conquistador - disable next enemy
    if (killer && killer.name === 'Conquistador') {
      killer.nextEnemyDisabled = true;
      if (this.onLog) this.onLog(`${killer.name} conquista: el próximo rival pierde su turno`, 'special');
    }

    // Cucaracha revive
    if (card.name === 'Cucaracha' && (card.reviveCount || 0) < 2) {
      card.reviveCount = (card.reviveCount || 0) + 1;
      card.maxHp = Math.floor(card.maxHp / 2);
      card.atk = Math.floor(card.atk / 2);
      card.spd = Math.floor(card.spd / 2);
      card.hp = card.maxHp;
      card.alive = true;
      card.deathAnim = 0;
      card.entranceAnim = 1;
      if (this.onLog) this.onLog(`🔁 ${card.name} revive con stats reducidos (${card.reviveCount}/2)`, 'heal');
    }

    // Experimento revive
    if (card.name === 'Experimento' && !card.revived) {
      card.revived = true;
      card.maxHp = Math.floor(card.maxHp * 0.8);
      card.atk += 60;
      card.spd += 40;
      card.hp = card.maxHp;
      card.alive = true;
      card.deathAnim = 0;
      card.entranceAnim = 1;
      if (this.onLog) this.onLog(`🔁 ${card.name} revive mejorado`, 'heal');
    }

    // Check if player has no alive cards left
    const aliveCards = player.bench.filter(c => c.alive);
    if (aliveCards.length === 0) {
      // Game over handled in nextTurn
    } else if (card === this.getActiveCard(playerIndex)) {
      // Active card died - auto swap to first alive
      const newIndex = player.bench.findIndex(c => c.alive);
      if (newIndex >= 0) {
        this.swapCard(playerIndex, newIndex);
      }
    }
  }

  resolveSpecial(action) {
    const card = action.card;
    const enemy = this.getActiveCard(1 - action.player);

    if (this.onLog) this.onLog(`${card.name} usa ${card.skillName}`, 'special');

    // Simplified special effects - would be expanded per card
    switch (card.name) {
      case 'Chef':
        card.heal(60);
        if (this.onLog) this.onLog(`${card.name} se cura 60 de vida`, 'heal');
        break;
      case 'Sr. Bolsa':
        card.atk += 90;
        card.spd += 90;
        card.boosted = true;
        if (this.onLog) this.onLog(`${card.name} bebe Juguito: +90 atk/spd`, 'special');
        break;
      case 'Acróbata':
        // Swap 20 atk/spd
        const diff = 20;
        if (card.atk > card.spd) {
          card.atk -= diff; card.spd += diff;
        } else {
          card.spd -= diff; card.atk += diff;
        }
        if (this.onLog) this.onLog(`${card.name} adapta sus stats`, 'special');
        break;
      // ... more specials would be implemented
    }

    card.specialCooldown = 3;
  }

  endTurn() {
    this.phase = 'end';
    this.waitingForInput = false;
    if (this.onActionMenu) this.onActionMenu(false, {});
    if (this.onBenchChange) this.onBenchChange(false, [], 0, null);

    // End of turn effects
    const activeCard = this.getActiveCard(this.currentPlayer);
    if (activeCard) {
      // Aeronauta heat up
      if (activeCard.name === 'Aeronauta') {
        activeCard.heatLevel = (activeCard.heatLevel || 0) + 1;
        if (activeCard.heatLevel > 6) activeCard.heatLevel = 6;
        const bonus = 1 + activeCard.heatLevel * 0.1;
        activeCard.atk = Math.floor(activeCard.baseAtk * bonus);
        activeCard.spd = Math.floor(activeCard.baseSpd * bonus);
        if (this.onLog) this.onLog(`${activeCard.name} sube calor a nivel ${activeCard.heatLevel}`, 'special');
      }

      // Secretaria speed boost
      if (activeCard.name === 'Secretaria') {
        activeCard.spd = Math.floor(activeCard.spd * 1.3);
        if (this.onLog) this.onLog(`${activeCard.name} bebe café: velocidad x1.3`, 'special');
      }

      // Sheriff reload
      if (activeCard.name === 'Sheriff') {
        activeCard.bullets = Math.min(6, (activeCard.bullets || 0) + 1);
        if (this.onLog) this.onLog(`${activeCard.name} recarga: ${activeCard.bullets}/6 balas`, 'info');
      }

      // Repostera charge
      if (activeCard.name === 'Repostera') {
        activeCard.chargeTurns = (activeCard.chargeTurns || 0) + 1;
        if (activeCard.chargeTurns >= 2) {
          activeCard.charged = true;
          if (this.onLog) this.onLog(`${activeCard.name} tiene el horno listo`, 'special');
        }
      }
    }

    this.nextTurn();
  }

  updateCardPositions() {
    const canvasWidth = 1200;
    const canvasHeight = 675;

    // Player positions (bottom)
    const player = this.players[0];
    const activeCard = player.bench[player.activeIndex];
    if (activeCard) {
      activeCard.targetPosition = { x: canvasWidth * 0.3, y: canvasHeight * 0.7 };
    }

    // Enemy positions (top)
    const enemy = this.players[1];
    const enemyActive = enemy.bench[enemy.activeIndex];
    if (enemyActive) {
      enemyActive.targetPosition = { x: canvasWidth * 0.7, y: canvasHeight * 0.3 };
    }

    // Bench cards positioned off-screen or in bench panel
    player.bench.forEach((card, i) => {
      if (i !== player.activeIndex && card.alive) {
        card.targetPosition = { x: canvasWidth * 0.1, y: canvasHeight * 0.85 + i * 40 };
      }
    });
    enemy.bench.forEach((card, i) => {
      if (i !== enemy.activeIndex && card.alive) {
        card.targetPosition = { x: canvasWidth * 0.9, y: canvasHeight * 0.15 + i * 40 };
      }
    });
  }

  update(dt) {
    // Update all cards
    this.players.forEach(player => {
      player.bench.forEach(card => {
        if (card.update) card.update(dt);
      });
    });
  }
}