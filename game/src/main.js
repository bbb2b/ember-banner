// Ember Banner — turn engine and campaign flow. Owns the activation loop
// (initiative queue, move-then-act, enemy turns), resolves attacks and
// abilities with animation, and drives chapter victory, boons, and defeat.
import { BOONS, COLS, ROWS } from './config.js';
import { sfx } from './audio.js';
import { applyDamage, checkChapterEnd, healUnit, resolveAttack, upkeep } from './combat.js';
import { planEnemyTurn, planRetreat } from './enemy-ai.js';
import { animatePath, burst, floatText, ringPulse, shootProjectile, updateEffects, wait } from './effects.js';
import { bindInput } from './input.js';
import { inWeaponRange, key, manhattan, reachableTiles, ringTiles } from './pathfinding.js';
import { drawBoard } from './render-board.js';
import { drawEffects, drawUnits } from './render-units.js';
import { cacheElements, updatePanel } from './render-ui.js';
import { spritesReady } from './sprites.js';
import { applyShotPreset, shotChapter } from './shots.js';
import {
  applyBoon, classOf, livingUnits, loadChapter, moveOf, newCampaign,
  pushLog, saveCarry, startRound, unitAt,
} from './state.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
cacheElements();
// Repaint the side panel portrait once painted sprites arrive.
spritesReady.then(() => { if (game) updatePanel(game); });

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed')) || (shot ? 7 : Math.floor(Math.random() * 1e9));
let campaign = newCampaign(seed);
let game = null;
let overlayAction = null;

function refreshRanges() {
  const active = game.active;
  game.attackTargets = [];
  game.abilityTiles = [];
  game.abilityTargets = [];
  if (!active || !active.alive) { game.reachable = new Map(); return; }
  game.reachable = game.hasMoved ? new Map() : reachableTiles(game, active, moveOf(active));
  const cls = classOf(active);
  game.attackTargets = livingUnits(game, active.faction === 'hero' ? 'enemy' : 'hero')
    .filter((u) => inWeaponRange(cls, active.x, active.y, u.x, u.y));
  if (game.mode === 'ability') {
    const ability = cls.ability;
    if (ability.kind === 'tile') {
      game.abilityTiles = ringTiles(active.x, active.y, ability.minRange, ability.maxRange);
    } else if (ability.kind === 'enemy' || ability.kind === 'ally') {
      const faction = ability.kind === 'enemy'
        ? (active.faction === 'hero' ? 'enemy' : 'hero') : active.faction;
      game.abilityTargets = livingUnits(game, faction).filter((u) => {
        const d = manhattan(active.x, active.y, u.x, u.y);
        return d >= ability.minRange && d <= ability.maxRange;
      });
    }
  }
}

function showOverlay({ kicker, title, body, button, onButton, boons }) {
  const overlay = document.getElementById('overlay');
  document.getElementById('overlay-kicker').textContent = kicker;
  document.getElementById('overlay-title').textContent = title;
  document.getElementById('overlay-body').innerHTML = body;
  const btn = document.getElementById('overlay-button');
  btn.textContent = button || 'Continue';
  btn.style.display = button === null ? 'none' : '';
  overlayAction = onButton || null;
  const row = document.getElementById('boon-row');
  row.innerHTML = '';
  if (boons) {
    for (const boon of boons) {
      const card = document.createElement('button');
      card.className = 'boon-card';
      card.innerHTML = `<span class="boon-icon">${boon.icon}</span><b>${boon.name}</b><span>${boon.text}</span>`;
      card.addEventListener('click', () => { sfx.heal(); hideOverlay(); onButton(boon); });
      row.appendChild(card);
    }
  }
  overlay.hidden = false;
}
function hideOverlay() { document.getElementById('overlay').hidden = true; }
document.getElementById('overlay-button').addEventListener('click', () => {
  sfx.unlock();
  hideOverlay();
  if (overlayAction) overlayAction();
});

function setupChapter(index, { intro = true } = {}) {
  game = loadChapter(campaign, index);
  game.active = null;
  game.phase = 'intro';
  pushLog(game, `<b>${game.map.title}</b> — ${game.map.intro}`);
  updatePanel(game);
  if (intro) {
    showOverlay({
      kicker: `CHAPTER ${index + 1} OF 3`,
      title: game.map.title.split('· ')[1],
      body: `${game.map.intro}<br><br><b>Objective:</b> ${game.map.objective}.<br>`
        + 'Each round, units act in speed order — move, then attack or use an ability. '
        + 'Blue is movement, red rings are targets, and the preview always tells you why.',
      button: '⚔ Begin the battle',
      onButton: () => beginActivation(),
    });
  }
}

async function handleDeath(unit, killer) {
  if (unit.hp > 0 || !unit.alive) return;
  unit.hp = 0;
  unit.alive = false;
  unit.deathFade = 0;
  burst(game, unit.x, unit.y, unit.faction === 'hero' ? '#35c4b5' : '#e4573d', 26, 170);
  floatText(game, unit.x, unit.y, unit.faction === 'hero' ? 'FALLEN' : 'SLAIN', '#ffd95e', true);
  pushLog(game, unit.faction === 'hero'
    ? `<b>${unit.name}</b> has fallen${killer ? ` to ${killer.name}` : ''}.`
    : `<b>${unit.name}</b> is slain${killer ? ` by ${killer.name}` : ''}!`);
  if (unit.faction === 'enemy') campaign.stats.kills += 1;
  else campaign.stats.losses += 1;
  sfx.death();
  updatePanel(game);
  await wait(420);
}

function chapterEnded() {
  const result = checkChapterEnd(game);
  if (!result) return false;
  game.phase = 'over';
  game.winner = result;
  game.attackTargets = [];
  game.abilityTiles = [];
  if (result === 'victory') {
    sfx.victory();
    saveCarry(game);
    const last = campaign.chapter >= 2;
    game.message = last
      ? `The Ember Gate burns bright again. ${campaign.stats.kills} foes slain, ${campaign.stats.crits} critical hits, ${campaign.stats.losses} Wardens lost.`
      : 'The Wardens catch their breath. Choose a boon before marching on.';
    pushLog(game, '<b>Victory!</b> The chapter is won.');
    if (last) {
      showOverlay({
        kicker: 'CAMPAIGN COMPLETE', title: 'The banner flies again',
        body: game.message, button: '↻ Play the campaign again',
        onButton: () => { campaign = newCampaign(seed + 1); setupChapter(0); },
      });
    } else {
      const pool = BOONS.slice();
      const choices = [];
      while (choices.length < 3) {
        choices.push(pool.splice(Math.floor(campaign.rng() * pool.length), 1)[0]);
      }
      showOverlay({
        kicker: 'VICTORY', title: 'The field is yours',
        body: game.message, button: null, boons: choices,
        onButton: (boon) => {
          applyBoon(game, boon.id);
          setupChapter(campaign.chapter + 1);
        },
      });
    }
  } else {
    sfx.defeat();
    game.message = 'The banner falls in the mud. The chapter can be retried — the Wardens remember what they learned.';
    pushLog(game, '<b>Defeat.</b> Every Warden has fallen.');
    showOverlay({
      kicker: 'DEFEAT', title: 'The banner falls',
      body: game.message, button: '↻ Retry this chapter',
      onButton: () => setupChapter(campaign.chapter),
    });
  }
  updatePanel(game);
  return true;
}

async function beginActivation() {
  if (game.phase === 'over') return;
  while (game.turnIndex < game.queue.length && !game.queue[game.turnIndex].alive) game.turnIndex += 1;
  if (game.turnIndex >= game.queue.length) {
    campaign.round += 1;
    startRound(game);
    pushLog(game, `<b>Round ${campaign.round}</b> — the order reshuffles by speed.`);
    sfx.turn();
    return beginActivation();
  }
  const unit = game.queue[game.turnIndex];
  game.active = unit;
  game.hasMoved = false;
  game.hasActed = false;
  game.movedFrom = null;
  game.mode = 'move';
  game.hoverPath = null;
  game.threatTiles = null;
  game.cursor = { x: unit.x, y: unit.y };
  game.hover = { x: unit.x, y: unit.y };
  game.phase = unit.faction === 'hero' ? 'player' : 'enemy';

  for (const event of upkeep(game, unit)) {
    if (event.kind === 'heal') {
      floatText(game, unit.x, unit.y, `+${event.amount}`, '#93e08a');
      pushLog(game, `<b>${unit.name}</b> rests in ${event.why} (+${event.amount} HP).`);
    } else {
      floatText(game, unit.x, unit.y, `-${event.amount} 🔥`, '#ff9a3d');
      pushLog(game, `<b>${unit.name}</b> burns for ${event.amount}.`);
      await handleDeath(unit, null);
    }
  }
  refreshRanges();
  updatePanel(game);
  if (!unit.alive) return endActivation();
  if (chapterEnded()) return;
  if (unit.faction === 'hero') {
    sfx.turn();
    pushLog(game, `<b>${unit.name}</b> to move — ${moveOf(unit)} tiles, then strike or use ${classOf(unit).ability.name}.`);
    updatePanel(game);
  } else {
    await wait(520);
    if (game.phase !== 'enemy' || game.active !== unit) return;
    await runEnemyActivation(unit);
  }
}

async function endActivation() {
  if (game.active) game.active.acted = true;
  game.attackTargets = [];
  game.abilityTiles = [];
  game.abilityTargets = [];
  game.hoverPath = null;
  game.threatTiles = null;
  if (chapterEnded()) return;
  game.turnIndex += 1;
  await wait(180);
  beginActivation();
}

async function moveUnit(unit, dest) {
  const path = dest.path;
  if (path.length > 1) {
    sfx.step();
    await animatePath(unit, path, 135);
  }
  unit.x = dest.x;
  unit.y = dest.y;
  unit.px = dest.x;
  unit.py = dest.y;
  ringPulse(game, dest.x, dest.y, unit.faction === 'hero' ? '#35c4b5' : '#e4573d');
}

async function strike(attacker, defender, options = {}) {
  const cls = classOf(attacker);
  const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  if (dist > 1 || cls.maxRange > 1) {
    shootProjectile(game, attacker, defender,
      attacker.cls === 'mage' || attacker.cls === 'herald' ? 'fireball'
        : attacker.cls === 'hexer' ? 'hex' : 'arrow');
    if (attacker.cls === 'mage' || attacker.cls === 'herald') sfx.fireball();
    else sfx.bow();
    await wait(360);
  } else {
    attacker.lungeX = Math.sign(defender.x - attacker.x) * 15;
    attacker.lungeY = Math.sign(defender.y - attacker.y) * 11;
    sfx.swing();
    await wait(190);
  }
  const result = resolveAttack(game, attacker, defender, options);
  if (result.outcome === 'miss') {
    floatText(game, defender.x, defender.y, 'MISS', '#cfd8e6', true);
    pushLog(game, `<b>${attacker.name}</b> misses <b>${defender.name}</b> — ${result.why} (${result.hit}% to hit).`);
    sfx.miss();
  } else {
    const crit = result.outcome === 'crit';
    floatText(game, defender.x, defender.y, crit ? `CRIT ${result.dealt}!` : `-${result.dealt}`,
      crit ? '#ffd95e' : '#ffffff', crit);
    burst(game, defender.x, defender.y, crit ? '#ffd95e' : '#e4573d', crit ? 24 : 14);
    if (crit) game.shake = Math.max(game.shake, 5);
    pushLog(game, `<b>${attacker.name}</b> ${crit ? 'crits' : 'hits'} <b>${defender.name}</b> for ${result.dealt}`
      + `${result.flanked ? ' (flanked!)' : ''}.`);
    if (crit) sfx.crit(); else sfx.hit();
  }
  updatePanel(game);
  await handleDeath(defender, attacker);
  await wait(260);
  return result;
}

async function attackAndCounter(attacker, defender, options = {}) {
  const result = await strike(attacker, defender, options);
  if (defender.alive && result.counter && attacker.alive && !options.noCounter) {
    pushLog(game, `<b>${defender.name}</b> counterattacks!`);
    updatePanel(game);
    await wait(240);
    await strike(defender, attacker, { bonusDamage: -2, noCounter: true });
  }
  return result;
}

async function useAbility(unit, target, tile) {
  const ability = classOf(unit).ability;
  unit.cooldown = ability.cooldown + 1; // ticks down at each of its activations
  pushLog(game, `<b>${unit.name}</b> uses <b>${ability.icon} ${ability.name}</b>!`);
  updatePanel(game);

  if (unit.cls === 'knight') {
    unit.statuses.shielded = 1;
    ringPulse(game, unit.x, unit.y, '#78c8ff');
    floatText(game, unit.x, unit.y, 'SHIELD WALL', '#a8dcff', true);
    sfx.shield();
    await wait(480);
  } else if (unit.cls === 'scout') {
    unit.statuses.smoked = 1;
    burst(game, unit.x, unit.y, '#cfd8e6', 22, 90);
    floatText(game, unit.x, unit.y, 'SMOKE STEP', '#e6ecf5', true);
    sfx.miss();
    await wait(420);
    // The smoke buys a second move, but the action is spent.
    game.hasActed = true;
    game.hasMoved = false;
    game.movedFrom = null;
    game.mode = 'move';
    game.phase = 'player';
    refreshRanges();
    pushLog(game, `<b>${unit.name}</b> slips away — move up to ${moveOf(unit)} tiles, then the turn ends.`);
    updatePanel(game);
    return 'extra-move';
  } else if (unit.cls === 'cleric') {
    const healed = healUnit(target, 11);
    delete target.statuses.burn;
    delete target.statuses.rooted;
    burst(game, target.x, target.y, '#93e08a', 20, 80);
    floatText(game, target.x, target.y, `+${healed} ✚`, '#93e08a', true);
    pushLog(game, `<b>${unit.name}</b> mends <b>${target.name}</b> for ${healed} HP.`);
    sfx.heal();
    await wait(520);
  } else if (unit.cls === 'archer') {
    const result = await strike(unit, target, { bonusDamage: -3, noCounter: true });
    if (result.outcome !== 'miss' && target.alive) {
      target.statuses.rooted = 2;
      floatText(game, target.x, target.y, 'ROOTED ⛓', '#ffd95e', true);
      pushLog(game, `<b>${target.name}</b> is pinned — move 0 next turn.`);
    }
  } else if (unit.cls === 'mage' || unit.cls === 'herald') {
    shootProjectile(game, unit, tile, 'fireball');
    sfx.fireball();
    await wait(500);
    game.shake = Math.max(game.shake, 7);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        burst(game, tile.x + dx, tile.y + dy, '#ff8a3d', 12, 150);
      }
    }
    const caught = game.units.filter((u) => u.alive
      && Math.abs(u.x - tile.x) <= 1 && Math.abs(u.y - tile.y) <= 1);
    for (const victim of caught) {
      applyDamage(game, victim, 7, 'fireball');
      victim.statuses.burn = 2;
      floatText(game, victim.x, victim.y, '-7 🔥', '#ff9a3d', true);
    }
    pushLog(game, `The blast catches ${caught.map((u) => `<b>${u.name}</b>`).join(', ') || 'nobody'} — 7 damage and burning.`);
    updatePanel(game);
    for (const victim of caught) await handleDeath(victim, unit);
    await wait(320);
  } else if (unit.cls === 'brute') {
    const adjacent = livingUnits(game, 'hero')
      .filter((u) => manhattan(unit.x, unit.y, u.x, u.y) === 1);
    for (const victim of adjacent) await strike(unit, victim, { noCounter: true });
  } else if (unit.cls === 'warlord') {
    for (const ally of livingUnits(game, 'enemy')) {
      if (ally !== unit) {
        ally.statuses.rallied = 2;
        floatText(game, ally.x, ally.y, '⚑ +2 ATK', '#ffd95e');
      }
    }
    floatText(game, unit.x, unit.y, 'EMBER ROAR!', '#ff9a3d', true);
    game.shake = Math.max(game.shake, 5);
    sfx.crit();
    await wait(560);
  } else if (unit.cls === 'hexer') {
    const result = await strike(unit, target, { bonusDamage: -5, noCounter: true });
    if (result.outcome !== 'miss' && target.alive) {
      target.statuses.burn = 2;
      target.statuses.hexed = 2;
      floatText(game, target.x, target.y, 'HEXED ☾', '#d9b8ff', true);
    }
  } else if (unit.cls === 'crossbow') {
    await attackAndCounter(unit, target, { ignoreDef: 3 });
  }
  return 'done';
}

async function runEnemyActivation(unit) {
  game.phase = 'animating';
  const plan = planEnemyTurn(game, unit);
  if (plan.dest.x !== unit.x || plan.dest.y !== unit.y) {
    await moveUnit(unit, plan.dest);
    updatePanel(game);
    await wait(220);
  }
  if (!unit.alive || chapterEnded()) return endActivation();
  const { action } = plan;
  if (action.type === 'attack' && action.target.alive) {
    await attackAndCounter(unit, action.target);
    if (unit.cls === 'skirmisher' && unit.alive) {
      const retreat = planRetreat(game, unit);
      if (retreat && (retreat.x !== unit.x || retreat.y !== unit.y)) {
        pushLog(game, `<b>${unit.name}</b> hits and runs!`);
        await moveUnit(unit, retreat);
      }
    }
  } else if (action.type === 'ability') {
    await useAbility(unit, action.target, action.tile);
  } else {
    pushLog(game, `<b>${unit.name}</b> advances and holds position.`);
    await wait(320);
  }
  updatePanel(game);
  endActivation();
}

// ---- player actions -------------------------------------------------------

function setHover(x, y) {
  if (!game) return;
  if (x === null) {
    game.hover = null;
    game.hoverPath = null;
    game.threatTiles = null;
  } else {
    game.hover = { x, y };
    game.cursor = { x, y };
    const tile = game.reachable.get(key(x, y));
    game.hoverPath = tile && !game.hasMoved && game.phase === 'player' ? tile.path : null;
    const hovered = unitAt(game, x, y);
    if (hovered && hovered.faction === 'enemy' && hovered !== game.active
      && game.mode === 'move' && !game.attackTargets.includes(hovered)) {
      const reach = reachableTiles(game, hovered, moveOf(hovered));
      const threat = new Map();
      for (const dest of reach.values()) {
        for (const t of ringTiles(dest.x, dest.y, classOf(hovered).minRange, classOf(hovered).maxRange)) {
          threat.set(key(t.x, t.y), t);
        }
      }
      game.threatTiles = [...threat.values()];
    } else {
      game.threatTiles = null;
    }
  }
  updatePanel(game);
}

async function playerClick(x, y) {
  if (!game || game.phase !== 'player') return;
  const active = game.active;
  if (!active || active.faction !== 'hero') return;
  setHover(x, y);
  const clicked = unitAt(game, x, y);

  if (game.mode === 'ability') {
    const ability = classOf(active).ability;
    if (ability.kind === 'tile'
      && game.abilityTiles.some((t) => t.x === x && t.y === y)) {
      game.phase = 'animating';
      game.mode = 'move';
      await useAbility(active, null, { x, y });
      game.hasActed = true;
      updatePanel(game);
      return endActivation();
    }
    if (clicked && game.abilityTargets.includes(clicked)) {
      game.phase = 'animating';
      game.mode = 'move';
      await useAbility(active, clicked, null);
      game.hasActed = true;
      updatePanel(game);
      return endActivation();
    }
    game.mode = 'move';
    refreshRanges();
    updatePanel(game);
    return;
  }

  if (!game.hasActed && clicked && game.attackTargets.includes(clicked)) {
    game.phase = 'animating';
    game.attackTargets = [];
    await attackAndCounter(active, clicked);
    game.hasActed = true;
    updatePanel(game);
    return endActivation();
  }

  if (!game.hasMoved) {
    const dest = game.reachable.get(key(x, y));
    if (dest && (x !== active.x || y !== active.y)) {
      game.phase = 'animating';
      game.movedFrom = { x: active.x, y: active.y };
      game.hoverPath = null;
      await moveUnit(active, dest);
      game.hasMoved = true;
      game.phase = 'player';
      refreshRanges();
      pushLog(game, `<b>${active.name}</b> moves to ${dest.x + 1},${dest.y + 1}.`
        + (game.hasActed ? '' : game.attackTargets.length
          ? ` ${game.attackTargets.map((u) => u.name).join(', ')} in range!`
          : ' No foe in range — ability, undo (U), or wait (E).'));
      updatePanel(game);
      if (game.hasActed) return endActivation(); // smoke-step move spends the turn
      if (chapterEnded()) return;
      return;
    }
  }
  sfx.select();
  updatePanel(game);
}

async function armAbility() {
  if (!game || game.phase !== 'player') return;
  const active = game.active;
  if (!active || active.faction !== 'hero' || game.hasActed) return;
  if (active.cooldown > 0) {
    pushLog(game, `${classOf(active).ability.name} is ready in ${active.cooldown} of ${active.name}’s turns.`);
    updatePanel(game);
    return;
  }
  if (game.mode === 'ability') {
    game.mode = 'move';
    refreshRanges();
    updatePanel(game);
    return;
  }
  const ability = classOf(active).ability;
  if (ability.kind === 'self') {
    game.phase = 'animating';
    const outcome = await useAbility(active, active, null);
    if (outcome !== 'extra-move') {
      game.hasActed = true;
      updatePanel(game);
      endActivation();
    }
    return;
  }
  game.mode = 'ability';
  refreshRanges();
  sfx.select();
  pushLog(game, `<b>${ability.icon} ${ability.name}</b> — ${ability.text}`);
  updatePanel(game);
}

function undoMove() {
  if (!game || game.phase !== 'player' || !game.movedFrom || game.hasActed) return;
  const active = game.active;
  active.x = game.movedFrom.x;
  active.y = game.movedFrom.y;
  active.px = active.x;
  active.py = active.y;
  game.movedFrom = null;
  game.hasMoved = false;
  game.mode = 'move';
  refreshRanges();
  pushLog(game, `<b>${active.name}</b> steps back. Choose another path.`);
  sfx.select();
  updatePanel(game);
}

function waitTurn() {
  if (!game || game.phase !== 'player') return;
  pushLog(game, `<b>${game.active.name}</b> waits, watching the field.`);
  game.phase = 'animating';
  endActivation();
}

function showHelp() {
  if (!game || game.phase === 'animating') return;
  const wasPhase = game.phase;
  showOverlay({
    kicker: 'HOW TO PLAY', title: 'Ember Banner',
    body: 'Units act one at a time in <b>speed order</b> (top bar). On a Warden’s turn: '
      + '<b>click a blue tile</b> to move, then <b>click a red-ringed foe</b> to attack — '
      + 'or press <b>Q</b> for their ability, <b>U</b> to undo the move, <b>E</b> to wait.<br><br>'
      + '<b>Terrain matters:</b> pines give +20 evade, high ground boosts ranged shots, '
      + 'forts heal, ice is slippery, lava and rivers block. <b>Flanking</b> — an ally beside '
      + 'your target — adds +15 hit and +2 damage. Hover any foe to see its threat wash, '
      + 'and read the preview: it always says why a shot might miss.<br><br>'
      + 'Three chapters, one campaign. Win, choose a boon, march on. <b>WASD + Enter</b> '
      + 'plays without a mouse; <b>R</b> restarts the chapter, <b>M</b> mutes.',
    button: 'Back to the battle',
    onButton: () => { if (game.phase === 'intro') beginActivation(); else game.phase = wasPhase; },
  });
  if (game.phase === 'player') game.phase = 'help';
}

// ---- boot -----------------------------------------------------------------

bindInput(canvas, {
  hover: setHover,
  click: playerClick,
  cursor: () => game.cursor,
  moveCursor: (dx, dy) => {
    const x = Math.max(0, Math.min(COLS - 1, game.cursor.x + dx));
    const y = Math.max(0, Math.min(ROWS - 1, game.cursor.y + dy));
    setHover(x, y);
  },
  ability: armAbility,
  undo: undoMove,
  wait: waitTurn,
  cancel: () => {
    if (game.mode === 'ability') { game.mode = 'move'; refreshRanges(); updatePanel(game); }
    else setHover(null);
  },
  help: showHelp,
  mute: () => {
    const muted = sfx.toggleMute();
    pushLog(game, muted ? 'Sound off.' : 'Sound on.');
    updatePanel(game);
  },
  restart: () => {
    if (game.phase === 'animating' || game.phase === 'enemy') return;
    hideOverlay();
    setupChapter(campaign.chapter);
  },
  inspectNext: () => {
    const units = livingUnits(game);
    const current = game.hover ? unitAt(game, game.hover.x, game.hover.y) : null;
    const next = units[(units.indexOf(current) + 1) % units.length];
    if (next) setHover(next.x, next.y);
  },
});

if (shot) {
  setupChapter(shotChapter(shot), { intro: false });
  const preset = applyShotPreset(game, shot);
  campaign.round = preset.round;
  game.queue = preset.queue;
  game.turnIndex = preset.turnIndex;
  beginActivation().then(() => {
    if (preset.ability) armAbility();
    if (preset.hover) setHover(preset.hover.x, preset.hover.y);
    updatePanel(game);
  });
} else {
  setupChapter(0);
}

// Render loop: terrain, overlays, units, effects — with a little screen shake.
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (game) {
    game.time += dt;
    updateEffects(game, dt);
    ctx.save();
    if (game.shake > 0) {
      ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
    }
    drawBoard(ctx, game);
    drawUnits(ctx, game);
    drawEffects(ctx, game);
    ctx.restore();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__emberBanner = {
  get game() { return game; },
  get campaign() { return campaign; },
  click: playerClick,
  ability: armAbility,
  wait: waitTurn,
};
