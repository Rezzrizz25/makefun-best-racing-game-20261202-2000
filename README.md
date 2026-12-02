# Ember Rush — Cinder Circuit

[![Make the best racing game](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/Rezzrizz25/makefun-best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/Rezzrizz25/makefun-best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A complete, original top-down racing game that plays offline in a desktop
browser. No libraries, no network requests, no downloads — the whole game is
in `game/`, and every sound is synthesised live with WebAudio.

**Play it:** serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8080) and click to race.

## The game

You are **Ember**, the orange single-seater, on the **Cinder Circuit** — a
loop you can recognise from one screenshot: a long main straight, a fast right
sweeper, a tight left hairpin, an S-curve and a double-apex right, guarded by
tyre stacks and red-white curbs. Three rivals — **Vex** (blue), **Mira**
(green) and **Kodo** (purple) — race the same line, brake for the same corners,
and rubber-band just enough that the field stays close for a whole race.

- **3 races × 3 laps.** Win a race, take the points; the field gets faster
  every race.
- **Score** at the top, **lap** and **race** counters beside it, your
  **position** (P1/4 … P4/4) and **repairs** (lives) in the corner, a big
  **speed readout** in km/h with a speed bar, and a live **minimap**.
- **The finish line means something:** the chequered line ends every lap and
  decides the race. Cross it first after 3 laps and the race is yours.
- **Feel:** brake late into the hairpin, hold **Space** to drift through it
  on smoking tyres, scrape the wall and you lose a repair kit — run out and
  the run ends.
- **Controls:** keyboard (↑↓←→ or WASD, Space to drift, M mute, P pause) and
  mouse (on-screen GAS / BRAKE / ◀ / ▶ pedals, click to start and restart).

## Files

- `game/index.html` — the page; `game/src/` — one file per job:
  `config.js` (tunables), `track.js` (the circuit), `car.js` (physics),
  `ai.js` (rival drivers), `audio.js` (synthesised sound), `input.js`
  (keyboard + mouse), `render.js` (world, cars, HUD), `main.js` (loop,
  states, scoring, screenshot poses).
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`.
- `screenshots/` — 4 real renders of the game's own code (title, mid-race,
  drift, game over), taken in headless Chrome via `shots.json`.
- `vendor/makefun-game.ts` — the kit's library, unchanged.

## License

MIT — see [LICENSE](LICENSE).

---

Built for the [make.fun](https://make.fun/r/v4m1pbv2) bounty
[Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000).
