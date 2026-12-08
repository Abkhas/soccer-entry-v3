// team_ai.js — both teams' positioning. Teammates hold their formation shape and
// make runs into space; opponents press the carrier (a costly state, gated by
// stamina), hold a defensive line, and track back. The goalkeeper stays on the
// goal line and dives at shots — one save roll per shot, never one per frame.

import { PITCH_L, PITCH_W, clampPitch } from './iso.js';
import { moveToward } from './player.js';
import { PRESS_DRAIN, spendStamina } from './stamina.js';

/** The nearest player of a team to a point. */
export function nearestTo(players, x, y) {
  let best = null;
  let bd = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

/** Keeper positioning: on the line, shading toward the ball. */
export function keeperPosition(keeper, ball, goalX) {
  const shade = Math.max(-3, Math.min(3, ball.y * 0.35));
  const kx = goalX + (goalX < 0 ? 1.5 : -1.5);
  keeper.x += (kx - keeper.x) * 0.1;
  keeper.y += (shade - keeper.y) * 0.1;
}

/**
 * Decide a save for a shot that is heading at the goal: one roll per shot.
 * Returns 'save' | 'goal' | 'miss' (miss = the shot is off target anyway).
 * A hard shot (power > 0.8) beats the keeper more often; a weak one is caught.
 */
export function decideSave(ball, power, rng) {
  if (ball.lastShot && ball.lastShot.decided) return ball.lastShot.result;
  const r = rng();
  let result;
  if (power > 0.85) result = r < 0.45 ? 'save' : 'goal';
  else if (power > 0.6) result = r < 0.6 ? 'save' : 'goal';
  else result = r < 0.85 ? 'save' : 'goal';
  ball.lastShot = { decided: true, result, power };
  return result;
}

/** Step the AI for one team (the team not controlled by the human). */
export function stepTeamAI(team, opponents, ball, dt, rng, pressGrace = false) {
  const carrier = opponents.find((p) => p.hasBall) || null;
  const keeper = team.find((p) => p.role === 'GK');
  const goalX = team[0].team === 'HAL' ? -PITCH_L / 2 : PITCH_L / 2;
  if (keeper) keeperPosition(keeper, ball, goalX);

  for (const p of team) {
    if (p.role === 'GK') continue;
    // Pressing: the nearest outfield player chases the carrier when the ball is
    // in their half and they have stamina to spend. Never right after a kickoff.
    const distBall = Math.hypot(p.x - ball.x, p.y - ball.y);
    const nearest = nearestTo(team.filter((q) => q.role !== 'GK'), ball.x, ball.y);
    if (p === nearest && carrier && distBall < 26 && p.stamina > 25 && !pressGrace) {
      p.pressing = true;
      spendStamina(p, PRESS_DRAIN * dt);
      moveToward(p, ball.x, ball.y, dt, 8.2);
      // Win the ball after sustained pressure (not instantly).
      if (distBall < 1.6) {
        p.pressT = (p.pressT || 0) + dt;
        if (p.pressT > 0.6) {
          carrier.hasBall = false;
          p.hasBall = true;
          p.pressT = 0;
        }
      } else {
        p.pressT = 0;
      }
      continue;
    }
    p.pressing = false;
    p.pressT = 0;
    // Otherwise hold the formation shape, shifting toward the ball's side.
    const shiftX = Math.max(-8, Math.min(8, ball.x * 0.18));
    const shiftY = Math.max(-5, Math.min(5, ball.y * 0.15));
    // Make runs: a forward drifts into space when their team has the ball.
    let tx = p.homeX + shiftX;
    let ty = p.homeY + shiftY;
    const ownBall = team.some((q) => q.hasBall);
    if (ownBall && p.role === 'FW') {
      tx += (p.team === 'HAL' ? 6 : -6) + (rng() - 0.5) * 2;
    }
    moveToward(p, tx, ty, dt, 6.5);
    const c = clampPitch(p.x, p.y);
    p.x = c.x;
    p.y = c.y;
  }
}

/** Step the human team's off-ball players (teammates hold shape, make runs). */
export function stepTeammates(team, ball, controlled, dt, rng) {
  for (const p of team) {
    if (p === controlled || p.role === 'GK') continue;
    if (p.hasBall) continue;
    const shiftX = Math.max(-8, Math.min(8, ball.x * 0.18));
    const shiftY = Math.max(-5, Math.min(5, ball.y * 0.15));
    let tx = p.homeX + shiftX;
    let ty = p.homeY + shiftY;
    const ownBall = team.some((q) => q.hasBall);
    if (ownBall && p.role === 'FW') tx += (p.team === 'HAL' ? 5 : -5);
    moveToward(p, tx, ty, dt, 6.5);
    const c = clampPitch(p.x, p.y);
    p.x = c.x;
    p.y = c.y;
  }
  const keeper = team.find((p) => p.role === 'GK');
  if (keeper) {
    const goalX = team[0].team === 'HAL' ? -PITCH_L / 2 : PITCH_L / 2;
    keeperPosition(keeper, ball, goalX);
  }
}

/** After a goal, reset everyone to kick-off spots (scoring team kicks off). */
export function resetKickoff(hal, mer, concedingTeam) {
  for (const p of [...hal, ...mer]) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.hasBall = false;
    p.pressing = false;
  }
  const kicker = (concedingTeam === 'HAL' ? hal : mer).find((p) => p.role === 'FW' && p.number === 9);
  if (kicker) {
    kicker.x = 0;
    kicker.y = -1.5;
    kicker.hasBall = true;
  }
}
