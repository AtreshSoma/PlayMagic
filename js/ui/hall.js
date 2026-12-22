// ---------------------------------------------------------------------------
// Trophies: your own bronze, silver and gold stars, best scores and totals.
// Everything here is yours and lives in this browser; nobody else's scores
// are shown. "Save picture" makes a PNG card of it all.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { Panel, panelHead } from './chrome.js';
import { SCORED_GAMES, medalFor, label, MEDALS } from '../games/catalog.js';
import { randomName } from '../core/store.js';
import { paintCover, coverPlace } from './keyart.js';
import { paintPlace, star } from '../fx/world.js';
import { drawLumo } from '../games/lumo.js';
import { fmt } from '../core/util.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const starRow = (n) => `<span class="stars" role="img" aria-label="${n ? `${MEDALS[n]} star` : 'No stars yet'}">${[1, 2, 3].map((i) => `<svg viewBox="0 0 24 24" class="${i <= n ? `s${i}` : ''}"><path d="M12 3l2.700 5.900 6.400.7-4.800 4.300 1.400 6.300L12 17l-5.700 3.200 1.400-6.300L2.900 9.600l6.400-.7z"/></svg>`).join('')}</span>`.replace(/(\.\d)00/g, '$1');

export class Hall extends Panel {
  constructor() { super('hall'); }
  html() {
    const d = app.store.data, total = SCORED_GAMES.reduce((n, g) => n + medalFor(g.id, d.best[g.id] || 0), 0), stat = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
    return `<div class="panel">${panelHead('Trophies', 'Your best scores, kept on this device.')}
      <div class="me"><canvas width="240" height="240" aria-hidden="true"></canvas>
        <div class="me-name"><h2>${esc(d.profile.name)}</h2><button type="button" class="link" data-k="name">Give me another name</button></div>
        <div class="stats">${stat(`${total}<small>/${SCORED_GAMES.length * 3}</small>`, 'stars')}${stat(fmt(d.totals.games), d.totals.games === 1 ? 'game played' : 'games played')}${stat(d.bestCombo, 'best in a row')}${stat(d.streak.days, d.streak.days === 1 ? 'day in a row' : 'days in a row')}</div>
      </div>
      <ul class="trophies">${SCORED_GAMES.map((g) => { const best = d.best[g.id] || 0, m = medalFor(g.id, best), next = g.goals[m]; return `<li><button type="button" data-k="play:${g.id}" aria-label="Play ${esc(label(g, app.themeKey).name)}"><canvas data-g="${g.id}" aria-hidden="true"></canvas><span><b>${esc(label(g, app.themeKey).name)}</b><small>${best ? `Best ${fmt(best)}` : 'Not played yet'}${next ? ` · ${fmt(next)} for ${MEDALS[m + 1].toLowerCase()}` : ''}</small></span>${starRow(m)}</button></li>`; }).join('')}</ul>
      <div class="panel-foot"><button type="button" class="btn primary" data-k="card">Save as a picture</button></div></div>`;
  }
  after() {
    const c = this.el.querySelector('.me canvas'), g = c.getContext('2d'); g.scale(2, 2); drawLumo(g, 60, 70, 34, { glow: false, scarf: false });
    this.el.querySelectorAll('canvas[data-g]').forEach((k) => { k.width = 192; k.height = 144; const q = k.getContext('2d'), b = document.createElement('canvas'); b.width = 192; b.height = 144; paintPlace(b.getContext('2d'), 192, 144, coverPlace(k.dataset.g), app.themeKey); paintCover(q, 192, 144, k.dataset.g, 1, b); });
  }
  act(k) {
    app.audio.click();
    if (k === 'name') { app.store.data.profile.name = randomName(); app.store.save(); this.render(); }
    else if (k === 'card') this.exportCard();
    else if (k.startsWith('play:')) { app.overlays.close(); app.actions.startGame(k.slice(5)); }
  }
  exportCard() {
    const a = document.createElement('a'); a.href = renderCard(); a.download = 'playmagic-trophies.png'; document.body.appendChild(a); a.click(); a.remove();
    app.hud.toast('Saved to your downloads');
  }
}

export function renderCard() {
  const W = 1200, H = 675, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), d = app.store.data, F = (w, s) => `${w} ${s}px Nunito, system-ui, sans-serif`;
  paintPlace(g, W, H, 'home', app.themeKey); g.fillStyle = 'rgba(12,16,60,.62)'; g.beginPath(); g.roundRect(480, 48, 672, 579, 36); g.fill();
  drawLumo(g, 240, 330, 110, { scarf: true }); g.textAlign = 'center'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(8,12,48,.5)'; g.shadowBlur = 12; g.font = F(900, 52); g.fillText(d.profile.name, 240, 560); g.font = F(700, 24); g.fillText('PlayMagic', 240, 600); g.shadowBlur = 0;
  SCORED_GAMES.forEach((q, i) => { const y = 92 + i * 41.5, best = d.best[q.id] || 0, m = medalFor(q.id, best); g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = F(700, 23); g.fillText(label(q, app.themeKey).name, 516, y + 8); g.textAlign = 'right'; g.font = F(900, 25); g.fillText(best ? fmt(best) : '–', 960, y + 8); ['#e09a5c', '#dfe7f5', '#ffcf3d'].forEach((k, j) => { g.fillStyle = j < m ? k : 'rgba(255,255,255,.2)'; star(g, 1010 + j * 42, y, 16, 0.52); }); });
  return c.toDataURL('image/png');
}
