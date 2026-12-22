// How to play: the four basics, tips for the camera, and every game's controls.
import { app } from '../core/app.js';
import { ICONS } from './icons.js';
import { Panel, panelHead } from './chrome.js';
import { CATALOG, label } from '../games/catalog.js';

const BASICS = [
  ['point', 'Point', 'Raise a hand. The light follows your finger.', 'Move the mouse, or use a finger.'],
  ['pinch', 'Pinch to choose', 'Touch thumb and finger together. Either hand works.', 'Click or tap.'],
  ['swipe', 'Pinch and drag', 'Hold the pinch and move, to scroll or slide.', 'Drag or scroll.'],
  ['thumbsUp', 'Thumbs up', 'Play again after a game.', 'Press Enter to play again, Esc to pause.'],
];

export class Help extends Panel {
  constructor() { super('help'); }
  html() {
    const cam = app.mode === 'camera';
    return `<div class="panel">${panelHead('How to play', cam ? 'Your hands, face and body are the controller.' : 'You are using mouse, keys or touch. Turn the camera on to play by moving.')}
      <div class="cards four">${BASICS.map(([i, t, a, b]) => `<div class="info found">${ICONS[i]}<div><b>${t}</b><p>${cam ? a : b}</p></div></div>`).join('')}</div>
      <h2>For the best tracking</h2>
      <ul class="tips"><li>Face a window or lamp, so your hands are bright.</li><li>Stand or sit about an arm’s length from the camera. For Neon Rails, take two steps back.</li><li>The label in the corner names the move the camera sees right now.</li></ul>
      <h2>Every game</h2>
      <ul class="howto">${CATALOG.map((g) => `<li><b>${label(g, app.themeKey).name}</b><span>${cam ? g.how : g.howMouse}</span></li>`).join('')}</ul></div>`;
  }
  act() {}
}
