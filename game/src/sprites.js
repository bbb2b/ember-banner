// Painted character sprites, one PNG per class under game/assets/.
// Loaded once at boot; the vector figures remain as a fallback while a
// sprite is still in flight (or if an asset ever fails to load).
const CLASSES = [
  'knight', 'archer', 'mage', 'cleric', 'scout',
  'brute', 'crossbow', 'hexer', 'skirmisher', 'warlord', 'herald',
];

const sprites = new Map();
for (const cls of CLASSES) {
  const img = new Image();
  img.src = `assets/${cls}.png`;
  sprites.set(cls, img);
}

export function spriteFor(cls) {
  const img = sprites.get(cls);
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}

// Resolves when every sprite has loaded or failed; used by screenshot runs.
export const spritesReady = Promise.all(
  [...sprites.values()].map((img) => (img.complete
    ? Promise.resolve()
    : new Promise((resolve) => { img.onload = resolve; img.onerror = resolve; }))),
);
