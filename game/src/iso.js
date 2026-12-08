// iso.js — the isometric projection. The pitch lives in metres (x along the pitch,
// y across it, z up). The screen is a diamond: +x runs down-right, +y runs
// down-left, +z runs straight up. Depth order is (x + y): a larger sum is nearer
// the viewer and is drawn later.

export const PITCH_L = 105; // metres, goal line to goal line
export const PITCH_W = 68; // metres, touchline to touchline
export const GOAL_W = 7.32; // metres between the posts
export const GOAL_D = 2.4; // metres, goal depth
export const GOAL_H = 2.44; // metres, crossbar height

// Screen centre of the pitch diamond.
export const CX = 640;
export const CY = 388;
// Pixels per metre along the diamond's two axes.
export const SX = 4.35;
export const SY = 2.18;
// Pixels per metre of height.
export const SZ = 3.4;

/** Project a pitch point (x, y, z) to screen pixels. z defaults to ground level. */
export function iso(x, y, z = 0) {
  return { x: CX + (x - y) * SX, y: CY + (x + y) * SY - z * SZ };
}

/** Inverse: screen pixels back to pitch metres (ground plane only, z = 0). */
export function deiso(sx, sy) {
  const a = (sx - CX) / SX;
  const b = (sy - CY) / SY;
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

/** Depth key for draw order: nearer (larger x + y) draws later. */
export function depth(x, y) {
  return x + y;
}

/** Clamp a pitch point inside the pitch (with a small margin outside the lines). */
export function clampPitch(x, y, m = 3) {
  return {
    x: Math.max(-PITCH_L / 2 - m, Math.min(PITCH_L / 2 + m, x)),
    y: Math.max(-PITCH_W / 2 - m, Math.min(PITCH_W / 2 + m, y)),
  };
}
