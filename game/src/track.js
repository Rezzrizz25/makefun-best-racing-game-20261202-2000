// Ember Rush — the Cinder Circuit track.
// One clear job: the closed-loop track shape, its sampling, and every query
// the physics and the AI need (nearest point, lap progress, off-track test).

// Control points of the loop, in world coordinates (world is ~2200 x 1500).
// Shape, clockwise from the start straight: a long main straight, a fast
// right sweeper, a tight left hairpin, an S-curve, a double-apex right, then
// a kink back onto the straight. The shape is the thing you remember.
const CONTROL = [
  [300, 1150], [700, 1180], [1150, 1160], [1550, 1120], // main straight
  [1850, 1000], [1980, 820], [1950, 620],               // fast right sweeper
  [1780, 460], [1500, 380], [1250, 420],                // run to the hairpin
  [1050, 330], [900, 420], [950, 620],                  // tight left hairpin
  [1150, 700], [1400, 640], [1550, 780],                // S-curve
  [1500, 980], [1250, 1020], [950, 980],                // double-apex right
  [600, 1020], [380, 1080],                             // kink home
];

// Catmull-Rom sample of the closed loop.
function sampleLoop(points, perSegment) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) {
      const t = j / perSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  return out;
}

export const TRACK_POINTS = sampleLoop(CONTROL, 16);
export const TRACK_COUNT = TRACK_POINTS.length;

// Cumulative length along the loop, for progress and lap math.
export const TRACK_LENGTH = (() => {
  let total = 0;
  for (let i = 0; i < TRACK_COUNT; i++) {
    const a = TRACK_POINTS[i];
    const b = TRACK_POINTS[(i + 1) % TRACK_COUNT];
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return total;
})();

// Heading of the track at sample i (radians).
export function trackAngle(i) {
  const a = TRACK_POINTS[(i - 1 + TRACK_COUNT) % TRACK_COUNT];
  const b = TRACK_POINTS[(i + 1) % TRACK_COUNT];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

// Curvature at sample i, as a turn rate (radians per pixel). Used by the AI
// to brake before corners and by the renderer for curbs.
export function trackCurvature(i) {
  const a0 = trackAngle((i - 4 + TRACK_COUNT) % TRACK_COUNT);
  const a1 = trackAngle((i + 4) % TRACK_COUNT);
  let d = a1 - a0;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  const a = TRACK_POINTS[(i - 4 + TRACK_COUNT) % TRACK_COUNT];
  const b = TRACK_POINTS[(i + 4) % TRACK_COUNT];
  const dist = Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1]));
  return d / dist;
}

// Nearest sample index to (x, y). Brute force over ~400 points is cheap.
export function nearestIndex(x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < TRACK_COUNT; i++) {
    const p = TRACK_POINTS[i];
    const dx = p[0] - x;
    const dy = p[1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// Progress along the loop in [0, 1): index / count, smoothed by projection.
export function trackProgress(x, y) {
  const { index } = nearestIndex(x, y);
  return index / TRACK_COUNT;
}

// Start/finish: sample 0 sits on the main straight.
export const START_INDEX = 0;
export function startPose(slot) {
  // Grid slots: two columns, staggered, just PAST the line, so the race
  // starts at progress ~0 and lap 1 counts cleanly from the first crossing.
  // Row 0 sits furthest forward; each row back sits further behind it.
  const col = slot % 2;
  const row = Math.floor(slot / 2);
  const i = (START_INDEX + 26 - row * 11) % TRACK_COUNT;
  const p = TRACK_POINTS[i];
  const a = trackAngle(i);
  const nx = Math.cos(a + Math.PI / 2);
  const ny = Math.sin(a + Math.PI / 2);
  const lateral = (col === 0 ? -26 : 26);
  return { x: p[0] + nx * lateral, y: p[1] + ny * lateral, angle: a };
}
