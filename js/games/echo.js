// ---------------------------------------------------------------------------
// POSE ECHO · gesture memory (a "Simon says" for hands and face)
// Four pose stones sit around a circle. Each round the circle
// shows a sequence of poses, one at a time, each with its own note. Echo the
// sequence back: make each pose in order. Every round adds one more pose.
// A wrong pose costs a light and the sequence plays again; three lights.
//
// Poses: open palm · peace · fist · thumbs up (+ smile and open mouth once
// the camera sees a face). A pose counts once it is held for a beat, and the
// hands must relax (or change pose) before the same pose can count again, so
// "fist, fist" means two separate fists.
// Without a camera: tap the stones, or press H P F T (1 2 for the face poses).
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { GameBase } from './base.js';
import { drawBall, drawOrnament, isXmas } from './art.js';
import { drawCue, drawKey } from '../ui/signifiers.js';
import { glowText } from '../ui/draw.js';
import { mtof } from '../audio/audio.js';
import { TAU, clamp, pick, mixHex } from '../core/util.js';

const POSES = {
  open: { cue: 'open', name: 'Open hand', key: 'H', color: '#2fb4e8', note: 62 },
  peace: { cue: 'peace', name: 'Peace', key: 'P', color: '#f2609f', note: 66 },
  fist: { cue: 'fist', name: 'Fist', key: 'F', color: '#f5903a', note: 69 },
  thumbsUp: { cue: 'thumbsUp', name: 'Thumbs up', key: 'T', color: '#45b96a', note: 74 },
  smile: { cue: 'smile', name: 'Smile', key: '1', color: '#e8ae1c', note: 71, face: true },
  mouth: { cue: 'mouth', name: 'Open mouth', key: '2', color: '#8a6bf0', note: 76, face: true },
};
const HOLD = 0.22;        // s a pose must be held to count as an answer
const WRONG_HOLD = 0.5;   // s a different pose must be held before it counts as a mistake
const LATCH = 0.3;        // s a tapped stone stays "on" (mouse / touch)
const SHOW = 0.75;        // s each pose is shown while the sequence plays

export class EchoGame extends GameBase {
  constructor() {
    super('echo', 'Pose Echo');
    this.trackNeeds = 'any';
    this.duration = Infinity; this.maxLives = 3;
    this.allow = { swipe: false, runes: false, faceMagic: false, chimes: false, overlays: true, scatter: false, snapshot: false, doubleBlink: false, gravity: false, puff: false, barrier: false, tilt: false };
    this.cues = [{ cue: 'open', key: 'H' }, { cue: 'peace', key: 'P' }, { cue: 'fist', key: 'F' }, { cue: 'thumbsUp', key: 'T' }];
    this.needsHand = false;
  }

  playCoach() {
    if (this.phase === 'show') return { icon: 'peace', html: '<b>Watch</b> the poses<small>Remember their order</small>' };
    return app.mode === 'camera'
      ? { icon: 'peace', html: '<b>Your turn:</b> make the poses in the same order<small>Hold each one for a moment, then relax your hand</small>' }
      : { icon: 'pinch', html: '<b>Your turn:</b> click the pictures in the same order<small>Or press the letters under them</small>' };
  }

  reset() {
    this.seq = []; this.idx = 0; this.round = 0; this.phase = 'wait'; this.phaseT = 0;
    this.showI = -1; this.flash = {}; this.latch = {}; this.heldPose = null; this.heldT = 0; this.spent = null;
    this.faceSeen = -10; this.best = 0;
    this.nextRound();
  }

  /** The stones in play: four hand poses, plus the two face poses once a face (or keyboard) is around. */
  pool() {
    const face = app.mode !== 'camera' || app.t - this.faceSeen < 4;
    return Object.keys(POSES).filter((k) => !POSES[k].face || (face && this.round >= 3));
  }

  stones() {
    const keys = Object.keys(POSES).filter((k) => !POSES[k].face || this.pool().includes(k)), W = app.W, H = app.H, m = Math.min(W, H);
    const cx = W / 2, cy = H * 0.5, r = clamp(m * 0.082, 36, 78), R = clamp(H * 0.255, 112, 300), Rx = Math.min(W / 2 - r - 14, R * (W > H ? 1.35 : 1));
    if (H < 560) { // short screens: a row either side of the circle, clear of the score and the hint
      const half = Math.ceil(keys.length / 2), gap = Math.min((W / 2 - 70) / half, r * 2.9);
      return keys.map((k, i) => { const left = i < half, n = left ? half - i : i - half + 1; return { pose: k, x: cx + (left ? -1 : 1) * (48 + n * gap - r * 0.3), y: H * 0.5, r }; });
    }
    // four sit left, top, right and bottom; six share the ring evenly
    return keys.map((k, i) => { const a = -Math.PI / 2 + (i / keys.length) * TAU; return { pose: k, x: cx + Math.cos(a) * Rx, y: cy + Math.sin(a) * R, r }; });
  }

  nextRound() {
    this.round++;
    this.seq.push(pick(this.pool()));
    this.startShow();
  }

  startShow() {
    this.phase = 'show'; this.phaseT = -0.6; this.showI = -1; this.idx = 0;
    this.spent = null; this.heldPose = null; this.heldT = 0;
  }

  sound(pose, vel = 0.5) {
    const P = POSES[pose];
    app.audio.pluck(mtof(P.note), { vel, dur: 0.9, bright: 0.8 });
    app.audio.chime(mtof(P.note + 12), { vel: vel * 0.4, dur: 1 });
  }

  /** The single pose the player is making right now (camera pose, held key, or tapped stone). */
  currentPose() {
    const g = app.input.gest;
    for (const k of Object.keys(this.latch)) if (this.latch[k] > 0) return k;
    const live = Object.keys(POSES).filter((k) => g.has(k));
    // hand poses first: a smile while making a fist is still a fist
    return live[0] || null;
  }

  play(dt) {
    const inp = app.input;
    if (inp.face.present) this.faceSeen = app.t;
    this.phaseT += dt;
    for (const k of Object.keys(this.flash)) this.flash[k] = Math.max(0, this.flash[k] - dt * 2.5);
    for (const k of Object.keys(this.latch)) { this.latch[k] -= dt; if (this.latch[k] <= 0) delete this.latch[k]; }

    // tappable stones (always available, so mouse / touch players can echo too)
    this.layout = this.stones();
    for (const s of this.layout) {
      s.st = app.ui.target('echo-' + s.pose, s.x, s.y, s.r, { tip: '' });
      if (s.st.selected && this.phase === 'echo') this.latch[s.pose] = LATCH;
    }

    if (this.phase === 'show') {
      const i = Math.floor(this.phaseT / SHOW);
      if (i !== this.showI && i >= 0 && i < this.seq.length) { this.showI = i; this.flash[this.seq[i]] = 1; this.sound(this.seq[i], 0.45); }
      if (this.phaseT > this.seq.length * SHOW + 0.2) { this.phase = 'echo'; this.phaseT = 0; this.showI = -1; this.spent = this.currentPose(); }
      return;
    }
    if (this.phase === 'good') { if (this.phaseT > 1.1) this.nextRound(); return; }
    if (this.phase === 'oops') { if (this.phaseT > 1.2) this.startShow(); return; }

    // echo: a pose counts once held; the same pose counts again only after a change / release
    const pose = this.currentPose();
    if (pose !== this.heldPose) { this.heldPose = pose; this.heldT = 0; }
    else this.heldT += dt;
    if (!pose) { this.spent = null; return; }
    if (pose === this.spent) return;
    const want = this.seq[this.idx];
    if (pose === want && this.heldT >= HOLD) {
      this.spent = pose; this.idx++;
      this.flash[pose] = 1; this.sound(pose, 0.6);
      this.score += 10 * this.round; this.hit();
      const s = this.layout.find((q) => q.pose === pose);
      if (s) app.particles.emit({ x: s.x, y: s.y, count: 26, speed: [80, 300], colors: [POSES[pose].color, '#ffffff'], raw: true });
      if (this.idx >= this.seq.length) {
        this.phase = 'good'; this.phaseT = 0; this.best = Math.max(this.best, this.round);
        this.score += 50 * this.round * this.mult;
        app.audio.victory();
        app.fx.text(app.W / 2, app.H * 0.3, this.round % 5 === 0 ? `Round ${this.round}! Amazing memory!` : ['Nice!', 'You got it!', 'Super!', 'Wow!'][this.round % 4], { color: '#ffffff', size: 38 });
      }
    } else if (pose !== want && this.heldT >= WRONG_HOLD && (!POSES[pose].face || POSES[want].face)) {
      // (a natural smile or open mouth never counts as a mistake while a hand pose is wanted)
      this.spent = pose;
      this.phase = 'oops'; this.phaseT = 0;
      this.loseLife(app.W / 2, app.H * 0.32);
      app.fx.text(app.W / 2, app.H * 0.32 + 40, 'Watch once more', { color: '#ffffff', size: 24 });
    }
  }

  resultTitle() { return `${this.best} round${this.best === 1 ? '' : 's'} remembered`; }

  drawBack(ctx) {
    if (this.state === 'intro' || !this.layout) return;
    const t = app.t, W = app.W, H = app.H, cx = W / 2, cy = H * 0.5, cam = app.mode === 'camera';
    const showing = this.phase === 'show' && this.showI >= 0 ? this.seq[this.showI] : null, wr = clamp(Math.min(W, H) * 0.1, 48, 110), col = showing ? POSES[showing].color : null;
    // the circle: the pose being shown, or how far your copy has got
    ctx.save(); ctx.fillStyle = col || (app.themeKey === 'xmas' ? 'rgba(11, 48, 40, .86)' : 'rgba(22, 26, 74, .82)'); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, wr, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
    if (showing) { const k = 1 + 0.12 * (this.flash[showing] || 0); drawCue(ctx, POSES[showing].cue, cx, cy, wr * 0.5 * k, t, { glow: false, anim: false }); }
    else if (this.phase === 'echo') {
      const n = this.seq.length;
      for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i / n) * TAU, on = i < this.idx; ctx.fillStyle = on ? POSES[this.seq[i]].color : 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * wr * 0.74, cy + Math.sin(a) * wr * 0.74, on ? 9 : 6, 0, TAU); ctx.fill(); }
      glowText(ctx, `${this.idx}/${n}`, cx, cy, { size: 32, weight: 900, blur: 0 });
    } else if (this.phase === 'show') glowText(ctx, 'Watch', cx, cy, { size: 26, weight: 900, blur: 0 });
    else glowText(ctx, this.phase === 'good' ? '★' : '↻', cx, cy, { size: 52, weight: 900, color: this.phase === 'good' ? '#ffd049' : '#ffffff', blur: 0 });
    for (const s of this.layout) {
      const P = POSES[s.pose], f = this.flash[s.pose] || 0, hov = s.st?.hover || 0, live = f > 0 || this.phase === 'echo', R = s.r * (1 + f * 0.2 + hov * 0.06), y = s.y - f * 6;
      if (f > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = f; ctx.drawImage(app.particles.spriteCanvas(P.color), s.x - R * 2.4, y - R * 2.4, R * 4.8, R * 4.8); ctx.restore(); }
      ctx.save(); ctx.globalAlpha = live ? 1 : 0.72; const dark = mixHex(P.color, '#14082e', 0.38);
      if (isXmas()) drawOrnament(ctx, s.x, y, R, P.color, dark, 0, 1); else drawBall(ctx, s.x, y, R, P.color, dark);
      ctx.fillStyle = mixHex(P.color, '#14082e', 0.3); ctx.beginPath(); ctx.arc(s.x, y, R * 0.8, 0, TAU); ctx.fill();
      if (f > 0 || hov > 0.4) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(s.x, y, R, 0, TAU); ctx.stroke(); }
      ctx.restore();
      drawCue(ctx, P.cue, s.x, y, R * 0.5, t, { anim: false, glow: false, alpha: live ? 1 : 0.85 });
      glowText(ctx, P.name, s.x, s.y + s.r + 18, { size: 16, font: 'Inter', weight: 700, blur: 0 });
      if (!cam) drawKey(ctx, P.key, s.x, s.y + s.r + 44, 22);
    }
  }

  drawFront(ctx) {
    if (this.state === 'play') this.subHud(ctx, `Round ${this.round}   ·   ${{ show: 'Watch', echo: 'Your turn', oops: 'Look again', good: 'You did it' }[this.phase] || 'Watch'}`);
    super.drawFront(ctx);
  }
}
