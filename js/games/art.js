// ---------------------------------------------------------------------------
// Shared picture library: the characters and objects the games (and the Home
// tiles) are drawn with. Everything is vector canvas art, sized by one number,
// and dresses itself for Christmas when that theme is on.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { TAU, rgba, mixHex } from '../core/util.js';
import { star } from '../fx/world.js';

export const isXmas = () => app.themeKey === 'xmas';
const ball = (g, x, y, r, a, b) => { const q = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.08, x, y, r); q.addColorStop(0, '#ffffff'); q.addColorStop(0.28, a); q.addColorStop(1, b); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
export { ball as drawBall };
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

/** Santa hat sitting on a head of radius r centred at (x, y). */
export function drawSantaHat(g, x, y, r, sway = 0) {
  g.save(); g.translate(x, y);
  const tx = r * (0.95 + sway * 0.2), ty = -r * (1.15 - Math.abs(sway) * 0.15);
  const q = g.createLinearGradient(-r, 0, r, 0); q.addColorStop(0, '#f0414f'); q.addColorStop(1, '#b81d33');
  g.fillStyle = q; g.beginPath(); g.moveTo(-r * 0.8, -r * 0.52); g.quadraticCurveTo(-r * 0.45, -r * 1.75, r * 0.25, -r * 1.62); g.quadraticCurveTo(r * 0.85, -r * 1.5, tx, ty); g.quadraticCurveTo(r * 0.6, -r * 1.15, r * 0.8, -r * 0.52); g.closePath(); g.fill();
  g.fillStyle = '#ffffff'; rr(g, -r * 0.94, -r * 0.74, r * 1.88, r * 0.36, r * 0.18); g.fill();
  g.beginPath(); g.arc(tx, ty, r * 0.22, 0, TAU); g.fill(); g.restore();
}

export function drawGift(g, x, y, s, c = '#ff5d73', ribbon = '#ffe08a', rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  const q = g.createLinearGradient(0, -s / 2, 0, s / 2); q.addColorStop(0, mixHex(c, '#ffffff', 0.18)); q.addColorStop(1, mixHex(c, '#1a0830', 0.18));
  g.fillStyle = q; rr(g, -s * 0.44, -s * 0.24, s * 0.88, s * 0.72, s * 0.08); g.fill();
  g.fillStyle = mixHex(c, '#ffffff', 0.12); rr(g, -s * 0.5, -s * 0.36, s, s * 0.24, s * 0.07); g.fill();
  g.fillStyle = ribbon; g.fillRect(-s * 0.08, -s * 0.36, s * 0.16, s * 0.84);
  g.beginPath(); g.ellipse(-s * 0.17, -s * 0.44, s * 0.18, s * 0.09, 0.5, 0, TAU); g.ellipse(s * 0.17, -s * 0.44, s * 0.18, s * 0.09, -0.5, 0, TAU); g.fill(); g.restore();
}

export function drawOrnament(g, x, y, r, a, b, rot = 0, pattern = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = '#e7b94e'; rr(g, -r * 0.2, -r * 1.2, r * 0.4, r * 0.3, r * 0.06); g.fill(); g.strokeStyle = '#e7b94e'; g.lineWidth = r * 0.08; g.beginPath(); g.arc(0, -r * 1.27, r * 0.13, 0, TAU); g.stroke();
  ball(g, 0, 0, r, a, b); g.save(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip(); g.fillStyle = 'rgba(255,255,255,.8)';
  if (pattern % 3 === 0) { for (let i = -3; i <= 3; i++) star(g, i * r * 0.42, Math.sin(i * 1.4) * r * 0.1, r * 0.17); }
  else if (pattern % 3 === 1) { g.lineWidth = r * 0.1; g.strokeStyle = 'rgba(255,255,255,.8)'; for (const yy of [-0.18, 0.18]) { g.beginPath(); for (let i = -5; i <= 5; i++) g.lineTo(i * r * 0.22, yy * r + (i % 2 ? r * 0.12 : -r * 0.06)); g.stroke(); } }
  else for (let i = 0; i < 14; i++) { const an = i * 2.4, q = r * 0.2 * Math.sqrt(i); g.beginPath(); g.arc(Math.cos(an) * q, Math.sin(an) * q, r * 0.07, 0, TAU); g.fill(); }
  g.restore(); g.restore();
}

/** Lumo's ride: a little plane, or a sleigh with a reindeer at Christmas. Faces right; s = body length. */
export function drawRide(g, x, y, s, tilt, t, lumo) {
  g.save(); g.translate(x, y); g.rotate(tilt);
  if (isXmas()) {
    const gallop = Math.sin(t * 9), dx = s * 1.02, dy = Math.sin(t * 4.5) * s * 0.05 - s * 0.08;
    g.strokeStyle = '#8a4b2a'; g.lineWidth = s * 0.018; g.beginPath(); g.moveTo(s * 0.42, -s * 0.02); g.quadraticCurveTo(s * 0.7, s * 0.04, dx - s * 0.1, dy - s * 0.02); g.stroke();
    // reindeer
    g.save(); g.translate(dx, dy); g.strokeStyle = '#8b5a3c'; g.lineCap = 'round'; g.lineWidth = s * 0.05;
    for (const [lx, k] of [[-0.16, 1], [-0.1, -1], [0.12, -1], [0.18, 1]]) { g.beginPath(); g.moveTo(lx * s, s * 0.06); g.lineTo(lx * s + gallop * k * s * 0.09, s * 0.27); g.stroke(); }
    g.fillStyle = '#a9704c'; g.beginPath(); g.ellipse(0, 0, s * 0.25, s * 0.125, 0, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(s * 0.1, -s * 0.05); g.lineTo(s * 0.25, -s * 0.3); g.lineTo(s * 0.35, -s * 0.24); g.lineTo(s * 0.25, s * 0.03); g.fill();
    g.beginPath(); g.ellipse(s * 0.34, -s * 0.29, s * 0.13, s * 0.085, 0.25, 0, TAU); g.fill();
    g.strokeStyle = '#6b4128'; g.lineWidth = s * 0.022; g.beginPath(); g.moveTo(s * 0.28, -s * 0.36); g.lineTo(s * 0.22, -s * 0.55); g.moveTo(s * 0.25, -s * 0.46); g.lineTo(s * 0.33, -s * 0.53); g.moveTo(s * 0.24, -s * 0.5); g.lineTo(s * 0.14, -s * 0.52); g.stroke();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(-s * 0.25, -s * 0.05, s * 0.04, 0, TAU); g.fill();
    g.fillStyle = '#1b1840'; g.beginPath(); g.arc(s * 0.35, -s * 0.32, s * 0.016, 0, TAU); g.fill();
    g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(s * 0.465, -s * 0.26, s * 0.036, 0, TAU); g.fill();
    g.fillStyle = '#d32f3f'; g.fillRect(s * 0.13, -s * 0.13, s * 0.1, s * 0.05); g.restore();
    // sleigh
    drawGift(g, -s * 0.3, -s * 0.3, s * 0.26, '#3fae7a', '#ffe08a', -0.12); drawGift(g, -s * 0.14, -s * 0.26, s * 0.2, '#5b8def', '#ffffff', 0.15);
    lumo(s * 0.12, -s * 0.3, s * 0.17);
    const q = g.createLinearGradient(0, -s * 0.2, 0, s * 0.18); q.addColorStop(0, '#ee3d4c'); q.addColorStop(1, '#a81730'); g.fillStyle = q;
    g.beginPath(); g.moveTo(-s * 0.52, -s * 0.34); g.quadraticCurveTo(-s * 0.4, -s * 0.12, -s * 0.05, -s * 0.12); g.quadraticCurveTo(s * 0.22, -s * 0.12, s * 0.34, -s * 0.22); g.quadraticCurveTo(s * 0.5, -s * 0.3, s * 0.44, -s * 0.02); g.quadraticCurveTo(s * 0.36, s * 0.17, s * 0.1, s * 0.17); g.lineTo(-s * 0.26, s * 0.17); g.quadraticCurveTo(-s * 0.5, s * 0.15, -s * 0.52, -s * 0.34); g.fill();
    g.strokeStyle = '#ffd98a'; g.lineWidth = s * 0.035; g.beginPath(); g.moveTo(-s * 0.52, -s * 0.34); g.quadraticCurveTo(-s * 0.4, -s * 0.12, -s * 0.05, -s * 0.12); g.quadraticCurveTo(s * 0.22, -s * 0.12, s * 0.36, -s * 0.24); g.stroke();
    g.beginPath(); g.moveTo(-s * 0.48, s * 0.29); g.lineTo(s * 0.4, s * 0.29); g.quadraticCurveTo(s * 0.58, s * 0.27, s * 0.55, s * 0.1); g.moveTo(-s * 0.24, s * 0.17); g.lineTo(-s * 0.24, s * 0.29); g.moveTo(s * 0.16, s * 0.17); g.lineTo(s * 0.16, s * 0.29); g.stroke();
  } else {
    g.fillStyle = '#ffb03a'; g.beginPath(); g.moveTo(-s * 0.42, -s * 0.04); g.lineTo(-s * 0.62, -s * 0.32); g.lineTo(-s * 0.44, -s * 0.34); g.lineTo(-s * 0.2, -s * 0.08); g.fill();
    lumo(s * 0.04, -s * 0.25, s * 0.18);
    const q = g.createLinearGradient(0, -s * 0.18, 0, s * 0.22); q.addColorStop(0, '#ff7a6b'); q.addColorStop(1, '#d93a5a'); g.fillStyle = q;
    g.beginPath(); g.moveTo(-s * 0.56, -s * 0.1); g.quadraticCurveTo(-s * 0.1, -s * 0.2, s * 0.36, -s * 0.12); g.quadraticCurveTo(s * 0.54, -s * 0.06, s * 0.52, s * 0.04); g.quadraticCurveTo(s * 0.4, s * 0.2, 0, s * 0.18); g.quadraticCurveTo(-s * 0.4, s * 0.12, -s * 0.56, -s * 0.1); g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(-s * 0.04, s * 0.03, s * 0.44, s * 0.035, 0.03, 0, TAU); g.fill();
    g.fillStyle = '#ffb03a'; g.beginPath(); g.ellipse(-s * 0.04, s * 0.1, s * 0.3, s * 0.07, -0.12, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(s * 0.56, 0, s * 0.03, s * 0.26 * Math.abs(Math.cos(t * 30)) + s * 0.03, 0, 0, TAU); g.fill();
    g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(s * 0.53, 0, s * 0.05, 0, TAU); g.fill();
  }
  g.restore();
}

export function drawCoin(g, x, y, r, spin = 1) {
  g.save(); g.translate(x, y); g.scale(Math.max(0.18, Math.abs(spin)), 1);
  g.fillStyle = '#e09a1f'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.fillStyle = '#ffd049'; g.beginPath(); g.arc(0, 0, r * 0.86, 0, TAU); g.fill(); g.fillStyle = '#fff3bd'; star(g, 0, 0, r * 0.55); g.restore();
}

/** A round comet with a tail pointing away from its heading (angle a). */
export function drawComet(g, x, y, r, a, c = '#ffb14a') {
  g.save(); g.translate(x, y); g.rotate(a); const q = g.createLinearGradient(0, 0, -r * 6, 0); q.addColorStop(0, rgba(c, 0.85)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q;
  g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(-r * 3, -r * 0.5, -r * 6, 0); g.quadraticCurveTo(-r * 3, r * 0.5, 0, r); g.fill(); ball(g, 0, 0, r, mixHex(c, '#ffffff', 0.35), c); g.restore();
}

/** Soft white cartoon glove, palm out, fingers up. pose: 'open' | 'pinch' */
export function drawGlove(g, x, y, s, rot = 0, flip = 1, pose = 'open') {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(flip, 1); g.lineCap = 'round';
  const F = pose === 'pinch' ? [[-0.16, -0.18, -0.3, -0.42], [0.02, -0.22, 0.05, -0.68], [0.18, -0.16, 0.26, -0.6], [0.32, -0.02, 0.46, -0.4]] : [[-0.2, -0.18, -0.3, -0.62], [-0.03, -0.24, -0.05, -0.76], [0.14, -0.2, 0.2, -0.68], [0.28, -0.08, 0.42, -0.46]];
  const thumb = pose === 'pinch' ? [-0.28, 0.12, -0.42, -0.34] : [-0.26, 0.14, -0.6, -0.12];
  const all = (w, c) => { g.strokeStyle = c; g.fillStyle = c; g.lineWidth = s * w; for (const [a, b, d, e] of [...F, thumb]) { g.beginPath(); g.moveTo(a * s, b * s); g.lineTo(d * s, e * s); g.stroke(); } g.beginPath(); g.ellipse(0.03 * s, 0.08 * s, s * (0.33 + (w - 0.17) / 2), s * (0.36 + (w - 0.17) / 2), 0, 0, TAU); g.fill(); };
  all(0.23, 'rgba(24,20,70,.28)'); all(0.17, '#ffffff');
  g.fillStyle = isXmas() ? '#d32f3f' : '#5b7cff'; rr(g, -s * 0.27, s * 0.38, s * 0.6, s * 0.2, s * 0.08); g.fill(); g.restore();
}

export function drawBasket(g, x, y, w, k = 0) {
  const h = w * 0.5; g.save(); g.translate(x, y); g.scale(1 + k * 0.12, 1 - k * 0.08);
  const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#e2a25a'); q.addColorStop(1, '#a5652f'); g.fillStyle = '#7a441f'; g.beginPath(); g.ellipse(0, 0, w / 2, h * 0.24, 0, 0, TAU); g.fill();
  g.fillStyle = q; g.beginPath(); g.moveTo(-w / 2, 0); g.quadraticCurveTo(-w * 0.44, h, -w * 0.26, h); g.lineTo(w * 0.26, h); g.quadraticCurveTo(w * 0.44, h, w / 2, 0); g.quadraticCurveTo(0, h * 0.5, -w / 2, 0); g.fill();
  g.strokeStyle = 'rgba(90,45,15,.45)'; g.lineWidth = w * 0.022; for (let i = 1; i < 4; i++) { g.beginPath(); g.ellipse(0, h * 0.18 * i, w * (0.48 - i * 0.045), h * 0.24, 0, 0.12, Math.PI - 0.12); g.stroke(); }
  g.strokeStyle = isXmas() ? '#d32f3f' : '#f3bf7c'; g.lineWidth = w * 0.06; g.beginPath(); g.ellipse(0, 0, w / 2, h * 0.24, 0, 0, Math.PI); g.stroke(); g.restore();
}
