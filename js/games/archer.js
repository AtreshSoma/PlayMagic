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
import { GameBase, HUD_SUB_Y } from './base.js';
import { glowText } from '../ui/draw.js';
import { TAU, rand, clamp, rgba, dist } from '../core/util.js';

const GRAV = 520, MAX_PULL = 260, SPEED = 2100;

export class ArcherGame extends GameBase {
  constructor() {
    super('archer', 'Star Archer');
    this.trackNeeds = 'hand';
    this.duration = 60; this.maxLives = 0;
    this.needs = { face: false };
    this.allow = { swipe: false, runes: false, faceMagic: false, chimes: false, overlays: true, scatter: false, snapshot: false, gravity: false, puff: false, tilt: false, barrier: false, doubleBlink: false };
    this.cues = [{ cue: 'pinch', key: 'Press' }, { cue: 'swipe', key: 'Drag back' }, { cue: 'twoPalms', cam: true }];
  }

  playCoach() {
    return app.mode === 'camera'
      ? { icon: 'pinch', html: '<b>Pinch, pull back, let go</b> to shoot<small>Two hands: one is the bow, pinch-pull with the other</small>' }
      : { icon: 'pinch', html: '<b>Press, drag back, release</b> to shoot<small>The further you pull, the stronger the shot</small>' };
  }

  reset() {
    this.arrows = []; this.lanterns = []; this.spawnT = 0.5; this.draw = null;
    this.wind = rand(-60, 60); this.windT = 8; this.hitsN = 0; this.shots = 0;
  }

  spawn() {
    const W = app.W, H = app.H, gold = Math.random() < 0.14, fromLeft = Math.random() < 0.5;
    const r = gold ? 22 : rand(26, 36);
    this.lanterns.push({ x: fromLeft ? -40 : W + 40, y: rand(H * 0.16, H * 0.55), vx: (fromLeft ? 1 : -1) * rand(60, 130) * (gold ? 1.5 : 1), r, gold, ph: rand(TAU), hue: gold ? '#ffe27a' : ['#ff9be8', '#7ff3ff', '#ffb46b', '#9dff9a'][(Math.random() * 4) | 0] });
  }

  /** The current draw: { hand, ax, ay (string anchor), bx, by (bow, if two hands) }. */
  updateDraw() {
    const inp = app.input;
    if (!this.draw) {
      const e = inp.events.find((q) => q.type === 'pinchStart');
      if (!e) return;
      const h = inp.allHands().find((x) => x.label === e.hand);
      if (!h) return;
      this.draw = { hand: h, ax: e.x, ay: e.y };
      app.audio.tick(0, 0.3);
      return;
    }
    const d = this.draw, h = d.hand;
    // two-hand bow: the other camera hand, if present, is the bow
    const bow = h.source === 'camera' ? inp.hands.find((x) => x !== h && x.present) : null;
    d.bow = bow ? { x: bow.palmX, y: bow.palmY } : null;
    d.x = h.x; d.y = h.y;
    if (!h.present || !h.pinch) this.release();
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
    if (!a || a.power < 0.12) return;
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
    app.fx.text(l.x, l.y - l.r - 12, bull ? `Bullseye! +${gain}` : `+${gain}`, { color: l.hue, size: bull ? 20 : 17 });
  }

  resultTitle() { return `${this.hitsN} LANTERNS · ${this.shots ? Math.round((this.hitsN / this.shots) * 100) : 0}% ACCURACY`; }

  drawBack(ctx) {
    if (this.state === 'intro') return;
    const t = app.t;
    // lanterns
    for (const l of this.lanterns) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(app.particles.spriteCanvas(l.hue), l.x - l.r * 2.6, l.y - l.r * 2.6, l.r * 5.2, l.r * 5.2); ctx.restore();
      ctx.save();
      ctx.fillStyle = rgba(l.hue, 0.85); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(l.x, l.y, l.r * 0.8, l.r, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(40, 20, 60, 0.35)';
      for (const k of [-0.4, 0, 0.4]) { ctx.beginPath(); ctx.ellipse(l.x, l.y, l.r * 0.8 * Math.abs(k || 0.05), l.r, 0, 0, TAU); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(l.x, l.y, l.r * 0.18, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // wind flag (top-left, under the HUD)
    const fx = 40, fy = HUD_SUB_Y + 30, k = clamp(this.wind / 90, -1, 1);
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy + 40); ctx.stroke();
    ctx.fillStyle = rgba(this.accent, 0.8); ctx.beginPath(); ctx.moveTo(fx, fy);
    ctx.quadraticCurveTo(fx + k * 22, fy + 4 + Math.sin(t * 6) * 3, fx + k * 40, fy + 8); ctx.lineTo(fx, fy + 16); ctx.fill();
    ctx.restore();
    glowText(ctx, `WIND ${Math.abs(Math.round(this.wind / 10))}`, fx + 6, fy + 54, { size: 9, font: 'Inter', weight: 700, align: 'left', spacing: 2, color: 'rgba(255,255,255,0.55)', blur: 0 });
    // arrows
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const ar of this.arrows) {
      const tr = ar.trail;
      for (let i = 2; i < tr.length; i += 2) { ctx.strokeStyle = rgba(this.accent, (i / tr.length) * 0.7); ctx.lineWidth = 3 * (i / tr.length); ctx.beginPath(); ctx.moveTo(tr[i - 2], tr[i - 1]); ctx.lineTo(tr[i], tr[i + 1]); ctx.stroke(); }
      const a = Math.atan2(ar.vy, ar.vx);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(ar.x, ar.y); ctx.lineTo(ar.x - Math.cos(a) * 26, ar.y - Math.sin(a) * 26); ctx.stroke();
    }
    ctx.restore();
    // the draw: bow, string and a dotted trajectory preview
    const aim = this.aim();
    if (aim && this.draw.x !== undefined) {
      const d = this.draw;
      ctx.save(); ctx.lineCap = 'round';
      const bowR = 46, ang = Math.atan2(aim.uy, aim.ux);
      ctx.strokeStyle = rgba(this.accent, 0.9); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(aim.ox, aim.oy, bowR, ang - 1.2, ang + 1.2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(aim.ox + Math.cos(ang - 1.2) * bowR, aim.oy + Math.sin(ang - 1.2) * bowR); ctx.lineTo(d.x, d.y);
      ctx.lineTo(aim.ox + Math.cos(ang + 1.2) * bowR, aim.oy + Math.sin(ang + 1.2) * bowR); ctx.stroke();
      // trajectory preview
      const v = SPEED * (0.35 + 0.65 * aim.power);
      let x = aim.ox, y = aim.oy, vx = aim.ux * v, vy = aim.uy * v;
      ctx.fillStyle = rgba('#ffffff', 0.55);
      for (let i = 0; i < 16; i++) {
        for (let s = 0; s < 3; s++) { vy += GRAV / 90; vx += this.wind / 90; x += vx / 90; y += vy / 90; }
        ctx.globalAlpha = 1 - i / 16; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, TAU); ctx.fill();
      }
      ctx.restore();
      glowText(ctx, `${Math.round(aim.power * 100)}%`, d.x, d.y + 30, { size: 12, font: 'Inter', weight: 700, color: this.accent, blur: 6 });
    }
  }
}
