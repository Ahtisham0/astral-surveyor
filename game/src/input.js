// Keyboard and mouse: W/S or arrows to thrust and steer, mouse click to set a nav beacon,
// E to scan or survey, Space to brake, Shift to boost, Enter to launch, R to restart.
export function createInput(canvas) {
  const input = {
    thrust: false, left: false, right: false, brake: false, boost: false,
    scan: false, survey: false,
    beacon: null, // {x, y} world point the ship steers toward, or null
    mouse: { x: 0, y: 0 },
    pressed: {}, // edge-triggered keys, consumed by the game loop
  };
  const keys = {};

  function keyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    keys[e.key.toLowerCase()] = true;
    input.pressed[e.key.toLowerCase()] = true;
    sync();
  }
  function keyUp(e) {
    keys[e.key.toLowerCase()] = false;
    sync();
  }
  function sync() {
    input.thrust = !!(keys.w || keys.arrowup);
    input.left = !!(keys.a || keys.arrowleft);
    input.right = !!(keys.d || keys.arrowright);
    input.brake = !!(keys.s || keys.arrowdown || keys[' ']);
    input.boost = !!keys.shift;
    input.scan = !!keys.e;
    input.survey = !!keys.e;
  }
  function mouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - rect.left;
    input.mouse.y = e.clientY - rect.top;
  }
  function mouseDown(e) {
    mouseMove(e);
    // A click drops a nav beacon; the ship steers itself there (see main.js).
    input.beacon = { sx: input.mouse.x, sy: input.mouse.y, fresh: true };
    input.pressed.click = true;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('mousemove', mouseMove);
  canvas.addEventListener('mousedown', mouseDown);
  return input;
}

/** Clear the edge-triggered keys after the loop has read them. */
export function clearPressed(input) {
  input.pressed = {};
}
