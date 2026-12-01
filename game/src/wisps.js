// Shade wisps: the Hollow's night threat. They rise from the dark at
// nightfall, drift toward the lantern's light, and melt back at dawn. Fire
// and torchlight hold them at the edge; a lantern swing knocks them apart.
import {
  WISP_BASE_COUNT, WISP_PER_DAY, WISP_MAX_COUNT, WISP_SPEED, WISP_SPEED_PER_DAY,
  WISP_HEALTH, WISP_DAMAGE, WISP_TOUCH_COOLDOWN, WISP_RADIUS, WISP_SPAWN_DISTANCE,
  SCORE_WISP,
} from './config.js';
import { angleTo, clamp, distance } from './random.js';
import { burst, collideWalls, collideWorld, floatText, inSafeLight, isNight } from './world.js';

export function createWisps() {
  return { list: [], spawnTimer: 0 };
}

function targetCount(day) {
  return Math.min(WISP_BASE_COUNT + (day - 1) * WISP_PER_DAY, WISP_MAX_COUNT);
}

function spawnWisp(wisps, world, player) {
  const angle = Math.random() * Math.PI * 2;
  let x = player.x + Math.cos(angle) * WISP_SPAWN_DISTANCE;
  let y = player.y + Math.sin(angle) * WISP_SPAWN_DISTANCE;
  x = clamp(x, 60, 2540);
  y = clamp(y, 60, 1740);
  wisps.list.push({
    x,
    y,
    radius: WISP_RADIUS,
    health: WISP_HEALTH,
    speed: WISP_SPEED + (world.day - 1) * WISP_SPEED_PER_DAY + Math.random() * 12,
    touchTimer: 0,
    phase: Math.random() * Math.PI * 2,
    kind: Math.random() < 0.25 ? 'howler' : 'wisp', // howlers are bigger, slower, tougher
    knockX: 0,
    knockY: 0,
  });
  const wisp = wisps.list[wisps.list.length - 1];
  if (wisp.kind === 'howler') {
    wisp.health = 4;
    wisp.speed *= 0.72;
    wisp.radius = 21;
  }
}

/** Step every wisp: drift, chase, shy away from firelight, touch damage. */
export function stepWisps(wisps, world, player, dt, onEvent) {
  const night = isNight(world);
  if (night && wisps.list.length < targetCount(world.day)) {
    wisps.spawnTimer -= dt;
    if (wisps.spawnTimer <= 0) {
      spawnWisp(wisps, world, player);
      wisps.spawnTimer = 1.6 + Math.random() * 1.4;
    }
  }

  for (let i = wisps.list.length - 1; i >= 0; i -= 1) {
    const w = wisps.list[i];
    w.phase += dt * 3;
    if (w.touchTimer > 0) w.touchTimer -= dt;

    // Dawn burns them away.
    if (!night) {
      burst(world, w.x, w.y, '#9fb4ff', 6, 60);
      wisps.list.splice(i, 1);
      continue;
    }

    const d = distance(w.x, w.y, player.x, player.y);
    const a = angleTo(w.x, w.y, player.x, player.y);
    let vx = Math.cos(a);
    let vy = Math.sin(a);

    // Firelight pushes them back: they circle the edge of the safe zone.
    if (inSafeLight(world, w.x, w.y)) {
      const away = angleTo(player.x, player.y, w.x, w.y);
      vx = Math.cos(away) * 1.4 + Math.cos(a + Math.PI / 2) * 0.8;
      vy = Math.sin(away) * 1.4 + Math.sin(a + Math.PI / 2) * 0.8;
    }
    // A wisp never sits exactly on the player: it bobs side to side.
    const wobble = Math.sin(w.phase) * 0.5;
    vx += Math.cos(a + Math.PI / 2) * wobble * 0.4;
    vy += Math.sin(a + Math.PI / 2) * wobble * 0.4;

    const len = Math.hypot(vx, vy) || 1;
    w.x += (vx / len) * w.speed * dt + w.knockX * dt;
    w.y += (vy / len) * w.speed * dt + w.knockY * dt;
    w.knockX *= Math.pow(0.02, dt);
    w.knockY *= Math.pow(0.02, dt);
    const held = collideWorld(world, w.x, w.y, w.radius);
    w.x = held.x;
    w.y = held.y;
    const pushed = collideWalls(world, w.x, w.y, w.radius);
    w.x = pushed.x;
    w.y = pushed.y;

    // Touch damage, once per wisp per second.
    if (d < w.radius + player.radius + 2 && w.touchTimer <= 0) {
      w.touchTimer = WISP_TOUCH_COOLDOWN;
      if (onEvent) onEvent('hurt', { amount: WISP_DAMAGE, x: w.x, y: w.y });
    }
  }
}

/** The lantern swing: hurts and knocks back every wisp inside the arc. */
export function swingAt(wisps, world, player) {
  if (player.swingTimer > 0) return 0;
  player.swingTimer = 0.45;
  player.swingAnim = 1;
  let hits = 0;
  for (let i = wisps.list.length - 1; i >= 0; i -= 1) {
    const w = wisps.list[i];
    const d = distance(w.x, w.y, player.x, player.y);
    if (d > 110 + w.radius) continue;
    hits += 1;
    w.health -= 1;
    const a = angleTo(player.x, player.y, w.x, w.y);
    w.knockX = Math.cos(a) * 420;
    w.knockY = Math.sin(a) * 420;
    burst(world, w.x, w.y, '#cdd8ff', 8, 120);
    if (w.health <= 0) {
      burst(world, w.x, w.y, '#8fa8ff', 16, 150);
      floatText(world, w.x, w.y - 10, `+${SCORE_WISP}`, '#bcd0ff');
      player.score += SCORE_WISP;
      wisps.list.splice(i, 1);
    }
  }
  return hits;
}
