// Procedural modelling kit. Accumulates vertices: position, normal, uv (metres), aMat(layer, tintable, glow, metal), aCol.
import { RNG } from '../core/rng.js';
export const C = (hex) => { const n = parseInt(hex, 16), f = v => Math.pow(v / 255, 2.2); return [f(n >> 16), f((n >> 8) & 255), f(n & 255)]; };
const len = v => Math.hypot(v[0], v[1], v[2]), norm = v => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export class G {
  constructor(lo = false, seed = 7) { this.lo = lo; this.p = []; this.n = []; this.u = []; this.m = []; this.c = []; this.i = []; this.r = new RNG(seed); this.M = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; this.st = []; this.mat(0); }
  // current material: layer, colour, {t: tintable, glow, metal}
  mat(layer, col = [1, 1, 1], o = {}) { this.cm = [layer, o.t ? 1 : 0, o.glow || 0, o.metal || 0]; this.cc = typeof col === 'string' ? C(col) : col; return this; }
  at(x, y, z, rx = 0, ry = 0, rz = 0, fn) { // local frame: translate then rotate Y, X, Z
    this.st.push(this.M); const M = this.M, cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    const R = [cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz, -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz, sy * cx, -sx, cy * cx], N = new Array(12);
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) N[c * 3 + r] = M[r] * R[c * 3] + M[3 + r] * R[c * 3 + 1] + M[6 + r] * R[c * 3 + 2];
    for (let r = 0; r < 3; r++) N[9 + r] = M[r] * x + M[3 + r] * y + M[6 + r] * z + M[9 + r]; this.M = N; fn(this); this.M = this.st.pop(); return this;
  }
  v(p, n, u) { const M = this.M, k = this.p.length / 3; this.p.push(M[0] * p[0] + M[3] * p[1] + M[6] * p[2] + M[9], M[1] * p[0] + M[4] * p[1] + M[7] * p[2] + M[10], M[2] * p[0] + M[5] * p[1] + M[8] * p[2] + M[11]); this.n.push(M[0] * n[0] + M[3] * n[1] + M[6] * n[2], M[1] * n[0] + M[4] * n[1] + M[7] * n[2], M[2] * n[0] + M[5] * n[1] + M[8] * n[2]); this.u.push(u[0], u[1]); this.m.push(...this.cm); this.c.push(...this.cc); return k; }
  tri(a, b, c) { this.i.push(a, b, c); }
  // bevelled box centred at x,y,z. g: grain axis for wood ('x','y','z')
  box(w, h, d, x = 0, y = 0, z = 0, b = 0.004, o = {}) {
    const H = [w / 2, h / 2, d / 2]; b = this.lo ? 0 : Math.min(b, Math.min(...H) * 0.45); const ga = { x: 0, y: 1, z: 2 }[o.g] ?? 1, off = [this.r.f(), this.r.f()], id = {};
    const P = [[1, 2], [0, 2], [0, 1]];
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (const su of [-1, 1]) for (const sv of [-1, 1]) { const q = [0, 0, 0], [e, f] = P[a]; q[a] = s * H[a]; q[e] = su * (H[e] - b); q[f] = sv * (H[f] - b); const n = [0, 0, 0]; n[a] = s; let uu = q[e], vv = q[f]; if (e === ga) { uu = q[f]; vv = q[e]; } const sg = [0, 0, 0]; sg[a] = s; sg[e] = su; sg[f] = sv; id[a + '' + sg.map(v => v > 0 ? 1 : 0).join('')] = this.v([q[0] + x, q[1] + y, q[2] + z], n, [uu + off[0], vv + off[1]]); }
    const key = (a, s) => id[a + '' + s.join('')];
    for (let a = 0; a < 3; a++) { const [e, f] = P[a]; for (const s of [0, 1]) { const k = (u, v) => { const q = [0, 0, 0]; q[a] = s; q[e] = u; q[f] = v; return key(a, q); }; const A = k(0, 0), B = k(1, 0), D = k(1, 1), E = k(0, 1); this.i.push(A, B, D, A, D, E); } }
    if (b > 0) { const fix = (A, B, D) => this.i.push(A, B, D); // winding is normalised in finish()
      for (let a = 0; a < 3; a++) { const [e, f] = P[a]; for (const s of [0, 1]) for (const t of [0, 1]) { const q = v => { const r = [0, 0, 0]; r[a] = v; r[e] = s; r[f] = t; return r; }, A = key(e, q(0)), B = key(e, q(1)), D = key(f, q(1)), E = key(f, q(0)), n = [0, 0, 0]; n[e] = s * 2 - 1; n[f] = t * 2 - 1; fix(A, B, D, n); fix(A, D, E, n); } }
      for (const X of [0, 1]) for (const Y of [0, 1]) for (const Z of [0, 1]) { const q = [X, Y, Z]; fix(key(0, q), key(1, q), key(2, q), [X * 2 - 1, Y * 2 - 1, Z * 2 - 1]); } }
    return this;
  }
  // surface of revolution about y; prof: [[r,y],...] bottom to top on the outside
  lathe(prof, x = 0, y = 0, z = 0, seg = 20, o = {}) {
    if (this.lo) seg = Math.max(5, Math.round(seg / 2.6)); const a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2; let L = 0;
    const sn = prof.slice(1).map((p, i) => { const d = [p[0] - prof[i][0], p[1] - prof[i][1]], l = Math.hypot(...d) || 1; return [d[1] / l, -d[0] / l]; });
    for (let i = 0; i < prof.length - 1; i++) {
      const nA = i > 0 && sn[i - 1][0] * sn[i][0] + sn[i - 1][1] * sn[i][1] > 0.6 ? [sn[i - 1][0] + sn[i][0], sn[i - 1][1] + sn[i][1]] : sn[i], nB = i < sn.length - 1 && sn[i + 1][0] * sn[i][0] + sn[i + 1][1] * sn[i][1] > 0.6 ? [sn[i + 1][0] + sn[i][0], sn[i + 1][1] + sn[i][1]] : sn[i], l = Math.hypot(prof[i + 1][0] - prof[i][0], prof[i + 1][1] - prof[i][1]), rr = Math.max(prof[i][0], prof[i + 1][0]); let pa = -1, pb = -1;
      for (let s = 0; s <= seg; s++) { const t = a0 + (a1 - a0) * s / seg, cs = Math.cos(t), ss = Math.sin(t); const A = this.v([x + cs * prof[i][0], y + prof[i][1], z + ss * prof[i][0]], norm([nA[0] * cs, nA[1], nA[0] * ss]), [t * rr, L]), B = this.v([x + cs * prof[i + 1][0], y + prof[i + 1][1], z + ss * prof[i + 1][0]], norm([nB[0] * cs, nB[1], nB[0] * ss]), [t * rr, L + l]); if (s) { this.i.push(pa, pb, B, pa, B, A); } pa = A; pb = B; } L += l;
    }
    return this;
  }
  cyl(r0, r1, h, x = 0, y = 0, z = 0, seg = 14, b = 0.002) { b = Math.min(b, h * 0.3, Math.max(r0, r1) * 0.4); return this.lathe(this.lo ? [[0, -h / 2], [r0, -h / 2], [r1, h / 2], [0, h / 2]] : [[0, -h / 2], [Math.max(0, r0 - b), -h / 2], [r0, -h / 2 + b], [r1, h / 2 - b], [Math.max(0, r1 - b), h / 2], [0, h / 2]], x, y, z, seg); }
  rod(a, b, r, r2 = r, seg = 8) { // tapered cylinder between points
    const d = sub(b, a), L = len(d), y = norm(d), x = norm(Math.abs(y[1]) < 0.95 ? cross([0, 1, 0], y) : cross([1, 0, 0], y)), z = cross(x, y), sv = this.M, M = this.M, mul = v => [M[0] * v[0] + M[3] * v[1] + M[6] * v[2], M[1] * v[0] + M[4] * v[1] + M[7] * v[2], M[2] * v[0] + M[5] * v[1] + M[8] * v[2]], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], t = mul(m);
    this.M = [...mul(x), ...mul(y), ...mul(z), t[0] + M[9], t[1] + M[10], t[2] + M[11]]; this.cyl(r, r2, L, 0, 0, 0, seg, 0.001); this.M = sv; return this;
  }
  tube(pts, r, seg = 8, o = {}) { // swept circle, optionally smoothed
    if (this.lo) seg = 4; if (o.smooth) { const q = []; const n = this.lo ? 2 : o.smooth; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]; for (let s = 0; s < n; s++) { const t = s / n, t2 = t * t, t3 = t2 * t; q.push([0, 1, 2].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t3))); } } q.push(pts[pts.length - 1]); pts = q; }
    let N = null, prev = null, L = 0; for (let i = 0; i < pts.length; i++) { const t = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(0, i - 1)])); if (!N) N = norm(cross(t, Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])); else N = norm(sub(N, t.map(v => v * dot(N, t)))); const B = cross(t, N), ring = []; if (i) L += len(sub(pts[i], pts[i - 1])); for (let s = 0; s <= seg; s++) { const a = s / seg * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), n = [N[0] * c + B[0] * q, N[1] * c + B[1] * q, N[2] * c + B[2] * q]; ring.push(this.v([pts[i][0] + n[0] * r, pts[i][1] + n[1] * r, pts[i][2] + n[2] * r], n, [a * r, L])); } if (prev) for (let s = 0; s < seg; s++) this.i.push(prev[s], prev[s + 1], ring[s + 1], prev[s], ring[s + 1], ring[s]); prev = ring; }
    return this;
  }
  // upholstered volume: rounded box with crown
  cushion(w, h, d, x, y, z, rad = 0.05, puff = 0.03, n = 7, sag = 0) {
    if (this.lo) n = 3; const H = [w / 2, h / 2, d / 2], r = Math.min(rad, ...H.map(v => v * 0.98)), start = this.p.length / 3, loc = [], nn = [], id0 = this.i.length, off = [this.r.f(), this.r.f()];
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const e = (a + 1) % 3, f = (a + 2) % 3, idx = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const c = [0, 0, 0]; c[a] = s; c[e] = (i / n * 2 - 1) * s; c[f] = j / n * 2 - 1; for (const k of [e, f]) { const lim = 1 - r / H[k]; c[k] = Math.sign(c[k]) * (Math.abs(c[k]) < 0.72 ? Math.abs(c[k]) / 0.72 * lim : lim + (Math.abs(c[k]) - 0.72) / 0.28 * (1 - lim)); } const q = c.map((v, k) => v * H[k]), inn = q.map((v, k) => Math.max(-(H[k] - r), Math.min(H[k] - r, v))), dr = norm(sub(q, inn)), P = inn.map((v, k) => v + dr[k] * r); const cx = P[0] / H[0], cz = P[2] / H[2], cy = P[1] / H[1]; const crown = puff * (1 - cx * cx) * (1 - cz * cz); P[1] += Math.sign(P[1]) * crown * Math.min(1, Math.abs(cy) * 1.2) - (P[1] > 0 ? sag * Math.exp(-(cx * cx + cz * cz) * 3) : 0); P[2] += Math.sign(P[2]) * puff * 0.5 * (1 - cx * cx) * (1 - cy * cy) * Math.abs(cz); P[0] += Math.sign(P[0]) * puff * 0.5 * (1 - cz * cz) * (1 - cy * cy) * Math.abs(cx); loc.push(P); nn.push(dr); const uv = a === 1 ? [P[0], P[2]] : a === 0 ? [P[2], P[1]] : [P[0], P[1]]; idx.push(this.v([P[0] + x, P[1] + y, P[2] + z], dr, [uv[0] + off[0], uv[1] + off[1]])); }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const A = idx[j * (n + 1) + i], B = idx[j * (n + 1) + i + 1], Cc = idx[(j + 1) * (n + 1) + i + 1], D = idx[(j + 1) * (n + 1) + i]; this.i.push(A, B, Cc, A, Cc, D); } }
    return this;
  }
  ball(rx, ry, rz, x, y, z, seg = 12) { if (this.lo) seg = 6; const R = Math.max(4, seg >> 1), id = []; for (let j = 0; j <= R; j++) for (let i = 0; i <= seg; i++) { const t = Math.PI * j / R, a = 2 * Math.PI * i / seg, n = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)]; id.push(this.v([x + n[0] * rx, y + n[1] * ry, z + n[2] * rz], norm([n[0] / rx, n[1] / ry, n[2] / rz]), [a * rx, -t * ry])); } const W = seg + 1; for (let j = 0; j < R; j++) for (let i = 0; i < seg; i++) { const a = j * W + i; this.i.push(id[a], id[a + 1], id[a + W + 1], id[a], id[a + W + 1], id[a + W]); } return this; }
  // flat printed quad facing +z (in the current frame). uv rect in atlas [x0,y0,x1,y1]
  quad(w, h, x, y, z, uv = [0, 0, 1, 1], two = false, bend = 0) { const n = bend ? 6 : 1, f = s => { let p = null; for (let i = 0; i <= n; i++) { const t = i / n, c = bend * Math.sin(t * Math.PI), X = x - w / 2 + w * t; const A = this.v([X, y - h / 2, z + c], [0, 0, s], [uv[0] + (uv[2] - uv[0]) * t, uv[3]]), B = this.v([X, y + h / 2, z + c], [0, 0, s], [uv[0] + (uv[2] - uv[0]) * t, uv[1]]); if (p) s > 0 ? this.i.push(p[0], A, B, p[0], B, p[1]) : this.i.push(p[0], B, A, p[0], p[1], B); p = [A, B]; } }; f(1); if (two) f(-1); return this; }
  // thin bent sheet from a height function (wallpaper curls, crumpled paper)
  sheet(w, h, fn, nu = 8, nv = 10, two = true) { const q = (sgn) => { const id = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, e = 0.01, p = fn(u, v), a = sub(fn(u + e, v), p), b = sub(fn(u, v + e), p), n = norm(cross(a, b)).map(k => k * sgn); id.push(this.v(p, n, [u * w, v * h])); } const W = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i; sgn > 0 ? this.i.push(id[a], id[a + 1], id[a + W + 1], id[a], id[a + W + 1], id[a + W]) : this.i.push(id[a], id[a + W + 1], id[a + 1], id[a], id[a + W], id[a + W + 1]); } }; q(1); if (two) q(-1); return this; }
  // orient every triangle with its shading normals, drop slivers
  finish() { const o = [], g = (A, k) => [A[k * 3], A[k * 3 + 1], A[k * 3 + 2]]; for (let t = 0; t < this.i.length; t += 3) { const [a, b, c] = [this.i[t], this.i[t + 1], this.i[t + 2]], A = g(this.p, a), n = cross(sub(g(this.p, b), A), sub(g(this.p, c), A)); if (dot(n, n) < 1e-18) continue; const m = [0, 1, 2].map(k => this.n[a * 3 + k] + this.n[b * 3 + k] + this.n[c * 3 + k]); dot(n, m) >= 0 ? o.push(a, b, c) : o.push(a, c, b); } this.i = o; return this; }
  bounds() { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let k = 0; k < this.p.length; k += 3) for (let c = 0; c < 3; c++) { b[c] = Math.min(b[c], this.p[k + c]); b[c + 3] = Math.max(b[c + 3], this.p[k + c]); } return b; }
  append(o) { const k = this.p.length / 3; for (const q of 'pnumc') for (const v of o[q]) this[q].push(v); for (const v of o.i) this.i.push(v + k); return this; }
  shifted(x, y, z) { const g = new G(this.lo); g.n = this.n; g.u = this.u; g.m = this.m; g.c = this.c; g.i = this.i; g.p = this.p.slice(); for (let k = 0; k < g.p.length; k += 3) { g.p[k] += x; g.p[k + 1] += y; g.p[k + 2] += z; } return g; }
}
