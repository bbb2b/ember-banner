// Side panel and header: turn-order chips, the inspected unit's card, the
// combat preview with its reasons, action buttons, terrain notes, and log.
import { TERRAIN } from './config.js';
import { attackPreview } from './combat.js';
import { key, manhattan } from './pathfinding.js';
import { atkOf, classOf, defOf, moveOf, terrainAt, unitAt } from './state.js';

const el = (id) => document.getElementById(id);
const els = {};
export function cacheElements() {
  for (const id of [
    'chapter-label', 'turn-order', 'phase-label', 'round-label', 'objective-text',
    'unit-portrait', 'unit-name', 'unit-faction', 'unit-class', 'hp-fill', 'hp-text',
    'stat-move', 'stat-atk', 'stat-def', 'stat-spd', 'unit-status',
    'preview-title', 'preview-body', 'preview-numbers',
    'ability-button', 'undo-button', 'wait-button', 'ability-text',
    'terrain-title', 'terrain-body', 'log',
  ]) els[id] = el(id);
}

const STATUS_TEXT = {
  burn: '🔥 Burning (−3 HP/turn)', rooted: '⛓ Rooted (move 0)',
  shielded: '🛡 Shield Wall (+4 def)', smoked: '☁ Smoked (+35 evade)',
  hexed: '☾ Hexed (−3 atk)', rallied: '⚑ Rallied (+2 atk)',
};

function chip(text, value, tone = '') {
  return `<span class="preview-chip ${tone}">${text} <b>${value}</b></span>`;
}

function updateTurnOrder(game) {
  els['turn-order'].innerHTML = game.queue.map((unit) => {
    const cls = classOf(unit);
    const state = unit === game.active ? 'active' : unit.acted || !unit.alive ? 'done' : '';
    const hpPct = Math.max(0, Math.round((unit.hp / unit.maxHp) * 100));
    return `<li class="turn-chip ${unit.faction} ${state}" title="${unit.name} — ${cls.label}">
      <span class="chip-hp"><i style="width:${hpPct}%"></i></span>${cls.glyph}
      <span class="chip-name">${unit.name.split(' ').pop()}</span></li>`;
  }).join('');
}

function updateUnitCard(game, unit) {
  if (!unit) return;
  const cls = classOf(unit);
  els['unit-portrait'].textContent = cls.glyph;
  els['unit-portrait'].className = unit.faction === 'enemy' ? 'enemy' : '';
  els['unit-portrait'].id = 'unit-portrait';
  els['unit-name'].textContent = unit.name;
  els['unit-faction'].textContent = unit.faction === 'hero' ? 'WARDEN' : cls.boss ? '★ COMMANDER' : 'RAIDER';
  els['unit-faction'].className = unit.faction === 'enemy' ? 'enemy' : '';
  els['unit-faction'].id = 'unit-faction';
  const range = cls.minRange === cls.maxRange ? `range ${cls.minRange}` : `range ${cls.minRange}–${cls.maxRange}`;
  els['unit-class'].textContent = `${cls.label} · ${cls.weapon}, ${range}`;
  els['hp-fill'].style.width = `${Math.max(0, (unit.hp / unit.maxHp) * 100)}%`;
  els['hp-fill'].className = unit.faction === 'enemy' ? 'enemy' : '';
  els['hp-fill'].id = 'hp-fill';
  els['hp-text'].textContent = `${Math.max(0, unit.hp)} / ${unit.maxHp} HP`;
  els['stat-move'].textContent = moveOf(unit);
  els['stat-atk'].textContent = atkOf(unit);
  els['stat-def'].textContent = defOf(unit);
  els['stat-spd'].textContent = cls.spd;
  const statuses = Object.keys(unit.statuses).map((s) => STATUS_TEXT[s]).filter(Boolean);
  if (unit.cooldown > 0) statuses.push(`✦ ${cls.ability.name} ready in ${unit.cooldown}`);
  els['unit-status'].textContent = statuses.join(' · ');
}

function updatePreview(game) {
  const active = game.active;
  const hover = game.hover;
  const hoverUnit = hover ? unitAt(game, hover.x, hover.y) : null;
  let title = 'Move preview';
  let body = 'Blue tiles are reachable. Red-ringed foes can be attacked from here.';
  let numbers = '';

  if (game.phase === 'over') {
    title = game.winner === 'victory' ? 'Victory' : 'Defeat';
    body = game.message;
  } else if (!active) {
    body = 'The field holds its breath…';
  } else if (active.faction === 'enemy') {
    title = 'Enemy turn';
    body = `${active.name} the ${classOf(active).label} is moving. Watch the red rings — that is where the blow lands.`;
  } else if (game.mode === 'ability') {
    const ability = classOf(active).ability;
    title = `${ability.icon} ${ability.name}`;
    body = ability.text;
    if (hoverUnit && game.abilityTargets && game.abilityTargets.includes(hoverUnit)) {
      if (ability.kind === 'ally') {
        numbers = chip('Heal', `+${Math.min(11, hoverUnit.maxHp - hoverUnit.hp)} HP`, 'good')
          + chip('Target', hoverUnit.name);
      } else {
        const opts = active.cls === 'archer' ? { bonusDamage: -3, noCounter: true }
          : active.cls === 'crossbow' ? { ignoreDef: 3 } : {};
        const p = attackPreview(game, active, hoverUnit, opts);
        numbers = chip('Hit', `${p.hit}%`, p.hit >= 75 ? 'good' : 'bad')
          + chip('Damage', p.damage) + chip('Crit', `${p.crit}%`);
        if (p.notes.length) body += ` ${p.notes.join(' · ')}.`;
      }
    } else if (hover && game.abilityTiles.some((t) => t.x === hover.x && t.y === hover.y)) {
      const caught = game.units.filter((u) => u.alive
        && Math.abs(u.x - hover.x) <= 1 && Math.abs(u.y - hover.y) <= 1);
      const foes = caught.filter((u) => u.faction === 'enemy').length;
      const friends = caught.filter((u) => u.faction === 'hero').length;
      numbers = chip('Blast', '3×3') + chip('Foes caught', foes, foes ? 'good' : 'bad')
        + (friends ? chip('Allies caught', friends, 'bad') : '');
      body = 'Everyone in the blast takes 7 damage and burns — friend and foe alike.';
    }
  } else if (hoverUnit && hoverUnit.faction === 'enemy' && game.attackTargets.includes(hoverUnit)) {
    const p = attackPreview(game, active, hoverUnit);
    title = `${active.name} → ${hoverUnit.name}`;
    body = p.notes.length
      ? `Why: ${p.notes.join(' · ')}.`
      : 'A clean shot with nothing in the way.';
    if (p.counter && hoverUnit.hp > p.damage) body += ` ${hoverUnit.name} will counterattack.`;
    if (p.damage >= hoverUnit.hp) body += ' This blow can finish them.';
    numbers = chip('Hit', `${p.hit}%`, p.hit >= 75 ? 'good' : p.hit >= 55 ? '' : 'bad')
      + chip('Damage', p.damage)
      + chip('Crit', `${p.crit}%`)
      + chip('Foe HP', `${Math.max(0, hoverUnit.hp)}`);
  } else if (hoverUnit && hoverUnit !== active) {
    const cls = classOf(hoverUnit);
    title = `${hoverUnit.name} · ${cls.label}`;
    body = hoverUnit.faction === 'enemy'
      ? `Threatens ${moveOf(hoverUnit) + cls.maxRange} tiles. Orange wash shows where it can strike next.`
      : `${cls.ability.icon} ${cls.ability.name}: ${cls.ability.text}`;
    numbers = chip('HP', `${Math.max(0, hoverUnit.hp)}/${hoverUnit.maxHp}`)
      + chip('Move', moveOf(hoverUnit)) + chip('Atk', atkOf(hoverUnit)) + chip('Def', defOf(hoverUnit));
  } else if (hover && game.reachable.has(key(hover.x, hover.y)) && !game.hasMoved) {
    const tile = game.reachable.get(key(hover.x, hover.y));
    const terrain = TERRAIN[terrainAt(game, hover.x, hover.y)];
    title = `Move to ${terrain.name}`;
    body = terrain.blurb;
    const foesFromThere = game.units.filter((u) => u.alive && u.faction === 'enemy'
      && manhattan(hover.x, hover.y, u.x, u.y) >= classOf(active).minRange
      && manhattan(hover.x, hover.y, u.x, u.y) <= classOf(active).maxRange).length;
    numbers = chip('Move cost', `${tile.cost}/${moveOf(active)}`)
      + chip('Foes in range', foesFromThere, foesFromThere ? 'good' : '');
  } else if (game.hasMoved && !game.hasActed) {
    title = 'Choose your strike';
    body = game.attackTargets.length
      ? 'Click a red-ringed foe to attack, press Q for your ability, or E to wait. U undoes the move.'
      : 'No foe in range from here. Press Q for your ability, U to undo the move, or E to wait.';
  }

  els['preview-title'].textContent = title;
  els['preview-body'].textContent = body;
  els['preview-numbers'].innerHTML = numbers;
}

export function updatePanel(game) {
  els['chapter-label'].textContent = game.map.title;
  els['objective-text'].textContent = game.map.objective;
  els['round-label'].textContent = `Round ${game.campaign.round}`;
  const phase = els['phase-label'];
  if (game.phase === 'over') {
    phase.textContent = game.winner === 'victory' ? 'VICTORY' : 'DEFEAT';
    phase.className = game.winner === 'victory' ? '' : 'enemy';
  } else if (game.active && game.active.faction === 'enemy') {
    phase.textContent = 'ENEMY TURN';
    phase.className = 'enemy';
  } else {
    phase.textContent = 'YOUR MOVE';
    phase.className = '';
  }
  phase.id = 'phase-label';

  updateTurnOrder(game);
  const hoverUnit = game.hover ? unitAt(game, game.hover.x, game.hover.y) : null;
  updateUnitCard(game, hoverUnit || game.active);
  updatePreview(game);

  const active = game.active;
  const canAct = game.phase === 'player' && active && active.faction === 'hero' && !game.hasActed;
  const ability = active ? classOf(active).ability : null;
  els['ability-button'].disabled = !canAct || !ability || active.cooldown > 0;
  els['ability-button'].className = game.mode === 'ability' ? 'armed' : '';
  els['ability-button'].innerHTML = ability
    ? `${ability.icon} ${ability.name}${active.cooldown > 0 ? ` (${active.cooldown})` : ''} <kbd>Q</kbd>`
    : '✦ Ability <kbd>Q</kbd>';
  els['undo-button'].disabled = !(canAct && game.movedFrom);
  els['wait-button'].disabled = !canAct;
  els['ability-text'].innerHTML = ability && active.faction === 'hero'
    ? `<b>${ability.icon} ${ability.name}</b> — ${ability.text}`
    : 'Hold the bridge, flank with a friend, and mind the pines: cover is worth more than armor.';

  const focus = game.hover || game.cursor;
  if (focus) {
    const terrain = TERRAIN[terrainAt(game, focus.x, focus.y)];
    els['terrain-title'].textContent = terrain.name;
    els['terrain-body'].textContent = terrain.blurb;
  }

  const [latest, ...older] = game.log;
  els['log'].innerHTML = (latest || '')
    + (older[0] ? `<span class="log-old">${older[0].replace(/<[^>]+>/g, '')}</span>` : '');
}
