// The passages between chapters. Both sides call the same drawing, so the join can never show: `enter(L)` first thing in a chapter, `leave(L)` for its end.
// Each neck is 8 m on either side of the join, enclosed and dark enough that nothing beyond it can be seen from the other chapter.
import { noise1, rng, TAU } from './math.js';
import { lamp } from './kit.js';
import * as N from './nature.js';
import * as B from './bits.js';
import { pipes } from './parts.js';
import { coat } from './city.js';
export const NECK = 8;
const box = (floor, wall, ceil, h, zb, surf, o = {}) => ({ floor, wall, ceil, h, zb, surf, ...o });
export const KIND = {
  brick: box('concDark', 'brickDark', 'concDark', 2.7, -2.2, 'conc'), hall: box('concDark', 'plasterD', 'concDark', 2.7, -2.2, 'conc'), tin: box('plate', 'corrD', 'corrD', 2.6, -2.0, 'metal'), stair: box('concDark', 'conc', 'concDark', 2.7, -2.2, 'conc'),
  drain: box('brickDark', 'brickDark', 'brickDark', 2.4, -2.0, 'conc', { wet: 1 }), tiled: box('concDark', 'tileD', 'concDark', 2.7, -2.2, 'conc'), service: box('tileD', 'plasterD', 'concDark', 2.7, -2.2, 'conc'), wagon: box('woodD', 'woodD', 'woodD', 2.45, -1.35, 'wood'),
  under: box('gravel', 'conc', 'concDark', 4.2, -3.2, 'gravel'), thicket: { h: 2.6, surf: 'leaf', grow: 1 }, cleft: { h: 2.5, surf: 'rock', rock: 1 }, culvert: box('mud', 'corrD', 'corrD', 2.2, -1.4, 'mud', { round: 1 }), roots: { h: 2.3, surf: 'mud', root: 1 }, dark: { h: 0, surf: 'rock', dark: 1 },
};
// x0..x1 local, y the floor. Floor, roof and their collision; no lights (the chapter may add its own)
export function neck(L, kind, x0, x1, y) {
  const q = KIND[kind], k = L.k, R = k.R, ox = L.ox, h = q.h; L.line([[x0, y], [x1, y]], { surf: q.surf }); if (h) L.solid(x0, x1, y + h, y + h + .5, { climb: false });
  const W0 = k.wet; if (q.wet) k.wet = .6;
  if (q.floor) {
    k.mat(q.floor).floor(x0, x1, q.zb, 2.2, y); k.mat(q.wall); if (q.round) { for (let x = x0; x < x1 - .01; x += .8) k.bx(x, x + .8, y - .1, y + h, q.zb - .3, q.zb, { bev: 0 }); } else k.wall(x0, x1, y, y + h, q.zb, .3, []); k.mat(q.ceil).ceil(x0, x1, q.zb, 2.2, y + h); for (let i = 0; i < 5; i++) { k.leak(R.r(x0, x1), y + h, q.zb + .006, R.r(.5, 1.5), R.r(.6, 2), R.r(.3, .7)); k.stain(R.r(x0, x1), y + R.r(.1, .8), q.zb + .007, R.r(.8, 2), R.r(.5, 1.1), R.r(.3, .6)); } k.shade((x0 + x1) / 2, y + h, q.zb + .008, x1 - x0, 1.2, .7);
    k.mat('blackM').face([[x0, y - 3, 2.2], [x1, y - 3, 2.2], [x1, y - .015, 2.2], [x0, y - .015, 2.2]], [0, 0, 1]); k.face([[x0, y + h, 2.2], [x1, y + h, 2.2], [x1, y + h + 5, 2.2], [x0, y + h + 5, 2.2]], [0, 0, 1]);
    if (kind === 'wagon') for (let x = Math.ceil(x0); x < x1; x += 1.6) { k.mat('wood').bx(x - .05, x + .05, y, y + h, q.zb, q.zb + .07); k.bx(x - .05, x + .05, y + h - .12, y + h, q.zb, 2.2); }
  } else {
    // ground and rock are a function of the world position, so both halves meet
    const f = (x, z) => y + (Math.abs(z) < .8 ? 0 : (Math.abs(z) - .8) * (z < 0 ? .16 : -.10)) + noise1((x + ox) * .9 + z * 1.7) * .035 * Math.min(1, Math.abs(z)); k.mat(q.dark || q.rock ? 'rockD' : 'mud'); k.field(x0, x1, -4, 2.4, Math.round((x1 - x0) / .5), 10, f); k.mat('blackM').face([[x0, y - 4, 2.4], [x1, y - 4, 2.4], [x1, y - .2, 2.4], [x0, y - .2, 2.4]], [0, 0, 1]);
    if (q.rock) { N.cliff(k, x0, x1, y - .4, y + h + 1, -1.7, { m: 'rockD', amp: .35 }); k.mat('rockD').bx(x0, x1, y + h, y + h + .6, -2.4, 1.3, { bev: .1 }); for (let x = x0 + .5; x < x1; x += 1.1) N.boulder(k, x, y + h + .1, R.r(-1, .6), R.r(1.2, 1.9), R.r(.5, .8), R.r(1.0, 1.6), { m: 'rockD' }); k.mat('blackM').face([[x0, y + h + .3, 1.4], [x1, y + h + .3, 1.4], [x1, y + h + 7, 1.4], [x0, y + h + 7, 1.4]], [0, 0, 1]); }
    if (q.grow || q.root) { for (let x = x0 + .3; x < x1; x += q.root ? .55 : .8) { const z = R.r(-1.5, -1.0); if (q.root) { N.limb(k.mat('barkD'), [[x, y - .1, z], [x + R.r(-.3, .3), y + h * .5, z + R.r(-.2, .1)], [x + R.r(-.5, .5), y + h + .1, R.r(-.9, .1)], [x + R.r(-.6, .6), y + h + .25, 1.3]], R.r(.05, .16), R.r(.03, .08)); } else { N.bush(k, x, y - .05, z - .3, R.r(1.4, 2.0), R.r(1.6, 2.5), {}); N.bush(k, x + .3, y + h - .1, R.r(-.6, .4), R.r(1.3, 1.9), R.r(.8, 1.2), { stems: 1 }); } } k.mat('blackM').bx(x0, x1, y + h + .15, y + h + 6, -2.6, 1.2, { bev: 0 }); k.bx(x0, x1, y - .5, y + h + .5, -3.4, -2.4, { bev: 0 }); }
  }
  k.wet = W0; return L;
}
// The same circle in every passage that has a wall to draw on, by the same small hand, and each time larger: a palm wide under the baths, taller than she is when she comes back
const RING = [0, .08, .11, .16, .21, .28, .36, .45, .50, .85, 0, 0, 0, 0, 0, 0, 1.55, 1.12];
export function ring(k, x, y, z, r, R, o = {}) { const n = Math.max(18, Math.round(r * 40)), t = o.t || 2 + Math.min(3, Math.round(r * 3)); k.mat('paper', { c: o.c || [.36, .37, .35], g: .5 }); for (let j = 0; j < t; j++) { const e = R.r(-.05, .05), q = r * (1 + R.r(-.035, .035)), ox = R.r(-.03, .03) * r, s = R() * TAU, l = Math.round(n * R.r(.8, 1.08)); for (let i = 0; i < l; i++) { if (R() < .10) continue; const a = s + i / n * TAU, b = a + 1.06 / n * TAU, w = R.r(.004, .0085) * (.7 + r * .5), g = 1 + .03 * Math.sin(a * 3 + j * 2), p = (A, Q) => [x + ox + Math.cos(A) * Q * (1 + e) * g, y + Math.sin(A) * Q * (1 - e) * g, z + .008 + j * .0012]; k.face([p(a, q - w), p(a, q + w), p(b, q + w), p(b, q - w)], [0, 0, 1]); } } }
// what stands about in them, and a lamp where there was none. Its own dice, so that nothing in the chapter behind it moves. J is the join, s = 1 on the side she comes out
const LAMP = { 1: [2.6, [1, .74, .44], 7], 2: [2.4, [.96, .86, .66], 6], 3: [2.4, [.72, .84, .92], 8], 5: [2.6, [.62, .80, .86], 5], 6: [2.8, [.66, .90, .78], 7], 7: [2.6, [.82, .94, .84], 6], 9: [3.0, [.62, .74, .84], 9], 16: [-3.0, [1, .62, .34], 7], 17: [2.2, [1, .70, .42], 8] };
const FAR = { 3: [.70, .80, .88], 4: [.70, .88, .80], 5: [.58, .74, .80], 6: [.62, .84, .74], 7: [.80, .90, .82], 9: [.60, .70, .80], 16: [.95, .60, .40], 17: [.62, .72, .84] }; // what still glows on the leaving side
const GAP = { 11: [[-3.2, 3.4], [.46, .60, .78], 9], 12: [[-2.6], [.44, .60, .74], 7], 13: [[-3, 3.6], [.44, .56, .74], 8], 15: [[-3.4, 3.2], [1, .56, .38], 8] };
export function life(L, kind, n, J, y, s) {
  const q = KIND[kind], k = L.k, R0 = k.R, W0 = k.wet, R = k.R = rng(n * 71 + s * 13 + 5), h = q.h, zb = q.zb ?? -1.7, has = u => s > 0 ? u > .3 : u < -.3, at = (u, f) => { if (has(u)) f(J + u); };
  const P = LAMP[n], G = GAP[n];
  if (P) at(P[0], x => { const c = P[1]; if (kind === 'stair' || kind === 'tiled' || kind === 'service' || kind === 'tin') k.tubeLamp(x, y + h - .09, -1.0, .95, { c, e: 4.5 }); else { k.mat('paintD').cyl([x, y + h, -1.1], [x, y + h - .10, -1.1], .07, { seg: 10 }); k.mat(lamp(c, 9)).lathe([x, y + h - .10, -1.1], [x, y + h - .20, -1.1], [[0, .045], [.6, .05], [1, .012]], 10); k.mat('steel'); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; k.cable([x + Math.cos(a) * .075, y + h - .08, -1.1 + Math.sin(a) * .075], [x, y + h - .26, -1.1], -.03, .005, 4); } } L.spot([x, y + h - .24, -1.0], [x + .25, y, -1.15], 7.5, 78, P[2], c, { vol: .022, soft: .012, inn: .2 }); L.bounce([x, y + .5, -.6], 6.5, .55, c.map((v, i) => v * [.9, .8, .7][i])); });
  if (FAR[n]) at(n === 16 ? 3 : -4.2, x => L.bounce([x, y + 1.3, -.2], 6.8, .50, FAR[n]));
  if (G) for (const u of G[0]) at(u, x => { /* a crack in the roof and what comes down through it */ k.mat(lamp(G[1], .9)).face([[x - .5, y + h + .06, -1.5], [x - .38, y + h + .06, -.2], [x + .16, y + h + .06, -.2], [x + .3, y + h + .06, -1.5]], [0, -1, 0]); L.spot([x + .5, y + h + 1.7, -1.3], [x - .35, y, -.35], 9, 24, G[2] * 3, G[1], { vol: .05, soft: .02, shadow: 0 }); L.bounce([x - .3, y + .5, -.2], 6, .42, G[1]); if (kind !== 'culvert') { N.fern(k, x - .6, y - .02, -1.25, .7); N.fern(k, x + .5, y - .02, -1.4, .55); } L.fxe('drip', [x + .15, y + h, -.7], { h, T: 2.2 }); });
  if (RING[n]) at(kind === 'under' ? 4.6 : 4.0, x => ring(k, x, y + (RING[n] > 1 ? h * .5 : 1.12 - .1 * RING[n]), zb, RING[n], R));
  k.wet = Math.min(k.wet || 0, .3);
  if (kind === 'brick' || kind === 'hall' || kind === 'stair' || kind === 'service') { pipes(k, s > 0 ? J : J - NECK, s > 0 ? J + NECK : J, y + h - .28, zb + .16, 2); }
  if (kind === 'brick') { at(-5.6, x => B.meters(k, x, y + 1.5, zb, 2)); at(5.9, x => { /* somebody slept here */ k.mat('paper', { c: [.17, .125, .080] }).box(x, y + .012, -1.6, 1.75, .02, .72, { bev: 0 }); k.mat('wool', { c: [.075, .078, .085] }); k.box(x + .15, y + .09, -1.62, 1.15, .13, .55, { bev: .06 }); k.mat('paper', { c: [.30, .29, .26] }).box(x - .72, y + .05, -1.62, .30, .07, .40, { bev: .03 }); k.litter(x - 1.6, x + 1.4, -1.9, -.9, y, 9); }); }
  if (kind === 'hall') { at(-5.2, x => { k.mat('steel', { c: [.10, .105, .10] }); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) k.box(x + i * .34, y + 1.05 + j * .27, zb + .06, .32, .25, .12, { bev: .01 }); k.mat('blackM'); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) k.box(x + i * .34, y + 1.12 + j * .27, zb + .123, .2, .022, .004, { bev: 0 }); k.litter(x - .3, x + 1.6, -1.9, -1.0, y, 10, { paper: .9 }); }); at(6, x => { k.mat('paper', { c: [.21, .20, .17] }); for (let i = 0; i < 9; i++) k.box(x + R.r(-.03, .03), y + .03 + i * .05, -1.75 + R.r(-.03, .03), .40, .046, .30, { bev: .004, ry: R.r(-.2, .2) }); }); }
  if (kind === 'tin') { at(-5, x => { k.mat('wood'); for (let i = 0; i < 3; i++) k.beam([x + i * .22, y, zb + .5 + i * .05], [x + .5 + i * .2, y + 2.1 - i * .3, zb + .06], .14, .03); }); at(5.6, x => { k.crate(x, y + .26, -1.6, .62, .52, .5); k.crate(x + .5, y + .19, -1.45, .4, .38, .4); }); }
  if (kind === 'stair') { at(-6, x => k.at([x, y, -1.8], .3, q => B.suitcase(q))); at(6.2, x => k.at([x, y, -1.75], -.4, q => B.suitcase(q, .5, .36, .18, [.05, .055, .06]))); }
  if (kind === 'drain') { at(-5, x => k.rubble(x, y, -1.65, 2.2, .20, .7, 22)); at(5.4, x => { k.rubble(x, y, -1.7, 1.6, .14, .6, 16); k.mat('rustD').cyl([x + 1.2, y + .85, zb - .02], [x + 1.2, y + .85, zb + .22], .24, { seg: 16 }); k.mat('blackM').cyl([x + 1.2, y + .85, zb + .20], [x + 1.2, y + .85, zb + .226], .19, { seg: 16 }); k.leak(x + 1.2, y + .66, zb + .008, .5, .66, .9, { rust: 1 }); }); }
  if (kind === 'tiled') { at(-5.4, x => { k.mat('wood'); for (let i = 0; i < 3; i++) k.box(x, y + .46, -1.85 + i * .13, 1.8, .035, .10, { bev: .006 }); k.mat('steel'); for (const d of [-.7, .7]) k.box(x + d, y + .22, -1.72, .05, .44, .32); }); at(6, x => { /* one of a pair */ k.at([x, y, -1.6], 1.1, q => B.boot(q, 'rub')); k.leak(x - .4, y + h, zb + .008, 1.1, 1.7, .6); }); }
  if (kind === 'service') { at(-6, x => { k.mat('steel').lathe([x, y, -1.7], [x, y + .3, -1.7], [[0, .12], [1, .15], [1, .14], [.1, .11], [.1, 0]], 16); k.mat('wood').cyl([x + .05, y + .1, -1.7], [x + .5, y + 1.5, zb + .04], .013, { seg: 6 }); }); at(6, x => B.vent(k, x, y + 1.9, zb)); }
  if (kind === 'under') { at(-5.4, x => k.at([x, y, -2.5], .5, q => { q.mat('rub'); q.lathe([0, 0, 0], [0, .2, 0], [[0, .19], [0, .30], [.3, .33], [.7, .33], [1, .30], [1, .19]], 20); })); at(6.4, x => { k.rubble(x, y, -2.7, 2.6, .26, .9, 26); N.grass(k, x - 1.6, x + 1.2, -2.9, -2.0, () => y, 34, { h: .4 }); }); }
  if (kind === 'roots') at(s > 0 ? 5 : -5, x => N.shrooms(k, x, y, -1.2, 9));
  k.R = R0; k.wet = W0; return L;
}
// SLOT: [name of the neck she comes in by, the one she leaves by, width, how much higher the way out is]. index.js fills it in
export function enter(L) { const s = L.slot; if (s && s.in) { neck(L, s.in, 0, NECK, 0); life(L, s.in, L.ch, 0, 0, 1); } return L; }
export function leave(L) { const s = L.slot; if (s && s.out) { neck(L, s.out, s.w - NECK, s.w, s.e); life(L, s.out, L.ch + 1, s.w, s.e, -1); L.g.necks.push({ x: L.ox + s.w, y: L.oy + s.e, d: KIND[s.out].h * 2.15 || 99 }); } return L; }
