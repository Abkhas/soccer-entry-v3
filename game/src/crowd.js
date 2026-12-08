// crowd.js — the crowd. A noise meter driven by match events: it rises on shots,
// spikes on goals, and falls during dull passages. On a goal the stands flash
// with camera dots and a GOAL! banner flies; confetti falls on the full-time
// frame. The meter is always on screen so the crowd's reaction is visible.

export function makeCrowd() {
  return {
    level: 42, // 0–100
    flash: 0, // seconds of camera-flash left
    banner: null, // { text, t } — t seconds remaining
    confetti: [], // {x, y, vx, vy, colour}
  };
}

export function crowdOnShot(crowd) {
  crowd.level = Math.min(100, crowd.level + 9);
}

export function crowdOnGoal(crowd, scorer) {
  crowd.level = 96;
  crowd.flash = 2.2;
  crowd.banner = { text: `GOAL! ${scorer}`, t: 3.0 };
  for (let i = 0; i < 90; i++) {
    crowd.confetti.push({
      x: 200 + Math.random() * 880,
      y: -10 - Math.random() * 80,
      vx: (Math.random() - 0.5) * 30,
      vy: 40 + Math.random() * 60,
      colour: ['#ffd60a', '#38b6e8', '#7b2fbe', '#ffffff', '#e63946'][(Math.random() * 5) | 0],
    });
  }
}

export function crowdOnSave(crowd) {
  crowd.level = Math.min(100, crowd.level + 5);
  crowd.flash = 0.8;
}

export function tickCrowd(crowd, dt) {
  // Drift back toward the murmur baseline when nothing happens.
  crowd.level += (42 - crowd.level) * 0.02 * dt;
  if (crowd.flash > 0) crowd.flash -= dt;
  if (crowd.banner) {
    crowd.banner.t -= dt;
    if (crowd.banner.t <= 0) crowd.banner = null;
  }
  for (const c of crowd.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
  }
  crowd.confetti = crowd.confetti.filter((c) => c.y < 730);
}

/** The crowd meter: a vertical bar on the right edge with a number. */
export function drawCrowdMeter(ctx, crowd) {
  const x = 1224;
  const y = 120;
  const h = 300;
  ctx.fillStyle = 'rgba(10,30,50,0.75)';
  ctx.beginPath();
  ctx.roundRect(x - 4, y - 26, 48, h + 44, 8);
  ctx.fill();
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CROWD', x + 20, y - 10);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x, y, 40, h);
  const fill = (h * crowd.level) / 100;
  ctx.fillStyle = crowd.level > 80 ? '#e63946' : crowd.level > 55 ? '#ffb703' : '#57cc5e';
  ctx.fillRect(x, y + h - fill, 40, fill);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(Math.round(crowd.level)), x + 20, y + h + 22);
  if (crowd.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.5, crowd.flash * 0.3)})`;
    ctx.fillRect(0, 0, 1280, 720);
  }
}

export function drawGoalBanner(ctx, crowd) {
  if (!crowd.banner) return;
  const a = Math.min(1, crowd.banner.t);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath();
  ctx.roundRect(440, 300, 400, 64, 12);
  ctx.fill();
  ctx.strokeStyle = '#1d3557';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1d3557';
  ctx.fillText(crowd.banner.text, 640, 344);
  ctx.restore();
}

export function drawConfetti(ctx, crowd) {
  for (const c of crowd.confetti) {
    ctx.fillStyle = c.colour;
    ctx.fillRect(c.x, c.y, 5, 8);
  }
}
