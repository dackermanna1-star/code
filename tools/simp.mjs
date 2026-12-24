// mesh simplification for people: node simp.mjs <dir with meshoptimizer> <in.bin> <out.bin>
import fs from 'fs'; import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import path from 'path';
const [, , nm, inp, out] = process.argv, { MeshoptSimplifier: S } = await import(pathToFileURL(path.join(nm, 'node_modules/meshoptimizer/index.js')).href); await S.ready; S.useExperimentalFeatures = true;
const b = fs.readFileSync(inp), n = b.readUInt32LE(0), H = JSON.parse(b.subarray(4, 4 + n)), buf = b.buffer.slice(b.byteOffset + 4 + n + (4 - n % 4) % 4, b.byteOffset + b.length), res = [], R = [];
for (const p of H) {
  const pos = new Float32Array(buf, p.o[0], p.nv * 3), at = new Float32Array(buf, p.o[1], p.nv * 5), idx = new Uint32Array(buf, p.o[2], p.ni); let cur = idx; const L = [];
  for (const [t, err] of p.lod) {
    let r = cur; const want = Math.max(3, Math.floor(t) * 3);
    if (cur.length > want) { r = S.simplifyWithAttributes(cur, pos, 3, at, 5, [p.wn, p.wn, p.wn, p.wu, p.wu], null, want, err, ['Permissive', 'Prune'].slice(p.perm ? 0 : 1))[0]; if (r.length > want * 1.25 && p.sloppy) r = S.simplifySloppy(cur, pos, 3, null, want, 1)[0]; }
    L.push([R.length, r.length]); R.push(r); cur = r;
  }
  res.push(L);
}
const flat = R.map(r => Buffer.from(new Uint32Array(r).buffer)), off = []; let o = 0; for (const f of flat) { off.push(o); o += f.length; } const J = Buffer.from(JSON.stringify(res.map(L => L.map(([k, m]) => [off[k], m])))), hd = Buffer.alloc(4); hd.writeUInt32LE(J.length); fs.writeFileSync(out, Buffer.concat([hd, J, ...flat]));
