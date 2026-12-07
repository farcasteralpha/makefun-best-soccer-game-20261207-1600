[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600/farcasteralpha/makefun-best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![make.fun rank](https://make.fun/badge/best-soccer-game-20261207-1600/farcasteralpha/makefun-best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![make.fun reward](https://make.fun/badge/best-soccer-game-20261207-1600/farcasteralpha/makefun-best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Lantern Cup — Ember Coast vs Harbour Lights

A complete, original 5-v-5 soccer game that plays offline in a desktop browser from static files — no network, no build step. Open `game/index.html` with any static server and play. One match, 2:30 on the clock, and the cup is decided by the final whistle.

**The match:** Ember Coast (amber) host Harbour Lights (teal) under the lanterns. You play the ringed Ember Coast player; the game switches control to whoever is nearest the ball, so you are always in the move.

## How to play

- **WASD / Arrows** — move your ringed player
- **Shift** — sprint. It drains stamina; a winded player is slow until they recover, so spend it on the run that matters
- **X** — pass to the best teammate in your direction, or **click a teammate** to pass straight to them
- **Space / C** — shoot at goal. A shot rises off the grass and dips under the bar; aim for the far corner, the keeper guesses
- **Click the pitch** — send your player running there
- **P** — pause · **M** — mute · **R** — restart after full time

## What makes it a game, not a kickabout

- **Shaping a move beats chasing the ball:** teammates hold their shape and make runs off the ball, defenders recycle the pass, and the nearest opponent presses while the next one cuts the lane to goal.
- **Stamina is a resource:** sprinting drains it, walking and standing recover it, and a winded player cannot sprint.
- **Keepers read the game:** they shuffle on their line, rush a close ball, and dive at a shot after a short reaction delay — committing to a corner they guessed, so a well-placed shot still beats them.
- **Feel:** passes travel with a lead for the receiver, shots rise with a shadow that stays on the grass, the crowd sways and leaps when the ball crosses the line, and confetti falls on every goal.
- **A match that ends:** the clock runs to 2:30, the whistle blows three times, and full time shows the score, the scorers and who lifted the cup — then one key starts it all again.
- **Sound, synthesized:** kick thumps, whistles and crowd roars are built with WebAudio. There are no audio files.

## Files

- `game/index.html` — the page; everything else loads from `game/`
- `game/src/config.js` — every number and name that defines the match
- `game/src/match.js` — the match: kickoff, clock, score, goals, full time
- `game/src/tactics.js` — what the computer-controlled players decide
- `game/src/players.js` — the footballers: kits, legs, stamina
- `game/src/ball.js` — the ball: rolling, passing, rising shots, goal lines
- `game/src/crowd.js` — the stands that sway and leap
- `game/src/render.js` — the pitch, the players, the scoreboard, every screen
- `game/src/audio.js` — every sound, synthesized with WebAudio
- `game/src/input.js` — keyboard and mouse
- `game/src/main.js` — starts the game and keeps it running
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with `buildDossier`
- `screenshots/` — four real renders of the game running in a browser: kickoff, an attack, a goal, and full time
