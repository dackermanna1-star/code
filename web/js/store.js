// Decoder for the column-store tiles written by pipeline/pack.py
const T = [Uint8Array, Int16Array, Uint16Array, Float32Array, Uint32Array, Int32Array];
export async function inflate(buf) {
  const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(s).arrayBuffer();
}
export function decode(ab) {
  const dv = new DataView(ab), u8 = new Uint8Array(ab), o = {}; let p = 0;
  while (p < u8.length) {
    const l = u8[p++]; let name = ''; for (let i = 0; i < l; i++) name += String.fromCharCode(u8[p++]);
    const dt = u8[p++], n = dv.getUint32(p, true); p += 4;
    const C = T[dt & 15], w = C.BYTES_PER_ELEMENT, bytes = n * w;
    if (dt & 16) {                                   // delta + byte shuffle
      const a = new C(n); let v = 0;
      for (let i = 0; i < n; i++) { v = (v + (u8[p + i] | u8[p + n + i] << 8)) & 0xffff; a[i] = v; }
      o[name] = a;
    } else o[name] = new C(ab.slice(p, p + bytes));
    p += bytes;
  }
  return o;
}
const td = new TextDecoder();
export const lines = a => a ? td.decode(a).split('\n') : [];

// Packs hold many independently compressed members behind an offset table (see pipeline/bundle.py)
export class Packs {
  constructor(base, dir, shift, keep = 12) { this.base = base + dir + '/'; this.s = shift; this.keep = keep; this.m = new Map(); }
  async get(i, j) {
    const k = (i >> this.s) + '_' + (j >> this.s); let r = this.m.get(k);
    if (!r) { r = fetch(this.base + k + '.bin').then(q => { if (!q.ok) throw Error(q.status + ' ' + k); return q.arrayBuffer(); }); r.catch(() => this.m.delete(k)); } else this.m.delete(k);
    this.m.set(k, r); if (this.m.size > this.keep) this.m.delete(this.m.keys().next().value);
    const ab = await r, dv = new DataView(ab), n = dv.getUint32(4, true);
    for (let q = 0, p = 8; q < n; q++, p += 12) if (dv.getInt16(p, true) === i && dv.getInt16(p + 2, true) === j) { const o = dv.getUint32(p + 4, true); return ab.slice(o, o + dv.getUint32(p + 8, true)); }
    return null;
  }
}
