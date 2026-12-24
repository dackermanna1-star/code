// meshopt: vertex-cache order + codec. usage: node encode.mjs RAW_DIR ASSETS_DIR   (NODE_PATH-style import of meshoptimizer)
import fs from 'fs'; import { createRequire } from 'module'; const [,, RAW, AS, NM, PRE = ''] = process.argv;
const { MeshoptEncoder: E } = await import(NM + '/meshoptimizer/meshopt_encoder.js'); await E.ready; const { MeshoptSimplifier: Z } = await import(NM + '/meshoptimizer/meshopt_simplifier.js'); await Z.ready; let full = 0, thin = 0;
const man = JSON.parse(fs.readFileSync(RAW + '/man.json')), raw = fs.readFileSync(RAW + '/geo.raw'), out = []; let off = 0;
const put = b => { const o = off; out.push(Buffer.from(b.buffer, b.byteOffset, b.byteLength)); off += b.byteLength; const p = (4 - off % 4) % 4; if (p) { out.push(Buffer.alloc(p)); off += p; } return [o, b.byteLength]; };
for (const g of man.geo) {
  const [io, , ic] = g.idx, idx = new Uint32Array(raw.buffer.slice(raw.byteOffset + io, raw.byteOffset + io + ic * 4)); const [remap, n] = E.reorderMesh(idx, true, true); const st = {};
  for (const [k, [o, sz, cnt]] of Object.entries(g.st)) { const src = raw.subarray(o, o + sz * cnt), dst = new Uint8Array(sz * n); for (let i = 0; i < cnt; i++) { const j = remap[i]; if (j !== 0xffffffff) dst.set(src.subarray(i * sz, i * sz + sz), j * sz); } st[k] = [...put(E.encodeVertexBuffer(dst, n, sz)), sz]; }
  if (PRE && g.kind === 'prop') {   // a lighter version for reflections and for far away: at most a centimetre off
    const [o, sz, cnt] = g.st.pos, P = new Float32Array(n * 3), v = new Uint16Array(raw.buffer.slice(raw.byteOffset + o, raw.byteOffset + o + sz * cnt)), w = sz / 2; for (let i = 0; i < cnt; i++) { const j = remap[i]; if (j !== 0xffffffff) for (let k = 0; k < 3; k++) P[j * 3 + k] = v[i * w + k] / 65535 * g.s; }
    const [q] = Z.simplify(idx, P, 3, Math.floor(ic * .22 / 3) * 3, .011, ['ErrorAbsolute', 'Prune']), t = new Uint32Array(q); E.reorderMesh; full += ic; thin += t.length; g.lod = [...put(E.encodeIndexBuffer(new Uint8Array(t.buffer), t.length, 4)), t.length];
  }
  g.n = n; g.idx = [...put(E.encodeIndexBuffer(new Uint8Array(idx.buffer), ic, 4)), ic]; g.st = st;
}
fs.writeFileSync(AS + '/' + PRE + 'geo.bin', Buffer.concat(out)); fs.writeFileSync(AS + '/' + (PRE ? PRE + 'site.json' : 'scene.json'), JSON.stringify(man)); if (PRE) console.log('light version', (thin / full * 100).toFixed(0) + ' %'); console.log(PRE + 'geo.bin', (off / 1e6).toFixed(1), 'MB');
