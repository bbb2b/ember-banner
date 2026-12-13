// Juice: particles, floating combat text, projectiles, and the small tween
// helpers the turn engine uses to move units tile by tile.
import { TILE } from './config.js';

export const tileCenter = (x, y) => ({ x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 });

export function burst(game, x, y, color, count = 16, speed = 130) {
  const c = tileCenter(x, y);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    game.effects.push({
      x: c.x, y: c.y - 14,
      vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 55,
      life: 0.55 + Math.random() * 0.4, age: 0,
      size: 2 + Math.random() * 3.5, color,
    });
  }
}

export function ringPulse(game, x, y, color) {
  const c = tileCenter(x, y);
  game.effects.push({ ring: true, x: c.x, y: c.y, age: 0, life: 0.6, color, size: 6 });
}

export function floatText(game, x, y, text, color = '#ffffff', big = false) {
  const c = tileCenter(x, y);
  game.floaters.push({ x: c.x, y: c.y - 34, text, color, big, age: 0, life: big ? 1.5 : 1.15 });
}

export function shootProjectile(game, from, to, kind) {
  const a = tileCenter(from.x, from.y);
  const b = tileCenter(to.x, to.y);
  game.projectiles.push({
    x0: a.x, y0: a.y - 26, x1: b.x, y1: b.y - 20,
    age: 0, life: kind === 'fireball' ? 0.5 : 0.34, kind,
  });
}

export function updateEffects(game, dt) {
  for (const p of game.effects) {
    p.age += dt;
    if (!p.ring) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  }
  game.effects = game.effects.filter((p) => p.age < p.life);
  for (const f of game.floaters) { f.age += dt; f.y -= 30 * dt; }
  game.floaters = game.floaters.filter((f) => f.age < f.life);
  for (const p of game.projectiles) p.age += dt;
  game.projectiles = game.projectiles.filter((p) => p.age < p.life);
  for (const unit of game.units) {
    if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt * 3.2);
    unit.lungeX *= Math.pow(0.0001, dt);
    unit.lungeY *= Math.pow(0.0001, dt);
    if (!unit.alive && unit.deathFade < 1) unit.deathFade = Math.min(1, unit.deathFade + dt * 1.6);
  }
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 26);
}

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Slides a unit along its path, one tile at a time, easing into each step.
export async function animatePath(unit, path, stepMs = 150) {
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1];
    const to = path[i];
    const started = performance.now();
    await new Promise((resolve) => {
      const tick = (now) => {
        const t = Math.min(1, (now - started) / stepMs);
        const eased = t * t * (3 - 2 * t);
        unit.px = from.x + (to.x - from.x) * eased;
        unit.py = from.y + (to.y - from.y) * eased - Math.sin(t * Math.PI) * 0.09;
        if (t < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
  }
  const end = path[path.length - 1];
  unit.px = end.x;
  unit.py = end.y;
}
