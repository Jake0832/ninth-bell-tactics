// render.js — every pixel of The Ninth Bell: board, silhouettes, overlays, panels.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, PANEL_X, W, H, CLASSES, TERRAIN } from './config.js';
import { terrainAt, turnOrder, alive, key, rangeOf } from './state.js';
import { forecast } from './combat.js';

export const BUTTONS = [
  { id: 'skill', x: PANEL_X, y: 470, w: 210, h: 46, label: 'Skill  [Space]' },
  { id: 'wait', x: PANEL_X + 222, y: 470, w: 210, h: 46, label: 'Wait  [W]' },
  { id: 'end', x: PANEL_X, y: 526, w: 432, h: 52, label: 'END TURN  [Enter]' },
];

const tilePx = (x) => BOARD_X + x * TILE;
const tilePy = (y) => BOARD_Y + y * TILE;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px Georgia, serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

const TERRAIN_FILL = {
  '.': ['#4a4166', '#443b5e'], F: ['#2e5d46', '#28523d'], H: ['#7a6a4f', '#6f6046'],
  W: ['#2b5f7a', '#26546c'], R: ['#5c5470', '#4e4763'], T: ['#8a6d3b', '#7d6334'],
};

function drawTerrain(ctx, s, x, y, t) {
  const px = tilePx(x), py = tilePy(y);
  ctx.fillStyle = TERRAIN_FILL[t][(x + y) % 2];
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(20,14,38,0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(px + 0.75, py + 0.75, TILE - 1.5, TILE - 1.5);
  ctx.save();
  ctx.translate(px + TILE / 2, py + TILE / 2);
  if (t === 'F') {
    for (const [ox, oy, sc] of [[-16, 8, 1], [14, 10, 0.85], [0, -12, 1.1]]) {
      ctx.fillStyle = '#173d2a';
      ctx.beginPath(); ctx.moveTo(ox, oy - 24 * sc); ctx.lineTo(ox - 13 * sc, oy + 8 * sc); ctx.lineTo(ox + 13 * sc, oy + 8 * sc); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3f9e6b';
      ctx.beginPath(); ctx.moveTo(ox, oy - 24 * sc); ctx.lineTo(ox - 8 * sc, oy + 2 * sc); ctx.lineTo(ox + 8 * sc, oy + 2 * sc); ctx.closePath(); ctx.fill();
    }
  } else if (t === 'W') {
    ctx.strokeStyle = 'rgba(170,225,255,0.75)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const oy of [-14, 2, 18]) {
      ctx.beginPath();
      for (let i = -24; i <= 24; i += 6) ctx.lineTo(i, oy + Math.sin(i / 7) * 3.5);
      ctx.stroke();
    }
  } else if (t === 'H' || t === 'T') {
    ctx.fillStyle = 'rgba(255,230,170,0.28)';
    ctx.fillRect(-30, 14, 60, 8); ctx.fillRect(-22, 2, 44, 8); ctx.fillRect(-14, -10, 28, 8);
    text(ctx, t === 'H' ? '▲' : '♟', 0, -24, 17, t === 'H' ? '#ffe6aa' : '#ffd166', 'center');
  } else if (t === 'R') {
    ctx.fillStyle = '#6d6484'; ctx.fillRect(-32, -30, 64, 62);
    ctx.fillStyle = '#7e7498'; ctx.fillRect(-32, -30, 64, 14);
    ctx.strokeStyle = 'rgba(30,24,52,0.8)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-32, -2); ctx.lineTo(32, -2); ctx.moveTo(-10, -30); ctx.lineTo(-10, -2); ctx.moveTo(14, -2); ctx.lineTo(14, 32); ctx.stroke();
    ctx.fillStyle = 'rgba(20,14,38,0.35)'; ctx.fillRect(-32, 22, 64, 10);
  } else {
    ctx.fillStyle = 'rgba(255,240,200,0.07)';
    ctx.beginPath(); ctx.arc(((x * 37 + y * 17) % 41) - 20, ((x * 13 + y * 29) % 41) - 20, 3, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// Distinct silhouettes: shield, bow, mage hat, hood+daggers, cross staff,
// skull, crossbow, horned brute, mitre priest, and the bell-crowned keeper.
function drawUnit(ctx, s, u, selected) {
  const cx = tilePx(u.px) + TILE / 2;
  const cy = tilePy(u.py) + TILE / 2 + 4;
  const c = CLASSES[u.cls];
  const boss = u.cls === 'keeper';
  const sc = boss ? 1.28 : u.cls === 'brute' ? 1.14 : 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sc, sc);
  // base ring: teal/gold for heroes, red/violet for foes
  ctx.beginPath(); ctx.ellipse(0, 27, 27, 9, 0, 0, 7);
  ctx.fillStyle = u.side === 'hero' ? 'rgba(46,196,182,0.85)' : 'rgba(239,71,111,0.85)';
  ctx.fill();
  ctx.lineWidth = selected ? 4 : 2;
  ctx.strokeStyle = selected ? '#ffffff' : 'rgba(10,6,24,0.7)';
  ctx.stroke();
  if (u.acted && u.side === 'hero' && s.phase === 'player') ctx.globalAlpha = 0.55;
  const flash = u.flash > 0;
  const body = flash ? '#ffffff' : c.color;
  const dark = flash ? '#ffd9d9' : c.dark;
  // cloak / torso
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.moveTo(-17, 27); ctx.lineTo(-11, -6); ctx.lineTo(11, -6); ctx.lineTo(17, 27); ctx.closePath(); ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.moveTo(-13, 27); ctx.lineTo(-8, -4); ctx.lineTo(8, -4); ctx.lineTo(13, 27); ctx.closePath(); ctx.fill();
  // head
  const bone = u.side === 'foe';
  ctx.fillStyle = flash ? '#fff' : bone ? '#e8e2f4' : '#f2c79b';
  ctx.beginPath(); ctx.arc(0, -15, 10.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#241a3d';
  ctx.beginPath(); ctx.arc(-3.6, -15, bone ? 2.6 : 1.7, 0, 7); ctx.arc(3.6, -15, bone ? 2.6 : 1.7, 0, 7); ctx.fill();
  if (bone) { ctx.fillRect(-4, -8.5, 8, 2.2); }

  ctx.lineCap = 'round';
  if (u.cls === 'shield') {
    ctx.fillStyle = '#cfd8dc'; ctx.strokeStyle = '#546e7a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-4, -24); ctx.lineTo(24, -24); ctx.lineTo(24, 4); ctx.quadraticCurveTo(24, 24, 10, 30); ctx.quadraticCurveTo(-4, 24, -4, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    text(ctx, '✦', 10, 1, 20, '#14665e', 'center');
    ctx.strokeStyle = '#eceff1'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-16, -26); ctx.lineTo(-22, -38); ctx.stroke();
  } else if (u.cls === 'bow') {
    ctx.strokeStyle = '#8d5a2b'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.arc(13, -4, 26, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#f5f0dc'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(21, -28); ctx.lineTo(21, 20); ctx.stroke();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(2, -4); ctx.lineTo(30, -4); ctx.stroke();
    ctx.fillStyle = '#2c6e3e'; ctx.beginPath(); ctx.moveTo(-11, -22); ctx.lineTo(0, -34); ctx.lineTo(11, -22); ctx.closePath(); ctx.fill();
  } else if (u.cls === 'mage') {
    ctx.fillStyle = '#93350f';
    ctx.beginPath(); ctx.moveTo(-16, -21); ctx.lineTo(4, -46); ctx.lineTo(13, -21); ctx.closePath(); ctx.fill();
    ctx.fillRect(-18, -23, 34, 5);
    ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(18, 24); ctx.lineTo(18, -22); ctx.stroke();
    const glow = ctx.createRadialGradient(18, -29, 1, 18, -29, 15);
    glow.addColorStop(0, '#ffe9a8'); glow.addColorStop(0.45, '#ff7b54'); glow.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(18, -29, 15, 0, 7); ctx.fill();
  } else if (u.cls === 'skirm') {
    ctx.fillStyle = '#2c6e3e';
    ctx.beginPath(); ctx.arc(0, -16, 14, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(10, -4); ctx.lineTo(-10, -4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#eceff1'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(-14, 8); ctx.lineTo(-27, -8); ctx.moveTo(14, 8); ctx.lineTo(27, -8); ctx.stroke();
  } else if (u.cls === 'mender') {
    ctx.strokeStyle = '#8a7f5c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(18, 26); ctx.lineTo(18, -30); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(14.5, -38, 7, 20); ctx.fillRect(9, -32, 18, 7);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, -27, 8, Math.PI, 0); ctx.fill();
  } else if (u.cls === 'crossbow') {
    ctx.strokeStyle = '#4a3566'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-24, -16); ctx.lineTo(24, -16); ctx.stroke();
    ctx.strokeStyle = '#c9c2e8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-24, -16); ctx.lineTo(0, -4); ctx.lineTo(24, -16); ctx.stroke();
    ctx.fillStyle = '#5e3a8c'; ctx.fillRect(-4, -16, 8, 26);
  } else if (u.cls === 'brute') {
    ctx.strokeStyle = '#e8e2f4'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(-13, -24, 9, 2.6, 5.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(13, -24, 9, -2.6 + Math.PI, 0.6 + Math.PI); ctx.stroke();
    ctx.fillStyle = '#8c1d3f'; ctx.fillRect(-19, -2, 38, 9);
    ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(20, 22); ctx.lineTo(28, -18); ctx.stroke();
    ctx.fillStyle = '#9e9e9e'; ctx.beginPath(); ctx.arc(29, -22, 8, 0, 7); ctx.fill();
  } else if (u.cls === 'priest') {
    ctx.fillStyle = '#6d28a8';
    ctx.beginPath(); ctx.moveTo(-10, -20); ctx.lineTo(0, -44); ctx.lineTo(10, -20); ctx.closePath(); ctx.fill();
    text(ctx, '☾', 0, -27, 15, '#e0aaff', 'center');
    ctx.strokeStyle = '#b388eb'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(18, 24); ctx.lineTo(18, -18); ctx.stroke();
    ctx.fillStyle = '#e0aaff'; ctx.beginPath(); ctx.arc(18, -23, 5.5, 0, 7); ctx.fill();
  } else if (u.cls === 'keeper') {
    // the bell itself, worn like a crown
    ctx.fillStyle = '#c9a227'; ctx.strokeStyle = '#7a5c00'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-13, -26); ctx.quadraticCurveTo(-12, -46, 0, -48); ctx.quadraticCurveTo(12, -46, 13, -26); ctx.lineTo(16, -21); ctx.lineTo(-16, -21); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7a5c00'; ctx.beginPath(); ctx.arc(0, -18, 3.6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-20, 20); ctx.lineTo(-28, -14); ctx.moveTo(20, 20); ctx.lineTo(28, -14); ctx.stroke();
  } else { // skeleton
    ctx.strokeStyle = '#e8e2f4'; ctx.lineWidth = 3;
    for (const oy of [2, 9, 16]) { ctx.beginPath(); ctx.moveTo(-10, oy); ctx.lineTo(10, oy); ctx.stroke(); }
    ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(16, 16); ctx.lineTo(27, -20); ctx.stroke();
  }
  ctx.restore();

  // HP bar + status pips + class badge
  const bw = 58, bx = cx - bw / 2, by = tilePy(u.py) + 3;
  ctx.fillStyle = 'rgba(12,8,28,0.85)'; rr(ctx, bx - 2, by - 2, bw + 4, 13, 4); ctx.fill();
  ctx.fillStyle = '#3a2f55'; ctx.fillRect(bx, by, bw, 9);
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = u.side === 'hero' ? (frac > 0.35 ? '#51e6a8' : '#ffb703') : '#ff5d8f';
  ctx.fillRect(bx, by, bw * frac, 9);
  if (u.shield > 0) { ctx.fillStyle = '#9be7ff'; ctx.fillRect(bx, by, bw * Math.min(1, u.shield / u.maxHp), 4); }
  text(ctx, `${u.hp}`, cx, by + 4.5, 10.5, '#ffffff', 'center');
  ctx.fillStyle = u.side === 'hero' ? '#0f4c46' : '#5c1230';
  rr(ctx, tilePx(u.px) + 3, tilePy(u.py) + TILE - 19, 30, 16, 4); ctx.fill();
  text(ctx, c.short, tilePx(u.px) + 18, tilePy(u.py) + TILE - 11, 11, '#ffffff', 'center');
  let pip = '';
  if (u.burn > 0) pip += '🔥';
  if (u.slow > 0) pip += '🐌';
  if (pip) text(ctx, pip, tilePx(u.px) + TILE - 14, tilePy(u.py) + TILE - 11, 13, '#fff', 'center');
}

function drawTopBar(ctx, s) {
  ctx.fillStyle = 'rgba(16,10,34,0.92)'; ctx.fillRect(0, 0, W, 64);
  text(ctx, '🔔 THE NINTH BELL', 24, 24, 25, '#ffd166');
  text(ctx, s.map.title, 24, 50, 14.5, '#cfc4ee', 'left', 'normal');
  // initiative strip
  const order = turnOrder(s);
  let x = 356;
  text(ctx, 'TURN ORDER', x, 15, 11.5, '#9d8fd0');
  x += 2;
  for (const u of order) {
    const c = CLASSES[u.cls];
    const active = (s.phase === 'player' && u.side === 'hero' && !u.acted) || (s.phase === 'enemy' && u.side === 'foe');
    ctx.fillStyle = u.acted && u.side === 'hero' ? '#332a4d' : c.dark;
    rr(ctx, x, 26, 42, 32, 7); ctx.fill();
    ctx.lineWidth = u.id === s.selectedId ? 3.5 : active ? 2 : 1;
    ctx.strokeStyle = u.id === s.selectedId ? '#ffffff' : u.side === 'hero' ? '#2ec4b6' : '#ef476f';
    rr(ctx, x, 26, 42, 32, 7); ctx.stroke();
    text(ctx, c.short, x + 21, 38, 13.5, '#ffffff', 'center');
    ctx.fillStyle = '#241a3d'; ctx.fillRect(x + 5, 49, 32, 4.5);
    ctx.fillStyle = u.side === 'hero' ? '#51e6a8' : '#ff5d8f';
    ctx.fillRect(x + 5, 49, 32 * Math.max(0, u.hp / u.maxHp), 4.5);
    x += 47;
    if (x > 930) break;
  }
  text(ctx, `TURN ${s.turn}`, 1010, 24, 24, '#ffffff', 'center');
  text(ctx, s.phase === 'player' ? '▶ YOUR PHASE' : '▶ ENEMY PHASE', 1010, 50, 14.5, s.phase === 'player' ? '#51e6a8' : '#ff8fa3', 'center');
  text(ctx, `Foes left ${alive(s, 'foe').length}`, 1180, 24, 19, '#ffb3c1', 'center');
  text(ctx, `Heroes ${alive(s, 'hero').length}/5`, 1180, 50, 14.5, '#9be7ff', 'center');
}

function drawPanel(ctx, s, view) {
  const x = PANEL_X, w = 432;
  ctx.fillStyle = 'rgba(22,15,44,0.94)'; rr(ctx, x - 10, 74, w + 20, 608, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 1.5; rr(ctx, x - 10, 74, w + 20, 608, 12); ctx.stroke();
  text(ctx, '🎯 ' + s.map.objective, x, 96, 18.5, '#ffe9a8');
  const sel = s.units.find((u) => u.id === s.selectedId);
  if (sel) {
    const c = CLASSES[sel.cls];
    ctx.fillStyle = c.dark; rr(ctx, x, 114, 74, 74, 10); ctx.fill();
    ctx.strokeStyle = c.color; ctx.lineWidth = 2.5; rr(ctx, x, 114, 74, 74, 10); ctx.stroke();
    text(ctx, c.short, x + 37, 144, 30, '#ffffff', 'center');
    text(ctx, sel.side === 'hero' ? 'HERO' : 'FOE', x + 37, 172, 12, '#ffe9a8', 'center');
    text(ctx, sel.name, x + 88, 128, 25, '#ffffff');
    text(ctx, c.blurb, x + 88, 152, 14, '#cfc4ee', 'left', 'italic');
    const r = rangeOf(s, sel);
    text(ctx, `HP ${sel.hp}/${sel.maxHp}${sel.shield ? '  🛡' + sel.shield : ''}   MOVE ${sel.move}   RANGE ${r.min}-${r.max}`, x + 88, 176, 16.5, '#b8f7c1');
    text(ctx, `ATK ${sel.atk}   DEF ${sel.def}   HIT ${sel.hit}%   ${sel.acted ? '· acted' : sel.moved ? '· moved' : '· ready'}`, x, 208, 16.5, '#e8dff5');
    text(ctx, `✦ ${c.skill}${sel.cd > 0 ? ` (cooldown ${sel.cd})` : ' — READY'}`, x, 234, 17.5, sel.cd > 0 ? '#9d8fd0' : '#ffd166');
    text(ctx, c.skillText, x, 256, 14.5, '#cfc4ee', 'left', 'normal');
    const terr = TERRAIN[terrainAt(s, sel.x, sel.y)];
    text(ctx, `Standing on: ${terr.name} — ${terr.note}`, x, 280, 14.5, '#9be7ff', 'left', 'normal');
  }
  // forecast or log
  ctx.fillStyle = 'rgba(255,209,102,0.10)'; rr(ctx, x, 296, w, 118, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.45)'; rr(ctx, x, 296, w, 118, 10); ctx.stroke();
  if (view.forecast) {
    const f = view.forecast;
    text(ctx, `⚔ FORECAST: ${f.attackerName} → ${f.defenderName}`, x + 14, 318, 17.5, '#ffd166');
    text(ctx, `Hit ${f.hit}%    Damage ${f.dmg}${f.lethal ? '  ☠ LETHAL' : ''}    Crit ${f.crit}%`, x + 14, 346, 19, '#ffffff');
    text(ctx, f.counter ? `Counterattack ${f.counter} damage back` : 'No counterattack (out of their range)', x + 14, 372, 15.5, '#ffb3c1');
    text(ctx, f.notes.length ? f.notes.join(' · ') : 'Clear shot — no terrain modifiers', x + 14, 396, 14.5, '#9be7ff', 'left', 'normal');
  } else if (view.skillHint) {
    text(ctx, '✦ ' + view.skillHint, x + 14, 330, 19, '#ffd166');
    text(ctx, 'Click a highlighted tile · Esc cancels', x + 14, 362, 15.5, '#cfc4ee', 'left', 'normal');
  } else {
    text(ctx, '📜 Battle log', x + 14, 316, 16, '#ffd166');
    s.log.slice(0, 4).forEach((line, i) => text(ctx, '· ' + line, x + 14, 342 + i * 20, 14, '#e8dff5', 'left', 'normal'));
  }
  // legend
  const legend = [['F', 'Bellwood cover'], ['H', 'High +range'], ['W', 'Shallows'], ['R', 'Ruin wall'], ['T', 'Bell steps']];
  legend.forEach(([t, label], i) => {
    const lx = x + (i % 3) * 148, ly = 428 + Math.floor(i / 3) * 24;
    ctx.fillStyle = TERRAIN_FILL[t][0]; rr(ctx, lx, ly - 9, 20, 18, 4); ctx.fill();
    text(ctx, t, lx + 10, ly, 12, '#ffffff', 'center');
    text(ctx, label, lx + 26, ly, 13.5, '#cfc4ee', 'left', 'normal');
  });
  for (const b of BUTTONS) {
    const disabled = s.phase !== 'player' || s.busy || !!s.over ||
      (b.id === 'skill' && (!sel || sel.side !== 'hero' || sel.acted || sel.cd > 0));
    ctx.fillStyle = disabled ? '#3a3157' : b.id === 'end' ? '#b8860b' : '#2c6e3e';
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    ctx.strokeStyle = disabled ? '#55497a' : '#ffd166'; ctx.lineWidth = 2; rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, b.id === 'end' ? 21 : 17, disabled ? '#9d8fd0' : '#ffffff', 'center');
  }
  text(ctx, s.sound ? '🔊 sound on [M]' : '🔇 sound off [M]', x, 600, 14, '#9d8fd0', 'left', 'normal');
  text(ctx, 'Tab next hero · U undo move · Esc cancel', x, 626, 14, '#9d8fd0', 'left', 'normal');
  text(ctx, 'Blue = move · Red edge = attack range', x, 652, 14, '#9d8fd0', 'left', 'normal');
}

export function draw(ctx, s, view) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#2b1d4e'); grad.addColorStop(0.55, '#3d2458'); grad.addColorStop(1, '#1c1433');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // dusk skyline behind the board
  ctx.fillStyle = 'rgba(255,170,90,0.16)';
  ctx.beginPath(); ctx.arc(760, 70, 46, 0, 7); ctx.fill();
  drawTopBar(ctx, s);

  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrain(ctx, s, x, y, terrainAt(s, x, y));
  ctx.strokeStyle = 'rgba(255,209,102,0.65)'; ctx.lineWidth = 3;
  ctx.strokeRect(BOARD_X - 2, BOARD_Y - 2, COLS * TILE + 4, ROWS * TILE + 4);

  // range overlays: translucent so the board always shows through
  if (view.reach) {
    for (const node of view.reach.values()) {
      ctx.fillStyle = 'rgba(80,170,255,0.20)';
      ctx.fillRect(tilePx(node.x) + 2, tilePy(node.y) + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(140,210,255,0.85)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(tilePx(node.x) + 2, tilePy(node.y) + 2, TILE - 4, TILE - 4);
      ctx.fillStyle = 'rgba(190,230,255,0.9)';
      ctx.beginPath(); ctx.arc(tilePx(node.x) + TILE / 2, tilePy(node.y) + TILE / 2, 4, 0, 7); ctx.fill();
    }
  }
  if (view.attackSet) {
    for (const t of view.attackSet) {
      if (view.reach && view.reach.has(key(t.x, t.y))) continue;
      ctx.strokeStyle = 'rgba(255,77,109,0.95)'; ctx.lineWidth = 3.5;
      ctx.strokeRect(tilePx(t.x) + 4, tilePy(t.y) + 4, TILE - 8, TILE - 8);
      ctx.fillStyle = 'rgba(255,77,109,0.13)';
      ctx.fillRect(tilePx(t.x) + 4, tilePy(t.y) + 4, TILE - 8, TILE - 8);
    }
  }
  if (view.skillTiles) {
    for (const t of view.skillTiles) {
      ctx.fillStyle = 'rgba(255,209,102,0.30)';
      ctx.fillRect(tilePx(t.x) + 2, tilePy(t.y) + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5;
      ctx.strokeRect(tilePx(t.x) + 2, tilePy(t.y) + 2, TILE - 4, TILE - 4);
    }
  }
  if (view.path && view.path.length > 1) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.setLineDash([2, 9]); ctx.lineCap = 'round';
    ctx.beginPath();
    view.path.forEach((p, i) => {
      const cx = tilePx(p.x) + TILE / 2, cy = tilePy(p.y) + TILE / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  if (s.hover) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.strokeRect(tilePx(s.hover.x) + 1.5, tilePy(s.hover.y) + 1.5, TILE - 3, TILE - 3);
  }

  const sorted = [...s.units].filter((u) => u.hp > 0).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, s, u, u.id === s.selectedId);

  // effects
  for (const fx of s.fx) {
    const a = 1 - fx.t / fx.ttl;
    if (fx.kind === 'tile') {
      ctx.globalAlpha = a * 0.62; ctx.fillStyle = fx.color;
      ctx.fillRect(tilePx(fx.x) + 3, tilePy(fx.y) + 3, TILE - 6, TILE - 6);
      ctx.globalAlpha = a; ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3;
      ctx.strokeRect(tilePx(fx.x) + 4, tilePy(fx.y) + 4, TILE - 8, TILE - 8);
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'spark') {
      ctx.globalAlpha = a; ctx.fillStyle = fx.color;
      ctx.beginPath(); ctx.arc(tilePx(fx.x + fx.vx * fx.t) + TILE / 2, tilePy(fx.y + fx.vy * fx.t) + TILE / 2, 4, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'text') {
      const cx = tilePx(fx.x) + TILE / 2;
      const cy = tilePy(fx.y) + TILE / 2 - fx.t * 34;
      ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.font = `bold ${fx.big ? 27 : 17}px Georgia, serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(16,10,34,0.9)';
      ctx.strokeText(fx.text, cx, cy);
      ctx.fillStyle = fx.color; ctx.fillText(fx.text, cx, cy);
      ctx.globalAlpha = 1;
    }
  }

  drawPanel(ctx, s, view);
  text(ctx, 'Click hero → blue tiles move → red tiles attack · hover a foe for the forecast · Enter ends the turn', 24, 700, 15.5, '#cfc4ee', 'left', 'normal');

  if (s.bannerT > 0 && s.banner) {
    const a = Math.min(1, s.bannerT);
    ctx.globalAlpha = a * 0.88;
    ctx.fillStyle = '#160f2e'; rr(ctx, 64, 300, 680, 84, 14); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; rr(ctx, 64, 300, 680, 84, 14); ctx.stroke();
    ctx.globalAlpha = a;
    const size = s.banner.length > 30 ? 25 : s.banner.length > 22 ? 29 : 34;
    text(ctx, s.banner, 404, 342, size, '#ffe9a8', 'center');
    ctx.globalAlpha = 1;
  }

  if (s.over) drawEndScreen(ctx, s);
  if (view.title) drawTitle(ctx);
}

function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(14,9,30,0.82)'; ctx.fillRect(0, 0, W, H);
  text(ctx, '🔔', 640, 150, 74, '#ffd166', 'center');
  text(ctx, 'THE NINTH BELL', 640, 232, 64, '#ffe9a8', 'center');
  text(ctx, 'A grid-tactics tale in three dusk maps', 640, 282, 24, '#cfc4ee', 'center', 'italic');
  const lines = [
    'Five heroes. One hollow bellkeeper. Terrain that changes every plan:',
    'bellwood cover, high steps, shallows that douse fire, ruin walls.',
    'Preview every forecast — hit %, damage, counter — before you commit.',
  ];
  lines.forEach((l, i) => text(ctx, l, 640, 340 + i * 32, 20, '#e8dff5', 'center', 'normal'));
  ctx.fillStyle = '#b8860b'; rr(ctx, 490, 470, 300, 62, 12); ctx.fill();
  text(ctx, '▶  BEGIN  [Enter]', 640, 502, 26, '#ffffff', 'center');
  text(ctx, 'Mouse + keyboard · Tab switch hero · Space skill · U undo · M sound', 640, 580, 16.5, '#9d8fd0', 'center', 'normal');
}

function drawEndScreen(ctx, s) {
  const win = s.over === 'victory';
  ctx.fillStyle = 'rgba(14,9,30,0.78)'; ctx.fillRect(0, 0, W, H);
  text(ctx, win ? '🔔 THE BELL RINGS TRUE' : '🌑 THE DUSK KEEPS THE BELL', 640, 190, 52, win ? '#ffe9a8' : '#ffb3c1', 'center');
  text(ctx, win ? 'The hollow keeper is silent. Dawn owes you one.' : 'Your heroes fall, but the story can be retold.', 640, 244, 22, '#e8dff5', 'center', 'italic');
  const heroes = alive(s, 'hero').length;
  const grade = !win ? '—' : s.totalTurns <= 14 && heroes === 5 ? 'S' : s.totalTurns <= 20 ? 'A' : s.totalTurns <= 28 ? 'B' : 'C';
  const stats = [
    ['Maps cleared', win ? '3 / 3' : `${s.mapIndex} / 3`],
    ['Total turns', String(s.totalTurns)],
    ['Heroes standing', `${heroes} / 5`],
    ['Foes felled', String(s.kills)],
    ['Grade', grade],
  ];
  ctx.fillStyle = 'rgba(22,15,44,0.92)'; rr(ctx, 400, 286, 480, 252, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2; rr(ctx, 400, 286, 480, 252, 14); ctx.stroke();
  stats.forEach(([k, v], i) => {
    const y = 320 + i * 46;
    text(ctx, k, 520, y, 21, '#cfc4ee', 'right', 'normal');
    text(ctx, v, 760, y, 26, i === 4 ? '#ffd166' : '#ffffff', 'left');
  });
  ctx.fillStyle = '#b8860b'; rr(ctx, 470, 570, 340, 60, 12); ctx.fill();
  text(ctx, '↻  PLAY AGAIN  [Enter]', 640, 600, 24, '#ffffff', 'center');
}

export { forecast };
