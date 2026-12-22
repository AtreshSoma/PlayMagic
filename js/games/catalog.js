// ---------------------------------------------------------------------------
// Game catalog: pure metadata for every game, in Home order. No imports, so
// any module can read it without pulling in game code. Classes are attached
// in games/registry.js; the cover art lives in ui/keyart.js under the same id.
//   accent   in-game accent colour     group   Home filter (GROUPS below)
//   needs    what the camera has to see
//   goals    [bronze, silver, gold] scores; leave out for free play
//   moves    captions for the game's cues, in the same order [camera, no camera, touch]
//   xmas     name / blurb while the Christmas theme is on
// ---------------------------------------------------------------------------
export const CATALOG = [
  { id: 'kingdom', group: 'motion', needs: 'One hand', name: 'Sky Kingdom', blurb: 'Run, leap and stomp across islands in the sky.', cue: 'flick', accent: '#a6f59a', goals: [900, 2700, 5000],
    moves: [['Lean your hand to run', 'Run'], ['Flick up to jump', 'Jump, twice for double'], ['Peace sign throws sparks', 'Throw sparks']],
    how: 'Hand right of centre = run right · flick up to jump (twice for a double jump) · peace sign throws sparks', howMouse: '← → run · ↑ or Space jump · P sparks' },
  { id: 'delivery', group: 'motion', needs: 'One hand', name: 'Sky Delivery', blurb: 'Fly low, aim well and drop presents down the chimneys.', tag: 'New', cue: 'flick', accent: '#ffd166', goals: [400, 1200, 2600],
    xmas: { name: 'Santa’s Sleigh', blurb: 'Fly the sleigh and drop presents down the chimneys.' },
    moves: [['Hand up and down to fly', 'Fly up and down'], ['Pinch to drop', 'Drop a present']],
    how: 'Move your hand up and down to fly · pinch to drop a present into a glowing chimney', howMouse: 'Move the mouse up and down, or ↑ ↓ · click or Space drops a present' },
  { id: 'pegs', group: 'arcade', needs: 'One hand', name: 'Peg Party', blurb: 'Pull back, let go and bounce through a picture made of pegs.', tag: 'New', cue: 'pinch', accent: '#ffd166', goals: [1500, 4000, 9000],
    xmas: { blurb: 'Pull back, let go and bounce through the Christmas tree.' },
    moves: [['Pinch', 'Press'], ['Pull back', 'Pull back'], ['Let go', 'Let go']],
    how: 'Pinch, pull back like a slingshot, then let go · a quick pinch shoots where you point', howMouse: 'Press, pull back, let go · or ← → and Space' },
  { id: 'archer', group: 'arcade', needs: 'One or two hands', name: 'Star Archer', blurb: 'Pull back your bow and pop the drifting lanterns.', tag: 'New', cue: 'pinch', accent: '#ffc27a', goals: [400, 1300, 2800],
    xmas: { blurb: 'Pull back your bow and pop the drifting baubles.' },
    moves: [['Pinch the string', 'Press'], ['Pull back, let go', 'Pull back, let go'], ['Or use two hands', '']],
    how: 'Pinch, pull back and let go to shoot · or hold up one hand as the bow and pull with the other · watch the wind', howMouse: 'Press, pull back and let go · watch the wind' },
  { id: 'slice', group: 'arcade', needs: 'One hand', name: 'Comet Slice', blurb: 'Swipe through flying fruit. Mind the bombs.', cue: 'swipe', accent: '#ffb46b', goals: [650, 2000, 3700],
    xmas: { blurb: 'Swipe through flying baubles and presents. Mind the bombs.' },
    moves: [['Swipe fast to slice', 'Swipe fast to slice'], ['Any hand shape works', 'No click needed', 'Several at once for more']],
    how: 'Swipe your hand through the fruit · avoid the dark bombs', howMouse: 'Swipe the mouse (or a finger) through the fruit' },
  { id: 'rails', group: 'motion', needs: 'Whole body', name: 'Neon Rails', blurb: 'Step, jump and duck. Your whole body is the controller.', cue: 'bodyJump', accent: '#ff9be0', goals: [1300, 3900, 7200],
    moves: [['Step left or right', 'Switch rails'], ['Jump over barriers', 'Jump'], ['Crouch under bars', 'Slide']],
    how: 'Step left or right to switch rails · jump over barriers · crouch to slide', howMouse: '← → switch rails · ↑ or Space jump · ↓ slide (or swipe)' },
  { id: 'rally', group: 'motion', needs: 'Two hands', name: 'Nebula Rally', blurb: 'Hold an invisible steering wheel and race three laps.', cue: 'twoPalms', accent: '#ffc46b', goals: [900, 2800, 5100],
    moves: [['Hold up both hands', 'Steer'], ['Turn them like a wheel', 'Or steer with the mouse', 'Three laps to win'], ['Pinch to use an item', 'Use your item']],
    how: 'Hold both hands like a steering wheel and turn · pinch to use an item', howMouse: '← → steer · Space uses your item' },
  { id: 'runner', group: 'arcade', needs: 'One hand', name: 'Starlight Run', blurb: 'Dodge, jump and collect stars on an endless road.', cue: 'steer', accent: '#8ff1ff', goals: [1000, 3300, 6000],
    moves: [['Hand picks the lane', 'Change lanes'], ['Flick up to jump', 'Jump'], ['Or tilt your head', 'Or move the mouse', 'Grab the stars']],
    how: 'Move your hand left or right to change lanes · flick it up to jump', howMouse: '← → or move the mouse to change lanes · ↑ or click to jump' },
  { id: 'beat', group: 'music', needs: 'Two hands', name: 'Beat Bloom', blurb: 'Touch each pad as its note lands. You play the tune.', cue: 'reach', accent: '#ff9be0', goals: [1000, 3100, 5700],
    moves: [['Touch the pad on the beat', 'Click a pad on the beat', 'Tap a pad on the beat'], ['Use both hands', 'Or play the keys', 'Keep the rhythm']],
    how: 'Touch each pad as its note lands on the ring', howMouse: 'Click the pads, or press D F J K on the beat' },
  { id: 'drums', group: 'music', needs: 'Two hands', name: 'Air Drums', blurb: 'A whole drum kit, floating in front of you. Hit it!', tag: 'New', cue: 'reach', accent: '#ffb46b',
    xmas: { blurb: 'Your own Christmas drum kit, bells and all. Hit it!' },
    moves: [['Hit down on a drum', 'Click a drum', 'Tap the drums'], ['Hit harder, play louder', 'Or play the keys', 'Use lots of fingers'], ['Nod to start the beat', 'Start or stop the beat', 'Beat button: on or off']],
    how: 'Hit down through a drum with either hand, harder for louder · nod to start or stop the beat', howMouse: 'Click the drums, or press A S Space L ; · G starts or stops the beat' },
  { id: 'keeper', group: 'motion', needs: 'Hands and head', name: 'Comet Keeper', blurb: 'Be the goalkeeper of the galaxy.', cue: 'open', accent: '#8ff1ff', goals: [600, 1800, 3400],
    moves: [['Palm on the ring', 'Pointer on the ring', 'Touch the ring'], ['Both hands for gold', 'Catch the gold ones'], ['Move your head from dark ones', 'Dodge the dark ones']],
    how: 'Put a palm on each glowing ring as its comet lands · move your head away from dark meteors', howMouse: 'Pointer on the ring as the comet lands · ← → dodge' },
  { id: 'keeperduo', group: 'motion', needs: 'Two players', name: 'Comet Keeper Duo', blurb: 'Grab a friend and guard the galaxy together.', tag: 'New', cue: 'twoPalms', accent: '#9fe8ff', goals: [700, 2200, 4200],
    moves: [['Stand side by side', 'Pointer on the ring', 'Touch the rings'], ['Every palm is a glove', ''], ['Heads away from dark ones', 'Dodge the dark ones']],
    how: 'Two players side by side · every palm blocks comets · keep both heads away from dark meteors · you share five hearts', howMouse: 'Best with the camera and a friend · with the mouse it plays like Comet Keeper' },
  { id: 'starcatcher', group: 'arcade', needs: 'Your face', name: 'Star Catcher', blurb: 'Tilt your head to catch falling stars.', cue: 'tilt', accent: '#ffe27a', goals: [550, 1600, 3000],
    moves: [['Tilt your head to catch', 'Catch left or right'], ['Or open that hand', 'Or tap a side'], ['Open your mouth to shield', 'Shield']],
    how: 'Tilt your head toward a star to catch it · open your mouth to shield', howMouse: 'Z / X or tap a side to catch · Space shields' },
  { id: 'lightmirror', group: 'puzzle', needs: 'Two hands', name: 'Light Mirror', blurb: 'Your hands are mirrors. Bend the light to the crystals.', cue: 'tiltHand', accent: '#9fe8ff', goals: [900, 2700, 4900],
    moves: [['Tilt a hand to aim', 'Turn the mirror'], ['Each hand is a mirror', 'Move the mirror'], ['Pinch to pin it', 'Pin it']],
    how: 'Your hands are mirrors: tilt them to bounce the beam', howMouse: 'Move the mirror · scroll or Q / E to turn · click to pin' },
  { id: 'gate', group: 'puzzle', needs: 'Hands and face', name: 'Gesture Gate', blurb: 'Copy the pose before it reaches the gate.', cue: 'peace', accent: '#ffb3ec', goals: [650, 1700, 3100],
    moves: [['Peace sign', 'Peace'], ['Fist', 'Fist'], ['Even a smile', 'Smile']],
    how: 'Make the pose shown on the glowing token', howMouse: 'Tap the matching pose, or H P F T 1 2' },
  { id: 'echo', group: 'puzzle', needs: 'Hands and face', name: 'Pose Echo', blurb: 'Watch the poses, then copy them in the same order.', tag: 'New', cue: 'peace', accent: '#c9a8ff', goals: [500, 2500, 7000],
    moves: [['Open hand', 'Open hand'], ['Peace sign', 'Peace sign'], ['Fist', 'Fist'], ['Thumbs up', 'Thumbs up']],
    how: 'Watch the poses light up · make them back in the same order · each round adds one more', howMouse: 'Watch, then click the pictures in order, or press H P F T' },
  { id: 'weaver', group: 'arcade', needs: 'One hand', name: 'Stardust Weaver', blurb: 'Pluck falling stars from the evening sky.', cue: 'pinch', accent: '#ffd98a', goals: [750, 2400, 4400],
    moves: [['Pinch a star', 'Click a star', 'Tap a star'], ['Swat shards, open hand', 'Sweep shards away'], ['Tilt to drift them', 'Drift them']],
    how: 'Pinch the stars · swat dark shards with an open hand', howMouse: 'Click the stars · sweep over dark shards' },
  { id: 'orchestra', group: 'music', needs: 'Hands and face', name: 'Cosmic Orchestra', blurb: 'Conduct your own music in the air.', cue: 'open', accent: '#ffd36e',
    moves: [['Left hand: chords', 'Chords'], ['Right hand: melody', 'Melody'], ['Open mouth: louder', 'Louder'], ['Nod: a beat', 'A beat']],
    how: 'Left hand chords · right hand melody · open mouth to swell · nod for a beat', howMouse: 'Left half chords · right half melody · 2 swell · Y beat' },
  { id: 'sculptor', group: 'create', needs: 'One hand', name: 'Gravity Sculptor', blurb: 'Build a solar system and set it spinning.', cue: 'flick', accent: '#c9b4ff',
    moves: [['Pinch and flick a planet', 'Launch a planet'], ['Fist: black hole', 'Black hole'], ['Open palm: supernova', 'Supernova'], ['Tilt: bend gravity', 'Bend gravity']],
    how: 'Pinch to make planets, flick to launch · fist = black hole · open palm = supernova', howMouse: 'Drag to launch · F black hole · H supernova · P freeze' },
  { id: 'puppets', group: 'create', needs: 'One or two hands', name: 'Shadow Puppets', blurb: 'Make a shape with your hand. Which animal comes out?', tag: 'New', cue: 'peace', accent: '#ffd9a0',
    xmas: { blurb: 'Make a shape with your hand. Even a reindeer may come out!' },
    moves: [['Peace sign', 'Peace sign'], ['Open hand', 'Open hand'], ['Fist', 'Fist'], ['Thumbs up', 'Thumbs up']],
    how: 'Make a hand shape and hold it: peace, open hand, fist, thumbs up, pointing or two open hands · each one calls an animal', howMouse: 'Click an animal at the top, or hold P H F T I B and move the mouse' },
];
for (const g of CATALOG) g.scored = !!g.goals;

export const GAMES = Object.fromEntries(CATALOG.map((g) => [g.id, g]));
export const SCORED_GAMES = CATALOG.filter((g) => g.scored);

/** Name and blurb for the current theme. */
export const label = (g, theme) => ({ name: g.name, blurb: g.blurb, ...(theme === 'xmas' ? g.xmas : null) });

export const MEDALS = [null, 'Bronze', 'Silver', 'Gold'];
/** 0 none · 1 bronze · 2 silver · 3 gold */
export const medalFor = (id, score) => (GAMES[id]?.goals || []).filter((n) => score >= n).length;

/** Home filters, in order. */
export const GROUPS = [
  { id: 'all', label: 'All' },
  { id: 'motion', label: 'Get moving' },
  { id: 'arcade', label: 'Arcade' },
  { id: 'puzzle', label: 'Think' },
  { id: 'music', label: 'Music' },
  { id: 'create', label: 'Create' },
];
export const GROUP_LABEL = Object.fromEntries(GROUPS.map((g) => [g.id, g.label]));
