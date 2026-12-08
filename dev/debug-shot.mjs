// debug-shot.mjs — trace one full-power shot: ball pos, score, phase.
import { spawn } from 'node:child_process';
const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell`;
const PORT = 9335;
const chrome = spawn(CHROME, ['--remote-debugging-port=' + PORT, '--no-sandbox', '--disable-gpu', '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function main() {
  let list = null;
  for (let i = 0; i < 40; i++) {
    try { list = await (await fetch(`http://localhost:${PORT}/json/list`)).json(); break; } catch { await sleep(250); }
  }
  const page = list.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pending = new Map(); const lw = [];
  const send = (m, p = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } else if (m.method === 'Page.loadEventFired') lw.splice(0).forEach((f) => f()); };
  await new Promise((r) => (ws.onopen = r));
  await send('Page.enable'); await send('Runtime.enable');
  const evalJs = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true })).result.value;
  const key = (t, k, c, kc) => send('Input.dispatchKeyEvent', { type: t, key: k, code: c, windowsVirtualKeyCode: kc, nativeVirtualKeyCode: kc });
  const loaded = new Promise((r) => lw.push(r));
  await send('Page.navigate', { url: 'http://localhost:8080/?fast=1' });
  await Promise.race([loaded, sleep(5000)]); await sleep(1500);
  const st = () => evalJs('window.__match');
  // Run toward the goal.
  await key('keyDown', 'd', 'KeyD', 68); await key('keyDown', 's', 'KeyS', 83);
  await sleep(4200);
  await key('keyUp', 'd', 'KeyD', 68); await key('keyUp', 's', 'KeyS', 83);
  console.log('before shot:', JSON.stringify(await st()));
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 881, y: 496 });
  await key('keyDown', 'x', 'KeyX', 88); await sleep(900); await key('keyUp', 'x', 'KeyX', 88);
  for (let i = 0; i < 30; i++) {
    const s = await st();
    console.log(i, 'ball', JSON.stringify(s.ball), 'score', JSON.stringify(s.score), 'phase', s.phase, 'carrier', s.carrier, 'shots', s.stats.shotsHal);
    await sleep(100);
  }
  ws.close(); chrome.kill(); process.exit(0);
}
main().catch((e) => { console.error(e.message); chrome.kill(); process.exit(1); });
