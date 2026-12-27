// Thin WebGL2 helpers and 4x4 matrices (column major, z up world)
export function program(gl, vs, fs, name) {
  const p = gl.createProgram(), S = []; for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); S.push(h); }
  ['aP', 'aN', 'aU', 'aC', 'iP', 'iS', 'iC', 'iQ'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(name + ': ' + S.map(h => gl.getShaderInfoLog(h)).join('\n') + gl.getProgramInfoLog(p));
  const u = { p }, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), l = gl.getUniformLocation(p, a.name); if (l) u[a.name.replace('[0]', '')] = l; }
  const b = gl.getUniformBlockIndex(p, 'F'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, 0); return u;
}
export const persp = (fy, asp, n, f) => { const t = 1 / Math.tan(fy / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; };
export const ortho = (r, t, n, f) => [1 / r, 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1];
export const mulM = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function look(d, up = [0, 0, 1]) { const f = norm(d); let s = cross(f, up); if (Math.hypot(...s) < 1e-4) s = [1, 0, 0]; s = norm(s); const u = cross(s, f); return { m: [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, 0, 0, 0, 1], s, u, f }; }
export const planes = m => { const r = i => [m[i], m[4 + i], m[8 + i], m[12 + i]], a = r(3), P = []; for (const [i, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1]]) { const b = r(i), p = a.map((v, k) => v + s * b[k]), l = Math.hypot(p[0], p[1], p[2]); P.push(p.map(v => v / l)); } return P; };
export const vis = (P, x, y, z, r) => { for (const p of P) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false; return true; };
export { norm, cross, dot };
