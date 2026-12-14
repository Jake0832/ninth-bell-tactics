// combat.js — damage forecasts, hit rolls with reasons, skills, and floating feedback.
import { CLASSES, TERRAIN } from './config.js';
import { terrainAt, unitAt, canHit, rng, pushLog, dist } from './state.js';

export function floater(s, x, y, text, color = '#fff3c4', big = false) {
  s.fx.push({ kind: 'text', x, y, text, color, big, t: 0, ttl: big ? 1.6 : 1.15 });
}

export function burst(s, x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    s.fx.push({ kind: 'spark', x, y, vx: Math.cos(a) * (0.8 + (i % 3) * 0.35), vy: Math.sin(a) * 0.8 - 0.4, color, t: 0, ttl: 0.55 });
  }
}

// The forecast panel: hit chance with every modifier named, damage, counter, kill flag.
export function forecast(s, attacker, defender) {
  const notes = [];
  let hit = attacker.hit;
  const cover = TERRAIN[terrainAt(s, defender.x, defender.y)].cover;
  if (cover) { hit -= cover; notes.push(`-${cover} ${TERRAIN[terrainAt(s, defender.x, defender.y)].name} cover`); }
  if (terrainAt(s, attacker.x, attacker.y) === 'H') { hit += 15; notes.push('+15 high ground'); }
  if (attacker.cls === 'skirm' && attacker.dashBonus > 0) notes.push('+6 backstab armed');
  hit = Math.max(15, Math.min(98, hit));
  let dmg = Math.max(1, attacker.atk - defender.def);
  if (attacker.cls === 'skirm' && attacker.dashBonus > 0) dmg += 6;
  const crit = 10;
  const counter = canHit(s, defender, attacker)
    ? Math.max(1, Math.round((defender.atk - attacker.def) * 0.7)) : 0;
  return {
    hit, dmg, crit, counter, notes,
    lethal: dmg >= defender.hp + defender.shield,
    defenderName: defender.name, attackerName: attacker.name,
  };
}

export function dealDamage(s, target, amount, sourceName) {
  let left = amount;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, left);
    target.shield -= absorbed;
    left -= absorbed;
    if (absorbed) floater(s, target.x, target.y - 0.55, `shield -${absorbed}`, '#9be7ff');
  }
  target.hp = Math.max(0, target.hp - left);
  target.flash = 0.35;
  if (target.hp <= 0) {
    floater(s, target.x, target.y - 0.4, 'FALLEN', '#ff8fa3', true);
    burst(s, target.x, target.y, '#e8dff5', 18);
    pushLog(s, `${target.name} falls${sourceName ? ' to ' + sourceName : ''}.`);
    if (target.side === 'foe') s.kills++;
  }
  return left;
}

export function resolveAttack(s, attacker, defender) {
  const f = forecast(s, attacker, defender);
  const roll = Math.floor(rng(s) * 100) + 1;
  burst(s, defender.x, defender.y, CLASSES[attacker.cls].color, 8);
  if (roll > f.hit) {
    const why = f.notes.length ? f.notes.join(', ') : 'the dusk swallowed it';
    floater(s, defender.x, defender.y - 0.45, 'MISS', '#cfd8ff', true);
    floater(s, defender.x, defender.y + 0.25, why, '#aebaff');
    pushLog(s, `${attacker.name} misses ${defender.name} (${roll} > ${f.hit}: ${why}).`);
    return { hit: false, dmg: 0, forecast: f };
  }
  const crit = roll <= f.crit;
  const dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
  floater(s, defender.x, defender.y - 0.45, crit ? `CRIT -${dmg}` : `-${dmg}`, crit ? '#ffd166' : '#ffe9a8', crit);
  dealDamage(s, defender, dmg, attacker.name);
  pushLog(s, `${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' (critical)' : ''}.`);
  if (attacker.cls === 'skirm') attacker.dashBonus = 0;
  // Counterattack if the defender survives and can reach back.
  if (defender.hp > 0 && f.counter > 0 && rng(s) < 0.85) {
    floater(s, attacker.x, attacker.y - 0.45, `counter -${f.counter}`, '#ffb3c1');
    dealDamage(s, attacker, f.counter, defender.name);
    pushLog(s, `${defender.name} counters for ${f.counter}.`);
  }
  return { hit: true, dmg, crit, forecast: f };
}

function areaUnits(s, cx, cy, side) {
  const out = [];
  for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
    const u = unitAt(s, x, y);
    if (u && (!side || u.side === side)) out.push(u);
  }
  return out;
}

// Skills return a log line; targeting rules live in main.js / ai.js.
export function useSkill(s, u, target) {
  const c = CLASSES[u.cls];
  u.cd = c.skillCd;
  if (u.cls === 'shield') {
    let n = 0;
    for (const a of s.units) {
      if (a.side === 'hero' && a.hp > 0 && dist(u, a) <= 1) { a.shield = Math.max(a.shield, 8); n++; floater(s, a.x, a.y - 0.5, 'SHIELD +8', '#9be7ff'); }
    }
    burst(s, u.x, u.y, '#9be7ff', 16);
    pushLog(s, `Shield Wall: ${n} heroes shielded.`);
    return true;
  }
  if (u.cls === 'skirm') {
    u.dashBonus = 3;
    u.moved = false;
    floater(s, u.x, u.y - 0.5, 'DASH +3 MOVE', '#7bd88f', true);
    pushLog(s, 'Skirmisher dashes; backstab armed (+6).');
    return true;
  }
  if (u.cls === 'mender' || u.cls === 'priest') {
    if (!target) return false;
    const amount = u.cls === 'mender' ? 14 : 12;
    target.hp = Math.min(target.maxHp, target.hp + amount);
    target.burn = 0;
    floater(s, target.x, target.y - 0.5, `+${amount} HP`, '#b8f7c1', true);
    burst(s, target.x, target.y, '#b8f7c1', 12);
    pushLog(s, `${u.name} mends ${target.name} for ${amount}.`);
    return true;
  }
  if (u.cls === 'bow' || u.cls === 'mage') {
    if (!target) return false;
    const foes = areaUnits(s, target.x, target.y, u.side === 'hero' ? 'foe' : 'hero');
    const color = u.cls === 'mage' ? '#ff7b54' : '#ffd166';
    for (let y = target.y - 1; y <= target.y + 1; y++) for (let x = target.x - 1; x <= target.x + 1; x++) {
      s.fx.push({ kind: 'tile', x, y, color, t: 0, ttl: 0.8 });
    }
    floater(s, target.x, target.y - 1.15, u.cls === 'mage' ? 'FIREBALL!' : 'VOLLEY!', color, true);
    for (const f of foes) {
      const dmg = u.cls === 'mage' ? 11 : 8;
      floater(s, f.x, f.y - 0.45, `-${dmg}`, '#ffe9a8');
      dealDamage(s, f, dmg, c.skill);
      if (u.cls === 'mage' && f.hp > 0 && terrainAt(s, f.x, f.y) !== 'W') f.burn = 2;
    }
    pushLog(s, `${c.skill} hits ${foes.length} ${foes.length === 1 ? 'enemy' : 'enemies'}${u.cls === 'mage' ? '; survivors burn' : ''}.`);
    return true;
  }
  if (u.cls === 'keeper') {
    const heroes = s.units.filter((a) => a.side === 'hero' && a.hp > 0 && dist(u, a) <= 2);
    floater(s, u.x, u.y - 0.8, 'THE NINTH TOLL', '#ff3860', true);
    burst(s, u.x, u.y, '#ff3860', 26);
    for (const h of heroes) { floater(s, h.x, h.y - 0.45, '-9', '#ffb3c1'); dealDamage(s, h, 9, 'the Ninth Toll'); }
    pushLog(s, `The Bellkeeper tolls; ${heroes.length} heroes reel.`);
    return true;
  }
  if (u.cls === 'brute') {
    const heroes = s.units.filter((a) => a.side === 'hero' && a.hp > 0 && dist(u, a) <= 1);
    floater(s, u.x, u.y - 0.6, 'TOLL SLAM', '#ef476f', true);
    for (const h of heroes) dealDamage(s, h, 7, 'Toll Slam');
    pushLog(s, 'Bell Brute slams the cobbles.');
    return true;
  }
  if (u.cls === 'crossbow' && target) {
    target.slow = 2;
    floater(s, target.x, target.y - 0.5, 'SLOWED', '#e0aaff', true);
    dealDamage(s, target, 5, 'Pinning Bolt');
    pushLog(s, `Pinning Bolt slows ${target.name}.`);
    return true;
  }
  floater(s, u.x, u.y - 0.5, c.skill.toUpperCase(), CLASSES[u.cls].color);
  pushLog(s, `${u.name} uses ${c.skill}.`);
  return true;
}

export function tickStatuses(s, side) {
  for (const u of s.units) {
    if (u.side !== side || u.hp <= 0) continue;
    if (u.burn > 0) {
      if (terrainAt(s, u.x, u.y) === 'W') { u.burn = 0; floater(s, u.x, u.y - 0.5, 'DOUSED', '#9be7ff'); }
      else { floater(s, u.x, u.y - 0.5, 'BURN -3', '#ff9e6e'); dealDamage(s, u, 3, 'burning'); u.burn--; }
    }
    if (u.slow > 0) u.slow--;
    if (u.cd > 0) u.cd--;
  }
}
