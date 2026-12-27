// Background generation: everything between the compressed tile and GPU-ready buffers happens here.
import { collider } from './collide.js';
import { inflate, decode, ground } from './tile.js';
import { prep, boxes, buildings, mask, groundColour, terrain, raster, at, TS } from './build.js';
import { infra, water } from './infra.js';
import { rng, hash2, clamp } from './math.js';
import { detail, DS } from './detail.js';
import { segment } from './props.js';
import { nightLights, shopPos, trunks } from './streets.js';
import { net, packNet } from './net.js';
import { mapPicture } from './mappic.js';

let pal = null; const cache = new Map(), KEEP = 10; // decoded tiles, least recently used first
async function tile(tx, ty, buf) {
  const k = tx + ',' + ty; let p = cache.get(k); if (p) { cache.delete(k); cache.set(k, p); return p; }
  if (!buf) return null; p = inflate(new Uint8Array(buf)).then(u => { const T = decode(u, tx, ty); prep(T); net(T); return T; });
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
  raster(T); const K = kinds(T), out = []; const add = (x, z, h, s) => out.push([x, z, ground(T.H, x, z), h, s]);
  for (const [x, z, h, sx, sz] of trunks(T)) add(x, z, h, (hash2(sx * 10, sz * 10) & 127) | 128);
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
const bufs = m => m ? [m.v, m.i] : [];
// Largest simple room behind a shop front that stays inside the building: [clear to one side, clear to the other, depth].
function clear(T, b, p) {
  const B = T.B, o = B.off[b], n = B.nv[b], xy = B.xy, ray = (x, z, dx, dz) => { let m = 1e9; for (let i = 0; i < n; i++) { const a = (o + i) * 2, c = (o + (i + 1) % n) * 2, ex = xy[c] - xy[a], ez = xy[c + 1] - xy[a + 1], d = dx * ez - dz * ex; if (Math.abs(d) < 1e-6) continue; const t = ((xy[a] - x) * ez - (xy[a + 1] - z) * ex) / d, s = ((xy[a] - x) * dz - (xy[a + 1] - z) * dx) / d; if (t > 1e-3 && s >= 0 && s <= 1 && t < m) m = t; } return m; };
  const tx = -p.nz, tz = p.nx, ix = p.x - p.nx * .25, iz = p.z - p.nz * .25; let dp = Math.min(13, ray(ix, iz, -p.nx, -p.nz) - .15), l = 6, r = 6; if (dp < 3 || dp > 1e8) return null;
  for (const need of [dp, dp * .7, dp * .45]) { l = r = 6; const D = Math.max(3, need); for (let z = .1; z < D; z += D / 7) { const x = ix - p.nx * z, y = iz - p.nz * z; l = Math.min(l, ray(x, y, -tx, -tz)); r = Math.min(r, ray(x, y, tx, tz)); } if (l + r > 3.2 && Math.min(l, r) > .8) return [l - .12, r - .12, D]; } return null;
}
const jobs = {
  init(m) { pal = m.pal; return [{}, []]; },
  async far(m) {
    const T = await tile(m.tx, m.ty, m.buf), H = terrain(T), bx = boxes(T, pal), col = to5551(groundColour(T, pal)), inf = infra(T), w = water(T), tr = trees(T), nl = nightLights(T); let y1 = -1e9, y0 = 1e9; for (const h of T.H) { if (h > y1) y1 = h; if (h < y0) y0 = h; } let top = y1; if (T.B) for (let i = 0; i < T.B.n; i++) { const t = T.pre.base[i] + T.B.h[i]; if (t > top) top = t; }
    T.inf = null; const heights = T.H.slice();
    return [{ y0: T.y0, lo: y0, hi: Math.max(top, y1 + 12), H, box: bx, nb: T.B ? T.B.n : 0, col, inf, water: w, trees: tr, heights, light: nl.tex, lights: nl.b, nl: nl.n }, [nl.tex.buffer, nl.b, H, col.buffer, heights.buffer, tr.b, ...(bx ? [bx] : []), ...(w ? [w] : []), ...bufs(inf)]];
  },
  async near(m) {
    const T = await tile(m.tx, m.ty, m.buf), b = buildings(T, pal), inf = infra(T), mk = to4444(mask(T, 0, -1000, 1000, 1024)), col = collider([b, inf].filter(Boolean));
    const first = b ? b.first : null, names = []; if (T.B) for (const [i, n] of T.B.name) names.push([T.pre.box[i].x, T.pre.box[i].z, T.pre.base[i] + T.B.h[i], n]);
    const wet = new Uint8Array(31250); for (let j = 0, i = 0; j < 500; j++) for (let x = 0; x < 500; x++, i++) if (at(T, x * 2 + 1, -j * 2 - 1) & 8) wet[i >> 3] |= 1 << (i & 7); // 2 m water map
    const doors = T.shops.filter(q => q.lv <= 1 || q.lv === 99).map(q => { const p = shopPos(T, q), r = clear(T, q.b, p); return r && [p.x, p.z, p.nx, p.nz, r[0], r[1], r[2], q.k, q.name || '']; }).filter(Boolean);
    const ways = T.ways.filter(w => w.c > 8 && w.c <= 13).map(w => ({ c: w.c, p: w.p, y: w.y, h: w.h, el: w.el, n: w.n, name: w.name, deg: w.deg })), rail = T.rail.map(w => ({ c: w.c, p: w.p, y: w.y, n: w.n, el: w.el, name: w.name }));
    return [{ b, first, mask: mk, col, names, doors, wet, ways, rail, addr: T.addr, parks: T.parks, net: packNet(T) }, [mk.buffer, wet.buffer, col.pos.buffer, col.idx.buffer, col.start.buffer, col.list.buffer, ...bufs(b)]];
  },
  async map(m) { const T = await tile(m.tx, m.ty, m.buf), c = mapPicture(T, m.size || 512), b = c.transferToImageBitmap(); return [{ b }, [b]]; },
  async props(m) { const T = await tile(m.tx, m.ty, m.buf), [r] = detail(T, m.cx, m.cz, pal, { mask: () => new Uint8Array(4 * 512 * 512), to4444: a => a, collider: () => ({ pos: new Int16Array(0), idx: new Uint32Array(0), start: new Uint32Array(0), list: new Uint32Array(0) }) }), raw = [r.solid, r.cut, r.tiny, r.tinyCut].map(q => q && { v: q.v, i: q.i, w: q.w, ni: q.ni }), objs = segment(raw, DS), t = []; for (const q of raw) if (q) t.push(q.v, q.i); return [{ raw, objs, y: r.y }, t]; },
  async cell(m) { const T = await tile(m.tx, m.ty, m.buf); return detail(T, m.cx, m.cz, pal, { mask, to4444, collider }); },
};
self.onmessage = async e => { const m = e.data; try { const [r, t] = await jobs[m.t](m); r.id = m.id; r.t = m.t; self.postMessage(r, [...new Set(t)]); } catch (err) { self.postMessage({ id: m.id, t: m.t, err: `${m.t} ${m.tx},${m.ty}: ${err && err.stack || err}` }); } };
