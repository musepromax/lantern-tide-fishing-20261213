// Seeded RNG: the whole day (weather, bites, species, weights) is a pure
// function of the seed, so ?seed=7 always fishes the same day.
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeRng(seedText) {
  let a = hashSeed(String(seedText)) || 1;
  const next = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + next() * (hi - lo),
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    // Weighted pick over [{w, ...}] entries.
    weighted(items) {
      let total = 0;
      for (const it of items) total += it.w;
      let roll = next() * total;
      for (const it of items) { roll -= it.w; if (roll <= 0) return it; }
      return items[items.length - 1];
    },
  };
}
