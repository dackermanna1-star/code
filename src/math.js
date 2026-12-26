// Minimal column-major matrix / quaternion / vector helpers.
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sat = x => x < 0 ? 0 : x > 1 ? 1 : x;
export const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const TAU = Math.PI * 2, RAD = Math.PI / 180;
export const wrapPi = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
export function rng(seed) { let s = seed >>> 0 || 1; const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.r = (a, b) => a + (b - a) * f(); f.i = (a, b) => Math.floor(f.r(a, b + 1)); f.pick = a => a[Math.floor(f() * a.length)]; return f; }
// smooth 1-D noise, used for flicker, sway and breathing
export function noise1(x) { const i = Math.floor(x), f = x - i, h = n => { const s = Math.sin(n * 127.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; }; return lerp(h(i), h(i + 1), f * f * (3 - 2 * f)); }

export const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(a[0], a[1], a[2]),
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
};
export const quat = {
  id: () => [0, 0, 0, 1],
  axis: (x, y, z, a) => { if (x.length) { a = y; [x, y, z] = x; } /* (axis, angle) is as good as (x, y, z, angle) */ const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; },
  x: a => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)], y: a => [0, Math.sin(a / 2), 0, Math.cos(a / 2)], z: a => [0, 0, Math.sin(a / 2), Math.cos(a / 2)],
  mul: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  inv: q => [-q[0], -q[1], -q[2], q[3]],
  rot: (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; },
  norm: q => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; },
  slerp: (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } let u = 1 - t, v = t; if (d < .9995) { const o = Math.acos(d), n = Math.sin(o); u = Math.sin(u * o) / n; v = Math.sin(v * o) / n; } v *= s; return quat.norm([a[0] * u + b[0] * v, a[1] * u + b[1] * v, a[2] * u + b[2] * v, a[3] * u + b[3] * v]); },
  between: (a, b) => { const d = v3.dot(a, b); if (d < -.9999) return Math.abs(a[0]) < .9 ? quat.axis(...v3.norm(v3.cross(a, [1, 0, 0])), Math.PI) : quat.axis(...v3.norm(v3.cross(a, [0, 1, 0])), Math.PI); const c = v3.cross(a, b); return quat.norm([c[0], c[1], c[2], 1 + d]); },
  // orthonormal basis (columns) to quaternion
  basis: (X, Y, Z) => { const t = X[0] + Y[1] + Z[2]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(Y[2] - Z[1]) / s, (Z[0] - X[2]) / s, (X[1] - Y[0]) / s, s / 4]; } else if (X[0] > Y[1] && X[0] > Z[2]) { const s = Math.sqrt(1 + X[0] - Y[1] - Z[2]) * 2; q = [s / 4, (Y[0] + X[1]) / s, (Z[0] + X[2]) / s, (Y[2] - Z[1]) / s]; } else if (Y[1] > Z[2]) { const s = Math.sqrt(1 + Y[1] - X[0] - Z[2]) * 2; q = [(Y[0] + X[1]) / s, s / 4, (Z[1] + Y[2]) / s, (Z[0] - X[2]) / s]; } else { const s = Math.sqrt(1 + Z[2] - X[0] - Y[1]) * 2; q = [(Z[0] + X[2]) / s, (Z[1] + Y[2]) / s, s / 4, (X[1] - Y[0]) / s]; } return quat.norm(q); },
};
export const mat4 = {
  id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  mul: (a, b, o = new Float32Array(16)) => { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  persp: (fovy, asp, n, f) => { const t = 1 / Math.tan(fovy / 2), m = new Float32Array(16); m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m; },
  look: (e, t, up = [0, 1, 0]) => { const z = v3.norm(v3.sub(e, t)), x = v3.norm(v3.cross(Math.abs(z[1]) > .999 ? [0, 0, 1] : up, z)), y = v3.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -v3.dot(x, e), -v3.dot(y, e), -v3.dot(z, e), 1]); },
  trs: (p, q, s = 1) => { const [x, y, z, w] = q, m = new Float32Array(16), sx = s[0] ?? s, sy = s[1] ?? s, sz = s[2] ?? s; m[0] = (1 - 2 * (y * y + z * z)) * sx; m[1] = 2 * (x * y + z * w) * sx; m[2] = 2 * (x * z - y * w) * sx; m[4] = 2 * (x * y - z * w) * sy; m[5] = (1 - 2 * (x * x + z * z)) * sy; m[6] = 2 * (y * z + x * w) * sy; m[8] = 2 * (x * z + y * w) * sz; m[9] = 2 * (y * z - x * w) * sz; m[10] = (1 - 2 * (x * x + y * y)) * sz; m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; m[15] = 1; return m; },
  inv: a => { const o = new Float32Array(16), b = []; const [a0, a1, a2, a3, a4, a5, a6, a7, a8, a9, a10, a11, a12, a13, a14, a15] = a; b[0] = a0 * a5 - a1 * a4; b[1] = a0 * a6 - a2 * a4; b[2] = a0 * a7 - a3 * a4; b[3] = a1 * a6 - a2 * a5; b[4] = a1 * a7 - a3 * a5; b[5] = a2 * a7 - a3 * a6; b[6] = a8 * a13 - a9 * a12; b[7] = a8 * a14 - a10 * a12; b[8] = a8 * a15 - a11 * a12; b[9] = a9 * a14 - a10 * a13; b[10] = a9 * a15 - a11 * a13; b[11] = a10 * a15 - a11 * a14; const d = 1 / (b[0] * b[11] - b[1] * b[10] + b[2] * b[9] + b[3] * b[8] - b[4] * b[7] + b[5] * b[6]); o[0] = (a5 * b[11] - a6 * b[10] + a7 * b[9]) * d; o[1] = (a2 * b[10] - a1 * b[11] - a3 * b[9]) * d; o[2] = (a13 * b[5] - a14 * b[4] + a15 * b[3]) * d; o[3] = (a10 * b[4] - a9 * b[5] - a11 * b[3]) * d; o[4] = (a6 * b[8] - a4 * b[11] - a7 * b[7]) * d; o[5] = (a0 * b[11] - a2 * b[8] + a3 * b[7]) * d; o[6] = (a14 * b[2] - a12 * b[5] - a15 * b[1]) * d; o[7] = (a8 * b[5] - a10 * b[2] + a11 * b[1]) * d; o[8] = (a4 * b[10] - a5 * b[8] + a7 * b[6]) * d; o[9] = (a1 * b[8] - a0 * b[10] - a3 * b[6]) * d; o[10] = (a12 * b[4] - a13 * b[2] + a15 * b[0]) * d; o[11] = (a9 * b[2] - a8 * b[4] - a11 * b[0]) * d; o[12] = (a5 * b[7] - a4 * b[9] - a6 * b[6]) * d; o[13] = (a0 * b[9] - a1 * b[7] + a2 * b[6]) * d; o[14] = (a13 * b[1] - a12 * b[3] - a14 * b[0]) * d; o[15] = (a8 * b[3] - a9 * b[1] + a10 * b[0]) * d; return o; },
  pt: (m, p) => { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15] || 1; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w, w]; },
};
