// The wolves of Embervale: they slip in from the dark at night, hunt the
// traveller, shy away from campfire glow, and melt away again at dawn.

import { WOLF, PLAYER, CRAFT } from './config.js';
import { randomEdgePoint, campfiresNear } from './world.js';
import { hurtTraveller } from './player.js';

/** A fresh wolf, slipping in from the vale's edge. */
function spawnWolf(random, x, y) {
  return {
    x, y,
    health: WOLF.health,
    attackCooldown: 0,
    growled: false,
    phase: random() * Math.PI * 2,
    howlTimer: 1 + random() * 3,
  };
}

/** Let wolves in at night, up to the night's pack size. */
export function spawnWolvesAtNight(pack, random, seconds, day, isNight) {
  if (!isNight) return;
  const maxPack = Math.min(WOLF.maxAtOnce, 2 + day);
  if (pack.length >= maxPack) return;
  pack.spawnTimer = (pack.spawnTimer ?? 0) - seconds;
  if (pack.spawnTimer > 0) return;
  pack.spawnTimer = WOLF.nightSpawnIntervalSeconds;
  const edge = randomEdgePoint(random);
  pack.push(spawnWolf(random, edge.x, edge.y));
}

/** One wolf's step: chase the traveller, keep out of the firelight, bite close up. */
export function stepWolf(wolf, traveller, vale, seconds, sounds) {
  const distanceToTraveller = Math.hypot(traveller.x - wolf.x, traveller.y - wolf.y);
  const nearFire = campfiresNear(vale, wolf.x, wolf.y, CRAFT.campfireRepelRadius).length > 0;
  // A wolf will not step into a campfire's glow: it circles just outside it.
  let targetX = traveller.x;
  let targetY = traveller.y;
  if (nearFire) {
    const fire = campfiresNear(vale, wolf.x, wolf.y, CRAFT.campfireRepelRadius)[0];
    const awayX = wolf.x - fire.x;
    const awayY = wolf.y - fire.y;
    const awayLength = Math.hypot(awayX, awayY) || 1;
    targetX = wolf.x + (awayX / awayLength) * 120;
    targetY = wolf.y + (awayY / awayLength) * 120;
  }
  const dx = targetX - wolf.x;
  const dy = targetY - wolf.y;
  const distance = Math.hypot(dx, dy);
  if (distance > 1) {
    const speed = nearFire ? WOLF.speed * 0.75 : WOLF.speed;
    wolf.x += (dx / distance) * speed * seconds;
    wolf.y += (dy / distance) * speed * seconds;
  }
  wolf.attackCooldown = Math.max(0, wolf.attackCooldown - seconds);
  wolf.howlTimer -= seconds;
  if (!wolf.growled && distanceToTraveller < 260) {
    wolf.growled = true;
    sounds.growl();
  } else if (wolf.howlTimer <= 0) {
    wolf.howlTimer = 6 + Math.random() * 6;
    if (distanceToTraveller < 420) sounds.growl();
  }
  if (distanceToTraveller < WOLF.radius + PLAYER.radius + 4 && wolf.attackCooldown <= 0) {
    wolf.attackCooldown = WOLF.attackCooldownSeconds;
    hurtTraveller(traveller, WOLF.damage, sounds);
  }
}

/** The hatchet's arc: wolves inside it take a hit and are knocked back. */
export function swingHitsWolves(traveller, pack, sounds) {
  let hits = 0;
  for (let index = pack.length - 1; index >= 0; index -= 1) {
    const wolf = pack[index];
    const distance = Math.hypot(wolf.x - traveller.x, wolf.y - traveller.y);
    const inFront = (wolf.x - traveller.x) * traveller.facing >= -10;
    if (distance < PLAYER.swingRange + WOLF.radius && inFront) {
      wolf.health -= 1;
      const knockX = (wolf.x - traveller.x) / (distance || 1);
      const knockY = (wolf.y - traveller.y) / (distance || 1);
      wolf.x += knockX * 26;
      wolf.y += knockY * 26;
      hits += 1;
      if (wolf.health <= 0) {
        pack.splice(index, 1);
        traveller.inventory.meat += 2;
        traveller.wolvesBeaten += 1;
        sounds.wolfDie();
      }
    }
  }
  return hits;
}

/** At dawn the pack melts back into the trees. */
export function clearWolvesAtDawn(pack) {
  pack.length = 0;
  pack.spawnTimer = 0;
}
