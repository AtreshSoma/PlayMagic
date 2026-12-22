// ---------------------------------------------------------------------------
// REST: what the portal shows when the grown-up play-time limit is reached.
// A sleepy moon yawns under slow stars and a soft lullaby plays; nothing can
// be started from here. A grown-up can give more time (or lift the limit) in
// the grown-up corner, and the portal goes back Home by itself.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { TAU, clamp } from '../core/util.js';
import { glowSprite } from '../fx/sprites.js';

const LULLABY = [392, 330, 294, 330, 392, 440, 392, 330];

export class RestMode {
  constructor() { this.palette = 'breathe'; this.scenery = { islands: false }; }

  enter() { this.t = 0; this.noteT = 0; this.noteI = 0; app.coach.clear(); }

  update(dt) {
    this.t += dt;
    this.noteT -= dt;
    if (this.noteT <= 0) { app.sound.marimba(LULLABY[this.noteI++ % LULLABY.length] * 0.5, 0.04); this.noteT = 1.4; }
    for (const tp of app.input.taps) tp.used = true; // nothing to tap here
    if (!app.playClock.over(app.settings.data.timeLimit)) app.scenes.go('hub');
  }

  draw(ctx) {
    const W = app.W, H = app.H, t = this.t, u = app.u, cx = W / 2, cy = H * 0.45, R = clamp(Math.min(W, H) * 0.16, 70, 150);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5;
    ctx.drawImage(glowSprite('#fff2c0'), cx - R * 3, cy - R * 3, R * 6, R * 6); ctx.restore();
    // crescent moon with a sleeping face
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.sin(t * 0.5) * 0.06);
    ctx.fillStyle = '#fff4c8'; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(R * 0.45, -R * 0.2, R * 0.85, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#8a7040'; ctx.lineWidth = 4 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-R * 0.5, -R * 0.1, 10 * u, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    const yawn = 0.5 + 0.5 * Math.sin(t * 0.7);
    ctx.fillStyle = '#8a7040'; ctx.beginPath(); ctx.ellipse(-R * 0.45, R * 0.35, 6 * u, (3 + yawn * 6) * u, 0, 0, TAU); ctx.fill();
    ctx.restore();
    // floating Zzz
    ctx.save(); ctx.fillStyle = 'rgba(255, 244, 200, 0.85)'; ctx.font = app.font(26 * u, 700);
    for (let k = 0; k < 3; k++) { const p = ((t * 0.3 + k / 3) % 1); ctx.globalAlpha = Math.sin(p * Math.PI); ctx.fillText('z', cx + R * 0.6 + p * 60 * u + k * 8 * u, cy - R * 0.8 - p * 90 * u); }
    ctx.restore();
  }
}
