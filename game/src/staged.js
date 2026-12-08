// staged.js — the four deterministic screenshot states. The live game plays for
// real (see main.js), but the screenshots are taken from fixed, reproducible
// states so the numbers are exact and re-captures are byte-identical. One match,
// one story: 10:27 0–0 → 58:03 1–0 → 74:41 1–1 → 90:00 FULL TIME 2–1.
// Scorers: TAM 54' (HAL), SOL 71' (MER), BRYN 89' (HAL).

import { CX, iso } from './iso.js';
import { drawPitch, drawGoals, drawSkyline, drawStands } from './pitch.js';
import { drawBall, makeBall } from './ball.js';
import { HAL_KIT, MER_KIT, drawPlayer, makePlayer } from './player.js';
import { FORMATIONS, HAL_ROSTER, HAL_SUBS, MER_ROSTER, MER_SUBS, SPOTS, applyFormation } from './formation.js';
import { drawCrowdMeter, drawGoalBanner, makeCrowd } from './crowd.js';
import { drawControlsBar, drawScoreboard, drawStaminaStrip } from './scoreboard.js';
import { drawProofPanel, makeStats } from './stats.js';
import { drawPassLane } from './passing.js';
import { drawShotMeter } from './shooting.js';
import { depth } from './iso.js';

function buildTeam(roster, team, formation, attackSign, staminaMap) {
  const players = roster.map((r) => makePlayer(team, r.name, r.number, r.role, 0, 0));
  applyFormation(players, formation, attackSign);
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.stamina = staminaMap && staminaMap[p.name] !== undefined ? staminaMap[p.name] : 88;
  }
  return players;
}

function sortDraw(players) {
  return [...players].sort((a, b) => depth(a.x, a.y) - depth(b.x, b.y));
}

function drawFrame(ctx, match, players, ball, opts = {}) {
  // Sky, skyline, stands, pitch, goals — the place.
  ctx.fillStyle = '#cfe8f5';
  ctx.fillRect(0, 0, 1280, 720);
  drawSkyline(ctx);
  drawStands(ctx);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players in depth order, then the ball.
  for (const p of sortDraw(players)) {
    drawPlayer(ctx, p, {
      controlled: opts.controlled === p,
      label: opts.labelled === p,
      showStamina: opts.staminaShown && opts.staminaShown.includes(p.name),
    });
  }
  if (ball) drawBall(ctx, ball);
  if (opts.dive) drawDivingKeeper(ctx, opts.dive);
  drawScoreboard(ctx, match);
  drawCrowdMeter(ctx, match.crowd);
  if (opts.controls) drawControlsBar(ctx);
  if (opts.staminaStrip) drawStaminaStrip(ctx, players.filter((p) => p.team === 'HAL'), 'HALCYON STAMINA');
  drawGoalBanner(ctx, match.crowd);
}

/** The keeper fully extended mid-dive: horizontal figure at the goal mouth. */
function drawDivingKeeper(ctx, d) {
  const p = iso(d.x, d.y, 0);
  ctx.save();
  ctx.translate(p.x, p.y - 10);
  ctx.rotate(d.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body stretched horizontal: legs, torso, arms reaching.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16, 2);
  ctx.lineTo(-4, 0);
  ctx.stroke();
  ctx.fillStyle = '#7b2fbe';
  ctx.beginPath();
  ctx.roundRect(-8, -6, 18, 12, 5);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(8, -2);
  ctx.lineTo(24, -6);
  ctx.moveTo(8, 3);
  ctx.lineTo(24, 2);
  ctx.stroke();
  // Head.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(12, -2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Gloves.
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath();
  ctx.arc(26, -6, 3.5, 0, Math.PI * 2);
  ctx.arc(26, 2, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // "FULL STRETCH" tag.
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e63946';
  ctx.fillText('KEEPER AT FULL STRETCH', p.x, p.y + 26);
}

/** Shared match shell for a staged shot. */
function stageMatch(scoreHal, scoreMer, seconds, half, phase, crowdLevel, staminaHal, staminaMer) {
  const crowd = makeCrowd();
  crowd.level = crowdLevel;
  return {
    score: { hal: scoreHal, mer: scoreMer },
    clock: { seconds, half, phase, phaseT: 0 },
    crowd,
    staminaHal,
    staminaMer,
  };
}

// ---- Shot 1: cover, 10:27, 0–0. Ball rising to the top corner, keeper diving. ----
function renderCover(ctx) {
  const match = stageMatch(0, 0, 10 * 60 + 27, 1, 'play', 42, 84, 82);
  const hal = buildTeam(HAL_ROSTER, 'HAL', '4-3-3', 1, { TAM: 88, BRYN: 84, WREN: 91, SOLACE: 86 });
  const mer = buildTeam(MER_ROSTER, 'MER', '4-3-3', -1, { SOL: 87, PIKE: 90, VANE: 85 });
  // The moment: BRYN has volleyed from the edge of the box; the ball is rising
  // to the top corner; ANCHOR is fully extended mid-dive.
  const bryn = hal.find((p) => p.name === 'BRYN');
  bryn.x = 38;
  bryn.y = -8;
  bryn.stamina = 84;
  const tam = hal.find((p) => p.name === 'TAM');
  tam.x = 30;
  tam.y = 6;
  const anchor = mer.find((p) => p.name === 'ANCHOR');
  anchor.x = 50.5;
  anchor.y = -1;
  const ball = makeBall();
  ball.x = 47.5;
  ball.y = -2.6;
  ball.z = 2.8;
  ball.vx = 14;
  ball.vy = -2;
  ball.vz = 3;
  for (let i = 0; i < 12; i++) ball.trail.push({ x: 47.5 - i * 1.1, y: -2.6 + i * 0.35, z: Math.max(0, 2.8 - i * 0.24) });
  // A MERROW defender closing in, one HAL midfielder supporting.
  const shale = mer.find((p) => p.name === 'SHALE');
  shale.x = 42;
  shale.y = 4;
  const wren = hal.find((p) => p.name === 'WREN');
  wren.x = 22;
  wren.y = -14;
  const players = [...hal, ...mer].filter((p) => p !== anchor);
  drawFrame(ctx, match, players, ball, {
    controls: true,
    staminaStrip: true,
    labelled: bryn,
    dive: { x: 50.5, y: -1, angle: -0.5 },
  });
  // Shot caption: the story in one line, on a dark pill so it reads anywhere.
  ctx.fillStyle = 'rgba(10,30,50,0.85)';
  ctx.beginPath();
  ctx.roundRect(400, 156, 480, 26, 8);
  ctx.fill();
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('BRYN VOLLEYS — BALL RISING TO THE TOP CORNER', 640, 174);
  // Caption + numbers strip on the cover, on dark pills.
  ctx.fillStyle = 'rgba(10,30,50,0.85)';
  ctx.beginPath();
  ctx.roundRect(380, 608, 520, 26, 8);
  ctx.fill();
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('POSS 54–46 · PASSES HAL 24/28 · MER 20/24 · SHOTS 1–0', 640, 626);
  void CX;
  void HAL_KIT;
  void MER_KIT;
}

// ---- Shot 2: live play / depth, 58:03, 1–0. Pressing + charged pass. ----
function renderPress(ctx) {
  const match = stageMatch(1, 0, 58 * 60 + 3, 2, 'play', 58, 71, 66);
  match.scorers = [{ name: 'TAM', team: 'HAL', minute: 54 }];
  const hal = buildTeam(HAL_ROSTER, 'HAL', '4-3-3', 1, { TAM: 58, WREN: 74, SOLACE: 91, BRYN: 63, MARIN: 77 });
  const mer = buildTeam(MER_ROSTER, 'MER', '4-3-3', -1, { SOL: 66, VANE: 70, PIKE: 59 });
  // WREN has the ball in midfield, charging a pass to TAM; KOVAC... no — VANE
  // is pressing him, ringed and tagged.
  const wren = hal.find((p) => p.name === 'WREN');
  wren.x = -6;
  wren.y = -4;
  wren.stamina = 74;
  wren.hasBall = true;
  const tam = hal.find((p) => p.name === 'TAM');
  tam.x = 18;
  tam.y = -16;
  tam.stamina = 58;
  const vane = mer.find((p) => p.name === 'VANE');
  vane.x = -2;
  vane.y = -2;
  vane.pressing = true;
  vane.stamina = 70;
  const sol = mer.find((p) => p.name === 'SOL');
  sol.x = 8;
  sol.y = 10;
  sol.stamina = 66;
  const ball = makeBall();
  ball.x = wren.x;
  ball.y = wren.y;
  const players = [...hal, ...mer];
  drawFrame(ctx, match, players, ball, {
    controls: true,
    controlled: wren,
    staminaShown: ['TAM', 'WREN', 'SOL', 'SOLACE'],
  });
  // Pass lane + power meter, mid-charge at 62%.
  const from = iso(wren.x, wren.y, 0);
  const to = iso(tam.x, tam.y, 0);
  drawPassLane(ctx, from, to, 0.62);
  // Caption + numbers strip, on dark pills.
  ctx.fillStyle = 'rgba(10,30,50,0.85)';
  ctx.beginPath();
  ctx.roundRect(360, 156, 560, 26, 8);
  ctx.fill();
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('WREN CHARGES A PASS TO TAM — VANE PRESSES, PAYING STAMINA', 640, 174);
  ctx.fillStyle = 'rgba(10,30,50,0.85)';
  ctx.beginPath();
  ctx.roundRect(300, 608, 680, 26, 8);
  ctx.fill();
  ctx.font = 'bold 12px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('GOAL TAM 54′ · PASSES HAL 96/112 · MER 78/96 · SHOTS 4–2 · PRESSING COSTS STAMINA', 640, 626);
}

// ---- Shot 3: proof screen, 74:41, 1–1. Big numbers, shot map, fork. ----
function renderProof(ctx) {
  const match = stageMatch(1, 1, 74 * 60 + 41, 2, 'play', 64, 63, 59);
  const stats = makeStats();
  stats.possHal = 3360;
  stats.possMer = 2640;
  stats.passAttHal = 152;
  stats.passMadeHal = 131;
  stats.passAttMer = 129;
  stats.passMadeMer = 104;
  stats.shotsHal = 7;
  stats.shotsMer = 4;
  stats.onTargetHal = 5;
  stats.onTargetMer = 2;
  stats.shotMap = [
    { x: 30, y: -8, team: 'HAL', goal: false },
    { x: 38, y: 4, team: 'HAL', goal: false },
    { x: 44, y: -2, team: 'HAL', goal: true },
    { x: 26, y: 12, team: 'HAL', goal: false },
    { x: 40, y: -14, team: 'HAL', goal: false },
    { x: 34, y: 2, team: 'HAL', goal: false },
    { x: 46, y: 6, team: 'HAL', goal: false },
    { x: -28, y: 6, team: 'MER', goal: false },
    { x: -36, y: -4, team: 'MER', goal: false },
    { x: -42, y: 2, team: 'MER', goal: true },
    { x: -30, y: -12, team: 'MER', goal: false },
  ];
  // Dimmed pitch behind the panel: draw the frame, then the panel on top.
  const hal = buildTeam(HAL_ROSTER, 'HAL', '4-3-3', 1);
  const mer = buildTeam(MER_ROSTER, 'MER', '4-3-3', -1);
  const ball = makeBall();
  ball.x = 10;
  ball.y = 6;
  ctx.fillStyle = '#cfe8f5';
  ctx.fillRect(0, 0, 1280, 720);
  drawSkyline(ctx);
  drawStands(ctx);
  drawPitch(ctx);
  drawGoals(ctx);
  for (const p of sortDraw([...hal, ...mer])) drawPlayer(ctx, p, {});
  drawBall(ctx, ball);
  // No scoreboard here: the panel header carries score + clock, and the board
  // would poke out from behind the panel.
  drawCrowdMeter(ctx, match.crowd);
  drawProofPanel(ctx, match, stats, '4-3-3', HAL_SUBS);
}

// ---- Shot 4: full time, 90:00, 2–1. Extra-large bold scoreline. ----
function renderFulltime(ctx) {
  const match = stageMatch(2, 1, 90 * 60, 2, 'fulltime', 95, 58, 54);
  const crowd = match.crowd;
  // No GOAL banner and no flash here: the banner would sit behind the big
  // scoreline digits and the flash would wash the scoreboard.
  // Seeded confetti so re-captures are byte-identical.
  let seed = 20261208;
  const rnd = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 120; i++) {
    crowd.confetti.push({
      x: 150 + rnd() * 980,
      y: 100 + rnd() * 420,
      vx: 0,
      vy: 0,
      colour: ['#ffd60a', '#38b6e8', '#7b2fbe', '#ffffff', '#e63946'][(i * 7) % 5],
    });
  }
  const hal = buildTeam(HAL_ROSTER, 'HAL', '4-3-3', 1, { BRYN: 58, TAM: 51, WREN: 72 });
  const mer = buildTeam(MER_ROSTER, 'MER', '4-3-3', -1, { SOL: 54, VANE: 61 });
  // Celebrating HAL players near the corner; ANCHOR on the ground.
  const bryn = hal.find((p) => p.name === 'BRYN');
  bryn.x = 34;
  bryn.y = -12;
  bryn.stamina = 58;
  const tam = hal.find((p) => p.name === 'TAM');
  tam.x = 28;
  tam.y = -4;
  tam.stamina = 51;
  const anchor = mer.find((p) => p.name === 'ANCHOR');
  anchor.x = 50.5;
  anchor.y = 2;
  const ball = makeBall();
  ball.x = 51;
  ball.y = -2;
  ball.z = 0;
  const players = [...hal, ...mer].filter((p) => p !== anchor);
  drawFrame(ctx, match, players, ball, { staminaShown: ['BRYN', 'TAM', 'SOL'] });
  // Full-time panel: dim, then the verdict in extra-large bold digits.
  ctx.fillStyle = 'rgba(8,24,44,0.78)';
  ctx.fillRect(0, 150, 1280, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('FULL TIME', 640, 220);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('HALCYON  vs  MERROW', 640, 268);
  // The scoreline itself: extra-large, bold, gold — unmistakable at thumbnail.
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 120px sans-serif';
  ctx.fillText('2 – 1', 640, 400);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('SCORERS:  TAM 54′  ·  SOL 71′  ·  BRYN 89′', 640, 448);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#bfe3f2';
  ctx.fillText('HALCYON WIN THE SOLSTICE CUP — CROWD 95 · STAMINA HAL 58 · MER 54', 640, 486);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PRESS R TO PLAY AGAIN', 640, 530);
  // Confetti over the panel.
  for (const c of crowd.confetti) {
    ctx.fillStyle = c.colour;
    ctx.fillRect(c.x, c.y, 5, 8);
  }
  void FORMATIONS;
  void SPOTS;
}

export const STAGED_SHOTS = { cover: renderCover, press: renderPress, proof: renderProof, fulltime: renderFulltime };

export function renderStagedShot(ctx, name) {
  const fn = STAGED_SHOTS[name];
  if (!fn) throw new Error(`unknown staged shot: ${name}`);
  fn(ctx);
}
