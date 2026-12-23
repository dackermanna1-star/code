// Tileable procedural noise used by the offline texture bakes.
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (x, y, s) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const mod = (a, n) => ((a % n) + n) % n;
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** Value noise, period `p` cells. x,y in cells. */
export function vnoise(x, y, p, s = 0, py = p) {
  const xi = Math.floor(x),
    yi = Math.floor(y);
  const u = fade(x - xi),
    v = fade(y - yi);
  const x0 = mod(xi, p),
    x1 = mod(xi + 1, p),
    y0 = mod(yi, py),
    y1 = mod(yi + 1, py);
  const a = hash(x0, y0, s),
    b = hash(x1, y0, s),
    c = hash(x0, y1, s),
    d = hash(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Fractal value noise in [0,1]; u,v in [0,1) tile space. */
export function fbm(u, v, freq, oct = 5, s = 0, gain = 0.5, fy = freq) {
  let a = 1,
    sum = 0,
    n = 0,
    f = freq,
    g = fy;
  for (let i = 0; i < oct; i++) {
    sum += a * vnoise(u * f, v * g, f, s + i * 17, g);
    n += a;
    a *= gain;
    f *= 2;
    g *= 2;
  }
  return sum / n;
}

/** Tileable Worley: returns [F1, F2, cellHash]. */
export function worley(u, v, cells, s = 0, cy = cells) {
  const x = u * cells,
    y = v * cy,
    xi = Math.floor(x),
    yi = Math.floor(y);
  let f1 = 9,
    f2 = 9,
    id = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cx = mod(xi + i, cells),
        cyy = mod(yi + j, cy);
      const px = xi + i + hash(cx, cyy, s),
        py = yi + j + hash(cx, cyy, s + 7);
      const d = Math.hypot(px - x, py - y);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        id = hash(cx, cyy, s + 13);
      } else if (d < f2) f2 = d;
    }
  return [f1, f2, id];
}
export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
