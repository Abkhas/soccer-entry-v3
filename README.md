# HALCYON vs MERROW — The Solstice Cup Final

An isometric 2.5D soccer game for the make.fun best-soccer-game bounty
(`best-soccer-game-20261207-1600`): a bright daytime cup final at Solstice Park,
HALCYON (white + sky-blue) vs MERROW (violet + white), 11v11, two short halves,
a match that ends at 90:00.

## How to play

- **WASD / arrows** — move the controlled player (ringed in gold)
- **Space** — hold to charge a pass, release to pass toward the mouse aim
- **X or mouse click** — hold to charge a shot, release to shoot at the aim
- **Shift** — sprint (drains stamina) / press when defending
- **Q** — switch to the nearest teammate
- **1 / 2 / 3** — formation at half time (4-3-3 / 4-4-2 / 5-3-2)
- **U** — substitute the most drained player at half time
- **Enter** — resume after half time · **P** — proof panel · **R** — restart

## Systems

Stamina (sprint and press drain it; drained players are slower and misplace
passes), charged passing with visible lanes, charged shooting with ball
elevation and a keeper who dives, pressing as a costly state, a crowd meter
that spikes on goals, a formation/roster fork at half time, and a proof panel
with the match's big numbers and a shot map.

## Screenshots

The four staged shots are one match's story: 10:27 0–0 → 58:03 1–0 →
74:41 1–1 → 90:00 FULL TIME 2–1 (TAM 54′, SOL 71′, BRYN 89′). They are
rendered deterministically from `game/src/staged.js` (`?shot=cover|press|
proof|fulltime`), so re-captures are byte-identical.

Serve with `node serve.ts` and open http://localhost:8080.
