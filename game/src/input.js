// Keyboard and mouse input, read once per frame. The game uses WASD or
// arrows to move, the mouse to gather, fight and build, number keys to pick
// a recipe, Q to eat, Space to swing the lantern, P to pause, M to mute.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SWING = 4;
export const ACTION_EAT = 8;

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    mouseClicked: false,
    clickedWorld: null, // set by the game loop after camera transform
    actions: 0,
    pressedKeys: new Set(), // keys pressed since the last take
  };

  function canvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      input.pressedKeys.add(event.key.toLowerCase());
      if (event.key === ' ' || event.key === 'Enter') input.actions |= ACTION_CONFIRM;
      if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') input.actions |= ACTION_PAUSE;
      if (event.key === ' ') input.actions |= ACTION_SWING;
      if (event.key === 'q' || event.key === 'Q') input.actions |= ACTION_EAT;
    }
    input.keys.add(event.key.toLowerCase());
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });
  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPos(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    const p = canvasPos(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseDown = true;
    input.mouseClicked = true;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown = false;
  });
  return input;
}

/** Movement direction from WASD / arrows, normalised by the caller. */
export function moveDirection(input) {
  let dx = 0;
  let dy = 0;
  if (input.keys.has('a') || input.keys.has('arrowleft')) dx -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) dx += 1;
  if (input.keys.has('w') || input.keys.has('arrowup')) dy -= 1;
  if (input.keys.has('s') || input.keys.has('arrowdown')) dy += 1;
  return { dx, dy };
}

/** Actions pressed since the last call; also clears one-shot mouse clicks. */
export function takeActions(input) {
  const actions = input.actions;
  input.actions = 0;
  return actions;
}

/** Keys pressed since the last call, as a Set that is then cleared. */
export function takePressedKeys(input) {
  const keys = input.pressedKeys;
  input.pressedKeys = new Set();
  return keys;
}
