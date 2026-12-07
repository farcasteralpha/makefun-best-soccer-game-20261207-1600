// config.js — one job: every number and name that defines Lantern Cup.
// Nothing here moves, draws or decides; it only describes the match.

export const VIEW = { width: 1280, height: 720 };

// The pitch sits inside the crowd stands; the scoreboard lives above it.
export const PITCH = { x: 96, y: 104, w: 1088, h: 512 };
export const GOAL = { mouth: 132, depth: 30, barHeight: 46 };
export const MATCH_SECONDS = 150;
export const TITLE = 'LANTERN CUP';

export const TEAMS = {
  home: {
    key: 'home',
    name: 'EMBER COAST',
    short: 'EMB',
    kit: '#ffb400',
    trim: '#7a2d00',
    socks: '#ffb400',
    attackX: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'HARBOUR LIGHTS',
    short: 'HAR',
    kit: '#19b8c9',
    trim: '#062a44',
    socks: '#19b8c9',
    attackX: -1, // attacks the left-hand goal
  },
};

// Formation slots as fractions of the pitch (x along the attack, y across).
// Each side fields a keeper plus two defenders and two forwards: 5 v 5.
export const FORMATION = [
  { role: 'keeper', x: 0.06, y: 0.5 },
  { role: 'defender', x: 0.3, y: 0.28 },
  { role: 'defender', x: 0.3, y: 0.72 },
  { role: 'forward', x: 0.72, y: 0.32 },
  { role: 'forward', x: 0.72, y: 0.68 },
];

export const PLAYER = {
  radius: 15,
  baseSpeed: 178,
  sprintSpeed: 258,
  tiredSpeed: 132,
  accel: 1500,
  staminaMax: 100,
  sprintDrain: 26,
  regenWalk: 13,
  regenIdle: 22,
  sprintFloor: 18, // below this stamina a player cannot sprint
  tackleRange: 34,
  interceptRange: 40,
};

export const BALL = {
  radius: 9,
  friction: 0.55, // exponential damping per second on the ground
  maxRoll: 640,
  passSpeed: 520,
  shotSpeed: 780,
  shotRise: 150, // upward speed of a shot: enough to lift it off the grass
  // and over a sliding tackle, but low enough that a shot from range
  // still dips under the bar (at 780 px/s a rise of 150 lands the ball
  // under the 46 px bar from anywhere inside shooting range)
  gravity: 520,
  controlRadius: 26,
};

export const AI = {
  pressDistance: 210, // an opponent this close to the carrier starts pressing
  shootDistance: 260, // inside this range an AI forward tries a shot
  passCooldown: 0.9,
  thinkEvery: 0.12, // seconds between AI decisions
  keeperRush: 150, // keeper leaves the line when the ball is this close
};

export const DIFFICULTY = {
  friendly: { label: 'FRIENDLY', aiSpeed: 0.82, aiError: 46, press: 0.7 },
  cup: { label: 'CUP FINAL', aiSpeed: 0.95, aiError: 30, press: 1.0 },
  legend: { label: 'LEGEND', aiSpeed: 1.08, aiError: 16, press: 1.25 },
};

export const CONTROLS_TEXT = [
  'WASD / ARROWS — move your ringed player',
  'SHIFT — sprint (drains stamina, rest to recover)',
  'X — pass to the best teammate in your direction',
  'SPACE / C — shoot at goal (the ball rises)',
  'CLICK a teammate — pass to them · CLICK the pitch — run there',
  'P — pause · M — mute · R — restart after full time',
];

export function pitchCenter() {
  return { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
}

export function goalMouth(teamKey) {
  // The goal a team attacks: its mouth centre and the line x.
  const y = PITCH.y + PITCH.h / 2;
  if (teamKey === 'home') return { x: PITCH.x + PITCH.w, y, dir: 1 };
  return { x: PITCH.x, y, dir: -1 };
}

export function ownGoalLine(teamKey) {
  const y = PITCH.y + PITCH.h / 2;
  if (teamKey === 'home') return { x: PITCH.x, y, dir: -1 };
  return { x: PITCH.x + PITCH.w, y, dir: 1 };
}
