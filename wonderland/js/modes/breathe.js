// ---------------------------------------------------------------------------
// BREATHING BUBBLES: a calm-down world.
//
// A sleepy cloud breathes slowly in the middle of a soft night sky, and a ring
// of light shows the rhythm: it grows while breathing in, rests, then shrinks
// while breathing out. Breathing out is when the magic happens: open your
// mouth (as if blowing gently) and a bubble swells on the wand, then floats up
// when you stop. Long, slow breaths make big bubbles. Every bubble is a star.
// There are no words, no timer and nothing to lose, just a slow rhythm.
// Touch / mouse: press and hold anywhere while the ring shrinks to blow.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { TAU, clamp, rand, damp, hsl, ease } from '../core/util.js';
import { Bubble, homeBubble } from '../ui/bubble.js';
import { icon } from '../ui/icons.js';
import { StarJar } from '../ui/hud.js';
import { glowSprite } from '../fx/sprites.js';

const PHASES = [{ k: 'in', d: 4 }, { k: 'hold', d: 1.5 }, { k: 'out', d: 5 }, { k: 'rest', d: 1 }];

export class BreatheMode {
  constructor() {
    this.palette = 'breathe';
    this.coachAt = 'top';
    this.scenery = { islands: false };
    this.home = homeBubble(icon.home);
    this.mouthB = new Bubble({ id: 'blow', hue: 200, icon: icon.mouth, momentary: true });
    this.ui = [this.home, this.mouthB];
    this.jar = new StarJar(6);
  }

  enter() {
    this.phaseI = 0; this.phaseT = 0; this.ring = 0.6; this.blowing = 0; this.grow = 0; this.bubbles = []; this.noFaceT = 0;
    this.jar.reset();
    const noCam = app.input.cam.state === 'off' || app.input.cam.state === 'error';
    app.coach.show(noCam ? ['tap'] : ['mouth']);
    app.sound.marimba(392, 0.06);
  }
  exit() { app.sound.breathe(0); }

  get phase() { return PHASES[this.phaseI].k; }
  get cx() { return app.W / 2; }
  get cy() { return app.H * 0.52; }
  get R() { return clamp(Math.min(app.W, app.H) * 0.2, 90, 200); }

  layout() {
    const u = app.u, r = clamp(Math.min(app.W, app.H) * 0.05, 26, 42), m = 18 * u;
    this.home.place(r * 1.1 + m, r * 1.1 + m, r * 1.1);
    this.mouthB.place(app.W - r * 1.4 - m, app.H - r * 1.4 - m - 20 * u, r * 1.2);
    this.mouthB.hidden = app.input.face.present && this.noFaceT < 1;
  }

  release() {
    if (this.grow < 0.12) { this.grow = 0; return; }
    const s = this.grow;
    this.bubbles.push({ x: this.cx + rand(-10, 10), y: this.cy - this.R * 0.2, r: (20 + s * 70) * app.u, vy: -(30 + s * 20) * app.u, ph: rand(TAU), hue: rand(160, 320), t: 0 });
    app.sound.chime(0.8 + s * 0.6, 0.08);
    if (this.jar.add()) { app.sound.fanfare(0.08); app.particles.confetti(this.cx, this.cy, 40, 0.9); }
    this.grow = 0;
    app.coach.tried('mouth'); app.coach.tried('tap');
  }

  update(dt) {
    const inp = app.input, face = inp.face;
    this.noFaceT = face.present ? 0 : this.noFaceT + dt;
    this.layout();
    for (const b of this.ui) b.update(dt);
    this.jar.update(dt);

    // the breathing rhythm
    this.phaseT += dt;
    if (this.phaseT >= PHASES[this.phaseI].d) {
      this.phaseT = 0; this.phaseI = (this.phaseI + 1) % PHASES.length;
      if (this.phase === 'in') app.sound.marimba(392, 0.05);
      if (this.phase === 'out') app.sound.marimba(294, 0.05);
      if (this.phase === 'rest') this.release();
    }
    const p = this.phaseT / PHASES[this.phaseI].d;
    const target = this.phase === 'in' ? 0.6 + 0.4 * ease.inOut(p) : this.phase === 'hold' ? 1 : this.phase === 'out' ? 1 - 0.4 * ease.inOut(p) : 0.6;
    this.ring = damp(this.ring, target, 6, dt);

    // blowing: an open mouth, or a press anywhere (touch / mouse), or the blow bubble
    const pressed = inp.hands.some((h) => h.src !== 'cam' && h.pressed);
    const blow = Math.max(face.present ? clamp((face.mouth - 0.15) / 0.5) : 0, face.mouthOn ? 1 : 0, this.mouthB.held || pressed ? 1 : 0);
    this.blowing = damp(this.blowing, blow, 10, dt);
    app.sound.breathe(this.blowing > 0.2 ? this.blowing : 0);
    if (this.phase === 'out' && this.blowing > 0.3) this.grow = Math.min(1, this.grow + dt * 0.22 * this.blowing);
    else if (this.grow > 0 && this.blowing < 0.15) this.release();

    for (const b of this.bubbles) { b.t += dt; b.y += b.vy * dt; b.x += Math.sin(b.t * 1.4 + b.ph) * 18 * dt; }
    for (const b of this.bubbles) if (b.y < -b.r && !b.gone) { b.gone = true; }
    this.bubbles = this.bubbles.filter((b) => !b.gone);
    for (const tp of inp.taps) if (!tp.used) tp.used = true; // taps here just blow (no other action)
  }

  draw(ctx) {
    const t = app.t, u = app.u, cx = this.cx, cy = this.cy, R = this.R;
    // breathing ring
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const rr = R * (1.2 + this.ring * 0.9);
    ctx.globalAlpha = 0.35; ctx.drawImage(glowSprite('#9fd8ff'), cx - rr * 1.3, cy - rr * 1.3, rr * 2.6, rr * 2.6);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = this.phase === 'out' ? 'rgba(200, 245, 255, 0.85)' : 'rgba(170, 210, 255, 0.55)'; ctx.lineWidth = 6 * u;
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.stroke();
    // little stars on the ring mark the rhythm
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + t * 0.1, s = 10 * u; ctx.drawImage(glowSprite('#ffffff'), cx + Math.cos(a) * rr - s, cy + Math.sin(a) * rr - s, s * 2, s * 2); }
    ctx.restore();

    // the sleepy cloud: chest rises with the ring, cheeks puff while blowing
    const puff = 1 + (this.ring - 0.6) * 0.25;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(puff, puff);
    ctx.fillStyle = 'rgba(240, 246, 255, 0.95)';
    for (const [x, y, r] of [[-0.55, 0.1, 0.45], [0.55, 0.1, 0.45], [0, -0.15, 0.6], [-0.25, 0.3, 0.45], [0.25, 0.3, 0.45]]) { ctx.beginPath(); ctx.arc(x * R * 0.6, y * R * 0.6, r * R * 0.6, 0, TAU); ctx.fill(); }
    // face
    const blink = (t % 5) < 0.15;
    ctx.strokeStyle = '#4a5a8a'; ctx.lineWidth = 4 * u; ctx.lineCap = 'round';
    for (const s of [-1, 1]) { ctx.beginPath(); if (blink || this.phase === 'hold') { ctx.moveTo(s * R * 0.18 - 8 * u, -R * 0.05); ctx.lineTo(s * R * 0.18 + 8 * u, -R * 0.05); } else ctx.arc(s * R * 0.18, -R * 0.05, 8 * u, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255, 160, 190, 0.5)';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * R * 0.3, R * 0.08, (8 + this.blowing * 6) * u, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#4a5a8a';
    ctx.beginPath(); ctx.ellipse(0, R * 0.14, (4 + this.blowing * 4) * u, (3 + this.blowing * 7) * u, 0, 0, TAU); ctx.fill();
    ctx.restore();

    // the bubble growing on the wand
    if (this.grow > 0) {
      const r = (20 + this.grow * 70) * u, y = cy - R * 0.2 - r * 0.2;
      this.drawBubble(ctx, cx, y, r, 200 + t * 30);
    }
    for (const b of this.bubbles) this.drawBubble(ctx, b.x, b.y, b.r, b.hue);
  }

  drawBubble(ctx, x, y, r, hue) {
    ctx.save();
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(0.7, hsl(hue, 90, 75, 0.12)); g.addColorStop(1, hsl(hue + 60, 100, 80, 0.55));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = hsl(hue, 100, 85, 0.7); ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.4, r * 0.18, r * 0.1, -0.6, 0, TAU); ctx.fill();
    ctx.restore();
  }

  drawTop(ctx) {
    const u = app.u;
    for (const b of this.ui) b.draw(ctx);
    this.jar.draw(ctx, this.home.x + this.home.r * 2.6, this.home.y + 6 * u, 26 * u);
  }
}
