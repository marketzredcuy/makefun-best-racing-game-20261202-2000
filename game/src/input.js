// Keyboard + mouse input for SOLMARINA. Arrows/WASD steer + gas + brake,
// Space handbrake/drift, Shift boost, P pit stop, M mute, Enter start/next,
// R restart after game over. Click a point on the track to steer toward it.
export function createInput() {
  const keys = new Set();
  const input = {
    steer: 0, throttle: false, brake: false,
    handbrake: false, boost: false, pit: false,
    pressed: new Set(), // edge-triggered keys, consumed by main.js each frame
    click: null, // {x, y} in canvas pixels, consumed by main.js
  };
  const code = (e) => e.code;
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code(e))) e.preventDefault();
    if (!keys.has(code(e))) input.pressed.add(code(e));
    keys.add(code(e));
  });
  window.addEventListener('keyup', (e) => keys.delete(code(e)));
  window.addEventListener('blur', () => keys.clear());
  input.poll = () => {
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    input.steer = (left ? -1 : 0) + (right ? 1 : 0);
    input.throttle = keys.has('ArrowUp') || keys.has('KeyW');
    input.brake = keys.has('ArrowDown') || keys.has('KeyS');
    input.handbrake = keys.has('Space');
    input.boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
    input.pit = keys.has('KeyP');
  };
  input.consume = (c) => {
    const hit = input.pressed.has(c);
    if (hit) input.pressed.delete(c);
    return hit;
  };
  return input;
}
