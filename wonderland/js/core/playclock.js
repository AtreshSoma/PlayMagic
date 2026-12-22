// ---------------------------------------------------------------------------
// Play clock for the grown-up time limit. Counts active play (not the start
// gate, not while the grown-up panel is open, not in a background tab), and
// survives a reload in the same tab (sessionStorage), so the limit can't be
// skipped by refreshing. A new tab or a new day starts fresh.
// ---------------------------------------------------------------------------
const KEY = 'wonderland-portal.playclock';
const today = () => new Date().toDateString();

export class PlayClock {
  constructor() {
    this.played = 0; this.bonus = 0; this.saveT = 0;
    try {
      const d = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      if (d && d.day === today()) { this.played = +d.played || 0; this.bonus = +d.bonus || 0; }
    } catch { /* storage blocked */ }
  }
  save() { try { sessionStorage.setItem(KEY, JSON.stringify({ day: today(), played: this.played, bonus: this.bonus })); } catch { /* ignore */ } }
  tick(dt) { this.played += dt; if ((this.saveT += dt) > 5) { this.saveT = 0; this.save(); } }
  /** Has the limit (minutes, 0 = none) been reached? */
  over(limitMin) { return limitMin > 0 && this.played >= limitMin * 60 + this.bonus; }
  extend(sec) { this.bonus += sec; this.save(); }
  reset() { this.played = 0; this.bonus = 0; this.save(); }
}
