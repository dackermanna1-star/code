// Shared helpers: container loading, seeded randomness, small maths. Used on the main thread and in workers.
export const TYPES = { int8: Int8Array, uint8: Uint8Array, int16: Int16Array, uint16: Uint16Array, int32: Int32Array, uint32: Uint32Array, float32: Float32Array };
const unpack = t => { const s = atob(t), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return a; };
export async function gunzip(chunks) {
  let i = 0; const src = new ReadableStream({ pull(c) { i < chunks.length ? c.enqueue(unpack(chunks[i++])) : c.close(); } });
  return new Response(src.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export function parse(buf) {                                  // [u32 header length][json header][aligned arrays]
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), out = { meta: head.meta };
  for (const [k, [t, off, len]] of Object.entries(head.arrays)) out[k] = new TYPES[t](buf, 4 + n + off, len);
  return out;
}
export const load = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`Could not fetch ${url} (${r.status}).`); return parse(await gunzip((await r.json()).lines)); };
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const hash = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647 ^ 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.range = (a, b) => a + (b - a) * f(); f.int = (a, b) => Math.floor(a + (b - a + 1) * f()); f.pick = a => a[Math.floor(f() * a.length)]; f.chance = p => f() < p; return f; }
export const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
// growable typed buffer
export class Buf {
  constructor(T, n = 4096) { this.a = new T(n); this.n = 0; }
  need(k) { if (this.n + k > this.a.length) { const b = new this.a.constructor(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } }
  p1(x) { this.need(1); this.a[this.n++] = x; }
  p2(x, y) { this.need(2); const a = this.a; let n = this.n; a[n] = x; a[n + 1] = y; this.n = n + 2; }
  p3(x, y, z) { this.need(3); const a = this.a; let n = this.n; a[n] = x; a[n + 1] = y; a[n + 2] = z; this.n = n + 3; }
  p4(x, y, z, w) { this.need(4); const a = this.a; let n = this.n; a[n] = x; a[n + 1] = y; a[n + 2] = z; a[n + 3] = w; this.n = n + 4; }
  out() { return this.a.slice(0, this.n); }
}
export function earclip(P) {                                   // P = [[x,z],...]; returns index triples
  const n = P.length; let ar = 0; for (let i = 0, j = n - 1; i < n; j = i++) ar += P[j][0] * P[i][1] - P[i][0] * P[j][1];
  const V = [...Array(n).keys()]; if (ar < 0) V.reverse(); const T = []; let g = 0;
  const cr = (a, b, c) => (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]);
  while (V.length > 3 && g++ < 4000) {
    let ok = false;
    for (let i = 0; i < V.length; i++) {
      const a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length]; if (cr(a, b, c) <= 1e-7) continue;
      let hit = false; for (const q of V) { if (q === a || q === b || q === c) continue; if (cr(a, b, q) >= -1e-9 && cr(b, c, q) >= -1e-9 && cr(c, a, q) >= -1e-9) { hit = true; break; } }
      if (hit) continue; T.push(a, b, c); V.splice(i, 1); ok = true; break;
    }
    if (!ok) { V.splice(0, 1); }
  }
  if (V.length === 3) T.push(...V); return T;
}
