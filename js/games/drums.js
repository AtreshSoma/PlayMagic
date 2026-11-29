// ---------------------------------------------------------------------------
// AIR DRUMS · play a drum kit in the air (free play studio)
// Five glowing drums float in an arc: hi-hat · snare · kick · tom · crash.
// Strike down through a drum with either hand (harder strikes play louder),
// pinch on it, click or tap it, or use the keys. A soft backing groove keeps
// time (nod or press G to start / stop it); drums hit on the beat light up the
// groove meter. Nothing to lose: it's an instrument.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { GameBase, HUD_Y } from './base.js';
import { glowText } from '../ui/draw.js';
import { drawKey } from '../ui/signifiers.js';
import { TAU, clamp, rgba, dist } from '../core/util.js';

const PADS = [
  { kind: 'hat', label: 'Hi-hat', key: 'KeyA', cap: 'A', col: '#7ff3ff', fx: 0.2, fy: 0.5 },
  { kind: 'snare', label: 'Snare', key: 'KeyS', cap: 'S', col: '#ff9be8', fx: 0.35, fy: 0.68 },
  { kind: 'kick', label: 'Kick', key: 'Space', cap: 'Space', col: '#ffd36e', fx: 0.5, fy: 0.78 },
  { kind: 'tom', label: 'Tom', key: 'KeyL', cap: 'L', col: '#9dff9a', fx: 0.65, fy: 0.68 },
  { kind: 'crash', label: 'Crash', key: 'Semicolon', cap: ';', col: '#ffb46b', fx: 0.8, fy: 0.5 },
];
const BPM = 96, BEAT = 60 / BPM;
const STRIKE = 520; // px/s of downward hand speed that counts as a strike

export class DrumsGame extends GameBase {
  constructor() {
    super('drums', 'Air Drums');
    this.trackNeeds = null;
    this.duration = Infinity; this.maxLives = 0;
    this.needs = { face: false };
    this.allow = { swipe: false, runes: false, faceMagic: false, chimes: false, overlays: true, scatter: false, snapshot: false, gravity: false, puff: false, tilt: false, barrier: false, doubleBlink: false };
    this.cues = [{ cue: 'reach', key: 'Click' }, { cue: 'flick', key: 'A S L ;' }, { cue: 'nod', key: 'G' }];
  }

  playCoach() {
    return app.mode === 'camera'
      ? { icon: 'palm', html: '<b>Strike down</b> through a drum with either hand<small>Harder hits play louder · nod to start or stop the groove</small>' }
      : { icon: 'pinch', html: '<b>Click the drums</b> or press <b>A S Space L ;</b><small>G starts or stops the groove</small>' };
  }

  reset() {
    this.st = PADS.map(() => ({ flash: 0, vel: 0, cool: new Map(), keyWas: false }));
    this.groove = false; this.grooveT = 0; this.beatIdx = 0; this.meter = 0; this.hits = 0; this.onBeat = 0;
    this.ripples = []; this.prevY = new Map();
  }

  onStart() { app.audio.duckPad(0.2); }
  exit() { super.exit(); app.audio.duckPad(1); }

  pos(i) {
    const W = app.W, H = app.H, r = clamp(Math.min(W, H) * 0.085, 48, 92);
    return { x: W * PADS[i].fx, y: H * PADS[i].fy, r };
  }

  hit(i, vel, x, y) {
    const pd = PADS[i], s = this.st[i], p = this.pos(i);
    vel = clamp(vel, 0.25, 1);
    app.audio.drum(pd.kind, vel, (p.x / app.W) * 2 - 1);
    s.flash = 1; s.vel = vel; this.hits++;
    // on the groove's beat (±90 ms of a half-beat) the meter fills
    if (this.groove) {
      const ph = (this.grooveT % (BEAT / 2)) / (BEAT / 2), off = Math.min(ph, 1 - ph) * BEAT / 2;
      if (off < 0.09) { this.onBeat++; this.meter = Math.min(1, this.meter + 0.08); } else this.meter = Math.max(0, this.meter - 0.04);
    }
    this.ripples.push({ x: x ?? p.x, y: y ?? p.y, r: p.r, t: 0, col: pd.col, k: vel });
    app.particles.emit({ x: p.x, y: p.y, count: Math.round(10 + vel * 24), speed: [80, 260 + vel * 200], life: [0.3, 0.8], colors: [pd.col, '#ffffff'], raw: true });
    if (pd.kind === 'crash' || pd.kind === 'kick') app.fx.shake = Math.max(app.fx.shake, 0.15 * vel);
  }

  toggleGroove() {
    this.groove = !this.groove; this.grooveT = 0; this.beatIdx = 0;
    app.fx.text(app.W / 2, app.H * 0.28, this.groove ? 'Groove on' : 'Groove off', { color: this.accent, size: 20 });
  }

  play(dt) {
    const inp = app.input, now = app.t;
    for (const s of this.st) s.flash = Math.max(0, s.flash - dt * 4);
    this.ripples = this.ripples.filter((r) => (r.t += dt) < 0.6);
    if (inp.has('nod') || (inp.fb.held('KeyG') && !this.gWas)) this.toggleGroove();
    this.gWas = inp.fb.held('KeyG');

    // backing groove: soft hat on every half-beat, a pulse on the beat
    if (this.groove) {
      this.grooveT += dt;
      while (this.beatIdx * BEAT / 2 <= this.grooveT) {
        app.audio.tickHat(this.beatIdx % 2 ? 0.25 : 0.4);
        if (this.beatIdx % 4 === 0) app.audio.thump(0.3);
        this.beatIdx++;
      }
      this.meter = Math.max(0, this.meter - dt * 0.03);
    }

    // camera hands: a fast downward pass into a drum is a strike
    for (const h of inp.hands) {
      if (!h.present) continue;
      PADS.forEach((_, i) => {
        const p = this.pos(i), s = this.st[i];
        const inside = dist(h.palmX, h.palmY, p.x, p.y) < p.r * 1.15 || dist(h.x, h.y, p.x, p.y) < p.r;
        const cool = s.cool.get(h) || 0;
        if (inside && h.vy > STRIKE && now - cool > 0.14) { s.cool.set(h, now); this.hit(i, h.vy / 2200, h.palmX, h.palmY); }
      });
    }
    // pinches, clicks, taps
    for (const e of inp.events) {
      if (e.type !== 'pinchStart') continue;
      PADS.forEach((_, i) => { const p = this.pos(i); if (dist(e.x, e.y, p.x, p.y) < p.r * 1.2) this.hit(i, 0.75, e.x, e.y); });
    }
    // keys
    PADS.forEach((pd, i) => {
      const s = this.st[i], k = inp.fb.held(pd.key);
      if (k && !s.keyWas) this.hit(i, 0.8);
      s.keyWas = k;
    });
  }

  drawBack(ctx) {
    if (this.state === 'intro') return;
    const t = app.t, cam = app.mode === 'camera';
    for (const r of this.ripples) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(r.col, (1 - r.t / 0.6) * 0.8); ctx.lineWidth = 2 + r.k * 4;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r * (1 + r.t * 2.2), 0, TAU); ctx.stroke(); ctx.restore();
    }
    PADS.forEach((pd, i) => {
      const p = this.pos(i), s = this.st[i], R = p.r * (1 - s.flash * 0.08 * s.vel);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.25 + s.flash * 0.75;
      ctx.drawImage(app.particles.spriteCanvas(pd.col), p.x - R * 2.2, p.y - R * 2.2, R * 4.4, R * 4.4); ctx.restore();
      ctx.save();
      // drum head (an ellipse: seen slightly from above) and shell
      ctx.fillStyle = 'rgba(14, 10, 40, 0.85)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + R * 0.18, R, R * 0.55, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba(pd.col, 0.12 + s.flash * 0.4); ctx.strokeStyle = rgba(pd.col, 0.6 + s.flash * 0.4); ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, R, R * 0.55, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
      glowText(ctx, pd.label, p.x, p.y + R * 0.95, { size: 12, font: 'Inter', weight: 600, color: 'rgba(255,255,255,0.75)', blur: 0 });
      if (!cam) drawKey(ctx, pd.cap, p.x, p.y + R * 0.95 + 24, 18, { alpha: 0.6 });
    });
    // groove meter: a ring at the top centre that fills when you play on the beat
    if (this.groove) {
      const cx = app.W / 2, cy = HUD_Y + 80, pulse = 1 - ((this.grooveT % BEAT) / BEAT);
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = rgba('#ffffff', 0.12); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 22, 0, TAU); ctx.stroke();
      ctx.strokeStyle = this.accent; ctx.beginPath(); ctx.arc(cx, cy, 22, -Math.PI / 2, -Math.PI / 2 + this.meter * TAU); ctx.stroke();
      ctx.fillStyle = rgba(this.accent, 0.3 + pulse * 0.5); ctx.beginPath(); ctx.arc(cx, cy, 6 + pulse * 5, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  drawHud(ctx) {
    glowText(ctx, `${this.hits}`, app.W / 2, HUD_Y + 28, { size: 28, glow: this.accent });
    glowText(ctx, this.groove ? `HITS  ·  ${this.onBeat} ON THE BEAT` : 'HITS  ·  NOD OR G FOR A GROOVE', app.W / 2, HUD_Y + 54, { size: 10, font: 'Inter', weight: 600, spacing: 2.5, color: 'rgba(255,255,255,0.6)', blur: 0 });
  }
}
