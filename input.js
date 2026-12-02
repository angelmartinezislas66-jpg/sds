// Input Manager - Handles keyboard, mouse, and touch input

export class InputManager {
  constructor(game, renderer) {
    this.game = game;
    this.renderer = renderer;
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false, clicked: false };
    this.touch = { x: 0, y: 0, active: false };

    this.setupListeners();
  }

  setupListeners() {
    // Keyboard
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      this.handleKeyDown(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    // Mouse
    this.renderer.canvas.addEventListener('mousemove', (e) => {
      const rect = this.renderer.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
    });
    this.renderer.canvas.addEventListener('mousedown', () => {
      this.mouse.down = true;
      this.mouse.clicked = true;
    });
    this.renderer.canvas.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
    this.renderer.canvas.addEventListener('click', (e) => {
      this.handleClick(e);
    });

    // Touch
    this.renderer.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const rect = this.renderer.canvas.getBoundingClientRect();
      const touch = e.touches[0];
      this.touch.x = touch.clientX - rect.left;
      this.touch.y = touch.clientY - rect.top;
      this.touch.active = true;
      this.mouse.x = this.touch.x;
      this.mouse.y = this.touch.y;
      this.mouse.clicked = true;
    }, { passive: false });
    this.renderer.canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const rect = this.renderer.canvas.getBoundingClientRect();
      const touch = e.touches[0];
      this.touch.x = touch.clientX - rect.left;
      this.touch.y = touch.clientY - rect.top;
      this.mouse.x = this.touch.x;
      this.mouse.y = this.touch.y;
    }, { passive: false });
    this.renderer.canvas.addEventListener('touchend', (e) => {
      this.touch.active = false;
      this.mouse.down = false;
    });
  }

  handleKeyDown(code) {
    if (!this.game.running || this.game.currentPlayer !== 0 || this.game.waitingForInput === false) return;

    const activeCard = this.game.getActiveCard(0);
    if (!activeCard || !activeCard.canAct()) return;

    switch (code) {
      case 'KeyA':
      case 'ArrowLeft':
      case 'Digit1':
        if (activeCard.chargeTurns <= 0) this.game.playerAction('attack');
        break;
      case 'KeyS':
      case 'ArrowUp':
      case 'Digit2':
        if (activeCard.specialCooldown <= 0) this.game.playerAction('special');
        break;
      case 'KeyD':
      case 'ArrowRight':
      case 'Digit3':
        this.game.playerAction('swap');
        break;
      case 'KeyF':
      case 'Digit4':
        this.game.playerAction('item');
        break;
      case 'Space':
      case 'KeyP':
      case 'Digit5':
        this.game.playerAction('pass');
        break;
    }
  }

  handleClick(e) {
    // Click handling for bench selection, etc.
    // The UI buttons handle their own clicks via event listeners in game.js
  }

  isKeyPressed(code) {
    return this.keys.has(code);
  }

  getMousePos() {
    return { x: this.mouse.x, y: this.mouse.y };
  }

  consumeClick() {
    const clicked = this.mouse.clicked;
    this.mouse.clicked = false;
    return clicked;
  }
}