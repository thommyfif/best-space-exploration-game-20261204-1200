// NEBULA CARTOGRAPHER — random.js
// One seeded generator for the whole game. The world, the stars, the storm
// drift and the screenshot staging all draw from it, so the same seed
// always builds the same Veil. Nothing in the game uses Math.random for
// anything the player can see twice.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A small helper bag over one generator: ranges, picks, angles, gaussian-ish
// wobble for nebula clouds. Every call consumes the stream in order, so
// callers must not reorder draws between versions of the same seed.
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    range(min, max) {
      return min + next() * (max - min);
    },
    int(min, max) {
      return Math.floor(min + next() * (max - min + 1));
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    angle() {
      return next() * Math.PI * 2;
    },
    // Sum of two uniforms: a soft bell around 0.5, for cloud placement.
    soft() {
      return (next() + next()) / 2;
    },
  };
}
