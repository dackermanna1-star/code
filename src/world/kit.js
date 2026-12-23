// Static decoration that is not a box: pipes, arches, mouldings, curtains, round pillars. Pieces are
// collected per material and 12 m chunk, then become one mesh each. Texture coordinates are in metres.
import * as THREE from 'three';

const CH = 12, PI = Math.PI;
export class Geo {
  constructor(paint = null) { this.p = []; this.n = []; this.t = []; this.i = []; this.c = []; this.paint = paint; } // paint: [r, g, b, a] given to every new vertex
  v(x, y, z, nx, ny, nz, u = 0, w = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.t.push(u, w); if (this.paint) this.c.push(...this.paint); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  // flat quad through four corners, counter-clockwise seen from outside
  face(A, B, C, D) { const e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1, w = Math.hypot(...e), h = Math.hypot(...f); n[0] /= l; n[1] /= l; n[2] /= l; const k = [A, B, C, D].map((q, i) => this.v(q[0], q[1], q[2], n[0], n[1], n[2], i === 1 || i === 2 ? w : 0, i > 1 ? h : 0)); this.quad(...k); }
  box(x0, y0, z0, x1, y1, z1) { this.face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); this.face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); this.face([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); this.face([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); this.face([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); this.face([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); }
  // a circle swept along a polyline whose corners are already rounded (see bend)
  tube(pts, r, seg = 12, caps = true) {
    const n = pts.length, up = new THREE.Vector3(), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3(), rings = []; let len = 0;
    for (let k = 0; k < n; k++) {
      const p = pts[k], o = pts[Math.max(0, k - 1)], e = pts[Math.min(n - 1, k + 1)]; t.set(e[0] - o[0], e[1] - o[1], e[2] - o[2]).normalize(); if (k === 0) { up.set(0, 1, 0); if (Math.abs(t.y) > 0.9) up.set(1, 0, 0); a.crossVectors(up, t).normalize(); } else { a.addScaledVector(t, -a.dot(t)).normalize(); len += Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]); } b.crossVectors(t, a);
      const A = Array.isArray(r), R = A ? r[k] : r, sl = A ? (r[Math.min(n - 1, k + 1)] - r[Math.max(0, k - 1)]) / Math.max(1e-5, Math.hypot(e[0] - o[0], e[1] - o[1], e[2] - o[2])) : 0, sn = 1 / Math.hypot(1, sl), ring = []; for (let s = 0; s <= seg; s++) { const w = (s / seg) * 2 * PI; q.copy(a).multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)); ring.push(this.v(p[0] + q.x * R, p[1] + q.y * R, p[2] + q.z * R, (q.x - t.x * sl) * sn, (q.y - t.y * sl) * sn, (q.z - t.z * sl) * sn, (s / seg) * 2 * PI * R, len)); } rings.push(ring);
    }
    for (let k = 0; k + 1 < n; k++) for (let s = 0; s < seg; s++) this.quad(rings[k][s], rings[k][s + 1], rings[k + 1][s + 1], rings[k + 1][s]);
    if (caps) for (const [k, d] of [[0, -1], [n - 1, 1]]) { const p = pts[k], o = pts[k === 0 ? 1 : n - 2]; t.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]).normalize(); const c = this.v(p[0], p[1], p[2], t.x, t.y, t.z), R = Array.isArray(r) ? r[k] : r, ring = []; for (let s = 0; s <= seg; s++) { const j = rings[k][s] * 3; ring.push(this.v(this.p[j], this.p[j + 1], this.p[j + 2], t.x, t.y, t.z, Math.cos((s / seg) * 6.283) * R, Math.sin((s / seg) * 6.283) * R)); } for (let s = 0; s < seg; s++) d > 0 ? this.tri(c, ring[s], ring[s + 1]) : this.tri(c, ring[s + 1], ring[s]); }
    return this;
  }
  // profile [[radius, height, fade]...] turned around the vertical through (x, z); flat = hard edges between rings
  lathe(x, y, z, prof, seg = 20, flat = true) {
    let v = 0; for (let k = 0; k + 1 < prof.length; k++) { const [r0, h0] = prof[k], [r1, h1] = prof[k + 1], dr = r1 - r0, dh = h1 - h0, l = Math.hypot(dr, dh); if (l < 1e-6) continue; const ny = -dr / l, nr = dh / l, A = [], B = [], fd = (i) => { if (this.paint) this.paint[3] = prof[i][2] ?? 1; }; for (let s = 0; s <= seg; s++) { const w = (s / seg) * 2 * PI, c = Math.cos(w), q = Math.sin(w), u = (s / seg) * 2 * PI * Math.max(r0, r1); fd(k); A.push(this.v(x + c * r0, y + h0, z + q * r0, c * nr, ny, q * nr, u, v)); fd(k + 1); B.push(this.v(x + c * r1, y + h1, z + q * r1, c * nr, ny, q * nr, u, v + l)); } v += l; for (let s = 0; s < seg; s++) this.quad(A[s], B[s], B[s + 1], A[s + 1]); } void flat; return this;
  }
  // wall panel with an arched opening. u runs along the wall from u0 to u1, the opening from a to b
  arch(alongX, line, u0, u1, a, b, spring, top, H, half, seg = 12) {
    const r = (b - a) / 2, c = (a + b) / 2, rise = top - spring, P = (u, y, s) => (alongX ? [u, y, line + s * half] : [line + s * half, y, u]), pts = []; for (let k = 0; k <= seg; k++) { const w = PI - (k / seg) * PI; pts.push([c + Math.cos(w) * r, spring + Math.sin(w) * rise]); }
    for (const s of [1, -1]) { const flip = (s > 0) === alongX, F = (A, B, C, D) => (flip ? this.uvface(A, B, C, D, alongX) : this.uvface(B, A, D, C, alongX)); if (a > u0) F(P(u0, 0, s), P(a, 0, s), P(a, H, s), P(u0, H, s)); if (b < u1) F(P(b, 0, s), P(u1, 0, s), P(u1, H, s), P(b, H, s)); for (let k = 0; k < seg; k++) { const p = pts[k], q = pts[k + 1]; F(P(p[0], p[1], s), P(q[0], q[1], s), P(q[0], H, s), P(p[0], H, s)); } }
    // the inside of the arch
    let v = 0; const ring = (u, y, nu, ny) => { const A = P(u, y, -1), B = P(u, y, 1), n = alongX ? [nu, ny, 0] : [0, ny, nu]; return [this.v(...A, ...n, 0, v), this.v(...B, ...n, half * 2, v)]; }; const put = (A, B) => (alongX ? this.quad(A[0], A[1], B[1], B[0]) : this.quad(A[1], A[0], B[0], B[1]));
    let o = ring(a, 0, 1, 0); v += spring; let q = ring(a, spring, 1, 0); put(o, q); let prev = null; for (let k = 0; k <= seg; k++) { const w = PI - (k / seg) * PI; const m = ring(pts[k][0], pts[k][1], -Math.cos(w), -Math.sin(w)); if (prev) put(prev, m); prev = m; v += (PI * r) / seg; } o = ring(b, spring, -1, 0); v += spring; q = ring(b, 0, -1, 0); put(o, q);
  }
  // like face, with texture coordinates taken from the position so that neighbours line up
  uvface(A, B, C, D, alongX) { const e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], g = [C[0] - B[0], C[1] - B[1], C[2] - B[2]], w = Math.hypot(...f) > 1e-5 ? f : g, n = [e[1] * w[2] - e[2] * w[1], e[2] * w[0] - e[0] * w[2], e[0] * w[1] - e[1] * w[0]], l = Math.hypot(...n) || 1; const k = [A, B, C, D].map((q) => this.v(q[0], q[1], q[2], n[0] / l, n[1] / l, n[2] / l, alongX ? q[0] * Math.sign(n[2] || 1) : -q[2] * Math.sign(n[0] || 1), q[1])); this.quad(...k); }
  // cloth hanging in folds from (x0, z0) to (x1, z1); amp = depth of a fold
  drape(x0, z0, x1, z1, y0, y1, amp, folds, seg = 8) {
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, n = Math.ceil(folds * seg), rows = 5, V = []; let run = 0, px = 0, pd = 0; for (let k = 0; k <= n; k++) { const t = k / n, a = t * folds * 2 * PI, d = Math.sin(a) + 0.35 * Math.sin(a * 0.5 + 1.3), s = (Math.cos(a) + 0.175 * Math.cos(a * 0.5 + 1.3)) * folds * 2 * PI / l, col = []; if (k) run += Math.hypot(t * l - px, (d - pd) * amp); px = t * l; pd = d; for (let r = 0; r <= rows; r++) { const v = r / rows, q = amp * (0.62 + 0.5 * (1 - v)), y = y0 + (y1 - y0) * v, e = d * q, m = 1 / Math.hypot(1, s * q); col.push(this.v(x0 + ux * t * l - uz * e, y, z0 + uz * t * l + ux * e, (-uz - ux * s * q) * m, 0, (ux - uz * s * q) * m, run, y)); } V.push(col); }
    for (let k = 0; k < n; k++) for (let r = 0; r < rows; r++) this.quad(V[k][r], V[k + 1][r], V[k + 1][r + 1], V[k][r + 1]); return this;
  }
  build() { const g = new THREE.BufferGeometry(); if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 4)); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}

// rounds the corners of a polyline with radius r
export function bend(pts, r, n = 5) {
  const out = [pts[0]]; for (let k = 1; k + 1 < pts.length; k++) { const a = pts[k - 1], b = pts[k], c = pts[k + 1], u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], w = [c[0] - b[0], c[1] - b[1], c[2] - b[2]], lu = Math.hypot(...u), lw = Math.hypot(...w), d = Math.min(r, lu * 0.49, lw * 0.49); if (lu < 1e-4 || lw < 1e-4) continue; for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; out.push([0, 1, 2].map((q) => s * s * (b[q] + (u[q] / lu) * d) + 2 * s * t * b[q] + t * t * (b[q] + (w[q] / lw) * d))); } } out.push(pts[pts.length - 1]); return out;
}

export class Deco {
  constructor() { this.map = new Map(); this.cast = new Set(); }
  at(mat, x, z) { const k = `${mat}|${Math.floor(x / CH)}|${Math.floor(z / CH)}`; let g = this.map.get(k); if (!g) { g = new Geo(); g.mat = mat; this.map.set(k, g); } return g; }
  each(fn) { for (const g of this.map.values()) if (g.i.length) fn(g, g.mat); }
}
