// ---------------------------------------------------------------------------
// Gesture tuning: every recognition threshold in one place, so feel can be
// adjusted without hunting through the trackers. Units are noted per value.
//   hands.js · face.js · gestures.js read from here.
// ---------------------------------------------------------------------------
export const TUNE = {
  // --- hands (distances are in hand-size units unless noted)
  pinchOn: 0.34,          // thumb ↔ index distance that starts a pinch
  pinchOff: 0.5,          // …and that releases it (hysteresis)
  pinchOffHold: 0.05,     // s the release distance must hold before the pinch ends
  poseHold: 0.07,         // s an open / point pose must hold to count
  fistHold: 0.1,          // s a fist must hold to count as a fist
  peaceHold: 0.1,         // s a peace sign must hold
  thumbHold: 0.12,        // s a thumbs up must hold
  swipeWindow: 0.26,      // s of palm travel examined for a swipe
  swipeX: 0.24,           // fraction of screen width a sideways swipe must cover
  swipeY: 0.3,            // fraction of screen height an upward swipe must cover
  swipeStraight: 2.2,     // main axis must beat the other by this factor
  swipeCooldown: 0.9,     // s between swipes

  sameHand: 0.2,          // of the longer screen side: how far a hand may move between two camera frames and still be itself

  // --- gestures (gestures.js)
  fistHoldWell: 0.35,     // s of fist before a gravity well opens
  peaceCooldown: 0.6,     // s between peace-sign events (snapshots, freezes)
  thumbsCooldown: 1,      // s between thumbs-up events

  // --- face (face.js)
  doubleBlinkClosure: 0.55, // s: closures shorter than this count toward a double blink
  doubleBlinkGap: 0.75,     // s window for the two closures
  nodAmp: 0.075,          // pitch (face-axis units) a nod must dip; was 0.05 (too twitchy)
  nodWindow: 0.9,         // s the dip has to come back within
  nodCooldown: 0.8,       // s between nods
  shakeAmp: 0.13,         // yaw (half-face-width units) each side of a head shake
  headStillSpeed: 0.12,   // yaw+pitch change per second that counts as "holding still"
  headStillTime: 1.5,     // s of stillness before the neutral head pose re-learns
};
