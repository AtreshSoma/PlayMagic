// ---------------------------------------------------------------------------
// Sticker book: every full star jar earns that world's sticker. Only counts
// per world are kept, in this browser (localStorage): nothing about the child.
// ---------------------------------------------------------------------------
const KEY = 'wonderland-portal.stickers.v1';

export const stickers = {
  data: {},
  load() {
    try { const d = JSON.parse(localStorage.getItem(KEY) || '{}'); this.data = d && typeof d === 'object' ? d : {}; } catch { this.data = {}; }
    return this;
  },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* storage blocked */ } },
  /** One more sticker for `world`; returns the new count. */
  award(world) {
    if (!world || world === 'hub' || world === 'gate') return 0;
    this.data[world] = (this.data[world] || 0) + 1;
    this.save();
    return this.data[world];
  },
  count(world) { return this.data[world] || 0; },
  total() { return Object.values(this.data).reduce((a, b) => a + (+b || 0), 0); },
  clear() { this.data = {}; this.save(); },
};
