# Shared modules

Code used by **both** apps: the Wonderland Portal (this folder's parent) and PlayMagic
(the main app at the repository root, which imports these files by relative path).

They live inside `wonderland/` on purpose: the portal stays self-contained, so you can
still copy just the `wonderland/` folder into another app (see `wonderland/README.md`).

| File | What it does |
|---|---|
| `head-gestures.js` | Nod ("yes") and head-shake ("no") detection from head pitch / yaw |
| `vision-kit.js` | MediaPipe URLs, load timeouts, camera-error mapping, GPU → CPU landmarker fallback |
| `tracker.js` | Runs hand, face and body tracking in the background worker, and falls back to the main thread if the worker cannot start |
| `vision.worker.js` | The background worker that `tracker.js` starts |
| `governor.js` | Adaptive quality governor: steps resolution down when frames run long, back up when there is headroom |

Rules: plain ES modules, no imports from either app, no DOM access at import time.
