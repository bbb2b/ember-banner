// Combat rules: the attack preview a player reads before committing, and the
// resolution that explains itself — cover, height, flanking, crits, counters.
import { TERRAIN } from './config.js';
import { hasCover, manhattan } from './pathfinding.js';
import { atkOf, classOf, defOf, livingUnits, terrainAt } from './state.js';

// Is another ally of the attacker standing next to the defender?
export function isFlanked(game, attacker, defender) {
  if (defender.statuses.shielded) return false;
  return livingUnits(game, attacker.faction).some(
    (u) => u !== attacker && manhattan(u.x, u.y, defender.x, defender.y) === 1,
  );
}

export function attackPreview(game, attacker, defender, options = {}) {
  const cls = classOf(attacker);
  const notes = [];
  let hit = cls.hit;
  let damage = atkOf(attacker) + (options.bonusDamage || 0);
  const ranged = cls.maxRange > 1 && manhattan(attacker.x, attacker.y, defender.x, defender.y) > 1;

  const defenderTerrain = TERRAIN[terrainAt(game, defender.x, defender.y)];
  if (defenderTerrain.evade) {
    hit -= defenderTerrain.evade;
    notes.push(`${defenderTerrain.name} ${defenderTerrain.evade > 0 ? '−' : '+'}${Math.abs(defenderTerrain.evade)} hit`);
  }
  if (defender.statuses.smoked) { hit -= 35; notes.push('smoke −35 hit'); }
  if (ranged && hasCover(game, attacker.x, attacker.y, defender.x, defender.y)) {
    hit -= 15; notes.push('cover −15 hit');
  }
  if (ranged && terrainAt(game, attacker.x, attacker.y) === 'h') {
    hit += 15; damage += 1; notes.push('high ground +15 hit, +1 dmg');
  }
  const flanked = isFlanked(game, attacker, defender);
  if (flanked) { hit += 15; damage += 2; notes.push('flanked +15 hit, +2 dmg'); }

  const armor = Math.max(0, defOf(defender) + defenderTerrain.defense - (options.ignoreDef || 0));
  damage = Math.max(1, damage - armor);
  hit = Math.max(5, Math.min(100, hit));
  const crit = cls.crit + (flanked ? 10 : 0);
  const counter = !options.noCounter && defender.alive
    && manhattan(attacker.x, attacker.y, defender.x, defender.y) >= classOf(defender).minRange
    && manhattan(attacker.x, attacker.y, defender.x, defender.y) <= classOf(defender).maxRange;
  return { hit, damage, crit, flanked, notes, counter, ranged };
}

// Rolls one attack. Returns an event the caller animates and logs; the reason
// for a miss is named so the player learns the terrain, not just the odds.
export function resolveAttack(game, attacker, defender, options = {}) {
  const preview = attackPreview(game, attacker, defender, options);
  const roll = Math.floor(game.campaign.rng() * 100) + 1;
  const critRoll = Math.floor(game.campaign.rng() * 100) + 1;
  if (roll > preview.hit) {
    const why = preview.notes.find((n) => n.includes('hit')) || 'a clean dodge';
    return { ...preview, outcome: 'miss', dealt: 0, why: why.replace(/ [−+]\d+ hit.*/, '') };
  }
  const crit = critRoll <= preview.crit;
  const dealt = crit ? Math.round(preview.damage * 1.6) : preview.damage;
  defender.hp -= dealt;
  defender.flash = 1;
  if (crit && attacker.faction === 'hero') game.campaign.stats.crits += 1;
  return { ...preview, outcome: crit ? 'crit' : 'hit', dealt };
}

export function applyDamage(game, unit, amount, source) {
  unit.hp -= amount;
  unit.flash = 1;
  return { unit, amount, source, killed: unit.hp <= 0 };
}

export function healUnit(unit, amount) {
  const before = unit.hp;
  unit.hp = Math.min(unit.maxHp, unit.hp + amount);
  return unit.hp - before;
}

// Start-of-activation upkeep: fort rest, burning, cooldowns, expiring stances.
export function upkeep(game, unit) {
  const events = [];
  if (unit.cooldown > 0) unit.cooldown -= 1;
  if (terrainAt(game, unit.x, unit.y) === 'F' && unit.hp < unit.maxHp) {
    events.push({ kind: 'heal', unit, amount: healUnit(unit, 3), why: 'the fort' });
  }
  if (unit.statuses.burn) {
    events.push({ kind: 'damage', ...applyDamage(game, unit, 3, 'burning') });
  }
  for (const name of Object.keys(unit.statuses)) {
    unit.statuses[name] -= 1;
    if (unit.statuses[name] <= 0) delete unit.statuses[name];
  }
  return events;
}

export function checkChapterEnd(game) {
  const heroes = livingUnits(game, 'hero');
  const enemies = livingUnits(game, 'enemy');
  if (!heroes.length) return 'defeat';
  if (!enemies.length) return 'victory';
  if (game.map.goal === 'boss' && !enemies.some((u) => classOf(u).boss)) return 'victory';
  if (game.map.goal === 'seize' && heroes.some((u) => terrainAt(game, u.x, u.y) === 'g')) return 'victory';
  return null;
}
