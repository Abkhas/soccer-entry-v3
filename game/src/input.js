// input.js — keyboard + mouse. WASD moves the controlled player, Space charges
// and releases a pass, X (or a mouse click) charges and releases a shot, Shift
// sprints, Q switches to the nearest teammate, R restarts the match, 1/2/3 pick
// a formation at halftime, U substitutes, Enter resumes after halftime. The
// mouse aims passes and shots and clicks UI buttons.

import { deiso } from './iso.js';

export function makeInput() {
  return {
    keys: new Set(),
    mouse: { x: 640, y: 360, down: false },
    passCharging: false,
    passPower: 0,
    shotCharging: false,
    shotPower: 0,
    pressed: new Set(), // keys pressed this frame (edge-triggered)
  };
}

export function attachInput(input, canvas) {
  const toLocal = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 1280, y: ((e.clientY - r.top) / r.height) * 720 };
  };
  window.addEventListener('keydown', (e) => {
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!input.keys.has(k)) input.pressed.add(k);
    input.keys.add(k);
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    input.keys.delete(k);
  });
  canvas.addEventListener('mousemove', (e) => {
    input.mouse = { ...toLocal(e), down: input.mouse.down };
  });
  canvas.addEventListener('mousedown', (e) => {
    input.mouse = { ...toLocal(e), down: true };
    input.pressed.add('mouse');
  });
  canvas.addEventListener('mouseup', (e) => {
    input.mouse = { ...toLocal(e), down: false };
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

/** Aim point in pitch metres from the current mouse position. */
export function mouseAim(input) {
  return deiso(input.mouse.x, input.mouse.y);
}

/** Movement vector from WASD / arrows, normalised. */
export function moveVector(input) {
  let dx = 0;
  let dy = 0;
  if (input.keys.has('a') || input.keys.has('ArrowLeft')) dx -= 1;
  if (input.keys.has('d') || input.keys.has('ArrowRight')) dx += 1;
  if (input.keys.has('w') || input.keys.has('ArrowUp')) dy -= 1;
  if (input.keys.has('s') || input.keys.has('ArrowDown')) dy += 1;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len, active: dx !== 0 || dy !== 0 };
}

/** Clear the edge-triggered pressed set at the end of a frame. */
export function endFrameInput(input) {
  input.pressed.clear();
}
