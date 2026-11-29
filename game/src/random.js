// GRAVIFALL — deterministic noise. Worldgen is seeded and pure: the same seed
// paints the same island on every machine, which is what makes ?seed= stable.

// Small, fast PRNG: uniform floats in [0, 1).
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x, z, seed) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function valueNoise2(x, z, seed) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  // smoothstep weights keep the value noise from showing grid creases
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi, seed);
  const b = hash2(xi + 1, zi, seed);
  const c = hash2(xi, zi + 1, seed);
  const d = hash2(xi + 1, zi + 1, seed);
  const top = a + (b - a) * u;
  const bottom = c + (d - c) * u;
  return top + (bottom - top) * v;
}

export function fbm2(x, z, seed, oct = 4) {
  let total = 0;
  let freq = 1;
  let weight = 0;
  let amp = 1;
  for (let i = 0; i < oct; i++) {
    total += valueNoise2(x * freq, z * freq, seed + i * 7919) * amp;
    weight += amp;
    freq *= 2;
    amp *= 0.5;
  }
  return total / weight;
}

export function hash3(x, y, z, seed) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)
    + Math.imul(z | 0, 1442695041) + Math.imul(seed | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function valueNoise3(x, y, z, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const u = (x - xi) ** 2 * (3 - 2 * (x - xi));
  const v = (y - yi) ** 2 * (3 - 2 * (y - yi));
  const w = (z - zi) ** 2 * (3 - 2 * (z - zi));
  const lerp = (a, b, t) => a + (b - a) * t;
  const c000 = hash3(xi, yi, zi, seed);
  const c100 = hash3(xi + 1, yi, zi, seed);
  const c010 = hash3(xi, yi + 1, zi, seed);
  const c110 = hash3(xi + 1, yi + 1, zi, seed);
  const c001 = hash3(xi, yi, zi + 1, seed);
  const c101 = hash3(xi + 1, yi, zi + 1, seed);
  const c011 = hash3(xi, yi + 1, zi + 1, seed);
  const c111 = hash3(xi + 1, yi + 1, zi + 1, seed);
  const x00 = lerp(c000, c100, u);
  const x10 = lerp(c010, c110, u);
  const x01 = lerp(c001, c101, u);
  const x11 = lerp(c011, c111, u);
  return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w);
}

export function fbm3(x, y, z, seed, oct = 3) {
  let total = 0;
  let freq = 1;
  let weight = 0;
  let amp = 1;
  for (let i = 0; i < oct; i++) {
    total += valueNoise3(x * freq, y * freq, z * freq, seed + i * 7919) * amp;
    weight += amp;
    freq *= 2;
    amp *= 0.5;
  }
  return total / weight;
}

export function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Small numeric helpers used by worldgen and particles.
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function remap(v, inLo, inHi, outLo, outHi) {
  const t = (v - inLo) / (inHi - inLo);
  return outLo + (outHi - outLo) * t;
}

// Ridged 2D noise: sharp peaks, useful for mountain ridges / island rims.
export function ridge2(x, z, seed) {
  return 1 - Math.abs(valueNoise2(x, z, seed) * 2 - 1);
}
