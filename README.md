# PlayMagic

Games you play by moving. PlayMagic uses your webcam to follow your hands, face and body, so children can fly a sleigh, slice fruit or conduct music in the air. Everything also works with a mouse, a keyboard or a finger on a screen.

It is plain HTML, CSS and ES modules: no build step, nothing to install. The MediaPipe vision models load from a CDN the first time the camera starts. Camera pictures are processed in the browser and never leave the device.

## Run it

```bash
cd PlayMagic
npx serve .                        # or: python3 -m http.server 8000
```

Open the address it prints in a current Chrome, Edge, Firefox or Safari. Chrome and Edge usually track hands fastest.

- The camera only works on `https://` or `http://localhost`, and the page does not load from `file://`.
- `python3 -m http.server` sometimes drops connections when many modules load at once. If the page stays empty, reload or use `npx serve`.
- If the camera is refused, missing or busy, PlayMagic says why and carries on with mouse, keys and touch.

## Three themes

**Daylight**, **Midnight** and **Christmas** change the whole app: scenery, characters, covers, game art and Home music. Switch on the start screen, at the top of Home, in the pause menu or in Settings. Your choice is remembered. Until someone chooses, PlayMagic uses Christmas in December and Daylight the rest of the year. Wonderland follows the same choice; its Daylight and Midnight share one evening look.

## The games

| Game | You need | How to play |
|---|---|---|
| **Sky Delivery** (Santa's Sleigh at Christmas) | One hand | Move up and down to fly, pinch to drop a present down a glowing chimney |
| **Peg Party** | One hand | Pinch, pull back like a slingshot, let go. Pop every golden peg |
| **Sky Kingdom** | One hand | Hand to the right runs right, flick up to jump, again to double jump |
| **Neon Rails** | Whole body | Step left or right, jump over barriers, crouch under bars |
| **Nebula Rally** | Two hands | Hold an invisible steering wheel and turn it, pinch to use an item |
| **Comet Keeper** | Hands and head | Put a palm on each ring as the comet lands, move your head from dark ones |
| **Star Archer** | One or two hands | Pinch, pull back and let go to pop the lanterns. Or hold one hand up as the bow and pull with the other |
| **Comet Keeper Duo** | Two players | Every palm in view is a glove, and you share five hearts |
| **Comet Slice** | One hand | Swipe through the fruit, avoid the bombs |
| **Starlight Run** | One hand | Move to change lanes, flick up to jump |
| **Star Catcher** | Your face | Tilt your head to catch stars, open your mouth for the shield |
| **Stardust Weaver** | One hand | Pinch the stars, sweep dark shards away with an open hand |
| **Light Mirror** | Two hands | Tilt your hands to bounce the beam into the crystals |
| **Gesture Gate** | Hands and face | Copy the pose before it reaches the gate |
| **Pose Echo** | Hands and face | Watch the poses, then make them in the same order |
| **Gravity Sculptor** | One hand | Flick planets into orbit (no score, just play) |
| **Shadow Puppets** | One or two hands | Hold a hand shape and an animal steps out of its shadow (no score, just play) |
| **Beat Bloom** | Two hands | Touch each pad as its note lands |
| **Air Drums** | Two hands | Hit down on a floating drum, harder for louder. Nod to start or stop the beat (no score, just play) |
| **Cosmic Orchestra** | Hands and face | Left hand chords, right hand melody (no score, just play) |

Scored games give up to three stars. **Trophies** shows them all and can save a picture of your collection. Scores and settings stay in this browser.

**Today’s star:** Home picks one game a day, the same for everyone, with a score to beat. Win on several days in a row and Home counts them.

**Wonderland**, at `/wonderland/`, is a separate, gentler place for the youngest children, with eight worlds and picture-only controls. See [wonderland/README.md](wonderland/README.md).

## Controls

| | Camera | Mouse and keys | Finger |
|---|---|---|---|
| Choose | Point and pinch, or rest your hand on Play | Click, or Tab and Enter | Tap |
| Look around Home | Pinch and drag, or swipe | Drag, scroll or ← → | Swipe |
| Pause | Pinch and hold the pause button | Click it, or Esc | Tap it |
| Play again | Thumbs up | Enter | Tap Play again |

On phones and tablets, Sky Kingdom, Nebula Rally and Comet Keeper show on-screen buttons. Each finger is tracked by itself, so you can hold an arrow and tap jump, hit two Beat Bloom pads at once, or use two gloves in Comet Keeper.

There are also nineteen moves to find, such as a peace sign or a held fist. **Moves** lists them with their keyboard keys. Shortcuts outside a game: **G** Moves, **L** Trophies, **R** Settings, **?** How to play, **M** sound, **K** Wonderland. If winks come out the wrong way round, change **Settings → Winks**. **Settings → Main hand** picks which hand leads when both are up.

### How the gestures work

- **Steady when still, quick when moving.** Hand positions go through a One Euro filter with a small, braking-aware prediction (`js/input/handfilter.js`).
- **Forgiving pinches.** The target stays selected while the fingers close, and tapping is judged on the palm, which hardly moves during a pinch.
- **Direct dragging.** The Home gallery follows the hand or pointer exactly, resists at the ends, and turns the page if you drag far enough or flick fast enough.
- **Smooth on slower computers.** Tracking runs in a background worker (`wonderland/js/shared/`, used by both apps), so a slow camera frame never holds up the game. Browsers that cannot do that fall back to tracking on the main thread.
- **One hand stays one hand.** Hands are followed by position, so a mix-up between left and right never drops a pinch.
- **No accidents.** During play, Home and Pause need a half-second pinch from a camera hand, and a press on them never reaches the game.

## Accessibility

Home, panels and the pause menu work from the keyboard and have labels for screen readers. The games themselves are drawn on a canvas and are not readable by a screen reader. PlayMagic respects the system settings for reduced motion, reduced transparency and higher contrast. Games pause when the tab is hidden, when the camera is unplugged, or when nobody has been in the picture for a few seconds.

## Code map

```
index.html            page shell: #world, #mirror, #fx and #pointer canvases, plus the HTML interface
css/playmagic.css     themes and all interface styles
js/main.js            start-up, actions, frame loop
js/core/              shared app object, themes, saved data, daily.js (today's star), helpers
js/input/             camera tracking: vision.js, hands, handfilter, face, body, gestures, drawn shapes; tuning.js (every threshold);
                      fallback.js (mouse, keys, touch); input.js merges everything
js/fx/                world.js (painted scenery for every place and theme), particles, effects, camera mirror
js/ui/                gesture targets, panels, pause, game bar, touchpad, hints, hand cursor, covers (keyart.js)
js/scenes/            start screen, tutorial, Home, scene and panel managers
js/games/             catalog.js (names, hints, star goals), registry.js (classes), base.js, one file per game
js/audio/             all sound is made live with Web Audio
wonderland/js/shared/ used by both apps: camera tracker and its worker, head gestures, picture-quality governor
tests/                unit, gesture, site and browser checks
```

**Adding a game:** extend `GameBase` in `js/games/`, describe it in `catalog.js`, and register the class in `registry.js`. Home, the pause menu, results and Trophies pick it up. Give it a cover in `js/ui/keyart.js`, and a `pad` if fingers need buttons.

In the browser console, `window.playmagic` is the live app object.

## Tests

```bash
npm test                  # unit tests, the gesture tests and the site check (no dependencies)
npm run e2e               # plays every game and every Wonderland world in an installed Chrome or Edge
npm run e2e -- --vision   # also loads the hand and face models in the tracking worker (needs network)
```

The gesture tests drive the hand tracker with a synthetic, noisy hand and check steadiness, lag, pinches and swipes. The site check makes sure every import exists and nothing is unused; run `node tests/site.test.mjs --fix` after adding or removing a file to refresh the preload list in `index.html`. Set `BROWSER=/path/to/chrome` to pick the browser for the end-to-end run.

## Tips

Light your face from the front and keep your hand about an arm's length from the camera. Neon Rails needs enough space to step sideways and jump.

Created by Atresh Somayajula.
