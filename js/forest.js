// What grows where. Chunks of 16 m are generated on demand, a few milliseconds at a time, from the world seed alone.
import * as P from './plants.js';
import { ground, gap, trail, creek } from './terrain.js';
import { rng, hash2, noise, clamp, lerp, smooth, TAU } from './util.js';

export const CH = 16, N = 32, CELL = CH / N;                       // chunk size, quads per side
const SEED = 1171;

/** Plant list. lod = distances (m) at which detail drops, last = view limit. sway = [height, trunk sway, leaf flutter, yields to walker] */
export function buildSpecies(scans) {
  const S = [], add = (name, parts, o) => { const s = { id: S.length, name, leaf: parts.leaf, wood: parts.wood, lod: [6, 16, 42], sway: [1, .05, .02, 1], r: 1, h: 1, near: true, far: false, top: false, ...o }; S.push(s); return s; };
  const scan = (n, o = {}) => { const g = scans[n]; add(n, g.wood ? { wood: g.lods } : { leaf: g.lods }, { r: g.r, h: g.h, ...o }); };
  const tree = { lod: [17, 44, 100], near: true, far: true, top: true };
  add('giant0', P.giant(11, { H: 31, R: .52, butt: 5, reach: 1.7, bh: 3.4, bark: 0, sprig: 11, crown: 8 }), { ...tree, sway: [30, .32, .11, 0], r: 12, h: 31, body: .95 });
  add('giant1', P.giant(23, { H: 27, R: .42, butt: 4, reach: 1.1, bh: 2.3, bark: 2, sprig: 13, crown: 7.5 }), { ...tree, sway: [27, .36, .11, 0], r: 11, h: 27, body: .75 });
  add('giant2', P.giant(37, { H: 34, R: .62, butt: 6, reach: 2.2, bh: 4.4, bark: 1, sprig: 12, crown: 9, climber: false }), { ...tree, sway: [34, .3, .11, 0], r: 13, h: 34, body: 1.15 });
  add('pole0', P.pole(41, { H: 14, R: .075, bark: 0, sprig: 12 }), { ...tree, lod: [13, 32, 90], sway: [14, .3, .09, 0], r: 8, h: 14, body: .16 });
  add('pole1', P.pole(43, { H: 11, R: .055, bark: 4, sprig: 11, crown: 1.9, cards: 28 }), { ...tree, lod: [12, 30, 84], sway: [11, .3, .09, 0], r: 6.5, h: 11, body: .14 });
  add('pole2', P.pole(47, { H: 18, R: .12, bark: 2, sprig: 13, crown: 2.8, cards: 40 }), { ...tree, lod: [14, 36, 96], sway: [18, .3, .1, 0], r: 10, h: 18, body: .2 });
  add('pole3', P.pole(53, { H: 7.5, R: .038, bark: 1, sprig: 11, crown: 1.5, cards: 26 }), { ...tree, lod: [11, 26, 64], sway: [7.5, .26, .08, 0], r: 4.5, h: 7.5, body: .1, top: false });
  add('acai', P.tallPalm(59, { H: 13 }), { ...tree, lod: [14, 34, 90], sway: [14, .42, .1, 0], r: 8.5, h: 14, body: .16 });
  add('stilt', P.tallPalm(61, { H: 10, stilts: true, len: 2.5 }), { ...tree, lod: [14, 32, 84], sway: [11, .34, .1, 0], r: 7, h: 11, body: .35 });
  add('liana0', P.liana(67, { kind: 'climb', H: 17, R: .034, bark: 2 }), { lod: [10, 26, 60], far: true, sway: [17, .2, 0, 0], r: 9, h: 17, body: .1 });
  add('liana1', P.liana(71, { kind: 'loop', H: 15, R: .026, bark: 3 }), { lod: [10, 26, 56], sway: [15, .22, 0, 0], r: 8, h: 15 });
  add('liana2', P.liana(73, { kind: 'hang', H: 15, R: .03, bark: 8 }), { lod: [9, 24, 50], sway: [15, .5, 0, 0], r: 8, h: 15 });
  add('sap0', P.sapling(79, { H: 2.5, leaf: .27, n: 62 }), { lod: [5.5, 14, 44], sway: [2.5, .09, .035, 1], r: 1.6, h: 2.6 });
  add('sap1', P.sapling(83, { H: 1.5, leaf: .22, n: 42, spread: .5, set: [6, 7, 2, 5] }), { lod: [5, 13, 38], sway: [1.5, .06, .03, 1], r: 1, h: 1.6 });
  add('sap2', P.sapling(89, { H: 4.1, leaf: .33, n: 78, spread: 1.15, set: [0, 4, 5] }), { lod: [6.5, 17, 52], sway: [4.1, .14, .04, .8], r: 2.5, h: 4.2, far: true });
  add('palm0', P.palm(97, { fronds: 8, len: 2.1, leafl: .48, pairs: 20 }), { lod: [5.5, 15, 46], sway: [2, .07, .035, 1], r: 2.1, h: 1.8 });
  add('palm1', P.palm(101, { fronds: 10, len: 3.3, leafl: .66, pairs: 24, stem: .5, rise: 1.12 }), { lod: [6.5, 18, 56], sway: [3.2, .12, .04, .8], r: 3.3, h: 3, far: true });
  add('palm2', P.palm(103, { fronds: 6, len: 1.1, leafl: .32, pairs: 14, rise: .9 }), { lod: [4.5, 11, 30], sway: [1, .05, .03, 1], r: 1.1, h: .9 });
  add('heli0', P.heliconia(107, { n: 8, stalk: 1.05, blade: 1.05 }), { lod: [6, 16, 48], sway: [2.1, .1, .03, 1], r: 1.6, h: 2.1 });
  add('heli1', P.heliconia(109, { n: 7, stalk: 1.3, blade: 1.25, flower: true }), { lod: [6, 17, 50], sway: [2.5, .11, .03, 1], r: 1.8, h: 2.5 });
  for (let i = 0; i < 3; i++) add('litter' + i, P.litter(113 + i), { lod: [4, 9, 21], sway: [1, 0, .006, .2], r: .5, h: .1, near: i === 0 });
  const g = (o) => ({ lod: [4.5, 12, 36], sway: [.9, .05, .022, 1], ...o });
  for (const n of ['anthurium_a', 'anthurium_b', 'anthurium_c', 'calathea_a', 'calathea_b', 'calathea_c', 'fern_a', 'fern_b', 'pachira_a', 'pachira_b', 'pachira_c', 'caladium', 'broadweed_a', 'broadweed_b', 'herb_a', 'herb_b', 'sorrel']) scan(n, g(n.startsWith('pachira') ? { lod: [5.5, 14, 42], sway: [1.6, .07, .03, 1] } : n === 'sorrel' ? { lod: [3, 7, 18], sway: [.1, .01, .01, .5], near: false } : n.startsWith('broad') ? { lod: [3.5, 9, 24], sway: [.2, .01, .02, .7] } : {}));
  scan('fern_c', g({ lod: [3.5, 9, 24] }));
  for (const n of ['log_a', 'log_b', 'stump']) scan(n, { lod: [7, 18, 46], sway: [1, 0, 0, 0] });
  for (const n of ['stick_a', 'stick_b', 'stick_c']) scan(n, { lod: [4, 9, 20], sway: [1, 0, 0, 0], near: false });
  const perch = {}, bo = { lod: [10, 26, 62], sway: [1, 0, .05, 0], far: true, body: .2 }; for (const [n, sd, o] of [['bough0', 211, { H: 3.3, span: 6.2, R: .085, bark: 1 }], ['bough1', 223, { H: 5.6, span: 7.5, R: .11, bark: 2, sprig: 13 }], ['bough2', 227, { H: 2.1, span: 5.2, R: .07, bark: 4, sprig: 11 }]]) { const p = P.bough(sd, o); perch[n] = p.perch; add(n, p, { ...bo, r: o.span, h: o.H + 1.6 }); }
  { const p = P.snag(229, {}); perch.snag = p.perch; add('snag', p, { lod: [14, 36, 90], sway: [1, 0, 0, 0], far: true, r: 3, h: 12.5 }); } perch.heli1 = [P.heliconia(109, { n: 7, stalk: 1.3, blade: 1.25, flower: true }).flower];
  for (const n of ['log_a', 'log_b', 'stump']) { const p = scans[n].lods[0].pos, l = perch[n] = []; for (let x = n === 'stump' ? 0 : -1.25; x <= (n === 'stump' ? 0 : 1.25); x += .25) { const y = []; let zs = 0; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i] - x) < .1) zs += p[i + 2], y.push([p[i + 1], p[i + 2]]); if (!y.length) continue; const zc = zs / y.length, t = y.filter(v => Math.abs(v[1] - zc) < .07).map(v => v[0]).sort((a, b) => b - a); if (t.length) l.push([x, t[Math.min(t.length - 1, 2)], zc, 1, 0, .1, 0]); } }       // walkable tops, read off the scans
  const skin = {}; for (const n of ['pole0', 'pole1', 'pole2', 'pole3', 'giant0', 'giant1', 'giant2']) skin[n] = profile(S.find(s => s.name === n).wood[0], n[0] === 'g' ? 1.15 : .3);
  for (const s of S) s.vol = volume(s);
  const by = {}; by.skin = skin; for (const s of S) by[s.name] = s.id; by.perch = perch; by.list = S; return { list: S, by };
}

const GG = 11.5;                                                    // spacing of the large trees
function giantAt(i, j, o = {}) {
  const r = rng(hash2(i, j, SEED)), x = (i + .5 + r.range(-.36, .36)) * GG, z = (j + .5 + r.range(-.36, .36)) * GG, k = r(); o.x = x; o.z = z; o.ok = false; if (k > .93) return o;
  const g = ground(x, z); if (g.trail < g.trailW + 1.5 || g.creek < g.creekW + 1.6 || gap(x, z) > .55 + .3 * r()) return o;
  o.ok = true; o.h = g.h; o.kind = r.int(3); o.s = r.range(.82, 1.14); o.yaw = r() * TAU; o.seed = r(); return o;
}

/** Generator: yields often so the caller can spread the work over frames. Returns the finished chunk. */
/** How a plant blocks the view: stacked discs [y0, y1, x, z, radius, k] measured from its leaves. Light lost along a chord of length c is 1 - exp(-k c / 2). */
function volume(s) {
  const g = s.leaf?.[0], o = []; if (s.h > 20) return o; if (g && s.h >= .3) { const P = g.pos, I = g.idx, cut = s.near && g.idx.length < 9000 && /pole|acai|stilt|bough|sap/.test(s.name) ? .5 : .9; let lo = 1e9, hi = -1e9; for (let i = 1; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); } const n = s.h < 1 ? 2 : s.h < 6 ? 4 : 7, hb = (hi - lo) / n || 1, b = Array.from({ length: n }, () => [0, 0, 0, 0]), T3 = f => { for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, c = I[t + 1] * 3, d = I[t + 2] * 3, ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2], A = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2, y = (P[a + 1] + P[c + 1] + P[d + 1]) / 3; f(b[Math.min(n - 1, Math.floor((y - lo) / hb))], A, (P[a] + P[c] + P[d]) / 3, (P[a + 2] + P[c + 2] + P[d + 2]) / 3); } };
    T3((q, A, x, z) => { q[0] += A; q[1] += A * x; q[2] += A * z; }); for (const q of b) if (q[0]) { q[1] /= q[0]; q[2] /= q[0]; } T3((q, A, x, z) => { q[3] += A * ((x - q[1]) ** 2 + (z - q[2]) ** 2); }); b.forEach((q, i) => { if (q[0] < 1e-5) return; const R = Math.sqrt(2 * q[3] / q[0]) || .1, k = cut * q[0] / (Math.PI * R * R * hb); if (k * R > .04) o.push([lo + i * hb, lo + (i + 1) * hb, q[1], q[2], R, k]); }); } return o;
}
/** Everything in a list of plants that can stand in the way, as flat [x, z, y0, y1, radius, k]; negative k is a solid stem. */
export function blockers(list, inst) { const o = []; for (const [id, a] of inst) { const s = list[id], V = s.vol, B = s.body && s.h < 40 ? s.body * .6 : 0; if (!V?.length && !B) continue; for (let i = 0; i < a.length; i += 8) { const k = a[i + 3], c = Math.cos(a[i + 4]), q = Math.sin(a[i + 4]); for (const v of V) o.push(a[i] + k * (c * v[2] + q * v[3]), a[i + 2] + k * (c * v[3] - q * v[2]), a[i + 1] + k * v[0], a[i + 1] + k * v[1], k * v[4], v[5] / k); if (B) o.push(a[i], a[i + 2], a[i + 1], a[i + 1] + s.h * k, B * k, -Math.min(3, B * k * 9)); } } return new Float32Array(o); }
/** Optical depth between two points through such a list. */
export function depth(O, ax, ay, az, bx, by, bz) { const dx = bx - ax, dz = bz - az, D = dx * dx + dz * dz || 1e-6, dy = by - ay; let n = 0; for (let i = 0; i < O.length; i += 6) { const ex = O[i] - ax, ez = O[i + 1] - az, t = (ex * dx + ez * dz) / D; if (t < 0 || t > 1) continue; const R = O[i + 4], px = ex - dx * t, pz = ez - dz * t, d = px * px + pz * pz; if (d > R * R) continue; const y = ay + dy * t; if (y < O[i + 2] || y > O[i + 3]) continue; n += O[i + 5] < 0 ? -O[i + 5] : O[i + 5] * Math.sqrt(R * R - d); } return n; }
/** Bark surface of a stem between .5 and 6 m: for each height the true centre, and for 24 directions the radius and outward normal. */
const PY = .25, PN = 23, PA = 24;
function profile(g, lim) {
  const P = g.pos, I = g.idx, seg = Array.from({ length: PN }, () => []), out = new Float32Array(PN * (2 + PA * 3)); for (let t = 0; t < I.length; t += 3) { const v = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], lo = Math.min(P[v[0] + 1], P[v[1] + 1], P[v[2] + 1]), hi = Math.max(P[v[0] + 1], P[v[1] + 1], P[v[2] + 1]); for (let k = Math.max(0, Math.ceil((lo - .5) / PY)); k < PN && k * PY + .5 <= hi; k++) { const y = k * PY + .5, c = []; for (let e = 0; e < 3; e++) { const a = v[e], b = v[(e + 1) % 3], A = P[a + 1] - y, B = P[b + 1] - y; if (A * B < 0) { const q = A / (A - B); c.push(P[a] + (P[b] - P[a]) * q, P[a + 2] + (P[b + 2] - P[a + 2]) * q); } } if (c.length === 4) seg[k].push(c); } }
  let px = 0, pz = 0; for (let k = 0; k < PN; k++) { const S = seg[k], o = k * (2 + PA * 3); let x = 0, z = 0, n = 0; for (const s of S) { const mx = (s[0] + s[2]) / 2, mz = (s[1] + s[3]) / 2; if (Math.hypot(mx - px, mz - pz) > lim * 1.6) continue; const l = Math.hypot(s[2] - s[0], s[3] - s[1]); x += mx * l; z += mz * l; n += l; } if (n && lim < 1) { px = x / n; pz = z / n; } else if (n) { px = .6 * px + .4 * x / n; pz = .6 * pz + .4 * z / n; } out[o] = px; out[o + 1] = pz;
    for (let a = 0; a < PA; a++) { const dx = Math.cos(a / PA * TAU), dz = Math.sin(a / PA * TAU); let R = 0, nx = dx, nz = dz; for (const s of S) { const ex = s[2] - s[0], ez = s[3] - s[1], w = dx * ez - dz * ex; if (Math.abs(w) < 1e-9) continue; const qx = s[0] - px, qz = s[1] - pz, t = (qx * ez - qz * ex) / w, u = (qx * dz - qz * dx) / w; if (u < 0 || u > 1 || t < R || t > lim * 2.4) continue; R = t; const l = Math.hypot(ex, ez) || 1; nx = ez / l; nz = -ex / l; if (nx * dx + nz * dz < 0) { nx = -nx; nz = -nz; } } out[o + 2 + a * 3] = R; out[o + 3 + a * 3] = nx; out[o + 4 + a * 3] = nz; } } return out;
}
/** Point and normal on the bark of a planted stem. p: the perch entry. y above its foot, a: compass angle atan2(z, x). */
export function bark(p, y, a) {
  const T = p.skin, k = clamp(Math.round((y / p.s - .5) / PY), 0, PN - 1), o = k * (2 + PA * 3), la = a + p.yaw, i = ((Math.round(la / TAU * PA) % PA) + PA) % PA, j = o + 2 + i * 3, an = i / PA * TAU, c = Math.cos(p.yaw), q = Math.sin(p.yaw), R = T[j], lx = (T[o] + Math.cos(an) * R) * p.s, lz = (T[o + 1] + Math.sin(an) * R) * p.s; const X = lx - p.tz * y, Z = lz + p.tx * y; return [p.x + c * X + q * Z, p.y + y, p.z + c * Z - q * X, c * T[j + 1] + q * T[j + 2], c * T[j + 2] - q * T[j + 1], R * p.s];
}
export function* makeChunk(cx, cz, by) {
  const x0 = cx * CH, z0 = cz * CH, W = N + 3, H = new Float32Array(W * W), SP = new Float32Array(W * W * 4), CR = new Float32Array(W * W * 2), g = {};
  for (let j = 0; j < W; j++) { for (let i = 0; i < W; i++) { const x = x0 + (i - 1) * CELL, z = z0 + (j - 1) * CELL, k = j * W + i; ground(x, z, g); H[k] = g.h; SP[k * 4] = g.mud; SP[k * 4 + 1] = Math.max(g.bank, g.bed); SP[k * 4 + 2] = g.hollow; CR[k * 2] = g.creek - g.creekW; CR[k * 2 + 1] = g.trail - g.trailW; } if (j % 3 === 2) yield; }
  const M = N + 1, pos = new Float32Array(M * M * 3), nor = new Float32Array(M * M * 3), spl = new Float32Array(M * M * 4); let lo = 1e9, hi = -1e9;
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const k = (j + 1) * W + i + 1, o = j * M + i, h = H[k], nx = H[k - 1] - H[k + 1], nz = H[k - W] - H[k + W], l = Math.hypot(nx, 2 * CELL, nz); pos[o * 3] = x0 + i * CELL; pos[o * 3 + 1] = h; pos[o * 3 + 2] = z0 + j * CELL; nor[o * 3] = nx / l; nor[o * 3 + 1] = 2 * CELL / l; nor[o * 3 + 2] = nz / l; for (let c = 0; c < 3; c++) spl[o * 4 + c] = SP[k * 4 + c]; lo = Math.min(lo, h); hi = Math.max(hi, h); }
  const bil = (A, st, c, x, z) => { const u = (x - x0) / CELL + 1, v = (z - z0) / CELL + 1, i = Math.min(W - 2, Math.floor(u)), j = Math.min(W - 2, Math.floor(v)), a = u - i, b = v - j, k = (j * W + i) * st + c; return (A[k] * (1 - a) + A[k + st] * a) * (1 - b) + (A[k + W * st] * (1 - a) + A[k + (W + 1) * st] * a) * b; };
  const hAt = (x, z) => bil(H, 1, 0, x, z), cAt = (x, z) => bil(CR, 2, 0, x, z), tAt = (x, z) => bil(CR, 2, 1, x, z), slope = (x, z) => [(hAt(x + .24, z) - hAt(x - .24, z)) / .48, (hAt(x, z + .24) - hAt(x, z - .24)) / .48];
  yield;
  const r = rng(hash2(cx, cz, SEED + 1)), B = new Map(), col = []; const put = (name, x, y, z, s, yaw, tx = 0, tz = 0, seed = r()) => { const id = by[name]; let a = B.get(id); if (!a) B.set(id, a = []); a.push(x, y, z, s, yaw, tx, tz, seed); };
  const inside = (x, z) => x >= x0 && x < x0 + CH && z >= z0 && z < z0 + CH;
  // --- large trees and what lives on them
  const giants = []; const gi0 = Math.floor((x0 - 3) / GG), gi1 = Math.floor((x0 + CH + 3) / GG), gj0 = Math.floor((z0 - 3) / GG), gj1 = Math.floor((z0 + CH + 3) / GG);
  for (let j = gj0; j <= gj1; j++) for (let i = gi0; i <= gi1; i++) { const t = giantAt(i, j); if (t.ok) giants.push(t); }
  for (const t of giants) if (inside(t.x, t.z)) {
    put('giant' + t.kind, t.x, t.h, t.z, t.s, t.yaw, 0, 0, t.seed); const R = [.52, .42, .62][t.kind] * t.s; col.push(t.x, t.z, R + [.42, .32, .5][t.kind]);
    const ne = 1 + r.int(4); for (let e = 0; e < ne; e++) { const a = r() * TAU, h = r.range(3.6, 11), d = R * .96, n = r.pick(['fern_a', 'fern_b', 'anthurium_a', 'anthurium_b', 'anthurium_c']); put(n, t.x + Math.cos(a) * d, t.h + h, t.z + Math.sin(a) * d, r.range(1, 1.9), Math.PI / 2 - a, .75, 0); }   // epiphytes lean out from the bark
    const nl = r.int(3); for (let e = 0; e < nl; e++) { const a = r() * TAU, d = R + r.range(.5, 2.6), x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d; if (inside(x, z) && tAt(x, z) > .4) { put('liana0', x, hAt(x, z), z, r.range(.9, 1.25), r() * TAU); col.push(x, z, .08); } }
    if (r() < .6) { const a = r() * TAU, d = r.range(2, 5), x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d; if (inside(x, z)) put('liana2', x, hAt(x, z) + r.range(.3, 1.4), z, r.range(.9, 1.3), r() * TAU); }
    if (r() < .5) { const a = r() * TAU, x = t.x + Math.cos(a) * 3, z = t.z + Math.sin(a) * 3; if (inside(x, z)) put('liana1', x, hAt(x, z) + r.range(.4, 2), z, r.range(.85, 1.2), a); }
  }
  yield;
  // --- mid-storey: many slim stems, a few palms
  const C = 3.2, n = CH / C; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = x0 + (i + r()) * C, z = z0 + (j + r()) * C, u = r(), s = r.range(.78, 1.22); if (!inside(x, z) || cAt(x, z) < .5 || tAt(x, z) < .35) continue; const gp = gap(x, z); if (r() < .22 + gp * .55) continue;
    if (giants.some(t => Math.hypot(t.x - x, t.z - z) < 2.1)) continue; const wet = smooth(9, 1.5, cAt(x, z));
    const k = u < .18 + wet * .22 ? 'acai' : u < .25 + wet * .22 ? 'stilt' : u < .46 ? 'pole0' : u < .68 ? 'pole1' : u < .76 ? 'pole2' : 'pole3'; put(k, x, hAt(x, z), z, s, r() * TAU, r.range(-.035, .035), r.range(-.035, .035)); col.push(x, z, ({ pole2: .17, stilt: .5, pole3: .07 }[k] || .11) * s);
    if (r() < .1 && k[0] === 'p') { const a = r() * TAU; put(r.pick(['fern_b', 'anthurium_c']), x + Math.cos(a) * .08, hAt(x, z) + r.range(1.4, 4.5), z + Math.sin(a) * .08, r.range(.8, 1.3), Math.PI / 2 - a, .7, 0); }
  }
  yield;
  // --- understorey, in patches as on the real forest floor; lusher where light reaches the ground
  // the understorey is not one wall: it opens where deep shade or old flood water kept the tall plants out
  const glade = (x, z, c, t) => smooth(-.16, .1, noise(x * .05, z * .05, SEED + 21)) * Math.max(smooth(11, 7, t), smooth(9, 5, c));
  const plant = (x, z) => {
    const c = cAt(x, z), t = tAt(x, z); if (c < .12 || t < .12) return; const y = hAt(x, z) - .015, gp = gap(x, z), lush = clamp(.5 + gp * .5 + .5 * smooth(6, 1, c) + .22 * smooth(1.6, .3, t)), dens = .56 + .6 * noise(x * .11, z * .11, SEED + 3) + lush * .45; if (r() > dens) return;
    const p = noise(x * .085 + 3, z * .085, SEED + 5) + .55 * (r() - .5), q = noise(x * .07 - 9, z * .07, SEED + 6) + .5 * (r() - .5), yaw = r() * TAU, tl = () => r.range(-.09, .09), edge = Math.min(t, c), u = r(); let k, s;
    const wet = smooth(7, .8, c);
    if (edge > .9 && u < .15) { k = u < .085 ? 'palm0' : 'palm1'; s = r.range(.75, 1.2); }
    else if (edge > .5 && u < .25) { k = u < .18 ? 'sap2' : u < .225 ? 'sap0' : 'sap1'; s = r.range(.8, 1.25); }
    else if (wet + gp * .7 > .35 + r() * .5 && edge > .45) { k = r.pick(['heli0', 'heli1', 'heli0', 'caladium', 'pachira_a', 'palm0']); s = k === 'caladium' ? r.range(1.5, 2.3) : k === 'pachira_a' ? r.range(1, 1.6) : r.range(.8, 1.25); }
    else if (p > .3) { k = r.pick(['calathea_a', 'calathea_b', 'calathea_c']); s = r.range(1.4, 2.4); }
    else if (p > .1) { k = r.pick(['fern_a', 'fern_b', 'fern_c', 'fern_a']); s = r.range(1.1, 2); }
    else if (q > .22) { k = r.pick(['anthurium_a', 'anthurium_b', 'anthurium_c']); s = r.range(1.2, 2.1); }
    else if (q > .02) { k = r.pick(['pachira_a', 'pachira_b', 'pachira_c', 'sap1']); s = k === 'sap1' ? r.range(.6, 1.1) : r.range(.8, 1.35); }
    else if (q > -.16) { k = r.pick(['palm2', 'caladium', 'palm2', 'herb_a']); s = k === 'caladium' ? r.range(1.1, 1.9) : k === 'herb_a' ? r.range(2.6, 4) : r.range(.7, 1.3); }
    else { k = r.pick(['herb_a', 'herb_b', 'broadweed_a', 'sap1', 'fern_c']); s = k[0] === 'h' ? r.range(2.4, 4) : k[0] === 'b' ? r.range(2.5, 4) : r.range(.6, 1.2); }
    const op = glade(x, z, c, t); if (op > .05) { const S1 = by.list[by[k]].h * s; if (S1 > .75 && r() < op * .88) { if (r() < .45) return; k = r.pick(['fern_a', 'calathea_b', 'fern_c', 'anthurium_a', 'herb_a', 'sorrel']); s = k === 'herb_a' ? r.range(1.6, 2.4) : k === 'sorrel' ? r.range(1.4, 2.2) : r.range(.65, 1.1); } else if (S1 > .45) s *= 1 - .35 * op; }
    if (giants.some(g2 => Math.hypot(g2.x - x, g2.z - z) < .9)) return; put(k, x, y, z, s, yaw, tl(), tl());
  };
  for (let i = 0; i < 470; i++) { plant(x0 + r() * CH, z0 + r() * CH); if (i % 25 === 24) yield; }
  // seedlings and creepers
  for (let i = 0; i < 150; i++) { const x = x0 + r() * CH, z = z0 + r() * CH, c = cAt(x, z), t = tAt(x, z); if (c < .05 || t < -.12) continue; const k = r() < .3 ? 'sorrel' : r.pick(['broadweed_a', 'broadweed_b', 'fern_c', 'sap1']); put(k, x, hAt(x, z), z, k === 'sorrel' ? r.range(2, 3.6) : k === 'sap1' ? r.range(.22, .45) : k === 'fern_c' ? r.range(.5, 1) : r.range(1.3, 3), r() * TAU, r.range(-.15, .15), r.range(-.15, .15)); }
  yield;
  // --- litter, sticks and deadwood
  for (let i = 0; i < 620; i++) { const x = x0 + r() * CH, z = z0 + r() * CH, c = cAt(x, z), t = tAt(x, z); if (t < 0 && r() < .72) continue; let y = hAt(x, z); if (y < 0) { if (r() < .86 || c < -1.3) continue; put('litter' + r.int(3), x, .004, z, r.range(.6, .9), r() * TAU); continue; } const s = slope(x, z), yaw = r() * TAU, cy = Math.cos(yaw), sy = Math.sin(yaw); put('litter' + r.int(3), x, y, z, r.range(.8, 1.35), yaw, -Math.atan(s[0] * sy + s[1] * cy), Math.atan(s[0] * cy - s[1] * sy)); if (i % 90 === 89) yield; }
  for (let i = 0; i < 46; i++) { const x = x0 + r() * CH, z = z0 + r() * CH; if (tAt(x, z) < 0 && r() < .6 || cAt(x, z) < -.4) continue; put(r.pick(['stick_a', 'stick_b', 'stick_c']), x, hAt(x, z) + .01, z, r.range(.35, 1.1), r() * TAU, r.range(-.1, .1), r() * TAU); }
  for (let i = 0; i < 2; i++) if (r() < .42) { const x = x0 + r() * CH, z = z0 + r() * CH, yaw = r() * TAU, s = r.range(1.15, 2), a = r() < .5; if (tAt(x, z) < 2.6) continue; const c = Math.cos(yaw), d = Math.sin(yaw), L = 1.5 * s, hx = (hAt(clamp(x + c * L, x0, x0 + CH), clamp(z - d * L, z0, z0 + CH)) - hAt(clamp(x - c * L, x0, x0 + CH), clamp(z + d * L, z0, z0 + CH))) / (2 * L); put(a ? 'log_a' : 'log_b', x, hAt(x, z) + (a ? .02 : .22) * s, z, s, yaw, 0, Math.atan(hx)); for (let k = -2; k <= 2; k++) col.push(x + c * L * k * .42, z - d * L * k * .42, .2 * s); }
  if (r() < .2) { const x = x0 + r() * CH, z = z0 + r() * CH; if (tAt(x, z) > 1.3 && cAt(x, z) > 1) { const s = r.range(.9, 1.4); put('stump', x, hAt(x, z) + .02, z, s, r() * TAU); col.push(x, z, .42 * s); } }
  yield;
  // --- perches: level limbs beside the trail, over the creek, bare trees at the water, a log half in it
  const perch = [], seat = (kind, n, x, y, z, s, yaw, o = {}) => { const c = Math.cos(yaw), q = Math.sin(yaw); by.perch[n].forEach(([a, b, d, u, v, R, sl], i) => { const X = x + s * (c * a + q * d), Z = z + s * (c * d - q * a), dx = c * u + q * v, dz = c * v - q * u, l = Math.hypot(dx, dz) || 1; perch.push({ kind, i, x: X, y: y + s * (b + R), z: Z, dx: dx / l, dz: dz / l, slope: sl, up: y + s * b - ground(X, Z, g).h, id: perch.length, ...o }); }); };
  let nb = 0; for (let i = 0; i < 26 && nb < 2; i++) { const x = x0 + r() * CH, z = z0 + r() * CH, t = tAt(x, z), c = cAt(x, z); if (t < .9 || t > 3 || c < 2 || giants.some(k => Math.hypot(k.x - x, k.z - z) < 1.8)) continue; const q = trail(x, z), e = .5, n2 = Math.sign(Math.abs(trail(x - q.tz * e, z + q.tx * e).d) < Math.abs(q.d) ? 1 : -1), sg = r() < .5 ? 1 : -1, w = r.range(.35, .9), hx = -q.tz * n2 * w + q.tx * sg, hz = q.tx * n2 * w + q.tz * sg, yaw = Math.atan2(-hz, hx), n = nb ? 'bough0' : r() < .55 ? 'bough0' : 'bough1', s = r.range(.9, 1.12), y = hAt(x, z); if (giants.some(k => { for (let m = 1; m < 7; m++) if (Math.hypot(k.x - x - hx * m / Math.hypot(hx, hz), k.z - z - hz * m / Math.hypot(hx, hz)) < 1.1) return true; return false; })) continue; put(n, x, y, z, s, yaw); col.push(x, z, .16); seat('bough', n, x, y, z, s, yaw, { trail: true, limb: cx + ',' + cz + ',' + nb }); nb++; }
  for (let i = 0, k = 0; i < 16 && k < 1; i++) { const x = x0 + r() * CH, z = z0 + r() * CH, c = cAt(x, z); if (c < .25 || c > 1.7 || tAt(x, z) < 1.2) continue; const q = creek(x, z), e = .5, n2 = Math.abs(creek(x - q.tz * e, z + q.tx * e).d) < Math.abs(q.d) ? 1 : -1, sg = r.range(-.7, .7), hx = -q.tz * n2 + q.tx * sg, hz = q.tx * n2 + q.tz * sg, yaw = Math.atan2(-hz, hx), n = r() < .7 ? 'bough2' : 'bough0', s = r.range(.9, 1.1), y = hAt(x, z); if (giants.some(t => Math.hypot(t.x - x, t.z - z) < 1.6)) continue; put(n, x, y, z, s, yaw); col.push(x, z, .14); seat('bough', n, x, y, z, s, yaw, { creek: true, limb: cx + ',' + cz + ',c' }); k++; }
  if (r() < .55) for (let i = 0; i < 14; i++) { const x = x0 + r() * CH, z = z0 + r() * CH, c = cAt(x, z); if (c < .5 || c > 3 || tAt(x, z) < 1 || giants.some(t => Math.hypot(t.x - x, t.z - z) < 2.5)) continue; const yaw = r() * TAU, s = r.range(.8, 1.1), y = hAt(x, z); put('snag', x, y, z, s, yaw); col.push(x, z, .24 * s); seat('snag', 'snag', x, y, z, s, yaw, { creek: true }); break; }
  if (r() < .6) for (let i = 0; i < 20; i++) { const x = x0 + r() * CH, z = z0 + r() * CH, c = cAt(x, z); if (c < -1.5 || c > -.7) continue; const q = creek(x, z), a = r.range(-.5, .5), hx = q.tx + q.tz * a, hz = q.tz - q.tx * a, yaw = Math.atan2(-hz, hx), s = r.range(.75, .95); put('log_b', x, -.24 * s, z, s, yaw); seat('log', 'log_b', x, -.24 * s, z, s, yaw, { creek: true }); break; }
  // keep the view from the path to each limb free of saplings and palms
  { const limbs = new Map(); for (const p of perch) if (p.limb && !limbs.has(p.limb) && p.i === 3) limbs.set(p.limb, p); for (const p of limbs.values()) { let tx = p.x, tz = p.z; for (let i = 0; i < 4; i++) { const f = p.trail ? trail : creek, q = f(tx, tz), d = Math.abs(q.d), a = Math.abs(f(tx - q.tz * .4, tz + q.tx * .4).d) < d ? 1 : -1; tx -= q.tz * a * Math.min(d, 3); tz += q.tx * a * Math.min(d, 3); } const f = p.trail ? trail(tx, tz) : creek(tx, tz); const all = [...B].filter(([id]) => { const sp = by.list[id]; return sp.h > .6 && sp.h < 20 && !/bough|log|stump|snag|liana/.test(sp.name); }); for (const sd of [-8, -4, 0, 4, 8]) { const ax = tx + f.tx * sd, az = tz + f.tz * sd, ay = hAt(clamp(ax, x0, x0 + CH), clamp(az, z0, z0 + CH)) + 1.6; for (const [id, a] of all) for (let i = a.length - 8; i >= 0; i -= 8) { if (Math.hypot(a[i] - p.x, a[i + 2] - p.z) > 14) continue; const one = blockers(by.list, [[id, a.slice(i, i + 8)]]); if (Math.max(depth(one, ax, ay, az, p.x, p.y + .25, p.z), depth(one, ax, ay, az, p.x + p.dx * 1.2, p.y + .25, p.z + p.dz * 1.2), depth(one, ax, ay, az, p.x - p.dx * 1.2, p.y + .25, p.z - p.dz * 1.2)) < .22) continue; for (let c = 0; c < col.length; c += 3) if (Math.abs(col[c] - a[i]) < 1e-3 && Math.abs(col[c + 1] - a[i + 2]) < 1e-3) { col.splice(c, 3); break; } a.splice(i, 8); } } } }
  for (const n of ['log_a', 'log_b', 'stump']) { const a = B.get(by[n]); if (a) for (let i = 0; i < a.length; i += 8) if (a[i + 1] > .1) seat('log', n, a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4]); }
  { const a = B.get(by.heli1), f = by.perch.heli1[0]; if (a) for (let i = 0; i < a.length; i += 8) { const s = a[i + 3], c = Math.cos(a[i + 4]), q = Math.sin(a[i + 4]), h = f[3] - a[i + 4]; perch.push({ kind: 'flower', x: a[i] + s * (c * f[0] + q * f[2]), y: a[i + 1] + s * f[1], z: a[i + 2] + s * (c * f[2] - q * f[0]), dx: Math.cos(h), dz: Math.sin(h), id: perch.length }); } }
  for (const t of giants) if (inside(t.x, t.z)) perch.push({ kind: 'trunk', x: t.x, y: t.h, z: t.z, R: [.52, .42, .62][t.kind] * t.s, H: 20, id: perch.length, skin: by.skin['giant' + t.kind], s: t.s, yaw: t.yaw, tx: 0, tz: 0 }); for (const [n, R] of [['pole0', .075], ['pole1', .055], ['pole2', .12], ['pole3', .038]]) { const a = B.get(by[n]); if (a) for (let i = 0; i < a.length; i += 8) perch.push({ kind: 'pole', x: a[i], y: a[i + 1], z: a[i + 2], R: R * a[i + 3] * 1.05, H: 5, id: perch.length, skin: by.skin[n], s: a[i + 3], yaw: a[i + 4], tx: a[i + 5], tz: a[i + 6] }); }
  // gaps let more light and weather down; stored per vertex for the ground material
  for (let j = 0; j < M; j += 4) for (let i = 0; i < M; i += 4) { const v = gap(x0 + i * CELL, z0 + j * CELL); for (let b = 0; b < 4 && j + b < M; b++) for (let a = 0; a < 4 && i + a < M; a++) spl[((j + b) * M + i + a) * 4 + 3] = v; }
  const inst = new Map(); for (const [k, a] of B) inst.set(k, new Float32Array(a)); yield; const block = blockers(by.list, inst);
  return { cx, cz, x: x0 + CH / 2, z: z0 + CH / 2, lo, hi, pos, nor, spl, inst, col: new Float32Array(col), perch, block };
}
export const GRID_INDEX = (() => { const M = N + 1, I = new Uint16Array(N * N * 6); let k = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * M + i; I[k++] = a; I[k++] = a + M; I[k++] = a + 1; I[k++] = a + 1; I[k++] = a + M; I[k++] = a + M + 1; } return I; })();
