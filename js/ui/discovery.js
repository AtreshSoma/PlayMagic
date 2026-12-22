// ---------------------------------------------------------------------------
// Magic discovery. Instead of front-loading every gesture, the player collects
// "magics" by trying them. The coach suggests the next one; the Moves panel
// shows what's found and how to find the rest.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';

export const MAGICS = [
  { id: 'pinch', name: 'Pinch', icon: 'pinch', how: 'Pinch your thumb and finger together', mouse: 'Click' },
  { id: 'palm', name: 'Open hand', icon: 'palm', how: 'Open your hand wide after a pinch', mouse: 'Let go of the click' },
  { id: 'smile', name: 'Smile', icon: 'smile', how: 'Smile', mouse: 'Hold the 1 key' },
  { id: 'brows', name: 'Raise your eyebrows', icon: 'brows', how: 'Raise your eyebrows', mouse: 'Hold the 3 key' },
  { id: 'mouth', name: 'Open your mouth', icon: 'mouth', how: 'Open your mouth', mouse: 'Hold the 2 key' },
  { id: 'tilt', name: 'Tilt your head', icon: 'tilt', how: 'Tilt your head to one side', mouse: 'Hold A or D' },
  { id: 'swipe', name: 'Big swipe', icon: 'swipe', how: 'Swipe your open hand sideways, fast', mouse: 'Press ← or →' },
  { id: 'circle', name: 'Draw a circle', icon: 'circle', how: 'Point one finger, wait for the ring, draw a circle', mouse: 'Hold Shift and draw a circle' },
  { id: 'triangle', name: 'Draw a triangle', icon: 'triangle', how: 'Point one finger, wait for the ring, draw a triangle', mouse: 'Hold Shift and draw a triangle' },
  { id: 'spiral', name: 'Draw a spiral', icon: 'spiral', how: 'Point one finger, wait for the ring, draw a spiral', mouse: 'Hold Shift and draw a spiral' },
  { id: 'gravity', name: 'Fist', icon: 'fist', how: 'Make a fist and hold it', mouse: 'Hold the F key' },
  { id: 'freeze', name: 'Peace sign', icon: 'peace', how: 'Show a peace sign (two fingers)', mouse: 'Press P' },
  { id: 'thumbs', name: 'Thumbs up', icon: 'thumbsUp', how: 'Give a thumbs up', mouse: 'Press T' },
  { id: 'barrier', name: 'Two palms', icon: 'twoPalms', how: 'Hold both palms up, apart', mouse: 'Hold the B key' },
  { id: 'wink', name: 'Wink', icon: 'winkL', how: 'Wink one eye', mouse: 'Press Z or X' },
  { id: 'doubleBlink', name: 'Blink twice', icon: 'doubleBlink', how: 'Blink twice, quickly', mouse: 'Press Space twice' },
  { id: 'puff', name: 'Puffed cheeks', icon: 'puff', how: 'Puff your cheeks (or open wide), then let go', mouse: 'Hold O, then release' },
  { id: 'nod', name: 'Nod', icon: 'nod', how: 'Nod your head', mouse: 'Press Y' },
  { id: 'shake', name: 'Shake your head', icon: 'shake', how: 'Shake your head', mouse: 'Press N' },
];

const found = () => app.store.data.discovered;

export function isFound(id) { return found().includes(id); }
export function foundCount() { return found().length; }

/** Mark a magic discovered; celebrates the first time. */
export function discover(id) {
  if (isFound(id) || !MAGICS.some((m) => m.id === id)) return;
  found().push(id);
  app.store.save();
  if (app.mode !== 'camera' || ['intro', 'initiation'].includes(app.scenes.name) || app.scenes.trans) return; // the start click and tutorial stay calm
  const m = MAGICS.find((x) => x.id === id);
  const sc = app.scenes.current;
  // Home and live play get a quiet toast (a big card would cover the game); elsewhere the full moment.
  if (app.scenes.name === 'hub' || (sc?.isGame && sc.state === 'play')) {
    app.hud.toast(`New magic: ${m.name} · ${found().length} of ${MAGICS.length} in your Spellbook`, '✦', 2600);
    app.audio.chime(1318, { vel: 0.25, bright: 1, dur: 1.2 });
    return;
  }
  app.hud.celebrate(m, found().length, MAGICS.length);
}

/** Next suggestion for the coach. */
export function nextMagic() {
  return MAGICS.find((m) => !isFound(m.id)) || null;
}

/** How to perform a magic in the current input mode. */
export function howTo(m) { return app.mode === 'camera' ? m.how : m.mouse; }
