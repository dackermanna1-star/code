// Loads textures (into texture arrays) and packed scans, reporting real progress in bytes.
import * as T from '../vendor/three.module.min.js';
import { smooth, clamp } from './util.js';

const LAYERS = { foliage: 16, wood: 11, ground: 5 };
// approximate sizes so the progress bar moves honestly even when the server sends no length
async function bytes(url, on) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); if (!r.body) { const b = await r.arrayBuffer(); on(b.byteLength); return new Uint8Array(b); }
  const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; on(value.length); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
/** Base64 text to bytes, straight from the download without building a giant string. */
function unbase(b) { const L = new Uint8Array(128), A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'; for (let i = 0; i < 64; i++) L[A.charCodeAt(i)] = i; let n = b.length; while (n && (b[n - 1] === 61 || b[n - 1] < 33)) n--; const o = new Uint8Array(n * 3 >> 2); let k = 0; for (let i = 0; i < n; i += 4) { const a = L[b[i]] << 18 | L[b[i + 1]] << 12 | (i + 2 < n ? L[b[i + 2]] << 6 : 0) | (i + 3 < n ? L[b[i + 3]] : 0); o[k++] = a >> 16; if (k < o.length) o[k++] = a >> 8 & 255; if (k < o.length) o[k++] = a & 255; } return o; }
const opts = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
async function bitmap(data, type, size) { const blob = new Blob([data], { type }); let bm = await createImageBitmap(blob, opts); if (bm.width !== size) { const b2 = await createImageBitmap(blob, { ...opts, resizeWidth: size, resizeHeight: size, resizeQuality: 'high' }); bm.close(); bm = b2; } return bm; }

function makeArray(c, size, layers, srgb, aniso, srcs) {
  const t = new T.DataArrayTexture(null, size, size, layers), g = c.createTexture(); c.activeTexture(c.TEXTURE0); c.bindTexture(c.TEXTURE_2D_ARRAY, g); const lv = Math.log2(size) + 1 | 0; c.texStorage3D(c.TEXTURE_2D_ARRAY, lv, srgb ? c.SRGB8_ALPHA8 : c.RGBA8, size, size, layers);
  c.pixelStorei(c.UNPACK_FLIP_Y_WEBGL, false); c.pixelStorei(c.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); c.pixelStorei(c.UNPACK_ALIGNMENT, 4); c.pixelStorei(c.UNPACK_COLORSPACE_CONVERSION_WEBGL, c.NONE);
  c.texParameteri(c.TEXTURE_2D_ARRAY, c.TEXTURE_MIN_FILTER, c.LINEAR_MIPMAP_LINEAR); c.texParameteri(c.TEXTURE_2D_ARRAY, c.TEXTURE_MAG_FILTER, c.LINEAR); c.texParameteri(c.TEXTURE_2D_ARRAY, c.TEXTURE_WRAP_S, c.REPEAT); c.texParameteri(c.TEXTURE_2D_ARRAY, c.TEXTURE_WRAP_T, c.REPEAT);
  const ex = c.getExtension('EXT_texture_filter_anisotropic'); if (ex) c.texParameterf(c.TEXTURE_2D_ARRAY, ex.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(aniso, c.getParameter(ex.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  t.glTex = g; t.size = size; t.put = (i, bm) => { c.bindTexture(c.TEXTURE_2D_ARRAY, g); c.texSubImage3D(c.TEXTURE_2D_ARRAY, 0, 0, 0, i, size, size, 1, c.RGBA, c.UNSIGNED_BYTE, bm); bm.close?.(); }; t.done = () => { c.bindTexture(c.TEXTURE_2D_ARRAY, g); c.generateMipmap(c.TEXTURE_2D_ARRAY); c.bindTexture(c.TEXTURE_2D_ARRAY, null); }; return t;
}
/** Runs jobs with bounded concurrency. */
export async function pool(jobs, n = 6) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) await jobs[i++](); })); }

export async function loadWorld(ctx, q, base, progress) {
  const sizes = await (await fetch(base + 'sizes.json')).json(); const jobs = [], tex = {}, files = []; let total = 0, got = 0; const on = n => { got += n; progress(got / total); };
  for (const g of Object.keys(LAYERS)) { const S = g === 'ground' ? q.ground : q.tex, D = g === 'ground' ? q.ground : g === 'foliage' ? q.leafD || q.tex : q.tex, dir = g === 'ground' ? `tex/ground_${q.groundSet}` : 'tex'; tex[g + 'A'] = makeArray(ctx, S, LAYERS[g], true, g === 'ground' ? q.aniso : Math.min(4, q.aniso)); tex[g + 'D'] = makeArray(ctx, D, LAYERS[g], false, g === 'ground' ? q.aniso : 2);
    for (let i = 0; i < LAYERS[g]; i++) for (const [k, ext, size] of [['A', 'a.webp', S], ['D', 'd.jpg', D]]) { const f = `${dir}/${g}_${i}_${ext}`; files.push(f); jobs.push(async () => { const b = await bytes(base + f, on); tex[g + k].put(i, await bitmap(b, k === 'A' ? 'image/webp' : 'image/jpeg', size)); }); } }
  let bin, idx; for (const f of ['models/scans.txt', 'models/scans.json']) { files.push(f); jobs.unshift(async () => { const b = await bytes(base + f, on); if (f.endsWith('json')) idx = JSON.parse(new TextDecoder().decode(b)); else bin = unbase(b); }); }
  const zoo = {}; for (const f of ['animals/animals.txt', 'animals/animals.json']) { files.push(f); jobs.splice(2, 0, async () => { const b = await bytes(base + f, on); if (f.endsWith('json')) zoo.index = JSON.parse(new TextDecoder().decode(b)); else zoo.bin = unbase(b).buffer; }); }
  for (const f of files) total += sizes[f] || 3e5; await pool(jobs, 8); for (const k in tex) tex[k].done();
  return { tex, scans: unpack(bin.buffer, idx), zoo };
}
/** Expands quantised scans and derives wind flex, occlusion and phase from shape. */
function unpack(buf, idx) {
  const out = {}; for (const [name, m] of Object.entries(idx)) {
    const { lo, hi, uv } = m, h = hi[1], R = Math.max(-lo[0], hi[0], -lo[2], hi[2]); const lods = m.lods.map(l => { const n = l.verts, q = new Int16Array(buf, l.pos, n * 4), nn = new Int8Array(buf, l.nor, n * 4), uu = new Uint16Array(buf, l.uv, n * 2), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), u = new Float32Array(n * 2), dat = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) { pos[i * 3 + c] = lo[c] + (q[i * 4 + c] / 32767 * .5 + .5) * (hi[c] - lo[c]); nor[i * 3 + c] = nn[i * 4 + c] / 127; } u[i * 2] = uv[0] + uu[i * 2] / 65535 * (uv[1] - uv[0]); u[i * 2 + 1] = uv[0] + uu[i * 2 + 1] / 65535 * (uv[1] - uv[0]); const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], rr = Math.hypot(x, z) / R, a = Math.atan2(z, x); dat[i * 4] = nn[i * 4 + 3]; dat[i * 4 + 1] = m.wood ? .42 : clamp(rr * .75 + .35 * y / h); dat[i * 4 + 2] = m.wood ? .9 : .38 + .62 * smooth(0, 1, rr * .7 + .6 * y / h); dat[i * 4 + 3] = m.wood ? 0 : .5 + .5 * Math.sin(a * 2); }
      return { pos, nor, uv: u, dat, idx: l.i16 ? new Uint16Array(buf, l.idx, l.tris * 3) : new Uint32Array(buf, l.idx, l.tris * 3) }; });
    out[name] = { lods, wood: m.wood, r: Math.hypot(R, 0) * 1.1, h: m.wood ? Math.max(.3, h) : h }; } return out;
}
