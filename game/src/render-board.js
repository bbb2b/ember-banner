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

function tileRect(ctx, x, y, inset = 0) {
  ctx.fillRect(x * TILE + inset, y * TILE + inset, TILE - inset * 2, TILE - inset * 2);
}

function drawTree(ctx, cx, cy, scale, color, snowy) {
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(cx - 2.5 * scale, cy + 8 * scale, 5 * scale, 10 * scale);
  for (let i = 0; i < 3; i++) {
    const w = (21 - i * 5) * scale;
    const top = cy - (22 - i * 9) * scale;
    ctx.fillStyle = i === 2 && snowy ? '#e8f2f5' : color;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, top + 16 * scale);
    ctx.lineTo(cx, top);
    ctx.lineTo(cx + w / 2, top + 16 * scale);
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

  let base = alt ? theme.ground : theme.groundAlt;
  if (t === 's') base = alt ? '#e6eff4' : '#d7e5ec';
  if (t === 'a') base = alt ? '#8a6a52' : '#7d5f49';
  if (t === 'r' || t === 'i') base = t === 'r' ? theme.water : '#a8d4e6';
  if (t === 'l') base = '#c94f1e';
  ctx.fillStyle = base;
  tileRect(ctx, x, y);

  // Speckle so flat tiles read as ground, not graph paper.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 4; i++) {
    const sx = px + 6 + hash(x, y, i) * (TILE - 12);
    const sy = py + 6 + hash(y, x, i + 9) * (TILE - 12);
    ctx.fillRect(sx, sy, 3, 2);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 3; i++) {
    const sx = px + 6 + hash(x + 40, y, i) * (TILE - 12);
    const sy = py + 6 + hash(y + 40, x, i + 3) * (TILE - 12);
    ctx.fillRect(sx, sy, 4, 2);
  }

  const cx = px + TILE / 2;
  const cy = py + TILE / 2;
  const time = game.time;

  if (t === 'r') {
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
  if (t === 'i') {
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
  if (t === 'l') {
    const glow = 0.5 + Math.sin(time * 3 + x * 1.7 + y) * 0.22;
    ctx.fillStyle = `rgba(255,${150 + Math.round(glow * 60)},40,${0.55 + glow * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 24, 15, hash(x, y) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(60,20,8,0.55)';
    ctx.beginPath();
    ctx.ellipse(px + 16, py + 16, 11, 6, 0.5, 0, Math.PI * 2);
    ctx.ellipse(px + TILE - 15, py + TILE - 14, 13, 7, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (t === 'f') {
    drawTree(ctx, px + 20, py + 30, 0.95, theme.tree, game.campaign.chapter === 1);
    drawTree(ctx, px + 47, py + 40, 1.15, theme.tree, game.campaign.chapter === 1);
    drawTree(ctx, px + 34, py + 18, 0.7, theme.tree, game.campaign.chapter === 1);
  }
  if (t === 'h') {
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
  if (t === 'b') {
    ctx.fillStyle = theme.water;
    tileRect(ctx, x, y);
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
  if (t === 'F' || t === 'g') {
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
  if (t === 'R') {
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
  ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6);
  }
}

export function drawBoard(ctx, game) {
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
      overlayTile(ctx, tile.x, tile.y, 'rgba(64,156,255,0.42)', 'rgba(190,225,255,0.75)');
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(tile.x * TILE + TILE / 2, tile.y * TILE + TILE / 2, 3.4, 0, Math.PI * 2);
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
  ctx.strokeStyle = 'rgba(20,30,25,0.28)';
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
