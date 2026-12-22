// ---------------------------------------------------------------------------
// STAR ARCHER · bow and arrow
// Lanterns drift across the night sky; shoot them down with arrows of light.
//   one hand   pinch to grab the string, pull back away from where you want to
//              shoot, then let go (a slingshot): the further the pull, the
//              stronger the shot
//   two hands  hold one hand up as the bow and pinch-pull with the other: the
//              arrow flies from your pulling hand through your bow hand
//   mouse      press, drag back, release
// Arrows arc under gravity and drift with the wind (the flag shows it).
// Golden lanterns are worth more; centre hits score a bullseye bonus.
// 60 seconds; streaks of hits raise the multiplier.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { GameBase } from './base.js';
import { drawArrow, drawBow, drawLantern, isXmas } from './art.js';
import { glowText } from '../ui/draw.js';
import { TAU, rand, clamp, rgba, dist } from '../core/util.js';

const GRAV = 520, MAX_PULL = 230, SPEED = 2100;
const MIN = 0.12; // a shorter pull than this is a slip, not a shot

export class ArcherGame extends GameBase {
  constructor() {
    super('archer', 'Star Archer');
    this.trackNeeds = 'hand';
    this.duration = 60; this.maxLives = 0;
    this.needs = { face: false };
    this.allow = { swipe: false, runes: false, faceMagic: false, chimes: false, overlays: true, scatter: false, snapshot: false, gravity: false, puff: false, tilt: false, barrier: false, doubleBlink: false };
    this.cues = [{ cue: 'pinch', key: 'Press' }, { cue: 'swipe', key: 'Drag' }, { cue: 'twoPalms', cam: true }];
  }

  playCoach() {
    return app.mode === 'camera'
      ? { icon: 'pinch', html: '<b>Pinch, pull back, let go</b><small>Or use two hands: one holds the bow, the other pinches and pulls</small>' }
      : { icon: 'pinch', html: '<b>Press, pull back, let go</b><small>The further you pull, the faster the arrow</small>' };
  }

  reset() {
    this.arrows = []; this.lanterns = []; this.spawnT = 0.5; this.draw = null;
    this.wind = rand(-60, 60); this.windT = 8; this.hitsN = 0; this.shots = 0; this.slips = 0;
  }

  spawn() {
    const W = app.W, H = app.H, gold = Math.random() < 0.14, fromLeft = Math.random() < 0.5;
    const r = (gold ? 28 : rand(32, 44)) * clamp(Math.min(W, H) / 760, 0.72, 1.15);
    this.lanterns.push({ x: fromLeft ? -40 : W + 40, y: rand(Math.max(H * 0.2, 130), H * 0.58), vx: (fromLeft ? 1 : -1) * rand(60, 130) * (gold ? 1.5 : 1) * clamp(W / 1100, 0.6, 1.2), r, gold, pat: (Math.random() * 3) | 0, ph: rand(TAU), hue: gold ? '#ffd049' : ['#ff5f7e', '#3fb8ff', '#ff9a3d', '#5fcf78'][(Math.random() * 4) | 0] });
  }

  /** The current draw: { hand, ax, ay (where the pinch began), x, y (now), bow (the other hand, if up) }. */
  updateDraw() {
    const inp = app.input;
    if (!this.draw) {
      const e = inp.events.find((q) => q.type === 'pinchStart');
      if (!e) return;
      const h = inp.allHands().find((x) => x.label === e.hand);
      if (!h) return;
      this.draw = { hand: h, ax: e.x, ay: e.y, x: e.x, y: e.y };
      app.audio.tick(0, 0.3);
      return;
    }
    const d = this.draw, h = d.hand;
    // two-hand bow: the other camera hand, if present, is the bow
    const bow = h.source === 'camera' ? inp.hands.find((x) => x !== h && x.present) : null;
    d.bow = bow ? { x: bow.palmX, y: bow.palmY } : null;
    if (!h.present || inp.events.some((e) => e.type === 'pinchEnd' && e.hand === h.label && e.cancel)) { this.draw = null; return; } // lost, not let go: keep the arrow
    // aim where the pinch was held, not where the hand jumped to while opening
    if (!h.pinch) this.release(); else { d.x = h.x; d.y = h.y; }
  }

  /** Aim vector + power (0..1) of the current draw. */
  aim() {
    const d = this.draw;
    if (!d) return null;
    const from = d.bow || { x: d.ax, y: d.ay };
    const dx = from.x - d.x, dy = from.y - d.y, L = Math.hypot(dx, dy);
    return { ox: from.x, oy: from.y, ux: dx / (L || 1), uy: dy / (L || 1), power: clamp(L / MAX_PULL) };
  }

  release() {
    const a = this.aim();
    this.draw = null;
    if (!a) return;
    if (a.power < MIN) { if (this.slips++ < 3) app.fx.text(a.ox, a.oy - 80, 'Pull back further!', { color: '#ffffff', size: 22 }); return; }
    this.shots++;
    const v = SPEED * (0.35 + 0.65 * a.power);
    this.arrows.push({ x: a.ox, y: a.oy, vx: a.ux * v, vy: a.uy * v, t: 0, trail: [] });
    app.audio.pluck(220 + a.power * 220, { vel: 0.5, dur: 0.4, bright: 0.9 });
    app.audio.whoosh(a.ux > 0 ? 1 : -1);
  }

  play(dt) {
    const W = app.W, H = app.H;
    this.windT -= dt;
    if (this.windT <= 0) { this.wind = rand(-90, 90); this.windT = rand(6, 10); }
    this.spawnT -= dt;
    if (this.spawnT <= 0 && this.lanterns.length < 6) { this.spawn(); this.spawnT = rand(0.6, 1.4); }
    this.updateDraw();
    for (const l of this.lanterns) { l.x += l.vx * dt; l.ph += dt; l.y += Math.sin(l.ph * 1.6) * 12 * dt; }
    this.lanterns = this.lanterns.filter((l) => !l.dead && l.x > -80 && l.x < W + 80);
    for (const ar of this.arrows) {
      ar.t += dt; ar.vy += GRAV * dt; ar.vx += this.wind * dt;
      ar.x += ar.vx * dt; ar.y += ar.vy * dt;
      ar.trail.push(ar.x, ar.y); if (ar.trail.length > 24) ar.trail.splice(0, 2);
      for (const l of this.lanterns) {
        if (l.dead) continue;
        const d = dist(ar.x, ar.y, l.x, l.y);
        if (d < l.r + 6) { this.pop(l, d / l.r); ar.dead = true; break; }
      }
      if (ar.y > H + 60 || ar.x < -100 || ar.x > W + 100 || ar.t > 4) {
        if (!ar.dead) this.breakCombo();
        ar.dead = true;
      }
    }
    this.arrows = this.arrows.filter((a) => !a.dead);
  }

  pop(l, off) {
    l.dead = true; this.hitsN++; this.hit();
    const bull = off < 0.4, gain = ((l.gold ? 50 : 20) + (bull ? 15 : 0)) * this.mult;
    this.score += gain;
    app.audio.shatter((l.x / app.W) * 2 - 1, 0.5); app.audio.chime(660 + this.combo * 40, { vel: 0.3, bright: 1, dur: 1 });
    app.particles.emit({ x: l.x, y: l.y, count: l.gold ? 60 : 34, speed: [100, 380], life: [0.5, 1.1], colors: [l.hue, '#ffffff'], raw: true });
    app.fx.text(l.x, l.y - l.r - 12, bull ? `Bullseye! +${gain}` : `+${gain}`, { color: l.hue, size: bull ? 26 : 20 });
  }

  resultTitle() { return `${this.hitsN} ${isXmas() ? 'baubles' : 'lanterns'} popped`; }
  resultExtra() { return this.shots ? `${Math.round((this.hitsN / this.shots) * 100)}% of your arrows hit  ·  ${this.result.next}` : this.result.next; }

  drawBack(ctx) {
    if (this.state === 'intro') return;
    for (const l of this.lanterns) {
      const S = l.r * 2.4; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7; ctx.drawImage(app.particles.spriteCanvas(l.hue), l.x - S, l.y - S, S * 2, S * 2); ctx.restore();
      drawLantern(ctx, l.x, l.y, l.r, l.hue, { gold: l.gold, sway: Math.sin(l.ph * 1.6) * 0.12, pattern: l.pat });
    }
    for (const ar of this.arrows) {
      const tr = ar.trail; ctx.save(); ctx.lineCap = 'round';
      for (let i = 2; i < tr.length; i += 2) { const k = i / tr.length; ctx.strokeStyle = rgba('#fff3c4', k * 0.6); ctx.lineWidth = 6 * k; ctx.beginPath(); ctx.moveTo(tr[i - 2], tr[i - 1]); ctx.lineTo(tr[i], tr[i + 1]); ctx.stroke(); }
      ctx.restore(); drawArrow(ctx, ar.x, ar.y, 58, Math.atan2(ar.vy, ar.vx));
    }
    const aim = this.aim(), d = this.draw;
    if (!aim) return;
    const from = Math.hypot(aim.ox - d.x, aim.oy - d.y);
    if (from > 6) {
      // where the arrow will fly, wind included
      const v = SPEED * (0.35 + 0.65 * aim.power); let x = aim.ox, y = aim.oy, vx = aim.ux * v, vy = aim.uy * v;
      ctx.save(); ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 16; i++) { for (let k = 0; k < 3; k++) { vy += GRAV / 90; vx += this.wind / 90; x += vx / 90; y += vy / 90; } ctx.globalAlpha = (aim.power < MIN ? 0.3 : 0.9) * (1 - i / 16); ctx.beginPath(); ctx.arc(x, y, 4.5 - i * 0.16, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    drawBow(ctx, aim.ox, aim.oy, 62, from > 6 ? Math.atan2(aim.uy, aim.ux) : -Math.PI / 2, Math.min(from, 190));
    if (from > 6) { // how far the string is pulled
      ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(10,14,50,.4)'; ctx.beginPath(); ctx.arc(d.x, d.y, 32, 0, TAU); ctx.stroke();
      ctx.strokeStyle = aim.power >= 1 ? '#ffd166' : '#ffffff'; ctx.beginPath(); ctx.arc(d.x, d.y, 32, -Math.PI / 2, -Math.PI / 2 + aim.power * TAU); ctx.stroke(); ctx.restore();
    }
  }

  /** The wind: a windsock, top right, that fills the way it blows. */
  drawWind(ctx) {
    const k = clamp(this.wind / 90, -1, 1), x = app.W - 62, y = 28, dir = k < 0 ? -1 : 1, n = Math.abs(k), len = 16 + n * 26;
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 40); ctx.stroke();
    const sag = (1 - n) * 14 + Math.sin(app.t * 6) * 2 * n;
    for (let i = 0; i < 4; i++) { const a = i / 4, b = (i + 1) / 4, w = (u) => 9 - u * 4.5; ctx.fillStyle = i % 2 ? '#ffffff' : '#ff5d73'; ctx.beginPath(); ctx.moveTo(x + dir * len * a, y + 9 + sag * a - w(a)); ctx.lineTo(x + dir * len * b, y + 9 + sag * b - w(b)); ctx.lineTo(x + dir * len * b, y + 9 + sag * b + w(b)); ctx.lineTo(x + dir * len * a, y + 9 + sag * a + w(a)); ctx.fill(); }
    ctx.restore();
    glowText(ctx, n < 0.15 ? 'No wind' : n < 0.6 ? 'Breeze' : 'Windy!', x, y + 56, { size: 15, font: 'Inter', weight: 700, blur: 0 });
  }

  drawFront(ctx) {
    if (this.state === 'play') { this.subHud(ctx, `${this.hitsN} popped`); this.drawWind(ctx); }
    super.drawFront(ctx);
  }
}
