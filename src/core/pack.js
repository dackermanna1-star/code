// Reader for the compact model packs written by tools/assets: gzip + meshopt-coded 16-byte vertices, expanded to the renderer's 36-byte layout.
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { bytes } from './assets.js';
export async function gunzip(u8) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
export async function loadPack(name) { const u = await gunzip(bytes(name)); await MeshoptDecoder.ready; const dv = new DataView(u.buffer), jl = dv.getUint32(0, true), h = JSON.parse(new TextDecoder().decode(u.subarray(8, 8 + jl))); return { ...h, u, base: 8 + jl }; }
const tone = (c) => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, c) / 2) * 255)));
// g = group table: [layer, type, rough, metal, r, g, b, id]; o.age / o.ext override the ext attribute
export function unpackMesh(pk, m, q, o = {}) {
  const V = new Uint8Array(q.nv * 16), isz = q.w ? 4 : 2, I = q.w ? new Uint32Array(q.ni) : new Uint16Array(q.ni); MeshoptDecoder.decodeVertexBuffer(V, q.nv, 16, pk.u.subarray(pk.base + q.v[0], pk.base + q.v[0] + q.v[1])); MeshoptDecoder.decodeIndexBuffer(new Uint8Array(I.buffer), q.ni, isz, pk.u.subarray(pk.base + q.i[0], pk.base + q.i[0] + q.i[1]));
  const out = new ArrayBuffer(q.nv * 36), f = new Float32Array(out), s = new Int16Array(out), u = new Uint8Array(out), iv = new DataView(V.buffer), b = m.bb, sx = (b[3] - b[0]) / 65535, sy = (b[4] - b[1]) / 65535, sz = (b[5] - b[2]) / 65535, w = m.uv, su = (w[2] - w[0]) / 65535, sv = (w[3] - w[1]) / 65535, G = m.groups.map((g) => [g[0], g[1], Math.round(Math.min(1, g[2]) * 255), Math.round(Math.min(1, g[3]) * 255), tone(g[4]), tone(g[5]), tone(g[6]), g[7] || 0]);
  for (let i = 0; i < q.nv; i++) { const a = i * 16, k = i * 9, B = i * 36, y = b[1] + iv.getUint16(a + 2, true) * sy; f[k] = b[0] + iv.getUint16(a, true) * sx; f[k + 1] = y; f[k + 2] = b[2] + iv.getUint16(a + 4, true) * sz; s[i * 18 + 6] = iv.getInt16(a + 8, true); s[i * 18 + 7] = iv.getInt16(a + 10, true); f[k + 4] = w[0] + iv.getUint16(a + 12, true) * su; f[k + 5] = w[1] + iv.getUint16(a + 14, true) * sv; const g = G[V[a + 6]]; u[B + 24] = g[0]; u[B + 25] = g[1]; u[B + 26] = g[2]; u[B + 27] = g[3]; u[B + 28] = g[4]; u[B + 29] = g[5]; u[B + 30] = g[6]; u[B + 31] = V[a + 7]; if (o.wind) o.wind(u, B + 32, f[k], y, f[k + 2], g, i, V[a + 7]); else { u[B + 32] = Math.max(1, Math.min(255, (y / 8) * 255)); u[B + 33] = 0; u[B + 34] = (o.age ?? 0.5) * 255; u[B + 35] = g[7]; } }
  return { vb: u, ib: I, nv: q.nv, ni: q.ni, bb: [...b], marks: [] };
}
