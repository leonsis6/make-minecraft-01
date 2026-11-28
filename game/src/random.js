// GRAVIFALL — seeded PRNG helpers.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x, z, seed) {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function valueNoise2(x, z, seed) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi, seed);
  const b = hash2(xi + 1, zi, seed);
  const c = hash2(xi, zi + 1, seed);
  const d = hash2(xi + 1, zi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (d - c) * u * v;
}

export function fbm2(x, z, seed, oct = 4) {
  let a = 0, f = 1, w = 0, amp = 1;
  for (let i = 0; i < oct; i++) {
    a += valueNoise2(x * f, z * f, seed + i * 7919) * amp;
    w += amp;
    f *= 2;
    amp *= 0.5;
  }
  return a / w;
}

export function hash3(x, y, z, seed) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1442695041) + Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function valueNoise3(x, y, z, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const w = zf * zf * (3 - 2 * zf);
  const a000 = hash3(xi, yi, zi, seed);
  const a100 = hash3(xi + 1, yi, zi, seed);
  const a010 = hash3(xi, yi + 1, zi, seed);
  const a110 = hash3(xi + 1, yi + 1, zi, seed);
  const a001 = hash3(xi, yi, zi + 1, seed);
  const a101 = hash3(xi + 1, yi, zi + 1, seed);
  const a011 = hash3(xi, yi + 1, zi + 1, seed);
  const a111 = hash3(xi + 1, yi + 1, zi + 1, seed);
  const ax00 = a000 + (a100 - a000) * u;
  const ax10 = a010 + (a110 - a010) * u;
  const ax01 = a001 + (a101 - a001) * u;
  const ax11 = a011 + (a111 - a011) * u;
  const a0 = ax00 + (ax10 - ax00) * v;
  const a1 = ax01 + (ax11 - ax01) * v;
  return a0 + (a1 - a0) * w;
}

export function fbm3(x, y, z, seed, oct = 3) {
  let a = 0, f = 1, w = 0, amp = 1;
  for (let i = 0; i < oct; i++) {
    a += valueNoise3(x * f, y * f, z * f, seed + i * 7919) * amp;
    w += amp;
    f *= 2;
    amp *= 0.5;
  }
  return a / w;
}

export function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}