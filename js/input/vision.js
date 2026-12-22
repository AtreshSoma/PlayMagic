// ---------------------------------------------------------------------------
// The camera and what it sees. Opens the stream, loads the models while the
// permission question is on screen, and keeps the newest hand, face and body
// results. The models themselves run in ../../wonderland/js/shared/tracker.js.
// Scenes say what they need: needs = { face: false, pose: true, players: 2 }.
// ---------------------------------------------------------------------------
import { mapper } from './mapper.js';
import { app } from '../core/app.js';
import { MP_CDN, MP_MODELS, VisionError, cameraErrorCode, CAMERA_CONSTRAINTS } from '../../wonderland/js/shared/vision-kit.js';
import { Tracker } from '../../wonderland/js/shared/tracker.js';

/** Plain, helpful wording for every way the camera can fail. */
const MSG = {
  denied: 'The camera is switched off for this page, so you are playing with mouse, keys or touch. You can allow it from the address bar.',
  missing: 'No camera found, so you are playing with mouse, keys or touch.',
  busy: 'Another app is using the camera. Close it and try again, or keep playing with mouse, keys or touch.',
  insecure: 'The camera only works over https:// or http://localhost. You can still play with mouse, keys or touch.',
  offline: 'Hand tracking could not be downloaded (are you offline?). You can still play with mouse, keys or touch.',
  slow: 'Hand tracking is taking too long to download. You can play with mouse, keys or touch and try the camera again later.',
  cancelled: 'You are playing with mouse, keys or touch.',
};
const fail = (code, detail) => new VisionError(code, MSG[code] || `The camera could not start (${detail}). You can still play with mouse, keys or touch.`);

export const SOURCE = {
  lib: `${MP_CDN}/vision_bundle.mjs`, wasm: `${MP_CDN}/wasm`,
  tasks: {
    hands: {
      baseOptions: { modelAssetPath: MP_MODELS.hand }, runningMode: 'VIDEO', numHands: 2,
      minHandDetectionConfidence: 0.55, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    },
    face: {
      baseOptions: { modelAssetPath: MP_MODELS.face }, runningMode: 'VIDEO', numFaces: 1,
      outputFaceBlendshapes: true, outputFacialTransformationMatrixes: false,
      minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    },
  },
};
const POSE = { baseOptions: { modelAssetPath: MP_MODELS.pose }, runningMode: 'VIDEO', numPoses: 1 };
const STATUS = { hands: 'Learning to see your hands…', face: 'Learning to see your smile…' };

export class Vision {
  constructor(video) {
    this.video = video; this.stream = null; this.ready = false; this.run = null;
    this.handResult = this.faceResult = this.poseResult = null;
    this.handStamp = this.faceStamp = this.poseStamp = 0;
    this.onLost = null; // called if the camera is unplugged or taken away mid-game
    const T = this.tracker = new Tracker();
    T.onCrash = () => { if (this.ready) this.onLost?.(); };
    T.onResult = (r) => {
      this.handResult = r.hands; this.handStamp = r.ts;
      if (r.face) { this.faceResult = r.face; this.faceStamp = r.ts; }
      if (r.pose) { this.poseResult = r.pose; this.poseStamp = r.ts; }
    };
  }
  get cost() { return this.tracker.cost; }
  get latency() { return this.tracker.latency; }
  get poseState() { return this.tracker.poseState; }

  /** Resolves when tracking is live. abort() rejects it at once with code 'cancelled'. */
  async start(onStatus = () => {}) {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw fail('insecure');
    const run = this.run = { over: false };
    const stopped = new Promise((_, rej) => { run.abort = () => rej(fail('cancelled')); });
    try { await Promise.race([this._open(run, (s) => { if (!run.over) onStatus(s); }), stopped]); }
    catch (e) { run.over = true; this.stop(); throw MSG[e.code] ? fail(e.code) : e; }
    run.over = true;
  }

  async _open(run, onStatus) {
    onStatus('If your browser asks, allow the camera.');
    let live = false, latest = '';
    // The models load while the permission question is on screen (their progress waits until it is answered)
    // and survive a camera off/on toggle.
    const models = this.tracker.load(SOURCE, (key) => { latest = STATUS[key]; if (live) onStatus(latest); });
    models.catch(() => {});
    const stream = await navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS).catch((e) => { throw fail(cameraErrorCode(e), e?.name || e); });
    if (run.over) { stream.getTracks().forEach((t) => t.stop()); return; } // cancelled while the question was open
    this.stream = stream; live = true; if (latest) onStatus(latest);

    const v = this.video, track = stream.getVideoTracks()[0];
    v.srcObject = stream;
    await v.play().catch(() => {});
    await new Promise((res) => {
      if (v.readyState >= 2) return res();
      v.onloadeddata = () => res();
      setTimeout(res, 3000);
    });
    if (run.over) return;
    mapper.setVideo(v.videoWidth, v.videoHeight);
    await models;
    if (run.over) return;
    if (track.readyState === 'ended') throw fail('busy');
    track.addEventListener('ended', () => { if (this.stream === stream && this.ready) this.onLost?.(); }); // not fired by our own stop()
    this.handResult = this.faceResult = this.poseResult = null;
    this.tracker.start(); this.ready = true;
    onStatus('Ready!');
  }

  /** Give up on a start in progress ("play with the mouse instead"). */
  abort() { this.run?.abort?.(); }

  /** Called every animation frame. */
  tick(now) {
    if (!this.ready) return;
    const needs = app.scenes?.current?.needs || {};
    this.tracker.setPlayers(needs.players || 1);
    if (needs.pose) this.tracker.ensurePose(POSE);
    this.tracker.tick(this.video, now, { face: needs.face !== false, pose: !!needs.pose });
  }

  stop() {
    this.ready = false; this.tracker.stop();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null; this.video.srcObject = null;
  }
}
