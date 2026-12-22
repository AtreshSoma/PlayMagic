// ---------------------------------------------------------------------------
// MediaPipe Tasks Vision wrapper: camera stream + Face Landmarker (with
// blendshapes) + Hand Landmarker. Tracking runs in a worker (vision.worker.js)
// so it never holds up drawing; browsers that cannot do that get the same
// models on the main thread, throttled to leave room for rendering.
// ---------------------------------------------------------------------------
import { mapper } from './mapper.js';

const VERSION = '0.10.14';
const CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}`;
const FACE_MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const HAND_MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export class VisionError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

/** Translate getUserMedia failures into gentle, actionable language. */
function describeCameraError(err) {
  const name = err && err.name;
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return new VisionError('denied', 'The camera is switched off for this page, so you are playing with mouse, keys or touch. You can allow it from the address bar.');
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return new VisionError('missing', 'No camera found, so you are playing with mouse, keys or touch.');
  if (name === 'NotReadableError' || name === 'AbortError')
    return new VisionError('busy', 'Another app is using the camera. Close it and try again, or keep playing with mouse, keys or touch.');
  return new VisionError('unknown', `The camera could not start (${name || err}). You can still play with mouse, keys or touch.`);
}

const OPTIONS = {
  hands: {
    baseOptions: { modelAssetPath: HAND_MODEL }, runningMode: 'VIDEO', numHands: 2,
    minHandDetectionConfidence: 0.55, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  },
  face: {
    baseOptions: { modelAssetPath: FACE_MODEL }, runningMode: 'VIDEO', numFaces: 1,
    outputFaceBlendshapes: true, outputFacialTransformationMatrixes: false,
    minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  },
};
const STATUS = { hands: 'Learning to see your hands…', face: 'Learning to see your smile…' };

export class Vision {
  constructor(video) {
    this.video = video;
    this.face = null; this.hands = null;   // main-thread trackers (fallback only)
    this.worker = null; this.busySince = 0;
    this.ready = false;
    this.faceResult = null; this.handResult = null;
    this.faceStamp = 0; this.handStamp = 0;
    this.lastVideoTime = -1; this.lastTs = 0;
    this.cost = 8; this.frameToggle = 0;
    this.onLost = null;                    // called if the camera is unplugged or taken away mid-game
  }

  async start(onStatus = () => {}) {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
      throw new VisionError('insecure', 'The camera only works over https:// or http://localhost. You can still play with mouse, keys or touch.');

    onStatus('If your browser asks, allow the camera.');
    let live = false, latest = '';
    const say = (s) => { latest = s; if (live) onStatus(s); }; // model progress waits until the permission question is answered
    const streamP = navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 60 } },
      audio: false,
    }).catch((e) => { throw describeCameraError(e); });
    // The models load while the permission question is on screen, and survive a camera off/on toggle.
    const modelP = this.load(say); modelP.catch(() => {});

    const stream = await streamP;
    live = true; if (latest) onStatus(latest);
    this.stream = stream;
    const track = stream.getVideoTracks()[0];
    try {
      this.video.srcObject = stream;
      await this.video.play().catch(() => {});
      await new Promise((res) => {
        if (this.video.readyState >= 2) return res();
        this.video.onloadeddata = () => res();
        setTimeout(res, 3000);
      });
      mapper.setVideo(this.video.videoWidth, this.video.videoHeight);
      await modelP;
    } catch (e) { this.stop(); throw e; }
    if (track.readyState === 'ended') { this.stop(); throw describeCameraError({ name: 'NotReadableError' }); }
    track.addEventListener('ended', () => { if (this.stream === stream && this.ready) this.onLost?.(); }); // not fired by our own stop()
    this.lastVideoTime = -1; this.busySince = 0; this.handResult = this.faceResult = null;
    this.ready = true;
    onStatus('Ready!');
  }

  // ------------------------------------------------------------------ models
  async load(say) {
    if (this.worker || (this.hands && this.face)) return;
    if (typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function') {
      try { this.worker = await this.loadWorker(say); return; }
      catch (e) { console.info('[PlayMagic] tracking runs on the main thread:', e.message); }
    }
    await this.loadHere(say);
  }

  loadWorker(say) {
    return new Promise((res, rej) => {
      const w = new Worker(new URL('./vision.worker.js', import.meta.url));
      const fail = (m) => { w.terminate(); rej(new Error(m || 'worker failed')); };
      w.onerror = (e) => { e.preventDefault?.(); fail(e.message); };
      w.onmessage = ({ data }) => {
        if (data.type === 'status') say(STATUS[data.key]);
        else if (data.type === 'fail') fail(data.message);
        else if (data.type === 'ready') { w.onmessage = (e) => this.receive(e.data); w.onerror = () => { w.terminate(); this.worker = null; if (this.ready) this.onLost?.(); }; res(w); }
      };
      w.postMessage({ type: 'init', lib: `${CDN}/vision_bundle.mjs`, wasm: `${CDN}/wasm`, tasks: OPTIONS });
    });
  }

  async loadHere(say) {
    const mod = await import(/* @vite-ignore */ `${CDN}/vision_bundle.mjs`).catch(() => {
      throw new VisionError('offline', 'Hand tracking could not be downloaded (are you offline?). You can still play with mouse, keys or touch.');
    });
    const lib = mod.FilesetResolver ? mod : mod.default;
    const fileset = await lib.FilesetResolver.forVisionTasks(`${CDN}/wasm`);
    const make = async (Task, opts) => {
      const run = (delegate) => Task.createFromOptions(fileset, { ...opts, baseOptions: { ...opts.baseOptions, delegate } });
      try { return await run('GPU'); } catch { return run('CPU'); }
    };
    say(STATUS.hands); this.hands = await make(lib.HandLandmarker, OPTIONS.hands);
    say(STATUS.face); this.face = await make(lib.FaceLandmarker, OPTIONS.face);
  }

  // ------------------------------------------------------------------ frames
  /** Called every animation frame; only new camera frames are tracked. */
  tick(now) {
    if (!this.ready) return;
    const v = this.video;
    if (v.readyState < 2 || v.currentTime === this.lastVideoTime) return;
    if (this.worker) this.send(v, now); else this.runHere(v, now);
  }

  /** One frame is in flight at a time, so the worker always sees the newest picture, never a queue of old ones. */
  send(v, now) {
    if (this.busySince && now - this.busySince < 4000) return;
    this.busySince = now; this.lastVideoTime = v.currentTime;
    createImageBitmap(v).then((bitmap) => {
      if (this.ready && this.worker) this.worker.postMessage({ type: 'frame', bitmap, ts: now }, [bitmap]);
      else { bitmap.close(); this.busySince = 0; }
    }).catch(() => { this.busySince = 0; });
  }
  receive(r) {
    if (r.type !== 'result') return;
    this.busySince = 0;
    if (!this.ready || r.ts <= this.handStamp) return; // a late frame from before the camera was switched off
    if (r.error) { console.warn('[PlayMagic] inference error', r.error); return; }
    this.cost = r.cost; this.latency = performance.now() - r.ts;
    this.handResult = r.hands; this.handStamp = r.ts;
    if (r.face) { this.faceResult = r.face; this.faceStamp = r.ts; }
  }

  runHere(v, now) {
    // Leave room for render frames between inferences on slow devices.
    if (now - (this.lastRun || 0) < Math.max(0, this.cost * 1.25 - 16)) return;
    this.lastRun = now;
    this.lastVideoTime = v.currentTime;
    const ts = Math.max(now, this.lastTs + 1); // timestamps must strictly increase
    this.lastTs = ts;
    const t0 = performance.now();
    try {
      this.handResult = this.hands.detectForVideo(v, ts);
      this.handStamp = ts;
      this.frameToggle ^= 1;
      if (this.cost < 18 || this.frameToggle) {
        this.faceResult = this.face.detectForVideo(v, ts);
        this.faceStamp = ts;
      }
    } catch (e) {
      console.warn('[PlayMagic] inference error', e);
    }
    this.cost += (performance.now() - t0 - this.cost) * 0.1;
  }

  stop() {
    this.ready = false;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null; this.video.srcObject = null;
  }
}
