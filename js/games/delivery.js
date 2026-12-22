// ---------------------------------------------------------------------------
// SKY DELIVERY · fly high, drop presents down the chimneys
// Raise and lower your hand to fly; pinch to let a present go. It
// drifts forward as it falls, and a dotted line shows where it will land:
// let go when the dots touch a chimney.
// Houses that are waiting glow and hold up a sign. Star trails lead the way,
// storm clouds cost a heart. At Christmas the plane is Santa's sleigh.
//
//   camera   hand up / down flies · pinch drops
//   mouse    move up / down · click        touch: drag, tap
//   keys     ↑ ↓ · Space
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { GameBase } from './base.js';
import { drawLumo } from './lumo.js';
import { drawRide, drawGift, isXmas } from './art.js';
import { house, star, pine } from '../fx/world.js';
import { TAU, clamp, rand, pick } from '../core/util.js';

const G = 900, GIFTS = ['#ff5d73', '#5b8def', '#3fae7a', '#b46bff', '#ff9b3d'];
const WALLS = [['#d9788a', '#8a3a56'], ['#6f9bd8', '#35508f'], ['#e5ab6b', '#92523f'], ['#7cc0a4', '#2f6b66'], ['#b79ae0', '#5a3f94']];

export class DeliveryGame extends GameBase {
  constructor() {
    super('delivery', 'Sky Delivery');
    this.scenery = 'sleigh'; this.duration = 75; this.maxLives = 3;
    this.allow = { swipe: false, runes: false, faceMagic: false, chimes: false, overlays: true, scatter: false, snapshot: false, gravity: false, puff: false, tilt: false, barrier: false };
    this.cues = [{ cue: 'flick', key: '↑ ↓' }, { cue: 'pinch', key: 'Space' }];
  }
  playCoach() {
    return app.mode === 'camera'
      ? { icon: 'palm', html: '<b>Move your hand up and down</b> to fly<small>Pinch to drop a present into a glowing chimney</small>' }
      : { icon: 'swipe', html: '<b>Move up and down</b> to fly · <b>click</b> to drop<small>Or use ↑ ↓ and Space</small>' };
  }

  reset() {
    this.y = app.H * 0.36; this.vy = 0; this.keyY = this.y; this.src = 'ptr'; this.speed = 230; this.dist = 0; this.nextHouse = 500; this.nextSky = 700;
    this.houses = []; this.gifts = []; this.stars = []; this.storms = []; this.pines = []; this.nextPine = 0; this.cool = 0; this.inv = 0; this.delivered = 0; this.puffs = [];
  }

  get k() { return clamp(app.H / 800, 0.62, 1.25); }
  get px() { return app.W * (app.W < 700 ? 0.24 : 0.27); }
  get groundY() { return app.H - 34 * this.k; }
  get v() { return this.speed * this.k; }

  spawn() {
    const W = app.W, k = this.k;
    while (this.nextPine < this.dist + W + 300) { this.pines.push({ x: this.nextPine, h: rand(60, 120) * k }); this.nextPine += rand(90, 260) * k; }
    if (this.dist + W + 200 > this.nextHouse) { const s = rand(120, 165) * k, wants = Math.random() < 0.78 || !this.houses.some((h) => h.wants); this.houses.push({ x: this.nextHouse, s, c: pick(WALLS), wants, done: 0, gift: pick(GIFTS), p: rand(TAU) }); this.nextHouse += rand(300, 470) * k; }
    if (this.dist + W + 200 > this.nextSky) {
      const x = this.nextSky, y = rand(0.2, 0.56) * app.H, el = this.duration - this.time;
      if (Math.random() < clamp(0.25 + el * 0.004, 0.25, 0.5)) { this.storms.push({ x, y, r: rand(48, 64) * k, p: rand(TAU) }); this.nextSky += rand(380, 560) * k; }
      else { const n = 6, amp = rand(-90, 90) * k; for (let i = 0; i < n; i++) this.stars.push({ x: x + i * 58 * k, y: clamp(y + Math.sin((i / (n - 1)) * Math.PI) * amp, app.H * 0.18, app.H * 0.6) }); this.nextSky += (n * 58 + rand(200, 340)) * k; }
    }
  }

  /** Where a present released now would land (world x), by the same ballistics it will follow. */
  landing(y = this.y, vy = this.vy * 0.4) { const h = this.groundY - 120 * this.k - y, a = G * this.k; const tt = (-vy + Math.sqrt(Math.max(0, vy * vy + 2 * a * h))) / a; return { t: tt, x: this.dist + this.px + this.v * 0.55 * tt }; }

  drop() {
    if (this.cool > 0) return;
    this.cool = 0.32; this.gifts.push({ x: this.dist + this.px, y: this.y + 26 * this.k, vx: this.v * 0.55, vy: this.vy * 0.4, rot: 0, c: pick(GIFTS) });
    app.audio.pluck(330, { vel: 0.35, dur: 0.3 }); app.audio.whoosh(-1);
  }

  play(dt) {
    const inp = app.input, fb = inp.fb, H = app.H, k = this.k, el = this.duration - this.time;
    this.speed = 230 + el * 1.9; this.dist += this.v * dt; this.cool -= dt; this.inv = Math.max(0, this.inv - dt); this.spawn();
    // flying: the ride follows the hand through a critically damped spring, so it is smooth but never late
    const kd = (fb.held('ArrowDown') ? 1 : 0) - (fb.held('ArrowUp') || fb.held('KeyW') ? 1 : 0), c = inp.cursor;
    if (kd) { if (this.src !== 'keys') this.keyY = this.y; this.src = 'keys'; this.keyY += kd * H * 0.75 * dt; } else if (c.active && (c.source === 'hand' || app.t - fb.lastMove < 0.2 || fb.down)) this.src = 'ptr';
    const lo = H * 0.17, hi = H * 0.62; this.keyY = clamp(this.keyY, lo, hi);
    const want = this.src === 'keys' ? this.keyY : c.active ? lo + clamp((c.y / H - 0.2) / 0.55) * (hi - lo) : this.y;
    const w = 11; this.vy += ((want - this.y) * w * w - 2 * w * this.vy) * dt; this.y += this.vy * dt;
    if (inp.events.some((e) => (e.type === 'pinchStart' && (e.primary || e.hand !== 'Mouse')) || (e.type === 'blink' && e.key))) this.drop();

    const X = this.dist + this.px;
    for (const s of this.stars) if (!s.got && Math.hypot(s.x - X, s.y - this.y) < 62 * k) { s.got = true; this.score += 5 * this.mult; app.audio.pluck(520 + (H - s.y), { vel: 0.25, dur: 0.3, bright: 0.9 }); app.particles.emit({ x: s.x - this.dist, y: s.y, count: 8, speed: [40, 160], life: [0.3, 0.7], colors: ['#ffe08a', '#ffffff'], raw: true }); }
    if (!this.inv) for (const s of this.storms) if (!s.hit && Math.hypot(s.x - X, (s.y - this.y) * 1.25) < s.r + 34 * k) { s.hit = true; this.inv = 1.6; this.loseLife(this.px, this.y - 60 * k); app.audio.boom(0.5); }
    for (const g of this.gifts) {
      g.vy += G * k * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.rot += dt * 3;
      for (const h of this.houses) {
        if (g.dead || !h.wants || h.done) continue;
        const cx = h.x + h.s * 0.25, top = this.groundY - h.s * 1.14, d = Math.abs(g.x - cx);
        if (g.y > top - 14 * k && g.y < top + h.s * 0.55 && d < h.s * 0.58) {
          g.dead = true; h.done = 0.001; this.delivered++; this.hit(); const bull = d < h.s * 0.18, gain = (bull ? 60 : 30) * this.mult; this.score += gain;
          app.fx.text(cx - this.dist, top - 40 * k, bull ? `Right down the chimney! +${gain}` : `Delivered! +${gain}`, { color: bull ? '#ffd166' : '#ffffff', size: bull ? 24 : 19, dur: 1.2 });
          app.audio.select(); app.particles.emit({ x: cx - this.dist, y: top, count: bull ? 46 : 26, speed: [100, 380], life: [0.5, 1.2], colors: [g.c, '#ffd166', '#ffffff'], raw: true, grav: 0.8 });
        }
      }
      if (!g.dead && g.y > this.groundY) { g.dead = true; app.particles.emit({ x: g.x - this.dist, y: this.groundY, count: 10, speed: [30, 140], life: [0.3, 0.6], colors: ['#ffffff'], raw: true }); app.audio.tick(0, 0.2); }
    }
    for (const h of this.houses) { if (h.done) h.done = Math.min(1, h.done + dt * 3); if (h.wants && !h.done && !h.missed && h.x < this.dist + this.px * 0.4) { h.missed = true; this.breakCombo(); } }
    const alive = (o) => o.x > this.dist - 260 * k;
    this.houses = this.houses.filter(alive); this.stars = this.stars.filter((s) => alive(s) && !s.got); this.storms = this.storms.filter(alive); this.pines = this.pines.filter(alive); this.gifts = this.gifts.filter((g) => !g.dead);
    if (Math.random() < dt * 30) app.particles.spawn(this.px - 60 * k, this.y + rand(-6, 14) * k, -this.v * 0.7, rand(-20, 20), rand(0.5, 1.1), rand(1.5, 3.4), pick(['#ffe08a', '#ffffff']), 5, 0, 0.98, 0);
  }
  resultTitle() { return `${this.delivered} ${this.delivered === 1 ? 'present' : 'presents'} delivered`; }

  drawBack(g) {
    if (this.state === 'intro' || !this.houses) return;
    const W = app.W, H = app.H, t = app.t, k = this.k, D = this.dist, gy = this.groundY, xm = isXmas(), night = app.themeKey === 'night';
    for (const p of this.pines) if (p.x - D < W + 100) pine(g, p.x - D, gy + 8, p.h, xm ? '#1d5f50' : night ? '#1d3a5e' : '#2f7f6d', xm);
    for (const h of this.houses) {
      const x = h.x - D, top = gy - h.s * 1.14; if (x > W + 200) continue;
      if (h.wants && !h.missed) { const cx = x + h.s * 0.25; g.save(); g.globalCompositeOperation = 'lighter'; const beam = g.createLinearGradient(0, top - 130 * k, 0, top); const a = h.done ? 0.5 * (1 - h.done) : 0.34 + 0.12 * Math.sin(t * 5 + h.p); beam.addColorStop(0, 'rgba(255,220,120,0)'); beam.addColorStop(1, `rgba(255,220,120,${a})`); g.fillStyle = beam; g.beginPath(); g.moveTo(cx - h.s * 0.34, top - 130 * k); g.lineTo(cx + h.s * 0.34, top - 130 * k); g.lineTo(cx + h.s * 0.12, top); g.lineTo(cx - h.s * 0.12, top); g.fill(); g.restore(); }
      house(g, x, gy + 4, h.s, h.c[0], h.c[1], xm);
      if (h.wants && !h.done && !h.missed) { const by = top - 34 * k + Math.sin(t * 4 + h.p) * 5 * k, bx = x - h.s * 0.18; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(bx - 24 * k, by - 24 * k, 48 * k, 48 * k, 14 * k); g.fill(); g.beginPath(); g.moveTo(bx - 7 * k, by + 23 * k); g.lineTo(bx + 7 * k, by + 23 * k); g.lineTo(bx, by + 33 * k); g.fill(); drawGift(g, bx, by + 1 * k, 27 * k, h.gift); }
      if (h.done) { g.fillStyle = '#ff5d73'; for (let i = 0; i < 2; i++) { const q = (t * 0.7 + i * 0.5) % 1; g.globalAlpha = 1 - q; const hx = x + h.s * 0.25 + Math.sin(q * 6 + i) * 8 * k, hy = top - q * 60 * k, r = 8 * k; g.beginPath(); g.moveTo(hx, hy + r); g.bezierCurveTo(hx - r * 1.8, hy - r * 0.4, hx - r * 0.8, hy - r * 1.6, hx, hy - r * 0.5); g.bezierCurveTo(hx + r * 0.8, hy - r * 1.6, hx + r * 1.8, hy - r * 0.4, hx, hy + r); g.fill(); } g.globalAlpha = 1; }
    }
    g.fillStyle = xm ? '#c3d5f5' : night ? '#223063' : '#4c5aa6'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 30; x += 30) g.lineTo(x, gy + Math.sin((x + D) * 0.008) * 5 * k); g.lineTo(W, H); g.fill();
    for (const s of this.stars) { g.fillStyle = '#ffe08a'; star(g, s.x - D, s.y, 14 * k, 0.48, t * 1.5 + s.x); }
    for (const s of this.storms) { const x = s.x - D, y = s.y + Math.sin(t * 2 + s.p) * 6 * k; g.save(); g.shadowColor = 'rgba(10,8,40,.5)'; g.shadowBlur = 14; cloudDark(g, x, y + s.r * 0.6, s.r); g.restore(); if (Math.sin(t * 5 + s.p) > 0) { g.fillStyle = '#ffe04a'; g.beginPath(); g.moveTo(x + 4 * k, y + s.r * 0.5); g.lineTo(x - 13 * k, y + s.r * 1.02); g.lineTo(x - 1 * k, y + s.r * 1.0); g.lineTo(x - 9 * k, y + s.r * 1.45); g.lineTo(x + 15 * k, y + s.r * 0.86); g.lineTo(x + 3 * k, y + s.r * 0.86); g.fill(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(x - s.r * 0.28, y, s.r * 0.11, 0, TAU); g.arc(x + s.r * 0.18, y, s.r * 0.11, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = s.r * 0.07; g.beginPath(); g.arc(x - s.r * 0.05, y + s.r * 0.36, s.r * 0.13, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    // where a present would land
    if (this.state === 'play') { const L = this.landing(), v0 = this.vy * 0.4; g.fillStyle = '#fff'; for (let i = 1; i <= 12; i++) { const q = (i / 12) * L.t; g.globalAlpha = 0.25 + 0.5 * (i / 12); g.beginPath(); g.arc(this.px + this.v * 0.55 * q, this.y + 26 * k + v0 * q + 0.5 * G * k * q * q, 2.6 * k, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    for (const q of this.gifts) drawGift(g, q.x - D, q.y, 34 * k, q.c, '#ffe08a', q.rot);
    if (!(this.inv > 0 && Math.floor(t * 12) % 2)) drawRide(g, this.px, this.y, 128 * k, clamp(this.vy / 900, -0.35, 0.35), t, (x, y, r) => drawLumo(g, x, y, r, { glow: false, scarf: false, dir: 0.7, mood: this.inv ? 'hurt' : 'happy' }));
  }

  drawFront(ctx) {
    if (this.state === 'play') this.subHud(ctx, `${this.delivered} delivered`);
    super.drawFront(ctx);
  }
}
function cloudDark(g, x, y, r) { g.fillStyle = '#3d3a6b'; g.beginPath(); g.arc(x - r * 0.6, y - r * 0.38, r * 0.42, 0, TAU); g.arc(x - r * 0.05, y - r * 0.68, r * 0.58, 0, TAU); g.arc(x + r * 0.55, y - r * 0.42, r * 0.46, 0, TAU); g.rect(x - r * 0.7, y - r * 0.5, r * 1.35, r * 0.5); g.fill(); }
