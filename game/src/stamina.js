// stamina.js — stamina is the interlock: sprinting and pressing drain it, a
// drained player is slower and misplaces passes, and a substitution swaps a
// drained player for a fresh one. Stamina only falls in open play; it recovers a
// little at halftime and slowly when a player is far from the ball.

export const SPRINT_DRAIN = 9; // per second of sprinting
export const PRESS_DRAIN = 7; // per second of pressing
export const MOVE_DRAIN = 0.35; // per second of running
export const IDLE_RECOVERY = 0.8; // per second, far from the ball
export const HALFTIME_RECOVERY = 26; // flat recovery at the break

/** Drain stamina for an action; returns false when the player is too drained. */
export function spendStamina(p, amount) {
  p.stamina = Math.max(0, p.stamina - amount);
  return p.stamina > 0;
}

/** Slow recovery for a player not involved in the play. */
export function recoverStamina(p, dt) {
  p.stamina = Math.min(100, p.stamina + IDLE_RECOVERY * dt);
}

/** Halftime recovery for the whole squad. */
export function halftimeRecovery(players) {
  for (const p of players) p.stamina = Math.min(100, p.stamina + HALFTIME_RECOVERY);
}

/** Accuracy multiplier from stamina: a drained passer misplaces passes. */
export function accuracyFromStamina(p) {
  return 0.55 + 0.45 * (p.stamina / 100);
}

/** Speed multiplier from stamina. */
export function speedFromStamina(p) {
  return 0.55 + 0.45 * (p.stamina / 100);
}

/** Team mean stamina, rounded — the proof panel's headline number. */
export function teamStamina(players) {
  if (!players.length) return 0;
  return Math.round(players.reduce((s, p) => s + p.stamina, 0) / players.length);
}

/** The most drained outfield player (substitution candidate). */
export function mostDrained(players) {
  let worst = null;
  for (const p of players) {
    if (p.role === 'GK') continue;
    if (!worst || p.stamina < worst.stamina) worst = p;
  }
  return worst;
}
