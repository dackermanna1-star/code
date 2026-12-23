// The level: square cells with walls on their edges, plus free boxes (pillars, headers, steps).
// It owns every spatial question the game asks of the architecture: rays, sight, collision, wall
// holes, navigation. Rendering, physics and lighting are built from it, never the other way round.
import { rng, rayBox, clamp } from '../core/math.js';
import { Deco } from './kit.js';

export const T = 0.2;            // wall thickness = one voxel
export const HOLE = 0.025;       // hole mask texel (m)
export const OPEN = 0, WALL = 1, DOOR = 2, LOW = 3, RACK = 4, ARCH = 5, WINDOW = 6;
let _n = [0, 0, 0];
const c4 = (L, i, j) => i < 0 || j < 0 || i >= L.nx || j >= L.nz || L.pit[j * L.nx + i] > SHOAL;
export const SHOAL = 0.36; // water up to here is waded through, deeper cells are pools

export class WallSeg {
  constructor(level, alongX, i, j, x0, z0, x1, z1, y0, y1) {
    this.level = level; this.alongX = alongX; this.i = i; this.j = j;
    this.x0 = x0; this.z0 = z0; this.x1 = x1; this.z1 = z1; this.y0 = y0; this.y1 = y1;
    this.len = alongX ? x1 - x0 : z1 - z0;
    this.layer = -1; this.mask = null; this.damage = null; this.open = null; this.rnd = Math.random(); this.box = null; this.breach = false;
    this.mw = Math.ceil(this.len / HOLE); this.mh = Math.ceil((y1 - y0) / HOLE);
  }
  // wall-local coordinates of a world point: u along the wall, v up
  u(x, z) { return this.alongX ? x - this.x0 : z - this.z0; }
  holeAt(x, y, z) {
    if (!this.mask) return false;
    const a = (this.u(x, z) / HOLE) | 0, b = ((y - this.y0) / HOLE) | 0;
    return a >= 0 && b >= 0 && a < this.mw && b < this.mh && this.mask[b * this.mw + a] > 127;
  }
}

export class Level {
  constructor(theme, seed) {
    this.theme = theme; this.seed = seed; this.R = rng(seed);
    this.cs = theme.cell; this.nx = theme.nx; this.nz = theme.nz; this.H = theme.height;
    this.W = this.nx * this.cs; this.D = this.nz * this.cs;
    this.ev = new Uint8Array((this.nx + 1) * this.nz); this.eh = new Uint8Array(this.nx * (this.nz + 1));
    this.zone = new Uint8Array(this.nx * this.nz);     // room id per cell (generator's use, light mood, audio)
    this.solid = new Uint8Array(this.nx * this.nz);    // cells that are not walkable at all
    this.rooms = [];
    this.boxes = [];      // {b, kind, mat, seg}: static architecture
    this.segs = [];       // destructible wall segments
    this.fixtures = [];   // lamps
    this.props = [];      // {type, x, y, z, yaw, ...}
    this.decor = [];      // purely visual pieces {type, ...}
    this.trim = [];       // boxes nobody bumps into: {b, mat} or {p, h, yaw, mat}
    this.deco = new Deco(); // pipes, arches, mouldings
    this.glow = [];       // bulbs and shades: {lamp, k, make(geo)}
    this.doors = [];      // hinged leaves, see doors.js
    this.panes = [];      // glass, see glass.js
    this.signs = [];      // plates and stencils, see signs.js
    this.sounds = [];     // things that make a noise of their own: {kind, x, y, z, g, prop}
    this.floorMat = new Uint8Array(this.nx * this.nz); // 0 the theme's floor, k = theme.floors[k - 1]
    this.pit = null;      // metres below the floor per cell (pools)
    this.wet = null; this.sea = -0.1; // cells with standing water, and the height of its surface
    this.spec = new Map(); // what stands in a DOOR, ARCH or WINDOW edge
    this.spawns = []; this.start = { x: this.W / 2, z: this.D / 2, yaw: 0 };
    this.version = 0;     // bumped when walls open
  }
  vi(i, j) { return i * this.nz + j; }        // wall at x = i*cs beside cell row j (runs along z)
  hi(i, j) { return i * (this.nz + 1) + j; }  // wall at z = j*cs above cell column i (runs along x)
  ci(i, j) { return j * this.nx + i; }
  cellOf(x, z) { const i = Math.floor(x / this.cs), j = Math.floor(z / this.cs); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i; }
  cx(i) { return (i + 0.5) * this.cs; }
  depth(x, z) { if (!this.pit) return 0; const c = this.cellOf(x, z); return c < 0 ? 0 : this.pit[c]; }
  dig(i, j, d) { if (!this.pit) this.pit = new Float32Array(this.nx * this.nz); this.pit[this.ci(i, j)] = d; if (d > SHOAL) this.solid[this.ci(i, j)] = 1; }
  flood(i, j, d) { this.dig(i, j, d); if (!this.wet) this.wet = new Uint8Array(this.nx * this.nz); this.wet[this.ci(i, j)] = 1; }
  // rectangles covering every cell for which fn(i, j) holds: [i0, j0, i1, j1] (ends exclusive)
  rects(fn) { const { nx, nz } = this, d = new Uint8Array(nx * nz), o = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (d[j * nx + i] || !fn(i, j)) continue; let a = i + 1, b = j + 1; while (a < nx && !d[j * nx + a] && fn(a, j)) a++; grow: while (b < nz) { for (let k = i; k < a; k++) if (d[b * nx + k] || !fn(k, b)) break grow; b++; } for (let q = j; q < b; q++) d.fill(1, q * nx + i, q * nx + a); o.push([i, j, a, b]); } return o; }
  inside(x, z, m = 0) { return x > m && z > m && x < this.W - m && z < this.D - m; }
  border() {
    for (let j = 0; j < this.nz; j++) this.ev[this.vi(0, j)] = this.ev[this.vi(this.nx, j)] = WALL;
    for (let i = 0; i < this.nx; i++) this.eh[this.hi(i, 0)] = this.eh[this.hi(i, this.nz)] = WALL;
  }
  // step between neighbouring cells allowed by the edges alone
  passes(e) { return e === OPEN || e === DOOR || e === ARCH; }
  link(c, dir) { // 0 +x 1 -x 2 +z 3 -z
    const i = c % this.nx, j = (c / this.nx) | 0;
    if (dir === 0) return i < this.nx - 1 && this.passes(this.ev[this.vi(i + 1, j)]) ? c + 1 : -1;
    if (dir === 1) return i > 0 && this.passes(this.ev[this.vi(i, j)]) ? c - 1 : -1;
    if (dir === 2) return j < this.nz - 1 && this.passes(this.eh[this.hi(i, j + 1)]) ? c + this.nx : -1;
    return j > 0 && this.passes(this.eh[this.hi(i, j)]) ? c - this.nx : -1;
  }
  // flood fill over open edges; returns component id per cell and the sizes
  components() {
    const n = this.nx * this.nz, id = new Int32Array(n).fill(-1), size = []; const st = new Int32Array(n);
    for (let s = 0; s < n; s++) {
      if (id[s] >= 0 || this.solid[s]) continue;
      let top = 0, k = size.length, c = 0; st[top++] = s; id[s] = k;
      while (top) { const q = st[--top]; c++; for (let d = 0; d < 4; d++) { const o = this.link(q, d); if (o >= 0 && id[o] < 0 && !this.solid[o]) { id[o] = k; st[top++] = o; } } }
      size.push(c);
    }
    return { id, size };
  }
  // knock openings until every walkable cell can be reached
  connect(type = OPEN) {
    for (let guard = 0; guard < 400; guard++) {
      const { id, size } = this.components(); if (size.length <= 1) return;
      const cand = [];
      for (let i = 1; i < this.nx; i++) for (let j = 0; j < this.nz; j++) { const e = this.vi(i, j), a = this.ci(i - 1, j), b = this.ci(i, j); if (!this.passes(this.ev[e]) && id[a] >= 0 && id[b] >= 0 && id[a] !== id[b]) cand.push([1, i, j, a, b]); }
      for (let i = 0; i < this.nx; i++) for (let j = 1; j < this.nz; j++) { const e = this.hi(i, j), a = this.ci(i, j - 1), b = this.ci(i, j); if (!this.passes(this.eh[e]) && id[a] >= 0 && id[b] >= 0 && id[a] !== id[b]) cand.push([0, i, j, a, b]); }
      if (!cand.length) return;
      const [v, i, j] = this.R.pick(cand); // open it two cells wide where the run allows, for a natural gap
      if (v) { this.ev[this.vi(i, j)] = type; if (j + 1 < this.nz && this.ev[this.vi(i, j + 1)] === WALL && !this.solid[this.ci(i, j + 1)] && !this.solid[this.ci(i - 1, j + 1)]) this.ev[this.vi(i, j + 1)] = type; }
      else { this.eh[this.hi(i, j)] = type; if (i + 1 < this.nx && this.eh[this.hi(i + 1, j)] === WALL && !this.solid[this.ci(i + 1, j)] && !this.solid[this.ci(i + 1, j - 1)]) this.eh[this.hi(i + 1, j)] = type; }
    }
  }
  box(x0, y0, z0, x1, y1, z1, kind, mat, extra) { const o = { b: [x0, y0, z0, x1, y1, z1], kind, mat, seg: null, dead: false, ...extra }; this.boxes.push(o); return o; }

  // turn the edges into wall segments, headers and low walls; ends reach into corners
  buildWalls({ door = 2.15, low = 1.05, mat = 'wall', rock = false } = {}) { // rock: what lies in closed cells cannot be broken into
    const { nx, nz, cs, H } = this, h = T / 2, full = (e) => e === WALL, shut = (i, j) => rock && this.solid[this.ci(i, j)] > 0;
    const add = (alongX, i, j, e) => {
      const at = alongX ? (k) => (k < 0 || k >= nx ? 0 : this.eh[this.hi(k, j)]) : (k) => (k < 0 || k >= nz ? 0 : this.ev[this.vi(i, k)]);
      const k = alongX ? i : j; const e0 = at(k - 1), e1 = at(k + 1);
      // extend by half a thickness where the run ends or turns, so corners close
      const p0 = k * cs - (full(e0) ? 0 : h), p1 = (k + 1) * cs + (full(e1) ? 0 : h);
      const line = alongX ? j * cs : i * cs;
      const mk = (a, b, y0, y1, kind) => {
        const x0 = alongX ? a : line - h, x1 = alongX ? b : line + h, z0 = alongX ? line - h : a, z1 = alongX ? line + h : b;
        const outer = alongX ? j === 0 || j === nz || shut(i, j - 1) || shut(i, j) : i === 0 || i === nx || shut(i - 1, j) || shut(i, j);
        const seg = new WallSeg(this, alongX, i, j, x0, z0, x1, z1, y0, y1); seg.kind = kind; seg.outer = outer; seg.breakable = this.theme.breakable !== false && !outer;
        const bx = this.box(x0, y0, z0, x1, y1, z1, kind, mat, { seg }); seg.box = bx; seg.idx = this.segs.length; this.segs.push(seg);
      };
      if (e === WALL) mk(p0, p1, 0, H, 'wall');
      else if ((e === DOOR || e === ARCH || e === WINDOW) && this.spec.has((alongX ? 'h' : 'v') + i + ',' + j)) this.opening(this.spec.get((alongX ? 'h' : 'v') + i + ',' + j), alongX, i, j, line, k * cs + (full(e0) ? h : -h), (k + 1) * cs - (full(e1) ? h : -h), mk, mat);
      else if (e === DOOR) mk(k * cs - (e0 === DOOR || full(e0) ? 0 : h), (k + 1) * cs + (e1 === DOOR || full(e1) ? 0 : h), door, H, 'lintel');
      else if (e === LOW) mk(p0, p1, 0, low, 'low');
    };
    for (let i = 0; i <= nx; i++) for (let j = 0; j < nz; j++) { const e = this.ev[this.vi(i, j)]; if (e) add(false, i, j, e); }
    for (let i = 0; i < nx; i++) for (let j = 0; j <= nz; j++) { const e = this.eh[this.hi(i, j)]; if (e) add(true, i, j, e); }
  }

  // o: {w, h, leaf, sill, glass, arch: {spring, top}, frame: material}. p0..p1 is what the walls on both sides leave open
  opening(o, alongX, i, j, line, p0, p1, mk, mat) {
    const k = alongX ? i : j, c = (k + (o.span || 1) / 2) * this.cs, w = o.w || 1, h = T / 2, a = c - w / 2, b = c + w / 2, H = this.H, top = o.h || 2.1, box = (u0, u1, y0, y1, kind, m, x) => this.box(alongX ? u0 : line - h, y0, alongX ? line - h : u0, alongX ? u1 : line + h, y1, alongX ? line + h : u1, kind, m, x), tr = (u0, u1, y0, y1, d, m = o.frame) => this.trim.push({ mat: m, b: alongX ? [u0, y0, line - d, u1, y1, line + d] : [line - d, y0, u0, line + d, y1, u1] });
    if (o.span > 1) { if (o.done) return; o.done = true; p1 = p0 < k * this.cs ? (k + o.span) * this.cs + h : (k + o.span) * this.cs - h; }
    if (o.arch) { // stepped colliders hide behind the smooth shape
      const { spring, top: t } = o.arch, r = w / 2, n = 6; if (a - p0 > 0.01) box(p0, a, 0, H, 'pillar', null, { col: o.col }); if (p1 - b > 0.01) box(b, p1, 0, H, 'pillar', null, { col: o.col }); for (let q = 0; q < n; q++) { const u0 = -r + (q * w) / n, u1 = u0 + w / n, m = Math.min(Math.abs(u0), Math.abs(u1)), y = spring + (t - spring) * Math.sqrt(Math.max(0, 1 - (m / r) ** 2)); box(c + u0, c + u1, y, H, 'lintel', null, { col: o.col }); } this.deco.at(o.mat || mat, alongX ? c : line, alongX ? line : c).arch(alongX, line, p0, p1, a, b, spring, t, H, h, 14);
      if (o.frame) for (const s of [-1, 1]) { const q = [], v = line + s * (h + 0.008), P = (u, y) => (alongX ? [u, y, v] : [v, y, u]), R = r + 0.045; q.push(P(c - R, 0)); for (let m = 0; m <= 18; m++) { const w2 = Math.PI - (m / 18) * Math.PI; q.push(P(c + Math.cos(w2) * R, spring + Math.sin(w2) * (t - spring + 0.045))); } q.push(P(c + R, 0)); this.deco.at(o.frame, alongX ? c : line, alongX ? line : c).tube(q, 0.05, 8, false); } return; }
    if (a - p0 > 0.004) box(p0, a, 0, H, 'pillar', mat); if (p1 - b > 0.004) box(b, p1, 0, H, 'pillar', mat); if (H - top > 0.01) mk(a, b, top, H, 'lintel');
    if (o.sill) mk(a, b, 0, o.sill, 'low');
    if (o.frame) { const f = 0.055, d = h + 0.014, q = 0.022, y0 = o.sill || 0; tr(a - f, a + q, y0, top + f, d); tr(b - q, b + f, y0, top + f, d); tr(a + q, b - q, top - q, top + f, d); if (o.sill) tr(a - f - 0.02, b + f + 0.02, y0 - 0.035, y0 + 0.012, d + 0.03); if (o.bars) for (let q2 = 1; q2 < o.bars; q2++) { const u = a + (w * q2) / o.bars; tr(u - 0.02, u + 0.02, y0, top, 0.03); } }
    if (o.leaf) for (const [u0, u1, hg] of o.leaf.double ? [[a, c + 0.012, 1], [c - 0.012, b, -1]] : [[a, b, o.leaf.hinge || 1]]) this.doors.push({ ...o.leaf, hinge: hg, open: o.leaf.double && o.leaf.open ? o.leaf.open * hg : o.leaf.open, box: box(u0 + 0.01, u1 - 0.01, 0, top, 'door', null, { door: true, surf: 'wood', col: o.leaf.col, dead: !!o.leaf.open, ...(alongX ? { b: [u0 + 0.01, 0, line - 0.021, u1 - 0.01, top, line + 0.021] } : { b: [line - 0.021, 0, u0 + 0.01, line + 0.021, top, u1 - 0.01] }) }), x: alongX ? (u0 + u1) / 2 : line, z: alongX ? line : (u0 + u1) / 2, alongX, w: u1 - u0 - 0.05, h: top - 0.03, y: 0.008 });
    if (o.glass) { const n = o.bars || 1; for (let q = 0; q < n; q++) { const u0 = a + (w * q) / n + 0.02, u1 = a + (w * (q + 1)) / n - 0.02, g = 0.005; this.panes.push({ b: alongX ? [u0, (o.sill || 0) + 0.01, line - g, u1, top - 0.02, line + g] : [line - g, (o.sill || 0) + 0.01, u0, line + g, top - 0.02, u1], alongX, ...o.glass }); } }
  }

  // buckets of boxes per cell; call once after generation and whenever boxes are added
  index() {
    const n = this.nx * this.nz; this.bucket = Array.from({ length: n }, () => []);
    this.boxes.forEach((o, k) => this._put(o, k)); this.stamp = new Uint32Array(this.boxes.length + 4096); this.mark = 1;
  }
  _put(o, k) {
    const [x0, , z0, x1, , z1] = o.b, m = 0.02;
    for (let i = Math.max(0, Math.floor((x0 - m) / this.cs)); i <= Math.min(this.nx - 1, Math.floor((x1 + m) / this.cs)); i++)
      for (let j = Math.max(0, Math.floor((z0 - m) / this.cs)); j <= Math.min(this.nz - 1, Math.floor((z1 + m) / this.cs)); j++) this.bucket[this.ci(i, j)].push(k);
  }
  addBox(o) { const k = this.boxes.length; this.boxes.push(o); this._put(o, k); return o; }

  // visits the cells along a horizontal ray; fn(cell, tExit) returns true to stop
  march(ox, oz, dx, dz, max, fn) {
    const cs = this.cs; let i = Math.floor(ox / cs), j = Math.floor(oz / cs); const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const ix = Math.abs(dx) > 1e-9 ? 1 / dx : 1e18, iz = Math.abs(dz) > 1e-9 ? 1 / dz : 1e18;
    let tx = dx === 0 || Math.abs(dx) <= 1e-9 ? 1e18 : ((dx > 0 ? i + 1 : i) * cs - ox) * ix, tz = Math.abs(dz) <= 1e-9 ? 1e18 : ((dz > 0 ? j + 1 : j) * cs - oz) * iz;
    const ddx = Math.abs(cs * ix), ddz = Math.abs(cs * iz); let t = 0;
    for (let k = 0; k < 400 && t <= max; k++) {
      if (i >= 0 && j >= 0 && i < this.nx && j < this.nz) { if (fn(j * this.nx + i, Math.min(tx, tz))) return; }
      else if ((i < 0 && dx <= 0) || (j < 0 && dz <= 0) || (i >= this.nx && dx >= 0) || (j >= this.nz && dz >= 0)) return;
      if (tx < tz) { t = tx; tx += ddx; i += sx; } else { t = tz; tz += ddz; j += sz; }
    }
  }
  // opt: 1 = bullets: doors are transparent (they meet the leaf itself) and lamps are not, 2 = sight: glass is transparent,
  // veils (goods nobody can look through) are not. A grid stops bodies only.
  // nearest architecture hit. out: {t, nx, ny, nz, box, kind: 'floor'|'ceil'|box kind}. Holes let the ray pass.
  raycast(ox, oy, oz, dx, dy, dz, max, out = {}, opt = 0) {
    let best = max; out.box = null; out.kind = null; out.t = -1;
    if (dy < -1e-6) { let t = -oy / dy; if (this.pit) { const u = Math.max(0, t), d = this.depth(ox + dx * u, oz + dz * u); if (d > 0) t = (-d - oy) / dy; } if (t >= 0 && t < best) { best = t; out.kind = 'floor'; out.nx = 0; out.ny = 1; out.nz = 0; } }
    else if (dy > 1e-6) { const t = (this.H - oy) / dy; if (t >= 0 && t < best) { best = t; out.kind = 'ceil'; out.nx = 0; out.ny = -1; out.nz = 0; } }
    if (this.pit && oy + dy * best < -0.02) { // below the deck the sides of the basins are walls too
      let a = oy > 0 ? -oy / dy : 0, in0 = (t) => this.depth(ox + dx * t, oz + dz * t) > -(oy + dy * t) - 1e-3; if (in0(a + 0.002)) for (let t = a + 0.1; ; t += 0.1) { const e = Math.min(t, best - 1e-3); if (e <= a || oy + dy * e > -0.002) break; if (in0(e)) { a = e; if (e < t) break; continue; } let lo = a, hi = e; for (let k = 0; k < 9; k++) { const q = (lo + hi) / 2; if (in0(q)) lo = q; else hi = q; } const cs = this.cs, side = Math.floor((ox + dx * lo) / cs) !== Math.floor((ox + dx * hi) / cs); best = lo; out.kind = 'floor'; out.nx = side ? -Math.sign(dx) : 0; out.ny = 0; out.nz = side ? 0 : -Math.sign(dz); break; }
    }
    const m = ++this.mark, boxes = this.boxes, st = this.stamp;
    this.march(ox, oz, dx, dz, best, (c, te) => {
      const q = this.bucket[c];
      for (let a = 0; a < q.length; a++) {
        const k = q[a]; if (st[k] === m) continue; st[k] = m; const o = boxes[k]; if (o.dead || o.grid || (o.veil && !(opt & 2)) || (o.soft && !(opt & 1)) || (opt && ((opt & 1 && o.door) || (opt & 2 && o.glass)))) continue;
        const t = rayBox(ox, oy, oz, dx, dy, dz, o.b, best, _n); if (t < 0 || t >= best) continue;
        if (o.seg && o.seg.mask) { // through a hole in both skins?
          const s = o.seg, x = ox + dx * t, y = oy + dy * t, z = oz + dz * t; const e = Math.abs(s.alongX ? dz : dx), t2 = e > 1e-4 ? t + T / e : t;
          if (s.holeAt(x + dx * 0.01, y, z + dz * 0.01) && s.holeAt(ox + dx * t2, oy + dy * t2, oz + dz * t2)) continue;
        }
        best = t; out.box = o; out.kind = o.kind; out.nx = _n[0]; out.ny = _n[1]; out.nz = _n[2];
      }
      return best <= te;
    });
    if (out.kind) { out.t = best; return true; }
    return false;
  }
  los(ax, ay, az, bx, by, bz) {
    let dx = bx - ax, dy = by - ay, dz = bz - az; const d = Math.hypot(dx, dy, dz); if (d < 1e-4) return true; dx /= d; dy /= d; dz /= d;
    return !this.raycast(ax, ay, az, dx, dy, dz, d - 0.02, this._o || (this._o = {}), 2);
  }
  // horizontal ray for the lights' polar maps: nearest full-height blocker, and the first header in front of it
  polar(ox, oz, dx, dz, max, y, out) {
    let wall = max, lin = max, lh = 0; const m = ++this.mark, boxes = this.boxes, st = this.stamp;
    this.march(ox, oz, dx, dz, max, (c, te) => {
      const q = this.bucket[c];
      for (let a = 0; a < q.length; a++) {
        const k = q[a]; if (st[k] === m) continue; st[k] = m; const o = boxes[k]; if (o.dead || o.nolight) continue; const b = o.b;
        const isWall = b[1] < 0.05 && (b[4] > this.H - 0.05 || o.door), isLin = !isWall && b[4] > this.H - 0.05; if (!isWall && !isLin) continue;
        if (o.seg && o.seg.layer >= 0) continue; // damaged walls are drawn into the shadow tiles instead
        // 2D slab test
        let t0 = 0, t1 = max;
        if (Math.abs(dx) < 1e-9) { if (ox < b[0] || ox > b[3]) continue; } else { let u = (b[0] - ox) / dx, v = (b[3] - ox) / dx; if (u > v) { const w = u; u = v; v = w; } if (u > t0) t0 = u; if (v < t1) t1 = v; }
        if (Math.abs(dz) < 1e-9) { if (oz < b[2] || oz > b[5]) continue; } else { let u = (b[2] - oz) / dz, v = (b[5] - oz) / dz; if (u > v) { const w = u; u = v; v = w; } if (u > t0) t0 = u; if (v < t1) t1 = v; }
        if (t0 > t1) continue; if (isWall) { if (t0 < wall) wall = t0; } else if (t0 < lin) { lin = t0; lh = b[1]; }
      }
      return wall <= te;
    });
    out[0] = wall; out[1] = lin < wall ? lin : 0; out[2] = lh;
  }

  // ---- circles on the floor plane (people, the player's fallback) ----
  // pushes a circle out of everything taller than `step`; returns true if it touched something
  collide(p, r, step = 0.35, head = 1.7, shore = true) {
    let hit = false; const cs = this.cs;
    for (let it = 0; it < 3; it++) {
      let any = false; const i0 = Math.floor((p.x - r) / cs), i1 = Math.floor((p.x + r) / cs), j0 = Math.floor((p.z - r) / cs), j1 = Math.floor((p.z + r) / cs); const m = ++this.mark;
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) continue; const q = this.bucket[j * this.nx + i];
        for (let a = 0; a < q.length; a++) {
          const k = q[a]; if (this.stamp[k] === m) continue; this.stamp[k] = m; const o = this.boxes[k]; if (o.dead || o.soft || o.veil || o.b[4] < step || o.b[1] > head) continue;
          const b = o.b, cx = clamp(p.x, b[0], b[3]), cz = clamp(p.z, b[2], b[5]); let dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 >= r * r) continue;
          if (o.seg && o.seg.breach && this._through(o.seg, p, r)) continue;
          if (d2 > 1e-10) { const d = Math.sqrt(d2), k2 = (r - d) / d; p.x += dx * k2; p.z += dz * k2; }
          else { const l = p.x - b[0], rr = b[3] - p.x, f = p.z - b[2], g = b[5] - p.z, mn = Math.min(l, rr, f, g); if (mn === l) p.x = b[0] - r; else if (mn === rr) p.x = b[3] + r; else if (mn === f) p.z = b[2] - r; else p.z = b[5] + r; }
          any = hit = true;
        }
        if (this.pit && shore && this.pit[j * this.nx + i] > SHOAL) { // nobody walks on water
          const x0 = i * cs, x1 = x0 + cs, z0 = j * cs, z1 = z0 + cs, q0 = r * 0.5, cx = clamp(p.x, x0, x1), cz = clamp(p.z, z0, z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 < q0 * q0) { if (d2 > 1e-10) { const d = Math.sqrt(d2), k = (q0 - d) / d; p.x += dx * k; p.z += dz * k; } else { let m = 1e9, s = 0; [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z].forEach((v, n) => { const o = n === 0 ? c4(this, i - 1, j) : n === 1 ? c4(this, i + 1, j) : n === 2 ? c4(this, i, j - 1) : c4(this, i, j + 1); if (v + (o ? 9 : 0) < m) { m = v + (o ? 9 : 0); s = n; } }); if (s === 0) p.x = x0 - q0; else if (s === 1) p.x = x1 + q0; else if (s === 2) p.z = z0 - q0; else p.z = z1 + q0; } any = hit = true; }
        }
      }
      if (!any) break;
    }
    const e = r + T / 2; if (p.x < e) { p.x = e; hit = true; } if (p.z < e) { p.z = e; hit = true; } if (p.x > this.W - e) { p.x = this.W - e; hit = true; } if (p.z > this.D - e) { p.z = this.D - e; hit = true; }
    return hit;
  }
  // does a circle touch anything taller than step (no push-out, map border included)
  touches(x, z, r, step = 0.35, head = 1.7) {
    if (!this.inside(x, z, r + T / 2)) return true; const cs = this.cs, m = ++this.mark, p = { x, z };
    for (let i = Math.max(0, Math.floor((x - r) / cs)); i <= Math.min(this.nx - 1, Math.floor((x + r) / cs)); i++) for (let j = Math.max(0, Math.floor((z - r) / cs)); j <= Math.min(this.nz - 1, Math.floor((z + r) / cs)); j++) { const q = this.bucket[j * this.nx + i];
      for (let a = 0; a < q.length; a++) { const k = q[a]; if (this.stamp[k] === m) continue; this.stamp[k] = m; const o = this.boxes[k]; if (o.dead || o.door || o.soft || o.veil || o.b[4] < step || o.b[1] > head) continue; const b = o.b, dx = x - clamp(x, b[0], b[3]), dz = z - clamp(z, b[2], b[5]); if (dx * dx + dz * dz >= r * r) continue; if (o.seg && o.seg.breach && this._through(o.seg, p, r)) continue; return true; } }
    return false;
  }
  // a breached segment lets bodies through where its bays are open (seg.open: one flag per 0.4 m bay)
  _through(s, p, r) {
    if (!s.open) return false; const n = s.open.length, w = s.len / n, u = s.u(p.x, p.z);
    const a = clamp(Math.floor((u - r * 0.55) / w), 0, n - 1), b = clamp(Math.floor((u + r * 0.55) / w), 0, n - 1);
    for (let k = a; k <= b; k++) if (!s.open[k]) return false; return true;
  }
  free(x, z, r = 0.35) { const p = { x, z }; return this.inside(x, z, r) && !this.collide(p, r) && !(this.navBlocked && this.navBlocked(x, z)); }
}
