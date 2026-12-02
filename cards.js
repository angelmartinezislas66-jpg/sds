// Card database and card instance creation

export class CardDatabase {
  static allCards = [];
  static loaded = false;

  static async load() {
    if (this.loaded) return;
    try {
      const response = await fetch('./cards.json');
      const data = await response.json();
      this.allCards = data.cards;
      this.loaded = true;
    } catch (e) {
      console.error('Failed to load cards:', e);
      // Fallback minimal cards
      this.allCards = [
        {name:'Guerrero',hp:300,atk:80,spd:60,emoji:'⚔️',type:0,skillName:'Golpe',skillDesc:'Ataque básico'},
        {name:'Mago',hp:200,atk:100,spd:80,emoji:'🔮',type:1,skillName:'Bola de fuego',skillDesc:'Daño mágico'},
        {name:'Arquero',hp:220,atk:70,spd:100,emoji:'🏹',type:0,skillName:'Disparo certero',skillDesc:'Ignora defensa'},
        {name:'Tanque',hp:500,atk:40,spd:30,emoji:'🛡️',type:0,skillName:'Escudo',skillDesc:'Reduce daño'},
        {name:'Asesino',hp:180,atk:120,spd:120,emoji:'🗡️',type:1,skillName:'Cuchillada',skillDesc:'Crítico alto'}
      ];
      this.loaded = true;
    }
  }

  static createCardInstance(cardData) {
    return {
      // Base stats
      name: cardData.name,
      emoji: cardData.emoji,
      type: cardData.type, // 0=normal, 1=night
      skillName: cardData.skillName,
      skillDesc: cardData.skillDesc,
      baseHp: cardData.hp,
      baseAtk: cardData.atk,
      baseSpd: cardData.spd,

      // Runtime stats
      maxHp: cardData.hp,
      hp: cardData.hp,
      atk: cardData.atk,
      spd: cardData.spd,

      // State
      alive: true,
      owner: 0, // 0=player, 1=enemy
      position: { x: 0, y: 0 }, // Screen position
      targetPosition: { x: 0, y: 0 },

      // Combat state
      shields: 0,
      poison: 0,
      burn: 0,
      stun: 0,
      sleep: 0,
      block: false,
      evasion: 0,
      critChance: 0.05,
      critMultiplier: 2.0,
      attackBuff: 0,
      speedBuff: 0,
      damageReduction: 0,
      reflectDamage: 0,
      lifesteal: 0,
      thorns: 0,

      // Special mechanics
      turnCount: 0,
      chargeTurns: 0,
      lastAction: null,
      comboCount: 0,
      specialCooldown: 0,
      summonCount: 0,

      // Visual
      spriteScale: 1,
      spriteRotation: 0,
      hitFlash: 0,
      healFlash: 0,
      deathAnim: 0,
      entranceAnim: 1,
      particles: [],

      // Methods
      takeDamage(amount, source, type = 'physical') {
        if (!this.alive) return 0;

        let damage = amount;

        // Block
        if (this.block) {
          this.block = false;
          this.showText('¡BLOQUEADO!', '#64b4ff');
          return 0;
        }

        // Damage reduction
        damage *= (1 - this.damageReduction);

        // Thorns/reflect
        if (this.reflectDamage > 0 && source) {
          source.takeDamage(damage * this.reflectDamage, null, 'reflect');
        }

        // Apply damage
        this.hp = Math.max(0, this.hp - damage);
        this.hitFlash = 1;

        // Lifesteal for attacker
        if (source && source.lifesteal > 0) {
          source.heal(damage * source.lifesteal);
        }

        // Death check
        if (this.hp <= 0) {
          this.die();
        }

        return damage;
      },

      heal(amount) {
        if (!this.alive) return 0;
        const oldHp = this.hp;
        this.hp = Math.min(this.maxHp, this.hp + amount);
        const healed = this.hp - oldHp;
        if (healed > 0) this.healFlash = 1;
        return healed;
      },

      die() {
        this.alive = false;
        this.deathAnim = 1;
      },

      showText(text, color = '#ff3c3c') {
        this.particles.push({
          type: 'text',
          text,
          color,
          x: this.position.x,
          y: this.position.y - 50,
          vy: -1,
          life: 1,
          maxLife: 1
        });
      },

      update(dt) {
        // Entrance animation
        if (this.entranceAnim > 0) {
          this.entranceAnim = Math.max(0, this.entranceAnim - dt * 2);
        }

        // Death animation
        if (this.deathAnim > 0) {
          this.deathAnim = Math.max(0, this.deathAnim - dt * 1.5);
        }

        // Hit flash
        if (this.hitFlash > 0) {
          this.hitFlash = Math.max(0, this.hitFlash - dt * 4);
        }

        // Heal flash
        if (this.healFlash > 0) {
          this.healFlash = Math.max(0, this.healFlash - dt * 3);
        }

        // Smooth position interpolation
        const lerpSpeed = 8;
        this.position.x += (this.targetPosition.x - this.position.x) * lerpSpeed * dt;
        this.position.y += (this.targetPosition.y - this.position.y) * lerpSpeed * dt;

        // Update particles
        this.particles = this.particles.filter(p => {
          p.life -= dt;
          p.y += p.vy * dt * 60;
          p.vy -= 0.02 * dt * 60;
          return p.life > 0;
        });

        // Cooldowns
        if (this.specialCooldown > 0) this.specialCooldown--;
        if (this.stun > 0) this.stun--;
        if (this.sleep > 0) this.sleep--;
        if (this.poison > 0) this.poison--;
        if (this.burn > 0) this.burn--;
      },

      getEffectiveAtk() {
        return Math.max(1, this.atk + this.attackBuff);
      },

      getEffectiveSpd() {
        return Math.max(1, this.spd + this.speedBuff);
      },

      canAct() {
        return this.alive && this.stun <= 0 && this.sleep <= 0;
      }
    };
  }

  static getCardByName(name) {
    return this.allCards.find(c => c.name === name);
  }
}