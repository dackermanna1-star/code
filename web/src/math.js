// Small column-major matrix / vector helpers. World axes: +X east, +Y up, +Z south, metres, 1:1.
export const TAU = Math.PI * 2, DEG = Math.PI / 180;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function hash2(x, y) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; }
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 1 | s); s = s + Math.imul(s ^ (s >>> 7), 61 | s) ^ s; return ((s ^ (s >>> 14)) >>> 0) / 4294967296; }; }
export const mat = () => new Float32Array(16);
export function mul(o, a, b) { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
// reversed-Z infinite projection when clip control is available, conventional otherwise
export function persp(o, fovy, asp, near, far, rev) { const f = 1 / Math.tan(fovy / 2); o.fill(0); o[0] = f / asp; o[5] = f; o[11] = -1; if (rev) { o[10] = 0; o[14] = near; } else { o[10] = (far + near) / (near - far); o[14] = 2 * far * near / (near - far); } return o; }
export function viewRot(o, yaw, pitch, roll = 0) { // camera at origin; yaw 0 = north (-Z), clockwise
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const f = [sy * cp, sp, -cy * cp], r0 = [cy, 0, sy], u0 = [-sy * sp, cp, cy * sp];
  const r = [r0[0] * cr + u0[0] * sr, r0[1] * cr + u0[1] * sr, r0[2] * cr + u0[2] * sr], u = [u0[0] * cr - r0[0] * sr, u0[1] * cr - r0[1] * sr, u0[2] * cr - r0[2] * sr];
  o.set([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, 0, 0, 0, 1]); return o;
}
export function lookDir(o, d) { // orthonormal light basis looking along d
  let ux = Math.abs(d[1]) > .99 ? [1, 0, 0] : [0, 1, 0]; const r = norm(cross(d, ux)), u = cross(r, d);
  o.set([r[0], u[0], -d[0], 0, r[1], u[1], -d[1], 0, r[2], u[2], -d[2], 0, 0, 0, 0, 1]); return o;
}
export function ortho(o, w, h, n, f, rev) { o.fill(0); o[0] = 1 / w; o[5] = 1 / h; o[10] = -2 / (f - n); o[14] = -(f + n) / (f - n); o[15] = 1; return o; }
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export function invert(o, m) {
  const [a, b, c, d, e, f, g, h, i, j, k, l, n, p, q, r] = m, A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, E = b * h - d * f, F = c * h - d * g, G = i * p - j * n, H = i * q - k * n, I = i * r - l * n, J = j * q - k * p, K = j * r - l * p, L = k * r - l * q;
  const t = 1 / (A * L - B * K + C * J + D * I - E * H + F * G);
  o.set([(f * L - g * K + h * J) * t, (c * K - b * L - d * J) * t, (p * F - q * E + r * D) * t, (k * E - j * F - l * D) * t, (g * I - e * L - h * H) * t, (a * L - c * I + d * H) * t, (q * C - n * F - r * B) * t, (i * F - k * C + l * B) * t, (e * K - f * I + h * G) * t, (b * I - a * K - d * G) * t, (n * E - p * C + r * A) * t, (j * C - i * E - l * A) * t, (f * H - e * J - g * G) * t, (a * J - b * H + c * G) * t, (p * B - n * D - q * A) * t, (i * D - j * B + k * A) * t]); return o;
}
export function frustum(m, rev) { // side planes only (+near); camera-relative
  const P = [], add = (a, b, c, d) => { const l = Math.hypot(a, b, c); P.push([a / l, b / l, c / l, d / l]); };
  add(m[3] + m[0], m[7] + m[4], m[11] + m[8], m[15] + m[12]); add(m[3] - m[0], m[7] - m[4], m[11] - m[8], m[15] - m[12]);
  add(m[3] + m[1], m[7] + m[5], m[11] + m[9], m[15] + m[13]); add(m[3] - m[1], m[7] - m[5], m[11] - m[9], m[15] - m[13]); return P;
}
export function boxIn(P, x0, y0, z0, x1, y1, z1) { for (const p of P) if (p[0] * (p[0] > 0 ? x1 : x0) + p[1] * (p[1] > 0 ? y1 : y0) + p[2] * (p[2] > 0 ? z1 : z0) + p[3] < 0) return false; return true; }
