// main.js — boot, game loop and wiring only. The live match plays for real:
// kick-off, halves, halftime with a formation fork, full time, goals, restarts,
// pressing, charged passing and shooting, stamina, and a crowd that reacts.
// Staged screenshots are rendered by staged.js when ?shot= is present.

import { PITCH_L, PITCH_W, clampPitch, iso } from './iso.js';
import { drawGoals, drawPitch, drawSkyline, drawStands } from './pitch.js';
import { fmtClock, halfLabel, makeClock, startSecondHalf, tickClock } from './match_clock.js';
import { ballSpeed, drawBall, kickBall, makeBall, stepBall } from './ball.js';
import { drawPlayer, makePlayer } from './player.js';
import { HAL_ROSTER, HAL_SUBS, MER_ROSTER, MER_SUBS, applyFormation, substitute } from './formation.js';
import { crowdOnGoal, crowdOnSave, crowdOnShot, drawConfetti, drawCrowdMeter, drawGoalBanner, makeCrowd, tickCrowd } from './crowd.js';
import { drawControlsBar, drawScoreboard, drawStaminaStrip } from './scoreboard.js';
import { drawProofPanel, makeStats, passPct, possessionPct } from './stats.js';
import { drawPassLane, pickReceiver, releasePass } from './passing.js';
import { drawShotMeter, releaseShot } from './shooting.js';
import { decideSave, nearestTo, resetKickoff, stepTeamAI, stepTeammates } from './team_ai.js';
import { HALFTIME_RECOVERY, MOVE_DRAIN, PRESS_DRAIN, SPRINT_DRAIN, accuracyFromStamina, halftimeRecovery, mostDrained, recoverStamina, spendStamina, teamStamina } from './stamina.js';
import { attachInput, endFrameInput, makeInput, mouseAim, moveVector } from './input.js';
import { playCrowdSwell, playKick, playWhistle } from './audio.js';
import { renderStagedShot } from './staged.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const fast = params.get('fast') === '1';
const CLOCK_RATE = fast ? 600 : 15;

function rng() {
  return Math.random();
}

function buildSquad(roster, team, attackSign) {
  const players = roster.map((r) => makePlayer(team, r.name, r.number, r.role, 0, 0));
  applyFormation(players, '4-3-3', attackSign);
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.stamina = 78 + Math.random() * 20;
  }
  return players;
}

const match = {
  score: { hal: 0, mer: 0 },
  clock: makeClock(),
  crowd: makeCrowd(),
  formation: '4-3-3',
  subsHal: [...HAL_SUBS],
  subsMer: [...MER_SUBS],
  staminaHal: 88,
  staminaMer: 88,
};
const stats = makeStats();
const hal = buildSquad(HAL_ROSTER, 'HAL', 1);
const mer = buildSquad(MER_ROSTER, 'MER', -1);
const ball = makeBall();
const input = makeInput();
attachInput(input, canvas);

let controlled = hal.find((p) => p.number === 10);
let carrier = null;
let phaseMessage = 'KICK OFF — HALCYON TO START';
let messageT = 3;
let pressT = 0;
let showProof = false;
let pressGrace = 0; // real seconds after a kickoff during which nobody presses

function startKickoff(team) {
  resetKickoff(hal, mer, team);
  carrier = (team === 'HAL' ? hal : mer).find((p) => p.role === 'FW' && p.number === 9) || null;
  ball.x = 0;
  ball.y = -1.5;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  match.clock.phase = 'play';
  match.clock.phaseT = 0;
  pressGrace = 4; // let the kick-off team settle before anyone presses
  controlled = nearestTo(hal, ball.x, ball.y);
}

function goalScored(team, scorer) {
  match.score[team === 'HAL' ? 'hal' : 'mer']++;
  const minute = Math.floor(match.clock.seconds / 60);
  stats.scorers.push({ name: scorer, team, minute });
  const lastShot = [...stats.shotMap].reverse().find((s) => s.team === team);
  if (lastShot) lastShot.goal = true;
  crowdOnGoal(match.crowd, `${scorer} ${minute}′`);
  playCrowdSwell();
  playWhistle();
  match.clock.phase = 'goal';
  match.clock.phaseT = 0;
  phaseMessage = `GOAL! ${scorer} — HALCYON ${match.score.hal}–${match.score.mer} MERROW`;
  messageT = 3;
  carrier = null;
  for (const p of [...hal, ...mer]) p.hasBall = false;
}

function restartGoalKick(defendingTeam) {
  const keeper = (defendingTeam === 'HAL' ? hal : mer).find((p) => p.role === 'GK');
  ball.x = keeper.x + (defendingTeam === 'HAL' ? 4 : -4);
  ball.y = keeper.y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  keeper.hasBall = true;
  carrier = keeper;
  match.clock.phase = 'play';
}

function checkGoalLine() {
  const L = PITCH_L / 2;
  if (ball.z > 2.44) return; // over the bar
  if (ball.x > L && Math.abs(ball.y) < 3.66) {
    goalScored('HAL', carrier ? carrier.name : 'TAM');
  } else if (ball.x < -L && Math.abs(ball.y) < 3.66) {
    goalScored('MER', 'SOL');
  } else if (Math.abs(ball.x) > L || Math.abs(ball.y) > PITCH_W / 2) {
    // Out of play: goal kick to the defending team.
    restartGoalKick(ball.x > 0 ? 'MER' : 'HAL');
  }
}

function updateCarrier(dt) {
  // The ball sticks to its carrier's feet; a loose ball can be picked up.
  if (carrier) {
    ball.x = carrier.x;
    ball.y = carrier.y;
    ball.z = 0;
    return;
  }
  if (ball.z === 0 && ballSpeed(ball) < 3) {
    const near = [...hal, ...mer].find((p) => Math.hypot(p.x - ball.x, p.y - ball.y) < 1.4);
    if (near) {
      near.hasBall = true;
      carrier = near;
    }
  }
}

function humanTurn(dt) {
  if (match.clock.phase !== 'play') return;
  const mv = moveVector(input);
  const sprinting = input.keys.has('Shift') && mv.active && controlled.stamina > 5;
  if (mv.active) {
    // Move in pitch space: WASD maps to the diamond's axes. Normalise after
    // the transform so a diagonal (D+S) is no faster than a straight run.
    let mx = (mv.x + mv.y) * 0.7;
    let my = (mv.y - mv.x) * 0.7;
    const ml = Math.hypot(mx, my) || 1;
    mx /= ml;
    my /= ml;
    const sp = sprinting ? 9.5 : 7;
    controlled.x += mx * sp * dt;
    controlled.y += my * sp * dt;
    const c = clampPitch(controlled.x, controlled.y);
    controlled.x = c.x;
    controlled.y = c.y;
    spendStamina(controlled, (sprinting ? SPRINT_DRAIN : MOVE_DRAIN) * dt);
  } else {
    recoverStamina(controlled, dt);
  }
  // Switch player.
  if (input.pressed.has('q')) {
    controlled = nearestTo(hal.filter((p) => p.role !== 'GK'), ball.x, ball.y);
  }
  // Press / tackle: Shift near the ball when defending.
  if (carrier && carrier.team === 'MER' && input.keys.has('Shift')) {
    const d = Math.hypot(controlled.x - ball.x, controlled.y - ball.y);
    if (d < 2.2) {
      controlled.pressing = true;
      spendStamina(controlled, PRESS_DRAIN * dt);
      pressT += dt;
      if (pressT > 0.6 && controlled.stamina > 25) {
        carrier.hasBall = false;
        carrier = controlled;
        controlled.hasBall = true;
        pressT = 0;
      }
    } else pressT = 0;
  } else {
    controlled.pressing = false;
    pressT = 0;
  }
  // Charged pass: hold Space, release to pass toward the mouse aim.
  // Losing the ball cancels any charge in progress.
  if (carrier !== controlled) {
    input.passCharging = false;
    input.passPower = 0;
    input.shotCharging = false;
    input.shotPower = 0;
  }
  if (carrier === controlled) {
    if (input.keys.has(' ') && !input.shotCharging) {
      input.passCharging = true;
      input.passPower = Math.min(1, input.passPower + dt / 0.8);
    } else if (input.passCharging) {
      const aim = mouseAim(input);
      const receiver = pickReceiver(hal, controlled, aim.x, aim.y);
      const res = releasePass(ball, controlled, receiver, input.passPower, rng);
      stats.passAttHal++;
      const made = Math.hypot(res.targetX - receiver.x, res.targetY - receiver.y) < 4;
      if (made) stats.passMadeHal++;
      carrier.hasBall = false;
      carrier = null;
      controlled = receiver;
      input.passCharging = false;
      input.passPower = 0;
      playKick();
    }
    // Charged shot: hold X or mouse, release to shoot at the aim.
    if ((input.keys.has('x') || input.mouse.down) && !input.passCharging) {
      input.shotCharging = true;
      input.shotPower = Math.min(1, input.shotPower + dt / 0.9);
    } else if (input.shotCharging) {
      const aim = mouseAim(input);
      const rec = releaseShot(ball, controlled, aim.x, aim.y, input.shotPower);
      stats.shotsHal++;
      stats.shotMap.push({ x: ball.x, y: ball.y, team: 'HAL', goal: false });
      crowdOnShot(match.crowd);
      carrier.hasBall = false;
      carrier = null;
      input.shotCharging = false;
      input.shotPower = 0;
      playKick();
      void rec;
    }
  }
}

function update(dt) {
  // Global keys.
  if (input.pressed.has('r')) {
    location.reload();
    return;
  }
  if (input.pressed.has('p')) showProof = !showProof;
  // Halftime fork.
  if (match.clock.phase === 'halftime') {
    if (input.pressed.has('1') || input.pressed.has('2') || input.pressed.has('3')) {
      const f = input.pressed.has('1') ? '4-3-3' : input.pressed.has('2') ? '4-4-2' : '5-3-2';
      match.formation = f;
      applyFormation(hal, f, 1);
      halftimeRecovery(hal);
      halftimeRecovery(mer);
      phaseMessage = `FORMATION ${f} — STAMINA +${HALFTIME_RECOVERY}`;
      messageT = 2;
    }
    if (input.pressed.has('u')) {
      const tired = mostDrained(hal);
      if (tired) {
        const sub = substitute(hal, match.subsHal, tired);
        if (sub) phaseMessage = `SUB: ${sub.name} ON FOR ${tired.name}`;
        messageT = 2;
      }
    }
    if (input.pressed.has('Enter')) {
      startSecondHalf(match.clock);
      startKickoff('MER');
    }
    return;
  }
  if (match.clock.phase === 'fulltime') return;
  if (match.clock.phase === 'goal') {
    match.clock.phaseT += dt;
    if (match.clock.phaseT > 2.5) startKickoff(match.score.hal > match.score.mer ? 'MER' : 'HAL');
    return;
  }
  if (match.clock.phase === 'kickoff') {
    match.clock.phaseT += dt;
    if (match.clock.phaseT > 1.2) {
      match.clock.phase = 'play';
      playWhistle();
    }
  }
  const ev = tickClock(match.clock, dt, CLOCK_RATE);
  if (ev === 'halftime') {
    halftimeRecovery(hal);
    halftimeRecovery(mer);
    playWhistle(true);
    phaseMessage = 'HALF TIME — PICK A FORMATION: 1 = 4-3-3 · 2 = 4-4-2 · 3 = 5-3-2 · U = SUB · ENTER = RESUME';
    messageT = 999;
    return;
  }
  if (ev === 'fulltime') {
    playWhistle(true);
    playCrowdSwell();
    phaseMessage = 'FULL TIME';
    messageT = 999;
    return;
  }
  // Possession clock.
  if (carrier) {
    if (carrier.team === 'HAL') stats.possHal += dt;
    else stats.possMer += dt;
  }
  humanTurn(dt);
  if (pressGrace > 0) pressGrace -= dt;
  stepTeamAI(mer, hal, ball, dt, rng, pressGrace > 0);
  stepTeammates(hal, ball, controlled, dt, rng);
  // Sync the carrier with whoever actually holds the ball (the AI may have
  // won it, or a loose ball may have been picked up).
  const ballOwner = [...hal, ...mer].find((p) => p.hasBall);
  if (ballOwner) carrier = ballOwner;
  else if (carrier && !carrier.hasBall) carrier = null;
  // MER shots: when a MER carrier gets near the HAL goal, shoot sometimes.
  const merCarrier = mer.find((p) => p.hasBall);
  if (merCarrier && merCarrier.x < -38 && rng() < dt * 0.5) {
    const aimY = (rng() - 0.5) * 6;
    releaseShot(ball, merCarrier, -PITCH_L / 2, aimY, 0.6 + rng() * 0.3);
    stats.shotsMer++;
    stats.shotMap.push({ x: ball.x, y: ball.y, team: 'MER', goal: false });
    merCarrier.hasBall = false;
    carrier = null;
    crowdOnShot(match.crowd);
  }
  // Keeper save resolution for shots on goal (passes never trigger it).
  if (ball.isShot && !carrier && ball.lastShot === null && Math.abs(ball.x) > 44 && ball.z < 2.44) {
    const target = ball.x > 0 ? 'HAL' : 'MER';
    const power = Math.min(1, ballSpeed(ball) / 30);
    const result = decideSave(ball, power, rng);
    if (result === 'save') {
      crowdOnSave(match.crowd);
      // Keeper smothers it: ball dead, goal kick.
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      restartGoalKick(target);
      return;
    }
  }
  stepBall(ball, dt);
  updateCarrier(dt);
  checkGoalLine();
  tickCrowd(match.crowd, dt);
  if (messageT > 0) messageT -= dt;
  match.staminaHal = teamStamina(hal);
  match.staminaMer = teamStamina(mer);
}

function drawHalftimePanel() {
  ctx.fillStyle = 'rgba(8,24,44,0.85)';
  ctx.fillRect(0, 150, 1280, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText('HALF TIME — HALCYON 1–0 MERROW'.replace('1–0', `${match.score.hal}–${match.score.mer}`), 640, 220);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('PICK A FORMATION', 640, 280);
  const forms = ['4-3-3', '4-4-2', '5-3-2'];
  forms.forEach((f, i) => {
    const y = 310 + i * 44;
    const inUse = f === match.formation;
    ctx.fillStyle = inUse ? '#ffd60a' : 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.roundRect(490, y, 300, 36, 8);
    ctx.fill();
    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = inUse ? '#1d3557' : '#ffffff';
    ctx.fillText(`${i + 1} — ${f}${inUse ? '  ·  IN USE' : ''}`, 640, y + 25);
  });
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#bfe3f2';
  ctx.fillText(`Subs ready: ${match.subsHal.map((s) => `${s.name} (${s.role})`).join(' · ')} — press U to substitute the most drained player`, 640, 470);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('PRESS ENTER TO START THE SECOND HALF', 640, 510);
}

function drawFulltimePanel() {
  ctx.fillStyle = 'rgba(8,24,44,0.82)';
  ctx.fillRect(0, 150, 1280, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('FULL TIME', 640, 220);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('HALCYON  vs  MERROW', 640, 268);
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 120px sans-serif';
  ctx.fillText(`${match.score.hal} – ${match.score.mer}`, 640, 400);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  const scorers = stats.scorers.map((s) => `${s.name} ${s.minute}′`).join('  ·  ') || 'NO GOALS';
  ctx.fillText(`SCORERS: ${scorers}`, 640, 448);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#bfe3f2';
  ctx.fillText(`CROWD ${Math.round(match.crowd.level)} · STAMINA HAL ${match.staminaHal} · MER ${match.staminaMer}`, 640, 486);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PRESS R TO PLAY AGAIN', 640, 530);
}

function render() {
  ctx.fillStyle = '#cfe8f5';
  ctx.fillRect(0, 0, 1280, 720);
  drawSkyline(ctx);
  drawStands(ctx);
  drawPitch(ctx);
  drawGoals(ctx);
  const all = [...hal, ...mer].sort((a, b) => a.x + a.y - (b.x + b.y));
  for (const p of all) {
    drawPlayer(ctx, p, {
      controlled: p === controlled && match.clock.phase === 'play',
      label: p === carrier,
      showStamina: p === controlled || p.pressing,
    });
  }
  drawBall(ctx, ball);
  // Pass / shot charge overlays.
  if (input.passCharging && carrier === controlled) {
    const aim = mouseAim(input);
    const receiver = pickReceiver(hal, controlled, aim.x, aim.y);
    const from = iso(controlled.x, controlled.y, 0);
    const to = iso(receiver.x, receiver.y, 0);
    drawPassLane(ctx, from, to, input.passPower);
  }
  if (input.shotCharging && carrier === controlled) {
    const aim = mouseAim(input);
    const from = iso(controlled.x, controlled.y, 0);
    const to = iso(aim.x, aim.y, 0);
    drawShotMeter(ctx, from, input.shotPower, to);
  }
  drawScoreboard(ctx, match);
  drawCrowdMeter(ctx, match.crowd);
  drawControlsBar(ctx);
  drawStaminaStrip(ctx, hal, 'HALCYON STAMINA');
  drawGoalBanner(ctx, match.crowd);
  drawConfetti(ctx, match.crowd);
  // Phase message.
  if (messageT > 0 && match.clock.phase !== 'fulltime') {
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1d3557';
    ctx.fillText(phaseMessage, 640, 622);
  }
  if (match.clock.phase === 'halftime') drawHalftimePanel();
  if (match.clock.phase === 'fulltime') drawFulltimePanel();
  if (showProof) {
    drawProofPanel(ctx, match, stats, match.formation, match.subsHal);
  }
  // Expose state for the playtest driver.
  window.__match = {
    score: match.score,
    clock: match.clock.seconds,
    phase: match.clock.phase,
    half: match.clock.half,
    formation: match.formation,
    ball: { x: ball.x, y: ball.y, z: ball.z },
    controlled: controlled ? controlled.name : null,
    carrier: carrier ? carrier.name : null,
    stats: {
      poss: possessionPct(stats),
      passHal: `${stats.passMadeHal}/${stats.passAttHal}`,
      shotsHal: stats.shotsHal,
      shotsMer: stats.shotsMer,
      scorers: stats.scorers,
    },
  };
  window.__ready = true;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  endFrameInput(input);
  requestAnimationFrame(frame);
}

if (shotName) {
  // Staged screenshot: one deterministic render, no loop.
  renderStagedShot(ctx, shotName);
  window.__ready = true;
  window.__staged = shotName;
} else {
  startKickoff('HAL');
  requestAnimationFrame(frame);
}

void fmtClock;
void halfLabel;
void passPct;
void accuracyFromStamina;
void HALFTIME_RECOVERY;
