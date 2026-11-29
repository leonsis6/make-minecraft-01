// GRAVIFALL — keyboard and mouse. Pointer lock is best-effort: embedded frames
// and headless captures may refuse it, and nothing here throws when they do.
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { dx: 0, dy: 0 };
  let locked = false;
  let slot = -1;
  let slotDelta = 0;
  let flip = false;
  let restart = false;
  let pause = false;
  let confirm = false;
  let leftDown = false;
  let rightDown = false;
  let muteToggle = false;

  // Matches the hotbar order: 1-9 then 0, -, =.
  const DIGITS = [
    'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6',
    'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal',
  ];

  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
    const index = DIGITS.indexOf(e.code);
    if (index >= 0) slot = index;
    if (e.code === 'KeyG') flip = true;
    if (e.code === 'KeyM') muteToggle = true;
    if (e.code === 'KeyR') restart = true;
    if (e.code === 'Escape') pause = true;
    if (e.code === 'Space' || e.code === 'Enter') confirm = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
      'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyG', 'KeyR', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  function lock() {
    try {
      const pending = canvas.requestPointerLock();
      if (pending && typeof pending.catch === 'function') pending.catch(() => {});
    } catch { /* pointer lock unavailable */ }
  }

  canvas.addEventListener('click', () => { if (!locked) lock(); });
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

  // Wheel cycles the 12 slots without reaching for the number row.
  canvas.addEventListener('wheel', (e) => {
    if (e.deltaY === 0) return;
    slotDelta += e.deltaY > 0 ? 1 : -1;
    e.preventDefault();
  }, { passive: false });

  function moveVec() {
    let x = 0;
    let z = 0;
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
    sprint: () => keys.has('ShiftLeft') || keys.has('ShiftRight'),
    takeSlot() { const v = slot; slot = -1; return v; },
    takeSlotDelta() { const v = slotDelta; slotDelta = 0; return v; },
    takeMouseDelta() {
      const d = { x: mouse.dx, y: mouse.dy };
      mouse.dx = 0;
      mouse.dy = 0;
      return d;
    },
    takeButtons() {
      const b = { left: leftDown, right: rightDown };
      leftDown = false;
      rightDown = false;
      return b;
    },
    takeToggleGravity() { const v = flip; flip = false; return v; },
    takeRestart() { const v = restart; restart = false; return v; },
    takePause() { const v = pause; pause = false; return v; },
    takeConfirm() { const v = confirm; confirm = false; return v; },
    takeMuteToggle() { const v = muteToggle; muteToggle = false; return v; },
    isLocked: () => locked,
    requestLock: lock,
    exitLock: () => document.exitPointerLock(),
  };
}
