// The Camp: the lie of the land. One height function for the whole chapter, so that everything can stand on it.
import { lerp, smooth, clamp } from '../math.js';
import { Kit } from '../kit.js';
import { fbm, n2 } from '../nature.js';
// What she walks on: [x, y, 1 when the stretch that starts here may be climbed onto]. Two points with the same x are a step.
export const PATH = [
  [8, 0], [10.5, .08], [13, -.05], [15.5, .2], [18, .42], [21, .5], [23.5, .74], [26, .86], [60, .86], [63, .95], [66, 1.02], [70, .96], [73.4, 1.05],
  // the trench they dug across the way
  [73.4, -.32], [75, -.38], [77.1, -.33], [77.1, 1.1, 1], [79, 1.16], [83, 1.3], [87, 1.26], [90, 1.32], [94, 1.3], [99, 1.34], [104, 1.42], [110, 1.4], [116, 1.46], [123, 1.46], [126, 1.36], [129, 1.3], [132, 1.44], [135, 1.55],
  [140, 1.6], [146, 1.72], [152, 1.8], [160, 1.8], [166, 1.86], [172, 1.95], [197, 1.95], [201, 2.05], [206, 2.28], [211, 2.2], [217, 2.04], [222, 2],
];
export const TRENCH = [73.4, 77.1];
const along = P => x => { if (x <= P[0][0]) return P[0][1]; const n = P.length - 1; if (x >= P[n][0]) return P[n][1]; let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (P[m][0] <= x) a = m; else b = m; } const p = P[a], q = P[b]; return q[0] - p[0] < 1e-4 ? q[1] : lerp(p[1], q[1], (x - p[0]) / (q[0] - p[0])); };
export const line = along(PATH), base = along(PATH.filter(p => p[0] < 73 || p[0] > 78));
export const bell = (x, a, b, e = 4) => smooth(a - e, a, x) * (1 - smooth(b, b + e, x));
// where men have walked for weeks the ground is trodden flat and lies a hand below the boards
export const boards = x => bell(x, 26.6, 60, .6) + bell(x, 172.6, 197.2, .5);
// height of the ground anywhere. Exactly the walked line near z = 0; it rolls behind her and falls away in front, so that nothing hides her feet
export function H(x, z) {
  const a = Math.abs(z), near = smooth(.75, 1.9, a), y0 = line(x) - .085 * boards(x); if (near <= 0) return y0;
  const w = clamp((a - .8) * .5, 0, 6); let s = 0; for (let i = -3; i <= 3; i++) s += base(x + i / 3 * w); s /= 7;
  const flat = 1 - .75 * (bell(x, 27, 60, 5) + bell(x, 64, 88, 4)) - .5 * bell(x, 148, 198, 6);
  let y = s - .085 * boards(x) + smooth(.8, 3.6, a) * .42 * flat * (fbm(x * .19 + 31, z * .21, 3) * 1.5 + n2(x * .83, z * .8 + 9) * .12) * (z > 0 ? .5 : 1);
  if (z < 0) y += Math.max(0, a - 3) * .012 + 2.8 * (1 - .8 * bell(x, 60, 94, 14)) * Math.pow(Math.max(0, a - 13) / 34, 1.5) * (.7 + .7 * fbm(x * .035 + 5, z * .03, 2)); else y -= Math.pow(z / 6, 2) * .5;
  return lerp(y0, y, near);
}
// one kind of ground over a stretch. lift: null = the ground itself; (x, z) → 0..1 where a second kind shows through, laid over it like a skin
export function cover(k, m, mo, x0, x1, z0, z1, o = {}) {
  if (Kit.dry && !k.one) return; const L = o.lift, f = L ? (x, z) => H(x, z) + (L(x, z) - .5) * (o.h ?? .10) : H, step = o.step || 1; k.mat(m, mo);
  for (let x = x0; x < x1 - .01; x += 11) { const e = Math.min(x + 11, x1); const strip = (a, b, sx, sz) => { const A = Math.max(a, z0), B = Math.min(b, z1); if (B - A > .1) k.field(x, e, A, B, Math.max(2, Math.round((e - x) / (sx * step))), Math.max(1, Math.round((B - A) / (sz * step))), f); }; strip(-2.4, 2, .4, .4); strip(2, 14, .8, .9); strip(-8, -2.4, .75, .75); strip(-22, -8, 1.2, 1.4); strip(-90, -22, 3, 4.5); }
}
export { fbm, n2 };
