// main.js — game flow for The Ninth Bell: selection, moves, skills, enemy phase,
// map progression, win/lose, synthesized sound, and screenshot scenes.
import { CLASSES } from './config.js';
import {
  createGame, byId, unitAt, alive, reachable, pathTo, attackTiles, canHit,
  key, pushLog, dist,
} from './state.js';
import { forecast, resolveAttack, useSkill, tickStatuses, floater } from './combat.js';
import { planEnemyTurn } from './ai.js';
import { draw } from './render.js';
import { bindInput } from './input.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
document.getElementById('fallback').remove();

const params = new URLSearchParams(location.search);
let s = createGame(0, Number(params.get('seed') || 9));
let title = !params.get('scene');
let skillMode = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const selected = () => byId(s, s.selectedId);

// --- tiny WebAudio synth (off until the player asks) ---
let audio = null;
function beep(freq, dur = 0.09, type = 'triangle', gain = 0.05) {
  if (!s.sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  } catch { /* sound is decoration */ }
}
const sfx = {
  select: () => beep(660), move: () => beep(392, 0.07), hit: () => beep(180, 0.14, 'sawtooth', 0.06),
  miss: () => beep(880, 0.1, 'sine'), skill: () => { beep(523); setTimeout(() => beep(784), 70); },
  bell: () => beep(196, 0.7, 'sine', 0.09), heal: () => beep(740, 0.16, 'sine'),
};

function banner(text, seconds = 1.6) { s.banner = text; s.bannerT = seconds; }

function checkEnd() {
  if (alive(s, 'hero').length === 0) {
    s.over = 'defeat'; s.totalTurns += s.turn; banner('THE DUSK KEEPS THE BELL', 2);
    return true;
  }
  if (alive(s, 'foe').length === 0) {
    s.totalTurns += s.turn;
    if (s.mapIndex < 2) {
      const kills = s.kills, total = s.totalTurns, sound = s.sound;
      s = createGame(s.mapIndex + 1, s.seed + 17);
      s.kills = kills; s.totalTurns = total; s.sound = sound;
      banner(s.map.title + ' — heroes restored', 2.4);
      pushLog(s, 'The party catches its breath. HP restored.');
      sfx.bell();
    } else {
      s.over = 'victory'; banner('THE BELL RINGS TRUE', 2); sfx.bell();
    }
    return true;
  }
  return false;
}

function nextReadyHero() {
  const ready = alive(s, 'hero').filter((u) => !u.acted);
  if (ready.length) s.selectedId = ready[0].id;
}

function finishActivation(u) {
  u.acted = true;
  skillMode = false;
  if (!checkEnd()) nextReadyHero();
}

function animateMove(u, path) {
  if (!path || path.length < 2) { u.px = u.x; u.py = u.y; return Promise.resolve(); }
  s.busy = true;
  return new Promise((resolve) => {
    s.anim = { u, path, i: 1, t: 0, resolve };
  });
}

async function moveUnit(u, path) {
  const end = path[path.length - 1];
  s.undo = { unitId: u.id, x: u.x, y: u.y };
  u.x = end.x; u.y = end.y; u.moved = true;
  sfx.move();
  await animateMove(u, path);
  s.busy = false;
}

async function heroAttack(u, target) {
  s.busy = true;
  const res = resolveAttack(s, u, target);
  sfx[res.hit ? 'hit' : 'miss']();
  await sleep(420);
  s.busy = false;
  finishActivation(u);
}

function skillTilesFor(u) {
  if (!u || u.side !== 'hero') return null;
  if (u.cls === 'mender') {
    return alive(s, 'hero').filter((a) => dist(u, a) <= 2).map((a) => ({ x: a.x, y: a.y }));
  }
  if (u.cls === 'bow' || u.cls === 'mage') {
    const max = u.cls === 'bow' ? 4 : 3;
    const tiles = [];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 10; x++) {
      const d = Math.abs(x - u.x) + Math.abs(y - u.y);
      if (d >= 2 && d <= max) tiles.push({ x, y });
    }
    return tiles;
  }
  return null;
}

async function castSkill(u, targetTile) {
  const needsTarget = ['mender', 'bow', 'mage'].includes(u.cls);
  let target = null;
  if (needsTarget) {
    target = unitAt(s, targetTile.x, targetTile.y) || { x: targetTile.x, y: targetTile.y };
    if (u.cls === 'mender' && (!target.hp || target.side !== 'hero')) return;
  }
  s.busy = true;
  useSkill(s, u, target);
  sfx[u.cls === 'mender' ? 'heal' : 'skill']();
  await sleep(480);
  s.busy = false;
  if (u.cls === 'skirm') { skillMode = false; return; } // dash continues the activation
  finishActivation(u);
}

async function endTurn() {
  if (s.phase !== 'player' || s.busy || s.over) return;
  skillMode = false;
  s.phase = 'enemy';
  banner('ENEMY PHASE', 1.1);
  tickStatuses(s, 'foe');
  if (checkEnd()) return;
  await sleep(650);
  const steps = planEnemyTurn(s);
  for (const step of steps) {
    const u = byId(s, step.unitId);
    if (!u || u.hp <= 0) continue;
    s.selectedId = u.id;
    if (step.path && step.path.length > 1) {
      const end = step.path[step.path.length - 1];
      u.x = end.x; u.y = end.y;
      await animateMove(u, step.path);
      s.busy = false;
    }
    const target = step.targetId ? byId(s, step.targetId) : null;
    if (step.action === 'attack' && target && target.hp > 0) {
      const res = resolveAttack(s, u, target);
      sfx[res.hit ? 'hit' : 'miss']();
      await sleep(460);
    } else if (step.action === 'skill') {
      useSkill(s, u, target);
      if (u.cls === 'keeper') sfx.bell();
      await sleep(520);
    } else {
      await sleep(140);
    }
    if (checkEnd()) { s.phase = 'player'; return; }
  }
  s.turn++;
  s.phase = 'player';
  for (const h of alive(s, 'hero')) { h.acted = false; h.moved = false; }
  tickStatuses(s, 'hero');
  s.undo = null;
  banner(`TURN ${s.turn} — YOUR PHASE`, 1.1);
  if (!checkEnd()) nextReadyHero();
}

function currentView() {
  const sel = selected();
  const view = { title, reach: null, attackSet: null, path: null, forecast: null, skillTiles: null, skillHint: null };
  if (title || s.over) return view;
  if (sel && sel.side === 'hero' && s.phase === 'player' && !sel.acted && !s.busy) {
    if (skillMode) {
      view.skillTiles = skillTilesFor(sel);
      view.skillHint = `${CLASSES[sel.cls].skill}: choose a target`;
    } else {
      if (!sel.moved) view.reach = reachable(s, sel);
      view.attackSet = attackTiles(s, sel);
      if (s.hover && view.reach && view.reach.has(key(s.hover.x, s.hover.y))) {
        view.path = pathTo(view.reach, s.hover.x, s.hover.y);
      }
    }
  }
  if (sel && s.hover) {
    const target = unitAt(s, s.hover.x, s.hover.y);
    if (target && target.side !== sel.side && canHit(s, sel, target)) {
      view.forecast = forecast(s, sel, target);
    }
  }
  return view;
}

async function onClick(tile) {
  if (title) { title = false; banner(s.map.title, 2); sfx.bell(); return; }
  if (s.over) { restart(); return; }
  if (s.busy || s.phase !== 'player' || tile.x < 0) return;
  const sel = selected();
  const clicked = unitAt(s, tile.x, tile.y);

  if (skillMode && sel && sel.side === 'hero') {
    const tiles = skillTilesFor(sel) || [];
    if (tiles.some((t) => t.x === tile.x && t.y === tile.y)) { await castSkill(sel, tile); return; }
    skillMode = false;
    return;
  }
  if (clicked && clicked.side === 'hero') {
    s.selectedId = clicked.id; sfx.select(); return;
  }
  if (sel && sel.side === 'hero' && !sel.acted) {
    if (clicked && clicked.side === 'foe' && canHit(s, sel, clicked)) {
      await heroAttack(sel, clicked); return;
    }
    if (!sel.moved && !clicked) {
      const reach = reachable(s, sel);
      if (reach.has(key(tile.x, tile.y))) {
        await moveUnit(sel, pathTo(reach, tile.x, tile.y));
        return;
      }
    }
  }
  if (clicked) { s.selectedId = clicked.id; sfx.select(); }
}

function onAction(action) {
  if (title) { if (action === 'end') { title = false; banner(s.map.title, 2); } return; }
  if (s.over) { if (action === 'end') restart(); return; }
  const sel = selected();
  if (action === 'sound') { s.sound = !s.sound; if (s.sound) sfx.bell(); return; }
  if (s.busy || s.phase !== 'player') return;
  if (action === 'next') {
    const heroes = alive(s, 'hero');
    const i = heroes.findIndex((u) => u.id === s.selectedId);
    for (let n = 1; n <= heroes.length; n++) {
      const cand = heroes[(i + n) % heroes.length];
      if (!cand.acted) { s.selectedId = cand.id; break; }
    }
    skillMode = false; sfx.select();
  } else if (action === 'cancel') {
    skillMode = false;
  } else if (action === 'undo') {
    if (s.undo && sel && sel.id === s.undo.unitId && !sel.acted) {
      sel.x = s.undo.x; sel.y = s.undo.y; sel.px = sel.x; sel.py = sel.y;
      sel.moved = false; s.undo = null;
      pushLog(s, `${sel.name} steps back.`);
    }
  } else if (action === 'wait') {
    if (sel && sel.side === 'hero' && !sel.acted) { floater(s, sel.x, sel.y - 0.5, 'WAIT', '#cfc4ee'); finishActivation(sel); }
  } else if (action === 'skill') {
    if (sel && sel.side === 'hero' && !sel.acted && sel.cd === 0) {
      if (['shield', 'skirm'].includes(sel.cls)) castSkill(sel, null);
      else skillMode = !skillMode;
    }
  } else if (action === 'end') {
    endTurn();
  }
}

function restart() {
  s = createGame(0, 9);
  title = false; skillMode = false;
  banner(s.map.title, 2);
}

bindInput(canvas, {
  hover: (tile) => { s.hover = tile.x >= 0 ? { x: tile.x, y: tile.y } : null; },
  click: (tile) => { onClick(tile); },
  button: (id) => onAction(id === 'end' ? 'end' : id),
  action: onAction,
});

// --- deterministic mid-battle scenes for screenshots (real game state, real render) ---
function place(cls, x, y, hp) {
  const u = s.units.find((a) => a.cls === cls && (hp === undefined || true));
  return u;
}
function setupScene(name) {
  const move = (u, x, y, hp) => { u.x = x; u.y = y; u.px = x; u.py = y; if (hp !== undefined) u.hp = hp; };
  const hero = (cls) => s.units.find((u) => u.cls === cls);
  const foes = () => s.units.filter((u) => u.side === 'foe');
  if (name === 'cover') {
    s.turn = 3; s.bannerT = 0;
    move(hero('shield'), 3, 4, 29); hero('shield').shield = 8;
    move(hero('bow'), 4, 5, 22);
    move(hero('mage'), 3, 6, 17);
    move(hero('skirm'), 5, 3, 24);
    move(hero('mender'), 2, 6, 21);
    const f = foes();
    move(f[0], 6, 3, 14); move(f[1], 8, 2, 20); move(f[2], 9, 3, 18);
    move(f[3], 7, 5, 31); move(f[4], 6, 6, 12); move(f[5], 9, 6, 19);
    s.selectedId = hero('bow').id;
    s.hover = { x: 7, y: 5 };
    s.log = ['Shield Wall holds the market lane.', 'Longbow draws on the Bell Brute…', 'Bellwood cover is saving the skeletons.'];
  } else if (name === 'volley') {
    s.turn = 4; s.bannerT = 0;
    move(hero('shield'), 3, 5, 26); move(hero('bow'), 2, 3, 22);
    move(hero('mage'), 4, 4, 20); move(hero('skirm'), 5, 6, 19); move(hero('mender'), 2, 6, 21);
    const f = foes();
    move(f[0], 6, 3, 20); move(f[1], 7, 3, 16); move(f[2], 6, 4, 18);
    move(f[3], 8, 5, 38); move(f[4], 9, 2, 12); move(f[5], 9, 6, 19);
    s.selectedId = hero('mage').id;
    useSkill(s, hero('mage'), f[0]);
    hero('mage').acted = true;
    s.frozen = true;
  } else if (name === 'boss') {
    s = createGame(2, 23);
    s.turn = 5; s.phase = 'enemy'; s.banner = 'ENEMY PHASE — THE KEEPER TOLLS'; s.bannerT = 99;
    move(hero('shield'), 4, 4, 24); hero('shield').shield = 8;
    move(hero('bow'), 5, 4, 18); move(hero('mage'), 3, 5, 15);
    move(hero('skirm'), 7, 4, 20); move(hero('mender'), 5, 6, 21);
    const keeper = hero('keeper');
    move(keeper, 5, 1, 38);
    const f = foes().filter((u) => u.cls !== 'keeper');
    move(f[0], 3, 2, 11); move(f[1], 6, 2, 20); move(f[2], 1, 1, 18);
    move(f[3], 8, 1, 9); move(f[4], 4, 3, 30); move(f[5], 7, 3, 19);
    s.selectedId = keeper.id;
    s.log = ['The Bellkeeper raises the ninth bell…', 'Heroes within 2 tiles will reel.', 'Break the toll: drop him before cooldown ends.'];
    s.frozen = true;
  } else if (name === 'victory') {
    s = createGame(2, 31);
    s.turn = 6; s.totalTurns = 16; s.kills = 19; s.bannerT = 0;
    move(hero('shield'), 4, 3, 18); move(hero('bow'), 3, 4, 14);
    move(hero('mage'), 6, 4, 11); move(hero('skirm'), 5, 2, 16); move(hero('mender'), 5, 5, 21);
    for (const f of foes()) f.hp = 0;
    s.over = 'victory';
  }
  void place;
}
if (params.get('scene')) setupScene(params.get('scene'));

// --- main loop: animation, effects, render ---
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!s.frozen) {
    if (s.bannerT > 0) s.bannerT -= dt;
    for (const u of s.units) if (u.flash > 0) u.flash -= dt;
    for (const fx of s.fx) fx.t += dt;
    s.fx = s.fx.filter((fx) => fx.t < fx.ttl);
    if (s.anim) {
      const a = s.anim;
      a.t += dt * 5.2;
      const from = a.path[a.i - 1], to = a.path[a.i];
      const k = Math.min(1, a.t);
      a.u.px = from.x + (to.x - from.x) * k;
      a.u.py = from.y + (to.y - from.y) * k;
      if (k >= 1) {
        a.i++; a.t = 0;
        if (a.i >= a.path.length) {
          a.u.px = a.u.x; a.u.py = a.u.y;
          const resolve = a.resolve;
          s.anim = null;
          resolve();
        }
      }
    }
  }
  draw(ctx, s, currentView());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Probe for automated play-testing (read-only summary + scene helpers).
window.__bell = {
  summary() {
    return {
      title, map: s.mapIndex, turn: s.turn, phase: s.phase, over: s.over,
      heroes: alive(s, 'hero').map((u) => [u.cls, u.x, u.y, u.hp, u.acted]),
      foes: alive(s, 'foe').map((u) => [u.cls, u.x, u.y, u.hp]),
      selected: selected() ? selected().cls : null,
      kills: s.kills, log: s.log[0] || '',
    };
  },
  tileCenter(x, y) { return { x: 24 + x * 76 + 38, y: 74 + y * 76 + 38 }; },
};
