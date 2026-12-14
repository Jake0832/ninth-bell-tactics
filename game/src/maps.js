// maps.js — the three dusk maps: terrain grids, spawns, and objectives.
// Terrain letters: . cobbles, F bellwood, H high steps, W shallows, R ruin wall, T bell steps.
export const MAPS = [
  {
    title: 'Map 1 · The Flooded Market',
    objective: 'Defeat every hollow soldier',
    grid: [
      '..F....F..',
      '.F..RR..H.',
      '....RR....',
      '.WW....FF.',
      '.WW..H....',
      '....FF..R.',
      '.H......R.',
      '..F....F..',
    ],
    heroes: [[1, 6], [0, 5], [1, 4], [2, 7], [0, 7]],
    foes: [
      ['skeleton', 8, 1], ['skeleton', 7, 3], ['crossbow', 9, 2],
      ['brute', 8, 5], ['skeleton', 6, 6], ['priest', 9, 6],
    ],
  },
  {
    title: 'Map 2 · Bellwood Crossing',
    objective: 'Cross the shallows and rout the ambush',
    grid: [
      'F..F..F..H',
      '..F.RR.F..',
      '.FF.RR..F.',
      '..WWWW..H.',
      '.HWWWW....',
      '..F....FF.',
      '.F..RR....',
      'H...RR..F.',
    ],
    heroes: [[0, 6], [1, 7], [0, 4], [2, 6], [1, 5]],
    foes: [
      ['crossbow', 8, 0], ['skeleton', 7, 2], ['skeleton', 9, 3],
      ['brute', 6, 4], ['priest', 9, 5], ['crossbow', 7, 6], ['skeleton', 5, 1],
    ],
  },
  {
    title: 'Map 3 · The Ninth Bell',
    objective: 'Defeat the Hollow Bellkeeper',
    grid: [
      '....TT....',
      '.F..TT..F.',
      '....HH....',
      '.R......R.',
      '.R..FF..R.',
      '....FF....',
      '.W......W.',
      '..F....F..',
    ],
    heroes: [[4, 7], [2, 6], [6, 6], [3, 7], [5, 7]],
    foes: [
      ['keeper', 5, 1], ['skeleton', 3, 2], ['skeleton', 6, 2],
      ['crossbow', 1, 1], ['crossbow', 8, 1], ['brute', 4, 3], ['priest', 7, 3],
    ],
  },
];
