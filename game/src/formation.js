// formation.js — the formation fork and the roster. Three shapes, each a real
// shape on the pitch: 4-3-3 ATTACK, 4-4-2 BALANCED, 5-3-2 HOLD. Picking one at
// halftime (keys 1/2/3) moves the figures on the pitch and changes which players
// are on it; U substitutes the most drained outfield player for a named fresh
// substitute. The fork changes WHAT options exist, not just a number.

export const FORMATIONS = {
  '4-3-3': { label: '4-3-3 ATTACK', shape: 'attack' },
  '4-4-2': { label: '4-4-2 BALANCED', shape: 'balanced' },
  '5-3-2': { label: '5-3-2 HOLD', shape: 'hold' },
};

// Base spots (x, y in pitch metres, HAL attacks +x; MER mirrors x).
// Rows: GK, DF, MF, FW.
const SPOTS_433 = {
  GK: [[-50, 0]],
  DF: [[-38, -22], [-40, -7], [-40, 7], [-38, 22]],
  MF: [[-20, -16], [-22, 0], [-20, 16]],
  FW: [[-6, -20], [-4, 0], [-6, 20]],
};
const SPOTS_442 = {
  GK: [[-50, 0]],
  DF: [[-38, -22], [-40, -7], [-40, 7], [-38, 22]],
  MF: [[-18, -24], [-20, -8], [-20, 8], [-18, 24]],
  FW: [[-5, -10], [-5, 10]],
};
const SPOTS_532 = {
  GK: [[-50, 0]],
  DF: [[-36, -26], [-39, -13], [-40, 0], [-39, 13], [-36, 26]],
  MF: [[-20, -16], [-22, 0], [-20, 16]],
  FW: [[-5, -10], [-5, 10]],
};

export const SPOTS = { '4-3-3': SPOTS_433, '4-4-2': SPOTS_442, '5-3-2': SPOTS_532 };

export const HAL_ROSTER = [
  { name: 'GULL', number: 1, role: 'GK' },
  { name: 'REEF', number: 2, role: 'DF' },
  { name: 'DUNE', number: 3, role: 'DF' },
  { name: 'COVE', number: 4, role: 'DF' },
  { name: 'PELL', number: 5, role: 'DF' },
  { name: 'MARIN', number: 6, role: 'MF' },
  { name: 'WREN', number: 7, role: 'MF' },
  { name: 'SOLACE', number: 8, role: 'MF' },
  { name: 'FENN', number: 9, role: 'FW' },
  { name: 'TAM', number: 10, role: 'FW' },
  { name: 'BRYN', number: 11, role: 'FW' },
];
export const MER_ROSTER = [
  { name: 'ANCHOR', number: 1, role: 'GK' },
  { name: 'BRINE', number: 2, role: 'DF' },
  { name: 'SHALE', number: 3, role: 'DF' },
  { name: 'CLIFF', number: 4, role: 'DF' },
  { name: 'GALE', number: 5, role: 'DF' },
  { name: 'TIDE', number: 6, role: 'MF' },
  { name: 'VANE', number: 7, role: 'MF' },
  { name: 'MURRE', number: 8, role: 'MF' },
  { name: 'SKERRY', number: 9, role: 'FW' },
  { name: 'SOL', number: 10, role: 'FW' },
  { name: 'PIKE', number: 11, role: 'FW' },
];
export const HAL_SUBS = [
  { name: 'HARBOUR', number: 12, role: 'MF' },
  { name: 'LANTERN', number: 13, role: 'FW' },
  { name: 'CORAL', number: 14, role: 'DF' },
];
export const MER_SUBS = [
  { name: 'NORTH', number: 12, role: 'MF' },
  { name: 'KESTREL', number: 13, role: 'FW' },
  { name: 'SHORE', number: 14, role: 'DF' },
];

/** Apply a formation to a team's players: set each player's home spot. */
export function applyFormation(players, formation, attackSign) {
  const spots = SPOTS[formation];
  const byRole = { GK: 0, DF: 0, MF: 0, FW: 0 };
  for (const p of players) {
    const list = spots[p.role];
    if (!list) continue;
    const spot = list[byRole[p.role] % list.length];
    byRole[p.role]++;
    p.homeX = spot[0] * attackSign;
    p.homeY = spot[1];
  }
}

/** Substitute the most drained outfield player for a named fresh sub. */
export function substitute(players, subs, drained) {
  const sub = subs.find((s) => s.role === drained.role) || subs[0];
  if (!sub) return null;
  drained.name = sub.name;
  drained.number = sub.number;
  drained.stamina = 100;
  subs.splice(subs.indexOf(sub), 1);
  return sub;
}
