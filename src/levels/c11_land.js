// The Forest: the lie of the land. One height function for the whole chapter, so that everything can stand on it.
import { lerp, smooth, clamp, sat } from '../math.js';
import { Kit } from '../kit.js';
import { fbm, n2 } from '../nature.js';
export const WATER = -1.8;
// What she walks on: [x, y, 1 when the stretch that starts here may be climbed onto]. Two points with the same x are a step.
export const PATH = [
  // out of the thicket, up to the first light
  [8, 0], [10, .06], [12.5, -.10], [15, .12], [17.5, .0], [20, .18], [22.5, .1], [25, .45], [27.5, .5], [30, .95], [32.5, 1.15], [35, 1.62], [37.5, 1.7], [40, 1.42], [42.5, 1.05], [44.5, .95],
  // the old spruces
  [47, 1.45], [49, 1.7], [52.5, 1.85], [55, 2.15], [57, 2.1], [60.5, 2.2], [62.5, 2.62], [64, 2.6], [69, 2.6], [69, 6.3, 1], [70.4, 6.42], [72.5, 6.55], [75, 6.2],
  // down to the river, over the stones
  [77.4, 5.7], [77.4, 4.35, 1], [79.5, 4.2], [82, 3.1], [83.6, 2.95], [83.6, 1.75, 1], [85.5, 1.45], [88, .2], [90.5, -.95], [92.6, -2.05], [94, -2.4], [98, -2.5], [102, -2.42], [103.6, -2.2], [105.2, -1.5], [107, -1.05], [109, -.9], [111.5, -.1], [113.5, .75], [115.5, 1.0], [117.4, 1.0],
  // the water that is too deep to walk through
  [119, -.25], [121.2, -2.0], [122.6, -3.5], [126, -3.7], [130, -3.5], [130, 1.15], [131.6, 1.0], [133.6, .55], [135.6, .72], [137.5, 1.15], [139.5, 1.3], [141.5, 1.42], [141.5, -3.4], [144, -3.9], [146.4, -3.4], [147.7, -2.5], [148.8, -1.8], [149.7, -1.45], [149.7, .15, 1], [151.4, .22],
  // the birch hill, and the edge of it
  [154.5, .62], [157, 1.15], [159.5, 1.75], [161.5, 1.72], [163.5, 2.35], [166, 2.75], [168, 3.3], [169.6, 3.45], [169.6, 4.65, 1], [171, 4.8], [173.5, 5.25], [176, 5.5], [179, 5.35], [179, .85], [182, .6], [185, .25], [188, .42], [190.5, .1], [193, -.2], [196, -.1], [199, .12],
  // the clearing
  [202, -.02], [205, -.42], [208, -.38], [211, -.62], [215, -.95], [219, -.98], [223, -1.04], [227, -1.0], [230.5, -1.25], [234, -1.05], [237, -1.3],
  // the rocks, and down
  [239.6, -1.15], [239.6, .15, 1], [241.4, .3], [243.2, .22], [243.2, -1.35], [244.0, -1.5], [245.6, -1.4], [245.6, .05, 1], [247.4, -.02], [249.2, -.3], [249.2, -1.5], [251, -1.62], [252.6, -1.75], [252.6, -2.6], [255, -2.75], [257.5, -3.1], [260, -3.35], [262, -3.6], [265, -3.9], [268, -4.0], [272, -4],
];
// the same land with the river filled in: what it does behind and in front of her
const BASE = [[-40, 0], [8, 0], ...PATH.filter(p => (p[0] >= 8 && p[0] < 88) || p[0] > 153), [88, .3], [93, -.55], [98, -1.0], [104, -.95], [109, -.6], [113, .5], [117, .9], [124, .75], [131, .9], [137, 1.05], [142, 1.1], [147, .5], [152, .45], [320, -4]].sort((a, b) => a[0] - b[0]);
const along = P => { let j = 0; return x => { if (x <= P[0][0]) return P[0][1]; if (x >= P[P.length - 1][0]) return P[P.length - 1][1]; if (x < P[j][0]) j = 0; while (P[j + 1][0] < x) j++; const a = P[j], b = P[j + 1]; return b[0] - a[0] < 1e-4 ? b[1] : lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])); }; };
export const line = along(PATH), base = along(BASE);
// the course of the river, seen from above: [x, z, half width, bed]. It comes out of the light far back, passes in front of the camera, turns, goes round a tongue of land behind her and away again
const RIV = [[40, -110, 9, -2.7], [52, -84, 8, -2.7], [72, -66, 7, -2.7], [82, -50, 6.5, -2.6], [80, -34, 6, -2.6], [88, -20, 5.6, -2.6], [97, -9, 5.4, -2.55], [98.2, 0, 5.4, -2.5], [98, 8, 6, -2.5], [101, 16, 7, -2.6], [112, 20, 6, -2.8], [122, 13, 5.6, -3.2], [125.2, 5, 5.2, -3.7], [125.8, 0, 5.0, -3.7], [127, -8, 5, -3.7], [131, -17, 5.4, -3.6], [138, -20, 5.8, -3.6], [144, -15, 5.4, -3.7], [146.2, -7, 5, -3.9], [146.4, 0, 5, -3.9], [147, 8, 6, -3.9], [152, 18, 8, -3.9]];
export function river(x, z) { let d = 1e9, w = 5, b = -3; for (let i = 0; i < RIV.length - 1; i++) { const A = RIV[i], B = RIV[i + 1], ux = B[0] - A[0], uz = B[1] - A[1], t = clamp(((x - A[0]) * ux + (z - A[1]) * uz) / (ux * ux + uz * uz), 0, 1), q = Math.hypot(x - A[0] - ux * t, z - A[1] - uz * t); if (q - lerp(A[2], B[2], t) < d) { d = q - lerp(A[2], B[2], t); w = lerp(A[2], B[2], t); b = lerp(A[3], B[3], t); } } return [d, w, b]; }
const bell = (x, a, b, e = 8) => smooth(a - e, a, x) * (1 - smooth(b, b + e, x));
// height of the ground anywhere. Exactly the walked line near z = 0; behind her it rolls and rises, in front it always falls away so that nothing hides her feet
export function H(x, z) {
  const a = Math.abs(z), near = smooth(.75, 1.9, a); if (near <= 0) return line(x);
  const sh = z < -3 ? Math.pow(-z - 3, .9) * .16 : 0, X = x - sh, w = clamp((a - .8) * (z < 0 ? .45 : .5), 0, 7); let s = 0, m = 1e9; for (let i = -3; i <= 3; i++) { const q = base(X + i / 3 * w); s += q; m = Math.min(m, q); } s /= 7; let y = z > 0 ? lerp(s, m, .85) : s;
  const amp = .42 + .25 * bell(x, 46, 74) + .5 * bell(x, 238, 262) - .22 * bell(x, 203, 236);
  y += smooth(.8, 3.4, a) * amp * (fbm(x * .19 + 3, z * .21, 3) * 1.5 + n2(x * .83, z * .8 + 3) * .12) * (z > 0 ? .5 : 1);
  if (z < 0) { const hill = 2.6 * bell(x, 30, 46, 14) + 4.5 * bell(x, 50, 74, 10) + 1.0 * bell(x, 84, 150, 12) + 6.5 * bell(x, 160, 184, 10) + 2.4 * bell(x, 204, 234, 9) + 9 * bell(x, 244, 280, 10); y += Math.max(0, a - 2) * (.02 + .022 * bell(x, 50, 72)) + hill * Math.pow(Math.max(0, a - 9) / 34, 1.45) * (.75 + .6 * fbm(x * .035 + 9, z * .03, 2)); }
  else y -= Math.pow(z / 6, 2) * .55;
  if (x > 26 && x < 172) { const [d, , b] = river(x, z); const e = z < 0 ? 4.6 + sat(-z / 40) * 5 : 5.5, t = smooth(e, -.6, d); if (t > 0) { const g = b + .28 * n2(x * .6, z * .6) + smooth(-.5, -4, d) * -.15; y = lerp(y, g, t); } }
  return lerp(line(x), y, near);
}
export const wet = (x, z) => x > 26 && x < 172 ? river(x, z)[0] : 99;
// one kind of ground over a stretch. lift: null = the ground itself; (x, z) → 0..1 where a second kind shows through, laid over it like a skin (never on a steep face)
export function cover(k, m, mo, x0, x1, z0, z1, o = {}) {
  if (Kit.dry && !k.one) return; const L = o.lift, f = L ? (x, z) => { const y = H(x, z), l = L(x, z); return y + (l - .5) * (o.h ?? .10) - (l > .5 && Math.max(Math.abs(H(x + .6, z) - y), Math.abs(H(x - .6, z) - y), Math.abs(H(x, z + .6) - y), Math.abs(H(x, z - .6) - y)) > .55 ? .45 : 0); } : H, step = o.step || 1; k.mat(m, mo);
  for (let x = x0; x < x1 - .01; x += 11) { const e = Math.min(x + 11, x1); const strip = (a, b, sx, sz) => { const A = Math.max(a, z0), B = Math.min(b, z1); if (B - A > .1) k.field(x, e, A, B, Math.max(2, Math.round((e - x) / (sx * step))), Math.max(1, Math.round((B - A) / (sz * step))), f); }; strip(-2.4, 2, .36, .36); strip(2, 14, .7, .8); strip(-8, -2.4, .7, .7); strip(-22, -8, 1.1, 1.3); strip(-90, -22, 2.7, 4); }
}
export { fbm, n2, bell };
