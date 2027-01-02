// @ts-nocheck – runs in node, not in the browser bundle
/** Turns the figures of figures.ts into statues.bin (quantised, two levels of detail). Run: node --experimental-strip-types src/worlds/athens/bake-statues.mts */
import fs from 'node:fs';
// @ts-ignore – no types are shipped for the plain module path
import { MeshoptSimplifier as S } from '../../../node_modules/meshoptimizer/meshopt_simplifier.js';
import * as F from './figures.ts';
await S.ready;
const LIST: [string, (h: number) => F.Out, number, number, number][] = [
  ['harmodios', h => F.harmodios(h), 0.0095, 9500, 900], ['aristogeiton', h => F.aristogeiton(h), 0.0095, 10500, 1000], ['draped1', h => F.draped(h), 0.0095, 7500, 700], ['draped2', h => F.draped(h, { tunic: true, seed: 2.2, arm: { u: [-0.25, -0.95, 0.1], f: [0.3, -0.1, 0.95] }, staff: false, hair: 'cap' }), 0.0095, 7000, 700], ['zeus', h => F.draped(h, { beard: 0.085, seed: 4.1, arm: { u: [-0.6, -0.55, 0.25], f: [-0.25, 0.85, 0.4], e: [0, 1, 0.1] } }), 0.009, 10500, 900], ['youth', h => F.youth(h), 0.0095, 7000, 700],
  ['hephaistos', h => F.hephaistos(h), 0.009, 11000, 900], ['athena', h => F.athena(h), 0.009, 12000, 1100], ['mother', h => F.mother(h), 0.01, 9000, 900],
  ...[0, 1, 2, 3, 4].map(i => ['herm' + i, (h: number) => F.hermHead(h, i), 0.0045, 3600, 420] as [string, (h: number) => F.Out, number, number, number]), ...[0, 1, 2, 3].map(i => ['combat' + i, (h: number) => F.combat(h, i), 0.014, 2400, 420] as [string, (h: number) => F.Out, number, number, number]),
];
const head: any[] = [], body: Buffer[] = []; let off = 0; const push = (b: Buffer) => { const p = Buffer.alloc(Math.ceil(b.length / 4) * 4); b.copy(p); body.push(p); const o = off; off += p.length; return o; };
for (const [name, fn, h, nearT, farT] of LIST) {
  const t = Date.now(), m = fn(h), pos = new Float32Array(m.P), nor = new Float32Array(m.N), idx = new Uint32Array(m.I); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); }
  const e: any = { name, lo, hi, lod: [] }; for (const [T, w] of [[nearT, 0.035], [farT, 0.01]]) { const [r, err] = S.simplifyWithAttributes(idx, pos, 3, nor, 3, [w, w, w], null, T * 3, 1e9, ['ErrorAbsolute', 'Prune']); const map = new Map<number, number>(), out = new Uint16Array(r.length); r.forEach((v: number, i: number) => { let k = map.get(v); if (k === undefined) map.set(v, k = map.size); out[i] = k; }); const q = new Uint16Array(map.size * 3), n = new Int8Array(map.size * 3); for (const [v, k] of map) for (let c = 0; c < 3; c++) { q[k * 3 + c] = Math.round((pos[v * 3 + c] - lo[c]) / (hi[c] - lo[c]) * 65535); n[k * 3 + c] = Math.round(nor[v * 3 + c] * 127); } e.lod.push({ nv: map.size, ni: out.length, p: push(Buffer.from(q.buffer)), n: push(Buffer.from(n.buffer)), i: push(Buffer.from(out.buffer)) }); void err; }
  head.push(e); console.log(name, idx.length / 3, '→', e.lod.map((l: any) => l.ni / 3).join(' / '), Date.now() - t, 'ms');
}
const js = Buffer.from(JSON.stringify(head)); const hd = Buffer.alloc(4 + Math.ceil(js.length / 4) * 4, 32); hd.writeUInt32LE(hd.length - 4, 0); js.copy(hd, 4); fs.writeFileSync(new URL('./statues.bin', import.meta.url), Buffer.concat([hd, ...body])); console.log('statues.bin', ((hd.length + off) / 1024).toFixed(0), 'KB');
