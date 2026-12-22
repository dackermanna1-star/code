// Small maths kit shared by every system.
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);
export const approach = (a, b, d) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));
export const wrapAngle = (a) => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
export const dampAngle = (a, b, rate, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-rate * dt));
export const approachAngle = (a, b, d) => { const w = wrapAngle(b - a); return a + clamp(w, -d, d); };
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];
export const chance = (p) => Math.random() < p;
export const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) / 1.0; }; // sd ~0.71
export const easeOut = (t, p = 3) => 1 - Math.pow(1 - clamp(t), p);
export const easeInOut = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

// deterministic generator for levels (mulberry32)
export function rng(seed) {
  let s = seed >>> 0;
  const f = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.int = (a, b) => a + Math.floor(f() * (b - a + 1));
  f.range = (a, b) => a + f() * (b - a);
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.chance = (p) => f() < p;
  f.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  return f;
}
export const hash1 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// smooth 1D noise in -1..1, for sway, flicker and hand-held camera motion
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * f * (f * (f * 6 - 15) + 10);
  return lerp(hash1(i + seed * 57.3), hash1(i + 1 + seed * 57.3), u) * 2 - 1;
}
export const fbm1 = (x, seed = 0) => noise1(x, seed) * 0.6 + noise1(x * 2.13, seed + 7) * 0.28 + noise1(x * 4.41, seed + 13) * 0.12;

// damped springs, integrated in small sub-steps: stable for stiff springs and long frames
export class Spring {
  constructor(k = 120, c = 14, x = 0) { this.k = k; this.c = c; this.x = x; this.v = 0; }
  step(dt, target = 0) {
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += (-this.k * (this.x - target) - this.c * this.v) * h; this.x += this.v * h; }
    return this.x;
  }
  kick(v) { this.v += v; }
  reset(x = 0) { this.x = x; this.v = 0; }
}
export class Spring3 {
  constructor(k = 120, c = 14) { this.k = k; this.c = c; this.x = 0; this.y = 0; this.z = 0; this.vx = 0; this.vy = 0; this.vz = 0; }
  step(dt, tx = 0, ty = 0, tz = 0) {
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, k = this.k, c = this.c;
    for (let i = 0; i < n; i++) {
      this.vx += (-k * (this.x - tx) - c * this.vx) * h; this.x += this.vx * h;
      this.vy += (-k * (this.y - ty) - c * this.vy) * h; this.y += this.vy * h;
      this.vz += (-k * (this.z - tz) - c * this.vz) * h; this.z += this.vz * h;
    }
    return this;
  }
  kick(x, y, z) { this.vx += x; this.vy += y; this.vz += z; }
  reset() { this.x = this.y = this.z = this.vx = this.vy = this.vz = 0; }
}
export const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

// ray against an axis-aligned box; returns entry distance or -1; fills n with the face normal
export function rayBox(ox, oy, oz, dx, dy, dz, b, max, n) {
  let t0 = 0, t1 = max, ax = -1, sg = 0;
  for (let i = 0; i < 3; i++) {
    const o = i === 0 ? ox : i === 1 ? oy : oz, d = i === 0 ? dx : i === 1 ? dy : dz;
    const lo = b[i], hi = b[i + 3];
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return -1; continue; }
    let a = (lo - o) / d, c = (hi - o) / d, s = -1;
    if (a > c) { const q = a; a = c; c = q; s = 1; }
    if (a > t0) { t0 = a; ax = i; sg = s; }
    if (c < t1) t1 = c;
    if (t0 > t1) return -1;
  }
  if (n) { n[0] = ax === 0 ? sg : 0; n[1] = ax === 1 ? sg : 0; n[2] = ax === 2 ? sg : 0; }
  return t0;
}
// distance from a ray to a capsule; returns t or -1
export function rayCapsule(ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz, r, max) {
  const bax = bx - ax, bay = by - ay, baz = bz - az, oax = ox - ax, oay = oy - ay, oaz = oz - az;
  const baba = bax * bax + bay * bay + baz * baz, bard = bax * dx + bay * dy + baz * dz, baoa = bax * oax + bay * oay + baz * oaz;
  const rdoa = dx * oax + dy * oay + dz * oaz, oaoa = oax * oax + oay * oay + oaz * oaz;
  const a = baba - bard * bard; let b = baba * rdoa - baoa * bard, c = baba * oaoa - baoa * baoa - r * r * baba, h = b * b - a * c;
  if (h >= 0) {
    const t = a > 1e-9 ? (-b - Math.sqrt(h)) / a : -1, y = baoa + t * bard;
    if (a > 1e-9 && y > 0 && y < baba) return t > 0 && t < max ? t : c < 0 && t <= 0 ? 0 : -1;
    const ex = y <= 0 ? oax : ox - bx, ey = y <= 0 ? oay : oy - by, ez = y <= 0 ? oaz : oz - bz;
    b = dx * ex + dy * ey + dz * ez; c = ex * ex + ey * ey + ez * ez - r * r; h = b * b - c;
    if (h > 0) { const q = -b - Math.sqrt(h); return q > 0 && q < max ? q : c < 0 ? 0 : -1; }
  }
  return -1;
}
