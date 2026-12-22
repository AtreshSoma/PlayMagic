// ---------------------------------------------------------------------------
// Small math / colour / smoothing helpers shared by every module.
// ---------------------------------------------------------------------------
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a));
export const smoothstep = (a, b, v) => { const t = invLerp(a, b, v); return t * t * (3 - 2 * t); };
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
/** Random source for rand / pick: Math.random, or a seeded stream inside withSeed(). */
let _rng = Math.random;
export const rand = (a = 1, b) => (b === undefined ? _rng() * a : a + _rng() * (b - a));
export const randRange = (r) => (Array.isArray(r) ? rand(r[0], r[1]) : r);
export const pick = (arr) => arr[(_rng() * arr.length) | 0];

/** Small fast seeded PRNG (mulberry32). */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/**
 * Run `fn` with rand / pick drawing from a seeded stream (e.g. the Daily Challenge layout,
 * identical for everyone that day). Synchronous code only; Math.random is left untouched.
 */
export function withSeed(seed, fn) {
  const prev = _rng; _rng = seeded(seed);
  try { return fn(); } finally { _rng = prev; }
}
export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
export const angleWrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

/** Frame-rate independent EMA coefficient for a time constant `tau` (seconds). */
export const alphaFor = (dt, tau) => 1 - Math.exp(-dt / Math.max(1e-4, tau));
/** Exponential approach of `cur` toward `target`. */
export const approach = (cur, target, dt, tau) => cur + (target - cur) * alphaFor(dt, tau);

export function hexToRgb(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgbStr = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const _rgbCache = new Map();
export const rgba = (hex, a = 1) => {
  let c = _rgbCache.get(hex);
  if (!c) { c = hexToRgb(hex); _rgbCache.set(hex, c); }
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
};
export const mixRgb = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Blend two hex colours, t 0..1, as hex. */
export const mixHex = (a, b, t) => { const x = hexToRgb(a), y = hexToRgb(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], t)).toString(16).padStart(2, '0')).join(''); };

/** Force text (not emoji) presentation for symbol glyphs such as ☀ ☺ ♈. */
export const txt = (g) => g + '︎';

/** Scalar EMA. */
export class Smooth1 {
  constructor(tau = 0.1) { this.tau = tau; this.v = 0; this.init = false; }
  update(v, dt) {
    if (!this.init) { this.v = v; this.init = true; } else this.v += (v - this.v) * alphaFor(dt, this.tau);
    return this.v;
  }
  reset(v) { this.v = v; this.init = true; }
}

/**
 * Adaptive EMA for 2D points. Small gaps (jitter at rest) get heavy smoothing,
 * large gaps (intentional motion) get light smoothing, so the cursor feels both
 * steady and responsive. Also tracks a smoothed velocity in px/s.
 */
export class Smooth2 {
  constructor(restTau = 0.12, moveTau = 0.03, speedRef = 1500) {
    this.restTau = restTau; this.moveTau = moveTau; this.speedRef = speedRef;
    this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.init = false;
  }
  reset(x, y) { this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.init = true; }
  update(x, y, dt) {
    if (!this.init) { this.reset(x, y); return this; }
    if (dt <= 0) return this;
    const dx = x - this.x, dy = y - this.y;
    const gapSpeed = Math.hypot(dx, dy) / Math.max(dt, 1e-3);
    const k = clamp(gapSpeed / this.speedRef);
    const a = alphaFor(dt, lerp(this.restTau, this.moveTau, k));
    const nx = this.x + dx * a, ny = this.y + dy * a;
    const va = alphaFor(dt, 0.07);
    this.vx += ((nx - this.x) / dt - this.vx) * va;
    this.vy += ((ny - this.y) / dt - this.vy) * va;
    this.x = nx; this.y = ny;
    return this;
  }
}

/**
 * One-Euro filter for 2D points (Casiez et al., CHI 2012): the cutoff frequency rises with
 * speed, so the cursor is rock-steady at rest yet follows fast motion with very little lag.
 * Drop-in for Smooth2 (same x / y / vx / vy / reset / update interface).
 *   minCutoff  Hz at rest (lower = steadier)   beta  extra Hz per px/s of speed
 */
export class OneEuro2 {
  constructor(minCutoff = 1.0, beta = 0.02, dCutoff = 1.2) {
    this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff;
    this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.init = false;
    this.rx = 0; this.ry = 0; this.dx = 0; this.dy = 0;
  }
  static alpha(dt, cutoff) { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / dt); }
  reset(x, y) { this.x = this.rx = x; this.y = this.ry = y; this.vx = this.vy = this.dx = this.dy = 0; this.init = true; }
  update(x, y, dt) {
    if (!this.init) { this.reset(x, y); return this; }
    if (dt <= 0) return this;
    // smoothed speed of the raw signal steers the cutoff
    const ad = OneEuro2.alpha(dt, this.dCutoff);
    this.dx += ((x - this.rx) / dt - this.dx) * ad;
    this.dy += ((y - this.ry) / dt - this.dy) * ad;
    this.rx = x; this.ry = y;
    const cutoff = this.minCutoff + this.beta * Math.hypot(this.dx, this.dy);
    const a = OneEuro2.alpha(dt, cutoff);
    const nx = this.x + (x - this.x) * a, ny = this.y + (y - this.y) * a;
    // output velocity, smoothed like Smooth2 so flick / swat thresholds keep their meaning
    const va = alphaFor(dt, 0.07);
    this.vx += ((nx - this.x) / dt - this.vx) * va;
    this.vy += ((ny - this.y) / dt - this.vy) * va;
    this.x = nx; this.y = ny;
    return this;
  }
}

/** Solve a small dense linear system A·x = b (Gaussian elimination with pivoting). */
export function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-10) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

export const fmt = (n) => Math.round(n).toLocaleString('en-US');
