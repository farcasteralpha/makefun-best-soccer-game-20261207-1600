// input.js — one job: read the keyboard and the mouse and hand the game
// clean facts: which way the player pushes, which action was just pressed,
// and where the last click landed on the pitch.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressedKeys = new Set(); // edge-triggered: cleared once per frame
    this.mouse = { x: 0, y: 0, inside: false };
    this.clicks = []; // {x, y, button} in canvas coordinates, consumed per frame
    this.anyGesture = false;

    window.addEventListener('keydown', (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!this.keys.has(k)) this.pressedKeys.add(k);
      this.keys.add(k);
      this.anyGesture = true;
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      this.keys.delete(k);
    });
    window.addEventListener('blur', () => { this.keys.clear(); });

    canvas.addEventListener('mousemove', (e) => this._trackMouse(e));
    canvas.addEventListener('mousedown', (e) => {
      this._trackMouse(e);
      this.clicks.push({ x: this.mouse.x, y: this.mouse.y, button: e.button });
      this.anyGesture = true;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _trackMouse(e) {
    const r = this.canvas.getBoundingClientRect();
    this.mouse.x = (e.clientX - r.left) * (this.canvas.width / r.width);
    this.mouse.y = (e.clientY - r.top) * (this.canvas.height / r.height);
    this.mouse.inside = true;
  }

  down(...names) {
    return names.some((n) => this.keys.has(n));
  }

  pressed(...names) {
    return names.some((n) => this.pressedKeys.has(n));
  }

  moveAxis() {
    let x = 0;
    let y = 0;
    if (this.down('a', 'ArrowLeft')) x -= 1;
    if (this.down('d', 'ArrowRight')) x += 1;
    if (this.down('w', 'ArrowUp')) y -= 1;
    if (this.down('s', 'ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }

  takeClicks() {
    const out = this.clicks;
    this.clicks = [];
    return out;
  }

  endFrame() {
    this.pressedKeys.clear();
  }
}
