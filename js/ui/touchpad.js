// ---------------------------------------------------------------------------
// On-screen buttons for phones and tablets, shown only during live play, only
// after a finger was used, and only in games that ask for them:
//   this.pad = { left: ['left', 'right'], right: ['jump'] }
// Each button presses the matching key, so games need no touch code, and every
// finger is tracked separately: a child can hold "right" and tap "jump".
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { touching } from './hud.js';

const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const KEYS = {
  left: { code: 'ArrowLeft', label: 'Left', icon: svg('<path d="M15 5l-7 7 7 7"/>') },
  right: { code: 'ArrowRight', label: 'Right', icon: svg('<path d="M9 5l7 7-7 7"/>') },
  jump: { code: 'ArrowUp', label: 'Jump', event: { type: 'swipe', dir: 'up' }, icon: svg('<path d="M12 19V6M5.5 12L12 5.5l6.5 6.5"/>') },
  spark: { code: 'KeyP', label: 'Throw a spark', icon: svg('<path d="M13 3L6 13.5h5L10.5 21 18 10.5h-5z"/>') },
  item: { code: 'Space', label: 'Use item', event: { type: 'blink' }, icon: svg('<path d="M13 3L6 13.5h5L10.5 21 18 10.5h-5z"/>') },
};

export class TouchPad {
  constructor() { this.el = document.getElementById('touchpad'); this.shown = ''; this.down = new Map(); }

  build(pad) {
    this.release();
    const side = (list = []) => `<div>${list.map((k) => `<button type="button" class="chrome" data-k="${k}" aria-label="${KEYS[k].label}">${KEYS[k].icon}</button>`).join('')}</div>`;
    this.el.innerHTML = side(pad.left) + side(pad.right);
    for (const b of this.el.querySelectorAll('button')) {
      const k = KEYS[b.dataset.k], fb = app.input.fb, stop = (e) => { e.stopPropagation(); e.preventDefault(); };
      b.addEventListener('pointerdown', (e) => { stop(e); b.setPointerCapture?.(e.pointerId); b.classList.add('on'); this.down.set(b, k.code); fb.keys.add(k.code); if (k.event) fb.queue.push({ ...k.event, key: true }); });
      b.addEventListener('pointermove', stop);
      const up = (e) => { stop(e); this.lift(b); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', () => this.lift(b));
    }
  }
  lift(b) { const code = this.down.get(b); if (!code) return; this.down.delete(b); b.classList.remove('on'); app.input.fb.keys.delete(code); }
  release() { for (const b of [...this.down.keys()]) this.lift(b); }

  update() {
    const sc = app.scenes.current, pad = sc?.isGame && sc.state === 'play' && sc.pad && touching() && !app.overlays.active && !app.scenes.trans ? sc.pad : null;
    const key = pad ? JSON.stringify(pad) : '';
    if (pad?.has) for (const b of this.el.querySelectorAll('button')) { const off = !pad.has(b.dataset.k); if (b.hidden !== off) b.hidden = off; }
    if (key === this.shown) return;
    this.shown = key;
    if (pad) this.build(pad); else this.release();
    this.el.classList.toggle('show', !!pad); this.el.inert = !pad;
    document.body.classList.toggle('has-pad', !!pad);
  }
}
