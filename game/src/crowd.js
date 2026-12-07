// crowd.js — one job: the stands. A ring of supporters around the pitch
// who sway, wave, and — when the ball crosses the line — leap to their feet.
// Excitement rises on shots and goals and settles back down between them.

import { PITCH } from './config.js';

// A tiny seeded random so the crowd looks the same on every load.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SHIRT_COLORS = ['#ffd75e', '#ff6b5e', '#7ec8ff', '#ff9ed2', '#b8ff9e', '#f2f2f2', '#ff8c42', '#c9a7ff'];

export class Crowd {
  constructor() {
    this.excitement = 0.25; // 0 calm .. 1 roaring
    this.time = 0;
    this.fans = [];
    const rnd = mulberry32(20261207);
    // Four stands: top, bottom, left, right of the pitch.
    const ring = 26;
    const push = (x, y) => {
      this.fans.push({
        x, y,
        color: SHIRT_COLORS[Math.floor(rnd() * SHIRT_COLORS.length)],
        phase: rnd() * Math.PI * 2,
        speed: 0.8 + rnd() * 1.6,
        jump: rnd(),
      });
    };
    for (let x = PITCH.x - ring; x <= PITCH.x + PITCH.w + ring; x += 15) {
      push(x + (rnd() - 0.5) * 8, PITCH.y - ring - 8 + (rnd() - 0.5) * 10);
      push(x + (rnd() - 0.5) * 8, PITCH.y + PITCH.h + ring + 8 + (rnd() - 0.5) * 10);
    }
    for (let y = PITCH.y - ring; y <= PITCH.y + PITCH.h + ring; y += 15) {
      push(PITCH.x - ring - 8 + (rnd() - 0.5) * 10, y + (rnd() - 0.5) * 8);
      push(PITCH.x + PITCH.w + ring + 8 + (rnd() - 0.5) * 10, y + (rnd() - 0.5) * 8);
    }
  }

  excite(amount) {
    this.excitement = Math.max(0, Math.min(1, this.excitement + amount));
  }

  update(dt) {
    this.time += dt;
    // The roar fades back to a murmur unless play keeps it alive.
    this.excitement += (0.22 - this.excitement) * Math.min(1, dt * 0.25);
  }

  draw(ctx) {
    // Stand floor: dark terraces behind the dots.
    ctx.save();
    ctx.fillStyle = '#12351f';
    ctx.fillRect(PITCH.x - 44, PITCH.y - 44, PITCH.w + 88, 34);
    ctx.fillRect(PITCH.x - 44, PITCH.y + PITCH.h + 10, PITCH.w + 88, 34);
    ctx.fillRect(PITCH.x - 44, PITCH.y - 10, 34, PITCH.h + 20);
    ctx.fillRect(PITCH.x + PITCH.w + 10, PITCH.y - 10, 34, PITCH.h + 20);
    for (const f of this.fans) {
      const wave = Math.sin(this.time * f.speed * 2.2 + f.phase);
      const jump = this.excitement > 0.62 && f.jump > 0.35
        ? Math.abs(Math.sin(this.time * 7 + f.phase)) * 9 * this.excitement
        : 0;
      const sway = wave * (1.5 + this.excitement * 2.5);
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x + sway, f.y - jump, 3.4, 0, Math.PI * 2);
      ctx.fill();
      // A raised arm when the crowd is up.
      if (this.excitement > 0.55) {
        ctx.strokeStyle = f.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(f.x + sway, f.y - jump - 2);
        ctx.lineTo(f.x + sway + 3, f.y - jump - 8);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
