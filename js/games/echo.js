// ---------------------------------------------------------------------------
// POSE ECHO · gesture memory (a "Simon says" for hands and face)
// Four glowing pose stones sit around a central well. Each round the well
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
import { GameBase, HUD_SUB_Y } from './base.js';
import { drawCue, drawKey } from '../ui/signifiers.js';
import { glowText } from '../ui/draw.js';
import { mtof } from '../audio/audio.js';
import { TAU, clamp, rgba, pick } from '../core/util.js';

const POSES = {
  open: { cue: 'open', key: 'H', color: '#7ff3ff', note: 62 },
  peace: { cue: 'peace', key: 'P', color: '#ff9be8', note: 66 },
  fist: { cue: 'fist', key: 'F', color: '#ffb46b', note: 69 },
  thumbsUp: { cue: 'thumbsUp', key: 'T', color: '#9dff9a', note: 74 },
  smile: { cue: 'smile', key: '1', color: '#ffe27a', note: 71, face: true },
  mouth: { cue: 'mouth', key: '2', color: '#b69bff', note: 76, face: true },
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
    if (this.phase === 'show') return { icon: 'peace', html: '<b>Watch</b> the sequence<small>Remember the order of the poses</small>' };
    return app.mode === 'camera'
      ? { icon: 'peace', html: '<b>Echo it back:</b> make each pose in order<small>Hold each pose for a beat, then relax your hand</small>' }
      : { icon: 'pinch', html: '<b>Tap the stones</b> in order, or press <b>H P F T</b>' };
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
    const keys = Object.keys(POSES).filter((k) => !POSES[k].face || this.pool().includes(k));
    const W = app.W, H = app.H, cx = W / 2, cy = H * 0.52, R = clamp(Math.min(W, H) * 0.3, 150, 280);
    const r = clamp(Math.min(W, H) * 0.075, 38, 62);
    return keys.map((k, i) => {
      const a = -Math.PI / 2 + (i / keys.length) * TAU;
      return { pose: k, x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R * 0.8, r };
    });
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
        app.fx.text(app.W / 2, app.H * 0.3, this.round % 5 === 0 ? `Round ${this.round}! Amazing memory` : `Round ${this.round} ✓`, { color: this.accent, size: 28 });
      }
    } else if (pose !== want && this.heldT >= WRONG_HOLD && (!POSES[pose].face || POSES[want].face)) {
      // (a natural smile or open mouth never counts as a mistake while a hand pose is wanted)
      this.spent = pose;
      this.phase = 'oops'; this.phaseT = 0;
      this.loseLife(app.W / 2, app.H * 0.32);
      app.fx.text(app.W / 2, app.H * 0.32 + 34, 'Watch again…', { color: '#c9a8ff', size: 16, font: 'Inter', weight: 600 });
    }
  }

  resultTitle() { return `${this.best} ROUND${this.best === 1 ? '' : 'S'} REMEMBERED`; }

  drawBack(ctx) {
    if (this.state === 'intro' || !this.layout) return;
    const t = app.t, W = app.W, H = app.H, cx = W / 2, cy = H * 0.52, cam = app.mode === 'camera';
    // the well: shows the pose being played, or the progress of your echo
    const showing = this.phase === 'show' && this.showI >= 0 ? this.seq[this.showI] : null;
    const col = showing ? POSES[showing].color : this.accent;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const wr = clamp(Math.min(W, H) * 0.11, 60, 100);
    ctx.drawImage(app.particles.spriteCanvas(col), cx - wr * 2, cy - wr * 2, wr * 4, wr * 4);
    ctx.restore();
    ctx.save(); ctx.fillStyle = 'rgba(12, 10, 36, 0.7)'; ctx.strokeStyle = rgba(col, 0.8); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, wr, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
    if (showing) drawCue(ctx, POSES[showing].cue, cx, cy, wr * 0.5, t, { accent: col });
    else if (this.phase === 'echo') {
      const n = this.seq.length;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i / n) * TAU, x = cx + Math.cos(a) * wr * 0.62, y = cy + Math.sin(a) * wr * 0.62;
        ctx.fillStyle = i < this.idx ? POSES[this.seq[i]].color : 'rgba(255,255,255,0.18)';
        ctx.beginPath(); ctx.arc(x, y, i < this.idx ? 5 : 3.5, 0, TAU); ctx.fill();
      }
      glowText(ctx, `${this.idx} / ${n}`, cx, cy, { size: 18, font: 'Inter', weight: 700, glow: this.accent, blur: 8 });
    }
    // the stones
    for (const s of this.layout) {
      const P = POSES[s.pose], f = this.flash[s.pose] || 0, hov = s.st?.hover || 0;
      const R = s.r * (1 + f * 0.18 + hov * 0.06);
      if (f > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = f; ctx.drawImage(app.particles.spriteCanvas(P.color), s.x - R * 2.4, s.y - R * 2.4, R * 4.8, R * 4.8); ctx.restore(); }
      ctx.save();
      ctx.fillStyle = 'rgba(12, 10, 36, 0.72)'; ctx.strokeStyle = rgba(P.color, 0.45 + f * 0.55 + hov * 0.3); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s.x, s.y, R, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
      drawCue(ctx, P.cue, s.x, s.y, R * 0.55, t, { anim: f > 0, glow: f > 0, accent: P.color, alpha: 0.6 + f * 0.4 });
      if (!cam) drawKey(ctx, P.key, s.x, s.y + R + 16, 18, { alpha: 0.65 });
    }
  }

  drawFront(ctx) {
    if (this.state === 'play') {
      const label = this.phase === 'show' ? 'WATCH' : this.phase === 'echo' ? 'YOUR TURN' : this.phase === 'oops' ? 'OOPS' : 'NICE!';
      glowText(ctx, `ROUND ${this.round} · ${label}`, app.W / 2, HUD_SUB_Y, { size: 11, font: 'Inter', weight: 700, spacing: 3, color: 'rgba(255,255,255,0.65)', blur: 0 });
    }
    super.drawFront(ctx);
  }
}
