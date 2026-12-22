// ---------------------------------------------------------------------------
// Grown-up settings, saved in this browser only (localStorage).
// Nothing about the child is stored: just sound, mirror opacity, input and the play-time limit.
// ---------------------------------------------------------------------------
const KEY = 'wonderland-portal.settings.v1';

const DEFAULTS = Object.freeze({
  sound: true,     // master on/off
  volume: 0.7,     // 0..1 (the engine is already soft; this scales it)
  mirror: 0.35,    // camera mirror opacity 0..1 (0 hides the child's image)
  input: 'camera', // 'camera' = camera + touch/mouse · 'touch' = touch/mouse only
  timeLimit: 0,    // minutes of play before a gentle rest (0 = no limit)
});

export const settings = {
  data: { ...DEFAULTS },
  listeners: new Set(),

  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) Object.assign(this.data, JSON.parse(raw));
    } catch { /* private window or blocked storage: defaults are fine */ }
    // sanitise anything odd that may have been stored
    const d = this.data;
    d.sound = d.sound !== false;
    d.volume = Number.isFinite(+d.volume) ? Math.min(1, Math.max(0, +d.volume)) : DEFAULTS.volume;
    d.mirror = Number.isFinite(+d.mirror) ? Math.min(1, Math.max(0, +d.mirror)) : DEFAULTS.mirror;
    d.input = d.input === 'touch' ? 'touch' : 'camera';
    d.timeLimit = [0, 10, 15, 20, 30, 45, 60].includes(+d.timeLimit) ? +d.timeLimit : 0;
    return this;
  },

  set(key, value) {
    this.data[key] = value;
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* ignore */ }
    for (const fn of this.listeners) fn(key, value);
  },

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
};

/** The look chosen on PlayMagic Home: 'day', 'night' or 'xmas' (Christmas by default in December). */
export const season = (() => {
  let t = '';
  try { t = JSON.parse(localStorage.getItem('aetheria.v1') || '{}').settings?.theme || ''; } catch { /* storage blocked */ }
  return ['day', 'night', 'xmas'].includes(t) ? t : new Date().getMonth() === 11 ? 'xmas' : 'day';
})();
