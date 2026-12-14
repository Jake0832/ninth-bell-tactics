// ai.js — enemy planning: approach, focus the frail, mend allies, toll the bell.
// Returns a list of steps main.js animates one at a time: {unit, path, action, targetId}.
import { alive, reachable, pathTo, canHit, dist, key } from './state.js';
import { forecast } from './combat.js';

function bestTileToward(s, u, goal) {
  const reach = reachable(s, u);
  let best = null;
  for (const node of reach.values()) {
    const d = Math.abs(node.x - goal.x) + Math.abs(node.y - goal.y);
    const inRange = canHit(s, u, goal, node) ? 0 : 1;
    const score = inRange * 100 + d * 4 + node.cost;
    if (!best || score < best.score) best = { node, score };
  }
  return best ? pathTo(reach, best.node.x, best.node.y) : [{ x: u.x, y: u.y }];
}

function pickTarget(s, u, from) {
  const heroes = alive(s, 'hero').filter((h) => canHit(s, u, h, from));
  if (!heroes.length) return null;
  // Focus fire: lowest effective HP first, menders are worth extra grief.
  heroes.sort((a, b) => {
    const av = a.hp + a.shield - (a.cls === 'mender' ? 9 : 0) - (a.cls === 'mage' ? 4 : 0);
    const bv = b.hp + b.shield - (b.cls === 'mender' ? 9 : 0) - (b.cls === 'mage' ? 4 : 0);
    return av - bv;
  });
  return heroes[0];
}

export function planEnemyTurn(s) {
  const steps = [];
  const foes = alive(s, 'foe');
  // Simulate positions so later foes path around earlier ones.
  const ghost = { ...s, units: s.units.map((u) => ({ ...u })) };
  const gById = (id) => ghost.units.find((u) => u.id === id);

  for (const foe of foes) {
    const g = gById(foe.id);
    if (g.hp <= 0) continue;
    const heroes = alive(ghost, 'hero');
    if (!heroes.length) break;

    // Ash Priest mends the most wounded ally in reach instead of attacking.
    if (g.cls === 'priest' && g.cd === 0) {
      const hurt = alive(ghost, 'foe').filter((a) => a.hp < a.maxHp - 6 && dist(g, a) <= 3)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (hurt) {
        const path = dist(g, hurt) <= 2 ? [{ x: g.x, y: g.y }] : bestTileToward(ghost, g, hurt);
        const end = path[path.length - 1];
        g.x = end.x; g.y = end.y;
        steps.push({ unitId: foe.id, path, action: 'skill', targetId: hurt.id });
        continue;
      }
    }

    // Bellkeeper tolls when heroes crowd him; brute slams adjacent heroes.
    if ((g.cls === 'keeper' || g.cls === 'brute') && g.cd === 0) {
      const near = heroes.filter((h) => dist(g, h) <= (g.cls === 'keeper' ? 2 : 1));
      if (near.length >= (g.cls === 'keeper' ? 2 : 1)) {
        steps.push({ unitId: foe.id, path: [{ x: g.x, y: g.y }], action: 'skill', targetId: null });
        continue;
      }
    }

    // Otherwise: move toward the frailest reachable hero, then strike if able.
    const sorted = [...heroes].sort((a, b) => (a.hp - (a.cls === 'mender' ? 8 : 0)) - (b.hp - (b.cls === 'mender' ? 8 : 0)));
    let chosen = null;
    for (const h of sorted) {
      const path = bestTileToward(ghost, g, h);
      const end = path[path.length - 1];
      if (canHit(ghost, g, h, end)) { chosen = { path, target: h }; break; }
      if (!chosen) chosen = { path, target: null };
    }
    const end = chosen.path[chosen.path.length - 1];
    g.x = end.x; g.y = end.y;
    const target = pickTarget(ghost, g, end);
    if (target && g.cls === 'crossbow' && g.cd === 0 && forecast(ghost, g, target).lethal === false && target.move >= 6) {
      steps.push({ unitId: foe.id, path: chosen.path, action: 'skill', targetId: target.id });
    } else {
      steps.push({ unitId: foe.id, path: chosen.path, action: target ? 'attack' : 'wait', targetId: target ? target.id : null });
    }
    void key;
  }
  return steps;
}
