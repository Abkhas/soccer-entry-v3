// pitch.js — the pitch, the goals, the stadium bowl, the crowd and the skyline.
// Everything is drawn in isometric 2.5D: the pitch is a diamond, the stands rise
// around it on all four sides, floodlight masts stand at the corners, and a
// harbour-town skyline sits behind the far (north) end so the frame reads as a
// place, not a diagram.

import { CX, CY, GOAL_D, GOAL_H, GOAL_W, PITCH_L, PITCH_W, SX, SY, SZ, iso } from './iso.js';

// Deterministic crowd dots: a seeded scatter so re-captures are byte-identical.
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_COLOURS = ['#f2f2f2', '#ffd9a0', '#ff9d9d', '#9dc4ff', '#c9f2c0', '#e8b4ff', '#ffe066', '#ffb3d9'];

function drawStandBand(ctx, corners, height, seed) {
  // corners: 4 screen points of the band's ground outline (a parallelogram).
  // Draw the band as a raised slab: front face + top face crowded with dots.
  const [a, b, c, d] = corners;
  const up = height;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(b.x, b.y - up);
  ctx.lineTo(a.x, a.y - up);
  ctx.closePath();
  ctx.fillStyle = '#3d5a80';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(a.x, a.y - up);
  ctx.lineTo(b.x, b.y - up);
  ctx.lineTo(c.x, c.y - up);
  ctx.lineTo(d.x, d.y - up);
  ctx.closePath();
  ctx.fillStyle = '#5b7fa6';
  ctx.fill();
  // Crowd dots on the top face.
  const rnd = mulberry(seed);
  const n = 260;
  for (let i = 0; i < n; i++) {
    const u = rnd();
    const v = rnd();
    const px = a.x + (b.x - a.x) * u + (d.x - a.x) * v;
    const py = a.y - up + (b.y - a.y) * u + (d.y - a.y) * v;
    ctx.fillStyle = CROWD_COLOURS[(rnd() * CROWD_COLOURS.length) | 0];
    ctx.fillRect(px, py, 2.4, 2.4);
  }
  // Roof lip.
  ctx.beginPath();
  ctx.moveTo(a.x, a.y - up);
  ctx.lineTo(b.x, b.y - up);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#eaf2fb';
  ctx.stroke();
}

function drawGoal(ctx, gx, dir) {
  // A goal at x = gx (pitch metres), posts at y = +/-GOAL_W/2. Drawn as a small
  // white frame with a net, standing on the diamond's left/right tip.
  const p1 = iso(gx, -GOAL_W / 2);
  const p2 = iso(gx, GOAL_W / 2);
  const back1 = iso(gx + dir * GOAL_D, -GOAL_W / 2);
  const back2 = iso(gx + dir * GOAL_D, GOAL_W / 2);
  const top1 = iso(gx, -GOAL_W / 2, GOAL_H);
  const top2 = iso(gx, GOAL_W / 2, GOAL_H);
  const btop1 = iso(gx + dir * GOAL_D, -GOAL_W / 2, GOAL_H);
  const btop2 = iso(gx + dir * GOAL_D, GOAL_W / 2, GOAL_H);
  // Net (back + sides), drawn first so the frame sits on top.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.moveTo(back1.x, back1.y);
  ctx.lineTo(back2.x, back2.y);
  ctx.lineTo(btop2.x, btop2.y);
  ctx.lineTo(btop1.x, btop1.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1;
  for (let t = 0.25; t < 1; t += 0.25) {
    const q1 = iso(gx + dir * GOAL_D, -GOAL_W / 2 + GOAL_W * t);
    const q2 = iso(gx + dir * GOAL_D, -GOAL_W / 2 + GOAL_W * t, GOAL_H);
    ctx.beginPath();
    ctx.moveTo(q1.x, q1.y);
    ctx.lineTo(q2.x, q2.y);
    ctx.stroke();
  }
  // Frame: two posts + crossbar, thick white.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(top1.x, top1.y);
  ctx.moveTo(p2.x, p2.y);
  ctx.lineTo(top2.x, top2.y);
  ctx.moveTo(top1.x, top1.y);
  ctx.lineTo(top2.x, top2.y);
  ctx.stroke();
  // Goal label above the crossbar.
  const mid = iso(gx, 0, GOAL_H + 4);
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,30,50,0.85)';
  ctx.fillText(gx < 0 ? 'MERROW' : 'HALCYON', mid.x, mid.y);
}

function drawFloodlight(ctx, x, y) {
  const base = iso(x, y);
  const top = { x: base.x, y: base.y - 118 };
  ctx.strokeStyle = '#33415c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(top.x, top.y);
  ctx.stroke();
  // Lamp head: a bright panel with four lamps.
  ctx.fillStyle = '#1d3557';
  ctx.fillRect(top.x - 22, top.y - 14, 44, 16);
  ctx.fillStyle = '#fff8d6';
  for (let i = 0; i < 4; i++) ctx.fillRect(top.x - 18 + i * 10, top.y - 11, 7, 10);
  // Light cone glow.
  const g = ctx.createRadialGradient(top.x, top.y, 4, top.x, top.y, 60);
  g.addColorStop(0, 'rgba(255,248,214,0.35)');
  g.addColorStop(1, 'rgba(255,248,214,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(top.x, top.y, 60, 0, Math.PI * 2);
  ctx.fill();
}

export function drawSkyline(ctx) {
  // Harbour-town strip behind the far (north) end: rooftops, a lighthouse and
  // the sea, drawn along the top of the frame.
  ctx.fillStyle = '#bfe3f2';
  ctx.fillRect(0, 0, 1280, 96);
  ctx.fillStyle = '#7fc4e8';
  ctx.fillRect(0, 78, 1280, 18);
  const rnd = mulberry(77);
  let x = 30;
  while (x < 1250) {
    const w = 34 + rnd() * 46;
    const h = 22 + rnd() * 34;
    ctx.fillStyle = ['#e8dcc8', '#d9c2a3', '#c8d8e8', '#f0e6d2'][(rnd() * 4) | 0];
    ctx.fillRect(x, 78 - h, w, h);
    ctx.fillStyle = '#8a5a3b';
    ctx.beginPath();
    ctx.moveTo(x, 78 - h);
    ctx.lineTo(x + w / 2, 78 - h - 12);
    ctx.lineTo(x + w, 78 - h);
    ctx.closePath();
    ctx.fill();
    x += w + 8;
  }
  // Lighthouse at the right end.
  ctx.fillStyle = '#e63946';
  ctx.fillRect(1180, 22, 14, 56);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(1180, 34, 14, 8);
  ctx.fillRect(1180, 52, 14, 8);
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath();
  ctx.arc(1187, 18, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1d3557';
  ctx.fillText('SOLSTICE PARK — HARBOUR TOWN', 30, 24);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#34506e';
  ctx.fillText('The Solstice Cup Final · bright daytime · 21,400 in the bowl', 30, 44);
}

export function drawPitch(ctx) {
  const L = PITCH_L / 2;
  const W = PITCH_W / 2;
  // Mowing stripes: alternating diagonal bands across the diamond.
  const corners = [iso(-L, -W), iso(L, -W), iso(L, W), iso(-L, W)];
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
  ctx.closePath();
  ctx.save();
  ctx.clip();
  for (let i = -8; i <= 8; i++) {
    const a = iso(-L + i * 13.125, -W);
    const b = iso(-L + i * 13.125, W);
    const c = iso(-L + (i + 1) * 13.125, W);
    const d = iso(-L + (i + 1) * 13.125, -W);
    ctx.fillStyle = i % 2 === 0 ? '#3da35a' : '#37924f';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
  }
  // White pitch surround (apron) so the diamond sits on a border.
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
  ctx.closePath();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  // Markings, all in pitch metres converted through iso().
  const line = (pts, width = 2.5) => {
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.lineWidth = width;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.stroke();
  };
  // Halfway line + centre circle.
  line([iso(0, -W), iso(0, W)]);
  ctx.beginPath();
  for (let t = 0; t <= 64; t++) {
    const a = (t / 64) * Math.PI * 2;
    const p = iso(Math.cos(a) * 9.15, Math.sin(a) * 9.15);
    if (t === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.stroke();
  const cc = iso(0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cc.x, cc.y, 3, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal areas and corner arcs, both ends.
  for (const s of [-1, 1]) {
    const box = (dx, dy) => iso(s * (L - dx), dy);
    line([box(16.5, -20.15), box(0, -20.15), box(0, 20.15), box(16.5, 20.15)]);
    line([box(5.5, -9.16), box(0, -9.16), box(0, 9.16), box(5.5, 9.16)]);
    const spot = iso(s * (L - 11), 0);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    for (let t = 0; t <= 24; t++) {
      const a = (-Math.PI / 3 + (t / 24) * (Math.PI * 2) / 3) * (s > 0 ? 1 : -1);
      const px = s * (L - 11) + Math.cos(a) * 9.15 * s;
      const py = Math.sin(a) * 9.15;
      if (Math.abs(px) > L - 16.5) continue;
      const p = iso(px, py);
      if (t === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.stroke();
    // Corner arcs.
    for (const cy of [-W, W]) {
      ctx.beginPath();
      for (let t = 0; t <= 12; t++) {
        const a = (t / 12) * Math.PI * 0.5;
        const px = s * L - s * Math.cos(a) * 1;
        const py = cy - Math.sign(cy) * Math.sin(a) * 1;
        const p = iso(px, py);
        if (t === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.stroke();
    }
  }
}

export function drawGoals(ctx) {
  drawGoal(ctx, -PITCH_L / 2, -1);
  drawGoal(ctx, PITCH_L / 2, 1);
}

export function drawStands(ctx) {
  // Four stand bands hugging the diamond's edges, drawn before the players so
  // the bowl reads behind the pitch. Each band is a parallelogram offset
  // outward from one edge, 34 px tall, crowded with spectator dots.
  const L = PITCH_L / 2 + 7;
  const W = PITCH_W / 2 + 7;
  const o = 26; // outward offset in screen px
  const h = 34;
  const N = (x, y, dx, dy) => ({ x: x + dx, y: y + dy });
  // North edge: from (-L,-W) to (L,-W) — the far edge, drawn highest.
  const n1 = iso(-L, -W);
  const n2 = iso(L, -W);
  drawStandBand(ctx, [N(n1.x, n1.y, 0, -o), N(n2.x, n2.y, 0, -o), N(n2.x, n2.y, 0, 0), N(n1.x, n1.y, 0, 0)], h, 11);
  // West edge: (-L,-W) to (-L,W).
  const w1 = iso(-L, -W);
  const w2 = iso(-L, W);
  drawStandBand(ctx, [N(w1.x, w1.y, -o, 0), N(w2.x, w2.y, -o, 0), N(w2.x, w2.y, 0, 0), N(w1.x, w1.y, 0, 0)], h, 22);
  // East edge: (L,-W) to (L,W).
  const e1 = iso(L, -W);
  const e2 = iso(L, W);
  drawStandBand(ctx, [N(e1.x, e1.y, o, 0), N(e2.x, e2.y, o, 0), N(e2.x, e2.y, 0, 0), N(e1.x, e1.y, 0, 0)], h, 33);
  // South edge: (-L,W) to (L,W) — the near edge, drawn last so it overlaps.
  const s1 = iso(-L, W);
  const s2 = iso(L, W);
  drawStandBand(ctx, [N(s1.x, s1.y, 0, o), N(s2.x, s2.y, 0, o), N(s2.x, s2.y, 0, 0), N(s1.x, s1.y, 0, 0)], h, 44);
  // Floodlights at the four corners.
  drawFloodlight(ctx, -L - 4, -W - 4);
  drawFloodlight(ctx, L + 4, -W - 4);
  drawFloodlight(ctx, -L - 4, W + 4);
  drawFloodlight(ctx, L + 4, W + 4);
  void CX;
  void CY;
  void SX;
  void SY;
  void SZ;
}
