// The survivor: movement, health, hunger, inventory and eating. The player
// is Pip, a lantern-keeper who washed up in the Hollow with nothing but a
// lantern and an empty pack.
import {
  PLAYER_MAX_HEALTH, PLAYER_MAX_HUNGER, PLAYER_SPEED, PLAYER_RADIUS,
  HUNGER_DRAIN, STARVE_DAMAGE, HEALTH_REGEN, REGEN_HUNGER_FLOOR, FOOD,
} from './config.js';
import { clamp } from './random.js';
import { collideWalls, collideWorld } from './world.js';

export function createPlayer(world) {
  // Start near the middle of the world, on dry land.
  let x = world.pond.x + world.pond.rx + 220;
  let y = world.pond.y;
  if (x > 2400) x = world.pond.x - world.pond.rx - 220;
  return {
    x,
    y,
    radius: PLAYER_RADIUS,
    facing: 1, // -1 left, 1 right
    moving: false,
    health: PLAYER_MAX_HEALTH,
    hunger: PLAYER_MAX_HUNGER,
    inventory: { wood: 0, stone: 0, berries: 0, fiber: 0, glowcap: 0 },
    score: 0,
    daysSurvived: 0,
    swingTimer: 0, // lantern swing cooldown
    swingAnim: 0, // swing animation progress 0..1
    hurtTimer: 0, // brief invulnerability after a hit
    workTimer: 0, // chop cooldown
    workTarget: null, // node id being worked
    workAnim: 0,
    dead: false,
    steps: 0,
  };
}

export function addItem(player, item, count) {
  player.inventory[item] = (player.inventory[item] ?? 0) + count;
}

export function hasItems(player, cost) {
  return Object.entries(cost).every(([item, n]) => (player.inventory[item] ?? 0) >= n);
}

export function takeItems(player, cost) {
  for (const [item, n] of Object.entries(cost)) player.inventory[item] -= n;
}

/** Move the player with a normalised direction; returns true while moving. */
export function movePlayer(player, world, dx, dy, dt) {
  const len = Math.hypot(dx, dy);
  if (len < 0.01) {
    player.moving = false;
    return;
  }
  player.moving = true;
  if (dx < -0.1) player.facing = -1;
  else if (dx > 0.1) player.facing = 1;
  let nx = player.x + (dx / len) * PLAYER_SPEED * dt;
  let ny = player.y + (dy / len) * PLAYER_SPEED * dt;
  const held = collideWorld(world, nx, ny, player.radius);
  nx = held.x;
  ny = held.y;
  const pushed = collideWalls(world, nx, ny, player.radius);
  player.x = pushed.x;
  player.y = pushed.y;
  player.steps += dt * 10;
}

/** Hunger drains; starving hurts; a full belly slowly heals. */
export function stepNeeds(player, dt) {
  player.hunger = clamp(player.hunger - HUNGER_DRAIN * dt, 0, PLAYER_MAX_HUNGER);
  if (player.hunger <= 0) {
    player.health -= STARVE_DAMAGE * dt;
  } else if (player.hunger >= REGEN_HUNGER_FLOOR && player.health < PLAYER_MAX_HEALTH) {
    player.health = clamp(player.health + HEALTH_REGEN * dt, 0, PLAYER_MAX_HEALTH);
  }
  if (player.health <= 0) {
    player.health = 0;
    player.dead = true;
  }
  if (player.swingTimer > 0) player.swingTimer -= dt;
  if (player.swingAnim > 0) player.swingAnim -= dt * 3.2;
  if (player.hurtTimer > 0) player.hurtTimer -= dt;
  if (player.workTimer > 0) player.workTimer -= dt;
  if (player.workAnim > 0) player.workAnim -= dt * 3;
}

export function eatFood(player, item) {
  const food = FOOD[item];
  if (!food || (player.inventory[item] ?? 0) <= 0) return false;
  player.inventory[item] -= 1;
  player.hunger = clamp(player.hunger + food.hunger, 0, PLAYER_MAX_HUNGER);
  if (food.health) player.health = clamp(player.health + food.health, 0, PLAYER_MAX_HEALTH);
  return true;
}

export function hurtPlayer(player, amount) {
  if (player.hurtTimer > 0 || player.dead) return false;
  player.health = Math.max(0, player.health - amount);
  player.hurtTimer = 0.9;
  if (player.health <= 0) player.dead = true;
  return true;
}
