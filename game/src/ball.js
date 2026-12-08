// ball.js — the ball: physics on the pitch plane plus elevation. A shot rises:
// the ball draws above its ground shadow and the shadow separates as the height
// grows, with a height readout ("H 2.4m") while it is up. A fast ball leaves a
// trail of fading beads so it reads at speed.

import { iso } from './iso.js';

export function makeBall() {
  return {
    x: 0,
    y: 0,
    z: 0, // height in metres
    vx: 0,
    vy: 0,
    vz: 0,
    trail: [], // {x, y, z} beads, newest last
    lastShot: null, // { power, decided, saved } — one save roll per shot
    isShot: false, // true while the ball is a shot (not a pass): keeper may save it
  };
}

const GRAVITY = 9.8; // m/s^2, scaled to pitch metres
const FRICTION = 0.55; // per second on the ground
const AIR_DRAG = 0.12;

/** Step the ball by dt real seconds. Returns true when it touched down. */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= GRAVITY * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < 0) ball.vz = 0;
    const f = Math.max(0, 1 - FRICTION * dt);
    ball.vx *= f;
    ball.vy *= f;
  } else {
    const f = Math.max(0, 1 - AIR_DRAG * dt);
    ball.vx *= f;
    ball.vy *= f;
  }
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.shift();
  return ball.z === 0;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Kick the ball toward (tx, ty) with a ground speed and an elevation. */
export function kickBall(ball, tx, ty, speed, elevation) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = elevation;
  ball.z = Math.max(ball.z, 0.05);
  ball.lastShot = null;
  ball.isShot = false;
  ball.trail.length = 0;
}

export function drawBall(ctx, ball) {
  // Trail beads first (oldest faintest), then shadow, then the ball.
  const speed = ballSpeed(ball);
  if (speed > 8) {
    for (let i = 0; i < ball.trail.length; i++) {
      const t = ball.trail[i];
      const p = iso(t.x, t.y, t.z);
      ctx.globalAlpha = (i / ball.trail.length) * 0.35;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Ground shadow: separates from the ball as it rises.
  const ground = iso(ball.x, ball.y, 0);
  const shrink = Math.max(0.45, 1 - ball.z * 0.09);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y + 2, 9 * shrink, 4 * shrink, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted by its height.
  const p = iso(ball.x, ball.y, ball.z);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1d3557';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Dark patches so the white ball reads against the white lines.
  ctx.fillStyle = '#1d3557';
  ctx.beginPath();
  ctx.arc(p.x - 2.5, p.y - 2.5, 2.4, 0, Math.PI * 2);
  ctx.arc(p.x + 3.5, p.y + 2.5, 1.9, 0, Math.PI * 2);
  ctx.fill();
  // Height readout while the ball is up.
  if (ball.z > 0.4) {
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1d3557';
    ctx.fillText(`H ${ball.z.toFixed(1)}m`, p.x, p.y - 13);
  }
}
