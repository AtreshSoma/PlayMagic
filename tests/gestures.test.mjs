// Gesture tests with synthetic hands (no camera needed).  Run:  node tests/gestures.test.mjs
// A cartoon 21-point hand is posed, moved and shaken with camera-like noise,
// then fed to the real HandTracker at 30 Hz while frames run at 60 Hz.
globalThis.window = { innerWidth: 1440, innerHeight: 900, addEventListener() {} };
const { app } = await import('../js/core/app.js');
const { HandTracker } = await import('../js/input/hands.js');
const { Smooth2 } = await import('../js/core/util.js');
const { HandFilter } = await import('../js/input/handfilter.js');
app.W = 1440; app.H = 900;

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, noise = (s) => s * Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd());
/** Pose → landmarks in video pixels (hand about 170 px tall in a 1280×720 picture). */
function hand(pose, cx, cy, n = 0.8) {
  const base = [[-28, -78], [-9, -84], [10, -80], [28, -70]], L = [[0, 0], [-26, -20], [-46, -42], [-60, -60], [-72, -76]];
  const straight = { open: [1, 1, 1, 1], point: [1, 0, 0, 0], peace: [1, 1, 0, 0], fist: [0, 0, 0, 0], thumbsUp: [0, 0, 0, 0], pinch: [2, 1, 1, 1] }[pose];
  if (pose === 'fist') { L[3] = [-20, -58]; L[4] = [-6, -56]; }
  if (pose === 'point' || pose === 'peace') { L[3] = [-22, -56]; L[4] = [0, -54]; }
  if (pose === 'thumbsUp') { L[1] = [-26, -30]; L[2] = [-44, -58]; L[3] = [-52, -96]; L[4] = [-56, -130]; }
  if (pose === 'pinch') { L[3] = [-50, -92]; L[4] = [-46, -112]; }
  base.forEach(([x, y], f) => { const s = straight[f]; L.push([x, y], ...(s === 1 ? [[x * 1.1, y - 34], [x * 1.15, y - 56], [x * 1.2, y - 74]] : s === 2 ? [[x - 8, y - 30], [x - 14, y - 36], [-42, -114]] : [[x, y - 14], [x * 0.9, y + 18], [x * 0.85, y + 32]])); });
  return L.map(([x, y]) => ({ x: (cx + x + noise(n)) / 1280, y: (cy + y + noise(n)) / 720 }));
}
/** script(t) → { pose, x, y } | null. Returns every event with its time, and the tracker. */
function play(script, secs) {
  const tr = new HandTracker(), out = []; let next = 0, stamp = 0;
  for (let i = 1; i < secs * 60; i++) { const t = i / 60, ev = []; if (t >= next) { next += 1 / 30; const h = script(t); tr.update({ landmarks: h ? [hand(h.pose, h.x, h.y)] : [], handednesses: h ? [[{ categoryName: 'Right' }]] : [] }, ++stamp, 1 / 60, t, ev); } for (const h of tr.list()) h.primary = h.present; tr.frame(1 / 60, t, ev); out.push(...ev.map((e) => ({ ...e, t }))); }
  return { out, h: tr.hands.Right, n: (type) => out.filter((e) => e.type === type).length };
}
let bad = 0; const check = (name, ok, extra = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? `  (${extra})` : ''}`); };
const still = (pose) => () => ({ pose, x: 640, y: 420 });

for (const p of ['open', 'point', 'peace', 'fist', 'thumbsUp', 'pinch']) {
  const r = play(still(p), 2), on = ['open', 'pointing', 'peace', 'fist', 'thumbsUp', 'pinch'].filter((k) => r.h[k]);
  check(`${p} is recognised, and nothing else`, on.length === 1 && on[0] === (p === 'point' ? 'pointing' : p), on.join('+'));
}
{ const r = play(still('open'), 20); check('20 s of a resting open hand: no pinch, no swipe', !r.n('pinchStart') && !r.n('swipe')); }
{ const r = play((t) => ({ pose: t % 1 < 0.5 ? 'open' : 'pinch', x: 640, y: 420 }), 10.4), a = r.out.filter((e) => e.type === 'pinchStart').map((e) => e.t % 1 - 0.5); check('10 pinches → exactly 10', r.n('pinchStart') === 10 && r.n('pinchEnd') === 10, `slowest ${Math.round(Math.max(...a) * 1000)} ms after the fingers meet`); }
{ const r = play((t) => ({ pose: 'open', x: t < 1 ? 900 : Math.max(380, 900 - (t - 1) * 2600), y: 420 }), 2); check('a quick wave is one swipe (mirrored: moves right)', r.n('swipe') === 1 && r.out.find((e) => e.type === 'swipe').dir === 'right'); }
{ const r = play((t) => ({ pose: 'open', x: 640 + 250 * Math.sin(t * 1.2), y: 420 }), 12); check('slow looking around never swipes', !r.n('swipe')); }
{ const r = play((t) => (t < 1 ? { pose: 'pinch', x: 640, y: 420 } : null), 2); check('a hand leaving mid-pinch lets go', r.n('pinchEnd') === 1 && !r.h.present); }
{ const r = play((t) => (t > 1 && t < 1.12 ? null : { pose: 'pinch', x: 640, y: 420 }), 2); check('a short tracking drop-out keeps the pinch', r.n('pinchEnd') === 0); }

// Cursor feel: the filter against the one it replaced, on the same noisy path.
const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
function feel(kind, path) { seed = 7; const f = kind === 'new' ? new HandFilter() : new Smooth2(0.085, 0.022, 1600); let r = path(0), next = 0; const e = [], j = []; for (let i = 0; i < 1200; i++) { const t = i / 60; if (t >= next) { next += 1 / 30; const p = path(t); r = [p[0] + noise(2.5), p[1] + noise(2.5)]; if (kind === 'new') f.sample(r[0], r[1], t); } const x = f.x, y = f.y; if (kind === 'new') f.frame(t, 1 / 60); else f.update(r[0], r[1], 1 / 60); const p = path(t); if (i > 60) { e.push(Math.hypot(f.x - p[0], f.y - p[1])); j.push(Math.hypot(f.x - x, f.y - y)); } } return { err: rms(e), jit: rms(j) }; }
const rest = () => [700, 400], sweep = (t) => [700 + 500 * Math.sin(t * 4), 400 + 120 * Math.sin(t * 3)];
{ const a = feel('old', rest).jit, b = feel('new', rest).jit; check('steadier at rest than the old filter', b < a, `${a.toFixed(2)} → ${b.toFixed(2)} px per frame`); }
{ const a = feel('old', sweep).err, b = feel('new', sweep).err; check('closer to a moving hand than the old filter', b < a, `${a.toFixed(1)} → ${b.toFixed(1)} px behind`); }
{ const f = new HandFilter(); let m = -1e9; for (let i = 0; i < 120; i++) { const t = i / 60, u = Math.min(1, t / 0.45), x = 700 * (10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5); if (i % 2 === 0) f.sample(x, 0, t); f.frame(t, 1 / 60); m = Math.max(m, f.x - 700); } check('a fast reach stops without overshooting', m < 8, `${m.toFixed(1)} px`); }
console.log(bad ? `\n${bad} failed` : '\nall passed'); process.exit(bad ? 1 : 0);
