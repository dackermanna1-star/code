// What the Estate looks like. Every place has its own light; c02.js knows what can be touched.
import { lamp, prop } from '../game.js';
import { v3, quat, lerp, sat, smooth, clamp, noise1, rng, TAU } from '../math.js';
// one table of places, so that the ground, the dog and the picture agree
export const P = { Y1: -2.6, Y2: -1.4, Y: -3.2, hoard0: 12.5, hoard1: 13.1, gap0: 31, gap1: 33.3, round: 49.5, swing: 54.5, pipe0: 57.8, pipe1: 63.4, fire: 75, drum: 92.9, dr: .34, drumEnd: 120.64, hut1: 116.4, wall: 121, anchor: 112.2, len: 7.8, lane: 1.9, car: 131, sq0: 143.6, sq1: 146.6, back: -2.9, hole: 157.3, bar: 177, trench: [198.5, 200.7], up: { d: 13, h: -4.2, ty: 9 } };
export const drumMesh = k => { k.at([0, 0, 0], 0, q => { q.barrel(0, -P.dr, 0, {}); }, 1, quat.x(Math.PI / 2)); };
export const gateMesh = k => { k.mat('corrD').bx(-.06, .06, -1.25, 1.25, -2.2, 2.2, { bev: 0 }); };
export const doorMesh = k => { k.mat('paint').bx(0, 1.1, 0, 2.1, -.02, .02); };
export const carDoorMesh = k => { k.mat('rust').bx(0, .95, .25, 1.35, -.03, .03); };
export const trolleyMesh = k => k.mat('steel').box(0, 0, 0, .86, .93, .5); export const tvMesh = k => k.mat('woodD').box(0, 0, 0, .78, .70, .5);
export function dress(L) {
  const k = L.k; const G = [[8, 0], [31, 0], [31, -1.6], [33.3, -1.6], [33.3, 0], [39, 0], [44.5, P.Y1], [85.6, P.Y1], [88, P.Y2], [96, P.Y2], [102.5, P.Y], [198.5, P.Y], [198.5, P.Y - 1.45], [200.7, P.Y - 1.45], [200.7, P.Y], [225.2, P.Y], [231, 0], [232, 0]];
  k.mat('concDark').ground(G, -6, 4, -8); L.env(0, { ambLo: [.05, .05, .05], ambHi: [.12, .12, .12], sky: 1 }); L.cam(0, {});
}
