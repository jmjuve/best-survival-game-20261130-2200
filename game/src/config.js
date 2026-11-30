// Embervale tuning: every number that shapes the survival rhythm lives here,
// so the day/night cycle, hunger drain and wolf pressure can be tuned in one place.
export const WORLD = {
  width: 2200,
  height: 1500,
  treeCount: 46,
  rockCount: 26,
  bushCount: 18,
  flowerCount: 90,
  pondCount: 3,
};

export const VIEW = { width: 1280, height: 720 };

export const CLOCK = {
  daySeconds: 75,
  nightSeconds: 45,
  // Fraction of the cycle that is daylight; dawn and dusk blend across the edges.
  dawnSeconds: 8,
  duskSeconds: 8,
};

export const PLAYER = {
  radius: 16,
  speed: 175,
  maxHealth: 100,
  maxHunger: 100,
  // Hunger drains this fast while awake; a berry is worth about a minute of it.
  hungerDrainPerSecond: 0.45,
  starveDamagePerSecond: 2,
  wellFedHealPerSecond: 0.8,
  wellFedAbove: 60,
  interactRange: 78,
  swingRange: 66,
  swingArcSeconds: 0.32,
  swingCooldownSeconds: 0.45,
};

export const GATHER = {
  treeHits: 3,
  woodPerHit: 1,
  rockHits: 3,
  stonePerHit: 1,
  berriesPerBush: 3,
  bushRegrowSeconds: 50,
  meatPerWolf: 2,
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3 },
  shelter: { wood: 8, stone: 4 },
  campfireLightRadius: 270,
  campfireRepelRadius: 235,
  campfireHealPerSecond: 1.2,
  shelterRadius: 95,
  shelterHealPerSecond: 1.6,
};

export const FOOD = {
  berryHunger: 28,
  berryHealth: 4,
  meatHunger: 42,
  meatHealth: 6,
};

export const WOLF = {
  radius: 15,
  speed: 148,
  health: 3,
  damage: 9,
  attackCooldownSeconds: 0.9,
  // Wolves are bold at night but will not step into a campfire's glow.
  nightSpawnIntervalSeconds: 9,
  maxAtOnce: 6,
};

export const SCORE = {
  bestKey: 'embervale-best-nights',
};
