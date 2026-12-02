// Ember Rush — rival drivers.
// One clear job: turn a rival car into a driver. Each rival follows a racing
// line offset from the centre, brakes for corners by their curvature, and
// rubber-bands a little so the field stays close for a whole race.
import { CONFIG } from './config.js';
import { trackAngle, trackCurvature, TRACK_COUNT, TRACK_POINTS } from './track.js';

export function makeRival(car, skill, laneOffset, delay = 0) {
  // delay: reaction time at the green light, so the field does not launch
  // as one block into the first corner.
  return { car, skill, laneOffset, delay, targetSpeed: 0, wobble: 0 };
}

// Look ahead along the track and pick a target speed: slow for the corner
// coming up, flat out on the straight. Returns the input for stepCar.
export function rivalInput(rival, playerProgress, dt) {
  const { car, skill, laneOffset } = rival;
  // Find the car's track index by nearest point (cheap: reuse progress).
  const idx = Math.floor(car.progress * TRACK_COUNT) % TRACK_COUNT;
  // Corner ahead: the worst curvature in the next ~1.2 seconds of travel.
  const look = Math.max(6, Math.floor(Math.abs(car.speed) * 1.1 / 20));
  let worst = 0;
  for (let k = 0; k < look; k++) {
    const c = Math.abs(trackCurvature((idx + k) % TRACK_COUNT));
    if (c > worst) worst = c;
  }
  // Curvature ~0.004 on the hairpin: target ~230 px/s there, ~max on straights.
  const cornerSpeed = 620 - worst * 95000;
  let target = Math.min(CONFIG.maxSpeed * skill, Math.max(200, cornerSpeed));

  // Rubber-band: if the player is far ahead, the rival finds a little more
  // pace; if the rival is far ahead, it eases off. The field stays close.
  const gap = playerProgress - car.totalProgress;
  if (gap > 0.08) target *= 1.07;
  else if (gap < -0.08) target *= 0.94;

  // Steering: aim at a point ahead on the racing line (centre + lane offset).
  const ahead = (idx + 14) % TRACK_COUNT;
  const p = TRACK_POINTS[ahead];
  const a = trackAngle(ahead);
  const nx = Math.cos(a + Math.PI / 2);
  const ny = Math.sin(a + Math.PI / 2);
  const tx = p[0] + nx * laneOffset;
  const ty = p[1] + ny * laneOffset;
  const desired = Math.atan2(ty - car.y, tx - car.x);
  let diff = desired - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  const throttle = car.speed < target ? 1 : 0;
  const brake = car.speed > target + 25 ? 1 : 0;
  return { throttle, brake, steer, handbrake: false };
}
