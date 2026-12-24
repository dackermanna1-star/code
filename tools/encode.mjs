// meshopt: vertex-cache order + codec. usage: node encode.mjs RAW_DIR ASSETS_DIR   (NODE_PATH-style import of meshoptimizer)
import fs from 'fs'; import { createRequire } from 'module'; const [,, RAW, AS, NM] = process.argv;
const { MeshoptEncoder: E } = await import(NM + '/meshoptimizer/meshopt_encoder.js'); await E.ready;
const man = JSON.parse(fs.readFileSync(RAW + '/man.json')), raw = fs.readFileSync(RAW + '/geo.raw'), out = []; let off = 0;
const put = b => { const o = off; out.push(Buffer.from(b.buffer, b.byteOffset, b.byteLength)); off += b.byteLength; const p = (4 - off % 4) % 4; if (p) { out.push(Buffer.alloc(p)); off += p; } return [o, b.byteLength]; };
for (const g of man.geo) {
  const [io, , ic] = g.idx, idx = new Uint32Array(raw.buffer.slice(raw.byteOffset + io, raw.byteOffset + io + ic * 4)); const [remap, n] = E.reorderMesh(idx, true, true); const st = {};
  for (const [k, [o, sz, cnt]] of Object.entries(g.st)) { const src = raw.subarray(o, o + sz * cnt), dst = new Uint8Array(sz * n); for (let i = 0; i < cnt; i++) { const j = remap[i]; if (j !== 0xffffffff) dst.set(src.subarray(i * sz, i * sz + sz), j * sz); } st[k] = [...put(E.encodeVertexBuffer(dst, n, sz)), sz]; }
  g.n = n; g.idx = [...put(E.encodeIndexBuffer(new Uint8Array(idx.buffer), ic, 4)), ic]; g.st = st;
}
fs.writeFileSync(AS + '/geo.bin', Buffer.concat(out)); fs.writeFileSync(AS + '/scene.json', JSON.stringify(man)); console.log('geo.bin', (off / 1e6).toFixed(1), 'MB');
