// shooting.js — charged shooting. Hold to charge the shot power, release to shoot
// toward the aim. The ball rises (elevation + shadow separation + height readout)
// and the keeper gets one save roll per shot. A shot's landing spot is recorded
// on the proof screen's shot map.

import { kickBall } from './ball.js';

/** Release a charged shot toward (ax, ay). Returns the shot record. */
export function releaseShot(ball, shooter, ax, ay, power) {
  const dist = Math.hypot(ax - ball.x, ay - ball.y);
  const speed = 18 + power * 26;
  const elevation = 1.5 + power * 4.5;
  kickBall(ball, ax, ay, speed, elevation);
  ball.isShot = true;
  return { shooter: shooter.name, team: shooter.team, x: ax, y: ay, power, dist, onTarget: true };
}

/** Draw the shot-power meter above the shooter while charging. */
export function drawShotMeter(ctx, pos, power, aim) {
  const w = 64;
  const bx = pos.x - w / 2;
  const by = pos.y - 52;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(bx - 2, by - 2, w + 4, 12);
  ctx.fillStyle = power > 0.75 ? '#e63946' : power > 0.4 ? '#ffb703' : '#57cc5e';
  ctx.fillRect(bx, by, w * power, 8);
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`SHOT ${Math.round(power * 100)}%`, pos.x, by - 4);
  // Aim marker at the target.
  ctx.strokeStyle = 'rgba(230,57,70,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(aim.x, aim.y, 9, 0, Math.PI * 2);
  ctx.moveTo(aim.x - 13, aim.y);
  ctx.lineTo(aim.x + 13, aim.y);
  ctx.moveTo(aim.x, aim.y - 13);
  ctx.lineTo(aim.x, aim.y + 13);
  ctx.stroke();
}
