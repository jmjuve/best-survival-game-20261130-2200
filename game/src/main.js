// Embervale's boot and one loop: input is read every frame, the world advances
// in fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and game over.
//
// ?seed=N fixes the vale. ?shot=start|gather|night|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { CLOCK, SCORE } from './config.js';
import { createSeededRandom } from './rng.js';
import { createVale, regrowBushes, driftMotes } from './world.js';
import { createTraveller, walkTraveller, gatherNearest, swingHatchet, eatFood, craftStructure, canAfford, tickBody, travellerIsAlive } from './player.js';
import { spawnWolvesAtNight, stepWolf, swingHitsWolves, clearWolvesAtDawn } from './wolves.js';
import { createSoundBank } from './audio.js';
import { createRenderer, daylightFactor, isNightTime, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './render.js';
import { createInput, ACTION_GATHER, ACTION_SWING, ACTION_EAT, ACTION_CAMPFIRE, ACTION_SHELTER, ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART } from './input.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;
const STEP = 1 / 60;
const CYCLE_SECONDS = CLOCK.daySeconds + CLOCK.nightSeconds;
const TOAST_SECONDS = 2.6;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createSeededRandom(seed);
const sounds = createSoundBank();
const renderer = createRenderer(canvas);
const input = createInput(canvas);

const state = {
  vale: createVale(random),
  traveller: createTraveller(),
  wolves: [],
  sounds,
  screen: SCREEN_TITLE,
  toast: null,
  toastUntil: 0,
  bestNights: readBest(),
  /** Advance the world one fixed step, with no input read. */
  tick(seconds) {
    const vale = this.vale;
    const traveller = this.traveller;
    const wasNight = isNightTime(vale.cycleSeconds);
    vale.time += seconds;
    vale.cycleSeconds += seconds;
    if (vale.cycleSeconds >= CYCLE_SECONDS) {
      vale.cycleSeconds -= CYCLE_SECONDS;
      vale.day += 1;
      traveller.nightsSurvived += 1;
      clearWolvesAtDawn(this.wolves);
      sounds.dawnChime();
      showToast(this, `Dawn of day ${vale.day} — you survived the night!`);
    } else if (!wasNight && isNightTime(vale.cycleSeconds)) {
      sounds.duskChime();
      showToast(this, 'Night falls — the wolves are coming. Stay by the fire!');
    }
    tickBody(traveller, vale, isNightTime(vale.cycleSeconds), seconds);
    regrowBushes(vale, seconds);
    driftMotes(vale, seconds, isNightTime(vale.cycleSeconds));
    spawnWolvesAtNight(this.wolves, random, seconds, vale.day, isNightTime(vale.cycleSeconds));
    for (const wolf of [...this.wolves]) stepWolf(wolf, traveller, vale, seconds, sounds);
    if (!travellerIsAlive(traveller) && this.screen !== SCREEN_OVER) {
      this.screen = SCREEN_OVER;
      sounds.gameOver();
      saveBest(Math.max(this.bestNights, traveller.nightsSurvived));
    }
  },
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(SCORE.bestKey) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(SCORE.bestKey, String(value));
  } catch {
    // Storage can be off: the best then lasts this visit only.
  }
}

/** Show a short message above the world. */
export function showToast(gameState, text) {
  gameState.toast = text;
  gameState.toastUntil = gameState.vale.time + TOAST_SECONDS;
}

/** Read this frame's input and act on it for the current screen. */
function handleInput(seconds) {
  const traveller = state.traveller;
  if (input.wasPressed(ACTION_CONFIRM) || input.mouse.clicked) sounds.unlock();
  if (state.screen === SCREEN_TITLE) {
    if (input.wasPressed(ACTION_CONFIRM) || input.mouse.clicked) {
      state.screen = SCREEN_PLAY;
      sounds.unlock();
      showToast(state, 'Gather wood, stone and berries before dark!');
    }
    return;
  }
  if (state.screen === SCREEN_OVER) {
    if (input.wasPressed(ACTION_RESTART) || input.wasPressed(ACTION_CONFIRM)) restartGame();
    return;
  }
  if (input.wasPressed(ACTION_PAUSE)) {
    state.screen = state.screen === SCREEN_PAUSED ? SCREEN_PLAY : SCREEN_PAUSED;
    return;
  }
  if (state.screen !== SCREEN_PLAY) return;
  const direction = input.moveDirection();
  if (direction.x !== 0 || direction.y !== 0) {
    walkTraveller(traveller, direction, seconds);
  }
  if (input.wasPressed(ACTION_GATHER)) {
    const result = gatherNearest(traveller, state.vale, sounds);
    if (result.ok) {
      showToast(state, `Gathered ${result.yield.amount} ${result.yield.kind}${result.yield.amount > 1 ? 's' : ''}`);
    } else if (result.reason === 'nothing in reach') {
      showToast(state, 'Nothing to gather here — walk up to a tree, rock or bush');
    }
  }
  if (input.wasPressed(ACTION_SWING)) {
    if (swingHatchet(traveller, sounds)) swingHitsWolves(traveller, state.wolves, sounds);
  }
  if (input.wasPressed(ACTION_EAT)) {
    const result = eatFood(traveller, sounds);
    if (result.ok) showToast(state, `Ate a ${result.food} — hunger restored`);
    else showToast(state, 'No food in your pack — pick berries from the bushes');
  }
  if (input.wasPressed(ACTION_CAMPFIRE)) {
    const result = craftStructure(traveller, state.vale, 'campfire', sounds);
    if (result.ok) showToast(state, 'Campfire raised — its light keeps the wolves back');
    else showToast(state, 'A campfire needs 5 wood and 3 stone');
  }
  if (input.wasPressed(ACTION_SHELTER)) {
    const result = craftStructure(traveller, state.vale, 'shelter', sounds);
    if (result.ok) showToast(state, 'Shelter raised — rest beneath it to heal');
    else showToast(state, 'A shelter needs 8 wood and 4 stone');
  }
  void canAfford;
}

/** Start a fresh vale with the same seed, keeping the best-nights record. */
function restartGame() {
  const fresh = createVale(createSeededRandom(seed));
  state.vale = fresh;
  state.traveller = createTraveller();
  state.wolves = [];
  state.screen = SCREEN_PLAY;
  state.toast = null;
  state.bestNights = readBest();
  showToast(state, 'A new dawn in Embervale — gather before dark!');
}

/** One frame: read input, step the world, paint it, update the status line. */
function frame(now) {
  const seconds = Math.min(MAX_FRAME, (now - frame.last) / 1000 || 0);
  frame.last = now;
  handleInput(seconds);
  if (state.screen === SCREEN_PLAY) {
    let remaining = seconds;
    while (remaining > 0) {
      const step = Math.min(STEP, remaining);
      state.tick(step);
      remaining -= step;
      if (state.screen !== SCREEN_PLAY) break;
    }
  }
  renderer.draw(state, state.screen);
  const daylight = daylightFactor(state.vale.cycleSeconds);
  status.textContent = `Embervale, day ${state.vale.day}, ${daylight > 0.45 ? 'day' : 'night'}: `
    + `health ${Math.ceil(state.traveller.health)}, hunger ${Math.ceil(state.traveller.hunger)}, `
    + `wood ${state.traveller.inventory.wood}, stone ${state.traveller.inventory.stone}, `
    + `berries ${state.traveller.inventory.berry}, wolves ${state.wolves.length}.`;
  input.endFrame();
  window.requestAnimationFrame(frame);
}
frame.last = 0;

// The playtest harness and the screenshot script read the live game here.
window.__embervale = { state, seed, shot };

if (shot !== null) {
  stageShot(state, shot);
  renderer.draw(state, state.screen);
  renderer.draw(state, state.screen);
  window.__shotReady = true;
} else {
  window.requestAnimationFrame(frame);
}
