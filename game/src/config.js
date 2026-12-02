// Neon Drift GP — every number that tunes the game lives here, in one place.
// World units are pixels on a 2400 x 1500 circuit; the canvas shows 1280 x 800 of it.
export const STEP = 1 / 60;
export const WORLD = { width: 2400, height: 1500 };
export const VIEW = { width: 1280, height: 800 };
export const LAPS = 3;
export const TRACK_HALF_WIDTH = 72;
export const BEST_KEY = 'neon-drift-gp-best';
export const COUNTDOWN_SECONDS = 3;

// The circuit's spine: control points of a closed Catmull-Rom loop. A long start straight,
// a fast right sweeper, a tight hairpin, an S-curve and a final kink back onto the straight.
export const TRACK_POINTS = [
  [420, 300], [900, 225], [1400, 255], [1880, 300], [2080, 560],
  [1960, 940], [2060, 1210], [1620, 1310], [1210, 1140], [920, 1360],
  [520, 1260], [300, 920], [290, 560],
];

// Three cars the player can pick on the title screen: each trades top speed for grip.
export const PLAYER_CARS = [
  { name: 'VOLT', color: '#22d3ee', dark: '#0e7490', topSpeed: 540, accel: 400, grip: 3.1, desc: 'Balanced — quick everywhere' },
  { name: 'EMBER', color: '#fb7185', dark: '#9f1239', topSpeed: 580, accel: 360, grip: 2.7, desc: 'Top speed — loose in corners' },
  { name: 'MOSS', color: '#a3e635', dark: '#4d7c0f', topSpeed: 505, accel: 450, grip: 3.6, desc: 'Grippy — brakes late, turns hard' },
];

// The five rivals. Skill spreads their pace; rubber-banding (in ai.js) keeps the field close.
export const RIVALS = [
  { name: 'NOVA', color: '#f472b6', dark: '#9d174d', topSpeed: 512, accel: 385, grip: 3.0 },
  { name: 'ORION', color: '#facc15', dark: '#854d0e', topSpeed: 522, accel: 375, grip: 2.9 },
  { name: 'JUNO', color: '#34d399', dark: '#065f46', topSpeed: 498, accel: 395, grip: 3.2 },
  { name: 'VEGA', color: '#fb923c', dark: '#7c2d12', topSpeed: 530, accel: 365, grip: 2.8 },
  { name: 'LYRA', color: '#a78bfa', dark: '#5b21b6', topSpeed: 490, accel: 405, grip: 3.3 },
];

// Sample indices along the loop where a boost pad sits (fractions of the loop length).
export const BOOST_PADS = [0.18, 0.52, 0.84];
