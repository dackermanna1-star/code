// The Hollow: the lie of the land. A meadow with backs of rock in it, a cut where water once ran, an old wood, and a long slope down.
import { lerp, smooth, sat, clamp } from '../math.js';
import { Kit } from '../kit.js';
import { fbm, n2 } from '../nature.js';
// what she walks on: [x, y]
export const PATH = [[8, 0], [12, .10], [17, .35], [22, .28], [27, .5], [30, .95], [34.2, 1.0], [35.4, .52], [40, .30], [46, .05], [52, -.05], [58, .10], [64, .02], [69.4, .24], [70.6, .84], [75.2, .90], [76.4, .30], [80, .12], [86, .05], [91.4, .22], [92.4, .72], [95, .74], [96, .20], [102, .06], [108.6, .22], [110, .62], [113, .55]];
export const PATH2 = [[117.6, .55], [121, .62], [122.2, .22], [128, .05], [134, -.12], [141, -.30], [146.6, -.42], [147.6, -.05], [150.2, -.08], [151.2, -.62], [158, -.85], [166, -1.0], [176, -1.35], [183, -2.05], [190, -3.0], [197, -4.1], [203, -5.0], [208, -5.65], [212, -6]];
export const BED = -3.1, CUT = [113, 117.6];
const ALL = [[-40, 0], ...PATH, ...PATH2, [300, -6]]; let j = 0;
export const line = x => { if (x < ALL[j][0]) j = 0; while (j < ALL.length - 2 && ALL[j + 1][0] < x) j++; const a = ALL[j], b = ALL[j + 1]; return lerp(a[1], b[1], sat((x - a[0]) / (b[0] - a[0]))); };
// how far a point is from the edge of the cut: below zero is inside. It runs away from us to the left and round
export const cut = (x, z) => { const c = 115.3 + z * .16 + (z < -6 ? Math.pow(-z - 6, 1.5) * .06 : 0) + Math.sin(z * .4) * .35 * sat(Math.abs(z) / 4), w = 2.3 + sat((Math.abs(z) - 1) / 9) * .9; return Math.abs(x - c) - w + 9 * smooth(-15, -21, z); };
// where rock comes through: 0 grass .. 1 rock
const ROCK = [[32, 2.3, 4.2], [73, 2.6, 4.6], [93.7, 1.5, 3.4], [111.4, 2.2, 13], [119.4, 2.2, 13], [149, 1.6, 4]];
export const rock = (x, z) => { let r = 0; for (const [c, w, d] of ROCK) { const q = Math.hypot(Math.max(0, Math.abs(x - c - z * .10) - w + .4), Math.max(0, Math.abs(z + .8) - d * .5) * .8) + .5 * fbm(x * .6, z * .6, 2); r = Math.max(r, smooth(1.0, .3, q)); } return r; };
// Exactly the walked line near z = 0; behind her it rolls and rises, in front it always falls away
export function H(x, z) {
  const a = Math.abs(z), near = smooth(.7, 1.8, a), w = clamp((a - .7) * .45, 0, 5); let s = line(x); if (near > 0) { if (w > .05) { s = 0; for (let i = -3; i <= 3; i++) s += line(x + i / 3 * w); s /= 7; }
    s += smooth(.8, 4, a) * (.62 * (fbm(x * .17 + 5, z * .19, 3) * 1.5 - .1) + n2(x * .8, z * .8) * .08) * (z > 0 ? .4 : 1); if (z < 0) s += Math.max(0, a - 4) * .022 + 5.5 * Math.pow(Math.max(0, a - 22) / 40, 1.5) * (.7 + .7 * fbm(x * .03, z * .03, 2)); else s -= Math.pow(z / 6, 2) * .5; s += rock(x, z) * .34 * smooth(.8, 2, a); }
  const c = cut(x, z); if (c < .5) { const b = BED + n2(x, z) * .22 * near; s = lerp(s, b, smooth(.18, -.55, c)); } return s;
}
// one kind of ground over a stretch, laid in strips that get coarser with distance; it leaves out where `skip` says so
export function cover(k, m, mo, x0, x1, z0, z1, o = {}) {
  if (Kit.dry && !k.one) return; const L = o.lift, f = L ? (x, z) => H(x, z) + (L(x, z) - .5) * (o.h ?? .1) : H; k.mat(m, mo);
  for (let x = x0; x < x1 - .01; x += 11) { const e = Math.min(x + 11, x1), strip = (a, b, sx, sz) => { const A = Math.max(a, z0), B = Math.min(b, z1); if (B - A > .1) k.field(x, e, A, B, Math.max(2, Math.round((e - x) / sx)), Math.max(1, Math.round((B - A) / sz)), f); }; const c = e > 104 && x < 128 ? .6 : 1; strip(-2.4, 2, .36 * c, .36); strip(2, 14, .7 * c, .8); strip(-8, -2.4, .7 * c, .7); strip(-22, -8, 1.1 * c, 1.2); strip(-90, -22, 2.8, 4); }
}
export { fbm, n2 };
