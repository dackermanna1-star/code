// The Verge, last part: the sluice that needs somebody heavier, the drain through the bank, the long grass, and the first of the trees.
import { v3, quat, lerp, sat, clamp, smooth, damp, rng, TAU } from '../math.js';
import { Kit } from '../kit.js';
import { tree, grass, bush, limb, fern, boulder, roots, ferns, stump } from '../nature.js';
import { arch, bough, mossOn } from './c11_dress.js';
import { H, cover, line, dyke, CREST, ROAD, fbm, n2 } from './c10_land.js';
const B0 = { bev: 0 }, F = 3.5, CONC = [.150, .160, .148], ZINC = [.150, .158, .154], GREEN = [.115, .175, .055], PLATE = 197.6, GRATE = 202;
// the bank as it is where she passes under it: held up by a wall of concrete at both ends
const crown = x => Math.max(F + 4 * dyke(x, -2) + .06 * n2(x * 1.3, 4), lerp(5.72, CREST, smooth(202.2, 205.6, x)) * (x < 206 ? 1 : 0), x > 209 && x < 214.02 ? lerp(5.36, CREST, smooth(214, 210.2, x)) : 0);
const roof = x => x < 206.2 ? F + 1.15 : x < 212.3 ? F + .82 : F + 1.2;

// ------------------------------------------------------------------ what moves here: the grass gives way to her and to the other
export function lie(L, S) {
  // only where nothing leafy hangs over the path: whatever is above a track is pressed down with it
  const g = L.g, A = 215.7, B = 226.2; let on = 0, me = [], it = []; const line2 = P => { const q = P.filter(p => p[0] > L.ox + A && p[0] < L.ox + B); return q.flatMap(([x, z, y], i) => [x, z, (i ? 1 : -1) * (i > q.length - 3 ? .5 : .95), y]); };
  L.ent({ reset() { me = []; it = []; if (on) { g.lay = null; on = 0; } }, update() {
    const P = g.player, x = P.x - L.ox, T = S.tall; if (x < 213 || x > 246) { if (on) { g.lay = null; on = 0; } return; } on = 1; const far = (p, q) => !p || Math.abs(p[0] - q) > .95; if (far(me[0], P.x)) { me.unshift([P.x, 0, P.y]); me.length = Math.min(me.length, 9); } if (T.ph === 4 && far(it[0], T.n.x)) { it.unshift([T.n.x, T.n.z, T.n.y]); it.length = Math.min(it.length, 9); }
    const o = [...line2([[P.x, 0, P.y], ...me]), ...(T.ph === 4 ? line2([[T.n.x, T.n.z, T.n.y], ...it]) : [])]; g.lay = o.length > 7 ? o : null;
  } }); // a little daylight at both ends of the drain, green at the far one
  const a = L.panel([199.6, 4.3, .1], [1, -.02, 0], 8, 0, [.86, .96, 1], { wrap: .4, spec: .2 }), b = L.panel([217.4, 4.7, .1], [-1, -.10, 0], 11, 0, [.82, 1, .74], { wrap: .4, spec: .2 });
  L.ent({ update() { const x = g.player.x - L.ox; a.I = 14 * smooth(202.2, 203.4, x) * smooth(210, 206, x); b.I = 22 * smooth(203, 208, x) * smooth(214.2, 212.6, x); } });
}
export function edge(L) { const k = L.k; sluice(L); bank(L); drain(L); meadow(L); woods(L); k.wet = 0; }

// ------------------------------------------------------------------ the sluice. Its weights lie beside it; there were three, and they were as heavy as a man each
function sluice(L) {
  const k = L.k, R = rng(12); k.wet = .15; const st = ['rust', { c: [.105, .075, .058] }]; k.mat(...st);
  for (const x of [PLATE - 1.0, PLATE + 1.0]) { k.ibeam([x, F - .2, -1.32], [x, F + 4.5, -1.32], .18, .14); k.beam([x, F + 1.5, -1.32], [x, F - .1, -2.6], .10, .10, B0); } k.ibeam([PLATE - 1.3, F + 4.3, -1.32], [203.0, F + 4.3, -1.32], .22, .14); k.ibeam([GRATE + .55, F + 2.0, -1.32], [GRATE + .55, F + 4.3, -1.32], .18, .14);
  // the housing with the pulleys, out over the plate
  k.mat('paint', { c: [.095, .115, .085], r: .7, g: 1 }); k.bx(PLATE - .86, PLATE + .86, F + 3.5, F + 4.55, -1.3, .42, { bev: .04 }); k.bx(GRATE - .22, GRATE + .22, F + 3.45, F + 4.3, -1.2, .35, { bev: .04 }); k.mat('steel', { c: ZINC }); for (const z of [-.9, -.5]) k.cyl([PLATE + .86, F + 4.0, z], [GRATE - .2, F + 4.0, z], .035, { seg: 8 }); for (let i = 0; i < 5; i++) k.leak(PLATE - .7 + i * .34, F + 3.6, .425, .3, .9, .8, { rust: 1 });
  k.mat('conc', { c: CONC }); for (const s of [-1, 1]) k.bx(PLATE + s * .82 - .06, PLATE + s * .82 + .06, F - .3, F + .06, -1.2, .75, B0); k.mat('blackM').bx(PLATE - .76, PLATE + .76, F - .02, F + .012, -1.15, .7, B0);
  // weights: cast blocks with a ring in each, one still with its chain
  const block = (x, z, ry, rz, dy) => k.at([x, F + .31 + (dy || 0), z], ry, q => q.at([0, 0, 0], 0, b => { b.mat('conc', { c: [.175, .18, .165] }).box(0, 0, 0, .62, .62, .62, { bev: .05 }); b.mat('rust').pipe([[-.12, .30, 0], [-.12, .42, 0], [.12, .42, 0], [.12, .30, 0]], .022); for (let i = 0; i < 3; i++) b.leak(-.2 + i * .2, .3, .312, .2, .5, .7, { rust: 1 }); }, 1, quat.z(rz || 0))); block(195.4, -1.55, .5); block(194.6, -2.0, 1.1, .5, .08); block(199.3, -2.0, .2, -1.57);
  k.mat('rust'); let p = [195.4, F + .74, -1.55]; for (let i = 0; i < 16; i++) { const u = i / 15, q = [195.4 + u * 1.15 + .1 * Math.sin(i * 1.9), Math.max(F + .04, F + .74 - u * 2.4), -1.55 + .45 * u + .12 * Math.cos(i * 1.3)]; k.beam(p, q, i % 2 ? .035 : .018, i % 2 ? .018 : .035, B0); p = q; }
  k.shade(PLATE, F + .014, -.3, 2.6, 2.6, .8, { n: 'y' }); for (const [x, z] of [[195.4, -1.55], [194.6, -2.0], [199.3, -2.0]]) k.shade(x, F + .016, z, 1.2, 1.1, .75, { n: 'y' }); void R;
  // the ditch the drain once emptied into, dry, with the first weeds
  boulder(k, 200.3, F + .05, -1.7, .5, .3, .4, { m: 'conc', c: [.17, .175, .16] }); boulder(k, 200.9, F + .03, .85, .4, .22, .3, { m: 'conc', c: [.17, .175, .16] });
}
// ------------------------------------------------------------------ the bank: earth with roots in it, cut open for us
function bank(L) {
  const k = L.k, R = rng(44); k.wet = 0; cover(k, 'moss', { c: [.078, .098, .046] }, 199.4, 219, -100, .4); cover(k, 'dirt', { c: [.115, .10, .076] }, 199.4, 219, .3, 13);
  k.mat('moss', { c: [.082, .110, .044] }).field(202.0, 214.1, -3.4, 1.02, 30, 14, (x, z) => lerp(crown(x), H(x, z), smooth(-1.9, -3.3, z)) + .05 * n2(x * 2, z * 2));
  // the cut face
  const zf = (x, y) => .96 + .07 * n2(x * 2.1, y * 2.4) + .04 * n2(x * 6, y * 6); k.mat('dirt', { c: [.070, .060, .048], r: .95 }).surf(64, 16, (u, v) => { const x = lerp(202.1, 213.98, u), y = lerp(roof(x) + .10, crown(x) + .02, v); return [x, y, zf(x, y) - .14 * smooth(.8, 1, v)]; }, { uv: [8, 2.4] }); k.surf(10, 6, (u, v) => { const x = lerp(201.86, 202.1, u); return [x, lerp(F - .6, F, v), .96]; }, { uv: [1, 1] });
  k.mat('dirt', { c: [.056, .049, .041], r: .95 }).surf(50, 5, (u, v) => { const x = lerp(201, 215, u); return [x, lerp(F - 1.5, F - .02, v), .98 + .05 * n2(x * 2, v * 3) + (1 - v) * .5]; }, { uv: [10, 1] });
  for (let i = 0; i < 46; i++) { const x = R.r(202.4, 213.7), y = lerp(roof(x) + .25, crown(x) - .2, R()); if (R() < .6) boulder(k, x, y, .94, R.r(.10, .36), R.r(.08, .26), R.r(.12, .22), { m: 'rock', c: [.105, .10, .09] }); }
  for (let i = 0; i < 44; i++) { const x = R.r(202.6, 213.6), y0 = crown(x) - .05; const P = [[x, y0, .98]]; let X = x, Yy = y0; for (let j = 0; j < 5; j++) { X += R.r(-.22, .22); Yy -= R.r(.12, .42); P.push([X, Math.max(roof(X) + .02, Yy), 1.0 + R.r(0, .10)]); } k.mat('bark', { c: [.115, .092, .066] }); limb(k, P, R.r(.010, .034), .004, 5); }
  // it was pushed together from whatever stood here: a wheel, a case, plates, the round sign of a crossing, a kettle, table legs
  k.at([207.6, 5.42, 1.0], 0, q => { q.mat('steel', { c: [.16, .165, .16] }); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, b = (i + 1.05) / 20 * TAU; q.beam([Math.cos(a) * .30, Math.sin(a) * .30, 0], [Math.cos(b) * .30, Math.sin(b) * .30, 0], .028, .028, B0); } for (let i = 0; i < 12; i++) q.beam([0, 0, 0], [Math.cos(i * TAU / 12) * .29, Math.sin(i * TAU / 12) * .29, 0], .006, .006, B0); q.cyl([0, 0, -.05], [0, 0, .05], .025, { seg: 8 }); }, 1, quat.mul(quat.y(.35), quat.x(-.2)));
  k.mat('wood', { c: [.13, .085, .05] }).box(204.55, 5.35, .98, .56, .36, .2, { rz: .35, bev: .03 }); k.mat('rust').box(204.60, 5.36, 1.085, .05, .05, .02, { rz: .35, bev: 0 }); k.at([211.0, 5.32, 1.02], 0, q => { q.mat('red', { c: [.24, .035, .028] }).cyl([0, 0, 0], [0, 0, .02], .27, { seg: 26 }); q.mat('white', { c: [.38, .38, .36] }).cyl([0, 0, .015], [0, 0, .026], .195, { seg: 26 }); q.mat('steel').cyl([0, -.2, -.02], [.10, -1.0, -.1], .025, { seg: 7 }); }, 1, quat.mul(quat.y(-.3), quat.mul(quat.x(-.15), quat.z(.4))));
  k.mat('white', { c: [.36, .36, .33], r: .35 }); for (const [x, y, a] of [[209.2, 5.08, .3], [209.27, 5.13, .5], [209.15, 5.20, .1]]) k.at([x, y, 1.0], 0, q => q.cyl([0, 0, -.01], [0, 0, .01], .11, { seg: 18 }), 1, quat.mul(quat.y(a), quat.x(1.1))); k.mat('blue', { c: [.05, .09, .14], r: .4 }).lathe([205.9, 5.05, 1.02], [206.0, 5.26, 1.02], [[0, .10], [.5, .12], [.9, .07], [1, .03], [1, 0]], 14); for (const [x, y, a] of [[208.5, 5.75, .9], [208.7, 5.68, 1.25], [212.4, 5.2, -.7]]) k.mat('wood', { c: [.16, .11, .07] }).box(x, y, .99, .05, .55, .05, { rz: a, bev: .005 });
  // headwalls, both with streaks where the water comes
  k.wet = .15; k.mat('conc', { c: CONC }); k.bx(202.03, 202.32, F + 1.14, 5.80, -3.0, 1.0, { bev: .025 }); k.bx(202.03, 202.32, F - .4, F + 1.14, -3.0, -.86, { bev: .02 }); k.bx(201.95, 202.40, 5.74, 5.92, -3.1, 1.05, { bev: .02 }); k.at([202.15, 0, -3.0], .7, q => q.bx(-2.4, 0, F - .4, 5.0, -.14, .14, { bev: .02 })); for (const [z, w, h] of [[-2.1, .9, 1.9], [-1.2, .4, .9], [.3, 1.2, 1.1]]) k.leak(202.025, 5.72, z, w, h, .5, { n: 'X' }); k.mat('conc', { c: CONC }); k.bx(213.90, 214.16, F + 1.2, 5.42, -2.6, 1.0, { bev: .025 }); k.bx(213.90, 214.16, F - .4, F + 1.2, -2.6, -.86, { bev: .02 }); for (let i = 0; i < 26; i++) { const z = R.r(-2.4, .95), l = R.r(.25, .8); k.mat('grass', { c: [.13, .17, .065] }).card([214.18, 5.44, z], [.10, -l, R.r(-.05, .05)], [0, 0, .10], .1, .5, [1, .4, .2], R()); } mossOn(k, 214.05, 5.38, -.8, .4, .12, 3.2, 70, { lo: .7 });
  // on top a fence that leans out as well
  k.mat('steel', { c: ZINC }); for (let z = -3.2; z > -60; z -= 3) { const x = 207.6 + (z < -14 ? (-z - 14) * -.05 : 0), y = H(x, z); k.beam([x, y - .2, z], [x + .1, y + 2.0, z], .07, .07, B0); k.beam([x + .1, y + 2, z], [x + .6, y + 2.5, z], .05, .05, B0); if (z > -40) for (const h of [.5, 1.0, 1.5, 2.0]) k.beam([x + .05 * h, y + h, z], [x + .05 * h, H(x, z - 3) + h, z - 3], .012, .012, B0); }
  grass(k, 202.4, 213.8, -2.2, 1.0, (x) => crown(x), 900, { h: .42, c: [.155, .185, .075] }); grass(k, 200, 218, -14, -2.4, H, 1300, { h: .5, c: [.155, .185, .080] }); for (const [x, z, w] of [[204.6, -.9, 1.2], [208.8, -1.2, 1.6], [211.6, -.6, 1.1], [213.4, -.9, 1.3]]) bush(k, x, crown(x) - .1, z, w, w * .7, { m: 'leaf', c: [.095, .150, .044] });
  for (let i = 0; i < 40; i++) { const x = R.r(202.3, 213.9), l = R.r(.2, .8); k.mat('grass', { c: [.16, .17, .075] }).card([x, crown(x) + .05, 1.0], [R.r(-.05, .05), -l, .10], [.10, 0, 0], .1, .5, [0, .4, 1], R()); }
}
// ------------------------------------------------------------------ inside: a box, then a pipe one has to crawl through, then green light
function drain(L) {
  const k = L.k, R = rng(9); k.wet = .2; k.mat('conc', { c: [.105, .112, .104] }); k.bx(202.1, 206.2, F, F + 1.2, -1.0, -.85, B0); k.mat('conc', { c: [.125, .132, .122] }); k.bx(202.1, 206.2, F + 1.15, F + 1.30, -1, .97, { bev: .015 }); k.bx(212.3, 213.95, F + 1.2, F + 1.34, -1, .97, { bev: .015 }); k.bx(212.3, 213.95, F, F + 1.2, -1.0, -.85, B0);
  k.mat('blackM').bx(201.9, 214.1, F - .2, F + 1.4, -1.06, -1.0, B0);
  // the pipe: rings of concrete, cut lengthways
  for (let i = 0; i < 6; i++) { const x0 = 206.2 + i * 1.02, x1 = x0 + 1.0; k.mat('conc', { c: v3.mul([.118, .126, .116], R.r(.88, 1.1)) }); const ry = .47, rz = .92, cy = F + .36; k.surf(2, 12, (u, v) => { const a = lerp(Math.PI * .5, Math.PI * 1.5, v); return [lerp(x0, x1, u), cy + Math.sin(a) * ry * 1.0, Math.cos(a) * rz * .98]; }, { uv: [1, 2], flip: 1 }); k.bx(x0, x1, F + .82, F + .94, -.2, .97, { bev: .012 }); k.mat('blackM').bx(x1 - .012, x1 + .012, F + .81, F + .83, -.4, .94, B0); k.leak(x1 - .05, F + .8, -.80, .3, .6, .8); }
  for (const x of [206.2, 212.3]) k.mat('conc', { c: [.13, .137, .127] }).bx(x - .08, x + .08, F + .80, F + 1.32, -1, .975, { bev: .015 });
  // floor: silt with a thread of water in it, leaves washed in from the far side
  k.wet = .12; k.mat('mud', { c: [.058, .052, .042], r: .7 }).field(202, 214.3, -.9, 1.0, 50, 6, (x, z) => F + .012 + .02 * n2(x * 3, z * 3) + .06 * Math.pow(Math.abs(z), 3)); k.wet = 0; for (let i = 0; i < 90; i++) { const x = lerp(214.2, 206, Math.pow(R(), 2)), a = R() * 6; k.mat('leaf', { c: [.17, .14, .05] }).card([x, F + .04, R.r(-.7, .8)], [Math.cos(a) * .10, .01, Math.sin(a) * .10], [-Math.sin(a) * .05, 0, Math.cos(a) * .05], 0, 0, [0, 1, 0], R()); }
  for (let i = 0; i < 22; i++) { const x = R() < .4 ? R.r(202.4, 206) : R.r(210, 213.8), z = R.r(-.6, .9), P = [[x, roof(x) + .02, z]]; let y = roof(x); for (let j = 0; j < 4; j++) { y -= R.r(.05, .13); P.push([x + R.r(-.06, .06), y, z + R.r(-.05, .05)]); } k.mat('bark', { c: [.12, .095, .068] }); limb(k, P, R.r(.005, .012), .002, 4); }
  // on the wall by the way out, at the height of a child on her knees: the ring again, cut in with a stone, many times over
  for (const [x, y, r] of [[212.75, F + .62, .15], [213.15, F + .78, .10], [213.35, F + .48, .12], [212.95, F + .34, .07]]) { const N = 22; k.mat('paper', { c: [.30, .31, .28], r: .95 }); for (let i = 0; i < N; i++) { const a = i / N * TAU, b = (i + 1.05) / N * TAU, q = (t, w) => [x + Math.cos(t) * (r + w), y + Math.sin(t) * (r + w) * 1.05, -.842]; k.face([q(a, -.008), q(b, -.008), q(b, .010), q(a, .010)], [0, 0, 1]); } }
  k.shade(208.5, F + .05, -.4, 9, 1.6, .5, { n: 'y' });
}
// ------------------------------------------------------------------ grass as high as her chest
function meadow(L) {
  const k = L.k; k.wet = 0; cover(k, 'moss', { c: [.082, .108, .046] }, 214.1, 246, -100, 13); cover(k, 'dirt', { c: [.10, .09, .065] }, 171, 203, 3, 13, { lift: (x, z) => smooth(-.05, .3, fbm(x * .3, z * .3)), h: .05 });
  const A = (x0, x1, z0, z1, d, h, c, m) => grass(k, x0, x1, z0, z1, H, Math.round((x1 - x0) * (z1 - z0) * d), { h, c, m, hk: (x, z) => .82 + .5 * fbm(x * .35, z * .35) }); for (let x = 214.6; x < 243; x += 7.2) { const e = Math.min(243, x + 7.2), u = sat((x - 214) / 26), c = v3.lerp([.175, .195, .085], [.095, .145, .046], u), h = lerp(.95, .55, smooth(.55, 1, u)); A(x, e, -2.6, 2.0, 34, h, c); A(x, e, 2.0, 7, 15, h * 1.05, c); A(x, e, -9, -2.6, 16, h * 1.15, c); A(x, e, -26, -9, 5, h * 1.4, c); A(x, e, -52, -26, 1.3, 1.7, c); }
  // weeds on the strip, few: they have begun to come back
  grass(k, 172, 202, -9, 3, H, 260, { h: .24, c: [.14, .19, .06], keep: (x, z) => (Math.abs(z) < .5 ? .4 : 1) * smooth(170, 200, x) }); grass(k, 171, 202, 3, 9, H, 700, { h: .36, c: [.16, .18, .075] }); grass(k, 188, 203, -40, -9, H, 1300, { h: .55, c: [.16, .18, .080], keep: (x, z) => smooth(186, 203, x - z * .06) });
  ferns(k, 224, 243, -7, -1.5, H, 60, { s: .7 }); ferns(k, 226, 243, 1.2, 5, H, 40, { s: .6 });
}
// ------------------------------------------------------------------ and the trees. From the tower's slit one sees nothing else
function woods(L) {
  const k = L.k, R = rng(202), T = (kind, x, z, o = {}) => tree(k, x, H(x, z) - .05, z, { kind, f: H, lod: z > -8 ? 0 : z > -22 ? 1 : 2, roots: z > -8 ? 6 : 0, ...o });
  // the edge as one sees it from the wall: a dark line in the mist that does not end
  for (let i = 0; i < 64; i++) { const u = R(), z = lerp(-34, -96, Math.pow(u, .8)), x = 203 + R.r(-4, 40) + (-z - 34) * .12; tree(k, x, H(x, z) - .3, z, { kind: R() < .8 ? 'spruce' : 'pine', h: R.r(12, 22), lod: 2, lm: { c: [.045, .062, .036] } }); }
  // dead ones out in front, thin and tall, too much like what follows her
  for (const [x, z, h] of [[190.5, -31, 6.2], [195.6, -24, 7.2], [199.2, -36, 6.4], [204.8, -20, 7.6], [186.8, -44, 7], [212.4, -15, 8.2], [217.6, -10.4, 7.4]]) T('dead', x, z, { h, r: h * .017, lod: z > -22 ? 1 : 2, bark: ['bark', { c: [.082, .080, .074] }] });
  // then living ones, closer and closer
  for (const [kd, x, z, o] of [['birch', 218.8, -6.6, { h: 9.5 }], ['birch', 220.4, -7.6, { h: 11 }], ['oak', 224.8, -8.8, { h: 12 }], ['birch', 227.8, -4.6, { h: 11 }], ['oak', 231.6, -5.8, { h: 13 }], ['birch', 235.2, -3.6, { h: 12 }], ['spruce', 238.4, -6.2, { h: 19, lod: 1 }], ['oak', 241.6, -4.4, { h: 12 }], ['birch', 236.8, -9, { h: 13, lod: 1 }], ['spruce', 229.4, -13, { h: 20 }], ['spruce', 244.6, -8.4, { h: 20, lod: 1 }]]) T(kd, x, z, { leaf: 'leaf', ...o });
  for (let i = 0; i < 46; i++) { const u = R(), z = lerp(-9, -46, Math.pow(R(), .8)), x = lerp(222, 254, u) - (z + 9) * -.22; T(R() < .45 ? 'spruce' : R() < .5 ? 'oak' : 'birch', x, z, { lm: undefined, dark: u > .6 }); }
  for (let i = 0; i < 40; i++) { const x = lerp(217, 246, Math.pow(R(), .7)), z = R() < .75 ? R.r(-13, -2.8) : R.r(3.4, 6.5), w = R.r(1, 2.2) * lerp(.6, 1.1, sat((x - 217) / 24)); bush(k, x, H(x, z) - .12, z, w, w * R.r(.5, .8), { m: R() < .6 ? 'leaf' : 'leafD', c: undefined, stems: 0, n: 30 }); }
  // the last steps: stems over the path, and behind them it is dark
  for (let x = 236.4; x < 242.6; x += .8) arch(k, x, line(x), lerp(3.6, 2.7, sat((x - 236) / 6)), { n: 2 }); for (let i = 0; i < 14; i++) bush(k, 238.4 + i * .42, H(238.4 + i * .42, -2.6) - .1, -2.5 - (i % 3) * .5, 1.6, 1.3 + i * .05, { m: i % 3 ? 'leafD' : 'leaf', stems: 0 }); for (let i = 0; i < 7; i++) bush(k, 239.4 + i * .5, line(240) + 2.9 + (i % 2) * .5, -1.6 + (i % 3) * .7, 2.0, 1.3, { m: i % 2 ? 'leafD' : 'leaf', stems: 0 });
  for (const [x, z, w] of [[214.9, 2.3, 1.3], [216.2, 2.9, 1.7], [213.4, 3.1, 1.1]]) bush(k, x, H(x, z) - .1, z, w, w * .62, { m: 'leaf', stems: 0 });
  bough(k, [229.6, H(229.6, -4) + 5.6, -4], [1, -.12, .55], 4.2, { s: .26 }); bough(k, [238, H(238, -4) + 5.0, -4.2], [-1, -.05, .6], 4.2, { s: .26 }); mossOn(k, 226.2, H(226.2, -1.9) + .3, -1.9, 1.2, .7, .9, 60); boulder(k, 226.2, H(226.2, -1.9) + .1, -1.9, 1.3, .9, .9, { m: 'rock' }); stump(k, 221.6, H(221.6, -2.4), -2.4, .26, .6, { f: H });
  void clamp; void smooth; void damp; void fern; void roots; void ROAD; void Kit;
}
