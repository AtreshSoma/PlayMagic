// Unit tests for the pure, DOM-free modules. Run: npm test  (or: node --test tests/)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OneEuro2, Smooth2, clamp, angleWrap, solveLinear } from '../js/core/util.js';
import { recognize } from '../js/input/runes.js';
import { BodyMotion } from '../js/input/body.js';
import { TUNE } from '../js/input/tuning.js';
import { CATALOG, SCORED_GAMES, GROUPS, medalFor } from '../js/games/catalog.js';

const circle = (n = 60, r = 120, cx = 400, cy = 300) => Array.from({ length: n + 1 }, (_, i) => ({ x: cx + Math.cos((i / n) * Math.PI * 2) * r, y: cy + Math.sin((i / n) * Math.PI * 2) * r }));
const triangle = () => {
  const V = [[400, 150], [560, 430], [240, 430], [400, 150]], out = [];
  for (let k = 0; k < 3; k++) for (let i = 0; i < 20; i++) { const t = i / 20; out.push({ x: V[k][0] + (V[k + 1][0] - V[k][0]) * t, y: V[k][1] + (V[k + 1][1] - V[k][1]) * t }); }
  out.push({ x: 400, y: 150 });
  return out;
};
const spiral = () => Array.from({ length: 120 }, (_, i) => { const a = (i / 120) * Math.PI * 2 * 2.3, r = 20 + i * 1.6; return { x: 400 + Math.cos(a) * r, y: 300 + Math.sin(a) * r }; });

test('runes: circle, triangle and spiral are recognised', () => {
  assert.equal(recognize(circle())?.shape, 'circle');
  assert.equal(recognize(triangle())?.shape, 'triangle');
  assert.equal(recognize(spiral())?.shape, 'spiral');
});

test('runes: tiny or straight strokes are rejected', () => {
  assert.equal(recognize(circle(60, 20)), null);
  assert.equal(recognize(Array.from({ length: 40 }, (_, i) => ({ x: i * 10, y: 100 }))), null);
});

test('OneEuro2: converges at rest and tracks motion with less lag than at rest', () => {
  const f = new OneEuro2();
  f.update(0, 0, 1 / 60);
  for (let i = 0; i < 120; i++) f.update(100, 50, 1 / 60);
  assert.ok(Math.abs(f.x - 100) < 0.5 && Math.abs(f.y - 50) < 0.5);
  // a fast sweep: the filtered point should stay close behind the input
  const g = new OneEuro2(); g.reset(0, 0);
  let x = 0;
  for (let i = 0; i < 30; i++) { x += 40; g.update(x, 0, 1 / 60); }
  assert.ok(x - g.x < 80, `lag ${x - g.x}px at 2400 px/s`);
  assert.ok(g.vx > 1000, 'velocity follows the motion');
});

test('Smooth2 and OneEuro2 share an interface', () => {
  for (const F of [Smooth2, OneEuro2]) {
    const f = new F(); f.reset(5, 6);
    f.update(10, 10, 0.016);
    for (const k of ['x', 'y', 'vx', 'vy']) assert.equal(typeof f[k], 'number');
  }
});

test('util helpers', () => {
  assert.equal(clamp(5, 0, 1), 1);
  assert.ok(Math.abs(angleWrap(Math.PI * 3) - Math.PI) < 1e-9);
  const x = solveLinear([[2, 0], [0, 4]], [2, 8]);
  assert.deepEqual(x, [1, 2]);
});

test('BodyMotion: calibrates, then reads lanes, jumps and ducks', () => {
  const b = new BodyMotion(), face = { present: true, x: 640, y: 300, width: 160 };
  for (let i = 0; i < 90; i++) b.update(1 / 60, face);
  assert.equal(b.state, 'ready');
  // step right
  for (let i = 0; i < 30; i++) b.update(1 / 60, { ...face, x: 640 + 160 });
  assert.equal(b.lane, 1);
  // back to centre, then a quick rise = jump
  for (let i = 0; i < 40; i++) b.update(1 / 60, face);
  let jumped = false;
  for (let i = 0; i < 12; i++) { b.update(1 / 60, { ...face, y: 300 - i * 12 }); jumped ||= b.jumped; }
  assert.ok(jumped, 'a fast rise reads as a jump');
  // crouch
  for (let i = 0; i < 40; i++) b.update(1 / 60, { ...face, y: 300 + 120 });
  assert.ok(b.ducking, 'head well below standing reads as a duck');
});

test('BodyMotion: a long absence recalibrates instead of reusing a stale baseline', () => {
  const b = new BodyMotion(), face = { present: true, x: 640, y: 300, width: 160 };
  for (let i = 0; i < 90; i++) b.update(1 / 60, face);
  for (let i = 0; i < 60 * 4; i++) b.update(1 / 60, { present: false });
  assert.equal(b.state, 'lost');
  b.update(1 / 60, { ...face, x: 900 });
  assert.equal(b.state, 'calibrating');
});

test('BodyMotion: losing the face during calibration never leaves it "ready" without a baseline', () => {
  const b = new BodyMotion(), face = { present: true, x: 640, y: 300, width: 160 };
  for (let i = 0; i < 20; i++) b.update(1 / 60, face);
  for (let i = 0; i < 120; i++) b.update(1 / 60, { present: false });
  assert.doesNotThrow(() => { for (let i = 0; i < 90; i++) b.update(1 / 60, face); });
  assert.equal(b.state, 'ready');
});

test('tuning table: hysteresis bands are sane', () => {
  assert.ok(TUNE.pinchOn < TUNE.pinchOff);
  assert.ok(TUNE.nodAmp >= 0.06, 'nods must not fire on small glances');
  for (const [k, v] of Object.entries(TUNE)) assert.ok(Number.isFinite(v) && v > 0, k);
});

test('star goals: every scored game has three rising goals', () => {
  for (const g of SCORED_GAMES) {
    assert.ok(g.goals.length === 3 && g.goals[0] > 0 && g.goals[0] < g.goals[1] && g.goals[1] < g.goals[2], g.id);
    assert.equal(medalFor(g.id, g.goals[2]), 3); assert.equal(medalFor(g.id, g.goals[0] - 1), 0);
  }
});

test('catalog: ids are unique and every game sits in a Home filter with captions', () => {
  const ids = CATALOG.map((g) => g.id), groups = new Set(GROUPS.map((g) => g.id));
  assert.equal(new Set(ids).size, ids.length);
  for (const g of CATALOG) { assert.ok(groups.has(g.group), g.id); assert.ok(g.moves.length && g.how && g.howMouse && g.blurb, g.id); }
});
