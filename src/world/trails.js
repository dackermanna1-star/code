// Trodden ground. Nothing suggests laid-out streets at Jericho, so tracks are not drawn: people are sent on foot from every door to the spring,
// the tower, the fields, the gap in the wall and a few neighbours, and the ground wears where many of them pass.
import { clamp, smooth, noise2, polyDist, rng } from './util.js';
import { HOUSES, PLAN_LIVE, TOWER, WALL, SPRING, STREAM, YARDS, townR, streamHalf } from './layout.js';
import { wallPoint } from './structures.js';
const C = .5, X0 = -30, Z0 = -125, NX = 380, NZ = 490;
export function footpaths({ nearHouse, store, doorOf }) {
  const N = NX * NZ, base = new Float32Array(N), T = new Float32Array(N), br = wallPoint(WALL.breach), at = (x, z) => clamp(Math.round((z - Z0) / C), 0, NZ - 1) * NX + clamp(Math.round((x - X0) / C), 0, NX - 1);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = X0 + i * C, z = Z0 + j * C, e = townR(x, z), d = e < 1.05 ? Math.min(nearHouse(x, z), store(x, z), Math.hypot(x, z) - 4.7) : 9, p = polyDist(STREAM.P, x, z), w = Math.min(p.d - streamHalf(p.t), Math.hypot(x - SPRING.x, z - SPRING.z) - SPRING.r), wl = e < 1.15 ? polyDist(WALL.P, x, z) : { d: 9 };
    base[j * NX + i] = d < .33 || (wl.d < 1.3 && Math.abs(wl.t - WALL.breach) > 3.4) || w < -.2 ? 0 : 1 + .9 * smooth(1.1, .35, d) + .35 * noise2(x * .09, z * .09) + .25 * noise2(x * .31, z * .31) + .8 * smooth(.6, 0, w);
  }
  const from = (x, z, far = 1e9) => {                                              // cheapest way to (x,z) from everywhere, over ground already worn
    const D = new Float32Array(N).fill(1e9), P = new Int32Array(N).fill(-1), B = [], push = (o, d) => { const b = d * 4 | 0; (B[b] ||= []).push(o); }, s = at(x, z); D[s] = 0; push(s, 0);
    for (let b = 0; b < Math.min(B.length, far * 4); b++) for (let k = 0; B[b] && k < B[b].length; k++) { const o = B[b][k], d = D[o]; if ((d * 4 | 0) !== b) continue; const i = o % NX, j = o / NX | 0; if (i < 1 || j < 1 || i > NX - 2 || j > NZ - 2) continue; for (const [q, l] of [[1, 1], [-1, 1], [NX, 1], [-NX, 1], [NX + 1, 1.414], [NX - 1, 1.414], [1 - NX, 1.414], [-1 - NX, 1.414]]) { const n = o + q, c = base[n]; if (!c) continue; const v = d + l * c / (1 + .55 * Math.log2(1 + T[n])); if (v < D[n] - 1e-4) { D[n] = v; P[n] = o; push(n, v); } } }
    return P;
  };
  let last = false; const go = (P, x, z, w, A) => { let o = at(x, z); if (P[o] < 0) for (let q = 1; q < 4 && P[o] < 0; q++) for (const [a, b] of [[q, 0], [-q, 0], [0, q], [0, -q]]) if (P[at(x + a * C, z + b * C)] >= 0) { o = at(x + a * C, z + b * C); break; } if (!last) { for (let n = 0; o >= 0 && n < 4000; n++) { A[o] += w; o = P[o]; } return; }
    const L = []; for (let n = 0; o >= 0 && n < 4000; n++) { L.push(o); o = P[o]; }                          // the way people really cut corners: a running mean of the route, kept wherever it stays clear of walls
    let seen = -1; for (let i = 0; i < L.length; i++) { const m = Math.min(7, i, L.length - 1 - i); let a = 0, b = 0; for (let k = -m; k <= m; k++) { a += L[i + k] % NX; b += L[i + k] / NX | 0; } a = a / (2 * m + 1) + 1.5 * noise2(a * .05, b * .05); b = b / (2 * m + 1) + 1.5 * noise2(b * .05, a * .05 + 9); let q = Math.round(b) * NX + Math.round(a); if (!base[q] || base[q] > 1.5) q = L[i]; if (q !== seen) A[q] += w; seen = q; } };
  const live = HOUSES.slice(0, PLAN_LIVE), D = live.map(h => doorOf(h)), goals = [[SPRING.x - SPRING.r - .9, SPRING.z + .5, 4], [-TOWER.u[0] * 5.6, -TOWER.u[1] * 5.6, 1], [122, 13, 1.5], [br.x, br.z, .7], [121, 34, 1]];
  for (let it = 0; it < 3; it++) { last = it === 2; const A = new Float32Array(N), R = rng(50 + it); for (const [x, z, w] of goals) { const P = from(x, z); for (const [a, b] of D) go(P, a, b, w, A); } for (const y of YARDS) { const P = from(y.x, y.z, 75); D.forEach(([a, b]) => { const q = Math.hypot(a - y.x, b - y.z); if (q < 26) go(P, a, b, q < 11 ? 2 : .8 * R(), A); }); } T.set(A); }
  const F = new Float32Array(N); for (let j = 2; j < NZ - 2; j++) for (let i = 2; i < NX - 2; i++) { let m = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const t = T[(j + b) * NX + i + a]; if (t) m = Math.max(m, clamp(Math.log2(1 + t) / 6.2) * (1 - smooth(.35 + .09 * Math.log2(1 + t), 1.35, Math.hypot(a, b) * C))); } F[j * NX + i] = m; }
  const G = F.slice(); for (let j = 3; j < NZ - 3; j++) for (let i = 3; i < NX - 3; i++) { let m = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) m += G[(j + b) * NX + i + a] * (a && b ? .0625 : a || b ? .125 : .25); F[j * NX + i] = m; }
  return (x, z) => { const u = (x - X0) / C, v = (z - Z0) / C; if (u < 0 || v < 0 || u >= NX - 1 || v >= NZ - 1) return 0; const i = u | 0, j = v | 0, f = u - i, g = v - j, o = j * NX + i; return (F[o] * (1 - f) + F[o + 1] * f) * (1 - g) + (F[o + NX] * (1 - f) + F[o + NX + 1] * f) * g; };
}
