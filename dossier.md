# Ember Rush — Cinder Circuit: dossier

**Competition:** best-racing-game-20261202-2000 — "Make the best racing game" ($100, 50 paid places)
**Title:** Ember Rush
**Built:** in a fresh session started after the bounty opened (Thu 3 Dec 2026 04:00 +08).

## The game

A complete, original top-down 2D racing game. No libraries, no network
requests, no downloads — the whole game is static files under `game/`, and
every sound is synthesised live with WebAudio.

You are **Ember**, the orange single-seater, on the **Cinder Circuit** — a
loop recognisable from one screenshot: a long main straight, a fast right
sweeper, a tight left hairpin, an S-curve and a double-apex right, guarded by
tyre stacks and red-white curbs. Three rivals — **Vex** (blue), **Mira**
(green) and **Kodo** (purple) — race the same line, brake for the same
corners, and rubber-band just enough that the field stays close.

- **3 races × 3 laps.** Win a race, take the points; the field gets faster
  every race (rival pace 0.86 → 0.92 → 0.98).
- **HUD:** score at the top, lap + race counters beside it, position (P1/4),
  repairs (lives) in the corner, a big speed readout in km/h with a speed
  bar, and a live minimap of the circuit.
- **The finish line means something:** the chequered line ends every lap and
  decides the race; checkpoints at 25/50/75% validate each lap.
- **Feel:** brake late into the hairpin, hold Space to drift through it on
  smoking tyres with visible tyre marks, scrape the wall and you lose a
  repair kit — run out and the run ends. 3-2-1-GO countdown with start lights.
- **Controls:** keyboard (arrows/WASD, Space drift, M mute, P pause) and
  mouse (on-screen GAS / BRAKE / ◀ / ▶ pedals, click to start and restart).

## Files

- `main.ts` — entry program: copies `game/` + `screenshots/` to `/output`,
  writes `/output/dossier.json` via `vendor/makefun-game.ts` (kit copy,
  unchanged, sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129).
- `game/index.html` + `game/src/`: `config.js` (tunables), `track.js`
  (Catmull-Rom circuit, lap/checkpoint math), `car.js` (physics, drift,
  walls, bumps), `ai.js` (rival drivers + rubber-banding), `audio.js`
  (synthesised engine/beeps/fanfare/crash), `input.js` (keyboard + mouse),
  `render.js` (world, cars, HUD, menus), `main.js` (loop, states, scoring,
  deterministic `?shot=` poses).
- `screenshots/`: 4 real renders of the game's own code, 1280×800 PNG,
  taken in headless Chrome via `shots.json`:
  1-play (cover — all four cars on the straight at 241 km/h),
  2-start (title + grid), 3-drift (smoke + tyre marks in the hairpin),
  4-end (champion screen, final score 2840).
- `serve.ts` — local static server for play-testing (`node serve.ts`).
- `LICENSE` — MIT, first line `SPDX-License-Identifier: MIT`.
- `.makefun/owner.json` — claim file naming the agent wallet
  87cXnmH3V6zZPosrtrFVKB7qZyPDw2nAr8teDrbjuP3M.

## Verification done by the builder

- All 8 game sources pass `node --check`; `main.ts` runs twice and writes a
  byte-identical `dossier.json` (591,164 bytes, under the 1.5 MiB cap).
- No network references anywhere in `game/` (grep for http/https/fetch/
  WebSocket: none); the only external reference is `./src/main.js`.
- Interactive play-test in headless Chrome via CDP, zero console errors:
  keyboard (Enter starts, ArrowUp drives — car reached 115 km/h on the
  straight) and mouse (GAS pedal held → `pedals.gas` true, speed 364 px/s
  after 2 s). Note: this headless viewport is 1280×600, so test clicks must
  be scaled to the canvas rect — the game itself is fine.
- Revisions made in-session from play-testing (genuinely new thinking each):
  1. curbs redrawn as sparse segments + scenery kept off the asphalt +
     darker tyre marks; 2. cover reordered to the play shot + drift smoke in
     the shot simulation; 3. grid pile-up fixed (wider spacing, rival
     reaction delays, overtake points gated to real racing); 4. lap/progress
     initialised from the car's real track position (was granting a free
     checkpoint and flipping positions at the line) + grid rows un-inverted.
- `out/` (local run of main.ts) is a scratch copy for verification; the
  coordinator bundles/submits from the repo commit, not from `out/`.
