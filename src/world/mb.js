// Mesh builder: 36-byte vertices, metre-scaled UVs, automatic planar mapping and height-above-grade weights.
import { trs, mul, mat4 } from '../core/math.js';
export const T_TEX = 0, T_PLAIN = 1, T_WINDOW = 2, T_PAINT = 3, T_LAMP = 4, T_LENS = 5, T_FLAG = 6;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const tone = (c) => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, c) / 2) * 255)));
export const lin = (hex) => { const n = typeof hex === 'string' ? parseInt(hex.replace('#', ''), 16) : hex; return [16, 8, 0].map((s) => { const v = ((n >> s) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); };
export function octI16(x, y, z) { const l = 1 / (Math.abs(x) + Math.abs(y) + Math.abs(z) || 1); x *= l; y *= l; z *= l; let u = x, v = z; if (y < 0) { u = (1 - Math.abs(z)) * (x >= 0 ? 1 : -1); v = (1 - Math.abs(x)) * (z >= 0 ? 1 : -1); } return [Math.round(u * 32767), Math.round(v * 32767)]; }

export class MB {
  constructor(cap = 4096) { this.nv = 0; this.ni = 0; this.alloc(cap); this.idx = new Uint32Array(cap * 2); this.m = null; this.stack = []; this.layer = 0; this.type = T_PLAIN; this.rough = 0.7; this.metal = 0; this.c = [255, 255, 255, 255]; this.setColor([1, 1, 1]); this.grade = null; this.streak = 0; this.age = 0.5; this.id = 0; this.wind = null; this.uvs = 1; this.bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; this.marks = []; }
  alloc(cap) { const b = new ArrayBuffer(cap * 36); if (this.buf) new Uint8Array(b).set(new Uint8Array(this.buf, 0, this.nv * 36)); this.buf = b; this.f = new Float32Array(b); this.s = new Int16Array(b); this.u = new Uint8Array(b); this.cap = cap; }
  // ---- state
  mat(layer, o = {}) { this.type = o.type ?? (typeof layer === 'number' && layer >= 0 ? T_TEX : T_PLAIN); this.layer = Math.max(0, layer); this.rough = o.rough ?? 0.7; this.metal = o.metal ?? 0; if (o.color) this.setColor(o.color); if (o.streak != null) this.streak = o.streak; if (o.age != null) this.age = o.age; if (o.uvs) this.uvs = o.uvs; return this; }
  plain(color, rough = 0.6, metal = 0, streak = 0) { this.type = T_PLAIN; this.layer = 0; this.rough = rough; this.metal = metal; this.streak = streak; return this.setColor(color); }
  setColor(c, ao) { if (typeof c === 'string' || typeof c === 'number') c = lin(c); this.c[0] = tone(c[0]); this.c[1] = tone(c[1]); this.c[2] = tone(c[2]); if (ao != null) this.c[3] = ao * 255; return this; }
  ao(a) { this.c[3] = Math.max(0, Math.min(255, a * 255)); return this; }
  push(m) { this.stack.push(this.m); this.m = this.m ? mul(new Float32Array(16), this.m, m) : m; return this; }
  at(x, y, z, ry = 0, s = 1, rx = 0, rz = 0) { return this.push(trs(x, y, z, ry, s, rx, rz)); }
  pop() { this.m = this.stack.pop(); return this; }
  // ---- primitives
  v(x, y, z, nx, ny, nz, uu, vv) {
    if (this.swap) { const t = uu; uu = vv; vv = t; } if (this.nv >= this.cap) this.alloc(this.cap * 2); const i = this.nv++, m = this.m, fo = i * 9; let X = x, Y = y, Z = z, a = nx, b = ny, c = nz;
    if (m) { X = m[0] * x + m[4] * y + m[8] * z + m[12]; Y = m[1] * x + m[5] * y + m[9] * z + m[13]; Z = m[2] * x + m[6] * y + m[10] * z + m[14]; a = m[0] * nx + m[4] * ny + m[8] * nz; b = m[1] * nx + m[5] * ny + m[9] * nz; c = m[2] * nx + m[6] * ny + m[10] * nz; }
    this.f[fo] = X; this.f[fo + 1] = Y; this.f[fo + 2] = Z; this.f[fo + 4] = uu; this.f[fo + 5] = vv; const o = octI16(a, b, c); this.s[i * 18 + 6] = o[0]; this.s[i * 18 + 7] = o[1];
    const B = i * 36, u = this.u, bb = this.bb; u[B + 24] = this.layer; u[B + 25] = this.type; u[B + 26] = this.type === T_LAMP ? Math.min(255, this.rough * 16) : this.rough * 255; u[B + 27] = this.metal * 255; u[B + 28] = this.c[0]; u[B + 29] = this.c[1]; u[B + 30] = this.c[2]; u[B + 31] = this.c[3];
    if (this.wind) { u[B + 32] = this.wind[0] * 255; u[B + 33] = this.wind[1] * 255; u[B + 34] = this.wind[2] * 255; u[B + 35] = this.wind[3] * 255; } else { u[B + 32] = this.grade == null ? 0 : Math.max(1, Math.min(255, ((typeof this.grade === 'function' ? Y - this.grade(X, Z) : Y - this.grade) / 8) * 255)); u[B + 33] = this.streak * 255; u[B + 34] = this.age * 255; u[B + 35] = this.id; }
    if (X < bb[0]) bb[0] = X; if (Y < bb[1]) bb[1] = Y; if (Z < bb[2]) bb[2] = Z; if (X > bb[3]) bb[3] = X; if (Y > bb[4]) bb[4] = Y; if (Z > bb[5]) bb[5] = Z; return i;
  }
  tri(a, b, c) { if (this.ni + 3 > this.idx.length) { const n = new Uint32Array(this.idx.length * 2); n.set(this.idx); this.idx = n; } this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c; return this; }
  // planar face, CCW seen from the front. uv: explicit [[u,v]...] or automatic metre mapping (u along the horizon, v down the slope)
  face(p, uv, n) {
    n ||= norm3(cross(sub(p[1], p[0]), sub(p[p.length - 1], p[0]))); let T, B; if (!uv) { if (Math.abs(n[1]) > 0.999) { T = [1, 0, 0]; B = [0, 0, -1]; } else { T = norm3(cross([0, 1, 0], n)); B = cross(n, T); } }
    const i0 = this.nv; for (let i = 0; i < p.length; i++) { const q = p[i]; this.v(q[0], q[1], q[2], n[0], n[1], n[2], uv ? uv[i][0] : dot(q, T) * this.uvs, uv ? uv[i][1] : -dot(q, B) * this.uvs); } for (let i = 1; i < p.length - 1; i++) this.tri(i0, i0 + i, i0 + i + 1); return this;
  }
  quad(a, b, c, d, uv) { return this.face([a, b, c, d], uv); }
  two(p, uv, th = 0.004) { this.face(p, uv); const n = norm3(cross(sub(p[1], p[0]), sub(p[p.length - 1], p[0]))); return this.face(p.map((q) => add3(q, n, -th)).reverse(), uv ? [...uv].reverse() : undefined); }
  // skip: string of face letters to leave out: x X y Y z Z (lower = min side)
  box(x0, y0, z0, x1, y1, z1, skip = '', bev = 0) {
    if (bev > 0) return this.bbox(x0, y0, z0, x1, y1, z1, skip, bev); const h = (f) => !skip.includes(f);
    if (h('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); if (h('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); if (h('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); if (h('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); if (h('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); if (h('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); return this;
  }
  // sawn board: grain runs along ax ('x' | 'y' | 'z'), every side is cut from the middle of one plank of the cedar texture, boards differ a little in tone
  timber(x0, y0, z0, x1, y1, z1, ax = 'x', skip = '') {
    const P = 1.6 / 13, e = { x: 0, y: 1, z: 2 }[ax], s = (this.tq = ((this.tq || 11) * 16807) % 2147483647), off = (s % 1597) * 0.0113, k = Math.sqrt(0.86 + 0.28 * ((s % 101) / 100)), c = this.c.slice(); for (let i = 0; i < 3; i++) this.c[i] = Math.min(255, c[i] * k); let q = s % 13;
    const F = { Z: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], z: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], X: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], x: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], Y: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], y: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]] };
    for (const f in F) { if (skip.includes(f)) continue; let p = F[f]; if (f.toLowerCase() !== ax && Math.abs(p[1][e] - p[0][e]) < 1e-6) p = [p[1], p[2], p[3], p[0]]; const l = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]), w = Math.min(P - 0.014, Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1], p[2][2] - p[1][2])), v = (q++ % 13) * P + 0.007, end = f.toLowerCase() === ax ? 0.3 : 1; this.face(p, [[off, v], [off + l * end, v], [off + l * end, v + w], [off, v + w]]); }
    for (let i = 0; i < 3; i++) this.c[i] = c[i]; return this;
  }
  bbox(x0, y0, z0, x1, y1, z1, skip, b) { // chamfered box: catches highlights along its edges
    const h = (f) => !skip.includes(f), X0 = x0 + b, X1 = x1 - b, Y0 = y0 + b, Y1 = y1 - b, Z0 = z0 + b, Z1 = z1 - b;
    if (h('Z')) this.quad([X0, Y0, z1], [X1, Y0, z1], [X1, Y1, z1], [X0, Y1, z1]); if (h('z')) this.quad([X1, Y0, z0], [X0, Y0, z0], [X0, Y1, z0], [X1, Y1, z0]); if (h('X')) this.quad([x1, Y0, Z1], [x1, Y0, Z0], [x1, Y1, Z0], [x1, Y1, Z1]); if (h('x')) this.quad([x0, Y0, Z0], [x0, Y0, Z1], [x0, Y1, Z1], [x0, Y1, Z0]); if (h('Y')) this.quad([X0, y1, Z1], [X1, y1, Z1], [X1, y1, Z0], [X0, y1, Z0]); if (h('y')) this.quad([X0, y0, Z0], [X1, y0, Z0], [X1, y0, Z1], [X0, y0, Z1]);
    if (h('Z') && h('Y')) this.quad([X0, Y1, z1], [X1, Y1, z1], [X1, y1, Z1], [X0, y1, Z1]); if (h('z') && h('Y')) this.quad([X1, Y1, z0], [X0, Y1, z0], [X0, y1, Z0], [X1, y1, Z0]); if (h('X') && h('Y')) this.quad([x1, Y1, Z1], [x1, Y1, Z0], [X1, y1, Z0], [X1, y1, Z1]); if (h('x') && h('Y')) this.quad([x0, Y1, Z0], [x0, Y1, Z1], [X0, y1, Z1], [X0, y1, Z0]);
    if (h('Z') && h('y')) this.quad([X0, y0, Z1], [X1, y0, Z1], [X1, Y0, z1], [X0, Y0, z1]); if (h('z') && h('y')) this.quad([X1, y0, Z0], [X0, y0, Z0], [X0, Y0, z0], [X1, Y0, z0]); if (h('X') && h('y')) this.quad([X1, y0, Z1], [X1, y0, Z0], [x1, Y0, Z0], [x1, Y0, Z1]); if (h('x') && h('y')) this.quad([X0, y0, Z0], [X0, y0, Z1], [x0, Y0, Z1], [x0, Y0, Z0]);
    if (h('Z') && h('X')) this.quad([X1, Y0, z1], [x1, Y0, Z1], [x1, Y1, Z1], [X1, Y1, z1]); if (h('Z') && h('x')) this.quad([x0, Y0, Z1], [X0, Y0, z1], [X0, Y1, z1], [x0, Y1, Z1]); if (h('z') && h('X')) this.quad([x1, Y0, Z0], [X1, Y0, z0], [X1, Y1, z0], [x1, Y1, Z0]); if (h('z') && h('x')) this.quad([X0, Y0, z0], [x0, Y0, Z0], [x0, Y1, Z0], [X0, Y1, z0]);
    if (h('Y')) { if (h('Z') && h('X')) this.face([[X1, Y1, z1], [x1, Y1, Z1], [X1, y1, Z1]]); if (h('Z') && h('x')) this.face([[x0, Y1, Z1], [X0, Y1, z1], [X0, y1, Z1]]); if (h('z') && h('X')) this.face([[x1, Y1, Z0], [X1, Y1, z0], [X1, y1, Z0]]); if (h('z') && h('x')) this.face([[X0, Y1, z0], [x0, Y1, Z0], [X0, y1, Z0]]); } return this;
  }
  // surface of revolution about +Y; prof = [[r,y],...] bottom to top (outward normals), smooth unless sharp angle
  lathe(prof, seg = 12, a0 = 0, a1 = Math.PI * 2, uvr = null) {
    for (let j = 0; j < prof.length - 1; j++) { const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], dl = Math.hypot(r1 - r0, y1 - y0); if (dl < 1e-6) continue; const nf = [(y1 - y0) / dl, -(r1 - r0) / dl]; const nrm = (k) => { const nb = k === 0 ? prof[j - 1] : prof[j + 2]; if (!nb) return nf; const [ra, ya] = k === 0 ? nb : prof[j + 1], [rb, yb] = k === 0 ? prof[j] : nb, l = Math.hypot(rb - ra, yb - ya) || 1, m = [(yb - ya) / l, -(rb - ra) / l]; if (m[0] * nf[0] + m[1] * nf[1] < 0.72) return nf; const q = [m[0] + nf[0], m[1] + nf[1]], ll = Math.hypot(...q); return [q[0] / ll, q[1] / ll]; }; const n0 = nrm(0), n1 = nrm(1); const s = this.nv, ur = uvr || Math.max(r0, r1);
      for (let i = 0; i <= seg; i++) { const a = a0 + ((a1 - a0) * i) / seg, c = Math.cos(a), q = Math.sin(a), u = a * ur; this.v(r0 * c, y0, r0 * q, n0[0] * c, n0[1], n0[0] * q, u, -y0); this.v(r1 * c, y1, r1 * q, n1[0] * c, n1[1], n1[0] * q, u, -y0 - dl); } for (let i = 0; i < seg; i++) { const k = s + i * 2; this.tri(k, k + 1, k + 3); this.tri(k, k + 3, k + 2); } }
    return this;
  }
  // tube along points with per-point radius; returns nothing. Frames by parallel transport.
  tube(pts, rad, seg = 8, cap = true, vScale = 1) {
    const n = pts.length, R = (i) => (typeof rad === 'number' ? rad : rad[i]); let N = null, base = this.nv, len = 0;
    for (let i = 0; i < n; i++) { const t = norm3(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])); if (!N) N = norm3(cross(Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], t)); else { const d = dot(N, t); N = norm3([N[0] - t[0] * d, N[1] - t[1] * d, N[2] - t[2] * d]); } const B = cross(t, N), r = R(i); if (i) len += Math.hypot(...sub(pts[i], pts[i - 1])); for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), d = [N[0] * c + B[0] * s, N[1] * c + B[1] * s, N[2] * c + B[2] * s]; this.v(pts[i][0] + d[0] * r, pts[i][1] + d[1] * r, pts[i][2] + d[2] * r, d[0], d[1], d[2], (k / seg) * Math.PI * 2 * R(0), len * vScale); } }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = base + i * (seg + 1) + k, b = a + seg + 1; this.tri(a, a + 1, b + 1); this.tri(a, b + 1, b); }
    if (cap) for (const e of [0, n - 1]) { const t = norm3(e ? sub(pts[n - 1], pts[n - 2]) : sub(pts[0], pts[1])), c = this.v(...pts[e], ...t, 0, 0), s = base + e * (seg + 1), ring = []; for (let k = 0; k < seg; k++) { const f = (s + k) * 9; const q = [this.f[f], this.f[f + 1], this.f[f + 2]]; const j = this.nv; this.v(0, 0, 0, ...t, 0, 0); this.f[j * 9] = q[0]; this.f[j * 9 + 1] = q[1]; this.f[j * 9 + 2] = q[2]; ring.push(j); } for (let k = 0; k < seg; k++) e ? this.tri(c, ring[k], ring[(k + 1) % seg]) : this.tri(c, ring[(k + 1) % seg], ring[k]); }
    return this;
  }
  cyl(x, y0, z, y1, r, seg = 12, r1 = r) { this.at(x, 0, z); this.lathe([[0, y0], [r, y0], [r1, y1], [0, y1]], seg); return this.pop(); }
  // sweep a 2D profile (x = outward, y = up; ordered so that outward normals are to the right of travel) along a horizontal polyline with mitred corners
  sweep(prof, path, closed = false, caps = true, uvAlong = true) {
    const n = path.length, sec = []; for (let i = 0; i < n; i++) { const p = path[i], a = path[(i - 1 + n) % n], b = path[(i + 1) % n]; let d0 = closed || i > 0 ? norm3([p[0] - a[0], 0, p[2] - a[2]]) : null, d1 = closed || i < n - 1 ? norm3([b[0] - p[0], 0, b[2] - p[2]]) : null; d0 ||= d1; d1 ||= d0; const o0 = [-d0[2], d0[0]], o1 = [-d1[2], d1[0]]; let m = [o0[0] + o1[0], o0[1] + o1[1]]; const l = Math.hypot(...m) || 1; m = [m[0] / l, m[1] / l]; const k = 1 / Math.max(0.3, m[0] * o0[0] + m[1] * o0[1]); sec.push(prof.map(([x, y]) => [p[0] + m[0] * x * k, p[1] + y, p[2] + m[1] * x * k])); }
    let L = 0; for (let i = 0; i < (closed ? n : n - 1); i++) { const A = sec[i], B = sec[(i + 1) % n], sl = Math.hypot(...sub(path[(i + 1) % n], path[i])); let c = 0; for (let j = 0; j < prof.length - 1; j++) { const h = Math.hypot(prof[j + 1][0] - prof[j][0], prof[j + 1][1] - prof[j][1]); if (h < 1e-6) continue; this.face([A[j], B[j], B[j + 1], A[j + 1]], uvAlong ? [[L, -c], [L + sl, -c], [L + sl, -c - h], [L, -c - h]] : undefined); c += h; } L += sl; }
    if (caps && !closed) { this.face([...sec[0]].reverse()); this.face(sec[n - 1]); } return this;
  }
  // parametric patch: fn(u,v) -> [x,y,z], normals by finite differences, uv in metres via uvf or arc lengths
  patch(fn, nu, nv, su = 1, sv = 1, flip = false) {
    const b = this.nv, e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = fn(u, v), a = sub(fn(Math.min(1, u + e), v), fn(Math.max(0, u - e), v)), c = sub(fn(u, Math.min(1, v + e)), fn(u, Math.max(0, v - e))); let n = norm3(cross(a, c)); if (flip) n = n.map((x) => -x); this.v(p[0], p[1], p[2], n[0], n[1], n[2], u * su, v * sv); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, d = a + nu + 1; if (flip) { this.tri(a, d, a + 1); this.tri(a + 1, d, d + 1); } else { this.tri(a, a + 1, d + 1); this.tri(a, d + 1, d); } } return this;
  }
  append(o, m, color) { // copy another builder's mesh through a transform
    const base = this.nv; while (this.nv + o.nv > this.cap) this.alloc(this.cap * 2); new Uint8Array(this.buf, base * 36, o.nv * 36).set(new Uint8Array(o.buf, 0, o.nv * 36)); const bb = this.bb;
    const M = this.m ? (m ? mul(new Float32Array(16), this.m, m) : this.m) : m; for (let i = base; i < base + o.nv; i++) { const f = i * 9; let x = this.f[f], y = this.f[f + 1], z = this.f[f + 2]; if (M) { this.f[f] = M[0] * x + M[4] * y + M[8] * z + M[12]; this.f[f + 1] = M[1] * x + M[5] * y + M[9] * z + M[13]; this.f[f + 2] = M[2] * x + M[6] * y + M[10] * z + M[14]; const n = unoct(this.s[i * 18 + 6] / 32767, this.s[i * 18 + 7] / 32767), q = octI16(M[0] * n[0] + M[4] * n[1] + M[8] * n[2], M[1] * n[0] + M[5] * n[1] + M[9] * n[2], M[2] * n[0] + M[6] * n[1] + M[10] * n[2]); this.s[i * 18 + 6] = q[0]; this.s[i * 18 + 7] = q[1]; } x = this.f[f]; y = this.f[f + 1]; z = this.f[f + 2]; if (this.grade != null) this.u[i * 36 + 32] = Math.max(1, Math.min(255, ((typeof this.grade === 'function' ? y - this.grade(x, z) : y - this.grade) / 8) * 255)); if (x < bb[0]) bb[0] = x; if (y < bb[1]) bb[1] = y; if (z < bb[2]) bb[2] = z; if (x > bb[3]) bb[3] = x; if (y > bb[4]) bb[4] = y; if (z > bb[5]) bb[5] = z; }
    this.nv += o.nv; while (this.ni + o.ni > this.idx.length) { const n = new Uint32Array(this.idx.length * 2); n.set(this.idx); this.idx = n; } for (let i = 0; i < o.ni; i++) this.idx[this.ni++] = o.idx[i] + base; return this;
  }
  mark(name) { this.marks.push([name, this.ni]); return this; } // splits the index buffer into LOD ranges
  done() { const ib = this.nv < 65536 ? new Uint16Array(this.idx.subarray(0, this.ni)) : this.idx.slice(0, this.ni); return { vb: new Uint8Array(this.buf, 0, this.nv * 36), ib, bb: this.bb, marks: this.marks, nv: this.nv, ni: this.ni, rec: this.rec }; }
}
export function unoct(u, v) { let y = 1 - Math.abs(u) - Math.abs(v), x = u, z = v; if (y < 0) { x = (1 - Math.abs(v)) * (u >= 0 ? 1 : -1); z = (1 - Math.abs(u)) * (v >= 0 ? 1 : -1); } const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }
