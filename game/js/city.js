// The real Seattle, decoded: terrain, land cover, road graph, buildings, trees. No rendering code here.
import { clamp, lerp, hash, smooth } from './util.js';
export const HX = 5120, HZ = 8192, TS = 256, TX = 40, TZ = 64;
export const F = { one: 1, br: 2, tu: 4, siga: 8, sigb: 16, stopa: 32, stopb: 64, xa: 128, xb: 256, ctr: 512, bike: 1024 };
export const ARCH = ['house', 'garage', 'townhouse', 'lowapt', 'midapt', 'tower', 'office', 'skyscraper', 'retail', 'warehouse', 'civic', 'church', 'brick', 'hotel', 'roof', 'houseboat'];
export const CLS = { yard: 0, park: 1, forest: 2, water: 3, commercial: 4, industrial: 5, beach: 6, parking: 7, pitch: 8, rail: 9, pier: 10, downtown: 11, multi: 12 };
export const CURB = .14, CW = .15;
const ABB = { Avenue: 'AVE', Street: 'ST', Northwest: 'NW', Northeast: 'NE', Southwest: 'SW', Southeast: 'SE', North: 'N', South: 'S', East: 'E', West: 'W', Boulevard: 'BLVD', Place: 'PL', Drive: 'DR', Court: 'CT', Lane: 'LN', Road: 'RD', Terrace: 'TER', Parkway: 'PKWY' };
export const abbr = n => n.split(' ').map(w => ABB[w] ?? w.toUpperCase()).join(' ');
export const shortName = n => n.split(' ').map(w => ABB[w] ? (ABB[w].length <= 2 && !['ST', 'PL', 'DR', 'CT', 'LN', 'RD'].includes(ABB[w]) ? ABB[w] : ABB[w][0] + ABB[w].slice(1).toLowerCase()) : w).join(' ');

export class City {
  constructor(d) {
    const T = d.terrain, W = this.W = T.meta.w, D = this.D = T.meta.d; this.levels = T.meta.levels; this.cls = T.cls; this.lev = T.lev;
    const H = this.H = new Float32Array(W * D); let row = 0; for (let j = 0; j < D; j++) { row += T.h[j * W]; let v = row; for (let i = 0; i < W; i++) { if (i) v += T.h[j * W + i]; H[j * W + i] = (v & 0xffff) / 20 - 10; } }
    this.R = d.roads; this.names = d.roads.meta.names; this.initRoads(); if (d.buildings) this.initBuildings(d.buildings); this.trees = d.trees; this.extras = d.extras;
  }
  // ---- terrain
  h0(x, z) { const W = this.W, H = this.H, u = clamp((x + HX) / 8, 0, W - 1.001), v = clamp((z + HZ) / 8, 0, this.D - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + W] * (1 - a) + H[k + W + 1] * a) * b; }
  clsAt(x, z) { return this.cls[clamp(Math.round((z + HZ) / 8), 0, this.D - 1) * this.W + clamp(Math.round((x + HX) / 8), 0, this.W - 1)]; }
  waterAt(x, z) { const l = this.lev[clamp(Math.round((z + HZ) / 8), 0, this.D - 1) * this.W + clamp(Math.round((x + HX) / 8), 0, this.W - 1)]; return l ? this.levels[l - 1] : -99; }
  // ---- roads
  initRoads() {
    const R = this.R, n = this.nE = R.k.length, N = R.d.length / 3 + n, px = this.px = new Float32Array(N), pz = this.pz = new Float32Array(N), py = this.py = new Float32Array(N), ps = this.ps = new Float32Array(N), st = this.st = new Uint32Array(n + 1), L = this.len = new Float32Array(n);
    let q = 0, o = 0;
    for (let e = 0; e < n; e++) {
      let x = R.x0[e], z = R.z0[e], y = R.y0[e], s = 0; st[e] = o; px[o] = x / 100; pz[o] = z / 100; py[o] = y / 100 - 50; ps[o++] = 0;
      for (let i = 1; i < R.n[e]; i++) { x += R.d[q++]; z += R.d[q++]; y += R.d[q++]; px[o] = x / 100; pz[o] = z / 100; py[o] = y / 100 - 50; s += Math.hypot(px[o] - px[o - 1], pz[o] - pz[o - 1]); ps[o++] = s; }
      L[e] = s;
    }
    st[n] = o; const nN = this.nN = R.nx.length, adj = this.adj = Array.from({ length: nN }, () => []); this.hw = Float32Array.from(R.w, v => v / 200);
    for (let e = 0; e < n; e++) if (R.a[e] >= 0) { adj[R.a[e]].push(e * 2); adj[R.b[e]].push(e * 2 + 1); }              // half-edge id = edge*2 + end
    for (let i = 0; i < nN; i++) adj[i].sort((a, b) => this.outAng(a) - this.outAng(b));
    this.cutsOf = new Map(); for (let i = 0; i < R.ce.length; i++) { const e = R.ce[i]; if (!this.cutsOf.has(e)) this.cutsOf.set(e, []); this.cutsOf.get(e).push([R.cr[i], R.cs[i] / 10, R.cw[i] / 10]); }
    // spatial index, 64 m cells
    const G = this.G = 64, gx = this.gx = 2 * HX / G, gz = this.gz = 2 * HZ / G, cells = this.cells = new Array(gx * gz);
    for (let e = 0; e < n; e++) {
      const m = this.corridor(e) + 7, seen = new Set();
      for (let i = st[e]; i < st[e + 1] - 1; i++) {
        const x0 = Math.min(px[i], px[i + 1]) - m, x1 = Math.max(px[i], px[i + 1]) + m, z0 = Math.min(pz[i], pz[i + 1]) - m, z1 = Math.max(pz[i], pz[i + 1]) + m;
        for (let b = Math.max(0, (z0 + HZ) / G | 0); b <= Math.min(gz - 1, (z1 + HZ) / G | 0); b++) for (let a = Math.max(0, (x0 + HX) / G | 0); a <= Math.min(gx - 1, (x1 + HX) / G | 0); a++) { const c = b * gx + a; if (!seen.has(c)) { seen.add(c); (cells[c] ??= []).push(e); } }
      }
    }
  }
  corridor(e) { const R = this.R, s = Math.max((R.swL[e] + R.plL[e]) / 10, (R.swR[e] + R.plR[e]) / 10); return this.hw[e] + (s ? s + CW : .35); }
  sideW(e, right) { const R = this.R; return right ? [R.plR[e] / 10, R.swR[e] / 10] : [R.plL[e] / 10, R.swL[e] / 10]; }
  near(x, z) { return this.cells[clamp((z + HZ) / this.G | 0, 0, this.gz - 1) * this.gx + clamp((x + HX) / this.G | 0, 0, this.gx - 1)] ?? []; }
  edgesIn(x0, z0, x1, z1) { const S = new Set(), G = this.G; for (let b = Math.max(0, (z0 + HZ) / G | 0); b <= Math.min(this.gz - 1, (z1 + HZ) / G | 0); b++) for (let a = Math.max(0, (x0 + HX) / G | 0); a <= Math.min(this.gx - 1, (x1 + HX) / G | 0); a++) for (const e of this.cells[b * this.gx + a] ?? []) S.add(e); return S; }
  seg(e, s) { let a = this.st[e], b = this.st[e + 1] - 2; const ps = this.ps; while (a < b) { const m = (a + b + 1) >> 1; if (ps[m] <= s) a = m; else b = m - 1; } return a; }
  at(e, s, o = {}) {                                            // point, tangent and height on the centreline
    const i = this.seg(e, s), l = this.ps[i + 1] - this.ps[i] || 1e-6, t = (s - this.ps[i]) / l; o.x = lerp(this.px[i], this.px[i + 1], t); o.z = lerp(this.pz[i], this.pz[i + 1], t); o.y = lerp(this.py[i], this.py[i + 1], t);
    o.tx = (this.px[i + 1] - this.px[i]) / l; o.tz = (this.pz[i + 1] - this.pz[i]) / l; o.g = (this.py[i + 1] - this.py[i]) / l; o.i = i; return o;
  }
  outAng(h) { const [x, z] = this.outDir(h); return Math.atan2(z, x); }
  outDir(h, r = 9) { const e = h >> 1, L = this.len[e], q = Math.min(r, L * .6), p = this.at(e, h & 1 ? L - q : q), i = h & 1 ? this.st[e + 1] - 1 : this.st[e]; let x = p.x - this.px[i], z = p.z - this.pz[i], l = Math.hypot(x, z) || 1; return [x / l, z / l]; }
  trim(e, end) { return (end ? this.R.t1 : this.R.t0)[e] / 100; }
  nodeOf(h) { return h & 1 ? this.R.b[h >> 1] : this.R.a[h >> 1]; }
  cross(e, s, rx, rz) {                                         // cross-slope so the ribbon meets the junction plane
    const R = this.R, L = this.len[e]; let c = 0; if (R.a[e] < 0) return 0;
    for (const [n, q, t] of [[R.a[e], s, R.t0[e] / 100], [R.b[e], L - s, R.t1[e] / 100]]) if (this.adj[n].length > 2) { const f = 1 - clamp((q - t) / 10); if (f > 0) c += (R.ngx[n] * rx + R.ngz[n] * rz) / 1000 * f; }
    return c;
  }
  project(e, x, z) {                                            // nearest point on an edge: {d,u,s,i}; u>0 right of travel
    let bd = 1e9, o = null; for (let i = this.st[e], E = this.st[e + 1] - 1; i < E; i++) {
      const ax = this.px[i], az = this.pz[i], dx = this.px[i + 1] - ax, dz = this.pz[i + 1] - az, l2 = dx * dx + dz * dz || 1e-9, t = clamp(((x - ax) * dx + (z - az) * dz) / l2), qx = ax + dx * t - x, qz = az + dz * t - z, d = qx * qx + qz * qz;
      if (d < bd) { bd = d; o = { i, t, dx, dz, l: Math.sqrt(l2) }; }
    }
    const { i, t, dx, dz, l } = o; o.d = Math.sqrt(bd); o.s = this.ps[i] + t * l; o.u = Math.sign(-dz * (x - this.px[i]) + dx * (z - this.pz[i])) * o.d; o.y = lerp(this.py[i], this.py[i + 1], t); return o;
  }
  // terrain after grading: flat under roads, blended to nature beside them
  hAt(x, z) {
    let h = this.h0(x, z), low = 1e9, bw = 0, by = 0;
    for (const e of this.near(x, z)) {
      const f = this.R.f[e]; if (f & (F.br | F.tu)) continue; const p = this.project(e, x, z), c = this.R.a[e] < 0 ? this.hw[e] : this.corridorSide(e, p.u); let yr = p.y;
      const l = p.l || 1, rx = -p.dz / l, rz = p.dx / l; yr += this.cross(e, p.s, rx, rz) * clamp(p.u, -c, c);
      if (p.d < c) { low = Math.min(low, yr - (this.R.a[e] < 0 ? .12 : .3)); }
      const out = p.d - c, w = Math.max(this.R.a[e] < 0 ? 3 : 6, Math.abs(yr - h) * 1.5); if (out < w) { const k = Math.pow(1 - clamp(out / w), 2) * (this.R.a[e] < 0 ? .35 : 1); bw += k; by += k * (yr + (this.R.a[e] < 0 ? 0 : .1)); }
    }
    if (low < 1e8) return low; if (bw > 0) h = lerp(h, by / bw, clamp(bw)); return h;
  }
  corridorSide(e, u) { const [p, s] = this.sideW(e, u > 0); return this.hw[e] + (p + s ? p + s + CW : .35); }
  // ---- lane layout, shared by the road shader and the traffic
  lanes(e) {
    const R = this.R, hw = this.hw[e], pk = R.pk[e], one = !!(R.f[e] & F.one), PW = 2.15, xl = -hw + (pk & 1 ? PW : 0), xr = hw - (pk & 2 ? PW : 0), f = R.lf[e], b = one ? 0 : R.lb[e], c = R.f[e] & F.ctr ? 1 : 0, sh = R.k[e] <= 1 ? (R.k[e] ? .7 : 1.5) : 0, w = (xr - xl - 2 * sh) / Math.max(1, f + b + c);
    return { xl: xl + sh, xr: xr - sh, w, f, b, c, one, xc: xl + sh + b * w, pk };
  }
  laneU(e, dir, k) { const l = this.lanes(e); if (l.f + l.b === 1 && !l.one) return 0; return dir > 0 ? l.xr - (k + .5) * l.w : l.xl + (k + .5) * l.w; }    // k = 0 is the kerb lane
  resNarrow(e) { return this.R.k[e] === 6 && !(this.R.f[e] & F.one); }
  // ---- buildings
  initBuildings(B) {
    this.B = B; const n = B.k.length, rs = this.rs = new Uint32Array(n + 1), pp = this.pp = new Uint32Array(n + 1); let r = 0, p = 0; for (let i = 0; i < n; i++) { rs[i] = r; pp[i] = p; r += B.nr[i]; p += B.np[i]; } rs[n] = r; pp[n] = p;
  }
  bInfo(i, t = this.tileOf(i)) { const B = this.B, ox = (t % TX) * TS - HX, oz = (t / TX | 0) * TS - HZ; return { i, t, k: B.k[i], x: ox + B.x[i] / 100, z: oz + B.z[i] / 100, h: B.h[i] / 10, m: B.m[i] / 10, poi: B.f[i] & 7, cls: (B.f[i] >> 3) & 15, part: B.f[i] >> 7, ed: B.ed[i], num: B.num[i], wall: B.wall[i], th: B.th[i] / 10000, nr: B.nr[i], np: B.np[i], s: B.s[i] / 10, right: B.rt[i] }; }
  tilesNear(x, z, m = 24) { const s = new Set(); for (const a of [-m, m]) for (const b of [-m, m]) { const i = Math.floor((x + a + HX) / TS), j = Math.floor((z + b + HZ) / TS); if (i >= 0 && j >= 0 && i < TX && j < TZ) s.add(j * TX + i); } return s; }
  tileOf(i) { const t = this.B.t; let a = 0, b = TX * TZ - 1; while (a < b) { const m = (a + b + 1) >> 1; if (t[m] <= i) a = m; else b = m - 1; } return a; }
  poly(b) { const o = [], P = this.B.p; for (let j = this.pp[b.i]; j < this.pp[b.i + 1]; j++) o.push([b.x + P[j * 2] / 100, b.z + P[j * 2 + 1] / 100]); return o; }
  rects(b) { const o = [], r = this.B.r; for (let j = this.rs[b.i]; j < this.rs[b.i + 1]; j++) o.push({ x: b.x + r[j * 4] / 100, z: b.z + r[j * 4 + 1] / 100, w: r[j * 4 + 2] / 100, d: r[j * 4 + 3] / 100 }); return o; }
  toStreet(b) { if (b.ed < 0) return [0, 1]; const p = this.at(b.ed, clamp(b.s, 0, this.len[b.ed])); return b.right ? [p.tz, -p.tx] : [-p.tz, p.tx]; }
  street(b) { return b.ed < 0 ? '' : this.names[this.R.name[b.ed]]; }
  address(b) { return `${b.num} ${shortName(this.street(b))}`; }
  // ---- routing (A* over directed half-edges, travel-time cost)
  speed(e) { return (this.R.spd[e] || 25) * .44704; }
  routeFrom(x, z, tx, tz, o = {}) {
    const A = this.snap(x, z, o), B = this.snap(tx, tz, { any: true }); if (!A || !B) return null; const R = this.R, N = this.nN, g = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), heap = new Heap(), closed = new Uint8Array(N), one = e => R.f[e] & F.one;
    const hx = B.x, hz = B.z, est = n => Math.hypot(R.nx[n] - hx, R.nz[n] - hz) / 24, cost = (e, l) => l / (this.speed(e) * (R.k[e] === 6 ? .72 : 1)) + (R.k[e] === 6 ? 1.5 : 0);
    if (A.e === B.e && (!one(A.e) || B.s >= A.s)) return this.finish([], A, B);
    const push = (n, c, h) => { if (c < g[n]) { g[n] = c; from[n] = h; heap.push(n, c + est(n)); } }, L = this.len[A.e];
    push(R.b[A.e], cost(A.e, L - A.s) + (o.hx !== undefined && A.dir < 0 ? 12 : 0), -2); if (!one(A.e)) push(R.a[A.e], cost(A.e, A.s) + (o.hx !== undefined && A.dir > 0 ? 12 : 0), -3);
    let best = 1e9, end = -1, bh = 0;
    while (heap.n) {
      const n = heap.pop(); if (closed[n]) continue; closed[n] = 1; if (g[n] >= best) break;
      if (n === R.a[B.e]) { const c = g[n] + cost(B.e, B.s); if (c < best) { best = c; end = n; bh = 1; } }
      if (n === R.b[B.e] && !one(B.e)) { const c = g[n] + cost(B.e, this.len[B.e] - B.s); if (c < best) { best = c; end = n; bh = -1; } }
      for (const h of this.adj[n]) { const e = h >> 1; if (h & 1 && one(e)) continue; const back = from[n] >= 0 && (from[n] >> 1) === e; if (back && this.adj[n].length > 1) continue; const m = this.nodeOf(h ^ 1); push(m, g[n] + cost(e, this.len[e]) + (R.nsig[n] ? 7 : 1.2), h); }
    }
    if (end < 0) return null; const path = []; let n = end, k = 0; while (from[n] >= 0 && k++ < 3000) { path.push(from[n]); n = this.nodeOf(from[n]); } path.reverse(); A.dir = from[n] === -2 ? 1 : -1; B.dir = bh; return this.finish(path, A, B, best);
  }
  finish(path, A, B, time) {
    const pts = [], legs = []; let dist = 0; const add = (e, s0, s1) => { const d = Math.sign(s1 - s0) || 1, l0 = { e, dir: d, s0, s1, at: dist, i: pts.length }; let p = this.at(e, s0); pts.push([p.x, p.z, p.y]); for (let i = d > 0 ? this.st[e] : this.st[e + 1] - 1; d > 0 ? i < this.st[e + 1] : i >= this.st[e]; i += d) if ((this.ps[i] - s0) * d > .5 && (s1 - this.ps[i]) * d > .5) pts.push([this.px[i], this.pz[i], this.py[i]]); p = this.at(e, s1); pts.push([p.x, p.z, p.y]); dist += Math.abs(s1 - s0); l0.end = dist; legs.push(l0); };
    if (!path.length && A.e === B.e) add(A.e, A.s, B.s); else { add(A.e, A.s, A.dir > 0 ? this.len[A.e] : 0); for (const h of path) { const e = h >> 1; h & 1 ? add(e, this.len[e], 0) : add(e, 0, this.len[e]); } add(B.e, B.dir > 0 ? 0 : this.len[B.e], B.s); }
    const steps = []; for (let i = 1; i < legs.length; i++) { const a = legs[i - 1], b = legs[i], na = this.R.name[a.e], nb = this.R.name[b.e], p = this.at(a.e, a.dir > 0 ? Math.max(0, this.len[a.e] - 8) : Math.min(8, this.len[a.e])), q = this.at(b.e, b.dir > 0 ? Math.min(8, this.len[b.e]) : Math.max(0, this.len[b.e] - 8)); const t = Math.atan2(p.tx * a.dir * q.tz * b.dir - p.tz * a.dir * q.tx * b.dir, (p.tx * q.tx + p.tz * q.tz) * a.dir * b.dir), n = a.dir > 0 ? this.R.b[a.e] : this.R.a[a.e]; if ((na !== nb && this.adj[n].length > 2) || Math.abs(t) > .7) steps.push({ at: b.at, turn: t, name: this.names[nb], k: this.R.k[b.e], x: this.R.nx[n], z: this.R.nz[n] }); }
    return { pts, legs, steps, dist, time: time ?? dist / 9, x: B.x, z: B.z };
  }
  snap(x, z, o = {}) {                                          // nearest drivable street
    let b = null, bd = 1e9; for (let r = 0; r < 4 && !b; r++) { const m = 30 + r * 90; for (const e of this.edgesIn(x - m, z - m, x + m, z + m)) { if (this.R.a[e] < 0 || (this.R.k[e] < 2 && o.any)) continue; const p = this.project(e, x, z); let d = p.d; if (o.y !== undefined && Math.abs(p.y - o.y) > 4) d += 60; if (o.hx !== undefined) { const c = (p.dx * o.hx + p.dz * o.hz) / (p.l || 1); d += (1 - Math.abs(c)) * 12; if (this.R.f[e] & F.one && c < 0) d += 25; p.c = c; } if (d < bd) { bd = d; b = { e, s: p.s, d: p.d, dir: (p.c ?? 1) >= 0 ? 1 : -1 }; } } }
    if (b) { const q = this.at(b.e, b.s); b.x = q.x; b.z = q.z; b.y = q.y; } return b;
  }
}
class Heap { constructor() { this.k = []; this.v = []; this.n = 0; } push(v, k) { let i = this.n++; const K = this.k, V = this.v; while (i) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; } pop() { const K = this.k, V = this.v, r = V[0], k = K[--this.n], v = V[this.n]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= this.n) break; if (c + 1 < this.n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; return r; } }
