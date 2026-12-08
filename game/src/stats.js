// stats.js — the match stats and the proof panel. The proof screen does the
// arithmetic on screen: possession (adds to 100%), pass completion (made/attempted
// with the percentage), shots, shots on target, team stamina, and a shot map of
// dots on a mini-pitch whose count matches the shots total. Plus the formation
// fork and the pinch line: what the trailing team needs, and how long is left.

import { fmtClock } from './match_clock.js';
import { iso } from './iso.js';

export function makeStats() {
  return {
    possHal: 0, // possession seconds, HAL
    possMer: 0,
    passAttHal: 0,
    passMadeHal: 0,
    passAttMer: 0,
    passMadeMer: 0,
    shotsHal: 0,
    shotsMer: 0,
    onTargetHal: 0,
    onTargetMer: 0,
    shotMap: [], // {x, y, team, goal}
    scorers: [], // {name, team, minute}
  };
}

export function possessionPct(stats) {
  const total = stats.possHal + stats.possMer || 1;
  return {
    hal: Math.round((stats.possHal / total) * 100),
    mer: Math.round((stats.possMer / total) * 100),
  };
}

export function passPct(att, made) {
  return att === 0 ? 0 : Math.round((made / att) * 100);
}

/** Draw the mini-pitch shot map: one dot per shot, gold ring on a goal. */
export function drawShotMap(ctx, stats, x, y, w, h) {
  ctx.fillStyle = '#2d7a43';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 4);
  ctx.lineTo(x + w / 2, y + h - 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 14, 0, Math.PI * 2);
  ctx.stroke();
  for (const s of stats.shotMap) {
    // Shot origin in pitch metres -> mini-pitch position.
    const px = x + ((s.x + 52.5) / 105) * w;
    const py = y + ((s.y + 34) / 68) * h;
    ctx.fillStyle = s.team === 'HAL' ? '#ffffff' : '#e0aaff';
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = s.team === 'HAL' ? '#38b6e8' : '#7b2fbe';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (s.goal) {
      ctx.strokeStyle = '#ffd60a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('SHOT MAP — every shot, gold ring = goal', x + w / 2, y + h + 16);
}

/** The full proof panel (shot 3): big numbers over a dimmed pitch. */
export function drawProofPanel(ctx, match, stats, formation, subs) {
  const { score, clock } = match;
  // Dim the pitch behind the panel.
  ctx.fillStyle = 'rgba(8,24,44,0.82)';
  ctx.fillRect(0, 96, 1280, 624);
  const px = 170;
  const py = 120;
  const pw = 940;
  const ph = 540;
  ctx.fillStyle = '#0f2a44';
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('MATCH PROOF — THE NUMBERS SO FAR', 640, py + 40);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText(`HALCYON ${score.hal}–${score.mer} MERROW · ${fmtClock(clock.seconds)} · 2ND HALF`, 640, py + 70);

  const poss = possessionPct(stats);
  const rows = [
    ['POSSESSION', `${poss.hal}%`, `${poss.mer}%`],
    ['PASSES', `${stats.passMadeHal}/${stats.passAttHal} (${passPct(stats.passAttHal, stats.passMadeHal)}%)`, `${stats.passMadeMer}/${stats.passAttMer} (${passPct(stats.passAttMer, stats.passMadeMer)}%)`],
    ['SHOTS', String(stats.shotsHal), String(stats.shotsMer)],
    ['ON TARGET', String(stats.onTargetHal), String(stats.onTargetMer)],
    ['TEAM STAMINA', `${match.staminaHal}`, `${match.staminaMer}`],
  ];
  let ry = py + 118;
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#bfe3f2';
  ctx.textAlign = 'right';
  ctx.fillText('HALCYON', 560, ry);
  ctx.textAlign = 'left';
  ctx.fillText('MERROW', 720, ry);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('—', 640, ry);
  ry += 8;
  for (const [label, a, b] of rows) {
    ry += 34;
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#bfe3f2';
    ctx.textAlign = 'center';
    ctx.fillText(label, 640, ry - 6);
    ctx.font = 'bold 26px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(a, 560, ry + 18);
    ctx.textAlign = 'left';
    ctx.fillText(b, 720, ry + 18);
  }
  // Shot map, left-bottom of the panel.
  drawShotMap(ctx, stats, px + 40, py + 330, 300, 150);
  // Formation fork, right-bottom.
  const fx = px + 420;
  const fy = py + 330;
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('FORMATION — HALCYON', fx, fy + 4);
  const forms = ['4-3-3', '4-4-2', '5-3-2'];
  forms.forEach((f, i) => {
    const y = fy + 30 + i * 28;
    const inUse = f === formation;
    ctx.fillStyle = inUse ? '#ffd60a' : 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.roundRect(fx, y, 200, 22, 5);
    ctx.fill();
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = inUse ? '#1d3557' : '#ffffff';
    ctx.fillText(`${f}${inUse ? '  — IN USE' : ''}`, fx + 10, y + 16);
  });
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#bfe3f2';
  ctx.fillText(`Subs ready: ${subs.map((s) => `${s.name} (${s.role})`).join(' · ')}`, fx, fy + 126);
  ctx.fillText('Press 1 / 2 / 3 at half time to change shape · U to substitute', fx, fy + 146);
  // Pinch line.
  ctx.textAlign = 'center';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillStyle = '#ffd60a';
  const left = 90 * 60 - clock.seconds;
  ctx.fillText(
    `MERROW NEED 1 GOAL — ${fmtClock(left)} LEFT · STAMINA ${match.staminaMer}`,
    640,
    py + ph - 18,
  );
  void iso;
}
