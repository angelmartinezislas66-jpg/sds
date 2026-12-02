// AI - Simple but effective AI for single player mode

export class AI {
  constructor(game) {
    this.game = game;
    this.difficulty = 'normal'; // easy, normal, hard
    this.thinkTime = { easy: 500, normal: 800, hard: 1200 };
  }

  // Called when it's AI's turn
  processTurn() {
    const activeCard = this.game.getActiveCard(1);
    if (!activeCard || !activeCard.canAct()) {
      this.game.endTurn();
      return;
    }

    // Think time for realism
    setTimeout(() => this.makeDecision(activeCard), this.thinkTime[this.difficulty]);
  }

  makeDecision(card) {
    const enemy = this.game.getActiveCard(0);
    if (!enemy) {
      this.game.endTurn();
      return;
    }

    const actions = this.evaluateActions(card, enemy);
    const bestAction = this.selectBestAction(actions);

    this.executeAction(bestAction, card, enemy);
  }

  evaluateActions(card, enemy) {
    const actions = [];

    // 1. ATTACK
    if (card.chargeTurns <= 0) {
      const dmg = this.estimateDamage(card, enemy, 'attack');
      actions.push({
        type: 'attack',
        score: this.scoreAttack(card, enemy, dmg),
        damage: dmg,
        priority: 1
      });
    }

    // 2. SPECIAL
    if (card.specialCooldown <= 0) {
      const specialScore = this.evaluateSpecial(card, enemy);
      if (specialScore > 0) {
        actions.push({
          type: 'special',
          score: specialScore,
          priority: 2
        });
      }
    }

    // 3. SWAP
    const swapScore = this.evaluateSwap(card, enemy);
    if (swapScore > 0) {
      actions.push({
        type: 'swap',
        score: swapScore,
        targetIndex: this.findBestSwapTarget(),
        priority: 3
      });
    }

    // 4. ITEM
    if (this.game.players[1].items.length > 0) {
      const itemScore = this.evaluateItems(card, enemy);
      if (itemScore > 0) {
        actions.push({
          type: 'item',
          score: itemScore,
          priority: 4
        });
      }
    }

    // 5. PASS (always available)
    actions.push({
      type: 'pass',
      score: 10, // Base score
      priority: 5
    });

    return actions;
  }

  estimateDamage(attacker, defender, actionType) {
    let dmg = attacker.getEffectiveAtk();

    // Crit chance
    const avgCrit = 1 + attacker.critChance * (attacker.critMultiplier - 1);
    dmg *= avgCrit;

    // Defender modifiers
    if (defender.name === 'Caballero') dmg *= 0.75;
    if (defender.name === 'Tortuga') {
      if (defender.getEffectiveSpd() > attacker.getEffectiveSpd()) dmg *= 1.5;
      else dmg *= 0.5;
    }
    if (defender.name === 'Troglodita') dmg *= 2; // Takes double
    if (defender.block) dmg = 0;
    if (defender.bush) dmg = 0; // First hit immune

    return Math.floor(dmg);
  }

  scoreAttack(card, enemy, dmg) {
    let score = 50; // Base

    // Kill potential
    if (dmg >= enemy.hp) score += 200;

    // High damage
    if (dmg > enemy.maxHp * 0.5) score += 50;
    if (dmg > enemy.maxHp * 0.3) score += 20;

    // Enemy is low HP - finish them
    if (enemy.hp < enemy.maxHp * 0.25) score += 100;

    // We're low HP - need to end fight
    if (card.hp < card.maxHp * 0.3) score += 30;

    // Special card bonuses
    if (card.name === 'Berserker') score += 30; // Ignores defenses
    if (card.name === 'Payaso' || card.name === 'Bailarina') score += 40; // Multi-hit
    if (card.name === 'Vampiro') score += 20; // Lifesteal
    if (card.name === 'Jiangshi') score += 25; // Stat drain
    if (card.name === 'Homicida') score += 15; // Stacking damage

    return score;
  }

  evaluateSpecial(card, enemy) {
    // Card-specific special evaluation
    switch (card.name) {
      case 'Chef':
        // Heal - good when low HP
        if (card.hp < card.maxHp * 0.5) return 120;
        if (card.hp < card.maxHp * 0.8) return 60;
        return 10;

      case 'Sr. Bolsa':
        // Big stat boost - good early
        if (card.turnCount <= 2) return 150;
        return 80;

      case 'Acróbata':
        // Swap stats - situational
        if (card.atk > card.spd * 2) return 100; // Need speed
        if (card.spd > card.atk * 2) return 100; // Need attack
        return 30;

      case 'Agente':
        // Explosives - build up to detonate
        if ((card.explosives || 0) >= 3) return 180; // Detonate!
        return 70; // Place explosive

      case 'Arsonista':
        // Gasoline + ignite
        if (card.gasolineActive) return 200; // Ignite for 200 dmg
        return 80; // Spread gasoline

      case 'Monja':
        // Revive fallen ally
        const deadAllies = this.game.players[1].bench.filter(c => !c.alive && c !== card);
        if (deadAllies.length > 0 && card.hp === card.maxHp) return 200;
        return 10;

      case 'Sirena':
        // Anchor - heal based on last damage taken
        if (card.lastDamageTaken > 50) return 150;
        return 20;

      case 'Demonio':
        // Summon spectre
        const hasCosita = this.game.players[1].bench.some(c => c.name === 'La Cosita' && c.alive);
        if (hasCosita) return 150;
        return 10;

      case 'Explorador':
        // Boomerang - 50 now + 50 later
        return 100;

      case 'Infante':
        // Next attack x2
        if (card.turnCount > 0) return 130;
        return 40;

      case 'Ludópata':
        // Gamble - evaluate expected value
        return 75; // 50% heal 100, 50% dmg 50 = +25 EV

      case 'Parásito':
        // Parasite - good vs high HP
        if (enemy.maxHp > 350) return 140;
        return 60;

      case 'Quimera':
        // Random - average value
        return 90;

      case 'Sastra':
        // Random garment
        return 85;

      case 'Universitaria':
        // Transform - huge stats
        if (card.turnCount > 1) return 180;
        return 60;

      case 'Aeronauta':
        // Heat up
        if ((card.heatLevel || 0) < 6) return 70;
        return 30;

      case 'Alquimista':
        // Random mix
        return 75;

      case 'Cultista':
        // Sacrifice HP for demon
        if (card.hp > 200) return 160;
        return 20;

      case 'Druida':
        // Link - good when both damaged
        const ally = this.game.players[1].bench[this.game.players[1].activeIndex];
        if (ally !== card && ally.hp < ally.maxHp * 0.5) return 130;
        return 40;

      case 'Cazarrecompensas':
        // Buy upgrade if rich
        if ((card.gold || 0) >= 80) return 140;
        return 50;

      case 'Bruja':
        // Random potion
        return 60;

      case 'Casanova':
        // Dice roll defense
        return 50;

      default:
        // Generic special - moderate value
        return 50;
    }
  }

  evaluateSwap(currentCard, enemy) {
    const bench = this.game.players[1].bench;
    const aliveBench = bench.map((c, i) => ({ card: c, index: i }))
      .filter(x => x.card.alive && x.index !== this.game.players[1].activeIndex);

    if (aliveBench.length === 0) return 0;

    let bestScore = 0;
    let bestIndex = -1;

    aliveBench.forEach(({ card, index }) => {
      let score = 0;

      // Counter pick
      if (enemy.name === 'Caballero' && card.name === 'Berserker') score += 100;
      if (enemy.name === 'Tortuga' && card.getEffectiveSpd() > enemy.getEffectiveSpd()) score += 80;
      if (enemy.name === 'Troglodita' && card.atk > 100) score += 90; // Punish double dmg
      if (card.type === 1 && enemy.type !== 1) score += 20; // Night advantage

      // Low HP on current - swap to preserve
      if (currentCard.hp < currentCard.maxHp * 0.2) score += 60;

      // Current card has bad matchup
      if (currentCard.name === 'Pirata' && currentCard.turnCount < 4) score += 50;
      if (currentCard.name === 'Camarón' && currentCard.turnCount < 7) score += 50;

      // New card has good entering effect
      if (card.name === 'Samurái') score += 80;
      if (card.name === 'Cazador') score += 70;
      if (card.name === 'Araña') score += 60;
      if (card.name === 'La Cosita') score += 70;
      if (card.name === 'Buitre' && enemy.hp < enemy.maxHp * 0.25) score += 150; // Auto-enter!

      // Type advantage (night)
      const isDark = this.game.players.some(p => p.bench[p.activeIndex]?.name === 'Alacrán');
      if (isDark && card.type === 1) score += 30;

      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    });

    this.bestSwapIndex = bestIndex;
    return bestScore;
  }

  findBestSwapTarget() {
    return this.bestSwapIndex;
  }

  evaluateItems(card, enemy) {
    const items = this.game.players[1].items;
    if (items.length === 0) return 0;

    // Use best item for situation
    for (const item of items) {
      if (item.name.includes('Hamburguesa') || item.name.includes('Pastel') || item.name.includes('Vaso de agua')) {
        if (card.hp < card.maxHp * 0.5) return 150;
      }
      if (item.name.includes('Escudo')) {
        if (enemy.getEffectiveAtk() > card.hp * 0.5) return 120;
      }
      if (item.name.includes('Misil')) {
        if (enemy.hp <= 200) return 200;
      }
      if (item.name.includes('Pollo proteico')) {
        if (card.turnCount > 2) return 100;
      }
    }
    return 30;
  }

  selectBestAction(actions) {
    // Sort by score descending
    actions.sort((a, b) => b.score - a.score);

    // Add some randomness based on difficulty
    if (this.difficulty === 'easy' && Math.random() < 0.3) {
      // Sometimes make suboptimal play
      return actions[Math.floor(Math.random() * Math.min(3, actions.length))];
    }
    if (this.difficulty === 'normal' && Math.random() < 0.15) {
      return actions[Math.floor(Math.random() * Math.min(2, actions.length))];
    }

    return actions[0];
  }

  executeAction(action, card, enemy) {
    switch (action.type) {
      case 'attack':
        this.game.queueAction({ type: 'attack', player: 1, card });
        break;
      case 'special':
        this.game.queueAction({ type: 'special', player: 1, card });
        card.specialCooldown = 3;
        break;
      case 'swap':
        if (action.targetIndex >= 0) {
          this.game.swapCard(1, action.targetIndex);
        }
        break;
      case 'item':
        const item = this.game.players[1].items[0];
        this.game.useItem(1, item);
        break;
      case 'pass':
        this.game.queueAction({ type: 'pass', player: 1, card });
        break;
    }

    // Resolve after a short delay
    setTimeout(() => this.game.resolveActions(), 300);
  }
}