// state.js — game state, unit factory, movement ranges, sight lines, turn order.
import { CLASSES, COLS, ROWS, TERRAIN, PLAYER_ORDER } from './config.js';
import { MAPS } from './maps.js';

let nextId = 1;

export function makeUnit(cls, side, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, side, x, y, px: x, py: y,
    name: c.name, hp: c.hp, maxHp: c.hp, shield: 0,
    move: c.move, minR: c.minR, maxR: c.maxR, atk: c.atk, def: c.def, hit: c.hit,
    cd: 0, acted: false, moved: false, burn: 0, slow: 0, dashBonus: 0, flash: 0,
  };
}

export function createGame(mapIndex = 0, seed = 9) {
  const map = MAPS[mapIndex];
  const units = [];
  PLAYER_ORDER.forEach((cls, i) => units.push(makeUnit(cls, 'hero', map.heroes[i][0], map.heroes[i][1])));
  map.foes.forEach(([cls, x, y]) => units.push(makeUnit(cls, 'foe', x, y)));
  return {
    mapIndex, map, grid: map.grid, units,
    turn: 1, phase: 'player', selectedId: units[0].id, hover: null,
    mode: 'move', banner: map.title, bannerT: 2.2, log: ['Dusk. The ninth bell has not rung — yet.'],
    fx: [], anim: null, busy: false, over: null, kills: 0, seed,
    undo: null, sound: false, startedAt: Date.now(), totalTurns: 0,
  };
}

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const terrainAt = (s, x, y) => (inBoard(x, y) ? s.grid[y][x] : 'R');
export const unitAt = (s, x, y) => s.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
export const byId = (s, id) => s.units.find((u) => u.id === id) || null;
export const alive = (s, side) => s.units.filter((u) => u.side === side && u.hp > 0);
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function rng(s) {
  s.seed = (s.seed * 1103515245 + 12345) % 2147483648;
  return s.seed / 2147483648;
}

export function effectiveMove(u) {
  return Math.max(1, u.move - (u.slow > 0 ? 2 : 0) + u.dashBonus);
}

export function rangeOf(s, u) {
  const bonus = terrainAt(s, u.x, u.y) === 'H' && u.maxR > 1 ? 1 : 0;
  return { min: u.minR, max: u.maxR + bonus };
}

// Dijkstra over terrain costs; foes block, allies can be passed but not stopped on.
export function reachable(s, u) {
  const budget = effectiveMove(u);
  const best = new Map([[key(u.x, u.y), { x: u.x, y: u.y, cost: 0, prev: null }]]);
  const queue = [best.get(key(u.x, u.y))];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const t = TERRAIN[terrainAt(s, x, y)];
      if (t.cost > 90) continue;
      const occ = unitAt(s, x, y);
      if (occ && occ.side !== u.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > budget) continue;
      const k = key(x, y);
      if (!best.has(k) || cost < best.get(k).cost) {
        const node = { x, y, cost, prev: cur };
        best.set(k, node);
        queue.push(node);
      }
    }
  }
  for (const [k, node] of [...best]) {
    const occ = unitAt(s, node.x, node.y);
    if (occ && occ.id !== u.id) best.delete(k);
  }
  return best;
}

export function pathTo(reach, x, y) {
  let node = reach.get(key(x, y));
  if (!node) return null;
  const path = [];
  while (node) { path.unshift({ x: node.x, y: node.y }); node = node.prev; }
  return path;
}

// Bresenham sight line; ruin walls block ranged attacks.
export function hasSight(s, a, b) {
  let x = a.x, y = a.y;
  const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1, sy = a.y < b.y ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 40; guard++) {
    if (x === b.x && y === b.y) return true;
    if (!(x === a.x && y === a.y) && terrainAt(s, x, y) === 'R') return false;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
  return true;
}

export function attackTiles(s, u, from = u) {
  const r = rangeOf(s, { ...u, x: from.x, y: from.y });
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - from.x) + Math.abs(y - from.y);
    if (d >= r.min && d <= r.max && hasSight(s, from, { x, y })) tiles.push({ x, y });
  }
  return tiles;
}

export function canHit(s, u, target, from = u) {
  const r = rangeOf(s, { ...u, x: from.x, y: from.y });
  const d = Math.abs(target.x - from.x) + Math.abs(target.y - from.y);
  return d >= r.min && d <= r.max && hasSight(s, from, target);
}

// Initiative strip: heroes first in class order, then foes, acted units dimmed.
export function turnOrder(s) {
  const heroes = alive(s, 'hero');
  const foes = alive(s, 'foe');
  return [...heroes, ...foes];
}

export function pushLog(s, line) {
  s.log.unshift(line);
  if (s.log.length > 5) s.log.length = 5;
}
