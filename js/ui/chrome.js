// Small HTML pieces shared by the start screen, Home and the panels.
import { app } from '../core/app.js';
import { THEMES, THEME_ORDER } from '../core/themes.js';

const I = (d, o = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ${o}>${d}</svg>`;
export const SVG = {
  mark: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3.6l3.7 8.1 8.9 1-6.6 6 1.8 8.7L16 23l-7.8 4.4L10 18.7l-6.6-6 8.9-1z" fill="#ffcf3d" stroke="#ffcf3d" stroke-width="3" stroke-linejoin="round"/><circle cx="12.9" cy="15.5" r="1.5" fill="#1b1840"/><circle cx="19.1" cy="15.5" r="1.5" fill="#1b1840"/><path d="M13.2 18.8q2.8 2.6 5.6 0" fill="none" stroke="#1b1840" stroke-width="1.5" stroke-linecap="round"/></svg>',
  day: I('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.5 1.5M17 17l1.5 1.5M18.5 5.5L17 7M7 17l-1.5 1.5"/>'),
  night: I('<path d="M20 14.3A8.3 8.3 0 0 1 9.7 4 8.3 8.3 0 1 0 20 14.3z"/>'),
  xmas: I('<path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2L3.8 16.8M12 6.2L9.7 4M12 6.2L14.3 4M12 17.8L9.7 20M12 17.8l2.3 2.2M6.9 9l-3.1.8M6.9 15l-3.1-.8M17.1 9l3.1.8M17.1 15l3.1-.8"/>'),
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.7v12.6a1.2 1.2 0 0 0 1.840 1l9.8-6.3a1.2 1.2 0 0 0 0-2l-9.8-6.3a1.2 1.2 0 0 0-1.840 1z" fill="currentColor"/></svg>',
  cam: I('<rect x="2.8" y="6.5" width="13" height="11" rx="3"/><path d="M15.8 10.7l5.4-3v8.6l-5.4-3z"/>'),
  sound: I('<path d="M4 9.8v4.4h3.2l4.8 4V5.8l-4.8 4z"/><path d="M15.8 9.2a4 4 0 0 1 0 5.6M18.3 6.7a7.5 7.5 0 0 1 0 10.6"/>'),
  mute: I('<path d="M4 9.8v4.4h3.2l4.8 4V5.8l-4.8 4z"/><path d="M16 9.8l4.4 4.4M20.4 9.8L16 14.2"/>'),
  trophy: I('<path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0zM7.5 6H4.3a3.6 3.6 0 0 0 3.6 4.5M16.5 6h3.2a3.6 3.6 0 0 1-3.6 4.5M12 14v3.2M8.5 20h7"/>'),
  help: I('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.4a2.6 2.6 0 1 1 3.7 2.4c-.8.4-1.2 1-1.2 1.9"/><path d="M12 16.9v.1" stroke-width="2.4"/>'),
  gear: I('<path d="M4 7.5h9M17.5 7.5H20M4 16.5h2.5M11 16.5h9"/><circle cx="15.2" cy="7.5" r="2.3"/><circle cx="8.8" cy="16.5" r="2.3"/>'),
  home: I('<path d="M4 11.2L12 4.5l8 6.7M6.3 9.5V19h11.4V9.5"/>'),
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.6" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1.6" fill="currentColor"/></svg>',
  again: I('<path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.8 3.8v4.4h-4.4"/>'),
  close: I('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  left: I('<path d="M14.5 5.5L8 12l6.5 6.5"/>'), right: I('<path d="M9.5 5.5L16 12l-6.5 6.5"/>'),
  book: I('<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13"/>'),
  hand: I('<path d="M8 12.5V6.2a1.5 1.5 0 0 1 3 0V11M11 10.5V4.7a1.5 1.5 0 0 1 3 0V11M14 11V6.2a1.5 1.5 0 0 1 3 0V13c0 4.5-2 7.5-5.5 7.5-2.7 0-4-1.2-5.2-3.3L4 13.5a1.5 1.5 0 0 1 2.5-1.6L8 14"/>'),
};

export const themeSwitch = () => `<div class="themes" role="radiogroup" aria-label="Theme">${THEME_ORDER.map((k) => `<button type="button" role="radio" data-act="theme" data-v="${k}" aria-label="${THEMES[k].name}" title="${THEMES[k].name}">${SVG[k]}<span>${THEMES[k].name}</span></button>`).join('')}</div>`;
export function syncThemes(root) { root.querySelectorAll('[data-act="theme"]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.v === app.themeKey))); }

/** Panel header with a round close button (data-k="close"). */
export const panelHead = (title, sub = '') => `<div class="panel-head"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div><button type="button" class="round" data-k="close" aria-label="Close">${SVG.close}</button></div>`;

/**
 * A panel whose [data-k] elements can all be pressed by hand, mouse, touch or
 * keyboard. Subclasses provide name, html() and act(key).
 */
export class Panel {
  constructor(name) {
    this.name = name; this.el = document.getElementById(name);
    this.el.addEventListener('click', (e) => { const k = e.detail === 0 && e.target.closest('[data-k]'); if (k) this.press(k.dataset.k); }); // keyboard and assistive tech; pointers arrive through the gesture UI
  }
  render() {
    const at = this.el.querySelector('.panel')?.scrollTop || 0, focus = this.el.contains(document.activeElement) && document.activeElement.dataset.k;
    this.el.innerHTML = this.html(); this.targets = [...this.el.querySelectorAll('[data-k]')]; this.panel = this.el.querySelector('.panel');
    this.panel.scrollTop = at; if (focus) this.el.querySelector(`[data-k="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
    this.after?.();
  }
  open() { this.returnTo = document.activeElement; this.render(); this.panel.scrollTop = 0; this.el.hidden = false; (this.el.querySelector('[data-first]') || this.targets[0])?.focus({ preventScroll: true }); app.audio.swell(330, { vel: 0.3 }); }
  close() { this.el.hidden = true; if (this.el.contains(document.activeElement)) document.activeElement.blur(); if (this.returnTo?.isConnected) this.returnTo.focus?.({ preventScroll: true }); }
  press(k) { if (k === 'close') { app.audio.click(); app.overlays.close(); } else this.act(k); }
  update() {
    // pinch-and-drag (or a mouse drag) scrolls long panels, 1:1 with the hand
    const d = app.ui.drag, touch = app.input.fb.pointerType === 'touch' && app.input.cursor.source !== 'hand';
    if (d && !touch) { if (this.from === undefined) this.from = this.panel.scrollTop; this.panel.scrollTop = this.from - d.dy; return; }
    this.from = undefined;
    const box = this.panel.getBoundingClientRect();
    for (const el of this.targets) {
      const r = el.getBoundingClientRect(); if (r.bottom < box.top || r.top > box.bottom) continue;
      if (app.ui.targetEl(`${this.name}-${el.dataset.k}`, el, { layer: this.name, box: r, release: true, gaze: false }).selected) { this.press(el.dataset.k); return; }
    }
  }
}
