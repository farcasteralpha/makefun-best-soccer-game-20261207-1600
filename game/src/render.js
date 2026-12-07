// render.js — one job: draw everything the judge and the player see.
// The pitch and its markings, the crowd, the players, the ball, the
// scoreboard and clock, and every screen: title, goal, pause, full time.

import { VIEW, PITCH, GOAL, TEAMS, PLAYER, CONTROLS_TEXT, TITLE } from './config.js';

// Button geometry for the title screen; main.js uses the same rects to
// answer clicks, so the picture and the hit-boxes can never drift apart.
export const TITLE_BUTTONS = {
  difficulties: [
    { key: 'friendly', label: 'FRIENDLY', x: 370, y: 428, w: 170, h: 52 },
    { key: 'cup', label: 'CUP FINAL', x: 555, y: 428, w: 170, h: 52 },
    { key: 'legend', label: 'LEGEND', x: 740, y: 428, w: 170, h: 52 },
  ],
  start: { x: 480, y: 500, w: 320, h: 64 },
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Mown stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2b9e4b' : '#248a41';
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes, spots and arcs, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const edge = left ? PITCH.x : PITCH.x + PITCH.w;
    const dir = left ? 1 : -1;
    const cy = PITCH.y + PITCH.h / 2;
    ctx.strokeRect(left ? edge : edge - 168, cy - 158, 168, 316);
    ctx.strokeRect(left ? edge : edge - 72, cy - 92, 72, 184);
    ctx.beginPath();
    ctx.arc(edge + dir * 118, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // The D: arc outside the box around the penalty spot.
    ctx.beginPath();
    ctx.arc(edge + dir * 118, cy, 92, left ? -Math.PI / 3.1 : Math.PI - Math.PI / 3.1, left ? Math.PI / 3.1 : Math.PI + Math.PI / 3.1);
    ctx.stroke();
    // Corner arcs.
    for (const cy2 of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(edge, cy2, 18, left ? 0 : Math.PI / 2, left ? Math.PI / 2 : Math.PI);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.h / 2;
  const top = cy - GOAL.mouth / 2;
  for (const side of [0, 1]) {
    const left = side === 0;
    const x0 = left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0, top, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let gx = x0 + 6; gx < x0 + GOAL.depth; gx += 8) {
      ctx.beginPath(); ctx.moveTo(gx, top); ctx.lineTo(gx, top + GOAL.mouth); ctx.stroke();
    }
    for (let gy = top + 8; gy < top + GOAL.mouth; gy += 10) {
      ctx.beginPath(); ctx.moveTo(x0, gy); ctx.lineTo(x0 + GOAL.depth, gy); ctx.stroke();
    }
    // Frame: posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, top); ctx.lineTo(x0, top + GOAL.mouth);
    ctx.moveTo(left ? PITCH.x : PITCH.x + PITCH.w, top);
    ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.w, top + GOAL.mouth);
    ctx.beginPath();
    ctx.moveTo(x0, top); ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.w, top);
    ctx.moveTo(x0, top + GOAL.mouth); ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.w, top + GOAL.mouth);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, isControlled) {
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Kick flash: a ring that blooms the instant a foot meets the ball.
  if (p.kickFlash > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + (0.25 - p.kickFlash) * 90, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Controlled player: a gold ring and a name tag, so the eye finds them.
  if (isControlled) {
    ctx.strokeStyle = '#ffd75e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = 'bold 13px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd75e';
    ctx.fillText(p.name.toUpperCase(), p.x, p.y - PLAYER.radius - 12);
  }
  const team = TEAMS[p.team];
  ctx.fillStyle = team.kit;
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Facing tick: the direction this player is running.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.facing * (PLAYER.radius + 5), p.y);
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = '#101010';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  ctx.textBaseline = 'alphabetic';
  // Tired legs: a pale ring when stamina is gone.
  if (p.tired) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawScoreboard(ctx, match) {
  const w = 660;
  const x = (VIEW.width - w) / 2;
  const y = 12;
  ctx.save();
  ctx.fillStyle = 'rgba(6,24,12,0.88)';
  roundRect(ctx, x, y, w, 62, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Home side.
  ctx.fillStyle = TEAMS.home.kit;
  roundRect(ctx, x + 10, y + 10, 26, 42, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER COAST', x + 46, y + 32);
  // Away side.
  ctx.fillStyle = TEAMS.away.kit;
  roundRect(ctx, x + w - 36, y + 10, 26, 42, 4);
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.fillText('HARBOUR LIGHTS', x + w - 46, y + 32);
  // Score and clock in the middle.
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px Verdana, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${match.score.home}  —  ${match.score.away}`, x + w / 2, y + 24);
  ctx.font = 'bold 14px Verdana, sans-serif';
  ctx.fillStyle = '#ffd75e';
  ctx.fillText(`${match.clockText()}  ·  ${match.soccerMinute()}'`, x + w / 2, y + 50);
  ctx.restore();
}

function drawStaminaBar(ctx, match) {
  if (!match.controlled || match.state === 'title') return;
  const p = match.controlled;
  const x = 96;
  const y = 664;
  const w = 240;
  ctx.save();
  ctx.fillStyle = 'rgba(6,24,12,0.85)';
  roundRect(ctx, x - 10, y - 8, w + 20, 44, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`STAMINA — ${p.name.toUpperCase()}`, x, y + 6);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  roundRect(ctx, x, y + 14, w, 10, 5);
  ctx.fill();
  const frac = p.stamina / 100;
  ctx.fillStyle = frac > 0.4 ? '#7ee787' : frac > 0.18 ? '#ffd75e' : '#ff6b5e';
  if (frac > 0) {
    roundRect(ctx, x, y + 14, Math.max(10, w * frac), 10, 5);
    ctx.fill();
  }
  if (p.tired) {
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 12px Verdana, sans-serif';
    ctx.fillText('WINDED — REST A MOMENT', x + w + 16, y + 23);
  }
  ctx.restore();
}

function drawHint(ctx, match) {
  if (match.state === 'title') return;
  ctx.save();
  ctx.font = '12px Verdana, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('X pass · SPACE shoot · SHIFT sprint · click a teammate to pass', VIEW.width - 96, 688);
  ctx.restore();
}

function drawMessage(ctx, match) {
  if (match.messageTimer <= 0 || !match.message) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, match.messageTimer);
  ctx.font = 'bold 22px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 8;
  ctx.fillText(match.message, VIEW.width / 2, 96);
  ctx.restore();
}

function drawTitle(ctx, match) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,20,10,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 64px Verdana, sans-serif';
  ctx.fillText(TITLE, VIEW.width / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Verdana, sans-serif';
  ctx.fillText('EMBER COAST  vs  HARBOUR LIGHTS', VIEW.width / 2, 196);
  ctx.fillStyle = '#cfe8d4';
  ctx.font = '16px Verdana, sans-serif';
  ctx.fillText('One match, 2:30 on the clock. Shape the move, pick the pass,', VIEW.width / 2, 232);
  ctx.fillText('and make the crowd leap when the ball crosses the line.', VIEW.width / 2, 256);
  // Difficulty buttons.
  for (const b of TITLE_BUTTONS.difficulties) {
    const selected = match.difficultyKey === b.key;
    ctx.fillStyle = selected ? '#ffd75e' : 'rgba(255,255,255,0.12)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 9);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd75e' : 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = selected ? '#1c1c1c' : '#ffffff';
    ctx.font = 'bold 17px Verdana, sans-serif';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 6);
  }
  // Start button.
  const s = TITLE_BUTTONS.start;
  ctx.fillStyle = '#ffb400';
  roundRect(ctx, s.x, s.y, s.w, s.h, 12);
  ctx.fill();
  ctx.fillStyle = '#1c1c1c';
  ctx.font = 'bold 26px Verdana, sans-serif';
  ctx.fillText('▶  KICK OFF', s.x + s.w / 2, s.y + s.h / 2 + 9);
  // Controls.
  ctx.fillStyle = '#e8f5ec';
  ctx.font = '14px Verdana, sans-serif';
  CONTROLS_TEXT.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, 606 + i * 20);
  });
  ctx.restore();
}

function drawGoalBanner(ctx, match) {
  const g = match.lastGoal;
  if (!g) return;
  const pulse = 1 + 0.06 * Math.sin((3.0 - match.goalTimer) * 9);
  ctx.save();
  ctx.translate(VIEW.width / 2, 300);
  ctx.scale(pulse, pulse);
  ctx.textAlign = 'center';
  ctx.fillStyle = TEAMS[g.team].kit;
  ctx.font = 'bold 84px Verdana, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 16;
  ctx.fillText('GOAL!', 0, 0);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Verdana, sans-serif';
  ctx.fillText(`${g.name.toUpperCase()} SCORES FOR ${TEAMS[g.team].name}  ·  ${g.minute}'`, 0, 44);
  ctx.font = 'bold 30px Verdana, sans-serif';
  ctx.fillStyle = '#ffd75e';
  ctx.fillText(`${TEAMS.home.short} ${match.score.home} — ${match.score.away} ${TEAMS.away.short}`, 0, 88);
  ctx.restore();
}

function drawFullTime(ctx, match) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,20,10,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 56px Verdana, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px Verdana, sans-serif';
  ctx.fillText(`EMBER COAST ${match.score.home} — ${match.score.away} HARBOUR LIGHTS`, VIEW.width / 2, 258);
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 24px Verdana, sans-serif';
  ctx.fillText(match.resultText(), VIEW.width / 2, 310);
  ctx.fillStyle = '#e8f5ec';
  ctx.font = '16px Verdana, sans-serif';
  if (match.scorers.length === 0) {
    ctx.fillText('No goals — a goalless draw under the lanterns.', VIEW.width / 2, 352);
  } else {
    ctx.fillText('Goals:', VIEW.width / 2, 352);
    match.scorers.forEach((s, i) => {
      ctx.fillText(`${s.minute}'  ${s.name}  (${TEAMS[s.team].name})`, VIEW.width / 2, 382 + i * 26);
    });
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Verdana, sans-serif';
  ctx.fillText('Press R or click to play again', VIEW.width / 2, 560);
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,20,10,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px Verdana, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, 340);
  ctx.font = '18px Verdana, sans-serif';
  ctx.fillText('Press P to resume', VIEW.width / 2, 384);
  ctx.restore();
}

export function drawGame(ctx, match) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#0a1f14';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  match.crowd.draw(ctx);
  drawPitch(ctx);
  drawGoals(ctx);
  // Run-to marker for the controlled player.
  if (match.controlled && match.controlled.targetX !== null && match.state === 'playing') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,215,94,0.9)';
    ctx.lineWidth = 2;
    const mx = match.controlled.targetX;
    const my = match.controlled.targetY;
    ctx.beginPath();
    ctx.arc(mx, my, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mx - 13, my); ctx.lineTo(mx + 13, my);
    ctx.moveTo(mx, my - 13); ctx.lineTo(mx, my + 13);
    ctx.stroke();
    ctx.restore();
  }
  for (const p of match.allPlayers) drawPlayer(ctx, p, p === match.controlled && match.state === 'playing');
  match.ball.draw(ctx);
  // Confetti falls over everything.
  for (const pt of match.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, pt.size, pt.size * 0.7);
    ctx.restore();
  }
  drawScoreboard(ctx, match);
  drawStaminaBar(ctx, match);
  drawHint(ctx, match);
  drawMessage(ctx, match);
  if (match.state === 'title') drawTitle(ctx, match);
  if (match.state === 'goal') drawGoalBanner(ctx, match);
  if (match.state === 'paused') drawPaused(ctx);
  if (match.state === 'fulltime') drawFullTime(ctx, match);
}
