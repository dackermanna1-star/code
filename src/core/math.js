// Column-major 4x4 matrices and small vector helpers.
export const DEG = Math.PI / 180;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hypot = Math.hypot;
export const mat4 = () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
export function mul(o, a, b) {
  const r = MT;
  for (let c = 0; c < 4; c++) {
    const x = b[c * 4], y = b[c * 4 + 1], z = b[c * 4 + 2], w = b[c * 4 + 3];
    r[c * 4] = a[0] * x + a[4] * y + a[8] * z + a[12] * w;
    r[c * 4 + 1] = a[1] * x + a[5] * y + a[9] * z + a[13] * w;
    r[c * 4 + 2] = a[2] * x + a[6] * y + a[10] * z + a[14] * w;
    r[c * 4 + 3] = a[3] * x + a[7] * y + a[11] * z + a[15] * w;
  }
  o.set(r); return o;
}
const MT = new Float64Array(16);
export function perspective(o, fovy, aspect, n, f) {
  const t = 1 / Math.tan(fovy / 2); o.fill(0);
  o[0] = t / aspect; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = (2 * f * n) / (n - f); return o;
}
export function ortho(o, l, r, b, t, n, f) {
  o.fill(0); o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n);
  o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1; return o;
}
export function lookDir(o, e, d, up) { // view matrix from eye + direction
  let zx = -d[0], zy = -d[1], zz = -d[2]; let l = 1 / hypot(zx, zy, zz); zx *= l; zy *= l; zz *= l;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  l = 1 / hypot(xx, xy, xz); xx *= l; xy *= l; xz *= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  o[0] = xx; o[4] = xy; o[8] = xz; o[1] = yx; o[5] = yy; o[9] = yz; o[2] = zx; o[6] = zy; o[10] = zz; o[3] = o[7] = o[11] = 0; o[15] = 1;
  o[12] = -(xx * e[0] + xy * e[1] + xz * e[2]); o[13] = -(yx * e[0] + yy * e[1] + yz * e[2]); o[14] = -(zx * e[0] + zy * e[1] + zz * e[2]);
  return o;
}
export function invert(o, a) {
  const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = a;
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * d; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * d; o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * d; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * d;
  o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * d; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * d; o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * d; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * d;
  o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * d; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * d; o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * d; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * d;
  o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * d; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * d; o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * d; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * d;
  return o;
}
// Rigid/scale transform: position, yaw (Y), uniform or per-axis scale, optional pitch (X) / roll (Z)
export function trs(px, py, pz, ry = 0, s = 1, rx = 0, rz = 0, o = new Float32Array(16)) {
  const sx = Array.isArray(s) ? s[0] : s, sy = Array.isArray(s) ? s[1] : s, sz = Array.isArray(s) ? s[2] : s;
  const cy = Math.cos(ry), sny = Math.sin(ry), cx = Math.cos(rx), snx = Math.sin(rx), cz = Math.cos(rz), snz = Math.sin(rz);
  // R = Ry * Rx * Rz
  const r00 = cy * cz + sny * snx * snz, r01 = -cy * snz + sny * snx * cz, r02 = sny * cx;
  const r10 = cx * snz, r11 = cx * cz, r12 = -snx;
  const r20 = -sny * cz + cy * snx * snz, r21 = sny * snz + cy * snx * cz, r22 = cy * cx;
  o[0] = r00 * sx; o[1] = r10 * sx; o[2] = r20 * sx; o[3] = 0; o[4] = r01 * sy; o[5] = r11 * sy; o[6] = r21 * sy; o[7] = 0;
  o[8] = r02 * sz; o[9] = r12 * sz; o[10] = r22 * sz; o[11] = 0; o[12] = px; o[13] = py; o[14] = pz; o[15] = 1; return o;
}
export const xform = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
export function frustum(vp, out = new Float32Array(24)) {
  for (let i = 0; i < 6; i++) {
    const s = i & 1 ? -1 : 1, r = i >> 1;
    const a = vp[3] + s * vp[r], b = vp[7] + s * vp[4 + r], c = vp[11] + s * vp[8 + r], d = vp[15] + s * vp[12 + r], l = 1 / hypot(a, b, c);
    out[i * 4] = a * l; out[i * 4 + 1] = b * l; out[i * 4 + 2] = c * l; out[i * 4 + 3] = d * l;
  }
  return out;
}
export function boxVisible(f, b, skipNear) { // b = [minx,miny,minz,maxx,maxy,maxz]
  for (let i = 0; i < 24; i += 4) {
    if (skipNear && i === 16) continue; // plane 4 = near
    const a = f[i], c = f[i + 1], e = f[i + 2];
    if (a * (a > 0 ? b[3] : b[0]) + c * (c > 0 ? b[4] : b[1]) + e * (e > 0 ? b[5] : b[2]) + f[i + 3] < 0) return false;
  }
  return true;
}
export function sphereVisible(f, x, y, z, r, skipNear) {
  for (let i = 0; i < 24; i += 4) { if (skipNear && i === 16) continue; if (f[i] * x + f[i + 1] * y + f[i + 2] * z + f[i + 3] < -r) return false; }
  return true;
}
// float -> half
const _f = new Float32Array(1), _i = new Int32Array(_f.buffer);
export function toHalf(v) {
  _f[0] = v; const x = _i[0]; const s = (x >> 16) & 0x8000; let e = ((x >> 23) & 255) - 112, m = x & 0x7fffff;
  if (e <= 0) { if (e < -10) return s; m = (m | 0x800000) >> (1 - e); return s | (m >> 13); }
  if (e >= 31) return s | 0x7bff; return s | (e << 10) | (m >> 13);
}
