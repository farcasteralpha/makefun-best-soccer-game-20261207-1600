// players.js — one job: the footballers. A player has a kit, a home slot in
// the formation, legs (acceleration, sprint speed, stamina that drains on a
// sprint and recovers at rest), and a name. Decisions live in tactics.js.

import { PLAYER, FORMATION, PITCH, TEAMS } from './config.js';

let NEXT_NUMBER = 1;

export class Player {
  constructor(teamKey, slotIndex) {
    const team = TEAMS[teamKey];
    const slot = FORMATION[slotIndex];
    this.team = teamKey;
    this.role = slot.role;
    this.slot = slot;
    this.number = teamKey === 'home' ? slotIndex + 2 : slotIndex + 2;
    this.name = this._pickName(teamKey, slotIndex);
    this.homeX = 0;
    this.homeY = 0;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.stamina = PLAYER.staminaMax;
    this.sprinting = false;
    this.tired = false;
    this.hasBall = false;
    this.targetX = null; // click-to-run destination, cleared on arrival
    this.targetY = null;
    this.facing = team.attackX; // 1 faces right, -1 faces left
    this.passCooldown = 0;
    this.saveCooldown = 0; // keepers cannot save twice in one scramble
    this.diveTarget = null; // where the keeper committed to dive for a shot
    this.diveAt = 0; // match clock time the dive starts (reaction delay)
    this.thinkTimer = Math.random() * 0.1;
    this.kickFlash = 0; // brief ring when this player kicks the ball
    NEXT_NUMBER += 1;
  }

  _pickName(teamKey, i) {
    // Original names for an original game — nobody from a commercial game.
    const home = ['Bram', 'Kito', 'Sari', 'Danu', 'Raka'];
    const away = ['Mira', 'Juno', 'Tari', 'Elif', 'Noor'];
    return (teamKey === 'home' ? home : away)[i] || 'Ari';
  }

  placeForKickoff(kickoffTeam) {
    // Formation slots are written along the attack; mirror for the away side
    // so each team defends its own goal and attacks the other one.
    const attack = TEAMS[this.team].attackX;
    const dir = attack;
    const x = PITCH.x + PITCH.w / 2 + (this.slot.x - 0.5) * dir * PITCH.w * 0.92;
    const y = PITCH.y + this.slot.y * PITCH.h;
    this.homeX = x;
    this.homeY = y;
    this.x = x;
    this.y = y;
    this.vx = 0; this.vy = 0;
    this.targetX = null; this.targetY = null;
    this.hasBall = false;
    this.stamina = Math.max(this.stamina, 55);
  }

  homePosition(ballX, ballY) {
    // Formation position, shifted toward the ball: the team shapes itself
    // around play instead of standing on painted spots.
    const shiftX = (ballX - (PITCH.x + PITCH.w / 2)) * 0.22;
    const shiftY = (ballY - (PITCH.y + PITCH.h / 2)) * 0.18;
    return { x: this.homeX + shiftX, y: this.homeY + shiftY };
  }

  speedNow(wantsSprint) {
    const canSprint = wantsSprint && this.stamina > PLAYER.sprintFloor && !this.tired;
    this.sprinting = canSprint;
    if (canSprint) return PLAYER.sprintSpeed;
    if (this.stamina < PLAYER.sprintFloor) return PLAYER.tiredSpeed;
    return PLAYER.baseSpeed;
  }

  moveToward(tx, ty, dt, wantsSprint) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) { this._brake(dt); return true; }
    const speed = this.speedNow(wantsSprint);
    const wantVx = (dx / d) * speed;
    const wantVy = (dy / d) * speed;
    this.vx += (wantVx - this.vx) * Math.min(1, (PLAYER.accel / speed) * dt * 2.4);
    this.vy += (wantVy - this.vy) * Math.min(1, (PLAYER.accel / speed) * dt * 2.4);
    if (Math.abs(this.vx) > 12) this.facing = this.vx > 0 ? 1 : -1;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this._clampToPitch();
    this._spendStamina(dt);
    return false;
  }

  moveAxis(ax, ay, dt, wantsSprint) {
    if (ax === 0 && ay === 0) {
      this._brake(dt);
      this._spendStamina(dt);
      return;
    }
    const speed = this.speedNow(wantsSprint);
    this.vx += (ax * speed - this.vx) * Math.min(1, 10 * dt);
    this.vy += (ay * speed - this.vy) * Math.min(1, 10 * dt);
    if (Math.abs(this.vx) > 12) this.facing = this.vx > 0 ? 1 : -1;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this._clampToPitch();
    this._spendStamina(dt);
  }

  _brake(dt) {
    this.vx *= Math.exp(-8 * dt);
    this.vy *= Math.exp(-8 * dt);
    this.sprinting = false;
  }

  _spendStamina(dt) {
    if (this.sprinting) {
      this.stamina -= PLAYER.sprintDrain * dt;
      if (this.stamina <= 0) { this.stamina = 0; this.tired = true; }
    } else if (Math.hypot(this.vx, this.vy) < 40) {
      this.stamina += PLAYER.regenIdle * dt;
    } else {
      this.stamina += PLAYER.regenWalk * dt;
    }
    if (this.stamina >= 45) this.tired = false;
    this.stamina = Math.max(0, Math.min(PLAYER.staminaMax, this.stamina));
  }

  _clampToPitch() {
    const m = PLAYER.radius + 2;
    this.x = Math.max(PITCH.x - 26 + m, Math.min(PITCH.x + PITCH.w + 26 - m, this.x));
    this.y = Math.max(PITCH.y + m, Math.min(PITCH.y + PITCH.h - m, this.y));
  }

  distanceTo(x, y) { return Math.hypot(this.x - x, this.y - y); }

  tick(dt) {
    if (this.passCooldown > 0) this.passCooldown -= dt;
    if (this.saveCooldown > 0) this.saveCooldown -= dt;
    if (this.kickFlash > 0) this.kickFlash -= dt;
    if (this.thinkTimer > 0) this.thinkTimer -= dt;
  }
}

export function createTeam(teamKey) {
  const players = [];
  for (let i = 0; i < FORMATION.length; i++) players.push(new Player(teamKey, i));
  return players;
}

export function separatePlayers(all) {
  // Soft body-to-body push so players never stack on one spot.
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}
