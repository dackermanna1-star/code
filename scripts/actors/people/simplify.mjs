// node simplify.mjs <in.bin> <out.bin>; quadric simplification with attributes (meshoptimizer, MIT)
import fs from 'fs'; import { MeshoptSimplifier as S } from '../../../node_modules/meshoptimizer/meshopt_simplifier.js';
await S.ready; const b = fs.readFileSync(process.argv[2]); const h = new Uint32Array(b.buffer.slice(b.byteOffset, b.byteOffset + 24)); const [nv, ni, na, tgt, lock, flags] = h; let o = b.byteOffset + 24;
const take = (T, n) => { const r = new T(b.buffer.slice(o, o + n * T.BYTES_PER_ELEMENT)); o += n * T.BYTES_PER_ELEMENT; return r; };
const pos = take(Float32Array, nv * 3), at = take(Float32Array, nv * na), w = take(Float32Array, na), idx = take(Uint32Array, ni), lk = take(Uint8Array, nv);
const f = ['ErrorAbsolute']; if (flags & 1) f.push('Regularize'); if (flags & 2) f.push('Prune'); if (flags & 4) f.push('LockBorder');
const [r, err] = S.simplifyWithAttributes(idx, pos, 3, at, na, Array.from(w), lock ? lk : null, tgt, 1e9, f);
fs.writeFileSync(process.argv[3], Buffer.from(r.buffer, r.byteOffset, r.byteLength)); console.log('tris', ni / 3, '->', r.length / 3, 'err', err.toFixed(5));
