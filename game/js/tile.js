// Compiles one 256 m map tile into renderable and collidable geometry. Pure functions, runs in a worker.
import { Buf, clamp, earclip, hash, lerp, rng, smooth } from './util.js';
import { F, CLS, CURB, CW, HX, HZ, TS, TX } from './city.js';
import { planOf, L, shopName } from './plan.js';
import { buildHouse, buildBig } from './build.js';

// ground splat weights: grass, forest floor, gravel, concrete (rest = asphalt)
const WT = [[215, 30, 0, 0], [250, 0, 0, 0], [30, 225, 0, 0], [0, 0, 255, 0], [20, 0, 20, 150], [10, 0, 90, 40], [0, 0, 255, 0], [0, 0, 0, 0], [255, 0, 0, 0], [0, 0, 255, 0], [0, 0, 0, 255], [0, 0, 0, 235], [130, 20, 0, 90]];
export const IT = { tree: 0, lamp: 1, signal: 2, stop: 3, pole: 4, hydrant: 5, car: 6, bin: 7, shrub: 8, tuft: 9, fern: 10, bench: 11, bus: 12, mailbox: 13, sign: 14, barrel: 15, ac: 16, plant: 17, door: 18, lobby: 19, utility: 20, usps: 21, flower: 22 };
export class Out {
  constructor(ox, oz, lod) {
    this.ox = ox; this.oz = oz; this.lod = lod;
    this.g = { p: new Buf(Float32Array), n: new Buf(Int8Array), w: new Buf(Uint8Array), k: new Buf(Uint8Array), uv: new Buf(Float32Array), i: new Buf(Uint32Array), c: 0 };
    this.r = { p: new Buf(Float32Array), n: new Buf(Int8Array), a: new Buf(Float32Array), b: new Buf(Float32Array), c: new Buf(Uint8Array), i: new Buf(Uint32Array), cn: 0 };
    this.b = { p: new Buf(Float32Array), n: new Buf(Int8Array), uv: new Buf(Float32Array), a: new Buf(Uint8Array), t: new Buf(Uint8Array), u: new Buf(Uint8Array), s: new Buf(Uint16Array), i: new Buf(Uint32Array), cn: 0 };
    this.tri = new Buf(Float32Array); this.ts = new Buf(Uint8Array); this.walls = new Buf(Float32Array); this.wid = new Buf(Int32Array); this.circ = new Buf(Float32Array); this.inst = new Buf(Float32Array); this.wire = new Buf(Float32Array);
  }
  // ground vertex
  gv(x, y, z, nx, ny, nz, w, k, tint, drop, seed, u, v) { const g = this.g; g.p.p3(x - this.ox, y, z - this.oz); g.n.p4(nx * 127, ny * 127, nz * 127, 0); g.w.p4(w[0], w[1], w[2], w[3]); g.k.p4(k, tint, drop, seed); g.uv.p2(u, v); return g.c++; }
  gt(a, b, c, s = -1) { this.g.i.p3(a, b, c); if (s >= 0 && !this.lod) this.col(this.g.p.a, a, b, c, s); }
  gq(a, b, c, d, s) { this.gt(a, b, c, s); this.gt(a, c, d, s); }
  rv(x, y, z, nx, ny, nz, u, s, cfg) { const r = this.r; r.p.p3(x - this.ox, y, z - this.oz); r.n.p4(nx * 127, ny * 127, nz * 127, 0); r.a.p4(u, s, cfg.s0, cfg.s1); r.b.p4(cfg.xl, cfg.w, cfg.hw, cfg.xr); r.c.p4(cfg.f, cfg.b, cfg.g, cfg.h); return r.cn++; }
  rt(a, b, c, s = 0) { this.r.i.p3(a, b, c); if (s >= 0 && !this.lod) this.col(this.r.p.a, a, b, c, s); }
  col(p, a, b, c, s) { const T = this.tri; T.need(9); const t = T.a; let n = T.n; for (const q of [a, b, c]) { t[n++] = p[q * 3]; t[n++] = p[q * 3 + 1]; t[n++] = p[q * 3 + 2]; } T.n = n; this.ts.p1(s); }
  colq(a, b, c, d, s) { const o = this.ox, q = this.oz, T = this.tri; for (const t of [[a, b, c], [a, c, d]]) { for (const v of t) T.p3(v[0] - o, v[1], v[2] - q); this.ts.p1(s); } }
  bv(x, y, z, nx, ny, nz, u, v, m) { const b = this.b; b.p.p3(x - this.ox, y, z - this.oz); b.n.p4(nx * 127, ny * 127, nz * 127, 0); b.uv.p2(u, v); b.a.p4(m.mode ?? 0, m.layer ?? 0, m.seed ?? 0, m.style ?? 0); const t = m.tint ?? W3, q = m.trim ?? W3; b.t.p4(t[0], t[1], t[2], m.ao ?? 255); b.u.p4(q[0], q[1], q[2], m.lit ?? 0); b.s.p4((m.pw ?? 0) * 100, (m.ph ?? 0) * 100, (m.bay ?? 0) * 100, (m.fh ?? 0) * 100); return b.cn++; }
  // quad a,b,c,d counter-clockwise seen from outside, uv given per corner
  bq(a, b, c, d, ua, ub, uc, ud, m) { const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2], e2x = d[0] - a[0], e2y = d[1] - a[1], e2z = d[2] - a[2]; let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const i = this.bv(...a, nx, ny, nz, ...ua, m); this.bv(...b, nx, ny, nz, ...ub, m); this.bv(...c, nx, ny, nz, ...uc, m); this.bv(...d, nx, ny, nz, ...ud, m); this.b.i.p3(i, i + 1, i + 2); this.b.i.p3(i, i + 2, i + 3); }
  bt(a, b, c, ua, ub, uc, m) { const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0]; const l = Math.hypot(nx, ny, nz) || 1; const i = this.bv(...a, nx / l, ny / l, nz / l, ...ua, m); this.bv(...b, nx / l, ny / l, nz / l, ...ub, m); this.bv(...c, nx / l, ny / l, nz / l, ...uc, m); this.b.i.p3(i, i + 1, i + 2); }
  // vertical wall from (x0,z0) to (x1,z1); outward side is to the left walking 0->1 with +y up when viewed from outside left-to-right
  wall(x0, z0, x1, z1, y0, y1, m, u0 = 0, base = y0) { const l = Math.hypot(x1 - x0, z1 - z0); this.bq([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], [u0, y0 - base], [u0 + l, y0 - base], [u0 + l, y1 - base], [u0, y1 - base], m); }
  // oriented box: centre bottom, axes t (width) and n (depth)
  box(cx, y, cz, t, n, w, h, d, m, o = {}) {
    const p = (a, b, c) => [cx + t[0] * a * w / 2 + n[0] * c * d / 2, y + b * h, cz + t[1] * a * w / 2 + n[1] * c * d / 2], q = (a, b, c, e, u, v) => this.bq(a, b, c, e, [0, 0], [u, 0], [u, v], [0, v], m), f = t[0] * n[1] - t[1] * n[0] > 0, S = (a, b, c, e, u, v) => f ? q(a, b, c, e, u, v) : q(b, a, e, c, u, v);
    S(p(-1, 0, 1), p(1, 0, 1), p(1, 1, 1), p(-1, 1, 1), w, h); if (!o.noback) S(p(1, 0, -1), p(-1, 0, -1), p(-1, 1, -1), p(1, 1, -1), w, h); S(p(1, 0, 1), p(1, 0, -1), p(1, 1, -1), p(1, 1, 1), d, h); S(p(-1, 0, -1), p(-1, 0, 1), p(-1, 1, 1), p(-1, 1, -1), d, h);
    if (!o.notop) S(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), w, d); if (o.bottom) S(p(-1, 0, -1), p(1, 0, -1), p(1, 0, 1), p(-1, 0, 1), w, d);
    if (o.walk !== undefined) this.colq(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), o.walk);
    if (o.solid) { const c = [p(-1, 0, 1), p(1, 0, 1), p(1, 0, -1), p(-1, 0, -1)]; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; this.seg(a[0], a[2], b[0], b[2], y, y + h); } }
  }
  seg(x0, z0, x1, z1, y0, y1, id = -1) { if (this.lod) return; const w = this.walls; w.need(6); w.a.set([x0, z0, x1, z1, y0, y1], w.n); w.n += 6; this.wid.p1(id); }
  circle(x, z, r, y0, y1) { if (!this.lod) { this.circ.p3(x, z, r); this.circ.p2(y0, y1); } }
  add(t, x, y, z, yaw = 0, sx = 1, sy = 1, a = 0, b = 0) { const q = this.inst; q.need(9); q.a.set([t, x, y, z, yaw, sx, sy, a, b], q.n); q.n += 9; }
  // flat lettering on a board; o = left baseline origin, t = reading direction, colours rgb
  text(M, str, o, t, h, col, bg, lit = 0, font = 0, out = [-t[1], t[0]]) { let x = 0; const f = M[font]; for (const ch of str) { const g = f[ch] ?? f['?']; if (!g) continue; const [u0, v0, u1, v1, w] = g, W = w * h; if (ch !== ' ') { const q = (a, b) => [o[0] + t[0] * (x + a * W) + out[0] * .012, o[1] + (b - .22) * h, o[2] + t[1] * (x + a * W) + out[1] * .012]; this.bq(q(0, 0), q(1, 0), q(1, 1), q(0, 1), [u0, v1], [u1, v1], [u1, v0], [u0, v0], { mode: 4, tint: col, trim: bg, lit, ao: 255 }); } x += W; } return x; }
  finish() {
    const o = { ox: this.ox, oz: this.oz, lod: this.lod, wire: this.wire.out(), inst: this.inst.out(), g: null, r: null, b: null }, { g, r, b } = this;
    if (g.c) o.g = { p: g.p.out(), n: g.n.out(), w: g.w.out(), k: g.k.out(), uv: g.uv.out(), i: g.i.out() }; if (r.cn) o.r = { p: r.p.out(), n: r.n.out(), a: r.a.out(), b: r.b.out(), c: r.c.out(), i: r.i.out() }; if (b.cn) o.b = { p: b.p.out(), n: b.n.out(), uv: b.uv.out(), a: b.a.out(), t: b.t.out(), u: b.u.out(), s: b.s.out(), i: b.i.out() };
    if (!this.lod) { o.tri = this.tri.out(); o.ts = this.ts.out(); o.walls = this.walls.out(); o.wid = this.wid.out(); o.circ = this.circ.out(); Object.assign(o, grid(o)); } return o;
  }
}
const W3 = [255, 255, 255];
const NC = 64, CS = TS / NC;                                    // 4 m collision cells
function grid(o) {
  const T = o.tri, n = o.ts.length, cnt = new Uint32Array(NC * NC + 1), B = new Int16Array(n * 4), c = v => clamp(Math.floor(v / CS), 0, NC - 1);
  for (let i = 0, q = 0; i < n; i++, q += 9) { B[i * 4] = c(Math.min(T[q], T[q + 3], T[q + 6])); B[i * 4 + 1] = c(Math.max(T[q], T[q + 3], T[q + 6])); B[i * 4 + 2] = c(Math.min(T[q + 2], T[q + 5], T[q + 8])); B[i * 4 + 3] = c(Math.max(T[q + 2], T[q + 5], T[q + 8])); for (let b = B[i * 4 + 2]; b <= B[i * 4 + 3]; b++) for (let a = B[i * 4]; a <= B[i * 4 + 1]; a++) cnt[b * NC + a + 1]++; }
  for (let i = 0; i < NC * NC; i++) cnt[i + 1] += cnt[i]; const at = cnt.slice(), ct = new Uint32Array(cnt[NC * NC]); for (let i = 0; i < n; i++) for (let b = B[i * 4 + 2]; b <= B[i * 4 + 3]; b++) for (let a = B[i * 4]; a <= B[i * 4 + 1]; a++) ct[at[b * NC + a]++] = i;
  const wc = Array.from({ length: NC * NC }, () => []), w = o.walls; for (let i = 0; i < o.wid.length; i++) { const x0 = c(Math.min(w[i * 6], w[i * 6 + 2]) - o.ox - .6), x1 = c(Math.max(w[i * 6], w[i * 6 + 2]) - o.ox + .6), z0 = c(Math.min(w[i * 6 + 1], w[i * 6 + 3]) - o.oz - .6), z1 = c(Math.max(w[i * 6 + 1], w[i * 6 + 3]) - o.oz + .6); for (let b = z0; b <= z1; b++) for (let a = x0; a <= x1; a++) wc[b * NC + a].push(i); }
  const ws = new Uint32Array(NC * NC + 1), wt = []; for (let i = 0; i < NC * NC; i++) { ws[i] = wt.length; wt.push(...wc[i]); } ws[NC * NC] = wt.length; return { cs: cnt, ct, ws, wt: Uint32Array.from(wt) };
}

const X3 = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (y < 0) { x = -x; y = -y; z = -z; } const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
export function buildTile(C, t, lod, fonts) {
  const tx = t % TX, tz = t / TX | 0, ox = tx * TS - HX, oz = tz * TS - HZ, O = new Out(ox, oz, lod), I = (x, z) => x >= ox && x < ox + TS && z >= oz && z < oz + TS;
  const E = C.edgesIn(ox - 12, oz - 12, ox + TS + 12, oz + TS + 12), R = C.R; terrain(C, O, lod, E); const nodes = new Set();
  for (const e of E) { if (R.a[e] >= 0) { street(C, O, e, lod, I); nodes.add(R.a[e]); nodes.add(R.b[e]); } else service(C, O, e, lod, I); }
  for (const n of nodes) if (I(R.nx[n], R.nz[n])) junction(C, O, n, lod, fonts);
  const B = C.B; for (let i = B.t[t]; i < B.t[t + 1]; i++) { const p = planOf(C, i); if (Math.hypot(p.b.x - 277, p.b.z + 223) < 40) continue; p.kind === 'house' ? buildHouse(C, O, p, lod, fonts) : buildBig(C, O, p, lod, fonts); }
  plants(C, O, t, lod); if (!lod) furniture(C, O, E, I); return O.finish();
}
// ---------------------------------------------------------------- terrain
function terrain(C, O, lod, E) {
  const q = lod ? 8 : 4, n = TS / q + 1, H = new Float32Array((n + 2) * (n + 2)), { ox, oz } = O, S = n + 2; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) H[j * S + i] = C.hAt(ox + (i - 1) * q, oz + (j - 1) * q);
  const id = new Uint32Array(n * n), h = (i, j) => H[(j + 1) * S + i + 1], tun = [...E].filter(e => C.R.f[e] & F.tu);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const nx = (h(i - 1, j) - h(i + 1, j)) / (2 * q), nz = (h(i, j - 1) - h(i, j + 1)) / (2 * q), l = 1 / Math.hypot(nx, 1, nz), x = ox + i * q, z = oz + j * q, c = C.clsAt(x, z); id[j * n + i] = O.gv(x, h(i, j), z, nx * l, l, nz * l, WT[c], 0, c === CLS.pitch ? 160 : c === CLS.beach ? 200 : 128, 0, c, x - ox, z - oz); }
  const kill = (x, z, y) => tun.some(e => { const p = C.project(e, x, z); return p.d < C.hw[e] + 1.5 && y > p.y - 1 && y < p.y + 6.5; });
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { if (tun.length && kill(ox + (i + .5) * q, oz + (j + .5) * q, (h(i, j) + h(i + 1, j + 1)) / 2)) continue; const a = id[j * n + i], b = a + 1, c = a + n + 1, d = a + n, s = SURF[C.clsAt(ox + (i + .5) * q, oz + (j + .5) * q)]; if (Math.abs(h(i, j) - h(i + 1, j + 1)) < Math.abs(h(i + 1, j) - h(i, j + 1))) { O.gt(a, d, c, s); O.gt(a, c, b, s); } else { O.gt(a, d, b, s); O.gt(b, d, c, s); } }
  if (lod) for (const [f, k] of [[i => [i, 0], 1], [i => [n - 1, i], 1], [i => [n - 1 - i, n - 1], 1], [i => [0, n - 1 - i], 1]]) { let p = null; for (let i = 0; i < n; i++) { const [a, b] = f(i), x = ox + a * q, z = oz + b * q, v = O.gv(x, h(a, b) - 5, z, 0, 1, 0, WT[C.clsAt(x, z)], 0, 128, 0, 0, a * q, b * q); if (p) O.gq(p[0], v, id[b * n + a], p[1]); p = [v, id[b * n + a]]; } }
}
const SURF = [2, 2, 2, 3, 1, 3, 3, 0, 2, 3, 1, 1, 2];           // 0 asphalt 1 concrete 2 grass 3 gravel 4 wood
// ---------------------------------------------------------------- streets
export function frame(C, e, s) {                                       // centreline sample with smoothed tangent
  const p = C.at(e, s), a = C.st[e], b = C.st[e + 1] - 1, ps = C.ps; const dir = i => { const dx = C.px[i + 1] - C.px[i], dz = C.pz[i + 1] - C.pz[i], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  let i = p.i, t = [p.tx, p.tz], m = 1; const mix = (u, v) => { const x = u[0] + v[0], z = u[1] + v[1], l = Math.hypot(x, z) || 1; t = [x / l, z / l]; m = Math.min(1.6, 1 / Math.max(.6, t[0] * u[0] + t[1] * u[1])); };
  if (s - ps[i] < .02 && i > a) mix(dir(i - 1), dir(i)); else if (ps[i + 1] - s < .02 && i + 1 < b) mix(dir(i), dir(i + 1));
  else for (const [end, n] of [[0, C.R.a[e]], [1, C.R.b[e]]]) if (n >= 0 && C.adj[n].length === 2 && (end ? C.len[e] - s : s) < .02) { const o = C.adj[n].find(h => h !== e * 2 + end); if (o !== undefined && o >> 1 !== e) { const f = o >> 1, q = C.at(f, o & 1 ? C.len[f] : 0), k = (o & 1 ? -1 : 1) * (end ? 1 : -1); mix(t, [q.tx * k, q.tz * k]); } }
  return { x: p.x, z: p.z, y: p.y, rx: -t[1], rz: t[0], tx: t[0], tz: t[1], m, s, cr: C.cross(e, s, -t[1], t[0]) };
}
function config(C, e) {
  const l = C.lanes(e), R = C.R, f = R.f[e], nar = l.f + l.b === 1 && !l.one, k = R.k[e]; let g = (f & F.siga ? 1 : 0) | (f & F.sigb ? 2 : 0) | (f & F.stopa ? 4 : 0) | (f & F.stopb ? 8 : 0) | (f & F.xa ? 16 : 0) | (f & F.xb ? 32 : 0) | (f & F.ctr ? 64 : 0) | (f & F.bike ? 128 : 0);
  return { s0: C.trim(e, 0), s1: C.len[e] - C.trim(e, 1), xl: l.xl, xr: l.xr, w: l.w, hw: C.hw[e], f: l.f, b: l.b, g, h: Math.min(15, k) | (l.one ? 16 : 0) | (l.pk << 5) | (nar || (k === 6 && !l.c && l.f + l.b <= 2 && !(g & 3)) ? 128 : 0) };
}
const JCFG = { s0: 0, s1: 1e5, xl: 0, xr: 0, w: 3, hw: 50, f: 0, b: 0, g: 0, h: 15 };
function samples(C, e, s0, s1, step, extra = []) {
  const S = [s0, s1]; for (let i = C.st[e]; i < C.st[e + 1]; i++) { const s = C.ps[i]; if (s > s0 + .4 && s < s1 - .4) S.push(s); } for (const q of [2.5, 5.5, 10]) if (s1 - s0 > 2 * q + 2) S.push(s0 + q, s1 - q); for (const s of extra) if (s > s0 + .05 && s < s1 - .05) S.push(s);
  S.sort((a, b) => a - b); const o = []; for (const s of S) if (!o.length || s - o.at(-1) > .04) { if (o.length) { const p = o.at(-1), k = Math.ceil((s - p) / step); for (let i = 1; i < k; i++) o.push(p + (s - p) * i / k); } o.push(s); } o[0] = s0; return o;
}
function street(C, O, e, lod, I) {
  const R = C.R, cfg = config(C, e), hw = cfg.hw, L0 = C.len[e]; if (cfg.s1 - cfg.s0 < .3) return; const cuts = lod ? [] : C.cutsOf.get(e) ?? [], ex = []; for (const [, s, w] of cuts) ex.push(s - w - .7, s - w, s + w, s + w + .7);
  const S = samples(C, e, cfg.s0, cfg.s1, lod ? 40 : 12, ex), br = R.f[e] & F.br, tu = R.f[e] & F.tu; let P = frame(C, e, S[0]);
  const side = [0, 1].map(r => C.sideW(e, r)), dropAt = (r, s) => { let d = 0; for (const [cr, c, w] of cuts) if (cr == r) d = Math.max(d, clamp((w + .7 - Math.abs(s - c)) / .7)); return d; };
  const pt = (f, u, dy = 0) => [f.x + f.rx * u * f.m, f.y + f.cr * clamp(u, -hw - 6, hw + 6) + dy, f.z + f.rz * u * f.m];
  for (let i = 1; i < S.length; i++) {
    const Q = frame(C, e, S[i]), mx = (P.x + Q.x) / 2, mz = (P.z + Q.z) / 2; if (I(mx, mz)) {
      const nn = X3(pt(P, 0), pt(P, hw), pt(Q, 0)), v = []; for (const f of [P, Q]) for (const u of [-hw, 0, hw]) v.push(O.rv(...pt(f, u), ...nn, u, f.s, cfg)); O.rt(v[0], v[1], v[4]); O.rt(v[0], v[4], v[3]); O.rt(v[1], v[2], v[5]); O.rt(v[1], v[5], v[4]);
      for (const r of [0, 1]) {
        const g = r ? 1 : -1, [pl, sw] = side[r], tot = pl + sw, w = hw + (tot ? tot + CW : .35), dp = dropAt(r, P.s), dq = dropAt(r, Q.s), up = [0, 1, 0]; let yo = -.02;
        if (tot) {
          yo = CURB + tot * .012;
          if (lod) strip(O, pt(P, g * hw, .1), pt(P, g * w, yo), pt(Q, g * w, yo), pt(Q, g * hw, .1), r, nn, CON, 1, P.s, Q.s, 0, w - hw, 1);
          else {
            const ya = CURB - .12 * dp, yb = CURB - .12 * dq, n1 = [-P.rx * g, 0, -P.rz * g]; quad(O, pt(P, g * hw, -.03), pt(P, g * hw, ya), pt(Q, g * hw, yb), pt(Q, g * hw, -.03), !r, n1, CON, 2, P.s, Q.s, -.1, .1, -1); strip(O, pt(P, g * hw, ya), pt(P, g * (hw + CW), ya), pt(Q, g * (hw + CW), yb), pt(Q, g * hw, yb), r, nn, CON, 2, P.s, Q.s, 0, CW, 1);
            const a = hw + CW, b = a + pl, yp = CURB + pl * .012, apron = Math.min(dp, dq) > 0; if (pl > .05) strip(O, pt(P, g * a, ya), pt(P, g * b, sw ? yp : yp), pt(Q, g * b, yp), pt(Q, g * a, yb), r, nn, apron || !sw && tot < 1 ? CON : pl > 1 && R.cls[e] !== 11 ? PLANT : CON, apron ? 3 : 0, P.s, Q.s, 0, pl, apron ? 1 : 2, C.R.cls[e]);
            if (sw > .05) strip(O, pt(P, g * b, pl > .05 ? yp : ya), pt(P, g * w, yo), pt(Q, g * w, yo), pt(Q, g * b, pl > .05 ? yp : yb), r, nn, CON, 1, P.s, Q.s, 0, sw, 1);
          }
        }
        if (br) bridgeSide(O, pt, P, Q, g, w, tot ? yo : 0); else if (tu) tunnelSide(O, pt, P, Q, g, w, r); else if (!lod) verge(C, O, pt(P, g * w, yo), pt(Q, g * w, yo), P, Q, g, r, 2.6);
      }
      if (br) { const dep = 1.3, a = side.map((q, r) => (r ? 1 : -1) * (hw + (q[0] + q[1] ? q[0] + q[1] + CW : .35))); O.bq(pt(P, a[1], -dep), pt(P, a[0], -dep), pt(Q, a[0], -dep), pt(Q, a[1], -dep), [0, 0], [hw * 2, 0], [hw * 2, Q.s - P.s], [0, Q.s - P.s], { layer: L.conc, tint: [170, 170, 168] }); }
      if (tu) { const h = 5.6, w = hw + 1.4; O.bq(pt(P, -w, h), pt(P, w, h), pt(Q, w, h), pt(Q, -w, h), [0, 0], [w * 2, 0], [w * 2, Q.s - P.s], [0, Q.s - P.s], { layer: L.conc, tint: [120, 120, 120] }); }
    } P = Q;
  }
  if (br) for (let s = 14; s < L0 - 8; s += 30) { const f = frame(C, e, s); if (!I(f.x, f.z)) continue; const g = C.hAt(f.x, f.z), wy = C.waterAt(f.x, f.z), top = f.y - 1.3; if (top - Math.max(g, wy) < 3.4 || onRoad(C, f.x, f.z, e, f.y)) continue; const t = [f.rx, f.rz], n = [f.tx, f.tz], m = { layer: L.slab, tint: [205, 205, 200] }; O.box(f.x, top - 1.1, f.z, t, n, hw * 1.7, 1.1, 1.5, m, { bottom: 1 }); for (const u of hw > 6 ? [-hw * .55, hw * .55] : [0]) O.box(f.x + f.rx * u, g - 1, f.z + f.rz * u, t, n, 1.5, top - 1.1 - g + 1, 1.3, m, { notop: 1, solid: 1 }); }
}
const CON = [0, 0, 0, 255], PLANT = [215, 40, 0, 0];
function onRoad(C, x, z, skip, y) { for (const e of C.near(x, z)) if (e !== skip && C.R.a[e] >= 0 && !(C.R.f[e] & F.tu)) { const p = C.project(e, x, z); if (p.d < C.hw[e] + 1 && p.y < y - 3) return true; } return false; }
// four corners inner0, outer0, outer1, inner1; r = right-hand side
function strip(O, a, b, c, d, r, n, w, k, s0, s1, u0, u1, surf, seed = 0) { const A = O.gv(...a, ...n, w, k, 128, 0, seed, s0, u0), B = O.gv(...b, ...n, w, k, 128, 0, seed, s0, u1), D = O.gv(...c, ...n, w, k, 128, 0, seed, s1, u1), E = O.gv(...d, ...n, w, k, 128, 0, seed, s1, u0); r ? O.gq(A, B, D, E, surf) : O.gq(A, E, D, B, surf); }
function quad(O, a, b, c, d, flip, n, w, k, s0, s1, u0, u1, surf) { const A = O.gv(...a, ...n, w, k, 128, 0, 0, s0, u0), B = O.gv(...b, ...n, w, k, 128, 0, 0, s0, u1), D = O.gv(...c, ...n, w, k, 128, 0, 0, s1, u1), E = O.gv(...d, ...n, w, k, 128, 0, 0, s1, u0); flip ? O.gq(A, E, D, B, surf) : O.gq(A, B, D, E, surf); }
function verge(C, O, a, d, P, Q, g, r, far) {
  const out = (p, f, k) => { const x = p[0] + f.rx * g * k, z = p[2] + f.rz * g * k; return [x, C.hAt(x, z) + .015, z]; }, a1 = [a[0], a[1] - .015, a[2]], d1 = [d[0], d[1] - .015, d[2]], b = out(a, P, far), c = out(d, Q, far), wA = WT[C.clsAt(b[0], b[2])], n = X3(a1, b, d1); const A = O.gv(...a1, ...n, wA, 0, 128, 0, 0, a[0] - O.ox, a[2] - O.oz), B = O.gv(...b, ...n, wA, 0, 128, 0, 0, b[0] - O.ox, b[2] - O.oz), D = O.gv(...c, ...n, wA, 0, 128, 0, 0, c[0] - O.ox, c[2] - O.oz), E = O.gv(...d1, ...n, wA, 0, 128, 0, 0, d[0] - O.ox, d[2] - O.oz), s = SURF[C.clsAt(b[0], b[2])];
  r ? O.gq(A, B, D, E, s) : O.gq(A, E, D, B, s); const b2 = out(a, P, far + .7), c2 = out(d, Q, far + .7); b2[1] -= .4; c2[1] -= .4; const B2 = O.gv(...b2, ...n, wA, 0, 128, 0, 0, b2[0] - O.ox, b2[2] - O.oz), D2 = O.gv(...c2, ...n, wA, 0, 128, 0, 0, c2[0] - O.ox, c2[2] - O.oz); r ? O.gq(B, B2, D2, D) : O.gq(B, D, D2, B2);
}
function bridgeSide(O, pt, P, Q, g, w, y) {
  const m = { layer: L.slab, tint: [214, 214, 208] }, a = pt(P, g * w, y), b = pt(Q, g * w, y), a2 = pt(P, g * (w + .28), y), b2 = pt(Q, g * (w + .28), y), h = .86, up = (p, d) => [p[0], p[1] + d, p[2]], l = Q.s - P.s, f = g > 0, q = (i, j, k, n, u, v) => f ? O.bq(j, i, n, k, [u, 0], [0, 0], [0, v], [u, v], m) : O.bq(i, j, k, n, [0, 0], [u, 0], [u, v], [0, v], m);
  q(b, a, up(a, h), up(b, h), l, h); q(a2, b2, up(b2, h), up(a2, h), l, h); q(up(b, h), up(a, h), up(a2, h), up(b2, h), l, .28); q(up(a2, -1.35 - y), up(b2, -1.35 - y), b2, a2, l, 1.3); O.seg(a[0], a[2], b[0], b[2], Math.min(a[1], b[1]) - .5, Math.max(a[1], b[1]) + 1.1);
}
function tunnelSide(O, pt, P, Q, g, w, r) { const m = { layer: L.tileW, tint: [190, 190, 182], lit: 60 }, W = w + 1, a = pt(P, g * W, -.1), b = pt(Q, g * W, -.1), up = p => [p[0], p[1] + 5.8, p[2]], l = Q.s - P.s; g > 0 ? O.bq(a, b, up(b), up(a), [0, 0], [l, 0], [l, 5.8], [0, 5.8], m) : O.bq(b, a, up(a), up(b), [0, 0], [l, 0], [l, 5.8], [0, 5.8], m); O.seg(a[0], a[2], b[0], b[2], a[1] - 1, a[1] + 6); }
// ---------------------------------------------------------------- alleys, driveways, parking aisles
function service(C, O, e, lod, I) {
  const R = C.R, k = R.k[e]; if (lod && (k === 8 || k === 10)) return; const hw = C.hw[e], len = C.len[e]; let s0 = 0, s1 = len, y0 = null, y1 = null; const outer = (m, x, z) => { const p = C.project(m, x, z), r = p.u > 0, [pl, sw] = C.sideW(m, r); return { d: p.d - C.corridorSide(m, p.u), y: p.y + (pl + sw ? CURB + (pl + sw) * .012 : 0) }; };
  for (const [m, end] of [[R.at0[e], 0], [R.at1[e], 1]]) if (m >= 0) { let s = 0, o; for (; s < Math.min(len, 30); s += .5) { const p = C.at(e, end ? len - s : s); o = outer(m, p.x, p.z); if (o.d > -.12) break; } if (end) { s1 = len - s; y1 = o.y; } else { s0 = s; y0 = o.y; } }
  if (s1 - s0 < 1) return; const S = samples(C, e, s0, s1, lod ? 30 : 7), con = k === 8 || k === 10, W = con ? CON : [0, 0, 0, 0], b0 = C.at(e, s0).y, b1 = C.at(e, s1).y, Y = f => f.y + (y0 !== null ? (y0 - b0) * clamp(1 - (f.s - s0) / 6) : 0) + (y1 !== null ? (y1 - b1) * clamp(1 - (s1 - f.s) / 6) : 0) + .02;
  let P = frame(C, e, S[0]); const pt = (f, u, dy = 0) => [f.x + f.rx * u * f.m, Y(f) + dy, f.z + f.rz * u * f.m];
  for (let i = 1; i < S.length; i++) { const Q = frame(C, e, S[i]); if (I((P.x + Q.x) / 2, (P.z + Q.z) / 2)) { const n = X3(pt(P, -hw), pt(P, hw), pt(Q, -hw)); strip(O, pt(P, -hw), pt(P, hw), pt(Q, hw), pt(Q, -hw), 1, n, W, con ? 3 : 0, P.s, Q.s, 0, hw * 2, con ? 1 : 0, 7); if (!lod) for (const g of [-1, 1]) verge(C, O, pt(P, g * hw), pt(Q, g * hw), P, Q, g, g > 0, .9); } P = Q; }
}
// ---------------------------------------------------------------- junctions
function junction(C, O, n, lod, fonts) {
  const R = C.R, A = C.adj[n], x0 = R.nx[n], z0 = R.nz[n], y0 = R.ny[n]; if (A.length === 2 || !A.length) return; if (Math.abs(x0) > HX - 30 || Math.abs(z0) > HZ - 30) return;
  const pl = (x, z) => y0 + (R.ngx[n] * (x - x0) + R.ngz[n] * (z - z0)) / 1000;
  const H = A.map(h => { const e = h >> 1, end = h & 1, s = end ? C.len[e] - C.trim(e, 1) : C.trim(e, 0), p = frame(C, e, s), k = end ? -1 : 1, ux = p.tx * k, uz = p.tz * k, rx = -uz, rz = ux; return { h, e, t: C.trim(e, end), x: p.x, z: p.z, y: p.y, ux, uz, rx, rz, cr: p.cr * k, hw: C.hw[e], sR: C.sideW(e, !end), sL: C.sideW(e, !!end), k: R.k[e], lift: R.f[e] & (F.br | F.tu) }; });
  if (H.every(h => h.t < .3) && H.length > 1) return; const at = (h, v) => [h.x + h.rx * v, h.y + h.cr * v, h.z + h.rz * v]; const rim = [];
  for (let i = 0; i < H.length; i++) {
    const a = H[i], b = H[(i + 1) % H.length], pA = at(a, a.hw), pB = at(b, -b.hw), tA = a.sR[0] + a.sR[1], tB = b.sL[0] + b.sL[1], wA = tA ? tA + CW : .35, wB = tB ? tB + CW : .35, oA = at(a, a.hw + wA), oB = at(b, -b.hw - wB), N = lod ? 3 : 8, inn = [], ou = []; let self = H.length === 1;
    const curve = (p, q) => {
      if (self) { const c = [a.x, a.z], r = Math.hypot(p[0] - c[0], p[2] - c[1]); return u => { const t = u * Math.PI, cx = Math.cos(t), sx = Math.sin(t); return [c[0] + a.rx * r * cx - a.ux * r * sx, c[1] + a.rz * r * cx - a.uz * r * sx]; }; }
      const d = a.ux * b.uz - a.uz * b.ux, ex = q[0] - p[0], ez = q[2] - p[2]; let m = [(p[0] + q[0]) / 2, (p[2] + q[2]) / 2]; if (Math.abs(d) > .12) { const s = (ex * b.uz - ez * b.ux) / d, v = (ex * a.uz - ez * a.ux) / d; if (s < .5 && s > -40 && v < .5 && v > -40) m = [p[0] + a.ux * s, p[2] + a.uz * s]; }
      return u => { const w = 1 - u; return [p[0] * w * w + 2 * m[0] * u * w + q[0] * u * u, p[2] * w * w + 2 * m[1] * u * w + q[2] * u * u]; };
    }, f1 = curve(pA, pB), f2 = curve(oA, oB), eA = pA[1] - pl(pA[0], pA[2]), eB = pB[1] - pl(pB[0], pB[2]); const [aA, aB] = [oA[1] - pl(oA[0], oA[2]), oB[1] - pl(oB[0], oB[2])];
    for (let j = 0; j <= N; j++) { const u = j / N, p = j === 0 ? [pA[0], pA[2]] : j === N ? [pB[0], pB[2]] : f1(u), q = j === 0 ? [oA[0], oA[2]] : j === N ? [oB[0], oB[2]] : f2(u); inn.push([p[0], pl(...p) + lerp(eA, eB, u), p[1]]); ou.push([q[0], pl(...q) + lerp(aA, aB, u), q[1]]); }
    rim.push(at(a, -a.hw), [a.x, a.y, a.z], pA, ...inn.slice(1, -1), ...(i === H.length - 1 ? [] : [])); if (!self) rim.push(pB);
    if (a.lift && b.lift) continue; const up = [0, 1, 0], both = tA && tB, any = tA || tB;
    if (any && !(a.k <= 1 && b.k <= 1)) for (let j = 0; j < N; j++) {
      const ramp = u => lod || !both || self ? 0 : u > .1 && u < .4 || u > .6 && u < .9 ? 1 : 0, d0 = ramp(j / N), d1 = ramp((j + 1) / N), c0 = CURB - .125 * d0, c1 = CURB - .125 * d1, oy0 = CURB + lerp(tA, tB, j / N) * .012, oy1 = CURB + lerp(tA, tB, (j + 1) / N) * .012, p = inn[j], q = inn[j + 1], P = ou[j], Q = ou[j + 1], add = (v, h) => [v[0], v[1] + h, v[2]]; let nx = -(q[2] - p[2]), nz = q[0] - p[0]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      if (!lod) quad(O, add(p, -.03), add(p, c0), add(q, c1), add(q, -.03), true, [nx, 0, nz], CON, 2, j, j + 1, -.1, .1, -1); const s = Math.max(1, (wA + wB) / 2), v0 = O.gv(...add(p, c0), ...up, CON, d0 ? 4 : 1, 128, d0 * 255, 0, j * .8, 0), v1 = O.gv(...add(P, oy0), ...up, CON, d0 ? 4 : 1, 128, 0, 0, j * .8, s), v2 = O.gv(...add(Q, oy1), ...up, CON, d0 ? 4 : 1, 128, 0, 0, (j + 1) * .8, s), v3 = O.gv(...add(q, c1), ...up, CON, d0 ? 4 : 1, 128, d1 * 255, 0, (j + 1) * .8, 0); O.gq(v0, v3, v2, v1, 1);
    }
    if (!lod && !a.lift && !b.lift) for (let j = 0; j < N; j++) { const y = any ? CURB : 0, p = ou[j], q = ou[j + 1], ip = inn[j], iq = inn[j + 1], fr = (o, i2) => { let x = o[0] - i2[0], z = o[2] - i2[2]; const l = Math.hypot(x, z) || 1; return { rx: x / l, rz: z / l }; }; if (Math.hypot(p[0] - q[0], p[2] - q[2]) < .05) continue; verge(C, O, [p[0], p[1] + y, p[2]], [q[0], q[1] + y, q[2]], fr(p, ip), fr(q, iq), 1, 0, 2.2); }
  }
  const nn = X3([x0, y0, z0], [x0 + 1, pl(x0 + 1, z0), z0], [x0, pl(x0, z0 + 1), z0 + 1]), c = O.rv(x0, y0, z0, ...nn, 0, 50, JCFG), v = rim.map(p => O.rv(...p, ...nn, 0, 50, JCFG)); for (let i = 0; i < v.length; i++) O.rt(c, v[(i + 1) % v.length], v[i]);
  if (R.ncr[n]) { const r = R.ncr[n] / 10 - .2, M = 16; const ce = O.gv(x0, y0 + .32, z0, 0, 1, 0, PLANT, 0, 128, 0, 0, 0, 0); let pr = null; for (let i = 0; i <= M; i++) { const t = i / M * Math.PI * 2, cx = Math.cos(t), sz = Math.sin(t), p = (q, h) => { const x = x0 + cx * q, z = z0 + sz * q; return [x, pl(x, z) + h, z]; }, V = [O.gv(...p(r, -.05), cx, 0, sz, CON, 2, 128, 0, 0, i, -.1), O.gv(...p(r, CURB), cx, 0, sz, CON, 2, 128, 0, 0, i, .1), O.gv(...p(r, CURB), 0, 1, 0, CON, 2, 128, 0, 0, i, 0), O.gv(...p(r - .3, CURB), 0, 1, 0, CON, 2, 128, 0, 0, i, .3), O.gv(...p(r - .3, CURB), 0, 1, 0, PLANT, 0, 128, 0, 0, cx * r, sz * r)]; if (pr) { O.gq(pr[0], pr[1], V[1], V[0]); O.gq(pr[2], pr[3], V[3], V[2], 1); O.gt(pr[4], ce, V[4], 2); } pr = V; } if (!lod) { for (let i = 0; i < 7; i++) { const t = i * .9, q = r * .55 * hash(n, i); O.add(IT.shrub, x0 + Math.cos(t) * q, y0 + .2, z0 + Math.sin(t) * q, t, .6 + hash(i, n) * .4, .6, Math.floor(hash(n, i, 3) * 3)); } O.circle(x0, z0, .3, y0, y0 + 4); } O.add(IT.tree, x0, y0 + .2, z0, 0, 2.2, 5.5, 2, hash(n)); }
  if (!lod) signs(C, O, n, H, at, fonts);
}
// signals, stop signs, street-name blades
function signs(C, O, n, H, at, fonts) {
  const R = C.R, sig = R.nsig[n]; for (const h of H) {
    const e = h.e, end = h.h & 1, inc = !(R.f[e] & F.one) || end, y = h.y, m = Math.max(.7, Math.min(h.sL[0] + h.sL[1], .9)); if (h.k <= 1 && !sig) continue; const stop = R.f[e] & (end ? F.stopb : F.stopa), yaw = Math.atan2(h.ux, h.uz);
    // drivers come in along -u, their right-hand kerb is the outward-left side
    let p = at(h, -h.hw - m); if (sig && inc) { let f = null, fd = -.75; for (const o of H) if (o !== h) { const d = o.ux * h.ux + o.uz * h.uz; if (d < fd) { fd = d; f = o; } } if (f) p = at(f, f.hw + Math.max(.7, Math.min(f.sR[0] + f.sR[1], .9))); O.add(IT.signal, p[0], p[1] + CURB, p[2], yaw, h.hw, 1, h.h, n); O.circle(p[0], p[2], .16, y - 1, y + 6); } else if (stop && inc) { const q = [p[0] + h.ux * 1.2, p[1] + CURB, p[2] + h.uz * 1.2]; O.add(IT.stop, ...q, yaw, 1, 1, 0); O.circle(q[0], q[2], .05, y - 1, y + 3); }
  }
  // two blades on one post at the first corner with kerbs on both sides
  const named = H.filter(h => R.name[h.e] && C.names[R.name[h.e]]); let a = null, b = null; for (let i = 0; i < H.length; i++) { const p = H[i], q = H[(i + 1) % H.length]; if (named.includes(p) && named.includes(q) && R.name[p.e] !== R.name[q.e] && p.sR[0] + p.sR[1] && q.sL[0] + q.sL[1]) { a = p; b = q; break; } } if (!a || H.length < 3) return;
  const p = at(a, a.hw + .8), q = at(b, -b.hw - .8), x = lerp(p[0], q[0], .5), z = lerp(p[2], q[2], .5), y = lerp(p[1], q[1], .5) + CURB, G = [0, 88, 62], hh = sig ? 5 : 2.7; O.box(x, y, z, [1, 0], [0, 1], .06, hh + .55, .06, { layer: L.metal, tint: [120, 122, 120] }); O.circle(x, z, .06, y - 1, y + 3);
  [a, b].forEach((h, i) => { const s = abb(C.names[R.name[h.e]]), blk = R.blk[h.e], num = blk ? ' ' + blk : '', hgt = .2, w = width(fonts, s, hgt) + width(fonts, num, hgt * .62) + .14, yy = y + hh + i * .27, t = [h.ux, h.uz], o = [-h.uz, h.ux]; O.box(x + t[0] * w / 2, yy, z + t[1] * w / 2, t, o, w, .24, .02, { layer: L.metal, tint: G, mode: 6, trim: G }); for (const k of [1, -1]) { const tt = [t[0] * k, t[1] * k], sx = x + (k > 0 ? t[0] * .07 : t[0] * (w - .07)) - tt[1] * .012, sz = z + (k > 0 ? t[1] * .07 : t[1] * (w - .07)) + tt[0] * .012, d = O.text(fonts, s, [sx, yy + .065, sz], tt, hgt, [255, 255, 255], G, 0, 1); O.text(fonts, num, [sx + tt[0] * d, yy + .1, sz + tt[1] * d], tt, hgt * .62, [255, 255, 255], G, 0, 1); } });
}
export const width = (M, s, h, f = 1) => { let x = 0; for (const c of s) x += (M[f][c]?.[4] ?? .5) * h; return x; };
const AB = { Avenue: 'Ave', Street: 'St', Northwest: 'NW', Northeast: 'NE', Southwest: 'SW', Southeast: 'SE', North: 'N', South: 'S', East: 'E', West: 'W', Boulevard: 'Blvd', Place: 'Pl', Drive: 'Dr', Court: 'Ct', Lane: 'Ln', Road: 'Rd', Terrace: 'Ter', Parkway: 'Pkwy' }, abb = n => n.split(' ').map(w => AB[w] ?? w).join(' ');
// ---------------------------------------------------------------- vegetation
function plants(C, O, t, lod) {
  const T = C.trees, { ox, oz } = O; for (let i = T.t[t]; i < T.t[t + 1]; i++) { const x = ox + T.x[i] / 20, z = oz + T.z[i] / 20, k = T.k[i] & 15, h = T.h[i] / 4, r = T.r[i] / 10; let bad = false; for (const e of C.near(x, z)) { const p = C.project(e, x, z); if (C.R.f[e] & F.tu) continue; if (p.d < C.hw[e] + .35 && !(C.R.f[e] & F.br && C.h0(x, z) + h < p.y - 1)) { bad = true; break; } } if (bad || h < 1.5 || inside(C, t, x, z)) continue; let y = C.hAt(x, z); const ne = T.k[i] >> 4 ? .28 : 0; O.add(IT.tree, x, y + ne - .05, z, hash(i) * 6.28, r, h, k, hash(i, 7)); if (h > 3) O.circle(x, z, clamp(h * .013 + .07, .1, .5), y - 1, y + h); }
  if (lod) return; const S = rng(t + 9); for (let i = 0; i < 9000; i++) { const x = ox + S() * TS, z = oz + S() * TS, c = C.clsAt(x, z), p = [.55, .55, .8, 0, .1, .22, 0, 0, 0, .3, 0, 0, .3][c]; if (S() > p) continue; let bad = false, near = 99; for (const e of C.near(x, z)) { const q = C.project(e, x, z), m = C.R.a[e] < 0 ? C.hw[e] + .3 : C.corridorSide(e, q.u); if (q.d < m) { bad = true; break; } near = Math.min(near, q.d - m); } if (bad || inside(C, t, x, z)) continue; if (c === 2) { O.add(S() < .6 ? IT.fern : IT.shrub, x, C.hAt(x, z), z, S() * 6.28, S.range(.6, 1.3), S.range(.6, 1.1), S.int(0, 2)); continue; } if (near < 40) O.add(IT.tuft, x, C.hAt(x, z), z, S() * 6.28, S.range(.6, 1.2), S.range(.5, 1.1) * (c === 0 ? .8 : .6), 0, S()); }
}
export function inside(C, t, x, z) { const B = C.B; for (let i = B.t[t]; i < B.t[t + 1]; i++) { const bx = (t % TX) * TS - HX + B.x[i] / 100, bz = (t / TX | 0) * TS - HZ + B.z[i] / 100; if (Math.abs(bx - x) > 60 || Math.abs(bz - z) > 60) continue; if (B.nr[i]) { const th = B.th[i] / 10000, c = Math.cos(th), s = Math.sin(th); for (let j = C.rs[i]; j < C.rs[i + 1]; j++) { const dx = x - bx - B.r[j * 4] / 100, dz = z - bz - B.r[j * 4 + 1] / 100; if (Math.abs(dx * c + dz * s) < B.r[j * 4 + 2] / 200 + .3 && Math.abs(-dx * s + dz * c) < B.r[j * 4 + 3] / 200 + .3) return true; } } else { let q = false; const a = C.pp[i], b = C.pp[i + 1]; for (let m = a, n = b - 1; m < b; n = m++) { const x1 = bx + B.p[m * 2] / 100, z1 = bz + B.p[m * 2 + 1] / 100, x2 = bx + B.p[n * 2] / 100, z2 = bz + B.p[n * 2 + 1] / 100; if (z1 > z !== z2 > z && x < (x2 - x1) * (z - z1) / (z2 - z1) + x1) q = !q; } if (q) return true; } } return false; }
// ---------------------------------------------------------------- kerbside clutter
function furniture(C, O, E, I) {
  const R = C.R; for (const e of E) {
    if (R.a[e] < 0 || R.f[e] & (F.tu | F.br)) continue; const k = R.k[e], l = C.lanes(e), len = C.len[e], s0 = C.trim(e, 0), s1 = len - C.trim(e, 1), hw = C.hw[e], cls = R.cls[e], cuts = C.cutsOf.get(e) ?? [], dt = cls === 11; if (k <= 1) { if (k === 0) lamps(C, O, e, I, 45, hw + 1.2, 11, 1); continue; }
    const at = (s, u) => { const f = frame(C, e, s); return [f.x + f.rx * u, f.y + f.cr * u, f.z + f.rz * u, f]; }, clear = (r, s, m) => !cuts.some(c => c[0] == r && Math.abs(c[1] - s) < c[2] + m), S = rng(e + 11);
    lamps(C, O, e, I, k < 6 ? 34 : 52, hw + .55, k < 6 ? 9 : 7.6, dt ? 2 : 0);
    // parked cars
    const den = [0, 0, .15, .3, .5, .6, .68][k] * (cls === 5 ? .7 : 1); for (const r of [0, 1]) if (l.pk & (r ? 2 : 1)) for (let s = s0 + 9; s < s1 - 8.5; s += 6.1) { const q = s + S() * .7; if (S() > den || !clear(r, q, 3)) continue; const [x, y, z, f] = at(q, (r ? 1 : -1) * (hw - 1.06)); if (!I(x, z)) continue; const yaw = Math.atan2(-f.tx, -f.tz) + (r || l.one ? 0 : Math.PI) + (S() - .5) * .03; O.add(IT.car, x, y, z, yaw, 0, Math.atan((frameG(C, e, q)) * (r || l.one ? 1 : -1)), S.int(0, 9), S.int(0, 15)); }
    // utility poles with wires run along one side of most streets outside downtown
    if (!dt && k >= 3 && hash(R.name[e], 5) < .8) { const r = hash(R.name[e], 9) < .5, sd = r ? 1 : -1, tot = R[r ? 'swR' : 'swL'][e] + R[r ? 'plR' : 'plL'][e], u = sd * (hw + (tot ? .75 : 1.3)); const n = Math.max(1, Math.round((s1 - s0) / 38)); let pr = null; for (let i = 0; i <= n; i++) { const s = clamp(s0 + 3 + (s1 - s0 - 6) * i / n, s0 + .5, s1 - .5), [x, y, z, f] = at(s, u), c = { x, y, z, rx: f.rx, rz: f.rz }; if (I(x, z)) { O.add(IT.pole, x, y, z, Math.atan2(f.tx, f.tz), 1, 1, hash(e, i) < .3 ? 1 : 0); O.circle(x, z, .19, y - 1, y + 11); } if (pr && I((pr.x + x) / 2, (pr.z + z) / 2)) for (const [a, h] of [[-.95, 10.55], [0, 10.75], [.95, 10.55], [.2, 7.6], [.2, 7.2]]) O.wire.a.length, wire(O, pr, c, a, h, a === .2 ? .5 : .9); pr = c; } }
    if (k < 7) { const n = Math.floor((s1 - s0) / 90); for (let i = 0; i < Math.max(n, hash(e) < .4 ? 1 : 0); i++) { const r = S() < .5 ? 1 : 0, s = lerp(s0 + 4, s1 - 4, (i + S()) / Math.max(1, n)); if (R[r ? 'swR' : 'swL'][e] && clear(r, s, 1)) { const [x, y, z] = at(s, (r ? 1 : -1) * (hw + .6)); if (I(x, z)) { O.add(IT.hydrant, x, y + CURB, z, S() * 6, 1, 1); O.circle(x, z, .2, y, y + 1); } } } }
    if ((dt || cls === 4 || cls === 12) && k < 6) for (let s = s0 + 8; s < s1 - 6; s += S.range(14, 34)) { const r = S() < .5 ? 1 : 0; if (!R[r ? 'swR' : 'swL'][e] || !clear(r, s, 1)) continue; const [x, y, z, f] = at(s, (r ? 1 : -1) * (hw + .75)); if (!I(x, z)) continue; const q = S(), yaw = Math.atan2(f.rx, f.rz) * 1 + (r ? 0 : Math.PI), ty = q < .28 ? IT.bin : q < .5 ? IT.bench : q < .62 ? IT.utility : q < .7 ? IT.usps : q < .85 ? IT.plant : -1; if (ty >= 0) { O.add(ty, x, y + CURB, z, yaw, 1, 1, S.int(0, 2)); O.circle(x, z, .32, y, y + 1.2); } }
  }
  const X = C.extras; if (X) for (let i = 0; i < X.bus.length; i += 2) { const x = X.bus[i], z = X.bus[i + 1]; if (!I(x, z)) continue; const q = C.snap(x, z, { any: true }); if (!q || q.d > 30) continue; const f = frame(C, q.e, clamp(q.s, C.trim(q.e, 0) + 3, C.len[q.e] - C.trim(q.e, 1) - 3)), sd = C.project(q.e, x, z).u > 0 ? 1 : -1, [pl, sw] = C.sideW(q.e, sd > 0); if (!(pl + sw)) continue; const u = sd * (C.hw[q.e] + .7); O.add(IT.bus, f.x + f.rx * u, f.y + CURB, f.z + f.rz * u, Math.atan2(-f.rx * sd, -f.rz * sd), 1, 1, pl + sw > 3.4 && hash(i) < .45 ? 1 : 0); }
}
const frameG = (C, e, s) => C.at(e, s).g;
function wire(O, a, b, off, h, sag) { const N = 6; let p = null; for (let i = 0; i <= N; i++) { const t = i / N, s = 4 * t * (1 - t) * sag, q = [lerp(a.x + a.rx * off, b.x + b.rx * off, t) - O.ox, lerp(a.y, b.y, t) + h - s, lerp(a.z + a.rz * off, b.z + b.rz * off, t) - O.oz]; if (p) { O.wire.p3(...p); O.wire.p3(...q); } p = q; } }
function lamps(C, O, e, I, gap, u, h, kind) { const s0 = C.trim(e, 0) + 4, s1 = C.len[e] - C.trim(e, 1) - 4; if (s1 - s0 < 12) return; const n = Math.max(1, Math.round((s1 - s0) / gap)), cuts = C.cutsOf.get(e) ?? []; for (let i = 0; i < n; i++) { const r = (i + e) & 1, s = s0 + (s1 - s0) * (i + .5) / n; if (cuts.some(c => c[0] == r && Math.abs(c[1] - s) < c[2] + .6)) continue; const f = frame(C, e, s), sd = r ? 1 : -1, x = f.x + f.rx * u * sd, z = f.z + f.rz * u * sd; if (!I(x, z)) continue; O.add(IT.lamp, x, f.y + f.cr * u * sd + .1, z, Math.atan2(-f.rx * sd, -f.rz * sd), h, 1, kind); O.circle(x, z, .12, f.y - 1, f.y + 8); } }
