// ---------------------------------------------------------------------------
// COMET KEEPER DUO · two-player co-op
// Comet Keeper for two people side by side: the camera tracks four hands and
// two faces. Every palm in view is a glove, dark meteors aim at either
// player's head, and the team shares five lights. Golden comets need two
// palms on the ring, from either player.
// One player (or the mouse) can still play: it simply plays like Keeper.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { KeeperGame } from './keeper.js';
import { GAMES } from './catalog.js';
import { pick, dist } from '../core/util.js';

export class KeeperDuoGame extends KeeperGame {
  constructor() {
    super();
    this.id = 'keeperduo'; this.title = 'Comet Keeper Duo';
    this.meta = GAMES.keeperduo;
    this.trackNeeds = 'any';
  }

  /** Two players: four hands and two faces. Vision reads this every frame. */
  get needs() { return { players: 2 }; }

  playCoach() {
    return app.mode === 'camera'
      ? { icon: 'twoPalms', html: '<b>Two players:</b> every palm blocks comets<small>Dark meteors aim at either of you. You share the hearts</small>' }
      : { icon: 'pinch', html: 'Put the <b>pointer on the ring</b> as the comet lands<small>With a camera, two players can guard together</small>' };
  }

  /** Every head in view; dark meteors pick one of them. */
  heads() {
    const hs = app.mode === 'camera' ? app.input.heads : [];
    return hs.length ? hs.map((h) => ({ x: h.x, y: h.y, r: Math.max(60, h.width * 0.75) })) : [super.head()];
  }
  head() { return pick(this.heads()); }
  headNear(x, y) { return this.heads().reduce((a, b) => (dist(a.x, a.y, x, y) <= dist(b.x, b.y, x, y) ? a : b)); }
  headMarkers() { return this.heads(); }

  /** Every palm in view is a glove (plus the mouse when no camera hand is present). */
  gloves() {
    if (app.mode !== 'camera') return super.gloves(); // mouse, or one glove per finger
    const inp = app.input, out = inp.palms.slice();
    if (inp.mouseHand.present && !out.length) out.push({ x: inp.mouseHand.x, y: inp.mouseHand.y });
    return out;
  }

  status() {
    if (app.mode !== 'camera') return super.status();
    return app.input.heads.length >= 2 ? `Two players  ·  ${super.status()}` : 'Waiting for player two';
  }
  resultTitle() { return `${super.status()} together`; }
}
