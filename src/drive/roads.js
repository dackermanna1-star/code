// Lanes through the neighbourhood as densely sampled curves: straight on, right and left turns at the four-way stop.
import * as P from '../world/street.js';
import { clamp, lerp } from '../core/math.js';
export const LANE = 1.7, STEP = 0.5, LINE = 11.0; // lane centre from the crown, sample distance, stop line from the middle of the junction
const ENDS = { E: [-438, 438], W: [438, -438], S: [-322, 322], N: [322, -322] }; // travel direction -> first and last station
const lane = (dir, u) => (dir === 'E' ? P.toWorld(u, LANE) : dir === 'W' ? P.toWorld(u, -LANE) : dir === 'S' ? [-LANE, u] : [LANE, u]);
const V = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] }, RIGHT = { E: 'S', S: 'W', W: 'N', N: 'E' }, LEFT = { E: 'N', N: 'W', W: 'S', S: 'E' };
export class Path {
  constructor(from, to) {
    this.from = from; this.to = to; this.turn = to === from ? 0 : RIGHT[from] === to ? -1 : 1; const pts = []; const [a0, a1] = ENDS[from], sg = Math.sign(a1 - a0);
    if (!this.turn) for (let u = a0; sg * (a1 - u) >= 0; u += sg * STEP) pts.push(lane(from, u)); else {
      const d = this.turn < 0 ? 7.4 : 9.6, A = V[from], B = V[to], C = from === 'E' || from === 'W' ? [lane(to, 0)[0], lane(from, 0)[1]] : [lane(from, 0)[0], lane(to, 0)[1]], p0 = [C[0] - A[0] * d, C[1] - A[1] * d], O = [p0[0] + B[0] * d, p0[1] + B[1] * d]; const st = (p, q) => (q === 'E' || q === 'W' ? p[0] : p[1]);
      for (let u = a0; sg * (st(p0, from) - u) > STEP * 0.6; u += sg * STEP) pts.push(lane(from, u)); const n = Math.ceil((d * Math.PI) / 2 / STEP); for (let i = 0; i <= n; i++) { const w = (i / n) * (Math.PI / 2); pts.push([O[0] - B[0] * d * Math.cos(w) + A[0] * d * Math.sin(w), O[1] - B[1] * d * Math.cos(w) + A[1] * d * Math.sin(w)]); }
      const p1 = [C[0] + B[0] * d, C[1] + B[1] * d], [, b1] = ENDS[to], s2 = Math.sign(b1 - ENDS[to][0]); for (let u = st(p1, to) + s2 * STEP; s2 * (b1 - u) >= 0; u += s2 * STEP) pts.push(lane(to, u));
    }
    const m = pts.length, X = new Float32Array(m), Z = new Float32Array(m), K = 5; for (let i = 0; i < m; i++) { let x = 0, z = 0, w = 0; for (let j = -K; j <= K; j++) { const e = i + j, g = K + 1 - Math.abs(j), c = clamp(e, 0, m - 1), f = e - c, q = c === 0 ? 1 : m - 1, r = c === 0 ? 0 : m - 2; x += g * (pts[c][0] + (f ? (pts[q][0] - pts[r][0]) * f : 0)); z += g * (pts[c][1] + (f ? (pts[q][1] - pts[r][1]) * f : 0)); w += g; } X[i] = x / w; Z[i] = z / w; } // hands turn a steering wheel gradually: no steps in curvature
    const D = new Float32Array(m), H = new Float32Array(m), C = new Float32Array(m); for (let i = 1; i < m; i++) D[i] = D[i - 1] + Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]); for (let i = 0; i < m; i++) { const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1); H[i] = Math.atan2(X[b] - X[a], Z[b] - Z[a]); if (i) while (H[i] - H[i - 1] > Math.PI) H[i] -= 2 * Math.PI; if (i) while (H[i] - H[i - 1] < -Math.PI) H[i] += 2 * Math.PI; } for (let i = 2; i < m - 2; i++) C[i] = (H[i + 2] - H[i - 2]) / Math.max(1e-3, D[i + 2] - D[i - 2]);
    this.X = X; this.Z = Z; this.D = D; this.H = H; this.C = C; this.n = m; this.len = D[m - 1]; let a = -1, b = -1; for (let i = 0; i < m; i++) { const inside = Math.max(Math.abs(X[i]), Math.abs(Z[i])) < LINE; if (inside && a < 0) a = i; if (inside) b = i; } this.stop = D[a]; this.exit = D[b]; this.box = [a, b];
  }
  idx(d) { let i = clamp(Math.floor(d / STEP), 0, this.n - 2); while (i > 0 && this.D[i] > d) i--; while (i < this.n - 2 && this.D[i + 1] <= d) i++; return i; }
  at(d, off = 0, o = {}) { const i = this.idx(d), f = (d - this.D[i]) / Math.max(1e-6, this.D[i + 1] - this.D[i]), h = lerp(this.H[i], this.H[i + 1], clamp(f, 0, 1)); o.x = lerp(this.X[i], this.X[i + 1], f) + Math.cos(h) * off; o.z = lerp(this.Z[i], this.Z[i + 1], f) - Math.sin(h) * off; o.h = h; o.c = lerp(this.C[i], this.C[i + 1], clamp(f, 0, 1)); return o; }
  project(x, z, d, back = 3, ahead = 6) { // nearest station near d -> [station, distance to the left of the line]
    let i0 = this.idx(Math.max(0, d - back)), i1 = this.idx(Math.min(this.len, d + ahead)), bi = i0, bd = 1e9; const st = i1 - i0 > 60 ? 3 : 1; for (let i = i0; i <= i1; i += st) { const e = (this.X[i] - x) ** 2 + (this.Z[i] - z) ** 2; if (e < bd) { bd = e; bi = i; } } if (st > 1) { i0 = Math.max(0, bi - 3); i1 = Math.min(this.n - 1, bi + 3); for (let i = i0; i <= i1; i++) { const e = (this.X[i] - x) ** 2 + (this.Z[i] - z) ** 2; if (e < bd) { bd = e; bi = i; } } } const h = this.H[bi], dx = x - this.X[bi], dz = z - this.Z[bi]; return [this.D[bi] + dx * Math.sin(h) + dz * Math.cos(h), dx * Math.cos(h) - dz * Math.sin(h)];
  }
}
export const PATHS = {}; export function paths() { if (!PATHS.EE) for (const a of ['E', 'W', 'S', 'N']) for (const b of [a, RIGHT[a], LEFT[a]]) PATHS[a + b] = new Path(a, b); return PATHS; }
const memo = {}; export function conflict(p, q) { // do two ways through the junction come too close to be used at once?
  const k = p.from + p.to + q.from + q.to; if (k in memo) return memo[k]; if (p.from === q.from) return (memo[k] = true); let m = 9; for (let i = p.box[0]; i <= p.box[1]; i += 2) for (let j = q.box[0]; j <= q.box[1]; j += 2) m = Math.min(m, Math.hypot(p.X[i] - q.X[j], p.Z[i] - q.Z[j])); return (memo[k] = m < 2.5);
}
export function gaps(parked) { // free kerb on the main street, per side: [[s0, s1], ...] in street stations
  const out = {}; for (const sd of [1, -1]) { const occ = [[-1e3, P.S_MIN + 14], [-20, 20], [P.S_MAX - 12, 1e3]]; for (const c of parked) { const [s, t] = P.toST(c.x, c.z); if (Math.sign(t) === sd && Math.abs(t) < P.HW && Math.abs(t) > 2.8) occ.push([s - c.dim[2] / 2, s + c.dim[2] / 2]); } occ.sort((a, b) => a[0] - b[0]); const g = []; let e = occ[0][1]; for (const [a, b] of occ) { if (a - e > 14) g.push([e, a]); e = Math.max(e, b); } out[sd] = g; } return out;
}
