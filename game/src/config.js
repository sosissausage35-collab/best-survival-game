// Emberlight Hollow — tuning constants. One place for every number the
// other modules share, so balance changes never mean hunting through code.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1800;

// One full day: 150 s. Day 0.00-0.55, dusk 0.55-0.65, night 0.65-0.92, dawn 0.92-1.00.
export const DAY_LENGTH = 150;
export const DUSK_START = 0.55;
export const NIGHT_START = 0.65;
export const DAWN_START = 0.92;
export const NIGHT_LIGHT = 0.14;
export const WIN_DAYS = 3;

export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 14;
export const PLAYER_MAX_HEALTH = 100;
export const PLAYER_MAX_HUNGER = 100;
export const HUNGER_DRAIN = 0.42; // per second
export const STARVE_DAMAGE = 3; // hp per second while hunger is 0
export const HEALTH_REGEN = 2; // hp per second while well fed
export const REGEN_HUNGER_FLOOR = 50;

export const WORK_RANGE = 150; // how far the player can reach to chop / mine / pick
export const SWING_RANGE = 110; // how far a lantern swing reaches
export const SWING_COOLDOWN = 0.45;
export const WORK_COOLDOWN = 0.32; // seconds between chops on a resource

// Resource nodes: hits to deplete, and what each hit drops.
export const NODE_DEFS = {
  tree: { hits: 3, drop: 'wood', perHit: 1, radius: 22 },
  rock: { hits: 2, drop: 'stone', perHit: 1, radius: 20 },
  bush: { hits: 1, drop: 'berries', perHit: 2, radius: 16 },
  grass: { hits: 1, drop: 'fiber', perHit: 1, radius: 12 },
  glowcap: { hits: 1, drop: 'glowcap', perHit: 1, radius: 12 },
};

export const FOOD = {
  berries: { hunger: 18, health: 0 },
  glowcap: { hunger: 12, health: 6 },
};

// Structures the player can build. `place` kinds need a click on the ground;
// `instant` kinds apply at once.
export const RECIPES = {
  campfire: { key: '1', name: 'Campfire', cost: { wood: 4, stone: 2 }, place: true, light: 175, score: 5 },
  torch: { key: '2', name: 'Torch', cost: { wood: 2, fiber: 1 }, place: true, light: 115, score: 5 },
  wall: { key: '3', name: 'Palisade', cost: { wood: 3 }, place: true, light: 0, score: 5 },
  stew: { key: '4', name: 'Berry Stew', cost: { berries: 3 }, place: false, hunger: 45, health: 12, score: 3 },
};
export const RECIPE_ORDER = ['campfire', 'torch', 'wall', 'stew'];

export const WISP_BASE_COUNT = 2;
export const WISP_PER_DAY = 1;
export const WISP_MAX_COUNT = 9;
export const WISP_SPEED = 96;
export const WISP_SPEED_PER_DAY = 4;
export const WISP_HEALTH = 2;
export const WISP_DAMAGE = 10;
export const WISP_TOUCH_COOLDOWN = 1.0;
export const WISP_RADIUS = 15;
export const WISP_SPAWN_DISTANCE = 620;

export const SCORE_GATHER = 1;
export const SCORE_WISP = 10;
export const SCORE_NIGHT = 25;

export const ITEM_NAMES = {
  wood: 'Wood',
  stone: 'Stone',
  berries: 'Berries',
  fiber: 'Fiber',
  glowcap: 'Glowcap',
};

export const ITEM_COLORS = {
  wood: '#b07a3e',
  stone: '#9aa3ad',
  berries: '#e14b6a',
  fiber: '#a8c66c',
  glowcap: '#7fe3ff',
};
