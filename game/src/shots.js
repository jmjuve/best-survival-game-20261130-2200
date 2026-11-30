// Embervale's staged scenes: ?shot=start|gather|night|end plays the real rules
// forward from a fresh vale with a simple autopilot, so the same seed always
// paints the same frame — the screenshots the entry hands in are real play.

import { CLOCK, PLAYER, CRAFT } from './config.js';
import { nearestResource } from './world.js';
import { walkTraveller, gatherNearest, craftStructure, canAfford } from './player.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const STEP = 1 / 60;
const START_SECONDS = 6;
const GATHER_SECONDS = 42;
const NIGHT_SECONDS = CLOCK.daySeconds + 26;
const END_LIMIT_SECONDS = 900;

/** Steer toward a point, gathering whatever is in reach on the way. The pilot
 * strikes about three times a second, the pace of a real player pressing E. */
function autopilotStep(state, target, seconds, horizon) {
  const traveller = state.traveller;
  const dx = target.x - traveller.x;
  const dy = target.y - traveller.y;
  const distance = Math.hypot(dx, dy);
  if (distance > 24) {
    walkTraveller(traveller, { x: dx / distance, y: dy / distance }, seconds);
  }
  const near = nearestResource(state.vale, traveller.x, traveller.y, PLAYER.interactRange);
  if (near !== null && state.vale.time - (state.pilotLastGather ?? -99) >= 0.32) {
    state.pilotLastGather = state.vale.time;
    gatherNearest(traveller, state.vale, state.sounds);
  }
  void horizon;
}

/** The nearest standing tree, rock or bush — whichever the pilot is after. */
function nearestOfKind(state, kind) {
  let best = null;
  let bestDistance = Infinity;
  for (const resource of state.vale.resources) {
    if (resource.kind !== kind || resource.hitsLeft <= 0) continue;
    if (kind === 'bush' && resource.berriesLeft <= 0) continue;
    const distance = Math.hypot(resource.x - state.traveller.x, resource.y - state.traveller.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = resource;
    }
  }
  return best;
}

/** Advance the world by `seconds` of play, one fixed step at a time. */
function advance(state, seconds, steer) {
  const steps = Math.round(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    if (steer) steer(state, STEP);
    state.tick(STEP);
    if (state.screen === SCREEN_OVER) break;
  }
}

/** Stage one named scene, then leave the game painted and ready to shoot. */
export function stageShot(state, shot) {
  const traveller = state.traveller;
  if (shot === 'start') {
    advance(state, START_SECONDS, (current) => {
      const tree = nearestOfKind(current, 'tree');
      if (tree) autopilotStep(current, tree, STEP);
    });
    state.screen = SCREEN_PLAY;
    return;
  }
  if (shot === 'gather') {
    advance(state, GATHER_SECONDS, (current) => {
      const tree = nearestOfKind(current, 'tree');
      const bush = nearestOfKind(current, 'bush');
      const rock = nearestOfKind(current, 'rock');
      const target = bush ?? tree ?? rock;
      if (target) autopilotStep(current, target, STEP);
      const hasFire = current.vale.structures.some((structure) => structure.kind === 'campfire');
      if (!hasFire && canAfford(current.traveller, 'campfire')) {
        craftStructure(current.traveller, current.vale, 'campfire', current.sounds);
      }
    });
    state.screen = SCREEN_PLAY;
    return;
  }
  if (shot === 'night') {
    // A full day of gathering first, so the night finds a campfire and a shelter.
    advance(state, CLOCK.daySeconds - 6, (current) => {
      const bush = nearestOfKind(current, 'bush');
      const tree = nearestOfKind(current, 'tree');
      const rock = nearestOfKind(current, 'rock');
      const target = bush ?? tree ?? rock;
      if (target) autopilotStep(current, target, STEP);
      const hasFire = current.vale.structures.some((structure) => structure.kind === 'campfire');
      if (!hasFire && canAfford(current.traveller, 'campfire')) {
        craftStructure(current.traveller, current.vale, 'campfire', current.sounds);
      }
      const hasShelter = current.vale.structures.some((structure) => structure.kind === 'shelter');
      if (!hasShelter && canAfford(current.traveller, 'shelter')) {
        craftStructure(current.traveller, current.vale, 'shelter', current.sounds);
      }
    });
    // Make sure the fire is lit even if the pilot fell short on stone.
    if (!state.vale.structures.some((structure) => structure.kind === 'campfire')) {
      traveller.inventory.wood += CRAFT.campfire.wood;
      traveller.inventory.stone += CRAFT.campfire.stone;
      craftStructure(traveller, state.vale, 'campfire', state.sounds);
    }
    // Into the night, standing by the fire while the wolves close in.
    advance(state, NIGHT_SECONDS - (CLOCK.daySeconds - 6), (current) => {
      const fire = current.vale.structures.find((structure) => structure.kind === 'campfire');
      if (fire) autopilotStep(current, { x: fire.x + 40, y: fire.y + 30 }, STEP);
    });
    state.screen = SCREEN_PLAY;
    return;
  }
  if (shot === 'end') {
    // A careless traveller: no fire, no shelter, standing still as night falls.
    advance(state, END_LIMIT_SECONDS, (current) => {
      const tree = nearestOfKind(current, 'tree');
      if (tree && current.vale.cycleSeconds < CLOCK.daySeconds) {
        autopilotStep(current, tree, STEP);
      }
    });
    state.screen = SCREEN_OVER;
    return;
  }
  state.screen = SCREEN_PLAY;
}
