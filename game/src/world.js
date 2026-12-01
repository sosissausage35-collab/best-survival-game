// The world: seeded terrain, resource nodes, the day/night clock, weather,
// particles and floating text. No drawing here — render.js paints this state.
import {
  WORLD_WIDTH, WORLD_HEIGHT, DAY_LENGTH, DUSK_START, NIGHT_START, DAWN_START,
  NIGHT_LIGHT, NODE_DEFS, WIN_DAYS,
} from './config.js';
import { clamp, createRandom, distance, lerp } from './random.js';

const NODE_COUNTS = { tree: 46, rock: 26, bush: 24, grass: 40 };

/** A still pond the player cannot walk through, drawn as water. */
function makePond(random) {
  return {
    x: random.range(500, WORLD_WIDTH - 500),
    y: random.range(420, WORLD_HEIGHT - 420),
    rx: random.range(150, 210),
    ry: random.range(95, 130),
  };
}

function scatterNodes(random, pond) {
  const nodes = [];
  let id = 0;
  for (const [kind, count] of Object.entries(NODE_COUNTS)) {
    for (let i = 0; i < count; i += 1) {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 24; tries += 1) {
        x = random.range(70, WORLD_WIDTH - 70);
        y = random.range(70, WORLD_HEIGHT - 70);
        const inPond = Math.abs(x - pond.x) / (pond.rx + 50) < 1 && Math.abs(y - pond.y) / (pond.ry + 50) < 1;
        const crowded = nodes.some((n) => distance(n.x, n.y, x, y) < 62);
        if (!inPond && !crowded) break;
      }
      nodes.push({
        id: id++,
        kind,
        x,
        y,
        hits: NODE_DEFS[kind].hits,
        maxHits: NODE_DEFS[kind].hits,
        radius: NODE_DEFS[kind].radius,
        sway: random.range(0, Math.PI * 2),
        variant: random.int(0, 2),
      });
    }
  }
  return nodes;
}

function scatterDecor(random, pond) {
  const decor = [];
  for (let i = 0; i < 260; i += 1) {
    const x = random.range(30, WORLD_WIDTH - 30);
    const y = random.range(30, WORLD_HEIGHT - 30);
    if (Math.abs(x - pond.x) / pond.rx < 1 && Math.abs(y - pond.y) / pond.ry < 1) continue;
    decor.push({
      kind: random.pick(['tuft', 'tuft', 'flower', 'flower', 'pebble', 'mushroom']),
      x,
      y,
      phase: random.range(0, Math.PI * 2),
      size: random.range(0.7, 1.3),
    });
  }
  return decor;
}

export function createWorld(seed) {
  // A fresh generator for the world so the seed alone rebuilds it.
  const rng = createRandom(seed);
  const pond = makePond(rng);
  return {
    seed,
    pond,
    nodes: scatterNodes(rng, pond),
    decor: scatterDecor(rng, pond),
    structures: [], // { kind: 'campfire'|'torch'|'wall', x, y, flicker }
    particles: [], // { x, y, vx, vy, life, maxLife, size, color, gravity }
    texts: [], // { x, y, text, life, color }
    clouds: Array.from({ length: 7 }, () => ({
      x: rng.range(0, WORLD_WIDTH),
      y: rng.range(0, WORLD_HEIGHT),
      speed: rng.range(9, 20),
      size: rng.range(120, 260),
      shade: rng.range(0.05, 0.14),
    })),
    rain: [], // { x, y, speed }
    timeOfDay: 0.08, // mid-morning of day 1
    day: 1,
    raining: false,
    rainTimer: rng.range(40, 90),
    elapsed: 0,
    won: false,
    winShown: false,
  };
}

/** 0 = deep night, 1 = full day. Smooth through dusk and dawn. */
export function lightLevel(world) {
  const t = world.timeOfDay;
  if (t < DUSK_START) return 1;
  if (t < NIGHT_START) return lerp(1, NIGHT_LIGHT, (t - DUSK_START) / (NIGHT_START - DUSK_START));
  if (t < DAWN_START) return NIGHT_LIGHT;
  return lerp(NIGHT_LIGHT, 1, (t - DAWN_START) / (1 - DAWN_START));
}

export function isNight(world) {
  return world.timeOfDay >= NIGHT_START && world.timeOfDay < DAWN_START;
}

export function isDay(world) {
  return world.timeOfDay < DUSK_START || world.timeOfDay >= DAWN_START;
}

export function phaseName(world) {
  const t = world.timeOfDay;
  if (t < DUSK_START) return 'Day';
  if (t < NIGHT_START) return 'Dusk';
  if (t < DAWN_START) return 'Night';
  return 'Dawn';
}

/** Advance the clock, weather and particles. Returns 'night' once when night falls. */
export function stepWorld(world, dt) {
  world.elapsed += dt;
  const before = world.timeOfDay;
  world.timeOfDay += dt / DAY_LENGTH;
  let event = null;
  if (world.timeOfDay >= 1) {
    world.timeOfDay -= 1;
    world.day += 1;
    if (world.day > WIN_DAYS && !world.won) {
      world.won = true;
      event = 'won';
    }
  }
  if (before < NIGHT_START && world.timeOfDay >= NIGHT_START) event = 'night';

  // Weather: rain comes and goes in slow spells.
  world.rainTimer -= dt;
  if (world.rainTimer <= 0) {
    world.raining = !world.raining;
    world.rainTimer = world.raining ? 18 + Math.random() * 22 : 45 + Math.random() * 70;
  }
  if (world.raining) {
    for (let i = 0; i < 3; i += 1) {
      world.rain.push({
        x: Math.random() * WORLD_WIDTH,
        y: -10,
        speed: 520 + Math.random() * 160,
      });
    }
  }
  for (let i = world.rain.length - 1; i >= 0; i -= 1) {
    const drop = world.rain[i];
    drop.y += drop.speed * dt;
    drop.x -= drop.speed * 0.18 * dt;
    if (drop.y > WORLD_HEIGHT + 10) world.rain.splice(i, 1);
  }
  if (world.rain.length > 420) world.rain.splice(0, world.rain.length - 420);

  for (const cloud of world.clouds) {
    cloud.x += cloud.speed * dt;
    if (cloud.x - cloud.size > WORLD_WIDTH) {
      cloud.x = -cloud.size;
      cloud.y = Math.random() * WORLD_HEIGHT;
    }
  }

  // Particles and floating text fade out.
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.gravity ?? 0) * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.texts.length - 1; i >= 0; i -= 1) {
    const t = world.texts[i];
    t.life -= dt;
    t.y -= 26 * dt;
    if (t.life <= 0) world.texts.splice(i, 1);
  }
  return event;
}

export function burst(world, x, y, color, count, speed = 90) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 30,
      life: 0.5 + Math.random() * 0.4,
      maxLife: 0.9,
      size: 2 + Math.random() * 3,
      color,
      gravity: 160,
    });
  }
}

export function floatText(world, x, y, text, color = '#fff6d8') {
  world.texts.push({ x, y, text, life: 1.1, color });
}

/** The nearest living resource node to a point, within `maxDist`. */
export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const node of world.nodes) {
    const d = distance(x, y, node.x, node.y);
    if (d < bestDist + node.radius) {
      best = node;
      bestDist = d;
    }
  }
  return best;
}

/** Every light source in the world: campfires, torches and glowcaps glow. */
export function lightSources(world, player) {
  const sources = [{ x: player.x, y: player.y, radius: 85, warm: true }];
  for (const s of world.structures) {
    if (s.kind === 'campfire') sources.push({ x: s.x, y: s.y, radius: 180, warm: true });
    if (s.kind === 'torch') sources.push({ x: s.x, y: s.y, radius: 118, warm: true });
  }
  for (const node of world.nodes) {
    if (node.kind === 'glowcap') sources.push({ x: node.x, y: node.y, radius: 46, warm: false });
  }
  return sources;
}

/** Is a point inside any structure's light (the safe zone wisps avoid)? */
export function inSafeLight(world, x, y) {
  for (const s of world.structures) {
    if (s.kind === 'campfire' && distance(x, y, s.x, s.y) < 165) return true;
    if (s.kind === 'torch' && distance(x, y, s.x, s.y) < 105) return true;
  }
  return false;
}

/** Walls are solid circles for the player and for wisps. */
export function collideWalls(world, x, y, radius) {
  for (const s of world.structures) {
    if (s.kind !== 'wall') continue;
    const d = distance(x, y, s.x, s.y);
    const min = radius + 17;
    if (d < min && d > 0.001) {
      const push = (min - d) / d;
      x += (x - s.x) * push;
      y += (y - s.y) * push;
    }
  }
  return { x, y };
}

/** Keep a point inside the world and out of the pond. */
export function collideWorld(world, x, y, radius) {
  x = clamp(x, 30 + radius, WORLD_WIDTH - 30 - radius);
  y = clamp(y, 30 + radius, WORLD_HEIGHT - 30 - radius);
  const p = world.pond;
  const dx = (x - p.x) / (p.rx + radius);
  const dy = (y - p.y) / (p.ry + radius);
  const d = dx * dx + dy * dy;
  if (d < 1 && d > 0.0001) {
    const s = 1 / Math.sqrt(d);
    x = p.x + dx * s * (p.rx + radius);
    y = p.y + dy * s * (p.ry + radius);
  }
  return { x, y };
}
