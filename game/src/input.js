// Mouse and keyboard: hover inspection, click-to-move/attack, a WASD cursor
// with Enter to confirm, and hotkeys for ability, undo, wait, help, and mute.
import { COLS, ROWS, TILE } from './config.js';
import { sfx } from './audio.js';

export function bindInput(canvas, actions) {
  const tileFromEvent = (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * COLS);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * ROWS);
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
    return { x, y };
  };

  canvas.addEventListener('mousemove', (event) => {
    const tile = tileFromEvent(event);
    if (tile) actions.hover(tile.x, tile.y);
  });
  canvas.addEventListener('mouseleave', () => actions.hover(null));
  canvas.addEventListener('click', (event) => {
    sfx.unlock();
    const tile = tileFromEvent(event);
    if (tile) actions.click(tile.x, tile.y);
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    actions.cancel();
  });

  window.addEventListener('keydown', (event) => {
    const k = event.key.toLowerCase();
    sfx.unlock();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) event.preventDefault();
    if (k === 'w' || k === 'arrowup') actions.moveCursor(0, -1);
    else if (k === 's' || k === 'arrowdown') actions.moveCursor(0, 1);
    else if (k === 'a' || k === 'arrowleft') actions.moveCursor(-1, 0);
    else if (k === 'd' || k === 'arrowright') actions.moveCursor(1, 0);
    else if (k === 'enter' || k === ' ') actions.click(actions.cursor().x, actions.cursor().y);
    else if (k === 'q') actions.ability();
    else if (k === 'u') actions.undo();
    else if (k === 'e') actions.wait();
    else if (k === 'escape') actions.cancel();
    else if (k === 'h') actions.help();
    else if (k === 'm') actions.mute();
    else if (k === 'r') actions.restart();
    else if (k === 'tab') { event.preventDefault(); actions.inspectNext(); }
  });

  document.getElementById('ability-button').addEventListener('click', () => { sfx.unlock(); actions.ability(); });
  document.getElementById('undo-button').addEventListener('click', () => actions.undo());
  document.getElementById('wait-button').addEventListener('click', () => actions.wait());
}

export { TILE };
