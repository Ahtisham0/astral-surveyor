// Seeded random numbers (mulberry32) so a screenshot seed always builds the same sector.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a value in [min, max) from a seeded rng. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one item from an array with a seeded rng. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** A stable id for a seeded value, e.g. "VX-1042". */
export function surveyCode(rng, prefix) {
  return `${prefix}-${1000 + Math.floor(rng() * 9000)}`;
}
