// Renderer - Canvas 2D rendering with animations and effects

export class Renderer {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    this.running = false;
    this.lastTime = 0;
    this.particles = [];
    this.screenShake = 0;
    this.screenShakeIntensity = 0;

    // Resize canvas
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const container = this.canvas.parentElement;
    const rect = container.getBoundingClientRect();
    this.canvas.width = rect.width;
    this.canvas.height = rect.height;
    this.width = this.canvas.width;
    this.height = this.canvas.height;
  }

  start() {
    this.running = true;
    this.lastTime = performance.now();
    requestAnimationFrame(this.loop.bind(this));
  }

  loop(currentTime) {
    if (!this.running) return;

    const dt = Math.min((currentTime - this.lastTime) / 1000, 0.1);
    this.lastTime = currentTime;

    this.update(dt);
    this.render();

    requestAnimationFrame(this.loop.bind(this));
  }

  update(dt) {
    // Update global particles
    this.particles = this.particles.filter(p => {
      p.life -= dt;
      p.x += p.vx * dt * 60;
      p.y += p.vy * dt * 60;
      p.vy += p.gravity * dt * 60;
      p.alpha = p.life / p.maxLife;
      return p.life > 0;
    });

    // Screen shake decay
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 10);
    }
  }

  render() {
    const ctx = this.ctx;

    // Clear
    ctx.fillStyle = '#0a0a12';
    ctx.fillRect(0, 0, this.width, this.height);

    // Apply screen shake
    if (this.screenShake > 0) {
      const shakeX = (Math.random() - 0.5) * this.screenShake * this.screenShakeIntensity;
      const shakeY = (Math.random() - 0.5) * this.screenShake * this.screenShakeIntensity;
      ctx.translate(shakeX, shakeY);
    }

    // Draw arena background
    this.drawArena(ctx);

    // Draw all cards
    this.game.players.forEach(player => {
      player.bench.forEach(card => {
        if (card.alive || card.deathAnim > 0) {
          this.drawCard(ctx, card);
        }
      });
    });

    // Draw global particles
    this.drawParticles(ctx);

    // Draw connection line between active cards
    this.drawConnectionLine(ctx);

    // Reset transform
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  drawArena(ctx) {
    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, this.width, this.height);
    grad.addColorStop(0, '#0f0f1a');
    grad.addColorStop(0.5, '#1a1a2e');
    grad.addColorStop(1, '#0f0f1a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Grid lines
    ctx.strokeStyle = 'rgba(255, 107, 53, 0.05)';
    ctx.lineWidth = 1;
    const gridSize = 50;
    for (let x = 0; x < this.width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
    for (let y = 0; y < this.height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }

    // Center circle
    ctx.strokeStyle = 'rgba(255, 107, 53, 0.15)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.width / 2, this.height / 2, 120, 0, Math.PI * 2);
    ctx.stroke();

    // Player zones
    // Bottom zone (player)
    const playerZoneGrad = ctx.createRadialGradient(
      this.width * 0.3, this.height * 0.75, 0,
      this.width * 0.3, this.height * 0.75, 200
    );
    playerZoneGrad.addColorStop(0, 'rgba(0, 212, 94, 0.1)');
    playerZoneGrad.addColorStop(1, 'rgba(0, 212, 94, 0)');
    ctx.fillStyle = playerZoneGrad;
    ctx.beginPath();
    ctx.arc(this.width * 0.3, this.height * 0.75, 200, 0, Math.PI * 2);
    ctx.fill();

    // Top zone (enemy)
    const enemyZoneGrad = ctx.createRadialGradient(
      this.width * 0.7, this.height * 0.25, 0,
      this.width * 0.7, this.height * 0.25, 200
    );
    enemyZoneGrad.addColorStop(0, 'rgba(255, 60, 60, 0.1)');
    enemyZoneGrad.addColorStop(1, 'rgba(255, 60, 60, 0)');
    ctx.fillStyle = enemyZoneGrad;
    ctx.beginPath();
    ctx.arc(this.width * 0.7, this.height * 0.25, 200, 0, Math.PI * 2);
    ctx.fill();

    // VS text in center
    ctx.fillStyle = 'rgba(255, 107, 53, 0.1)';
    ctx.font = 'bold 80px "Segoe UI"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VS', this.width / 2, this.height / 2);
  }

  drawCard(ctx, card) {
    const pos = card.position;
    const scale = (card.spriteScale || 1) * (1 - card.entranceAnim * 0.5) * (1 - card.deathAnim * 0.3);
    const alpha = 1 - card.deathAnim * 0.8;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;

    // Death rotation
    if (card.deathAnim > 0) {
      ctx.rotate(card.deathAnim * 0.5);
    }

    // Hit flash
    if (card.hitFlash > 0) {
      ctx.filter = `brightness(${1 + card.hitFlash}) saturate(0)`;
    }
    // Heal flash
    if (card.healFlash > 0) {
      ctx.filter = `hue-rotate(120deg) brightness(${1 + card.healFlash})`;
    }

    // Card background
    this.drawCardBackground(ctx, card);

    // Card emoji/art
    this.drawCardArt(ctx, card);

    // Card name
    this.drawCardName(ctx, card);

    // HP bar on card
    this.drawCardHPBar(ctx, card);

    // Status indicators
    this.drawStatusIndicators(ctx, card);

    // Card particles
    this.drawCardParticles(ctx, card);

    ctx.restore();
  }

  drawCardBackground(ctx, card) {
    const w = 160;
    const h = 200;
    const radius = 16;

    // Owner-based colors
    const isPlayer = card.owner === 0;
    const baseColor = isPlayer ? '#1a2e1a' : '#2e1a1a';
    const borderColor = isPlayer ? '#00d45e' : '#ff3c3c';
    const glowColor = isPlayer ? 'rgba(0, 212, 94, 0.4)' : 'rgba(255, 60, 60, 0.4)';

    // Glow for active card
    const activePlayer = this.game.players[card.owner];
    const isActive = activePlayer && activePlayer.activeIndex === activePlayer.bench.indexOf(card);
    if (isActive && card.alive) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 20;
    }

    // Card background
    ctx.fillStyle = baseColor;
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 3;
    this.roundRect(ctx, -w/2, -h/2, w, h, radius);
    ctx.fill();
    ctx.stroke();

    // Type indicator
    if (card.type === 1) {
      // Night card - moon symbol
      ctx.fillStyle = 'rgba(100, 180, 255, 0.2)';
      this.roundRect(ctx, -w/2, -h/2, w, h, radius);
      ctx.fill();
    }

    ctx.shadowBlur = 0;
  }

  drawCardArt(ctx, card) {
    // Main emoji
    ctx.font = '90px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(card.emoji, 0, -10);

    // Special state indicators
    if (card.chargeTurns > 0) {
      ctx.fillStyle = '#ffd700';
      ctx.font = 'bold 20px Arial';
      ctx.fillText('⚡' + card.chargeTurns, 0, 50);
    }
    if (card.charged) {
      ctx.fillStyle = '#ff6b35';
      ctx.font = 'bold 24px Arial';
      ctx.fillText('🔥 LISTO', 0, 50);
    }
    if (card.bush) {
      ctx.fillStyle = '#00d45e';
      ctx.font = '24px Arial';
      ctx.fillText('🌿', 0, 50);
    }
    if (card.isFlower) {
      ctx.fillStyle = '#ff69b4';
      ctx.font = '28px Arial';
      ctx.fillText('🌸', 0, 50);
    }
  }

  drawCardName(ctx, card) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px "Segoe UI"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    // Truncate long names
    let name = card.name;
    const maxWidth = 140;
    while (ctx.measureText(name).width > maxWidth && name.length > 3) {
      name = name.slice(0, -1);
    }
    if (name.length < card.name.length) name += '...';

    ctx.fillText(name, 0, 70);
  }

  drawCardHPBar(ctx, card) {
    const barW = 120;
    const barH = 10;
    const x = -barW / 2;
    const y = 90;
    const pct = card.maxHp > 0 ? card.hp / card.maxHp : 0;

    // Background
    ctx.fillStyle = '#0a0a12';
    ctx.fillRect(x, y, barW, barH);

    // HP color based on percentage
    let hpColor;
    if (pct > 0.6) hpColor = '#00d45e';
    else if (pct > 0.3) hpColor = '#ffb400';
    else hpColor = '#ff3c3c';

    // HP bar
    const grad = ctx.createLinearGradient(x, y, x + barW * pct, y);
    grad.addColorStop(0, hpColor);
    grad.addColorStop(1, this.lightenColor(hpColor, 30));
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, barW * pct, barH);

    // Border
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, barW, barH);

    // HP text
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${card.hp}/${card.maxHp}`, 0, y + barH / 2);
  }

  drawStatusIndicators(ctx, card) {
    const indicators = [];
    let y = 110;

    if (card.block) indicators.push({ text: '🛡️', color: '#64b4ff' });
    if (card.poison > 0) indicators.push({ text: '☠️' + card.poison, color: '#00d45e' });
    if (card.burn > 0) indicators.push({ text: '🔥' + card.burn, color: '#ff6b35' });
    if (card.stun > 0) indicators.push({ text: '💫' + card.stun, color: '#ffd700' });
    if (card.sleep > 0) indicators.push({ text: '💤' + card.sleep, color: '#64b4ff' });
    if (card.terrorActive) indicators.push({ text: '👁️', color: '#ff3c3c' });
    if (card.boosted) indicators.push({ text: '🧃', color: '#ffb400' });
    if (card.bullets > 0) indicators.push({ text: '⭐' + card.bullets, color: '#ffd700' });
    if (card.explosives > 0) indicators.push({ text: '🧨' + card.explosives, color: '#ff6b35' });
    if (card.webCount > 0) indicators.push({ text: '🕸️' + card.webCount, color: '#aaa' });

    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    indicators.forEach((ind, i) => {
      ctx.fillStyle = ind.color;
      ctx.fillText(ind.text, 0, y + i * 16);
    });
  }

  drawCardParticles(ctx, card) {
    card.particles.forEach(p => {
      ctx.globalAlpha = p.life / p.maxLife;
      if (p.type === 'text') {
        ctx.fillStyle = p.color;
        ctx.font = 'bold 16px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x - card.position.x, p.y - card.position.y);
      } else if (p.type === 'hit') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x - card.position.x, p.y - card.position.y, p.size * (p.life / p.maxLife), 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  drawConnectionLine(ctx) {
    const pCard = this.getActiveCard(0);
    const eCard = this.getActiveCard(1);
    if (!pCard || !eCard) return;

    const pPos = pCard.position;
    const ePos = eCard.position;

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 107, 53, 0.3)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]);
    ctx.lineDashOffset = -Date.now() / 20;
    ctx.beginPath();
    ctx.moveTo(pPos.x, pPos.y);
    ctx.lineTo(ePos.x, ePos.y);
    ctx.stroke();
    ctx.restore();
  }

  drawParticles(ctx) {
    this.particles.forEach(p => {
      ctx.globalAlpha = p.alpha;
      if (p.type === 'spark') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'text') {
        ctx.fillStyle = p.color;
        ctx.font = 'bold 18px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x, p.y);
      }
    });
    ctx.globalAlpha = 1;
  }

  getActiveCard(playerIndex) {
    return this.game.getActiveCard(playerIndex);
  }

  // Effects
  triggerAttackAnimation(attacker, defender, damage, isCrit) {
    // Screen shake
    this.screenShake = 0.3;
    this.screenShakeIntensity = isCrit ? 15 : 8;

    // Attacker lunge
    const targetX = defender.position.x + (attacker.owner === 0 ? -80 : 80);
    const targetY = defender.position.y;
    attacker.targetPosition = { x: targetX, y: targetY };

    // Return to original position after
    setTimeout(() => {
      this.game.updateCardPositions();
    }, 300);

    // Hit particles on defender
    for (let i = 0; i < 12; i++) {
      this.particles.push({
        type: 'spark',
        x: defender.position.x,
        y: defender.position.y,
        vx: (Math.random() - 0.5) * 20,
        vy: (Math.random() - 0.5) * 20 - 5,
        gravity: 0.3,
        size: Math.random() * 4 + 2,
        color: isCrit ? '#ffd700' : '#ff3c3c',
        life: 0.8,
        maxLife: 0.8,
        alpha: 1
      });
    }

    // Damage number on defender
    this.particles.push({
      type: 'text',
      x: defender.position.x,
      y: defender.position.y - 40,
      vx: 0,
      vy: -30,
      gravity: 0,
      color: isCrit ? '#ffd700' : '#ff3c3c',
      text: isCrit ? '¡CRÍTICO! ' + damage : '-' + damage,
      life: 1,
      maxLife: 1,
      alpha: 1
    });
  }

  triggerHealAnimation(card, amount) {
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        type: 'spark',
        x: card.position.x,
        y: card.position.y,
        vx: (Math.random() - 0.5) * 10,
        vy: (Math.random() - 0.5) * 10 - 5,
        gravity: -0.2,
        size: Math.random() * 3 + 2,
        color: '#00ff88',
        life: 1,
        maxLife: 1,
        alpha: 1
      });
    }

    this.particles.push({
      type: 'text',
      x: card.position.x,
      y: card.position.y - 40,
      vx: 0,
      vy: -20,
      gravity: 0,
      color: '#00ff88',
      text: '+' + amount,
      life: 1,
      maxLife: 1,
      alpha: 1
    });
  }

  triggerSpecialAnimation(card) {
    this.screenShake = 0.2;
    this.screenShakeIntensity = 10;

    for (let i = 0; i < 20; i++) {
      const angle = (Math.PI * 2 * i) / 20;
      this.particles.push({
        type: 'spark',
        x: card.position.x,
        y: card.position.y,
        vx: Math.cos(angle) * 15,
        vy: Math.sin(angle) * 15,
        gravity: 0.1,
        size: Math.random() * 4 + 3,
        color: card.owner === 0 ? '#00d45e' : '#ff6b35',
        life: 1.2,
        maxLife: 1.2,
        alpha: 1
      });
    }
  }

  triggerDeathAnimation(card) {
    this.screenShake = 0.5;
    this.screenShakeIntensity = 20;

    for (let i = 0; i < 30; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 20 + 10;
      this.particles.push({
        type: 'spark',
        x: card.position.x,
        y: card.position.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 10,
        gravity: 0.4,
        size: Math.random() * 6 + 3,
        color: card.owner === 0 ? '#00d45e' : '#ff3c3c',
        life: 2,
        maxLife: 2,
        alpha: 1
      });
    }
  }

  // Utility
  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  lightenColor(color, percent) {
    const num = parseInt(color.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const R = Math.min(255, (num >> 16) + amt);
    const G = Math.min(255, ((num >> 8) & 0x00FF) + amt);
    const B = Math.min(255, (num & 0x0000FF) + amt);
    return '#' + (0x1000000 + (R << 16) + (G << 8) + B).toString(16).slice(1);
  }
}