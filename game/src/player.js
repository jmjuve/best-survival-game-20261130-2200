// The traveller: where they stand, what they carry, how hunger and health move,
// and every action they can take — gather, swing the hatchet, eat, and craft.

import { PLAYER, CRAFT, FOOD, WORLD } from './config.js';
import { nearestResource, strikeResource, resourceIsSpent, raiseStructure, campfiresNear, sheltersNear } from './world.js';

/** A fresh traveller at the middle of the vale, pockets empty. */
export function createTraveller() {
  return {
    x: WORLD.width / 2,
    y: WORLD.height / 2,
    facing: 1,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    inventory: { wood: 0, stone: 0, berry: 0, meat: 0 },
    nightsSurvived: 0,
    swingTimer: 0,
    swingCooldown: 0,
    hurtFlash: 0,
    steps: 0,
    gathered: 0,
    crafted: 0,
    wolvesBeaten: 0,
    lastGatheredAt: -99,
    lastGatheredKind: null,
  };
}

/** Clamp the traveller inside the vale. */
function clampToVale(traveller) {
  traveller.x = Math.max(PLAYER.radius + 8, Math.min(WORLD.width - PLAYER.radius - 8, traveller.x));
  traveller.y = Math.max(PLAYER.radius + 8, Math.min(WORLD.height - PLAYER.radius - 8, traveller.y));
}

/** Walk in the held direction, at the vale's walking speed. */
export function walkTraveller(traveller, direction, seconds) {
  if (direction.x === 0 && direction.y === 0) return;
  traveller.x += direction.x * PLAYER.speed * seconds;
  traveller.y += direction.y * PLAYER.speed * seconds;
  if (direction.x !== 0) traveller.facing = direction.x > 0 ? 1 : -1;
  traveller.steps += 1;
  clampToVale(traveller);
}

/** Strike the nearest resource in reach and pocket what it yields. */
export function gatherNearest(traveller, vale, sounds) {
  const resource = nearestResource(vale, traveller.x, traveller.y, PLAYER.interactRange);
  if (resource === null) return { ok: false, reason: 'nothing in reach' };
  const yield_ = strikeResource(vale, resource);
  if (yield_ === null) return { ok: false, reason: 'spent' };
  traveller.inventory[yield_.kind] += yield_.amount;
  traveller.gathered += yield_.amount;
  traveller.lastGatheredAt = vale.time;
  traveller.lastGatheredKind = yield_.kind;
  if (yield_.kind === 'wood') sounds.chop();
  else if (yield_.kind === 'stone') sounds.mine();
  else sounds.pick();
  return { ok: true, yield: yield_, spent: resourceIsSpent(resource) };
}

/** Swing the hatchet: returns true while the blade is out. */
export function swingHatchet(traveller, sounds) {
  if (traveller.swingCooldown > 0) return false;
  traveller.swingTimer = PLAYER.swingArcSeconds;
  traveller.swingCooldown = PLAYER.swingCooldownSeconds;
  sounds.swing();
  return true;
}

/** Eat the best food in the pack: berries first, then meat. */
export function eatFood(traveller, sounds) {
  if (traveller.inventory.berry > 0) {
    traveller.inventory.berry -= 1;
    traveller.hunger = Math.min(PLAYER.maxHunger, traveller.hunger + FOOD.berryHunger);
    traveller.health = Math.min(PLAYER.maxHealth, traveller.health + FOOD.berryHealth);
    sounds.eat();
    return { ok: true, food: 'berry' };
  }
  if (traveller.inventory.meat > 0) {
    traveller.inventory.meat -= 1;
    traveller.hunger = Math.min(PLAYER.maxHunger, traveller.hunger + FOOD.meatHunger);
    traveller.health = Math.min(PLAYER.maxHealth, traveller.health + FOOD.meatHealth);
    sounds.eat();
    return { ok: true, food: 'meat' };
  }
  sounds.denied();
  return { ok: false, reason: 'no food' };
}

/** What a campfire or a shelter costs, and whether the pack covers it. */
export function craftCost(kind) {
  return kind === 'campfire' ? CRAFT.campfire : CRAFT.shelter;
}

export function canAfford(traveller, kind) {
  const cost = craftCost(kind);
  return traveller.inventory.wood >= cost.wood && traveller.inventory.stone >= cost.stone;
}

/** Build a campfire or a shelter at the traveller's feet, paying its cost. */
export function craftStructure(traveller, vale, kind, sounds) {
  if (!canAfford(traveller, kind)) {
    sounds.denied();
    return { ok: false, reason: 'not enough wood and stone' };
  }
  const cost = craftCost(kind);
  traveller.inventory.wood -= cost.wood;
  traveller.inventory.stone -= cost.stone;
  const structure = raiseStructure(vale, kind, traveller.x + traveller.facing * 34, traveller.y + 10);
  traveller.crafted += 1;
  sounds.craft();
  return { ok: true, structure };
}

/** Hunger drains, starvation bites, and a full belly slowly mends the body. */
export function tickBody(traveller, vale, isNight, seconds) {
  traveller.hunger = Math.max(0, traveller.hunger - PLAYER.hungerDrainPerSecond * seconds);
  if (traveller.hunger <= 0) {
    traveller.health -= PLAYER.starveDamagePerSecond * seconds;
  } else if (traveller.hunger > PLAYER.wellFedAbove) {
    traveller.health = Math.min(PLAYER.maxHealth, traveller.health + PLAYER.wellFedHealPerSecond * seconds);
  }
  const nearFire = campfiresNear(vale, traveller.x, traveller.y, CRAFT.campfireLightRadius * 0.7).length > 0;
  if (nearFire && isNight) {
    traveller.health = Math.min(PLAYER.maxHealth, traveller.health + CRAFT.campfireHealPerSecond * seconds);
  }
  const underShelter = sheltersNear(vale, traveller.x, traveller.y).length > 0;
  if (underShelter) {
    traveller.health = Math.min(PLAYER.maxHealth, traveller.health + CRAFT.shelterHealPerSecond * seconds);
  }
  traveller.swingTimer = Math.max(0, traveller.swingTimer - seconds);
  traveller.swingCooldown = Math.max(0, traveller.swingCooldown - seconds);
  traveller.hurtFlash = Math.max(0, traveller.hurtFlash - seconds);
}

/** A wolf's bite lands on the traveller. */
export function hurtTraveller(traveller, damage, sounds) {
  traveller.health -= damage;
  traveller.hurtFlash = 0.35;
  sounds.hurt();
}

/** The traveller is alive while health remains. */
export function travellerIsAlive(traveller) {
  return traveller.health > 0;
}

/** Total items carried, for the HUD's pack weight line. */
export function packTotal(traveller) {
  const pack = traveller.inventory;
  return pack.wood + pack.stone + pack.berry + pack.meat;
}
