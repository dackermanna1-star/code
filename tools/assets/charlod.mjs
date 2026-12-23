// Appends a decimated index buffer to every character so distant zombies cost a third of the triangles.
import fs from 'fs';
import { MeshoptSimplifier as S } from 'meshoptimizer';
await S.ready;
const D = new URL('../../assets/chars/', import.meta.url);
for (const f of fs.readdirSync(D).filter(f => f.endsWith('.json'))) {
  const J = JSON.parse(fs.readFileSync(new URL(f, D))),
    bf = new URL(f.replace('.json', '.bin'), D);
  let b = fs.readFileSync(bf);
  const base = J.nv * 28 + J.ni * 2;
  b = b.subarray(0, base);
  const ab = b.buffer.slice(b.byteOffset, b.byteOffset + base),
    pos = new Float32Array(ab, 0, J.nv * 3),
    nor = new Int8Array(ab, J.nv * 12, J.nv * 4),
    uv = new Uint16Array(ab, J.nv * 16, J.nv * 2),
    ix = new Uint16Array(ab, J.nv * 28, J.ni);
  const at = new Float32Array(J.nv * 5);
  for (let i = 0; i < J.nv; i++) at.set([nor[i * 4] / 127, nor[i * 4 + 1] / 127, nor[i * 4 + 2] / 127, uv[i * 2] / 65535, uv[i * 2 + 1] / 65535], i * 5);
  const r = S.simplifyWithAttributes(
    new Uint32Array(ix.subarray(0, J.opaque)),
    pos,
    3,
    at,
    5,
    [0.2, 0.2, 0.2, 1.5, 1.5],
    null,
    Math.floor((J.opaque * 0.3) / 3) * 3,
    0.03,
    [],
  )[0];
  const pad = (4 - (base % 4)) % 4;
  J.lod = [base + pad, r.length];
  fs.writeFileSync(bf, Buffer.concat([b, Buffer.alloc(pad), Buffer.from(new Uint16Array(r).buffer)]));
  fs.writeFileSync(new URL(f, D), JSON.stringify(J));
  console.log(J.id, J.opaque / 3, '->', r.length / 3);
}
