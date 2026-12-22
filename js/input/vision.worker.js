// ---------------------------------------------------------------------------
// Hand and face tracking off the main thread, so a slow camera frame never
// holds up drawing. A classic worker on purpose: MediaPipe loads its WASM with
// importScripts, which module workers do not have.
//   in   { type: 'init', lib, wasm, tasks }          { type: 'frame', bitmap, ts }
//   out  { type: 'status', key } · 'ready' · { type: 'fail', message }
//        { type: 'result', ts, hands, face | undefined, cost }
// ---------------------------------------------------------------------------
let hands = null, face = null, cost = 8, toggle = 0, lastTs = 0;

async function init({ lib: libUrl, wasm, tasks }) {
  const mod = await import(libUrl), lib = mod.FilesetResolver ? mod : mod.default;
  const fileset = await lib.FilesetResolver.forVisionTasks(wasm);
  const make = async (Task, opts) => {
    const run = (delegate) => Task.createFromOptions(fileset, { ...opts, baseOptions: { ...opts.baseOptions, delegate } });
    try { return await run('GPU'); } catch { return run('CPU'); }
  };
  postMessage({ type: 'status', key: 'hands' });
  hands = await make(lib.HandLandmarker, tasks.hands);
  postMessage({ type: 'status', key: 'face' });
  face = await make(lib.FaceLandmarker, tasks.face);
  postMessage({ type: 'ready' });
}

function run({ bitmap, ts }) {
  const t0 = performance.now(), out = { type: 'result', ts };
  try {
    lastTs = Math.max(ts, lastTs + 1); // timestamps must strictly increase
    const h = hands.detectForVideo(bitmap, lastTs);
    out.hands = { landmarks: h.landmarks, worldLandmarks: h.worldLandmarks, handedness: h.handedness, handednesses: h.handednesses };
    toggle ^= 1;
    if (cost < 26 || toggle) { // slow device: the face takes turns, hands never wait
      const f = face.detectForVideo(bitmap, lastTs);
      out.face = { faceLandmarks: f.faceLandmarks, faceBlendshapes: f.faceBlendshapes };
    }
  } catch (e) { out.error = String(e && e.message || e); }
  bitmap.close();
  cost += (performance.now() - t0 - cost) * 0.1; out.cost = cost;
  postMessage(out);
}

self.onmessage = ({ data }) => {
  if (data.type === 'init') init(data).catch((e) => postMessage({ type: 'fail', message: String(e && e.message || e) }));
  else if (data.type === 'frame') run(data);
};
