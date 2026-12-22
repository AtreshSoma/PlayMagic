// ---------------------------------------------------------------------------
// Adaptive quality governor shared by PlayMagic and the Wonderland Portal.
// Watches a smoothed frame time: sustained slow frames (> slowMs for slowFor s)
// step quality down, sustained fast frames (< fastMs for fastFor s) step it back
// up, with a cool-down so it never oscillates; if the higher level then proves too
// slow, the next try waits longer. (fastMs sits above 16.7: a 60 Hz screen never runs faster.) Paused while the tab is hidden.
//   const gov = new QualityGovernor({ steps: 3, onChange: (level) => … });
//   gov.update(dtMs)   // every frame
// ---------------------------------------------------------------------------
export class QualityGovernor {
  constructor({ steps, onChange, slowMs = 21, fastMs = 17.6, slowFor = 2.5, fastFor = 8, cool = 6 } = {}) {
    Object.assign(this, { steps, onChange, slowMs, fastMs, slowFor, fastFor, cool });
    this.level = 0; this.ema = 16.7; this.slowT = 0; this.fastT = 0; this.coolT = 0;
    this.t = 0; this.upAt = -99; this.wait = fastFor;
  }

  set(level) { this.level = Math.max(0, Math.min(this.steps - 1, level)); }

  update(dtMs, hidden = typeof document !== 'undefined' && document.hidden) {
    this.ema += (Math.min(dtMs, 60) - this.ema) * 0.05;
    const s = dtMs / 1000; this.t += s;
    this.coolT = Math.max(0, this.coolT - s);
    if (this.coolT > 0 || hidden) return;
    if (this.ema > this.slowMs) { this.slowT += s; this.fastT = 0; }
    else if (this.ema < this.fastMs) { this.fastT += s; this.slowT = 0; }
    else this.slowT = this.fastT = 0;
    let next = this.level;
    if (this.slowT > this.slowFor && this.level < this.steps - 1) { next = this.level + 1; this.wait = this.t - this.upAt < 20 ? Math.min(120, this.wait * 3) : this.fastFor; }
    else if (this.fastT > this.wait && this.level > 0) { next = this.level - 1; this.upAt = this.t; }
    if (next !== this.level) { this.level = next; this.slowT = this.fastT = 0; this.coolT = this.cool; this.onChange?.(next); }
  }
}
