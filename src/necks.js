// The passages between chapters. Both sides call the same drawing, so the join can never show: `enter(L)` first thing in a chapter, `leave(L)` for its end.
// Each neck is 8 m on either side of the join, enclosed and dark enough that nothing beyond it can be seen from the other chapter.
import { noise1 } from './math.js';
import * as N from './nature.js';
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
// SLOT: [name of the neck she comes in by, the one she leaves by, width, how much higher the way out is]. index.js fills it in
export function enter(L) { const s = L.slot; if (s && s.in) neck(L, s.in, 0, NECK, 0); return L; }
export function leave(L) { const s = L.slot; if (s && s.out) neck(L, s.out, s.w - NECK, s.w, s.e); return L; }
