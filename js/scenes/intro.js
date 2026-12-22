// ---------------------------------------------------------------------------
// Start screen: the painted world, Lumo looking at your pointer, and two clear
// choices: play with the camera, or with mouse / touch. Browsers need one
// real click before sound and camera can start, so these are ordinary
// buttons. Afterwards the same card shows how loading is going.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { drawLumo } from '../games/lumo.js';
import { SVG, themeSwitch, syncThemes } from '../ui/chrome.js';
import { clamp, approach } from '../core/util.js';

export class IntroScene {
  constructor() { this.allow = { swipe: false, runes: false, faceMagic: false, chimes: false, overlays: false }; this.scenery = 'home'; this.t = 0; this.look = 0; this.hop = 0; }

  enter() {
    this.state = 'await'; const el = this.el = document.getElementById('intro'); el.inert = false;
    el.innerHTML = `<header><div class="brand">${SVG.mark}<b>PlayMagic</b></div>${themeSwitch()}</header>
      <div class="intro-copy"><h1 id="intro-title">Play with a wave<br>of your hand.</h1><p>Twenty games you control by moving. Pinch, swipe, jump, even smile.</p>
        <div class="intro-act"><button type="button" class="btn big primary" data-act="cam">${SVG.cam}Play with the camera</button><button type="button" class="btn big glassy" data-act="mouse">Use mouse or touch</button></div>
        <p class="fine" role="status">The camera picture stays on this device. Nothing is recorded or sent.</p><button type="button" class="btn glassy skip" data-act="skip" hidden>Play with the mouse instead</button></div>
      <a class="kids" href="wonderland/">For the little ones: <b>Wonderland</b>${SVG.right}</a>`;
    syncThemes(el);
    el.onclick = (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'skip') return this.skip();
      if (this.state !== 'await') return;
      if (b.dataset.act === 'theme') { app.audio.init(); app.actions.setTheme(b.dataset.v, true); this.hop = 1; return; }
      this.state = 'loading'; this.cam = b.dataset.act === 'cam'; this.loadT = 0; this.hop = 1; el.classList.add('loading');
      el.querySelector('.fine').textContent = b.dataset.act === 'cam' ? 'If your browser asks, allow the camera.' : 'Here we go!';
      app.actions.awaken(b.dataset.act === 'cam');
    };
    el.querySelector('[data-act="cam"]').focus({ preventScroll: true, focusVisible: false });
  }
  /** Slow network, or no answer to the camera question: nobody has to wait. */
  skip() { if (this.state === 'loading' && this.cam) { this.cam = false; this.el.querySelector('.skip').hidden = true; this.setStatus('Here we go!'); app.actions.cancelCamera(); } }
  exit() { this.el.inert = true; this.el.classList.remove('loading'); }
  setStatus(s) { const f = this.el?.querySelector('.fine'); if (f && this.state === 'loading') f.textContent = s; }
  syncTheme() { if (this.el) syncThemes(this.el); }
  update(dt) {
    this.t += dt; if (this.state === 'loading' && this.cam && (this.loadT += dt) > 2.5) { const s = this.el.querySelector('.skip'); if (s.hidden) s.hidden = false; if (app.input.cmd('back')) this.skip(); }
    const c = app.input.cursor; this.look = approach(this.look, c.active ? clamp((c.x / app.W - 0.72) * 3, -1, 1) : 0, dt, 0.2); this.hop = Math.max(0, this.hop - dt * 1.6); }

  drawFront(g) {
    const W = app.W, H = app.H, wide = W > 820, r = wide ? Math.min(W * 0.1, H * 0.17) : Math.min(W * 0.17, H * 0.1), x = wide ? W * 0.74 : W * 0.5, y0 = wide ? H * 0.6 : H * 0.76, jump = Math.sin(this.hop * Math.PI) * r * 0.9 + Math.sin(this.t * 2.2) * r * 0.06;
    g.fillStyle = 'rgba(10,30,60,.22)'; g.beginPath(); g.ellipse(x, y0 + r * 1.38, r * (0.95 - this.hop * 0.3), r * 0.16, 0, 0, 7); g.fill();
    // a waving mitten
    const a = Math.sin(this.t * 5) * 0.28 - 0.55; g.save(); g.translate(x + r * 0.95, y0 - jump + r * 0.1); g.rotate(-a - 0.4); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(0, -r * 0.46, r * 0.2, r * 0.25, 0, 0, 7); g.ellipse(-r * 0.2, -r * 0.36, r * 0.08, r * 0.15, -0.8, 0, 7); g.fill(); g.strokeStyle = '#cff9ff'; g.lineWidth = r * 0.15; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r * 0.26); g.stroke(); g.restore();
    drawLumo(g, x, y0 - jump, r, { t: this.t, dir: this.look, scarf: false, glow: false, sy: 1 + Math.sin(this.hop * 9) * 0.05, mood: this.hop > 0 ? 'wow' : 'happy' });
  }
}
