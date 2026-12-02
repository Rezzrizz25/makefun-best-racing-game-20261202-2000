// Ember Rush — game configuration.
// One clear job: every tunable number for the game lives here, so balancing
// never means hunting through the physics or the renderer.
export const CONFIG = {
  // Canvas (logical pixels; the page scales it to fit the window).
  viewW: 1280,
  viewH: 800,

  // The race: 3 races, 3 laps each. Rivals get faster every race.
  races: 3,
  laps: 3,
  rivals: 3,

  // Track.
  trackWidth: 96,
  trackHalf: 48,

  // Player car physics (pixels, seconds).
  accel: 300,        // full-throttle acceleration
  brake: 520,        // braking force
  reverseAccel: 160,
  maxSpeed: 560,     // ~310 km/h on the readout
  offTrackMax: 200,  // grass slows you hard
  drag: 0.55,        // linear drag, per second
  grip: 7.2,         // how fast velocity aligns to heading
  driftGrip: 2.4,    // grip while the handbrake is held
  steerRate: 2.6,    // radians per second at low speed
  steerAtSpeed: 1.35,// steering authority at top speed

  // Lives: hard hits cost one repair kit. Zero kits ends the run.
  repairs: 3,

  // Scoring.
  pointsCheckpoint: 10,
  pointsLap: 100,
  pointsOvertake: 50,
  pointsFinish: [500, 300, 200, 100], // by finishing position, 4 cars

  // Rival pace, per race (multiplier on their target speed).
  rivalPace: [0.86, 0.92, 0.98],

  // Colours: each car is told apart by silhouette + colour.
  cars: [
    { name: 'Ember',  body: '#ff5a2a', trim: '#ffd23e', nose: '#7a1e00' }, // the player
    { name: 'Vex',    body: '#2a7fff', trim: '#bfe3ff', nose: '#0a2a66' },
    { name: 'Mira',   body: '#37d67a', trim: '#eafff1', nose: '#0b5c2e' },
    { name: 'Kodo',   body: '#c44dff', trim: '#f3d9ff', nose: '#4d0a66' },
  ],

  // Sound: all synthesised with WebAudio, no audio files.
  audio: true,
};

// Kilometres per hour shown on the speed readout for a pixel speed.
export function speedKmh(pxPerSec) {
  return Math.round(pxPerSec * 0.55);
}
