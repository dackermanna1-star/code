import type { ElementStore } from './elements';

/** Element records on their way between threads. All buffers are transferable. */
export interface ElementPacket {
  ids: Int32Array;
  f: Float32Array;
  u: Uint16Array;
}
const NF = 14,
  NU = 8;

export function packElements(s: ElementStore, ids: ArrayLike<number>): ElementPacket {
  const n = ids.length,
    f = new Float32Array(n * NF),
    u = new Uint16Array(n * NU);
  for (let k = 0; k < n; k++) {
    const i = ids[k]!,
      o = k * NF,
      q = k * NU;
    for (let c = 0; c < 3; c++) {
      f[o + c] = s.pos[i * 3 + c]!;
      f[o + 7 + c] = s.half[i * 3 + c]!;
    }
    for (let c = 0; c < 4; c++) {
      f[o + 3 + c] = s.quat[i * 4 + c]!;
      f[o + 10 + c] = s.shp[i * 4 + c]!;
    }
    u[q] = s.shape[i]!;
    u[q + 1] = s.sub[i]!;
    u[q + 2] = s.mat[i]!;
    u[q + 3] = s.seed[i]!;
    u[q + 4] = s.pattern[i]! | (s.tone[i]! << 8);
    u[q + 5] = s.flags[i]!;
    u[q + 6] = s.body[i]!;
    u[q + 7] = s.group[i]!;
  }
  return { ids: Int32Array.from(ids), f, u };
}
export function unpackElements(s: ElementStore, p: ElementPacket): void {
  for (let k = 0; k < p.ids.length; k++) {
    const i = p.ids[k]!,
      o = k * NF,
      q = k * NU,
      { f, u } = p;
    for (let c = 0; c < 3; c++) {
      s.pos[i * 3 + c] = f[o + c]!;
      s.half[i * 3 + c] = f[o + 7 + c]!;
    }
    for (let c = 0; c < 4; c++) {
      s.quat[i * 4 + c] = f[o + 3 + c]!;
      s.shp[i * 4 + c] = f[o + 10 + c]!;
    }
    s.shape[i] = u[q]!;
    s.sub[i] = u[q + 1]!;
    s.mat[i] = u[q + 2]!;
    s.seed[i] = u[q + 3]!;
    s.pattern[i] = u[q + 4]! & 255;
    s.tone[i] = u[q + 4]! >> 8;
    s.flags[i] = u[q + 5]!;
    s.body[i] = u[q + 6]!;
    s.group[i] = u[q + 7]!;
    if (i >= s.n) s.n = i + 1;
  }
}
export const clonePacket = (p: ElementPacket): ElementPacket => ({
  ids: p.ids.slice(),
  f: p.f.slice(),
  u: p.u.slice(),
});
export const packetBuffers = (p: ElementPacket): ArrayBuffer[] =>
  [p.ids.buffer, p.f.buffer, p.u.buffer] as ArrayBuffer[];
