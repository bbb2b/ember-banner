// Campaign state: builds units from the map data, tracks the initiative
// queue, and carries wounds and boons between chapters.
import { CLASSES, HEROES } from './config.js';
import { MAPS } from './maps.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let nextId = 1;
export function makeUnit(name, cls, faction, x, y) {
  const c = CLASSES[cls];
  return {
    uid: nextId++, name, cls, faction, x, y,
    px: x, py: y, // pixel-space position for animation, in tile units
    hp: c.hp, maxHp: c.hp,
    bonusAtk: 0, bonusDef: 0, bonusMove: 0,
    cooldown: 0, acted: false, alive: true,
    statuses: {}, // burn, rooted, shielded, smoked, hexed, rallied -> rounds left
    flash: 0, lungeX: 0, lungeY: 0, deathFade: 0,
  };
}

export function classOf(unit) { return CLASSES[unit.cls]; }
export function atkOf(unit) { return classOf(unit).atk + unit.bonusAtk + (unit.statuses.rallied ? 2 : 0) - (unit.statuses.hexed ? 3 : 0); }
export function defOf(unit) { return classOf(unit).def + unit.bonusDef + (unit.statuses.shielded ? 4 : 0); }
export function moveOf(unit) { return unit.statuses.rooted ? 0 : classOf(unit).move + unit.bonusMove; }

export function newCampaign(seed) {
  return {
    seed, rng: makeRng(seed),
    chapter: 0, round: 1, boons: [],
    heroCarry: {}, // hero id -> {hp, maxHp, bonusAtk, bonusDef, bonusMove}
    stats: { kills: 0, losses: 0, crits: 0 },
  };
}

export function loadChapter(campaign, chapterIndex) {
  const map = MAPS[chapterIndex];
  campaign.chapter = chapterIndex;
  campaign.round = 1;
  const units = [];
  for (const hero of HEROES) {
    const [x, y] = map.heroes[hero.id];
    const unit = makeUnit(hero.name, hero.cls, 'hero', x, y);
    unit.heroId = hero.id;
    const carry = campaign.heroCarry[hero.id];
    if (carry) {
      unit.maxHp = carry.maxHp;
      unit.hp = Math.min(carry.maxHp, carry.hp + 8); // a night's rest between chapters
      unit.bonusAtk = carry.bonusAtk;
      unit.bonusDef = carry.bonusDef;
      unit.bonusMove = carry.bonusMove;
    }
    units.push(unit);
  }
  for (const foe of map.enemies) {
    units.push(makeUnit(foe.name, foe.cls, 'enemy', foe.at[0], foe.at[1]));
  }
  const game = {
    campaign, map, units,
    queue: [], turnIndex: 0, active: null,
    phase: 'player', // player | enemy | animating | over
    mode: 'move', // move | attack | ability
    cursor: { x: units[0].x, y: units[0].y },
    hover: null,
    reachable: new Map(), attackTargets: [], abilityTiles: [],
    movedFrom: null, hasMoved: false, hasActed: false,
    log: [], effects: [], floaters: [], projectiles: [],
    shake: 0, time: 0, winner: null, message: '',
    muted: false, helpOpen: false,
  };
  startRound(game);
  return game;
}

export function livingUnits(game, faction) {
  return game.units.filter((u) => u.alive && (!faction || u.faction === faction));
}

export function unitAt(game, x, y) {
  return game.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function terrainAt(game, x, y) {
  return game.map.grid[y][x];
}

// Initiative: fastest first; ties go to Wardens, then to deployment order.
export function startRound(game) {
  game.queue = livingUnits(game)
    .slice()
    .sort((a, b) => classOf(b).spd - classOf(a).spd
      || (a.faction === b.faction ? a.uid - b.uid : a.faction === 'hero' ? -1 : 1));
  game.turnIndex = 0;
  for (const unit of game.units) unit.acted = false;
}

export function pushLog(game, html) {
  game.log.unshift(html);
  game.log = game.log.slice(0, 4);
}

export function saveCarry(game) {
  for (const unit of game.units) {
    if (unit.faction !== 'hero') continue;
    game.campaign.heroCarry[unit.heroId] = {
      hp: Math.max(1, unit.hp), maxHp: unit.maxHp,
      bonusAtk: unit.bonusAtk, bonusDef: unit.bonusDef, bonusMove: unit.bonusMove,
    };
  }
}

export function applyBoon(game, boonId) {
  game.campaign.boons.push(boonId);
  for (const unit of livingUnits(game, 'hero')) {
    if (boonId === 'vigor') { unit.maxHp += 4; unit.hp = Math.min(unit.maxHp, unit.hp + 8); }
    if (boonId === 'edge') unit.bonusAtk += 1;
    if (boonId === 'stride') unit.bonusMove += 1;
    if (boonId === 'ward') unit.bonusDef += 1;
  }
  saveCarry(game);
}
