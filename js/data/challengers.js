// The Rival Spirits: fictional players that pre-populate the leaderboard (clearly labelled as
// such in the UI, so nobody mistakes them for real people).
export const CHALLENGERS = [
  { name: 'Seren Valemont', city: 'Cardiff', emblem: '☽', scores: { weaver: 5210, constellations: 2480, echoes: 3120 } },
  { name: 'Kaito Mizuhara', city: 'Sapporo', emblem: '✶', scores: { weaver: 4870, constellations: 2610, echoes: 2760 } },
  { name: 'Amara Okafor', city: 'Lagos', emblem: '❂', scores: { weaver: 4420, constellations: 2050, echoes: 2990 } },
  { name: 'Ilse Brandvold', city: 'Tromsø', emblem: '❖', scores: { weaver: 3960, constellations: 2330, echoes: 2210 } },
  { name: 'Mateo Quispe', city: 'Cusco', emblem: '☄', scores: { weaver: 3610, constellations: 1890, echoes: 2540 } },
  { name: 'Noor Haddad', city: 'Amman', emblem: '✧', scores: { weaver: 3240, constellations: 2170, echoes: 1980 } },
  { name: 'Elif Kaya', city: 'İzmir', emblem: '◈', scores: { weaver: 2980, constellations: 1720, echoes: 2310 } },
  { name: 'Rafael Duarte', city: 'Porto', emblem: '⚝', scores: { weaver: 2650, constellations: 1560, echoes: 1840 } },
  { name: 'Mei-Lin Zhou', city: 'Chengdu', emblem: '✺', scores: { weaver: 2390, constellations: 1980, echoes: 1620 } },
  { name: 'Aroha Ngata', city: 'Rotorua', emblem: '❂', scores: { weaver: 2110, constellations: 1340, echoes: 1710 } },
  { name: 'Priya Raman', city: 'Chennai', emblem: '✶', scores: { weaver: 1870, constellations: 1450, echoes: 1390 } },
  { name: 'Leon Hartmann', city: 'Leipzig', emblem: '⟁', scores: { weaver: 1520, constellations: 1120, echoes: 1210 } },
  { name: 'Sofía Arriaga', city: 'Montevideo', emblem: '☽', scores: { weaver: 1240, constellations: 980, echoes: 1060 } },
  { name: 'Tomasz Wilk', city: 'Kraków', emblem: '✧', scores: { weaver: 960, constellations: 760, echoes: 880 } },
];

// Scores for the newer games. Each game has its own score scale (Beat Bloom multiplies every
// note, Neon Rails counts metres…), so the top Rival Spirit is pinned to a strong-but-beatable
// run measured for that game, and every other spirit keeps the same skill profile below it.
// (Before, all games were derived from Weaver's numbers: a first-place Rally or a decent Beat
// run ranked #1 at once, while other boards were out of reach.)
const TOP = { lightmirror: 6200, gate: 4200, starcatcher: 3400, slice: 4600, runner: 6800, beat: 52000, rails: 7400, kingdom: 3600, rally: 8600, keeper: 4800, echo: 3200, keeperduo: 6400, archer: 3000 };
const W0 = CHALLENGERS[0].scores.weaver, E0 = CHALLENGERS[0].scores.echoes;
for (const c of CHALLENGERS) {
  const skill = 0.7 * (c.scores.weaver / W0) + 0.3 * (c.scores.echoes / E0); // 1 for the top spirit
  for (const [g, top] of Object.entries(TOP)) c.scores[g] = Math.round((top * skill) / 10) * 10;
}

export { GAMES } from '../games/catalog.js';

/** 1-based rank of a score among the challengers. */
export function rankFor(game, score) {
  return CHALLENGERS.filter((c) => (c.scores[game] || 0) > score).length + 1;
}
