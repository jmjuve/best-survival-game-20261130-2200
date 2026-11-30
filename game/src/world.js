// The vale itself: where the trees, rocks, berry bushes, ponds and flowers grow,
// what gathering does to them, and the campfires and shelters the player builds.

import { WORLD, GATHER, CRAFT } from './config.js';
import { randomInt, randomRange } from './rng.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';

const TREE_COLOURS = ['#2e6b34', '#357a3a', '#2a5f31', '#3d8a42'];
const ROCK_COLOURS = ['#8a8f96', '#7d828a', '#9aa0a8'];
const BUSH_COLOURS = ['#3f7d3a', '#4a8a40'];

/** Scatter one resource clear of the spawn clearing and clear of the ponds. */
function scatterResource(random, kind, ponds, taken) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const x = randomRange(random, 90, WORLD.width - 90);
    const y = randomRange(random, 90, WORLD.height - 90);
    if (Math.hypot(x - WORLD.width / 2, y - WORLD.height / 2) < 150) continue;
    if (ponds.some((pond) => Math.hypot(x - pond.x, y - pond.y) < pond.radius + 70)) continue;
    if (taken.some((spot) => Math.hypot(x - spot.x, y - spot.y) < 64)) continue;
    const spot = { x, y };
    taken.push(spot);
    return spot;
  }
  return null;
}

/** Build a fresh vale: ponds first, then every gatherable, then the flowers. */
export function createVale(random) {
  const ponds = [];
  for (let index = 0; index < WORLD.pondCount; index += 1) {
    ponds.push({
      x: randomRange(random, 300, WORLD.width - 300),
      y: randomRange(random, 300, WORLD.height - 300),
      radius: randomRange(random, 70, 120),
    });
  }
  const taken = [...ponds];
  const resources = [];
  for (let index = 0; index < WORLD.treeCount; index += 1) {
    const spot = scatterResource(random, KIND_TREE, ponds, taken);
    if (spot === null) continue;
    resources.push({
      kind: KIND_TREE, x: spot.x, y: spot.y, radius: 22,
      hitsLeft: GATHER.treeHits, maxHits: GATHER.treeHits,
      colour: TREE_COLOURS[index % TREE_COLOURS.length],
      swayPhase: random() * Math.PI * 2,
    });
  }
  for (let index = 0; index < WORLD.rockCount; index += 1) {
    const spot = scatterResource(random, KIND_ROCK, ponds, taken);
    if (spot === null) continue;
    resources.push({
      kind: KIND_ROCK, x: spot.x, y: spot.y, radius: 20,
      hitsLeft: GATHER.rockHits, maxHits: GATHER.rockHits,
      colour: ROCK_COLOURS[index % ROCK_COLOURS.length],
      swayPhase: 0,
    });
  }
  for (let index = 0; index < WORLD.bushCount; index += 1) {
    const spot = scatterResource(random, KIND_BUSH, ponds, taken);
    if (spot === null) continue;
    resources.push({
      kind: KIND_BUSH, x: spot.x, y: spot.y, radius: 20,
      hitsLeft: 1, maxHits: 1,
      berriesLeft: GATHER.berriesPerBush,
      colour: BUSH_COLOURS[index % BUSH_COLOURS.length],
      regrowIn: 0, swayPhase: random() * Math.PI * 2,
    });
  }
  const flowers = [];
  for (let index = 0; index < WORLD.flowerCount; index += 1) {
    flowers.push({
      x: randomRange(random, 40, WORLD.width - 40),
      y: randomRange(random, 40, WORLD.height - 40),
      colour: ['#e8a2b8', '#f2d16b', '#c9a7e8', '#f5f0e6'][index % 4],
      phase: random() * Math.PI * 2,
    });
  }
  return {
    ponds,
    resources,
    flowers,
    structures: [],
    time: 0,
    day: 1,
    cycleSeconds: 0,
    leaves: [],
    fireflies: [],
  };
}

/** The nearest living resource within reach of a point, or null. */
export function nearestResource(vale, x, y, range) {
  let best = null;
  let bestDistance = range;
  for (const resource of vale.resources) {
    if (resource.hitsLeft <= 0) continue;
    if (resource.kind === KIND_BUSH && resource.berriesLeft <= 0) continue;
    const distance = Math.hypot(resource.x - x, resource.y - y) - resource.radius;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = resource;
    }
  }
  return best;
}

/** Strike a resource once. Returns what the blow yields, or null when spent. */
export function strikeResource(vale, resource) {
  if (resource.kind === KIND_BUSH) {
    if (resource.berriesLeft <= 0) return null;
    resource.berriesLeft -= 1;
    if (resource.berriesLeft === 0) resource.regrowIn = GATHER.bushRegrowSeconds;
    return { kind: 'berry', amount: 1 };
  }
  resource.hitsLeft -= 1;
  if (resource.kind === KIND_TREE) return { kind: 'wood', amount: GATHER.woodPerHit };
  return { kind: 'stone', amount: GATHER.stonePerHit };
}

/** A resource is gone when its hits are spent (bushes regrow instead). */
export function resourceIsSpent(resource) {
  return resource.kind !== KIND_BUSH && resource.hitsLeft <= 0;
}

/** Raise a structure the player crafted, at the player's feet. */
export function raiseStructure(vale, kind, x, y) {
  const structure = { kind, x, y, builtAt: vale.time };
  if (kind === 'campfire') structure.flicker = Math.random() * Math.PI * 2;
  vale.structures.push(structure);
  return structure;
}

/** Campfires whose glow covers a point. */
export function campfiresNear(vale, x, y, radius) {
  return vale.structures.filter(
    (structure) => structure.kind === 'campfire' && Math.hypot(structure.x - x, structure.y - y) < radius,
  );
}

/** Shelters whose roof covers a point. */
export function sheltersNear(vale, x, y) {
  return vale.structures.filter(
    (structure) => structure.kind === 'shelter' && Math.hypot(structure.x - x, structure.y - y) < CRAFT.shelterRadius,
  );
}

/** Berry bushes slowly regrow after being picked bare. */
export function regrowBushes(vale, seconds) {
  for (const resource of vale.resources) {
    if (resource.kind !== KIND_BUSH || resource.berriesLeft > 0) continue;
    resource.regrowIn -= seconds;
    if (resource.regrowIn <= 0) {
      resource.berriesLeft = GATHER.berriesPerBush;
      resource.regrowIn = 0;
    }
  }
}

/** Drift leaves by day and fireflies by night, for the vale's mood. */
export function driftMotes(vale, seconds, isNight) {
  if (!isNight && vale.leaves.length < 26 && Math.random() < seconds * 6) {
    vale.leaves.push({
      x: Math.random() * WORLD.width, y: Math.random() * WORLD.height,
      vx: 12 + Math.random() * 18, vy: 6 + Math.random() * 10,
      life: 6 + Math.random() * 4, phase: Math.random() * Math.PI * 2,
    });
  }
  if (isNight && vale.fireflies.length < 30 && Math.random() < seconds * 8) {
    vale.fireflies.push({
      x: Math.random() * WORLD.width, y: Math.random() * WORLD.height,
      vx: (Math.random() - 0.5) * 22, vy: (Math.random() - 0.5) * 22,
      life: 5 + Math.random() * 5, phase: Math.random() * Math.PI * 2,
    });
  }
  const drift = (mote) => {
    mote.x += mote.vx * seconds;
    mote.y += mote.vy * seconds;
    mote.life -= seconds;
    return mote.life > 0;
  };
  vale.leaves = vale.leaves.filter(drift);
  vale.fireflies = vale.fireflies.filter(drift);
}

/** Count a resource kind still standing in the vale. */
export function countStanding(vale, kind) {
  return vale.resources.filter((resource) => resource.kind === kind && resource.hitsLeft > 0).length;
}

/** A random point on the vale's edge, where the wolves slip in. */
export function randomEdgePoint(random) {
  const side = randomInt(random, 0, 3);
  if (side === 0) return { x: 60, y: randomRange(random, 60, WORLD.height - 60) };
  if (side === 1) return { x: WORLD.width - 60, y: randomRange(random, 60, WORLD.height - 60) };
  if (side === 2) return { x: randomRange(random, 60, WORLD.width - 60), y: 60 };
  return { x: randomRange(random, 60, WORLD.width - 60), y: WORLD.height - 60 };
}
