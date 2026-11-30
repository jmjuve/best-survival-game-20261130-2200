// Seeded randomness for Embervale: one small generator, so ?seed=N replays the
// same vale, the same resource layout and the same wolf arrivals every time.

/** A mulberry32 generator seeded from one 32-bit integer. */
export function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick an integer in [min, max] from a seeded generator. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** Pick a value in [min, max) from a seeded generator. */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one element of an array from a seeded generator. */
export function randomChoice(random, list) {
  return list[Math.floor(random() * list.length)];
}
