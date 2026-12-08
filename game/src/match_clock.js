// match_clock.js — the match clock. A full match is 90:00 of football time,
// compressed: 15x real time in live play (a half is ~3 minutes), 600x with
// ?fast=1 for playtests. Halves end, halftime breaks, the match ends at 90:00.

export const HALF_SECONDS = 45 * 60;
export const MATCH_SECONDS = 90 * 60;

export function makeClock() {
  return {
    seconds: 0, // football seconds elapsed
    half: 1, // 1 or 2
    phase: 'kickoff', // kickoff | play | goal | halftime | fulltime | setpiece
    phaseT: 0, // seconds spent in the current phase (real seconds)
    added: 0,
  };
}

/** Advance the clock by dt real seconds. Returns 'halftime' | 'fulltime' | null. */
export function tickClock(clock, dt, rate) {
  if (clock.phase !== 'play') {
    clock.phaseT += dt;
    return null;
  }
  clock.seconds += dt * rate;
  if (clock.half === 1 && clock.seconds >= HALF_SECONDS) {
    clock.seconds = HALF_SECONDS;
    clock.phase = 'halftime';
    clock.phaseT = 0;
    return 'halftime';
  }
  if (clock.half === 2 && clock.seconds >= MATCH_SECONDS) {
    clock.seconds = MATCH_SECONDS;
    clock.phase = 'fulltime';
    clock.phaseT = 0;
    return 'fulltime';
  }
  return null;
}

/** Start the second half after the halftime break. */
export function startSecondHalf(clock) {
  clock.half = 2;
  clock.phase = 'kickoff';
  clock.phaseT = 0;
}

/** Format football seconds as M:SS. */
export function fmtClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/** "1ST HALF" / "2ND HALF" / "HALF TIME" / "FULL TIME" label for the HUD. */
export function halfLabel(clock) {
  if (clock.phase === 'fulltime') return 'FULL TIME';
  if (clock.phase === 'halftime') return 'HALF TIME';
  return clock.half === 1 ? '1ST HALF' : '2ND HALF';
}
