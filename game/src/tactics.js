// tactics.js — one job: decide what the computer-controlled players do.
// Passing picks a teammate up the pitch, pressing closes the carrier down,
// shooting waits for range, and the keeper guards the line. Shaping a move
// beats chasing the ball: off-ball players hold their shape and make runs.

import { AI, PITCH, GOAL, PLAYER, BALL, TEAMS, goalMouth, ownGoalLine } from './config.js';

export function bestPassTarget(carrier, teammates, difficulty) {
  // The pass that moves the team forward: prefer a teammate ahead of the
  // carrier, open (no opponent in the lane), and not the keeper.
  let best = null;
  let bestScore = -Infinity;
  const attack = TEAMS[carrier.team].attackX;
  for (const mate of teammates) {
    if (mate === carrier || mate.role === 'keeper') continue;
    const dx = mate.x - carrier.x;
    const forward = dx * attack;
    const dist = Math.hypot(dx, mate.y - carrier.y);
    if (dist < 40 || dist > 520) continue;
    let score = forward * 1.6 - dist * 0.35;
    // A teammate sprinting into space ahead is worth finding.
    if (forward > 60) score += 40;
    if (mate.role === 'forward') score += 18;
    score += (Math.random() - 0.5) * difficulty.aiError;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

export function passTargetInDirection(carrier, teammates, dirX, dirY) {
  // The human's pass: the teammate best aligned with where they are facing.
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === carrier || mate.role === 'keeper') continue;
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const dist = Math.hypot(dx, dy) || 1;
    const align = (dx * dirX + dy * dirY) / dist;
    if (align < 0.15) continue;
    const score = align * 220 - dist * 0.25;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best || bestPassTarget(carrier, teammates, { aiSpeed: 1, aiError: 0, press: 1 });
}

export function decideCarrierAI(player, ctx) {
  // Called when an AI player has the ball. Returns 'shoot' | 'pass' | 'dribble'
  // and, for a pass, the target. ctx: { ball, teammates, opponents, difficulty }.
  const { ball, teammates, difficulty } = ctx;
  const mouth = goalMouth(player.team);
  const distGoal = Math.hypot(mouth.x - ball.x, mouth.y - ball.y);
  const attack = TEAMS[player.team].attackX;

  // A keeper who collects the ball distributes it at once; keepers do not dribble.
  if (player.role === 'keeper') {
    const target = bestPassTarget(player, teammates, difficulty);
    if (target) return { action: 'pass', target };
    return { action: 'dribble' };
  }
  // Think in beats, not every frame: a carrier who re-decides 60 times a
  // second shoots the instant any window opens and never shapes a move.
  if (player.thinkTimer > 0) return { action: 'dribble' };
  player.thinkTimer = 0.25;
  if (player.passCooldown > 0) return { action: 'dribble' };
  if (distGoal < AI.shootDistance && Math.abs(ball.y - mouth.y) < 190) {
    return { action: 'shoot' };
  }
  // Pressed hard with the ball? Lay it off instead of losing it.
  const nearestFoe = nearestOpponent(ball.x, ball.y, ctx.opponents);
  if (nearestFoe && nearestFoe.d < 46) {
    const target = bestPassTarget(player, teammates, difficulty);
    if (target) return { action: 'pass', target };
  }
  // Stuck deep with no forward lane: recycle to a defender.
  if ((attack === 1 && ball.x < PITCH.x + 220) || (attack === -1 && ball.x > PITCH.x + PITCH.w - 220)) {
    if (Math.random() < 0.4) {
      const target = bestPassTarget(player, teammates, difficulty);
      if (target) return { action: 'pass', target };
    }
  }
  return { action: 'dribble' };
}

export function nearestOpponent(x, y, opponents) {
  let best = null;
  let bestD = Infinity;
  for (const o of opponents) {
    const d = Math.hypot(o.x - x, o.y - y);
    if (d < bestD) { bestD = d; best = o; }
  }
  return best ? { player: best, d: bestD } : null;
}

export function keeperTarget(keeper, ball, ctx) {
  // The keeper guards the line near the centre — they cannot shadow the
  // ball's every move — and dives at a shot in flight, after a short
  // reaction delay, committing to a corner they guessed. A well-placed
  // shot to the far corner beats a keeper who guessed wrong.
  const line = ownGoalLine(keeper.team);
  const distBall = Math.hypot(ball.x - line.x, ball.y - line.y);
  const cy = PITCH.y + PITCH.h / 2;
  const guardX = line.x + (keeper.team === 'home' ? 26 : -26);
  if (distBall < AI.keeperRush && ball.z < 10) {
    keeper.diveTarget = null;
    return { x: ball.x, y: ball.y, sprint: true };
  }
  const towardOwnGoal = keeper.team === 'home' ? -1 : 1;
  const clock = ctx ? ctx.clock : 0;
  if (ball.speed() > 400 && Math.sign(ball.vx) === towardOwnGoal && ball.vx !== 0) {
    const t = (line.x - ball.x) / ball.vx;
    if (t > 0 && t < 0.6) {
      if (keeper.diveTarget === null) {
        const crossY = ball.y + ball.vy * t;
        keeper.diveTarget = Math.max(cy - 72, Math.min(cy + 72, crossY + (Math.random() - 0.5) * 120));
        keeper.diveAt = clock + 0.15;
      }
      if (clock >= keeper.diveAt) {
        return { x: guardX, y: keeper.diveTarget, sprint: false };
      }
      return { x: guardX, y: cy + (ball.y - cy) * 0.15, sprint: false };
    }
  }
  keeper.diveTarget = null;
  const trackY = cy + (ball.y - cy) * 0.15;
  return { x: guardX, y: Math.max(cy - 84, Math.min(cy + 84, trackY)), sprint: false };
}

export function offBallTarget(player, ctx) {
  // Where a player without the ball should be: pressers hunt the carrier,
  // markers stay goal-side of their man, the rest hold the team shape.
  const { ball, carrier, teammates, opponents, difficulty } = ctx;
  if (player.role === 'keeper') {
    const k = keeperTarget(player, ball, ctx);
    return k;
  }
  // Loose ball: the nearest outfield player on each side hunts it down;
  // the rest hold their shape so the team is not dragged out of position.
  if (!carrier) {
    const mates = teammates.filter((p) => p.role !== 'keeper');
    const sorted = [...mates].sort((a, b) => a.distanceTo(ball.x, ball.y) - b.distanceTo(ball.x, ball.y));
    if (player === sorted[0]) {
      const d = player.distanceTo(ball.x, ball.y);
      return { x: ball.x, y: ball.y, sprint: d > 120 };
    }
    const home = player.homePosition(ball.x, ball.y);
    return { x: home.x, y: home.y, sprint: false };
  }
  const attack = TEAMS[player.team].attackX;
  const myTeamHasBall = carrier && carrier.team === player.team;

  if (!myTeamHasBall && carrier) {
    // Pressing: the closest outfield player hunts; the next one cuts the lane.
    const foes = opponents.filter((p) => p.role !== 'keeper');
    const sorted = [...foes].sort((a, b) => a.distanceTo(ball.x, ball.y) - b.distanceTo(ball.x, ball.y));
    const presser = sorted[0];
    const second = sorted[1];
    if (player === presser) {
      const d = player.distanceTo(ball.x, ball.y);
      return { x: ball.x, y: ball.y, sprint: d < AI.pressDistance * difficulty.press };
    }
    if (player === second) {
      // Stand between the carrier and the goal we defend.
      const line = ownGoalLine(player.team);
      return {
        x: ball.x + (line.x - ball.x) * 0.28,
        y: ball.y + (line.y - ball.y) * 0.28,
        sprint: false,
      };
    }
  }

  if (myTeamHasBall) {
    // Make a run: forwards push up the pitch, defenders offer the recycle.
    const home = player.homePosition(ball.x, ball.y);
    const push = player.role === 'forward' ? 74 * attack : 18 * attack;
    // Drift away from the carrier so the pass has somewhere to go.
    const awayY = player.y < ball.y ? -26 : 26;
    return { x: home.x + push, y: home.y + awayY, sprint: false };
  }

  // Opponent has the ball and this player is neither presser nor cover:
  // hold the team shape, goal-side.
  const home = player.homePosition(ball.x, ball.y);
  return { x: home.x, y: home.y, sprint: false };
}

export function dribbleTarget(player, ctx) {
  // Carry the ball up the pitch, steering away from the nearest opponent.
  const { ball, opponents } = ctx;
  const attack = TEAMS[player.team].attackX;
  const mouth = goalMouth(player.team);
  let tx = ball.x + attack * 130;
  let ty = ball.y + (mouth.y - ball.y) * 0.18;
  const foe = nearestOpponent(ball.x, ball.y, opponents);
  if (foe && foe.d < 90) {
    // Sidestep the presser instead of running straight into them.
    const side = ball.y < foe.player.y ? -1 : 1;
    ty = ball.y + side * 120;
  }
  tx = Math.max(PITCH.x + 30, Math.min(PITCH.x + PITCH.w - 30, tx));
  ty = Math.max(PITCH.y + 30, Math.min(PITCH.y + PITCH.h - 30, ty));
  return { x: tx, y: ty };
}

export function shootAim(player, difficulty) {
  // Aim at the far corner from the keeper, with a little human error.
  const mouth = goalMouth(player.team);
  const cy = PITCH.y + PITCH.h / 2;
  const keeperSide = Math.sign(player.y - cy) || 1;
  const aimY = cy - keeperSide * (GOAL.mouth / 2 - 18) + (Math.random() - 0.5) * difficulty.aiError;
  return { x: mouth.x, y: aimY };
}

export function ballLoose(ball, players) {
  // Who can trap a slow ball first? Used to switch control and to let an
  // AI player collect a pass.
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = p.distanceTo(ball.x, ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return { player: best, d: bestD };
}
