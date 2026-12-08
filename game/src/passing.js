// passing.js — charged passing. Hold to charge the pass power, release to pass
// toward the aimed receiver; the lane draws as a line from passer to receiver
// while charging. A drained passer misplaces the pass. Completion is counted in
// the stats panel.

import { kickBall } from './ball.js';
import { accuracyFromStamina } from './stamina.js';

/** The best receiver for a pass aimed at (ax, ay): the teammate nearest the aim. */
export function pickReceiver(team, passer, ax, ay) {
  let best = null;
  let bd = Infinity;
  for (const p of team) {
    if (p === passer) continue;
    const d = Math.hypot(p.x - ax, p.y - ay);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

/** Release a charged pass. Returns { receiver, completed } (completion is judged
 *  when the ball arrives; a misplaced pass goes astray by the stamina error). */
export function releasePass(ball, passer, receiver, power, rng) {
  const acc = accuracyFromStamina(passer);
  const err = (1 - acc) * 6 * (rng() - 0.5);
  const tx = receiver.x + err;
  const ty = receiver.y + err * 0.6;
  const dist = Math.hypot(tx - ball.x, ty - ball.y);
  const speed = 14 + power * 22;
  kickBall(ball, tx, ty, speed, 0.6 + power * 1.2);
  return { receiver, targetX: tx, targetY: ty, dist };
}

/** Draw the pass lane: a dashed line from the ball to the receiver + a power bar. */
export function drawPassLane(ctx, from, to, power) {
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = 'rgba(255,214,10,0.95)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Receiver ring.
  ctx.strokeStyle = '#ffd60a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(to.x, to.y, 12, 0, Math.PI * 2);
  ctx.stroke();
  // Power meter above the passer.
  const w = 54;
  const bx = from.x - w / 2;
  const by = from.y - 52;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(bx - 2, by - 2, w + 4, 12);
  ctx.fillStyle = power > 0.75 ? '#e63946' : power > 0.4 ? '#ffb703' : '#57cc5e';
  ctx.fillRect(bx, by, w * power, 8);
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`PASS ${Math.round(power * 100)}%`, from.x, by - 4);
  ctx.restore();
}
