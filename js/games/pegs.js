// ---------------------------------------------------------------------------
// PEG PARTY · slingshot + bouncing pegs
// Pinch, pull back and let go: Lumo flies out of the launcher and bounces
// through the pegs. Every peg touched lights up and pops when the shot ends.
// Pop all the golden pegs to finish the picture and move to the next one.
//   · a dotted line shows the real path, including the first bounce
//   · land in the moving basket for a free shot
//   · the last golden peg plays in slow motion
//
// Controls (one gesture, two ways to use it)
//   pinch + pull + release   slingshot: direction and power from the pull
//   quick pinch / click      Lumo flies straight at the spot you point to
//   keys                     ← → aim · Space launches
//
// The physics runs in fixed 1/240 s steps, so it plays the same on any device
// and the aim line can use exactly the same simulation as the real shot.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { GameBase } from './base.js';
import { drawLumo } from './lumo.js';
import { drawBall, drawBasket, drawOrnament, isXmas } from './art.js';
import { TAU, clamp, rgba, fmt, approach, mixHex } from '../core/util.js';

const STEP = 1 / 240;
let FW = 1000;                              // field width in units: 1000, or 640 on a tall phone so pegs stay big
const BALL = 17, PEG = 19, GRAV = 1050, BOUNCE = 0.8, SHOTS = 8;
const TAP = 26;                            // px of travel below which a pinch is a tap
const COLORS = ['#4cb8ff', '#8be36b', '#ff8fc7', '#b69bff'];

/** Peg pictures in unit space (x 0..1, y 0..1). */
const ring = (cx, cy, r, n, o = 0) => Array.from({ length: n }, (_, i) => [cx + Math.cos(o + (i / n) * TAU) * r, cy + Math.sin(o + (i / n) * TAU) * r * 1.5]);
const rows = (n, m, y0, dy, inset = 0) => Array.from({ length: n }, (_, r) => Array.from({ length: m - (r % 2) }, (_, i) => [0.08 + inset + (i + (r % 2) * 0.5) * ((0.84 - inset * 2) / (m - 1)), y0 + r * dy])).flat();
const LEVELS = [
  { name: 'Hello', pegs: () => rows(5, 9, 0.2, 0.14) },
  { name: 'Smile', pegs: () => [...ring(0.5, 0.48, 0.27, 24), ...ring(0.4, 0.38, 0.04, 5), ...ring(0.6, 0.38, 0.04, 5), ...Array.from({ length: 7 }, (_, i) => { const a = 0.4 + (i / 6) * 2.35; return [0.5 + Math.cos(a) * 0.14, 0.52 + Math.sin(a) * 0.17]; }), [0.1, 0.3], [0.1, 0.6], [0.9, 0.3], [0.9, 0.6]] },
  { name: 'Waves', pegs: () => [0, 1, 2, 3].flatMap((r) => Array.from({ length: 11 }, (_, i) => [0.08 + i * 0.084, 0.2 + r * 0.18 + Math.sin(i * 0.9 + r * 1.4) * 0.055])) },
  { name: 'Heart', pegs: () => [...Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * TAU; return [0.5 + 0.017 * 16 * Math.sin(a) ** 3, 0.45 - 0.021 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; }), ...ring(0.5, 0.42, 0.07, 8), [0.09, 0.22], [0.13, 0.62], [0.91, 0.22], [0.87, 0.62], [0.24, 0.8], [0.76, 0.8]] },
  { name: 'Flowers', pegs: () => [[0.2, 0.32], [0.5, 0.5], [0.8, 0.32], [0.2, 0.76], [0.8, 0.76]].flatMap(([x, y]) => [[x, y], ...ring(x, y, 0.075, 8)]) },
  { name: 'Funnel', pegs: () => [...Array.from({ length: 9 }, (_, i) => [[0.06 + i * 0.04, 0.22 + i * 0.05], [0.94 - i * 0.04, 0.22 + i * 0.05]]).flat(), ...rows(3, 5, 0.22, 0.12, 0.2), ...rows(2, 9, 0.76, 0.1)] },
];
const TREE = { name: 'Christmas tree', pegs: () => [[0.5, 0.17], ...[2, 3, 4, 5, 6, 7].flatMap((n, r) => Array.from({ length: n }, (_, i) => [0.5 + (i - (n - 1) / 2) * 0.092, 0.28 + r * 0.108])), [0.14, 0.3], [0.86, 0.3], [0.1, 0.55], [0.9, 0.55]] };

export class PegsGame extends GameBase {
  constructor() {
    super('pegs', 'Peg Party'); this.quietCombo = true; this.trackNeeds = null; // turn by turn: nothing is lost by stepping away

    this.duration = Infinity; this.maxLives = 0;
    this.allow = { swipe: false, runes: false, faceMagic: false, chimes: false, overlays: true, scatter: false, snapshot: false, gravity: false, puff: false, tilt: false, barrier: false };
    this.cues = [{ cue: 'pinch', key: 'Hold' }, { cue: 'swipe', key: 'Drag' }, { cue: 'open', key: 'Let go' }];
  }

  playCoach() {
    return app.mode === 'camera'
      ? { icon: 'pinch', html: '<b>Pinch, pull back, let go</b><small>Pop every golden peg. A quick pinch shoots where you point.</small>' }
      : { icon: 'pinch', html: '<b>Press, pull back, let go</b><small>Pop every golden peg. A quick click shoots where you point.</small>' };
  }

  reset() { FW = app.W < 600 && app.H > app.W ? 640 : 1000; this.level = 0; this.shots = SHOTS; this.balls = []; this.pull = null; this.aim = Math.PI / 2; this.power = 780; this.keyAim = false; this.basketX = FW / 2; this.basketDir = 1; this.catchFx = 0; this.over = false; this.load(); }

  /** Field geometry in screen pixels. */
  get f() { const w = Math.min(app.W * 0.94, app.H * 1.45), top = 92, s = w / FW; return { s, x: (app.W - w) / 2, y: top, h: (app.H - top - 8) / s }; }
  toField(x, y) { const f = this.f; return { x: (x - f.x) / f.s, y: (y - f.y) / f.s }; }
  toScreen(x, y) { const f = this.f; return { x: f.x + x * f.s, y: f.y + y * f.s }; }
  get launcher() { return { x: FW / 2, y: 40 }; }

  load() {
    const set = isXmas() ? [TREE, ...LEVELS] : LEVELS, L = set[this.level % set.length], h = this.f.h;
    const pts = L.pegs(), gold = Math.min(pts.length - 4, 8 + this.level * 2), pick = new Set();
    while (pick.size < gold) pick.add((Math.random() * pts.length) | 0);
    this.pegs = pts.map(([x, y], i) => ({ x: x * FW, u: y, y: 60 + y * (h - 150), gold: pick.has(i), c: COLORS[i % 4], lit: 0, born: app.t + i * 0.012, n: i }));
    this.fieldH = h; this.levelName = L.name; this.phase = 'aim'; this.clearT = 0; this.slow = 1;
  }

  get goldLeft() { return this.pegs.reduce((n, p) => n + (p.gold && !p.lit ? 1 : 0), 0); }

  // ------------------------------------------------------------------ physics
  /** Advance one ball by one fixed step. Returns the peg it hit, if any. */
  step(b) {
    b.vy += GRAV * STEP; b.x += b.vx * STEP; b.y += b.vy * STEP;
    if (b.x < BALL) { b.x = BALL; b.vx = Math.abs(b.vx) * BOUNCE; } else if (b.x > FW - BALL) { b.x = FW - BALL; b.vx = -Math.abs(b.vx) * BOUNCE; }
    if (b.y < BALL) { b.y = BALL; b.vy = Math.abs(b.vy) * BOUNCE; }
    for (const p of this.pegs) {
      if (p.gone) continue;
      const dx = b.x - p.x, dy = b.y - p.y, R = BALL + PEG, d2 = dx * dx + dy * dy;
      if (d2 >= R * R) continue;
      const d = Math.sqrt(d2) || 1, nx = d2 ? dx / d : 0, ny = d2 ? dy / d : -1, vn = b.vx * nx + b.vy * ny;
      b.x = p.x + nx * R; b.y = p.y + ny * R;
      if (vn < 0) { b.vx -= (1 + BOUNCE) * vn * nx; b.vy -= (1 + BOUNCE) * vn * ny; }
      return p;
    }
    return null;
  }

  launch(ang, power) {
    if (this.phase !== 'aim' || this.shots <= 0) return;
    this.shots--; this.phase = 'fly'; this.flyT = 0; this.shotHits = 0; this.shotScore = 0;
    this.balls = [{ x: this.launcher.x, y: this.launcher.y, vx: Math.cos(ang) * power, vy: Math.sin(ang) * power, acc: 0, still: 0, trail: [] }];
    app.audio.whoosh(1); app.audio.pluck(220 + power * 0.3, { vel: 0.5, dur: 0.5 });
    const s = this.toScreen(this.launcher.x, this.launcher.y);
    app.particles.emit({ x: s.x, y: s.y, count: 18, speed: [80, 260], angle: ang, spread: 0.9, raw: true });
  }

  hitPeg(p) {
    if (p.lit) return;
    p.lit = 0.001; this.shotHits++; this.hit();
    const gain = (p.gold ? 100 : 10) * this.mult; this.score += gain; this.shotScore += gain;
    const s = this.toScreen(p.x, p.y), col = p.gold ? '#ffd166' : p.c;
    app.audio.pluck(261.6 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, this.shotHits - 1)] / 12), { pan: (s.x / app.W) * 2 - 1, vel: p.gold ? 0.6 : 0.4, dur: 0.7, bright: 0.9 });
    app.particles.emit({ x: s.x, y: s.y, count: p.gold ? 22 : 8, speed: [60, 260], life: [0.3, 0.8], size: [1.5, 4], colors: [col, '#ffffff'], raw: true });
    if (p.gold) app.fx.text(s.x, s.y - 26, `+${gain}`, { color: '#ffd166', size: 18 });
    if (!this.goldLeft) { app.fx.flash('#ffd166', 0.4); app.audio.victory(); for (let k = 0; k < 5; k++) setTimeout(() => this.state === 'play' && app.particles.emit({ x: app.W * (0.2 + Math.random() * 0.6), y: app.H * (0.2 + Math.random() * 0.4), count: 60, speed: [120, 480], life: [0.8, 1.7], colors: ['#ffd166', '#ff7aa8', '#6fd6ff', '#ffffff'], raw: true }), k * 180); }
  }

  // ------------------------------------------------------------------ input
  /** Slingshot reading: the ball flies away from the pull, harder the further you pull. */
  readPull(x, y) { const p = this.pull, dx = p.x0 - x, dy = p.y0 - y, d = Math.hypot(dx, dy); p.d = Math.max(p.d, d); p.x = x; p.y = y; if (d > TAP) { this.aim = clampAim(Math.atan2(dy, dx)); this.power = 420 + clamp((d - TAP) / (Math.min(app.W, app.H) * 0.3)) * 860; } }

  controls(dt) {
    const inp = app.input, fb = inp.fb, L = this.toScreen(this.launcher.x, this.launcher.y);
    const k = (fb.held('ArrowLeft') ? 1 : 0) - (fb.held('ArrowRight') ? 1 : 0);
    if (k) { this.keyAim = true; this.aim = clampAim(this.aim + k * dt * 1.3); this.power = 780; }
    for (const e of inp.events) {
      if (e.type === 'pinchStart' && e.primary) { this.pull = { x0: e.x, y0: e.y, x: e.x, y: e.y, d: 0, hand: e.hand }; this.keyAim = false; }
      if (e.type === 'pinchEnd' && this.pull && e.hand === this.pull.hand) { const pl = this.pull; this.pull = null; if (!e.cancel) { if (pl.d <= TAP) { this.aim = clampAim(Math.atan2(pl.y0 - L.y, pl.x0 - L.x)); this.power = 900; } this.launch(this.aim, this.power); } }
      if (e.type === 'blink' && e.key) this.launch(this.aim, this.power);
    }
    const c = inp.cursor;
    if (this.pull) this.readPull(c.x, c.y);
    else if (!this.keyAim && c.active) { this.aim = clampAim(Math.atan2(c.y - L.y, c.x - L.x)); this.power = 900; }
  }

  play(dt) {
    if (Math.abs(this.f.h - this.fieldH) > 1) { this.fieldH = this.f.h; for (const p of this.pegs) p.y = 60 + p.u * (this.fieldH - 150); } // window resized
    this.catchFx = Math.max(0, this.catchFx - dt * 2);
    this.basketX += this.basketDir * dt * (170 + this.level * 14); if (this.basketX > FW - 110) this.basketDir = -1; if (this.basketX < 110) this.basketDir = 1;
    for (const p of this.pegs) if (p.lit) p.lit = Math.min(1, p.lit + dt * 5);
    if (this.phase === 'aim') this.controls(dt);
    if (this.phase === 'fly') {
      this.flyT += dt;
      const b = this.balls[0], left = this.goldLeft;
      const near = left === 1 && b && this.pegs.some((p) => p.gold && !p.lit && Math.hypot(p.x - b.x, p.y - b.y) < 130);
      this.slow = approach(this.slow, near ? 0.28 : 1, dt, 0.06);
      if (b) {
        b.acc += dt * this.slow;
        while (b.acc >= STEP) { b.acc -= STEP; const p = this.step(b); if (p) this.hitPeg(p); }
        b.trail.push(b.x, b.y); if (b.trail.length > 28) b.trail.splice(0, 2);
        // a ball resting on pegs: pop the ones it already lit so it can fall
        b.still = Math.hypot(b.vx, b.vy) < 70 ? b.still + dt : 0;
        if (b.still > 0.5 || this.flyT > 12) { for (const p of this.pegs) if (p.lit) p.gone = true; b.vx += (Math.random() - 0.5) * 160; b.still = 0; this.flyT = Math.min(this.flyT, 9); }
        if (b.y > this.fieldH - 62 && b.y < this.fieldH - 20 && b.vy > 0 && Math.abs(b.x - this.basketX) < 82) { this.balls = []; this.shots++; this.catchFx = 1; this.score += 50; const s = this.toScreen(this.basketX, this.fieldH - 90); app.fx.text(s.x, s.y, 'Free shot!', { color: '#8be36b', size: 24, dur: 1.4 }); app.audio.select(); }
        else if (b.y > this.fieldH + 40) this.balls = [];
      }
      if (!this.balls.length) this.endShot();
    }
    if (this.phase === 'clear') { this.clearT += dt; if (this.clearT > 2.2) { this.level++; this.shots = Math.min(12, this.shots + 5); this.load(); } }
  }

  endShot() {
    for (const p of this.pegs) if (p.lit && !p.gone) { p.gone = true; const s = this.toScreen(p.x, p.y); app.particles.emit({ x: s.x, y: s.y, count: 5, speed: [40, 160], life: [0.3, 0.6], colors: [p.gold ? '#ffd166' : p.c], raw: true }); }
    if (this.shotHits >= 8) app.fx.text(app.W / 2, app.H * 0.42, `${this.shotHits} pegs in one shot!`, { color: '#ffd166', size: 26, dur: 1.5 });
    this.combo = 0; this.pegs = this.pegs.filter((p) => !p.gone); this.slow = 1;
    if (!this.pegs.some((p) => p.gold)) { const bonus = this.shots * 100; this.score += bonus; this.phase = 'clear'; this.clearT = 0; app.fx.text(app.W / 2, app.H * 0.36, 'Picture complete!', { color: '#ffffff', size: 40, dur: 2 }); if (bonus) app.fx.text(app.W / 2, app.H * 0.36 + 46, `${this.shots} shots left  +${fmt(bonus)}`, { color: '#ffd166', size: 20, dur: 2 }); return; }
    this.phase = 'aim'; this.pull = null;
    if (this.shots <= 0) this.over = true;
  }
  isOver() { return this.over; }
  resultTitle() { return this.level ? `${this.level} ${this.level === 1 ? 'picture' : 'pictures'} complete` : 'Good try!'; }

  // ------------------------------------------------------------------ draw
  drawBack(g) {
    if (this.state === 'intro' || !this.pegs) return;
    const f = this.f, t = app.t, xm = isXmas();
    g.save(); g.translate(f.x, f.y); g.scale(f.s, f.s);
    g.fillStyle = 'rgba(8,20,60,.2)'; g.beginPath(); g.roundRect(0, 0, FW, this.fieldH + 40, 36); g.fill();
    // aim line: the same physics, run ahead of time
    if (this.phase === 'aim' && this.state === 'play') {
      const b = { x: this.launcher.x, y: this.launcher.y, vx: Math.cos(this.aim) * this.power, vy: Math.sin(this.aim) * this.power }; let hits = 0; g.fillStyle = '#fff';
      for (let i = 0; i < 300 && hits < 2; i++) { if (this.step(b)) hits++; if (i % 12 === 0) { g.globalAlpha = 0.85 * (1 - i / 320); g.beginPath(); g.arc(b.x, b.y, 5.5 - i / 90, 0, TAU); g.fill(); } }
      g.globalAlpha = 1;
    }
    for (const p of this.pegs) {
      const k = clamp((t - p.born) * 5), r = PEG * k * (p.lit ? 1 + 0.18 * Math.sin(p.lit * Math.PI) : 1), c = p.gold ? '#ffb52e' : p.c;
      if (k <= 0) continue;
      if (p.lit || p.gold) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = p.lit ? 0.9 : 0.35 + 0.15 * Math.sin(t * 3 + p.n); const q = r * (p.lit ? 3 : 2.2); g.drawImage(app.particles.spriteCanvas(p.gold ? '#ffd166' : p.c), p.x - q, p.y - q, q * 2, q * 2); g.restore(); }
      if (xm) drawOrnament(g, p.x, p.y, r, p.lit ? '#ffffff' : mixHex(c, '#ffffff', 0.15), mixHex(c, '#200838', 0.35), 0, p.n);
      else drawBall(g, p.x, p.y, r, p.lit ? '#ffffff' : mixHex(c, '#ffffff', 0.2), p.lit ? c : mixHex(c, '#0a1848', 0.28));
    }
    // basket
    drawBasket(g, this.basketX, this.fieldH - 62, 164, this.catchFx);
    // launcher
    const L = this.launcher, pulled = this.pull && this.pull.d > TAP ? clamp((this.power - 420) / 860) : 0;
    g.save(); g.translate(L.x, L.y); g.rotate(this.aim - Math.PI / 2); g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(-34, -30 - pulled * 14, 68, 82 + pulled * 10, 26); g.fill(); g.fillStyle = xm ? '#d32f3f' : '#5b7cff'; g.beginPath(); g.roundRect(-27, 6, 54, 12, 6); g.fill(); g.beginPath(); g.roundRect(-34, 40 - pulled * 4, 68, 14, 7); g.fill(); g.restore();
    if (this.phase === 'aim' && this.shots > 0) drawLumo(g, L.x, L.y - 2, 21, { glow: false, scarf: false, mood: this.pull ? 'wow' : 'happy' });
    for (const b of this.balls) { for (let i = 0; i < b.trail.length; i += 2) { g.globalAlpha = (i / b.trail.length) * 0.4; g.fillStyle = '#fff'; g.beginPath(); g.arc(b.trail[i], b.trail[i + 1], BALL * (0.3 + 0.6 * i / b.trail.length), 0, TAU); g.fill(); } g.globalAlpha = 1; drawLumo(g, b.x, b.y, BALL * 1.05, { glow: false, scarf: false, dir: clamp(b.vx / 300, -1, 1), mood: 'wow' }); }
    g.restore();
    // slingshot band follows the pinch 1:1
    if (this.pull && this.pull.d > TAP) { const p = this.pull; g.save(); g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 5; g.beginPath(); g.moveTo(p.x0, p.y0); g.lineTo(p.x, p.y); g.stroke(); g.fillStyle = rgba('#ffd166', 0.95); g.beginPath(); g.arc(p.x0, p.y0, 9, 0, TAU); g.fill(); g.lineWidth = 4; g.strokeStyle = '#ffd166'; g.beginPath(); g.arc(p.x, p.y, 26, -Math.PI / 2, -Math.PI / 2 + clamp((this.power - 420) / 860) * TAU); g.stroke(); g.restore(); }
  }

  drawFront(ctx) {
    if (this.state === 'play') this.subHud(ctx, `${this.levelName}   ·   ${this.goldLeft} golden left   ·   ${this.shots} ${this.shots === 1 ? 'shot' : 'shots'}`);
    super.drawFront(ctx);
  }
}
/** Keep shots between flat-left and flat-right, always at least slightly down. */
const clampAim = (a) => { const s = Math.sin(a), c = Math.cos(a); return s > 0.06 ? Math.atan2(s, c) : c >= 0 ? 0.06 : Math.PI - 0.06; };
