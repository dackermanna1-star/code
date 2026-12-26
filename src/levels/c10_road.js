// The Verge, first part: out from under the bridge past the empty engine, up the bank, and along a motorway that nobody has driven on for years.
import { v3, quat, lerp, sat, clamp, smooth, rng, noise1, TAU } from '../math.js';
import { Kit, lamp } from '../kit.js';
import { car, bus, coat } from '../city.js';
import { loco, rails } from '../parts.js';
import { tree, grass, bush, ivy, roots, limb, reeds, boulder, fern } from '../nature.js';
import { mossOn } from './c11_dress.js';
import { birds } from './c11_life.js';
import { H, cover, line, bell, ROAD, POND, fbm, n2 } from './c10_land.js';
const B0 = { bev: 0 }, FRESH = [.120, .190, .050], PALE = [.235, .225, .150], y = (x, z) => H(x, z);
// how green it is: next to nothing at the bridge, a good deal at the wall
export const green = x => smooth(20, 200, x);

// what lives here: the lamp of the engine, birds on the sign
export function alive(L) { L.point([11.42, 3.22, -3.70], 2.4, .7, [1, .74, .42], { spec: .2 }); L.glow(15.7, 2.06, -5.3, 1.5, 1.5, .22, [1, .82, .55]); const Y = ROAD + 7.87; birds(L, [[GANTRY + .32, Y, -7.4], [GANTRY + .32, Y, -6.9], [GANTRY - .32, Y, -5.6], [GANTRY + .32, Y, -4.9], [GANTRY - .32, Y, -3.4], [GANTRY - .32, Y, -3.1], [GANTRY + .32, Y, -.6], [GANTRY - .32, Y, .8], [GANTRY + .32, Y, 1.5]], 41.5, { c: [.030, .032, .034], dir: 1, dz: -1.6, s: 2.1 }); }

export function road(L) { const k = L.k; k.wet = .30; bridge(L); lie(L); jam(L); gantry(L); pileup(L); through(L); crossing(L); far(L); weeds(L); front(L); k.wet = 0; }
// close to us, dark and out of focus, seldom: things that slid down the verge
function front(L) {
  const k = L.k; k.wet = 0; const put = (x, z, ry, t, o) => k.at([x, H(x, z) - .12, z], ry, q => q.at([0, 0, 0], 0, c => car(c, { dust: 1, glass: 'broken', burnt: 1, ...o }), 1, quat.mul(quat.z(t), quat.x(.12)))); put(68.6, 8.2, .35, -.08, { kind: 'sedan', seed: 91 }); put(35.0, 8.6, -.5, .05, { kind: 'hatch', seed: 92 });
  k.mat('black', { c: [.03, .032, .03] }); for (const x of [44.5, 60.5, 92.5, 104.5]) { const Y = H(x, 5.6); k.at([x, Y, 5.6], 0, q => { q.bx(-.055, .055, -.2, 1.0, -.03, .03, { bev: .01 }); q.mat('white', { c: [.30, .30, .28] }).bx(-.035, .035, .70, .82, .031, .034, B0); q.mat('black', { c: [.03, .032, .03] }); }, 1, quat.z(x * 37 % 1 * .3 - .15)); }
  for (const [x, z, w, h] of [[56.5, 7.6, 2.0, 1.0], [83.0, 8.0, 2.6, 1.2], [98.8, 7.4, 1.8, 1.0], [113.6, 7.4, 2.2, 1.1], [127.4, 7.8, 2.4, 1.2]]) bush(k, x, H(x, z) - .1, z, w, h, { m: 'leafD', c: [.030, .046, .020], n: 46, s: .55 });
  // a shopping trolley, on its side in the grass
  k.at([121.6, H(121.6, 6.0) + .30, 6.0], .5, q => { q.mat('steel', { c: [.07, .073, .072] }); const W = .46, D = .28, h0 = .30; for (let i = 0; i <= 8; i++) { const u = -W + i * W / 4; for (const s of [-1, 1]) q.beam([u, -h0, s * D * .8], [u * 1.12, h0, s * D], .012, .012, B0); q.beam([u, -h0, -D * .8], [u, -h0, D * .8], .010, .010, B0); } for (let j = 0; j <= 4; j++) { const v = lerp(-h0, h0, j / 4), e = 1 + (j / 4) * .12, d = lerp(D * .8, D, j / 4); for (const s of [-1, 1]) { q.beam([-W * e, v, s * d], [W * e, v, s * d], .012, .012, B0); q.beam([s * W * e, v, -d], [s * W * e, v, d], .012, .012, B0); } } q.cyl([-W * 1.4, h0 + .05, -D], [-W * 1.4, h0 + .05, D], .018, { seg: 7 }); for (const s of [-1, 1]) for (const x of [-.36, .36]) { q.beam([x, -h0, s * D * .8], [x, -h0 - .30, s * D * .9], .02, .02, B0); q.lathe([x, -h0 - .36, s * D * .9 - .02], [x, -h0 - .36, s * D * .9 + .02], [[0, .06], [1, .06], [1, 0]], 10); } }, 1, quat.mul(quat.x(1.35), quat.z(.1)));
}

// ------------------------------------------------------------------ under the bridge
function bridge(L) {
  const k = L.k, R = rng(11); k.wet = .15;
  // the abutment she comes out along, and the deck over it
  k.mat('conc', { c: [.17, .176, .170] }).wall(8, 9.4, 0, 4.3, -3.2, 1.2, []); k.wallX(9.4, -30, -3.2, -.2, 4.3, 1); k.leak(8.8, 4.3, -3.19, .9, 3.4, .8);
  k.mat('concDark', { c: [.120, .126, .124] }); k.bx(-8, 12.6, 4.3, 4.9, -46, 2.3, B0); k.mat('conc', { c: [.20, .206, .198] }); k.bx(12.2, 12.75, 4.12, 5.9, -46, 2.35, { bev: .03 }); k.bx(-8, 12.2, 4.9, 9.6, 2.0, 2.34, B0); for (let z = -44; z < 2; z += 3.4) { k.mat('concDark').bx(8, 12.2, 3.95, 4.3, z, z + .5, { bev: .02 }); }
  for (let i = 0; i < 9; i++) k.leak(12.76, 5.8, -1 - i * 1.6, 1.1, 1.6, .8, { n: 'x' }); for (let i = 0; i < 5; i++) k.leak(8.6 + i * .9, 5.6, 2.345, .7, 1.3, .7); k.mat('steel').rail([[12.45, 5.9, 2.1], [12.45, 5.9, -44]], 1.0, { gap: 2.2, bars: [.4, .7, 1] });
  // grass has got hold of the edge of the deck
  grass(k, 12.0, 12.8, -20, 2.3, () => 5.88, 170, { h: .34, c: PALE }); ivy(k, 12.8, 3.1, -9, 9, 2.8, { hang: 1, f: 'x', n: 16, c: [.05, .075, .032] });
  k.mat('concDark', { c: [.05, .053, .052] }).bx(7.62, 8.3, -.6, 4.4, 2.35, 3.1, { bev: .04 }); k.bx(7.2, 8.8, -.6, .30, 2.2, 3.3, { bev: .05 }); // a pier, right in front of us
  // the engine. It has stopped where the line ends; the door is open, and there is only a coat over the seat
  k.at([15.0, .04, -5.6], Math.PI / 2, q => loco(q)); const z = -4.09; k.mat('blackM').bx(11.05, 11.95, 1.35, 3.42, z - .01, z, B0); k.mat('steel', { c: [.13, .14, .145] }); k.bx(10.98, 11.05, 1.3, 3.5, z, z + .05, B0); k.bx(11.95, 12.02, 1.3, 3.5, z, z + .05, B0); k.bx(10.98, 12.02, 3.42, 3.5, z, z + .05, B0);
  k.at([10.98, 0, z + .03], .7, q => { q.mat('paint', { c: [.115, .125, .13], r: .5, g: .9 }).bx(-.92, 0, 1.35, 3.40, -.03, .03, { bev: .02 }); q.mat('glassD').bx(-.74, -.18, 2.4, 3.15, .03, .036, B0); }); k.mat('steel'); for (let i = 0; i < 4; i++) k.bx(11.1, 11.9, .30 + i * .30, .34 + i * .30, z, z + .26, B0); for (const X of [11.02, 11.98]) k.cyl([X, .3, z + .1], [X, 2.3, z + .1], .018, { seg: 6 });
  { const C = ['wool', { c: [.070, .095, .125] }]; k.mat('wool', { c: [.13, .062, .042] }).box(11.40, 1.74, z + .10, .50, .11, .36, { bev: .04 }); k.box(11.66, 2.02, z + .10, .09, .62, .34, { bev: .04, rz: -.10 }); k.mat('steel').cyl([11.42, 1.35, z + .1], [11.42, 1.70, z + .1], .035, { seg: 8 }); // the seat; the coat hangs round the back of it, as if somebody were coming back
    k.mat(...C).box(11.685, 2.10, z + .10, .17, .56, .42, { bev: .06, rz: -.10 }); k.lathe([11.60, 2.36, z + .10], [11.61, 2.45, z + .10], [[0, .12], [.5, .09], [1, .075], [1, .04]], 10); limb(k, [[11.64, 2.32, z + .31], [11.62, 2.10, z + .34], [11.55, 1.84, z + .33]], .055, .045, 8); k.box(11.70, 1.80, z + .10, .13, .20, .44, { bev: .05, rz: .06 }); }
  k.mat(lamp([1, .84, .58], 1.6)).cyl([15.62, 2.06, -5.64], [15.66, 2.06, -5.64], .20, { seg: 18 }); 
  // the line goes on a little and then under the earth that came down over it
  rails(k, [[-2, .02, -5.6], [13, .02, -5.6], [18, .02, -5.6], [22.5, .30, -5.8]]); k.mat('gravel', { c: [.115, .113, .106] }); cover(k, 'gravel', { c: [.125, .124, .116] }, 8, 20, -9, 4.5); k.wet = .3;
}
// ------------------------------------------------------------------ the ground
function lie(L) {
  const k = L.k, spots = (s, f, t) => (x, z) => smooth(t - .22, t + .22, fbm(x * f + s, z * f - s, 3)); k.wet = 0;
  cover(k, 'dirt', { c: [.105, .096, .074] }, 19, 32.6, -14, 11); cover(k, 'moss', { c: [.074, .094, .066] }, 16, 33, -14, 9, { lift: spots(3, .3, .0), h: .09 }); cover(k, 'dirt', { c: [.115, .110, .090] }, -12, 34, -100, -13.8); cover(k, 'dirt', { c: [.105, .100, .082] }, -12, 19.2, -14, -8.8);
  k.wet = .42; cover(k, 'asph', { c: [.135, .140, .140] }, 32.4, 101, -17.6, 3.6); k.wet = 0;
  cover(k, 'dirt', { c: [.100, .094, .070] }, 32, 101.2, 3.4, 13); cover(k, 'moss', { c: [.064, .088, .056] }, 32, 134, 3.3, 13, { lift: spots(6, .25, -.05), h: .08 }); cover(k, 'moss', { c: [.120, .128, .090] }, 24, 136, -100, -17.2); // the fields
  cover(k, 'moss', { c: [.066, .092, .054] }, 34, 101, -17, 3.4, { lift: (x, z) => Math.min(spots(8, .34, .24)(x, z) + .5 * smooth(1.2, 0, Math.abs(z + 8.5)), 1) * (Math.abs(z) < .9 ? .55 : 1), h: .05 });
  // the edges of the slabs, open and dark; where one has tipped, its broken side
  for (let x = 34; x < 101; x += 4) if (x < 45 || x > 55) k.decal(4, x + n2(x, 1) * .1, line(x) + .004, -2.2, .16, 11, [0, 0, 0], .8, { n: 'y' }); k.mat('conc', { c: [.17, .17, .16] }).bx(38.95, 39.5, ROAD - .3, ROAD + .155, -3.4, 2.6, { bev: .02 }); const R = rng(4); for (let i = 0; i < 20; i++) k.mat('asph').box(38.8 + R.r(-.5, .3), ROAD + .03, R.r(-3.4, 2.6), R.r(.08, .3), R.r(.05, .12), R.r(.08, .3), { ry: R() * 6, rz: R.r(-.3, .3), bev: .01 });
  // paint: lane marks and the edge line, worn through
  const mark = (x0, x1, z, w, a = 1) => { for (let x = x0; x < x1; x += .55) { const n = fbm(x * .7, z * 3, 3); if (n > .12) continue; const e = Math.min(x1, x + .55); k.mat('paper', { c: v3.mul([.42, .425, .40], a * (1 + n * .8)), r: .8 }); k.field(x, e, z - w / 2, z + w / 2, 1, 1, (X, Z) => H(X, Z) + .012); } };
  for (const z of [-3.7, -13.3]) for (let x = 33; x < 94; x += 8) mark(x, x + 3.2, z, .14); mark(33, 101, -7.1, .16); mark(33, 101, 2.4, .16); mark(33, 101, -9.9, .16); mark(33, 101, -16.9, .16); k.wet = .3;
}
// guard rail along x. gaps: where it is gone
function guard(k, x0, x1, z, s = 1, gaps = []) { const Y = x => H(x, z), out = x => gaps.some(g => x > g[0] && x < g[1]); k.mat('steel', { c: [.17, .176, .176], r: .55 }); for (let x = x0; x < x1; x += 2) { if (out(x)) continue; const sag = .05 * n2(x * .4, z); k.bx(x - .05, x + .05, Y(x) - .1, Y(x) + .72 + sag, z - .05 * s - .05, z - .05 * s + .05, B0); if (out(x + 1.9)) continue; for (const [dy, dz, h] of [[.66, .05, .10], [.56, .015, .10], [.46, .05, .10]]) k.beam([x, Y(x) + dy + sag, z + dz * s], [x + 2.02, Y(x + 2) + dy + .05 * n2((x + 2) * .4, z), z + dz * s], .03, h, B0); } }
// ------------------------------------------------------------------ all of them wanted out, on the same day. The other side is empty
function jam(L) {
  const k = L.k, R = rng(77), dull = [[.20, .21, .21], [.12, .125, .13], [.27, .27, .255], [.17, .075, .060], [.085, .105, .13], [.17, .165, .12], [.10, .125, .105], [.33, .33, .31]]; k.wet = .12;
  const put = (x, z, ry, o) => { const t = o.tilt || 0; k.at([x, H(x, z) - .02 + (o.dy || 0), z], ry, q => q.at([0, 0, 0], 0, c => car(c, { dust: 1, seed: Math.round(x * 7 + z * 13), c: R.pick(dull), ...o }), 1, quat.mul(quat.z(t), quat.x(o.roll || 0)))); k.shade(x, H(x, z) + .012, z, 5.0, 2.5, .75, { n: 'y' }); if (o.bare) return; const n = o.weeds ?? 1; grass(k, x - 2.4, x + 2.4, z - 1.1, z + 1.15, H, Math.round(46 * n), { h: .34, c: [.16, .185, .085], keep: (X, Z) => Math.abs(Z - z) > .75 || Math.abs(X - x) > 1.9 ? 1 : 0 }); if (n > 1.4) mossOn(k, x - .3, H(x, z) + 1.26, z, 2.4, .5, 1.3, 90, { lo: .7, c: [.085, .115, .036] }); };
  const kinds = ['sedan', 'hatch', 'estate', 'sedan', 'van', 'sedan', 'hatch']; let i = 0;
  for (const [z, x0, x1, skip] of [[-3.0 - .1, 36, 62, [[43.6, 48]]], [-5.7, 34, 63, []], [-3.4, 91.6, 94, []], [-5.8, 82, 95, []]]) for (let x = x0; x < x1; x += R.r(5.0, 6.4)) { if (skip.some(s => x > s[0] && x < s[1])) continue; const g = R(); put(x, z + R.r(-.22, .22), R.r(-.06, .06) + (g < .14 ? R.r(-.5, .5) : 0), { kind: kinds[i++ % kinds.length], weeds: .6 + x / 60, doors: [g > .5 ? R.r(.6, 1.1) : 0, R() > .55 ? R.r(.4, 1.1) : 0, R() > .8 ? .8 : 0, 0], glass: R() > .75 ? 'broken' : 'whole' }); }
  put(52.6, -2.5, .5, { kind: 'estate', seed: 3, dy: -.12, tilt: -.05, doors: [0, 1, 0, 0], bare: 1 }); // stands in the water
  k.at([48, H(48, -13.6), -13.4], .04, q => { q.mat('black'); }); // the other carriageway stays empty
  // what they left behind when they went on without the cars: a case, a child's seat, a pram
  k.mat('wood', { c: [.12, .078, .045], d: .3 }).box(41.6, line(41.6) + .2, -1.55, .64, .40, .2, { bev: .025, ry: .3, rx: -.1 }); k.mat('blue', { c: [.055, .09, .12] }).box(58.9 - 16, ROAD + .22, -1.9, .44, .40, .20, { bev: .03, ry: -.4 });
  guard(k, 33, 101, -7.55, 1, [[58, 61], [84.5, 88.5]]); guard(k, 33, 101, -9.45, -1, [[66, 73]]); guard(k, 33, 100, 3.25, -1, [[33, 37], [49, 55], [63, 78], [88, 101]]);
  for (const x of [37.5, 65.5, 93.5]) { const Y = H(x, -8.5), h = 10.5, a = x === 65.5 ? .10 : 0; k.mat('steel', { c: [.13, .137, .14] }); k.cyl([x, Y, -8.5], [x + a * h, Y + h, -8.5], .11, { r2: .06, seg: 9 }); for (const s of [-1, 1]) { const e = [x + a * h, Y + h + .35, -8.5 + s * 2.2]; k.beam([x + a * h, Y + h, -8.5], e, .07, .07, B0); k.box(e[0], e[1], e[2] + s * .3, .26, .11, .8, { bev: .03 }); } }
}
// ------------------------------------------------------------------ the big sign over the road. Its words have come off; the arrows are left
export const GANTRY = 46;
function arrow(k, x, yy, z, s, rot, c, n = 'z') { const cs = Math.cos(rot), sn = Math.sin(rot), P = (u, v) => { const a = (u * cs - v * sn) * s, b = (u * sn + v * cs) * s; return n === 'z' ? [x + a, yy + b, z] : [x, yy + b, z - a]; }, N = n === 'z' ? [0, 0, 1] : [-1, 0, 0]; k.mat('paper', { c, r: .7 }); k.face([P(-.5, -.11), P(.12, -.11), P(.12, .11), P(-.5, .11)], N); k.face([P(.12, -.32), P(.55, 0), P(.12, .32)], N); }
function gantry(L) {
  const k = L.k, x = GANTRY, Y = ROAD, h = 6.3, W = [.46, .47, .45], BL = [.040, .075, .105], R = rng(31); k.wet = .1; k.mat('steel', { c: [.15, .156, .156], r: .6 });
  for (const z of [-8.5, 4.4]) for (const d of [-.45, .45]) k.beam([x + d, Y - .6, z], [x + d * .7, Y + h + 1.5, z], .18, .18, B0); for (const yy of [h, h + 1.4]) for (const d of [-.32, .32]) k.beam([x + d, Y + yy, -9.2], [x + d, Y + yy, 4.8], .13, .13, B0); for (let i = 0; i < 12; i++) { const a = -8.5 + i * 1.08; for (const d of [-.32, .32]) k.beam([x + d, Y + h + (i % 2 ? 1.4 : 0), a], [x + d, Y + h + (i % 2 ? 0 : 1.4), a + 1.08], .06, .06, B0); k.beam([x - .32, Y + h, a], [x + .32, Y + h, a + .5], .05, .05, B0); }
  // two boards still hang there, one by a corner; they face those who drive out
  const board = (z0, z1, y0, y1, rx, p) => k.at([x - .52, Y + (y0 + y1) / 2, (z0 + z1) / 2], 0, q => { const w = z1 - z0, H2 = y1 - y0; q.mat('paint', { c: BL, r: .55, g: 1 }).box(0, 0, 0, .05, H2, w, { bev: .01 }); q.mat('paper', { c: W, r: .7 }); for (const s of [-1, 1]) { q.bx(-.034, -.028, s * (H2 / 2 - .09) - .03, s * (H2 / 2 - .09) + .03, -w / 2 + .06, w / 2 - .06, B0); q.bx(-.034, -.028, -H2 / 2 + .06, H2 / 2 - .06, s * (w / 2 - .09) - .03, s * (w / 2 - .09) + .03, B0); } p(q, w, H2); for (let i = 0; i < 7; i++) q.leak(-.036, H2 / 2 - R() * .5, R.r(-w / 2, w / 2), R.r(.3, .9), R.r(.8, 1.8), .8, { n: 'X', rust: R() > .5 }); }, 1, quat.x(rx));
  // where the letters were the paint is less faded: rows of blank scars
  const scars = (q, w, H2, z0, rows) => { for (let r = 0; r < rows; r++) { let a = z0; while (a < w / 2 - .7) { const l = R.r(.25, .9); if (R() > .2) q.decal(0, -.036, H2 * .22 - r * .52, a + l / 2, l, .34, [.10, .15, .18], .55, { n: 'X' }); a += l + .16; } } };
  board(-7.6, -2.9, h - 1.1, h + 1.9, 0, (q, w, H2) => { arrow(q, -.035, -.72, -1.4, 1.0, Math.PI / 2, W, 'X'); arrow(q, -.035, -.72, .9, 1.0, Math.PI / 2, W, 'X'); scars(q, w, H2, -w / 2 + .5, 2); }); board(-2.2, 2.4, h - 1.5, h + 1.3, .16, (q, w, H2) => { arrow(q, -.035, .1, -1.2, 1.3, .85, W, 'X'); scars(q, w, H2, -.4, 3); });
  // the third came down long ago; it leans on the rail, and points where they were all going
  k.at([39.6, H(39.6, -7.0) + 1.22, -7.18], .06, q => { q.mat('paint', { c: BL, r: .55, g: 1 }).box(0, 0, 0, 5.2, 2.5, .06, { bev: .01 }); q.mat('paper', { c: W, r: .7 }); for (const s of [-1, 1]) { q.bx(-2.5, 2.5, s * 1.15 - .03, s * 1.15 + .03, .031, .037, B0); q.bx(s * 2.5 - .03, s * 2.5 + .03, -1.15, 1.15, .031, .037, B0); } arrow(q, 1.35, .05, .04, 1.7, 0, W); for (let r = 0; r < 2; r++) { let a = -2.2; while (a < .1) { const l = R.r(.25, .7); q.decal(0, a + l / 2, .42 - r * .62, .036, l, .36, [.10, .15, .18], .5); a += l + .16; } } for (let i = 0; i < 6; i++) q.leak(R.r(-2.4, 2.4), 1.2, .04, R.r(.3, 1), R.r(1, 2.2), .8); }, 1, quat.mul(quat.y(.06), quat.mul(quat.z(-.05), quat.x(-.20))));
  bush(k, 37.6, H(37.6, -6.9) - .05, -6.7, 1.3, .8, { m: 'leafD', c: [.055, .085, .034] }); bush(k, 41.9, H(41.9, -6.9) - .05, -6.8, 1.0, .6, { m: 'leaf', c: [.10, .15, .045] });
}
// ------------------------------------------------------------------ the pile-up that nobody cleared
function pileup(L) {
  const k = L.k, R = rng(19), Y = ROAD; k.wet = .12;
  // the trailer has gone over on its side and lies on what was beside it; we see it from below
  const lie = (c) => k.at([69.7, Y + 1.70, -.62], 0, c, 1, quat.z(.0132)), sk = ['corr', { c: [.235, .240, .225], m: 0, r: .7 }], fr = ['rustD', { c: [.070, .058, .050] }];
  lie(q => { q.mat(...sk); q.bx(-5.3, 5.3, -1.25, 1.25, -1.35, 1.10, { bev: .03 }); q.mat('steel', { c: [.12, .125, .12] }); for (const s of [-1, 1]) q.bx(-5.32, 5.32, s * 1.25 - .06, s * 1.25 + .06, .98, 1.16, B0); q.mat('woodD').bx(-5.25, 5.25, -1.2, 1.2, 1.10, 1.13, B0); q.mat(...fr); for (const s of [-.45, .45]) q.ibeam([-5.2, s, 1.30], [5.2, s, 1.30], .14, .30); for (let i = 0; i < 14; i++) q.bx(-5 + i * .77 - .03, -5 + i * .77 + .03, -1.18, 1.18, 1.13, 1.22, B0);
    // three axles, on end now; the wheels still turn if you push them
    for (const x of [-4.1, -2.9, -1.7]) { q.mat('rustD').cyl([x, -1.05, 1.62], [x, 1.05, 1.62], .07, { seg: 8 }); for (const s of [-1, 1]) { q.mat('rub', { c: [.030, .031, .031] }).lathe([x, s * .74, 1.62], [x, s * 1.16, 1.62], [[0, .30], [0, .46], [.12, .50], [.88, .50], [1, .46], [1, .30], [.8, .28]], 20); q.mat('rust').lathe([x, s * .9, 1.62], [x, s * 1.12, 1.62], [[0, .28], [.6, .27], [.7, .12], [1, .10], [1, 0]], 14); } } q.mat('black').box(1.2, -.2, 1.5, 1.0, .8, .5, { bev: .06 }); q.mat('steel').cyl([2.6, -.5, 1.55], [3.7, -.5, 1.55], .22, { seg: 14 }); for (const s of [-.6, .6]) q.beam([4.0, s, 1.2], [4.0, s, 2.1], .10, .10, B0);
    // the doors at the back have sprung open, and what was inside has run out: shoes? No: paper, cartons, all grey now
    q.mat('blackM').bx(-5.34, -5.31, -1.1, 1.1, -1.25, 1.0, B0); for (let i = 0; i < 8; i++) q.leak(R.r(-5, 5), 1.2, 1.17, R.r(.4, 1.2), R.r(1, 2.2), .7, { rust: 1 }); });
  k.at([64.35, Y + .5, -.9], 0, q => { q.mat(...sk).bx(-.02, 2.35, -.03, .03, -1.0, 1.0, { bev: .01 }); }, 1, quat.mul(quat.y(1.2), quat.z(.5))); for (let i = 0; i < 26; i++) k.mat('card', { c: [.17, .145, .11] }).box(R.r(62.0, 65.2), Y + R.r(.05, .16), R.r(-3.2, -1.2), R.r(.2, .5), R.r(.08, .3), R.r(.2, .45), { ry: R() * 6, rz: R.r(-.4, .4), bev: .01 });
  // what it lies on
  const flat = (x, z, ry, o, s) => k.at([x, Y - .02, z], ry, q => { const q0 = q.xf; q.xf = { ...q0 }; car(q, { dust: 1, glass: 'broken', ...o }); q.xf = q0; }, s); flat(66.6, .55, .12, { kind: 'sedan', seed: 8, c: [.16, .055, .045], blocks: 1 }, .40); flat(72.0, .75, 3.0, { kind: 'hatch', seed: 9, c: [.20, .20, .19], blocks: 1 }, .42);
  k.mat('paint', { c: [.17, .055, .045], r: .7, g: 1 }); k.bx(65.0, 68.6, Y + .05, Y + .46, -1.5, .95, { bev: .10, rz: .02 }); k.mat('paint', { c: [.20, .20, .19], r: .7, g: 1 }); k.bx(70.2, 74.6, Y + .05, Y + .48, -1.6, .85, { bev: .12, rz: -.02 }); k.mat('blackM').bx(64.6, 74.9, Y, Y + .42, -1.9, .4, B0); for (const [x, z] of [[65.6, .95], [68.0, .97], [70.9, .88], [73.9, .86]]) { k.mat('rub'); k.lathe([x, Y + .22, z - .09], [x, Y + .22, z + .09], [[0, .12], [0, .28], [.15, .30], [.85, .30], [1, .28], [1, .14]], 16); }
  // the tractor, on its side too, nose to the forest: we look at its belly
  k.at([78.0, Y + 1.18, -.75], 0, q => {
    const c = ['paint', { c: [.075, .125, .115], r: .55, g: 1 }], dk = ['black', { c: [.030, .032, .032] }], R2 = rng(4); q.mat(...c); q.bx(-1.3, 1.15, -1.15, 1.17, -1.3, 1.10, { bev: .10 }); q.bx(-1.25, .5, -1.05, 1.08, -1.95, -1.25, { bev: .14 }); q.mat('glassD', { c: [.03, .036, .038], r: .15 }).bx(1.15, 1.165, -.95, .95, -1.05, .1, B0); q.mat('glassD').bx(-.55, .35, 1.17, 1.18, -.95, -.1, B0);
    q.mat(...dk).bx(-1.18, 1.03, -1.02, 1.04, 1.10, 1.13, { bev: .01 }); q.mat('steel', { c: [.11, .115, .11] }).bx(1.10, 1.26, -1.12, 1.12, .62, 1.12, { bev: .04 }); q.mat('rustD', { c: [.070, .060, .052] }); for (const s of [-.42, .42]) q.ibeam([-2.1, s, 1.26], [1.1, s, 1.26], .16, .10); for (const x of [-1.7, -.9, .9]) q.bx(x - .05, x + .05, -.42, .42, 1.18, 1.30, B0);
    q.mat(...dk).box(-.15, 0, 1.28, .95, .52, .42, { bev: .09 }); q.mat('steel', { c: [.13, .13, .125] }).cyl([-.6, .1, 1.40], [-1.9, .1, 1.42], .05, { seg: 9 }); q.cyl([-.85, .72, 1.28], [-.05, .72, 1.28], .20, { seg: 14 }); q.mat('rub').cable([-.5, -.4, 1.4], [-1.9, -.3, 1.4], .1, .02, 7); q.cable([.2, .3, 1.45], [1.05, .1, 1.3], .08, .016, 6);
    q.mat('rustD', { c: [.070, .060, .052] }).cyl([.58, -.95, 1.42], [.58, .95, 1.42], .07, { seg: 9 }); for (const s of [-1, 1]) { q.mat('rub', { c: [.030, .031, .031] }).lathe([.58, s * .74, 1.42], [.58, s * 1.12, 1.42], [[0, .30], [0, .48], [.12, .52], [.88, .52], [1, .48], [1, .30], [.8, .28]], 22); q.mat('rust').lathe([.58, s * .85, 1.42], [.58, s * 1.10, 1.42], [[0, .28], [.6, .27], [.7, .12], [1, .1], [1, 0]], 14); } for (let i = 0; i < 6; i++) q.leak(R2.r(-1.1, .9), 1.0, 1.132, R2.r(.3, .7), R2.r(.9, 1.9), .7, { rust: i % 2 });
  }, 1, quat.z(-.045));
  k.at([75.9, Y - .02, .1], .25, q => car(q, { kind: 'hatch', seed: 14, c: [.26, .26, .24], dust: 1, glass: 'broken' }), .62); k.mat('paint', { c: [.26, .26, .24], r: .7, g: 1 }).box(75.95, Y + .62, -.1, 2.1, .46, 1.5, { bev: .16, rz: -.03 }); // crushed between the two
  k.at([81.5, Y - .02, 0], 0, q => car(q, { kind: 'estate', seed: 21, c: [.085, .105, .13], dust: 1, glass: 'broken' }));
  // the ones behind it, every which way
  for (const [x, z, ry, o] of [[63.4, -4.3, .5, { kind: 'sedan', roll: .0 }], [67.6, -5.2, -.35, { kind: 'van', c: [.30, .30, .28] }], [72.8, -4.6, 1.2, { kind: 'sedan', burnt: 1, glass: 'broken' }], [77.2, -5.6, .2, { kind: 'estate' }], [70.6, -7.0, .9, { kind: 'hatch', burnt: 1, glass: 'broken', up: 1.1, t: .22 }], [81.6, -3.4, -.5, { kind: 'hatch' }], [84.4, -5.9, .12, { kind: 'sedan', doors: [1, 0, 0, 0] }]]) { k.at([x, H(x, z) - .02 + (o.up || 0), z], ry, q => q.at([0, 0, 0], 0, c => car(c, { dust: 1, seed: Math.round(x * 3), ...o }), 1, quat.mul(quat.z(o.t || 0), quat.x(o.roll || 0)))); k.shade(x, H(x, z) + .014, z, 5, 3, .7, { n: 'y' }); }
  k.litter(61, 85, -6, 2.4, Y + .006, 90, { paper: .2, rm: 'glassD' }); for (const [x, w] of [[69.5, 13], [78, 4], [81.5, 5]]) k.shade(x, Y + .016, 0, w, 4.6, .8, { n: 'y' });
  // what has grown over it since
  grass(k, 62, 85, -3.2, 2.6, H, 520, { h: .40, c: [.15, .18, .075], keep: (x, z) => Math.abs(z) < .5 ? .1 : .5 + fbm(x * .5, z * .5) }); ivy(k, 72.6, Y + .4, .50, 4.4, 2.5, { hang: 1, n: 24, c: [.055, .088, .034] }); ivy(k, 78.4, Y + .2, 1.02, 2.4, 2.4, { n: 20, c: [.060, .095, .036] }); for (const [x, z, w] of [[64.2, -2.6, 1.6], [76.0, -2.4, 1.5], [79.9, 1.6, .9], [83.6, -1.9, 1.3], [70.2, 1.75, .8]]) bush(k, x, H(x, z) - .08, z, w, w * .7, { m: R() > .5 ? 'leaf' : 'leafD', c: [.075, .118, .040] }); mossOn(k, 69.6, Y + 2.92, -.7, 8.6, .16, 1.9, 420, { lo: .8, c: [.090, .120, .040] });
}
// ------------------------------------------------------------------ the first thing that is green for its own sake: a tree that did not go round
function through(L) {
  const k = L.k, x = 87.3, z = -2.5, Y = H(x, z); k.wet = .1; k.at([x + .1, Y + .10, z], -.13, q => q.at([0, 0, 0], 0, c => car(c, { kind: 'sedan', seed: 31, c: [.22, .215, .19], dust: 1, glass: 'broken', doors: [0, 0, 0, 0] }), 1, quat.mul(quat.z(.075), quat.x(.05)))); k.shade(x, Y + .02, z, 5.4, 3, .8, { n: 'y' });
  tree(k, x - .28, Y - .1, z + .06, { kind: 'oak', h: 11.5, r: .25, lod: 0, f: H, lean: [.10, 0, .05], b0: .34, leaf: 'leaf', lm: { c: [.150, .225, .060] }, dens: 1.15, bark: ['bark', { c: [.135, .125, .105] }], roots: 9 });
  roots(k, x - .2, H(x, -.4) - .06, -.9, .30, 7, { f: H, len: 3.1, a: .6 }); for (const [a, b, r] of [[85.4, -.2, .07], [86.6, .35, .09], [88.6, -.1, .08], [89.4, .6, .05]]) { const P = []; for (let i = 0; i <= 5; i++) { const X = lerp(x, a, i / 5), Z = lerp(-2, b + .7, i / 5) + .18 * Math.sin(i * 2 + a); P.push([X, H(X, Z) + r * .25, Z]); } k.mat('bark', { c: [.125, .115, .098] }); limb(k, P, r * 1.4, r * .5, 7); }
  // the road has come up in plates
  const R = rng(8); for (let i = 0; i < 26; i++) { const X = R.r(84.4, 90.8), Z = R.r(-3.6, 2.6), s = R.r(.3, .9); if (Math.abs(Z) < .55) continue; k.mat('asph', { c: [.12, .125, .125] }).box(X, H(X, Z) + .05, Z, s, .09, s * R.r(.6, 1.1), { ry: R() * 6, rz: R.r(-.28, .28), rx: R.r(-.2, .2), bev: .012 }); } grass(k, 84, 91.4, -5, 2.8, H, 620, { h: .32, c: [.13, .19, .055], keep: (X, Z) => .35 + fbm(X * .6, Z * .6) }); for (let i = 0; i < 16; i++) { const X = R.r(84.4, 90.6), Z = R.r(-4.4, 2.4); if (Math.abs(Z) < .6) continue; fern(k, X, H(X, Z), Z, R.r(.3, .55), { c: [.095, .150, .040] }); }
  k.mat('leaf', { c: [.13, .19, .05] }); for (let i = 0; i < 90; i++) { const X = x + R.r(-3.6, 3.4), Z = R.r(-4.5, 2.2), a = R() * 6; k.card([X, H(X, Z) + .015, Z], [Math.cos(a) * .10, .012, Math.sin(a) * .10], [-Math.sin(a) * .05, 0, Math.cos(a) * .05], 0, 0, [0, 1, 0], R()); }
}
// ------------------------------------------------------------------ stripes for people to cross by. On the other side there is a field
function crossing(L) {
  const k = L.k, x0 = 95.4, x1 = 98.8; k.wet = .2; for (let z = 3.0; z > -17.4; z -= 1.12) { if (Math.abs(z + 8.5) < 1.3) continue; for (let x = x0; x < x1 - .01; x += .34) { const n = fbm(x * .9 + z, z * 1.7, 3); if (n > .20) continue; k.mat('paper', { c: v3.mul([.50, .505, .48], 1 + n * .7), r: .75 }); k.field(x, x + .345, z - .30, z + .30, 1, 2, (X, Z) => H(X, Z) + .014); } }
  // the two lights for whoever wants to go over
  for (const [x, z] of [[99.4, -7.9], [94.9, -17.8]]) { const Y = H(x, z); k.mat('steel', { c: [.10, .106, .106] }).cyl([x, Y - .2, z], [x, Y + 2.9, z], .055, { seg: 9 }); k.mat('black').box(x, Y + 2.62, z + .10, .34, .74, .22, { bev: .03 }); k.mat('yellow', { c: [.30, .22, .05] }).box(x, Y + 1.15, z + .09, .12, .18, .10, { bev: .02 }); }
}
// ------------------------------------------------------------------ what lies behind: fields, wires, and the city they came from
function far(L) {
  const k = L.k, R = rng(3); k.wet = 0;
  // the city, small already: it stands in the haze to the left
  for (let i = 0; i < 44; i++) { const x = -74 + i * 2.7 + R.r(-2, 2), z = R.r(-100, -84), h = (6 + 17 * Math.pow(R(), 1.6)) * (1 - .55 * sat((x + 20) / 60)), w = R.r(2.6, 6.5); k.mat('concDark', { c: [.075, .082, .086] }).bx(x - w / 2, x + w / 2, -4, h, z - 3, z + 3, B0); if (R() < .5) k.bx(x - w * .2, x + w * .15, h, h + R.r(.6, 1.8), z - 1, z + 1, B0); if (R() < .4) k.bx(x + w * .3, x + w * .3 + .16, h, h + R.r(1.5, 4), z, z + .16, B0); }
  for (const [x, z, h] of [[-22, -64, 34], [-6, -88, 30]]) { k.mat('concDark', { c: [.07, .077, .08] }); k.cyl([x, 0, z], [x, h, z], 1.5, { r2: 1.0, seg: 14 }); }
  // dead trees along the fields, wide apart
  for (let i = 0; i < 30; i++) { const x = R.r(20, 104), z = R.r(-64, -22), h = R.r(5, 10); if (Math.abs(x - 98.2) < 3) continue; tree(k, x, H(x, z) - .1, z, { kind: 'dead', h, lod: z > -30 ? 1 : 2, r: h * .018, bark: ['bark', { c: [.085, .084, .078] }] }); } for (let i = 0; i < 26; i++) { const x = R.r(24, 104), z = R.r(-52, -18.5), w = R.r(1.2, 3); if (Math.abs(x - 98.2) < 3) continue; bush(k, x, H(x, z) - .1, z, w, w * .55, { m: 'leafD', c: [.075, .082, .046], n: 12, s: .5, stems: 0 }); }
}
// ------------------------------------------------------------------ what pushes up between: more of it with every hundred metres
function weeds(L) {
  const k = L.k, joint = (x, z) => { const a = Math.abs((x - 34) / 4 - Math.round((x - 34) / 4)) * 4, b = Math.min(Math.abs(z + 3.7), Math.abs(z + .15) + .35, Math.abs(z + 7.2), Math.abs(z - 2.6), Math.abs(z + 13.4)); return Math.max(smooth(.24, .04, a), smooth(.26, .04, b)); };
  const G = x => lerp(.35, 1, smooth(34, 100, x)); for (let x = 33; x < 101; x += 11) { const e = Math.min(101, x + 11), c = [lerp(.19, .13, G(x)), .185, .08]; const keep = (X, Z) => Math.abs(X - 50) < 6.6 && Z > -8 ? 0 : Math.min(1, joint(X, Z) * .9 + sat(fbm(X * .32, Z * .4) * 3 - .7) * .6) * G(X) * (Math.abs(Z) < .5 ? .6 : 1); grass(k, x, e, -7.2, 3.3, H, 2300, { h: .27, c, keep }); grass(k, x, e, -17.6, -9.6, H, 900, { h: .32, c, keep }); grass(k, x, e, -9.6, -7.2, H, 420, { h: .62, c: [.19, .19, .10] }); grass(k, x, e, 3.2, 9, H, 520, { h: .55, c: [.17, .175, .085] }); grass(k, x, e, -34, -17.4, H, 560, { h: .9, c: [.20, .19, .115] }); }
  grass(k, 18.6, 33, -9, -.7, H, 1300, { h: .40, c: [.20, .19, .105], keep: (x, z) => .35 + fbm(x * .4, z * .4) + (x > 24 ? .3 : 0) }); grass(k, 19, 33, .7, 6, H, 700, { h: .36, c: [.20, .19, .105], keep: (x, z) => .35 + fbm(x * .4, z * .4) }); grass(k, 15, 33, -14, -8, H, 700, { h: .6, c: [.21, .195, .12] });
  // the very first: a handful of blades in the ballast, bright
  grass(k, 13.4, 14.5, -1.5, -.6, H, 34, { h: .22, c: FRESH }); grass(k, 16.2, 18.4, -2.6, -.9, H, 60, { h: .22, c: FRESH }); grass(k, 21, 24, -2.2, -.8, H, 70, { h: .26, c: FRESH }); fern(k, 15.6, .02, -1.4, .34, { c: [.10, .165, .045] });
  for (const [x, z, h] of [[21.6, -3.6, 3.2], [24.8, -5.2, 4.6], [27.4, -3.4, 3.6], [19.4, -7.6, 4.4], [29.4, -7.4, 5]]) tree(k, x, H(x, z) - .05, z, { kind: 'birch', h, r: .035 + h * .004, lod: 1, f: H, leaf: 'leaf', lm: { c: FRESH }, dens: .35 });
  const R = rng(41); for (let i = 0; i < 12; i++) { const x = R.r(20, 32), z = R.r(-11, -4); boulder(k, x, H(x, z) + .08, z, R.r(.3, 1), R.r(.2, .6), R.r(.3, .8), { m: 'rock', c: [.13, .13, .12] }); }
  reeds(k, 46.5, 47.8, -4.2, -1.4, 3.05, 60, { h: 1.1, c: [.20, .20, .11] }); reeds(k, 53.6, 55.2, -6.2, -3.6, 3.1, 70, { h: 1.2, c: [.19, .20, .10] }); void POND; void bell; void TAU; void clamp; void noise1; void bus; void PALE;
}
