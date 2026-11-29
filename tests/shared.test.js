// Unit tests for the modules shared by both apps and the new pure helpers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HeadGestures } from '../wonderland/js/shared/head-gestures.js';
import { QualityGovernor } from '../wonderland/js/shared/governor.js';
import { withTimeout, cameraErrorCode, VisionError } from '../wonderland/js/shared/vision-kit.js';
import { seeded, withSeed, rand, pick } from '../js/core/util.js';
import { today, recordDaily, liveStreak, dayNumber } from '../js/core/daily.js';
import { PlayClock } from '../wonderland/js/core/playclock.js';

/** Feed a pitch / yaw curve sampled at 30 Hz; returns the gestures recognised. */
const run = (g, samples) => samples.flatMap(([p, y], i) => g.update(p, y, i / 30));

test('head gestures: a quick dip and return is a nod; a glance down is not', () => {
  const nod = run(new HeadGestures(), [...Array(5).fill([0, 0]), ...Array(6).fill([0.12, 0]), ...Array(5).fill([0, 0])]);
  assert.deepEqual(nod, ['nod']);
  const glance = run(new HeadGestures(), [...Array(5).fill([0, 0]), ...Array(6).fill([0.06, 0]), ...Array(5).fill([0, 0])]);
  assert.deepEqual(glance, [], 'a small dip below nodAmp is ignored');
  const held = run(new HeadGestures(), [...Array(5).fill([0, 0]), ...Array(60).fill([0.15, 0])]);
  assert.deepEqual(held, [], 'holding the head down is not a nod');
});

test('head gestures: left-right-left is a shake (and suppresses a nod)', () => {
  const s = [...Array(4).fill([0, 0]), ...Array(5).fill([0, 0.2]), ...Array(5).fill([0, -0.2]), ...Array(5).fill([0, 0.2]), ...Array(4).fill([0, 0])];
  assert.deepEqual(run(new HeadGestures(), s), ['shake']);
});

test('governor steps down on slow frames, back up on fast ones, with a cool-down', () => {
  const changes = [], g = new QualityGovernor({ steps: 3, onChange: (l) => changes.push(l) });
  for (let i = 0; i < 400; i++) g.update(30, false);   // ~12 s of 30 ms frames
  assert.equal(g.level, 2);
  for (let i = 0; i < 4000; i++) g.update(8, false);   // ~32 s of 8 ms frames (8 s fast + 6 s cool-down per step)
  assert.equal(g.level, 0);
  assert.deepEqual(changes, [1, 2, 1, 0]);
  const h = new QualityGovernor({ steps: 3 });
  for (let i = 0; i < 400; i++) h.update(30, true);    // hidden tab: never changes
  assert.equal(h.level, 0);
});

test('vision kit: timeouts and camera error codes', async () => {
  await assert.rejects(withTimeout(new Promise(() => {}), 20), (e) => e instanceof VisionError && e.code === 'slow');
  assert.equal(await withTimeout(Promise.resolve(7), 50), 7);
  assert.equal(cameraErrorCode({ name: 'NotAllowedError' }), 'denied');
  assert.equal(cameraErrorCode({ name: 'NotFoundError' }), 'missing');
  assert.equal(cameraErrorCode({ name: 'NotReadableError' }), 'busy');
  assert.equal(cameraErrorCode(new Error('x')), 'unknown');
});

test('seeded randomness: withSeed is reproducible and restores Math.random afterwards', () => {
  const a = withSeed(42, () => [rand(), rand(10, 20), pick(['a', 'b', 'c', 'd'])]);
  const b = withSeed(42, () => [rand(), rand(10, 20), pick(['a', 'b', 'c', 'd'])]);
  assert.deepEqual(a, b);
  const s = seeded(1); assert.ok(s() >= 0 && s() < 1);
  const after = [rand(), rand()];
  assert.notDeepEqual(after, withSeed(42, () => [rand(), rand()]));
});

test('daily challenge: one game per day, star + streak bookkeeping', () => {
  const d1 = today(new Date(2026, 10, 28)), d2 = today(new Date(2026, 10, 29));
  assert.equal(d2.day, d1.day + 1);
  assert.ok(d1.target > 0 && d1.game);
  const rec = { day: -1, best: 0, done: false, streak: 0, lastDay: -99 };
  assert.equal(recordDaily(rec, d1, d1.target - 1).earned, false);
  assert.equal(recordDaily(rec, d1, d1.target).earned, true);
  assert.equal(recordDaily(rec, d1, d1.target * 2).earned, false, 'one star per day');
  assert.equal(rec.streak, 1);
  assert.equal(recordDaily(rec, d2, d2.target).earned, true);
  assert.equal(rec.streak, 2);
  assert.equal(liveStreak(rec, d2.day + 1), 2);
  assert.equal(liveStreak(rec, d2.day + 2), 0, 'a missed day ends the streak');
  assert.equal(typeof dayNumber(), 'number');
});

test('play clock: limit, extra time and reset', () => {
  const c = new PlayClock();
  assert.equal(c.over(0), false, 'no limit');
  c.tick(9 * 60); assert.equal(c.over(10), false);
  c.tick(61); assert.equal(c.over(10), true);
  c.extend(600); assert.equal(c.over(10), false);
  c.reset(); assert.equal(c.played, 0);
});
