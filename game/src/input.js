// Ember Rush — input.
// One clear job: read the keyboard and the mouse into one driving input.
// Keyboard: arrows or WASD to drive, Space to drift, M to mute, P to pause.
// Mouse: on-screen pedals (gas, brake, steer left/right) you press and hold,
// and every menu button (start, restart) is a click. Nothing needs a key.
export function makeInput() {
  return {
    keys: new Set(),
    // Mouse pedal state, set by the canvas hit-testing in main.js.
    pedalGas: false,
    pedalBrake: false,
    pedalLeft: false,
    pedalRight: false,
    mouse: { x: 0, y: 0, down: false },
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift',
};

export function attachKeyboard(input, hooks) {
  window.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.code];
    if (action) {
      input.keys.add(action);
      e.preventDefault();
    }
    if (e.code === 'KeyM') hooks.onMute();
    if (e.code === 'KeyP' || e.code === 'Escape') hooks.onPause();
    if (e.code === 'Enter') hooks.onConfirm();
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) input.keys.delete(action);
  });
  window.addEventListener('blur', () => input.keys.clear());
}

// Merge keyboard + mouse pedals into the driving input stepCar takes.
export function readDrive(input) {
  const k = input.keys;
  return {
    throttle: (k.has('up') || input.pedalGas) ? 1 : 0,
    brake: (k.has('down') || input.pedalBrake) ? 1 : 0,
    steer: (k.has('left') || input.pedalLeft ? -1 : 0) + (k.has('right') || input.pedalRight ? 1 : 0),
    handbrake: k.has('drift'),
  };
}
