/*!
 * Yutnori Classic — configuration
 * ---------------------------------------------------------------------------
 * Everything a buyer normally wants to change lives here: brand name, colours,
 * team names, rule switches, AI strength, audio level and default language.
 * No build step: edit this file and reload the page.
 */

export const CONFIG = {
  /* Shown in the header and in the browser tab. */
  brand: {
    name: 'Yutnori Classic',
    tagline: 'Korean traditional board game — HTML5 Canvas',
    footerNote: 'Built with plain HTML, CSS and vanilla JavaScript. No libraries.'
  },

  /* 'auto' follows the browser language, or force 'en' / 'ko'. */
  locale: 'auto',

  /* 2 to 4 seats. Each seat is a team on this board. */
  players: 2,

  seats: [
    { name: 'Blue', korean: '청팀', color: '#2f6fdb', light: '#a9c8ff', dark: '#1b4ba3' },
    { name: 'Red', korean: '홍팀', color: '#d0453f', light: '#ffb3ad', dark: '#9c2621' },
    { name: 'Green', korean: '녹팀', color: '#2f8f63', light: '#a5e0c3', dark: '#1c6544' },
    { name: 'Gold', korean: '황팀', color: '#c08a1e', light: '#f3d79a', dark: '#8a5f0c' }
  ],

  /* Seats played by the computer, and how hard it plays. */
  ai: {
    seats: [false, true],
    difficulty: 'hard' // 'easy' | 'normal' | 'hard'
  },

  /* Traditional rules, all switchable from the settings panel. */
  rules: {
    piecesPerPlayer: 4,
    backDo: true,
    captureBonus: 1,
    exactFinish: false,
    stickBias: 0.5,
    maxExtraThrows: 5
  },

  /* Look of the board. Themes are also exposed as CSS variables. */
  theme: 'hanji', // 'hanji' | 'indigo' | 'dancheong'
  themes: {
    hanji: {
      paper: '#f6efe1',
      paperEdge: '#e4d6bd',
      line: '#8a7355',
      station: '#fffaf0',
      stationStroke: '#b6a184',
      center: '#c8a165',
      label: '#6b5942',
      hint: '#2f6fdb',
      shadow: 'rgba(80, 60, 30, 0.18)',
      mat: '#e8dcc4'
    },
    indigo: {
      paper: '#141a2e',
      paperEdge: '#0c1020',
      line: '#6e7fbf',
      station: '#202a48',
      stationStroke: '#4a5a94',
      center: '#8d6bd8',
      label: '#a9b6e6',
      hint: '#69d2ff',
      shadow: 'rgba(0, 0, 0, 0.45)',
      mat: '#1b2340'
    },
    dancheong: {
      paper: '#fbf3e4',
      paperEdge: '#e8d2b0',
      line: '#1f6b60',
      station: '#fffdf6',
      stationStroke: '#2f8f7f',
      center: '#e0673f',
      label: '#1f5f56',
      hint: '#c0392b',
      shadow: 'rgba(60, 40, 20, 0.2)',
      mat: '#eee0c8'
    }
  },

  board: {
    showStationNames: true,
    showLabels: true,
    showRoutes: true,
    animateSticks: true
  },

  audio: {
    enabled: true,
    volume: 0.55
  },

  /* Speed of the little animations, in milliseconds. */
  timing: {
    stickThrow: 640,
    step: 145,
    capture: 380,
    aiThink: 420
  },

  /* Your own links. Leave a URL empty to hide the line from the footer. */
  links: {
    author: 'https://github.com/ydnhayla',
    support: ''
  }
};
