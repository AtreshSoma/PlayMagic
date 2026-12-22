// ---------------------------------------------------------------------------
// SHADOW PUPPETS · a lantern-lit shadow theatre (free play)
// Your hands become shadows on a warm paper screen. Hold a shape and an animal
// steps out of it:
//   peace sign  → rabbit (hops away)         open hand   → bird (flaps up)
//   fist        → turtle (plods along)       thumbs up   → dog (a reindeer at Christmas)
//   pointing    → snail                      two open hands → butterfly
// The row of animals along the top shows which of the six you have met.
// Tapping one makes its shape for you (touch, mouse or a pinch); on a keyboard
// hold P H F T I B.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { GameBase } from './base.js';
import { isXmas } from './art.js';
import { glowText } from '../ui/draw.js';
import { drawKey } from '../ui/signifiers.js';
import { TAU, clamp, rand } from '../core/util.js';

const SPIRITS = {
  rabbit: { pose: 'peace', name: 'Rabbit', note: 74, key: 'P', life: 3.4 },
  bird: { pose: 'open', name: 'Bird', note: 79, key: 'H', life: 3.4 },
  turtle: { pose: 'fist', name: 'Turtle', note: 55, key: 'F', life: 6 },
  dog: { pose: 'thumbsUp', name: 'Dog', xmas: 'Reindeer', note: 62, key: 'T', life: 3.8 },
  snail: { pose: 'point', name: 'Snail', note: 67, key: 'I', life: 6 },
  butterfly: { pose: 'frame', name: 'Butterfly', note: 84, key: 'B', life: 3.8 },
};
const KINDS = Object.keys(SPIRITS);
const nameOf = (k) => (isXmas() && SPIRITS[k].xmas) || SPIRITS[k].name;
const HOLD = 0.45; // s a shape is held before its animal appears
const INK = 'rgba(44, 20, 34, 0.92)';
const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];

/** An animal silhouette facing right, about 2 s wide and standing on (x, y). Uses the current fill colour. */
export function drawShadowAnimal(g, kind, x, y, s, t = 0, dir = 1, eye = '#ffe3ad') {
  g.save(); g.translate(x, y); g.scale(dir * s, s); g.strokeStyle = g.fillStyle; g.lineCap = 'round'; g.lineJoin = 'round';
  const oval = (cx, cy, rx, ry, a = 0) => { g.beginPath(); g.ellipse(cx, cy, rx, ry, a, 0, TAU); g.fill(); };
  const line = (w, ...p) => { g.lineWidth = w; g.beginPath(); p.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke(); };
  const eyeAt = (cx, cy, r = 0.05) => { const f = g.fillStyle; g.fillStyle = eye; oval(cx, cy, r, r); g.fillStyle = f; };
  if (kind === 'rabbit') {
    const e = Math.sin(t * 7) * 0.1; oval(-0.12, -0.42, 0.5, 0.38, -0.12); oval(-0.34, -0.26, 0.3, 0.26); oval(0.42, -0.76, 0.27, 0.22, 0.15); oval(0.26, -1.22, 0.085, 0.34, -0.22 + e); oval(0.44, -1.24, 0.085, 0.34, 0.02 + e); oval(-0.64, -0.46, 0.14, 0.14); oval(-0.28, -0.06, 0.28, 0.08); oval(0.28, -0.08, 0.15, 0.08); line(0.13, [0.2, -0.4], [0.28, -0.1]); eyeAt(0.5, -0.8);
  } else if (kind === 'bird') {
    const f = Math.sin(t * 13); oval(0, 0, 0.44, 0.24, -0.12); oval(0.42, -0.2, 0.2, 0.18); g.beginPath(); g.moveTo(0.58, -0.28); g.lineTo(0.84, -0.18); g.lineTo(0.58, -0.1); g.fill(); g.beginPath(); g.moveTo(-0.3, -0.04); g.lineTo(-0.94, -0.12); g.lineTo(-0.84, 0.06); g.lineTo(-0.92, 0.22); g.lineTo(-0.3, 0.14); g.fill();
    g.beginPath(); g.moveTo(0.2, -0.06); g.quadraticCurveTo(0.1, -0.7 * f - 0.1, -0.35, -1.05 * f); g.quadraticCurveTo(-0.32, -0.5 * f, -0.28, 0.04); g.fill(); eyeAt(0.47, -0.24, 0.04);
  } else if (kind === 'turtle') {
    const k = Math.sin(t * 5) * 0.08; g.beginPath(); g.moveTo(-0.68, -0.22); g.bezierCurveTo(-0.62, -0.98, 0.5, -0.98, 0.58, -0.22); g.closePath(); g.fill(); line(0.24, [0.5, -0.3], [0.76, -0.5 + k * 0.4]); oval(0.84, -0.54 + k * 0.4, 0.2, 0.16); line(0.2, [-0.42, -0.22], [-0.42 + k, -0.08]); line(0.2, [0.32, -0.22], [0.32 - k, -0.08]); line(0.1, [-0.66, -0.2], [-0.84, -0.12]); eyeAt(0.9, -0.58 + k * 0.4, 0.04);
    const f = g.strokeStyle; g.strokeStyle = eye; g.globalAlpha *= 0.4; line(0.035, [-0.36, -0.3], [-0.22, -0.56], [0.12, -0.56], [0.26, -0.3]); line(0.035, [-0.22, -0.56], [-0.3, -0.7]); line(0.035, [0.12, -0.56], [0.22, -0.7]); g.strokeStyle = f;
  } else if (kind === 'dog' && isXmas()) {
    const k = Math.sin(t * 9) * 0.06; oval(-0.08, -0.72, 0.5, 0.24); for (const [lx, m] of [[-0.44, 1], [-0.32, -1], [0.2, -1], [0.32, 1]]) line(0.095, [lx, -0.6], [lx + k * m, -0.04]); g.beginPath(); g.moveTo(0.18, -0.82); g.lineTo(0.5, -1.3); g.lineTo(0.7, -1.16); g.lineTo(0.44, -0.6); g.fill(); oval(0.68, -1.24, 0.24, 0.14, 0.25); oval(0.44, -1.36, 0.13, 0.055, -0.5);
    line(0.05, [0.55, -1.34], [0.46, -1.72], [0.56, -1.92]); line(0.05, [0.48, -1.6], [0.26, -1.72]); line(0.05, [0.62, -1.36], [0.72, -1.68], [0.9, -1.8]); line(0.05, [0.7, -1.6], [0.68, -1.82]); oval(-0.6, -0.8, 0.12, 0.08, -0.6); eyeAt(0.7, -1.29, 0.035); const f = g.fillStyle; g.fillStyle = '#ff4b4b'; oval(0.91, -1.17, 0.075, 0.075); g.fillStyle = f;
  } else if (kind === 'dog') {
    const w = Math.sin(t * 18) * 0.16; oval(-0.06, -0.56, 0.52, 0.25); for (const lx of [-0.44, -0.28, 0.2, 0.36]) line(0.14, [lx, -0.46], [lx, -0.07]); oval(0.5, -0.92, 0.27, 0.23); oval(0.76, -0.84, 0.2, 0.12); oval(0.36, -0.86, 0.1, 0.25, 0.25); line(0.12, [0.32, -0.6], [0.46, -0.84]); line(0.11, [-0.52, -0.66], [-0.72, -0.84], [-0.78 + w, -1.08]); eyeAt(0.58, -0.98, 0.045);
  } else if (kind === 'snail') {
    const k = Math.sin(t * 3) * 0.05; g.beginPath(); g.moveTo(-0.85, 0); g.quadraticCurveTo(-0.4, -0.3, 0.3, -0.2); g.quadraticCurveTo(0.5, -0.3, 0.5, -0.62); g.quadraticCurveTo(0.6, -0.84, 0.8, -0.68); g.quadraticCurveTo(0.86, -0.2, 0.62, 0); g.closePath(); g.fill(); oval(-0.12, -0.5, 0.46, 0.44); line(0.05, [0.6, -0.72], [0.54 + k, -1.04]); line(0.05, [0.72, -0.72], [0.8 + k, -1.02]); oval(0.54 + k, -1.06, 0.06, 0.06); oval(0.8 + k, -1.04, 0.06, 0.06);
    g.strokeStyle = eye; g.globalAlpha *= 0.45; g.lineWidth = 0.05; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i * 0.33, r = 0.03 + i * 0.0085; g.lineTo(-0.12 + Math.cos(a) * r, -0.5 + Math.sin(a) * r); } g.stroke();
  } else if (kind === 'butterfly') {
    const f = 0.35 + 0.65 * Math.abs(Math.sin(t * 8)); for (const m of [-1, 1]) { g.save(); g.scale(m * f, 1); g.beginPath(); g.moveTo(0, -0.05); g.bezierCurveTo(0.2, -0.85, 1.05, -0.9, 0.95, -0.35); g.bezierCurveTo(0.9, 0, 0.4, 0.05, 0, 0.05); g.fill(); g.beginPath(); g.moveTo(0, 0.02); g.bezierCurveTo(0.6, 0, 0.85, 0.3, 0.62, 0.6); g.bezierCurveTo(0.4, 0.8, 0.1, 0.4, 0, 0.12); g.fill(); eyeAt(0.62, -0.42, 0.11); eyeAt(0.45, 0.38, 0.075); g.restore(); }
    oval(0, 0, 0.08, 0.4); line(0.04, [-0.02, -0.36], [-0.16, -0.66]); line(0.04, [0.02, -0.36], [0.16, -0.66]);
  }
  g.restore();
}

export class PuppetsGame extends GameBase {
  constructor() {
    super('puppets', 'Shadow Puppets');
    this.trackNeeds = null;
    this.duration = Infinity; this.maxLives = 0;
    this.needs = { face: false };
    this.hideSelf = true; // the shadows are the player's picture
    this.allow = { swipe: false, runes: false, faceMagic: false, chimes: false, overlays: true, scatter: false, snapshot: false, gravity: false, puff: false, tilt: false, barrier: false, doubleBlink: false };
    this.cues = [{ cue: 'peace', key: 'P' }, { cue: 'open', key: 'H' }, { cue: 'fist', key: 'F' }, { cue: 'thumbsUp', key: 'T' }];
  }

  playCoach() {
    return app.mode === 'camera'
      ? { icon: 'peace', html: 'Make a <b>hand shape</b> and hold it. Who comes out?<small>Try peace, an open hand, a fist, thumbs up, pointing, or two open hands</small>' }
      : { icon: 'pinch', html: '<b>Click an animal</b> at the top to make its shape<small>Or hold P H F T I B and move the mouse</small>' };
  }

  reset() { this.actors = []; this.holdT = {}; this.cool = {}; this.met = new Set(app.store.data.puppetsMet || []); this.pick = null; this.badges = []; this.cur = null; }

  /** The shape being made and where (first matching hand). */
  shape() {
    const inp = app.input, g = inp.gest, m = inp.mouseHand;
    if (this.pick) return { pose: SPIRITS[this.pick.kind].pose, x: this.pick.x, y: this.pick.y, picked: true };
    if (g.has('frame')) { const F = g.frame, key = m.keyPose === 'frame'; return { pose: 'frame', x: key ? m.x : (F.ax + F.bx) / 2, y: key ? m.y : (F.ay + F.by) / 2 }; }
    if (inp.fb.held('KeyI')) return { pose: 'point', x: m.x, y: m.y };
    for (const h of inp.allHands()) {
      const mouse = h.source === 'mouse', pose = h.peace ? 'peace' : h.thumbsUp ? 'thumbsUp' : h.fist ? 'fist' : h.pointing ? 'point' : (mouse ? m.keyPose === 'open' : h.open) ? 'open' : null;
      if (pose) return { pose, x: mouse ? h.x : h.palmX, y: mouse ? h.y : h.palmY };
    }
    return null;
  }

  summon(kind, x, y) {
    const sp = SPIRITS[kind], first = !this.met.has(kind), S = this.size();
    this.actors.push({ kind, x: clamp(x, S, app.W - S), y: clamp(y, app.H * 0.36, app.H * 0.84), t: 0, dir: x < app.W / 2 ? 1 : -1, life: sp.life, seed: rand(TAU) });
    if (this.actors.length > 8) this.actors.shift();
    app.audio.pluck(440 * Math.pow(2, (sp.note - 69) / 12), { vel: 0.5, dur: 1, bright: 0.6 });
    if (kind === 'dog') { if (isXmas()) for (let i = 0; i < 3; i++) app.audio.chime(1760, { vel: 0.2, bright: 1, dur: 0.6, when: 0.15 + i * 0.14 }); else app.audio.drum('tom', 0.5, 0, 0.16); }
    if (!first) return;
    this.met.add(kind); app.store.data.puppetsMet = [...this.met]; app.store.save();
    const all = this.met.size === KINDS.length;
    app.fx.text(app.W / 2, app.H * 0.3, all ? 'You met everyone!' : `Hello, ${nameOf(kind)}!`, { color: '#ffffff', size: 34, dur: 1.8 });
    if (all) app.audio.victory();
  }

  size() { return clamp(Math.min(app.W, app.H) * 0.1, 46, 100); }

  play(dt) {
    // the animals along the top are buttons: each one makes its hand shape for a moment
    const W = app.W, n = KINDS.length, narrow = W < 860, r = narrow ? Math.min(27, (W - 24) / n / 2 - 3) : 30, gap = r * 2 + (narrow ? 6 : 14), y0 = narrow ? 104 : 46;
    this.badges = KINDS.map((kind, i) => { const x = W / 2 + (i - (n - 1) / 2) * gap, st = app.ui.target('puppet-' + kind, x, y0, r, {}); return { kind, x, y: y0, r, st }; });
    const hit = this.badges.find((b) => b.st.selected);
    if (hit) { this.pick = { kind: hit.kind, x: W * rand(0.3, 0.7), y: app.H * rand(0.52, 0.68), t: 1.1 }; this.holdT = {}; this.cool[hit.kind] = 0; app.audio.click(); }
    if (this.pick) { const fb = app.input.fb; if (fb.down && fb.y > y0 + r * 2) { this.pick.x = fb.x; this.pick.y = fb.y; } if ((this.pick.t -= dt) <= 0) this.pick = null; }

    const s = this.cur = this.shape();
    for (const kind of KINDS) {
      this.cool[kind] = (this.cool[kind] || 0) - dt;
      const on = s?.pose === SPIRITS[kind].pose; this.holdT[kind] = on ? (this.holdT[kind] || 0) + dt : 0;
      if (on && this.holdT[kind] >= HOLD && this.cool[kind] <= 0) { this.summon(kind, s.x, s.y); this.cool[kind] = 2.2; }
    }
    for (const a of this.actors) a.t += dt;
    this.actors = this.actors.filter((a) => a.t < a.life);
  }

  // ------------------------------------------------------------------ draw
  drawBack(ctx) {
    if (this.state === 'intro') return;
    const W = app.W, H = app.H, t = app.t, inp = app.input;
    // the paper screen, lit from behind by a flickering lantern; the curtains (fx/world.js) frame it
    const lit = 0.96 + 0.04 * Math.sin(t * 7) * Math.sin(t * 2.3), g = ctx.createRadialGradient(0, 0, 0.04, 0, 0, 1);
    g.addColorStop(0, `rgba(255, 240, 204, ${lit})`); g.addColorStop(0.5, 'rgba(255, 212, 144, .94)'); g.addColorStop(0.78, 'rgba(246, 168, 100, .72)'); g.addColorStop(1, 'rgba(214, 118, 72, 0)');
    ctx.save(); ctx.translate(W / 2, H * 0.53); ctx.scale(W * (W > 700 ? 0.44 : 0.6), H * 0.52); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); ctx.restore();

    ctx.save(); ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const h of inp.hands) {
      if (!h.present) continue;
      const P = h.pts; ctx.lineWidth = Math.max(12, h.scale * 0.34);
      ctx.beginPath(); for (const [a, b] of BONES) { ctx.moveTo(P[a].x, P[a].y); ctx.lineTo(P[b].x, P[b].y); } ctx.stroke();
      ctx.beginPath(); [0, 1, 5, 9, 13, 17].forEach((i, k) => (k ? ctx.lineTo(P[i].x, P[i].y) : ctx.moveTo(P[i].x, P[i].y))); ctx.closePath(); ctx.fill();
    }
    const m = inp.mouseHand, S = this.size() / 62;
    if (this.pick) this.handShadow(ctx, this.pick.x, this.pick.y, SPIRITS[this.pick.kind].pose, S);
    else if (m.present && !inp.cameraHandsPresent && this.state === 'play') this.handShadow(ctx, m.x, m.y, inp.fb.held('KeyI') ? 'point' : m.keyPose || 'open', S);
    ctx.restore();

    if (this.cur) {
      const k = Math.max(...KINDS.map((kind) => (this.holdT[kind] || 0) / HOLD));
      if (k > 0 && k < 1) { ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(this.cur.x, this.cur.y - 110 * S, 18, -Math.PI / 2, -Math.PI / 2 + clamp(k) * TAU); ctx.stroke(); ctx.restore(); }
    }
    for (const a of this.actors) this.drawActor(ctx, a);
  }

  /** The hand shadow for players without a camera. */
  handShadow(ctx, x, y, pose, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    if (pose === 'frame') { ctx.translate(-46, 0); this.palm(ctx, 'open', -1); ctx.translate(92, 0); this.palm(ctx, 'open', 1); } else this.palm(ctx, pose, 1);
    ctx.restore();
  }
  palm(ctx, pose, flip) {
    ctx.save(); ctx.scale(flip, 1); ctx.beginPath(); ctx.ellipse(0, 18, 32, 38, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.roundRect(-20, 40, 40, 46, 12); ctx.fill(); ctx.lineWidth = 15;
    const up = { peace: [1, 1, 0, 0], point: [1, 0, 0, 0], fist: [0, 0, 0, 0], thumbsUp: [0, 0, 0, 0] }[pose] || [1, 1, 1, 1], spread = pose === 'peace' ? 1.7 : 1.25;
    [-23, -8, 8, 22].forEach((fx, i) => { ctx.beginPath(); ctx.moveTo(fx, -4); ctx.lineTo(up[i] ? fx * spread : fx, up[i] ? -62 + Math.abs(i - 1.4) * 6 : -16); ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(-26, 18); if (pose === 'thumbsUp') ctx.lineTo(-30, -52); else if (pose === 'open' || pose === 'frame') ctx.lineTo(-56, -8); else ctx.lineTo(-20, -2); ctx.stroke(); ctx.restore();
  }

  drawActor(ctx, a) {
    const S = this.size(), p = a.t / a.life, d = a.dir, u = S / 46; let x = a.x, y = a.y, s = S * Math.min(1, 0.4 + a.t * 3);
    if (a.kind === 'rabbit') { x += d * a.t * 170 * u; y -= Math.abs(Math.sin(a.t * 7)) * 50 * u; }
    else if (a.kind === 'bird') { x += d * a.t * 130 * u; y -= a.t * 90 * u + 20; }
    else if (a.kind === 'turtle') x += d * a.t * 34 * u;
    else if (a.kind === 'snail') { x += d * a.t * 22 * u; if (Math.random() < 0.25) app.particles.spawn(x - d * S * 0.8, y, 0, -10, 0.8, 2.4, '#fff3c4', 0, 0, 0.9, 0); }
    else if (a.kind === 'dog' && isXmas()) { x += d * a.t * 150 * u; y -= Math.max(0, Math.sin(p * Math.PI)) * 120 * u; }
    else if (a.kind === 'butterfly') { x += Math.sin(a.t * 2 + a.seed) * 60 * u; y -= a.t * 60 * u + 20; }
    ctx.save(); ctx.globalAlpha = clamp(Math.min(a.t * 5, (1 - p) * 5)); ctx.fillStyle = INK; drawShadowAnimal(ctx, a.kind, x, y, s, a.t, d); ctx.restore();
    if (a.kind === 'dog' && !isXmas() && a.t % 1.1 < 0.4) glowText(ctx, 'Woof!', x + d * S * 1.3, y - S * 1.35, { size: 26, weight: 900, color: '#5a2430', blur: 0 });
  }

  drawHud(ctx) {
    for (const b of this.badges) {
      const on = this.met.has(b.kind), hot = this.cur?.pose === SPIRITS[b.kind].pose, r = b.r * (1 + b.st.hover * 0.08);
      ctx.save(); ctx.fillStyle = on ? '#fff1cf' : 'rgba(60, 24, 40, .55)'; ctx.strokeStyle = hot || b.st.hover > 0.5 ? '#ffffff' : 'rgba(255,255,255,.55)'; ctx.lineWidth = hot ? 5 : 3; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, TAU); ctx.fill(); ctx.stroke();
      const mid = b.kind === 'bird' ? 0.05 : b.kind === 'butterfly' ? 0.05 : b.kind === 'dog' ? (isXmas() ? 0.62 : 0.5) : b.kind === 'rabbit' ? 0.56 : 0.4, k = r * (b.kind === 'dog' && isXmas() ? 0.62 : b.kind === 'rabbit' ? 0.74 : 0.78);
      ctx.fillStyle = on ? '#4a2036' : 'rgba(255, 240, 210, .8)'; drawShadowAnimal(ctx, b.kind, b.x - (b.kind === 'rabbit' || b.kind === 'butterfly' ? 0 : r * 0.04), b.y + k * mid, k, 1.35, 1, on ? '#fff1cf' : 'rgba(60,24,40,.9)'); ctx.restore();
      if (app.mode !== 'camera' && app.W >= 860) drawKey(ctx, SPIRITS[b.kind].key, b.x, b.y + b.r + 18, 22);
    }
    if (app.W >= 860) glowText(ctx, `${this.met.size} of ${KINDS.length} met`, this.badges.length ? this.badges.at(-1).x + 84 : app.W / 2, 46, { size: 16, font: 'Inter', weight: 700, blur: 0 });
  }
}
