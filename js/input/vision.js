// ---------------------------------------------------------------------------
// MediaPipe Tasks Vision wrapper: camera stream + Hand Landmarker + Face
// Landmarker (with blendshapes), plus an optional Pose Landmarker that loads
// only when a scene asks for it (Neon Rails full-body tracking).
//
// Two interchangeable engines run the models:
//   main    on the page's thread (default; most compatible)
//   worker  in a Web Worker (Settings → Vision engine → Background thread), so
//           inference never steals render time; results arrive one frame later
// Inference runs only on new camera frames and adapts to its own cost.
// ---------------------------------------------------------------------------
import { mapper } from './mapper.js';
import { app } from '../core/app.js';
import { MP_CDN, MP_MODELS, LOAD_TIMEOUT, VisionError, withTimeout, cameraErrorCode, createLandmarker, CAMERA_CONSTRAINTS } from '../../wonderland/js/shared/vision-kit.js';

export { VisionError };

/** Gentle, actionable wording for every way the camera can fail (AETHERIA's voice). */
const MSG = {
  denied: 'Camera permission was declined. The mirror stays dark, so you can weave with mouse and keys instead.',
  missing: 'No camera was found, so mouse and keys will carry your magic instead.',
  busy: 'Another app is using the camera. Close it and reload, or keep weaving with mouse and keys.',
  insecure: 'The camera only works over https:// or http://localhost. Serve the folder locally to open the mirror.',
  offline: 'The vision runes could not be fetched (are you offline?). Mouse and keys will carry your magic.',
  slow: 'The vision runes are taking too long to load (slow connection?). Mouse and keys will carry your magic.',
  cancelled: 'Camera start was cancelled. Mouse and keys will carry your magic.',
};
const fail = (code, detail) => new VisionError(code, MSG[code] || `The mirror could not open (${detail}). Mouse and keys will do for now.`);

// ------------------------------------------------------------------ engines
/** Runs the landmarkers on the page's own thread. */
class MainEngine {
  async init(onStatus) {
    let mod;
    try { mod = await withTimeout(import(/* @vite-ignore */ `${MP_CDN}/vision_bundle.mjs`)); }
    catch (e) { throw e.code === 'slow' ? fail('slow') : fail('offline'); }
    this.lib = mod.FilesetResolver ? mod : mod.default;
    onStatus('Awakening the hand-spirits…');
    this.fileset = await withTimeout(this.lib.FilesetResolver.forVisionTasks(`${MP_CDN}/wasm`)).catch(() => { throw fail('slow'); });
    this.hands = await createLandmarker(this.lib.HandLandmarker, this.fileset, {
      baseOptions: { modelAssetPath: MP_MODELS.hand }, runningMode: 'VIDEO', numHands: 2,
      minHandDetectionConfidence: 0.55, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    }).catch(() => { throw fail('slow'); });
    onStatus('Reading the lines of your face…');
    this.face = await createLandmarker(this.lib.FaceLandmarker, this.fileset, {
      baseOptions: { modelAssetPath: MP_MODELS.face }, runningMode: 'VIDEO', numFaces: 1,
      outputFaceBlendshapes: true, outputFacialTransformationMatrixes: false,
      minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    }).catch(() => { throw fail('slow'); });
  }
  /** Synchronous: returns the results at once. */
  detect(video, ts, want) {
    const out = { hand: this.hands.detectForVideo(video, ts), face: null, pose: null };
    if (want.face) out.face = this.face.detectForVideo(video, ts);
    if (want.pose && this.pose) out.pose = this.pose.detectForVideo(video, ts);
    return out;
  }
  async ensurePose() {
    if (!this.pose) this.pose = await createLandmarker(this.lib.PoseLandmarker, this.fileset, { baseOptions: { modelAssetPath: MP_MODELS.pose }, runningMode: 'VIDEO', numPoses: 1 });
  }
  async setPlayers(n) {
    await this.hands?.setOptions({ numHands: n * 2 });
    await this.face?.setOptions({ numFaces: n });
  }
}

/** Runs the landmarkers in a Web Worker (js/input/vision.worker.js). */
class WorkerEngine {
  constructor() { this.async = true; this.waiters = new Map(); this.nextId = 1; }
  init(onStatus) {
    onStatus('Awakening the hand-spirits…');
    this.worker = new Worker(new URL('./vision.worker.js', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'result') { const w = this.waiters.get(m.id); this.waiters.delete(m.id); w?.(m); }
      else this.waiters.get(m.type)?.(m);
    };
    const ready = new Promise((res, rej) => {
      this.waiters.set('ready', res);
      this.waiters.set('error', (m) => rej(fail('offline', m.message)));
      this.worker.onerror = (e) => { e.preventDefault?.(); rej(fail('offline', e.message)); };
    });
    this.worker.postMessage({ type: 'init', cdn: MP_CDN, models: MP_MODELS });
    return withTimeout(ready, LOAD_TIMEOUT * 2).catch((e) => { this.worker.terminate(); throw e.code ? e : fail('slow'); });
  }
  /** Asynchronous: resolves with the results (the bitmap is transferred, not copied). */
  detect(bitmap, ts, want) {
    const id = this.nextId++;
    const p = new Promise((res) => this.waiters.set(id, res));
    this.worker.postMessage({ type: 'detect', id, bitmap, ts, want }, [bitmap]);
    return p;
  }
  ensurePose() {
    return new Promise((res, rej) => {
      this.waiters.set('pose-ready', res); this.waiters.set('pose-error', (m) => rej(new Error(m.message)));
      this.worker.postMessage({ type: 'pose' });
    });
  }
  setPlayers(n) { this.worker.postMessage({ type: 'players', n }); }
}

// ------------------------------------------------------------------ vision
export class Vision {
  constructor(video) {
    this.video = video;
    this.engine = null; this.engineKind = null;
    this.ready = false;
    this.faceResult = null; this.handResult = null; this.poseResult = null;
    this.faceStamp = 0; this.handStamp = 0; this.poseStamp = 0;
    this.lastVideoTime = -1; this.lastTs = 0;
    this.cost = 8; this.frameToggle = 0; this.busy = false;
    this.poseState = 'off'; // 'off' | 'loading' | 'ready' | 'error'
    this.players = 1;
  }

  /** 'worker' when the player chose the background thread and the browser supports it. */
  static preferredEngine() {
    const want = app.store?.data.settings.visionEngine === 'worker';
    return want && typeof Worker !== 'undefined' && typeof createImageBitmap === 'function' && typeof OffscreenCanvas !== 'undefined' ? 'worker' : 'main';
  }

  async start(onStatus = () => {}) {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw fail('insecure');
    this.aborted = false;
    const check = () => { if (this.aborted) throw fail('cancelled'); };

    onStatus('Opening the mirror…');
    // Every stream that resolves is remembered at once, so stop() can always release the
    // camera, even when the models fail first (Promise.all would orphan it).
    const streamP = navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS)
      .then((st) => { this.stream = st; if (this.aborted) this._release(); return st; }, (e) => { throw fail(cameraErrorCode(e), e?.name || e); });

    // Models survive a camera off/on toggle (and are rebuilt if the engine choice changed).
    const kind = Vision.preferredEngine();
    let engineP = Promise.resolve();
    if (!this.engine || this.engineKind !== kind) {
      const engine = kind === 'worker' ? new WorkerEngine() : new MainEngine();
      engineP = engine.init(onStatus).then(() => { this.engine = engine; this.engineKind = kind; this.poseState = 'off'; this.players = 1; });
    }

    const [stream] = await Promise.all([streamP, engineP]);
    check();
    this._watch(stream);
    this.video.srcObject = stream;
    await this.video.play().catch(() => {});
    await new Promise((res) => {
      if (this.video.readyState >= 2) return res();
      this.video.onloadeddata = () => res();
      setTimeout(res, 3000);
    });
    check();
    mapper.setVideo(this.video.videoWidth, this.video.videoHeight);
    this.lastVideoTime = -1; this.busy = false;
    this.ready = true;
    onStatus('The mirror is awake.');
  }

  /** Cancel a start in progress (the "use the mouse instead" escape hatch). */
  abort() { this.aborted = true; this.stop(); }

  /** Load the Pose Landmarker once (Neon Rails asks for it). Safe to call repeatedly. */
  ensurePose() {
    if (!this.engine || this.poseState === 'loading' || this.poseState === 'ready') return;
    this.poseState = 'loading';
    Promise.resolve(this.engine.ensurePose()).then(() => { this.poseState = 'ready'; }, (e) => { console.warn('[Aetheria] pose model unavailable', e); this.poseState = 'error'; });
  }

  /** 1 or 2 players: two players track four hands and two faces. */
  setPlayers(n) {
    if (!this.engine || n === this.players) return;
    this.players = n;
    Promise.resolve(this.engine.setPlayers(n)).catch((e) => console.warn('[Aetheria] could not change player count', e));
  }

  /** Notice when the camera disappears (unplugged, permission revoked, taken by another app). */
  _watch(stream) {
    for (const t of stream.getVideoTracks()) t.addEventListener('ended', () => { if (this.stream === stream) this.onEnded?.(); }, { once: true });
  }

  /**
   * Called every animation frame. Runs inference only when the camera has a new frame.
   * Hands run on every new frame; the face runs every frame too unless the combined cost
   * is high (then it alternates), and is skipped in scenes that never read it.
   */
  tick(now) {
    if (!this.ready || this.busy) return;
    const v = this.video;
    if (v.readyState < 2 || v.currentTime === this.lastVideoTime) return;
    const async = !!this.engine.async;
    // On slow devices, leave room for render frames between inferences (main thread only).
    if (!async && now - (this.lastRun || 0) < Math.max(0, this.cost * 1.25 - 16)) return;
    this.lastRun = now;
    this.lastVideoTime = v.currentTime;
    const ts = Math.max(now, this.lastTs + 1); // timestamps must strictly increase
    this.lastTs = ts;
    this.frameToggle ^= 1;
    const needs = app.scenes?.current?.needs || {};
    const want = { face: needs.face !== false && (this.cost < 18 || this.frameToggle || async), pose: !!needs.pose && this.poseState === 'ready' };
    if (async) {
      this.busy = true;
      createImageBitmap(v).then((bmp) => this.engine.detect(bmp, ts, want)).then((r) => {
        if (r.error) console.warn('[Aetheria] inference error', r.error);
        this._apply(r, ts, want);
        this.cost += ((r.ms || 0) - this.cost) * 0.1;
      }, (e) => console.warn('[Aetheria] frame capture failed', e)).finally(() => { this.busy = false; });
      return;
    }
    const t0 = performance.now();
    try { this._apply(this.engine.detect(v, ts, want), ts, want); }
    catch (e) { console.warn('[Aetheria] inference error', e); }
    this.cost += (performance.now() - t0 - this.cost) * 0.1;
  }

  _apply(r, ts, want) {
    if (!this.ready) return;
    if (r.hand) { this.handResult = r.hand; this.handStamp = ts; }
    if (want.face && r.face) { this.faceResult = r.face; this.faceStamp = ts; }
    if (want.pose && r.pose) { this.poseResult = r.pose; this.poseStamp = ts; }
  }

  stop() {
    this.ready = false;
    this._release();
  }

  _release() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.video) this.video.srcObject = null;
  }
}
