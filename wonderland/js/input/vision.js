// ---------------------------------------------------------------------------
// MediaPipe Tasks Vision: camera stream + Hand Landmarker + Face Landmarker.
//
// PRIVACY: every frame is processed inside this browser tab (WebAssembly /
// WebGL). No image, landmark or result is ever sent anywhere.
//
// The library and models are loaded from ./vendor/mediapipe/ when present
// (run scripts/vendor-mediapipe.sh once for a fully offline install), and
// otherwise from the public CDN. Only the code/model files are downloaded;
// camera data never leaves the device either way.
// ---------------------------------------------------------------------------
import { app } from '../core/app.js';
import { MP_CDN, MP_MODELS, VisionError, cameraErrorCode, CAMERA_CONSTRAINTS } from '../shared/vision-kit.js';
import { Tracker } from '../shared/tracker.js';

export { VisionError };

const REMOTE = { lib: `${MP_CDN}/vision_bundle.mjs`, wasm: `${MP_CDN}/wasm`, hand: MP_MODELS.hand, face: MP_MODELS.face };

/** Plain, grown-up wording (only the grown-up panel shows these). */
const MSG = {
  denied: 'Camera permission was declined.',
  missing: 'No camera was found.',
  busy: 'The camera is being used by another app.',
  slow: 'The hand and face helpers are taking too long to load.',
  offline: 'The hand and face helpers could not be loaded (offline?).',
};
function cameraError(err) {
  const code = cameraErrorCode(err);
  return new VisionError(code, MSG[code] || `The camera could not start (${(err && err.name) || err}).`);
}

/** Prefer self-hosted files in ./vendor/mediapipe/ when they exist. */
async function resolveSources() {
  const base = new URL('../../vendor/mediapipe/', import.meta.url).href;
  try {
    const r = await fetch(base + 'vision_bundle.mjs', { method: 'HEAD', cache: 'no-store' });
    const type = r.headers.get('content-type') || '';
    if (r.ok && /javascript|ecmascript|octet/.test(type)) {
      return { lib: base + 'vision_bundle.mjs', wasm: base + 'wasm', hand: base + 'hand_landmarker.task', face: base + 'face_landmarker.task', local: true };
    }
  } catch { /* not vendored */ }
  return { ...REMOTE, local: false };
}

export class Vision {
  constructor(video) {
    this.video = video; this.stream = null; this.ready = false;
    this.handResult = null; this.faceResult = null;
    this.handStamp = 0; this.faceStamp = 0;
    const T = this.tracker = new Tracker();
    T.onResult = (r) => {
      this.handResult = r.hands; this.handStamp = r.ts;
      if (r.face) { this.faceResult = r.face; this.faceStamp = r.ts; }
    };
  }
  get cost() { return this.tracker.cost; }

  /**
   * Opens the camera first (so the mirror appears right away), then loads
   * the models. `onStage('mirror' | 'models')` reports progress.
   */
  async start(onStage = () => {}) {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
      throw new VisionError('insecure', 'The camera needs https:// or http://localhost.');

    const srcP = resolveSources();
    try {
      this.stream = await navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS);
    } catch (e) { throw cameraError(e); }

    const v = this.video;
    v.srcObject = this.stream;
    await v.play().catch(() => {});
    await new Promise((res) => {
      if (v.readyState >= 2) return res();
      v.onloadeddata = () => res();
      setTimeout(res, 3000);
    });
    app.video = { w: v.videoWidth || 1280, h: v.videoHeight || 720 };
    onStage('mirror');

    const src = await srcP;
    onStage('models');
    // Kid-tuned: slightly lower confidences so small hands are picked up quickly.
    const tasks = {
      hands: { baseOptions: { modelAssetPath: src.hand }, runningMode: 'VIDEO', numHands: 2,
        minHandDetectionConfidence: 0.45, minHandPresenceConfidence: 0.45, minTrackingConfidence: 0.45 },
      face: { baseOptions: { modelAssetPath: src.face }, runningMode: 'VIDEO', numFaces: 1,
        outputFaceBlendshapes: true, outputFacialTransformationMatrixes: false,
        minFaceDetectionConfidence: 0.45, minFacePresenceConfidence: 0.45, minTrackingConfidence: 0.45 },
    };
    try { await this.tracker.load({ lib: src.lib, wasm: src.wasm, tasks }); }
    catch (e) { throw MSG[e.code] ? new VisionError(e.code, MSG[e.code]) : e; }
    this.tracker.start(); this.ready = true;
  }

  /** Only new camera frames are tracked, one at a time. */
  tick(now) { if (this.ready) this.tracker.tick(this.video, now, { face: true, pose: false }); }

  stop() {
    this.ready = false;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.video) this.video.srcObject = null;
    this.tracker.close();
  }
}
