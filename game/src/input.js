// NEBULA CARTOGRAPHER — input.js
// One input path for keyboard, mouse and touch. Thrust comes from WASD /
// arrows or from a virtual stick (bottom-left); scanning from E / Space
// or a SCAN button (bottom-right); taps anywhere else are reported to the
// game so title and end screens start on a tap. Pointer events cover
// mouse, pen and touch together.

export const STICK_ZONE = { x: 16, y: -236, w: 220, h: 220 }; // y is from the bottom
export const SCAN_BUTTON = { dx: -96, dy: -104, r: 62 };       // offset from bottom-right

export function makeInput() {
  return {
    keys: new Set(),
    pressed: [],       // key codes pressed since last consume (edge)
    taps: [],          // {x, y} pointer taps since last consume
    stick: { active: false, id: -1, ox: 0, oy: 0, dx: 0, dy: 0 },
    scanPointer: false,
    scanPointerId: -1,
    downAt: 0,
    downPos: null,
  };
}

function canvasPos(canvas, e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
}

function inStickZone(p) {
  const z = STICK_ZONE;
  return p.x >= z.x && p.x <= z.x + z.w && p.y >= p.h + z.y && p.y <= p.h + z.h;
}

function inScanButton(p) {
  const b = SCAN_BUTTON;
  const cx = p.w + b.dx;
  const cy = p.h + b.dy;
  const dx = p.x - cx;
  const dy = p.y - cy;
  return dx * dx + dy * dy <= b.r * b.r;
}

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      input.keys.add(e.code);
      input.pressed.push(e.code);
    }
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.stick.active = false;
    input.scanPointer = false;
  });

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const p = canvasPos(canvas, e);
    input.downAt = performance.now();
    input.downPos = { x: p.x, y: p.y };
    if (inScanButton(p)) {
      input.scanPointer = true;
      input.scanPointerId = e.pointerId;
    } else if (inStickZone(p) && !input.stick.active) {
      input.stick.active = true;
      input.stick.id = e.pointerId;
      input.stick.ox = p.x;
      input.stick.oy = p.y;
      input.stick.dx = 0;
      input.stick.dy = 0;
    }
    try { canvas.setPointerCapture(e.pointerId); } catch (_e) { /* not critical */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!input.stick.active || e.pointerId !== input.stick.id) return;
    const p = canvasPos(canvas, e);
    const max = 64;
    let dx = p.x - input.stick.ox;
    let dy = p.y - input.stick.oy;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    input.stick.dx = dx / max;
    input.stick.dy = dy / max;
  });
  const endPointer = (e) => {
    if (e.pointerId === input.stick.id) {
      input.stick.active = false;
      input.stick.dx = 0;
      input.stick.dy = 0;
    }
    if (e.pointerId === input.scanPointerId) input.scanPointer = false;
    // A quick press-and-release anywhere else is a tap (start / restart).
    if (input.downPos && performance.now() - input.downAt < 350) {
      const p = canvasPos(canvas, e);
      const moved = Math.hypot(p.x - input.downPos.x, p.y - input.downPos.y);
      if (moved < 14 && !inStickZone(input.downPos) && !inScanButton({ ...input.downPos, w: p.w, h: p.h })) {
        input.taps.push({ x: p.x, y: p.y });
      }
    }
    input.downPos = null;
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
}

// Combine keyboard and stick into one unit-ish thrust vector.
export function thrustVector(input) {
  let tx = 0;
  let ty = 0;
  const k = input.keys;
  if (k.has('ArrowLeft') || k.has('KeyA')) tx -= 1;
  if (k.has('ArrowRight') || k.has('KeyD')) tx += 1;
  if (k.has('ArrowUp') || k.has('KeyW')) ty -= 1;
  if (k.has('ArrowDown') || k.has('KeyS')) ty += 1;
  if (tx === 0 && ty === 0 && input.stick.active) {
    tx = input.stick.dx;
    ty = input.stick.dy;
  }
  const len = Math.hypot(tx, ty);
  if (len > 1) {
    tx /= len;
    ty /= len;
  }
  return { tx, ty };
}

export function scanHeld(input) {
  return input.keys.has('KeyE') || input.keys.has('Space') || input.scanPointer;
}

// Edge-triggered keys since the last call; main consumes them once a step.
export function consumePressed(input) {
  const out = input.pressed;
  input.pressed = [];
  return out;
}

export function consumeTaps(input) {
  const out = input.taps;
  input.taps = [];
  return out;
}
