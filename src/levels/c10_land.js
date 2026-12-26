// The Verge: the lie of the land. One height function for the whole chapter, so that everything can stand on it.
import { lerp, smooth, clamp, sat } from '../math.js';
import { Kit } from '../kit.js';
import { fbm, n2 } from '../nature.js';
export const ROAD = 3.4, POND = 3.27, TOP = 6.55; // the motorway; the water that stands on it; the walk along the top of the wall
// what she walks on: [x, y]
export const PATH = [
  [8, 0], [12, .02], [16, 0], [19, .12], [20.6, .42], [23, 1.28], [26, 2.36], [28.4, 3.18], [29.6, 3.42], [31, 3.4],
  // the motorway. The slabs have moved; in one place they have sunk and the rain stays
  [38.9, 3.4], [39.0, 3.58], [42.6, 3.42], [45.2, 3.4], [46.6, 3.22], [48.4, 3.02], [51.6, 3.0], [53.2, 3.2], [54.4, 3.4],
  [84.4, 3.4], [85.8, 3.6], [87.0, 3.86], [88.2, 3.84], [89.6, 3.55], [91, 3.4], [157.4, 3.4],
];
// from the foot of the fallen mast on: raked earth, the drain, and up through the grass
export const PATH2 = [[169, 3.42], [178, 3.42], [186, 3.5], [201.2, 3.5], [214.2, 3.5], [216.4, 3.74], [219, 4.12], [223, 4.72], [226, 5.05], [230, 5.42], [234, 5.78], [238, 5.95], [241, 6], [242, 6]];
export const RAMP = [[157.4, TOP], [160.1, TOP], [169, 3.42]];
const ALL = [[-60, 0], ...PATH, ...PATH2.map((p, i) => i ? p : [165, 3.4]), [330, 6]], run = P => x => { let a = 0, b = P.length - 1; if (x <= P[0][0]) return P[0][1]; if (x >= P[b][0]) return P[b][1]; while (b - a > 1) { const m = (a + b) >> 1; if (P[m][0] <= x) a = m; else b = m; } return lerp(P[a][1], P[b][1], (x - P[a][0]) / (P[b][0] - P[a][0])); };
export const line = run(ALL), over = run(RAMP);
export const bell = (x, a, b, e = 4) => smooth(a - e, a, x) * (1 - smooth(b, b + e, x));
// the bank they threw up in front of the wall: it runs away from us into the mist, with a drain through its foot
export const DYKE = [202.2, 214.2], CREST = 7.5;
export const dyke = (x, z) => { const s = z < -14 ? (z + 14) * .05 : 0, X = x - s; return smooth(201.6, 205.4, X) * (1 - smooth(210.4, 215.6, X)) * (1 - bell(-z, 21.5, 29, 4)); }; // with a gap where the lorries went through
// height of the ground anywhere: exactly the walked line near z = 0
export function H(x, z) {
  const a = Math.abs(z), near = smooth(.75, 1.8, a), y0 = line(x); if (near <= 0) return y0;
  let y = y0; const flat = bell(x, 33, 200, 4), wild = 1 - flat;
  // the cutting the train stands in: a bank behind the rails, and the road up there
  if (x < 33) y = lerp(y0, ROAD, smooth(-8.4, -13.5, z) * (1 - smooth(29, 32, x)));
  // slabs that no longer lie true, and the hollow the water stands in
  if (x > 30 && x < 101) { y += near * (.05 * n2(Math.floor(x / 4) * 1.7, Math.floor(z / 3.6) * 2.1) * (z > -7.4 ? 1 : 0)); if (x > 43 && x < 58) y = Math.min(y, lerp(3.0, 3.44, smooth(.35, 1.1, Math.hypot((x - 50) / 6.2, (z + 2.2) / 6.4) + .16 * fbm(x * .35, z * .35, 2)))); }
  if (wild > 0) y += wild * smooth(.8, 3.4, a) * .5 * (fbm(x * .19 + 8, z * .21, 3) * 1.4 + n2(x * .83, z * .8) * .1) * (z > 0 ? .5 : 1) * smooth(20, 26, x + (z < -14 ? 9 : 0));
  // behind: past the last lane the land goes down a little and lies there, wide, until it is lost
  if (z < 0) { const e = 18 - 7 * smooth(99, 104, x) + 5 * smooth(133, 138, x) - 13 * smooth(163, 177, x), q = Math.max(0, a - e); y += -smooth(0, 7, q) * lerp(1.1, .2, smooth(163, 177, x)) * smooth(8, 30, x) + q * .012 + (fbm(x * .05 + 2, z * .05, 3) * 1.5) * smooth(2, 16, q); if (x > 150) y += smooth(178, 240, x) * 2.8 * Math.pow(Math.max(0, a - 13) / 34, 1.4) * (.7 + .7 * fbm(x * .035 + 5, z * .03, 2)); }
  else y -= Math.pow(Math.max(0, z - (x < 33 || x > 172 ? .8 : 3.2)) / 5, 1.6) * .8;
  // the bank; in front of us it has been cut away, so that the drain can be seen
  if (x > 198 && x < 222 && z < .5) y = lerp(y, CREST + .18 * n2(x * .7, z * .6) + (a > 14 ? fbm(x * .2, z * .1, 2) * .5 : 0), dyke(x, z) * near);
  return lerp(y0, y, near);
}
// one kind of ground over a stretch, in strips that get coarser with distance. lift: (x, z) → 0..1 where a second kind shows through, laid over the first like a skin
export function cover(k, m, mo, x0, x1, z0, z1, o = {}) {
  if (Kit.dry && !k.one) return; const L = o.lift, f = L ? (x, z) => H(x, z) + (L(x, z) - .5) * (o.h ?? .10) : o.up ? (x, z) => H(x, z) + o.up : H, step = o.step || 1; k.mat(m, mo);
  for (let x = x0; x < x1 - .01; x += 11) { const e = Math.min(x + 11, x1); const strip = (a, b, sx, sz) => { const A = Math.max(a, z0), B = Math.min(b, z1); if (B - A > .05) k.field(x, e, A, B, Math.max(2, Math.round((e - x) / (sx * step))), Math.max(1, Math.round((B - A) / (sz * step))), f); }; strip(-2.4, 2, .4, .4); strip(2, 14, .8, .9); strip(-8, -2.4, .75, .75); strip(-22, -8, 1.1, 1.3); strip(-100, -22, 3, 4.5); }
}
export { fbm, n2, sat, clamp };
