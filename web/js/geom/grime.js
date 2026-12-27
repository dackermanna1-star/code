// What years of use leave on a street: tags and throw-ups, painted-over squares, posters and neon in shop windows, soot and rust runs,
// oil where cars stand, puddles in the gutter, utility marks, litter. Where people reported graffiti to 311 there is more of it.
import { L } from '../layers.js';
import { hash, rnd } from '../qb.js';
import { rings } from './tile.js';
import { walls, edge, quadOf } from './bldg.js';
const N = 512;                                          // ground classes on a half-metre grid: 0 nothing, else class + 1
export function classes(T) {
  if (T.kc) return T.kc; const g = new Uint8Array(N * N); for (const p of rings(T.d, 'g_')) { let y0 = 1e9, y1 = -1e9; const E = []; for (const [o, n] of p.r) for (let k = 0; k < n; k++) { const a = o + k, b = o + (k + 1) % n; E.push([p.x[a] / 50, p.y[a] / 50, p.x[b] / 50, p.y[b] / 50]); y0 = Math.min(y0, p.y[a] / 50); y1 = Math.max(y1, p.y[a] / 50); }
    for (let r = Math.max(0, Math.floor(y0)); r < Math.min(N, Math.ceil(y1)); r++) { const y = r + .5, X = []; for (const [ax, ay, bx, by] of E) if ((ay > y) !== (by > y)) X.push(ax + (bx - ax) * (y - ay) / (by - ay)); X.sort((a, b) => a - b); for (let k = 0; k + 1 < X.length; k += 2) g.fill(p.c + 1, r * N + Math.max(0, Math.min(N, Math.round(X[k]))), r * N + Math.max(0, Math.min(N, Math.round(X[k + 1])))); } }
  const at = (x, y) => { const i = Math.floor((x + 128) * 2), j = Math.floor((y + 128) * 2); return i < 0 || j < 0 || i >= N || j >= N ? 0 : g[j * N + i]; }; return T.kc = { g, at };
}
// kerb pieces of a tile, from its middle: [x, y, ux, uy, length, nx, ny] with n pointing into the road
export function curbs(T) {
  if (T.kb) return T.kb; const { at } = classes(T), o = []; for (const p of rings(T.d, 'g_')) { if (p.c !== 0) continue; for (const [s, n] of p.r) for (let k = 0; k < n; k++) { const a = s + k, b = s + (k + 1) % n, x0 = p.x[a] / 100 - 128, y0 = p.y[a] / 100 - 128, x1 = p.x[b] / 100 - 128, y1 = p.y[b] / 100 - 128, l = Math.hypot(x1 - x0, y1 - y0); if (l < .4) continue; const ux = (x1 - x0) / l, uy = (y1 - y0) / l; for (const q of [1, -1]) { const nx = -uy * q, ny = ux * q, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, c = at(mx - nx * .8, my - ny * .8); if (at(mx + nx * .8, my + ny * .8) === 1 && c && c !== 1 && c !== 19) { o.push([x0, y0, ux, uy, l, nx, ny]); break; } } } }
  return T.kb = o;
}
const INK = [[24, 24, 28], [24, 24, 28], [240, 240, 238], [206, 210, 214], [190, 30, 40], [30, 66, 170], [20, 120, 70], [120, 40, 140], [226, 70, 150], [40, 150, 200], [240, 130, 30], [236, 214, 50]], lum = c => c[0] * .3 + c[1] * .5 + c[2] * .2;
const GY = [[150, 152, 150], [172, 168, 156], [128, 132, 136], [196, 192, 182], [120, 104, 92], [158, 164, 172]];
export function grime(r, T) {
  const { D, S } = r, { at } = classes(T), G = T.street.graf || [], d = T.d;
  const heat = (x, y) => { let s = 0; for (const g of G) { const q = (g[0] - x) ** 2 + (g[1] - y) ** 2; if (q < 3600) s += g[2] * Math.exp(-q / 480); } return 1 - Math.exp(-.28 - s * .16); }, HW = (x, y) => T.h(x + 128, y + 128) + .15, HR = (x, y) => T.h(x + 128, y + 128);
  const here = (x, y) => ((x < 0 ? 0 : 1) | (y < 0 ? 0 : 2)) === r.qd;
  let turn = (hash(T.i * 13 + 5, T.j) & 63) + r.qd * 3; const nextThrow = () => turn++;   // every throw-up has been used once before one comes back
  // ------------------------------------------------ paint on one flat stretch of wall or shutter
  const ink = (h, bg) => { let c = INK[h % INK.length]; if (Math.abs(lum(c) - lum(bg)) < 45) c = lum(bg) > 120 ? INK[0] : INK[2]; return c; };
  const tag = (s, h, u, z, hh, bg, op = 1) => { const w = hh * (1.7 + (h & 7) * .06), a = Math.max(s.u0, Math.min(s.u1 - w, u - w / 2)); if (a + w > s.u1 + .01 || z < s.z0 || z + hh > s.z1) return; D.wall(s.e, a, a + w, z, z + hh, s.d + .003, 'tag', h, { c: ink(h >>> 5, bg), op, sk: (h % 9 - 4) * .03 * hh }); };
  const buff = (s, h, u, z, w, hh, bg) => { const a = Math.max(s.u0, u - w / 2), b = Math.min(s.u1, u + w / 2); const c = h & 1 ? bg.map(v => Math.min(255, v * (h & 2 ? 1.12 : .84) + 8)) : GY[h % GY.length]; D.wall(s.e, a, b, Math.max(s.z0, z), Math.min(s.z1, z + hh), s.d, 'buff', h, { c, op: .95 }); };
  const paint = (s, bg, p, h, tall) => { const w = s.u1 - s.u0, H = s.z1 - s.z0; if (w < .5 || H < .5) return; const R = k => rnd(h, k);
    if (R(1) < p * .6) for (let k = 0, n = 1 + (R(2) * 2.4 | 0); k < n; k++) buff(s, hash(h, 40 + k), s.u0 + w * R(50 + k), s.z0 + .15 + R(60 + k) * .7, .8 + R(70 + k) * 1.5, .6 + R(80 + k) * .8, bg);
    if (R(3) < p * .8 && w > 1.7 && H > 1.1) { const hh = Math.min(H * .86, .9 + R(4) * .75), ww = Math.min(w * .96, hh * 2), i = nextThrow(), u = s.u0 + (w - ww) * R(6), z = s.z0 + .08 + (H - hh - .1) * R(7) * .5; D.wall(s.e, u, u + ww, z, z + ww / 2, s.d + .0015, 'throw', i, { op: .96, sk: (R(8) - .5) * .06 }); }
    for (let k = 0, n = Math.floor(p * (1.4 + w * .8) * (.5 + R(9)) + R(10) * .7); k < Math.min(n, 7); k++) { const q = hash(h, 100 + k), hh = .26 + rnd(q, 1) ** 1.6 * .55; tag(s, q, s.u0 + w * rnd(q, 2), s.z0 + .25 + rnd(q, 3) * Math.min(1.5, H - .7), hh, bg); } };
  // ------------------------------------------------ shop fronts
  const NEON = { 1: [0, 1, 3, 6], 2: [0, 1], 5: [0], 6: [0, 4], 8: [0, 7], 9: [0, 3, 6], 10: [0, 5], 15: [0, 2], 16: [0], 17: [0], 7: [0] }, FOODI = { 15: [2, 6], 16: [3, 7], 17: [0, 2, 4, 6], 11: [1, 5] };
  for (const s of S) {
    const e = s.e, w = s.u1 - s.u0, h = s.h || hash(s.u0 * 100 | 0, e.v), um = (s.u0 + s.u1) / 2, p = heat(e.ax + e.ux * um, e.ay + e.uy * um), R = k => rnd(h, k); if (s.k === 'esc') { for (let k = 0; k < 3; k++) if (R(k) < .7) { const u = s.u0 + (s.u1 - s.u0) * (k + .2 + R(k + 9) * .6) / 3, hh = .7 + R(k + 5) * 1.3; D.wall(e, u - .16, u + .16, s.z0 - hh, s.z0 - .06, .016, 'rust', h + k, { c: [126, 74, 42], op: .55 }); } continue; }
    if (s.k === 'gate') { paint(s, s.c || [170, 172, 172], Math.min(1, p * 1.35 + .12), h, 1); continue; } if (s.k === 'wall') { paint(s, s.b.c, p, h); continue; }
    if (s.dark) { if (R(1) < .5) tag(s, h, um, s.z0 + .5, .3, [30, 30, 34]); continue; }
    const cat = s.cat, U = s.U || {}, z = s.z0, H = s.z1 - s.z0, on = (u0, u1, z0, z1, n, i, o = {}) => D.wall(e, u0, u1, z0, z1, s.d + (o.k || 0), n, i, { ...o, flag: 1024 | (o.flag || 0) });
    if (s.k === 'door') { const m = 2 + R(1) * 4 | 0; for (let k = 0; k < m; k++) { const u = s.u0 + .02 + R(10 + k) * (w - .2), a = z + .02 + R(20 + k) * .8; on(u, u + .15, a, a + .113, 'sticker', h + k * 7, { k: .001 * k }); } if (R(3) < .6 && !U.lease) { const a = um - .13; on(a, a + .26, z + .5, z + .89, 'poster', 6 + h % 8, { k: .006 }); } continue; }
    const neon = NEON[cat] || (R(4) < .3 ? [0] : []), clean = U.clear; let u = s.u0 + .1; if (!clean) for (let k = 0; k < neon.length; k++) { const i = neon[k]; if (R(30 + k) > (k ? .45 : .72)) continue; const ww = i === 0 ? .7 : .6, a = s.u0 + .08 + R(40 + k) * Math.max(0, w - ww - .16), zz = s.z1 - .5 - (k & 1) * .42; if (a + ww > s.u1) break; on(a, a + ww, zz, zz + ww / 2, 'neon', i, { k: .003 }); if (i === 0 && cat !== 1 && cat !== 9) break; }
    const n = cat === 2 ? Math.min(7, w / .62 | 0) : cat === 1 || cat === 7 || cat === 9 ? Math.min(5, w / .8 * (.5 + R(5) * .6) | 0) : cat === 4 ? 0 : clean ? R(5) * 1.4 | 0 : R(5) * 2.7 | 0, fr = FOODI[cat];
    if (fr && w > .8) for (let k = 0, m = Math.min(3, w / .75 | 0); k < m; k++) if (R(50 + k) < .72) { const a = s.u0 + .06 + k * .72; on(a, a + .62, s.z1 - .72, s.z1 - .1, 'food', fr[(h + k) % fr.length], { k: .002, flag: 64 * (R(60 + k) < .5) }); }
    for (let k = 0; k < n; k++) { const big = cat === 2 || cat === 7 || cat === 1 && R(70 + k) < .5, ww = big ? .5 : .26, hh = ww * 1.5, a = cat === 2 ? s.u0 + .04 + k * .62 : s.u0 + .04 + R(80 + k) * (w - ww - .08), zz = big ? z + .02 + (H - hh - .1) * (R(90 + k) < .5 ? .05 : .5) : z + .05 + R(95 + k) * Math.max(0, H - hh - .1); if (a + ww < s.u1) on(a, a + ww, zz, Math.min(s.z1, zz + hh), 'poster', big ? 14 + (h + k) % 6 : 6 + (h + k * 3) % 8, { k: .0012 * (k & 1) }); }
    if (p > .5 && R(6) < p * .4) tag(s, h, s.u0 + w * R(7), z + R(8) * .5, .22, [40, 40, 44], .8);
  }
  // ------------------------------------------------ bare walls: soot from the coping, salts, runs under pipes, paint low down and up by the roof
  for (const b of walls(T)) if (quadOf(b) === r.qd) for (const P of b.P) for (let k = 0; k < P.n; k++) {
    const e = edge(T, b, P, k); if (!e || e.l < 1.6 || e.c === 5) continue; const top = Math.min(e.za, e.zb), H = top - e.gz, h = hash(b.s, e.v), R = q => rnd(h, q), blank = e.c === 1 || e.c === 4 && (b.f < 3 || (b.s & 3) === 0); if (H < 1.6) continue;
    const lz = e.c === 1 ? Math.max(e.gz, e.lo) : e.gz; if (b.m) continue;
    for (let i = 0, n = Math.min(14, e.l / 2.6 | 0); i < n; i++) if (R(200 + i) < .5) { const u = (i + R(220 + i)) / n * (e.l - .8) + .4, hh = Math.min(H * .7, .8 + R(240 + i) * 2.4), w = .3 + R(260 + i) * .5, t = R(280 + i); D.wall(e, u - w / 2, u + w / 2, top - .04 - hh, top - .04, .014, t < .55 ? 'soot' : t < .8 ? 'leak' : 'lime', h + i, { c: t < .55 ? [46, 42, 38] : t < .8 ? [70, 62, 52] : [226, 222, 212], op: t < .8 ? .34 + R(300 + i) * .3 : .3 }); }
    if (!blank) continue; const mx = (e.ax + e.bx) / 2, my = (e.ay + e.by) / 2, p = heat(mx, my), s = { e, u0: .15, u1: e.l - .15, z0: lz + .1, z1: top - .1, d: .012 };
    if (e.c === 1 && H > 2.2) { if (R(1) < p * .5 && e.l > 3.4) { const hh = Math.min(1.7, H * .55), ww = Math.min(e.l * .7, hh * 2), u = .3 + (e.l - ww - .6) * R(2), zz = Math.max(lz + .3, top - hh - .35 - R(3) * .8); D.wall(e, u, u + ww, zz, zz + ww / 2, .014, 'throw', nextThrow(), { op: .92 }); } if (R(4) < p * .6) tag({ ...s, z1: top }, hash(h, 7), e.l * R(5), Math.max(s.z0, top - 1.4), .5 + R(6) * .4, b.c); }
    else if (e.c === 4 && at(mx + e.nx * 1.4, my + e.ny * 1.4)) paint({ ...s, z1: Math.min(s.z1, lz + 2.3) }, b.c, p * (e.l > 8 ? 1 : .7), h);
  }
  // ------------------------------------------------ pavement and gutter
  const flat = (...a) => D.flat(...a);
  for (const [x0, y0, ux, uy, l, nx, ny] of curbs(T)) { const a = Math.atan2(uy, ux), k0 = hash(x0 * 50 | 0, y0 * 50 | 0), n = Math.max(1, Math.round(l / 3)); for (let i = 0; i < n; i++) { const h = hash(k0, i), R = k => rnd(h, k); if (n === 1 && l < 3 && R(99) > l / 3) continue; const t = (i + R(0)) / n * l, P = o => [x0 + ux * t + nx * o, y0 + uy * t + ny * o]; if (!here(...P(0))) continue;
      if (R(1) < .30) { const o = 1.0 + R(2) * .9, q = .7 + R(3) * .9; flat(HR, ...P(o), R(4) * 6.28, q, q, 'oil', h, { c: [22, 20, 20], op: .5 + R(5) * .35, up: .02 }); }
      if (R(6) < .075) flat(HR, ...P(.42), a + (R(7) - .5) * .06, 1.8 + R(8) * 3.2, .7 + R(9) * .5, 'puddle', h, { op: 1, up: .03 });
      if (R(10) < .46) { const q = .7 + R(11) * .9; flat(HR, ...P(.24 + R(12) * .2), a + (R(13) < .5 ? 0 : 3.1416), q * 1.3, Math.min(.7, q * .5), R(14) < .55 ? 'litter' : 'leaves', h, { op: 1, up: .026 }); }
      if (R(15) < .16) { const o = -.6 - R(16) * 2.4, q = .5 + R(17) * .9; if (at(...P(o)) === 2) flat(HW, ...P(o), R(18) * 6.28, q, q, 'spill', h, { c: [38, 34, 30], op: .3 + R(19) * .35, up: .02 }); }
      if (R(20) < .10) { const o = -.5 - R(21) * 1.4; if (at(...P(o)) === 2) flat(HW, ...P(o), R(22) * 6.28, .5 + R(23) * .5, .5 + R(23) * .5, 'litter', h >>> 3, { op: 1, up: .024 }); }
      if (R(24) < .05) { const c = [[230, 120, 30], [240, 90, 150], [40, 110, 210], [236, 220, 60], [240, 240, 238], [40, 160, 80]][h % 6], road = R(25) < .6, m = 1 + (R(26) * 3 | 0); for (let q = 0; q < m; q++) { const o = road ? 1.6 + R(27) * 3 + q * .1 : -1 - R(27) * 1.5, c2 = P(o), x = c2[0] + ux * q * .8, y = c2[1] + uy * q * .8, v = at(x, y); if (v === 1 || v === 2) flat(v === 1 ? HR : HW, x, y, a + (R(28) < .5 ? 0 : 1.5708), .5, .5, 'mark', h + q, { c, op: .85, up: .022 }); } }
    } }
  // the foot of shop fronts: spat gum, spills, a line of dirt
  for (const s of S) if (s.k === 'door' || s.k === 'gate') { const e = s.e, u = (s.u0 + s.u1) / 2, h = hash(e.v * 3, u * 10 | 0), R = k => rnd(h, k); for (let k = 0; k < 2; k++) { const o = .9 + R(k) * 2, x = e.ax + e.ux * (u + (R(k + 3) - .5) * 3) + e.nx * o, y = e.ay + e.uy * (u + (R(k + 3) - .5) * 3) + e.ny * o; if (at(x, y) === 2) flat(HW, x, y, R(k + 5) * 6.28, 1.5, 1.5, 'gum', h + k, { c: [30, 27, 26], op: .75, up: .02 }); } if (R(8) < .3) { const x = e.ax + e.ux * u + e.nx * .7, y = e.ay + e.uy * u + e.ny * .7; if (at(x, y) === 2) flat(HW, x, y, Math.atan2(e.uy, e.ux), 1.3, .9, 'spill', h, { c: [40, 36, 32], op: .4, up: .02 }); } }
  // ------------------------------------------------ stickers and flyers on poles
  // letter boxes on the corner: tags and stickers on their sides
  if (d.pr_t) for (let k = 0; k < d.pr_t.length; k++) { if (d.pr_t[k] !== 6) continue; const x = d.pr_x[k] / 200 - 128, y = d.pr_y[k] / 200 - 128; if (!here(x, y)) continue; const h = hash(k, T.i * 3 + T.j), R = q => rnd(h, q), z = HW(x, y), a = d.pr_r[k] / 256 * 6.28318, p = .35 + heat(x, y); for (let f = 0; f < 4; f++) { if (R(f) > p) continue; const b = a + f * Math.PI / 2, nx = Math.cos(b), ny = Math.sin(b), o = f & 1 ? .28 : .26, w = f & 1 ? .52 : .56, e = { ax: x + nx * o + ny * w / 2, ay: y + ny * o - nx * w / 2, ux: -ny, uy: nx, nx, ny }, q = hash(h, 20 + f), hh = .2 + R(30 + f) * .08; D.wall(e, .02, w - .02, z + .42 + R(40 + f) * .3, z + .42 + R(40 + f) * .3 + hh, .006, 'tag', q, { c: q & 1 ? INK[2] : INK[3], op: .95, sk: (q % 9 - 4) * .008 }); if (R(50 + f) < .6) { const u = .06 + R(60 + f) * .3; D.wall(e, u, u + .13, z + .24, z + .34, .008, 'sticker', q >>> 4); } } }
  if (d.pr_t) for (let k = 0; k < d.pr_t.length; k++) { const t = d.pr_t[k], rad = { 9: .10, 10: .10, 11: .158, 12: .135 }[t]; if (!rad) continue; const x = d.pr_x[k] / 200 - 128, y = d.pr_y[k] / 200 - 128; if (!here(x, y)) continue; const h = hash(k, T.i * 7 + T.j), R = q => rnd(h, q), z = HW(x, y), p = heat(x, y); for (let q = 0, n = Math.floor((1.6 + R(1) * 6) * (.5 + p)); q < n; q++) { const fly = R(10 + q) < .22, w = fly ? .2 : .1 + R(20 + q) * .04, hh = fly ? .3 : w * .75, a = R(30 + q) * 6.28, nx = Math.cos(a), ny = Math.sin(a), zz = z + (fly ? 1.25 : 1.15) + R(40 + q) * .85, e = { ax: x + ny * w / 2, ay: y - nx * w / 2, ux: -ny, uy: nx, nx, ny }; D.wall(e, 0, w, zz, zz + hh, rad + .012 + q * .001, fly ? 'poster' : 'sticker', fly ? h % 6 : h + q * 5, {}); } }
}
