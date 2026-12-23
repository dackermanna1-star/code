// Ground: asphalt, gutters, kerbs, sidewalks, drives and yards, plus two hand-painted (procedurally authored) detail maps so no metre of street repeats.
import { gl, Tex, state } from '../core/gl.js';
import { boxVisible, clamp, lerp, smooth, sat } from '../core/math.js';
import { Rng, vnoise, fbm } from '../core/rand.js';
import { MB } from './mb.js';
import { Geometry, program } from '../render/layers.js';
import { M } from './materials.js';
import * as P from './street.js';
const { HW, GUT, KERB, KW, CR, FLOW, SWL } = P;

// ================================================================ painted maps
export const MAP = { s0: -167, len: 330 };
export class Paint { // interleaved RGBA8 map with metre-space brushes
  constructor(w, h, x0, y0, sx, sy, fill) { this.w = w; this.h = h; this.x0 = x0; this.y0 = y0; this.sx = sx; this.sy = sy; this.d = new Uint8Array(w * h * 4); const f = new Uint32Array(this.d.buffer); f.fill((fill[0] | (fill[1] << 8) | (fill[2] << 16) | (fill[3] << 24)) >>> 0); }
  seg(c, ax, ay, bx, by, off = 0, R = 0.25) { // distance to a segment, MIN blended
    const { w, h, sx, sy, d } = this, x0 = Math.max(0, Math.floor((Math.min(ax, bx) - R - this.x0) * sx)), x1 = Math.min(w - 1, Math.ceil((Math.max(ax, bx) + R - this.x0) * sx)), y0 = Math.max(0, Math.floor((Math.min(ay, by) - R - this.y0) * sy)), y1 = Math.min(h - 1, Math.ceil((Math.max(ay, by) + R - this.y0) * sy)), dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy + 1e-9, k = 255 / R;
    for (let y = y0; y <= y1; y++) { const wy = (y + 0.5) / sy + this.y0 - ay; for (let x = x0; x <= x1; x++) { const wx = (x + 0.5) / sx + this.x0 - ax; let t = (wx * dx + wy * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = wx - dx * t, ey = wy - dy * t, v = Math.max(0, Math.sqrt(ex * ex + ey * ey) - off) * k, i = (y * w + x) * 4 + c; if (v < d[i]) d[i] = v; } }
  }
  line(c, pts, off = 0) { for (let i = 1; i < pts.length; i++) this.seg(c, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], typeof off === 'function' ? off(i) : off); }
  each(x0, y0, x1, y1, fn) { const { w, h, sx, sy } = this, a = Math.max(0, Math.floor((x0 - this.x0) * sx)), b = Math.min(w - 1, Math.ceil((x1 - this.x0) * sx)), c = Math.max(0, Math.floor((y0 - this.y0) * sy)), e = Math.min(h - 1, Math.ceil((y1 - this.y0) * sy)); for (let y = c; y <= e; y++) for (let x = a; x <= b; x++) fn((x + 0.5) / sx + this.x0, (y + 0.5) / sy + this.y0, (y * w + x) * 4); }
  blob(c, x, y, rx, ry, rot, amp, noise = 0.6, nf = 2.2, seed = 0) { const cs = Math.cos(rot), sn = Math.sin(rot), R = Math.max(rx, ry) * 1.25, d = this.d; this.each(x - R, y - R, x + R, y + R, (X, Y, i) => { const u = X - x, v = Y - y, a = (u * cs + v * sn) / rx, b = (-u * sn + v * cs) / ry; let q = Math.sqrt(a * a + b * b); q += (vnoise(X * nf, Y * nf, seed) - 0.5) * noise; if (q >= 1) return; const f = 1 - smooth(0.35, 1, q); d[i + c] = clamp(d[i + c] + amp * f * 255, 0, 255); }); }
  rect(c, x0, y0, x1, y1, val, ch = 'set') { const d = this.d; this.each(x0, y0, x1, y1, (X, Y, i) => { if (X < x0 || X > x1 || Y < y0 || Y > y1) return; d[i + c] = ch === 'max' ? Math.max(d[i + c], val) : val; }); }
}
const CK = 0, SEAL = 1, PATCH = 2, OIL = 3, DIRT = 0, LIT = 1, TIRE = 2, WET = 3;
function wander(r, x, y, dir, len, step, wob, turn = 0.35) { const p = [[x, y]]; let a = dir, drift = 0; for (let l = 0; l < len; l += step) { drift = drift * 0.8 + r.n() * turn; a = dir + drift * 0.8; x += Math.cos(a) * step + r.n() * wob; y += Math.sin(a) * step + r.n() * wob; p.push([x, y]); } return p; }
function voronoi(A, r, x0, y0, x1, y1, cell, cx, cy, rx, ry, seed) { // alligator cracking inside an ellipse
  const nx = Math.ceil((x1 - x0) / cell) + 2, ny = Math.ceil((y1 - y0) / cell) + 2, px = new Float32Array(nx * ny), py = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { px[j * nx + i] = x0 + (i - 0.5 + r.r(-0.38, 0.38)) * cell; py[j * nx + i] = y0 + (j - 0.5 + r.r(-0.38, 0.38)) * cell; }
  A.each(x0, y0, x1, y1, (X, Y, i) => { const e = Math.hypot((X - cx) / rx, (Y - cy) / ry) + (vnoise(X * 1.8, Y * 1.8, seed) - 0.5) * 0.7; if (e > 1) return; const gi = Math.floor((X - x0) / cell + 1), gj = Math.floor((Y - y0) / cell + 1); let f1 = 9, f2 = 9; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = gi + a, v = gj + b; if (u < 0 || v < 0 || u >= nx || v >= ny) continue; const k = v * nx + u, d = Math.hypot(X - px[k], Y - py[k]); if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; } const v = ((f2 - f1) * 0.5 + Math.max(0, e - 0.75) * 0.2) * (255 / 0.25); if (v < A.d[i + CK]) A.d[i + CK] = v; });
}
function paintRoad(A, B, sa, sb, row, seed, o) { // [sa, sb] in metres of this street; o.dy = row offset
  const r = new Rng(seed), y = (t) => t + row * 22, len = sb - sa; const has = (p) => r.chance(p);
  const crack = (pts, seal, w = 0) => { const q = pts.map(([a, b]) => [a, y(clamp(b, -HW + 0.02, HW - 0.02))]); if (seal) A.line(SEAL, q, (i) => (vnoise(i * 0.6, seed) - 0.45) * 0.02); else A.line(CK, q, w); };
  // paving seams and long wandering cracks
  for (const [t0, p, ws] of [[0.05, 0.92, 1], [2.75, 0.66, 1], [-2.7, 0.7, 1], [1.45, 0.30, 0.8], [-1.5, 0.34, 0.8], [4.1, 0.25, 0.7], [-4.05, 0.28, 0.7]]) { let s = sa + r.r(0, 6), t = t0; while (s < sb) { const L = r.r(5, 26), on = has(p); const pts = []; let tt = t0 + r.n() * 0.12; for (let a = 0; a <= L; a += 0.28) { tt += r.n() * 0.022 + (t0 - tt) * 0.02; pts.push([s + a, tt + (vnoise((s + a) * 0.35, t0 * 7, seed) - 0.5) * 0.34 * ws]); } if (on) { const sl = has(o.seal); crack(pts, sl, r.r(0, 0.002)); if (sl && has(0.5)) crack(pts, false); } s += L + r.r(0.3, on ? 3 : 1); } }
  // transverse cracks with branches
  for (let s = sa + r.r(1, 6); s < sb; s += r.r(3.2, 11)) { const full = has(0.5), t0 = full ? -HW + 0.62 : r.r(-4.6, 2), L = full ? 9.8 : r.r(1.6, 5.5); const p = wander(r, s, t0, Math.PI / 2 + r.n() * 0.12, L, 0.2, 0.012, 0.3); const sl = has(o.seal * 0.9); crack(p, sl, r.r(0, 0.0025)); for (let k = 0; k < 3; k++) if (has(0.35)) { const q = p[r.i(2, p.length - 1)]; crack(wander(r, q[0], q[1], (has(0.5) ? 0 : Math.PI) + r.n() * 0.8, r.r(0.6, 3.2), 0.16, 0.014, 0.5), false); } }
  for (let i = 0; i < len / 9; i++) crack(wander(r, r.r(sa, sb), r.r(-4.5, 4.5), r.r(0, 6.28), r.r(0.8, 4), 0.15, 0.016, 0.55), false);
  for (let i = 0; i < len / o.gator; i++) { const s = r.r(sa + 3, sb - 3), t = (has(0.5) ? 1 : -1) * r.pick([4.2, 3.4, 1.4, 4.5]), rx = r.r(0.7, 2.6), ry = r.r(0.35, 0.85); voronoi(A, r, s - rx * 1.4, y(t - ry * 1.4), s + rx * 1.4, y(t + ry * 1.4), r.r(0.13, 0.22), s, y(t), rx, ry, seed + i); B.blob(DIRT, s, y(t), rx * 1.1, ry * 1.2, 0, 0.22); }
  // utility cuts and overlays
  const patch = (s0, t0, s1, t1, tone, seal) => { A.each(s0, y(t0), s1, y(t1), (X, Y, i) => { if (X < s0 || X > s1 || Y < y(t0) || Y > y(t1)) return; A.d[i + PATCH] = clamp(128 + tone * 127 + (vnoise(X * 2.5, Y * 2.5, 5) - 0.5) * 18, 0, 255); A.d[i + CK] = 255; }); const n = 0.014, pr = [[s0, t0], [s1, t0], [s1, t1], [s0, t1], [s0, t0]]; for (let k = 0; k < 4; k++) { const [a, b] = pr[k], [c, d] = pr[k + 1], m = Math.max(2, Math.ceil(Math.hypot(c - a, d - b) / 0.4)), q = []; for (let j = 0; j <= m; j++) q.push([lerp(a, c, j / m) + r.n() * n, y(lerp(b, d, j / m) + r.n() * n)]); A.line(seal ? SEAL : CK, q, seal ? 0 : 0.001); } };
  for (let i = 0; i < len / 21; i++) { const s = r.r(sa + 4, sb - 6), k = r.f(), tone = has(0.72) ? -r.r(0.22, 0.52) : r.r(0.08, 0.26); if (k < 0.45) { const w = r.r(0.5, 0.95), sd = has(0.5) ? 1 : -1; patch(s, sd > 0 ? r.r(-0.6, 1) : -4.88, s + w, sd > 0 ? 4.88 : r.r(-1, 0.6), tone, has(0.5)); } else if (k < 0.7) { const t = r.pick([-3.9, -2, 1.2, 2.6]); patch(s, t, s + r.r(6, 24), t + r.r(0.6, 0.95), tone, has(0.4)); } else { const a = r.r(0.8, 2.4), b = r.r(0.8, 1.7), t = r.r(-4.4, 3); patch(s, t, s + a, t + b, tone, has(0.3)); } }
  for (const m of o.manholes || []) { patch(m[0] - 0.75, m[1] - 0.75, m[0] + 0.75, m[1] + 0.75, -0.18, false); B.blob(TIRE, m[0], y(m[1]), 1.1, 0.9, 0, 0.35); }
  // wheel paths, parked-car oil, tyre arcs into drives
  B.each(sa, y(-HW), sb, y(HW), (X, Y, i) => { const t = Y - row * 22, a = Math.abs(t); const n = vnoise(X * 0.09, t * 0.8, seed + 3), g = (c, w) => Math.exp(-(((a - c) / w) ** 2)); let v = (g(1.15, 0.42) + g(2.65, 0.45) * 0.9) * (0.10 + 0.32 * n) * (0.6 + 0.8 * vnoise(X * 0.5, t * 5, seed + 8)); B.d[i + TIRE] = clamp(B.d[i + TIRE] + v * 255, 0, 255); const e = smooth(3.9, 5.4, a), nn = fbm(X * 0.35, t * 1.8, 3, seed + 4); let q = e * smooth(0.38, 0.75, nn) * 0.75 + smooth(5.05, 5.45, a) * 0.42 * (0.4 + nn); B.d[i + DIRT] = clamp(B.d[i + DIRT] + q * 255 * o.dirt, 0, 255); B.d[i + LIT] = clamp(smooth(4.9, 5.45, a) * smooth(0.45, 0.8, fbm(X * 0.22, t * 0.5 + (t > 0 ? 9 : 0), 2, seed + 6)) * 255, 0, 255); });
  for (const sd of [1, -1]) for (let s = sa + 2; s < sb; s += r.r(3.5, 7.5)) { if (Math.abs(s) < 14 && !row) continue; const t = sd * (4.35 + r.n() * 0.25), n = r.i(1, 5); for (let k = 0; k < n; k++) { const q = r.r(0.03, 0.17) * (k ? 1 : 1.5); A.blob(OIL, s + r.n() * 0.5, y(t + r.n() * 0.3), q * r.r(1, 1.8), q, r.f() * 3, r.r(0.35, 0.9), 0.7, 5, k); } }
  for (let i = 0; i < len / 6; i++) A.blob(OIL, r.r(sa, sb), y(r.r(-3.4, 3.4)), r.r(0.05, 0.4), r.r(0.04, 0.12), r.n() * 0.3, r.r(0.12, 0.4), 0.8, 4, i);
  for (let i = 0; i < len / 22; i++) { const s = r.r(sa, sb - 8), t = r.r(-3, 3), L = r.r(3, 11); for (const w of [0, 1.45]) { const p = wander(r, s, t + w, r.n() * 0.04, L, 0.4, 0, 0.02); for (let k = 0; k < p.length; k++) B.blob(TIRE, p[k][0], y(p[k][1]), 0.34, 0.1, 0, 0.16 * Math.sin((k / p.length) * Math.PI), 0.5, 6, i); } }
  // sidewalk, gutter and kerb ageing
  for (const sd of [1, -1]) { for (let s = sa; s < sb; s += r.r(2.5, 7)) if (has(0.75)) { const p = wander(r, s, sd * 4.9, sd * Math.PI / 2 + r.n() * 0.2, 0.75, 0.12, 0.012, 0.3); A.line(CK, p.map(([a, b]) => [a, y(b)])); } for (let s = sa; s < sb; s += 1.52) { const t0 = sd * (o.sw ? o.sw(s, sd)[0] : 7.65), t1 = sd * (o.sw ? o.sw(s, sd)[1] : 9.15); if (has(0.13)) { const p = wander(r, s + r.r(0.2, 1.3), t0, sd * Math.PI / 2 + r.n() * 0.5, Math.abs(t1 - t0), 0.12, 0.014, 0.4).filter((q) => Math.abs(q[1]) < Math.abs(t1)); A.line(CK, p.map(([a, b]) => [a, y(b)]), r.r(0, 0.002)); } if (has(0.12)) A.blob(OIL, s + r.f() * 1.4, y(lerp(t0, t1, r.f())), r.r(0.08, 0.45), r.r(0.05, 0.2), r.f() * 3, r.r(0.12, 0.35), 0.9, 4, s | 0); if (has(0.3)) B.blob(DIRT, s, y(lerp(t0, t1, has(0.5) ? 0.05 : 0.97)), r.r(0.5, 1.6), r.r(0.08, 0.25), 0, r.r(0.2, 0.55), 0.8, 3, s | 0); } }
}
export function paintMaps(q) {
  const k = q.tex >= 1024 ? 1 : 0.5, W = 8192 * k, H = 1024 * k; const mk = (f) => new Paint(W, H, 0, -11, W / MAP.len, H / 44, f), A = mk([255, 255, 128, 0]), B = mk([0, 0, 0, 0]);
  const off = -MAP.s0; const sh = (p) => { const s = Object.create(p); s.x0 = p.x0 - off; return s; }; const A0 = sh(A), B0 = sh(B); const swm = (s, sd) => [P.edges(s, sd)[0], P.edges(s, sd)[1]];
  paintRoad(A0, B0, -166, -11, 0, 41, { seal: 0.42, gator: 17, dirt: 1, sw: swm, manholes: P.manholes.filter((m) => m[0] < 0) }); paintRoad(A0, B0, -11, 11, 0, 43, { seal: 0.5, gator: 12, dirt: 0.7, sw: swm }); paintRoad(A0, B0, 11, 162, 0, 47, { seal: 0.16, gator: 46, dirt: 0.55, sw: swm, manholes: P.manholes.filter((m) => m[0] > 0) });
  const c = (p) => { const s = Object.create(p); s.x0 = p.x0 - 78; return s; }; paintRoad(c(A), c(B), -76, 76, 1, 53, { seal: 0.4, gator: 22, dirt: 1 });
  // sprinkler run-off: a damp strip of sidewalk draining into the gutter and downhill
  for (const [s, sd, L] of P.wets) { const dir = P.elev(s + 3) > P.elev(s - 3) ? -1 : 1, e = P.edges(s, sd); for (let k = 0; k < 9; k++) B0.blob(WET, s + (vnoise(k, s) - 0.5) * 2.6, sd * (HW + 0.2 + (e[1] - HW) * (k / 9)), 0.7 + vnoise(k, 3) * 0.7, 0.45, 0, 0.5, 0.8, 2.5, k); for (let a = 0; a < L; a += 0.35) { const f = 1 - a / L; B0.blob(WET, s + dir * a, sd * (HW - 0.10 - 0.10 * vnoise(a * 0.5, s)), 0.42, 0.10 + 0.17 * f * vnoise(a * 0.9, s + 4), 0, 0.75 * Math.sqrt(f), 0.5, 3, 7); } }
  const tex = (p) => { const t = new Tex({ w: W, h: H, fmt: 'rgba8', mips: true, aniso: q.aniso, data: p.d }); t.bind(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); return t.mip(); }; const res = { A, B, tA: tex(A), tB: tex(B), xf: [MAP.s0, 1 / MAP.len, 0, 0] }; return res;
}
export const litter = (maps, s, t) => { const x = Math.floor((s - MAP.s0) * maps.B.sx), y = Math.floor((t + 11) * maps.B.sy); if (x < 0 || y < 0 || x >= maps.B.w || y >= maps.B.h) return 0; return maps.B.d[(y * maps.B.w + x) * 4 + LIT] / 255; };

// ================================================================ yard map (world space): R bed, G dryness, B grime/shade, A spare
export const YARD = { x0: -205, z0: -112, w: 400, h: 200 };
export function yardPaint(q) { const k = q.tex >= 1024 ? 8 : 5; return new Paint(YARD.w * k, YARD.h * k, YARD.x0, YARD.z0, k, k, [0, 60, 0, 0]); }

// ================================================================ meshes
const ASPH = 0, CONC = 1, YRD = 2, PAV = 3;
export class Ground {
  constructor(maps, yard, mats, q) { this.maps = maps; this.yard = yard; this.mats = mats; this.q = q; this.chunks = []; this.parts = new Map(); this.vis = []; this.pg = [0, 1, 2, 3].map((k) => program('ground', { SURF: k })); this.ps = program('ground', { SHADOW: 1 }); }
  part(x, z) { const k = Math.floor((x + 400) / 42) * 100 + Math.floor((z + 400) / 60); let b = this.parts.get(k); if (!b) { b = new MB(2048); this.parts.set(k, b); } return b; }
  // generic draped grid. f(i,j) -> [x, y, z, u, v]; attr(i,j) optional -> [ext...] ; faces up
  grid(nu, nv, f, o) {
    const pts = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(f(i, j)); const mid = pts[(nv >> 1) * (nu + 1) + (nu >> 1)], b = this.part(mid[0], mid[2]); b.type = o.type; b.layer = o.layer || 0; b.rough = (o.style || 0) / 255; b.metal = (o.paint || 0) / 255; const kc = o.type === CONC ? [0.435, 0.40, 0.345] : [1, 1, 1]; b.setColor((o.color || [1, 1, 1]).map((v, i) => v * kc[i]), 1); const n0 = b.nv, W = nu + 1;
    const nrm = (i, j) => { const a = pts[j * W + Math.min(nu, i + 1)], c = pts[j * W + Math.max(0, i - 1)], d = pts[Math.min(nv, j + 1) * W + i], e = pts[Math.max(0, j - 1) * W + i], u = [a[0] - c[0], a[1] - c[1], a[2] - c[2]], v = [d[0] - e[0], d[1] - e[1], d[2] - e[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map((x) => x / l); if (n[1] < 0) n = n.map((x) => -x); return n; };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = pts[j * W + i], n = o.nrm ? o.nrm(i, j, p) : nrm(i, j), e = o.ext ? o.ext(i, j, p) : 0; b.wind = [(o.row ?? 255) / 255, e, o.age ?? 0.6, o.rnd ?? 0.3]; if (o.ao) b.ao(o.ao(i, j, p)); b.v(p[0], p[1], p[2], n[0], n[1], n[2], p[3], p[4]); }
    // orientation from the first solid cell
    let s = 0; for (let j = 0; j < nv && !s; j++) for (let i = 0; i < nu && !s; i++) { const a = pts[j * W + i], c = pts[j * W + i + 1], d = pts[(j + 1) * W + i]; const ny = (c[2] - a[2]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[2] - a[2]); if (Math.abs(ny) > 1e-6) s = Math.sign(ny); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = n0 + j * W + i, c = a + 1, d = a + W, e = d + 1; if (s > 0) { b.tri(a, c, e); b.tri(a, e, d); } else { b.tri(a, e, c); b.tri(a, d, e); } }
  }
  build() {
    const S = []; for (let s = P.S_MIN; s <= P.S_MAX; s += 1) S.push(s); const E = HW - GUT; const T = [-E, -4.2, -3.4, -2.4, -1.2, 0, 1.2, 2.4, 3.4, 4.2, E];
    const road = (s, t) => { const [x, z] = P.toWorld(s, t); return [x, P.elev(s) + P.roadY(t) + (Math.abs(t) < E ? P.wob(s, t) : 0), z, s, t]; };
    for (let i = 0; i < S.length - 1; i += 14) { const n = Math.min(14, S.length - 1 - i); this.grid(n, T.length - 1, (a, j) => road(S[i + a], T[j]), { type: ASPH, row: 0 }); }
    // cross street, cross gutters, corner fillets
    for (const zs of [1, -1]) { const X = [-E, -3.4, -2.2, -1.1, 0, 1.1, 2.2, 3.4, E], Zs = [HW + 0.9]; for (let z = 8; z <= 76; z += 2) Zs.push(z); this.grid(X.length - 1, Zs.length - 1, (i, j) => { const x = X[i], z = Zs[j] * zs; return [x, P.heightAt(x, z), z, z, x]; }, { type: ASPH, row: 1 });
      const Xg = [-10, -7.5, -E, -2.5, 0, 2.5, E, 7.5, 10], Zg = [E, HW, HW + 0.9]; this.grid(8, 2, (i, j) => { const x = Xg[i], z = Zg[j] * zs; return [x, P.elevX(z) + [-0.0873, -0.116, -0.0865][j], z, x, z]; }, { type: CONC, layer: 2, style: 1, row: 0, color: [0.78, 0.76, 0.72], ext: () => 0.35 });
      for (const xs of [1, -1]) { const N = 10, cx = xs * 10, cz = zs * 10; this.grid(N, 1, (i, j) => { const p = (i / N) * Math.PI / 2, rr = CR + GUT, ax = cx - xs * rr * Math.sin(p), az = cz - zs * rr * Math.cos(p); if (j) return [ax, -0.0876, az, ax, az]; return [xs * E, -0.0865, zs * (HW + 0.9), xs * E, zs * (HW + 0.9)]; }, { type: CONC, layer: 2, style: 0, row: 0, color: [0.76, 0.74, 0.70], ext: () => 0.3 }); } }
    this.corridors(); this.yards();
    // a rough sub-base a few centimetres down closes the hairline joints between neighbouring surfaces
    const sub = { type: CONC, layer: 2, style: 0, row: 255, color: [0.20, 0.17, 0.14], age: 1, ext: () => 0.8 }, Tu = [-9.1, -7.6, -5.7, -5.45, -E, 0, E, 5.45, 5.7, 7.6, 9.1], low = (y, t, c = 1) => y + (Math.abs(t) > 5.6 ? FLOW + lerp(0.07, -0.05, c) : Math.abs(t) > 5 ? FLOW - 0.05 : P.roadY(t) - 0.05);
    for (let i = 0; i < S.length - 1; i += 14) { const n = Math.min(14, S.length - 1 - i); if (S[i + n] > -9 && S[i] < 9) { if (S[i] < -10) this.under(S[i], -10, Tu, low, sub); if (S[i + n] > 10) this.under(10, S[i + n], Tu, low, sub); continue; } this.under(S[i], S[i + n], Tu, low, sub); }
    this.grid(4, 4, (i, j) => { const x = -10.2 + i * 5.1, z = -10.2 + j * 5.1; return [x, -0.185, z, x, z]; }, sub); for (const zs of [1, -1]) this.grid(10, 11, (i, j) => { const t = Tu[i], z = zs * (10 + j * 6); return [t, low(P.elevX(z), t), z, z, t]; }, sub);
  }
  under(a, b, T, low, o) { const n = Math.max(1, Math.round(b - a)); this.grid(n, T.length - 1, (i, j) => { const s = lerp(a, b, i / n), side = Math.sign(T[j]) || 1, t = Math.abs(T[j]) > 5.8 ? side * Math.min(Math.abs(T[j]), P.edges(s, side)[1]) : T[j], [x, z] = P.toWorld(s, t); const cu = P.cutMain[side], c = Math.max(P.cut(cu, s - 1), P.cut(cu, s), P.cut(cu, s + 1)); return [x, low(P.elev(s), T[j], c), z, s, t]; }, o); }
  corridors() { // kerb + gutter + parkway + sidewalk along every kerb line
    for (const ex of [1, -1]) for (const zs of [1, -1]) {
      const cuts = P.cutMain[zs], far = ex > 0 ? P.S_MAX : P.S_MIN; const S = new Set(); for (let a = 10; a <= Math.abs(far); a += 1) S.add(ex * a); for (const c of cuts) for (const e of [c.s0 - 0.9, c.s0 - P.LIP, c.s0 - P.LIP * 0.3, c.s0, c.s1, c.s1 + P.LIP * 0.3, c.s1 + P.LIP, c.s1 + 0.9]) if (Math.sign(e) === ex && Math.abs(e) > 10) S.add(e); if (ex > 0) S.add(P.PLZ); const sl = [...S].sort((a, b) => (a - b) * ex);
      const main = (s, d) => { const [x, z] = P.toWorld(s, zs * (HW + d)); return [x, z, s, zs * (HW + d)]; }; const seg = (list, fn, o) => { for (let i = 0; i < list.length - 1; i += 16) { const q = list.slice(i, i + 17); fn(q, o); } };
      const arc = [...Array(13)].map((_, i) => (i / 12) * Math.PI / 2), arcP = (p, d) => { const r = CR - d, x = ex * 10 - ex * r * Math.sin(p), z = zs * 10 - zs * r * Math.cos(p); return [x, z, x, z]; }; const ramp = (p) => { const a = Math.abs(p - Math.PI / 4) * CR; return 1 - smooth(0.62, 1.7, a); };
      const cz = new Set(); for (let z = 10; z <= 76; z += 1.5) cz.add(zs * z); for (const c of P.cutCross[ex]) for (const e of [c.s0 - 0.9, c.s0 - P.LIP, c.s0 - P.LIP * 0.3, c.s0, c.s1, c.s1 + P.LIP * 0.3, c.s1 + P.LIP, c.s1 + 0.9]) if (Math.sign(e) === zs) cz.add(e); const cl = [...cz].sort((a, b) => (a - b) * zs), crossP = (z, d) => [ex * (HW + d), z, z, ex * (HW + d)];
      const paths = [[sl, main, (s) => P.elev(s), (s) => P.cut(cuts, s), 0, 'main'], [arc, arcP, () => 0, ramp, 0, 'arc'], [cl, crossP, (z) => P.elevX(z), (z) => P.cut(P.cutCross[ex], z), 1, 'cross']];
      for (const [list, pos, el, ct, row, kind] of paths) {
        const red = (u) => (kind === 'arc' ? Math.abs(u - Math.PI / 4) * CR > 1.75 : kind === 'main' ? Math.abs(u) < 17 || P.hydrants.some((h) => h[1] === zs && Math.abs(h[0] - u) < 4.6) : Math.abs(u) < 16);
        seg(list, (q) => { this.grid(q.length - 1, 3, (i, j) => { const u = q[i], d = [-GUT, -0.34, -0.10, 0][j], p = pos(u, d); return [p[0], el(u) + lerp(-0.0875, FLOW, [0, 0.52, 0.95, 1][j]), p[1], p[2], p[3]]; }, { type: CONC, layer: 2, style: 1, row, color: [0.86, 0.835, 0.78], ext: (i, j) => [0.1, 0.35, 0.75, 1][j] * 0.6, rnd: 0.2 });
          const runs = []; let st = 0; for (let i = 0; i < q.length - 1; i++) { const a = red((q[i] + q[i + 1]) / 2), b = i + 1 < q.length - 1 ? red((q[i + 1] + q[i + 2]) / 2) : null; if (b !== a) { runs.push([st, i + 1, a]); st = i + 1; } }
          for (const [a, b, rd] of runs) this.grid(b - a, 5, (i, j) => { const u = q[a + i], h = Math.max(0.012, KERB * (1 - 0.9 * ct(u))), d = [0, 0.010, 0.020, 0.036, 0.09, KW][j], y = [0, h - 0.022, h - 0.007, h, h + 0.001, h + 0.003][j], p = pos(u, d); return [p[0], el(u) + FLOW + Math.max(0, y), p[1], p[2], p[3]]; }, { type: CONC, layer: 2, style: 4, row, color: [0.92, 0.895, 0.84], paint: rd ? 1 : 0, ext: (i, j) => [1, 0.5, 0.15, 0.05, 0, 0.2][j] * 0.7, rnd: 0.6, nrm: (i, j, p) => { const u = q[a + i], p0 = pos(u, 0), p1 = pos(u, 0.15), l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, o = [(p0[0] - p1[0]) / l, (p0[1] - p1[1]) / l], k = [1, 0.97, 0.75, 0.2, 0, 0][j], v = Math.sqrt(1 - k * k); return [o[0] * k, v, o[1] * k]; } });
        });
        // behind the kerb
        const surf = (u, d, w) => { const k = ct(u), n = FLOW + Math.max(0.012, KERB * (1 - 0.9 * k)) + 0.003, f = FLOW + KERB + 0.003 + d * 0.02 - k * 0.02 * Math.min(1, d); return el(u) + (k > 0 ? lerp(n, f, smooth(0.1, w, d)) : f); };
        const strip = (q, D, o, w, lift = () => 0) => this.grid(q.length - 1, D.length - 1, (i, j) => { const u = q[i], p = pos(u, D[j]); return [p[0], surf(u, D[j], w) + lift(u, D[j]), p[1], p[2], p[3]]; }, { row, ...o });
        const SWc = { type: CONC, layer: 2, style: 2, color: [1.0, 0.975, 0.92], rnd: 0.8 }, AP = { type: CONC, layer: 3, style: 1, color: [0.98, 0.955, 0.90], rnd: 0.45 };
        if (kind === 'arc') { seg(list, (q) => strip(q, [KW, 0.7, 1.3, 2.15, 2.9, 3.65], { ...SWc, style: 0 }, 1.75)); continue; }
        const typ = (u) => (kind === 'cross' ? 'A' : u < 0 ? 'A' : u < P.PLZ ? 'P' : zs < 0 && u > P.EMB[0] ? 'E' : 'B'); let a = 0; const cutL = kind === 'cross' ? P.cutCross[ex] : cuts;
        for (let i = 1; i < list.length; i++) { const m = (list[i - 1] + list[i]) / 2, n = i + 1 < list.length ? (list[i] + list[i + 1]) / 2 : null, key = (v) => typ(v) + (P.inDrive(cutL, v) ? 1 : 0); if (n == null || key(n) !== key(m) || i - a >= 16) { const q = list.slice(a, i + 1), ty = typ(m), dr = P.inDrive(cutL, m); a = i; if (ty === 'E') continue;
          if (ty === 'A') { if (dr) strip(q, [KW, 0.5, 1.0, 1.6, 2.15], AP, 2.1); else strip(q, [KW, KW + P.LIP * 0.3, KW + P.LIP, 0.4, 0.9, 1.6, 2.15 - P.LIP, 2.15 - P.LIP * 0.3, 2.15], { type: YRD, color: [1, 1, 1] }, 2.1, (u, d) => P.turfTop(u, d) * P.lipAt(d - KW) * P.lipAt(2.15 - d) * P.lipAt(P.cutDist(cutL, u))); strip(q, [2.15, 2.9, 3.65], SWc, 2.1); }
          else if (ty === 'P') strip(q, [KW, 1.0, 2.15, 2.9, 3.65], SWc, 2.1); else strip(q, [KW, 0.6, 1.2, P.SWB - HW], dr ? { ...AP, color: [1.0, 0.98, 0.93] } : SWc, 1.6); } }
      }
    }
  }
  yards() { // draped lots, back yards and the planted bank
    for (const zs of [1, -1]) for (const [a, b] of [[P.S_MIN, -9.15], [9.15, P.S_MAX]]) { const S = [a]; for (let s = Math.ceil(a + 0.5); s < b; s += 1) S.push(s); S.push(b); if (a > 0) { S.push(P.PLZ - 0.01, P.EMB[0] - 0.01); S.sort((x, y) => x - y); } const D = [-0.03, 0, 0.25, 0.8, 1.6, 2.6, 3.6, 4.6, 5.6, 6.6, 7.8, 9.2, 11, 13, 16, 19, 22, 25, 28, 31, 34, 37, 41, 46, 53, 62, 74];
      for (let i = 0; i < S.length - 1; i += 14) for (const [j0, j1] of [[0, 12], [12, 26]]) { const n = Math.min(14, S.length - 1 - i); this.grid(n, j1 - j0, (p, j) => { const s = S[i + p], t = zs * (P.edges(s, zs)[1] + D[j0 + j]), [x, z] = P.toWorld(s, t); return [x, P.yardY(x, z) - (j0 + j ? 0 : 0.12), z, x, z]; }, { type: YRD, color: [1, 1, 1] }); } }
  }
  // draped slab on a lot (drive, path, patio) in lot coordinates. Records nothing; callers register hard areas themselves
  slab(L, x0, z0, x1, z1, o = {}) {
    const nx = Math.max(1, Math.ceil((x1 - x0) / 1.3)), nz = Math.max(1, Math.ceil((z1 - z0) / 1.0)), lift = o.lift ?? 0.025; const y = (x, z) => { const [X, Z] = L.toW(x, z); return o.h ? o.h(X, Z) : (o.y != null ? o.y : P.yardY(X, Z)) + lift; };
    const base = { type: o.paver ? PAV : CONC, layer: o.layer ?? 3, style: o.style ?? 3, color: o.color || [0.98, 0.955, 0.9], age: o.age ?? 0.7, rnd: o.rnd ?? L.seed % 97 / 97, ext: () => o.grime ?? 0.1 };
    this.grid(nx, nz, (i, j) => { const x = lerp(x0, x1, i / nx), z = lerp(z0, z1, j / nz), [X, Z] = L.toW(x, z); return [X, y(x, z), Z, z + 200 + (L.seed % 13) * 7, x + 40]; }, base);
    const sk = (ax, az, bx, bz, n) => { const [NX, NZ] = [L.toW(n[0], n[1]), L.toW(0, 0)].reduce((p, c) => [p[0] - c[0], p[1] - c[1]]); this.grid(Math.max(nx, nz), 1, (i, j) => { const k = i / Math.max(nx, nz), x = lerp(ax, bx, k), z = lerp(az, bz, k), [X, Z] = L.toW(x + n[0] * 0.002 * j, z + n[1] * 0.002 * j); return [X, y(x, z) - j * (lift + (o.skirt ?? 0.08)), Z, z + x + 200, 40 + j * 0.1]; }, { ...base, nrm: () => [NX, 0.05, NZ], ext: (i, j) => 0.3 + j * 0.6 }); };
    sk(x0, z0, x0, z1, [-1, 0]); sk(x1, z0, x1, z1, [1, 0]); sk(x0, z0, x1, z0, [0, -1]); if (o.front !== false) sk(x0, z1, x1, z1, [0, 1]);
  }
  upload() { for (const b of this.parts.values()) { const g = new Geometry(b.done(), false, (t) => Math.min(t, 3), 4); this.chunks.push(g); } this.parts.clear(); const y = this.yard; this.tY = new Tex({ w: y.w, h: y.h, fmt: 'rgba8', mips: true, aniso: 4, data: y.d }).mip(); this.xf = [YARD.x0, YARD.z0, 1 / YARD.w, 1 / YARD.h]; }
  draw(v) {
    if (v.pass === 'glass') return; const sh = v.pass === 'shadow'; if (sh && v.cascade < 3) return; const V = this.vis; V.length = 0; for (const g of this.chunks) if (boxVisible(v.fr, g.bb, v.skipNear) && !(v.occ && v.occ.box(g.bb))) V.push(g); if (!V.length) return;
    if (sh) { this.ps.use().set('uSVP', v.vp); state({ cull: null, offset: [3, 4] }); for (const g of V) { gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.n, g.it, 0); v.stats.draws++; v.stats.tris += g.n / 3; } return; }
    const m = this.mats; state({ cull: null }); this.pg.forEach((p, k) => { let on = false; for (const g of V) { const [s, n] = g.cls.main[k]; if (!n) continue; if (!on) { on = true; p.use().tex('tA', m.stdA).tex('tB', m.stdB).tex('tBA', m.bigA).tex('tBB', m.bigB).tex('tMapA', this.maps.tA).tex('tMapB', this.maps.tB).tex('tYard', this.tY).once('uMapS', this.maps.xf).once('uYardS', this.xf).once('uMatP', m.std.params).once('uMatI', m.std.inv).once('uBigI', m.bigI).set('uBias', v.bias); } gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, n, g.it, s * g.is); v.stats.draws++; v.stats.tris += n / 3; } });
  }
}
