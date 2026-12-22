// ---------------------------------------------------------------------------
// Home and Pause, top-left, in every game (the tutorial shows Skip).
//   mouse / touch  click or tap          keyboard  Tab + Enter; Esc pauses
//   camera hand    pinch; during live play the pinch must be HELD for half a
//                  second (a ring fills), so a stray pinch never ends a round
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { SVG } from './chrome.js';

const HOLD = 0.5;

export class GameBar {
  constructor() {
    this.el = document.getElementById('gamebar');
    this.el.innerHTML = `<button type="button" class="bar-btn chrome" data-k="home">${SVG.home}<span>Home</span><i class="ring" aria-hidden="true"></i></button><button type="button" class="bar-btn chrome" data-k="pause" aria-label="Pause">${SVG.pause}<i class="ring" aria-hidden="true"></i></button>`;
    this.btns = [...this.el.children];
    for (const b of this.btns) b.addEventListener('click', (e) => { if (e.detail === 0) this.go(b.dataset.k); }); // keyboard; pointers arrive via the gesture UI
    this.shown = ''; this.boxFrame = -99;
  }

  go(k) {
    app.audio.click();
    if (k === 'pause') app.overlays.open('pause');
    else if (app.scenes.name === 'initiation') app.actions.back(); // skips the tutorial
    else app.actions.goHub();
  }

  update() {
    const sc = app.scenes.current, tut = app.scenes.name === 'initiation', playing = !!sc?.isGame && sc.state === 'play';
    const mode = tut ? 'tut' : playing ? 'play' : sc?.isGame ? 'game' : '';
    if (mode !== this.shown) {
      this.shown = mode; this.boxFrame = -99;
      this.el.classList.toggle('show', !!mode); this.el.inert = !mode;
      this.btns[0].querySelector('span').textContent = tut ? 'Skip' : 'Home'; this.btns[0].setAttribute('aria-label', tut ? 'Skip' : 'Home'); this.btns[1].hidden = !playing;
    }
    if (!mode || app.overlays.active || app.scenes.trans) return;
    if (app.frame - this.boxFrame > 10) { this.boxFrame = app.frame; this.boxes = this.btns.map((b) => b.getBoundingClientRect()); }
    const hold = playing && app.input.cursor.source === 'hand' ? HOLD : 0;
    this.btns.forEach((b, i) => {
      if (b.hidden) return;
      if (app.ui.targetEl('bar-' + b.dataset.k, b, { layer: 'global', box: this.boxes[i], hold, release: !hold, gaze: false }).selected) this.go(b.dataset.k);
    });
  }
}
