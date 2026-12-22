// ---------------------------------------------------------------------------
// Canvas drawing helpers: glass orbs, glass panels, sigils, glowing text.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { TAU, rgba, clamp } from '../core/util.js';

/**
 * Typography tokens. The original serif faces are aliased to the
 * system: display → Nunito (rounded), body → Inter (body text runs ~8% smaller so lines
 * keep their old measure).
 */
export const FONT = { display: 'Nunito', body: 'Inter' };
const ALIAS = { Cinzel: [FONT.display, 1], 'Cormorant Garamond': [FONT.body, 0.92], Inter: [FONT.body, 1] };
export function fontStr(weight, size, font = 'Cinzel') {
  const [f, k] = ALIAS[font] || [font, 1];
  return `${weight} ${Math.round(size * k * 10) / 10}px ${f}, ${FONT.body}, system-ui, -apple-system, sans-serif`;
}

/**
 * Glowing text, cached as sprites. Canvas shadowBlur is one of the most
 * expensive 2D operations and the HUD redraws dozens of labels per frame, so
 * each distinct (string, style) is rendered once into an offscreen canvas at
 * device resolution and blitted afterwards. An LRU cap keeps changing strings
 * (scores, timers) from growing the cache without bound.
 */
const TEXT_CACHE = new Map();
const TEXT_CACHE_MAX = 420;
const measureCtx = document.createElement('canvas').getContext('2d');

function textSprite(str, font, color, glow, blur, spacing, size) {
  const dpr = app.dpr || 1;
  const key = `${str}|${font}|${color}|${glow}|${blur}|${spacing}|${dpr}`;
  let spr = TEXT_CACHE.get(key);
  if (spr) { TEXT_CACHE.delete(key); TEXT_CACHE.set(key, spr); return spr; }
  measureCtx.font = font;
  if ('letterSpacing' in measureCtx) measureCtx.letterSpacing = `${spacing}px`;
  const w = Math.ceil(measureCtx.measureText(str).width) + 2, pad = Math.ceil(Math.max(blur * 1.6, size * 0.3)) + 4, h = Math.ceil(size * 1.5);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil((w + pad * 2) * dpr)); c.height = Math.max(1, Math.ceil((h + pad * 2) * dpr));
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.font = font; g.textAlign = 'left'; g.textBaseline = 'middle';
  if ('letterSpacing' in g) g.letterSpacing = `${spacing}px`;
  // a soft dark edge keeps white text readable over bright painted skies
  g.shadowColor = 'rgba(8,12,48,.55)'; g.shadowBlur = Math.max(3, size * 0.16) * dpr; g.shadowOffsetY = Math.max(1, size * 0.04) * dpr;
  g.fillStyle = color; g.fillText(str, pad, pad + h / 2);
  g.shadowColor = blur > 0 ? glow : 'transparent'; g.shadowBlur = Math.min(blur, 14); g.shadowOffsetY = 0;
  g.fillText(str, pad, pad + h / 2);
  spr = { c, w, h, pad };
  TEXT_CACHE.set(key, spr);
  if (TEXT_CACHE.size > TEXT_CACHE_MAX) TEXT_CACHE.delete(TEXT_CACHE.keys().next().value);
  return spr;
}

export function glowText(ctx, str, x, y, { size = 20, color = '#fff', glow = app.theme.accent, font = 'Cinzel', weight = 800, align = 'center', alpha = 1, spacing = 0, blur = 16 } = {}) {
  if (font === 'Cinzel' && spacing > size * 0.12) spacing = size * 0.12; // geometric caps need less tracking
  if (alpha <= 0.003 || str === '' || str == null) return;
  const spr = textSprite(String(str), fontStr(weight, size, font), color, glow, blur, spacing, size);
  const ox = align === 'center' ? spr.w / 2 : align === 'right' || align === 'end' ? spr.w : 0;
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * alpha;
  ctx.drawImage(spr.c, x - ox - spr.pad, y - spr.h / 2 - spr.pad, spr.c.width / (app.dpr || 1), spr.c.height / (app.dpr || 1));
  ctx.globalAlpha = prev;
}

/**
 * Creator signature in a flowing script face ("Great Vibes"), kept quiet:
 * small and low-contrast by default. Drawn only once the face has loaded, so
 * a fallback font is never baked into the text cache.
 */
export const CREDIT_FONT = '"Great Vibes"';
export function drawCredit(ctx, text, x, y, { size = 18, color = 'rgba(255,255,255,0.5)', glow = '#ffffff', blur = 0, alpha = 1, align = 'center' } = {}) {
  const ok = !document.fonts || document.fonts.check(`${size}px ${CREDIT_FONT}`);
  if (!ok) { document.fonts.load(`${size}px ${CREDIT_FONT}`).catch(() => {}); return; }
  glowText(ctx, text, x, y, { size, font: CREDIT_FONT, weight: 400, color, glow, blur, alpha, align });
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function glassPanel(ctx, x, y, w, h, { r = 22, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  roundRect(ctx, x, y, w, h, r);
  ctx.shadowColor = 'rgba(6,8,40,.45)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
  ctx.fillStyle = app.themeKey === 'xmas' ? 'rgba(11, 48, 40, 0.86)' : 'rgba(22, 26, 74, 0.82)'; ctx.fill(); ctx.shadowColor = 'transparent';
  const g = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
  g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
}

const ICON = {
  again: new Path2D('M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.8 3.8v4.4h-4.4'), home: new Path2D('M4 11.200L12 4.500l8 6.700M6.3 9.500V19h11.400V9.5'),
};
/** A round button with its label underneath. `st` is the ui.target() result; `primary` fills it. */
export function drawOrb(ctx, x, y, r, st, { icon = '', label = '', primary = false, alpha = 1 } = {}) {
  const hov = st.hover || 0, R = r * (1 + hov * 0.08 - (st.pulse || 0) * 0.06);
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = primary ? '#ffffff' : `rgba(255,255,255,${0.18 + hov * 0.14})`; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
  if (ICON[icon]) { const k = R * 0.05; ctx.save(); ctx.translate(x - 12 * k, y - 12 * k); ctx.scale(k, k); ctx.strokeStyle = primary ? '#1d1d1f' : '#ffffff'; ctx.lineWidth = 2.3; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(ICON[icon]); ctx.restore(); }
  const ring = Math.max(st.dwell || 0, st.hold || 0);
  if (ring > 0.01) { ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, R + 7, -Math.PI / 2, -Math.PI / 2 + ring * TAU); ctx.stroke(); }
  ctx.restore();
  if (label) glowText(ctx, label, x, y + r + 22, { size: 17, weight: 800, alpha, blur: 0 });
}

/** Tiny pictograms for face expressions (used in Echoes of the Face). */
export function drawExprIcon(ctx, type, x, y, s, color = '#fff', alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.5, s * 0.09); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.stroke();
  ctx.fillStyle = color;
  const ey = y - s * 0.2;
  if (type === 'brows') {
    ctx.beginPath(); ctx.arc(x - s * 0.35, ey, s * 0.08, 0, TAU); ctx.arc(x + s * 0.35, ey, s * 0.08, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x - s * 0.35, ey - s * 0.05, s * 0.28, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + s * 0.35, ey - s * 0.05, s * 0.28, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - s * 0.25, y + s * 0.4); ctx.lineTo(x + s * 0.25, y + s * 0.4); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(x - s * 0.35, ey, s * 0.09, 0, TAU); ctx.arc(x + s * 0.35, ey, s * 0.09, 0, TAU); ctx.fill();
    if (type === 'smile') { ctx.beginPath(); ctx.arc(x, y + s * 0.05, s * 0.45, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); }
    else { ctx.beginPath(); ctx.ellipse(x, y + s * 0.38, s * 0.2, s * 0.26, 0, 0, TAU); ctx.stroke(); }
  }
  ctx.restore();
}
