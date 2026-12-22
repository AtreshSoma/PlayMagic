// ---------------------------------------------------------------------------
// The three PlayMagic themes. One switch changes everything together: the page
// (light or dark), every game's painted world, the characters, the particles
// and the Home music.
//   ui        'light' | 'dark'  page palette (css/playmagic.css, [data-theme])
//   accent    glow colour used inside games    iris  scene-change colour
// ---------------------------------------------------------------------------
export const THEMES = {
  day: {
    key: 'day', name: 'Daylight', glyph: '☀', tagline: 'Blue skies and sunny worlds', ui: 'light',
    accent: '#ffd166', accent2: '#5cc8ff', iris: '#2f7fe6',
    particles: ['#ffd166', '#ff7aa8', '#6fd6ff', '#ffffff'], kind: 0,
    swatch: ['#8ecbff', '#ffffff', '#ffd166'],
  },
  night: {
    key: 'night', name: 'Midnight', glyph: '☾', tagline: 'Moonlight, stars and neon', ui: 'dark',
    accent: '#ffd98a', accent2: '#9a8cff', iris: '#070a1f',
    particles: ['#ffe2a0', '#b9a8ff', '#ffffff', '#86b6ff'], kind: 0,
    swatch: ['#0b1036', '#4b3fb5', '#ffd98a'],
  },
  xmas: {
    key: 'xmas', name: 'Christmas', glyph: '❄', tagline: 'Snow, sleigh bells and Santa hats', ui: 'dark',
    accent: '#ffd98a', accent2: '#ff6b6b', iris: '#0c3b2e',
    particles: ['#ffffff', '#ffd98a', '#ff6b6b', '#7ee0a1'], kind: 0,
    swatch: ['#c62736', '#12513f', '#ffffff'],
  },
};
export const THEME_ORDER = ['day', 'night', 'xmas'];

/** Before anyone picks a theme: Christmas through December, Daylight otherwise. */
export const seasonalTheme = (d = new Date()) => (d.getMonth() === 11 ? 'xmas' : 'day');

export const INTENSITIES = [
  { key: 'subtle', label: 'Calm', mult: 0.55 },
  { key: 'radiant', label: 'Sparkly', mult: 1 },
  { key: 'torrent', label: 'Extra sparkly', mult: 1.7 },
];

export const MIRROR_MODES = [
  { key: 'full', label: 'See yourself', glyph: '◉' },
  { key: 'ethereal', label: 'Soft outline', glyph: '◐' },
  { key: 'void', label: 'Hidden', glyph: '○' },
];
