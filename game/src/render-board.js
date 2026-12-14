// Board rendering: painted terrain per chapter theme, then the tactical
// overlays — movement range, attack rings, ability blast, cursor, and path.
import { COLS, ROWS, TILE } from './config.js';
import { key } from './pathfinding.js';
import { terrainAt } from './state.js';

function hash(x, y, salt = 0) {
  let n = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
  n = (n ^ (n >> 13)) >>> 0;
  return ((n * 1274126177) >>> 0) / 4294967296;
}

// Painted terrain textures (game/assets/terrain-*.png). Each is one whole
// field painting stretched across the board — never tiled — so the ground
// reads as a single meadow / snowfield / ash waste, and the river is one
// continuous strip of water clipped to its banks.
const terrainImages = {};
for (const name of ['grass', 'snow', 'ash', 'water']) {
  const img = new Image();
  img.src = `assets/terrain-${name}.png`;
  terrainImages[name] = img;
}
const propImages = {};
for (const name of ['pine', 'pine-snow', 'pine-ash', 'hill', 'fort', 'gate', 'ruin', 'bridge']) {
  const img = new Image();
  img.src = `assets/${name}.png`;
  propImages[name] = img;
}
function drawProp(ctx, name, cx, bottomY, h) {
  const img = propImages[name];
  if (!img.complete || !img.naturalWidth) return false;
  const w = img.naturalWidth * h / img.naturalHeight;
  ctx.drawImage(img, cx - w / 2, bottomY - h, w, h);
  return true;
}
function terrainImage(name) {
  const img = terrainImages[name];
  return img.complete && img.naturalWidth ? img : null;
}

function tileRect(ctx, x, y, inset = 0) {
  ctx.fillRect(x * TILE + inset, y * TILE + inset, TILE - inset * 2, TILE - inset * 2);
}

function drawTree(ctx, cx, cy, scale, color, snowy) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx + 3 * scale, cy + 17 * scale, 13 * scale, 4 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(cx - 2.5 * scale, cy + 8 * scale, 5 * scale, 10 * scale);
  for (let i = 0; i < 3; i++) {
    const w = (25 - i * 6) * scale;
    const top = cy - (26 - i * 10) * scale;
    ctx.fillStyle = i === 2 && snowy ? '#e8f2f5' : color;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, top + 18 * scale);
    ctx.quadraticCurveTo(cx - w * 0.22, top + 12 * scale, cx, top);
    ctx.quadraticCurveTo(cx + w * 0.22, top + 12 * scale, cx + w / 2, top + 18 * scale);
    ctx.quadraticCurveTo(cx, top + 22 * scale, cx - w / 2, top + 18 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.3, top + 15 * scale);
    ctx.quadraticCurveTo(cx - w * 0.1, top + 9 * scale, cx, top + 2 * scale);
    ctx.quadraticCurveTo(cx + w * 0.05, top + 10 * scale, cx - w * 0.05, top + 16 * scale);
    ctx.closePath();
    ctx.fill();
  }
}

function drawTerrainTile(ctx, game, x, y) {
  const t = terrainAt(game, x, y);
  const theme = game.map.theme;
  const px = x * TILE;
  const py = y * TILE;
  const alt = (x + y) % 2 === 0;

  let base = theme.ground;
  if (t === 's') base = '#e2ecf1';
  if (t === 'a') base = '#86644c';
  if (t === 'r' || t === 'i') base = t === 'r' ? theme.water : '#a8d4e6';
  if (t === 'l') base = '#c94f1e';
  // Ground tiles sit on the whole-field painting drawn under the board;
  // only paint a flat base while that texture is still loading.
  const chapter = game.campaign.chapter;
  const fieldName = chapter === 0 ? 'grass' : chapter === 1 ? 'snow' : 'ash';
  const onField = (terrainImage(fieldName)
    && (t === '.' || t === 'f' || t === 'h' || t === 's' || t === 'a' || t === 'F' || t === 'g' || t === 'R'))
    || t === 'r' || t === 'i' || t === 'l'; // continuous bodies drawn in drawField
  if (!onField) {
    ctx.fillStyle = base;
    tileRect(ctx, x, y);
  }
  if (alt && t !== 'r' && t !== 'l' && !onField) {
    ctx.fillStyle = 'rgba(0,0,0,0.045)';
    tileRect(ctx, x, y);
  }

  // Painted ground: soft dirt patches and grass blades, never graph paper.
  if ((t === '.' || t === 'f' || t === 'h') && !onField) {
    ctx.fillStyle = 'rgba(146,116,72,0.16)';
    ctx.beginPath();
    ctx.ellipse(px + 14 + hash(x, y, 21) * 40, py + 16 + hash(y, x, 22) * 36,
      13 + hash(x, y, 23) * 12, 6 + hash(y, x, 24) * 5, hash(x, y, 25) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(38,92,44,0.5)';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const gx = px + 7 + hash(x, y, i + 30) * (TILE - 14);
      const gy = py + 12 + hash(y, x, i + 40) * (TILE - 16);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + 1.5, gy - 5, gx + 3.5, gy - 7.5);
      ctx.moveTo(gx + 3, gy);
      ctx.quadraticCurveTo(gx + 3.5, gy - 4.5, gx + 6, gy - 6);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,244,190,0.5)';
    for (let i = 0; i < 2; i++) {
      if (hash(x, y, i + 60) > 0.45) continue;
      ctx.beginPath();
      ctx.arc(px + 10 + hash(x, y, i + 61) * 48, py + 10 + hash(y, x, i + 62) * 48, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if ((t === 's' || t === 'a') && !onField) {
    ctx.fillStyle = t === 's' ? 'rgba(255,255,255,0.55)' : 'rgba(40,26,18,0.20)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(px + 7 + hash(x, y, i + 70) * 54, py + 7 + hash(y, x, i + 80) * 54,
        t === 's' ? 1.5 : 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const cx = px + TILE / 2;
  const cy = py + TILE / 2;
  const time = game.time;

  // The old road runs through every chapter to the crossing / gate.
  if (y === 4 && (t === '.' || t === 's' || t === 'a' || t === 'f')) {
    ctx.fillStyle = game.campaign.chapter === 1 ? 'rgba(190,205,215,0.55)' : 'rgba(196,158,102,0.62)';
    ctx.beginPath();
    ctx.moveTo(px, py + 17 + hash(x, y, 5) * 5);
    ctx.quadraticCurveTo(cx, py + 13, px + TILE, py + 18 + hash(x + 1, y, 5) * 5);
    ctx.lineTo(px + TILE, py + TILE - 16);
    ctx.quadraticCurveTo(cx, py + TILE - 12, px, py + TILE - 17);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(90,64,36,0.28)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(px + 9 + hash(x, y, i + 11) * 50, py + 24 + hash(y, x, i + 13) * 20,
        4.5, 2.2, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Scatter props so empty ground still feels inhabited.
  if (t === '.' || t === 's' || t === 'a') {
    const roll = hash(x, y, 101);
    const propX = px + 13 + hash(x, y, 102) * 42;
    const propY = py + 42 + hash(y, x, 103) * 16;
    if (roll < 0.16) { // boulder
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(propX, propY + 5, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8d929c';
      ctx.beginPath();
      ctx.moveTo(propX - 11, propY + 5);
      ctx.lineTo(propX - 6, propY - 7);
      ctx.lineTo(propX + 4, propY - 10);
      ctx.lineTo(propX + 12, propY + 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.moveTo(propX - 6, propY - 7);
      ctx.lineTo(propX + 4, propY - 10);
      ctx.lineTo(propX + 6, propY - 3);
      ctx.lineTo(propX - 2, propY - 2);
      ctx.closePath(); ctx.fill();
    } else if (roll < 0.34 && t === '.') { // flowering bush
      ctx.fillStyle = '#2c6e3e';
      for (const [ox, oy, r] of [[-8, 2, 8], [0, -4, 10], [8, 2, 8]]) {
        ctx.beginPath(); ctx.arc(propX + ox, propY + oy, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#7fc46a';
      for (const [ox, oy] of [[-6, -4], [3, -9], [8, -2]]) {
        ctx.beginPath(); ctx.arc(propX + ox, propY + oy, 4.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ffb7c9';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(propX - 9 + hash(x, y, i + 110) * 18, propY - 9 + hash(y, x, i + 120) * 11, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (roll < 0.44) { // stump / dead snag
      ctx.fillStyle = '#7a5a3c';
      ctx.fillRect(propX - 6, propY - 8, 12, 13);
      ctx.fillStyle = '#c9a876';
      ctx.beginPath(); ctx.ellipse(propX, propY - 8, 6.5, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(90,64,36,0.6)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(propX, propY - 8, 3.4, 1.6, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }

  if (t === 'r' && !terrainImage('water')) {
    const depth = ctx.createLinearGradient(px, py, px + TILE, py);
    depth.addColorStop(0, 'rgba(255,255,255,0.20)');
    depth.addColorStop(0.5, 'rgba(10,60,110,0.22)');
    depth.addColorStop(1, 'rgba(255,255,255,0.14)');
    ctx.fillStyle = depth;
    tileRect(ctx, x, y);
    ctx.fillStyle = 'rgba(222,196,140,0.85)';
    if (x === 0 || terrainAt(game, x - 1, y) !== 'r') ctx.fillRect(px, py, 5, TILE);
    if (x === COLS - 1 || terrainAt(game, x + 1, y) !== 'r') ctx.fillRect(px + TILE - 5, py, 5, TILE);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const wy = py + 18 + i * 28 + Math.sin(time * 2 + x + i * 2) * 2.5;
      ctx.beginPath();
      ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(cx, wy - 6, px + TILE - 8, wy);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    tileRect(ctx, x, y, 0);
    ctx.fillStyle = 'rgba(20,70,110,0.18)';
    ctx.fillRect(px, py + TILE - 7, TILE, 7);
  }
  if (t === 'i' && false) { // lake body drawn in drawField
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px + 10, py + 16);
    ctx.lineTo(cx - 4, cy);
    ctx.lineTo(px + 16, py + TILE - 12);
    ctx.moveTo(cx - 4, cy);
    ctx.lineTo(px + TILE - 14, py + 22);
    ctx.stroke();
  }
  if (t === 'l' && false) { // lava body drawn in drawField
    const glow = 0.5 + Math.sin(time * 3 + x * 1.7 + y) * 0.22;
    const molten = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
    molten.addColorStop(0, `rgba(255,${190 + Math.round(glow * 40)},70,0.95)`);
    molten.addColorStop(0.55, 'rgba(232,96,32,0.9)');
    molten.addColorStop(1, 'rgba(140,40,16,0.55)');
    ctx.fillStyle = molten;
    tileRect(ctx, x, y);
    // dark crust plates drifting on the melt, glowing cracks between them
    ctx.fillStyle = 'rgba(52,26,18,0.88)';
    for (let i = 0; i < 3; i++) {
      const bx = px + 14 + hash(x, y, i + 130) * 40;
      const by = py + 13 + hash(y, x, i + 140) * 42;
      ctx.beginPath();
      ctx.moveTo(bx - 13, by + 4);
      ctx.lineTo(bx - 5, by - 7);
      ctx.lineTo(bx + 8, by - 5);
      ctx.lineTo(bx + 13, by + 5);
      ctx.lineTo(bx, by + 9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = `rgba(255,220,130,${0.5 + glow * 0.4})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 6, py + 20 + hash(x, y, 150) * 24);
    ctx.quadraticCurveTo(cx, py + 12 + hash(y, x, 151) * 40, px + TILE - 6, py + 24 + hash(x, y, 152) * 22);
    ctx.stroke();
  }
  if (t === 'f') {
    const pine = chapter === 0 ? 'pine' : chapter === 1 ? 'pine-snow' : 'pine-ash';
    if (drawProp(ctx, pine, cx - 13, py + TILE - 4, 66)) {
      drawProp(ctx, pine, cx + 17, py + TILE - 2, 52);
    } else {
    ctx.fillStyle = 'rgba(24,58,34,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 12, 27, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    drawTree(ctx, px + 19, py + 32, 1.05, theme.tree, game.campaign.chapter === 1);
    drawTree(ctx, px + 48, py + 42, 1.28, theme.tree, game.campaign.chapter === 1);
    drawTree(ctx, px + 35, py + 20, 0.82, theme.tree, game.campaign.chapter === 1);
    ctx.fillStyle = 'rgba(190,230,170,0.35)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(px + 12 + hash(x, y, i + 90) * 44, py + 10 + hash(y, x, i + 95) * 30, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    }
  }
  if (t === 'h') {
    if (drawProp(ctx, 'hill', cx, py + TILE - 2, 54)) {
      // painted hill drawn; skip the vector mound
    } else {
    ctx.fillStyle = theme.hill;
    ctx.beginPath();
    ctx.moveTo(px + 7, py + TILE - 12);
    ctx.lineTo(cx, py + 14);
    ctx.lineTo(px + TILE - 7, py + TILE - 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(cx - 9, py + 27);
    ctx.lineTo(cx, py + 14);
    ctx.lineTo(cx + 9, py + 27);
    ctx.lineTo(cx + 3, py + 23);
    ctx.lineTo(cx, py + 28);
    ctx.lineTo(cx - 4, py + 23);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,70,40,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 16, py + TILE - 20);
    ctx.quadraticCurveTo(cx, py + TILE - 30, px + TILE - 16, py + TILE - 20);
    ctx.stroke();
    }
  }
  if (t === 'b' && drawProp(ctx, 'bridge', cx, py + TILE - 4, 62)) {
    // painted deck over the continuous river
  } else if (t === 'b') { // planks over the continuous river
    ctx.fillStyle = '#9a6b42';
    ctx.fillRect(px, py + 10, TILE, TILE - 20);
    ctx.strokeStyle = 'rgba(70,45,22,0.65)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(px + 4 + i * 15, py + 10);
      ctx.lineTo(px + 4 + i * 15, py + TILE - 10);
      ctx.stroke();
    }
    ctx.fillStyle = '#6e4a2a';
    ctx.fillRect(px, py + 6, TILE, 6);
    ctx.fillRect(px, py + TILE - 12, TILE, 6);
  }
  if (t === 'F' && drawProp(ctx, 'fort', cx, py + TILE - 2, 74)) {
    // painted fort tower
  } else if (t === 'g' && drawProp(ctx, 'gate', cx, py + TILE - 2, 78)) {
    const pulse = 0.5 + Math.sin(time * 3.4) * 0.5;
    ctx.fillStyle = `rgba(255,150,50,${0.10 + pulse * 0.12})`;
    ctx.beginPath();
    ctx.arc(cx, py + 38, 26 + pulse * 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (t === 'F' || t === 'g') {
    ctx.fillStyle = t === 'g' ? '#5a4038' : '#8d929c';
    ctx.fillRect(px + 8, py + 16, TILE - 16, TILE - 24);
    ctx.fillStyle = t === 'g' ? '#6e4a3e' : '#a6acb6';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * 14, py + 8, 10, 12);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(px + 8, py + TILE - 16, TILE - 16, 8);
    if (t === 'g') {
      const pulse = 0.65 + Math.sin(time * 3.4) * 0.35;
      ctx.fillStyle = `rgba(255,${140 + Math.round(pulse * 50)},40,${0.75 + pulse * 0.25})`;
      ctx.beginPath();
      ctx.moveTo(cx, py + 24);
      ctx.quadraticCurveTo(cx + 11, py + 40, cx, py + 52);
      ctx.quadraticCurveTo(cx - 11, py + 40, cx, py + 24);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.ellipse(cx, py + 45, 4.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#35c4b5';
      ctx.beginPath();
      ctx.moveTo(cx, py + 4);
      ctx.lineTo(cx + 15, py + 10);
      ctx.lineTo(cx, py + 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#4a3423';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx, py + 3);
      ctx.lineTo(cx, py + 30);
      ctx.stroke();
    }
  }
  if (t === 'R' && drawProp(ctx, 'ruin', cx, py + TILE - 4, 54)) {
    // painted ruined wall
  } else if (t === 'R') {
    ctx.fillStyle = '#7c766c';
    ctx.fillRect(px + 5, py + 20, TILE - 10, 30);
    ctx.fillStyle = '#938c80';
    ctx.fillRect(px + 5, py + 14, 20, 12);
    ctx.fillRect(px + 38, py + 12, 22, 14);
    ctx.strokeStyle = 'rgba(40,36,30,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 5, py + 20, TILE - 10, 30);
    ctx.beginPath();
    ctx.moveTo(px + 24, py + 20); ctx.lineTo(px + 24, py + 50);
    ctx.moveTo(px + 46, py + 20); ctx.lineTo(px + 46, py + 50);
    ctx.stroke();
  }
}

function overlayTile(ctx, x, y, fill, stroke) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6, 9);
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x * TILE + 4, y * TILE + 4, TILE - 8, TILE - 8, 8);
    ctx.stroke();
  }
}

// Whole-field ground painting plus continuous water / lava / ice bodies,
// drawn under the per-tile features so nothing reads as repeating tiles.
function drawField(ctx, game) {
  const chapter = game.campaign.chapter;
  const field = terrainImage(chapter === 0 ? 'grass' : chapter === 1 ? 'snow' : 'ash');
  if (field) ctx.drawImage(field, 0, 0, COLS * TILE, ROWS * TILE);
  const bounds = (chars) => {
    let x0 = COLS; let x1 = -1; let y0 = ROWS; let y1 = -1;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (!chars.includes(terrainAt(game, x, y))) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return x1 < 0 ? null : { x0, x1, y0, y1 };
  };

  const river = bounds('rb');
  if (river) {
    const rx = river.x0 * TILE;
    const rw = (river.x1 - river.x0 + 1) * TILE;
    ctx.fillStyle = 'rgba(222,196,140,0.9)';
    ctx.beginPath();
    ctx.roundRect(rx - 5, -8, rw + 10, ROWS * TILE + 16, 26);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(rx + 3, -8, rw - 6, ROWS * TILE + 16, 22);
    ctx.clip();
    const water = terrainImage('water');
    if (water) ctx.drawImage(water, rx - 40, 0, rw + 80, ROWS * TILE);
    else { ctx.fillStyle = game.map.theme.water; ctx.fillRect(rx, 0, rw, ROWS * TILE); }
    const depth = ctx.createLinearGradient(rx, 0, rx + rw, 0);
    depth.addColorStop(0, 'rgba(255,255,255,0.16)');
    depth.addColorStop(0.5, 'rgba(8,50,100,0.20)');
    depth.addColorStop(1, 'rgba(255,255,255,0.12)');
    ctx.fillStyle = depth;
    ctx.fillRect(rx, 0, rw, ROWS * TILE);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const wy = 34 + i * 68 + Math.sin(game.time * 1.8 + i * 1.9) * 4;
      const wx = rx + 16 + hash(i, 3, 7) * (rw - 52);
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 18, wy - 6, wx + 38, wy);
      ctx.stroke();
    }
    ctx.restore();
  }

  const lava = bounds('l');
  if (lava) {
    const lx = lava.x0 * TILE;
    const lw = (lava.x1 - lava.x0 + 1) * TILE;
    const molten = ctx.createLinearGradient(lx, 0, lx + lw, 0);
    molten.addColorStop(0, '#8c2810');
    molten.addColorStop(0.5, '#e8641e');
    molten.addColorStop(1, '#8c2810');
    ctx.fillStyle = molten;
    ctx.beginPath();
    ctx.roundRect(lx + 2, -8, lw - 4, ROWS * TILE + 16, 20);
    ctx.fill();
    ctx.fillStyle = 'rgba(52,26,18,0.9)';
    for (let i = 0; i < 16; i++) {
      const bx = lx + 16 + hash(i, 21, 3) * (lw - 32);
      const by = 22 + hash(i, 22, 4) * (ROWS * TILE - 44);
      ctx.beginPath();
      ctx.moveTo(bx - 17, by + 5);
      ctx.lineTo(bx - 7, by - 9);
      ctx.lineTo(bx + 10, by - 7);
      ctx.lineTo(bx + 17, by + 6);
      ctx.lineTo(bx, by + 11);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = `rgba(255,220,130,${0.55 + Math.sin(game.time * 3) * 0.2})`;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 6; i++) {
      const cy = 50 + i * 104 + hash(i, 23, 5) * 40;
      ctx.beginPath();
      ctx.moveTo(lx + 8, cy);
      ctx.quadraticCurveTo(lx + lw / 2, cy - 22, lx + lw - 8, cy + 8);
      ctx.stroke();
    }
  }

  const ice = bounds('i');
  if (ice) {
    const ix = ice.x0 * TILE;
    const iy = ice.y0 * TILE;
    const iw = (ice.x1 - ice.x0 + 1) * TILE;
    const ih = (ice.y1 - ice.y0 + 1) * TILE;
    const lake = ctx.createRadialGradient(
      ix + iw / 2, iy + ih / 2, 30, ix + iw / 2, iy + ih / 2, iw * 0.62,
    );
    lake.addColorStop(0, '#cfe9f4');
    lake.addColorStop(0.7, '#a8d4e6');
    lake.addColorStop(1, '#8fc3da');
    ctx.fillStyle = lake;
    ctx.beginPath();
    ctx.roundRect(ix + 4, iy + 4, iw - 8, ih - 8, 42);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const sx = ix + 30 + hash(i, 31, 6) * (iw - 60);
      const sy = iy + 26 + hash(i, 32, 7) * (ih - 52);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 34 - hash(i, 33, 8) * 60, sy + 22);
      ctx.lineTo(sx + 12 - hash(i, 34, 9) * 40, sy + 48);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.beginPath();
    ctx.ellipse(ix + iw * 0.36, iy + ih * 0.3, iw * 0.26, ih * 0.16, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawBoard(ctx, game) {
  drawField(ctx, game);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, game, x, y);
  }

  // Enemy threat wash when inspecting a foe.
  if (game.threatTiles) {
    for (const t of game.threatTiles) overlayTile(ctx, t.x, t.y, 'rgba(255,120,60,0.20)');
  }

  const playerTurn = game.phase === 'player' && game.active && game.active.faction === 'hero';
  if (playerTurn && game.mode === 'move' && !game.hasMoved) {
    for (const tile of game.reachable.values()) {
      if (tile.x === game.active.x && tile.y === game.active.y) continue;
      overlayTile(ctx, tile.x, tile.y, 'rgba(64,156,255,0.30)', 'rgba(190,225,255,0.85)');
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(tile.x * TILE + TILE / 2, tile.y * TILE + TILE / 2, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (playerTurn && game.mode === 'ability') {
    for (const tile of game.abilityTiles) {
      overlayTile(ctx, tile.x, tile.y, 'rgba(168,108,255,0.38)', 'rgba(220,190,255,0.8)');
    }
    if (game.hover && game.abilityTiles.some((t) => t.x === game.hover.x && t.y === game.hover.y)
      && classRadius(game)) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = game.hover.x + dx;
          const y = game.hover.y + dy;
          if (x >= 0 && y >= 0 && x < COLS && y < ROWS) {
            overlayTile(ctx, x, y, 'rgba(255,90,50,0.45)', 'rgba(255,200,150,0.95)');
          }
        }
      }
    }
  }

  // Grid lines over terrain, under units.
  ctx.strokeStyle = 'rgba(20,30,25,0.17)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= COLS; x++) { ctx.moveTo(x * TILE + 0.5, 0); ctx.lineTo(x * TILE + 0.5, ROWS * TILE); }
  for (let y = 0; y <= ROWS; y++) { ctx.moveTo(0, y * TILE + 0.5); ctx.lineTo(COLS * TILE, y * TILE + 0.5); }
  ctx.stroke();

  // Hovered move path.
  if (game.hoverPath && game.hoverPath.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.setLineDash([1, 11]);
    ctx.beginPath();
    game.hoverPath.forEach((p, i) => {
      const cx = p.x * TILE + TILE / 2;
      const cy = p.y * TILE + TILE / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Warm light from the top of the field, drifting embers, then vignette.
  const light = ctx.createLinearGradient(0, 0, 0, ROWS * TILE);
  light.addColorStop(0, 'rgba(255,236,190,0.13)');
  light.addColorStop(0.55, 'rgba(255,236,190,0)');
  light.addColorStop(1, 'rgba(10,16,40,0.14)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
  ctx.fillStyle = 'rgba(255,190,90,0.55)';
  for (let i = 0; i < 26; i++) {
    const ex = ((hash(i, 7, 3) * COLS * TILE) + game.time * (7 + hash(i, 8, 4) * 9)) % (COLS * TILE);
    const ey = (hash(i, 9, 5) * ROWS * TILE + Math.sin(game.time * 0.9 + i * 1.7) * 9 + ROWS * TILE) % (ROWS * TILE);
    ctx.globalAlpha = 0.25 + hash(i, 10, 6) * 0.5;
    ctx.beginPath();
    ctx.arc(ex, ey, 1.3 + hash(i, 11, 7) * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Vignette and a gilt frame so the board sits in the page like a painting.
  const vignette = ctx.createRadialGradient(
    COLS * TILE / 2, ROWS * TILE / 2, ROWS * TILE * 0.42,
    COLS * TILE / 2, ROWS * TILE / 2, COLS * TILE * 0.72,
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(8,12,24,0.30)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
  ctx.strokeStyle = 'rgba(232,182,76,0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, COLS * TILE - 3, ROWS * TILE - 3);

  // Cursor.
  const cur = game.hover || game.cursor;
  if (cur) {
    ctx.strokeStyle = '#ffd95e';
    ctx.lineWidth = 3;
    const inset = 3 + Math.sin(game.time * 5) * 1.2;
    ctx.strokeRect(cur.x * TILE + inset, cur.y * TILE + inset, TILE - inset * 2, TILE - inset * 2);
  }
}

function classRadius(game) {
  return game.active && (game.active.cls === 'mage' || game.active.cls === 'herald');
}

export { key as tileKey };
