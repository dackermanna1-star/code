// Deterministic hashing / RNG / value noise. Shared by the main thread and the generator worker.

export function hash(...v) {
  let h = 0x9e3779b9 | 0;
  for (let i = 0; i < v.length; i++) {
    h = Math.imul(h ^ (v[i] | 0), 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    h = (h + 0x6d2b79f5) | 0;
  }
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}

export const hash01 = (...v) => hash(...v) / 4294967296;

export class RNG {
  constructor(seed) { this.s = (seed | 0) || 1; }
  next() {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  f(a = 1, b) { return b === undefined ? this.next() * a : a + this.next() * (b - a); }
  i(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }           // inclusive
  b(p = 0.5) { return this.next() < p; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  gauss() { return (this.next() + this.next() + this.next() - 1.5) * 0.8165; }
  // weighted pick from { key: weight }
  w(table) {
    let s = 0; for (const k in table) s += table[k];
    let r = this.next() * s;
    for (const k in table) { r -= table[k]; if (r <= 0) return k; }
    return Object.keys(table)[0];
  }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = this.i(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
}

const sm = t => t * t * (3 - 2 * t);
export function vnoise(x, z, salt) {
  const xi = Math.floor(x), zi = Math.floor(z), fx = sm(x - xi), fz = sm(z - zi);
  const a = hash01(xi, zi, salt), b = hash01(xi + 1, zi, salt), c = hash01(xi, zi + 1, salt), d = hash01(xi + 1, zi + 1, salt);
  return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz;
}

export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
