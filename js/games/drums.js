// ---------------------------------------------------------------------------
// AIR DRUMS · play a drum kit in the air (free play)
// Five pieces float in an arc: hi-hat · snare · kick · tom · crash.
//   camera   strike down through a drum with either hand: faster is louder.
//            The hand's whole path between two camera frames is tested, so a
//            quick hit can't slip through, and a drum has to be left (or the
//            hand has to stop falling) before the same hand can hit it again.
//   touch    every finger plays
//   mouse    click a drum, or A S Space L ;
// A soft beat keeps time (nod, G or the button starts and stops it). Playing
// along on the beat fills the ring. Nothing to lose: it's an instrument.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { GameBase, HUD_SUB_Y } from './base.js';
import { drawDrum, drawStick, isXmas } from './art.js';
import { glassPanel, glowText } from '../ui/draw.js';
import { drawKey } from '../ui/signifiers.js';
import { TAU, clamp, rgba, dist, fmt } from '../core/util.js';

const PADS = [
  { kind: 'hat', label: 'Hi-hat', key: 'KeyA', cap: 'A', col: '#ffd166', fx: 0.17, fy: 0.42, tall: [0.24, 0.3] },
  { kind: 'snare', label: 'Snare', key: 'KeyS', cap: 'S', col: '#ff5fa2', fx: 0.33, fy: 0.58, tall: [0.25, 0.52] },
  { kind: 'kick', label: 'Kick', key: 'Space', cap: 'Space', col: '#7a6bff', fx: 0.5, fy: 0.63, tall: [0.5, 0.7], big: 1.18 },
  { kind: 'tom', label: 'Tom', key: 'KeyL', cap: 'L', col: '#2fb8d8', fx: 0.67, fy: 0.58, tall: [0.75, 0.52] },
  { kind: 'crash', label: 'Crash', key: 'Semicolon', cap: ';', col: '#ffd166', fx: 0.83, fy: 0.42, tall: [0.76, 0.3], big: 1.15 },
];
const XMAS_COL = { snare: '#d83a4a', kick: '#1f9a63', tom: '#d83a4a' };
const BEAT = 60 / 96;
const STRIKE = 0.58; // downward speed that counts as a hit, in screen heights a second

/** Distance from point p to the segment a→b. */
function toSegment(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, k = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)); return dist(px, py, ax + dx * k, ay + dy * k); }

export class DrumsGame extends GameBase {
  constructor() {
    super('drums', 'Air Drums');
    this.trackNeeds = null;
    this.duration = Infinity; this.maxLives = 0;
    this.allow = { swipe: false, runes: false, faceMagic: false, chimes: false, overlays: true, scatter: false, snapshot: false, gravity: false, puff: false, tilt: false, barrier: false, doubleBlink: false };
    this.cues = [{ cue: 'reach', key: 'Click' }, { cue: 'flick', key: 'A S L ;' }, { cue: 'nod', key: 'G' }];
  }

  playCoach() {
    return app.mode === 'camera'
      ? { icon: 'palm', html: '<b>Hit down</b> on a drum with either hand<small>Faster hits are louder. Nod to start or stop the beat</small>' }
      : { icon: 'pinch', html: '<b>Click the drums</b> or press <b>A S Space L ;</b><small>G starts or stops the beat</small>' };
  }

  reset() {
    this.st = PADS.map(() => ({ flash: 0, vel: 0, keyWas: false }));
    this.sticks = new Map(); // hand → { x, y, down: Set of pads hit on this swing }
    this.groove = true; this.grooveT = 0; this.beatIdx = 0; this.meter = 0; this.hits = 0; this.onBeat = 0; this.ripples = [];
  }

  onStart() { app.audio.duckPad(0.2); }
  exit() { super.exit(); app.audio.duckPad(1); }

  pos(i) {
    const W = app.W, H = app.H, P = PADS[i], tall = H > W, [fx, fy] = tall ? P.tall : [P.fx, P.fy];
    return { x: W * fx, y: H * (H < 500 ? fy * 0.88 : fy), r: (tall ? clamp(W * 0.155, 46, 110) : clamp(Math.min(W * 0.072, H * 0.12), 40, 112)) * (P.big || 1) };
  }
  color(i) { return (isXmas() && XMAS_COL[PADS[i].kind]) || PADS[i].col; }

  strike(i, vel, x, y) {
    const pd = PADS[i], s = this.st[i], p = this.pos(i), pan = (p.x / app.W) * 2 - 1, col = this.color(i);
    vel = clamp(vel, 0.3, 1);
    app.audio.drum(pd.kind, vel, pan);
    if (isXmas() && pd.kind === 'crash') app.audio.chime(1568, { vel: 0.25 * vel, bright: 1, dur: 1.2, pan });
    s.flash = 1; s.vel = vel; this.hits++;
    // within 90 ms of a half-beat the ring fills
    if (this.groove) {
      const ph = (this.grooveT % (BEAT / 2)) / (BEAT / 2), off = Math.min(ph, 1 - ph) * BEAT / 2;
      if (off < 0.09) {
        this.onBeat++; this.meter += 0.07;
        if (this.meter >= 1) { this.meter = 0; app.audio.victory(); app.fx.text(app.W / 2, app.H * 0.32, 'What a drummer!', { color: '#ffe27a', size: 36, dur: 1.6 }); app.particles.emit({ x: app.W / 2, y: app.H * 0.34, count: 90, speed: [200, 620], life: [0.8, 1.6], colors: ['#ffd166', '#ff5fa2', '#5cd9ff', '#ffffff'], raw: true }); }
      } else this.meter = Math.max(0, this.meter - 0.03);
    }
    this.ripples.push({ x: p.x, y: p.y, r: p.r, t: 0, col, k: vel });
    app.particles.emit({ x: x ?? p.x, y: y ?? p.y, count: Math.round(8 + vel * 20), speed: [80, 260 + vel * 200], life: [0.3, 0.8], colors: [col, '#ffffff'], raw: true });
    if (pd.kind === 'crash' || pd.kind === 'kick') app.fx.shake = Math.max(app.fx.shake, 0.15 * vel);
  }

  toggleGroove() {
    this.groove = !this.groove; this.grooveT = 0; this.beatIdx = 0; this.meter = 0; app.audio.click();
  }

  play(dt) {
    const inp = app.input, H = app.H;
    for (const s of this.st) s.flash = Math.max(0, s.flash - dt * 4);
    this.ripples = this.ripples.filter((r) => (r.t += dt) < 0.6);

    const by = this.beatBtn(); this.btn = app.ui.target('drums-beat', by.x, by.y, by.h / 2, { rect: { left: by.x - by.w / 2, right: by.x + by.w / 2, top: by.y - by.h / 2, bottom: by.y + by.h / 2 } });
    const g = inp.fb.held('KeyG');
    if (inp.has('nod') || this.btn.selected || (g && !this.gWas)) this.toggleGroove();
    this.gWas = g;

    if (this.groove) {
      this.grooveT += dt;
      while (this.beatIdx * BEAT / 2 <= this.grooveT) {
        if (isXmas()) app.audio._sleigh?.(this.beatIdx % 2 ? 0.03 : 0.06); else app.audio.tickHat(this.beatIdx % 2 ? 0.25 : 0.4);
        if (this.beatIdx % 4 === 0) app.audio.thump(0.3);
        this.beatIdx++;
      }
      this.meter = Math.max(0, this.meter - dt * 0.02);
    }

    // camera hands: a fast downward pass through a drum is a hit
    for (const h of inp.hands) {
      if (!h.present) { this.sticks.delete(h); continue; }
      let s = this.sticks.get(h); if (!s) this.sticks.set(h, s = { x: h.palmX, y: h.palmY, down: new Set() });
      const falling = h.vy > STRIKE * H;
      if (h.vy < STRIKE * H * 0.3) s.down.clear();
      PADS.forEach((_, i) => {
        if (!falling || s.down.has(i)) return;
        const p = this.pos(i);
        if (toSegment(p.x, p.y, s.x, s.y, h.palmX, h.palmY) < p.r * 1.15) { s.down.add(i); this.strike(i, h.vy / (H * 2.4), h.palmX, h.palmY); }
      });
      s.x = h.palmX; s.y = h.palmY;
    }
    // pinches, clicks and every finger
    for (const e of inp.events) {
      if (e.type !== 'pinchStart' && e.type !== 'extraTap' || e.consumed) continue;
      const near = PADS.map((_, i) => { const p = this.pos(i); return [i, dist(e.x, e.y, p.x, p.y + p.r * 0.2) / p.r]; }).sort((a, b) => a[1] - b[1])[0];
      if (near[1] < 1.3) this.strike(near[0], 0.8, e.x, e.y);
    }
    PADS.forEach((pd, i) => { const s = this.st[i], k = inp.fb.held(pd.key); if (k && !s.keyWas) this.strike(i, 0.8); s.keyWas = k; });
  }

  beatBtn() { return { x: app.W / 2, y: HUD_SUB_Y + 44, w: 176, h: 48 }; }

  drawBack(ctx) {
    if (this.state === 'intro') return;
    const t = app.t, keys = app.mode !== 'camera';
    for (const r of this.ripples) {
      ctx.save(); ctx.strokeStyle = rgba(r.col, (1 - r.t / 0.6) * 0.9); ctx.lineWidth = 3 + r.k * 6;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * (1 + r.t * 2.2), r.r * (1 + r.t * 2.2) * 0.4, 0, 0, TAU); ctx.stroke(); ctx.restore();
    }
    PADS.forEach((pd, i) => {
      const p = this.pos(i), s = this.st[i], R = p.r, col = this.color(i), cym = pd.kind === 'hat' || pd.kind === 'crash', S = R * 2.3;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.2 + s.flash * 0.7; ctx.drawImage(app.particles.spriteCanvas(col), p.x - S, p.y - S, S * 2, S * 2); ctx.restore();
      drawDrum(ctx, pd.kind, p.x, p.y, R, col, s.flash * s.vel, t);
      const ly = p.y + R * (cym ? 1.5 : pd.kind === 'kick' ? 1.62 : 1.34) + (cym ? 0 : 4);
      glowText(ctx, pd.label, p.x, ly, { size: 17, font: 'Inter', weight: 700, blur: 0 });
      if (keys) drawKey(ctx, pd.cap, p.x, ly + 26, 24);
    });
    // a stick in every hand
    if (this.state === 'play') {
      const inp = app.input, list = inp.hands.filter((h) => h.present).map((h) => [h.palmX, h.palmY, clamp(-h.vy / 1500)]);
      if (!list.length && inp.mouseHand.present && inp.fb.pointerType !== 'touch') list.push([inp.fb.x, inp.fb.y, inp.fb.down ? 0 : 0.6]);
      const len = clamp(Math.min(app.W, app.H) * 0.2, 80, 170);
      list.forEach(([x, y, k], i) => drawStick(ctx, x, y, len, list.length > 1 ? (x < list[1 - i][0] ? 1 : -1) : x < app.W / 2 ? 1 : -1, k));
    }
  }

  drawHud(ctx) {
    glowText(ctx, fmt(this.hits), app.W / 2, 38, { size: 40, weight: 900, blur: 0 });
    this.subHud(ctx, this.groove && this.onBeat ? `${fmt(this.onBeat)} on the beat` : this.hits === 1 ? 'hit' : 'hits');
    const b = this.beatBtn(), on = this.groove, pulse = on ? 1 - ((this.grooveT % BEAT) / BEAT) : 0, x = b.x - b.w / 2 + 27;
    glassPanel(ctx, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, { r: b.h / 2 });
    if (this.btn?.hover) { ctx.save(); ctx.globalAlpha = this.btn.hover; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, b.h / 2); ctx.stroke(); ctx.restore(); }
    ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.arc(x, b.y, 14, 0, TAU); ctx.stroke();
    if (this.meter > 0.01) { ctx.strokeStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x, b.y, 14, -Math.PI / 2, -Math.PI / 2 + Math.min(1, this.meter) * TAU); ctx.stroke(); }
    ctx.fillStyle = on ? '#ffd166' : 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(x, b.y, 4 + pulse * 5, 0, TAU); ctx.fill(); ctx.restore();
    glowText(ctx, on ? 'Beat is on' : 'Start the beat', b.x + 18, b.y + 1, { size: 16, font: 'Inter', weight: 700, blur: 0 });
  }
}
