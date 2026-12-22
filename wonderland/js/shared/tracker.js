// ---------------------------------------------------------------------------
// Runs the MediaPipe models for PlayMagic and Wonderland. Tracking lives in a
// worker (vision.worker.js) so it never holds up drawing; browsers that cannot
// do that get the same models on the page's own thread, throttled to leave room
// for rendering. Camera frames never leave the browser either way.
//   await tracker.load({ lib, wasm, tasks }, onStatus)
//   tracker.tick(video, now, { face, pose })   → onResult({ ts, hands, face?, pose? })
// ---------------------------------------------------------------------------
import { LOAD_TIMEOUT, VisionError, withTimeout, createLandmarker } from './vision-kit.js';

const canWork = () => typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function';

export class Tracker {
  constructor() {
    this.worker = null; this.hands = null; this.face = null; this.pose = null; // hands / face / pose: page thread only
    this.loading = null; this.on = false;
    this.cost = 8; this.latency = 0; this.toggle = 0;
    this.lastVideoTime = -1; this.lastTs = 0; this.lastRun = 0; this.busySince = 0; this.lastStamp = 0; this.sent = 0;
    this.players = 1; this.poseState = 'off'; // 'off' | 'loading' | 'ready' | 'error'
    this.onResult = null; this.onCrash = null;
  }

  get loaded() { return !!(this.worker || (this.hands && this.face)); }

  /** Safe to call again while loading (a cancelled start keeps downloading for the next one). */
  load(src, say = () => {}) {
    this.say = say;
    if (this.loaded) return Promise.resolve();
    this.loading ??= this._load(src).finally(() => { this.loading = null; });
    return this.loading;
  }

  async _load(src) {
    if (canWork()) {
      try { this.worker = await this._worker(src); return; }
      catch (e) { if (e.code === 'slow') throw e; console.info('[PlayMagic] tracking runs on the main thread:', e.message); }
    }
    let mod;
    try { mod = await withTimeout(import(/* @vite-ignore */ src.lib)); }
    catch (e) { throw e.code === 'slow' ? e : new VisionError('offline', 'The tracking code could not be downloaded.'); }
    this.lib = mod.FilesetResolver ? mod : mod.default;
    this.fileset = await withTimeout(this.lib.FilesetResolver.forVisionTasks(src.wasm));
    this.say('hands'); const hands = await createLandmarker(this.lib.HandLandmarker, this.fileset, src.tasks.hands);
    this.say('face'); this.face = await createLandmarker(this.lib.FaceLandmarker, this.fileset, src.tasks.face);
    this.hands = hands;
  }

  _worker(src) {
    let w;
    const ready = new Promise((res, rej) => {
      w = new Worker(new URL('./vision.worker.js', import.meta.url));
      w.onerror = (e) => { e.preventDefault?.(); rej(new Error(e.message || 'worker failed')); };
      w.onmessage = ({ data }) => {
        if (data.type === 'status') this.say(data.key);
        else if (data.type === 'fail') rej(new Error(data.message));
        else if (data.type === 'ready') {
          w.onmessage = (e) => this._receive(e.data);
          w.onerror = () => { w.terminate(); this.worker = null; this.poseState = 'off'; this.players = 1; if (this.on) this.onCrash?.(); };
          res(w);
        }
      };
      w.postMessage({ type: 'init', ...src });
    });
    return withTimeout(ready, LOAD_TIMEOUT * 2).catch((e) => { w?.terminate(); throw e; });
  }

  /** Results flow only between start() and stop(). */
  start() { this.on = true; this.lastVideoTime = -1; this.busySince = 0; this.lastStamp = this.sent; }
  stop() { this.on = false; }

  /** Called every animation frame; only new camera frames are tracked. */
  tick(v, now, want) {
    if (!this.on || v.readyState < 2 || v.currentTime === this.lastVideoTime) return;
    if (this.worker) this._send(v, now, want); else if (this.hands) this._here(v, now, want);
  }

  /** One frame is in flight at a time, so the worker always sees the newest picture, never a queue of old ones. */
  _send(v, now, want) {
    if (this.busySince && now - this.busySince < 4000) return;
    this.busySince = this.sent = now; this.lastVideoTime = v.currentTime;
    createImageBitmap(v).then((bitmap) => {
      if (this.on && this.worker) this.worker.postMessage({ type: 'frame', bitmap, ts: now, want }, [bitmap]);
      else { bitmap.close(); this.busySince = 0; }
    }).catch(() => { this.busySince = 0; });
  }
  _receive(r) {
    if (r.type === 'pose-ready') this.poseState = 'ready';
    else if (r.type === 'pose-fail') this.poseState = 'error';
    if (r.type !== 'result') return;
    this.busySince = 0;
    if (!this.on || r.ts <= this.lastStamp) return; // a late frame from before the camera was switched off
    if (r.error) { console.warn('[PlayMagic] tracking error', r.error); return; }
    this.lastStamp = r.ts; this.cost = r.cost; this.latency = performance.now() - r.ts;
    this.onResult?.(r);
  }

  _here(v, now, want) {
    // Leave room for render frames between inferences on slow devices.
    if (now - this.lastRun < Math.max(0, this.cost * 1.25 - 16)) return;
    this.lastRun = now; this.lastVideoTime = v.currentTime;
    const ts = this.lastTs = Math.max(now, this.lastTs + 1), t0 = performance.now(); // timestamps must strictly increase
    const r = { ts };
    try {
      r.hands = this.hands.detectForVideo(v, ts);
      this.toggle ^= 1;
      if (want.face && (this.cost < 18 || this.toggle)) r.face = this.face.detectForVideo(v, ts);
      if (want.pose && this.pose) r.pose = this.pose.detectForVideo(v, ts);
      this.onResult?.(r);
    } catch (e) { console.warn('[PlayMagic] tracking error', e); }
    this.cost += (performance.now() - t0 - this.cost) * 0.1;
  }

  /** Load the body model once, the first time a game wants it. */
  ensurePose(task) {
    if (!this.loaded || this.poseState !== 'off') return;
    this.poseState = 'loading';
    if (this.worker) this.worker.postMessage({ type: 'pose', task });
    else createLandmarker(this.lib.PoseLandmarker, this.fileset, task).then((p) => { this.pose = p; this.poseState = 'ready'; }, () => { this.poseState = 'error'; });
  }

  /** Two players are tracked with four hands and two faces. */
  setPlayers(n) {
    if (!this.loaded || n === this.players) return;
    this.players = n;
    if (this.worker) this.worker.postMessage({ type: 'players', n });
    else Promise.all([this.hands.setOptions({ numHands: n * 2 }), this.face.setOptions({ numFaces: n })]).catch(() => {});
  }

  close() {
    this.stop();
    this.worker?.terminate(); this.worker = null;
    try { this.hands?.close(); this.face?.close(); this.pose?.close(); } catch { /* already gone */ }
    this.hands = this.face = this.pose = null; this.poseState = 'off'; this.players = 1;
  }
}
