// GRAVIFALL — first-person input (pointer lock + keys).
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { dx: 0, dy: 0 };
  let locked = false;
  let slot = -1;
  let flip = false;
  let restart = false;
  let pause = false;
  let confirm = false;
  let leftDown = false;
  let rightDown = false;

  const DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'];

  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
    const s = DIGITS.indexOf(e.code);
    if (s >= 0) slot = s;
    if (e.code === 'KeyG') flip = true;
    if (e.code === 'KeyR') restart = true;
    if (e.code === 'Escape') pause = true;
    if (e.code === 'Space' || e.code === 'Enter') confirm = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW',
      'KeyA', 'KeyS', 'KeyD', 'KeyG', 'KeyR', 'Tab'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('click', () => {
    if (!locked) canvas.requestPointerLock();
  });
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === canvas;
  });
  document.addEventListener('mousemove', (e) => {
    if (!locked) return;
    mouse.dx += e.movementX;
    mouse.dy += e.movementY;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) leftDown = true;
    if (e.button === 2) rightDown = true;
  });
  canvas.addEventListener('mouseup', (e) => {
    if (e.button === 0) leftDown = false;
    if (e.button === 2) rightDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function moveVec() {
    let x = 0, z = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) z += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) z -= 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    const len = Math.hypot(x, z) || 1;
    return { x: x / len, z: z / len };
  }

  return {
    keys,
    move: moveVec,
    jump: () => keys.has('Space'),
    sprint: () => keys.has('ShiftLeft'),
    takeSlot() { const v = slot; slot = -1; return v; },
    takeMouseDelta() { const d = { x: mouse.dx, y: mouse.dy }; mouse.dx = 0; mouse.dy = 0; return d; },
    takeButtons() { const b = { left: leftDown, right: rightDown }; leftDown = false; rightDown = false; return b; },
    takeToggleGravity() { const v = flip; flip = false; return v; },
    takeRestart() { const v = restart; restart = false; return v; },
    takePause() { const v = pause; pause = false; return v; },
    takeConfirm() { const v = confirm; confirm = false; return v; },
    isLocked: () => locked,
    requestLock: () => canvas.requestPointerLock(),
    exitLock: () => document.exitPointerLock(),
  };
}