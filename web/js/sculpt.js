// The shape of a human head, in centimetres: x forward, y to its left, z up, the eyes at z = 0. Nobody in particular: every number is an average or a made-up variation of it.
// Shared by the meshes (human.js) and by the painted faces and their relief (pipeline/art/faces.mjs), so that both always line up.
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// smooth curve through a table [[z, a, b, ...], ...], column k
export function curve(T, z, k) {
  const n = T.length; if (z <= T[0][0]) return T[0][k]; if (z >= T[n - 1][0]) return T[n - 1][k]; let i = 0; while (T[i + 1][0] < z) i++;
  const a = T[i], b = T[i + 1], h = b[0] - a[0], t = (z - a[0]) / h, m = j => j <= 0 ? (T[1][k] - T[0][k]) / (T[1][0] - T[0][0]) : j >= n - 1 ? (T[n - 1][k] - T[n - 2][k]) / (T[n - 1][0] - T[n - 2][0]) : (T[j + 1][k] - T[j - 1][k]) / (T[j + 1][0] - T[j - 1][0]), t2 = t * t, t3 = t2 * t;
  return a[k] * (2 * t3 - 3 * t2 + 1) + m(i) * h * (t3 - 2 * t2 + t) + b[k] * (3 * t2 - 2 * t3) + m(i + 1) * h * (t3 - t2);
}
//            z     front  back  half width  centre
const HEAD = [[-11.5, 5.6, 4.0, .6, 4.8], [-11.2, 7.6, 2.4, 2.4, 4.4], [-10.4, 8.6, 0, 3.9, 3.2], [-9, 8.5, -2.6, 5.1, 1.6], [-7.2, 8.8, -5.0, 5.95, .2], [-5.2, 8.8, -7.0, 6.5, -.6], [-3, 8.6, -8.4, 6.9, -1], [0, 8.6, -9.6, 7.2, -1.1], [3, 9.2, -10.1, 7.55, -1.2], [6, 8.7, -9.5, 7.2, -1.1], [9, 6.4, -7.3, 5.4, -.9], [10.9, 3.4, -4.6, 3.1, -.8], [11.6, .3, -1.7, .7, -.7]];
export const EYE = 3.15, G = (y, z, y0, z0, sy, sz) => Math.exp(-(((y - y0) / sy) ** 2) - (((z - z0) / sz) ** 2));
export const FACE = (o = {}) => ({ male: 1, nose: 1, wide: 1, lips: 1, jaw: 1, age: 0, brow: 1, eye: 1, cheek: 1, full: 0, ...o });
// the opening between the lids at distance d (outward) from the middle of the eye: [lower edge, upper edge]
export const lids = (d, F) => { const k = 1 - (d / 1.5) ** 2; return k <= 0 ? null : [-.36 * k ** .8 + .06 * d, .50 * F.eye * k ** .72 + .06 * d]; };
const NOSE = [[-6.2, 0], [-5.5, .12], [-5.05, 1.15], [-4.5, 2.1], [-3.9, 2.25], [-2.6, 1.55], [-1.2, .92], [.2, .36], [1.4, .1], [2.6, 0]];
export const mouthZ = y => -7.25 - .05 * Math.cos(y * 1.6) + .012 * y * y;
function relief(y, z, F, fine) {                      // how far the face stands out in front of the plain skull
  const a = Math.abs(y), m = F.male, s = curve(NOSE, z, 1) * F.nose, w = (z > -1 ? .72 : .72 + .36 * smooth(-1, -4.2, z)) * F.wide; let h = 0;
  h += s * Math.exp(-((a / w) ** 2.3)); h += .95 * F.wide ** .5 * G(a, z, 1.36 * F.wide, -4.55, .52, .55); h -= .3 * G(a, z, 2.15 * F.wide, -4.7, .5, .8);
  h -= (.95 + .1 * m) * G(a, z, EYE, .15, 1.75, 1.15) + .42 * G(a, z, 1.75, .25, .6, .8); h += .55 * G(a, z, EYE, -.02, 1.35, .75);
  h += (.16 + .30 * m) * F.brow * G(a, z, 3.0, 1.95, 2.0, .75) + .16 * m * G(a, z, 0, 1.7, 1.1, .8); h += (.36 + .12 * (1 - m)) * F.cheek * G(a, z, 4.6, -2.3, 1.9, 1.4); h -= .28 * F.cheek * G(a, z, 4.9, -5.8, 1.5, 1.7) * (1 - F.full);
  h += .55 * F.full * G(a, z, 4.2, -6, 2.4, 2.4); h += .32 * G(y, z, 0, -7.2, 2.7, 1.5); h += .30 * F.lips * G(y, z, 0, -6.78, 1.7, .40) + .40 * F.lips * G(y, z, 0, -7.92, 1.5, .44); h -= .34 * Math.exp(-(((z - mouthZ(y)) / .2) ** 2)) * smooth(2.6, 1.9, a); h -= .16 * G(a, z, 2.55, -7.3, .4, .45);
  h -= .30 * G(y, z, 0, -9.0, 1.7, .5); h += (.30 + .16 * m) * F.jaw * G(y, z, 0, -10.2, 1.5, .85); h -= .10 * G(y, z, 0, -5.95, .32, .5);
  if (fine) {
    const d = (a - EYE), L = lids(d, F); if (L) { const o = Math.min(z - L[0], L[1] - z); h += .13 * smooth(.02, -.10, o) * smooth(-.6, -.15, o); } h -= .13 * Math.exp(-(((z - (.80 * F.eye - .13 * d * d + .05 * d)) / .11) ** 2)) * smooth(1.8, 1.2, Math.abs(d)); h -= .05 * (1 + 2 * F.age) * Math.exp(-(((z - (-.95 - .10 * d * d)) / .16) ** 2)) * smooth(1.7, .7, Math.abs(d));
    h -= .25 * G(a, z, .68 * F.wide, -5.12, .26, .14); h -= (.06 + .20 * F.age) * Math.exp(-(((a - (1.75 + (-4.6 - z) * .52)) / .2) ** 2)) * smooth(-4.2, -4.9, z) * smooth(-7.9, -6.9, z);
    if (F.age > 0) { for (const q of [3.4, 4.5, 5.6]) h -= .05 * F.age * Math.exp(-(((z - q - .12 * Math.sin(y * 1.1 + q)) / .13) ** 2)) * smooth(4.6, 3, a); h -= .07 * F.age * Math.exp(-(((a - .75) / .12) ** 2)) * smooth(1, 1.6, z) * smooth(3, 2.2, z); for (const q of [-.25, .05, .35]) h -= .05 * F.age * Math.exp(-(((z - q * (a - 4.4) * 1.6 - .02) / .09) ** 2)) * smooth(4.55, 4.9, a) * smooth(6, 5.3, a); }
  }
  return h;
}
export const around = u => { const s = 2 * u - 1; return Math.PI * (.42 * s + .58 * s * s * s); }, height = v => .05 + 11.55 * (.45 * (2 * v - 1) + .55 * Math.sin((v - .5) * Math.PI));
// a point of the head; t runs round it from the back over the right side to the face (0) and on
export function head(t, z, F, fine = 0) {
  const c = Math.cos(t), s = Math.sin(t), xm = curve(HEAD, z, 4), jw = 1 + (F.male ? .045 : -.05) * F.jaw * smooth(-4, -8, z) + .07 * F.full * smooth(0, -6, z), W = curve(HEAD, z, 3) * jw * (F.male ? 1 : .965), R = c > 0 ? curve(HEAD, z, 1) - xm : xm - curve(HEAD, z, 2); let x = xm + c * R, y = s * W;
  const f = smooth(.02, .42, c); if (f > 0) x += relief(y, z, F, fine) * f; const tm = .28 * Math.exp(-(((z - 2.4) / 2.2) ** 2)) * Math.exp(-(((Math.abs(t) - 1.02) / .3) ** 2)); y -= Math.sign(y) * tm; return [x, y, z];
}
