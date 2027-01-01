// Deterministic helpers shared by the browser build, the mesh workers and the offline light baker (no DOM, no three.js).
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export function rng(seed) {                       // mulberry32
  let a = (seed * 2654435761) >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f(); f.sign = () => f() < .5 ? -1 : 1; f.pick = a => a[Math.floor(f() * a.length)];
  f.normal = (m = 0, s = 1) => { const u = 1 - f(), v = f(); return m + s * Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
  return f;
}
const ih = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
export function noise3(x, y, z) {                 // value noise in [-1,1], quintic fade
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
  const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
  const a = ih(X, Y, Z), b = ih(X + 1, Y, Z), c = ih(X, Y + 1, Z), d = ih(X + 1, Y + 1, Z), e = ih(X, Y, Z + 1), f = ih(X + 1, Y, Z + 1), g = ih(X, Y + 1, Z + 1), h = ih(X + 1, Y + 1, Z + 1);
  const p = a + (b - a) * u, q = c + (d - c) * u, r = e + (f - e) * u, s = g + (h - g) * u, m = p + (q - p) * v, n = r + (s - r) * v;
  return (m + (n - m) * w) * 2 - 1;
}
export const noise2 = (x, y, s = 0) => noise3(x, y, s + .37);
export function fbm2(x, y, oct = 4, s = 0) { let a = .5, r = 0; for (let i = 0; i < oct; i++) { r += a * noise3(x, y, s + i * 7.3); x = x * 2.03 + 11.7; y = y * 2.01 - 5.2; a *= .5; } return r; }
/** closest point on a polyline [[x,z,...],...]; returns {d, t (arc length), side, i, f} */
export function polyDist(P, x, z) {
  let bd = 1e18, bt = 0, bs = 0, bi = 0, bf = 0, acc = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const ax = P[i][0], az = P[i][1], dx = P[i + 1][0] - ax, dz = P[i + 1][1] - az, L2 = dx * dx + dz * dz, L = Math.sqrt(L2);
    const f = clamp(((x - ax) * dx + (z - az) * dz) / L2), ex = x - ax - dx * f, ez = z - az - dz * f, d2 = ex * ex + ez * ez;
    if (d2 < bd) { bd = d2; bt = acc + L * f; bs = dx * ez - dz * ex; bi = i; bf = f; }
    acc += L;
  }
  return { d: Math.sqrt(bd), t: bt, side: bs >= 0 ? 1 : -1, i: bi, f: bf };
}
export function smoothPoly(P, n = 8) {            // Catmull-Rom resample, any number of components
  const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(i - 1, 0)], b = P[i], c = P[i + 1], d = P[Math.min(i + 2, P.length - 1)];
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push(b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } }
  o.push(P[P.length - 1].slice()); return o;
}
