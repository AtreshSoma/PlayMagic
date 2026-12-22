// ---------------------------------------------------------------------------
// Turns ~30 Hz camera samples into a 60+ Hz cursor that is still at rest and
// keeps up when you move.
//   sample()  One Euro filter (Casiez et al., CHI 2012): the cut-off rises
//             with speed, so a resting hand is smoothed hard and a moving hand
//             hardly at all
//   frame()   between samples the point keeps gliding at its last speed, for
//             at most HOLD seconds, so motion does not arrive in 30 Hz steps.
//             The glide fades out as the hand slows, so stops do not overshoot.
// ---------------------------------------------------------------------------
const TAU = Math.PI * 2, HOLD = 0.045, DEAD = 110; // DEAD: px/s that is only camera noise
const k = (cut, dt) => { const r = TAU * cut * dt; return r / (r + 1); };

export class HandFilter {
  constructor({ rest = 1.3, beta = 0.04, dcut = 0.03, reach = 0.4, brakePow = 4, settle = 0.017 } = {}) { Object.assign(this, { rest, beta, dcut, reach, brakePow, settle }); this.reset(0, 0); this.init = false; }
  reset(x, y) { this.x = this.fx = this.px = x; this.y = this.fy = this.py = y; this.vx = this.vy = this.dx = this.dy = 0; this.t = -1; this.init = true; }

  /** A new camera measurement at time t (seconds). */
  sample(x, y, t) {
    if (!this.init) this.reset(x, y);
    const dt = this.t < 0 ? 0.033 : Math.min(0.1, Math.max(0.008, t - this.t)); this.t = t;
    const vx = (x - this.px) / dt, vy = (y - this.py) / dt, before = Math.hypot(this.dx, this.dy); this.px = x; this.py = y;
    const a = k(4 + this.dcut * Math.hypot(vx, vy), dt); this.dx += (vx - this.dx) * a; this.dy += (vy - this.dy) * a;
    const speed = Math.hypot(this.dx, this.dy), c = k(this.rest + this.beta * Math.max(0, speed - DEAD), dt);
    this.fx += (x - this.fx) * c; this.fy += (y - this.fy) * c;
    // Glide only when clearly moving. The newest step says whether the hand is braking: then glide much less.
    const now = Math.hypot(vx, vy), go = Math.min(1, Math.max(0, (speed - 160) / 300)), brake = before > 1 ? Math.min(1, now / before) ** this.brakePow : 0;
    this.glide = go * brake * this.reach;
  }

  /** The point to show now. */
  frame(t, dt) {
    const g = Math.min(HOLD, Math.max(0, t - this.t)), tx = this.fx + this.dx * g * (this.glide || 0), ty = this.fy + this.dy * g * (this.glide || 0);
    const a = 1 - Math.exp(-dt / this.settle), nx = this.x + (tx - this.x) * a, ny = this.y + (ty - this.y) * a, va = 1 - Math.exp(-dt / 0.045);
    if (dt > 0) { this.vx += ((nx - this.x) / dt - this.vx) * va; this.vy += ((ny - this.y) / dt - this.vy) * va; }
    this.x = nx; this.y = ny; return this;
  }
}
