// ball.js — one job: the ball itself. It rolls, it is passed, it is shot
// (and a shot visibly rises off the grass: height z, a shadow that stays on
// the ground, and a landing bounce), and it knows when it crossed a goal line.

import { BALL, PITCH, GOAL } from './config.js';

export class Ball {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.z = 0;   // height above the grass, in pixels
    this.vz = 0;
    this.lastTouch = null; // team key of the last player to touch it
    this.spin = 0;
  }

  reset(x, y) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0; this.z = 0; this.vz = 0;
    this.lastTouch = null;
  }

  speed() { return Math.hypot(this.vx, this.vy); }

  kickTo(tx, ty, speed, rise) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy) || 1;
    this.vx = (dx / d) * speed;
    this.vy = (dy / d) * speed;
    this.vz = rise || 0;
  }

  shootAt(tx, ty) {
    this.kickTo(tx, ty, BALL.shotSpeed, BALL.shotRise);
  }

  passTo(tx, ty) {
    // A pass travels: quick along the grass, with a small lift so it reads.
    this.kickTo(tx, ty, BALL.passSpeed, 55);
  }

  update(dt, onBounce) {
    // Ground friction: exponential damping, so a pass slows into a foot.
    const damp = Math.exp(-BALL.friction * dt);
    this.vx *= damp;
    this.vy *= damp;
    if (this.speed() < 6) { this.vx = 0; this.vy = 0; }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.spin += this.speed() * dt * 0.02;

    // Height: gravity pulls the ball back down; it bounces once, softly.
    if (this.z > 0 || this.vz > 0) {
      this.vz -= BALL.gravity * dt;
      this.z += this.vz * dt;
      if (this.z <= 0) {
        this.z = 0;
        if (Math.abs(this.vz) > 90) {
          this.vz = -this.vz * 0.32;
          if (onBounce) onBounce();
        } else {
          this.vz = 0;
        }
      }
    }

    // Side walls and the ends behind the goals: the ball stays in play
    // along the touchlines, and bounces off the wall behind each goal
    // unless it went in through the mouth.
    const top = PITCH.y + BALL.radius;
    const bottom = PITCH.y + PITCH.h - BALL.radius;
    if (this.y < top) { this.y = top; this.vy = Math.abs(this.vy) * 0.55; }
    if (this.y > bottom) { this.y = bottom; this.vy = -Math.abs(this.vy) * 0.55; }
    const mouthTop = PITCH.y + PITCH.h / 2 - GOAL.mouth / 2;
    const mouthBottom = PITCH.y + PITCH.h / 2 + GOAL.mouth / 2;
    const inMouth = this.y > mouthTop && this.y < mouthBottom;
    if (!inMouth) {
      const left = PITCH.x + BALL.radius;
      const right = PITCH.x + PITCH.w - BALL.radius;
      if (this.x < left) { this.x = left; this.vx = Math.abs(this.vx) * 0.55; }
      if (this.x > right) { this.x = right; this.vx = -Math.abs(this.vx) * 0.55; }
    } else {
      // Inside the mouth the ball may cross the line (a goal) or, if it
      // flew over the bar, it meets the back of the net and comes back.
      const backLeft = PITCH.x - GOAL.depth + BALL.radius;
      const backRight = PITCH.x + PITCH.w + GOAL.depth - BALL.radius;
      if (this.x < backLeft) { this.x = backLeft; this.vx = Math.abs(this.vx) * 0.4; }
      if (this.x > backRight) { this.x = backRight; this.vx = -Math.abs(this.vx) * 0.4; }
    }
  }

  // Returns the team that SCORED when the ball crossed a goal line inside
  // the mouth and below the bar, else null. Home defends the left goal,
  // so a ball crossing the left line is a goal FOR the away side.
  crossedLine() {
    const cy = PITCH.y + PITCH.h / 2;
    const mouthTop = cy - GOAL.mouth / 2;
    const mouthBottom = cy + GOAL.mouth / 2;
    if (this.y < mouthTop || this.y > mouthBottom) return null;
    if (this.z >= GOAL.barHeight) return null; // over the bar: no goal
    if (this.x <= PITCH.x - 4) return 'away';
    if (this.x >= PITCH.x + PITCH.w + 4) return 'home';
    return null;
  }

  draw(ctx) {
    // Shadow stays on the grass so a rising shot reads at speed.
    const shadowScale = Math.max(0.45, 1 - this.z / 160);
    ctx.save();
    ctx.globalAlpha = 0.32 * shadowScale;
    ctx.fillStyle = '#062b12';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 6, BALL.radius * shadowScale, BALL.radius * 0.45 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const bx = this.x;
    const by = this.y - this.z;
    const r = BALL.radius * (1 + this.z / 260);
    ctx.save();
    ctx.fillStyle = '#f8f8f2';
    ctx.strokeStyle = '#1c1c1c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Pentagon patches that spin with the roll, so the ball reads at speed.
    ctx.fillStyle = '#1c1c1c';
    ctx.beginPath();
    ctx.arc(bx, by, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      const a = this.spin + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(bx + Math.cos(a) * r * 0.68, by + Math.sin(a) * r * 0.68, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
