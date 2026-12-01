// The screenshot scenes behind ?shot=day|night|build|rain. Each one plays
// the real game forward from a fresh world with a simple autopilot — walk to
// the nearest resource, work it, build when the pack is full — so the frame
// is what a short game really looks like, and the same seed always gives
// the same frame.
import { WORK_RANGE } from './config.js';
import { distance } from './random.js';
import { createGame, stepGame, clickAt } from './game.js';
import { canAfford, placementOk } from './crafting.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const STEP = 1 / 60;
const ITEM_FOR_NODE = { tree: 'wood', rock: 'stone', bush: 'berries', grass: 'fiber', glowcap: 'glowcap' };

function nearestNodeOfKind(world, kind, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const node of world.nodes) {
    if (node.kind !== kind) continue;
    const d = distance(x, y, node.x, node.y);
    if (d < bestDist) {
      best = node;
      bestDist = d;
    }
  }
  return best;
}

/** One autopilot decision: move toward the goal and act when in reach. */
function drive(game, goal) {
  const { player, world } = game;
  const cmd = { dx: 0, dy: 0, click: null, swing: false, eat: false, recipe: null, cancelBuild: false };
  if (goal.type === 'idle') {
    const near = game.wisps.list.find((w) => distance(w.x, w.y, player.x, player.y) < 120);
    if (near) cmd.swing = true;
    return cmd;
  }
  if (goal.type === 'gather') {
    const item = ITEM_FOR_NODE[goal.kind];
    if ((player.inventory[item] ?? 0) >= goal.count) return { ...cmd, done: true };
    const node = nearestNodeOfKind(world, goal.kind, player.x, player.y);
    if (!node) return { ...cmd, done: true };
    const d = distance(player.x, player.y, node.x, node.y);
    if (d < WORK_RANGE * 0.8) {
      cmd.click = { x: node.x, y: node.y };
    } else {
      cmd.dx = (node.x - player.x) / d;
      cmd.dy = (node.y - player.y) / d;
    }
    return cmd;
  }
  if (goal.type === 'build') {
    // A build goal is done once one more of its kind stands than when it began.
    if (goal.startCount === undefined) goal.startCount = world.structures.filter((s) => s.kind === goal.recipe).length;
    if (world.structures.filter((s) => s.kind === goal.recipe).length > goal.startCount) return { ...cmd, done: true };
    if (!canAfford(player, goal.recipe)) return { ...cmd, done: true };
    if (!game.buildMode) {
      cmd.recipe = goal.recipe;
      return cmd;
    }
    // Try candidate spots around the player until one is flat, clear ground.
    const spots = [
      [goal.dx ?? 80, goal.dy ?? 50],
      [(goal.dx ?? 80) + 70, goal.dy ?? 50],
      [(goal.dx ?? 80) - 70, goal.dy ?? 50],
      [goal.dx ?? 80, (goal.dy ?? 50) + 70],
      [goal.dx ?? 80, (goal.dy ?? 50) - 70],
      [-(goal.dx ?? 80), -(goal.dy ?? 50)],
      [120, -60],
      [-120, 60],
    ];
    for (const [ox, oy] of spots) {
      if (placementOk(world, goal.recipe, player.x + ox, player.y + oy)) {
        cmd.click = { x: player.x + ox, y: player.y + oy };
        return cmd;
      }
    }
    return cmd;
  }
  if (goal.type === 'moveTo') {
    const d = distance(player.x, player.y, goal.x, goal.y);
    if (d < 12) return { ...cmd, done: true };
    cmd.dx = (goal.x - player.x) / d;
    cmd.dy = (goal.y - player.y) / d;
    return cmd;
  }
  return cmd;
}

/** Run the game forward with one goal until it finishes or time runs out. */
function runGoal(game, goal, maxSeconds) {
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const cmd = drive(game, goal);
    stepGame(game, cmd, STEP, null);
    if (cmd.done) return true;
    if (game.player.dead) return false;
  }
  return false;
}

/** Run the game forward with no goal (idle autopilot) for a while. */
function runIdle(game, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepGame(game, drive(game, { type: 'idle' }), STEP, null);
    if (game.player.dead) return;
  }
}

/** The shared opening every scene plays: gather, then build a campfire. */
function opening(game) {
  runGoal(game, { type: 'gather', kind: 'tree', count: 6 }, 60);
  runGoal(game, { type: 'gather', kind: 'rock', count: 4 }, 60);
  runGoal(game, { type: 'gather', kind: 'bush', count: 4 }, 60);
  runGoal(game, { type: 'gather', kind: 'grass', count: 2 }, 40);
  runGoal(game, { type: 'build', recipe: 'campfire', dx: 80, dy: 50 }, 10);
}

/** Push a wisp straight into the world (same shape the spawner makes). */
function forceWisp(game, dx, dy, kind = 'wisp') {
  const w = {
    x: game.player.x + dx,
    y: game.player.y + dy,
    radius: kind === 'howler' ? 21 : 15,
    health: kind === 'howler' ? 4 : 2,
    speed: 100,
    touchTimer: 0,
    phase: Math.random() * Math.PI * 2,
    kind,
    knockX: 0,
    knockY: 0,
  };
  game.wisps.list.push(w);
}

/**
 * Set `game` to the named scene and return the screen to draw over it.
 * Scenes: day (cover), night, build, rain. Any other name is the title.
 */
export function stageShot(name, seed) {
  const game = createGame(seed);
  if (name === 'day') {
    game.world.timeOfDay = 0.3;
    opening(game);
    // End mid-chop on a fresh tree, so gathering reads in the frame.
    const tree = nearestNodeOfKind(game.world, 'tree', game.player.x, game.player.y);
    if (tree) {
      runGoal(game, { type: 'moveTo', x: tree.x - 90, y: tree.y + 30 }, 20);
      clickAt(game, tree.x, tree.y, null);
      stepGame(game, { dx: 0, dy: 0 }, STEP, null);
    }
    return { game, screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    game.world.timeOfDay = 0.3;
    opening(game);
    runGoal(game, { type: 'gather', kind: 'tree', count: 9 }, 40);
    runGoal(game, { type: 'build', recipe: 'torch', dx: -90, dy: 60 }, 10);
    game.world.timeOfDay = 0.67;
    forceWisp(game, 260, -140);
    forceWisp(game, -300, 120);
    forceWisp(game, 180, 260, 'howler');
    forceWisp(game, -180, -280);
    runIdle(game, 4);
    return { game, screen: SCREEN_PLAY };
  }
  if (name === 'build') {
    game.world.timeOfDay = 0.3;
    opening(game);
    runGoal(game, { type: 'gather', kind: 'tree', count: 12 }, 50);
    runGoal(game, { type: 'build', recipe: 'torch', dx: -90, dy: 60 }, 10);
    runGoal(game, { type: 'build', recipe: 'wall', dx: 60, dy: -90 }, 10);
    runGoal(game, { type: 'build', recipe: 'wall', dx: 130, dy: -40 }, 10);
    game.world.timeOfDay = 0.58;
    runIdle(game, 1.5);
    return { game, screen: SCREEN_PLAY };
  }
  if (name === 'rain') {
    game.world.timeOfDay = 0.22;
    game.world.raining = true;
    runGoal(game, { type: 'gather', kind: 'bush', count: 6 }, 60);
    runGoal(game, { type: 'gather', kind: 'tree', count: 4 }, 40);
    const bush = nearestNodeOfKind(game.world, 'bush', game.player.x, game.player.y);
    if (bush) {
      runGoal(game, { type: 'moveTo', x: bush.x - 80, y: bush.y + 20 }, 20);
      clickAt(game, bush.x, bush.y, null);
    }
    return { game, screen: SCREEN_PLAY };
  }
  game.world.timeOfDay = 0.12;
  runIdle(game, 2);
  return { game, screen: SCREEN_TITLE };
}
