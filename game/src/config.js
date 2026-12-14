// config.js — board geometry, terrain rules, and every unit class in The Ninth Bell.
export const COLS = 10;
export const ROWS = 8;
export const TILE = 76;
export const BOARD_X = 24;
export const BOARD_Y = 74;
export const PANEL_X = 812;
export const W = 1280;
export const H = 720;

export const TERRAIN = {
  '.': { name: 'Cobbles', cost: 1, cover: 0, note: 'Open street' },
  F: { name: 'Bellwood', cost: 2, cover: 25, note: 'Cover: -25 hit, move cost 2' },
  H: { name: 'High steps', cost: 1, cover: 0, note: '+1 range, +15 hit from above' },
  W: { name: 'Shallows', cost: 2, cover: 0, note: 'Move cost 2, douses burning' },
  R: { name: 'Ruin wall', cost: 99, cover: 0, note: 'Blocks movement and sight' },
  T: { name: 'Bell steps', cost: 1, cover: 10, note: 'Objective ground, light cover' },
};

export const CLASSES = {
  shield: {
    name: 'Shieldbearer', short: 'SH', hp: 34, move: 4, minR: 1, maxR: 1, atk: 10, def: 5, hit: 88,
    skill: 'Shield Wall', skillCd: 3, color: '#2ec4b6', dark: '#14665e',
    blurb: 'A door with legs. Holds the line.',
    skillText: 'Adjacent allies gain a 8 HP shield.',
  },
  bow: {
    name: 'Longbow', short: 'LB', hp: 22, move: 4, minR: 2, maxR: 4, atk: 11, def: 2, hit: 84,
    skill: 'Volley', skillCd: 3, color: '#ffd166', dark: '#9a6b14',
    blurb: 'Arrows fall like late rain.',
    skillText: 'Rain arrows on a 3x3 area at range 2-4.',
  },
  mage: {
    name: 'Ember Mage', short: 'EM', hp: 20, move: 4, minR: 2, maxR: 3, atk: 13, def: 1, hit: 82,
    skill: 'Fireball', skillCd: 3, color: '#ff7b54', dark: '#93350f',
    blurb: 'Carries the ninth bell\'s last ember.',
    skillText: '3x3 blast; survivors burn for 2 turns.',
  },
  skirm: {
    name: 'Skirmisher', short: 'SK', hp: 24, move: 6, minR: 1, maxR: 1, atk: 12, def: 2, hit: 90,
    skill: 'Dash', skillCd: 2, color: '#7bd88f', dark: '#2c6e3e',
    blurb: 'First through the gap, last to be seen.',
    skillText: '+3 move now; next hit from behind +6.',
  },
  mender: {
    name: 'Mender', short: 'ME', hp: 21, move: 4, minR: 1, maxR: 2, atk: 6, def: 2, hit: 85,
    skill: 'Mend', skillCd: 2, color: '#f4f1de', dark: '#8a7f5c',
    blurb: 'Sews people the way others sew coats.',
    skillText: 'Heal an ally 14 HP and cleanse burning.',
  },
  skeleton: {
    name: 'Hollow Soldier', short: 'HS', hp: 20, move: 4, minR: 1, maxR: 1, atk: 9, def: 2, hit: 80,
    skill: 'Rattle', skillCd: 3, color: '#c9c2e8', dark: '#5b5480',
    blurb: 'It still salutes the empty tower.',
    skillText: 'Shakes its ribs; no real effect.',
  },
  crossbow: {
    name: 'Grave Archer', short: 'GA', hp: 18, move: 4, minR: 2, maxR: 3, atk: 10, def: 1, hit: 82,
    skill: 'Pinning Bolt', skillCd: 3, color: '#b388eb', dark: '#5e3a8c',
    blurb: 'Counts heartbeats, then stops them.',
    skillText: 'A bolt that slows its target.',
  },
  brute: {
    name: 'Bell Brute', short: 'BB', hp: 38, move: 3, minR: 1, maxR: 1, atk: 14, def: 3, hit: 76,
    skill: 'Toll Slam', skillCd: 3, color: '#ef476f', dark: '#8c1d3f',
    blurb: 'Half ogre, half church furniture.',
    skillText: 'Slams the ground beside it.',
  },
  priest: {
    name: 'Ash Priest', short: 'AP', hp: 19, move: 4, minR: 1, maxR: 2, atk: 7, def: 1, hit: 80,
    skill: 'Ash Mend', skillCd: 2, color: '#e0aaff', dark: '#6d28a8',
    blurb: 'Prays backwards, and it works.',
    skillText: 'Heals a wounded ally 12 HP.',
  },
  keeper: {
    name: 'Hollow Bellkeeper', short: 'BK', hp: 56, move: 3, minR: 1, maxR: 2, atk: 15, def: 4, hit: 84,
    skill: 'Ninth Toll', skillCd: 3, color: '#ff3860', dark: '#7a0c2e',
    blurb: 'He rang the bell. The bell rang back.',
    skillText: 'Tolls: hits every hero within 2 tiles.',
  },
};

export const PLAYER_ORDER = ['shield', 'bow', 'mage', 'skirm', 'mender'];
