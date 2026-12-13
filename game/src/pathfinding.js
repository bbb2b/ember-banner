// Grid math: distances, Dijkstra movement ranges over terrain costs, path
// reconstruction for animation, and weapon-range checks.
import { COLS, ROWS, TERRAIN } from './config.js';
import { terrainAt, unitAt } from './state.js';

export const key = (x, y) => `${x},${y}`;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Every tile a unit can end its move on, with the cheapest cost and the path.
// Allies can be passed through; enemies block; nobody stops on an occupied tile.
export function reachableTiles(game, unit, budget) {
  const result = new Map();
  const start = key(unit.x, unit.y);
  const dist = new Map([[start, 0]]);
  const parent = new Map();
  const frontier = [[0, unit.x, unit.y]];
  while (frontier.length) {
    frontier.sort((a, b) => a[0] - b[0]);
    const [cost, x, y] = frontier.shift();
    if (cost > dist.get(key(x, y))) continue;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = TERRAIN[terrainAt(game, nx, ny)].cost;
      if (!Number.isFinite(step)) continue;
      const occupant = unitAt(game, nx, ny);
      if (occupant && occupant.faction !== unit.faction) continue;
      const total = cost + step;
      if (total > budget) continue;
      if (total < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), total);
        parent.set(key(nx, ny), key(x, y));
        frontier.push([total, nx, ny]);
      }
    }
  }
  for (const [tileKey, cost] of dist) {
    const [x, y] = tileKey.split(',').map(Number);
    if (unitAt(game, x, y) && !(x === unit.x && y === unit.y)) continue;
    const path = [];
    let cursor = tileKey;
    while (cursor) {
      const [px, py] = cursor.split(',').map(Number);
      path.unshift({ x: px, y: py });
      cursor = parent.get(cursor);
    }
    result.set(tileKey, { x, y, cost, path });
  }
  return result;
}

// Tiles at a Manhattan distance between min and max from a point.
export function ringTiles(cx, cy, min, max) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = manhattan(cx, cy, x, y);
      if (d >= min && d <= max) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function inWeaponRange(attackerClass, ax, ay, bx, by) {
  const d = manhattan(ax, ay, bx, by);
  return d >= attackerClass.minRange && d <= attackerClass.maxRange;
}

// A wall or a stand of pines between shooter and target grants cover.
export function hasCover(game, ax, ay, bx, by) {
  const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  for (let i = 1; i < steps; i++) {
    const x = Math.round(ax + ((bx - ax) * i) / steps);
    const y = Math.round(ay + ((by - ay) * i) / steps);
    const t = terrainAt(game, x, y);
    if (t === 'R' || t === 'f') return true;
  }
  return false;
}
