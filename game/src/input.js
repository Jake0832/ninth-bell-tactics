// input.js — mouse and keyboard, translated into board tiles and named actions.
import { TILE, BOARD_X, BOARD_Y, COLS, ROWS } from './config.js';
import { BUTTONS } from './render.js';

export function tileFromEvent(canvas, ev) {
  const rect = canvas.getBoundingClientRect();
  const px = (ev.clientX - rect.left) * (canvas.width / rect.width);
  const py = (ev.clientY - rect.top) * (canvas.height / rect.height);
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x >= 0 && y >= 0 && x < COLS && y < ROWS) return { x, y, px, py };
  return { x: -1, y: -1, px, py };
}

export function buttonFromEvent(canvas, ev) {
  const rect = canvas.getBoundingClientRect();
  const px = (ev.clientX - rect.left) * (canvas.width / rect.width);
  const py = (ev.clientY - rect.top) * (canvas.height / rect.height);
  return BUTTONS.find((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) || null;
}

const KEY_ACTIONS = {
  Tab: 'next', ' ': 'skill', Enter: 'end', Escape: 'cancel',
  u: 'undo', U: 'undo', w: 'wait', W: 'wait', m: 'sound', M: 'sound',
};

export function bindInput(canvas, handlers) {
  canvas.addEventListener('mousemove', (ev) => handlers.hover(tileFromEvent(canvas, ev)));
  canvas.addEventListener('mouseleave', () => handlers.hover({ x: -1, y: -1 }));
  canvas.addEventListener('click', (ev) => {
    const btn = buttonFromEvent(canvas, ev);
    if (btn) { handlers.button(btn.id); return; }
    handlers.click(tileFromEvent(canvas, ev));
  });
  canvas.addEventListener('contextmenu', (ev) => { ev.preventDefault(); handlers.action('cancel'); });
  window.addEventListener('keydown', (ev) => {
    const action = KEY_ACTIONS[ev.key];
    if (!action) return;
    ev.preventDefault();
    handlers.action(action);
  });
}
