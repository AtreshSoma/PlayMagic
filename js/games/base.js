// ---------------------------------------------------------------------------
// Shared game scaffolding.
//   intro    a short card of the moves: animated gesture pictures, a few words
//            each (plus keycaps for keyboard players) and a countdown ring.
//            Pinch, click, thumbs up, nod, blink or Enter starts at once.
//   play     score / combo / lives / time HUD (kept to the top edge)
//   results  glass panel with Play again / Home orbs. Thumbs up (or Enter) plays
//            again; a head shake goes back Home. Scores earn bronze, silver and
//            gold stars (goals in games/catalog.js).
// Home and Pause sit top-left during play (ui/back.js).
//
// Subclasses set: duration (Infinity = sandbox), maxLives (0 = none),
// cues [{ cue, key }], allow flags, and override reset / play / draw*.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { GAMES, MEDALS, medalFor, label } from './catalog.js';
import { drawOrb, glassPanel, glowText, drawCredit } from '../ui/draw.js';
import { star } from '../fx/world.js';
import { drawCue, drawKey, CUE_FOR_ICON } from '../ui/signifiers.js';
import { touching } from '../ui/hud.js';
import { TAU, clamp, fmt, approach, easeOutBack } from '../core/util.js';

export const ONBOARD_SECONDS = 4;
/** Top of the in-game HUD, just below the gesture status pill. */
export const HUD_Y = 30;
/** Baseline for a game's own small status line under the score. */
export const HUD_SUB_Y = HUD_Y + 52;
// What the hint line says when a child plays with a finger.
const TOUCH = {
  kingdom: ['swipe', 'Hold an arrow to <b>run</b>, tap to <b>jump</b><small>Jump again in the air for a double jump</small>'],
  delivery: ['swipe', '<b>Slide a finger</b> up and down to fly<small>Each new tap drops a present</small>'],
  pegs: ['pinch', '<b>Touch, pull back, let go</b><small>Pop every golden peg</small>'],
  slice: ['swipe', '<b>Swipe a finger</b> through the fruit<small>Keep away from the dark bombs</small>'],
  rails: ['swipe', '<b>Swipe</b> left or right to switch lines<small>Swipe up to jump, down to slide</small>'],
  rally: ['swipe', 'Hold an arrow to <b>steer</b><small>The kart drives itself. The spark button uses your item</small>'],
  runner: ['swipe', '<b>Touch a side</b> to move there<small>Every tap also jumps</small>'],
  beat: ['pinch', '<b>Tap each pad</b> as its ring closes'],
  keeper: ['pinch', '<b>Touch the ring</b> as the comet lands<small>Use the arrows to dodge dark meteors</small>'],
  starcatcher: ['pinch', '<b>Tap a side</b> to catch its star<small>Tap the middle for your shield</small>'],
  lightmirror: ['pinch', '<b>Drag the mirror</b>. It turns to the crystal by itself<small>Lift your finger to leave it there</small>'],
  gate: ['pinch', '<b>Tap the matching picture</b> below'],
  weaver: ['pinch', '<b>Tap</b> the stars, <b>sweep</b> the dark shards away'],
  orchestra: ['pinch', 'Slide on the <b>left</b> for chords, on the <b>right</b> for melody'],
  sculptor: ['pinch', '<b>Drag and let go</b> to launch a planet'],
};
const START_EVENTS = new Set(['thumbsUp', 'nod', 'blink']);

export class GameBase {
  constructor(id, title) {
    this.id = id; this.title = title; this.isGame = true;
    this.meta = GAMES[id] || { accent: '#ffffff', scored: true };
    this.allow = { swipe: false, runes: true, faceMagic: true, chimes: false, overlays: true };
    this.duration = 60; this.maxLives = 3;
    this.rules = [];          // legacy: [icon, camera text, mouse text]
    this.cues = null;         // [{ cue: signifier kind, key: keycap label }]
    this.credit = this.meta.credit || null; // optional creator signature, small script in the results corner
    this.needsHand = true;
  }

  get accent() { return this.meta.accent || app.theme.accent; }

  enter() {
    this.state = 'intro'; this.stateT = 0;
    this.score = 0; this.combo = 0; this.bestCombo = 0;
    this.lives = this.maxLives; this.time = this.duration; this.result = null;
    this.reset();
    app.hud.hint('');
    app.bloom = 0;
  }
  exit() { app.bloom = 0; }
  reset() {}
  play() {}
  isOver() { return false; }

  get mult() { return 1 + Math.floor(this.combo / 5); }

  /** One short line under the play field (overridden per game). */
  playCoach() { return null; }
  coach() {
    if (this.state === 'intro') return null; // onboarding is visual-only
    if (this.state === 'results') return app.mode === 'camera' ? { icon: 'thumbsUp', html: '<b>Thumbs up</b> to play again<small>Shake your head to go Home</small>' } : null;
    const tip = touching() && TOUCH[this.id];
    return tip ? { icon: tip[0], html: tip[1] } : this.playCoach();
  }

  hit() {
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    if (this.combo % 5 === 0) {
      if (!this.quietCombo) app.fx.text(app.W / 2, app.H * 0.22, `${this.combo} in a row!  ×${this.mult}`, { color: this.accent, size: 34, dur: 1.4 });
      app.fx.flash(this.accent, 0.18);
      app.world.ripple(app.W / 2, app.H / 2);
    }
  }
  breakCombo() {
    if (this.combo >= 5) app.fx.text(app.W / 2, app.H * 0.22, 'Start a new streak!', { color: '#ffffff', size: 24 });
    this.combo = 0;
  }
  loseLife(x, y) {
    this.lives--;
    this.breakCombo();
    app.fx.flash('#ff5d73', 0.25);
    app.fx.shake = 1;
    app.audio.miss();
    if (x !== undefined) app.fx.text(x, y, 'Oops!', { color: '#ffffff', size: 24 });
  }

  update(dt) {
    const ui = app.ui, inp = app.input;
    if (app.overlays.active) return; // paused
    this.stateT += dt;
    if (this.state === 'intro') {
      const start = this.stateT > 0.5 && inp.events.some((e) => (e.type === 'pinchStart' && e.primary) || START_EVENTS.has(e.type) || (e.type === 'cmd' && e.name === 'confirm'));
      if (this.stateT > ONBOARD_SECONDS || start) { this.state = 'play'; this.stateT = 0; app.audio.select(); this.onStart?.(); }
      return;
    }
    if (this.state === 'play') {
      if (Number.isFinite(this.duration)) this.time -= dt;
      this.play(dt);
      app.bloom = approach(app.bloom, Math.min(1, this.combo / 20), dt, 0.5);
      if (this.time <= 0 || (this.maxLives > 0 && this.lives <= 0) || this.isOver()) this.finish();
      return;
    }
    if (this.state === 'results') {
      const W = app.W, H = app.H, y = H / 2 + 96;
      this.againSt = ui.target(this.id + '-again', W / 2 - 92, y, 38, { dwell: 0.7, tip: 'play again' });
      this.homeSt = ui.target(this.id + '-home', W / 2 + 92, y, 38, { dwell: 0.7, tip: 'go back' });
      // Only deliberate signals act here. Swipes and nods happen naturally as a round ends
      // (Comet Slice, Neon Rails), so they no longer replay or leave by accident.
      if (this.stateT > 1.2) {
        const yes = inp.has('thumbsUp') || inp.cmd('confirm');
        const no = inp.has('shake');
        if (this.againSt.selected || yes) { app.audio.select(); this.enter(); }
        else if (this.homeSt.selected || no) app.actions.goHub();
      }
    }
  }

  finish() {
    this.state = 'results'; this.stateT = 0;
    const r = app.store.recordScore(this.id, this.score, { combo: this.bestCombo });
    const medal = medalFor(this.id, this.score), goal = (this.meta.goals || [])[medal];
    this.result = { ...r, medal, next: goal ? `${fmt(goal)} for ${MEDALS[medal + 1].toLowerCase()}` : 'Gold! The top star' };
    if (r.isBest && this.score > 0) { app.audio.victory(); app.fx.flash(this.accent, 0.4); }
    else app.audio.select();
    app.bloom = 0;
  }

  drawFront(ctx) {
    if (this.state === 'play') this.drawHud(ctx);
    if (this.state === 'intro') this.drawIntro(ctx);
    if (this.state === 'results') this.drawResults(ctx);
  }

  /** Top HUD: score in the middle with a thin time bar under it; hearts top-right. */
  drawHud(ctx) {
    const W = app.W, Y = HUD_Y;
    glowText(ctx, fmt(this.score), W / 2, Y + 8, { size: 40, weight: 900, blur: 0 });
    if (Number.isFinite(this.duration)) {
      const p = clamp(this.time / this.duration), w = Math.min(W * 0.3, 260), y = Y + 34;
      ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(10,14,50,.35)'; ctx.beginPath(); ctx.moveTo(W / 2 - w / 2, y); ctx.lineTo(W / 2 + w / 2, y); ctx.stroke();
      ctx.strokeStyle = this.time < 10 ? '#ff6b7a' : '#ffffff'; ctx.beginPath(); ctx.moveTo(W / 2 - w / 2, y); ctx.lineTo(W / 2 - w / 2 + w * p, y); ctx.stroke(); ctx.restore();
    }
    if (this.combo > 1 && !this.quietCombo) glowText(ctx, `${this.combo} in a row${this.mult > 1 ? `  ×${this.mult}` : ''}`, W / 2, HUD_SUB_Y + 24, { size: 18, weight: 800, color: '#ffe08a', blur: 0 });
    for (let i = 0; i < this.maxLives; i++) {
      const x = W - (W < 500 ? 24 + i * 25 : 34 + i * 32), y = 34, r = 11, on = i < this.lives;
      ctx.save(); ctx.translate(x, y); if (on && this.lives === 1) ctx.scale(1 + 0.1 * Math.sin(app.t * 7), 1 + 0.1 * Math.sin(app.t * 7));
      ctx.fillStyle = on ? '#ff5d73' : 'rgba(10,14,50,.35)'; ctx.strokeStyle = on ? '#ffffff' : 'rgba(255,255,255,.35)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, r); ctx.bezierCurveTo(-r * 1.9, -r * 0.3, -r * 0.9, -r * 1.5, 0, -r * 0.45); ctx.bezierCurveTo(r * 0.9, -r * 1.5, r * 1.9, -r * 0.3, 0, r); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
    }
  }

  /** One quiet line under the score. */
  subHud(ctx, text, color = '#ffffff') { glowText(ctx, text, app.W / 2, HUD_SUB_Y, { size: 16, font: 'Inter', weight: 700, color, blur: 0 }); }

  /** The cue list, deriving from legacy rules when a game has none. */
  getCues() {
    if (this.cues) return this.cues;
    return this.rules.map(([icon]) => ({ cue: CUE_FOR_ICON[icon] || icon, key: '' }));
  }

  /** The moves, as looping pictures with a few words each, and a countdown ring. */
  drawIntro(ctx) {
    const W = app.W, H = app.H, cues = this.getCues(), n = Math.max(1, cues.length), cam = app.mode === 'camera', acc = this.accent;
    const a = clamp(this.stateT * 4), s = easeOutBack(clamp(this.stateT * 3)), stack = W < 560;
    const cw = stack ? Math.min(W - 40, 360) : clamp((W - 60) / n, 150, 220), ch = stack ? 92 : cam ? 214 : 252;
    const pw = stack ? cw : cw * n + 36, ph = 84 + (stack ? ch * n : ch), x = (W - pw) / 2, y = (H - ph) / 2 - 20, moves = this.meta.moves || [];
    ctx.save();
    ctx.translate(W / 2, H / 2); ctx.scale(0.92 + 0.08 * s, 0.92 + 0.08 * s); ctx.translate(-W / 2, -H / 2);
    glassPanel(ctx, x, y, pw, ph, { alpha: a, r: 32 });
    glowText(ctx, label(this.meta, app.themeKey).name || this.title, W / 2, y + 44, { size: 30, weight: 900, alpha: a, blur: 0 });
    cues.forEach((c, i) => {
      const text = moves[i]?.[cam ? 0 : touching() && moves[i][2] ? 2 : 1] || '';
      if (stack) {
        const cy = y + 84 + ch * i + ch / 2 - 8;
        drawCue(ctx, c.cue, x + 54, cy, 24, app.t + i * 0.35, { alpha: a, accent: acc });
        glowText(ctx, text, x + 104, cy - (cam || touching() || !c.key ? 0 : 13), { size: 16, font: 'Inter', weight: 600, align: 'left', alpha: a, blur: 0 });
        if (!cam && c.key) drawKey(ctx, c.key, x + 146, cy + 15, 22, { alpha: a });
        return;
      }
      const cx = x + 18 + cw * (i + 0.5), cy = y + 146;
      drawCue(ctx, c.cue, cx, cy, 46, app.t + i * 0.35, { alpha: a, accent: acc });
      wrap(text, 20).forEach((ln, k) => glowText(ctx, ln, cx, y + 226 + k * 21, { size: 16, font: 'Inter', weight: 600, alpha: a, blur: 0 }));
      if (!cam && c.key) drawKey(ctx, c.key, cx, y + ph - 44, 26, { alpha: a });
    });
    ctx.restore();
    const p = clamp(this.stateT / ONBOARD_SECONDS), ry = y + ph + 40;
    ctx.save(); ctx.globalAlpha = a; ctx.lineCap = 'round'; ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(10,14,50,.4)'; ctx.beginPath(); ctx.arc(W / 2, ry, 18, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(W / 2, ry, 18, -Math.PI / 2, -Math.PI / 2 + p * TAU); ctx.stroke(); ctx.restore();
    glowText(ctx, String(Math.max(1, Math.ceil(ONBOARD_SECONDS - this.stateT))), W / 2, ry + 1, { size: 17, weight: 900, alpha: a, blur: 0 });
  }

  drawResults(ctx) {
    const W = app.W, H = app.H, pw = Math.min(480, W - 32), ph = 420, x = (W - pw) / 2, y = H / 2 - 216;
    const a = clamp(this.stateT * 2.5), r = this.result, acc = this.accent, by = H / 2 + 96;
    ctx.save(); ctx.fillStyle = `rgba(8, 10, 40, ${0.45 * a})`; ctx.fillRect(0, 0, W, H); ctx.restore();
    glassPanel(ctx, x, y, pw, ph, { alpha: a, r: 36 });
    glowText(ctx, this.resultTitle?.() || 'Well played!', W / 2, y + 46, { size: 24, weight: 800, alpha: a, blur: 0 });
    // three stars pop in one after another
    ['#e09a5c', '#dfe7f5', '#ffcf3d'].forEach((c, i) => {
      const k = easeOutBack(clamp((this.stateT - 0.35 - i * 0.28) * 3)), on = i < r.medal, R = i === 1 ? 40 : 33, sx = W / 2 + (i - 1) * 88, sy = y + 112 - (i === 1 ? 8 : 0);
      ctx.save(); ctx.globalAlpha = a; ctx.lineJoin = 'round'; ctx.fillStyle = 'rgba(255,255,255,.14)'; star(ctx, sx, sy, R, 0.52);
      if (on && k > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 * a; ctx.drawImage(app.particles.spriteCanvas(c), sx - R * 2, sy - R * 2, R * 4, R * 4); ctx.restore(); ctx.fillStyle = c; star(ctx, sx, sy, R * k, 0.52); }
      ctx.restore();
    });
    glowText(ctx, fmt(this.score), W / 2, y + 194, { size: 60, weight: 900, alpha: a, blur: 0 });
    const best = r.isBest && this.score > 0;
    glowText(ctx, best ? 'New personal best!' : `Your best is ${fmt(Math.max(r.prev, this.score))}`, W / 2, y + 240, { size: 17, font: 'Inter', weight: 700, alpha: a, color: best ? acc : '#ffffff', blur: 0 });
    glowText(ctx, this.resultExtra ? this.resultExtra() : r.next, W / 2, y + 264, { size: 14, font: 'Inter', weight: 500, alpha: a * 0.8, blur: 0 });
    if (this.credit) drawCredit(ctx, this.credit, x + pw - 22, y + ph - 14, { size: 17, alpha: a * 0.8, align: 'right' });
    if (this.againSt) {
      drawOrb(ctx, W / 2 - 92, by, 38, this.againSt, { icon: 'again', label: 'Play again', primary: true, alpha: a });
      drawOrb(ctx, W / 2 + 92, by, 38, this.homeSt, { icon: 'home', label: 'Home', alpha: a });
    }
  }
}

/** Break a caption into lines of about n characters. */
function wrap(text, n) { const out = ['']; for (const w of text.split(' ')) { if (out[out.length - 1] && (out[out.length - 1] + ' ' + w).length > n) out.push(w); else out[out.length - 1] = (out[out.length - 1] + ' ' + w).trim(); } return out; }
