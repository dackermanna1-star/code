// Small math helpers shared by gameplay and animation. Quaternions are [x,y,z,w] in Float32Array slices unless stated otherwise.
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  lerp = (a, b, t) => a + (b - a) * t,
  sat = x => (x < 0 ? 0 : x > 1 ? 1 : x),
  smooth = (a, b, x) => {
    const t = sat((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
export const TAU = Math.PI * 2;
export const wrap = a => {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
};
export const angLerp = (a, b, t) => a + wrap(b - a) * t;
export const damp = (hl, dt) => 1 - Math.pow(2, -dt / Math.max(hl, 1e-4));
// critically damped spring on o[k] with speed o[v]: starts and ends gently, closes half the gap in about hl seconds
export const spring = (o, k, v, to, hl, dt) => {
  const y = (2 * Math.LN2) / hl,
    e = Math.exp(-y * dt),
    a = o[k] - to,
    j = o[v] + a * y;
  o[k] = to + e * (a + j * dt);
  o[v] = e * (o[v] - j * y * dt);
};
export const approach = (a, b, d) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));
export class RNG {
  constructor(s = 1) {
    this.s = s >>> 0 || 1;
  }
  next() {
    let x = this.s;
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    this.s = x >>> 0;
    return this.s / 4294967296;
  }
  range(a, b) {
    return a + (b - a) * this.next();
  }
  int(n) {
    return Math.floor(this.next() * n);
  }
  pick(a) {
    return a[this.int(a.length)];
  }
  chance(p) {
    return this.next() < p;
  }
  gauss() {
    return (this.next() + this.next() + this.next() + this.next() - 2) / 2;
  }
}
export const rng = new RNG(0x9e3779b1);
