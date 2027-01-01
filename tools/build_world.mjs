// node tools/build_world.mjs  ->  assets/world.json + assets/world.bin (gzip)
import fs from 'fs'; import zlib from 'zlib'; import { fileURLToPath } from 'url'; import path from 'path';
import { buildWorld } from '../src/world/build.js'; import { demSampler } from '../src/world/dem.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), A = root + '/assets';
const b = fs.readFileSync(A + '/env/dem.bin'), dem = demSampler(new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)));
const t0 = Date.now(), W = buildWorld({ dem, log: m => console.log(((Date.now() - t0) / 1e3).toFixed(1) + 's', m) });
const chunks = []; let off = 0; const put = ta => { const u = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength), o = off; chunks.push(u); off += u.length; const p = (8 - off % 8) % 8; if (p) { chunks.push(Buffer.alloc(p)); off += p; } return [o, ta.length]; };
const q8 = x => Math.max(-127, Math.min(127, Math.round(x * 127))), J = { meshes: {}, sets: {} }; let tv = 0, ti = 0;
for (const [n, m] of Object.entries(W.meshes)) {
  const P = m.geo ? m.geo.p : m.pos, N = m.geo ? m.geo.n : m.nor, nv = P.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
  const c = lo.map((l, i) => (l + hi[i]) / 2), s = Math.max(...lo.map((l, i) => (hi[i] - l) / 2)) || 1, mud = m.kind === 'mud', st = mud ? 16 : 20, B = Buffer.alloc(nv * st), wmax = m.geo ? Math.max(...m.geo.w.slice(0, 1e5), 0) : 0;
  for (let i = 0; i < nv; i++) { const o = i * st; for (let k = 0; k < 3; k++) { B.writeInt16LE(Math.round((P[i * 3 + k] - c[k]) / s * 32767), o + k * 2); B.writeInt8(q8(N[i * 3 + k]), o + 8 + k); }
    if (mud) { for (let k = 0; k < 4; k++) B[o + 12 + k] = m.mat ? m.mat[i * 4 + k] : 0; }
    else { const g = m.geo; B.writeUInt16LE(Math.round(Math.min(1, Math.max(0, g.w[i])) * 65535), o + 6); B.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(g.u[i * 2] * 2048))), o + 12); B.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(g.u[i * 2 + 1] * 2048))), o + 14); for (let k = 0; k < 3; k++) B[o + 16 + k] = Math.max(0, Math.min(255, Math.round(g.c[i * 4 + k] * 128))); B[o + 19] = g.c[i * 4 + 3]; } }
  const I = m.geo ? m.geo.i : m.idx; if (nv > 65535) throw new Error(n + ' ' + nv); const [vo] = put(B), [io, ic] = put(new Uint16Array(I)); J.meshes[n] = { k: m.kind, c: c.map(x => +x.toFixed(5)), s: +s.toFixed(6), vo, vc: nv, io, ic }; tv += nv; ti += ic / 3;
}
for (const [n, s] of Object.entries(W.sets)) { const d = s.data; if (!d.length) continue; d.sort((a, b) => (Math.floor(a[0] / 9) - Math.floor(b[0] / 9)) || (Math.floor(a[2] / 9) - Math.floor(b[2] / 9))); const f = new Float32Array(d.flat()), [o] = put(f); J.sets[n] = { o, n: d.length, lods: s.lods, dist: s.dist, r: s.r, stone: s.stone, model: s.model, plant: s.plant, center: s.center }; }
const hm = new Int16Array(W.hm.data.map(x => Math.round(x * 1000))); J.hm = { nx: W.hm.nx, nz: W.hm.nz, o: put(hm)[0] }; J.gm = put(W.gm)[0]; J.mask = { nx: W.mask.nx, nz: W.mask.nz, o: put(W.mask.data)[0] };
J.circles = put(new Float32Array(W.circles.flat())); J.hearths = put(new Float32Array(W.hearths.flat())); J.drips = put(new Float32Array(W.drips.flat()));
const raw = Buffer.concat(chunks), gz = zlib.gzipSync(raw, { level: 9 }); fs.writeFileSync(A + '/world.bin', gz); fs.writeFileSync(A + '/world.json', JSON.stringify(J)); J.size = raw.length;
console.log(`verts ${tv} tris ${ti} raw ${(raw.length / 1e6).toFixed(1)}MB gz ${(gz.length / 1e6).toFixed(1)}MB`, Object.entries(J.sets).map(([k, s]) => k + ':' + s.n).join(' '));
