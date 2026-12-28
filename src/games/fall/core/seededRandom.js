// Bộ sinh số ngẫu nhiên xác định (Deterministic Seeded PRNG)
// Kết hợp FNV-1a 32-bit hash cho chuỗi (seed + mapId + config) và Mulberry32 PRNG

export function hashSeedString(input) {
  const str = String(input ?? 'tet2027_default');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createSeededRng(seed, mapId = '', configKey = '') {
  const combinedKey = `${String(seed)}|${String(mapId)}|${String(configKey)}`;
  let state = hashSeedString(combinedKey) || 1;

  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  next.range = (min, max) => min + next() * (max - min);
  next.int = (min, maxInclusive) => Math.floor(min + next() * (maxInclusive - min + 1));
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.chance = (probability) => next() < probability;

  return next;
}
