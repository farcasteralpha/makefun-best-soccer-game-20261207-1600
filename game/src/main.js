// main.js — one job: start the game and keep it running. It wires the
// canvas, the input, the match and the renderer together, owns the frame
// loop, answers clicks on the title screen, and exposes a small debug
// handle (window.__game) so the game can be play-tested from a console.

import { VIEW, DIFFICULTY } from './config.js';
import { Input } from './input.js';
import { Match } from './match.js';
import { drawGame, TITLE_BUTTONS } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const match = new Match();

const params = new URLSearchParams(window.location.search);
const demoMode = params.get('demo') === '1';
const startDiff = params.get('diff') || 'cup';

// Scale the canvas crisply on high-density screens without changing the
// 1280x720 game coordinates the screenshots are taken at.
function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== VIEW.width * dpr || canvas.height !== VIEW.height * dpr) {
    canvas.width = VIEW.width * dpr;
    canvas.height = VIEW.height * dpr;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function pointInRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function handleTitleClick(x, y) {
  for (const b of TITLE_BUTTONS.difficulties) {
    if (pointInRect(x, y, b)) {
      match.difficultyKey = b.key;
      match.difficulty = DIFFICULTY[b.key];
      match.sounds.ensure();
      match.sounds.click();
      return true;
    }
  }
  if (pointInRect(x, y, TITLE_BUTTONS.start)) {
    match.startMatch(match.difficultyKey, demoMode);
    return true;
  }
  return false;
}

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.033, Math.max(0.0001, (now - last) / 1000));
  last = now;
  fitCanvas();

  if (input.anyGesture) match.sounds.ensure();

  // Global keys.
  if (input.pressed('m')) {
    const muted = match.sounds.toggleMute();
    match.message = muted ? 'SOUND OFF' : 'SOUND ON';
    match.messageTimer = 1.2;
  }
  if (input.pressed('p') && (match.state === 'playing' || match.state === 'paused')) {
    match.togglePause();
  }
  if (input.pressed('Enter') && match.state === 'title') {
    match.startMatch(match.difficultyKey, demoMode);
  }
  if (input.pressed('r') && match.state === 'fulltime') {
    match.restart();
  }

  // Clicks: title buttons first, then the match itself.
  for (const click of input.takeClicks()) {
    if (match.state === 'title') {
      handleTitleClick(click.x, click.y);
    } else if (match.state === 'fulltime') {
      match.restart();
    } else if (match.state === 'playing') {
      match.handleClick(click.x, click.y);
    }
  }

  match.update(dt, input);
  drawGame(ctx, match);
  input.endFrame();
  requestAnimationFrame(frame);
}

// Demo mode starts the match on its own so the game can be watched and
// screenshotted without a player: an attract mode, not a different game.
if (demoMode) {
  match.startMatch(startDiff, true);
}

requestAnimationFrame(frame);

// Play-test handle: real game state and real code paths, for driving the
// game from a headless browser (start, force a goal through the line,
// jump the clock). Nothing here changes how the game plays for a human.
window.__game = {
  match,
  start(difficulty) { match.startMatch(difficulty || 'cup', demoMode); },
  state() {
    return {
      state: match.state,
      clock: match.clock,
      score: { ...match.score },
      carrier: match.carrier ? `${match.carrier.team}:${match.carrier.name}` : null,
      controlled: match.controlled ? match.controlled.name : null,
      ball: { x: Math.round(match.ball.x), y: Math.round(match.ball.y), z: Math.round(match.ball.z) },
      scorers: match.scorers.map((s) => `${s.minute}' ${s.name} (${s.team})`),
      events: match.events.slice(-12),
    };
  },
  // Put the ball over the line the honest way: place it just inside the
  // goal mouth, moving in, and let the match's own goal check fire.
  scoreGoal(team) {
    const mouth = team === 'home'
      ? { x: 96 + 1088, y: 104 + 256 }
      : { x: 96, y: 104 + 256 };
    match.ball.reset(mouth.x, mouth.y);
    match.ball.vx = team === 'home' ? 260 : -260;
    match.ball.vz = 0;
    match.ball.lastTouch = team;
    match.carrier = null;
  },
  skipTo(seconds) { match.clock = seconds; },
  setScore(home, away) { match.score.home = home; match.score.away = away; },
};
