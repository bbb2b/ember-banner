// Static game data: board size, terrain rules, and every unit class with its
// stats, weapon, silhouette glyph, and signature ability.
export const COLS = 12;
export const ROWS = 9;
export const TILE = 68;

export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, evade: 0, defense: 0, blurb: 'Open ground. No bonus, no cover.' },
  'f': { name: 'Pinewood', cost: 2, evade: 20, defense: 0, blurb: 'Costs 2 move. +20 evade — arrows and spells struggle here.' },
  'h': { name: 'High ground', cost: 2, evade: 0, defense: 0, blurb: 'Costs 2 move. Ranged attacks from here gain +15 hit and +1 damage.' },
  'r': { name: 'River', cost: Infinity, evade: 0, defense: 0, blurb: 'Too deep to wade. Cross at a bridge or ford.' },
  'b': { name: 'Bridge', cost: 1, evade: 0, defense: 0, blurb: 'A narrow crossing. Whoever holds it holds the map.' },
  'F': { name: 'Old fort', cost: 1, evade: 10, defense: 2, blurb: '+10 evade, +2 defense, and restores 3 HP at the start of your turn.' },
  'g': { name: 'Ember Gate', cost: 1, evade: 10, defense: 1, blurb: 'Seize it: end a Warden activation standing here to win the chapter.' },
  's': { name: 'Snowfield', cost: 1, evade: 0, defense: 0, blurb: 'Cold, bright, and honest. No bonus, no cover.' },
  'i': { name: 'Frozen lake', cost: 1, evade: -10, defense: 0, blurb: 'Fast ice, no footing: −10 evade while you stand on it.' },
  'a': { name: 'Ash waste', cost: 1, evade: 0, defense: 0, blurb: 'Grey ash over old stone. No bonus, no cover.' },
  'l': { name: 'Lava flow', cost: Infinity, evade: 0, defense: 0, blurb: 'Molten rock. Nobody crosses, not even the Herald.' },
  'R': { name: 'Ruined wall', cost: Infinity, evade: 0, defense: 0, blurb: 'Broken masonry. Blocks movement and gives the far side cover.' },
};

export const CLASSES = {
  knight: {
    label: 'Knight', glyph: '♞', weapon: 'Sword', minRange: 1, maxRange: 1,
    hp: 30, move: 4, atk: 9, def: 4, spd: 5, hit: 90, crit: 10,
    ability: { name: 'Shield Wall', icon: '🛡', cooldown: 3, kind: 'self',
      text: 'Raise a shield: +4 defense and immune to flanking until your next turn.' },
  },
  archer: {
    label: 'Archer', glyph: '➶', weapon: 'Longbow', minRange: 2, maxRange: 3,
    hp: 20, move: 5, atk: 8, def: 1, spd: 8, hit: 88, crit: 18,
    ability: { name: 'Pinning Shot', icon: '◎', cooldown: 3, kind: 'enemy', minRange: 2, maxRange: 4,
      text: 'A shot at range 2–4 that deals 5 damage and roots the target (move 0 next turn).' },
  },
  mage: {
    label: 'Pyromancer', glyph: '✦', weapon: 'Ember staff', minRange: 1, maxRange: 2,
    hp: 18, move: 4, atk: 10, def: 0, spd: 6, hit: 85, crit: 12,
    ability: { name: 'Fireball', icon: '☄', cooldown: 3, kind: 'tile', minRange: 2, maxRange: 3, radius: 1,
      text: 'Hurl fire at a tile 2–3 away: 7 damage to everyone in the 3×3 blast, and burns them.' },
  },
  cleric: {
    label: 'Cleric', glyph: '✚', weapon: 'Mace', minRange: 1, maxRange: 1,
    hp: 22, move: 4, atk: 6, def: 2, spd: 6, hit: 88, crit: 5,
    ability: { name: 'Mend', icon: '✚', cooldown: 2, kind: 'ally', minRange: 0, maxRange: 2,
      text: 'Restore 11 HP to an ally within 2 tiles (or yourself) and cleanse burn and root.' },
  },
  scout: {
    label: 'Scout', glyph: '⚔', weapon: 'Twin knives', minRange: 1, maxRange: 1,
    hp: 21, move: 6, atk: 7, def: 1, spd: 10, hit: 92, crit: 25,
    ability: { name: 'Smoke Step', icon: '☁', cooldown: 3, kind: 'self',
      text: 'Vanish in smoke: +35 evade until your next turn and move again up to 3 tiles.' },
  },
  brute: {
    label: 'Brute', glyph: '♜', weapon: 'War axe', minRange: 1, maxRange: 1,
    hp: 32, move: 4, atk: 10, def: 2, spd: 4, hit: 82, crit: 10,
    ability: { name: 'Cleave', icon: '🪓', cooldown: 3, kind: 'self',
      text: 'A sweeping blow that hits every adjacent Warden.' },
  },
  skirmisher: {
    label: 'Skirmisher', glyph: '♟', weapon: 'Short spear', minRange: 1, maxRange: 1,
    hp: 20, move: 6, atk: 7, def: 1, spd: 9, hit: 90, crit: 15,
    ability: { name: 'Hit and Run', icon: '↯', cooldown: 2, kind: 'self',
      text: 'Strike, then slip away: move again after attacking.' },
  },
  crossbow: {
    label: 'Crossbow', glyph: '♝', weapon: 'Crossbow', minRange: 2, maxRange: 3,
    hp: 19, move: 4, atk: 9, def: 1, spd: 5, hit: 86, crit: 12,
    ability: { name: 'Heavy Bolt', icon: '➹', cooldown: 3, kind: 'enemy', minRange: 2, maxRange: 3,
      text: 'A heavy bolt that ignores 3 defense.' },
  },
  hexer: {
    label: 'Hexer', glyph: '♛', weapon: 'Hex wand', minRange: 1, maxRange: 2,
    hp: 18, move: 4, atk: 9, def: 0, spd: 7, hit: 86, crit: 8,
    ability: { name: 'Withering Hex', icon: '☾', cooldown: 3, kind: 'enemy', minRange: 1, maxRange: 3,
      text: 'Hex a Warden: 4 damage, burning, and −3 attack for a round.' },
  },
  warlord: {
    label: 'Warlord', glyph: '♚', weapon: 'Ashbrand', minRange: 1, maxRange: 1,
    hp: 44, move: 4, atk: 12, def: 4, spd: 6, hit: 88, crit: 15, boss: true,
    ability: { name: 'Ember Roar', icon: '♨', cooldown: 3, kind: 'self',
      text: 'Roar: every raider gains +2 attack for a round.' },
  },
  herald: {
    label: 'Ashen Herald', glyph: '♚', weapon: 'Cinder sceptre', minRange: 1, maxRange: 2,
    hp: 40, move: 5, atk: 11, def: 3, spd: 8, hit: 88, crit: 15, boss: true,
    ability: { name: 'Rain of Cinders', icon: '☄', cooldown: 3, kind: 'tile', minRange: 2, maxRange: 4, radius: 1,
      text: 'Cinders fall on a 3×3 patch of the field, burning whoever stands there.' },
  },
};

export const HEROES = [
  { id: 'mira', name: 'Mira', cls: 'knight' },
  { id: 'rowan', name: 'Rowan', cls: 'archer' },
  { id: 'sera', name: 'Sera', cls: 'mage' },
  { id: 'ansel', name: 'Ansel', cls: 'cleric' },
  { id: 'kit', name: 'Kit', cls: 'scout' },
];

export const BOONS = [
  { id: 'vigor', icon: '❤', name: 'Banner of Vigor', text: 'Every Warden gains +4 max HP and heals 8.' },
  { id: 'edge', icon: '⚔', name: 'Keened Edges', text: 'Every Warden gains +1 attack for the rest of the campaign.' },
  { id: 'stride', icon: '➤', name: 'Swift March', text: 'Every Warden gains +1 move for the rest of the campaign.' },
  { id: 'ward', icon: '🛡', name: 'Iron Ward', text: 'Every Warden gains +1 defense for the rest of the campaign.' },
];
