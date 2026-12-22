// Moves: every gesture PlayMagic understands. Ones you have done are lit; the rest show how.
import { ICONS } from './icons.js';
import { Panel, panelHead } from './chrome.js';
import { MAGICS, isFound, howTo, foundCount } from './discovery.js';

export class Grimoire extends Panel {
  constructor() { super('grimoire'); }
  html() {
    const n = foundCount();
    return `<div class="panel">${panelHead('Moves', `You have found ${n} of ${MAGICS.length}.`)}<div class="progress" style="--p:${n / MAGICS.length}"><i></i></div>
      <div class="cards">${MAGICS.map((m) => `<div class="info ${isFound(m.id) ? 'found' : ''}">${ICONS[m.icon]}<div><b>${m.name}</b><p>${howTo(m)}</p></div></div>`).join('')}</div></div>`;
  }
  act() {}
}
