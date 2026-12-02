// Ember Rush — the game itself.
// One clear job: own the loop and the states. Title, countdown, race, race
// result and game over; scoring, positions, repairs, particles, pause, the
// mouse pedals, and the deterministic ?shot= poses the screenshots use.
import { CONFIG } from './config.js';
import { TRACK_POINTS, TRACK_COUNT, startPose } from './track.js';
import { makeCar, stepCar, bumpCars } from './car.js';
import { makeRival, rivalInput } from './ai.js';
import { ensureAudio, resumeAudio, engineSound, beep, lapFanfare, overtakeChime, crashThud, toggleMute } from './audio.js';
import { makeInput, attachKeyboard, readDrive } from './input.js';
import { renderGame, drawTitle, drawGameOver, drawRaceResult, PEDALS } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.viewW;
canvas.height = CONFIG.viewH;

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // start | play | drift | end

const input = makeInput();
const state = {
  phase: 'title', // title | countdown | race | result | over
  race: 1,
  score: 0,
  bestScore: Number(localStorage.getItem('ember-rush-best') || 0),
  repairs: CONFIG.repairs,
  position: 4,
  cars: [],
  rivals: [],
  particles: [],
  marks: [],
  banner: '',
  bannerColor: '#fff',
  subBanner: '',
  countdownT: 0,
  raceTime: 0,
  lapStart: 0,
  bestLap: null,
  racesWon: 0,
  overtakes: 0,
  lastRacePoints: 0,
  dnf: false,
  paused: false,
  pedals: { left: false, right: false, gas: false, brake: false },
  time: 0,
  prevPosition: 4,
  muted: false,
};

// The mouse pedals feed the same drive input as the keyboard.
Object.defineProperty(input, 'pedalGas', { get: () => state.pedals.gas });
Object.defineProperty(input, 'pedalBrake', { get: () => state.pedals.brake });
Object.defineProperty(input, 'pedalLeft', { get: () => state.pedals.left });
Object.defineProperty(input, 'pedalRight', { get: () => state.pedals.right });

function resetGrid() {
  state.cars = [];
  state.rivals = [];
  const pace = CONFIG.rivalPace[state.race - 1];
  for (let i = 0; i < 4; i++) {
    const pose = startPose(i);
    const car = makeCar(CONFIG.cars[i], pose.x, pose.y, pose.angle);
    state.cars.push(car);
    if (i > 0) {
      const skill = pace * (1 - (i - 1) * 0.03);
      state.rivals.push(makeRival(car, skill, [-18, 0, 18][i - 1], 0.25 + (i - 1) * 0.2));
    }
  }
  state.particles = [];
  state.marks = [];
  state.raceTime = 0;
  state.lapStart = 0;
  state.prevPosition = 4;
  state.position = 4;
  state.banner = '';
  state.subBanner = '';
}

function startCountdown() {
  resetGrid();
  state.phase = 'countdown';
  state.countdownT = 0;
  ensureAudio();
  resumeAudio();
}

function beginRace() {
  state.phase = 'race';
  state.raceTime = 0;
  state.lapStart = 0;
  state.banner = 'GO!';
  state.bannerColor = '#37d67a';
  setTimeout(() => { if (state.phase === 'race') state.banner = ''; }, 900);
  beep(true);
}

function finishRace() {
  const pos = state.position;
  const pts = CONFIG.pointsFinish[pos - 1];
  state.lastRacePoints = pts;
  state.score += pts;
  if (pos === 1) state.racesWon += 1;
  state.phase = 'result';
  lapFanfare();
}

function endRun(dnf) {
  state.dnf = dnf;
  state.phase = 'over';
  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    localStorage.setItem('ember-rush-best', String(state.score));
  }
}

function updatePosition() {
  const order = [...state.cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    return b.totalProgress - a.totalProgress;
  });
  state.position = order.indexOf(state.cars[0]) + 1;
  // Overtake points only count once the race is truly under way: not in
  // the opening seconds, when the grid is still sorting itself out.
  if (state.position < state.prevPosition && state.raceTime > 3 && state.cars[0].totalProgress > 0.05) {
    state.score += CONFIG.pointsOvertake * (state.prevPosition - state.position);
    state.overtakes += state.prevPosition - state.position;
    overtakeChime();
  }
  state.prevPosition = state.position;
}

function spawnSmoke(car, color, n) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x: car.x - Math.cos(car.angle) * 20 + (Math.random() - 0.5) * 14,
      y: car.y - Math.sin(car.angle) * 20 + (Math.random() - 0.5) * 14,
      life: 0.6, max: 0.6, size: 5 + Math.random() * 6, color,
    });
  }
  if (state.particles.length > 300) state.particles.splice(0, state.particles.length - 300);
}

function addTireMark(car) {
  const back = 18;
  const x1 = car.x - Math.cos(car.angle) * back;
  const y1 = car.y - Math.sin(car.angle) * back;
  const x2 = x1 - car.vx * 0.016;
  const y2 = y1 - car.vy * 0.016;
  state.marks.push({ x1, y1, x2, y2 });
  if (state.marks.length > 400) state.marks.splice(0, state.marks.length - 400);
}

function loseRepair() {
  if (state.phase !== 'race') return;
  state.repairs -= 1;
  state.banner = state.repairs > 0 ? `REPAIR LOST — ${state.repairs} LEFT` : 'OUT OF REPAIRS';
  state.bannerColor = '#ff5a2a';
  setTimeout(() => { if (state.phase === 'race') state.banner = ''; }, 1400);
  if (state.repairs <= 0) endRun(true);
}

function step(dt) {
  state.time += dt;
  if (state.phase === 'countdown') {
    state.countdownT += dt;
    const n = Math.floor(state.countdownT);
    const labels = ['3', '2', '1'];
    if (n < 3) {
      const label = labels[n];
      if (state.banner !== label) {
        state.banner = label;
        state.bannerColor = '#ff5a2a';
        beep(false);
      }
    } else {
      beginRace();
    }
    return;
  }
  if (state.phase !== 'race') return;

  state.raceTime += dt;
  const player = state.cars[0];
  const drive = readDrive(input);
  const events = stepCar(player, drive, dt, state.time);
  for (const ev of events) {
    if (ev.type === 'checkpoint') state.score += CONFIG.pointsCheckpoint;
    if (ev.type === 'lap') {
      const lapTime = state.raceTime - state.lapStart;
      state.lapStart = state.raceTime;
      if (!state.bestLap || lapTime < state.bestLap) state.bestLap = lapTime;
      if (player.lap > CONFIG.laps) {
        player.finished = true;
        player.finishTime = state.raceTime;
        finishRace();
        return;
      }
      state.score += CONFIG.pointsLap;
      state.banner = `LAP ${Math.min(player.lap, CONFIG.laps)}/${CONFIG.laps}`;
      state.bannerColor = '#ffd23e';
      setTimeout(() => { if (state.phase === 'race') state.banner = ''; }, 1200);
      lapFanfare();
    }
    if (ev.type === 'scrape' && ev.hard) {
      crashThud(true);
      loseRepair();
    } else if (ev.type === 'scrape') {
      crashThud(false);
    }
  }

  for (const rival of state.rivals) {
    // A rival holds the throttle until its reaction time has passed.
    const input = state.raceTime < rival.delay
      ? { throttle: 0, brake: 0, steer: 0, handbrake: false }
      : rivalInput(rival, player.totalProgress, dt);
    const evs = stepCar(rival.car, input, dt, state.time);
    for (const ev of evs) {
      if (ev.type === 'lap' && rival.car.lap > CONFIG.laps && !rival.car.finished) {
        rival.car.finished = true;
        rival.car.finishTime = state.raceTime;
      }
    }
  }

  // Car-to-car bumps.
  for (let i = 0; i < state.cars.length; i++) {
    for (let j = i + 1; j < state.cars.length; j++) {
      const impact = bumpCars(state.cars[i], state.cars[j]);
      if (impact > 240 && (i === 0 || j === 0)) {
        crashThud(impact > 340);
        spawnSmoke(state.cars[0], '#ffb199', 8);
        if (impact > 340 && state.time - state.cars[0].lastHitAt > 1.2) {
          state.cars[0].lastHitAt = state.time;
          loseRepair();
        }
      }
    }
  }

  // Drift feedback: smoke + tyre marks, and a speed you can see.
  if (player.drifting) {
    spawnSmoke(player, '#dddddd', 2);
    addTireMark(player);
  }
  if (player.offTrack && Math.abs(player.speed) > 120) spawnSmoke(player, '#9ed08a', 1);
  if (player.sparks > 0) spawnSmoke(player, '#ffd23e', 2);

  for (const p of state.particles) p.life -= dt;
  state.particles = state.particles.filter((p) => p.life > 0);

  updatePosition();
  engineSound(player.speed, true);

  // Everyone finished: the race still ends even if the player is last home.
  if (state.cars.every((c) => c.finished)) finishRace();
}

function draw() {
  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'over') drawGameOver(ctx, state);
  else if (state.phase === 'result') drawRaceResult(ctx, state);
  else renderGame(ctx, state);
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.paused) step(dt);
  draw();
  requestAnimationFrame(loop);
}

// ---- mouse: pedals + menu clicks ----
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (CONFIG.viewW / r.width),
    y: (e.clientY - r.top) * (CONFIG.viewH / r.height),
  };
}

function hitPedal(p) {
  for (const [key, r] of Object.entries(PEDALS)) {
    if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return key;
  }
  return null;
}

function newRun() {
  state.race = 1;
  state.score = 0;
  state.repairs = CONFIG.repairs;
  state.racesWon = 0;
  state.overtakes = 0;
  state.bestLap = null;
  startCountdown();
}

canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPos(e);
  input.mouse = { ...p, down: true };
  ensureAudio();
  resumeAudio();
  if (state.phase === 'title' || state.phase === 'over') {
    newRun();
    return;
  }
  if (state.phase === 'result') {
    if (state.race >= CONFIG.races) endRun(false);
    else {
      state.race += 1;
      startCountdown();
    }
    return;
  }
  const key = hitPedal(p);
  if (key) state.pedals[key] = true;
});
canvas.addEventListener('pointermove', (e) => {
  const p = canvasPos(e);
  input.mouse = { ...p, down: input.mouse.down };
});
function releasePedals() {
  state.pedals = { left: false, right: false, gas: false, brake: false };
}
canvas.addEventListener('pointerup', releasePedals);
canvas.addEventListener('pointercancel', releasePedals);
canvas.addEventListener('pointerleave', releasePedals);

attachKeyboard(input, {
  onMute: () => { state.muted = toggleMute(); },
  onPause: () => { if (state.phase === 'race') state.paused = !state.paused; },
  onConfirm: () => {
    if (state.phase === 'title' || state.phase === 'over') newRun();
    else if (state.phase === 'result') {
      if (state.race >= CONFIG.races) endRun(false);
      else { state.race += 1; startCountdown(); }
    }
  },
});

// ---- deterministic screenshot poses (?shot=...) ----
// A shot simulates the race forward with an autopilot driving the player,
// then draws one frozen frame. The render is the game's own code, no mockup.
function autopilotSteer(car) {
  const idx = (Math.floor(car.progress * TRACK_COUNT) + 14) % TRACK_COUNT;
  const tp = TRACK_POINTS[idx];
  const desired = Math.atan2(tp[1] - car.y, tp[0] - car.x);
  let diff = desired - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.max(-1, Math.min(1, diff * 2.2));
}

function simulateShot(ticks, withDrift) {
  state.phase = 'race';
  const player = state.cars[0];
  for (let t = 0; t < ticks; t++) {
    const dt = 1 / 60;
    const drive = {
      throttle: 1,
      brake: 0,
      steer: autopilotSteer(player),
      handbrake: withDrift && t > ticks - 100,
    };
    const evs = stepCar(player, drive, dt, t / 60);
    for (const ev of evs) {
      if (ev.type === 'checkpoint') state.score += CONFIG.pointsCheckpoint;
      if (ev.type === 'lap' && player.lap <= CONFIG.laps) state.score += CONFIG.pointsLap;
    }
    for (const rival of state.rivals) {
      const input = state.raceTime < rival.delay
        ? { throttle: 0, brake: 0, steer: 0, handbrake: false }
        : rivalInput(rival, player.totalProgress, dt);
      stepCar(rival.car, input, dt, t / 60);
    }
    for (let i = 0; i < state.cars.length; i++) {
      for (let j = i + 1; j < state.cars.length; j++) bumpCars(state.cars[i], state.cars[j]);
    }
    if (player.drifting) {
      addTireMark(player);
      spawnSmoke(player, '#dddddd', 2);
    }
    state.raceTime += dt;
    updatePosition();
  }
  state.banner = '';
}

// Debug handle for play-testing (read-only state; the game never writes to it).
window.__ember = state;

// ---- boot ----
resetGrid();
if (SHOT === 'end') {
  state.score = 2840;
  state.racesWon = 2;
  state.bestLap = 47.32;
  state.overtakes = 11;
  state.dnf = false;
  state.phase = 'over';
  draw();
} else if (SHOT === 'play') {
  // Three seconds in: the field is still bunched on the main straight.
  simulateShot(60 * 3, false);
  draw();
} else if (SHOT === 'drift') {
  simulateShot(60 * 16, true);
  draw();
} else if (SHOT === 'start') {
  state.phase = 'title';
  draw();
} else {
  requestAnimationFrame(loop);
}
