// Destructible slabs of masonry. A panel is a 2.5-D lattice of cells (real bricks in running bond, or jittered
// concrete/gypsum chunks) with separate finish layers. The same lattice drives mesh, colliders, structure,
// light/air permeability and the exact shape of every piece that breaks off.
import { gl, mesh, texture } from '../engine/gl.js';
import { MATS, M } from '../engine/materials.js';
import { hash3, clamp, qbasis } from '../engine/math.js';

// ---- damage atlas: R plaster loss, G cracks, B soot, A grime. 16 texels per metre, CPU mirror + dirty upload ----
export const AT = { N: 2048, px: 16, data: new Uint8Array(2048 * 2048 * 4), tex: null, x: 1, y: 1, h: 0, dirty: [] };
export function atlasAlloc(w, h) {
  const W = Math.ceil(w * AT.px) + 3, h2 = Math.ceil(h * AT.px) + 3;
  if (AT.x + W > AT.N) { AT.x = 1; AT.y += AT.h; AT.h = 0; } if (AT.y + h2 > AT.N) throw new Error('damage atlas full');
  const r = { x: AT.x + 1, y: AT.y + 1, w: W - 2, h: h2 - 2 }; AT.x += W; AT.h = Math.max(AT.h, h2); return r;
}
export function atlasFlush() {
  if (!AT.tex) { AT.tex = texture({ w: AT.N, h: AT.N, fmt: 'rgba8', data: AT.data }); AT.dirty.length = 0; return; }
  if (!AT.dirty.length) return;
  gl.activeTexture(gl.TEXTURE31); gl.bindTexture(gl.TEXTURE_2D, AT.tex.tex); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, AT.N);
  for (const [x0, y0, x1, y1] of AT.dirty) { gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0); gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, x1 - x0, y1 - y0, gl.RGBA, gl.UNSIGNED_BYTE, AT.data); }
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); AT.dirty.length = 0;
}
/** Paints into one side of a panel (side 0 = +N). Returns {lost: newly stripped texels, x,y sums} for debris spawning. */
export function paint(p, side, u, v, r, dR, dG, dB, dA = 0, rough = 1) {
  const a = side ? p.atlB : p.atlA; if (!a) return 0;
  const cx = u * AT.px, cy = v * AT.px, R = r * AT.px, x0 = Math.max(-1, Math.floor(cx - R)), x1 = Math.min(a.w, Math.ceil(cx + R) + 1), y0 = Math.max(-1, Math.floor(cy - R)), y1 = Math.min(a.h, Math.ceil(cy + R) + 1); if (x0 >= x1 || y0 >= y1) return 0;
  const d = AT.data; let lost = 0;
  for (let y = y0; y < y1; y++) for (let x = x0, o = ((a.y + y) * AT.N + a.x + x0) * 4; x < x1; x++, o += 4) {
    let q = Math.hypot(x + .5 - cx, y + .5 - cy) / R; q += (hash3(x, y, p.id) - .5) * .5 * rough * (q + .15); if (q >= 1) continue; const f = 1 - q * q;
    if (dR) { const b = d[o], n = Math.min(255, b + dR * f * 255); if (b < 153 && n >= 153) lost++; d[o] = n; }
    if (dG) d[o + 1] = Math.min(255, d[o + 1] + dG * f * 255); if (dB) d[o + 2] = Math.min(255, d[o + 2] + dB * f * 255); if (dA) d[o + 3] = Math.min(255, d[o + 3] + dA * f * 255);
  }
  AT.dirty.push([a.x + x0, a.y + y0, a.x + x1, a.y + y1]); return lost;
}

// ---- shared vertex scratch: position f32x3 + normal/kind s8x4 ----
let CAP = 1 << 16, F = new Float32Array(CAP * 4), I8 = new Int8Array(F.buffer), IDX = new Uint32Array(CAP * 2), nv = 0, ni = 0;
const grow = () => { const f = new Float32Array(CAP * 8); f.set(F); CAP *= 2; F = f; I8 = new Int8Array(F.buffer); const i = new Uint32Array(CAP * 2); i.set(IDX); IDX = i; };
/** Emits a quad; winding is fixed from the wanted normal. If flat=false the true face normal is used. */
function Q(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, nx, ny, nz, kind, exact) {
  if (nv + 4 > CAP) grow();
  const ux = cx - ax, uy = cy - ay, uz = cz - az, vx = dx - bx, vy = dy - by, vz = dz - bz; let gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx; const s = gx * nx + gy * ny + gz * nz;
  if (!exact) { const l = Math.hypot(gx, gy, gz) * (s < 0 ? -1 : 1) || 1; nx = gx / l; ny = gy / l; nz = gz / l; }
  let o = nv * 4; const P = [ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz];
  for (let i = 0; i < 4; i++, o += 4) { F[o] = P[i * 3]; F[o + 1] = P[i * 3 + 1]; F[o + 2] = P[i * 3 + 2]; const b = o * 4 + 12; I8[b] = nx * 127; I8[b + 1] = ny * 127; I8[b + 2] = nz * 127; I8[b + 3] = kind; }
  if (s >= 0) { IDX[ni++] = nv; IDX[ni++] = nv + 1; IDX[ni++] = nv + 2; IDX[ni++] = nv; IDX[ni++] = nv + 2; IDX[ni++] = nv + 3; } else { IDX[ni++] = nv; IDX[ni++] = nv + 2; IDX[ni++] = nv + 1; IDX[ni++] = nv; IDX[ni++] = nv + 3; IDX[ni++] = nv + 2; }
  nv += 4;
}
const zq = (u0, v0, u1, v1, n, s, kind) => Q(u0, v0, n, u1, v0, n, u1, v1, n, u0, v1, n, 0, 0, s, kind, true);
export const PANEL_ATTR = [[0, 3, 5126, false, 0], [1, 4, 5120, true, 12]];
const finish = old => { const v = F.subarray(0, nv * 4), i = nv < 65536 ? Uint16Array.from(IDX.subarray(0, ni)) : IDX.slice(0, ni); if (old) { old.set(v, i); return old; } return mesh(v, i, 16, PANEL_ATTR, gl.DYNAMIC_DRAW); };

const PL = .013; // plaster thickness
let nextId = 1;
export class Panel {
  /** o: {axis, kind, level, x0,y0,z0 (world of local origin), W,H,T, core, layers, finA, finB, openings:[{u0,v0,u1,v1,ref}], structural} */
  constructor(o) {
    Object.assign(this, o); this.id = nextId++; this.cells = null; this.mesh = null; this.cols = []; this.attached = []; this.meshDirty = true; this.colDirty = true; this.faceDirty = true; this.dead = false;
    const c = MATS[this.core]; this.phys = c.phys; this.brick = c.phys.name === 'brick' || c.phys.name === 'silicate'; this.bare = [this.finA === this.core, this.finB === this.core];
    const H_ = this.brick ? .0743 : .25; this.nv = Math.max(1, Math.round(this.H / H_)); this.rh = this.H / this.nv; this.nu = Math.max(1, Math.round(this.W / .25)); this.bw = this.W / this.nu; this.nw = this.layers || 1;
    this.nA = this.T / 2 - (this.bare[0] ? 0 : PL); this.nB = -this.T / 2 + (this.bare[1] ? 0 : PL);
    for (const q of this.openings) { // snap openings to the lattice so reveals are clean
      const s = this.bw / 2; if (this.brick) { q.u0 = Math.round(q.u0 / s) * s; q.u1 = Math.round(q.u1 / s) * s; q.v0 = Math.round(q.v0 / this.rh) * this.rh; q.v1 = Math.round(q.v1 / this.rh) * this.rh; }
      q.u0 = clamp(q.u0, 0, this.W); q.u1 = clamp(q.u1, 0, this.W); q.v1 = Math.min(q.v1, this.H); q.light ??= 1; q.air ??= 1;
    }
    if (!this.brick) { this.us = this.lines(this.W, this.nu, this.openings.flatMap(q => [q.u0, q.u1]), this.axis === 1); this.vs = this.lines(this.H, this.nv, this.openings.flatMap(q => [q.v0, q.v1]), this.axis === 1); this.nu = this.us.length - 1; this.nv = this.vs.length - 1; }
    this.S = this.brick ? this.nu + 1 : this.nu; this.N = this.S * this.nv * this.nw;
    if (this.finA !== undefined) { this.atlA = atlasAlloc(this.W, this.H); this.atlB = atlasAlloc(this.W, this.H); }
    const A = this.axis; this.quat = A === 2 ? [0, 0, 0, 1] : A === 0 ? qbasis([0, 0, 1], [0, 1, 0], [-1, 0, 0]) : qbasis([0, 0, 1], [1, 0, 0], [0, 1, 0]);
    this.M = new Float32Array(A === 2 ? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, this.x0, this.y0, this.z0, 1] : A === 0 ? [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, this.x0, this.y0, this.z0, 1] : [0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, this.x0, this.y0, this.z0, 1]);
    const p = this.toWorld(0, 0, -this.T / 2), q = this.toWorld(this.W, this.H, this.T / 2); this.min = p.map((v, i) => Math.min(v, q[i])); this.max = p.map((v, i) => Math.max(v, q[i]));
  }
  lines(L, n, forced, grid) {
    if (grid && this.gridLines) return this.axis === 1 && L === this.W ? this.gridLines[0] : this.gridLines[1];
    const f = [...new Set([0, L, ...forced.map(v => +clamp(v, 0, L).toFixed(4))])].sort((a, b) => a - b), o = [0];
    for (let i = 1; i < f.length; i++) { const d = f[i] - f[i - 1]; if (d < .02) continue; const k = Math.max(1, Math.round(d / .25)); for (let j = 1; j <= k; j++) o.push(f[i - 1] + d * j / k); } return Float32Array.from(o);
  }
  toWorld(u, v, n) { const A = this.axis; return A === 2 ? [this.x0 + u, this.y0 + v, this.z0 + n] : A === 0 ? [this.x0 - n, this.y0 + v, this.z0 + u] : [this.x0 + v, this.y0 + n, this.z0 + u]; }
  toLocal(x, y, z) { const A = this.axis; return A === 2 ? [x - this.x0, y - this.y0, z - this.z0] : A === 0 ? [z - this.z0, y - this.y0, this.x0 - x] : [z - this.z0, x - this.x0, y - this.y0]; }
  dirW(u, v, n) { const A = this.axis; return A === 2 ? [u, v, n] : A === 0 ? [-n, v, u] : [v, n, u]; }
  dirL(x, y, z) { const A = this.axis; return A === 2 ? [x, y, z] : A === 0 ? [z, y, -x] : [z, x, y]; }

  /** Lazily allocates per-cell state the first time the panel is damaged. */
  ensure() {
    if (this.cells) return; const { N, S, nv: V, nw, nu, bw, rh } = this; this.cells = new Uint8Array(N).fill(255); this.alive = 0;
    if (this.brick) { this.c0 = new Float32Array(N); this.c1 = new Float32Array(N); }
    for (let k = 0, c = 0; k < nw; k++) for (let j = 0; j < V; j++) for (let i = 0; i < S; i++, c++) {
      if (this.brick) {
        const odd = (j + k) & 1; let a = (i - (odd ? .5 : 0)) * bw, b = a + bw; a = Math.max(0, a); b = Math.min(this.W, b); const vm = (j + .5) * rh;
        for (const q of this.openings) if (vm > q.v0 && vm < q.v1) { if (a >= q.u0 - 1e-3 && b <= q.u1 + 1e-3) { a = b = 0; } else if (a < q.u0 && b > q.u0) b = q.u0; else if (b > q.u1 && a < q.u1) a = q.u1; }
        if (b - a < .02) { a = b = 0; this.cells[c] = 0; } this.c0[c] = a; this.c1[c] = b;
      } else { const um = (this.us[i] + this.us[i + 1]) / 2, vm = (this.vs[j] + this.vs[j + 1]) / 2; for (const q of this.openings) if (um > q.u0 && um < q.u1 && vm > q.v0 && vm < q.v1) this.cells[c] = 0; }
      if (this.cells[c]) this.alive++;
    }
    this.total = this.alive;
  }
  isOpening(c) { if (this.brick) return this.c1[c] <= this.c0[c]; const i = c % this.S, j = ((c / this.S) | 0) % this.nv, um = (this.us[i] + this.us[i + 1]) / 2, vm = (this.vs[j] + this.vs[j + 1]) / 2; for (const q of this.openings) if (um > q.u0 && um < q.u1 && vm > q.v0 && vm < q.v1) return true; return false; }
  layerN(k) { const t = (this.nA - this.nB) / this.nw; return this.nB + t * k; }
  /** Cell containing local (u,v,n) or -1. */
  cellAt(u, v, n) {
    if (u < 0 || v < 0 || u >= this.W || v >= this.H) return -1; const k = clamp(Math.floor((n - this.nB) / (this.nA - this.nB) * this.nw), 0, this.nw - 1); let i, j;
    if (this.brick) { j = Math.min(this.nv - 1, Math.floor(v / this.rh)); i = Math.floor(u / this.bw + ((j + k) & 1 ? .5 : 0)); } else { i = this.find(this.us, u); j = this.find(this.vs, v); }
    return Math.min(i, this.S - 1) + this.S * (j + this.nv * k);
  }
  find(a, x) { let i = Math.min(a.length - 2, Math.floor(x / .25)); while (i > 0 && a[i] > x) i--; while (i < a.length - 2 && a[i + 1] <= x) i++; return i; }
  /** True if any layer is solid at (u,v) - undamaged panels only test their openings. */
  solid(u, v, n) {
    if (this.dead) return false; if (!this.cells) { for (const q of this.openings) if (u > q.u0 && u < q.u1 && v > q.v0 && v < q.v1) return false; return u >= 0 && v >= 0 && u <= this.W && v <= this.H; }
    if (n !== undefined) { const c = this.cellAt(u, v, n); return c >= 0 && this.cells[c] > 0; }
    for (let k = 0; k < this.nw; k++) { const c = this.cellAt(u, v, this.layerN(k + .5)); if (c >= 0 && this.cells[c] > 0) return true; } return false;
  }
  /** Lattice corner with deterministic jitter (quad lattices). side: 0 back, 1 front of layer boundary kb */
  corner(i, j, kb, o) {
    const u = this.us[i], v = this.vs[j], ib = i > 0 && i < this.nu, jb = j > 0 && j < this.nv; let a = 0, b = 0;
    if (ib && jb) { a = (hash3(i, j, this.id * 7 + kb * 3) - .5) * .7 * Math.min(u - this.us[i - 1], this.us[i + 1] - u); b = (hash3(j, i, this.id * 11 + kb * 5) - .5) * .7 * Math.min(v - this.vs[j - 1], this.vs[j + 1] - v); for (const q of this.openings) { if (u >= q.u0 - .01 && u <= q.u1 + .01 && v >= q.v0 - .01 && v <= q.v1 + .01) a = b = 0; } }
    o[0] = u + a; o[1] = v + b; return o;
  }
  /** Eight local-space corners (x bit0, y bit1, n bit2) of a cell, slightly inset for bricks. */
  hull(c, out) {
    const i = c % this.S, r = (c / this.S) | 0, j = r % this.nv, k = (r / this.nv) | 0, n0 = this.layerN(k), n1 = this.layerN(k + 1), t = this._t ||= [0, 0];
    for (let q = 0; q < 8; q++) { const x = q & 1, y = q >> 1 & 1, z = q >> 2; if (this.brick) { out[q * 3] = x ? this.c1[c] - .004 : this.c0[c] + .004; out[q * 3 + 1] = (j + y) * this.rh + (y ? -.004 : .004); out[q * 3 + 2] = z ? n1 : n0; } else { this.corner(i + x, j + y, k + z, t); out[q * 3] = t[0]; out[q * 3 + 1] = t[1]; out[q * 3 + 2] = z ? n1 : n0; } }
    return out;
  }
  /** Calls f(cell) for lattice neighbours. dir: 0 -u, 1 +u, 2 -v, 3 +v, 4 -n, 5 +n. Returns via shared array. */
  nb(c, dir, o) {
    o.length = 0; const S = this.S, i = c % S, r = (c / S) | 0, j = r % this.nv, k = (r / this.nv) | 0;
    if (dir === 0) { if (i > 0) o.push(c - 1); } else if (dir === 1) { if (i < S - 1) o.push(c + 1); }
    else if (dir < 4) { const d = dir === 2 ? -1 : 1; if (j + d < 0 || j + d >= this.nv) return o; const b = c + d * S; o.push(b); if (this.brick) { const s = (j + k) & 1 ? -1 : 1; if (i + s >= 0 && i + s < S) o.push(b + s); } }
    else { const d = dir === 4 ? -1 : 1; if (k + d < 0 || k + d >= this.nw) return o; const b = c + d * S * this.nv; o.push(b); if (this.brick) { const s = (j + k) & 1 ? -1 : 1; if (i + s >= 0 && i + s < S) o.push(b + s); } }
    return o;
  }
  lossMax(side, u0, v0, u1, v1) { const a = side ? this.atlB : this.atlA, d = AT.data; let m = 0; for (let y = Math.max(0, Math.floor(v0 * 16 - .5)), ye = Math.min(a.h - 1, Math.ceil(v1 * 16)); y <= ye; y++) for (let x = Math.max(0, Math.floor(u0 * 16 - .5)), xe = Math.min(a.w - 1, Math.ceil(u1 * 16)); x <= xe; x++) { const q = d[((a.y + y) * AT.N + a.x + x) * 4]; if (q > m) m = q; } return m; }

  buildMesh() {
    nv = ni = 0; if (!this.cells) this.meshIntact(); else this.meshCells(this.cells, false);
    this.mesh = finish(this.mesh); this.meshDirty = false; return this.mesh;
  }
  meshIntact() {
    const t = this.T / 2, qs = this.openings; // split into rectangles around openings
    const us = [...new Set([0, this.W, ...qs.flatMap(q => [q.u0, q.u1])])].sort((a, b) => a - b), vs = [...new Set([0, this.H, ...qs.flatMap(q => [q.v0, q.v1])])].sort((a, b) => a - b);
    for (let j = 0; j < vs.length - 1; j++) { let run = -1; for (let i = 0; i < us.length; i++) { const s = i < us.length - 1 && this.solid((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2); if (s && run < 0) run = i; if (!s && run >= 0) { zq(us[run], vs[j], us[i], vs[j + 1], t, 1, 0); zq(us[run], vs[j], us[i], vs[j + 1], -t, -1, 0); run = -1; } } }
    for (const q of qs) { Q(q.u0, q.v0, -t, q.u0, q.v0, t, q.u0, q.v1, t, q.u0, q.v1, -t, 1, 0, 0, 4, true); Q(q.u1, q.v0, -t, q.u1, q.v0, t, q.u1, q.v1, t, q.u1, q.v1, -t, -1, 0, 0, 4, true); if (q.v1 < this.H - .01) Q(q.u0, q.v1, -t, q.u1, q.v1, -t, q.u1, q.v1, t, q.u0, q.v1, t, 0, -1, 0, 4, true); if (q.v0 > .01) Q(q.u0, q.v0, -t, q.u1, q.v0, -t, q.u1, q.v0, t, q.u0, q.v0, t, 0, 1, 0, 4, true); }
    const { W, H } = this, full = (a, b, c, d) => a !== undefined && !qs.some(q => a === 'u' ? (b ? q.u1 > W - .01 : q.u0 < .01) : (b ? q.v1 > H - .01 : q.v0 < .01)); const k = this.axis === 1 ? 2 : 1;
    if (full('u', 0)) Q(0, 0, -t, 0, H, -t, 0, H, t, 0, 0, t, -1, 0, 0, k, true); if (full('u', 1)) Q(W, 0, -t, W, H, -t, W, H, t, W, 0, t, 1, 0, 0, k, true);
    for (const e of [0, 1]) { const v = e ? H : 0; let a = 0; for (const q of [...qs.filter(q => e ? q.v1 > H - .01 : q.v0 < .01).sort((a, b) => a.u0 - b.u0), { u0: W, u1: W }]) { if (q.u0 - a > .01) Q(a, v, -t, q.u0, v, -t, q.u0, v, t, a, v, t, 0, e ? 1 : -1, 0, k, true); a = q.u1; } }
  }
  /** Mesh from an arbitrary live-cell mask. solo: treat everything outside the mask as open (flying chunks). */
  meshCells(A, solo) {
    const { S, nv: V, nw, rh } = this, t = this.T / 2, N = this._n ||= [], h = this._h ||= new Float32Array(24), live = c => A[c] > 0;
    const faces = [[0, 1], [1, 1]];
    for (const [side] of faces) { // finish skins + bare core revealed behind stripped plaster
      const k = side ? 0 : nw - 1, s = side ? -1 : 1, n = s * t, core = side ? this.nB : this.nA, base = k * S * V, bare = this.bare[side];
      for (let j = 0; j < V; j++) {
        if (this.brick) { let a = -1, b = 0; const v0 = j * rh, v1 = v0 + rh; for (let i = 0; i <= S; i++) { const c = base + j * S + i, ok = i < S && live(c); if (ok && a >= 0 && Math.abs(this.c0[c] - b) < .003) { b = this.c1[c]; continue; } if (a >= 0) { zq(a, v0, b, v1, n, s, 0); if (!bare) this.coreRun(side, a, v0, b, v1, core, s); a = -1; } if (ok) { a = this.c0[c]; b = this.c1[c]; } } }
        else for (let i = 0; i < S; i++) { const c = base + j * S + i; if (!live(c)) continue; const kb = side ? 0 : nw, P = this._p ||= [[0, 0], [0, 0], [0, 0], [0, 0]]; this.corner(i, j, kb, P[0]); this.corner(i + 1, j, kb, P[1]); this.corner(i + 1, j + 1, kb, P[2]); this.corner(i, j + 1, kb, P[3]); const e = (n, k) => Q(P[0][0], P[0][1], n, P[1][0], P[1][1], n, P[2][0], P[2][1], n, P[3][0], P[3][1], n, 0, 0, s, k, true); e(n, 0); if (!bare && this.lossMax(side, this.us[i], this.vs[j], this.us[i + 1], this.vs[j + 1]) > 84) e(core, 1); }
      }
    }
    for (let c = 0; c < A.length; c++) {
      if (!live(c)) continue; const i = c % S, r = (c / S) | 0, j = r % V, k = (r / V) | 0; let mask = 0, open = 0, cap = 0;
      for (let d = 0; d < 6; d++) {
        this.nb(c, d, N); if (!N.length) { if (d < 4) { mask |= 1 << d; if (!solo) cap |= 1 << d; } continue; }
        let dead = false, op = true; for (const q of N) { if (!live(q)) { if (this.brick && d >= 2 && !this.overlap(c, q)) continue; dead = true; if (!this.isOpening(q)) op = false; } } if (dead) { mask |= 1 << d; if (op) open |= 1 << d; }
      }
      if (!mask) continue; this.hull(c, h); const n0 = h[2], n1 = h[14];
      if (this.brick) {
        const u0 = this.c0[c], u1 = this.c1[c], v0 = j * rh, v1 = v0 + rh, sd = hash3(i, j, k + this.id), sn = hash3(j, i, k * 5 + this.id);
        const f0 = mask & 1 && !((open | cap) & 1) ? sn < .3 ? sn * .26 : sn * .02 : 0, f1 = mask & 2 && !((open | cap) & 2) ? sd < .3 ? sd * .26 : sd * .02 : 0;
        const fn0 = k === 0 ? -t : n0, fn1 = k === nw - 1 ? t : n1;
        // mortar bed slightly recessed, then the brick itself with chipped corners
        for (let d = 0; d < 6; d++) {
          if (!(mask >> d & 1)) continue; if ((open | cap) >> d & 1) { const K = cap >> d & 1 ? 1 : 4; if (d === 0) Q(u0, v0, fn0, u0, v1, fn0, u0, v1, fn1, u0, v0, fn1, -1, 0, 0, K, true); else if (d === 1) Q(u1, v0, fn0, u1, v1, fn0, u1, v1, fn1, u1, v0, fn1, 1, 0, 0, K, true); else if (d === 2) Q(u0, v0, fn0, u1, v0, fn0, u1, v0, fn1, u0, v0, fn1, 0, -1, 0, K, true); else if (d === 3) Q(u0, v1, fn0, u1, v1, fn0, u1, v1, fn1, u0, v1, fn1, 0, 1, 0, K, true); continue; }
          const e = .010; if (d === 0) Q(u0 + e + f0, v0, n0, u0 + e + f0, v1, n0, u0 + e + f0, v1, n1, u0 + e + f0, v0, n1, -1, 0, 0, 3, true); else if (d === 1) Q(u1 - e - f1, v0, n0, u1 - e - f1, v1, n0, u1 - e - f1, v1, n1, u1 - e - f1, v0, n1, 1, 0, 0, 3, true); else if (d === 2) Q(u0, v0 + e, n0, u1, v0 + e, n0, u1, v0 + e, n1, u0, v0 + e, n1, 0, -1, 0, 3, true); else if (d === 3) Q(u0, v1 - e, n0, u1, v1 - e, n0, u1, v1 - e, n1, u0, v1 - e, n1, 0, 1, 0, 3, true); else { const z = d === 4 ? n0 + e : n1 - e; zq(u0, v0, u1, v1, z, d === 4 ? -1 : 1, 3); }
        }
        const B = this._b ||= new Float32Array(24); for (let q = 0; q < 8; q++) { const x = q & 1, y = q >> 1 & 1, z = q >> 2, j1 = hash3(c, q, 3) * .012, j2 = hash3(c, q, 9) * .010, j3 = hash3(c, q, 17) * .012; B[q * 3] = x ? u1 - .005 - f1 * (1 + (hash3(c, q, 5) - .5) * .5) - (mask & 2 ? j1 : 0) : u0 + .005 + f0 * (1 + (hash3(c, q, 5) - .5) * .5) + (mask & 1 ? j1 : 0); B[q * 3 + 1] = y ? v1 - .005 - (mask & 8 ? j2 : 0) : v0 + .005 + (mask & 4 ? j2 : 0); B[q * 3 + 2] = z ? n1 - .0015 - (mask & 32 ? j3 : 0) : n0 + .0015 + (mask & 16 ? j3 : 0); }
        const fq = (a, b, c_, d_, nx, ny, nz) => Q(B[a * 3], B[a * 3 + 1], B[a * 3 + 2], B[b * 3], B[b * 3 + 1], B[b * 3 + 2], B[c_ * 3], B[c_ * 3 + 1], B[c_ * 3 + 2], B[d_ * 3], B[d_ * 3 + 1], B[d_ * 3 + 2], nx, ny, nz, 2, false);
        const m = mask & ~open & ~cap; if (m & 1) fq(0, 2, 6, 4, -1, 0, 0); if (m & 2) fq(1, 3, 7, 5, 1, 0, 0); if (m & 4) fq(0, 1, 5, 4, 0, -1, 0); if (m & 8) fq(2, 3, 7, 6, 0, 1, 0); if (m & 16) fq(0, 1, 3, 2, 0, 0, -1); if (m & 32) fq(4, 5, 7, 6, 0, 0, 1);
      } else {
        const a = [[0, 2, 6, 4, -1, 0, 0], [1, 3, 7, 5, 1, 0, 0], [0, 1, 5, 4, 0, -1, 0], [2, 3, 7, 6, 0, 1, 0]];
        for (let d = 0; d < 4; d++) {
          if (!(mask >> d & 1)) continue; const [p, q, r_, s, nx, ny, nz] = a[d]; const X = e => h[e * 3], Y = e => h[e * 3 + 1], zf = e => e > 3 ? (k === nw - 1 ? t : n1) : (k === 0 ? -t : n0);
          if ((open | cap) >> d & 1) { Q(X(p), Y(p), zf(p), X(q), Y(q), zf(q), X(r_), Y(r_), zf(r_), X(s), Y(s), zf(s), nx, ny, nz, cap >> d & 1 ? this.axis === 1 ? 2 : 1 : 4, true); continue; }
          // ragged fracture: split into a 2x2 patch with displaced mid points
          const mx = (a, b, w, sd) => { const l = .5 + (hash3(c, d, sd) - .5) * .3, g = (hash3(c + d, sd, 7) - .5) * .075 * w; return [X(a) * (1 - l) + X(b) * l + nx * g, Y(a) * (1 - l) + Y(b) * l + ny * g, zf(a) * (1 - l) + zf(b) * l]; };
          const P = mx(p, q, .5, 1), R = mx(q, r_, 1, 2), T_ = mx(s, r_, .5, 3), U = mx(p, s, 1, 4), C0 = [(P[0] + T_[0]) / 2 + nx * (hash3(c, d, 31) - .6) * .09, (P[1] + T_[1]) / 2 + ny * (hash3(c, d, 31) - .6) * .09, (P[2] + T_[2]) / 2], V3 = e => [X(e), Y(e), zf(e)];
          for (const [e, f, g] of [[V3(p), P, U], [V3(q), R, P], [V3(r_), T_, R], [V3(s), U, T_]]) Q(...e, ...f, ...C0, ...g, nx, ny, nz, 2, false);
          if (this.rebar && !solo | (hash3(c, d, 77) < .5)) for (let b = 0; b < 2; b++) { const f = .25 + .5 * b + (hash3(c, b, d) - .5) * .2, len = .05 + hash3(c, d, b + 40) * .24, z = this.nB + (b ? .7 : .28) * (this.nA - this.nB), w = .006, bx = X(p) * (1 - f) + X(q) * f, by = Y(p) * (1 - f) + Y(q) * f, sg = (hash3(c, d + 9, b) - .5) * .12, e2 = [bx + nx * len + ny * sg, by + ny * len + nx * sg, z - hash3(c, b, d + 3) * .08]; for (const [ox, oy, oz] of [[0, 0, w], [0, 0, -w], [ny * w, nx * w, 0], [-ny * w, -nx * w, 0]]) { const tx = oz ? ny * w : 0, ty = oz ? nx * w : 0, tz = oz ? 0 : w; Q(bx - nx * .05 + ox - tx, by - ny * .05 + oy - ty, z + oz - tz, bx - nx * .05 + ox + tx, by - ny * .05 + oy + ty, z + oz + tz, e2[0] + ox + tx, e2[1] + oy + ty, e2[2] + oz + tz, e2[0] + ox - tx, e2[1] + oy - ty, e2[2] + oz - tz, Math.sign(Math.round(ox * 1e4)), Math.sign(Math.round(oy * 1e4)), Math.sign(oz), 5, true); } }
        }
        for (let d = 4; d < 6; d++) if (mask >> d & 1) { const z = d === 4 ? n0 : n1, e = d === 4 ? [0, 1, 3, 2] : [4, 5, 7, 6]; const mz = z + (d === 4 ? 1 : -1) * hash3(c, d, 3) * .03, cx = (h[e[0] * 3] + h[e[2] * 3]) / 2, cy = (h[e[0] * 3 + 1] + h[e[2] * 3 + 1]) / 2; for (let q = 0; q < 4; q += 2) { const a = e[q], b = e[q + 1], f = e[(q + 2) % 4]; Q(h[a * 3], h[a * 3 + 1], z, h[b * 3], h[b * 3 + 1], z, h[f * 3], h[f * 3 + 1], z, cx, cy, mz, 0, 0, d === 4 ? -1 : 1, 2, false); } }
      }
    }
  }
  overlap(c, q) { return Math.min(this.c1[c], this.c1[q]) - Math.max(this.c0[c], this.c0[q]) > .01 || this.c1[q] <= this.c0[q]; }
  coreRun(side, a, v0, b, v1, n, s) { let st = -1; const e = this.bw / 2; for (let u = a; u < b - .01; u += e) { const u1 = Math.min(b, u + e), on = this.lossMax(side, u, v0, u1, v1) > 84; if (on && st < 0) st = u; if (!on && st >= 0) { zq(st, v0, u, v1, n, s, 1); st = -1; } } if (st >= 0) zq(st, v0, b, v1, n, s, 1); }

  /** Greedy boxes covering live cells: [u0,v0,n0,u1,v1,n1] */
  boxes(A = this.cells) {
    const out = []; if (!A) { const qs = this.openings, us = [...new Set([0, this.W, ...qs.flatMap(q => [q.u0, q.u1])])].sort((a, b) => a - b), t = this.T / 2; for (let i = 0; i < us.length - 1; i++) { const um = (us[i] + us[i + 1]) / 2, vs = [...new Set([0, this.H, ...qs.flatMap(q => um > q.u0 && um < q.u1 ? [q.v0, q.v1] : [])])].sort((a, b) => a - b); for (let j = 0; j < vs.length - 1; j++) if (this.solid(um, (vs[j] + vs[j + 1]) / 2)) out.push([us[i], vs[j], -t, us[i + 1], vs[j + 1], t]); } return out; }
    const C = this.brick ? this.nu * 2 : this.nu, V = this.nv, K = this.nw, occ = new Uint8Array(C * V * K), S = this.S;
    for (let k = 0; k < K; k++) for (let j = 0; j < V; j++) for (let i = 0; i < S; i++) { if (!A[i + S * (j + V * k)]) continue; const o = C * (j + V * k); if (this.brick) { const h = i * 2 - ((j + k) & 1); const c = i + S * (j + V * k), a = Math.round(this.c0[c] / this.bw * 2), b = Math.round(this.c1[c] / this.bw * 2); for (let q = Math.max(a, h, 0); q < Math.min(b, C); q++) occ[o + q] = 1; } else occ[o + i] = 1; }
    const ux = i => this.brick ? i * this.bw / 2 : this.us[i], vy = j => this.brick ? j * this.rh : this.vs[j];
    for (let k = 0; k < K; k++) for (let j = 0; j < V; j++) for (let i = 0; i < C; i++) {
      if (!occ[i + C * (j + V * k)]) continue; let w = 1, h = 1, d = 1; while (i + w < C && occ[i + w + C * (j + V * k)]) w++;
      const row = (jj, kk) => { for (let q = 0; q < w; q++) if (!occ[i + q + C * (jj + V * kk)]) return false; return true; }; while (j + h < V && row(j + h, k)) h++;
      deep: while (k + d < K) { for (let q = 0; q < h; q++) if (!row(j + q, k + d)) break deep; d++; }
      for (let c = 0; c < d; c++) for (let b = 0; b < h; b++) occ.fill(0, i + C * (j + b + V * (k + c)), i + w + C * (j + b + V * (k + c)));
      out.push([ux(i), vy(j), k ? this.layerN(k) : -this.T / 2, ux(i + w), vy(j + h), k + d === K ? this.T / 2 : this.layerN(k + d)]);
    }
    return out;
  }
  /** Standalone mesh for a detached group of cells. */
  chunkMesh(mask) { nv = ni = 0; this.meshCells(mask, true); return finish(null); }
}
