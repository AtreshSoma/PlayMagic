// Pause: resume, start over, sound, camera, help or Home. Opens from the pause button, Esc, or by leaving the tab.
import { app } from '../core/app.js';
import { Panel, SVG } from './chrome.js';
import { GAMES, label } from '../games/catalog.js';

export class Pause extends Panel {
  constructor() { super('pause'); }
  html() {
    const g = GAMES[app.scenes.name], cam = app.mode === 'camera', muted = app.audio.muted;
    const b = (k, icon, text, cls = '') => `<button type="button" class="btn big ${cls}" data-k="${k}" ${k === 'resume' ? 'data-first' : ''}>${SVG[icon]}${text}</button>`;
    return `<div class="panel small"><h1>Paused</h1><p class="lead">${g ? (cam ? g.how : g.howMouse) : ''}</p>
      ${b('resume', 'play', 'Keep playing', 'primary')}
      <div class="pair">${b('again', 'again', 'Start over')}${b('home', 'home', 'Home')}</div>
      <div class="pair">${b('sound', muted ? 'mute' : 'sound', muted ? 'Sound off' : 'Sound on')}${b('camera', 'cam', cam ? 'Camera on' : 'Camera off')}</div>
    </div>`;
  }
  after() { this.el.setAttribute('aria-label', `${label(GAMES[app.scenes.name] || { name: 'Game' }, app.themeKey).name} paused`); }
  act(k) {
    app.audio.click(); const A = app.actions;
    if (k === 'resume') app.overlays.close();
    else if (k === 'again') { app.overlays.close(); app.scenes.current.enter?.(); }
    else if (k === 'home') A.goHub();
    else if (k === 'sound') { A.toggleMute(); this.render(); }
    else if (k === 'camera') A.toggleCamera().then(() => { if (app.overlays.active === 'pause') this.render(); });
  }
}
