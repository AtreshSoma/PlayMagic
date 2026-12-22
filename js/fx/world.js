// ---------------------------------------------------------------------------
// Painted worlds. Every game (and the start screen) has its own illustrated
// place: sky, sun or moon, clouds and layered scenery with gentle parallax.
//
// A place is described once, for daytime, in PLACES. The theme then relights
// it: Midnight cools and darkens the paint and brings the stars out; Christmas
// covers the hills in snow, plants pines and makes it snow.
//
// Scenery is painted once per place / theme / size into offscreen layers and
// blitted afterwards, so a frame costs a few drawImage calls and no shader.
//   paintPlace(ctx, w, h, id, theme)   one still picture (Home tiles)
//   World                              the live, full-screen version
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { TAU, clamp, lerp, approach, hexToRgb, mixHex as mix } from '../core/util.js';

const P = Math.PI;
/** Small seeded generator, so a place looks the same every time it is painted. */
function seeded(str) {
  let s = 7; for (const ch of str) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  return (a = 1, b) => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296; return b === undefined ? r * a : a + r * (b - a); };
}

// k: painter · y: ridge height (0 top … 1 bottom) · a: roughness · c: colour
const L = (k, y, a, c, o = {}) => ({ k, y, a, c, ...o });
const PLACES = {
  home:        { sky: ['#2f86f0', '#7cc0ff', '#ffe0c4'], orb: [0.78, 0.26, 0.075, '#fff3c9'], clouds: 6, air: 'petals', layers: [L('mountains', 0.62, 0.2, '#86aee8'), L('hills', 0.74, 0.07, '#63c58d'), L('trees', 0.8, 0.05, '#3fa870'), L('hills', 0.9, 0.04, '#2f9561')] },
  rails:       { sky: ['#5b2a9e', '#d8508f', '#ffb27a'], orb: [0.5, 0.3, 0.13, '#ffe08a'], clouds: 3, layers: [L('city', 0.37, 0.2, '#7a3a94'), L('city', 0.39, 0.12, '#4c2476')] },
  kingdom:     { sky: ['#2a7de8', '#6cb8fb', '#cfeeff'], orb: [0.8, 0.2, 0.06, '#fff6d0'], clouds: 7, air: 'petals', layers: [L('mountains', 0.6, 0.22, '#7fa9ea'), L('castles', 0.7, 0.1, '#8f9fe6'), L('hills', 0.78, 0.1, '#58bd86'), L('hills', 0.9, 0.06, '#379a69')] },
  rally:       { sky: ['#3a3fae', '#e8688c', '#ffcf8a'], orb: [0.5, 0.36, 0.11, '#fff0b8'], clouds: 4, layers: [L('mesas', 0.5, 0.16, '#a8508f'), L('mesas', 0.54, 0.1, '#7a3a84')] },
  keeper:      { sky: ['#1a1a5e', '#4a34a8', '#a45bc4'], stars: 120, planets: [[0.16, 0.2, 0.075, '#ff9a6b', 1], [0.86, 0.3, 0.045, '#6fd6ff', 0]], air: 'dust', layers: [L('crystals', 0.86, 0.16, '#5a3bb0'), L('hills', 0.93, 0.04, '#38237f')] },
  slice:       { sky: ['#0f8fa8', '#4fc7b4', '#ffe9a8'], orb: [0.2, 0.22, 0.07, '#fff6cf'], clouds: 4, air: 'petals', layers: [L('hills', 0.7, 0.09, '#4fb894'), L('trees', 0.8, 0.08, '#2c9473'), L('hills', 0.91, 0.04, '#1f7a5e')] },
  runner:      { sky: ['#27348f', '#7a5ad6', '#ffa8c9'], orb: [0.5, 0.25, 0.1, '#ffe6f2'], stars: 60, clouds: 3, layers: [L('mountains', 0.35, 0.14, '#6a55c4'), L('mountains', 0.38, 0.07, '#4a3a9e')] },
  beat:        { sky: ['#2a1266', '#7a22a8', '#e0489a'], beams: ['#ff7ad9', '#6fd6ff', '#ffd166', '#9d7bff'], layers: [L('crowd', 0.9, 0.05, '#2b0f55')] },
  lightmirror: { sky: ['#06304a', '#0f5f78', '#2aa39a'], air: 'dust', layers: [L('crystals', 0.8, 0.22, '#157a86'), L('stalactites', 0.12, 0.18, '#0b4a60'), L('crystals', 0.92, 0.12, '#0a4a5c')] },
  gate:        { sky: ['#43208c', '#a03fae', '#ff9fae'], orb: [0.5, 0.44, 0.24, '#ffd9ec'], clouds: 4, layers: [L('mountains', 0.72, 0.18, '#7c3a9e'), L('arches', 0.86, 0.2, '#57277f'), L('hills', 0.93, 0.03, '#3f1c66')] },
  starcatcher: { sky: ['#14246b', '#3a56b4', '#9a8fe0'], orb: [0.5, 0.2, 0.08, '#fff3cf'], stars: 130, air: 'fireflies', layers: [L('mountains', 0.72, 0.16, '#3d509f'), L('pines', 0.84, 0.13, '#22407a'), L('hills', 0.93, 0.04, '#173064')] },
  sculptor:    { sky: ['#0b0f3c', '#2b2a86', '#6a3f9e'], stars: 220, planets: [[0.12, 0.76, 0.12, '#7a6bff', 1], [0.9, 0.16, 0.05, '#ff8fb0', 0]], air: 'dust', layers: [] },
  orchestra:   { sky: ['#0c2a5e', '#1c6a8c', '#6fd0b0'], stars: 90, aurora: ['#7affc8', '#6fb8ff', '#d79bff'], layers: [L('mountains', 0.74, 0.18, '#1d4f78'), L('lake', 0.8, 0, '#1a5a80')] },
  weaver:      { sky: ['#2c2f8f', '#7b62d6', '#ffb6c9'], orb: [0.22, 0.24, 0.06, '#fff0d0'], stars: 80, clouds: 4, air: 'fireflies', layers: [L('hills', 0.76, 0.1, '#7a63c4'), L('trees', 0.86, 0.06, '#54469e'), L('hills', 0.93, 0.03, '#40357f')] },
  pegs:        { sky: ['#0b6bb8', '#22a6c9', '#8fe6c8'], orb: [0.84, 0.18, 0.06, '#fff4c4'], clouds: 4, layers: [L('hills', 0.84, 0.06, '#2f9fa0'), L('tents', 0.92, 0.12, '#1f7f96'), L('hills', 0.96, 0.02, '#146680')] },
  sleigh:      { sky: ['#1b2f86', '#5a63c9', '#ffb59a'], orb: [0.72, 0.24, 0.11, '#fff3d4'], stars: 80, clouds: 5, layers: [L('mountains', 0.72, 0.2, '#5b62b4'), L('hills', 0.88, 0.05, '#3d4a94')] },
  // (new places go at the end: Christmas skies are picked by position)
  archer:      { sky: ['#2b2370', '#a04a94', '#ffb283'], orb: [0.2, 0.24, 0.07, '#fff0cf'], stars: 90, clouds: 3, air: 'fireflies', layers: [L('mountains', 0.78, 0.18, '#6d3f8f'), L('hills', 0.87, 0.06, '#4c2c78'), L('tents', 0.94, 0.1, '#3a2168'), L('hills', 0.975, 0.02, '#2b1853')] },
  drums:       { sky: ['#3b0f58', '#b02f66', '#ff9450'], beams: ['#ffd166', '#ff7ad9', '#6fd6ff', '#ffb46b'], layers: [L('crowd', 0.93, 0.05, '#35103f')] },
  puppets:     { sky: ['#7a3046', '#d98a52', '#ffe0a6'], orb: [0.5, 0.45, 0.3, '#fff0c8'], layers: [L('hills', 0.84, 0.06, '#a5583f'), L('curtain', 0.93, 0.13, '#b32a45')] },
  keeperduo:   { sky: ['#10245e', '#2f62b0', '#8f8be0'], stars: 130, planets: [[0.82, 0.2, 0.08, '#ffcf6b', 1], [0.14, 0.32, 0.05, '#ff8fb0', 0]], air: 'dust', layers: [L('crystals', 0.87, 0.14, '#2f5bb0'), L('hills', 0.93, 0.04, '#1d3a82')] },
  echo:        { sky: ['#1d1f6a', '#5a48b4', '#e0a0d0'], orb: [0.5, 0.2, 0.06, '#fff1f8'], stars: 90, clouds: 3, air: 'fireflies', layers: [L('mountains', 0.76, 0.14, '#5648a8'), L('arches', 0.88, 0.18, '#3f3390'), L('lake', 0.92, 0, '#3a48a8')] },
};
const XMAS_SKIES = [['#0b1f4f', '#34569f', '#c39bc4'], ['#08253f', '#1f6a7c', '#8fd0b8'], ['#141a52', '#5a4a9e', '#f0a3a8'], ['#0a1a44', '#27498c', '#9fc0ea']];
const SNOW = ['#4c69ab', '#6b8bc8', '#86a5da', '#9ab6e4'];

/** Apply the theme's light to a daytime description. */
export function relight(id, theme) {
  const src = PLACES[id] || PLACES.home, p = { ...src, id, theme, layers: src.layers.map((l) => ({ ...l })) };
  if (theme === 'night') {
    p.sky = src.sky.map((c, i) => mix(c, '#060922', [0.72, 0.6, 0.45][i]));
    p.layers.forEach((l) => { l.c = mix(l.c, '#080c2a', 0.58); });
    p.stars = Math.max(140, src.stars || 0); p.moon = true;
    if (p.air === 'petals') p.air = 'fireflies';
  }
  if (theme === 'xmas') {
    const n = Object.keys(PLACES).indexOf(p.id in PLACES ? p.id : 'home');
    p.sky = XMAS_SKIES[n % 4]; p.stars = 110; p.moon = true; p.air = 'snow'; p.snowy = true;
    const keep = new Set(['city', 'crowd', 'stalactites', 'crystals', 'arches', 'castles', 'lake', 'tents', 'curtain']);
    p.layers = p.layers.map((l, i) => ({ ...l, k: keep.has(l.k) ? l.k : l.k === 'mesas' ? 'mountains' : l.k === 'trees' ? 'pines' : l.k, c: l.k === 'curtain' ? '#b3202f' : keep.has(l.k) ? mix(l.c, '#1c3572', 0.55) : l.k === 'trees' || l.k === 'pines' ? '#17534a' : SNOW[Math.min(3, i + (p.layers.length < 3 ? 1 : 0))] }));
    if (['home', 'slice', 'weaver', 'kingdom'].includes(p.id)) p.layers.splice(-1, 0, L('village', 0.88, 0.09, '#2b3f7d'));
  }
  return p;
}

// ------------------------------------------------------------------ painters
const ridge = (rng, a) => { const f = [rng(1.2, 2.2), rng(3, 5), rng(7, 10)], p = [rng(TAU), rng(TAU), rng(TAU)]; return (u) => (Math.sin(u * f[0] * P + p[0]) * 0.6 + Math.sin(u * f[1] * P + p[1]) * 0.28 + Math.sin(u * f[2] * P + p[2]) * 0.12) * a; };
function shade(g, H, y, c, k = 0.35) { const gr = g.createLinearGradient(0, y, 0, H); gr.addColorStop(0, mix(c, '#ffffff', 0.12)); gr.addColorStop(0.25, c); gr.addColorStop(1, mix(c, '#05081f', k)); return gr; }
function ground(g, W, H, y, fn, fill) { g.beginPath(); g.moveTo(-2, H + 2); for (let i = 0; i <= 60; i++) g.lineTo((i / 60) * W, y * H + fn(i / 60) * H); g.lineTo(W + 2, H + 2); g.closePath(); g.fillStyle = fill; g.fill(); }

export function pine(g, x, y, h, col, snow, lights = false) {
  g.fillStyle = mix(col, '#1a1030', 0.5); g.fillRect(x - h * 0.035, y - h * 0.12, h * 0.07, h * 0.14);
  for (let k = 0; k < 3; k++) {
    const top = y - h * (1 - k * 0.22), bot = y - h * (0.52 - k * 0.2), w = h * (0.17 + k * 0.075);
    g.fillStyle = mix(col, '#ffffff', 0.06 * (2 - k));
    g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo(x + w * 0.4, (top + bot) / 2, x + w, bot); g.quadraticCurveTo(x, bot + h * 0.05, x - w, bot); g.quadraticCurveTo(x - w * 0.4, (top + bot) / 2, x, top); g.fill();
    if (snow) { g.fillStyle = 'rgba(244,249,255,.92)'; g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo(x + w * 0.3, top + (bot - top) * 0.45, x + w * 0.52, top + (bot - top) * 0.62); g.quadraticCurveTo(x + w * 0.2, top + (bot - top) * 0.42, x, top + (bot - top) * 0.62); g.quadraticCurveTo(x - w * 0.2, top + (bot - top) * 0.42, x - w * 0.52, top + (bot - top) * 0.62); g.quadraticCurveTo(x - w * 0.3, top + (bot - top) * 0.45, x, top); g.fill(); }
  }
  if (lights) { const C = ['#ffd166', '#ff6b6b', '#6fd6ff', '#ff9bd2']; for (let i = 0; i < 9; i++) { const v = 0.25 + (i / 9) * 0.68, w = h * 0.26 * v; g.fillStyle = C[i % 4]; g.beginPath(); g.arc(x + Math.sin(i * 2.3) * w * 0.7, y - h * (1 - v), h * 0.022, 0, TAU); g.fill(); } g.fillStyle = '#ffd166'; star(g, x, y - h * 1.02, h * 0.075); }
}
export function star(g, x, y, r, inner = 0.46, rot = 0) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + (i / 10) * TAU - P / 2, q = i % 2 ? r * inner : r; i ? g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
export function house(g, x, y, s, wall, roof, snow, chimney = true) {
  if (chimney) { g.fillStyle = mix(roof, '#200810', 0.3); g.fillRect(x + s * 0.18, y - s * 1.12, s * 0.15, s * 0.4); if (snow) { g.fillStyle = '#f4f9ff'; g.fillRect(x + s * 0.16, y - s * 1.16, s * 0.19, s * 0.07); } }
  g.fillStyle = wall; g.fillRect(x - s * 0.42, y - s * 0.6, s * 0.84, s * 0.6);
  g.fillStyle = roof; g.beginPath(); g.moveTo(x - s * 0.54, y - s * 0.56); g.lineTo(x, y - s * 1.08); g.lineTo(x + s * 0.54, y - s * 0.56); g.closePath(); g.fill();
  if (snow) { g.fillStyle = '#f4f9ff'; g.beginPath(); g.moveTo(x - s * 0.54, y - s * 0.6); g.lineTo(x, y - s * 1.14); g.lineTo(x + s * 0.54, y - s * 0.6); g.lineTo(x + s * 0.4, y - s * 0.66); g.lineTo(x + s * 0.24, y - s * 0.74); g.lineTo(x, y - s * 0.92); g.lineTo(x - s * 0.2, y - s * 0.76); g.lineTo(x - s * 0.36, y - s * 0.7); g.closePath(); g.fill(); }
  g.fillStyle = '#ffd98a'; for (const wx of [-0.27, 0.09]) g.fillRect(x + wx * s, y - s * 0.44, s * 0.18, s * 0.2);
}

const PAINT = {
  hills(g, W, H, l, r, p) { const f = ridge(r, l.a); ground(g, W, H, l.y, f, shade(g, H, (l.y - l.a) * H, l.c)); if (p.snowy) { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = Math.max(1.5, H * 0.004); g.beginPath(); for (let i = 0; i <= 60; i++) g.lineTo((i / 60) * W, (l.y + f(i / 60)) * H); g.stroke(); } },
  mountains(g, W, H, l, r, p) {
    const n = Math.max(4, Math.round(W / H * 5)), pts = [];
    for (let i = 0; i <= n; i++) pts.push([(i + r(-0.25, 0.25)) / n * W, l.y * H - (i % 2 ? r(0.55, 1) : r(0, 0.3)) * l.a * H]);
    g.beginPath(); g.moveTo(-W * 0.2, H); g.lineTo(-W * 0.1, l.y * H); pts.forEach((q) => g.lineTo(...q)); g.lineTo(W * 1.1, l.y * H); g.lineTo(W * 1.2, H); g.closePath(); g.fillStyle = shade(g, H, (l.y - l.a) * H, l.c, 0.25); g.fill();
    pts.forEach(([x, y], i) => { if (!(i % 2) || !pts[i + 1]) return; const a = pts[i - 1], b = pts[i + 1], k = p.snowy ? 0.42 : 0.26, q = (e) => [lerp(x, e[0], k), lerp(y, e[1], k)], A = q(a), B = q(b); g.fillStyle = p.theme === 'night' ? 'rgba(200,214,255,.35)' : 'rgba(255,255,255,.8)'; g.beginPath(); g.moveTo(x, y); g.lineTo(...B); g.lineTo(lerp(A[0], B[0], 0.7), lerp(A[1], B[1], 0.7) - H * 0.012); g.lineTo(lerp(A[0], B[0], 0.5), lerp(A[1], B[1], 0.5) + H * 0.014); g.lineTo(lerp(A[0], B[0], 0.3), lerp(A[1], B[1], 0.3) - H * 0.012); g.lineTo(...A); g.closePath(); g.fill(); });
  },
  trees(g, W, H, l, r) { const f = ridge(r, l.a * 0.6); for (let i = 0; i < W / H * 13; i++) { const u = r(), x = u * W, s = r(0.035, 0.07) * H, y = (l.y + f(u)) * H; g.fillStyle = mix(l.c, '#1a1030', 0.45); g.fillRect(x - s * 0.09, y - s * 1.1, s * 0.18, s * 1.3); g.fillStyle = mix(l.c, r() > 0.5 ? '#ffffff' : '#0a2a40', 0.1); g.beginPath(); g.arc(x, y - s * 1.6, s * 0.72, 0, TAU); g.arc(x - s * 0.5, y - s * 1.2, s * 0.5, 0, TAU); g.arc(x + s * 0.5, y - s * 1.2, s * 0.5, 0, TAU); g.fill(); } ground(g, W, H, l.y, f, shade(g, H, l.y * H, l.c)); },
  pines(g, W, H, l, r, p) { const f = ridge(r, l.a * 0.35); const T = []; for (let i = 0; i < W / H * 14; i++) T.push([r(), r(0.6, 1.25)]); T.sort((a, b) => a[1] - b[1]).forEach(([u, k], i) => pine(g, u * W, (l.y + f(u) + 0.02) * H, l.a * k * H * 1.25, mix(l.c, '#ffffff', 0.05 * (i % 3)), p.snowy, p.snowy && i % 5 === 4)); ground(g, W, H, l.y, f, shade(g, H, l.y * H, p.snowy ? SNOW[2] : l.c)); },
  city(g, W, H, l, r, p) { for (let x = -10; x < W;) { const w = r(0.035, 0.075) * H * 1.2, h = r(0.3, 1) * l.a * H, y = l.y * H - h; g.fillStyle = shade(g, H * 0.6, y, l.c); g.fillRect(x, y, w, H - y); if (p.snowy) { g.fillStyle = '#eef5ff'; g.fillRect(x - 1, y - H * 0.006, w + 2, H * 0.01); } for (let yy = y + H * 0.018; yy < l.y * H - 4; yy += H * 0.024) for (let xx = x + w * 0.16; xx < x + w * 0.8; xx += w * 0.26) if (r() > 0.45) { g.fillStyle = r() > 0.3 ? 'rgba(255,222,150,.85)' : 'rgba(150,230,255,.7)'; g.fillRect(xx, yy, w * 0.14, H * 0.01); } x += w + r(0, 0.012) * H; } },
  castles(g, W, H, l, r, p) { for (let i = 0; i < 2; i++) { const x = W * (0.24 + i * 0.42) + r(-0.05, 0.05) * W, s = H * l.a, y = l.y * H; g.fillStyle = shade(g, y + s, y - s * 2, l.c, 0.2); const tw = (dx, w, h) => { g.fillRect(x + dx * s - w * s / 2, y - h * s, w * s, h * s + H * 0.2); }; tw(0, 1, 0.9); tw(-0.6, 0.36, 1.4); tw(0.6, 0.36, 1.4); tw(0, 0.42, 1.8); for (const [dx, w, h] of [[-0.6, 0.36, 1.4], [0.6, 0.36, 1.4], [0, 0.42, 1.8]]) { g.fillStyle = p.snowy ? '#f0f6ff' : mix('#ff8fa8', l.c, 0.35); g.beginPath(); g.moveTo(x + (dx - w * 0.7) * s, y - h * s); g.lineTo(x + dx * s, y - (h + 0.55) * s); g.lineTo(x + (dx + w * 0.7) * s, y - h * s); g.fill(); g.fillStyle = shade(g, y + s, y - s * 2, l.c, 0.2); } } },
  mesas(g, W, H, l, r) { g.fillStyle = shade(g, H * 0.75, (l.y - l.a) * H, l.c); for (let i = 0; i < 6; i++) { const x = (i + r(-0.2, 0.2)) / 5 * W, w = r(0.12, 0.26) * H, h = r(0.4, 1) * l.a * H, y = l.y * H; g.beginPath(); g.moveTo(x - w * 0.95, y); g.lineTo(x - w * 0.62, y - h * 0.94); g.quadraticCurveTo(x, y - h * 1.08, x + w * 0.62, y - h * 0.94); g.lineTo(x + w * 0.95, y); g.fill(); } g.fillRect(0, l.y * H - 1, W, H); },
  crystals(g, W, H, l, r) { for (let i = 0; i < W / H * 11; i++) { const x = r() * W, h = r(0.3, 1) * l.a * H, w = h * r(0.16, 0.26), y = (l.y + 0.05) * H, k = r(-0.25, 0.25) * h; g.fillStyle = mix(l.c, '#ffffff', 0.16); g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * 0.7 + k, y - h * 0.8); g.lineTo(x + k, y - h); g.lineTo(x, y); g.fill(); g.fillStyle = mix(l.c, '#04102a', 0.12); g.beginPath(); g.moveTo(x, y); g.lineTo(x + k, y - h); g.lineTo(x + w * 0.7 + k, y - h * 0.8); g.lineTo(x + w, y); g.fill(); } g.fillStyle = shade(g, H, l.y * H, l.c); g.fillRect(0, (l.y + 0.045) * H, W, H); },
  stalactites(g, W, H, l, r, p) { g.fillStyle = l.c; for (let i = 0; i < W / H * 12; i++) { const x = r() * W, h = r(0.25, 1) * l.a * H, w = h * 0.24; g.fillStyle = p.snowy ? mix('#bfe4ff', l.c, r(0.3, 0.7)) : mix(l.c, '#ffffff', r(0, 0.12)); g.beginPath(); g.moveTo(x - w, -2); g.quadraticCurveTo(x - w * 0.1, h * 0.4, x, h); g.quadraticCurveTo(x + w * 0.1, h * 0.4, x + w, -2); g.fill(); } },
  arches(g, W, H, l, r) { for (const u of [0.08, 0.92, 0.24, 0.76]) { const x = u * W, h = l.a * H * (Math.abs(u - 0.5) > 0.35 ? 1.5 : 1), w = h * 0.2, y = l.y * H + H * 0.05; g.fillStyle = shade(g, y, y - h * 1.2, l.c); g.fillRect(x - w / 2, y - h, w, h); g.fillRect(x - w * 0.75, y - h * 1.06, w * 1.5, h * 0.09); g.fillRect(x - w * 0.75, y - h * 0.09, w * 1.5, h * 0.1); } },
  crowd(g, W, H, l, r) { g.fillStyle = l.c; for (let i = 0; i < W / H * 26; i++) { const x = r() * W, s = r(0.018, 0.03) * H, y = l.y * H + r(0, 0.05) * H; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); g.fillRect(x - s * 1.3, y + s * 0.8, s * 2.6, H); if (r() > 0.6) { g.lineWidth = s * 0.6; g.lineCap = 'round'; g.strokeStyle = l.c; g.beginPath(); g.moveTo(x + s, y + s * 1.2); g.lineTo(x + s * 1.8, y - s * 2.4); g.stroke(); } } },
  lake(g, W, H, l) { const gr = g.createLinearGradient(0, l.y * H, 0, H); gr.addColorStop(0, mix(l.c, '#ffffff', 0.25)); gr.addColorStop(1, mix(l.c, '#04102a', 0.5)); g.fillStyle = gr; g.fillRect(0, l.y * H, W, H); g.fillStyle = 'rgba(255,255,255,.14)'; const r = seeded('lake'); for (let i = 0; i < 40; i++) { const y = r(l.y + 0.01, 1), w = r(0.02, 0.12) * W; g.fillRect(r() * W, y * H, w, Math.max(1, H * 0.0025)); } },
  tents(g, W, H, l, r) { for (let i = 0; i < 6; i++) { const x = (i + 0.5) / 6 * W + r(-0.03, 0.03) * W, s = l.a * H * r(0.7, 1.1), y = l.y * H + H * 0.03; for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? mix(l.c, '#ffffff', 0.55) : mix('#ff7a8a', l.c, 0.35); g.beginPath(); g.moveTo(x, y - s); g.lineTo(x - s * 0.7 + (k / 6) * s * 1.4, y - s * 0.35); g.lineTo(x - s * 0.7 + ((k + 1) / 6) * s * 1.4, y - s * 0.35); g.fill(); } g.fillStyle = mix(l.c, '#ffffff', 0.2); g.fillRect(x - s * 0.6, y - s * 0.36, s * 1.2, s * 0.5); g.fillStyle = '#ffd166'; g.beginPath(); g.moveTo(x, y - s * 1.25); g.lineTo(x + s * 0.2, y - s * 1.16); g.lineTo(x, y - s * 1.07); g.fill(); g.fillRect(x - 1, y - s * 1.25, 2, s * 0.28); } },
  curtain(g, W, H, l, r, p) { // theatre drapes left and right, a scalloped top and a stage
    const w = Math.min(W * 0.17, H * l.a * 1.9), fold = (x, x2, y, y2) => { const q = g.createLinearGradient(x, 0, x2, 0); q.addColorStop(0, mix(l.c, '#1a0418', 0.45)); q.addColorStop(0.45, mix(l.c, '#ffffff', 0.14)); q.addColorStop(1, mix(l.c, '#1a0418', 0.35)); g.fillStyle = q; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y); g.lineTo(x2, y2); g.quadraticCurveTo((x + x2) / 2, y2 + H * 0.012, x, y2); g.fill(); };
    g.fillStyle = shade(g, H, l.y * H, mix('#8a4a2c', p.theme === 'night' ? '#080c2a' : '#8a4a2c', 0.5)); g.fillRect(0, l.y * H, W, H); for (const s of [0, 1]) for (let i = 0; i < 4; i++) { const a = (i / 4) * w, b = ((i + 1) / 4) * w; s ? fold(W - b, W - a, -2, (l.y + 0.03 - i * 0.012) * H) : fold(a, b, -2, (l.y + 0.03 - i * 0.012) * H); }
    const n = Math.max(5, Math.round(W / H * 6)); for (let i = 0; i < n; i++) { const x = (i / n) * W, q = g.createLinearGradient(0, 0, 0, H * l.a); q.addColorStop(0, mix(l.c, '#1a0418', 0.3)); q.addColorStop(1, l.c); g.fillStyle = q; g.beginPath(); g.moveTo(x, -2); g.lineTo(x + W / n, -2); g.lineTo(x + W / n, H * l.a * 0.45); g.quadraticCurveTo(x + W / n / 2, H * l.a * 1.25, x, H * l.a * 0.45); g.fill(); g.strokeStyle = '#ffd166'; g.lineWidth = Math.max(1.5, H * 0.006); g.beginPath(); g.moveTo(x + W / n, H * l.a * 0.45); g.quadraticCurveTo(x + W / n / 2, H * l.a * 1.25, x, H * l.a * 0.45); g.stroke(); }
  },
  village(g, W, H, l, r) { const f = ridge(r, 0.012), C = ['#8c3b4a', '#3c4d8a', '#7a5140', '#4a6b6a']; for (let i = 0; i < W / H * 4.2; i++) { const u = r(0.02, 0.98); house(g, u * W, (l.y + f(u) + 0.012) * H, l.a * r(0.7, 1.05) * H, C[i % 4], mix(C[i % 4], '#2a1230', 0.5), true); } ground(g, W, H, l.y, f, shade(g, H, l.y * H, SNOW[2])); },
};

function paintSky(g, W, H, p, r) {
  const s = g.createLinearGradient(0, 0, 0, H * 0.92); s.addColorStop(0, p.sky[0]); s.addColorStop(0.55, p.sky[1]); s.addColorStop(1, p.sky[2]);
  g.fillStyle = s; g.fillRect(0, 0, W, H);
  for (let i = 0; i < (p.stars || 0); i++) { g.globalAlpha = r(0.25, 0.9); g.fillStyle = '#fff'; g.beginPath(); g.arc(r() * W, r() * H * 0.72, r(0.5, 1.7) * Math.max(0.6, H / 900), 0, TAU); g.fill(); }
  g.globalAlpha = 1;
  if (p.orb) {
    const [ox, oy, or, oc] = p.orb, x = ox * W, y = oy * H, R = or * H, c = p.moon ? '#fdf6e0' : oc;
    const gl = g.createRadialGradient(x, y, R * 0.5, x, y, R * 5); const [a, b, d] = hexToRgb(c);
    gl.addColorStop(0, `rgba(${a},${b},${d},${p.moon ? 0.35 : 0.6})`); gl.addColorStop(1, `rgba(${a},${b},${d},0)`); g.fillStyle = gl; g.fillRect(0, 0, W, H);
    g.fillStyle = c; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();
    if (p.moon) { g.fillStyle = 'rgba(190,180,170,.28)'; for (const [cx, cy, cr] of [[-0.35, -0.2, 0.2], [0.3, 0.25, 0.26], [0.1, -0.5, 0.12], [-0.3, 0.45, 0.14]]) { g.beginPath(); g.arc(x + cx * R, y + cy * R, cr * R, 0, TAU); g.fill(); } }
  }
  for (const [px, py, pr, pc, ring] of p.planets || []) planet(g, px * W, py * H, pr * H, pc, ring);
}
export function planet(g, x, y, r, c, ring) {
  const band = (a0, a1) => { g.strokeStyle = mix(c, '#ffffff', 0.55); g.lineWidth = r * 0.16; g.beginPath(); g.ellipse(x, y, r * 1.75, r * 0.45, -0.35, a0, a1); g.stroke(); };
  if (ring) band(P, TAU);
  const gr = g.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r); gr.addColorStop(0, mix(c, '#ffffff', 0.55)); gr.addColorStop(0.5, c); gr.addColorStop(1, mix(c, '#0a0a30', 0.5));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  if (ring) band(0, P);
}
/** One flat-bottomed cartoon cloud, `s` = height. */
export function cloud(g, x, y, s, c = '#ffffff', a = 0.9) {
  g.save(); g.globalAlpha *= a; const gr = g.createLinearGradient(0, y - s, 0, y); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, c); g.fillStyle = gr;
  g.beginPath(); g.moveTo(x - s * 1.5, y); g.arc(x - s * 1.15, y - s * 0.34, s * 0.34, P * 0.6, P * 1.5); g.arc(x - s * 0.45, y - s * 0.6, s * 0.48, P * 1.05, P * 1.7); g.arc(x + s * 0.32, y - s * 0.52, s * 0.42, P * 1.35, P * 1.95); g.arc(x + s * 1.05, y - s * 0.3, s * 0.3, P * 1.45, P * 0.5); g.closePath(); g.fill(); g.restore();
}
const cloudTint = (p) => (p.theme === 'night' ? '#5a63a8' : p.theme === 'xmas' ? '#a9bce6' : mix(p.sky[1], '#ffffff', 0.72));
const cloudAlpha = (p) => (p.theme === 'night' ? 0.22 : p.theme === 'xmas' ? 0.4 : 0.85);

/** A still picture of a place, any size. */
export function paintPlace(g, W, H, id, theme) {
  const p = relight(id, theme), r = seeded(id);
  paintSky(g, W, H, p, r);
  for (let i = 0; i < (p.clouds || 0); i++) cloud(g, r() * W, r(0.1, 0.46) * H, r(0.05, 0.1) * H, cloudTint(p), cloudAlpha(p));
  if (p.beams) beams(g, W, H, p.beams, 0.8);
  if (p.aurora) aurora(g, W, H, p.aurora, 2);
  for (const l of p.layers) PAINT[l.k](g, W, H, l, r, p);
  if (p.air === 'snow') { g.fillStyle = '#fff'; for (let i = 0; i < W * H / 3200; i++) { g.globalAlpha = r(0.35, 0.95); g.beginPath(); g.arc(r() * W, r() * H, r(0.7, 2.2) * Math.max(0.8, H / 500), 0, TAU); g.fill(); } g.globalAlpha = 1; }
}
function beams(g, W, H, cols, t) {
  g.save(); g.globalCompositeOperation = 'lighter';
  cols.forEach((c, i) => { const x = W * (0.12 + i * 0.253), a = Math.sin(t * 0.7 + i * 1.7) * 0.34, len = H * 1.25, [r, gg, b] = hexToRgb(c), gr = g.createLinearGradient(x, 0, x + Math.sin(a) * len, len); gr.addColorStop(0, `rgba(${r},${gg},${b},.42)`); gr.addColorStop(1, `rgba(${r},${gg},${b},0)`); g.fillStyle = gr; g.beginPath(); g.moveTo(x - 6, -4); g.lineTo(x + 6, -4); g.lineTo(x + Math.sin(a + 0.12) * len, len); g.lineTo(x + Math.sin(a - 0.12) * len, len); g.closePath(); g.fill(); });
  g.restore();
}
let auroraArt;
function aurora(g, W, H, cols, t) {
  g.save(); g.globalCompositeOperation = 'lighter';
  // drawn small and scaled up, so the curtains stay soft
  const w = 160, h = 90, c2 = (auroraArt ||= Object.assign(document.createElement('canvas'), { width: w, height: h })), q = c2.getContext('2d'); q.clearRect(0, 0, w, h); q.globalCompositeOperation = 'lighter';
  cols.forEach((c, i) => { const [r, gg, b] = hexToRgb(c), y0 = h * (0.34 + i * 0.13); for (let k = 0; k < w; k += 2) { const u = k / w, y = y0 + Math.sin(u * 5 + t * 0.25 + i * 2) * h * 0.1, l = h * (0.34 + 0.1 * Math.sin(u * 11 + t * 0.6 + i)); const gr = q.createLinearGradient(0, y - l, 0, y + h * 0.06); gr.addColorStop(0, `rgba(${r},${gg},${b},0)`); gr.addColorStop(0.8, `rgba(${r},${gg},${b},.3)`); gr.addColorStop(1, `rgba(${r},${gg},${b},0)`); q.fillStyle = gr; q.fillRect(k, y - l, 2, l + h * 0.06); } });
  g.imageSmoothingQuality = 'high'; g.drawImage(c2, 0, 0, W, H * 0.62);
  g.restore();
}

// ------------------------------------------------------------------ live world
export class World {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d', { alpha: false });
    this.px = 0; this.py = 0; this.ripples = []; this.key = '';
    this.motes = Array.from({ length: 90 }, (_, i) => ({ x: Math.random(), y: Math.random(), z: 0.35 + Math.random() * 0.65, p: Math.random() * TAU, i }));
  }

  resize(W, H) { this.scale = Math.min(app.dpr || 1, 1.5) * (app.qualityScale ?? 1); this.canvas.width = Math.round(W * this.scale); this.canvas.height = Math.round(H * this.scale); this.key = ''; }
  ripple(x, y) { this.ripples.push({ x, y, t: 0 }); if (this.ripples.length > 6) this.ripples.shift(); }

  /** Repaint the cached layers when the place, theme or size changes. */
  build(id) {
    const key = `${id}|${app.themeKey}|${this.canvas.width}x${this.canvas.height}`;
    if (key === this.key) return;
    this.key = key;
    const W = app.W, H = app.H, p = this.p = relight(id, app.themeKey), r = seeded(id), s = this.scale, M = this.M = 40;
    const sheet = (draw) => { const c = document.createElement('canvas'); c.width = Math.round((W + M * 2) * s); c.height = Math.round((H + M) * s); const g = c.getContext('2d'); g.setTransform(s, 0, 0, s, 0, 0); draw(g, W + M * 2, H + M); return c; };
    this.sky = sheet((g, w, h) => paintSky(g, w, h, p, r));
    this.clouds = Array.from({ length: p.clouds || 0 }, () => ({ x: r(), y: r(0.1, 0.46), s: r(0.05, 0.11), v: r(0.002, 0.007) }));
    this.cloudArt = document.createElement('canvas'); this.cloudArt.width = 360; this.cloudArt.height = 140; cloud(this.cloudArt.getContext('2d'), 180, 130, 110, cloudTint(p), 1);
    this.layers = p.layers.map((l, i) => ({ c: sheet((g, w, h) => PAINT[l.k](g, w, h, l, r, p)), d: 6 + (i + 1) * 8 }));
  }

  render(dt) {
    const id = app.scenes.current?.scenery || (app.scenes.current?.isGame ? app.scenes.name : 'home');
    this.build(id);
    const g = this.ctx, W = app.W, H = app.H, t = app.t, p = this.p, s = this.scale, M = this.M, c = app.input.cursor;
    this.px = approach(this.px, c.active ? clamp(c.x / W - 0.5, -0.5, 0.5) : 0, dt, 0.5); this.py = approach(this.py, c.active ? clamp(c.y / H - 0.5, -0.5, 0.5) : 0, dt, 0.5);
    g.setTransform(s, 0, 0, s, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    const blit = (img, d) => g.drawImage(img, -M - this.px * d, -M / 2 - this.py * d * 0.5, W + M * 2, H + M);
    blit(this.sky, 5);
    if (p.beams) beams(g, W, H, p.beams, t);
    if (p.aurora) aurora(g, W, H, p.aurora, t);
    for (const k of this.clouds) { k.x += k.v * dt; if (k.x > 1.2) k.x = -0.2; const h = k.s * H, w = h * 360 / 110; g.globalAlpha = cloudAlpha(p); g.drawImage(this.cloudArt, k.x * W - w / 2 - this.px * 12, k.y * H - h, w, h * 140 / 110); }
    g.globalAlpha = 1;
    for (const l of this.layers) blit(l.c, l.d);
    if (p.air) this.air(g, W, H, t, dt, p.air);
    for (const q of this.ripples) { q.t += dt; g.globalAlpha = Math.max(0, 0.35 - q.t * 0.5); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(q.x, q.y, 20 + q.t * 420, 0, TAU); g.stroke(); }
    this.ripples = this.ripples.filter((q) => q.t < 0.7); g.globalAlpha = 1;
  }

  air(g, W, H, t, dt, kind) {
    const n = Math.round((kind === 'snow' ? 90 : kind === 'petals' ? 16 : 34) * (app.fxScale ?? 1));
    for (let i = 0; i < n; i++) {
      const m = this.motes[i];
      if (kind === 'snow') { m.y += dt * (0.045 + m.z * 0.07); m.x += Math.sin(t * 0.8 + m.p) * dt * 0.012; if (m.y > 1.02) { m.y = -0.02; m.x = Math.random(); } g.globalAlpha = 0.4 + m.z * 0.55; g.fillStyle = '#fff'; g.beginPath(); g.arc(m.x * W, m.y * H, 1 + m.z * 2.6, 0, TAU); g.fill(); }
      else if (kind === 'petals') { m.y += dt * 0.03; m.x += dt * (0.012 + m.z * 0.02); if (m.y > 1.05) m.y = -0.05; if (m.x > 1.05) m.x = -0.05; g.save(); g.globalAlpha = 0.75; g.translate(m.x * W, m.y * H); g.rotate(t * m.z + m.p); g.scale(1, 0.4 + 0.5 * Math.abs(Math.sin(t + m.p))); g.fillStyle = i % 3 ? '#ffd3e2' : '#ffffff'; g.beginPath(); g.ellipse(0, 0, 6 * m.z + 2, 4 * m.z + 1, 0, 0, TAU); g.fill(); g.restore(); }
      else { m.x += Math.cos(t * 0.4 + m.p) * dt * 0.012; m.y += Math.sin(t * 0.5 + m.p * 2) * dt * 0.012; const a = 0.35 + 0.5 * Math.sin(t * 2 + m.p * 3), q = kind === 'fireflies' ? 12 : 7; if (a <= 0) continue; g.globalAlpha = a; g.drawImage(app.particles.spriteCanvas(kind === 'fireflies' ? '#ffe28a' : '#cfe6ff'), m.x * W - q, (kind === 'fireflies' ? 0.45 + m.y * 0.5 : m.y) * H - q, q * 2, q * 2); }
    }
    g.globalAlpha = 1;
  }
}
