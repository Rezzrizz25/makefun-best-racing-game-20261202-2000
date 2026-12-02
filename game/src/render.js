// Ember Rush — rendering.
// One clear job: draw everything. The world (grass, asphalt, curbs, the
// checkered line, grandstands, trees, tyre stacks), the cars, the particles,
// and the HUD that keeps score, lap, race, repairs and speed on screen.
import { CONFIG, speedKmh } from './config.js';
import { TRACK_POINTS, TRACK_COUNT, trackAngle, trackCurvature, nearestIndex } from './track.js';

// Pre-rendered scenery, seeded so it is the same every run. Nothing is
// placed near the asphalt: trees and stands stay off the racing line.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20261202);
const TREES = [];
const STANDS = [];
function clearOfTrack(x, y, margin) {
  return nearestIndex(x, y).dist > CONFIG.trackHalf + margin;
}
for (let i = 0; i < 90; i++) {
  const x = 80 + rand() * 2040;
  const y = 80 + rand() * 1340;
  if (clearOfTrack(x, y, 42)) TREES.push({ x, y, r: 10 + rand() * 14 });
}
for (let i = 0; i < 26; i++) {
  const x = 250 + rand() * 1700;
  const y = 200 + rand() * 1100;
  if (clearOfTrack(x, y, 70)) STANDS.push({ x, y, w: 60 + rand() * 60, h: 26 });
}

function trackPath(ctx, offset) {
  ctx.beginPath();
  for (let i = 0; i <= TRACK_COUNT; i++) {
    const p = TRACK_POINTS[i % TRACK_COUNT];
    const a = trackAngle(i % TRACK_COUNT);
    const nx = Math.cos(a + Math.PI / 2) * offset;
    const ny = Math.sin(a + Math.PI / 2) * offset;
    if (i === 0) ctx.moveTo(p[0] + nx, p[1] + ny);
    else ctx.lineTo(p[0] + nx, p[1] + ny);
  }
  ctx.closePath();
}

function drawWorld(ctx) {
  // Grass.
  ctx.fillStyle = '#3f7d3a';
  ctx.fillRect(-400, -400, 3000, 2300);
  // Mown stripes across the infield, for depth.
  ctx.fillStyle = '#387133';
  for (let y = -200; y < 1700; y += 120) ctx.fillRect(-400, y, 3000, 60);
  // Trees and stands sit outside the asphalt (drawn before the track).
  for (const t of TREES) {
    ctx.fillStyle = '#1e4d1a';
    ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2c6b24';
    ctx.beginPath(); ctx.arc(t.x - 3, t.y - 3, t.r * 0.7, 0, Math.PI * 2); ctx.fill();
  }
  for (const s of STANDS) {
    ctx.fillStyle = '#5b6068';
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(s.x, s.y, s.w, 6);
  }
  // Asphalt: wide dark band, then a slightly lighter road surface.
  ctx.lineJoin = 'round';
  trackPath(ctx, CONFIG.trackHalf + 12);
  ctx.fillStyle = '#8a8f96';
  ctx.fill();
  trackPath(ctx, CONFIG.trackHalf);
  ctx.fillStyle = '#3c3f45';
  ctx.fill();
  // Centre dashes.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  for (let i = 0; i <= TRACK_COUNT; i++) {
    const p = TRACK_POINTS[i % TRACK_COUNT];
    if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  // Red/white curbs, only where the track bends hardest: short segments
  // laid along the edge, alternating colour, so they read as curbing and
  // not as confetti scattered over the road.
  for (let i = 0; i < TRACK_COUNT; i += 6) {
    const c = Math.abs(trackCurvature(i));
    if (c < 0.0028) continue;
    const p = TRACK_POINTS[i];
    const a = trackAngle(i);
    const nx = Math.cos(a + Math.PI / 2);
    const ny = Math.sin(a + Math.PI / 2);
    const red = (Math.floor(i / 6) % 2) === 0;
    ctx.fillStyle = red ? '#d23b2e' : '#f2f2f2';
    for (const side of [1, -1]) {
      ctx.save();
      ctx.translate(p[0] + nx * (CONFIG.trackHalf - 3) * side, p[1] + ny * (CONFIG.trackHalf - 3) * side);
      ctx.rotate(a);
      ctx.fillRect(-13, -6, 26, 12);
      ctx.restore();
    }
  }
  // Start/finish: the checkered line that means something.
  drawStartLine(ctx);
  // Tyre stacks guarding the hairpin.
  for (const [x, y] of [[880, 300], [1020, 300], [860, 700], [1300, 560]]) {
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#444';
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
  }
}

function drawStartLine(ctx) {
  const p = TRACK_POINTS[0];
  const a = trackAngle(0);
  // Clip to the asphalt so the chequered band never spills onto the grass.
  ctx.save();
  trackPath(ctx, CONFIG.trackHalf);
  ctx.clip();
  ctx.translate(p[0], p[1]);
  ctx.rotate(a);
  const w = CONFIG.trackHalf;
  const cell = 12;
  for (let row = -1; row < 2; row++) {
    for (let col = 0; col < Math.floor((w * 2) / cell); col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#111' : '#fff';
      ctx.fillRect(row * cell, -w + col * cell, cell, cell);
    }
  }
  ctx.restore();
}

function drawCar(ctx, car) {
  const { body, trim, nose } = car.def;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: a long-nose single-seater silhouette, told apart by colour.
  ctx.fillStyle = body;
  roundRect(ctx, -24, -11, 48, 22, 7);
  ctx.fill();
  ctx.fillStyle = nose;
  ctx.beginPath();
  ctx.moveTo(24, 0); ctx.lineTo(12, -9); ctx.lineTo(12, 9); ctx.closePath();
  ctx.fill();
  // Cockpit + helmet.
  ctx.fillStyle = '#14181f';
  ctx.beginPath(); ctx.ellipse(-2, 0, 9, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = trim;
  ctx.beginPath(); ctx.arc(-2, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  // Rear wing.
  ctx.fillStyle = trim;
  ctx.fillRect(-26, -13, 5, 26);
  // Wheels.
  ctx.fillStyle = '#101010';
  for (const [wx, wy] of [[14, -12], [14, 12], [-14, -12], [-14, 12]]) {
    roundRect(ctx, wx - 5, wy - 4, 10, 8, 2);
    ctx.fill();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.life / p.max), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawTireMarks(ctx, marks) {
  ctx.strokeStyle = 'rgba(15,15,15,0.65)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const m of marks) {
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
}

export function renderGame(ctx, state) {
  const { viewW, viewH } = CONFIG;
  const player = state.cars[0];
  ctx.clearRect(0, 0, viewW, viewH);
  ctx.save();
  // Camera follows the player, with a shake after a hard hit.
  let cx = player.x - viewW / 2 + Math.cos(player.angle) * 60;
  let cy = player.y - viewH / 2 + Math.sin(player.angle) * 60;
  if (player.wobble > 0) {
    cx += (Math.random() - 0.5) * player.wobble;
    cy += (Math.random() - 0.5) * player.wobble;
  }
  ctx.translate(-cx, -cy);
  drawWorld(ctx);
  drawTireMarks(ctx, state.marks);
  for (const car of state.cars) drawCar(ctx, car);
  drawParticles(ctx, state.particles);
  ctx.restore();
  drawHud(ctx, state);
}

function drawHud(ctx, state) {
  const { viewW, viewH } = CONFIG;
  const player = state.cars[0];
  ctx.save();
  // Top bar: score in the middle, lap + race on the left, repairs on the right.
  ctx.fillStyle = 'rgba(10,12,16,0.72)';
  roundRect(ctx, 0, 0, viewW, 54, 0);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`LAP ${Math.min(player.lap, CONFIG.laps)}/${CONFIG.laps}`, 18, 28);
  ctx.fillText(`RACE ${state.race}/${CONFIG.races}`, 150, 28);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`SCORE ${state.score}`, viewW / 2, 28);
  // Position: big, next to the score.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`P${state.position}/4`, viewW / 2 + 170, 28);
  // Repairs (lives) top-right, as spanners.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ff8a7a';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`REPAIRS ${'🔧'.repeat(state.repairs)}${'·'.repeat(Math.max(0, CONFIG.repairs - state.repairs))}`, viewW - 18, 28);
  ctx.restore();

  // Speed readout, bottom-right, big and off the road.
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,16,0.72)';
  roundRect(ctx, viewW - 210, viewH - 92, 192, 74, 10);
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`${speedKmh(player.speed)}`, viewW - 78, viewH - 52);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('km/h', viewW - 30, viewH - 52);
  // Speed bar.
  const frac = Math.min(1, Math.abs(player.speed) / CONFIG.maxSpeed);
  ctx.fillStyle = '#333';
  roundRect(ctx, viewW - 192, viewH - 28, 156, 8, 4);
  ctx.fill();
  ctx.fillStyle = frac > 0.85 ? '#ff5a2a' : '#37d67a';
  roundRect(ctx, viewW - 192, viewH - 28, 156 * frac, 8, 4);
  ctx.fill();
  ctx.restore();

  // Minimap, bottom-left: the track shape you remember, with the cars on it.
  drawMinimap(ctx, state);

  // Countdown lights / messages, centre screen.
  if (state.banner) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillStyle = state.bannerColor || '#fff';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 12;
    ctx.fillText(state.banner, viewW / 2, viewH / 2 - 40);
    ctx.restore();
  }
  if (state.subBanner) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 8;
    ctx.fillText(state.subBanner, viewW / 2, viewH / 2 + 8);
    ctx.restore();
  }

  // Mouse pedals, bottom centre: gas, brake, steer. Shown while racing.
  if (state.phase === 'race' || state.phase === 'countdown') drawPedals(ctx, state);
}

function drawMinimap(ctx, state) {
  const { viewW, viewH } = CONFIG;
  const x0 = 18, y0 = viewH - 150, w = 190, h = 132;
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,16,0.72)';
  roundRect(ctx, x0 - 8, y0 - 8, w + 16, h + 16, 10);
  ctx.fill();
  ctx.strokeStyle = '#9aa0a8';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= TRACK_COUNT; i++) {
    const p = TRACK_POINTS[i % TRACK_COUNT];
    const mx = x0 + (p[0] / 2200) * w;
    const my = y0 + (p[1] / 1500) * h;
    if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
  }
  ctx.closePath();
  ctx.stroke();
  for (const car of state.cars) {
    const mx = x0 + (car.x / 2200) * w;
    const my = y0 + (car.y / 1500) * h;
    ctx.fillStyle = car.def.body;
    ctx.beginPath(); ctx.arc(mx, my, car === state.cars[0] ? 6 : 4.5, 0, Math.PI * 2); ctx.fill();
    if (car === state.cars[0]) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

// On-screen pedals. Their rectangles are exported for hit-testing.
export const PEDALS = {
  left: { x: 480, y: 700, w: 70, h: 70, label: '◀' },
  right: { x: 560, y: 700, w: 70, h: 70, label: '▶' },
  gas: { x: 660, y: 700, w: 90, h: 70, label: 'GAS' },
  brake: { x: 760, y: 700, w: 90, h: 70, label: 'BRAKE' },
};

function drawPedals(ctx, state) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [key, p] of Object.entries(PEDALS)) {
    const pressed = state.pedals[key];
    ctx.fillStyle = pressed ? 'rgba(255,210,62,0.9)' : 'rgba(10,12,16,0.6)';
    roundRect(ctx, p.x, p.y, p.w, p.h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = pressed ? '#111' : '#fff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(p.label, p.x + p.w / 2, p.y + p.h / 2);
  }
  ctx.restore();
}

export function drawTitle(ctx, state) {
  renderGame(ctx, state);
  const { viewW, viewH } = CONFIG;
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,14,0.62)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5a2a';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 18;
  ctx.fillText('EMBER RUSH', viewW / 2, 250);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('CINDER CIRCUIT  •  3 RACES  •  3 LAPS  •  4 DRIVERS', viewW / 2, 310);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Out-drive Vex, Mira and Kodo. Brake late, drift the hairpin,', viewW / 2, 380);
  ctx.fillText('and take the chequered flag first. Crashes cost repairs — run out and it is over.', viewW / 2, 410);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('▶  CLICK TO RACE  —  or press ENTER', viewW / 2, 500);
  ctx.fillStyle = '#cfd4da';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Drive: ↑↓←→ or WASD  •  SPACE drift  •  Mouse pedals at the bottom  •  M mute  •  P pause', viewW / 2, 560);
  ctx.fillText('Best score is kept on this machine. No network, no downloads — the whole game is in this page.', viewW / 2, 592);
  ctx.restore();
}

export function drawGameOver(ctx, state) {
  renderGame(ctx, state);
  const { viewW, viewH } = CONFIG;
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,14,0.72)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.dnf ? '#ff5a2a' : '#ffd23e';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 16;
  ctx.fillText(state.dnf ? 'OUT OF REPAIRS' : 'CHAMPION OF CINDER', viewW / 2, 220);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(state.dnf ? 'The car could not go on — the run ends here.' : 'Three races done. The circuit is yours.', viewW / 2, 280);
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(`FINAL SCORE  ${state.score}`, viewW / 2, 360);
  ctx.fillStyle = '#fff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(`Races won: ${state.racesWon}/3    Best lap: ${state.bestLap ? state.bestLap.toFixed(2) + 's' : '—'}    Overtakes: ${state.overtakes}`, viewW / 2, 420);
  if (state.score >= state.bestScore && state.score > 0) {
    ctx.fillStyle = '#37d67a';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('★ NEW BEST SCORE ★', viewW / 2, 470);
  }
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('▶  CLICK TO RACE AGAIN  —  or press ENTER', viewW / 2, 560);
  ctx.restore();
}

export function drawRaceResult(ctx, state) {
  renderGame(ctx, state);
  const { viewW, viewH } = CONFIG;
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,14,0.66)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 60px system-ui, sans-serif';
  ctx.fillText(`RACE ${state.race} COMPLETE`, viewW / 2, 210);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  const order = ['1st', '2nd', '3rd', '4th'];
  ctx.fillText(`You finished ${order[state.position - 1]}  •  +${state.lastRacePoints} points`, viewW / 2, 280);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(`Total score ${state.score}   •   Next: Race ${state.race + 1} — the field gets faster`, viewW / 2, 340);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('▶  CLICK FOR THE NEXT RACE  —  or press ENTER', viewW / 2, 440);
  ctx.restore();
}
