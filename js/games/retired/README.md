# Retired games

Gaze Constellations and Echoes of the Face were taken out of the hub because
their controls were tiring (long eye-gaze dwell with a calibration step, and
holding facial expressions on cue). The code is kept here, not loaded, so they
can be restored: move the file back to `js/games/`, fix the `../../` imports
to `../`, and add the entry back to `catalog.js` and `registry.js`.

`gaze.js` (eye-gaze estimation) and `calibration.js` (the five-star eye tune-up scene) were
only used by Gaze Constellations, so they were archived here too. They no longer run on every
face frame. To restore them, move them back to `js/input/` and `js/scenes/`, change their `../../` imports to `../`,
pass a `GazeTracker` to `FaceTracker` again, and register the calibration scene in `main.js`.
