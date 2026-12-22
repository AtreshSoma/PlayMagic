// ===========================================================================
// PlayMagic: start-up and main loop
//
// Frame order:
//   vision.tick → input.update (hands, face, mouse, gesture classifier)
//   → ui.begin → mood/audio → global feedback + gesture fx
//   → overlays → scene → particles/effects → widgets (game bar, pill, snapshot)
//   → render: world (scenery) → mirror (video) → fx canvas (everything else)
//     (skipped while Home covers them) → pointer canvas (scene change, snow, hand)
//   → snapshot capture (same task as rendering)
// ===========================================================================
import { app } from './core/app.js';
import { store } from './core/store.js';
import { THEMES, THEME_ORDER, INTENSITIES, MIRROR_MODES, seasonalTheme } from './core/themes.js';
import { rand } from './core/util.js';
import { Input } from './input/input.js';
import { Vision } from './input/vision.js';
import { Mood } from './input/mood.js';
import { AudioEngine } from './audio/audio.js';
import { Particles } from './fx/particles.js';
import { Effects } from './fx/effects.js';
import { World } from './fx/world.js';
import { Mirror } from './fx/mirror.js';
import { Feedback } from './fx/feedback.js';
import { UI } from './ui/ui.js';
import { Hud } from './ui/hud.js';
import { Reticle } from './ui/reticle.js';
import { Grimoire } from './ui/grimoire.js';
import { Settings } from './ui/settings.js';
import { Hall } from './ui/hall.js';
import { SceneManager, OverlayManager } from './scenes/manager.js';
import { IntroScene } from './scenes/intro.js';
import { InitiationScene } from './scenes/initiation.js';
import { HubScene } from './scenes/hub.js';
import { REGISTRY } from './games/registry.js';
import { GestureFx } from './fx/gesturefx.js';
import { GameBar } from './ui/back.js';
import { TouchPad } from './ui/touchpad.js';
import { Pause } from './ui/pause.js';
import { GesturePill } from './ui/pill.js';
import { Snapshots } from './ui/snapshot.js';
import { Help } from './ui/help.js';
import { QualityGovernor } from '../wonderland/js/shared/governor.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (id) => document.getElementById(id);
/** Route of the self-contained kids' portal (see wonderland/README.md). */
const KIDS_REALM_URL = 'wonderland/', RESUME = 'aetheria.resume';
const fxCanvas = $('fx');
const fx = fxCanvas.getContext('2d');
// The pointer (hand / mouse cursor, hover light, tips) sits above the HTML layer so it is never hidden behind Home or a panel.
const ptrCanvas = $('pointer');
const ptrCtx = ptrCanvas.getContext('2d');
let feedback, gestureFx, intro, hub, initiation, hall, snapshots;

function applyThemeCss() {
  document.documentElement.dataset.theme = app.themeKey;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', { day: '#f5f5f7', night: '#000000', xmas: '#0b2a22' }[app.themeKey]);
}

// ------------------------------------------------------------------ actions
const actions = {
  /** Called once from the intro's user gesture: starts audio, then the camera. */
  async awaken(useCamera) {
    app.audio.init();
    app.audio.setVolume(store.data.settings.volume);
    app.audio.setMuted(store.data.settings.muted);
    const days = store.touchStreak();
    if (!store.persistent) app.hud.toast('This window cannot save your stars (storage is blocked)', '', 4000);
    if (useCamera && await actions.startCamera((s) => intro.setStatus(s))) {
      app.hud.toast(days > 1 ? `Camera on. ${days} days in a row!` : 'Camera on. Give a wave!', '', 2600);
      actions.afterCalibration();
      return;
    }
    app.mode = 'fallback';
    actions.syncUi();
    actions.afterCalibration();
  },
  /** Opens the camera + vision models. Resolves true on success; on failure explains why and stays in mouse mode. */
  async startCamera(onStatus = () => {}) {
    if (actions.camBusy) return false;
    actions.camBusy = true;
    const vision = actions.visionCache || new Vision($('cam'));
    actions.visionCache = vision;
    vision.onLost = () => actions.cameraLost();
    try {
      await vision.start(onStatus);
      app.vision = vision; app.mode = 'camera'; app.mirror.active = true;
      return true;
    } catch (err) {
      console.warn('[PlayMagic] camera unavailable:', err);
      vision.stop();
      if (err.code !== 'cancelled') app.hud.toast(err.message || 'The camera could not start. You can still play with a mouse, keys or touch.', '', 7000);
      return false;
    } finally {
      actions.camBusy = false;
      actions.syncUi();
    }
  },
  syncUi() { hub?.syncUi(); },
  /** While the camera or the models are still loading: play with the mouse right now instead. */
  cancelCamera() { if (actions.camBusy) actions.visionCache?.abort(); },
  /** Release the camera; mouse, keys and touch carry on. */
  cameraOff() { app.vision?.stop(); app.vision = null; app.mode = 'fallback'; app.mirror.active = false; actions.syncUi(); },
  /** The camera was unplugged or taken by another app: stop politely and keep the round safe. */
  cameraLost() {
    if (app.mode !== 'camera') return;
    actions.cameraOff();
    const sc = app.scenes.current;
    if (sc?.isGame && sc.state === 'play' && !app.overlays.active) app.overlays.open('pause');
    app.hud.toast('The camera stopped. You can turn it on again, or play with mouse, keys or touch.', '', 6000);
  },
  /** Camera button: camera off → everything keeps working with mouse, keys and touch. */
  async toggleCamera() {
    if (app.mode === 'camera') {
      actions.cameraOff();
      app.hud.toast('Camera off. Mouse, keys and touch still work.', '', 2400);
    } else {
      app.hud.toast('Starting the camera…', '', 6000);
      if (await actions.startCamera((s) => app.hud.toast(s, '', 6000))) app.hud.toast('Camera on. Give a wave!', '', 2400);
    }
    actions.syncUi();
  },
  afterCalibration(then) { app.scenes.go(then || (store.data.initiated ? 'hub' : 'initiation')); },

  setTheme(key, quiet = false) {
    if (!THEMES[key]) return;
    app.themeKey = key; app.theme = THEMES[key];
    store.setting('theme', key);
    applyThemeCss();
    hub.syncTheme(); intro.syncTheme();
    app.audio.setSeason(key); app.audio.whoosh(1);
    if (quiet || app.scenes.name === 'hub' || app.overlays.active) return;
    app.hud.toast(app.theme.name);
    for (let i = 0; i < 90; i++) app.particles.spawn(rand(app.W), app.H + 10, rand(-30, 30), rand(-500, -180), rand(1, 2.2), rand(1.5, 4), app.theme.particles[i % 4], app.theme.kind, 0.2, 0.975, 1);
  },
  cycleTheme(d) { const i = THEME_ORDER.indexOf(app.themeKey); actions.setTheme(THEME_ORDER[(i + d + THEME_ORDER.length) % THEME_ORDER.length]); },
  setIntensity(i) {
    app.intensity = INTENSITIES[i].mult;
    store.setting('intensity', i);
    if (app.overlays.active !== 'settings') app.hud.toast(`Effects: ${INTENSITIES[i].label.toLowerCase()}`);
  },
  cycleMirror() {
    const i = MIRROR_MODES.findIndex((m) => m.key === app.mirror.mode), m = MIRROR_MODES[(i + 1) % MIRROR_MODES.length];
    app.mirror.setMode(m.key);
    store.setting('mirror', m.key);
    app.hud.toast(`Your picture: ${m.label.toLowerCase()}`);
    app.audio.whoosh(-1);
  },
  toggleMute() {
    app.audio.setMuted(!app.audio.muted);
    store.setting('muted', app.audio.muted);
    app.hud.toast(app.audio.muted ? 'Sound off' : 'Sound on', '', 1200);
    actions.syncUi();
  },
  toggleGrimoire() { app.overlays.toggle('grimoire'); },
  toggleHall() { app.overlays.toggle('hall'); },
  toggleSettings() { app.overlays.toggle('settings'); },
  toggleHelp() { app.overlays.toggle('help'); },
  exportCard() { if (app.overlays.active !== 'hall') app.overlays.open('hall'); hall.exportCard(); },
  goHub() { app.overlays.close(); app.scenes.go('hub'); },
  /** Opens the Wonderland Portal (kids' realm). The camera is released first so the portal can open it. */
  enterKidsRealm() {
    if (actions.leaving) return;
    actions.leaving = true;
    app.audio.whoosh(1);
    try { sessionStorage.setItem(RESUME, JSON.stringify({ camera: app.mode === 'camera', t: Date.now() })); } catch { /* storage blocked */ }
    store.flush();
    app.vision?.stop();
    setTimeout(() => { location.href = KIDS_REALM_URL; }, 350);
  },
  startGame(id, x, y) {
    app.scenes.go(id, { fromX: x, fromY: y });
  },
  back() {
    if (app.overlays.active) return app.overlays.close();
    const n = app.scenes.name;
    if (n === 'intro') return;
    if (n === 'initiation') return initiation.skipAll();
    if (app.scenes.current.isGame && app.scenes.current.state === 'play') return app.overlays.open('pause');
    if (n !== 'hub') actions.goHub();
  },
};

// ------------------------------------------------------------------ adaptive quality
// Three levels trade sharpness and particle density for frame rate. In 'auto'
// the governor watches a smoothed frame time: sustained >21 ms steps down,
// a steady stretch steps back up. If the higher level then proves too slow, the
// next try waits longer, so it never see-saws.
const QUALITY = [
  { name: 'High', dpr: 1.75, tap: 1, fx: 1 },
  { name: 'Balanced', dpr: 1.4, tap: 0.75, fx: 0.72 },
  { name: 'Battery saver', dpr: 1.1, tap: 0.55, fx: 0.5 },
];
const governor = new QualityGovernor({ steps: QUALITY.length, onChange: (level) => applyQuality(level) });
function applyQuality(level, announce = false) {
  governor.set(level);
  const q = QUALITY[level];
  app.qualityScale = q.tap; app.fxScale = q.fx; app.qualityName = q.name;
  document.body.classList.toggle('q-saver', level === QUALITY.length - 1);
  resize();
  if (announce && app.overlays?.active !== 'settings') app.hud?.toast(`Picture quality: ${q.name}`, '', 1600);
}
function govern(dtMs) {
  const mode = store.data.settings.quality || 'auto';
  if (mode !== 'auto') return;
  governor.update(dtMs);
}
app.setQuality = (mode) => {
  store.setting('quality', mode);
  applyQuality(mode === 'high' ? 0 : mode === 'saver' ? 2 : governor.level, true);
};

// ------------------------------------------------------------------ setup
function resize() {
  const oldW = app.W, oldH = app.H;
  app.W = window.innerWidth; app.H = window.innerHeight;
  // scenes with layouts stored in pixels re-fit them (Light Mirror, tutorial, Sculptor…)
  if ((oldW !== app.W || oldH !== app.H) && oldW && oldH) app.scenes?.current?.onResize?.(app.W / oldW, app.H / oldH);
  app.dpr = Math.min(window.devicePixelRatio || 1, QUALITY[governor.level].dpr);
  fxCanvas.width = Math.round(app.W * app.dpr); fxCanvas.height = Math.round(app.H * app.dpr);
  ptrCanvas.width = fxCanvas.width; ptrCanvas.height = fxCanvas.height;
  app.world.resize(app.W, app.H);
  app.mirror.resize(app.W, app.H);
}

function boot() {
  store.load();
  app.store = store;
  const s = store.data.settings;
  app.themeKey = THEMES[s.theme] ? s.theme : seasonalTheme();
  app.theme = THEMES[app.themeKey];
  app.intensity = INTENSITIES[s.intensity]?.mult ?? 1;

  app.input = new Input();
  app.ui = new UI();
  app.audio = new AudioEngine();
  app.audio.volume = s.volume; app.audio.muted = s.muted;
  app.particles = new Particles();
  app.fx = new Effects();
  app.world = new World($('world'));
  app.mirror = new Mirror($('cam'), $('mirror'));
  app.mirror.setMode(MIRROR_MODES.some((m) => m.key === s.mirror) ? s.mirror : 'ethereal');
  app.mood = new Mood();
  app.hud = new Hud();
  app.reticle = new Reticle();
  app.actions = actions;
  feedback = new Feedback();
  gestureFx = new GestureFx();
  app.bar = new GameBar();
  app.touchpad = new TouchPad();
  app.pill = new GesturePill();
  snapshots = new Snapshots();

  app.overlays = new OverlayManager();
  hall = new Hall();
  app.overlays.register('grimoire', new Grimoire());
  app.overlays.register('hall', hall);
  app.overlays.register('settings', new Settings());
  app.overlays.register('help', new Help());
  app.overlays.register('pause', new Pause());

  app.scenes = new SceneManager();
  intro = new IntroScene(); initiation = new InitiationScene(); hub = new HubScene();
  app.scenes.register('intro', intro);
  app.scenes.register('initiation', initiation);
  app.scenes.register('hub', hub);
  for (const g of REGISTRY) app.scenes.register(g.id, g.create());

  window.playmagic = app; // handy for debugging from the devtools console
  applyThemeCss();
  const qm = s.quality || 'auto';
  applyQuality(qm === 'saver' ? 2 : 0);
  window.addEventListener('resize', resize);
  watchPixelRatio();
  window.addEventListener('pagehide', () => store.flush()); // a just-earned best score is never lost
  document.addEventListener('visibilitychange', onVisibility);
  app.audio.setSeason(app.themeKey);
  app.scenes.go('intro', {}, { instant: true });
  resumeFromWonderland();
  last = performance.now();
  requestAnimationFrame(frame);
  // While the start screen is up: get the slow parts of Home and sound out of the way.
  setTimeout(() => (window.requestIdleCallback || setTimeout)(() => { app.audio.warm(); hub.prepare(); }), 900);
}

/** A light snowfall over the Christmas Home page. */
const flakes = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random(), p: Math.random() * 7 }));
function snowfall(g, dt, W, H) {
  g.fillStyle = '#fff';
  for (const f of flakes) { f.y += dt * (0.03 + f.z * 0.05); f.x += Math.sin(app.t * 0.7 + f.p) * dt * 0.01; if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); } g.globalAlpha = 0.25 + f.z * 0.4; g.beginPath(); g.arc(f.x * W, f.y * H, 1 + f.z * 2, 0, 7); g.fill(); }
  g.globalAlpha = 1;
}

/** A soft shade along the top of every game keeps white scores readable over clouds and snow. */
function topShade(g, W) {
  const s = g.createLinearGradient(0, 0, 0, 120);
  s.addColorStop(0, 'rgba(12,18,60,.5)'); s.addColorStop(0.55, 'rgba(12,18,60,.32)'); s.addColorStop(1, 'rgba(12,18,60,0)');
  g.fillStyle = s; g.fillRect(-20, -20, W + 40, 140);
}

/** Moving the window to a screen with a different pixel ratio fires no resize event. */
function watchPixelRatio() {
  if (!window.matchMedia) return;
  const mq = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
  mq.addEventListener?.('change', () => { resize(); watchPixelRatio(); }, { once: true });
}

/**
 * Leaving the tab pauses the round. A camera left running in a background tab is
 * released after 30 s and comes back (permission is already granted) with the tab.
 */
let hiddenTimer = 0, resumeCam = false;
function onVisibility() {
  clearTimeout(hiddenTimer);
  if (document.hidden) {
    store.flush();
    const sc = app.scenes.current;
    if (sc?.isGame && sc.state === 'play' && !app.overlays.active) app.overlays.open('pause');
    hiddenTimer = setTimeout(() => { if (app.mode === 'camera') { resumeCam = true; actions.cameraOff(); } }, 30000);
  } else if (resumeCam) {
    resumeCam = false;
    actions.startCamera().then((ok) => ok && app.hud.toast('Welcome back! The camera is on again.'));
  }
}

/**
 * Coming back from Wonderland: skip the start screen. The camera reopens only when
 * it was on and is already allowed (no question without a click); sound starts with
 * the first click or key, as browsers require.
 */
async function resumeFromWonderland() {
  let info = null;
  try { info = JSON.parse(sessionStorage.getItem(RESUME) || 'null'); sessionStorage.removeItem(RESUME); } catch { /* storage blocked */ }
  const fromUrl = new URLSearchParams(location.search).get('resume') === 'hub';
  if (fromUrl) history.replaceState(null, '', location.pathname + location.hash);
  if (!info && !fromUrl || info && Date.now() - info.t > 6 * 3600e3) return; // hours later: show the start screen
  intro.state = 'resumed';
  app.audio.init(); app.audio.setVolume(store.data.settings.volume); app.audio.setMuted(store.data.settings.muted);
  app.mode = 'fallback'; actions.afterCalibration();
  let granted = false;
  try { granted = (await navigator.permissions?.query({ name: 'camera' }))?.state === 'granted'; } catch { /* not supported */ }
  if (info?.camera && granted && await actions.startCamera()) app.hud.toast('Welcome back! The camera is on.');
}

// ------------------------------------------------------------------ loop
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  app.dt = dt; app.t += dt; app.frame++;
  govern(dt * 1000);

  // --- simulate
  app.vision?.tick(now);
  app.input.update(dt, app.t);
  app.ui.begin(dt);
  app.mood.update(dt, app.t, app.input.vals, app.input.motion);
  if (app.mood.changed) app.audio.setMood(app.mood.dominant);
  app.audio.update(dt);
  feedback.update(dt);
  gestureFx.update(dt);
  app.overlays.update(dt);
  app.scenes.update(dt);
  app.particles.update(dt * app.timeScale);
  app.fx.update(dt);
  app.reticle.update(dt);
  app.hud.update(dt);
  app.bar.update(dt);
  app.touchpad.update();
  app.pill.update(dt);
  snapshots.update(dt);

  // --- render
  const inp = app.input, W = app.W, H = app.H;
  if (!app.scenes.current.solid) {
    app.world.render(dt);
    app.mirror.render(dt);
    fx.setTransform(app.dpr, 0, 0, app.dpr, 0, 0);
    fx.clearRect(0, 0, W, H);
    fx.save();
    if (app.fx.shake > 0 && !calm.matches) fx.translate(rand(-1, 1) * app.fx.shake * 9, rand(-1, 1) * app.fx.shake * 9);
    app.mirror.drawAura(fx);
    if (app.scenes.current.isGame) topShade(fx, W);
    app.scenes.drawBack(fx);
    app.particles.draw(fx);
    app.fx.draw(fx);
    gestureFx.draw(fx);
    if (!app.scenes.current?.hideSelf) app.mirror.drawHands(fx, inp.hands);
    app.scenes.drawFront(fx);
    fx.restore();
    app.fx.drawFlash(fx);
    app.overlays.draw(fx);
  }
  ptrCtx.setTransform(app.dpr, 0, 0, app.dpr, 0, 0);
  ptrCtx.clearRect(0, 0, W, H);
  if (app.scenes.current.solid && app.themeKey === 'xmas' && !app.overlays.active && !calm.matches) snowfall(ptrCtx, dt, W, H);
  app.scenes.drawTransition(ptrCtx);
  app.reticle.draw(ptrCtx);

  if (app.snapshotPending) { app.snapshotPending = false; snapshots.capture(); }
}

// ------------------------------------------------------------------ start
function fatal(err) {
  console.error(err);
  const b = $('boot');
  b.hidden = false;
  const p = document.createElement('p'); p.textContent = String(err && err.message || err); // text, never markup
  b.innerHTML = '<h1>PlayMagic could not start</h1><p>Try a current Chrome, Edge, Firefox or Safari, served from <code>http://localhost</code>.</p>';
  b.firstChild.after(p);
}

if (location.protocol !== 'file:') {
  // Wait briefly for the UI faces (and the script face used for the creator signature); system fonts stand in if slow.
  const fontsReady = document.fonts
    ? Promise.race([Promise.all([document.fonts.ready, document.fonts.load('48px "Great Vibes"').catch(() => {})]), new Promise((r) => setTimeout(r, 1500))])
    : Promise.resolve();
  fontsReady.then(() => { try { boot(); } catch (e) { fatal(e); } });
}
