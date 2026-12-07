// match.js — one job: run the match. Kickoff, the clock, the score, who has
// the ball, goals, celebrations, full time, and the human's seat in the game.
// Drawing lives in render.js; decisions live in tactics.js.

import {
  PITCH, GOAL, MATCH_SECONDS, TEAMS, BALL, PLAYER, AI, DIFFICULTY,
  pitchCenter, goalMouth, ownGoalLine,
} from './config.js';
import { Ball } from './ball.js';
import { createTeam, separatePlayers } from './players.js';
import { Crowd } from './crowd.js';
import { SoundBank } from './audio.js';
import {
  bestPassTarget, passTargetInDirection, decideCarrierAI, nearestOpponent,
  keeperTarget, offBallTarget, dribbleTarget, shootAim, ballLoose,
} from './tactics.js';

const CONFETTI_COLORS = ['#ffd75e', '#ff6b5e', '#7ec8ff', '#ff9ed2', '#b8ff9e', '#f2f2f2'];

export class Match {
  constructor() {
    this.sounds = new SoundBank();
    this.crowd = new Crowd();
    this.ball = new Ball(pitchCenter().x, pitchCenter().y);
    this.home = createTeam('home');
    this.away = createTeam('away');
    this.allPlayers = [...this.home, ...this.away];
    this.state = 'title'; // title | playing | goal | paused | fulltime
    this.difficultyKey = 'cup';
    this.difficulty = DIFFICULTY.cup;
    this.autopilot = false; // demo mode: the AI plays both sides
    this.clock = 0;
    this.score = { home: 0, away: 0 };
    this.scorers = [];
    this.carrier = null;
    this.controlled = null;
    this.goalTimer = 0;
    this.lastGoal = null;
    this.particles = [];
    this.stealTimer = 0;
    this.stealer = null;
    this.pausedFrom = null;
    this.kickoffTeam = 'home';
    this.shots = { home: 0, away: 0 };
    this.message = '';
    this.messageTimer = 0;
    this.events = []; // diagnostic log: shots, saves, goals, over-bar efforts
    this._overbarLogged = false;
  }

  _logEvent(kind, detail) {
    this.events.push({ kind, clock: +this.clock.toFixed(1), ...(detail || {}) });
    if (this.events.length > 60) this.events.shift();
  }

  get difficultyLabel() { return this.difficulty.label; }

  soccerMinute() {
    return Math.min(90, Math.floor((this.clock / MATCH_SECONDS) * 90) + 1);
  }

  clockText() {
    const s = Math.min(MATCH_SECONDS, Math.floor(this.clock));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  startMatch(difficultyKey, autopilot) {
    this.difficultyKey = difficultyKey || 'cup';
    this.difficulty = DIFFICULTY[this.difficultyKey];
    this.autopilot = !!autopilot;
    this.clock = 0;
    this.score = { home: 0, away: 0 };
    this.scorers = [];
    this.shots = { home: 0, away: 0 };
    this.particles = [];
    this.kickoffTeam = 'home';
    this.kickoff('home');
    this.state = 'playing';
    this.sounds.ensure();
    this.sounds.whistle(1);
    this.message = this.autopilot ? 'DEMO MATCH — SIT BACK AND WATCH' : 'KICK OFF — EMBER COAST TO START';
    this.messageTimer = 2.2;
  }

  kickoff(teamKey) {
    this.kickoffTeam = teamKey;
    for (const p of this.allPlayers) p.placeForKickoff(teamKey);
    const c = pitchCenter();
    this.ball.reset(c.x, c.y);
    const taker = (teamKey === 'home' ? this.home : this.away).find((p) => p.role === 'forward');
    taker.x = c.x - TEAMS[teamKey].attackX * 26;
    taker.y = c.y;
    this.carrier = taker;
    taker.hasBall = true;
    this.stealTimer = 0;
    this.stealer = null;
    this._pickControlled();
  }

  restart() {
    this.startMatch(this.difficultyKey, this.autopilot);
  }

  togglePause() {
    if (this.state === 'playing') { this.pausedFrom = 'playing'; this.state = 'paused'; }
    else if (this.state === 'paused') { this.state = this.pausedFrom || 'playing'; }
  }

  _pickControlled() {
    // The human plays the Ember Coast player nearest the ball; when Ember
    // Coast has it, that is the carrier. The AI plays Harbour Lights.
    if (this.carrier && this.carrier.team === 'home') {
      this.controlled = this.carrier;
      return;
    }
    let best = null;
    let bestD = Infinity;
    for (const p of this.home) {
      if (p.role === 'keeper') continue;
      const d = p.distanceTo(this.ball.x, this.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    this.controlled = best;
  }

  _teammatesOf(player) {
    return player.team === 'home' ? this.home : this.away;
  }

  _opponentsOf(player) {
    return player.team === 'home' ? this.away : this.home;
  }

  passFrom(player, target) {
    if (!target || !this.carrier) return;
    const leadX = target.x + target.vx * 0.35;
    const leadY = target.y + target.vy * 0.35;
    this.ball.passTo(leadX, leadY);
    this.ball.lastTouch = player.team;
    player.hasBall = false;
    player.kickFlash = 0.25;
    player.passCooldown = 0.8;
    this.carrier = null;
    this.sounds.pass();
  }

  shootFrom(player) {
    const aim = shootAim(player, this.difficulty);
    const mouth = goalMouth(player.team);
    const dist = Math.hypot(mouth.x - this.ball.x, mouth.y - this.ball.y);
    this._logEvent('shot', { team: player.team, by: player.name, dist: Math.round(dist), aimY: Math.round(aim.y) });
    this.ball.shootAt(aim.x, aim.y);
    this.ball.lastTouch = player.team;
    player.hasBall = false;
    player.kickFlash = 0.25;
    player.passCooldown = 1.0;
    this.shots[player.team] += 1;
    this.carrier = null;
    this.crowd.excite(0.22);
    this.sounds.kick(1);
  }

  _trapBall(player) {
    player.hasBall = true;
    this.carrier = player;
    this.ball.reset(player.x + player.facing * 10, player.y);
    this.ball.lastTouch = player.team;
    if (player.team === 'home') this._pickControlled();
  }

  _goal(scoringTeam) {
    const scorer = this.ball.lastTouch === scoringTeam
      ? this._nearestToBall(scoringTeam)
      : this._nearestToBall(scoringTeam);
    this.score[scoringTeam] += 1;
    const minute = this.soccerMinute();
    this.scorers.push({ team: scoringTeam, name: scorer ? scorer.name : '—', minute });
    this._logEvent('goal', { team: scoringTeam, by: scorer ? scorer.name : '—' });
    this.lastGoal = { team: scoringTeam, name: scorer ? scorer.name : '—', minute };
    this.state = 'goal';
    this.goalTimer = 3.0;
    this.crowd.excite(1);
    this.sounds.goalHorn();
    this._burstConfetti(scoringTeam);
    this.carrier = null;
  }

  _nearestToBall(teamKey) {
    const list = teamKey === 'home' ? this.home : this.away;
    let best = null;
    let bestD = Infinity;
    for (const p of list) {
      const d = p.distanceTo(this.ball.x, this.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  _burstConfetti(teamKey) {
    const c = pitchCenter();
    const mouth = goalMouth(teamKey);
    const cx = mouth.x < c.x ? PITCH.x + 40 : PITCH.x + PITCH.w - 40;
    for (let i = 0; i < 160; i++) {
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 120,
        y: c.y + (Math.random() - 0.5) * 200,
        vx: (Math.random() - 0.5) * 260,
        vy: -60 - Math.random() * 220,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        life: 1.6 + Math.random() * 1.2,
        size: 3 + Math.random() * 4,
      });
    }
  }

  _keeperSave(keeper) {
    // The keeper gets a glove to a fast shot: parry it away, don't trap it.
    // One save per scramble: the deflection must carry the ball clear.
    this.ball.vx = -this.ball.vx * 0.55 + (Math.random() - 0.5) * 120;
    this.ball.vy = (Math.random() < 0.5 ? -1 : 1) * (140 + Math.random() * 160);
    this.ball.vz = 130;
    this.ball.lastTouch = keeper.team;
    keeper.kickFlash = 0.3;
    keeper.saveCooldown = 0.8;
    this.crowd.excite(0.18);
    this._logEvent('save', {
      by: keeper.name, team: keeper.team,
      kx: Math.round(keeper.x), ky: Math.round(keeper.y),
      ballX: Math.round(this.ball.x), ballY: Math.round(this.ball.y),
      bz: Math.round(this.ball.z), spd: Math.round(this.ball.speed()),
    });
    this.sounds.post();
    this.message = `${keeper.name.toUpperCase()} SAVES IT!`;
    this.messageTimer = 1.6;
  }

  handleClick(x, y) {
    if (this.state !== 'playing') return;
    this.sounds.ensure();
    if (!this.carrier || this.carrier.team !== 'home') {
      // No ball at our feet: click the pitch to send the controlled player there.
      if (this.controlled) {
        this.controlled.targetX = Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.w - 20, x));
        this.controlled.targetY = Math.max(PITCH.y + 20, Math.min(PITCH.y + PITCH.h - 20, y));
      }
      return;
    }
    // Click a teammate to pass to them.
    let best = null;
    let bestD = 42;
    for (const mate of this.home) {
      if (mate === this.carrier || mate.role === 'keeper') continue;
      const d = mate.distanceTo(x, y);
      if (d < bestD) { bestD = d; best = mate; }
    }
    if (best) {
      this.passFrom(this.carrier, best);
      return;
    }
    // Click the goal to shoot, or the pitch to run there.
    const mouth = goalMouth('home');
    if (Math.abs(x - mouth.x) < 60 && Math.abs(y - mouth.y) < 110) {
      this.shootFrom(this.carrier);
      return;
    }
    if (this.controlled) {
      this.controlled.targetX = x;
      this.controlled.targetY = y;
    }
  }

  update(dt, input) {
    this.crowd.update(dt);
    if (this.messageTimer > 0) this.messageTimer -= dt;
    for (const p of this.allPlayers) p.tick(dt);
    this._updateParticles(dt);

    if (this.state === 'goal') {
      this.goalTimer -= dt;
      this.ball.update(dt, () => this.sounds.bounce());
      if (this.goalTimer <= 0) {
        const conceding = this.lastGoal.team === 'home' ? 'away' : 'home';
        this.kickoff(conceding);
        this.state = 'playing';
        this.sounds.whistle(1);
      }
      return;
    }
    if (this.state !== 'playing') return;

    // The clock only runs while the ball is in play.
    this.clock += dt;
    if (this.clock >= MATCH_SECONDS) {
      this.clock = MATCH_SECONDS;
      this.state = 'fulltime';
      this.sounds.whistle(3);
      this.crowd.excite(0.5);
      return;
    }

    const human = !this.autopilot;
    // --- Human control -------------------------------------------------
    if (human && this.controlled && this.controlled.team === 'home') {
      const p = this.controlled;
      const axis = input.moveAxis();
      const sprint = input.down('Shift');
      if (this.carrier === p) {
        if (axis.x !== 0 || axis.y !== 0) {
          p.moveAxis(axis.x, axis.y, dt, sprint);
          p.targetX = null; p.targetY = null;
        } else if (p.targetX !== null) {
          const done = p.moveToward(p.targetX, p.targetY, dt, sprint);
          if (done) { p.targetX = null; p.targetY = null; }
        } else {
          p.moveAxis(0, 0, dt, false);
        }
        if (input.pressed('x')) {
          const facing = axis.x !== 0 || axis.y !== 0
            ? { x: axis.x, y: axis.y }
            : { x: p.facing, y: 0 };
          const target = passTargetInDirection(p, this.home, facing.x, facing.y);
          if (target) this.passFrom(p, target);
        }
        if (input.pressed(' ', 'c')) this.shootFrom(p);
      } else {
        // Chasing without the ball: run at it, or to the clicked spot.
        if (axis.x !== 0 || axis.y !== 0) {
          p.moveAxis(axis.x, axis.y, dt, sprint);
          p.targetX = null; p.targetY = null;
        } else if (p.targetX !== null) {
          const done = p.moveToward(p.targetX, p.targetY, dt, sprint);
          if (done) { p.targetX = null; p.targetY = null; }
        } else {
          const t = offBallTarget(p, this._ctxFor(p));
          p.moveToward(t.x, t.y, dt, t.sprint);
        }
      }
    }

    // --- AI for everyone else ------------------------------------------
    for (const p of this.allPlayers) {
      if (human && p === this.controlled) continue;
      if (p === this.carrier) {
        const decision = decideCarrierAI(p, this._ctxFor(p));
        if (decision.action === 'shoot') {
          this.shootFrom(p);
        } else if (decision.action === 'pass') {
          this.passFrom(p, decision.target);
        } else {
          const t = dribbleTarget(p, this._ctxFor(p));
          p.moveToward(t.x, t.y, dt, p.role !== 'keeper');
        }
      } else {
        const t = offBallTarget(p, this._ctxFor(p));
        p.moveToward(t.x, t.y, dt, t.sprint);
      }
    }

    // --- Ball -----------------------------------------------------------
    if (this.carrier) {
      const c = this.carrier;
      this.ball.x = c.x + c.facing * 16;
      this.ball.y = c.y + 6;
      this.ball.z = 0;
      this.ball.vx = 0; this.ball.vy = 0;
    } else {
      this.ball.update(dt, () => this.sounds.bounce());
    }

    // Keeper saves on fast shots — but only at the goal line, where a
    // keeper belongs: mid-flight proximity is not a save.
    if (!this.carrier && this.ball.speed() > 380 && this.ball.z < 34) {
      for (const team of [this.home, this.away]) {
        const keeper = team[0];
        const lineX = ownGoalLine(keeper.team).x;
        if (keeper.saveCooldown <= 0
          && Math.abs(this.ball.x - lineX) < 70
          && keeper.distanceTo(this.ball.x, this.ball.y) < 26) {
          this._keeperSave(keeper);
          break;
        }
      }
    }

    // A slow ball is trapped by whoever gets there first.
    if (!this.carrier && this.ball.speed() < 380 && this.ball.z < 12) {
      const near = ballLoose(this.ball, this.allPlayers);
      if (near.player && near.d < BALL.controlRadius) this._trapBall(near.player);
    }

    // Tackling: an opponent glued to the carrier pokes the ball loose.
    if (this.carrier) {
      const foes = this._opponentsOf(this.carrier);
      const near = nearestOpponent(this.carrier.x, this.carrier.y, foes);
      if (near && near.d < 30 && this.ball.z === 0) {
        if (this.stealer !== near.player) { this.stealer = near.player; this.stealTimer = 0; }
        this.stealTimer += dt;
        if (this.stealTimer > 0.5) {
          const dx = this.ball.x - near.player.x;
          const dy = this.ball.y - near.player.y;
          const d = Math.hypot(dx, dy) || 1;
          this.carrier.hasBall = false;
          this.carrier = null;
          this.ball.vx = (dx / d) * 300;
          this.ball.vy = (dy / d) * 300;
          this.ball.vz = 60;
          this.stealTimer = 0;
          this.stealer = null;
          this.sounds.kick(0.4);
        }
      } else {
        this.stealer = null;
        this.stealTimer = 0;
      }
    }

    // Goals.
    const crossed = this.carrier ? null : this.ball.crossedLine();
    if (crossed) {
      this._goal(crossed);
      return;
    }
    // A shot that clears the bar: note it once per flight.
    if (!this.carrier) {
      const cy = PITCH.y + PITCH.h / 2;
      const inMouth = Math.abs(this.ball.y - cy) < GOAL.mouth / 2;
      const beyond = this.ball.x < PITCH.x || this.ball.x > PITCH.x + PITCH.w;
      if (this.ball.z >= GOAL.barHeight && inMouth && beyond && !this._overbarLogged) {
        this._overbarLogged = true;
        this._logEvent('overbar', { team: this.ball.lastTouch });
      } else if (this.ball.z < 10) {
        this._overbarLogged = false;
      }
    }

    separatePlayers(this.allPlayers);
    this._pickControlled();
  }

  _ctxFor(player) {
    return {
      ball: this.ball,
      carrier: this.carrier,
      teammates: this._teammatesOf(player),
      opponents: this._opponentsOf(player),
      difficulty: this.difficulty,
      clock: this.clock,
    };
  }

  _updateParticles(dt) {
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.vy += 300 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0 && pt.y < 720);
  }

  resultText() {
    if (this.score.home > this.score.away) return 'EMBER COAST WIN THE LANTERN CUP!';
    if (this.score.away > this.score.home) return 'HARBOUR LIGHTS WIN THE LANTERN CUP!';
    return 'ALL SQUARE — THE CUP IS SHARED!';
  }
}
