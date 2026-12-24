// Small vector / quaternion toolkit. Vectors are [x,y,z], quaternions [x,y,z,w].
export type V3 = [number, number, number];
export type Q4 = [number, number, number, number];

export const v3 = (x = 0, y = 0, z = 0): V3 => [x, y, z];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const mad = (a: V3, b: V3, s: number): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const norm = (a: V3, fb: V3 = [0, 1, 0]): V3 => { const l = len(a); return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [fb[0], fb[1], fb[2]]; };
export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clampLen = (a: V3, m: number): V3 => { const l = len(a); return l > m ? mul(a, m / l) : a; };
export const flat = (a: V3): V3 => [a[0], 0, a[2]];

export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (x: number) => { x = sat(x); return x * x * (3 - 2 * x); };
export const remap = (x: number, a: number, b: number, c: number, d: number) => lerp(c, d, sat((x - a) / (b - a)));
/** Frame-rate independent exponential approach. */
export const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);
export const wrapPi = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
export const RAD = Math.PI / 180;

export const qid = (): Q4 => [0, 0, 0, 1];
export const qmul = (a: Q4, b: Q4): Q4 => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qconj = (a: Q4): Q4 => [-a[0], -a[1], -a[2], a[3]];
export const qnorm = (a: Q4): Q4 => { const l = Math.hypot(a[0], a[1], a[2], a[3]) || 1; return [a[0] / l, a[1] / l, a[2] / l, a[3] / l]; };
export const qrot = (q: Q4, v: V3): V3 => {
  const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
};
export const qirot = (q: Q4, v: V3): V3 => qrot([-q[0], -q[1], -q[2], q[3]], v);
export const qaxis = (ax: V3, ang: number): Q4 => { const s = Math.sin(ang / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(ang / 2)]; };
export const qyaw = (a: number): Q4 => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
/** Yaw, then pitch (about local X), then roll (about local Z). */
export const qypr = (yaw: number, pitch: number, roll: number): Q4 => qmul(qmul(qyaw(yaw), qaxis([1, 0, 0], pitch)), qaxis([0, 0, 1], roll));
export const qslerp = (a: Q4, b: Q4, t: number): Q4 => {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1;
  if (d < 0) { d = -d; s = -1; }
  if (d > 0.9995) return qnorm([a[0] + (s * b[0] - a[0]) * t, a[1] + (s * b[1] - a[1]) * t, a[2] + (s * b[2] - a[2]) * t, a[3] + (s * b[3] - a[3]) * t]);
  const th = Math.acos(d), i = 1 / Math.sin(th), k0 = Math.sin((1 - t) * th) * i, k1 = Math.sin(t * th) * i * s;
  return [a[0] * k0 + b[0] * k1, a[1] * k0 + b[1] * k1, a[2] * k0 + b[2] * k1, a[3] * k0 + b[3] * k1];
};
/** Rotation vector (axis * angle) of a quaternion, shortest arc. */
export const qlog = (q: Q4): V3 => {
  let [x, y, z, w] = q; if (w < 0) { x = -x; y = -y; z = -z; w = -w; }
  const s = Math.hypot(x, y, z); if (s < 1e-8) return [2 * x, 2 * y, 2 * z];
  const a = 2 * Math.atan2(s, w) / s; return [x * a, y * a, z * a];
};
/** Quaternion whose local X, Y, Z axes map onto the given orthonormal basis. */
export const qbasis = (x: V3, y: V3, z: V3): Q4 => {
  const t = x[0] + y[1] + z[2];
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
};
/** Orientation with local Y along `y` and local Z as close to `z` as possible. */
export const qframe = (y: V3, z: V3): Q4 => {
  const Y = norm(y); let X = cross(Y, z); if (len(X) < 1e-5) X = cross(Y, Math.abs(Y[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1]);
  X = norm(X); return qbasis(X, Y, cross(X, Y));
};

/** Deterministic RNG so that a fight can be re-simulated exactly. */
export class Rng {
  constructor(public s = 1) { this.s = (s >>> 0) || 1; }
  next() { let t = (this.s = (this.s + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  gauss() { return Math.sqrt(-2 * Math.log(this.next() + 1e-12)) * Math.cos(6.283185307 * this.next()); }
  chance(p: number) { return this.next() < p; }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.next() * a.length)]; }
}
