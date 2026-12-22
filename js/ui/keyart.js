// ---------------------------------------------------------------------------
// Key art: the illustrated cover for each game, painted for any size and
// theme. The place comes from fx/world.js; the hero scene in front of it is
// composed here from the same characters the games use.
//   paintCover(ctx, w, h, id, t, bg)   bg is a cached canvas from coverBg()
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { TAU, rgba, mixHex } from '../core/util.js';
import { paintPlace, star, planet, pine, house, cloud } from '../fx/world.js';
import { drawLumo } from '../games/lumo.js';
import { drawFruitArt, FRUITS } from '../games/slice.js';
import { drawKartArt } from '../games/rally.js';
import { drawRunnerArt } from '../games/rails.js';
import { drawShadowAnimal } from '../games/puppets.js';
import { drawCue } from './signifiers.js';
import { drawGift, drawOrnament, drawRide, drawCoin, drawComet, drawGlove, drawBasket, drawBall, drawLantern, drawBow, drawDrum, drawStick, isXmas } from '../games/art.js';

export function coverBg(w, h, dpr, id) {
  const c = document.createElement('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); paintPlace(g, w, h, id, app.themeKey); return c;
}
const glow = (g, c, x, y, r, a = 1) => { g.save(); g.globalAlpha *= a; g.globalCompositeOperation = 'lighter'; g.drawImage(app.particles.spriteCanvas(c), x - r, y - r, r * 2, r * 2); g.restore(); };
const lumo = (g, x, y, r, o = {}) => drawLumo(g, x, y, r, { glow: false, scarf: false, ...o });
/** Three-lane road running to a vanishing point at (vx, hy). */
function road(g, w, h, hy, col, line, t, edge) {
  const v = w / 2, X = (u, k) => v + u * k * w * 0.62, Y = (k) => hy + (h - hy) * k;
  const q = g.createLinearGradient(0, hy, 0, h); q.addColorStop(0, mixHex(col, '#ffffff', 0.12)); q.addColorStop(1, col); g.fillStyle = q;
  g.beginPath(); g.moveTo(v - w * 0.02, hy); g.lineTo(v + w * 0.02, hy); g.lineTo(X(1, 1.05), h * 1.05); g.lineTo(X(-1, 1.05), h * 1.05); g.fill();
  g.strokeStyle = edge; g.lineWidth = Math.max(2, h * 0.014); for (const u of [-1, 1]) { g.beginPath(); g.moveTo(X(u, 0.03), Y(0)); g.lineTo(X(u, 1.05), h * 1.05); g.stroke(); }
  g.fillStyle = line; for (const u of [-0.333, 0.333]) for (let i = 0; i < 6; i++) { const a = ((i + (t * 0.8) % 1) / 6) ** 2, b = Math.min(1.05, ((i + 0.5 + (t * 0.8) % 1) / 6) ** 2); g.beginPath(); g.moveTo(X(u - 0.012, a), Y(a)); g.lineTo(X(u + 0.012, a), Y(a)); g.lineTo(X(u + 0.012, b), Y(b)); g.lineTo(X(u - 0.012, b), Y(b)); g.fill(); }
  return { X, Y };
}

const HERO = {
  kingdom(g, w, h, t) {
    const T = h * 0.13, y = h * 0.86, snow = isXmas();
    const isle = (x, yy, n) => { g.fillStyle = '#8a5a3c'; g.beginPath(); g.roundRect(x, yy, n * T, T * 0.95, [T * 0.1, T * 0.1, T * 0.5, T * 0.5]); g.fill(); g.fillStyle = snow ? '#f2f7ff' : '#58d08a'; g.beginPath(); g.roundRect(x - T * 0.08, yy - T * 0.1, n * T + T * 0.16, T * 0.34, T * 0.16); g.fill(); };
    isle(w * 0.5 - T * 4.2, y, 4.6); isle(w * 0.5 + T * 1.7, h * 0.66, 3.2);
    for (let i = 0; i < 3; i++) { const bx = w * 0.5 + T * (1.75 + i * 1.02), by = h * 0.24; g.fillStyle = i === 1 ? '#ffc53d' : '#b9744a'; g.beginPath(); g.roundRect(bx, by, T * 0.96, T * 0.96, T * 0.16); g.fill(); g.fillStyle = i === 1 ? '#fff3bd' : 'rgba(255,255,255,.18)'; if (i === 1) star(g, bx + T * 0.48, by + T * 0.5, T * 0.32); else g.fillRect(bx + T * 0.1, by + T * 0.44, T * 0.76, T * 0.08); }
    for (let i = 0; i < 4; i++) drawCoin(g, w * 0.5 + T * (-0.7 + i * 0.75), h * (0.5 - Math.sin((i + 0.6) / 4 * Math.PI) * 0.2), T * 0.26, Math.cos(t * 3 + i * 0.5));
    lumo(g, w * 0.5 - T * 1.5, h * 0.52 + Math.sin(t * 3) * h * 0.02, h * 0.155, { dir: 0.8, scarf: true });
    const ex = w * 0.5 + T * 3.5, ey = h * 0.66 - T * 0.5, r = T * 0.48; g.fillStyle = '#7446cf'; g.beginPath(); g.arc(ex, ey, r, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ex - r * 0.35, ey - r * 0.1, r * 0.26, 0, TAU); g.arc(ex + r * 0.35, ey - r * 0.1, r * 0.26, 0, TAU); g.fill(); g.fillStyle = '#1b1040'; g.beginPath(); g.arc(ex - r * 0.42, ey - r * 0.06, r * 0.12, 0, TAU); g.arc(ex + r * 0.28, ey - r * 0.06, r * 0.12, 0, TAU); g.fill(); g.strokeStyle = '#1b1040'; g.lineWidth = r * 0.13; g.beginPath(); g.moveTo(ex - r * 0.65, ey - r * 0.5); g.lineTo(ex - r * 0.12, ey - r * 0.32); g.moveTo(ex + r * 0.65, ey - r * 0.5); g.lineTo(ex + r * 0.12, ey - r * 0.32); g.stroke();
  },
  delivery(g, w, h, t) {
    const y = h * 1.0; [[-0.38, 0.32, '#c7566a', '#7d2f4f'], [0.02, 0.27, '#4f7fc4', '#2f4a8a'], [0.4, 0.34, '#d99150', '#8a4a3a']].forEach(([u, s, a, b]) => house(g, w / 2 + u * Math.min(w, h * 2), y, h * s, a, b, isXmas()));
    for (let i = 0; i < 5; i++) { g.fillStyle = '#ffe08a'; star(g, w * (0.12 + i * 0.075), h * (0.62 - Math.sin(i / 4 * Math.PI) * 0.16), h * 0.032, 0.46, t + i); }
    drawRide(g, w * 0.46, h * 0.37 + Math.sin(t * 2) * h * 0.018, h * 0.52, -0.08, t, (x, yy, r) => lumo(g, x, yy, r, { dir: 0.8 }));
    drawGift(g, w * 0.5 + h * 0.1, h * 0.7 + Math.sin(t * 2.6) * h * 0.015, h * 0.12, '#ff5d73', '#ffe08a', 0.3);
  },
  pegs(g, w, h, t) {
    const cols = ['#4cb8ff', '#ff9b3d', '#4cb8ff', '#8be36b'], cx = w / 2, tree = isXmas();
    if (tree) pine(g, cx, h * 1.0, h * 0.98, '#1c6a4c', false);
    for (let row = 0; row < 6; row++) { const n = tree ? row + 1 : 9 - (row % 2); for (let i = 0; i < n; i++) { const x = cx + (i - (n - 1) / 2) * h * (tree ? 0.098 : 0.17), y = h * (tree ? 0.2 + row * 0.135 : 0.3 + row * 0.125), on = Math.sin(t * 2 + i * 1.7 + row) > 0.5, c = cols[(i * 3 + row * 2) % 4]; if (on) glow(g, c, x, y, h * 0.1, 0.7); drawBall(g, x, y, h * 0.034, on ? mixHex(c, '#ffffff', 0.4) : c, mixHex(c, '#0a1040', 0.35)); } }
    const bx = cx + h * 0.36 + Math.sin(t * 1.4) * h * 0.08, by = h * 0.24 + Math.abs(Math.sin(t * 2.8)) * h * -0.07; g.strokeStyle = 'rgba(255,255,255,.65)'; g.setLineDash([h * 0.012, h * 0.03]); g.lineCap = 'round'; g.lineWidth = h * 0.013; g.beginPath(); g.moveTo(bx + h * 0.42, h * 0.02); g.quadraticCurveTo(bx + h * 0.2, h * 0.02, bx, by); g.stroke(); g.setLineDash([]); lumo(g, bx, by, h * 0.082, { dir: -0.6 });
  },
  rails(g, w, h, t) {
    const R = road(g, w, h, h * 0.4, '#2c1a52', 'rgba(255,255,255,.0)', t, '#ff7ad9'); g.lineWidth = h * 0.009; for (const u of [-0.8, -0.5, -0.15, 0.15, 0.5, 0.8]) { g.strokeStyle = '#8ff1ff'; g.beginPath(); g.moveTo(R.X(u, 0.03), R.Y(0)); g.lineTo(R.X(u, 1.05), h * 1.05); g.stroke(); }
    const tx = R.X(0.65, 0.42), ty = R.Y(0.42), s = h * 0.36; g.fillStyle = '#ff5fa8'; g.beginPath(); g.roundRect(tx - s * 0.42, ty - s, s * 0.84, s, s * 0.14); g.fill(); g.fillStyle = '#ffe9b8'; g.beginPath(); g.roundRect(tx - s * 0.32, ty - s * 0.86, s * 0.64, s * 0.34, s * 0.08); g.fill(); g.fillStyle = '#7a1f5c'; g.fillRect(tx - s * 0.42, ty - s * 0.36, s * 0.84, s * 0.08); g.fillStyle = '#fff'; g.beginPath(); g.arc(tx - s * 0.26, ty - s * 0.17, s * 0.07, 0, TAU); g.arc(tx + s * 0.26, ty - s * 0.17, s * 0.07, 0, TAU); g.fill();
    for (let i = 0; i < 4; i++) { const k = 0.2 + i * 0.15; drawCoin(g, R.X(-0.65, k), R.Y(k) - h * 0.1 * (0.4 + k), h * 0.045 * (0.5 + k), Math.cos(t * 3 + i)); }
    drawRunnerArt(g, w / 2 - h * 0.02, h * 0.95 - Math.abs(Math.sin(t * 6)) * h * 0.03, h * 0.0048, t * 9, false);
  },
  rally(g, w, h, t) {
    road(g, w, h, h * 0.55, '#43348c', 'rgba(255,255,255,.75)', t, '#ff8fb8'); drawKartArt(g, w / 2 - h * 0.5, h * 0.72, h * 0.0021, '#5fe3a1', -0.2, t); drawKartArt(g, w / 2 + h * 0.46, h * 0.7, h * 0.0019, '#ff7ad9', 0.2, t);
    drawKartArt(g, w / 2, h * 0.95 + Math.sin(t * 20) * h * 0.004, h * 0.0044, '#ffb347', Math.sin(t) * 0.5, t, { player: true });
  },
  keeper(g, w, h, t) {
    [[-0.62, -0.3, '#ffb14a'], [0.5, -0.42, '#ff7a9e'], [0.05, -0.36, '#6fe3ff']].forEach(([u, v, c], i) => { const k = (t * 0.18 + i * 0.33) % 1; drawComet(g, w / 2 + u * h * (1.1 - k * 0.25), h * (0.5 + v * (1 - k * 0.3)), h * (0.045 + 0.02 * k), Math.atan2(0.5, -u), c); });
    drawGlove(g, w / 2 - h * 0.34, h * 0.66 + Math.sin(t * 2) * h * 0.02, h * 0.46, -0.2, -1); drawGlove(g, w / 2 + h * 0.34, h * 0.64 + Math.cos(t * 2) * h * 0.02, h * 0.46, 0.2, 1);
    g.strokeStyle = '#ffe08a'; g.lineWidth = h * 0.012; for (const s of [-1, 1]) { g.globalAlpha = 0.7; g.beginPath(); g.arc(w / 2 + s * h * 0.34, h * 0.62, h * (0.34 + 0.02 * Math.sin(t * 4)), 0, TAU); g.stroke(); } g.globalAlpha = 1;
  },
  slice(g, w, h, t) {
    const F = (i, x, y, r, rot) => { g.save(); g.translate(x, y); g.rotate(rot + Math.sin(t + i) * 0.12); drawFruitArt(g, { kind: 'fruit', fruit: FRUITS[i], r }); g.restore(); };
    F(0, w / 2 - h * 0.62, h * 0.36, h * 0.12, 0.3); F(1, w / 2 + h * 0.6, h * 0.34, h * 0.13, -0.4); F(2, w / 2 + h * 0.36, h * 0.74, h * 0.11, 0.6); F(3, w / 2 - h * 0.42, h * 0.76, h * 0.1, -0.2);
    const a = -0.55, d = h * (0.045 + 0.012 * Math.sin(t * 2)); for (const s of [-1, 1]) { g.save(); g.translate(w / 2 + Math.sin(a) * -s * d, h * 0.47 + Math.cos(a) * s * d); g.rotate(a); g.beginPath(); g.rect(-h * 0.4, s > 0 ? 0 : -h * 0.4, h * 0.8, h * 0.4); g.clip(); g.rotate(-a); if (isXmas()) drawOrnament(g, 0, 0, h * 0.2, '#ff6b7a', '#b3162f', 0, 0); else drawFruitArt(g, { kind: 'fruit', fruit: FRUITS[4], r: h * 0.2 }); g.restore(); }
    g.save(); g.translate(w / 2, h * 0.47); g.rotate(a); g.shadowColor = '#fff'; g.shadowBlur = h * 0.05; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-h * 0.62, 0); g.quadraticCurveTo(0, -h * 0.022, h * 0.62, 0); g.quadraticCurveTo(0, h * 0.022, -h * 0.62, 0); g.fill(); g.restore();
  },
  runner(g, w, h, t) {
    const R = road(g, w, h, h * 0.4, '#4a389f', 'rgba(255,255,255,.4)', t, '#8ff1ff'); for (let i = 0; i < 4; i++) { const k = 0.16 + i * 0.14; g.fillStyle = '#ffe08a'; star(g, R.X(0.6, k), R.Y(k) - h * 0.12 * (0.4 + k), h * 0.06 * (0.4 + k), 0.46, t + i); }
    const bx = R.X(-0.62, 0.4), by = R.Y(0.4), s = h * 0.24; g.fillStyle = 'rgba(255,130,190,.9)'; g.beginPath(); g.moveTo(bx - s * 0.4, by); g.lineTo(bx - s * 0.3, by - s * 1.1); g.lineTo(bx, by - s * 1.5); g.lineTo(bx + s * 0.3, by - s); g.lineTo(bx + s * 0.42, by); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(bx - s * 0.3, by - s * 1.1); g.lineTo(bx, by - s * 1.5); g.lineTo(bx - s * 0.05, by); g.lineTo(bx - s * 0.4, by); g.fill();
    g.fillStyle = 'rgba(20,10,60,.35)'; g.beginPath(); g.ellipse(w / 2, h * 0.93, h * 0.15, h * 0.035, 0, 0, TAU); g.fill(); lumo(g, w / 2, h * 0.68 - Math.abs(Math.sin(t * 5)) * h * 0.05, h * 0.165, { scarf: true });
  },
  beat(g, w, h, t) {
    ['#ff7ad9', '#ffd166', '#5cd9ff', '#8be36b'].forEach((c, i) => { const x = w / 2 + (i - 1.5) * h * 0.38, y = h * (0.6 + (i % 3 ? 0.1 : 0)), p = Math.max(0, Math.sin(t * 5.4 + i * 1.57)) ** 4, r = h * (0.135 + p * 0.02); glow(g, c, x, y, r * 2.6, 0.5 + p * 0.5); g.lineWidth = h * 0.03; g.strokeStyle = c; g.fillStyle = rgba(c, 0.3 + p * 0.5); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = `800 ${h * 0.13}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i % 2 ? '♪' : '♫', x, y); });
    lumo(g, w / 2, h * 0.27 + Math.sin(t * 5.4) * h * 0.02, h * 0.115, { mood: 'wow' });
  },
  lightmirror(g, w, h, t) {
    const P = [[-0.1, 0.72], [0.3, 0.42], [0.62, 0.66], [0.84, 0.28], [1.1, 0.4]].map(([x, y]) => [w * x, h * y]); g.save(); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round'; for (const [lw, c] of [[0.06, 'rgba(110,240,255,.28)'], [0.022, 'rgba(160,250,255,.9)'], [0.008, '#fff']]) { g.lineWidth = h * lw; g.strokeStyle = c; g.beginPath(); P.forEach((p) => g.lineTo(...p)); g.stroke(); } g.restore();
    [[1, -0.75], [2, 0.7]].forEach(([i, a]) => { g.save(); g.translate(...P[i]); g.rotate(a + Math.sin(t) * 0.03 + (i === 1 ? 0.75 : -0.6)); g.translate(0, i === 1 ? -h * 0.04 : h * 0.04); g.fillStyle = '#eafcff'; g.beginPath(); g.roundRect(-h * 0.17, -h * 0.03, h * 0.34, h * 0.06, h * 0.03); g.fill(); g.fillStyle = '#5b7cff'; g.beginPath(); g.roundRect(-h * 0.17, i === 1 ? -h * 0.04 : h * 0.005, h * 0.34, h * 0.035, h * 0.02); g.fill(); g.restore(); });
    const [x, y] = P[3], r = h * 0.15; glow(g, '#c79bff', x, y, r * 2.6, 0.9); g.fillStyle = '#e9d5ff'; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos(i / 6 * TAU + t * 0.3) * r, y + Math.sin(i / 6 * TAU + t * 0.3) * r); g.closePath(); g.fill(); g.fillStyle = 'rgba(150,90,255,.55)'; g.beginPath(); g.moveTo(x, y); for (const i of [0, 1, 2, 3]) g.lineTo(x + Math.cos(i / 6 * TAU + t * 0.3) * r, y + Math.sin(i / 6 * TAU + t * 0.3) * r); g.fill();
  },
  gate(g, w, h, t) {
    const x = w / 2, y = h * 0.46, r = h * 0.33; for (let k = 0; k < 6; k++) { g.strokeStyle = `hsl(${280 + k * 22},95%,${72 - k * 2}%)`; g.lineWidth = h * 0.02; g.globalAlpha = 0.95 - k * 0.1; g.beginPath(); g.arc(x, y, r - k * h * 0.021, t * (k % 2 ? -0.5 : 0.4) + k, t * (k % 2 ? -0.5 : 0.4) + k + 5.4); g.stroke(); } g.globalAlpha = 1; drawGlove(g, x, y + h * 0.09, h * 0.4, Math.sin(t * 2) * 0.12);
    [[-0.68, 0.62, '#ffd166', 0], [0.68, 0.3, '#6fd6ff', 1]].forEach(([u, v, c, i]) => { drawBall(g, x + u * h, h * v + Math.sin(t * 2 + i * 2) * h * 0.02, h * 0.13, c, mixHex(c, '#3a1060', 0.35)); drawGlove(g, x + u * h, h * v + h * 0.03 + Math.sin(t * 2 + i * 2) * h * 0.02, h * 0.15, 0, i ? 1 : -1, i ? 'pinch' : 'open'); });
  },
  starcatcher(g, w, h, t) {
    for (const [i, s] of [[0, -1], [1, 1]]) { const x = w / 2 + s * h * 0.5; drawBasket(g, x, h * 0.72, h * 0.34); const y = h * (0.2 + ((t * 0.25 + i * 0.5) % 1) * 0.42); glow(g, '#ffe08a', x, y, h * 0.2); g.fillStyle = '#fff3bd'; star(g, x, y, h * 0.08, 0.48, t); }
    lumo(g, w / 2, h * 0.64, h * 0.17, { dir: Math.sin(t) * 0.8, mood: 'wow' });
  },
  sculptor(g, w, h, t) {
    const x = w / 2, y = h * 0.5; glow(g, '#ffd36e', x, y, h * 0.42); drawBall(g, x, y, h * 0.12, '#ffe9a8', '#ffae3d'); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = h * 0.006; const O = [[0.3, '#6fd6ff', 0.05, 1.1], [0.52, '#ff8fb0', 0.075, 0.7], [0.78, '#9dff9a', 0.055, 0.5]]; for (const [r] of O) { g.beginPath(); g.ellipse(x, y, r * h, r * h * 0.42, -0.15, 0, TAU); g.stroke(); }
    O.forEach(([r, c, s, v], i) => { const a = t * v + i * 2.2, px = Math.cos(a) * r * h, py = Math.sin(a) * r * h * 0.42; planet(g, x + px * Math.cos(0.15) + py * Math.sin(0.15), y - px * Math.sin(0.15) + py * Math.cos(0.15), s * h, c, i === 1); });
  },
  orchestra(g, w, h, t) {
    for (let k = 0; k < 5; k++) { g.strokeStyle = `hsla(${165 + k * 32},95%,76%,.85)`; g.lineWidth = h * 0.012; g.beginPath(); for (let i = 0; i <= 50; i++) { const u = i / 50; g.lineTo(u * w, h * (0.42 + k * 0.035) + Math.sin(u * 9 + t * 2 + k * 0.5) * h * 0.11 * Math.sin(u * Math.PI)); } g.stroke(); }
    drawGlove(g, w / 2 - h * 0.44, h * 0.7, h * 0.36, -0.25 + Math.sin(t * 2) * 0.1, -1, 'pinch'); drawGlove(g, w / 2 + h * 0.44, h * 0.66, h * 0.36, 0.25 - Math.sin(t * 2) * 0.1, 1, 'open');
    g.fillStyle = '#fff'; g.textAlign = 'center'; [[-0.2, 0.24, '♪'], [0.16, 0.3, '♫'], [0.46, 0.16, '♪']].forEach(([u, v, s], i) => { g.font = `800 ${h * 0.17}px system-ui`; g.fillText(s, w / 2 + u * h, h * v + Math.sin(t * 2 + i) * h * 0.02); });
  },
  weaver(g, w, h, t) {
    const C = ['#ffd166', '#ff9bd2', '#8ff1ff', '#c7a6ff', '#ffd166']; [[-0.72, 0.3, 0.075], [-0.36, 0.2, 0.055], [0.66, 0.26, 0.08], [0.42, 0.5, 0.05], [-0.6, 0.66, 0.06]].forEach(([u, v, r], i) => { const y = h * v + Math.sin(t * 1.4 + i) * h * 0.025; glow(g, C[i], w / 2 + u * h, y, r * h * 2.6); g.fillStyle = '#fffbe6'; star(g, w / 2 + u * h, y, r * h, 0.5, Math.sin(t + i) * 0.3); });
    drawGlove(g, w / 2 + h * 0.06, h * 0.68, h * 0.5, 0.08, 1, 'pinch'); glow(g, '#ffe08a', w / 2 - h * 0.1, h * 0.44, h * 0.24); g.fillStyle = '#fff6cf'; star(g, w / 2 - h * 0.1, h * 0.44, h * 0.1, 0.5, Math.sin(t * 2) * 0.2);
  },
  archer(g, w, h, t) {
    [[0.62, 0.24, 0.1, '#ff5f7e', 0], [0.26, 0.17, 0.07, '#3fb8ff', 0], [0.66, 0.57, 0.075, '#5fcf78', 0], [0.36, 0.44, 0.095, '#ffd049', 1]].forEach(([u, v, r, c, gold], i) => { const y = h * v + Math.sin(t * 1.4 + i * 2) * h * 0.02; glow(g, c, w / 2 + u * h, y, r * h * 2.4, 0.8); drawLantern(g, w / 2 + u * h, y, r * h, c, { gold, sway: Math.sin(t * 1.6 + i) * 0.1, pattern: i }); });
    const pull = h * (0.2 + 0.03 * Math.sin(t * 1.5)), x = w / 2 - h * 0.2, y = h * 0.6, a = -0.2; lumo(g, x - h * 0.36, y + h * 0.1, h * 0.17, { dir: 0.9, scarf: true });
    drawBow(g, x, y, h * 0.27, a, pull); drawGlove(g, x - pull * Math.cos(a), y - pull * Math.sin(a) + h * 0.03, h * 0.17, 0.5, -1, 'pinch'); drawGlove(g, x + h * 0.05, y + h * 0.03, h * 0.17, 0.3, 1, 'pinch');
    g.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 4; i++) { g.globalAlpha = 0.9 - i * 0.18; g.beginPath(); g.arc(x + h * (0.36 + i * 0.08), y - h * (0.075 + i * 0.012), h * 0.011, 0, TAU); g.fill(); } g.globalAlpha = 1;
  },
  drums(g, w, h, t) {
    const x = w / 2, xm = isXmas(), hit = (o) => Math.max(0, Math.sin(t * 5 + o)) ** 6, C = xm ? ['#d83a4a', '#1f9a63', '#d83a4a'] : ['#ff5fa2', '#7a6bff', '#2fb8d8'], a = hit(0), b = hit(Math.PI);
    drawDrum(g, 'hat', x - h * 0.66, h * 0.5, h * 0.2, '#ffd166', a, t); drawDrum(g, 'crash', x + h * 0.66, h * 0.46, h * 0.23, '#ffd166', b, t); lumo(g, x, h * 0.42 + a * h * 0.02, h * 0.18, { mood: 'wow' });
    drawDrum(g, 'snare', x - h * 0.36, h * 0.68, h * 0.18, C[0], a, t); drawDrum(g, 'tom', x + h * 0.36, h * 0.68, h * 0.18, C[2], b, t); drawDrum(g, 'kick', x, h * 0.74, h * 0.21, C[1], hit(1.5), t);
    drawStick(g, x - h * 0.34, h * (0.65 - (1 - a) * 0.12), h * 0.32, -1, 1 - a); drawStick(g, x + h * 0.34, h * (0.65 - (1 - b) * 0.12), h * 0.32, 1, 1 - b);
  },
  puppets(g, w, h, t) {
    const x = w / 2; g.fillStyle = 'rgba(60,24,44,.92)'; drawShadowAnimal(g, 'dog', x - h * 0.34, h * 0.8, h * 0.29, t, 1); drawShadowAnimal(g, 'rabbit', x + h * 0.34, h * 0.8 - Math.abs(Math.sin(t * 3)) * h * 0.05, h * 0.27, t * 0.6, 1); drawShadowAnimal(g, 'bird', x + h * 0.08, h * 0.32, h * 0.19, t * 0.7, 1); drawShadowAnimal(g, 'butterfly', x - h * 0.42, h * 0.3 + Math.sin(t * 2) * h * 0.02, h * 0.13, t * 0.6);
  },
  keeperduo(g, w, h, t) {
    [[-0.5, 0.2, '#ff7a9e'], [0.56, 0.24, '#ffb14a']].forEach(([u, v, c], i) => drawComet(g, w / 2 + u * h, h * v + Math.sin(t * 2 + i) * h * 0.02, h * 0.06, Math.atan2(0.6, -u), c)); const y = (o) => h * 0.66 + Math.sin(t * 2.4 + o) * h * 0.02;
    lumo(g, w / 2 - h * 0.37, y(0), h * 0.16, { dir: 0.6, scarf: true }); lumo(g, w / 2 + h * 0.37, y(2), h * 0.16, { dir: -0.6, accent: '#ffb3d9' });
    drawGlove(g, w / 2 - h * 0.7, y(0) - h * 0.02, h * 0.24, -0.2, -1); drawGlove(g, w / 2 + h * 0.7, y(2) - h * 0.02, h * 0.24, 0.2, 1); drawGlove(g, w / 2 - h * 0.11, h * 0.5, h * 0.24, 0.12, 1); drawGlove(g, w / 2 + h * 0.11, h * 0.5, h * 0.24, -0.12, -1);
    glow(g, '#ffe08a', w / 2, h * 0.24, h * 0.26, 0.9); g.fillStyle = '#ffd049'; star(g, w / 2, h * 0.24, h * 0.1, 0.5, Math.sin(t * 2) * 0.2);
  },
  echo(g, w, h, t) {
    const now = Math.floor(t * 1.4) % 4; [['open', '#2fb4e8', -0.62, 0.42], ['peace', '#f2609f', -0.24, 0.27], ['fist', '#f5903a', 0.24, 0.27], ['thumbsUp', '#45b96a', 0.62, 0.42]].forEach(([k, c, u, v], i) => {
      const x = w / 2 + u * h, y = h * v, r = h * (i === now ? 0.165 : 0.145), d = mixHex(c, '#14082e', 0.38); if (i === now) glow(g, c, x, y, r * 2.4); if (isXmas()) drawOrnament(g, x, y, r, c, d, 0, 1); else drawBall(g, x, y, r, c, d); g.fillStyle = mixHex(c, '#14082e', 0.3); g.beginPath(); g.arc(x, y, r * 0.8, 0, TAU); g.fill(); drawCue(g, k, x, y, r * 0.5, t, { anim: false, glow: false });
    });
    lumo(g, w / 2, h * 0.72, h * 0.17, { dir: [-0.9, -0.4, 0.4, 0.9][now], mood: 'wow' });
  },
  wonderland(g, w, h, t) {
    cloud(g, w * 0.7, h * 0.44, h * 0.13); const R = ['#ff6b7a', '#ffa14a', '#ffe066', '#6be08a', '#5cc8ff', '#a98bff']; R.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = h * 0.05; g.beginPath(); g.arc(w * 0.72, h * 0.95, h * (0.62 - i * 0.048), Math.PI, TAU); g.stroke(); });
    lumo(g, w * 0.72, h * 0.72 + Math.sin(t * 3) * h * 0.02, h * 0.15, { mood: 'wow' }); lumo(g, w * 0.72 - h * 0.36, h * 0.83, h * 0.085, { accent: '#ffb3d9', dir: 0.8 }); lumo(g, w * 0.72 + h * 0.36, h * 0.83, h * 0.085, { accent: '#ffe08a', dir: -0.8 });
  },
};
const PLACE = { delivery: 'sleigh', wonderland: 'home' };

export function paintCover(g, w, h, id, t, bg) {
  g.drawImage(bg || coverBg(w, h, 1, PLACE[id] || id), 0, 0, w, h);
  g.save(); HERO[id]?.(g, w, h, t); g.restore();
}
export const coverPlace = (id) => PLACE[id] || id;
