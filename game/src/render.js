// Everything the player sees: the valley, its trees and pond, the survivor
// and the wisps, campfires and torchlight, rain and clouds, and the HUD —
// health and hunger bars, the day clock, the inventory and the build bar.
// All art is drawn by hand on canvas; there are no image assets.
import {
  VIEW_WIDTH, VIEW_HEIGHT, WORLD_WIDTH, WORLD_HEIGHT, RECIPES, RECIPE_ORDER,
  ITEM_COLORS, ITEM_NAMES, NODE_DEFS, PLAYER_MAX_HEALTH, PLAYER_MAX_HUNGER,
  DUSK_START, NIGHT_START, DAWN_START,
} from './config.js';
import { clamp, lerp } from './random.js';
import { isNight, lightLevel, phaseName } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const HUD_FONT = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
const TITLE_FONT = 'bold 54px Georgia, "Times New Roman", serif';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW_WIDTH;
  lightCanvas.height = VIEW_HEIGHT;
  return { canvas, ctx, lightCanvas };
}

function skyColor(world) {
  const light = lightLevel(world);
  const day = { r: 135, g: 190, b: 235 };
  const night = { r: 16, g: 22, b: 48 };
  const r = Math.round(lerp(night.r, day.r, light));
  const g = Math.round(lerp(night.g, day.g, light));
  const b = Math.round(lerp(night.b, day.b, light));
  return `rgb(${r},${g},${b})`;
}

function groundColor(world) {
  const light = lightLevel(world);
  return light > 0.6 ? '#6fae56' : light > 0.3 ? '#4d7d44' : '#2c4a33';
}

function drawGround(renderer, world, camX, camY) {
  const { ctx } = renderer;
  ctx.fillStyle = groundColor(world);
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // Soft grass patches for texture.
  const light = lightLevel(world);
  ctx.fillStyle = light > 0.6 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 60; i += 1) {
    const px = ((i * 397) % WORLD_WIDTH) - camX;
    const py = ((i * 211) % WORLD_HEIGHT) - camY;
    if (px < -80 || px > VIEW_WIDTH + 80 || py < -80 || py > VIEW_HEIGHT + 80) continue;
    ctx.beginPath();
    ctx.ellipse(px, py, 60 + (i % 5) * 14, 26 + (i % 3) * 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPond(renderer, world, camX, camY) {
  const { ctx } = renderer;
  const p = world.pond;
  const light = lightLevel(world);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(p.x - camX, p.y - camY, p.rx, p.ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = light > 0.6 ? '#4d9ec7' : '#1d3f5e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(p.x - camX, p.y - camY, p.rx * 0.62, p.ry * 0.55, 0, 0.4, 2.2);
  ctx.stroke();
  ctx.restore();
}

function drawDecor(renderer, world, camX, camY) {
  const { ctx } = renderer;
  const light = lightLevel(world);
  for (const d of world.decor) {
    const x = d.x - camX;
    const y = d.y - camY;
    if (x < -20 || x > VIEW_WIDTH + 20 || y < -20 || y > VIEW_HEIGHT + 20) continue;
    if (d.kind === 'tuft') {
      ctx.strokeStyle = light > 0.6 ? '#4c8a3f' : '#33592e';
      ctx.lineWidth = 2;
      for (let b = -1; b <= 1; b += 1) {
        ctx.beginPath();
        ctx.moveTo(x + b * 4, y);
        ctx.quadraticCurveTo(x + b * 5, y - 10 * d.size, x + b * 8, y - 13 * d.size);
        ctx.stroke();
      }
    } else if (d.kind === 'flower') {
      ctx.fillStyle = light > 0.6 ? '#ff8fb0' : '#8a4a63';
      ctx.beginPath();
      ctx.arc(x, y - 4, 3.5 * d.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(x, y - 4, 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'pebble') {
      ctx.fillStyle = '#8d949c';
      ctx.beginPath();
      ctx.ellipse(x, y, 5 * d.size, 3.5 * d.size, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'mushroom') {
      ctx.fillStyle = '#e8e0c8';
      ctx.fillRect(x - 1.5, y - 5, 3, 6);
      ctx.fillStyle = '#c65b4e';
      ctx.beginPath();
      ctx.arc(x, y - 5, 4.5 * d.size, Math.PI, 0);
      ctx.fill();
    }
  }
}

function drawNode(renderer, world, node, camX, camY, time) {
  const { ctx } = renderer;
  const x = node.x - camX;
  const y = node.y - camY;
  if (x < -60 || x > VIEW_WIDTH + 60 || y < -80 || y > VIEW_HEIGHT + 60) return;
  const light = lightLevel(world);
  const sway = Math.sin(time * 1.2 + node.sway) * 2;
  const worn = node.hits / node.maxHits;
  if (node.kind === 'tree') {
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + sway * 0.4, y - 26);
    ctx.stroke();
    const green = light > 0.6 ? '#2f7d3a' : '#1e5230';
    const green2 = light > 0.6 ? '#3f9c4a' : '#27613a';
    ctx.fillStyle = worn < 1 ? '#8a9a3a' : green;
    ctx.beginPath();
    ctx.moveTo(x + sway - 26, y - 22);
    ctx.lineTo(x + sway, y - 62);
    ctx.lineTo(x + sway + 26, y - 22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = worn < 1 ? '#a8b84a' : green2;
    ctx.beginPath();
    ctx.moveTo(x + sway - 20, y - 42);
    ctx.lineTo(x + sway, y - 76);
    ctx.lineTo(x + sway + 20, y - 42);
    ctx.closePath();
    ctx.fill();
    if (worn < 1) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${node.hits}/${node.maxHits}`, x, y - 82);
    }
  } else if (node.kind === 'rock') {
    ctx.fillStyle = light > 0.6 ? '#9aa3ad' : '#5d6670';
    ctx.beginPath();
    ctx.moveTo(x - 20, y);
    ctx.lineTo(x - 12, y - 22);
    ctx.lineTo(x + 8, y - 26);
    ctx.lineTo(x + 20, y - 6);
    ctx.lineTo(x + 14, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(x - 12, y - 22);
    ctx.lineTo(x + 8, y - 26);
    ctx.lineTo(x + 2, y - 8);
    ctx.closePath();
    ctx.fill();
    if (worn < 1) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${node.hits}/${node.maxHits}`, x, y - 32);
    }
  } else if (node.kind === 'bush') {
    ctx.fillStyle = light > 0.6 ? '#3d8a44' : '#26522e';
    ctx.beginPath();
    ctx.arc(x - 9, y - 6, 11, 0, Math.PI * 2);
    ctx.arc(x + 9, y - 6, 11, 0, Math.PI * 2);
    ctx.arc(x, y - 14, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e14b6a';
    for (let b = 0; b < 5; b += 1) {
      const bx = x - 12 + ((b * 13) % 26);
      const by = y - 16 + ((b * 7) % 12);
      ctx.beginPath();
      ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (node.kind === 'grass') {
    ctx.strokeStyle = light > 0.6 ? '#c9a94d' : '#8a7434';
    ctx.lineWidth = 2.5;
    for (let b = -2; b <= 2; b += 1) {
      ctx.beginPath();
      ctx.moveTo(x + b * 4, y);
      ctx.quadraticCurveTo(x + b * 5 + sway * 0.3, y - 12, x + b * 7 + sway, y - 17);
      ctx.stroke();
    }
  } else if (node.kind === 'glowcap') {
    const pulse = 0.6 + Math.sin(time * 3 + node.sway) * 0.4;
    ctx.fillStyle = `rgba(127,227,255,${0.25 * pulse})`;
    ctx.beginPath();
    ctx.arc(x, y - 8, 18 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dfe9e4';
    ctx.fillRect(x - 2, y - 10, 4, 11);
    ctx.fillStyle = '#7fe3ff';
    ctx.beginPath();
    ctx.arc(x, y - 10, 7, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x - 2.5, y - 13, 1.4, 0, Math.PI * 2);
    ctx.arc(x + 3, y - 11, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStructure(renderer, world, s, camX, camY, time) {
  const { ctx } = renderer;
  const x = s.x - camX;
  const y = s.y - camY;
  if (x < -80 || x > VIEW_WIDTH + 80 || y < -80 || y > VIEW_HEIGHT + 80) return;
  const flick = Math.sin(time * 9 + s.flicker) * 2 + Math.sin(time * 23 + s.flicker * 2) * 1.2;
  if (s.kind === 'campfire') {
    ctx.fillStyle = '#6e6a63';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 18, y - 2);
    ctx.lineTo(x + 18, y + 6);
    ctx.moveTo(x + 18, y - 2);
    ctx.lineTo(x - 18, y + 6);
    ctx.stroke();
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(x, y - 26 - flick);
    ctx.quadraticCurveTo(x + 12, y - 8, x, y + 2);
    ctx.quadraticCurveTo(x - 12, y - 8, x, y - 26 - flick);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(x, y - 16 - flick * 0.7);
    ctx.quadraticCurveTo(x + 7, y - 4, x, y + 2);
    ctx.quadraticCurveTo(x - 7, y - 4, x, y - 16 - flick * 0.7);
    ctx.fill();
  } else if (s.kind === 'torch') {
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, y + 6);
    ctx.lineTo(x, y - 18);
    ctx.stroke();
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(x, y - 34 - flick * 0.6);
    ctx.quadraticCurveTo(x + 8, y - 20, x, y - 14);
    ctx.quadraticCurveTo(x - 8, y - 20, x, y - 34 - flick * 0.6);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(x, y - 20, 4 + flick * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (s.kind === 'wall') {
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(x - 20, y - 26, 40, 30);
    ctx.fillStyle = '#a8824f';
    for (let i = -1; i <= 1; i += 1) ctx.fillRect(x + i * 13 - 3, y - 34, 7, 38);
    ctx.fillStyle = '#6e5232';
    ctx.fillRect(x - 20, y - 26, 40, 4);
  }
}

function drawPlayer(renderer, player, camX, camY, time) {
  const { ctx } = renderer;
  const x = player.x - camX;
  const y = player.y - camY;
  const bob = player.moving ? Math.sin(player.steps) * 2 : Math.sin(time * 2) * 0.8;
  const blink = player.hurtTimer > 0 && Math.floor(time * 14) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak body.
  ctx.fillStyle = '#3f6fb5';
  ctx.beginPath();
  ctx.moveTo(x - 11, y + 12);
  ctx.quadraticCurveTo(x - 13, y - 6 + bob, x, y - 12 + bob);
  ctx.quadraticCurveTo(x + 13, y - 6 + bob, x + 11, y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2c5282';
  ctx.fillRect(x - 11, y + 8, 22, 4);
  // Head and hood.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(x, y - 16 + bob, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c5282';
  ctx.beginPath();
  ctx.arc(x, y - 18 + bob, 9.5, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#2c5282';
  ctx.beginPath();
  ctx.moveTo(x - 9.5, y - 18 + bob);
  ctx.lineTo(x + 9.5, y - 18 + bob);
  ctx.lineTo(x, y - 26 + bob);
  ctx.closePath();
  ctx.fill();
  // Lantern, swinging with the arm.
  const swing = player.swingAnim > 0 ? Math.sin(player.swingAnim * Math.PI) * -0.9 * player.facing : 0;
  const lx = x + player.facing * 14;
  const ly = y - 2 + bob + swing * 8;
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + player.facing * 8, y - 2 + bob);
  ctx.lineTo(lx, ly);
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(lx, ly + 2, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Swing arc flash.
  if (player.swingAnim > 0.4) {
    ctx.strokeStyle = `rgba(255,217,77,${player.swingAnim})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 46, player.facing > 0 ? -1.2 : Math.PI - 1.2, player.facing > 0 ? 1.2 : Math.PI + 1.2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWisp(renderer, w, camX, camY, time) {
  const { ctx } = renderer;
  const x = w.x - camX;
  const y = w.y - camY;
  if (x < -60 || x > VIEW_WIDTH + 60 || y < -60 || y > VIEW_HEIGHT + 60) return;
  const bob = Math.sin(w.phase) * 4;
  const r = w.radius;
  const glow = ctx.createRadialGradient(x, y + bob, 2, x, y + bob, r * 2.4);
  glow.addColorStop(0, 'rgba(150,170,255,0.55)');
  glow.addColorStop(1, 'rgba(150,170,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y + bob, r * 2.4, 0, Math.PI * 2);
  ctx.fill();
  // Body: a ragged shade.
  ctx.fillStyle = w.kind === 'howler' ? '#5a4a8a' : '#3d4a7a';
  ctx.beginPath();
  ctx.moveTo(x, y + bob - r);
  ctx.quadraticCurveTo(x + r, y + bob - r * 0.4, x + r * 0.8, y + bob + r * 0.5);
  ctx.lineTo(x + r * 0.4, y + bob + r * 0.9);
  ctx.lineTo(x, y + bob + r * 0.5);
  ctx.lineTo(x - r * 0.4, y + bob + r * 0.9);
  ctx.lineTo(x - r * 0.8, y + bob + r * 0.5);
  ctx.quadraticCurveTo(x - r, y + bob - r * 0.4, x, y + bob - r);
  ctx.fill();
  // Eyes.
  ctx.fillStyle = '#eaf2ff';
  ctx.beginPath();
  ctx.arc(x - r * 0.35, y + bob - r * 0.25, 2.6, 0, Math.PI * 2);
  ctx.arc(x + r * 0.35, y + bob - r * 0.25, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a2340';
  ctx.beginPath();
  ctx.arc(x - r * 0.35, y + bob - r * 0.25, 1.2, 0, Math.PI * 2);
  ctx.arc(x + r * 0.35, y + bob - r * 0.25, 1.2, 0, Math.PI * 2);
  ctx.fill();
  if (w.health < 2 || w.kind === 'howler') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 11px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('♥'.repeat(w.health), x, y + bob - r - 8);
  }
}

function drawParticles(renderer, world, camX, camY) {
  const { ctx } = renderer;
  for (const p of world.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - camX, p.y - camY, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const t of world.texts) {
    ctx.globalAlpha = clamp(t.life, 0, 1);
    ctx.fillStyle = t.color;
    ctx.font = 'bold 14px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.text, t.x - camX, t.y - camY);
  }
  ctx.globalAlpha = 1;
}

function drawRain(renderer, world, camX, camY) {
  const { ctx } = renderer;
  ctx.strokeStyle = 'rgba(180,210,255,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const drop of world.rain) {
    const x = drop.x - camX;
    const y = drop.y - camY;
    if (x < -10 || x > VIEW_WIDTH + 10 || y < -10 || y > VIEW_HEIGHT + 10) continue;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 14);
  }
  ctx.stroke();
}

function drawCloudShadows(renderer, world, camX, camY) {
  const { ctx } = renderer;
  ctx.fillStyle = 'rgba(20,30,50,0.10)';
  for (const c of world.clouds) {
    const x = c.x - camX;
    const y = c.y - camY;
    if (x < -c.size || x > VIEW_WIDTH + c.size || y < -c.size || y > VIEW_HEIGHT + c.size) continue;
    ctx.beginPath();
    ctx.ellipse(x, y, c.size, c.size * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Night darkness with warm pools of light around fires, torches and the lantern. */
function drawLighting(renderer, world, player, camX, camY) {
  const light = lightLevel(world);
  if (light > 0.92 && !isNight(world)) return;
  const { ctx, lightCanvas } = renderer;
  const lctx = lightCanvas.getContext('2d');
  lctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const darkness = 1 - light;
  lctx.fillStyle = `rgba(8,12,34,${0.82 * darkness})`;
  lctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  lctx.globalCompositeOperation = 'destination-out';
  const sources = [];
  sources.push({ x: player.x - camX, y: player.y - camY, r: 95 });
  for (const s of world.structures) {
    if (s.kind === 'campfire') sources.push({ x: s.x - camX, y: s.y - camY, r: 185 + Math.sin(performance.now() / 90 + s.flicker) * 8 });
    if (s.kind === 'torch') sources.push({ x: s.x - camX, y: s.y - camY, r: 120 });
  }
  for (const node of world.nodes) {
    if (node.kind === 'glowcap') {
      sources.push({ x: node.x - camX, y: node.y - camY, r: 48 });
    }
  }
  for (const s of sources) {
    const g = lctx.createRadialGradient(s.x, s.y, 8, s.x, s.y, s.r);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    lctx.fill();
  }
  lctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(lightCanvas, 0, 0);
}

function bar(ctx, x, y, w, h, fraction, fill, empty) {
  ctx.fillStyle = empty;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * clamp(fraction, 0, 1), h);
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

function drawHUD(renderer, game) {
  const { ctx } = renderer;
  const { world, player, wisps } = game;
  ctx.save();
  // Top-left panel: health, hunger, day.
  ctx.fillStyle = 'rgba(12,18,26,0.72)';
  ctx.beginPath();
  ctx.roundRect(12, 12, 252, 92, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('♥ Health', 24, 34);
  bar(ctx, 100, 22, 150, 14, player.health / PLAYER_MAX_HEALTH, '#e14b6a', '#3a2028');
  ctx.fillStyle = '#ffb347';
  ctx.fillText('🍗 Hunger', 24, 58);
  bar(ctx, 100, 46, 150, 14, player.hunger / PLAYER_MAX_HUNGER, '#e8963c', '#3a2a18');
  ctx.fillStyle = '#fff6d8';
  ctx.font = 'bold 14px Verdana, sans-serif';
  ctx.fillText(`Day ${world.day} — ${phaseName(world)}${world.raining ? '  🌧 Rain' : ''}`, 24, 84);

  // Top-centre: the sun/moon clock.
  const cx = VIEW_WIDTH / 2;
  ctx.fillStyle = 'rgba(12,18,26,0.72)';
  ctx.beginPath();
  ctx.arc(cx, 40, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, 40, 30, 0, Math.PI * 2);
  ctx.stroke();
  // The sun arcs left-to-right across the dial by day; the moon does the
  // same by night, so the dial always shows where you are in the cycle.
  let markerAngle;
  let isMoon = false;
  if (isNight(world)) {
    markerAngle = -Math.PI + ((world.timeOfDay - NIGHT_START) / (DAWN_START - NIGHT_START)) * Math.PI;
    isMoon = true;
  } else if (world.timeOfDay < DUSK_START) {
    markerAngle = -Math.PI + (world.timeOfDay / DUSK_START) * Math.PI;
  } else if (world.timeOfDay < NIGHT_START) {
    markerAngle = 0; // dusk: the sun sits on the horizon
  } else {
    markerAngle = -Math.PI + ((world.timeOfDay - DAWN_START) / (1 - DAWN_START)) * Math.PI * 0.2;
  }
  const sx = cx + Math.cos(markerAngle) * 22;
  const sy = 40 + Math.sin(markerAngle) * 22;
  ctx.fillStyle = isMoon ? '#e8ecff' : '#ffd94d';
  ctx.beginPath();
  ctx.arc(sx, sy, isMoon ? 7 : 9, 0, Math.PI * 2);
  ctx.fill();
  if (isMoon) {
    ctx.fillStyle = '#8a94b8';
    ctx.beginPath();
    ctx.arc(sx - 3, sy - 2, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff6d8';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DAY', cx, 82);

  // Top-right: score and the night's threat count.
  ctx.fillStyle = 'rgba(12,18,26,0.72)';
  ctx.beginPath();
  ctx.roundRect(VIEW_WIDTH - 212, 12, 200, 62, 10);
  ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Score  ${player.score}`, VIEW_WIDTH - 196, 36);
  ctx.fillStyle = isNight(world) ? '#bcd0ff' : '#9fc98f';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.fillText(isNight(world) ? `👻 Wisps near: ${wisps.list.length}` : '☀ Safe for now', VIEW_WIDTH - 196, 60);

  // Bottom: inventory + build bar.
  const panelW = 560;
  const panelX = (VIEW_WIDTH - panelW) / 2;
  ctx.fillStyle = 'rgba(12,18,26,0.78)';
  ctx.beginPath();
  ctx.roundRect(panelX, VIEW_HEIGHT - 66, panelW, 54, 10);
  ctx.fill();
  const items = ['wood', 'stone', 'berries', 'fiber', 'glowcap'];
  const slotW = 64;
  items.forEach((item, i) => {
    const x = panelX + 12 + i * slotW;
    const y = VIEW_HEIGHT - 58;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.roundRect(x, y, 54, 38, 6);
    ctx.fill();
    ctx.fillStyle = ITEM_COLORS[item];
    ctx.beginPath();
    ctx.arc(x + 13, y + 19, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(player.inventory[item] ?? 0), x + 25, y + 24);
  });
  // Recipe slots.
  RECIPE_ORDER.forEach((key, i) => {
    const recipe = RECIPES[key];
    const x = panelX + 12 + (items.length + i) * slotW - 8;
    const y = VIEW_HEIGHT - 58;
    const afford = Object.entries(recipe.cost).every(([it, n]) => (player.inventory[it] ?? 0) >= n);
    const selected = game.selectedRecipe === key;
    ctx.fillStyle = selected ? 'rgba(255,217,77,0.35)' : 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.roundRect(x, y, 54, 38, 6);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd94d' : afford ? '#7fc76a' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.strokeRect(x, y, 54, 38);
    ctx.fillStyle = afford ? '#fff6d8' : '#9aa3ad';
    ctx.font = 'bold 11px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`[${recipe.key}]`, x + 27, y + 15);
    ctx.font = 'bold 10px Verdana, sans-serif';
    ctx.fillText(recipe.name.split(' ')[0], x + 27, y + 30);
  });

  // Context hint, centred just above the inventory bar.
  ctx.fillStyle = 'rgba(12,18,26,0.6)';
  const hint = game.hint;
  if (hint) {
    ctx.font = '13px Verdana, sans-serif';
    const w = ctx.measureText(hint).width + 20;
    ctx.beginPath();
    ctx.roundRect((VIEW_WIDTH - w) / 2, VIEW_HEIGHT - 100, w, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#fff6d8';
    ctx.textAlign = 'center';
    ctx.fillText(hint, VIEW_WIDTH / 2, VIEW_HEIGHT - 82);
  }

  // Low health / hunger warnings.
  if (player.health <= 30 && !player.dead) {
    ctx.fillStyle = `rgba(225,75,106,${0.5 + Math.sin(performance.now() / 200) * 0.2})`;
    ctx.font = 'bold 18px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ LOW HEALTH — eat or rest by the fire', VIEW_WIDTH / 2, 120);
  } else if (player.hunger <= 20) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 18px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ HUNGRY — press Q to eat berries', VIEW_WIDTH / 2, 120);
  }
  ctx.restore();
}

function drawBuildGhost(renderer, game, camX, camY) {
  if (!game.selectedRecipe || !game.buildMode) return;
  const recipe = RECIPES[game.selectedRecipe];
  if (!recipe || !recipe.place) return;
  const { ctx } = renderer;
  const wx = game.mouseWorldX;
  const wy = game.mouseWorldY;
  const ok = game.placementOk;
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = ok ? '#7fc76a' : '#e14b6a';
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(wx - camX, wy - camY, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = ok ? 'rgba(127,199,106,0.35)' : 'rgba(225,75,106,0.35)';
  ctx.beginPath();
  ctx.arc(wx - camX, wy - camY, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(recipe.name, wx - camX, wy - camY - 30);
  ctx.restore();
}

function drawTitle(renderer, game) {
  const { ctx } = renderer;
  ctx.fillStyle = 'rgba(10,14,26,0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = TITLE_FONT;
  ctx.fillText('Emberlight Hollow', VIEW_WIDTH / 2, 170);
  ctx.fillStyle = '#fff6d8';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('A survival tale of fire, hunger and the things that come out at night', VIEW_WIDTH / 2, 210);
  ctx.font = '16px Verdana, sans-serif';
  ctx.fillStyle = '#dfe9e4';
  const lines = [
    'WASD / Arrows — walk      Mouse — chop, mine, pick, fight',
    'Click a tree, rock or bush to gather · 1-4 — choose what to build, click to place it',
    'Q — eat berries · Space — swing your lantern at wisps · P — pause · M — mute',
    'Gather by day. Build a campfire before dark. Survive 3 nights to see the dawn.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_WIDTH / 2, 300 + i * 30));
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 22px Verdana, sans-serif';
  const pulse = 0.7 + Math.sin(performance.now() / 350) * 0.3;
  ctx.globalAlpha = pulse;
  ctx.fillText('— Press SPACE or click to begin —', VIEW_WIDTH / 2, 480);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#9aa3ad';
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillText('An original game: art, music and sounds made for this hollow. No libraries, no network.', VIEW_WIDTH / 2, 640);
}

function drawEndScreen(renderer, game, won) {
  const { ctx } = renderer;
  ctx.fillStyle = won ? 'rgba(20,34,18,0.72)' : 'rgba(20,10,16,0.72)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd94d' : '#e14b6a';
  ctx.font = TITLE_FONT;
  ctx.fillText(won ? 'You Survived the Hollow!' : 'The Hollow Claims You…', VIEW_WIDTH / 2, 220);
  ctx.fillStyle = '#fff6d8';
  ctx.font = '20px Georgia, serif';
  ctx.fillText(
    won
      ? `Dawn breaks on day ${game.world.day}. Three nights behind you — the lantern still burns.`
      : `Pip fell on day ${game.world.day}. The wisps drift on, and the fire goes cold.`,
    VIEW_WIDTH / 2,
    270,
  );
  ctx.font = 'bold 18px Verdana, sans-serif';
  ctx.fillText(`Score ${game.player.score}  ·  Days survived ${game.player.daysSurvived}  ·  Nights outlasted ${game.world.day - 1}`, VIEW_WIDTH / 2, 330);
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 20px Verdana, sans-serif';
  const pulse = 0.7 + Math.sin(performance.now() / 350) * 0.3;
  ctx.globalAlpha = pulse;
  ctx.fillText('— Press SPACE to play again —', VIEW_WIDTH / 2, 420);
  ctx.globalAlpha = 1;
}

function drawPaused(renderer) {
  const { ctx } = renderer;
  ctx.fillStyle = 'rgba(10,14,26,0.6)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6d8';
  ctx.font = TITLE_FONT;
  ctx.fillText('Paused', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 20);
  ctx.font = '18px Verdana, sans-serif';
  ctx.fillText('Press P or SPACE to keep surviving', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 30);
}

/** Paint one frame of the game. `time` is the running clock in seconds. */
export function drawGame(renderer, game, screen, time) {
  const { ctx } = renderer;
  const { world, player, wisps } = game;
  const camX = clamp(player.x - VIEW_WIDTH / 2, 0, WORLD_WIDTH - VIEW_WIDTH);
  const camY = clamp(player.y - VIEW_HEIGHT / 2, 0, WORLD_HEIGHT - VIEW_HEIGHT);

  ctx.fillStyle = skyColor(world);
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawGround(renderer, world, camX, camY);
  drawCloudShadows(renderer, world, camX, camY);
  drawPond(renderer, world, camX, camY);
  drawDecor(renderer, world, camX, camY);
  // Structures and nodes sort by y so nearer things overlap farther ones.
  const drawables = [];
  for (const node of world.nodes) drawables.push({ y: node.y, draw: () => drawNode(renderer, world, node, camX, camY, time) });
  for (const s of world.structures) drawables.push({ y: s.y, draw: () => drawStructure(renderer, world, s, camX, camY, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  for (const w of wisps.list) drawWisp(renderer, w, camX, camY, time);
  drawPlayer(renderer, player, camX, camY, time);
  drawParticles(renderer, world, camX, camY);
  if (world.raining) drawRain(renderer, world, camX, camY);
  drawLighting(renderer, world, player, camX, camY);
  drawBuildGhost(renderer, game, camX, camY);
  drawHUD(renderer, game);

  if (screen === SCREEN_TITLE) drawTitle(renderer, game);
  else if (screen === SCREEN_PAUSED) drawPaused(renderer);
  else if (screen === SCREEN_OVER) drawEndScreen(renderer, game, false);
  else if (screen === SCREEN_WIN) drawEndScreen(renderer, game, true);
}
