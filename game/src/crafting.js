// Crafting and building: recipes from config.js, placement rules, and the
// structures that live in the world once built.
import { RECIPES } from './config.js';
import { distance } from './random.js';
import { burst, collideWorld, floatText } from './world.js';
import { hasItems, takeItems } from './player.js';

export function canAfford(player, recipeKey) {
  const recipe = RECIPES[recipeKey];
  return recipe ? hasItems(player, recipe.cost) : false;
}

/** A structure needs flat ground: not in the pond, not on another structure. */
export function placementOk(world, kind, x, y) {
  const p = world.pond;
  const dx = (x - p.x) / p.rx;
  const dy = (y - p.y) / p.ry;
  if (dx * dx + dy * dy < 1.15) return false;
  for (const s of world.structures) {
    if (distance(x, y, s.x, s.y) < 44) return false;
  }
  for (const node of world.nodes) {
    if (distance(x, y, node.x, node.y) < node.radius + 26) return false;
  }
  return x > 50 && x < 2550 && y > 50 && y < 1750;
}

/** Place a structure, charging its cost. Returns the structure or null. */
export function placeStructure(world, player, recipeKey, x, y) {
  const recipe = RECIPES[recipeKey];
  if (!recipe || !recipe.place) return null;
  if (!hasItems(player, recipe.cost)) return null;
  const held = collideWorld(world, x, y, 20);
  if (!placementOk(world, recipeKey, held.x, held.y)) return null;
  takeItems(player, recipe.cost);
  const structure = { kind: recipeKey, x: held.x, y: held.y, flicker: Math.random() * 10 };
  world.structures.push(structure);
  player.score += recipe.score;
  burst(world, held.x, held.y, '#ffd27a', 12, 110);
  floatText(world, held.x, held.y - 24, `${recipe.name} built!`, '#ffd27a');
  return structure;
}

/** An instant recipe (stew): charge the cost, apply the effect. */
export function craftInstant(world, player, recipeKey) {
  const recipe = RECIPES[recipeKey];
  if (!recipe || recipe.place) return false;
  if (!hasItems(player, recipe.cost)) return false;
  takeItems(player, recipe.cost);
  player.hunger = Math.min(100, player.hunger + (recipe.hunger ?? 0));
  player.health = Math.min(100, player.health + (recipe.health ?? 0));
  player.score += recipe.score;
  burst(world, player.x, player.y - 10, '#ff9db0', 10, 80);
  floatText(world, player.x, player.y - 30, 'Berry Stew! +hunger', '#ff9db0');
  return true;
}
