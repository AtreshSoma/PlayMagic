// ---------------------------------------------------------------------------
// Vision worker: runs the MediaPipe landmarkers off the main thread, so a slow
// inference never steals a render frame. The page sends one ImageBitmap per
// camera frame and gets plain landmark results back.
//
// Protocol (postMessage):
//   → { type: 'init', cdn, models }            ← { type: 'ready' } | { type: 'error', message }
//   → { type: 'detect', id, bitmap, ts, want } ← { type: 'result', id, hand, face, pose, ms }
//   → { type: 'pose' }                         ← { type: 'pose-ready' } | { type: 'pose-error' }
//   → { type: 'players', n }
// ---------------------------------------------------------------------------

// tasks-vision loads its WASM glue with importScripts(), which module workers do not
// support. Provide it: fetch synchronously (allowed in workers) and evaluate in global scope.
self.importScripts = (...urls) => {
  for (const url of urls) {
    const x = new XMLHttpRequest();
    x.open('GET', String(url), false);
    x.send();
    if (x.status < 200 || x.status >= 300) throw new Error(`could not load ${url}`);
    (0, eval)(`${x.responseText}\n//# sourceURL=${url}`);
  }
};

let lib = null, fileset = null, hands = null, face = null, pose = null, cdn = '', models = null;

const build = async (Task, opts) => {
  try { return await Task.createFromOptions(fileset, { ...opts, baseOptions: { ...opts.baseOptions, delegate: 'GPU' } }); }
  catch { return Task.createFromOptions(fileset, { ...opts, baseOptions: { ...opts.baseOptions, delegate: 'CPU' } }); }
};

// Only the data the page reads, as plain objects (results are class instances).
const plainHands = (r) => r && { landmarks: r.landmarks, handedness: r.handedness || r.handednesses };
const plainFace = (r) => r && { faceLandmarks: r.faceLandmarks, faceBlendshapes: (r.faceBlendshapes || []).map((b) => ({ categories: b.categories.map((c) => ({ categoryName: c.categoryName, score: c.score })) })) };
const plainPose = (r) => r && { landmarks: r.landmarks };

self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === 'init') {
      cdn = m.cdn; models = m.models;
      const mod = await import(`${cdn}/vision_bundle.mjs`);
      lib = mod.FilesetResolver ? mod : mod.default;
      fileset = await lib.FilesetResolver.forVisionTasks(`${cdn}/wasm`);
      hands = await build(lib.HandLandmarker, {
        baseOptions: { modelAssetPath: models.hand }, runningMode: 'VIDEO', numHands: 2,
        minHandDetectionConfidence: 0.55, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
      });
      face = await build(lib.FaceLandmarker, {
        baseOptions: { modelAssetPath: models.face }, runningMode: 'VIDEO', numFaces: 1,
        outputFaceBlendshapes: true, outputFacialTransformationMatrixes: false,
        minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
      });
      self.postMessage({ type: 'ready' });
    } else if (m.type === 'detect') {
      const t0 = performance.now(), out = { type: 'result', id: m.id, hand: null, face: null, pose: null };
      try {
        out.hand = plainHands(hands.detectForVideo(m.bitmap, m.ts));
        if (m.want.face) out.face = plainFace(face.detectForVideo(m.bitmap, m.ts));
        if (m.want.pose && pose) out.pose = plainPose(pose.detectForVideo(m.bitmap, m.ts));
      } finally { m.bitmap.close?.(); }
      out.ms = performance.now() - t0;
      self.postMessage(out);
    } else if (m.type === 'pose') {
      if (!pose) pose = await build(lib.PoseLandmarker, { baseOptions: { modelAssetPath: models.pose }, runningMode: 'VIDEO', numPoses: 1 });
      self.postMessage({ type: 'pose-ready' });
    } else if (m.type === 'players') {
      await hands?.setOptions({ numHands: m.n * 2 });
      await face?.setOptions({ numFaces: m.n });
    }
  } catch (err) {
    if (m.type === 'detect') self.postMessage({ type: 'result', id: m.id, hand: null, face: null, pose: null, error: String(err?.message || err) });
    else self.postMessage({ type: m.type === 'pose' ? 'pose-error' : 'error', message: String(err?.message || err) });
  }
};
