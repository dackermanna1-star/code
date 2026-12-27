// Background generation: everything between the compressed tile and GPU-ready buffers happens here.
import { inflate, decode, ground } from './tile.js';
import { prep, boxes, buildings, mask, groundColour, terrain, raster, at, TS } from './build.js';
import { infra, water } from './infra.js';
import { rng, hash2, clamp } from './math.js';
import { detail } from './detail.js';
import { nightLights } from './streets.js';

let pal = null; const cache = new Map(), KEEP = 10; // decoded tiles, least recently used first
async function tile(tx, ty, buf) {
  const k = tx + ',' + ty; let p = cache.get(k); if (p) { cache.delete(k); cache.set(k, p); return p; }
  if (!buf) return null; p = inflate(new Uint8Array(buf)).then(u => { const T = decode(u, tx, ty); prep(T); return T; });
  cache.set(k, p); while (cache.size > KEEP) cache.delete(cache.keys().next().value); return p;
}
const to4444 = a => { const n = a.length / 4, o = new Uint16Array(n); for (let i = 0; i < n; i++) o[i] = a[i * 4] >> 4 << 12 | a[i * 4 + 1] >> 4 << 8 | a[i * 4 + 2] >> 4 << 4 | a[i * 4 + 3] >> 4; return o; };
const to5551 = a => { const n = a.length / 4, o = new Uint16Array(n); for (let i = 0; i < n; i++) o[i] = a[i * 4] >> 3 << 11 | a[i * 4 + 1] >> 3 << 6 | a[i * 4 + 2] >> 3 << 1 | (a[i * 4 + 3] > 127 ? 1 : 0); return o; };
// land cover kind on a 2 m raster
function kinds(T) {
  if (T.kind) return T.kind; const N = 512, g = new OffscreenCanvas(N, N).getContext('2d', { willReadFrequently: true }), k = N / 1000; g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.setTransform(k, 0, 0, k, 0, N);
  for (const { k: c, L } of T.green) { g.fillStyle = `rgb(${c * 8},0,0)`; for (const P of L) { g.beginPath(); for (const q of P) { g.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]); g.closePath(); } g.fill('evenodd'); } }
  const d = g.getImageData(0, 0, N, N).data, o = T.kind = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) o[i] = d[i * 4] % 8 ? 0 : d[i * 4] >> 3; return o;
}
// 8-byte tree instances: x, z, base height, height, seed. Surveyed street trees first, then planted by land cover.
function trees(T) {
  raster(T); const K = kinds(T), out = [], surveyed = T.pts[1] || []; const add = (x, z, h, s) => out.push([x, z, ground(T.H, x, z), h, s]);
  for (let i = 0; i < surveyed.length; i += 4) add(surveyed[i], surveyed[i + 1], surveyed[i + 3] ? clamp(surveyed[i + 3] / 10, 2.5, 25) : 7, (hash2(surveyed[i] * 10, surveyed[i + 1] * 10) & 127) | 128);
  const step = 6.4, n = Math.floor(1000 / step), nS = out.length;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const h = hash2(T.tx * 4001 + i, T.ty * 4001 + j), r = rng(h), x = (i + r()) * step, z = -(j + r()) * step, k = K[((z + 1000) * .512 | 0) * 512 + (x * .512 | 0)], b = at(T, x, z), q = r();
    if (b) continue; const p = k === 2 ? .92 : k === 10 ? .34 : k === 1 ? .24 : k === 13 ? .3 : k === 3 ? .07 : k === 8 ? .1 : k === 0 ? .055 : 0; if (q > p) continue;
    if (k !== 2 && (at(T, x + 2, z) | at(T, x - 2, z) | at(T, x, z + 2) | at(T, x, z - 2)) & (k ? 5 : 13)) continue;
    add(x, z, k === 2 ? 9 + r() * 9 : k === 0 ? 2.6 + r() * 3.4 : 5 + r() * 9, r() * 128 | 0);
  }
  const S = out.slice(nS), rr = rng(7); for (let i = S.length - 1; i > 0; i--) { const j = rr() * (i + 1) | 0, t = S[i]; S[i] = S[j]; S[j] = t; } // random order makes any prefix an even thinning
  const all = [...out.slice(0, nS), ...S], b = new ArrayBuffer(all.length * 8), u16 = new Uint16Array(b), u8 = new Uint8Array(b); all.forEach(([x, z, y, h, s], i) => { u16[i * 4] = x * 60; u16[i * 4 + 1] = (z + 1000) * 60; u16[i * 4 + 2] = clamp((y - T.y0) * 32, 0, 65535); u8[i * 8 + 6] = h * 10; u8[i * 8 + 7] = s; }); return { b, n: all.length, fixed: nS };
}
// triangle soup on a 64 x 64 grid for first-person collision (positions in 1/TS m)
export function collider(meshes, Q = TS, half = 512, G = 64, skip = null) { // skip: index ranges of the first mesh that never block
  let nv = 0, ni = 0; for (const m of meshes) { nv += m.v.byteLength / 24; ni += m.ni; } const pos = new Int16Array(nv * 3), idx = new Uint32Array(ni); let o = 0, q = 0;
  for (const m of meshes) { const a = new Int16Array(m.v), n = m.v.byteLength / 24, ix = m.w === 2 ? new Uint16Array(m.i) : new Uint32Array(m.i); for (let i = 0; i < n; i++) { pos[(o + i) * 3] = a[i * 12]; pos[(o + i) * 3 + 1] = a[i * 12 + 1]; pos[(o + i) * 3 + 2] = a[i * 12 + 2]; } let k = 0; for (let i = 0; i < m.ni; i++) { if (skip && m === meshes[0]) { while (k < skip.length && skip[k][1] <= i) k++; if (k < skip.length && i >= skip[k][0]) continue; } idx[q++] = ix[i] + o; } o += n; }
  const S = 2 * half * Q / G, cnt = new Uint32Array(G * G + 1), cell = v => clamp(Math.floor((v + half * Q) / S), 0, G - 1), nt = q / 3 | 0, span = t => { const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3; return [cell(Math.min(pos[a], pos[b], pos[c])), cell(Math.max(pos[a], pos[b], pos[c])), cell(Math.min(pos[a + 2], pos[b + 2], pos[c + 2])), cell(Math.max(pos[a + 2], pos[b + 2], pos[c + 2]))]; };
  for (let t = 0; t < nt; t++) { const [a, b, c, d] = span(t); for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) cnt[z * G + x + 1]++; } for (let i = 0; i < G * G; i++) cnt[i + 1] += cnt[i];
  const list = new Uint32Array(cnt[G * G]), at2 = cnt.slice(); for (let t = 0; t < nt; t++) { const [a, b, c, d] = span(t); for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) list[at2[z * G + x]++] = t; } return { pos, idx: idx.slice(0, q), start: cnt, list, q: Q, half, G };
}
const bufs = m => m ? [m.v, m.i] : [];
const jobs = {
  init(m) { pal = m.pal; return [{}, []]; },
  async far(m) {
    const T = await tile(m.tx, m.ty, m.buf), H = terrain(T), bx = boxes(T, pal), col = to5551(groundColour(T, pal)), inf = infra(T), w = water(T), tr = trees(T), nl = nightLights(T); let y1 = -1e9, y0 = 1e9; for (const h of T.H) { if (h > y1) y1 = h; if (h < y0) y0 = h; } let top = y1; if (T.B) for (let i = 0; i < T.B.n; i++) { const t = T.pre.base[i] + T.B.h[i]; if (t > top) top = t; }
    T.inf = null; const heights = T.H.slice();
    return [{ y0: T.y0, lo: y0, hi: Math.max(top, y1 + 12), H, box: bx, nb: T.B ? T.B.n : 0, col, inf, water: w, trees: tr, heights, light: nl.tex, lights: nl.b, nl: nl.n }, [nl.tex.buffer, nl.b, H, col.buffer, heights.buffer, tr.b, ...(bx ? [bx] : []), ...(w ? [w] : []), ...bufs(inf)]];
  },
  async near(m) {
    const T = await tile(m.tx, m.ty, m.buf), b = buildings(T, pal), inf = infra(T), mk = to4444(mask(T, 0, -1000, 1000, 1024)), col = collider([b, inf].filter(Boolean));
    const names = []; if (T.B) for (const [i, n] of T.B.name) names.push([T.pre.box[i].x, T.pre.box[i].z, T.pre.base[i] + T.B.h[i], n]);
    const ways = T.ways.filter(w => w.c <= 13).map(w => ({ c: w.c, p: w.p, y: w.y, h: w.h, el: w.el, n: w.n, lanes: w.lanes, one: w.one, name: w.name, sw: w.sw, deg: w.deg })), rail = T.rail.map(w => ({ c: w.c, p: w.p, y: w.y, n: w.n, el: w.el, name: w.name }));
    return [{ b, mask: mk, col, names, ways, rail, addr: T.addr, parks: T.parks, sig: (T.pts[2] || new Float32Array(0)).slice(), cross: (T.pts[3] || new Float32Array(0)).slice() }, [mk.buffer, col.pos.buffer, col.idx.buffer, col.start.buffer, col.list.buffer, ...bufs(b)]];
  },
  async cell(m) { const T = await tile(m.tx, m.ty, m.buf); return detail(T, m.cx, m.cz, pal, { mask, to4444, collider }); },
};
self.onmessage = async e => { const m = e.data; try { const [r, t] = await jobs[m.t](m); r.id = m.id; r.t = m.t; self.postMessage(r, [...new Set(t)]); } catch (err) { self.postMessage({ id: m.id, t: m.t, err: `${m.t} ${m.tx},${m.ty}: ${err && err.stack || err}` }); } };
