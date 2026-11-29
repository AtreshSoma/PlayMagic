// ---------------------------------------------------------------------------
// SHADOW PUPPETS · a lantern-lit shadow theatre (free play)
// Your hands become shadows on a warm paper wall. Hand shapes call animal
// spirits out of the shadows, each with its own little scene and sound:
//   peace sign  → rabbit (hops away)         open palm   → bird (flaps up)
//   fist        → turtle (plods along)        thumbs up   → dog (wags, barks)
//   pointing    → snail (leaves a sparkle)    two open palms, side by side → butterfly
// The Spellbook-style counter shows how many of the six spirits you've met.
// Without a camera: hold H P F T (or I to point) and move the mouse; your
// pointer casts a hand shadow.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { GameBase, HUD_Y } from './base.js';
import { glowText } from '../ui/draw.js';
import { TAU, clamp, rgba, rand } from '../core/util.js';

const SPIRITS = {
  rabbit: { pose: 'peace', name: 'Rabbit', note: 74 },
  bird: { pose: 'open', name: 'Bird', note: 79 },
  turtle: { pose: 'fist', name: 'Turtle', note: 55 },
  dog: { pose: 'thumbsUp', name: 'Dog', note: 62 },
  snail: { pose: 'point', name: 'Snail', note: 67 },
  butterfly: { pose: 'frame', name: 'Butterfly', note: 84 },
};
const HOLD = 0.45; // s a shape is held before its spirit appears
const INK = 'rgba(28, 14, 20, 0.88)';
const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];

export class PuppetsGame extends GameBase {
  constructor() {
    super('puppets', 'Shadow Puppets');
    this.trackNeeds = null;
    this.duration = Infinity; this.maxLives = 0;
    this.needs = { face: false };
    this.allow = { swipe: false, runes: false, faceMagic: false, chimes: false, overlays: true, scatter: false, snapshot: true, gravity: false, puff: false, tilt: false, barrier: false, doubleBlink: false };
    this.cues = [{ cue: 'peace', key: 'P' }, { cue: 'open', key: 'H' }, { cue: 'fist', key: 'F' }, { cue: 'thumbsUp', key: 'T' }];
  }

  playCoach() {
    return app.mode === 'camera'
      ? { icon: 'peace', html: 'Make <b>shapes with your hands</b>: who comes out of the shadows?<small>Try a peace sign, an open palm, a fist, a thumbs up, pointing, or two palms</small>' }
      : { icon: 'pinch', html: 'Hold <b>P H F T</b> (or <b>I</b> to point) and move the mouse<small>Each shape calls a different spirit</small>' };
  }

  reset() { this.actors = []; this.holdT = {}; this.met = new Set(app.store.data.puppetsMet || []); this.cool = {}; }

  /** The shape being made and where (first matching hand). */
  shape() {
    const inp = app.input, g = inp.gest, m = inp.mouseHand;
    if (g.has('frame')) { const F = g.frame; return { pose: 'frame', x: (F.ax + F.bx) / 2, y: (F.ay + F.by) / 2 }; }
    if (m.present && inp.fb.held('KeyI')) return { pose: 'point', x: m.x, y: m.y };
    for (const h of inp.allHands()) {
      const pose = h.peace ? 'peace' : h.thumbsUp ? 'thumbsUp' : h.fist ? 'fist' : h.pointing ? 'point' : (h.source === 'mouse' ? m.keyPose === 'open' : h.open) ? 'open' : null;
      if (pose) return { pose, x: h.source === 'mouse' ? h.x : h.palmX, y: h.source === 'mouse' ? h.y : h.palmY };
    }
    return null;
  }

  summon(kind, x, y) {
    const sp = SPIRITS[kind], dir = x < app.W / 2 ? 1 : -1;
    this.actors.push({ kind, x, y, t: 0, dir, life: kind === 'turtle' || kind === 'snail' ? 6 : 3.4, seed: rand(TAU) });
    app.audio.pluck(440 * Math.pow(2, (sp.note - 69) / 12), { vel: 0.5, dur: 1, bright: 0.6 });
    if (kind === 'dog') setTimeout(() => app.audio.drum?.('tom', 0.5), 160);
    if (!this.met.has(kind)) {
      this.met.add(kind);
      app.store.data.puppetsMet = [...this.met]; app.store.save();
      app.fx.text(app.W / 2, app.H * 0.24, `You met the ${sp.name}! · ${this.met.size} of 6`, { color: '#ffd9a0', size: 24, dur: 1.8 });
      if (this.met.size === 6) app.audio.victory();
    }
  }

  play(dt) {
    const s = this.shape();
    for (const k of Object.keys(this.cool)) this.cool[k] -= dt;
    for (const kind of Object.keys(SPIRITS)) {
      const on = s && s.pose === SPIRITS[kind].pose;
      this.holdT[kind] = on ? (this.holdT[kind] || 0) + dt : 0;
      if (on && this.holdT[kind] >= HOLD && (this.cool[kind] || 0) <= 0) { this.summon(kind, s.x, s.y); this.cool[kind] = 2.2; }
    }
    this.cur = s;
    for (const a of this.actors) a.t += dt;
    this.actors = this.actors.filter((a) => a.t < a.life);
  }

  // ------------------------------------------------------------------ draw
  drawBack(ctx) {
    if (this.state === 'intro') return;
    const W = app.W, H = app.H, t = app.t;
    // warm paper wall lit by a flickering lantern
    ctx.save();
    const flick = 0.92 + 0.08 * Math.sin(t * 7) * Math.sin(t * 2.3);
    const g = ctx.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H * 0.45, Math.max(W, H) * 0.7);
    g.addColorStop(0, `rgba(255, 214, 150, ${0.55 * flick})`); g.addColorStop(0.55, 'rgba(200, 120, 70, 0.32)'); g.addColorStop(1, 'rgba(40, 14, 30, 0.6)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    // hand shadows (camera hands: thick bones + palm; mouse: a simple hand shape)
    const inp = app.input;
    ctx.save(); ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const h of inp.hands) {
      if (!h.present) continue;
      const P = h.pts, w = Math.max(10, h.scale * 0.32);
      ctx.lineWidth = w;
      ctx.beginPath(); for (const [a, b] of BONES) { ctx.moveTo(P[a].x, P[a].y); ctx.lineTo(P[b].x, P[b].y); } ctx.stroke();
      ctx.beginPath(); for (const [i, k] of [[0, 0], [1, 1], [5, 2], [9, 3], [13, 4], [17, 5]]) k ? ctx.lineTo(P[i].x, P[i].y) : ctx.moveTo(P[i].x, P[i].y); ctx.closePath(); ctx.fill();
    }
    const m = inp.mouseHand;
    if (m.present && !inp.cameraHandsPresent) this.mouseShadow(ctx, m.x, m.y, m.keyPose || (inp.fb.held('KeyI') ? 'point' : 'open'));
    ctx.restore();
    // shape progress ring
    if (this.cur) {
      const k = Math.max(...Object.keys(SPIRITS).map((kind) => (this.holdT[kind] || 0) / HOLD));
      if (k > 0 && k < 1) { ctx.save(); ctx.strokeStyle = 'rgba(255, 220, 160, 0.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(this.cur.x, this.cur.y - 90, 16, -Math.PI / 2, -Math.PI / 2 + clamp(k) * TAU); ctx.stroke(); ctx.restore(); }
    }
    for (const a of this.actors) this.drawActor(ctx, a);
  }

  mouseShadow(ctx, x, y, pose) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.ellipse(0, 18, 34, 40, 0, 0, TAU); ctx.fill();
    ctx.lineWidth = 15;
    const up = { open: [1, 1, 1, 1], peace: [1, 1, 0, 0], point: [1, 0, 0, 0], fist: [0, 0, 0, 0], thumbsUp: [0, 0, 0, 0] }[pose] || [1, 1, 1, 1];
    [-22, -8, 7, 21].forEach((fx, i) => { ctx.beginPath(); ctx.moveTo(fx, -10); ctx.lineTo(fx * 1.1, up[i] ? -62 : -18); ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(-30, 14); ctx.lineTo(pose === 'thumbsUp' ? -32 : -52, pose === 'thumbsUp' ? -46 : -6); ctx.stroke();
    ctx.restore();
  }

  drawActor(ctx, a) {
    const p = a.t / a.life, fade = Math.min(1, a.t * 4, (1 - p) * 5), d = a.dir;
    let x = a.x, y = a.y;
    ctx.save(); ctx.globalAlpha = fade; ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineCap = 'round';
    if (a.kind === 'rabbit') {
      x += d * a.t * 160; const hop = Math.abs(Math.sin(a.t * 7)) * 46; y -= hop + 40;
      ctx.beginPath(); ctx.ellipse(x, y, 30, 22, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(x + d * 26, y - 14, 14, 0, TAU); ctx.fill();
      ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x + d * 26, y - 22); ctx.lineTo(x + d * 18, y - 56); ctx.moveTo(x + d * 30, y - 22); ctx.lineTo(x + d * 34, y - 58); ctx.stroke();
    } else if (a.kind === 'bird') {
      x += d * a.t * 120; y -= a.t * 110 + 40; const flap = Math.sin(a.t * 14) * 0.8;
      ctx.beginPath(); ctx.ellipse(x, y, 18, 9, 0, 0, TAU); ctx.fill();
      ctx.lineWidth = 7;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + s * 22, y - 20 * flap - 10, x + s * 44, y - 30 * flap); ctx.stroke(); }
    } else if (a.kind === 'turtle') {
      x += d * a.t * 40; y += 30; const step = Math.sin(a.t * 5) * 5;
      ctx.beginPath(); ctx.ellipse(x, y, 42, 24, 0, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.arc(x + d * 48, y - 6, 11, 0, TAU); ctx.fill();
      ctx.lineWidth = 9; for (const lx of [-24, 24]) { ctx.beginPath(); ctx.moveTo(x + lx, y); ctx.lineTo(x + lx + step, y + 14); ctx.stroke(); }
    } else if (a.kind === 'dog') {
      y += 10; const wag = Math.sin(a.t * 18) * 0.7;
      ctx.beginPath(); ctx.ellipse(x, y, 40, 22, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(x + d * 40, y - 22, 17, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + d * 36, y - 38, 6, 12, d * 0.4, 0, TAU); ctx.fill();
      ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x - d * 38, y - 6); ctx.lineTo(x - d * (52 + 6 * wag), y - 26 + wag * 10); ctx.stroke();
      for (const lx of [-24, -10, 14, 28]) { ctx.beginPath(); ctx.moveTo(x + lx, y + 14); ctx.lineTo(x + lx, y + 34); ctx.stroke(); }
      if (a.t % 1 < 0.35) glowText(ctx, 'woof!', x + d * 66, y - 50, { size: 16, font: 'Inter', weight: 700, color: '#3a1a22', blur: 0 });
    } else if (a.kind === 'snail') {
      x += d * a.t * 26; y += 36;
      ctx.beginPath(); ctx.ellipse(x, y + 8, 34, 9, 0, 0, TAU); ctx.fill();
      ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(x - d * 4, y - 10, 18, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + d * 26, y + 2); ctx.lineTo(x + d * 34, y - 18); ctx.stroke();
      if (Math.random() < 0.3) app.particles.spawn(x - d * 30, y + 12, 0, -10, 0.8, 2, '#ffd9a0', 0, 0, 0.9, 0);
    } else if (a.kind === 'butterfly') {
      x += Math.sin(a.t * 2 + a.seed) * 60; y -= a.t * 70 + 40; const f = 0.4 + 0.6 * Math.abs(Math.sin(a.t * 12));
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + s * 18 * f, y - 8, 18 * f, 22, s * 0.4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + s * 14 * f, y + 14, 12 * f, 14, -s * 0.4, 0, TAU); ctx.fill(); }
      ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, y - 22); ctx.lineTo(x, y + 22); ctx.stroke();
    }
    ctx.restore();
  }

  drawHud(ctx) {
    glowText(ctx, `${this.met.size} / 6`, app.W / 2, HUD_Y + 28, { size: 26, glow: '#ffd9a0' });
    const names = Object.keys(SPIRITS).map((k) => (this.met.has(k) ? SPIRITS[k].name : '?')).join('  ·  ');
    glowText(ctx, names.toUpperCase(), app.W / 2, HUD_Y + 54, { size: 10, font: 'Inter', weight: 600, spacing: 2, color: 'rgba(255,255,255,0.65)', blur: 0 });
  }
}
