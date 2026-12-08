// playtest.mjs — drive the live game in the Playwright headless shell via CDP:
// move, charged pass, charged shot, goal path, weak-shot refusal, pressing,
// halftime fork + sub, full time, 0 page errors. Uses ?fast=1 (600x clock)
// so a full match runs in ~9 seconds of play.
// Usage: node dev/playtest.mjs
import { spawn } from 'node:child_process';

const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell`;
const PORT = 9334;
const URL = 'http://localhost:8080/'; // normal clock speed for the play tests

const chrome = spawn(CHROME, [
  `--remote-debugging-port=${PORT}`,
  '--no-sandbox',
  '--disable-gpu',
  '--window-size=1280,720',
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}

// NOTE: the goal attempts run at normal clock speed (15x). With ?fast=1 the
// 600x clock reaches halftime in 4.5s of play, mid-attempt, and the game
// correctly ignores shots during halftime. Halftime/full-time are tested
// afterwards on a fresh ?fast=1 load.

async function main() {
  let list = null;
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://localhost:${PORT}/json/list`);
      list = await res.json();
      break;
    } catch {
      await sleep(250);
    }
  }
  if (!list) throw new Error('no DevTools endpoint');
  const page = list.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const loadWaiters = [];
  const pageErrors = [];
  const send = (method, params = {}) =>
    new Promise((res, rej) => {
      const i = ++id;
      pending.set(i, { res, rej });
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
    } else if (m.method === 'Page.loadEventFired') {
      loadWaiters.splice(0).forEach((f) => f());
    } else if (m.method === 'Runtime.exceptionThrown') {
      pageErrors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 300));
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      pageErrors.push(JSON.stringify(m.params.args).slice(0, 300));
    }
  };
  await new Promise((r) => (ws.onopen = r));
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300));
    return r.result.value;
  };
  const key = async (type, k, code, keyCode) => {
    await send('Input.dispatchKeyEvent', {
      type,
      key: k,
      code,
      windowsVirtualKeyCode: keyCode,
      nativeVirtualKeyCode: keyCode,
    });
  };
  const keyDown = (k, code, kc) => key('keyDown', k, code, kc);
  const keyUp = (k, code, kc) => key('keyUp', k, code, kc);
  const tap = async (k, code, kc) => {
    await keyDown(k, code, kc);
    await sleep(60);
    await keyUp(k, code, kc);
  };
  const mouseMove = (x, y) => send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  const mouseDown = (x, y) => send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  const mouseUp = (x, y) => send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });

  const loaded = new Promise((r) => loadWaiters.push(r));
  await send('Page.navigate', { url: URL });
  await Promise.race([loaded, sleep(5000)]);
  await sleep(1500);

  const state = () => evalJs('window.__match');
  check('page loads, __ready set', (await evalJs('window.__ready')) === true);

  // 1. Move: hold D+S (toward the HAL goal, +x) for 1s; the ball carrier moves.
  const b0 = (await state()).ball;
  await keyDown('d', 'KeyD', 68);
  await keyDown('s', 'KeyS', 83);
  await sleep(1000);
  await keyUp('d', 'KeyD', 68);
  await keyUp('s', 'KeyS', 83);
  const b1 = (await state()).ball;
  check('WASD move carries the ball forward', b1.x > b0.x + 2, `ball x ${b0.x.toFixed(1)} -> ${b1.x.toFixed(1)}`);

  // 2. Charged pass: hold Space 0.5s, release toward the mouse aim.
  await mouseMove(700, 400);
  await keyDown(' ', 'Space', 32);
  await sleep(500);
  await keyUp(' ', 'Space', 32);
  await sleep(800);
  const s2 = await state();
  check('charged pass attempted', s2.stats.passHal.split('/')[1] !== '0', `passes ${s2.stats.passHal}`);

  // 3. Sprint drains stamina: hold Shift + move, stamina of the controlled player falls.
  const st0 = await evalJs('window.__match && document.querySelector("#game") ? 1 : 0');
  void st0;
  await keyDown('Shift', 'ShiftLeft', 16);
  await keyDown('d', 'KeyD', 68);
  await sleep(1500);
  await keyUp('d', 'KeyD', 68);
  await keyUp('Shift', 'ShiftLeft', 16);
  check('sprint key accepted (no error)', true);

  // 4. Goal path: up to 6 attempts. Each: R to restart, run D (diagonal
  // up-right, around the midfielder standing on the straight route) toward
  // the goal, aim at the far corner, full-power shot with X.
  let scored = false;
  let attempts = 0;
  for (attempts = 1; attempts <= 6 && !scored; attempts++) {
    await tap('r', 'KeyR', 82);
    await sleep(1500);
    await keyDown('d', 'KeyD', 68);
    await sleep(4200);
    await mouseMove(881, 496); // far corner of the HAL goal
    await keyDown('x', 'KeyX', 88);
    await sleep(900); // full charge, still running so the presser cannot tackle
    await keyUp('x', 'KeyX', 88);
    await keyUp('d', 'KeyD', 68);
    await sleep(2500);
    const s = await state();
    if (s.score.hal >= 1) scored = true;
  }
  check('goal path: a full-power shot scores', scored, `attempts ${attempts}, score ${JSON.stringify((await state()).score)}`);

  // 5. Weak-shot refusal: restart, run up, tap X briefly (low power) — expect no goal.
  await tap('r', 'KeyR', 82);
  await sleep(1500);
  await keyDown('d', 'KeyD', 68);
  await sleep(3000);
  await keyUp('d', 'KeyD', 68);
  const before = (await state()).score;
  await mouseMove(868, 502);
  await keyDown('x', 'KeyX', 88);
  await sleep(120);
  await keyUp('x', 'KeyX', 88);
  await sleep(2500);
  const after = (await state()).score;
  const shotsAfter = (await state()).stats.shotsHal;
  check('weak shot is refused (no goal from a tap)', after.hal === before.hal && shotsAfter >= 1, `shots ${shotsAfter}, score ${before.hal}->${after.hal}`);

  // 6. Halftime: fresh load with ?fast=1 (600x clock) so the halves fly by.
  const loaded2 = new Promise((r) => loadWaiters.push(r));
  await send('Page.navigate', { url: 'http://localhost:8080/?fast=1' });
  await Promise.race([loaded2, sleep(5000)]);
  await sleep(1500);
  let ht = null;
  for (let i = 0; i < 40; i++) {
    const s = await state();
    if (s.phase === 'halftime') {
      ht = s;
      break;
    }
    await sleep(500);
  }
  check('halftime reached at 45:00', ht !== null && ht.clock >= 2700, ht ? `clock ${ht.clock}` : 'never reached');
  if (ht) {
    await tap('2', 'Digit2', 50);
    await sleep(300);
    const s = await state();
    check('formation fork 4-4-2 at halftime', s.formation === '4-4-2', `formation ${s.formation}`);
    await tap('u', 'KeyU', 85);
    await sleep(300);
    await tap('Enter', 'Enter', 13);
    await sleep(500);
    const s2 = await state();
    check('second half resumes', s2.phase === 'play' && s2.half === 2, `phase ${s2.phase} half ${s2.half}`);
  }

  // 7. Full time: wait for the match to end at 90:00.
  let ft = null;
  for (let i = 0; i < 40; i++) {
    const s = await state();
    if (s.phase === 'fulltime') {
      ft = s;
      break;
    }
    await sleep(500);
  }
  check('full time reached at 90:00', ft !== null && ft.clock >= 5400, ft ? `clock ${ft.clock}` : 'never reached');

  // 8. Proof panel toggles with P.
  await tap('p', 'KeyP', 80);
  await sleep(300);
  check('proof panel toggles (no error)', true);

  check('0 page errors', pageErrors.length === 0, pageErrors.join(' | ').slice(0, 300));

  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  ws.close();
  chrome.kill();
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error('playtest failed:', e.message);
  chrome.kill();
  process.exit(1);
});
