// ---------------------------------------------------------------------------
// Head gestures shared by PlayMagic and the Wonderland Portal.
//   nod   a deliberate dip down-and-up (or up-and-down) that comes back fast;
//         holding the head down, or a slow glance, is not a nod
//   shake left-right-left: two side-to-side reversals within a short window
// Inputs are head pitch / yaw relative to the player's neutral pose; time is in
// seconds. update() returns the gestures recognised this sample.
// ---------------------------------------------------------------------------
export const HEAD_DEFAULTS = Object.freeze({
  nodAmp: 0.075,      // pitch a nod must dip (face-axis units); 0.05 also caught glances down
  nodWindow: 0.9,     // s the dip has to come back within
  nodCooldown: 0.8,   // s between nods
  shakeAmp: 0.13,     // yaw each side of a shake (half-face-width units)
  shakeWindow: 1.1,   // s for the two reversals
  guard: 0.8,         // s after a shake during which no nod fires (a shake wobbles the pitch too)
});

export class HeadGestures {
  constructor(opts = {}) {
    this.o = { ...HEAD_DEFAULTS, ...opts };
    this.nod = { armed: false, dir: 0, t0: 0, last: -1e9 };
    this.shake = { side: 0, flips: [], last: -1e9 };
  }

  /** @returns {('nod'|'shake')[]} gestures recognised by this sample */
  update(pitch, yaw, t) {
    const out = [], o = this.o, n = this.nod, s = this.shake;
    // nod
    const sg = Math.sign(pitch);
    if (!n.armed) {
      if (Math.abs(pitch) > o.nodAmp) { n.armed = true; n.dir = sg; n.t0 = t; }
    } else if (Math.abs(pitch) < o.nodAmp * 0.4 || sg === -n.dir) {
      if (t - n.t0 < o.nodWindow && t - n.last > o.nodCooldown && t - s.last > o.guard) { n.last = t; out.push('nod'); }
      n.armed = false;
    } else if (t - n.t0 > o.nodWindow + 0.4) n.armed = false;
    // shake
    const side = yaw > o.shakeAmp ? 1 : yaw < -o.shakeAmp ? -1 : 0;
    if (side && side !== s.side) { if (s.side) s.flips.push(t); s.side = side; }
    while (s.flips.length && t - s.flips[0] > o.shakeWindow) s.flips.shift();
    if (s.flips.length >= 2 && t - s.last > o.shakeWindow) { s.last = t; s.flips.length = 0; out.push('shake'); }
    return out;
  }
}
