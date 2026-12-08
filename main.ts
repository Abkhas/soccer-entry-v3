// HALCYON vs MERROW — The Solstice Cup Final (make.fun best-soccer-game entry).
// main.ts (Node 22, standard library only): hands the game in. It copies game/ and
// screenshots/ from beside this file into /output (or MAKEFUN_OUTPUT_DIR outside the
// grader) and writes /output/dossier.json with buildDossier from vendor/makefun-game.ts,
// exactly the dossier the scorer rebuilds and compares byte for byte.
//
// Run it locally before any submit:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes;
// the others refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all, or a path
// under game/ over 1000 bytes; game/ counts beside /output's own 1000-entry cap).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with the
  // cap it is over, and exit 1. The grader keeps a run's output from you, so a
  // local run (above) is where you read this before you submit.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: the same report the kit's main.ts prints ----

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line each, where
 * buildDossier itself stops at the first: a cap (`dossier cap:`) with the path over it
 * and what was measured, a count or bytes, or another rule a file breaks (`dossier:`).
 * `root` is the directory the kit hands in, game or app. It reads only directory
 * listings and each screenshot's first 8 bytes.
 */
function refusalReport(dir: string, root: string, caps: DossierCaps, first: DossierError): string {
  const lines: string[] = [`dossier: ${first.message} (${first.limit ?? 'rule'})`];
  const push = (limit: DossierCaps extends never ? never : string, path: string, measured: string) =>
    lines.push(`dossier cap: ${limit} ${path} ${measured}`);
  const walk = (d: string, rel: string): void => {
    let names: string[];
    try {
      names = readdirSync(d);
    } catch {
      return;
    }
    for (const name of names) {
      const p = join(d, name);
      const r = rel ? `${rel}/${name}` : name;
      let st;
      try {
        st = lstatSync(p);
      } catch {
        continue;
      }
      if (st.isDirectory()) walk(p, r);
      else if (st.isFile()) {
        if (r === 'index.html' && st.size > INDEX_HTML_MAX_BYTES) {
          push('game/index.html', r, `${st.size} bytes > ${INDEX_HTML_MAX_BYTES}`);
        }
        if (Buffer.byteLength(r, 'utf8') > GAME_PATH_MAX_BYTES) {
          push('game_path_max_bytes', r, `${Buffer.byteLength(r, 'utf8')} bytes > ${GAME_PATH_MAX_BYTES}`);
        }
      }
    }
  };
  walk(join(dir, root), '');
  // Screenshot caps, checked from the first 8 bytes + size only.
  let shots: string[] = [];
  try {
    shots = readdirSync(join(dir, 'screenshots')).filter((n) => !n.startsWith('.'));
  } catch {
    shots = [];
  }
  if (shots.length > caps.screenshots.max) {
    push('screenshots.max', 'screenshots/', `${shots.length} > ${caps.screenshots.max}`);
  }
  for (const name of shots) {
    const p = join(dir, 'screenshots', name);
    let fd: number | undefined;
    try {
      fd = openSync(p, 'r');
      const head = Buffer.alloc(8);
      readSync(fd, head, 0, 8, 0);
      const st = lstatSync(p);
      if (st.size > caps.screenshots.max_bytes) {
        push('screenshots.max_bytes', `screenshots/${name}`, `${st.size} bytes > ${caps.screenshots.max_bytes}`);
      }
      const png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
      const jpg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!png && !jpg) lines.push(`dossier: screenshots/${name} is not a PNG or JPEG`);
    } catch {
      lines.push(`dossier: screenshots/${name} unreadable`);
    } finally {
      if (fd !== undefined) closeSync(fd);
    }
  }
  void DOSSIER_MAX_BYTES;
  void DOSSIER_MAX_IMAGES;
  return lines.join('\n');
}
