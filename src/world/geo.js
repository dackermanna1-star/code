// Small mesh kit: tubes, lathes, blades, grids. Every vertex carries uv, tint+texture layer and a wind weight.
import { TAU, clamp, mix, noise3 } from './util.js';
export const LAYER = Object.fromEntries(['plaster', 'erodedmud', 'mudbrick', 'floor', 'path', 'soil', 'rocky', 'mud', 'drygrass', 'limestone', 'bedrock', 'thatch', 'wood', 'bark', 'palmbark', 'pebbles', 'ash', 'mat'].map((n, i) => [n, i]));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }; export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.w = []; this.i = []; this.M = null; }
  get count() { return this.p.length / 3; }
  v(p, n, u, v, c, layer, wind = 0) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u, v); this.c.push(c[0], c[1], c[2], layer); this.w.push(wind); return this.count - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  /** round pole along a path; uv: u around (metres), v along */
  tube(path, r, seg, layer, c = [1, 1, 1], { cap = true, rough = 0, wind = 0, seed = 0, uvs = 1 } = {}) {
    let t0 = norm(sub(path[1], path[0])), ref = Math.abs(t0[1]) > .9 ? [1, 0, 0] : [0, 1, 0], L = 0; const rad = typeof r === 'function' ? r : () => r, base = this.count, N = path.length;
    for (let k = 0; k < N; k++) {
      const t = norm(sub(path[Math.min(k + 1, N - 1)], path[Math.max(k - 1, 0)])), s = norm(cross(t, ref)), b = cross(s, t); if (k) L += Math.hypot(...sub(path[k], path[k - 1])); const R = rad(k / (N - 1));
      for (let j = 0; j <= seg; j++) { const a = j / seg * TAU, q = R * (1 + rough * noise3(Math.cos(a) * 1.5 + seed, L * 3, Math.sin(a) * 1.5)), n = add([s[0] * Math.cos(a), s[1] * Math.cos(a), s[2] * Math.cos(a)], b, Math.sin(a)); this.v(add(path[k], n, q), n, j / seg * uvs * Math.max(.5, Math.round(TAU * R / .5) * .5), L * uvs, c, layer, wind * k / (N - 1)); }
    }
    for (let k = 0; k < N - 1; k++) for (let j = 0; j < seg; j++) { const a = base + k * (seg + 1) + j; this.quad(a, a + 1, a + seg + 2, a + seg + 1); }
    if (cap) for (const e of [0, N - 1]) { const d = norm(sub(path[e], path[e ? e - 1 : 1])), o = this.v(path[e], d, .5, .5, c.map(x => x * 1.15), layer), st = base + e * (seg + 1), r0 = this.count; for (let j = 0; j <= seg; j++) { const k = (st + j) * 3; this.v([this.p[k], this.p[k + 1], this.p[k + 2]], d, .5 + .1 * Math.cos(j / seg * TAU), .5 + .1 * Math.sin(j / seg * TAU), c.map(x => x * 1.15), layer); } for (let j = 0; j < seg; j++) e ? this.i.push(o, r0 + j, r0 + j + 1) : this.i.push(o, r0 + j + 1, r0 + j); }
    return this;
  }
  /** profile [[r,y],...] spun round y; wob = hand-made irregularity */
  lathe(prof, seg, layer, c = [1, 1, 1], { at = [0, 0, 0], wob = 0, seed = 0, uv = [3, 1] } = {}) {
    const b = this.count, N = prof.length; let L = 0;
    for (let k = 0; k < N; k++) { const a = prof[Math.max(k - 1, 0)], d = prof[Math.min(k + 1, N - 1)]; let nr = d[1] - a[1], ny = -(d[0] - a[0]); const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l; if (k) L += Math.hypot(prof[k][0] - prof[k - 1][0], prof[k][1] - prof[k - 1][1]);
      for (let j = 0; j <= seg; j++) { const t = j / seg * TAU, q = prof[k][0] * (1 + wob * noise3(Math.cos(t) * 1.2 + seed, prof[k][1] * 3, Math.sin(t) * 1.2)); this.v([at[0] + Math.cos(t) * q, at[1] + prof[k][1] * (1 + wob * .5 * noise3(Math.cos(t), seed, Math.sin(t))), at[2] + Math.sin(t) * q], [Math.cos(t) * nr, ny, Math.sin(t) * nr], j / seg * uv[0], L * uv[1], c, layer); } }
    for (let k = 0; k < N - 1; k++) for (let j = 0; j < seg; j++) { const a = b + k * (seg + 1) + j; this.quad(a, a + seg + 1, a + seg + 2, a + 1); } return this;
  }
  /** tapered flat blade (leaf, reed, straw) from p along dir, bending towards bend */
  blade(p, dir, len, wid, side, bend, c0, c1, { seg = 2, wind0 = 0, wind1 = 1, layer = 255, nrm = null, tip = .1, fold = 0 } = {}) {
    const b = this.count; let q = p.slice(), d = norm(dir); side = norm(side);
    for (let k = 0; k <= seg; k++) { const t = k / seg, w = wid * (k === seg ? tip : (t < .25 ? .7 + t * 1.2 : 1 - .55 * (t - .25))), n = nrm || norm(cross(side, d)), c = [mix(c0[0], c1[0], t), mix(c0[1], c1[1], t), mix(c0[2], c1[2], t)]; this.v(add(q, side, -w / 2), n, 0, t, c, layer, mix(wind0, wind1, t)); this.v(add(q, side, w / 2), n, 1, t, c, layer, mix(wind0, wind1, t)); q = add(q, d, len / seg); d = norm(add(d, bend, 1 / seg)); }
    for (let k = 0; k < seg; k++) { const a = b + k * 2; this.quad(a, a + 1, a + 3, a + 2); } return q;
  }
  /** height-field patch: f(s,t) -> [x,y,z] */
  grid(f, nu, nv, layer, c = [1, 1, 1], { uv = [1, 1], wind = null, double = false, colf = null } = {}) {
    const b = this.count, e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv, p = f(s, t), n = norm(cross(sub(f(s, t + e), f(s, t - e)), sub(f(s + e, t), f(s - e, t)))); this.v(p, n, s * uv[0], t * uv[1], colf ? colf(s, t) : c, layer, wind ? wind(s, t) : 0); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i; this.quad(a, a + nu + 1, a + nu + 2, a + 1); } return this;
  }
  push(g, m = null) {                                                           // append with optional [pos, yaw, scale, pitch, roll]
    const b = this.count; if (!m) { for (const k of 'pnucw') for (const x of g[k]) this[k].push(x); for (const x of g.i) this.i.push(x + b); return this; }
    const [o, yaw = 0, s = 1, pitch = 0, roll = 0] = m, S = Array.isArray(s) ? s : [s, s, s], cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch), cz = Math.cos(roll), sz = Math.sin(roll);
    const T = (x, y, z) => { let X = x * cz - y * sz, Y = x * sz + y * cz; const Z = y = Y * sx + z * cx; Y = Y * cx - z * sx; return [X * cy + Z * sy, Y, -X * sy + Z * cy]; };
    for (let k = 0; k < g.p.length; k += 3) { const q = T(g.p[k] * S[0], g.p[k + 1] * S[1], g.p[k + 2] * S[2]), n = norm(T(g.n[k] / S[0], g.n[k + 1] / S[1], g.n[k + 2] / S[2])); this.p.push(q[0] + o[0], q[1] + o[1], q[2] + o[2]); this.n.push(...n); }
    for (const k of 'ucw') for (const x of g[k]) this[k].push(x); for (const x of g.i) this.i.push(x + b); return this;
  }
}
