// Walking: a fine grid over the floor, A* with smoothing for people who think, a flow field for the
// horde. Opened walls and moved furniture change it on the spot.
import { clamp } from '../core/math.js';
import { SHOAL } from './level.js';

const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1], DC = [10, 10, 10, 10, 14, 14, 14, 14];
export class Nav {
  constructor(level, r = 0.29) {
    this.L = level; this.k = Math.max(1, Math.round(level.cs / 0.4)); this.s = level.cs / this.k; this.nx = level.nx * this.k; this.nz = level.nz * this.k; this.n = this.nx * this.nz; this.r = r;
    this.hard = new Uint8Array(this.n); this.soft = new Uint8Array(this.n); this.deep = new Uint8Array(this.n); this.swim = false; this.cost = new Uint8Array(this.n); this.g = new Int32Array(this.n); this.from = new Int32Array(this.n); this.mark = new Uint32Array(this.n); this.stamp = 0; this.heap = new Int32Array(this.n * 2); this.hk = new Int32Array(this.n * 2); this.flow = new Uint16Array(this.n); this.q = new Int32Array(this.n + 8); this.version = 0;
    this.rebuild(0, 0, this.nx - 1, this.nz - 1);
  }
  at(x, z) { const i = Math.floor(x / this.s), j = Math.floor(z / this.s); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i; }
  x(c) { return ((c % this.nx) + 0.5) * this.s; }
  z(c) { return (((c / this.nx) | 0) + 0.5) * this.s; }
  // pools are closed to people; the Hollowed go straight through them (swim)
  open(c) { return c >= 0 && (!this.hard[c] || (this.swim && this.deep[c] === 1)) && !this.soft[c]; }
  rebuild(i0, j0, i1, j1) {
    const L = this.L, p = { x: 0, z: 0 }; i0 = clamp(i0, 0, this.nx - 1); i1 = clamp(i1, 0, this.nx - 1); j0 = clamp(j0, 0, this.nz - 1); j1 = clamp(j1, 0, this.nz - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { p.x = (i + 0.5) * this.s; p.z = (j + 0.5) * this.s; const c = j * this.nx + i, cell = L.cellOf(p.x, p.z); const wall = L.touches(p.x, p.z, this.r * 0.82, L.theme.climb || 0.35, 1.7); this.hard[c] = L.solid[cell] || wall ? 1 : 0; this.deep[c] = !wall && L.pit && L.pit[cell] > SHOAL ? 1 : 0; }
    this.costs(i0 - 2, j0 - 2, i1 + 2, j1 + 2); this.version++;
  }
  area(x, z, r) { const s = this.s; this.rebuild(Math.floor((x - r) / s), Math.floor((z - r) / s), Math.floor((x + r) / s), Math.floor((z + r) / s)); }
  // keep a little distance from walls
  costs(i0, j0, i1, j1) { for (let j = Math.max(0, j0); j <= Math.min(this.nz - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(this.nx - 1, i1); i++) { let c = 0; for (let k = 0; k < 8; k++) { const a = i + DI[k], b = j + DJ[k]; if (a < 0 || b < 0 || a >= this.nx || b >= this.nz || (this.hard[b * this.nx + a] && !(this.deep[b * this.nx + a] && this.deep[j * this.nx + i])) || this.soft[b * this.nx + a]) c += k < 4 ? 2 : 1; } this.cost[j * this.nx + i] = c; } }
  // furniture: discs of blocked cells, counted so that neighbours may overlap
  prop(x, z, hx, hz, yaw, d) {
    const c = Math.cos(yaw), s = Math.sin(yaw), m = this.r * 0.75, R = Math.hypot(hx, hz) + m, i0 = Math.max(0, Math.floor((x - R) / this.s)), i1 = Math.min(this.nx - 1, Math.floor((x + R) / this.s)), j0 = Math.max(0, Math.floor((z - R) / this.s)), j1 = Math.min(this.nz - 1, Math.floor((z + R) / this.s));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i + 0.5) * this.s - x, dz = (j + 0.5) * this.s - z, u = Math.max(0, Math.abs(dx * c - dz * s) - hx), v = Math.max(0, Math.abs(dx * s + dz * c) - hz); if (u * u + v * v < m * m) { const q = j * this.nx + i; this.soft[q] = Math.max(0, this.soft[q] + d); } }
    this.costs(i0 - 1, j0 - 1, i1 + 1, j1 + 1); this.version++;
  }
  // nearest walkable cell
  snap(x, z, max = 4) { const c = this.at(x, z); if (this.open(c)) return c; const i0 = Math.floor(x / this.s), j0 = Math.floor(z / this.s); let best = -1, bd = 1e9; for (let r = 1; r <= max && best < 0; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const a = i0 + i, b = j0 + j; if (a < 0 || b < 0 || a >= this.nx || b >= this.nz) continue; const q = b * this.nx + a; if (!this.open(q)) continue; const d = i * i + j * j; if (d < bd) { bd = d; best = q; } } return best; }
  step(c, k) { const i = c % this.nx, j = (c / this.nx) | 0, a = i + DI[k], b = j + DJ[k]; if (a < 0 || b < 0 || a >= this.nx || b >= this.nz) return -1; const q = b * this.nx + a; if (!this.open(q)) return -1; if (k > 3 && (!this.open(j * this.nx + a) || !this.open(b * this.nx + i))) return -1; return q; }
  push(c, k) { let i = this.hn++; const H = this.heap, K = this.hk; while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; H[i] = H[p]; K[i] = K[p]; i = p; } H[i] = c; K[i] = k; }
  pop() { const H = this.heap, K = this.hk, r = H[0], n = --this.hn; if (n > 0) { const c = H[n], k = K[n]; let i = 0; for (;;) { let q = 2 * i + 1; if (q >= n) break; if (q + 1 < n && K[q + 1] < K[q]) q++; if (K[q] >= k) break; H[i] = H[q]; K[i] = K[q]; i = q; } H[i] = c; K[i] = k; } return r; }
  // extra(c) adds cost (danger, crowding). Returns [{x, z}...] or null
  path(ax, az, bx, bz, extra = null, limit = 9000) {
    const far = this.L.pit && !this.swim ? 16 : 4, s = this.snap(ax, az, far), e = this.snap(bx, bz, far); if (s < 0 || e < 0) return null; const st = ++this.stamp, g = this.g, m = this.mark, nx = this.nx, ei = e % nx, ej = (e / nx) | 0; this.hn = 0; const h = (c) => { const a = Math.abs((c % nx) - ei), b = Math.abs(((c / nx) | 0) - ej); return 10 * Math.max(a, b) + 4 * Math.min(a, b); };
    g[s] = 0; m[s] = st; this.from[s] = -1; this.push(s, h(s)); let n = 0, found = false;
    while (this.hn > 0 && n++ < limit) { const c = this.pop(); if (c === e) { found = true; break; } const gc = g[c]; for (let k = 0; k < 8; k++) { const q = this.step(c, k); if (q < 0) continue; const v = gc + DC[k] + this.cost[q] + (extra ? extra(q) : 0); if (m[q] === st && g[q] <= v) continue; m[q] = st; g[q] = v; this.from[q] = c; this.push(q, v + h(q)); } }
    if (!found) return null; const cells = []; for (let c = e; c >= 0; c = this.from[c]) cells.push(c); cells.reverse(); const out = []; let i = 0; while (i < cells.length - 1) { let j = Math.min(cells.length - 1, i + 14); while (j > i + 1 && !this.line(cells[i], cells[j])) j--; out.push({ x: this.x(cells[j]), z: this.z(cells[j]) }); i = j; }
    if (out.length && this.at(bx, bz) === e) { out[out.length - 1].x = bx; out[out.length - 1].z = bz; } this.lastCost = g[e]; return out;
  }
  // straight walk possible?
  line(a, b) { const x0 = this.x(a), z0 = this.z(a), x1 = this.x(b), z1 = this.z(b), d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / (this.s * 0.4)); for (let k = 1; k < n; k++) { const c = this.at(x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n); if (!this.open(c) || this.cost[c] > 5) return false; } return true; }
  walk(ax, az, bx, bz) { const a = this.at(ax, az), b = this.at(bx, bz); return this.open(a) && this.open(b) && this.line(a, b); }
  // distance (in cells x10) to the target from everywhere within reach
  field(x, z, max = 900) {
    this.flow.fill(65535); this.swim = !!this.L.pit; const s = this.snap(x, z, 6); if (s < 0) { this.swim = false; return; } const q = this.q, F = this.flow, N = this.n; let h = 0, t = 0; F[s] = 0; q[t++] = s; const inQ = this.inQ || (this.inQ = new Uint8Array(N)); inQ.fill(0);
    while (h !== t) { const c = q[h++]; if (h > N) h = 0; inQ[c] = 0; const f = F[c]; if (f > max) continue; for (let k = 0; k < 8; k++) { const o = this.step(c, k); if (o < 0) continue; const v = f + DC[k] + this.cost[o] + this.deep[o] * 13; if (v < F[o]) { F[o] = v; if (!inQ[o]) { inQ[o] = 1; q[t++] = o; if (t > N) t = 0; } } } }
    this.swim = false;
  }
  // downhill direction of the field at a point
  down(x, z, out) { this.swim = !!this.L.pit; const r = this.fall(x, z, out); this.swim = false; return r; }
  fall(x, z, out) { let c = this.at(x, z); if (c < 0) return false; if (!this.open(c)) { c = this.snap(x, z, 3); if (c < 0) return false; out.x = this.x(c) - x; out.z = this.z(c) - z; return true; } let b = -1, bf = this.flow[c]; for (let k = 0; k < 8; k++) { const o = this.step(c, k); if (o >= 0 && this.flow[o] < bf) { bf = this.flow[o]; b = o; } } if (b < 0) return false; let far = b; for (let i = 0; i < 5; i++) { let n = -1, nf = this.flow[far]; for (let k = 0; k < 8; k++) { const o = this.step(far, k); if (o >= 0 && this.flow[o] < nf) { nf = this.flow[o]; n = o; } } if (n < 0 || !this.line(c, n)) break; far = n; } out.x = this.x(far) - x; out.z = this.z(far) - z; return true; }
  dist(x, z) { const c = this.snap(x, z, 3); return c < 0 ? 1e9 : (this.flow[c] / 10) * this.s; }
}
