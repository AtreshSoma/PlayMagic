// ---------------------------------------------------------------------------
// MediaPipe Tasks Vision helpers shared by PlayMagic and the Wonderland Portal.
// Camera frames are processed only in the browser; only code and model files
// are downloaded.
// ---------------------------------------------------------------------------
export const MP_VERSION = '0.10.14';
export const MP_CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}`;
const MODELS = 'https://storage.googleapis.com/mediapipe-models';
export const MP_MODELS = {
  hand: `${MODELS}/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
  face: `${MODELS}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
  pose: `${MODELS}/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task`,
};
/** Longest a single download / model build may take before giving up (touch and mouse keep working). */
export const LOAD_TIMEOUT = 25000;

export class VisionError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

/** Reject with VisionError(code) if `p` takes longer than `ms`. */
export function withTimeout(p, ms = LOAD_TIMEOUT, code = 'slow', message = 'Loading the vision models is taking too long.') {
  let timer;
  const t = new Promise((_, rej) => { timer = setTimeout(() => rej(new VisionError(code, message)), ms); });
  return Promise.race([p, t]).finally(() => clearTimeout(timer));
}

/** getUserMedia failure → 'denied' | 'missing' | 'busy' | 'insecure' | 'unknown'. */
export function cameraErrorCode(err) {
  const n = err && err.name;
  if (n === 'NotAllowedError' || n === 'SecurityError') return 'denied';
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'missing';
  if (n === 'NotReadableError' || n === 'AbortError') return 'busy';
  return 'unknown';
}

/** The front camera at 720p / 30 fps, as both apps request it. */
export const CAMERA_CONSTRAINTS = Object.freeze({
  video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 60 } },
  audio: false,
});

/** Build a landmarker on the GPU, falling back to the CPU (and never hanging past the timeout). */
export function createLandmarker(Task, fileset, opts, ms = LOAD_TIMEOUT) {
  const build = async () => {
    try { return await Task.createFromOptions(fileset, { ...opts, baseOptions: { ...opts.baseOptions, delegate: 'GPU' } }); }
    catch { return Task.createFromOptions(fileset, { ...opts, baseOptions: { ...opts.baseOptions, delegate: 'CPU' } }); }
  };
  return withTimeout(build(), ms);
}
