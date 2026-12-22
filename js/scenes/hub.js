// ---------------------------------------------------------------------------
// Home. An ordinary, accessible web page (real buttons, headings, scrolling)
// that hands can drive too:
//   bar       brand · themes · sound · camera · trophies · help · settings
//   gallery   featured games, one big picture at a time. Drag it with a mouse,
//             a finger or a pinch and it follows 1:1; let go and it carries
//             your speed to the nearest slide (spring, rubber-banded ends).
//             ← → or an open-hand swipe also move it.
//   daily     one game a day with a star to win, and how many days in a row
//   games     filter chips and an illustrated tile per game
//   Wonderland, privacy note, credit
//
// Starting a game: click, tap or pinch its tile. With the camera you can also
// rest your hand on the tile's play button and a ring fills (DWELL s); the
// rest of the tile never fills, so looking around cannot start a game.
// Pinch-and-drag scrolls the page and glides on when you let go.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { CATALOG, GAMES, GROUPS, label, medalFor } from '../games/catalog.js';
import { paintCover, coverBg, coverPlace } from '../ui/keyart.js';
import { today, liveStreak } from '../core/daily.js';
import { SVG, themeSwitch, syncThemes } from '../ui/chrome.js';
import { starRow } from '../ui/hall.js';
import { clamp, fmt } from '../core/util.js';

const DWELL = 1.1, AUTO = 7;
const FEATURED = { default: ['kingdom', 'drums', 'delivery', 'archer', 'puppets', 'rally'], xmas: ['delivery', 'drums', 'pegs', 'archer', 'kingdom', 'puppets'] };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** Where a flick comes to rest (UIScrollView's deceleration curve). */
const FLICK = 380; // px/s: faster than this turns the page however short the drag
const project = (v, rate = 0.994) => (v / 1000) * rate / (1 - rate);
const rubber = (over, dim) => (over * dim * 0.55) / (dim + 0.55 * Math.abs(over));

export class HubScene {
  constructor() {
    this.allow = { swipe: false, runes: false, chimes: false, magnet: false, snapshot: false, faceMagic: false, overlays: true, scatter: false, gravity: false, puff: false, barrier: false, tilt: false };
    this.needsHand = true; this.solid = true; // the page is opaque: nothing behind it needs drawing
    this.filter = 'all'; this.built = false; this.slide = 0; this.gx = 0; this.gv = 0; this.autoT = 0;
  }

  // ------------------------------------------------------------------ DOM
  build() {
    this.built = true;
    const el = this.el = document.getElementById('home');
    const icon = (k, name, extra = '') => `<button type="button" class="ico" data-act="${k}" aria-label="${name}" title="${name}" ${extra}>${SVG[k === 'camera' ? 'cam' : k]}<span>${name}</span></button>`;
    el.innerHTML = `
      <header class="bar"><div class="bar-in"><div class="brand">${SVG.mark}<b>PlayMagic</b></div>${themeSwitch()}
        <nav aria-label="Main">${icon('sound', 'Sound', 'aria-pressed="true"')}${icon('camera', 'Camera', 'aria-pressed="false"')}${icon('trophy', 'Trophies')}${icon('help', 'How to play')}${icon('gear', 'Settings')}</nav></div><div class="lights" aria-hidden="true">${'<i></i>'.repeat(28)}</div></header>
      <div class="page">
        <div class="hello"><h1></h1><p></p></div>
        <section class="gallery" aria-roledescription="carousel" aria-label="Featured games"><div class="track"></div>
          <div class="gal-ctl"><button type="button" class="round" data-act="prev" aria-label="Previous">${SVG.left}</button><div class="dots" aria-hidden="true"></div><button type="button" class="round" data-act="next" aria-label="Next">${SVG.right}</button></div></section>
        <button type="button" class="daily" data-act="daily"><span class="daily-art"><canvas aria-hidden="true"></canvas></span><span class="daily-txt"><small>Today’s star</small><strong></strong><span class="daily-say"></span></span><span class="daily-days" aria-hidden="true"></span><span class="btn primary">Play</span></button>
        <section aria-labelledby="all-h"><div class="sec-head"><h2 id="all-h">All the games</h2><div class="chips" role="toolbar" aria-label="Filter games">${GROUPS.map((g) => `<button type="button" class="chip" data-act="filter" data-v="${g.id}">${g.label}</button>`).join('')}</div></div>
          <div class="tiles">${CATALOG.map((g) => `<button type="button" class="tile" data-act="play" data-v="${g.id}"><span class="art"><canvas aria-hidden="true"></canvas>${g.tag ? `<em>${g.tag}</em>` : ''}<i class="go" aria-hidden="true">${SVG.play}<b></b></i></span><span class="cap"><strong></strong><span class="blurb"></span><span class="meta"><span>${SVG.hand}${g.needs}</span><span class="best"></span></span></span></button>`).join('')}</div></section>
        <button type="button" class="kids-banner" data-act="kids"><canvas aria-hidden="true"></canvas><span><strong>Wonderland</strong><span>Eight gentle worlds for the little ones. No reading, no losing.</span><span class="btn white">Open Wonderland</span></span></button>
        <section class="promise"><div>${SVG.cam}<h3>Private by design</h3><p>The camera picture is read on this device and thrown away. It is never recorded or sent.</p></div><div>${SVG.hand}<h3>No camera? No problem</h3><p>Every game also works with a mouse, a keyboard or a finger.</p></div><div>${SVG.again}<h3>Made for short turns</h3><p>Most rounds take a minute or two, and you can pause any time.</p></div></section>
        <footer><span>Created by</span> <span class="sig">Atresh Somayajula</span></footer>
      </div>`;
    const q = (s) => el.querySelector(s);
    this.gal = q('.gallery'); this.track = q('.track'); this.dots = q('.dots'); this.camBtn = q('[data-act="camera"]'); this.sndBtn = q('[data-act="sound"]');
    this.dailyCv = { cv: q('.daily canvas'), id: '', small: true };
    this.tiles = [...el.querySelectorAll('.tile')].map((b) => ({ el: b, g: GAMES[b.dataset.v], cv: b.querySelector('canvas'), go: b.querySelector('.go') }));
    // Keyboard and assistive tech use clicks; pointer and hand presses arrive through the gesture UI (see update).
    el.addEventListener('click', (e) => { const b = e.detail === 0 && e.target.closest('[data-act]'); if (b) this.act(b); });
    el.addEventListener('dragstart', (e) => e.preventDefault());
    el.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); }); // no focus ring on mouse press
    el.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('keydown', (e) => { if (app.scenes.name !== 'hub' || app.overlays.active || e.defaultPrevented && !['ArrowDown', 'ArrowUp', 'Space'].includes(e.code)) return; const d = { ArrowDown: 140, ArrowUp: -140, PageDown: 600, PageUp: -600, Space: 600 }[e.code]; if (d && !e.target.closest?.('button')) this.el.scrollBy({ top: d, behavior: calm.matches ? 'auto' : 'smooth' }); });
    const dirty = () => { this.dirty = true; };
    el.addEventListener('scroll', () => { dirty(); this.mark(q('.bar'), 'lift', el.scrollTop > 8); }, { passive: true });
    window.addEventListener('resize', () => { dirty(); this.painted = ''; });
    new ResizeObserver(dirty).observe(q('.page'));
  }

  mark(el, c, on) { if (el.classList.contains(c) !== on) el.classList.toggle(c, on); }

  buildGallery() {
    this.feat = FEATURED[app.themeKey] || FEATURED.default;
    this.track.innerHTML = this.feat.map((id, i) => { const L = label(GAMES[id], app.themeKey); return `<div class="slide" aria-roledescription="slide" aria-label="${i + 1} of ${this.feat.length}"><canvas aria-hidden="true"></canvas><div class="slide-cap"><h2>${L.name}</h2><p>${L.blurb}</p><button type="button" class="btn big white" data-act="play" data-v="${id}">${SVG.play}Play<i class="ring" aria-hidden="true"></i></button></div></div>`; }).join('');
    this.dots.innerHTML = this.feat.map(() => '<i></i>').join('');
    this.slides = [...this.track.children].map((el, i) => ({ el, id: this.feat[i], cv: el.querySelector('canvas'), btn: el.querySelector('button') }));
    this.slide = 0; this.gx = 0; this.gv = 0; this.setSlide(0);
  }

  /** Text and pictures that depend on the theme, sizes or scores. */
  refresh() {
    const xm = app.themeKey === 'xmas', best = app.store.data.best;
    const h = this.el.querySelector('.hello'); h.children[0].textContent = xm ? 'Merry Christmas! Ready to play?' : 'What shall we play?';
    h.children[1].textContent = app.mode === 'camera' ? 'Point at a game and pinch to start it. Pinch and drag to look around.' : 'Pick a game to begin. Turn the camera on to play by moving.';
    for (const t of this.tiles) { const L = label(t.g, app.themeKey), b = best[t.g.id] || 0; t.el.querySelector('strong').textContent = L.name; t.el.querySelector('.blurb').textContent = L.blurb; t.el.querySelector('.best').innerHTML = t.g.scored ? (b ? `${starRow(medalFor(t.g.id, b))}${fmt(b)}` : '') : 'Free play'; }
    this.renderDaily(); this.syncUi();
  }
  /** Today's game, what to score, and the days in a row so far. */
  renderDaily() {
    const c = today(), d = app.store.data.daily, done = d.day === c.day && d.done, n = liveStreak(d, c.day), q = (s) => this.el.querySelector(s);
    if (this.dailyCv.id !== c.game) { this.dailyCv.id = c.game; if (this.queue) this.queue.push(this.dailyCv); }
    q('.daily strong').textContent = label(GAMES[c.game], app.themeKey).name;
    q('.daily-say').textContent = done ? 'You won today’s star. Come back tomorrow for a new one!' : `Score ${fmt(c.target)} to win today’s star.`;
    q('.daily-days').innerHTML = `<b>${n}</b>${n === 1 ? 'day' : 'days'} in a row`; q('.daily-days').hidden = !n;
    this.mark(q('.daily'), 'done', done); q('.daily .btn').textContent = done ? 'Play again' : 'Play';
  }
  syncUi() {
    if (!this.built) return;
    const cam = app.mode === 'camera', snd = !app.audio.muted; syncThemes(this.el);
    this.camBtn.setAttribute('aria-pressed', String(cam)); this.camBtn.title = cam ? 'Camera on' : 'Camera off'; this.sndBtn.setAttribute('aria-pressed', String(snd)); this.sndBtn.innerHTML = `${SVG[snd ? 'sound' : 'mute']}<span>Sound</span>`; this.shownMode = app.mode;
  }
  syncTheme() { if (!this.built) return; this.painted = ''; this.buildGallery(); this.refresh(); this.dirty = true; }

  // ------------------------------------------------------------------ state
  prepare() { if (!this.built) { this.build(); this.buildGallery(); } }
  enter() {
    this.prepare(); app.daily = null; // coming Home ends a daily run
    this.t = 0; app.zoom = 1; app.hud.hint(''); this.el.inert = false;
    this.applyFilter(this.filter); this.refresh(); this.dirty = true;
    this.dwellEl = null; this.dwellT = 0; this.lock = true; this.fling = 0; this.drag0 = null; this.autoT = 0;
    if (this.kbd && this.last) requestAnimationFrame(() => this.last.focus({ preventScroll: true }));
  }
  exit() { if (!this.built) return; this.kbd = this.el.contains(document.activeElement) && document.activeElement !== document.body; if (this.kbd) { this.last = document.activeElement; this.last.blur(); } this.el.inert = true; this.dwell(null, 0); }
  coach() { return null; }

  applyFilter(id) { this.filter = id; this.el.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === id))); for (const t of this.tiles) t.el.hidden = !(id === 'all' || t.g.group === id); this.dirty = true; }

  start(id, el) {
    if (!GAMES[id] || app.scenes.trans) return;
    app.store.data.lastGame = id; app.store.save(); app.audio.select();
    const r = (el || this.gal).getBoundingClientRect(); app.actions.startGame(id, r.left + r.width / 2, r.top + r.height / 2);
  }

  act(b) {
    const k = b.dataset.act, v = b.dataset.v, A = app.actions;
    if (k === 'play') return this.start(v, b);
    if (k === 'daily') { app.daily = today(); return this.start(app.daily.game, b); }
    app.audio.click();
    if (k === 'theme') A.setTheme(v);
    else if (k === 'filter') this.applyFilter(v);
    else if (k === 'prev' || k === 'next') this.setSlide(this.slide + (k === 'next' ? 1 : -1), true);
    else if (k === 'sound') A.toggleMute();
    else if (k === 'camera') A.toggleCamera();
    else if (k === 'trophy') A.toggleHall();
    else if (k === 'help') A.toggleHelp();
    else if (k === 'gear') A.toggleSettings();
    else if (k === 'kids') A.enterKidsRealm();
  }

  /** Arrow keys move between tiles by position, like a TV remote. */
  onKey(e) {
    const from = e.target.closest?.('.tile'), d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
    if (!from || !d) return;
    e.preventDefault(); const a = from.getBoundingClientRect(); let best = null, bs = Infinity;
    for (const t of this.tiles) { if (t.el === from || t.el.hidden) continue; const r = t.el.getBoundingClientRect(), dx = r.left - a.left, dy = r.top - a.top, along = dx * d[0] + dy * d[1]; if (along < 10) continue; const s = along + 3 * Math.abs(dx * d[1] + dy * d[0]); if (s < bs) { bs = s; best = t.el; } }
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); }
  }

  // ------------------------------------------------------------------ gallery
  setSlide(i, wrap = false) {
    const n = this.slides.length; this.slide = wrap ? (i + n) % n : clamp(i, 0, n - 1); this.autoT = 0;
    this.slides.forEach((s, k) => { this.mark(s.el, 'on', k === this.slide); s.el.inert = k !== this.slide; }); [...this.dots.children].forEach((d, k) => this.mark(d, 'on', k === this.slide)); this.dirty = true;
  }
  get slideW() { return this._sw || 1; }
  moveGallery(dt, drag) {
    const w = this.slideW, max = (this.slides.length - 1) * w;
    if (drag) {
      const x = this.gal0 - drag.dx, over = x < 0 ? x : x > max ? x - max : 0; const nx = over ? x - over + rubber(over, w) : x;
      this.gv += ((nx - this.gx) / Math.max(dt, 0.004) - this.gv) * 0.35; this.gx = nx; this.autoT = 0;
    } else {
      const to = this.slide * w;
      if (calm.matches) { this.gx = to; this.gv = 0; } else { const k = 210, c = 2 * Math.sqrt(k) * 0.92; for (let i = 0; i < 4; i++) { const h = dt / 4; this.gv += (-(this.gx - to) * k - this.gv * c) * h; this.gx += this.gv * h; } if (Math.abs(this.gx - to) < 0.2 && Math.abs(this.gv) < 4) { this.gx = to; this.gv = 0; } }
    }
    if (this.gx !== this.drawnGx) { this.drawnGx = this.gx; this.track.style.transform = `translate3d(${-this.gx.toFixed(2)}px,0,0)`; this.slides.forEach((s, i) => { s.cv.style.transform = `translate3d(${((this.gx - i * w) * 0.14).toFixed(2)}px,0,0)`; }); }
  }

  // ------------------------------------------------------------------ painting
  size(cv) { const w = cv.clientWidth, h = cv.clientHeight; return w && h ? [w, h, Math.min(app.dpr || 1, 2)] : null; }
  /** Covers are painted a few per frame after a theme or size change, then only the live ones redraw. */
  paint() {
    const key = `${app.themeKey}|${app.W}|${app.dpr}`;
    if (key !== this.painted) { this.painted = key; this.sorted = false; this.queue = [...this.slides, this.dailyCv, ...this.tiles, { cv: this.el.querySelector('.kids-banner canvas'), id: 'wonderland' }]; this.dirty = true; }
    const vis = (o) => { const r = o.cv.getBoundingClientRect(); return r.bottom > -200 && r.top < app.H + 200; };
    if (this.queue.length) { if (this.dirty || !this.sorted) { this.sorted = true; const near = new Map(this.queue.map((o) => [o, vis(o)])); this.queue.sort((a, b) => near.get(b) - near.get(a)); } const t0 = performance.now(); while (this.queue.length && performance.now() - t0 < 6) { const o = this.queue.shift(), s = this.size(o.cv); if (!s) { if (o.g && o.el.hidden) { (this.later ||= []).push(o); } continue; } o.s = s; o.bg = coverBg(s[0], s[1], s[2], coverPlace(o.id || o.g.id)); this.cover(o, o.t0 = 1.2); } }
    if (this.later?.length) { const show = this.later.filter((o) => !o.el.hidden); if (show.length) { this.later = this.later.filter((o) => o.el.hidden); this.queue.push(...show); } }
    if (calm.matches) return;
    const live = this.slides[this.slide]; if (live.bg && vis(live)) this.cover(live, app.t);
    for (const t of this.tiles) if (t.bg && t.hot) this.cover(t, t.t0 += app.dt);
  }
  cover(o, t) {
    const [w, h, d] = o.s, c = o.cv, W = Math.round(w * d), H = Math.round(h * d);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
    if (o.id && o.id !== 'wonderland' && !o.small) { // big slides: the hero sits right of the words
      g.drawImage(o.bg, 0, 0, w, h); const wide = w > 760, vw = wide ? w * 0.62 : w, vh = wide ? h * 0.92 : h * 0.68; g.save(); g.translate(w - vw, wide ? h * 0.07 : h * 0.02); paintCover(g, vw, vh, o.id, t, EMPTY); g.restore();
    } else paintCover(g, w, h, o.id || o.g.id, t, o.bg);
  }

  // ------------------------------------------------------------------ frame
  dwell(el, p) { if (this.dwellEl && this.dwellEl !== el) this.dwellEl.style.setProperty('--dwell', 0); this.dwellEl = el; el?.style.setProperty('--dwell', p.toFixed(3)); }
  measure() { this.dirty = false; this._sw = this.gal.clientWidth; this.btns = [...this.el.querySelectorAll('[data-act]')].filter((b) => !b.hidden && !b.closest('#home [inert]')).map((el) => ({ el, r: el.getBoundingClientRect(), bar: !!el.closest('.bar'), go: el.querySelector('.go')?.getBoundingClientRect() })); this.barH = this.el.querySelector('.bar').getBoundingClientRect().bottom; this.galR = this.gal.getBoundingClientRect(); }

  update(dt) {
    if (!this.built) return;
    this.t += dt; this.el.inert = !!app.overlays.active || !!app.scenes.trans; if (this.shownMode !== app.mode) this.refresh();
    if (app.overlays.active) { this.moveGallery(dt, null); return; }
    this.paint(); if (this.dirty) this.measure();
    if (app.scenes.trans) { this.moveGallery(dt, null); return; }
    const ui = app.ui, inp = app.input, hand = inp.cursor.source === 'hand', d = ui.drag, touch = inp.fb.pointerType === 'touch' && !hand;

    for (const e of inp.events) if (e.type === 'swipe' && (e.dir === 'left' || e.dir === 'right') && !(e.key && document.activeElement?.closest?.('.tile'))) this.setSlide(this.slide + ((e.dir === 'right') === !!e.key ? 1 : -1), true);

    // one drag, one axis: sideways on the gallery slides it, anything else scrolls the page
    if (d) {
      if (!this.drag0) { const s = d.start, G = this.galR, side = Math.abs(d.dx) > Math.abs(d.dy) && s.y0 > G.top && s.y0 < G.bottom; this.drag0 = side ? 'gallery' : 'page'; this.gal0 = this.gx + d.dx; this.top0 = this.el.scrollTop + d.dy; this.lastTop = this.el.scrollTop; this.fling = 0; }
      if (this.drag0 === 'gallery') { this.moveGallery(dt, d); this.dirty = true; return; }
      if (!touch) { this.el.scrollTop = this.top0 - d.dy; const v = (this.el.scrollTop - this.lastTop) / Math.max(dt, 0.004); this.fling += (v - this.fling) * 0.35; this.lastTop = this.el.scrollTop; }
      this.moveGallery(dt, null); this.dwell(null, 0); return;
    }
    if (this.drag0) { if (this.drag0 === 'gallery') { const w = this.slideW, off = this.gx - this.slide * w, flick = Math.abs(this.gv) > FLICK && Math.sign(this.gv) === Math.sign(off); this.setSlide(this.slide + (flick || Math.abs(off + project(this.gv)) > w / 2 ? Math.sign(off) : 0)); } else if (calm.matches || touch) this.fling = 0; this.drag0 = null; }
    if (Math.abs(this.fling) > 12) { this.el.scrollTop += this.fling * dt; this.fling *= Math.exp(-dt * 3.2); } else this.fling = 0;

    const overGal = inp.cursor.active && inp.cursor.y > this.galR.top && inp.cursor.y < this.galR.bottom;
    if (!calm.matches && !overGal && !this.gal.contains(document.activeElement)) { this.autoT += dt; if (this.autoT > AUTO) this.setSlide(this.slide + 1, true); }
    this.moveGallery(dt, null); if (this.gv) this.dirty = true;

    let rest = null;
    for (const b of this.btns) {
      const r = b.r; if (r.bottom < (b.bar ? 0 : this.barH) || r.top > app.H || !r.width) { this.hot(b.el, false); continue; }
      const st = ui.target('home-' + b.el.dataset.act + (b.el.dataset.v || '') + (b.el.classList.contains('tile') ? '' : 'b'), (r.left + r.right) / 2, (r.top + r.bottom) / 2, Math.min(r.width, r.height) / 2, { rect: r, release: true, gaze: false });
      this.hot(b.el, st.hover > 0.5);
      if (st.handHover && b.el.dataset.act === 'play') { const q = b.go || r, c = inp.cursor; if (c.x > q.left - 16 && c.x < q.right + 16 && c.y > q.top - 16 && c.y < q.bottom + 16) rest = b.el; }
      if (st.selected) { this.fling = 0; this.act(b.el); return; }
    }
    // resting-hand ring, for camera hands only; whatever is under the hand on arrival stays locked until it moves off
    if (!hand || inp.allHands().some((h) => h.pinch)) rest = null;
    if (this.lock) { if (!rest && this.t > 0.6) this.lock = false; rest = null; }
    if (rest !== this.dwellEl) { this.dwell(rest, 0); this.dwellT = 0; }
    if (rest) { this.dwellT += dt; this.dwell(rest, Math.min(1, this.dwellT / DWELL)); if (this.dwellT >= DWELL) { this.dwell(null, 0); this.lock = true; this.start(rest.dataset.v, rest); } }
  }
  hot(el, on) { this.mark(el, 'hover', on); if (el.classList.contains('tile')) { const t = this.tiles.find((x) => x.el === el); t.hot = on; } }
}
const EMPTY = document.createElement('canvas'); EMPTY.width = EMPTY.height = 1;
