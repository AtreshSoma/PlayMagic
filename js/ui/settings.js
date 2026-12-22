// Settings: theme, sound, sparkle, how you appear, picture quality and a few extras, as big tiles.
import { app } from '../core/app.js';
import { Panel, panelHead } from './chrome.js';
import { THEMES, THEME_ORDER, INTENSITIES, MIRROR_MODES } from '../core/themes.js';
import { paintPlace } from '../fx/world.js';
import { drawLumo } from '../games/lumo.js';

const VOLUMES = [{ key: 'off', label: 'Off', v: 0 }, { key: 'soft', label: 'Soft', v: 0.35 }, { key: 'medium', label: 'Medium', v: 0.7 }, { key: 'loud', label: 'Loud', v: 1 }];

export class Settings extends Panel {
  constructor() { super('settings'); }
  html() {
    const cam = app.mode === 'camera', s = app.store.data.settings, a = app.audio;
    const vol = a.muted ? 'off' : VOLUMES.slice(1).reduce((b, v) => (Math.abs(v.v - a.volume) < Math.abs(b.v - a.volume) ? v : b)).key;
    const seg = (name, items, now) => `<div class="row"><h2>${name}</h2><div class="seg" role="radiogroup" aria-label="${name}">${items.map(([k, t]) => `<button type="button" role="radio" aria-checked="${k === now}" data-k="${k}">${t}</button>`).join('')}</div></div>`;
    return `<div class="panel narrow">${panelHead('Settings')}
      <div class="theme-cards" role="radiogroup" aria-label="Theme">${THEME_ORDER.map((k) => `<button type="button" role="radio" aria-checked="${app.themeKey === k}" data-k="theme:${k}"><canvas data-t="${k}" width="480" height="300" aria-hidden="true"></canvas><b>${THEMES[k].name}</b><span>${THEMES[k].tagline}</span></button>`).join('')}</div>
      ${seg('Sound', VOLUMES.map((v) => ['vol:' + v.key, v.label]), 'vol:' + vol)}
      ${seg('Effects', INTENSITIES.map((q, i) => ['fx:' + i, q.label]), 'fx:' + s.intensity)}
      ${seg(`Your picture${cam ? '' : ' <small>needs the camera</small>'}`, MIRROR_MODES.map((m) => ['mirror:' + m.key, m.label]), 'mirror:' + app.mirror.mode)}
      ${seg('Picture quality', [['quality:auto', 'Automatic'], ['quality:high', 'High'], ['quality:saver', 'Save battery']], 'quality:' + (s.quality || 'auto'))}
      ${seg('Main hand', [['hand:left', 'Left'], ['hand:right', 'Right']], 'hand:' + (s.mainHand || 'right'))}
      ${seg('Winks', [['wink:off', 'Normal'], ['wink:on', 'Swap left and right']], s.swapWinks ? 'wink:on' : 'wink:off')}
      <div class="panel-foot"><button type="button" class="btn" data-k="moves">Moves you have found</button><button type="button" class="btn" data-k="tutorial">Replay the tutorial</button></div></div>`;
  }
  after() {
    this.el.querySelectorAll('canvas[data-t]').forEach((c) => { const g = c.getContext('2d'), now = app.themeKey; paintPlace(g, 480, 300, 'home', c.dataset.t); app.themeKey = c.dataset.t; drawLumo(g, 240, 178, 52, { glow: false, scarf: false }); app.themeKey = now; });
  }
  act(k) {
    const [kind, val] = k.split(':'), A = app.actions;
    app.audio.select();
    if (kind === 'theme') A.setTheme(val);
    else if (kind === 'fx') A.setIntensity(+val);
    else if (kind === 'quality') app.setQuality(val);
    else if (kind === 'mirror') { app.mirror.setMode(val); app.store.setting('mirror', val); }
    else if (kind === 'hand') app.store.setting('mainHand', val);
    else if (kind === 'wink') app.store.setting('swapWinks', val === 'on');
    else if (kind === 'vol') { const v = VOLUMES.find((x) => x.key === val); app.audio.setMuted(v.v === 0); app.store.setting('muted', v.v === 0); if (v.v) { app.audio.setVolume(v.v); app.store.setting('volume', v.v); } A.syncUi(); }
    else if (kind === 'tutorial') { app.overlays.close(); app.scenes.go('initiation'); return; }
    else if (kind === 'moves') { app.overlays.open('grimoire'); return; }
    this.render();
  }
}
