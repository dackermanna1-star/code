// Mesh worker: fetch, inflate, decode, build. Nothing here touches the GPU or the page.
import { noise3 } from './noise.js';
import { soil } from './soil.js';
import { foot } from './geom/foot.js';
import { Packs, decode, inflate } from './store.js';
import { QB } from './qb.js';
import { L } from './layers.js';
import { Tile, rings } from './geom/tile.js';
import { ground } from './geom/ground.js';
import { mid, detail, walls } from './geom/bldg.js';
import { rail } from './geom/rail.js';
import { far } from './geom/far.js';
import { setMats } from './geom/match.js';
import { street } from './geom/street.js';
import { setArt } from './geom/decal.js';
import { fonts } from './geom/sign.js';
import { grime } from './geom/grime.js';
import { litter } from './geom/litter.js';
import { home } from './geom/home.js';
let R, F, IDX, MI = null, BASE = ''; const cache = new Map();
// records of buildings matched to photographs, kept apart from the city packs so that better photos can replace them
const records = async k => { MI ||= fetch(BASE + 'match/index.json').then(r => r.ok ? r.json() : { tiles: [] }).then(m => { if (m.mats) setMats(m.mats); return m; }).catch(() => ({ tiles: [] })); const m = await MI; return m.tiles.includes(k) ? fetch(BASE + `match/${k}.json`).then(r => r.ok ? r.json() : null).catch(() => null) : null; };
// street detail: which tiles have it, and what was found out about their shops, walls and graffiti
let ST = null, KIT = null; const kit = () => KIT ||= Promise.all([fonts(BASE.replace(/data\/$/, 'vendor/fonts/')), fetch(BASE + 'art/art.json').then(r => r.ok ? r.json() : null).then(a => a && setArt(a)).catch(() => null)]);
const near = (l, x0, y0, m) => l.filter(p => p[0] > x0 - m && p[0] < x0 + 256 + m && p[1] > y0 - m && p[1] < y0 + 256 + m).map(p => [p[0] - x0 - 128, p[1] - y0 - 128, p[2]]);
// borough-wide records: where graffiti was reported to 311 (by 2 km squares, so a tile looks through few) and who may put tables outside
const reports = () => fetch(BASE + 'street/graf.json').then(r => r.json()).then(o => { const b = Uint8Array.from(atob(o.grf1), c => c.charCodeAt(0)).buffer, v = new DataView(b), n = v.getUint32(4, true), g = new Map(), c = new Uint8Array(b, 8 + 4 * n, n); for (let k = 0; k < n; k++) { const x = v.getUint16(8 + 2 * k, true) * .4 + IDX.x0, y = v.getUint16(8 + 2 * (n + k), true) * .4 + IDX.y0; for (const i of new Set([x - 64, x + 64].map(q => Math.floor(q / 2048)))) for (const j of new Set([y - 64, y + 64].map(q => Math.floor(q / 2048)))) { const h = i + '_' + j, l = g.get(h); l ? l.push([x, y, c[k]]) : g.set(h, [[x, y, c[k]]]); } } return g; }).catch(() => new Map());
const details = async (k, i, j) => {
  ST ||= fetch(BASE + 'street/index.json').then(r => r.ok ? r.json() : { tiles: [] }).then(async m => { [m.G, m.D] = await Promise.all([m.graf ? reports() : new Map(), m.dine ? fetch(BASE + 'street/dine.json').then(r => r.json()).catch(() => []) : []]); return m; }).catch(() => ({ tiles: [] })); const m = await ST; if (!m.all && !m.tiles.includes(k)) return null; await kit();
  const o = (m.recs || []).includes(k) ? await fetch(BASE + `street/${k}.json`).then(r => r.ok ? r.json() : {}).catch(() => ({})) : {}, x0 = IDX.x0 + i * 256, y0 = IDX.y0 + j * 256; if (m.G) { const c = m.G.get(Math.floor((x0 + 128) / 2048) + '_' + Math.floor((y0 + 128) / 2048)); o.graf = c ? near(c, x0, y0, 48) : []; o.dine = near(m.D, x0, y0, 0); } return o;
};
async function tile(i, j) {
  const k = i + '_' + j; let t = cache.get(k); if (!t) { t = R.get(i, j).then(async b => { if (!b) return null; const T = new Tile(decode(await inflate(b)), i, j); [T.match, T.street] = await Promise.all([records(k), details(k, i, j)]); if (T.street) litter(T); return T; }); cache.set(k, t); t.catch(() => cache.delete(k)); if (cache.size > 40) cache.delete(cache.keys().next().value); } const T = await t; if (T) T.edgeOut = edgeOut(T); return T;
}
// how far a platform edge is from the nearest track: the outer edge gets the windscreen
const edgeOut = T => q => { const p = T.d.tk_p; if (!p) return 0; const N = p.length / 3, x = (q[1][0] + q[2][0]) / 2 + 128, y = (q[1][1] + q[2][1]) / 2 + 128; let m = 1e9; for (let k = 0; k < N; k++) m = Math.min(m, Math.hypot(p[k] / 100 - x, p[N + k] / 100 - y)); return m; };
const pack = (...qs) => { const m = qs.map(q => q.n ? q.out() : null); return [m, m.filter(Boolean).map(q => q.b)]; };
// order: quadrant by quadrant, in each first what is always there and then what the close-up version replaces; last the few quads with holes in them.
// r: 8 offsets and the start of the cut-outs, so whole ranges can be left out of a draw
const sort = (q, cx = 0, cy = 0) => { const N = q.n, K = new Uint8Array(N), C = new Uint32Array(10); if (!N) return null; for (let i = 0; i < N; i++) { const o = i * 40, f = q.s[o + 3]; let k; if (q.u[i * 80 + 16] >= L.CUT) k = 8; else if (f & 4) k = (f & 3) * 2 + 1; else { const x = q.s[o] + q.s[o + 20] - cx, y = q.s[o + 1] + q.s[o + 21] - cy; k = (x > 0 ? 2 : 0) + (y > 0 ? 4 : 0); } K[i] = k; C[k + 1]++; } for (let k = 0; k < 9; k++) C[k + 1] += C[k]; const r = Array.from(C), at = C.slice(), b = new ArrayBuffer(N * 80), S = new Float64Array(q.b, 0, N * 10), D = new Float64Array(b); for (let i = 0; i < N; i++) { const o = at[K[i]]++ * 10, p = i * 10; for (let k = 0; k < 10; k++) D[o + k] = S[p + k]; } const bb = new Float32Array(24), s = new Int16Array(b); for (let g = 0; g < 4; g++) { let a = 1e9, c = 1e9, e = 1e9, f = -1e9, h = -1e9, l = -1e9; for (let i = r[g * 2] * 40, n = r[g * 2 + 2] * 40; i < n; i += 10) { const x = s[i], y = s[i + 1], z = s[i + 2]; if (x < a) a = x; if (x > f) f = x; if (y < c) c = y; if (y > h) h = y; if (z < e) e = z; if (z > l) l = z; } bb.set([a / 100, c / 100, e / 80 + q.z0, f / 100, h / 100, l / 80 + q.z0], g * 6); } return { n: N, b, z0: q.z0, r, bb }; };
const join = (a, ...r) => { for (const b of r) { const n = b.n * 80; while (a.cap * 80 < a.n * 80 + n + 80) a.grow(); a.u.set(b.u.subarray(0, n), a.n * 80); a.n += b.n; } return a; };
const J = {
  async init(m) { BASE = m.base; R = new Packs(m.base, 't', 3); F = new Packs(m.base, 'f', 2); IDX = m.idx; return [{}]; },
  async mid({ i, j }) {
    const T = await tile(i, j); if (!T) return [null]; const wy = IDX.y0 + (j + .5) * 256, [gq, gm, gc] = ground(T), [bq, bc] = mid(T), [rq, rc] = rail(T, wy), d = T.d, [ms, tr] = pack(gm, join(gc, bc, rc)), M0 = sort(join(gq, bq, rq)); ms.unshift(M0); if (M0) tr.push(M0.b);
    // collision walls + building lookup for the page
    const W = [], sk = [], mb = {}; let pi = 0; for (const b of walls(T)) for (let q = 0; q < b.P.length; q++, pi++) { const P = b.P[q]; if (b.m) mb[b.id] = [b.m.e, ...b.m.g, b.m.w]; if (b.m && b.m.k && b.m.k.includes(q)) { sk.push(pi); continue; } for (let k = 0; k < P.n; k++) { const c = P.c[k]; if (c === 0 || c === 5 || c === 1 && P.b[k] > 2.5) continue; const n = (k + 1) % P.n; W.push(P.x[k], P.y[k], P.x[n], P.y[n], b.z + P.zt[k], b.id); } }
    for (const b of walls(T)) if (b.m && b.m.k) for (const f of b.m.f) if (!f.hang) W.push(...f.a, ...f.b, f.s[f.s.length - 1][0], b.id);      // where a porch was taken out of the outline, the house front behind it
    // light spilling out of shopfronts after dark
    const SL = []; for (const b of walls(T)) if (b.g & 1) for (const P of b.P) for (let k = 0; k < P.n; k++) if (P.c[k] === 6) { const n = (k + 1) % P.n, ax = P.x[k], ay = P.y[k], ex = P.x[n] - ax, ey = P.y[n] - ay, l = Math.hypot(ex, ey), m = Math.max(1, Math.round(l / 5.5)); if (l < 2) continue; for (let q = 0; q < m; q++) { const t = (q + .5) / m; SL.push(ax + ex * t + ey / l * 1.3, ay + ey * t - ex / l * 1.3, b.z + 2.6, ((ax * 7 + ay * 13 + q * 5) % 1 + 1) % 1); } } const sl = new Float32Array(SL);
    const w = new Float32Array(W), z = T.z.slice(), dz = T.dz ? T.dz.slice() : null, keep = {}; for (const k of ['pr_t', 'pr_x', 'pr_y', 'pr_r', 'pr_v', 'tr_x', 'tr_y', 'tr_k', 'tr_h', 'tr_r', 'g_c', 'g_nr', 'g_rl', 'g_x', 'g_y', 'd_c', 'd_nr', 'd_rl', 'd_x', 'd_y', 'st_k', 'st_x', 'st_y', 'st_n', 'st_a', 'b_no', 'b_st', 'b_yr', 'b_a', 'b_f', 'b_np', 'p_n', 'n_b', 'n_n', 'tk_k', 'tk_n', 'tk_p', 'bn', 'en_p', 'en_n', 'v_x', 'v_y', 'sa_z', 'sa_n', 'sa_x', 'sa_y', 'sa_k', 'p_z', 'p_g', 'b_z', 'b_c', 'v_c', 'b_g']) if (d[k]) keep[k] = d[k];
    const hd = new Float32Array([...(gq.hd || []), ...bq.hd, ...(rq.hd || [])]); return [{ ms, w, z, dz, d: keep, sl, hd, sk, mb }, [...tr, hd.buffer, w.buffer, sl.buffer, z.buffer, ...(dz ? [dz.buffer] : [])]];
  },
  async det({ i, j, q }) {
    const T = await tile(i, j); if (!T) return [null]; const r = detail(T, q, IDX.names); street(r, T, q, IDX.names, IDX); if (T.street) { home(r, T); grime(r, T); } const S0 = sort(r.Q, ((q & 1) * 2 - 1) * 12800, ((q >> 1) * 2 - 1) * 12800), [ms, tr] = pack(r.C, r.G, r.D.q, foot(T, q)); ms.unshift(S0); if (S0) tr.push(S0.b); let img = null; if (r.G.n) { img = r.A.image(); if (img) tr.push(img); } const hd = new Float32Array(r.Q.hd); tr.push(hd.buffer); return [{ ms, img, hd }, tr];
  },
  // one building by itself, close-up quality, for the pieces that break off it
  async one({ i, j, b }) {
    const T = await tile(i, j); if (!T) return [null]; const [mq, mc] = mid(T, b), r = detail(T, 0, IDX.names, b), Q = r.Q; let n = 0; for (let k = 0; k < mq.n; k++) { if (mq.s[k * 40 + 3] & 4) continue; if (k !== n) mq.u.copyWithin(n * 80, k * 80, k * 80 + 80); n++; } mq.n = n; const [ms, tr] = pack(join(Q, mq), join(r.C, mc)); return [{ ms }, tr];
  },
  async far({ i, j }) { return far(decode(await inflate(await F.get(i, j)))); },
};
J.zip = async ({ b, back }) => { const s = new Blob([b]).stream().pipeThrough(back ? new DecompressionStream('deflate-raw') : new CompressionStream('deflate-raw')), r = await new Response(s).arrayBuffer(); return [r, [r]]; };
J.soil = async () => { const d = soil(); return [d, [d.buffer]]; };
J.noise = async ({ n }) => { const d = noise3(n); return [d, [d.buffer]]; };
onmessage = async e => { const { id, t } = e.data; try { const [r, tr] = await J[t](e.data); postMessage({ id, r }, tr || []); } catch (x) { postMessage({ id, err: String(x && x.stack || x) }); } };
