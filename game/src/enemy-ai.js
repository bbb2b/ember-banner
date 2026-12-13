// Enemy brain: scores every reachable tile paired with every attack or
// ability from it — expected damage, kills, terrain safety, and pressure on
// the Wardens — then takes the best plan it can find.
import { TERRAIN } from './config.js';
import { attackPreview } from './combat.js';
import { inWeaponRange, manhattan, reachableTiles, ringTiles } from './pathfinding.js';
import { classOf, livingUnits, moveOf, terrainAt, unitAt } from './state.js';

function exposure(game, unit, x, y) {
  // How much Warden damage could reach this tile next round, roughly.
  let threat = 0;
  for (const hero of livingUnits(game, 'hero')) {
    const reach = moveOf(hero) + classOf(hero).maxRange;
    if (manhattan(x, y, hero.x, hero.y) <= reach) threat += classOf(hero).atk;
  }
  const terrain = TERRAIN[terrainAt(game, x, y)];
  return threat * (1 - terrain.evade / 160) - terrain.defense * 3;
}

function scoreAttack(game, unit, dest, target, options = {}) {
  const ghost = { ...unit, x: dest.x, y: dest.y };
  const preview = attackPreview(game, ghost, target, options);
  let score = (preview.hit / 100) * preview.damage * 3;
  if (preview.damage >= target.hp) score += 46; // secure the kill
  if (target.cls === 'cleric' || target.cls === 'mage') score += 7; // hunt the soft back line
  score -= target.hp * 0.22; // prefer finishing the wounded
  if (preview.counter) score -= 5;
  return score;
}

export function planEnemyTurn(game, unit) {
  const heroes = livingUnits(game, 'hero');
  const reachable = reachableTiles(game, unit, moveOf(unit));
  const cls = classOf(unit);
  let best = null;

  const consider = (plan) => {
    if (!best || plan.score > best.score) best = plan;
  };

  for (const dest of reachable.values()) {
    const safety = -exposure(game, unit, dest.x, dest.y) * (unit.hp < unit.maxHp * 0.35 ? 0.55 : 0.22);
    const nearest = Math.min(...heroes.map((h) => manhattan(dest.x, dest.y, h.x, h.y)));
    const advance = -nearest * 2.4;
    // Bosses guard the objective instead of charging across the map.
    const guard = cls.boss ? -Math.abs(dest.x - 8) * 1.2 : 0;

    for (const target of heroes) {
      if (inWeaponRange(cls, dest.x, dest.y, target.x, target.y)) {
        consider({
          score: scoreAttack(game, unit, dest, target) + safety + advance + guard,
          dest, action: { type: 'attack', target },
        });
      }
    }

    if (unit.cooldown <= 0) {
      const ability = cls.ability;
      if (ability.kind === 'enemy') {
        for (const target of heroes) {
          const d = manhattan(dest.x, dest.y, target.x, target.y);
          if (d >= ability.minRange && d <= ability.maxRange) {
            const opts = unit.cls === 'crossbow' ? { ignoreDef: 3 } : {};
            consider({
              score: scoreAttack(game, unit, dest, target, opts) + 9 + safety + advance,
              dest, action: { type: 'ability', target },
            });
          }
        }
      }
      if (ability.kind === 'tile') {
        for (const tile of ringTiles(dest.x, dest.y, ability.minRange, ability.maxRange)) {
          let caught = 0;
          let friendly = 0;
          for (const other of livingUnits(game)) {
            if (Math.abs(other.x - tile.x) <= 1 && Math.abs(other.y - tile.y) <= 1) {
              if (other.faction === 'hero') caught += 1;
              else if (other !== unit) friendly += 1;
            }
          }
          if (caught) {
            consider({
              score: caught * 26 - friendly * 18 + safety + advance,
              dest, action: { type: 'ability', tile },
            });
          }
        }
      }
      if (unit.cls === 'brute') {
        const adjacent = heroes.filter((h) => manhattan(dest.x, dest.y, h.x, h.y) === 1);
        if (adjacent.length >= 2) {
          consider({ score: adjacent.length * 24 + safety, dest, action: { type: 'ability' } });
        }
      }
      if (unit.cls === 'warlord') {
        const allies = livingUnits(game, 'enemy').filter((u) => u !== unit).length;
        if (allies >= 2 && nearest <= 5) {
          consider({ score: 30 + safety + advance, dest, action: { type: 'ability' } });
        }
      }
    }

    // No attack from here: still value closing the distance and good ground.
    consider({ score: advance + safety + guard - 4, dest, action: { type: 'wait' } });
  }

  // A rooted or cornered unit always has at least its own tile.
  if (!best) {
    const here = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
    best = { score: 0, dest: here, action: { type: 'wait' } };
  }
  return best;
}

// After a skirmisher strikes, it slips toward safety.
export function planRetreat(game, unit) {
  const reachable = reachableTiles(game, unit, 3);
  let best = null;
  for (const dest of reachable.values()) {
    const score = -exposure(game, unit, dest.x, dest.y)
      + Math.min(...livingUnits(game, 'hero').map((h) => manhattan(dest.x, dest.y, h.x, h.y))) * 2;
    if (!best || score > best.score) best = { score, dest };
  }
  return best ? best.dest : null;
}

export { unitAt };
