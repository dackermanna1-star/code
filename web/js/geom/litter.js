// Sets out the day's refuse and the loose things of a street on tiles that have street detail. Nothing here is surveyed: how much stands where
// follows what kind of building it is (houses put out wheeled bins, apartment blocks heaps of bags, shops cardboard and crates).
import { hash, rnd } from '../qb.js';
import { walls, edge } from './bldg.js';
import { classes } from './grime.js';
import { PN } from '../names.js';
const ID = Object.fromEntries(PN.map((n, k) => [n, k])), FOOD = new Set([8, 10, 11, 15, 16, 17]);
// tables outdoors, only where the city has licensed them: on the sidewalk by the front, or on a platform in the parking lane.
// The licence gives the address; how the tables are set out is ours.
function dining(T, at, add) {
  const d = T.d, W = []; for (const b of walls(T)) for (const P of b.P) for (let k = 0; k < P.n; k++) { if (P.c[k] !== 6 && P.c[k] !== 2) continue; const e = edge(T, b, P, k); if (e && e.l > 2.4) W.push(e); }
  for (const [x, y, road] of T.street.dine) {
    let e = null, bd = 34, bu = 0; for (const w of W) { const u = Math.max(0, Math.min(w.l, (x - w.ax) * w.ux + (y - w.ay) * w.uy)), q = Math.hypot(w.ax + w.ux * u - x, w.ay + w.uy * u - y); if (q > bd || at(w.ax + w.ux * u + w.nx * 1.5, w.ay + w.uy * u + w.ny * 1.5) !== 2) continue; bd = q; e = w; bu = u; } if (!e) continue; const m = Math.min(e.l, 7), u0 = Math.max(m / 2, Math.min(e.l - m / 2, bu)), P = (u, o) => [e.ax + e.ux * u + e.nx * o, e.ay + e.uy * u + e.ny * o], a = Math.atan2(e.ny, e.nx);
    if (!road) { for (let k = 0, n = Math.max(1, Math.min(3, m / 2.3 | 0)); k < n; k++) { const [X, Y] = P(u0 + (k - (n - 1) / 2) * 2.35, .95); if (at(X + e.nx * 1.9, Y + e.ny * 1.9) === 2) add('cafe', X, Y, a, .5); } continue; }
    let D = 0; for (let o = 1; o < 14; o += .25) { const [X, Y] = P(u0, o); if (at(X, Y) === 1) { D = o; break; } } if (!D) continue; const [X, Y] = P(u0, D + 1.32); if (![-2.6, 0, 2.6].every(s => at(X + e.ux * s + e.nx * .9, Y + e.uy * s + e.ny * .9) === 1 && at(X + e.ux * s - e.nx * 1.9, Y + e.uy * s - e.ny * 1.9) === 2)) continue;
    let ok = true, lane = false; for (let k = 0; k < d.pr_t.length; k++) { const t = d.pr_t[k], qx = d.pr_x[k] / 200 - 128 - X, qy = d.pr_y[k] / 200 - 128 - Y; if ((t === 0 || t === 3) && Math.hypot(qx, qy) < 5.5) ok = false; if (t === 23 && Math.abs(qx * e.nx + qy * e.ny) < 1 && Math.abs(qx * e.ux + qy * e.uy) < 16) lane = true; } if (!ok || !lane) continue; add('diner', X, Y, a, 0);
    for (let k = 0; k < d.pr_t.length; k++) if (d.pr_t[k] === 23) { const qx = d.pr_x[k] / 200 - 128 - X, qy = d.pr_y[k] / 200 - 128 - Y; if (Math.abs(qx * e.ux + qy * e.uy) < 5.6 && Math.abs(qx * e.nx + qy * e.ny) < 2) d.pr_t[k] = 254; }        // nobody parks there
  }
}
export function litter(T) {
  const d = T.d, { at } = classes(T), N = d.pr_t ? d.pr_t.length : 0, cell = new Map(), key = (x, y) => Math.floor((x + 128) / 3) * 128 + Math.floor((y + 128) / 3), put = (x, y, r) => { const k = key(x, y), l = cell.get(k); l ? l.push([x, y, r]) : cell.set(k, [[x, y, r]]); }, O = [];
  const RAD = { 3: 2.6, 15: 3.6, 16: 3.6, 17: 3.6, 18: 6, 4: 1.2, 0: 1.6, 27: 1.1, 28: 0, 25: 0, 31: 1.0 };
  for (let k = 0; k < N; k++) { const t = d.pr_t[k]; if (t === 23) continue; put(d.pr_x[k] / 200 - 128, d.pr_y[k] / 200 - 128, RAD[t] ?? .5); } if (d.tr_x) for (let k = 0; k < d.tr_x.length; k++) put(d.tr_x[k] / 200 - 128, d.tr_y[k] / 200 - 128, .8);
  const free = (x, y, r) => { const i = Math.floor((x + 128) / 3), j = Math.floor((y + 128) / 3); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const l = cell.get((i + a) * 128 + j + b); if (l) for (const [X, Y, q] of l) if (q && (X - x) ** 2 + (Y - y) ** 2 < (r + q) ** 2) return false; } return true; };
  const add = (n, x, y, a, r) => { if (Math.abs(x) > 127 || Math.abs(y) > 127) return false; if (r && !free(x, y, r)) return false; O.push([ID[n], x, y, a]); if (r) put(x, y, r); return true; };
  // locked to whatever pole was nearest
  for (let k = 0; k < N; k++) { const t = d.pr_t[k], h = hash(k * 7 + 1, T.i * 57 + T.j); if ((t === 29 && d.pr_v[k] < 16 || t === 14 || t === 7) && h % 100 < 13) O.push([ID.bikel, d.pr_x[k] / 200 - 128, d.pr_y[k] / 200 - 128, d.pr_r[k] / 256 * 6.28318]); }
  if (T.street.dine && T.street.dine.length) dining(T, at, add, free);
  const day = hash(T.i * 3 + 1, T.j) % 3;                                          // a third of the blocks have collection today
  for (const b of walls(T)) for (const P of b.P) for (let k = 0; k < P.n; k++) {
    if (P.c[k] !== 6 && P.c[k] !== 2) continue; const e = edge(T, b, P, k); if (!e || e.l < 3 || Math.min(e.za, e.zb) - e.gz < 2.4) continue; const h = hash(b.s, e.v * 5 + 1), R = i => rnd(h, i), shop = b.g & 1 || T.street.shops && T.street.shops[e.v], a = Math.atan2(e.ny, e.nx), W = (u, o) => [e.ax + e.ux * u + e.nx * o, e.ay + e.uy * u + e.ny * o];
    let D = 0; const m = W(e.l / 2, 0); for (let o = 1; o < 11; o += .5) if (at(m[0] + e.nx * o, m[1] + e.ny * o) === 1) { D = o; break; } if (D < 1.8) continue; for (let o = D - .5; o < D + .1; o += .1) if (at(m[0] + e.nx * o, m[1] + e.ny * o) === 1) { D = o; break; }
    const house = !shop && (b.a < 4 || b.a >= 8 && b.a <= 10), big = !shop && (b.a >= 4 && b.a <= 7 || b.a === 11 || b.a === 12), n = Math.max(1, Math.min(4, Math.round(e.l / 9)));
    const kerb = (u, name, r, tw = .3) => { const [x, y] = W(u, D - .62); if (at(x, y) !== 2) return; for (const s of [-2.2, 2.2]) if (at(x + e.ux * s + e.nx * 1.3, y + e.uy * s + e.ny * 1.3) !== 1) return; add(name, x, y, a + (R(u * 7 | 0) - .5) * tw, r); };
    if (house && P.c[k] === 6) { const near = R(1) < .5 ? .5 : e.l - .5, sg = near < 1 ? 1 : -1, out = day === 0; if (R(2) < .72) for (let q = 0, c = 1 + (R(3) * 2.2 | 0); q < c; q++) { const nm = q === 1 ? 'bin2' : 'bin', u = near + sg * q * 1.0; if (u < .3 || u > e.l - .3) break; if (out && R(4) < .7) kerb(u, nm, q === 1 ? .75 : .4); else { const [x, y] = W(u, .52); if (at(x, y) !== 1 && D > 3) add(nm, x, y, a + (R(9 + q) - .5) * .2, 0); } } if (out && R(5) < .4) kerb(e.l * (.35 + R(6) * .3), R(7) < .5 ? 'boxes' : 'bag1', .9); }
    else if (big) for (let q = 0; q < n; q++) { const u = e.l * (q + .25 + R(10 + q) * .5) / n, r = R(20 + q); if (r < (day === 0 ? .62 : .30)) kerb(u, r < .14 ? 'bag3' : r < .32 ? 'bag2' : r < .5 ? 'bag1' : 'boxes', r < .14 ? 1.9 : 1.2); }
    else if (shop) for (let q = 0; q < n; q++) { const u = e.l * (q + .2 + R(10 + q) * .6) / n, r = R(20 + q); if (r < .11) kerb(u, 'bag1', .9); else if (r < .20) kerb(u, 'bag2', 1.4); else if (r < .30) kerb(u, 'boxes', 1.1); else if (r < .37) kerb(u, 'crates', .8); else if (r < .41) kerb(u, 'pallet', .9); else if (r < .53) kerb(u, 'ebike', .9, .5); else if (r < .55) kerb(u, 'moped', .9); else if (r < .57) kerb(u, 'cart', .8, 3); }
    if (!shop && R(30) < .035) kerb(e.l * R(31), R(32) < .5 ? 'sofa' : 'junk', 1.3);
  }
  if (!O.length) return; const M = N + O.length, g = (k, C, f) => { const o = new C(M); if (d[k]) o.set(d[k]); for (let i = 0; i < O.length; i++) o[N + i] = f(O[i]); d[k] = o; };
  g('pr_t', Uint8Array, o => o[0]); g('pr_x', Uint16Array, o => Math.round((o[1] + 128) * 200)); g('pr_y', Uint16Array, o => Math.round((o[2] + 128) * 200)); g('pr_r', Uint8Array, o => Math.round(((o[3] / 6.28318) % 1 + 1) % 1 * 256) & 255); g('pr_v', Uint8Array, () => 0);
}
