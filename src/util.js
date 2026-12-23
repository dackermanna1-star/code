// Small math / noise helpers shared by simulation and world generation.
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const TAU = Math.PI * 2;
export const mod = (a, n) => ((a % n) + n) % n;

let SEED = 1337;
export const setSeed = s => { SEED = s | 0; };

export function hash2(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + SEED, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  h = Math.imul(h, 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
export function rng(seed) {
  let a = seed | 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// gradient noise, about [-1, 1]
const G = new Float32Array(512); const P = new Uint8Array(1024);
{
  const r = rng(99); const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 1024; i++) P[i] = p[i & 255];
  for (let i = 0; i < 256; i++) { const a = r() * TAU; G[i * 2] = Math.cos(a); G[i * 2 + 1] = Math.sin(a); }
}
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = P[P[X] + Y] * 2, b = P[P[X + 1] + Y] * 2, c = P[P[X] + Y + 1] * 2, d = P[P[X + 1] + Y + 1] * 2;
  const n0 = G[a] * fx + G[a + 1] * fy, n1 = G[b] * (fx - 1) + G[b + 1] * fy;
  const n2 = G[c] * fx + G[c + 1] * (fy - 1), n3 = G[d] * (fx - 1) + G[d + 1] * (fy - 1);
  const p = n0 + (n1 - n0) * u; return (p + (n2 + (n3 - n2) * u - p) * v) * 1.5;
}
export const noise1 = (x, s = 0) => noise2(x, s * 17.31 + .5);
