import { Vector3, Quaternion } from 'three';

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const saturate = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const invLerp = (a: number, b: number, x: number) => saturate((x - a) / (b - a));
export const smoothstep = (a: number, b: number, x: number) => {
  const t = saturate((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent exponential approach. */
export const damp = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt));
export const wrapAngle = (a: number) => {
  a = (a + Math.PI) % TAU;
  return a < 0 ? a + Math.PI : a - Math.PI;
};
export const moveTowards = (a: number, b: number, d: number) => (Math.abs(b - a) <= d ? b : a + Math.sign(b - a) * d);

/** Rotate v by quaternion q into out (no allocation). */
export function qrot(q: { x: number; y: number; z: number; w: number }, x: number, y: number, z: number, out: Vector3) {
  const tx = 2 * (q.y * z - q.z * y), ty = 2 * (q.z * x - q.x * z), tz = 2 * (q.x * y - q.y * x);
  out.x = x + q.w * tx + q.y * tz - q.z * ty;
  out.y = y + q.w * ty + q.z * tx - q.x * tz;
  out.z = z + q.w * tz + q.x * ty - q.y * tx;
  return out;
}
/** Rotate v by the inverse of q. */
export function qrotInv(q: { x: number; y: number; z: number; w: number }, x: number, y: number, z: number, out: Vector3) {
  const qx = -q.x, qy = -q.y, qz = -q.z;
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  out.x = x + q.w * tx + qy * tz - qz * ty;
  out.y = y + q.w * ty + qz * tx - qx * tz;
  out.z = z + q.w * tz + qx * ty - qy * tx;
  return out;
}
export const yawOf = (q: Quaternion | { x: number; y: number; z: number; w: number }) =>
  Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
export const quatFromYaw = (yaw: number, out = new Quaternion()) => out.set(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2));

/** Small deterministic PRNG (mulberry32). */
export class RNG {
  private s: number;
  constructor(seed: number) { this.s = seed >>> 0 || 1; }
  next() {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)); }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.next() * a.length)]; }
  chance(p: number) { return this.next() < p; }
}
export const hash2 = (x: number, y: number) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const hash3 = (x: number, y: number, z: number) => hash2(x * 31 + z * 57, y * 17 + z * 131);

/** Smooth 3D value noise in [-1,1]. */
export function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let fx = x - xi, fy = y - yi, fz = z - zi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const l = lerp;
  const a = l(l(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), fx), l(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), fx), fy);
  const b = l(l(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), fx), l(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), fx), fy);
  return l(a, b, fz) * 2 - 1;
}

/** Tileable value-noise fBm shared by the CPU (puddle grip) and the GPU (puddle shading). */
export const NOISE_SIZE = 256;
let noiseCache: Uint8Array | null = null;
export function sharedNoise(): Uint8Array {
  if (noiseCache) return noiseCache;
  const N = NOISE_SIZE, out = new Uint8Array(N * N * 4);
  for (let ch = 0; ch < 4; ch++) {
    const f = new Float32Array(N * N);
    let amp = 1;
    for (let o = 0, cells = 8 << (ch & 1); o < 5; o++, cells *= 2, amp *= 0.5) {
      const st = N / cells;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const gx = x / st, gy = y / st, x0 = Math.floor(gx), y0 = Math.floor(gy);
        let u = gx - x0, v = gy - y0; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const h = (i: number, j: number) => hash2((i % cells) + ch * 977 + o * 131, (j % cells) + ch * 313);
        f[y * N + x] += amp * lerp(lerp(h(x0, y0), h(x0 + 1, y0), u), lerp(h(x0, y0 + 1), h(x0 + 1, y0 + 1), u), v);
      }
    }
    let lo = 1e9, hi = -1e9;
    for (const v of f) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < f.length; i++) out[i * 4 + ch] = Math.round(((f[i] - lo) / (hi - lo)) * 255);
  }
  return (noiseCache = out);
}
export function sampleNoise(u: number, v: number, ch = 0) {
  const n = sharedNoise(), N = NOISE_SIZE;
  const x = u * N - 0.5, y = v * N - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const g = (i: number, j: number) => n[((((j % N) + N) % N) * N + (((i % N) + N) % N)) * 4 + ch] / 255;
  return lerp(lerp(g(x0, y0), g(x0 + 1, y0), fx), lerp(g(x0, y0 + 1), g(x0 + 1, y0 + 1), fx), fy);
}
