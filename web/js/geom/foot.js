// Thin strips of dirt where things meet: along every kerb on the road side, and along the foot of every wall that stands on a sidewalk.
// Drawn by multiplying the ground under them (wearFS in shaders.js): u is the distance out from the edge, v runs along it, both in metres.
import { QB } from '../qb.js';
import { classes, curbs } from './grime.js';
import { walls, edge } from './bldg.js';
export function foot(T, qd) {
  const Q = new QB(256), { at } = classes(T); Q.z0 = Math.round(T.h(128, 128)) + 60; const here = (x, y) => ((x < 0 ? 0 : 1) | (y < 0 ? 0 : 2)) === qd, W = [255, 255, 255];
  const run = (x0, y0, ux, uy, l, nx, ny, w, up, lay) => { const n = Math.ceil(l / 6); for (let k = 0; k < n; k++) { const a = l * k / n, b = l * (k + 1) / n, a0 = a % 60, b0 = a0 + b - a, P = (t, o) => { const x = x0 + ux * t + nx * o, y = y0 + uy * t + ny * o; return [x, y, T.h(x + 128, y + 128) + up]; }, A = P(a, 0), B = P(b, 0), C = P(b, w), D = P(a, w), left = ux * ny - uy * nx > 0; Q.flag = 256; if (left) { Q.v(0, ...A, 0, 0, 1, 1, 0, a0, lay, ...W); Q.v(1, ...B, 0, 0, 1, 1, 0, b0, lay, ...W); Q.v(2, ...C, 0, 0, 1, 1, w, b0, lay, ...W); Q.v(3, ...D, 0, 0, 1, 1, w, a0, lay, ...W); } else { Q.v(0, ...B, 0, 0, 1, 1, 0, b0, lay, ...W); Q.v(1, ...A, 0, 0, 1, 1, 0, a0, lay, ...W); Q.v(2, ...D, 0, 0, 1, 1, w, a0, lay, ...W); Q.v(3, ...C, 0, 0, 1, 1, w, b0, lay, ...W); } Q.end(); } };
  for (const [x, y, ux, uy, l, nx, ny] of curbs(T)) if (here(x + ux * l / 2, y + uy * l / 2)) run(x, y, ux, uy, l, nx, ny, .75, .012, 1);
  for (const b of walls(T)) for (const P of b.P) for (let k = 0; k < P.n; k++) { const e = edge(T, b, P, k); if (!e || e.c === 1 || e.c === 5 || e.l < .5) continue; const mx = (e.ax + e.bx) / 2, my = (e.ay + e.by) / 2; if (!here(mx, my)) continue; const c = at(mx + e.nx * .6, my + e.ny * .6); if (c !== 2 && c !== 10 && c !== 16 && c !== 17) continue; run(e.ax, e.ay, e.ux, e.uy, e.l, e.nx, e.ny, .55, .162, 2); }
  return Q;
}
