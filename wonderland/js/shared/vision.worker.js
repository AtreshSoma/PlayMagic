// ---------------------------------------------------------------------------
// Hand, face and body tracking off the main thread, so a slow camera frame never
// holds up drawing. A classic worker on purpose: MediaPipe loads its WASM with
// importScripts, which module workers do not have. Driven by tracker.js.
//   in   { type: 'init', lib, wasm, tasks }     { type: 'frame', bitmap, ts, want }
//        { type: 'pose', task }                 { type: 'players', n }
//   out  { type: 'status', key } · 'ready' · { type: 'fail', message }
//        { type: 'result', ts, hands, face?, pose?, cost } · 'pose-ready' · 'pose-fail'
// ---------------------------------------------------------------------------
let lib = null, fileset = null, hands = null, face = null, pose = null, cost = 8, toggle = 0, lastTs = 0;

async function make(Task, opts) {
  const run = (delegate) => Task.createFromOptions(fileset, { ...opts, baseOptions: { ...opts.baseOptions, delegate } });
  try { return await run('GPU'); } catch { return run('CPU'); }
}

async function init({ lib: libUrl, wasm, tasks }) {
  const mod = await import(libUrl); lib = mod.FilesetResolver ? mod : mod.default;
  fileset = await lib.FilesetResolver.forVisionTasks(wasm);
  postMessage({ type: 'status', key: 'hands' });
  hands = await make(lib.HandLandmarker, tasks.hands);
  postMessage({ type: 'status', key: 'face' });
  face = await make(lib.FaceLandmarker, tasks.face);
  postMessage({ type: 'ready' });
}

function run({ bitmap, ts, want }) {
  const t0 = performance.now(), out = { type: 'result', ts };
  try {
    lastTs = Math.max(ts, lastTs + 1); // timestamps must strictly increase
    const h = hands.detectForVideo(bitmap, lastTs);
    out.hands = { landmarks: h.landmarks, handedness: h.handedness || h.handednesses };
    toggle ^= 1;
    if (want.face && (cost < 26 || toggle)) { // slow device: the face takes turns, hands never wait
      const f = face.detectForVideo(bitmap, lastTs);
      out.face = { faceLandmarks: f.faceLandmarks, faceBlendshapes: f.faceBlendshapes };
    }
    if (want.pose && pose) out.pose = { landmarks: pose.detectForVideo(bitmap, lastTs).landmarks };
  } catch (e) { out.error = String(e && e.message || e); }
  bitmap.close();
  cost += (performance.now() - t0 - cost) * 0.1; out.cost = cost;
  postMessage(out);
}

self.onmessage = ({ data }) => {
  if (data.type === 'frame') run(data);
  else if (data.type === 'init') init(data).catch((e) => postMessage({ type: 'fail', message: String(e && e.message || e) }));
  else if (data.type === 'pose') make(lib.PoseLandmarker, data.task).then((p) => { pose = p; postMessage({ type: 'pose-ready' }); }, () => postMessage({ type: 'pose-fail' }));
  else if (data.type === 'players') Promise.all([hands.setOptions({ numHands: data.n * 2 }), face.setOptions({ numFaces: data.n })]).catch(() => {});
};
