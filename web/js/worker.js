// Mesh worker: fetch, inflate, decode, build. Nothing here touches the GPU or the page.
import { noise3 } from './noise.js';
import { Packs, decode, inflate } from './store.js';
import { QB } from './qb.js';
import { Tile, rings } from './geom/tile.js';
import { ground } from './geom/ground.js';
import { mid, detail, walls } from './geom/bldg.js';
import { rail } from './geom/rail.js';
import { far } from './geom/far.js';
import { street } from './geom/street.js';
let R, F, IDX; const cache = new Map();
async function tile(i, j) {
  const k = i + '_' + j; let t = cache.get(k); if (!t) { t = R.get(i, j).then(async b => b ? new Tile(decode(await inflate(b)), i, j) : null); cache.set(k, t); t.catch(() => cache.delete(k)); if (cache.size > 40) cache.delete(cache.keys().next().value); } const T = await t; if (T) T.edgeOut = edgeOut(T); return T;
}
// how far a platform edge is from the nearest track: the outer edge gets the windscreen
const edgeOut = T => q => { const p = T.d.tk_p; if (!p) return 0; const N = p.length / 3, x = (q[1][0] + q[2][0]) / 2 + 128, y = (q[1][1] + q[2][1]) / 2 + 128; let m = 1e9; for (let k = 0; k < N; k++) m = Math.min(m, Math.hypot(p[k] / 100 - x, p[N + k] / 100 - y)); return m; };
const pack = (...qs) => { const m = qs.map(q => q.n ? q.out() : null); return [m, m.filter(Boolean).map(q => q.b)]; };
const join = (a, ...r) => { for (const b of r) { const n = b.n * 80; while (a.cap * 80 < a.n * 80 + n + 80) a.grow(); a.u.set(b.u.subarray(0, n), a.n * 80); a.n += b.n; } return a; };
const J = {
  async init(m) { R = new Packs(m.base, 't', 3); F = new Packs(m.base, 'f', 2); IDX = m.idx; return [{}]; },
  async mid({ i, j }) {
    const T = await tile(i, j); if (!T) return [null]; const wy = IDX.y0 + (j + .5) * 256, [gq, gm, gc] = ground(T), [bq, bc] = mid(T), [rq, rc] = rail(T, wy), d = T.d, [ms, tr] = pack(join(gq, bq, rq), gm, join(gc, bc, rc));
    // collision walls + building lookup for the page
    const W = [], B = []; for (const b of walls(T)) for (const P of b.P) for (let k = 0; k < P.n; k++) { const c = P.c[k]; if (c === 0 || c === 5 || c === 1 && P.b[k] > 2.5) continue; const n = (k + 1) % P.n; W.push(P.x[k], P.y[k], P.x[n], P.y[n], b.z + P.zt[k], b.id); }
    // light spilling out of shopfronts after dark
    const SL = []; for (const b of walls(T)) if (b.g & 1) for (const P of b.P) for (let k = 0; k < P.n; k++) if (P.c[k] === 6) { const n = (k + 1) % P.n, ax = P.x[k], ay = P.y[k], ex = P.x[n] - ax, ey = P.y[n] - ay, l = Math.hypot(ex, ey), m = Math.max(1, Math.round(l / 5.5)); if (l < 2) continue; for (let q = 0; q < m; q++) { const t = (q + .5) / m; SL.push(ax + ex * t + ey / l * 1.3, ay + ey * t - ex / l * 1.3, b.z + 2.6, ((ax * 7 + ay * 13 + q * 5) % 1 + 1) % 1); } } const sl = new Float32Array(SL);
    const w = new Float32Array(W), z = T.z.slice(), dz = T.dz ? T.dz.slice() : null, keep = {}; for (const k of ['pr_t', 'pr_x', 'pr_y', 'pr_r', 'pr_v', 'tr_x', 'tr_y', 'tr_k', 'tr_h', 'tr_r', 'g_c', 'g_nr', 'g_rl', 'g_x', 'g_y', 'd_c', 'd_nr', 'd_rl', 'd_x', 'd_y', 'st_k', 'st_x', 'st_y', 'st_n', 'st_a', 'b_no', 'b_st', 'b_yr', 'b_a', 'b_f', 'b_np', 'p_n', 'n_b', 'n_n', 'tk_k', 'tk_n', 'tk_p', 'bn', 'en_p', 'en_n', 'v_x', 'v_y', 'sa_z', 'sa_n', 'sa_x', 'sa_y', 'sa_k', 'p_z', 'p_g', 'b_z', 'b_c', 'v_c', 'b_g']) if (d[k]) keep[k] = d[k];
    return [{ ms, w, z, dz, d: keep, sl }, [...tr, w.buffer, sl.buffer, z.buffer, ...(dz ? [dz.buffer] : [])]];
  },
  async det({ i, j, q }) {
    const T = await tile(i, j); if (!T) return [null]; const r = detail(T, q, IDX.names); street(r, T, q, IDX.names, IDX); const [ms, tr] = pack(r.Q, r.C, r.G); let img = null; if (r.G.n && r.A.cv) { img = r.A.cv.transferToImageBitmap(); tr.push(img); } return [{ ms, img }, tr];
  },
  // one building by itself, close-up quality, for the pieces that break off it
  async one({ i, j, b }) {
    const T = await tile(i, j); if (!T) return [null]; const [mq, mc] = mid(T, b), r = detail(T, 0, IDX.names, b), Q = r.Q; let n = 0; for (let k = 0; k < mq.n; k++) { if (mq.s[k * 40 + 3] & 4) continue; if (k !== n) mq.u.copyWithin(n * 80, k * 80, k * 80 + 80); n++; } mq.n = n; const [ms, tr] = pack(join(Q, mq), join(r.C, mc)); return [{ ms }, tr];
  },
  async far({ i, j }) { return far(decode(await inflate(await F.get(i, j)))); },
};
J.zip = async ({ b, back }) => { const s = new Blob([b]).stream().pipeThrough(back ? new DecompressionStream('deflate-raw') : new CompressionStream('deflate-raw')), r = await new Response(s).arrayBuffer(); return [r, [r]]; };
J.noise = async ({ n }) => { const d = noise3(n); return [d, [d.buffer]]; };
onmessage = async e => { const { id, t } = e.data; try { const [r, tr] = await J[t](e.data); postMessage({ id, r }, tr || []); } catch (x) { postMessage({ id, err: String(x && x.stack || x) }); } };
