// The game's core: one state object, one step function. The live loop in
// main.js and the screenshot autopilot in shots.js both drive it, so a
// screenshot shows a state a real game can reach.
import {
  WORK_RANGE, SWING_RANGE, WORK_COOLDOWN, NODE_DEFS, SCORE_GATHER, SCORE_NIGHT,
  RECIPES, FOOD,
} from './config.js';
import { clamp, distance } from './random.js';
import {
  createWorld, stepWorld, burst, floatText, nearestNode, isNight,
} from './world.js';
import {
  createPlayer, movePlayer, stepNeeds, eatFood, hurtPlayer, addItem,
} from './player.js';
import { createWisps, stepWisps, swingAt } from './wisps.js';
import { canAfford, placeStructure, craftInstant } from './crafting.js';

export function createGame(seed) {
  const world = createWorld(seed);
  const player = createPlayer(world);
  const wisps = createWisps();
  return {
    seed,
    world,
    player,
    wisps,
    time: 0,
    selectedRecipe: null,
    buildMode: false,
    hint: '',
    mouseWorldX: 0,
    mouseWorldY: 0,
    placementOk: false,
    muted: false,
    won: false,
    over: false,
  };
}

/** Work a resource node: one hit, its drop, and removal when depleted. */
function workNode(game, node, sfx) {
  const player = game.player;
  const world = game.world;
  if (player.workTimer > 0) return;
  player.workTimer = WORK_COOLDOWN;
  player.workAnim = 1;
  player.workTarget = node.id;
  const def = NODE_DEFS[node.kind];
  node.hits -= 1;
  addItem(player, def.drop, def.perHit);
  player.score += SCORE_GATHER;
  const colors = { wood: '#b07a3e', stone: '#9aa3ad', berries: '#e14b6a', fiber: '#a8c66c', glowcap: '#7fe3ff' };
  burst(world, node.x, node.y - 10, colors[def.drop] ?? '#fff', 6, 70);
  floatText(world, node.x, node.y - 30, `+${def.perHit} ${def.drop}`, colors[def.drop] ?? '#fff');
  if (sfx) sfx('chop');
  if (node.hits <= 0) {
    world.nodes = world.nodes.filter((n) => n.id !== node.id);
    burst(world, node.x, node.y - 10, '#fff6d8', 12, 110);
    if (sfx) sfx('pickup');
    if (node.kind === 'tree') floatText(world, node.x, node.y - 40, 'Tree down!', '#fff6d8');
  }
}

/**
 * One player action at a world point (a mouse click): build if a blueprint
 * is chosen, swing at a nearby wisp, otherwise work the nearest resource.
 */
export function clickAt(game, wx, wy, sfx) {
  const player = game.player;
  const world = game.world;
  if (player.dead) return;
  if (game.buildMode && game.selectedRecipe) {
    const recipe = RECIPES[game.selectedRecipe];
    if (recipe && recipe.place) {
      const placed = placeStructure(world, player, game.selectedRecipe, wx, wy);
      if (placed) {
        if (sfx) sfx('craft');
        game.selectedRecipe = null;
        game.buildMode = false;
      } else if (sfx) sfx('click');
      return;
    }
  }
  // A wisp close to the player: swing the lantern at it.
  const nearWisp = game.wisps.list.some((w) => distance(w.x, w.y, player.x, player.y) < SWING_RANGE + w.radius);
  if (nearWisp) {
    swingAt(game.wisps, world, player);
    if (sfx) sfx('swing');
    return;
  }
  // Otherwise work the resource nearest the click, if the player can reach it.
  const node = nearestNode(world, wx, wy, 60);
  if (node && distance(player.x, player.y, node.x, node.y) < WORK_RANGE + node.radius) {
    workNode(game, node, sfx);
    return;
  }
  // Forgiving fallback: the nearest resource to the player.
  const close = nearestNode(world, player.x, player.y, WORK_RANGE);
  if (close) workNode(game, close, sfx);
}

export function selectRecipe(game, key) {
  const recipe = RECIPES[key];
  if (!recipe) return;
  if (game.selectedRecipe === key) {
    game.selectedRecipe = null;
    game.buildMode = false;
    return;
  }
  if (recipe.place) {
    game.selectedRecipe = key;
    game.buildMode = true;
  } else {
    // Instant recipes apply at once.
    craftInstant(game.world, game.player, key);
  }
}

/** The hint line: what the game suggests the player do right now. */
function updateHint(game) {
  const { world, player } = game;
  const night = isNight(world);
  const hasFire = world.structures.some((s) => s.kind === 'campfire');
  if (player.dead) {
    game.hint = '';
    return;
  }
  if (night && !hasFire) {
    game.hint = 'Night is here — build a campfire! Press 1, then click the ground.';
  } else if (night && game.wisps.list.length > 0) {
    game.hint = 'Wisps! Click near them to swing your lantern, or stay in the firelight.';
  } else if (player.hunger < 35 && player.inventory.berries > 0) {
    game.hint = 'You are hungry — press Q to eat berries.';
  } else if (player.hunger < 35 && player.inventory.glowcap > 0) {
    game.hint = 'You are hungry — press Q to eat a glowcap.';
  } else if (!hasFire && player.inventory.wood >= 4 && player.inventory.stone >= 2) {
    game.hint = 'You can build a campfire — press 1, then click the ground.';
  } else if (!hasFire) {
    game.hint = 'Gather wood and stone before dark — click a tree or a rock.';
  } else if (player.inventory.berries < 3) {
    game.hint = 'Pick berries from bushes to keep your hunger up.';
  } else {
    game.hint = 'The hollow is quiet. Gather, build, and be ready for nightfall.';
  }
}

/**
 * Advance the whole game one step. `cmd` carries the frame's input:
 * { dx, dy, click: {x,y}|null, swing, eat, recipe, cancelBuild }.
 * `sfx` is a sound callback (name) or null for silent simulation.
 */
export function stepGame(game, cmd, dt, sfx) {
  const { world, player, wisps } = game;
  game.time += dt;
  if (player.dead || game.over) return;

  if (cmd.recipe) selectRecipe(game, cmd.recipe);
  if (cmd.cancelBuild) {
    game.selectedRecipe = null;
    game.buildMode = false;
  }
  if (cmd.eat) {
    const ate = player.inventory.berries > 0
      ? eatFood(player, 'berries')
      : eatFood(player, 'glowcap');
    if (ate && sfx) sfx('eat');
  }
  if (cmd.swing) {
    const hits = swingAt(wisps, world, player);
    if (sfx) sfx('swing');
    void hits;
  }

  movePlayer(player, world, cmd.dx ?? 0, cmd.dy ?? 0, dt);
  if (cmd.click) clickAt(game, cmd.click.x, cmd.click.y, sfx);

  const event = stepWorld(world, dt);
  if (event === 'night') {
    if (sfx) sfx('night');
    floatText(world, player.x, player.y - 40, 'Night falls… the wisps wake', '#bcd0ff');
  } else if (event === 'won') {
    game.won = true;
    if (sfx) sfx('win');
  }

  stepNeeds(player, dt);
  stepWisps(wisps, world, player, dt, (name, data) => {
    if (name === 'hurt') {
      if (hurtPlayer(player, data.amount) && sfx) sfx('hurt');
      burst(world, player.x, player.y - 8, '#e14b6a', 10, 100);
    }
  });

  // A survived night is worth points, counted once at dawn.
  if (world.timeOfDay >= 0.92 && world.timeOfDay < 0.93 && player.daysSurvived < world.day) {
    player.daysSurvived = world.day;
    player.score += SCORE_NIGHT;
    floatText(world, player.x, player.y - 40, `Dawn! +${SCORE_NIGHT} for the night`, '#ffd94d');
    if (sfx) sfx('dawn');
  }

  if (player.dead) game.over = true;
  updateHint(game);
}

export { clamp };
