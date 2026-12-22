// Seeded randomness and value/simplex noise for deterministic world generation.
export class Rng {
  constructor(seed = 1) { this.s = (seed * 2654435761) >>> 0 || 1; for (let i = 0; i < 4; i++) this.f(); }
  f() { let t = (this.s = (this.s + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  r(a, b) { return a + (b - a) * this.f(); }
  i(a, b) { return Math.floor(this.r(a, b + 1)); } // inclusive
  pick(a) { return a[Math.floor(this.f() * a.length)]; }
  chance(p) { return this.f() < p; }
  n() { return (this.f() + this.f() + this.f() + this.f() - 2) * 0.8660254; } // ~gaussian, sd ~ .5
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
}
export const hash2 = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
  fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export function fbm(x, y, o = 4, s = 0) { let v = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { v += a * vnoise(x, y, s + i * 17); t += a; a *= 0.5; x = x * 2.03 + 11.7; y = y * 2.03 - 7.3; } return v / t; }
