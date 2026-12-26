// The Hollow: what it looks like. One moon, low and behind the trees; mist to the knee; grass that shows everything that goes through it; trees older than the city.
import { v3, quat, lerp, sat, clamp, smooth, damp, noise1, rng, TAU } from '../math.js';
import { Kit } from '../kit.js';
import * as N from '../nature.js';
import * as D from './c11_dress.js';
import { cover, H, line, cut, rock, fbm, n2, BED } from './c13_land.js';
const MOON = [.60, .76, 1.0], S0 = v3.norm([.40, .46, -.79]), bell = (x, a, b, e = 4) => smooth(a - e, a + e, x) * (1 - smooth(b - e, b + e, x));
// where they walk nothing may stand: strips along the path, and the three slants that cross it
const LANES = [-9.4, -13.4, -18.6, -25], SLANT = [[71.5, 101], [90.2, 119.6], [97.2, 126.6]];
const free = (x, z, r) => { for (const l of LANES) if (Math.abs(z - l) < r + .55) return 0; for (const [a, b] of SLANT) { const u = (13 - z) / 44, X = lerp(a, b, u); if (Math.abs(x - X) < (r + .8) * 1.25) return 0; } return cut(x, z) > r + .5; };

export function dress(L, S, W) { light(L); jacket(L, W.kid); if (Kit.dry) return; land(L); wood(L); grasses(L); rocks(L); ravine(L); }

// ------------------------------------------------------------------ the ground
function land(L) {
  const k = L.k; k.wet = 0; cover(k, 'leafy', { c: [.070, .068, .056] }, -4, 31, -78, 12); cover(k, 'moss', { c: [.046, .058, .036] }, 31, 104, -78, 12); cover(k, 'moss', { c: [.050, .062, .046] }, 104, 128, -78, 12); cover(k, 'leafy', { c: [.062, .064, .054] }, 128, 178, -78, 12); cover(k, 'moss', { c: [.056, .070, .052] }, 178, 226, -78, 12);
  cover(k, 'rock', { c: [.115, .125, .128] }, 27, 153, -9, 5, { lift: (x, z) => rock(x, z), h: .12 }); const spots = (s, f, t) => (x, z) => cut(x, z) < .3 ? 0 : smooth(t - .2, t + .2, fbm(x * f + s, z * f - s, 3)); cover(k, 'moss', { c: [.050, .074, .038] }, 8, 31, -20, 6, { lift: spots(1, .25, .05), h: .08 }); cover(k, 'moss', { c: [.046, .066, .038] }, 128, 178, -20, 6, { lift: spots(5, .23, .02), h: .08 }); cover(k, 'leafy', { c: [.074, .072, .060] }, 178, 220, -20, 6, { lift: spots(3, .21, .12), h: .07 });
}
// ------------------------------------------------------------------ the trees
// one of the old ones: a trunk as wide as a door, roots like walls, boughs that start higher than a house
function elder(L, x, z, r = 1, o = {}) {
  const k = L.k, R = rng(Math.round(x * 31 + z * 77)), y = H(x, z), h = o.h || 17, lod = z > -9 ? 0 : z > -18 ? 1 : 2, sg = [22, 14, 9][lod], a0 = R.r(0, TAU), lx = o.lean ?? R.r(-1.1, 1.1), at = t => [x + lx * t * t + .35 * r * noise1(t * 2.6 + x), y - .4 + h * t, z + .6 * noise1(t * 2 + z * 3) * t], m = ['bark', { c: o.c || [.082, .080, .072] }];
  const rad = (t, a) => r * (.62 + .42 * Math.exp(-t * 13) + .16 * (1 - t) + .9 * Math.exp(-t * 34) * Math.pow(Math.abs(Math.sin(a * 2.5 + a0)), 2.2)) * (1 + .055 * Math.sin(a * 7 + a0 * 3 + t * 9) + .035 * Math.sin(a * 13 + t * 17) + .05 * noise1(a * 2 + t * 12)) * (1 - t * .32);
  k.mat(...m); k.surf(sg * 2, [26, 16, 9][lod], (u, v) => { const t = Math.pow(v, 1.5), a = u * TAU, c = at(t), q = rad(t, a); return [c[0] + Math.cos(a) * q, c[1], c[2] + Math.sin(a) * q]; }, { uv: [r * 3.4, h * .45], flip: 0 });
  if (lod < 2) N.roots(k, x, y, z, r * .95, 9 - lod * 2, { f: H, a: a0, len: r * 3.4 }); if (lod === 0) D.mossOn(k, x, y + .5, z, r * 2.7, 1.7, r * 2.7, 130, { lo: .1, c: [.044, .066, .026] });
  // boughs: long, low, tired; what leaves they have hang
  const n = o.n ?? [7, 6, 4][lod]; for (let i = 0; i < n; i++) { const t = lerp(o.b0 ?? .34, .96, i / n), a = a0 + i * 2.4, p = at(t), l = R.r(3.6, 7.2) * (1.1 - t * .4), P = [p]; let e = [Math.cos(a), R.r(.15, .5), Math.sin(a) * .8], q = p; for (let j = 0; j < 5; j++) { e = v3.norm([e[0] + R.r(-.3, .3), e[1] + R.r(-.32, .12), e[2] + R.r(-.25, .25)]); q = v3.mad(q, e, l / 5); P.push(q); } k.mat(...m); N.limb(k, P, r * .26 * (1.2 - t * .6), r * .035, lod ? 6 : 9);
    const T = lod === 2 ? 2 : 5; for (let j = 0; j < T; j++) { const s = P[2 + j % 4], b = R.r(0, TAU), Q = [s]; let f = [Math.cos(b), R.r(-.3, .3), Math.sin(b)], w = s; for (let g = 0; g < 3; g++) { f = v3.norm([f[0] + R.r(-.4, .4), f[1] + R.r(-.45, .1), f[2] + R.r(-.4, .4)]); w = v3.mad(w, f, l * .14); Q.push(w); } if (lod < 2) { k.mat(...m); N.limb(k, Q, r * .05, .008, 4); } if (o.bare) continue; k.mat('leafD', { c: [.036, .038, .037] }); for (let g = 1; g <= 3; g++) D.spray(k, Q[g], v3.norm([f[0], -.4, f[2]]), [6, 5, 4][lod], [.30, .42, .8][lod], R, .5, .2); } }
}
// the last tree. It stands over the way out like a house, and she goes in between its feet
function mother(L) {
  const k = L.k, R = rng(515), y = H(213, 0), h = 2.4, W = [[220, 2.5], [216.5, 2.7], [213.6, 2.5], [211.8, 1.5], [210.9, -.4], [211.0, -2.4], [212.4, -5.0], [215.6, -7.4], [220, -8.4]], n = W.length - 1, m = ['bark', { c: [.074, .072, .066] }];
  const at = u => { const s = clamp(u * n, 0, n - .001), i = Math.floor(s), f = s - i, a = W[Math.max(0, i - 1)], b = W[i], c = W[i + 1], d = W[Math.min(n, i + 2)], q = j => .5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f); return [q(0), q(1)]; };
  k.mat(...m); k.surf(110, 34, (u, v) => { const p = at(u), e = at(Math.min(1, u + .01)), d = at(Math.max(0, u - .01)), N0 = v3.norm([-(e[1] - d[1]), 0, e[0] - d[0]]), s = u * 60, door = smooth(-1.75, -1.15, p[1]), b = lerp(-.35, h + .28 * noise1(s * .3) - .25 * bell(p[1], -1, 1.2), door), t = Math.pow(Math.max(0, v), 1.7), Y = lerp(b, 24, t), up = Math.max(0, Y - h * door);
    const o = (door > .5 ? .30 : 1.5) * Math.exp(-up * .75) + .16 * Math.sin(s * 1.9 + Y * .22 + 1.5 * noise1(Y * .3 + s * .2)) + .10 * Math.sin(s * 4.7 + Y * .5) + .22 * noise1(s * .8 + Y * .35) - Y * .035; return [p[0] + N0[0] * -o, y + Y, p[1] + N0[2] * -o]; }, { uv: [16, 11], flip: 0 });
  k.mat('blackM').face([[211.2, y + h + .06, 1.0], [220, y + h + .06, 1.0], [220, y + h + .06, 3.0], [211.2, y + h + .06, 3.0]], [0, -1, 0]);
  // its feet: out over the ground on both sides of the way, never across it
  k.mat(...m); for (const [a, b, c, d, r0, r1] of [[[211.6, 3.4, -1.9], [209.6, 2.2, -2.6], [207.6, .7, -3.4], [204.6, -.05, -4.4], .55, .16], [[212.2, 3.2, -4.2], [209.2, 1.4, -5.6], [206.4, .4, -6.6], [202.8, -.1, -8.0], .6, .15], [[211.5, 3.1, 1.2], [210.9, 2.0, 2.3], [210.2, .7, 3.0], [208.8, -.1, 3.9], .34, .12], [[211.4, 3.0, -1.55], [210.8, 1.9, -1.85], [210.6, .7, -2.2], [209.4, -.1, -2.7], .30, .12], [[213.0, 3.0, 2.4], [212.8, 1.8, 2.9], [212.2, .5, 3.4], [211.0, -.1, 4.2], .26, .10]]) N.limb(k, [a, b, c, d].map(p => [p[0], (p[1] > 1 ? y : lerp(y, H(p[0], p[2]), smooth(1, 0, p[1]))) + p[1], p[2]]), r0, r1, 12);
  for (let i = 0; i < 26; i++) { const x = R.r(211.0, 213.4), z = R.r(-1.3, 1.6), l = R.r(.25, .9); N.limb(k, [[x, y + h + .3, z], [x + R.r(-.1, .1), y + h - l * .5, z + R.r(-.1, .1)], [x + R.r(-.2, .2), y + h - l, z + R.r(-.1, .1)]], R.r(.008, .02), .003, 4); }
  D.mossOn(k, 210.4, y + 2.2, -2.6, 2.4, 3.2, 3.0, 220, { lo: .1, c: [.044, .066, .026] });
  for (const [x, z, a, l, Y] of [[211.6, 1.6, 2.6, 7, 8.4], [210.8, -1, 3.3, 9, 11], [212, -5, 4.2, 8, 9]]) { let q = [x, y + Y, z], e = [Math.cos(a), .25, Math.sin(a) * .7]; const P = [q]; for (let j = 0; j < 5; j++) { e = v3.norm([e[0] + R.r(-.2, .2), e[1] + R.r(-.3, .08), e[2] + R.r(-.2, .2)]); q = v3.mad(q, e, l / 5); P.push(q); } k.mat(...m); N.limb(k, P, .42, .06, 9); }
}
function wood(L) {
  const k = L.k, R = rng(131), P = []; const put = (x, z, r, o) => { P.push([x, z, r]); elder(L, x, z, r, o); };
  // the ones that make the picture
  for (const [x, z, r, o] of [[12.5, -3.4, .85], [17.6, -5.2, 1.0], [23.4, -4.0, .75], [27.4, -7.4, 1.25], [38.6, -7.4, 1.05, { lean: -.8 }], [54.8, -7.5, 1.4, { lean: 1.4 }], [67.6, -7.3, .95], [78.0, -7.3, .8, { lean: .9 }], [87.4, -11.3, 1.3], [109.4, -6.3, 1.1, { lean: -1.2 }], [123.4, -4.4, 1.0], [127.6, -7.2, 1.35], [132.2, -4.3, .8], [137.6, -7.3, 1.2], [142.4, -4.2, 1.05], [146.6, -7.4, 1.0], [153.0, -4.5, 1.2], [157.8, -7.3, .9], [161.2, -4.4, 1.0], [166.4, -7.2, 1.45], [170.8, -4.6, .85], [175.4, -7.3, 1.1], [181.6, -7.2, 1.0], [193.6, -7.4, 1.35], [203.6, -7.6, 1.2]]) put(x, z, r, o); mother(L); P.push([215, -3, 6]);
  for (let i = 0, t = 0; i < 74 && t < 1600; t++) { const z = -11.4 - Math.pow(R(), 1.3) * 44, x = R.r(2, 222), r = R.r(.55, 1.35), open = bell(x, 40, 70) * (z > -24 ? .93 : .35) + bell(x, 78, 106) * (z > -17 ? .7 : .2) + bell(x, 186, 204) * (z > -15 ? .6 : 0); if (R() < open || !free(x, z, r) || P.some(p => Math.hypot(p[0] - x, (p[1] - z) * .8) < 3.6 + (z < -30 ? 1.5 : 0))) continue; i++; put(x, z, r, { n: z < -24 ? 5 : undefined }); }
  // a few between us and her: black, wide apart, never where she has to look
  for (const [x, z, r] of [[14.6, 4.6, .5], [63.4, 6.4, .42], [128.6, 5.2, .55], [145.0, 5.6, .45], [156.2, 5.4, .5], [168.6, 5.6, .42], [188.8, 5.8, .45]]) elder(L, x, z, r, { h: 15, c: [.030, .030, .028], n: 0 });
  // young trees that gave up in their shade, fallen limbs, and ferns
  for (let i = 0, t = 0; i < 46 && t < 700; t++) { const z = -6.6 - R() * 30, x = R.r(8, 216); if (!free(x, z, .2) || P.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2] + .9) || (R() < bell(x, 38, 72) && z > -20)) continue; i++; N.tree(k, x, H(x, z), z, { kind: 'dead', f: H, h: R.r(4, 9), lod: z > -14 ? 1 : 2, roots: 0, bark: ['bark', { c: [.075, .076, .070] }] }); }
  for (const [x0, z0, x1, z1, r] of [[19.5, -2.9, 25.5, -3.6, .24], [59.5, -6.6, 65.6, -5.8, .30], [129.5, -2.2, 135.0, -3.3, .26], [162.5, -2.9, 169.0, -2.4, .22], [186.5, -5.4, 192.4, -5.0, .3]]) N.fallen(k, [x0, H(x0, z0) + r * .8, z0], [x1, H(x1, z1) + r * .9, z1], r, {});
  const F = (x0, x1, z0, z1, n, s) => N.ferns(k, x0, x1, z0, z1, H, n, { s, c: [.034, .048, .030], keep: (x, z) => free(x, z, -.4) && rock(x, z) < .3 && Math.abs(z) > .7 ? 1 : 0 }); F(9, 31, -8, -.9, 90, .75); F(9, 30, .9, 4, 34, .6); F(119, 178, -8, -1.2, 190, .75); F(119, 178, .9, 4, 80, .6); F(178, 212, -9, -1.2, 80, .6); F(178, 212, 1, 4.4, 40, .6); F(34, 112, -28, -9, 150, .9); F(120, 214, -26, -9, 190, .9);
  // moss and mushrooms where it is wettest; bones of a tree
  for (const [x, z] of [[16.4, -1.8], [24.8, -2.4], [131.0, -2.0], [143.2, -2.4], [163.8, -2.2]]) N.shrooms(k, x, H(x, z), z, 8);
}
// ------------------------------------------------------------------ the grass
function grasses(L) {
  const k = L.k, keep = (x, z) => (1 - smooth(.15, .5, rock(x, z))) * (cut(x, z) > .5 ? 1 : 0), C = [.150, .172, .108], C2 = [.105, .125, .078];
  // high behind her and away from the path, only to her knee where she walks and in front of her
  const sow = (x0, x1, m = 1) => { const A = (z0, z1, d, h, c) => { for (let x = x0; x < x1 - .1; x += 11) { const e = Math.min(x + 11, x1); N.grass(k, x, e, z0, z1, H, Math.round((e - x) * (z1 - z0) * d * m), { h, c, keep, m: 'grassD', hk: (X, Z) => .75 + .5 * fbm(X * .35, Z * .35, 2) }); } }; A(-.75, .75, 20, .42, C); A(-2.6, -.75, 24, .66, C); A(-9, -2.6, 17, .95, C); A(-18, -9, 5.5, 1.10, C2); A(-34, -18, 2.0, 1.5, C2); A(.75, 4.4, 26, .62, C); A(4.4, 8.6, 11, .55, C2); };
  sow(34, 70.6); sow(75.4, 92.4); sow(95, 110); sow(121, 147.6, .75); sow(150.2, 178, .75);
  const low = (x0, x1, d) => { for (const [z0, z1, q, h] of [[-8, -.6, 5, .26], [.6, 5, 4, .24], [-22, -8, 2, .5]]) N.grass(k, x0, x1, z0, z1, H, Math.round((x1 - x0) * (z1 - z0) * q * d), { h, c: C2, keep, m: 'grassD' }); }; low(9, 33, .6); low(178, 213, 1); low(70.4, 75.6, .5); low(110, 121, .5);
  // seed heads that stand above it all and catch the moon
  const Q = rng(9); for (const [x0, x1] of [[34, 70], [76, 92], [96, 109], [122, 147], [151, 177]]) for (let i = 0; i < (x1 - x0) * 5; i++) { const x = Q.r(x0, x1), z = Q.r(-7.5, -1.1); if (!keep(x, z)) continue; const h = Q.r(.9, 1.35), y = H(x, z); k.mat('grass', { c: [.20, .205, .15] }); k.card([x, y, z], [Q.r(-.12, .12), h, Q.r(-.1, .1)], [.018, 0, .01], 0, 1, [0, 1, .3], Q()); k.card([x + Q.r(-.05, .05), y + h * .82, z], [Q.r(.02, .1), .24, 0], [.05, 0, .03], .9, 1, [0, 1, .3], Q()); }
}
// ------------------------------------------------------------------ rock that comes through: the only ground that is hers alone
function rocks(L) {
  const k = L.k, R = rng(55), b = (x, z, w, h, d, o = {}) => N.boulder(k, x, H(x, z) + h * (o.s ?? .12), z, w, h, d, { m: 'rock', c: [.125, .135, .138], seed: Math.round(x * 3 + z), ...o });
  for (const [x, z, w, h, d] of [[31.2, -1.9, 1.9, .9, 1.4], [33.6, -2.7, 1.5, 1.3, 1.3], [30.4, 1.7, 1.3, .5, 1], [34.0, 1.5, 1.1, .4, .8], [71.6, -2.0, 2.0, 1.1, 1.5], [74.4, -2.7, 1.7, .8, 1.4], [73.4, 1.8, 1.8, .5, 1.1], [92.6, -1.8, 1.4, .8, 1.1], [94.8, -2.2, 1.2, 1.2, 1.1], [93.8, 1.5, 1.3, .4, .9], [110.6, -2.4, 1.7, 1.0, 1.4], [119.9, -2.1, 1.6, .8, 1.3], [120.8, 1.7, 1.4, .5, 1], [148.0, -2.1, 1.5, .9, 1.2], [150.2, -1.8, 1.1, .6, .9], [149.2, 1.7, 1.4, .45, 1]]) b(x, z, w, h, d);
  for (let i = 0; i < 60; i++) { const x = R.r(28, 212), z = R() < .7 ? R.r(-9, -1.4) : R.r(1.2, 4); if (cut(x, z) < .8 || !free(x, z, -.3)) continue; b(x, z, R.r(.25, .8), R.r(.18, .5), R.r(.25, .7)); }
  for (const [x, z] of [[33.6, -2.7], [71.6, -2], [94.8, -2.2], [110.6, -2.4], [148, -2.1]]) D.mossOn(k, x, H(x, z) + .5, z, 1.5, .9, 1.2, 60, { lo: .35, c: [.045, .070, .026] });
}
// ------------------------------------------------------------------ the cut
function ravine(L) {
  const k = L.k, R = rng(77); k.wet = .3; for (const s of [-1, 1]) for (let z = 3.6; z > -16; z -= .95) { const c = 115.3 + z * .16 + (z < -6 ? Math.pow(-z - 6, 1.5) * .06 : 0) + Math.sin(z * .4) * .35 * sat(Math.abs(z) / 4), w = 2.3 + sat((Math.abs(z) - 1) / 9) * .9, x = c + s * (w + .25); for (let y = BED + .4; y < .5; y += .85) { if (Math.abs(z) < .85 && y > -.2) continue; N.boulder(k, x + s * R.r(-.05, .3), y + R.r(-.15, .15), z + R.r(-.3, .3), R.r(.7, 1.1), R.r(.6, 1.0), R.r(.8, 1.3), { m: y < -1.6 ? 'rockD' : 'rock', c: y < -1.6 ? undefined : [.105, .115, .118], seed: Math.round(z * 7 + y * 3) }); } }
  for (const x of [113, 117.6]) { const s = x < 115 ? 1 : -1; k.mat('rock', { c: [.110, .120, .122] }); k.surf(10, 14, (u, v) => { const z = lerp(-1.3, 1.5, u), y = lerp(BED - .1, .56, v); return [x + s * (-.06 + .10 * fbm(z * 1.7 + x, y * 1.3, 2) * (v > .92 ? .2 : 1)), y, z]; }, { uv: [2.2, 3.2], two: 1 }); }
  k.mat('rock', { c: [.10, .11, .112] }).bx(112.8, 114.12, BED - .3, -1.45, -1.3, 1.3, { bev: .10 }); for (let i = 0; i < 7; i++) N.boulder(k, R.r(114.2, 117.2), BED + .1, R.r(-6, 2.6), R.r(.3, .7), R.r(.25, .45), R.r(.3, .6), { m: 'rockD' });
  for (const [x, z, l] of [[112.9, -1.7, 1.7], [117.7, -2.0, 2.0], [117.8, 1.4, 1.3], [112.7, 1.6, 1.2]]) N.limb(k.mat('barkD'), [[x, .5, z], [x + (x < 115 ? .35 : -.35), .1, z + .1], [x + (x < 115 ? .3 : -.3), .4 - l, z + .25]], .055, .012, 6);
}
// the smallest of them carries something over its arm
function jacket(L, n) {
  const d = L.dyn(k => { k.at([0, 0, 0], 0, q => D.denim(q, { st: 1, seed: 2 })); }, [206.6, .8, -1]); d.em = .02; L.ent({ update() { d.hide = n.hide || !n.r; if (d.hide) return; const r = n.r, i = r.ix.handL; if (i === undefined || !r.gp[i]) { d.hide = true; return; } d.set(v3.add(r.gp[i], [.02, -.02, .03]), quat.mul(quat.y(.5), quat.z(.10)), .74); } });
}
// ------------------------------------------------------------------ the light
function light(L) {
  const g = L.g, MO = [[18, 1, 24, 2.6, [-20, 30], .006, -4], [44, 0, 30, 3.4, [30, 58], .0030, -6], [68, 0, 28, 3.4, [58, 84], .0030, -6], [98, 0, 28, 3.3, [84, 111], .0030, -6], [117, 0, 22, 3.6, [111, 126], .0045, -4], [138, 0, 24, 3.0, [126, 150], .0070, -4], [164, 0, 26, 3.0, [150, 177], .0060, -4], [193, -3, 28, 3.6, [177, 230], .0045, -5]];
  const moon = MO.map(([x, y, rad, E, on, vol, z]) => { const D = 78, t = [x, y, z], l = L.spot(v3.mad(t, S0, D), t, D + 70, Math.atan(rad / D) * 180 / Math.PI, E * D * D, MOON, { inn: .80, vol, soft: .0022, pri: 5, spec: .8, k: 0 }); l.on = on; return l; });
  const at = x => { for (const l of moon) l.k = smooth(l.on[0] - 3, l.on[0] + 3, x) * (1 - smooth(l.on[1] - 3, l.on[1] + 3, x)); }; L.ent({ reset() { at(g.checks[g.cp].x - L.ox); }, update() { at(g.player.x - L.ox); } });
  L.panel([206.9, -4.35, -.22], [-.08, -.42, -.90], 2.6, 2.4, [.62, .76, 1], { spec: .1, wrap: .4 }); // what the moon leaves for the smallest one
  // the sky on our side: hardly there, so that faces of things can be read
  for (const [x, y, I] of [[18, 7, 15], [44, 8, 21], [70, 8, 21], [96, 8, 21], [120, 8, 20], [146, 7, 17], [170, 7, 17], [196, 5, 20]]) L.panel([x, y, 11], [0, -.7, -.75], 32, I, [.50, .68, 1], { spec: .05, wrap: .8 });
  const n = { fogA: [.030, .043, .050], fogB: [.115, .155, .180], fogP: [9, .016, .16, 0], ambLo: [.016, .021, .021], ambHi: [.054, .071, .086], exposure: 1.56, haze: 1, sky: 1, skyH: [.20, .27, .315], skyZ: [.030, .050, .078], cloud: .30, sunD: [.27, .20, -.94], sunR: .030, sunC: [2.4, 2.8, 3.1], wind: .16, hero: .15, fill: .13, contrast: .26, vig: .42, grain: .03, motes: 1.2, quiet: .3, space: 'forest' }, E = (x, o = {}) => L.env(x, { ...n, ...o });
  E(0, { fogA: [.012, .017, .020], fogB: [.036, .050, .058], fogP: [6, .05, .08, 0], ambLo: [.008, .011, .011], ambHi: [.022, .030, .036], sky: .3, wind: 0, hero: .12, exposure: 1.3 }); E(10, { fogP: [7, .024, .14, 0], wind: .08 }); E(24); E(36, { fogP: [11, .012, .20, 0] }); E(110, { fogP: [11, .012, .18, 0] }); E(118, { fogP: [9, .016, .14, -1] }); E(128, { fogA: [.024, .035, .041], fogB: [.092, .126, .148], fogP: [8, .021, .12, 0] }); E(150, { fogP: [9, .020, .12, -.6], quiet: .2 }); E(176, { fogP: [9, .018, .12, -1.4], quiet: .7, wind: .05 });
  E(184, { fogP: [10, .016, .14, -2.4], quiet: 1, wind: 0, motes: .3 }); E(203, { fogP: [8, .024, .12, -5], quiet: 1, wind: 0, motes: 0 }); E(214, { fogA: [.006, .008, .009], fogB: [.010, .013, .015], fogP: [6, .018, .06, -6], ambLo: [.006, .008, .008], ambHi: [.014, .018, .021], sky: 0, wind: 0, hero: .22, fill: .18, exposure: 1.3, quiet: .8, motes: 0 }); E(219, { fogA: [.006, .008, .009], fogB: [.010, .013, .015], fogP: [6, .018, .06, -6], ambLo: [.006, .008, .008], ambHi: [.014, .018, .021], sky: 0, wind: 0, hero: .22, fill: .18, exposure: 1.3, quiet: .8, motes: 0 });
  // mist, lying
  for (const [x, w, z, d, s, a] of [[20, 20, -1.5, 9, 2.0, .07], [44, 22, -2, 16, 2.4, .085], [62, 22, -2, 16, 2.4, .085], [84, 20, -2, 16, 2.4, .085], [103, 18, -2, 16, 2.4, .085], [131, 22, -1.5, 12, 2.2, .085], [150, 22, -1.5, 12, 2.2, .085], [168, 22, -1.5, 12, 2.2, .085], [190, 24, -1, 12, 2.3, .08], [206, 18, -1, 10, 2.2, .08]]) L.fxe('mist', [x, line(x) + .1, z], { w, h: .7, d, s, n: 9, a, sp: .004, c: [.50, .66, .78] }); L.fxe('mist', [115.3, BED + .3, 0], { w: 5, h: .8, d: 7, s: 1.5, n: 6, a: .10, sp: .006, c: [.45, .60, .70] });
  // how it is seen
  const C = (x, d, o = {}) => L.cam(x, { d, dof: d > 12 ? .2 : .32, ...o }); C(0, 6.4, { h: .5 }); C(10, 8.0, { h: .8, yaw: .08, lead: 1 }); C(20, 12, { h: 1.6, ty: 1.9, yaw: .04, lead: 2 }); C(28, 13.5, { h: 2.8, ty: 1.2, yaw: -.10, lead: 5.5 }); C(34, 12.6, { h: 3.3, ty: 1.0, yaw: -.12, lead: 4.0 }); C(44, 11.2, { h: 3.0, ty: 1.15, yaw: -.06, lead: 1.8 }); C(64, 11, { h: 2.6, ty: 1.25, yaw: .06, lead: 1.8 }); C(73, 13.5, { h: 3.7, ty: .9, yaw: -.08, lead: 3.6 }); C(85, 12.4, { h: 3.3, ty: 1.1, yaw: -.04, lead: 2.2 }); C(94, 13.5, { h: 3.7, ty: .9, yaw: -.08, lead: 3.6 }); C(104, 12.4, { h: 3.1, ty: 1.1, yaw: .02, lead: 2.2 });
  C(110.6, 13, { h: 1.5, ty: .9, yaw: -.06, lead: 3.0 }); C(115.5, 10.5, { h: 1.0, ty: .7, yaw: .02, lead: 1.2 }); C(121, 12, { h: 1.8, ty: 1.6, yaw: .08, lead: 1.6 }); C(134, 10.8, { h: 2.2, ty: 1.5, yaw: -.04, lead: 2 }); C(147, 13, { h: 2.6, ty: 1.3, yaw: -.10, lead: 2 }); C(154, 13, { h: 2.8, ty: 1.4, yaw: .06, lead: 2.4 }); C(172, 13, { h: 2.6, ty: 1.4, yaw: .02, lead: 2.4 }); C(180, 15, { h: 2.6, ty: 1.2, yaw: -.10, lead: 3.4 }); C(192, 12.5, { h: 1.4, ty: 1.2, yaw: -.02, lead: 2 }); C(200.5, 11, { h: 1.1, ty: 1.0, yaw: .08, lead: 1.8 }); C(205.4, 6.4, { h: .6, ty: .85, yaw: .04, lead: .7 }); C(208.4, 7.0, { h: .7, ty: .9, yaw: .04, lead: .9 }); C(214, 6.2, { h: .5, yaw: 0, lead: .8 });
  // what is heard
  for (const [x, z] of [[20, -8], [60, -14], [100, -16], [135, -9], [165, -10]]) L.sound('leaves', x, 7, z, { v: .22, r: 34 }); L.sound('owl', 26, 8, -14, { v: .35, r: 40 }); L.sound('pad_low', 196, 4, -12, { v: .55, r: 46 }); L.sound('drips', 115.3, -2, -1, { v: .35, r: 10 });
}
