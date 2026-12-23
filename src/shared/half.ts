const f = new Float32Array(1),
  u = new Uint32Array(f.buffer);
/** Float to IEEE half bits (values are finite and below 65504 in practice). */
export function toHalf(x: number): number {
  f[0] = x;
  const v = u[0]!,
    s = (v >>> 16) & 0x8000,
    e = ((v >>> 23) & 255) - 112,
    m = v & 0x7fffff;
  if (e <= 0) return e < -10 ? s : s | ((((m | 0x800000) >> (1 - e)) + 0x1000) >> 13);
  if (e >= 31) return s | 0x7bff;
  return s | ((((e << 23) | m) + 0x1000) >> 13);
}
export function fromHalf(h: number): number {
  const s = h & 0x8000 ? -1 : 1,
    e = (h >> 10) & 31,
    m = h & 1023;
  return e === 0 ? s * m * 5.960464477539063e-8 : s * (1 + m / 1024) * 2 ** (e - 15);
}
