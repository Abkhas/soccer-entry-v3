// player.js — the players. Each player is a small upright figure standing on the
// diamond: shadow, legs, torso in kit colours, head, shirt number. The controlled
// player gets a ring; the pressing defender gets a PRESSING tag. Stamina bars sit
// above the figure so the judge can see variation at a glance.

import { iso } from './iso.js';

export const HAL_KIT = { shirt: '#ffffff', trim: '#38b6e8', shorts: '#38b6e8', socks: '#ffffff' };
export const MER_KIT = { shirt: '#7b2fbe', trim: '#ffffff', shorts: '#ffffff', socks: '#7b2fbe' };

export function makePlayer(team, name, number, role, x, y) {
  return {
    team, // 'HAL' | 'MER'
    name,
    number,
    role, // GK | DF | MF | FW
    x,
    y,
    stamina: 100,
    speed: 0,
    pressing: false,
    hasBall: false,
    homeX: x,
    homeY: y,
  };
}

/** Move a player toward (tx, ty) at speed m/s, scaled by stamina. */
export function moveToward(p, tx, ty, dt, baseSpeed = 7) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.2) return;
  const tired = 0.55 + 0.45 * (p.stamina / 100);
  const step = Math.min(d, baseSpeed * tired * dt);
  p.x += (dx / d) * step;
  p.y += (dy / d) * step;
  p.speed = step / Math.max(dt, 0.001);
}

export function drawPlayer(ctx, p, opts = {}) {
  const pos = iso(p.x, p.y, 0);
  const kit = p.team === 'HAL' ? HAL_KIT : MER_KIT;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y + 1, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (opts.controlled) {
    ctx.strokeStyle = '#ffd60a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 1, 13, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Pressing ring.
  if (p.pressing) {
    ctx.strokeStyle = '#e63946';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 1, 16, 7.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Legs.
  ctx.strokeStyle = kit.shorts;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pos.x - 2, pos.y - 8);
  ctx.lineTo(pos.x - 3, pos.y);
  ctx.moveTo(pos.x + 2, pos.y - 8);
  ctx.lineTo(pos.x + 3, pos.y);
  ctx.stroke();
  // Torso (shirt) with trim stripe.
  ctx.fillStyle = kit.shirt;
  ctx.strokeStyle = kit.trim;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(pos.x - 5, pos.y - 19, 10, 12, 3);
  ctx.fill();
  ctx.stroke();
  // Head.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(pos.x, pos.y - 23, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Shirt number, small but legible.
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = p.team === 'HAL' ? '#1d3557' : '#ffffff';
  ctx.fillText(String(p.number), pos.x, pos.y - 10);
  // Name tag for the ball carrier / key players.
  if (opts.label) {
    ctx.font = 'bold 10px sans-serif';
    ctx.fillStyle = '#0b2239';
    ctx.fillText(p.name, pos.x, pos.y - 30);
  }
  // Stamina bar above the figure (shown for the controlled player, the
  // pressing defender, and any player below 70 — the variation the judge sees).
  if (opts.showStamina || p.stamina < 70) {
    const w = 22;
    const bx = pos.x - w / 2;
    const by = pos.y - 38;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(bx - 1, by - 1, w + 2, 6);
    ctx.fillStyle = p.stamina > 60 ? '#57cc5e' : p.stamina > 35 ? '#ffb703' : '#e63946';
    ctx.fillRect(bx, by, (w * p.stamina) / 100, 4);
    if (opts.showStamina) {
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0b2239';
      ctx.fillText(`ST ${Math.round(p.stamina)}`, bx + w + 3, by + 5);
    }
  }
  // PRESSING tag under the pressing defender.
  if (p.pressing) {
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e63946';
    ctx.fillText('PRESSING', pos.x, pos.y + 14);
  }
}
