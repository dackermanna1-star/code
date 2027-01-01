// Unit primitives (bounds -1..1, scaled per instance). Organic shapes are meshed from signed distance fields.
import { gl } from './gl.js';
const V = (p, n, w = 0) => ({ p, n, w });

function boxGeo() { // 24 vertices / 44 triangles; bevel width is applied in the vertex shader
  const P = [], N = [], I = [], id = {};
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (const u of [-1, 1]) for (const v of [-1, 1]) { const c = [0, 0, 0]; c[a] = s; c[(a + 1) % 3] = u; c[(a + 2) % 3] = v; const n = [0, 0, 0]; n[a] = s; id[`${c}|${a}`] = P.length; P.push(c); N.push(n); }
  const q = (a, b, c, d) => { const A = P[a].map((v, i) => v + N[a][i] * .3), B = P[b].map((v, i) => v + N[b][i] * .3), C = P[c].map((v, i) => v + N[c][i] * .3), u = B.map((v, i) => v - A[i]), w = C.map((v, i) => v - A[i]), g = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], o = A.map((v, i) => v + B[i] + C[i]); const f = g[0] * o[0] + g[1] * o[1] + g[2] * o[2] > 0; if (d === undefined) { f ? I.push(a, b, c) : I.push(a, c, b); return; } f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  const at = (c, a) => id[`${c}|${a}`];
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const s of [-1, 1]) { const m = (u, v) => { const k = [0, 0, 0]; k[a] = s; k[b] = u; k[c] = v; return at(k, a); }; q(m(-1, -1), m(1, -1), m(1, 1), m(-1, 1)); }
    for (const s of [-1, 1]) for (const t of [-1, 1]) { const m = (w, ax) => { const k = [0, 0, 0]; k[a] = w; k[b] = s; k[c] = t; return at(k, ax); }; q(m(-1, b), m(1, b), m(1, c), m(-1, c)); } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) q(at([x, y, z], 0), at([x, y, z], 1), at([x, y, z], 2));
  return pack(P, N, I);
}
function pack(P, N, I) { const n = P.length, d = new Float32Array(n * 7); for (let i = 0; i < n; i++) d.set([...P[i], 0, ...N[i]], i * 7); return { v: d, i: Uint16Array.from(I) }; }
/** Surface of revolution around Y. prof: [[r,y],...] bottom->top; a null breaks smoothing. */
function lathe(prof, seg = 20, capless) {
  const P = [], N = [], I = [];
  for (let s = 0; s < prof.length - 1; s++) { const a = prof[s], b = prof[s + 1]; if (!a || !b) continue; let dr = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dr, dy) || 1, nr = dy / l, ny = -dr / l;
    const prv = s > 0 && prof[s - 1] ? prof[s - 1] : null, nxt = prof[s + 2] || null; const sm = (p, q, r) => { if (!p || !r) return null; const a1 = [q[1] - p[1], -(q[0] - p[0])], a2 = [r[1] - q[1], -(r[0] - q[0])]; const l1 = Math.hypot(...a1) || 1, l2 = Math.hypot(...a2) || 1, d = (a1[0] * a2[0] + a1[1] * a2[1]) / l1 / l2; if (d < .55) return null; const x = a1[0] / l1 + a2[0] / l2, y = a1[1] / l1 + a2[1] / l2, m = Math.hypot(x, y); return [x / m, y / m]; };
    const na = sm(prv, a, b) || [nr, ny], nb = sm(a, b, nxt) || [nr, ny], o = P.length;
    for (let i = 0; i <= seg; i++) { const t = i / seg * Math.PI * 2, c = Math.cos(t), q = Math.sin(t); P.push([a[0] * c, a[1], a[0] * q], [b[0] * c, b[1], b[0] * q]); N.push([na[0] * c, na[1], na[0] * q], [nb[0] * c, nb[1], nb[0] * q]); if (i < seg) { const k = o + i * 2; I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } } }
  return pack(P, N, I);
}
/** Naive surface nets over f on [-1,1]^3 (slightly padded). */
export function sdf(f, n = 26, bounds = [1, 1, 1]) {
  const m = n + 1, g = new Float32Array(m * m * m), [bx, by, bz] = bounds.map(v => v * 1.06), co = (i, b) => (i / n * 2 - 1) * b; const at = (i, j, k) => g[i + m * (j + m * k)];
  for (let k = 0; k < m; k++) for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) g[i + m * (j + m * k)] = f(co(i, bx), co(j, by), co(k, bz));
  const P = [], N = [], I = [], id = new Int32Array(n * n * n).fill(-1), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], e = 1e-3;
  for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = []; let s = 0; for (let q = 0; q < 8; q++) { const v = at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2)); c.push(v); if (v < 0) s++; } if (!s || s === 8) continue; let x = 0, y = 0, z = 0, w = 0; for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; w++; } const p = [co(i + x / w, bx), co(j + y / w, by), co(k + z / w, bz)]; id[i + n * (j + n * k)] = P.length; P.push(p); const d = f(...p), q = [f(p[0] + e, p[1], p[2]) - d, f(p[0], p[1] + e, p[2]) - d, f(p[0], p[1], p[2] + e) - d], l = Math.hypot(...q) || 1; N.push(q.map(v => v / l)); }
  const Id = (i, j, k) => id[i + n * (j + n * k)], quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < n; k++) for (let j = 1; j < n; j++) for (let i = 0; i < n; i++) { const a = at(i, j, k) < 0, b = at(i + 1, j, k) < 0; if (a !== b) quad(Id(i, j - 1, k - 1), Id(i, j, k - 1), Id(i, j, k), Id(i, j - 1, k), a); }
  for (let k = 1; k < n; k++) for (let j = 0; j < n; j++) for (let i = 1; i < n; i++) { const a = at(i, j, k) < 0, b = at(i, j + 1, k) < 0; if (a !== b) quad(Id(i - 1, j, k - 1), Id(i - 1, j, k), Id(i, j, k), Id(i, j, k - 1), a); }
  for (let k = 0; k < n; k++) for (let j = 1; j < n; j++) for (let i = 1; i < n; i++) { const a = at(i, j, k) < 0, b = at(i, j, k + 1) < 0; if (a !== b) quad(Id(i - 1, j - 1, k), Id(i, j - 1, k), Id(i, j, k), Id(i - 1, j, k), a); }
  return pack(P, N, I);
}
export const sd = {
  box: (x, y, z, hx, hy, hz, r = 0) => { const a = Math.abs(x) - hx + r, b = Math.abs(y) - hy + r, c = Math.abs(z) - hz + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r; },
  ell: (x, y, z, a, b, c) => { const k = Math.hypot(x / a, y / b, z / c); return (k - 1) * Math.min(a, b, c); },
  cap: (x, y, z, a, b, r) => { const px = x - a[0], py = y - a[1], pz = z - a[2], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz))); return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - r; },
  su: (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, ss: (a, b, k) => -sd.su(a, -b, k) * 1, sub: (a, b, k) => { const h = Math.max(k - Math.abs(a + b), 0) / k; return Math.max(a, -b) + h * h * k * .25; },
};
function sheet(nx, ny, f) { const P = [], N = [], I = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny, p = f(u, v), a = f(u + .004, v), b = f(u, v + .004), x = a.map((q, k) => q - p[k]), y = b.map((q, k) => q - p[k]), n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) || 1; P.push(p); N.push(n.map(q => q / l)); if (i < nx && j < ny) { const o = j * (nx + 1) + i; I.push(o, o + 1, o + nx + 2, o, o + nx + 2, o + nx + 1); } } return pack(P, N, I); }

const DEFS = {
  box: boxGeo,
  cyl: () => lathe([[0, -1], [.93, -1], [1, -.97], [1, .97], [.93, 1], [0, 1]], 18),
  pipe: () => lathe([[1, -1], [1, 1]], 10),
  sphere: () => lathe(Array.from({ length: 11 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 10; return [Math.cos(a), Math.sin(a)]; }), 16),
  shade: () => lathe([[.96, -1], [1, -1], [1, -.9], [.52, .93], [.52, 1], [.48, 1], [.48, .93], [.96, -.9], [.96, -1]], 24),
  dome: () => lathe([[1, -1], [.97, -.5], [.82, .25], [.5, .78], [.16, 1], [0, 1]], 22),
  vase: () => lathe([[0, -1], [.55, -1], [.62, -.94], [.9, -.45], [1, -.1], [.82, .35], [.5, .66], [.45, .8], [.62, 1], [.54, 1], [.38, .78], [0, .6]], 20),
  bottle: () => lathe([[0, -1], [.92, -1], [1, -.95], [1, .18], [.86, .38], [.36, .62], [.33, .9], [.42, .91], [.42, 1], [0, 1]], 14),
  cup: () => lathe([[0, -1], [.72, -1], [.82, -.9], [1, 1], [.93, 1], [.75, -.8], [0, -.85]], 16),
  pot: () => lathe([[0, -1], [.9, -1], [.98, -.9], [.98, .85], [1.0, .9], [1.0, 1], [.93, 1], [.93, -.85], [0, -.88]], 22),
  plate: () => lathe([[0, -1], [.55, -1], [.62, -.6], [1, 1], [.96, 1], [.6, -.2], [0, -.3]], 22),
  ring: () => { const P = [], N = [], I = [], a = 20, b = 8; for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) { const t = i / a * 6.2832, s = j / b * 6.2832, n = [Math.cos(s) * Math.cos(t), Math.sin(s), Math.cos(s) * Math.sin(t)]; P.push([(.86 + .14 * Math.cos(s)) * Math.cos(t), Math.sin(s), (.86 + .14 * Math.cos(s)) * Math.sin(t)]); N.push([n[0], n[1] * .2, n[2]]); if (i < a && j < b) { const o = i * (b + 1) + j; I.push(o, o + 1, o + b + 1, o + b + 1, o + 1, o + b + 2); } } return pack(P, N, I); },
  pillow: () => sdf((x, y, z) => { const e = (Math.abs(x) ** 2.6 + Math.abs(z) ** 2.6), h = Math.max(0, 1 - e) ** .42; return (Math.abs(y) - h * .92 - .03) * .45; }, 22),
  curtain: () => sheet(56, 3, (u, v) => [u * 2 - 1, v * 2 - 1, Math.sin(u * 62) * .55 * (1 - .25 * v) + Math.sin(u * 23 + v) * .4]),
  cloth: () => sheet(14, 14, (u, v) => { const x = u * 2 - 1, z = v * 2 - 1, ex = Math.max(Math.abs(x), Math.abs(z)), k = Math.max(0, (ex - .8) / .2); return [x * (1 - k * .12), 1 - 2 * k * (1 - .12 * Math.sin((x + z) * 14)), -z * (1 - k * .12)]; }),
  leaf: () => sheet(4, 8, (u, v) => { const w = .06 + .94 * Math.max(0, Math.sin(Math.min(v * 1.06, 1) * Math.PI)) ** .7; return [(u * 2 - 1) * w, -1 + 2 * (v * 1.35 - v * v * .62) * 1.1, 2 * v * v - 1 + Math.abs(u * 2 - 1) * .18 * w]; }),
  tub: () => sdf((x, y, z) => { const o = sd.box(x, y + .0, z, 1, 1, 1, .30), i = sd.ell(x, y - 1.15, z, .90, 1.75, .84); return sd.sub(o, i, .1); }, 30),
  sink: () => sdf((x, y, z) => { const o = sd.su(sd.ell(x, y - .75, z, 1, 1.6, 1), sd.box(x, y - .7, z + .6, .98, .28, .4, .1), .2), c = Math.max(o, y - .98), i = sd.ell(x, y - 1.1, z - .12, .80, 1.35, .68); return Math.max(sd.sub(c, i, .08), -1 - y); }, 28),
  toilet: () => sdf((x, y, z) => { let b = sd.ell(x, y - .05, z - .25, .86, .92, .72); b = Math.max(b, y - .42); let f = sd.box(x, y + .55, z + .05, .48, .45, .55, .2); let a = sd.su(b, f, .3); a = sd.sub(a, sd.ell(x, y - .55, z - .27, .62, .80, .52), .06); const t = sd.box(x, y - .58, z + .72, .80, .41, .26, .08), nk = sd.box(x, y - .1, z + .62, .4, .3, .3, .1); return sd.su(sd.su(a, nk, .2), t, .06); }, 34),
  kettle: () => sdf((x, y, z) => { let b = Math.max(sd.ell(x, y + .25, z, .74, .72, .74), -.92 - y); b = sd.su(b, sd.cap(x, y, z, [.55, -.35, 0], [.95, .25, 0], .11), .12); b = Math.min(b, sd.cap(x, y, z, [0, .38, 0], [0, .52, 0], .09)); const hx = Math.hypot(x + .05, (y - .25) * .95), h = Math.hypot(hx - .62, z) - .055; return Math.min(b, y > .2 ? h : 9); }, 30),
  armchair: () => sdf((x, y, z) => { let b = sd.box(x, y + .52, z - .05, .74, .36, .86, .14); b = sd.su(b, sd.box(x, y - .15, z + .72, .78, .84, .24, .16), .1); for (const s of [-1, 1]) b = Math.min(b, sd.box(x - s * .84, y + .25, z - .02, .15, .5, .9, .12)); return b; }, 30),
  hex: null,
};
export const GEO = Object.keys(DEFS), GI = Object.fromEntries(GEO.map((k, i) => [k, i]));
export const meshes = [];
/** Builds VAOs: attributes 0/1 static, 2 = per-instance id stream. */
export function buildGeometry() {
  for (const k of GEO) {
    const vao = gl.createVertexArray(), ids = gl.createBuffer(); gl.bindVertexArray(vao); const g = { name: k, vao, ids, cap: 0, n: 36 };
    if (DEFS[k]) { const d = DEFS[k](), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, d.v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.i, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16); g.n = d.i.length; g.indexed = true; }
    gl.bindBuffer(gl.ARRAY_BUFFER, ids); gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 1, gl.UNSIGNED_INT, 4, 0); gl.vertexAttribDivisor(2, 1); gl.bindVertexArray(null); meshes.push(g);
  }
}
/** Registers an extra mesh (view models). */
export function addGeometry(name, d) { DEFS[name] = () => d; GEO.push(name); GI[name] = GEO.length - 1; }
export function drawGeo(g, ids, count) {
  gl.bindVertexArray(g.vao); gl.bindBuffer(gl.ARRAY_BUFFER, g.ids); if (g.cap < count) { g.cap = Math.max(256, count * 2); } gl.bufferData(gl.ARRAY_BUFFER, g.cap * 4, gl.STREAM_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ids, 0, count);
  if (g.indexed) gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0, count); else gl.drawArraysInstanced(gl.TRIANGLES, 0, g.n, count);
}
