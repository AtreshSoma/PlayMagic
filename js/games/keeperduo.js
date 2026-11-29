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
import { glowText } from '../ui/draw.js';
import { HUD_SUB_Y } from './base.js';
import { GAMES } from './catalog.js';
import { pick, dist } from '../core/util.js';

export class KeeperDuoGame extends KeeperGame {
  constructor() {
    super();
    this.id = 'keeperduo'; this.title = 'Comet Keeper Duo';
    this.meta = GAMES.keeperduo;
    this.trackNeeds = 'any';
  }

  enter() { super.enter(); app.vision?.setPlayers(2); }
  exit() { super.exit(); app.vision?.setPlayers(1); }

  playCoach() {
    return app.mode === 'camera'
      ? { icon: 'twoPalms', html: '<b>Two players:</b> every palm blocks comets<small>Dark meteors aim at either of you · you share the lights</small>' }
      : { icon: 'pinch', html: 'Duo needs the camera and two players<small>With the mouse it plays like Comet Keeper</small>' };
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
    const inp = app.input, out = app.mode === 'camera' ? inp.palms.slice() : [];
    if (inp.mouseHand.present && (app.mode !== 'camera' || !out.length)) out.push({ x: inp.mouseHand.x, y: inp.mouseHand.y });
    return out;
  }

  drawFront(ctx) {
    if (this.state === 'play' && app.mode === 'camera') {
      const n = app.input.heads.length;
      glowText(ctx, n >= 2 ? '2 PLAYERS' : 'WAITING FOR PLAYER 2', app.W / 2, HUD_SUB_Y, { size: 11, font: 'Inter', weight: 700, spacing: 3, color: n >= 2 ? this.accent : 'rgba(255,255,255,0.5)', blur: 0 });
    }
    super.drawFront(ctx);
  }
}
