// capture.mjs — screenshot one staged shot via the Playwright headless shell's
// Chrome DevTools Protocol. Hatch Chromium cannot load localhost in this VM
// (LNA block), so use the cached headless shell binary.
// Usage: node dev/capture.mjs <shot-name> <out-file> [format] [quality]
//   format: png (default) or jpeg; quality only applies to jpeg.
// The staged states are deterministic, so two runs must produce identical bytes.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [, , shot, out, format = 'png', q = '82'] = process.argv;
if (!shot || !out) {
  console.error('usage: node dev/capture.mjs <shot> <out> [png|jpeg] [quality]');
  process.exit(2);
}
const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell`;
const PORT = 9333;
const url = `http://localhost:8080/?shot=${shot}&seed=1`;

const chrome = spawn(CHROME, [
  `--remote-debugging-port=${PORT}`,
  '--no-sandbox',
  '--disable-gpu',
  '--window-size=1280,720',
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  // Wait for the DevTools endpoint.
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
  if (!page) throw new Error('no page target');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const loadWaiters = [];
  const consoleErrors = [];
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
      consoleErrors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 500));
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      consoleErrors.push(JSON.stringify(m.params.args).slice(0, 500));
    }
  };
  await new Promise((r) => (ws.onopen = r));
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setScrollbarsHidden', { hidden: true });
  const loaded = new Promise((r) => loadWaiters.push(r));
  await send('Page.navigate', { url });
  await Promise.race([loaded, sleep(5000)]);
  await sleep(1500); // let JS render + settle
  const shot2 = await send('Page.captureScreenshot', format === 'jpeg' ? { format: 'jpeg', quality: Number(q) } : { format: 'png' });
  const buf = Buffer.from(shot2.data, 'base64');
  writeFileSync(out, buf);
  console.log('wrote', out, buf.length, 'bytes', 'consoleErrors:', consoleErrors.length);
  if (consoleErrors.length) console.log(consoleErrors.join('\n'));
  ws.close();
  chrome.kill();
  process.exit(0);
}

main().catch((e) => {
  console.error('capture failed:', e.message);
  chrome.kill();
  process.exit(1);
});
