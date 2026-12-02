// Ember Rush — car physics.
// One clear job: how a car moves. Acceleration, braking, steering, drift,
// grass slowdown, wall scraping and car-to-car bumps live here and nowhere else.
import { CONFIG } from './config.js';
import { nearestIndex, trackAngle, TRACK_COUNT, TRACK_POINTS } from './track.js';

export function makeCar(def, x, y, angle) {
  // Progress starts at the car's real place on the track: starting it at 0
  // would grant a free checkpoint on the first frame and flip positions.
  const start = nearestIndex(x, y).index / TRACK_COUNT;
  return {
    def,
    x, y, angle,
    speed: 0,          // signed forward speed, px/s
    vx: 0, vy: 0,      // velocity vector (drift lets it differ from heading)
    steer: 0,          // smoothed steering input -1..1
    drifting: false,
    offTrack: false,
    smoke: 0,          // smoke timer after a scrape
    sparks: 0,         // spark timer after a scrape
    lap: 1,
    progress: start,   // lap fraction 0..1 this lap
    totalProgress: start, // laps completed + fraction, for positions
    checkpoint: 0,     // next checkpoint index (0..3) to validate a lap
    finished: false,
    finishTime: 0,
    lastHitAt: -10,    // time of last damage, for repair-kit cooldown
    wobble: 0,         // screen-shake amount after a hit
  };
}

const CHECKPOINTS = [0.25, 0.5, 0.75, 0.999];

// Advance one car by dt seconds. Input: {throttle 0..1, brake 0..1,
// steer -1..1, handbrake bool}. Returns events the game loop reacts to.
export function stepCar(car, input, dt, time) {
  const events = [];
  const near = nearestIndex(car.x, car.y);
  const half = CONFIG.trackHalf;
  car.offTrack = near.dist > half - 4;

  // --- longitudinal ---
  const top = car.offTrack ? CONFIG.offTrackMax : CONFIG.maxSpeed;
  if (input.throttle > 0) car.speed += CONFIG.accel * input.throttle * dt;
  if (input.brake > 0) {
    if (car.speed > 5) car.speed -= CONFIG.brake * input.brake * dt;
    else car.speed -= CONFIG.reverseAccel * input.brake * dt; // reverse
  }
  car.speed -= car.speed * CONFIG.drag * dt * (car.offTrack ? 1.6 : 1);
  if (car.speed > top) car.speed = top;
  if (car.speed < -140) car.speed = -140;

  // --- steering: less authority the faster you go, none at a standstill ---
  const speedFactor = Math.min(1, Math.abs(car.speed) / 220);
  const steerAuthority = CONFIG.steerRate - (CONFIG.steerRate - CONFIG.steerAtSpeed) * Math.min(1, Math.abs(car.speed) / CONFIG.maxSpeed);
  car.steer += (input.steer - car.steer) * Math.min(1, dt * 10);
  const turn = car.steer * steerAuthority * speedFactor * Math.sign(car.speed || 1);
  car.angle += turn * dt;
  car.drifting = input.handbrake && Math.abs(car.speed) > 180 && Math.abs(car.steer) > 0.3;

  // --- velocity follows heading, with drift lag ---
  const grip = car.drifting ? CONFIG.driftGrip : (car.offTrack ? CONFIG.grip * 0.55 : CONFIG.grip);
  const fx = Math.cos(car.angle) * car.speed;
  const fy = Math.sin(car.angle) * car.speed;
  car.vx += (fx - car.vx) * Math.min(1, grip * dt);
  car.vy += (fy - car.vy) * Math.min(1, grip * dt);
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // --- walls: the track edge is a soft wall that scrapes, not a stop ---
  const after = nearestIndex(car.x, car.y);
  if (after.dist > half) {
    const p = TRACK_POINTS[after.index];
    const nx = (car.x - p[0]) / after.dist;
    const ny = (car.y - p[1]) / after.dist;
    car.x = p[0] + nx * half;
    car.y = p[1] + ny * half;
    // Kill the outward velocity, keep the along-track part: a scrape.
    const outward = car.vx * nx + car.vy * ny;
    if (outward > 0) {
      car.vx -= nx * outward * 1.4;
      car.vy -= ny * outward * 1.4;
      car.speed *= 0.94;
      if (Math.abs(outward) > 160 && time - car.lastHitAt > 1.2) {
        car.lastHitAt = time;
        car.sparks = 0.35;
        car.wobble = Math.min(10, Math.abs(outward) / 30);
        events.push({ type: 'scrape', hard: Math.abs(outward) > 320 });
      } else if (Math.abs(outward) > 60) {
        car.sparks = Math.max(car.sparks, 0.12);
      }
    }
  }

  // --- lap + checkpoint tracking ---
  const prev = car.progress;
  car.progress = after.index / TRACK_COUNT;
  // Crossed the line: progress wrapped from high to low.
  if (prev > 0.9 && car.progress < 0.1 && car.checkpoint >= 3) {
    car.lap += 1;
    car.checkpoint = 0;
    events.push({ type: 'lap', lap: car.lap });
  }
  // Checkpoints validate the lap (no cutting the infield for a free lap).
  const cp = CHECKPOINTS[car.checkpoint];
  if (cp !== undefined && prev < cp && car.progress >= cp) {
    car.checkpoint += 1;
    events.push({ type: 'checkpoint', at: cp });
  }
  car.totalProgress = (car.lap - 1) + car.progress;

  car.smoke = Math.max(0, car.smoke - dt);
  car.sparks = Math.max(0, car.sparks - dt);
  car.wobble = Math.max(0, car.wobble - dt * 22);
  return events;
}

// Circle bump between two cars. Returns the impact speed for damage/sound.
export function bumpCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 44;
  if (d === 0 || d >= min) return 0;
  const nx = dx / d;
  const ny = dy / d;
  const overlap = (min - d) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const relVx = b.vx - a.vx;
  const relVy = b.vy - a.vy;
  const impact = Math.abs(relVx * nx + relVy * ny);
  // Exchange a little velocity along the impact normal.
  const push = (relVx * nx + relVy * ny) * 0.4;
  a.vx += nx * push;
  a.vy += ny * push;
  b.vx -= nx * push;
  b.vy -= ny * push;
  a.speed *= 0.97;
  b.speed *= 0.97;
  return impact;
}

// Where the car sits relative to the track direction (for the AI's line).
export function trackHeading(x, y) {
  const near = nearestIndex(x, y);
  return { index: near.index, angle: trackAngle(near.index), dist: near.dist };
}
