// What grows where. Chunks of 16 m are generated on demand, a few milliseconds at a time, from the world seed alone.
import * as P from './plants.js';
import { ground, gap } from './terrain.js';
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
  const by = {}; for (const s of S) by[s.name] = s.id; return { list: S, by };
}

const GG = 11.5;                                                    // spacing of the large trees
function giantAt(i, j, o = {}) {
  const r = rng(hash2(i, j, SEED)), x = (i + .5 + r.range(-.36, .36)) * GG, z = (j + .5 + r.range(-.36, .36)) * GG, k = r(); o.x = x; o.z = z; o.ok = false; if (k > .93) return o;
  const g = ground(x, z); if (g.trail < g.trailW + 1.5 || g.creek < g.creekW + 1.6 || gap(x, z) > .55 + .3 * r()) return o;
  o.ok = true; o.h = g.h; o.kind = r.int(3); o.s = r.range(.82, 1.14); o.yaw = r() * TAU; o.seed = r(); return o;
}

/** Generator: yields often so the caller can spread the work over frames. Returns the finished chunk. */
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
    if (giants.some(g2 => Math.hypot(g2.x - x, g2.z - z) < .9)) return; put(k, x, y, z, s, yaw, tl(), tl());
  };
  for (let i = 0; i < 470; i++) { plant(x0 + r() * CH, z0 + r() * CH); if (i % 50 === 49) yield; }
  // seedlings and creepers
  for (let i = 0; i < 150; i++) { const x = x0 + r() * CH, z = z0 + r() * CH, c = cAt(x, z), t = tAt(x, z); if (c < .05 || t < -.12) continue; const k = r() < .3 ? 'sorrel' : r.pick(['broadweed_a', 'broadweed_b', 'fern_c', 'sap1']); put(k, x, hAt(x, z), z, k === 'sorrel' ? r.range(2, 3.6) : k === 'sap1' ? r.range(.22, .45) : k === 'fern_c' ? r.range(.5, 1) : r.range(1.3, 3), r() * TAU, r.range(-.15, .15), r.range(-.15, .15)); }
  yield;
  // --- litter, sticks and deadwood
  for (let i = 0; i < 620; i++) { const x = x0 + r() * CH, z = z0 + r() * CH, c = cAt(x, z), t = tAt(x, z); if (t < 0 && r() < .72) continue; let y = hAt(x, z); if (y < 0) { if (r() < .86 || c < -1.3) continue; put('litter' + r.int(3), x, .004, z, r.range(.6, .9), r() * TAU); continue; } const s = slope(x, z), yaw = r() * TAU, cy = Math.cos(yaw), sy = Math.sin(yaw); put('litter' + r.int(3), x, y, z, r.range(.8, 1.35), yaw, -Math.atan(s[0] * sy + s[1] * cy), Math.atan(s[0] * cy - s[1] * sy)); if (i % 200 === 199) yield; }
  for (let i = 0; i < 46; i++) { const x = x0 + r() * CH, z = z0 + r() * CH; if (tAt(x, z) < 0 && r() < .6 || cAt(x, z) < -.4) continue; put(r.pick(['stick_a', 'stick_b', 'stick_c']), x, hAt(x, z) + .01, z, r.range(.35, 1.1), r() * TAU, r.range(-.1, .1), r() * TAU); }
  for (let i = 0; i < 2; i++) if (r() < .42) { const x = x0 + r() * CH, z = z0 + r() * CH, yaw = r() * TAU, s = r.range(1.15, 2), a = r() < .5; if (tAt(x, z) < 2.6) continue; const c = Math.cos(yaw), d = Math.sin(yaw), L = 1.5 * s, hx = (hAt(clamp(x + c * L, x0, x0 + CH), clamp(z - d * L, z0, z0 + CH)) - hAt(clamp(x - c * L, x0, x0 + CH), clamp(z + d * L, z0, z0 + CH))) / (2 * L); put(a ? 'log_a' : 'log_b', x, hAt(x, z) + (a ? .02 : .22) * s, z, s, yaw, 0, Math.atan(hx)); for (let k = -2; k <= 2; k++) col.push(x + c * L * k * .42, z - d * L * k * .42, .2 * s); }
  if (r() < .2) { const x = x0 + r() * CH, z = z0 + r() * CH; if (tAt(x, z) > 1.3 && cAt(x, z) > 1) { const s = r.range(.9, 1.4); put('stump', x, hAt(x, z) + .02, z, s, r() * TAU); col.push(x, z, .42 * s); } }
  // gaps let more light and weather down; stored per vertex for the ground material
  for (let j = 0; j < M; j += 4) for (let i = 0; i < M; i += 4) { const v = gap(x0 + i * CELL, z0 + j * CELL); for (let b = 0; b < 4 && j + b < M; b++) for (let a = 0; a < 4 && i + a < M; a++) spl[((j + b) * M + i + a) * 4 + 3] = v; }
  const inst = new Map(); for (const [k, a] of B) inst.set(k, new Float32Array(a));
  return { cx, cz, x: x0 + CH / 2, z: z0 + CH / 2, lo, hi, pos, nor, spl, inst, col: new Float32Array(col) };
}
export const GRID_INDEX = (() => { const M = N + 1, I = new Uint16Array(N * N * 6); let k = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * M + i; I[k++] = a; I[k++] = a + M; I[k++] = a + 1; I[k++] = a + 1; I[k++] = a + M; I[k++] = a + M + 1; } return I; })();
