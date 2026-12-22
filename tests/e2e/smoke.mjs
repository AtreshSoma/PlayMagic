// ---------------------------------------------------------------------------
// End-to-end smoke test (no dependencies): serves the project, launches an
// installed Chrome / Edge / Chromium headless, and drives every PlayMagic scene
// and game plus every Wonderland world over the DevTools protocol in mouse /
// keyboard mode. Fails on any page error.
//
//   npm run e2e                     # BROWSER=/path/to/chrome to choose one
//   npm run e2e -- --vision         # also runs MediaPipe in the vision worker (needs network)
//   npm run e2e -- --shots=out/     # save screenshots
//   npm run e2e -- --part=2/4       # a quarter of the games and worlds (run all four side by side)
// ---------------------------------------------------------------------------
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, mkdtemp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize, dirname } from 'node:path';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };

// ---------------------------------------------------------------- static server
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = normalize(join(ROOT, p));
    if (!file.startsWith(ROOT)) throw new Error('outside root');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }); res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

// ---------------------------------------------------------------- browser
const CANDIDATES = [
  process.env.BROWSER,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const exe = CANDIDATES.find((p) => existsSync(p));
if (!exe) { console.error('No Chrome / Edge / Chromium found. Set BROWSER=/path/to/browser.'); process.exit(2); }
const profile = await mkdtemp(join(tmpdir(), 'playmagic-e2e-'));
const browser = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--window-size=1440,900', '--no-first-run', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((res, rej) => {
  let buf = '';
  browser.stderr.on('data', (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); });
  setTimeout(() => rej(new Error('browser did not start')), 20000);
});
const port = new URL(wsUrl).port;
const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');

// ---------------------------------------------------------------- CDP helpers
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0, phase = 'boot';
const pending = new Map(), errors = [];
ws.addEventListener('message', (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
  if (msg.method === 'Runtime.exceptionThrown') errors.push(`[${phase}] ${msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text}`);
  // (MediaPipe prints its own INFO lines through console.error: not failures)
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error' && !/^INFO:/.test(msg.params.args[0]?.value || '')) errors.push(`[${phase}] console.error: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error' && !/^INFO:/.test(msg.params.entry.text || '') && !/vendor\/mediapipe|favicon/.test(msg.params.entry.url || '')) errors.push(`[${phase}] ${msg.params.entry.text} ${msg.params.entry.url || ''}`);
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) errors.push(`[${phase}] evaluate(${expression.slice(0, 50)}): ${r.result.exceptionDetails.exception?.description}`);
  return r.result?.result?.value;
};
const key = async (code, k = code) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: k }); await sleep(40); await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: k }); };
const hold = async (code, ms) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: code }); await sleep(ms); await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code }); };
const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: type === 'mouseMoved' ? 0 : 1, buttons: type === 'mousePressed' ? 1 : 0 });
const click = async (x, y) => { await mouse('mouseMoved', x, y); await sleep(30); await mouse('mousePressed', x, y); await sleep(60); await mouse('mouseReleased', x, y); };
const drag = async (x0, y0, x1, y1, steps = 8) => { await mouse('mouseMoved', x0, y0); await mouse('mousePressed', x0, y0); for (let i = 1; i <= steps; i++) { await mouse('mouseMoved', x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps); await sleep(16); } await mouse('mouseReleased', x1, y1); };
const shot = async (name) => { if (!args.shots) return; await mkdir(args.shots, { recursive: true }); const r = await send('Page.captureScreenshot', { format: 'png' }); await writeFile(join(args.shots, `${name}.png`), Buffer.from(r.result.data, 'base64')); };
const [part, parts] = String(args.part || '1/1').split('/').map(Number), mine = (list) => list.filter((_, i) => i % parts === part - 1);
const checks = [];
const until = async (expr, ms = 5000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(expr)) return true; await sleep(50); } return false; };
const expect = (name, ok, detail = '') => { checks.push({ name, ok: !!ok, detail }); console.log(`${ok ? '✔' : '✖'} ${name}${detail ? ` · ${detail}` : ''}`); };

// ---------------------------------------------------------------- scenario
try {
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });

  phase = 'home';
  await send('Page.navigate', { url: `${BASE}/` }); await sleep(3000);
  const middle = (sel) => ev(`(() => { const e = document.querySelector('${sel}'); e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
  const press = async (sel) => { await middle(sel); await sleep(300); const m = await middle(sel); await click(m.x, m.y); };
  await press('[data-act="mouse"]'); await sleep(1600);
  expect('intro → tutorial in mouse mode', (await ev('playmagic.scenes.name')) === 'initiation' && (await ev('playmagic.mode')) === 'fallback');
  await key('Escape'); await sleep(1500);
  expect('tutorial skip → Home', (await ev('playmagic.scenes.name')) === 'hub');
  await ev("playmagic.overlays.open('help')"); await sleep(700);
  await drag(720, 650, 720, 300);
  expect('overlay scrolls with a drag', (await ev("(() => { const o = document.getElementById('help'); return Math.max(o.scrollTop, o.querySelector('.panel').scrollTop); })()")) > 50);
  await ev('playmagic.overlays.close()'); await sleep(500);
  expect('closed overlays leave the accessibility tree', await until("getComputedStyle(document.getElementById('help')).visibility === 'hidden'"));
  await shot('home');

  const games = await ev('Object.keys(playmagic.scenes.map).filter((k) => playmagic.scenes.map[k].isGame)');
  for (const g of mine(games)) {
    phase = g;
    await ev(`playmagic.actions.startGame('${g}')`); await until(`playmagic.scenes.name === '${g}' && !playmagic.scenes.trans && playmagic.scenes.current.stateT > 0.6`);
    await key('Enter');
    const started = await until("playmagic.scenes.current.state === 'play'", 1500);
    for (let i = 0; i < 3; i++) {
      await drag(300 + i * 250, 700, 800 - i * 100, 280, 6);
      await key(['ArrowLeft', 'ArrowRight', 'Space'][i], ' ');
      await hold(['KeyH', 'KeyP', 'KeyF'][i], 220);
    }
    // the Kids Realm hotkey (K, also a Beat Bloom pad) must not leave a LIVE game
    let stayed = true;
    if ((await ev('playmagic.scenes.current.state')) === 'play') { await key('KeyK'); await sleep(150); stayed = (await ev('location.pathname')) === '/'; }
    await send('Emulation.setDeviceMetricsOverride', { width: 760, height: 400, deviceScaleFactor: 1, mobile: false });
    await ev("playmagic.scenes.current.state === 'play' && playmagic.scenes.current.finish()"); await sleep(1400);
    await key('Enter'); await sleep(400);
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
    await key('Escape');
    const home = await until("playmagic.scenes.name === 'hub' && !playmagic.scenes.trans");
    expect(`game ${g}`, started && stayed && home, [!started && 'did not start', !stayed && 'K left the game', !home && 'Esc did not go Home'].filter(Boolean).join(', '));
  }

  phase = 'daily';
  await press('.daily'); await sleep(1300);
  expect('daily challenge starts today\u2019s game', (await ev('playmagic.daily?.game')) === (await ev('playmagic.scenes.name')));
  await key('Escape'); await sleep(1100);

  phase = 'sculptor-undo';
  await ev("playmagic.actions.startGame('sculptor')"); await sleep(1200); await key('Enter'); await sleep(250);
  await key('Space', ' '); await sleep(70); await key('Space', ' '); await sleep(250);
  const cleared = await ev('playmagic.scenes.current.bodies.length');
  await hold('KeyU', 120); await sleep(150);
  expect('Gravity Sculptor clear + undo', cleared === 0 && (await ev('playmagic.scenes.current.bodies.length')) > 0);
  await key('Escape'); await sleep(1100);

  phase = 'particles-gl';
  expect('WebGL particle renderer active (or cleanly fell back)', (await ev('typeof playmagic.particles.gl === "object"')));

  if (args.vision) {
    phase = 'vision-worker';
    const r = await ev(`(async () => {
      const [{ Tracker }, { SOURCE }] = await Promise.all([import('/wonderland/js/shared/tracker.js'), import('/js/input/vision.js')]);
      const c = document.createElement('canvas'); c.width = 640; c.height = 360; const g = c.getContext('2d'); g.fillStyle = '#888'; g.fillRect(0, 0, 640, 360);
      const T = new Tracker(), t0 = performance.now();
      try { await T.load(SOURCE); } catch (e) { return { ok: false, m: String(e) }; }
      if (!T.worker) return { ok: false, m: 'tracking fell back to the main thread' };
      const got = new Promise((d) => { T.onResult = d; }); T.start();
      createImageBitmap(c).then((bitmap) => T.worker.postMessage({ type: 'frame', bitmap, ts: performance.now() + 1, want: { face: true, pose: false } }, [bitmap]));
      const res = await Promise.race([got, new Promise((d) => setTimeout(d, 30000))]); T.close();
      return { ok: !!res, m: 'worker load + first detection ' + Math.round(performance.now() - t0) + ' ms' };
    })()`);
    expect('vision worker loads MediaPipe and runs a detection', r?.ok, r?.m);
  }

  phase = 'resume';
  await send('Page.navigate', { url: `${BASE}/?resume=hub` }); await sleep(3500);
  expect('?resume=hub skips the start screen', (await ev('playmagic.scenes.name')) === 'hub');

  phase = 'wonderland';
  await send('Page.navigate', { url: `${BASE}/wonderland/` }); await sleep(3000);
  await click(720, 450); await sleep(1700);
  expect('Wonderland gate → Home', (await ev('wonderland.scenes.name')) === 'hub');
  await shot('wonderland');
  for (const m of mine(['painter', 'boop', 'basket', 'monster', 'firefly', 'glider', 'symphony', 'breathe'])) {
    phase = 'w-' + m;
    await ev(`wonderland.scenes.go('${m}')`); await sleep(1300);
    for (let i = 0; i < 2; i++) { await drag(500 + i * 150, 420, 700 + i * 120, 520, 6); await key('Space', ' '); }
    if (m === 'painter') {
      await key('KeyC'); await sleep(2600);
      const left = await ev('wonderland.scenes.current.doodles.length');
      await ev('wonderland.scenes.current.undo()'); await sleep(150);
      expect('Painter whirlwind is undoable', left === 0 && (await ev('wonderland.scenes.current.doodles.length')) > 0);
    }
    await ev("wonderland.scenes.go('hub')"); await sleep(1200);
    expect(`world ${m}`, (await ev('wonderland.scenes.name')) === 'hub');
  }
  phase = 'w-timelimit';
  await ev("wonderland.settings.set('timeLimit', 10); wonderland.playClock.played = 601"); await sleep(1400);
  expect('play-time limit winds down to rest', (await ev('wonderland.scenes.name')) === 'rest');
  await ev("wonderland.playClock.extend(600)"); await sleep(1400);
  expect('more time returns Home', (await ev('wonderland.scenes.name')) === 'hub');
  await ev("wonderland.settings.set('timeLimit', 0)");
  const b = await ev("(() => { const r = document.querySelector('.w-back').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()");
  await click(b.x, b.y); await sleep(700);
  expect('a quick tap on ← PlayMagic does not leave', (await ev('location.pathname')) === '/wonderland/');
} catch (e) {
  errors.push(`[${phase}] harness: ${e.stack || e}`);
} finally {
  ws.close(); browser.kill(); server.close();
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed · ${errors.length} page error(s)`);
for (const e of errors) console.log('  ' + e);
process.exit(failed.length || errors.length ? 1 : 0);
