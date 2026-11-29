// ---------------------------------------------------------------------------
// Celestial map: a parallax starfield that two-hand expansion zooms.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { TAU, rand } from '../core/util.js';

export class Starfield {
  constructor() {
    this.stars = Array.from({ length: 240 }, () => ({ x: rand(-1, 1), y: rand(-1, 1), z: rand(0.3, 1), s: rand(0.5, 1.6), p: rand(TAU) }));
  }

  draw(ctx) {
    const W = app.W, H = app.H, cx = W / 2, cy = H / 2, z = app.zoom, t = app.t, R = Math.max(W, H) * 0.55;
    const px = (app.input.cursor.active ? (app.input.cursor.x - cx) / W : 0) * 18;
    const py = (app.input.cursor.active ? (app.input.cursor.y - cy) / H : 0) * 18;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of this.stars) {
      const k = 1 + (z - 1) * s.z * 1.6;
      const x = cx + s.x * R * k - px * s.z, y = cy + s.y * R * k - py * s.z;
      if (x < -5 || x > W + 5 || y < -5 || y > H + 5) continue;
      ctx.globalAlpha = (0.25 + 0.35 * Math.sin(t * 1.5 + s.p)) * s.z;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, s.s * k, s.s * k);
    }
    ctx.restore();
  }
}
