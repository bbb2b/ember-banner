// Unit rendering: each class has its own silhouette — plume and shield,
// hood and bow, pointed hat, halo, cloak, horns, crown — drawn as vectors so
// the field reads at a glance, with faction rings, HP bars, and status pips.
import { TILE } from './config.js';
import { spriteFor } from './sprites.js';
import { classOf } from './state.js';

const PALETTES = {
  hero: { main: '#1f8a80', dark: '#14554f', accent: '#e8b64c', cloth: '#2b6cb0' },
  enemy: { main: '#a83a32', dark: '#6e241f', accent: '#d9c9a8', cloth: '#5b3a6e' },
};
const SKIN = '#f0c8a0';

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, (n >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 255) + amt));
  const b = Math.min(255, Math.max(0, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

function body(ctx, cx, baseY, w, h, color) {
  const grad = ctx.createLinearGradient(cx - w / 2, baseY - h, cx + w / 2, baseY);
  grad.addColorStop(0, shade(color, 34));
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, shade(color, -30));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, baseY);
  ctx.quadraticCurveTo(cx - w / 2, baseY - h * 0.72, cx - w * 0.3, baseY - h);
  ctx.lineTo(cx + w * 0.3, baseY - h);
  ctx.quadraticCurveTo(cx + w / 2, baseY - h * 0.72, cx + w / 2, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,16,12,0.38)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // hem trim + boots peeking under the robe/armor
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2 + 3, baseY - 3.5);
  ctx.quadraticCurveTo(cx, baseY + 0.5, cx + w / 2 - 3, baseY - 3.5);
  ctx.stroke();
  ctx.fillStyle = '#3a2a1c';
  ctx.beginPath();
  ctx.ellipse(cx - w * 0.22, baseY + 1.5, 5.2, 3, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + w * 0.22, baseY + 1.5, 5.2, 3, 0, 0, Math.PI * 2);
  ctx.fill();
}

function head(ctx, cx, cy, r = 8) {
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,58,34,0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(cx - r * 0.34, cy - 0.5, 1.35, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.34, cy - 0.5, 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,70,40,0.75)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.34, r * 0.3, 0.25, Math.PI - 0.25);
  ctx.stroke();
  ctx.fillStyle = 'rgba(240,140,110,0.4)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.58, cy + r * 0.3, r * 0.22, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.58, cy + r * 0.3, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

function drawClassFigure(ctx, unit, cx, baseY, p) {
  const cls = unit.cls;
  ctx.lineCap = 'round';
  if (cls === 'knight' || cls === 'warlord') {
    const big = cls === 'warlord' ? 1.22 : 1;
    if (cls === 'warlord') { // cape
      ctx.fillStyle = '#4a1f2e';
      ctx.beginPath();
      ctx.moveTo(cx - 15, baseY);
      ctx.lineTo(cx - 9, baseY - 34);
      ctx.lineTo(cx + 9, baseY - 34);
      ctx.lineTo(cx + 16, baseY);
      ctx.closePath();
      ctx.fill();
    }
    body(ctx, cx, baseY, 30 * big, 30 * big, p.main);
    ctx.fillStyle = p.accent;
    ctx.fillRect(cx - 11 * big, baseY - 21 * big, 22 * big, 4);
    head(ctx, cx, baseY - 36 * big, 8.5 * big);
    // helmet + plume, or crown for the warlord
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.arc(cx, baseY - 38 * big, 9.5 * big, Math.PI, 0);
    ctx.fill();
    if (cls === 'warlord') {
      ctx.fillStyle = '#e8b64c';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 8 - 3.5, baseY - 46);
        ctx.lineTo(cx + i * 8, baseY - 56);
        ctx.lineTo(cx + i * 8 + 3.5, baseY - 46);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = '#e4573d';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx, baseY - 47);
      ctx.quadraticCurveTo(cx + 10, baseY - 52, cx + 13, baseY - 42);
      ctx.stroke();
    }
    // shield
    ctx.fillStyle = p.dark;
    ctx.beginPath();
    ctx.moveTo(cx - 20 * big, baseY - 26 * big);
    ctx.lineTo(cx - 8 * big, baseY - 26 * big);
    ctx.lineTo(cx - 9 * big, baseY - 8 * big);
    ctx.quadraticCurveTo(cx - 14 * big, baseY - 2, cx - 19 * big, baseY - 8 * big);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    // sword
    ctx.strokeStyle = '#e8ecf2';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(cx + 13 * big, baseY - 18 * big);
    ctx.lineTo(cx + 23 * big, baseY - 34 * big);
    ctx.stroke();
    ctx.strokeStyle = '#8a6a34';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + 10 * big, baseY - 21 * big);
    ctx.lineTo(cx + 16 * big, baseY - 15 * big);
    ctx.stroke();
  } else if (cls === 'archer' || cls === 'crossbow') {
    body(ctx, cx, baseY, 24, 29, cls === 'archer' ? '#3e7d46' : p.cloth);
    head(ctx, cx, baseY - 35, 8);
    // hood
    ctx.fillStyle = cls === 'archer' ? '#2c5c34' : '#43304f';
    ctx.beginPath();
    ctx.moveTo(cx - 10, baseY - 30);
    ctx.quadraticCurveTo(cx - 11, baseY - 46, cx + 2, baseY - 47);
    ctx.quadraticCurveTo(cx + 12, baseY - 44, cx + 10, baseY - 30);
    ctx.quadraticCurveTo(cx, baseY - 37, cx - 10, baseY - 30);
    ctx.fill();
    if (cls === 'archer') {
      ctx.strokeStyle = '#8a5a34';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(cx + 14, baseY - 24, 15, -1.25, 1.25);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.4;
      const top = { x: cx + 14 + Math.cos(-1.25) * 15, y: baseY - 24 + Math.sin(-1.25) * 15 };
      const bot = { x: cx + 14 + Math.cos(1.25) * 15, y: baseY - 24 + Math.sin(1.25) * 15 };
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(cx + 10, baseY - 24);
      ctx.lineTo(bot.x, bot.y);
      ctx.stroke();
      ctx.strokeStyle = '#e8ecf2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + 6, baseY - 24);
      ctx.lineTo(cx + 24, baseY - 24);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#6e4a2a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx + 2, baseY - 20);
      ctx.lineTo(cx + 22, baseY - 20);
      ctx.moveTo(cx + 17, baseY - 29);
      ctx.quadraticCurveTo(cx + 24, baseY - 20, cx + 17, baseY - 11);
      ctx.stroke();
    }
  } else if (cls === 'mage' || cls === 'hexer' || cls === 'herald') {
    const robe = cls === 'mage' ? '#5b4a9e' : cls === 'hexer' ? '#43304f' : '#7a2e22';
    body(ctx, cx, baseY, 27, 32, robe);
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.arc(cx, baseY - 17, 3.2, 0, Math.PI * 2);
    ctx.fill();
    head(ctx, cx, baseY - 37, 8);
    // pointed hat
    ctx.fillStyle = robe;
    ctx.beginPath();
    ctx.moveTo(cx - 13, baseY - 41);
    ctx.quadraticCurveTo(cx - 2, baseY - 62, cx + 9, baseY - 64);
    ctx.quadraticCurveTo(cx + 4, baseY - 52, cx + 13, baseY - 41);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p.accent;
    ctx.fillRect(cx - 13, baseY - 43, 26, 4);
    // staff with glowing orb
    ctx.strokeStyle = '#6e4a2a';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx + 15, baseY);
    ctx.lineTo(cx + 17, baseY - 44);
    ctx.stroke();
    const orb = cls === 'mage' ? '#ff9a3d' : cls === 'hexer' ? '#b78cff' : '#ff6a3d';
    ctx.fillStyle = orb;
    ctx.shadowColor = orb;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(cx + 17, baseY - 49, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.arc(cx + 15, baseY - 51, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (cls === 'cleric') {
    body(ctx, cx, baseY, 26, 31, '#e8e2d2');
    ctx.fillStyle = '#35c4b5';
    ctx.fillRect(cx - 3, baseY - 27, 6, 17);
    ctx.fillRect(cx - 8, baseY - 22, 16, 5);
    head(ctx, cx, baseY - 37, 8);
    ctx.strokeStyle = '#e8b64c';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#e8b64c';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 49, 10, 3.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // mace
    ctx.strokeStyle = '#6e4a2a';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx + 13, baseY - 12);
    ctx.lineTo(cx + 19, baseY - 30);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.arc(cx + 20, baseY - 34, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (cls === 'scout' || cls === 'skirmisher') {
    // cloak swept back, slim body, twin blades / spear
    ctx.fillStyle = cls === 'scout' ? '#24506e' : '#5e2e3e';
    ctx.beginPath();
    ctx.moveTo(cx - 4, baseY - 36);
    ctx.quadraticCurveTo(cx - 22, baseY - 18, cx - 18, baseY);
    ctx.lineTo(cx - 4, baseY);
    ctx.closePath();
    ctx.fill();
    body(ctx, cx, baseY, 21, 29, cls === 'scout' ? '#2f7d8c' : p.main);
    head(ctx, cx, baseY - 35, 7.6);
    ctx.fillStyle = cls === 'scout' ? '#17394f' : '#40202c';
    ctx.beginPath();
    ctx.arc(cx, baseY - 37, 8.6, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    ctx.fillRect(cx - 9, baseY - 38, 18, 3.4);
    ctx.strokeStyle = '#e8ecf2';
    ctx.lineWidth = 2.8;
    if (cls === 'scout') {
      ctx.beginPath();
      ctx.moveTo(cx + 10, baseY - 16);
      ctx.lineTo(cx + 20, baseY - 26);
      ctx.moveTo(cx - 9, baseY - 14);
      ctx.lineTo(cx - 17, baseY - 23);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#8a5a34';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + 12, baseY - 2);
      ctx.lineTo(cx + 17, baseY - 42);
      ctx.stroke();
      ctx.fillStyle = '#e8ecf2';
      ctx.beginPath();
      ctx.moveTo(cx + 17, baseY - 50);
      ctx.lineTo(cx + 13.5, baseY - 40);
      ctx.lineTo(cx + 20.5, baseY - 40);
      ctx.closePath();
      ctx.fill();
    }
  } else if (cls === 'brute') {
    body(ctx, cx, baseY, 36, 31, p.main);
    ctx.fillStyle = p.dark;
    ctx.fillRect(cx - 15, baseY - 15, 30, 5);
    head(ctx, cx, baseY - 37, 9);
    // horned helm
    ctx.fillStyle = '#5a5f68';
    ctx.beginPath();
    ctx.arc(cx, baseY - 39, 10, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#e8e2d2';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 9, baseY - 42);
    ctx.quadraticCurveTo(cx - 19, baseY - 46, cx - 20, baseY - 55);
    ctx.moveTo(cx + 9, baseY - 42);
    ctx.quadraticCurveTo(cx + 19, baseY - 46, cx + 20, baseY - 55);
    ctx.stroke();
    // great axe
    ctx.strokeStyle = '#6e4a2a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx + 15, baseY - 4);
    ctx.lineTo(cx + 21, baseY - 40);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.moveTo(cx + 21, baseY - 46);
    ctx.quadraticCurveTo(cx + 34, baseY - 40, cx + 30, baseY - 27);
    ctx.quadraticCurveTo(cx + 24, baseY - 33, cx + 20, baseY - 33);
    ctx.closePath();
    ctx.fill();
  }
}

const STATUS_ICONS = { burn: '🔥', rooted: '⛓', shielded: '🛡', smoked: '☁', hexed: '☾', rallied: '⚑' };

// Big bust portrait for the side panel: the same figure, drawn large over a
// faction-tinted backdrop with a soft ground shadow.
export function drawPortrait(canvas, unit) {
  const pctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const hero = unit.faction === 'hero';
  const grad = pctx.createRadialGradient(w / 2, h * 0.34, 8, w / 2, h * 0.55, w * 0.95);
  grad.addColorStop(0, hero ? '#4a6ea8' : '#7a4460');
  grad.addColorStop(1, hero ? '#1a2a4a' : '#2e1e3a');
  pctx.fillStyle = grad;
  pctx.fillRect(0, 0, w, h);
  pctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 14; i++) {
    pctx.beginPath();
    pctx.arc(((i * 53) % w) + 6, ((i * 37) % h) + 6, 1.6, 0, Math.PI * 2);
    pctx.fill();
  }
  pctx.fillStyle = 'rgba(0,0,0,0.35)';
  pctx.beginPath();
  pctx.ellipse(w / 2, h - 16, 40, 9, 0, 0, Math.PI * 2);
  pctx.fill();
  const sprite = spriteFor(unit.cls);
  if (sprite) {
    const sh = h - 8;
    const sw = sprite.naturalWidth * sh / sprite.naturalHeight;
    pctx.drawImage(sprite, w / 2 - sw / 2, h - 4 - sh, sw, sh);
  } else {
    pctx.save();
    pctx.translate(w / 2, h - 14);
    pctx.scale(2.05, 2.05);
    pctx.translate(-w / 2, -(h - 14));
    drawClassFigure(pctx, unit, w / 2, h - 14, PALETTES[unit.faction]);
    pctx.restore();
  }
  pctx.strokeStyle = hero ? 'rgba(53,196,181,0.8)' : 'rgba(228,87,61,0.85)';
  pctx.lineWidth = 4;
  pctx.strokeRect(2, 2, w - 4, h - 4);
}

export function drawUnits(ctx, game) {
  const sorted = game.units.slice().sort((a, b) => a.py - b.py);
  for (const unit of sorted) {
    if (!unit.alive && unit.deathFade >= 1) continue;
    const cx = unit.px * TILE + TILE / 2 + unit.lungeX;
    const groundY = unit.py * TILE + TILE - 9 + unit.lungeY;
    const isActive = game.active === unit && game.phase !== 'over';
    const bob = isActive ? Math.sin(game.time * 6) * 2.2 : Math.sin(game.time * 2.4 + unit.uid * 1.7) * 0.9;
    const alpha = unit.alive ? 1 : 1 - unit.deathFade;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (!unit.alive) ctx.translate(cx, groundY), ctx.rotate(unit.deathFade * 1.2), ctx.translate(-cx, -groundY);

    // shadow + faction ring
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 2, 19, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = unit.faction === 'hero' ? '#35c4b5' : '#e4573d';
    ctx.lineWidth = isActive ? 4 : 2.6;
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 2, 21, 7.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (isActive) {
      ctx.strokeStyle = 'rgba(255,217,94,0.9)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(cx, groundY + 2, 25 + Math.sin(game.time * 5) * 2, 9.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      // chevron marker
      ctx.fillStyle = '#ffd95e';
      const cy = groundY - 94 + Math.sin(game.time * 5) * 3;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy);
      ctx.lineTo(cx + 8, cy);
      ctx.lineTo(cx, cy + 10);
      ctx.closePath();
      ctx.fill();
    }
    // attackable / healable target ring
    const targeted = game.attackTargets.includes(unit)
      || (game.mode === 'ability' && game.abilityTargets && game.abilityTargets.includes(unit));
    if (targeted && unit.alive) {
      const heal = unit.faction === 'hero';
      ctx.strokeStyle = heal ? '#58c96b' : '#ff4a30';
      ctx.lineWidth = 3.4;
      const r = 27 + Math.sin(game.time * 6) * 2.4;
      for (let i = 0; i < 4; i++) {
        const a0 = (Math.PI / 2) * i + Math.PI / 4 - 0.42;
        ctx.beginPath();
        ctx.arc(cx, groundY - 24, r, a0, a0 + 0.84);
        ctx.stroke();
      }
    }

    const sprite = spriteFor(unit.cls);
    if (sprite) {
      const h = classOf(unit).boss ? 98 : 88;
      const w = sprite.naturalWidth * h / sprite.naturalHeight;
      ctx.drawImage(sprite, cx - w / 2, groundY + 4 + bob - h, w, h);
    } else {
      ctx.save();
      ctx.translate(cx, groundY + bob);
      ctx.scale(1.3, 1.3);
      ctx.translate(-cx, -(groundY + bob));
      drawClassFigure(ctx, unit, cx, groundY + bob, PALETTES[unit.faction]);
      ctx.restore();
    }
    if (unit.flash > 0) {
      ctx.globalAlpha = alpha * unit.flash * 0.75;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx, groundY - 26 + bob, 17, 27, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha;
    }
    if (unit.statuses.shielded) {
      ctx.strokeStyle = 'rgba(120,200,255,0.85)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(cx, groundY - 24, 24, 31, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (unit.statuses.smoked) {
      ctx.fillStyle = 'rgba(220,225,235,0.35)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(cx - 14 + i * 9, groundY - 8 - (i % 2) * 9, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (unit.alive) {
      // Name plate with the HP bar riding on top of it.
      const ratio = Math.max(0, unit.hp / unit.maxHp);
      ctx.font = '700 10.5px "Avenir Next", "Segoe UI", sans-serif';
      const label = classOf(unit).boss ? `★ ${unit.name}` : unit.name;
      const tw = Math.max(ctx.measureText(label).width, 40);
      ctx.fillStyle = 'rgba(8,12,22,0.78)';
      ctx.beginPath();
      ctx.roundRect(cx - tw / 2 - 6, groundY + 5, tw + 12, 19, 5);
      ctx.fill();
      ctx.strokeStyle = unit.faction === 'hero' ? 'rgba(53,196,181,0.55)' : 'rgba(228,87,61,0.6)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(cx - tw / 2 - 3, groundY + 7.5, tw + 6, 4.5);
      ctx.fillStyle = ratio > 0.5 ? '#58c96b' : ratio > 0.25 ? '#e8b64c' : '#e4573d';
      ctx.fillRect(cx - tw / 2 - 3, groundY + 7.5, (tw + 6) * ratio, 4.5);
      ctx.fillStyle = unit.faction === 'hero' ? '#bff3ec' : '#ffd2c4';
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, groundY + 21.5);
      // status pips
      const statuses = Object.keys(unit.statuses);
      statuses.forEach((name, i) => {
        ctx.font = '12px sans-serif';
        ctx.fillText(STATUS_ICONS[name] || '•', cx - 24 + i * 15, groundY - 78 + bob);
      });
      if (unit.acted && game.phase !== 'over') {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.font = '700 11px sans-serif';
        ctx.fillText('✓', cx + 26, groundY - 78 + bob);
      }
    }
    ctx.restore();
  }
}

export function drawEffects(ctx, game) {
  for (const p of game.projectiles) {
    const t = Math.min(1, p.age / p.life);
    const x = p.x0 + (p.x1 - p.x0) * t;
    const arc = p.kind === 'arrow' ? 46 : 26;
    const y = p.y0 + (p.y1 - p.y0) * t - Math.sin(t * Math.PI) * arc;
    if (p.kind === 'arrow') {
      const angle = Math.atan2(p.y1 - p.y0 - Math.cos(t * Math.PI) * arc * Math.PI, p.x1 - p.x0);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.strokeStyle = '#5a4030';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.lineTo(9, 0);
      ctx.stroke();
      ctx.fillStyle = '#e8ecf2';
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(7, -3.4);
      ctx.lineTo(7, 3.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      const color = p.kind === 'fireball' ? '#ff8a3d' : '#b78cff';
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(x, y, p.kind === 'fireball' ? 10 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.arc(x - 2, y - 2, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const p of game.effects) {
    const fade = 1 - p.age / p.life;
    if (p.ring) {
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = fade;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 8 + p.age * 62, 4 + p.age * 24, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      ctx.globalAlpha = fade;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * fade + 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  for (const f of game.floaters) {
    const fade = Math.min(1, (f.life - f.age) * 2.4);
    ctx.globalAlpha = fade;
    ctx.font = `800 ${f.big ? 27 : 19}px "Avenir Next", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(8,10,18,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
  }
}
