/**
 * Architectural geometry builder. Everything it makes is merged into per-cell chunks that share one material,
 * carries metre-true texture coordinates, an evidence grade, and (by default) a simplified collision shape.
 */
import * as THREE from 'three';
import type { MaterialSet } from '../render/MaterialSet.ts';
import type { Evidence } from '../data/types.ts';
import { noise3, rng } from './noise.ts';

export type Lod = 'all' | 'near' | 'far';
export interface State {
  /** surface name from the world's material list */
  s: string;
  /** multiply colour (sRGB hex) on top of the surface tint */
  tint: string;
  /** evidence grade shown by the evidence lens */
  ev: Evidence;
  /** near = only drawn close to the visitor (small detail); far = stand-in drawn only at distance */
  lod: Lod;
  collide: boolean;
  /** edge rounding in metres */
  bevel: number;
  /** hand-made irregularity in metres (subdivides surfaces; use .01–.04 for mudbrick, plaster, rubble) */
  wobble: number;
  /** subdivision used with wobble */
  seg: number;
  /** −.5…+.5 added to roughness (negative = shinier / worn smooth) */
  rough: number;
  /** both sides visible (cloth, leaves, thin sheets) */
  ds: boolean;
  /** casts shadows */
  shadow: boolean;
}
type V3 = [number, number, number];
export interface At { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: number; sx?: number; sy?: number; sz?: number }
export interface BoxOpts { /** centre of the base */ x?: number; y?: number; z?: number; ry?: number; rx?: number; rz?: number; /** taper: top size multiplier (battered walls) */ taper?: number; taperZ?: number; /** skip faces: any of 'x+ x- y+ y- z+ z-' */ skip?: string; /** rotate texture 90° (wood grain) */ rot?: boolean; /** random texture offset (separate pieces of wood/stone) */ rnd?: boolean; /** y is the centre, not the base */ mid?: boolean }
export interface Opening { /** distance from wall start to opening centre */ at: number; w: number; h: number; sill?: number; /** round-arched head */ arch?: boolean; /** lintel piece of another surface */ lintel?: { s: string; h: number; over?: number; tint?: string; out?: number }; }
export interface WallOpts { h: number; t: number; y?: number; openings?: Opening[]; /** height at the end, for sloping tops */ h2?: number; /** extend each end so that corners meet */ ext?: number; ext2?: number; /** top narrower than base */ batter?: number; cap?: boolean }

class Bucket {
  pos = new Float32Array(3072 * 3); nor = new Int8Array(3072 * 4); uv = new Float32Array(3072 * 2); col = new Uint8Array(3072 * 4); lay = new Uint8Array(3072 * 4); idx = new Uint32Array(9216); n = 0; m = 0;
  grow(v: number, i: number) {
    if (this.n + v > this.pos.length / 3) { const c = Math.max(this.pos.length / 3 * 2, this.n + v); const g = <T extends Float32Array | Int8Array | Uint8Array>(a: T, k: number): T => { const b = new (a.constructor as any)(c * k); b.set(a); return b; }; this.pos = g(this.pos, 3); this.nor = g(this.nor, 4); this.uv = g(this.uv, 2); this.col = g(this.col, 4); this.lay = g(this.lay, 4); }
    if (this.m + i > this.idx.length) { const b = new Uint32Array(Math.max(this.idx.length * 2, this.m + i)); b.set(this.idx); this.idx = b; }
  }
}
export interface Chunk { mesh: THREE.Mesh; lod: Lod; center: THREE.Vector3; radius: number }
/** Reusable piece of geometry: build once with `b.proto(...)`, then `b.stamp(...)` it anywhere. */
export interface Proto { P: number[]; N: number[]; U: number[]; C: number[]; L: number[]; I: number[]; box: THREE.Box3; ds: boolean }

const tmpC = new THREE.Color();
export class Builder {
  st: State = { s: '', tint: '#ffffff', ev: 'B', lod: 'all', collide: true, bevel: 0.012, wobble: 0, seg: 0.6, rough: 0, ds: false, shadow: true };
  private M = new THREE.Matrix4(); private stack: THREE.Matrix4[] = []; private NM = new THREE.Matrix3();
  private buckets = new Map<string, Bucket>(); private cp: number[] = []; private ci: number[] = [];
  private rec: Proto | null = null; private r = rng(7); cell = 34; tris = 0;
  constructor(public mats: MaterialSet) { this.st.s = mats.names[0]; }

  /* ---------------------------------------------------------------- state */
  /** Run `fn` with temporary settings. */
  with(o: Partial<State>, fn: () => void) { const old = this.st; this.st = { ...old, ...o }; fn(); this.st = old; return this; }
  set(o: Partial<State>) { Object.assign(this.st, o); return this; }
  /** Run `fn` in a moved / rotated / scaled frame. Angles in radians. */
  at(o: At, fn: () => void) { this.stack.push(this.M.clone()); this.M.multiply(mat(o)); this.NM.getNormalMatrix(this.M); fn(); this.M.copy(this.stack.pop()); this.NM.getNormalMatrix(this.M); return this; }
  /** Current frame → world. */
  world(x: number, y: number, z: number) { return new THREE.Vector3(x, y, z).applyMatrix4(this.M); }
  get matrix() { return this.M; }

  /* ---------------------------------------------------------------- raw emit */
  /** positions/normals/uvs in the current frame; uv in metres. */
  raw(P: ArrayLike<number>, N: ArrayLike<number>, U: ArrayLike<number>, I: ArrayLike<number>, o: { base?: number; collide?: boolean; tints?: ArrayLike<number>; /** uv axis that runs along the piece, so wood grain can follow it */ along?: 'u' | 'v' } = {}) {
    const st = this.st, li = this.mats.index(st.s), gr = this.mats.grain(li);
    if (o.along && gr && gr !== o.along) { const W = new Float32Array(U.length); for (let i = 0; i < U.length; i += 2) { W[i] = U[i + 1]; W[i + 1] = U[i]; } U = W; }
    const ev = 'ABCD'.indexOf(st.ev) + 1, rb = Math.round((st.rough + 0.5) * 255), nv = P.length / 3; tmpC.set(st.tint); const tr = tmpC.r, tg = tmpC.g, tb = tmpC.b;
    if (this.rec) {
      const R = this.rec, b0 = R.P.length / 3; const v = new THREE.Vector3(), e = this.M.elements, flip = this.M.determinant() < 0;
      for (let i = 0; i < nv; i++) { v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).applyMatrix4(this.M); R.P.push(v.x, v.y, v.z); R.box.expandByPoint(v); v.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]).applyMatrix3(this.NM).normalize(); R.N.push(v.x, v.y, v.z); R.U.push(U[i * 2], U[i * 2 + 1]); const k = o.tints ? o.tints[i] : 1; R.C.push(tr * k, tg * k, tb * k); R.L.push(li, ev, rb); }
      for (let i = 0; i < I.length; i += 3) flip ? R.I.push(I[i] + b0, I[i + 2] + b0, I[i + 1] + b0) : R.I.push(I[i] + b0, I[i + 1] + b0, I[i + 2] + b0);
      void e; if (st.ds) R.ds = true; return;
    }
    const t = this.mats.baseTintSafe(li), e = this.M.elements; let cx = 0, cz = 0; for (let i = 0; i < nv; i++) { cx += P[i * 3]; cz += P[i * 3 + 2]; } const cyv = P[1]; cx /= nv; cz /= nv; const wx = e[0] * cx + e[4] * cyv + e[8] * cz + e[12], wz = e[2] * cx + e[6] * cyv + e[10] * cz + e[14];
    const key = Math.floor(wx / this.cell) + ',' + Math.floor(wz / this.cell) + '|' + st.lod + (st.ds ? 'd' : 's') + (st.shadow ? '1' : '0'); let b = this.buckets.get(key); if (!b) this.buckets.set(key, b = new Bucket()); b.grow(nv, I.length);
    const v = new THREE.Vector3(), n = new THREE.Vector3(), by = o.base ?? null; let y0 = 1e9; const n0 = b.n; const enc = (x: number) => Math.min(255, Math.round(Math.sqrt(Math.max(x, 0) / 4) * 255));
    for (let i = 0; i < nv; i++) {
      v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).applyMatrix4(this.M); n.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]).applyMatrix3(this.NM).normalize();
      if (st.wobble > 0) wobble(v, n, st.wobble);
      const j = b.n + i; b.pos[j * 3] = v.x; b.pos[j * 3 + 1] = v.y; b.pos[j * 3 + 2] = v.z; if (v.y < y0) y0 = v.y;
      b.nor[j * 4] = Math.round(n.x * 127); b.nor[j * 4 + 1] = Math.round(n.y * 127); b.nor[j * 4 + 2] = Math.round(n.z * 127);
      b.uv[j * 2] = U[i * 2]; b.uv[j * 2 + 1] = U[i * 2 + 1]; const k = o.tints ? o.tints[i] : 1;
      b.col[j * 4] = enc(t.r * tr * k); b.col[j * 4 + 1] = enc(t.g * tg * k); b.col[j * 4 + 2] = enc(t.b * tb * k); b.lay[j * 4] = li; b.lay[j * 4 + 1] = ev; b.lay[j * 4 + 2] = rb;
    }
    if (by !== null) y0 = by + this.M.elements[13]; for (let i = 0; i < nv; i++) b.col[(n0 + i) * 4 + 3] = Math.max(0, Math.min(255, Math.round((b.pos[(n0 + i) * 3 + 1] - y0) / 8 * 255)));
    const flip = this.M.determinant() < 0; for (let i = 0; i < I.length; i += 3) { b.idx[b.m++] = I[i] + n0; b.idx[b.m++] = I[flip ? i + 2 : i + 1] + n0; b.idx[b.m++] = I[flip ? i + 1 : i + 2] + n0; }
    b.n += nv; this.tris += I.length / 3; if (o.collide ?? st.collide) this.collider(P, I);
  }
  /** Add triangles to the collision mesh only (current frame). */
  collider(P: ArrayLike<number>, I: ArrayLike<number>) { if (this.rec) return; const b = this.cp.length / 3, v = new THREE.Vector3(); for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(this.M); this.cp.push(v.x, v.y, v.z); } for (let i = 0; i < I.length; i++) this.ci.push(I[i] + b); }
  /** Invisible collision box, base-centred. */
  blocker(w: number, h: number, d: number, o: BoxOpts = {}) { const f = () => { const x = w / 2, z = d / 2; this.collider([-x, 0, -z, x, 0, -z, x, 0, z, -x, 0, z, -x, h, -z, x, h, -z, x, h, z, -x, h, z], BOXI); }; this.at({ x: o.x, y: (o.y ?? 0) - (o.mid ? h / 2 : 0), z: o.z, ry: o.ry, rx: o.rx, rz: o.rz }, f); return this; }

  /* ---------------------------------------------------------------- primitives */
  /** Box with softly rounded edges. Origin = centre of the base (or the centre with `mid`). */
  box(w: number, h: number, d: number, o: BoxOpts = {}) {
    const st = this.st; const bv = Math.min(st.bevel, w * 0.3, h * 0.3, d * 0.3);
    const f = () => {
      const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = []; const tx = o.taper ?? 1, tz = o.taperZ ?? tx; const hx = w / 2, hz = d / 2; const ru = o.rnd ? this.r() * 7 : 0, rv = o.rnd ? this.r() * 7 : 0; const ox = o.rnd ? ru : o.x ?? 0, oy = o.rnd ? rv : o.y ?? 0, oz = o.rnd ? ru * 0.7 : o.z ?? 0;
      const ns = (l: number) => st.wobble > 0 ? Math.max(1, Math.min(40, Math.round(l / st.seg))) : 1; const nx = ns(w), ny = ns(h), nz = ns(d); const skip = o.skip ?? '';
      const grid: Record<string, number[][]> = {}; const gr = o.rot === undefined ? this.mats.grain(this.mats.index(st.s)) : undefined, L = h >= w && h >= d ? 1 : w >= d ? 0 : 2;
      const face = (id: string, n: V3, a: 0 | 1 | 2, b: 0 | 1 | 2, na: number, nb: number) => {
        const s = n[0] + n[1] + n[2], c = (3 - a - b) as 0 | 1 | 2; const H: V3 = [hx, h / 2, hz]; const rows: number[][] = [];
        for (let j = 0; j <= nb; j++) { const row: number[] = []; for (let i = 0; i <= na; i++) { const q: V3 = [0, 0, 0]; q[a] = (i / na * 2 - 1) * (H[a] - bv); q[b] = (j / nb * 2 - 1) * (H[b] - bv); q[c] = s * H[c]; const yt = (q[1] + h / 2) / h; const kx = 1 + (tx - 1) * yt, kz = 1 + (tz - 1) * yt; row.push(P.length / 3); P.push(q[0] * kx, q[1] + h / 2, q[2] * kz); N.push(...n); const c3: V3 = [q[0] + ox, q[1] + h / 2 + oy, q[2] + oz]; const u = a === 1 ? c3[b] : c3[a], v = a === 1 ? c3[a] : c3[b]; const uu = id[0] === 'y' ? c3[0] : u, vv = id[0] === 'y' ? c3[2] : v; if (gr) { const al = L === c ? (H[a] > H[b] ? a : b) : L, ac = al === a ? b : a; gr === 'u' ? U.push(c3[al], c3[ac]) : U.push(c3[ac], c3[al]); } else o.rot ? U.push(vv, uu) : U.push(uu, vv); } rows.push(row); }
        grid[id] = rows; if (skip.includes(id)) return; for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const A = rows[j][i], B = rows[j][i + 1], C = rows[j + 1][i + 1], D = rows[j + 1][i]; const ccw = quadCCW(P, A, B, C, n); ccw ? I.push(A, B, C, A, C, D) : I.push(A, C, B, A, D, C); }
      };
      face('z+', [0, 0, 1], 0, 1, nx, ny); face('z-', [0, 0, -1], 0, 1, nx, ny); face('x+', [1, 0, 0], 2, 1, nz, ny); face('x-', [-1, 0, 0], 2, 1, nz, ny); face('y+', [0, 1, 0], 0, 2, nx, nz); face('y-', [0, -1, 0], 0, 2, nx, nz);
      if (bv > 0.0005) {
        const col = (g: number[][], i: number) => g.map(r => r[i < 0 ? r.length - 1 : 0]), rowOf = (g: number[][], j: number) => g[j < 0 ? g.length - 1 : 0];
        const strip = (a: number[], b: number[], f1: string, f2: string) => { if (skip.includes(f1) || skip.includes(f2)) return; for (let i = 0; i + 1 < a.length; i++) { const A = a[i], B = a[i + 1], C = b[i + 1], D = b[i]; const nn: V3 = [N[A * 3] + N[D * 3], N[A * 3 + 1] + N[D * 3 + 1], N[A * 3 + 2] + N[D * 3 + 2]]; quadCCW(P, A, B, C, nn) ? I.push(A, B, C, A, C, D) : I.push(A, C, B, A, D, C); } };
        const g = grid; strip(col(g['z+'], -1), col(g['x+'], -1), 'z+', 'x+'); strip(col(g['z+'], 0), col(g['x-'], -1), 'z+', 'x-'); strip(col(g['z-'], -1), col(g['x+'], 0), 'z-', 'x+'); strip(col(g['z-'], 0), col(g['x-'], 0), 'z-', 'x-');
        strip(rowOf(g['z+'], -1), rowOf(g['y+'], -1), 'z+', 'y+'); strip(rowOf(g['z-'], -1), rowOf(g['y+'], 0), 'z-', 'y+'); strip(rowOf(g['x+'], -1), col(g['y+'], -1), 'x+', 'y+'); strip(rowOf(g['x-'], -1), col(g['y+'], 0), 'x-', 'y+');
        strip(rowOf(g['z+'], 0), rowOf(g['y-'], -1), 'z+', 'y-'); strip(rowOf(g['z-'], 0), rowOf(g['y-'], 0), 'z-', 'y-'); strip(rowOf(g['x+'], 0), col(g['y-'], -1), 'x+', 'y-'); strip(rowOf(g['x-'], 0), col(g['y-'], 0), 'x-', 'y-');
        const cor = (a: number, b: number, c: number) => { const nn: V3 = [0, 1, 2].map(k => N[a * 3 + k] + N[b * 3 + k] + N[c * 3 + k]) as V3; quadCCW(P, a, b, c, nn) ? I.push(a, b, c) : I.push(a, c, b); }; if (!skip) for (const sx of [0, -1]) for (const sy of [0, -1]) for (const sz of [0, -1]) { const fz = g[sz ? 'z+' : 'z-'], fx = g[sx ? 'x+' : 'x-'], fy = g[sy ? 'y+' : 'y-']; const pick = (q: number[][], i: number, j: number) => { const r = q[j < 0 ? q.length - 1 : 0]; return r[i < 0 ? r.length - 1 : 0]; }; cor(pick(fz, sx, sy), pick(fx, sz, sy), pick(fy, sx, sz)); }
      }
      this.raw(P, N, U, I, { collide: false });
      if (st.collide && !this.rec) { const a = hx * tx, c = hz * tz; this.collider([-hx, 0, -hz, hx, 0, -hz, hx, 0, hz, -hx, 0, hz, -a, h, -c, a, h, -c, a, h, c, -a, h, c], BOXI); }
    };
    this.at({ x: o.x, y: (o.y ?? 0) - (o.mid ? h / 2 : 0), z: o.z, ry: o.ry, rx: o.rx, rz: o.rz }, f); return this;
  }
  /** Beam between two points with a rectangular section (w across, h vertical). */
  beam(a: V3, b: V3, w: number, h: number, o: { rnd?: boolean; roll?: number } = {}) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B); const ry = Math.atan2(B.x - A.x, B.z - A.z), rx = -Math.asin((B.y - A.y) / L); this.stack.push(this.M.clone()); this.M.multiply(new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, o.roll ?? 0, 'YXZ')), new THREE.Vector3(1, 1, 1))); this.NM.getNormalMatrix(this.M); this.box(w, h, L, { mid: true, rnd: o.rnd ?? true }); this.M.copy(this.stack.pop()); this.NM.getNormalMatrix(this.M); return this; }

  /** Straight wall from a to b (x,z) with rectangular or arched openings. Ends are square; use `ext` to overlap corners. */
  wall(a: [number, number], b: [number, number], o: WallOpts) {
    const L0 = Math.hypot(b[0] - a[0], b[1] - a[1]), e1 = o.ext ?? 0, e2 = o.ext2 ?? e1; const ry = -Math.atan2(b[1] - a[1], b[0] - a[0]); const ops = (o.openings ?? []).slice().sort((p, q) => p.at - q.at);
    this.at({ x: a[0], y: o.y ?? 0, z: a[1], ry }, () => {
      const X0 = -e1, X1 = L0 + e2, hh = (x: number) => o.h + ((o.h2 ?? o.h) - o.h) * Math.min(1, Math.max(0, x / L0)); const st = this.st, bv = Math.min(st.bevel, o.t * 0.25), hw = o.t / 2, bat = o.batter ?? 1, Hm = Math.max(o.h, o.h2 ?? o.h);
      // one continuous skin: a grid whose lines pass through every opening edge, so plaster runs unbroken around doors and windows
      const H: { l: number; r: number; y0: number; y1: number }[] = []; for (const p of ops) { const l = p.at - p.w / 2, r = p.at + p.w / 2, y0 = p.sill ?? 0; H.push({ l, r, y0, y1: y0 + p.h + (p.arch ? p.w / 2 : 0) + (p.lintel ? p.lintel.h : 0) }); }
      const lines = (v: number[], lo: number, hi: number) => { const q = [...new Set(v.filter(x => x > lo + 1e-4 && x < hi - 1e-4).concat(lo, hi).map(x => +x.toFixed(4)))].sort((m, n) => m - n); if (!st.wobble) return q; const out: number[] = []; for (let i = 0; i + 1 < q.length; i++) { const n = Math.max(1, Math.round((q[i + 1] - q[i]) / st.seg)); for (let k = 0; k < n; k++) out.push(q[i] + (q[i + 1] - q[i]) * k / n); } out.push(q[q.length - 1]); return out; };
      const xs = lines([X0 + bv, X1 - bv, ...H.flatMap(h => [h.l - bv, h.l, h.r, h.r + bv])], X0, X1), ys = lines([Hm - bv, ...H.flatMap(h => [h.y0 - bv, h.y0, h.y1, h.y1 + bv])], 0, Hm); const inH = (x: number, y: number) => H.some(h => x > h.l && x < h.r && y > h.y0 && y < h.y1);
      const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = []; const nx = xs.length, ny = ys.length; const Y = (i: number, j: number) => ys[j] * hh(xs[i]) / Hm; const edge = (x: number, y: number) => { if (x < X0 + 1e-4 || x > X1 - 1e-4 || y > Hm - 1e-4) return true; return H.some(h => x > h.l - 1e-4 && x < h.r + 1e-4 && y > h.y0 - 1e-4 && y < h.y1 + 1e-4); }; const zAt = (i: number, j: number) => { const f = ys[j] / Hm; return hw * (1 + (bat - 1) * f) - (edge(xs[i], ys[j]) ? bv : 0); };
      for (const sd of [1, -1]) { const b0 = P.length / 3; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { P.push(xs[i], Y(i, j), sd * zAt(i, j)); let ax = 0, ay = 0; if (edge(xs[i], ys[j])) { const x = xs[i], y = ys[j]; if (x < X0 + 1e-4) ax = -1; else if (x > X1 - 1e-4) ax = 1; if (y > Hm - 1e-4) ay = 1; for (const h of H) { if (Math.abs(x - h.l) < 1e-3 && y > h.y0 - 1e-3 && y < h.y1 + 1e-3) ax = 1; if (Math.abs(x - h.r) < 1e-3 && y > h.y0 - 1e-3 && y < h.y1 + 1e-3) ax = -1; if (Math.abs(y - h.y1) < 1e-3 && x > h.l - 1e-3 && x < h.r + 1e-3) ay = -1; if (Math.abs(y - h.y0) < 1e-3 && h.y0 > 0 && x > h.l - 1e-3 && x < h.r + 1e-3) ay = 1; } } const l = Math.hypot(ax, ay, 1); N.push(ax * 0.9 / l, ay * 0.9 / l, sd / l); U.push(xs[i] * 1, Y(i, j)); } for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) { if (inH((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2)) continue; const A = b0 + j * nx + i, B = A + 1, C = B + nx, D = A + nx; sd > 0 ? I.push(A, B, C, A, C, D) : I.push(A, C, B, A, D, C); } }
      // edges: top, ends and reveals
      const rib = (pts: [number, number, number][], n: V3) => { const b0 = P.length / 3; let d = 0; pts.forEach((q, i) => { if (i) d += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]); for (const sd of [1, -1]) { P.push(q[0], q[1], sd * q[2]); N.push(...n); const vert = Math.abs(n[0]) > 0.5; U.push(vert ? sd * q[2] : q[0], vert ? q[1] : sd * q[2]); } if (i) { const k = b0 + i * 2; quadCCW(P, k - 2, k - 1, k + 1, n) ? I.push(k - 2, k - 1, k + 1, k - 2, k + 1, k) : I.push(k - 2, k + 1, k - 1, k - 2, k, k + 1); } }); };
      const col = (x: number, y0: number, y1: number, n: V3) => { const i = xs.findIndex(v => Math.abs(v - x) < 1e-3); if (i < 0) return; rib(ys.map((y, j) => [y, j] as const).filter(([y]) => y >= y0 - 1e-3 && y <= y1 + 1e-3).map(([, j]) => [xs[i], Y(i, j), zAt(i, j)] as [number, number, number]), n); }; const row = (y: number, x0: number, x1: number, n: V3) => { const j = ys.findIndex(v => Math.abs(v - y) < 1e-3); if (j < 0) return; rib(xs.map((x, i) => [x, i] as const).filter(([x]) => x >= x0 - 1e-3 && x <= x1 + 1e-3).map(([, i]) => [xs[i], Y(i, j), zAt(i, j)] as [number, number, number]), n); };
      col(X0, 0, Hm, [-1, 0, 0]); col(X1, 0, Hm, [1, 0, 0]); row(Hm, X0, X1, [0, 1, 0]); for (const h of H) { col(h.l, h.y0, h.y1, [1, 0, 0]); col(h.r, h.y0, h.y1, [-1, 0, 0]); if (h.y1 < Hm - 1e-3) row(h.y1, h.l, h.r, [0, -1, 0]); if (h.y0 > 0) row(h.y0, h.l, h.r, [0, 1, 0]); }
      this.raw(P, N, U, I, { collide: false, base: 0 });
      ops.forEach((p, k) => { const h = H[k], y1 = (p.sill ?? 0) + p.h; if (p.arch) { const R = p.w / 2, n = 14; for (const sd of [-1, 1]) { const pts: [number, number][] = [[p.at + sd * R, y1]]; for (let i = 0; i <= n / 2; i++) pts.push([p.at + sd * Math.cos(i / n * Math.PI) * R, y1 + Math.sin(i / n * Math.PI) * R]); pts.push([p.at + sd * R, y1 + R]); this.prism(pts.slice(1), o.t - 0.002, { z: -o.t / 2 + 0.001 }); } } if (p.lintel) { const L = p.lintel, ov = L.over ?? 0.15; this.with({ s: L.s, tint: L.tint ?? '#ffffff', wobble: Math.min(st.wobble, 0.01) }, () => this.box(p.w + ov * 2, L.h, o.t + (L.out ?? 0.02), { x: p.at, y: y1 + (p.arch ? p.w / 2 : 0), rnd: true })); } void h; });
      if (st.collide && !this.rec) { let x = X0; const blk = (x0: number, x1: number, y0: number, yt: number) => { if (x1 - x0 > 0.01 && yt - y0 > 0.01) this.blocker(x1 - x0, yt - y0, o.t, { x: (x0 + x1) / 2, y: y0 }); }; for (const h of H) { blk(x, h.l, 0, Math.min(hh(x), hh(h.l))); blk(h.l, h.r, 0, h.y0); blk(h.l, h.r, h.y1, Math.min(hh(h.l), hh(h.r))); x = h.r; } blk(x, X1, 0, Math.min(hh(x), hh(X1))); }
    }); return this;
  }
  /** Extrude a 2D outline (x,y) along z by depth. Counter-clockwise; concave is fine; optional holes. */
  prism(pts: [number, number][], depth: number, o: { x?: number; y?: number; z?: number; ry?: number; holes?: [number, number][][]; smooth?: boolean } = {}) {
    this.at(o, () => { const C = pts.map(p => new THREE.Vector2(...p)); if (THREE.ShapeUtils.isClockWise(C)) C.reverse(); const H = (o.holes ?? []).map(h => { const q = h.map(p => new THREE.Vector2(...p)); if (!THREE.ShapeUtils.isClockWise(q)) q.reverse(); return q; }); const F = THREE.ShapeUtils.triangulateShape(C, H); const all = [...C, ...H.flat()]; const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [];
      for (const s of [1, 0]) { const b = P.length / 3; for (const v of all) { P.push(v.x, v.y, s * depth); N.push(0, 0, s ? 1 : -1); U.push(v.x, v.y); } for (const f of F) s ? I.push(b + f[0], b + f[1], b + f[2]) : I.push(b + f[0], b + f[2], b + f[1]); }
      for (const ring of [C, ...H]) { let acc = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; const dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1e-6; const nx = dy / l, ny = -dx / l; let n1: [number, number] = [nx, ny], n2: [number, number] = [nx, ny]; if (o.smooth) { const pr = ring[(i + ring.length - 1) % ring.length], nn = ring[(i + 2) % ring.length]; const sm = (a: THREE.Vector2, b2: THREE.Vector2): [number, number] => { const ex = b2.x - a.x, ey = b2.y - a.y, m = Math.hypot(ex, ey) || 1; const x = nx + ey / m, y = ny - ex / m, k = Math.hypot(x, y) || 1; return [x / k, y / k]; }; n1 = sm(pr, p); n2 = sm(q, nn); } const b = P.length / 3; P.push(p.x, p.y, 0, q.x, q.y, 0, q.x, q.y, depth, p.x, p.y, depth); N.push(...n1, 0, ...n2, 0, ...n2, 0, ...n1, 0); const horiz = Math.abs(ny) > 0.7; if (horiz) U.push(p.x, 0, q.x, 0, q.x, depth, p.x, depth); else U.push(0, p.y, 0, q.y, depth, q.y, depth, p.y); void acc; acc += l; I.push(b, b + 1, b + 2, b, b + 2, b + 3); } }
      this.raw(P, N, U, I); }); return this;
  }
  /** Vertical prism over a ground polygon (x,z) from y0 up by h: floors, platforms, odd-shaped plinths. */
  slab(pts: [number, number][], h: number, o: { y?: number } = {}) { this.at({ y: (o.y ?? 0), rx: -Math.PI / 2 }, () => this.prism(pts.map(p => [p[0], -p[1]] as [number, number]), h)); return this; }
  /** Flat quad from four corners (counter-clockwise seen from the front). */
  quad(a: V3, b: V3, c: V3, d: V3, o: { nu?: number; nv?: number; sag?: number; uv?: [number, number] } = {}) {
    const nu = o.nu ?? (this.st.wobble ? Math.max(1, Math.round(dist(a, b) / this.st.seg)) : 1), nv = o.nv ?? (this.st.wobble ? Math.max(1, Math.round(dist(a, d) / this.st.seg)) : 1); const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = []; const lu = dist(a, b), lv = dist(a, d); const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), D = new THREE.Vector3(...d); const n = B.clone().sub(A).cross(D.clone().sub(A)).normalize();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv; const q = [0, 1, 2].map(k => (a[k] * (1 - s) + b[k] * s) * (1 - t) + (d[k] * (1 - s) + c[k] * s) * t); if (o.sag) q[1] -= o.sag * 4 * s * (1 - s) * (0.5 + 2 * t * (1 - t)); P.push(...q); N.push(n.x, n.y, n.z); U.push(s * lu + (o.uv?.[0] ?? 0), t * lv + (o.uv?.[1] ?? 0)); if (i && j) { const k = P.length / 3 - 1, w = nu + 1; I.push(k - w - 1, k - w, k, k - w - 1, k, k - 1); } }
    if (o.sag) smoothNormals(P, N, I); this.raw(P, N, U, I); return this;
  }
  /** Surface of revolution. profile = [radius, y][] from bottom to top. Collider is a simple cylinder. */
  lathe(profile: [number, number][], seg = 16, o: { smooth?: boolean; a0?: number; a1?: number; collide?: boolean; flutes?: number; fluteDepth?: number } = {}) {
    const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = []; const a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2; let run = 0; const sharp = 0.82; const pr: { r: number; y: number; nr: number; ny: number; v: number }[] = []; const segN = (i: number) => { const dr = profile[i + 1][0] - profile[i][0], dy = profile[i + 1][1] - profile[i][1], l = Math.hypot(dr, dy) || 1e-6; return [dy / l, -dr / l, l]; };
    for (let i = 0; i < profile.length; i++) { const A = i > 0 ? segN(i - 1) : null, B = i + 1 < profile.length ? segN(i) : null; if (i > 0) run += A[2]; const [r, y] = profile[i]; if (A && B && (o.smooth === false || A[0] * B[0] + A[1] * B[1] < sharp)) { pr.push({ r, y, nr: A[0], ny: A[1], v: run }, { r, y, nr: B[0], ny: B[1], v: run }); } else { const n = A && B ? [A[0] + B[0], A[1] + B[1]] : (A ?? B); const l = Math.hypot(n[0], n[1]) || 1; pr.push({ r, y, nr: n[0] / l, ny: n[1] / l, v: run }); } }
    const rm = Math.max(...profile.map(p => p[0])); const fl = o.flutes ?? 0, n = fl ? fl * 4 : seg;
    for (let j = 0; j < pr.length; j++) for (let i = 0; i <= n; i++) { const t = a0 + (a1 - a0) * i / n; let r = pr[j].r, tt = 0; if (fl) { const ph = i % 4; const dep = (o.fluteDepth ?? 0.09) * r * (ph === 0 ? 0 : ph === 2 ? 1 : 0.72); r -= dep; tt = ph === 1 ? 0.75 : ph === 3 ? -0.75 : 0; } const c = Math.cos(t), s = Math.sin(t); P.push(c * r, pr[j].y, -s * r); const nc = c * pr[j].nr + s * tt, ns = s * pr[j].nr - c * tt; const l = Math.hypot(nc, ns, pr[j].ny) || 1; N.push(nc / l, pr[j].ny / l, -ns / l); U.push((t - a0) * rm, pr[j].v); }
    const w = n + 1; for (let j = 0; j + 1 < pr.length; j++) { if (pr[j].r === pr[j + 1].r && pr[j].y === pr[j + 1].y) continue; for (let i = 0; i < n; i++) { const a = j * w + i; I.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); } }
    this.raw(P, N, U, I, { along: 'v', collide: false }); if (o.collide ?? this.st.collide) { const y0 = Math.min(...profile.map(p => p[1])), y1 = Math.max(...profile.map(p => p[1])); const cp: number[] = [], ci: number[] = []; for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI * 2; cp.push(Math.cos(t) * rm, y0, -Math.sin(t) * rm, Math.cos(t) * rm, y1, -Math.sin(t) * rm); const a = i * 2, b = (i * 2 + 2) % 16; ci.push(a, b, b + 1, a, b + 1, a + 1); if (i > 1) ci.push(1, i * 2 - 1, i * 2 + 1); } this.collider(cp, ci); } return this;
  }
  cyl(r0: number, r1: number, h: number, seg = 12, o: { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; open?: boolean; collide?: boolean } = {}) { const b = Math.min(this.st.bevel, h * 0.2, r0 * 0.3); this.at(o, () => this.lathe(o.open ? [[r0, 0], [r1, h]] : [[0, 0], [r0 - b, 0], [r0, b], [r1, h - b], [Math.max(r1 - b, 0), h], [0, h]], seg, { collide: o.collide })); return this; }
  sphere(r: number, o: At & { seg?: number; collide?: boolean } = {}) { const n = o.seg ?? 10; this.at(o, () => this.lathe(Array.from({ length: n + 1 }, (_, i) => [Math.max(0, Math.sin(i / n * Math.PI) * r), -Math.cos(i / n * Math.PI) * r] as [number, number]), n * 2, { collide: o.collide })); return this; }
  /** Round tube through points (poles, branches, ropes, pipes). Radius constant or per point. */
  tube(pts: V3[], r: number | number[], seg = 6, o: { caps?: boolean; collide?: boolean } = {}) {
    const V = pts.map(p => new THREE.Vector3(...p)); const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = []; let acc = 0; const T = V.map((v, i) => V[Math.min(i + 1, V.length - 1)].clone().sub(V[Math.max(i - 1, 0)]).normalize()); let n = Math.abs(T[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0); n = n.clone().sub(T[0].clone().multiplyScalar(n.dot(T[0]))).normalize(); const R = (i: number) => typeof r === 'number' ? r : r[i];
    for (let i = 0; i < V.length; i++) { if (i) { acc += V[i].distanceTo(V[i - 1]); n = n.clone().sub(T[i].clone().multiplyScalar(n.dot(T[i]))).normalize(); } const b = new THREE.Vector3().crossVectors(T[i], n); for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); const d = n.clone().multiplyScalar(c).addScaledVector(b, s); P.push(V[i].x + d.x * R(i), V[i].y + d.y * R(i), V[i].z + d.z * R(i)); N.push(d.x, d.y, d.z); U.push(a * (typeof r === 'number' ? r : r[0]), acc); } }
    const w = seg + 1; for (let i = 0; i + 1 < V.length; i++) for (let k = 0; k < seg; k++) { const a = i * w + k; I.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); }
    if (o.caps !== false) for (const e of [0, V.length - 1]) { const b = P.length / 3, d = e ? T[e] : T[0].clone().negate(); P.push(V[e].x, V[e].y, V[e].z); N.push(d.x, d.y, d.z); U.push(0, 0); for (let k = 0; k <= seg; k++) { const q = (e * w + k) * 3; P.push(P[q], P[q + 1], P[q + 2]); N.push(d.x, d.y, d.z); U.push(P[q] - V[e].x, P[q + 2] - V[e].z); if (k) e ? I.push(b, b + k, b + k + 1) : I.push(b, b + k + 1, b + k); } }
    this.raw(P, N, U, I, { along: 'v', collide: o.collide ?? false }); return this;
  }
  /** Any three.js geometry (its uv is scaled by uvScale to metres). */
  mesh(g: THREE.BufferGeometry, o: At & { uvScale?: number; collide?: boolean | 'box' } = {}) { const p = g.getAttribute('position'), n = g.getAttribute('normal') ?? (g.computeVertexNormals(), g.getAttribute('normal')), u = g.getAttribute('uv'); const k = o.uvScale ?? 1; const P: number[] = [], N: number[] = [], U: number[] = []; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); U.push(u ? u.getX(i) * k : p.getX(i), u ? u.getY(i) * k : p.getY(i) + p.getZ(i)); } const I = g.index ? Array.from(g.index.array) : P.map((_, i) => i).slice(0, p.count); this.at(o, () => { this.raw(P, N, U, I, { collide: o.collide === true }); if (o.collide === 'box') { g.computeBoundingBox(); const b = g.boundingBox; this.blocker(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z, { x: (b.max.x + b.min.x) / 2, y: b.min.y, z: (b.max.z + b.min.z) / 2 }); } }); return this; }

  /* ---------------------------------------------------------------- prototypes */
  /** Record geometry once (in its own local frame) for repeated stamping. */
  proto(fn: () => void): Proto { const M = this.M.clone(), rec = this.rec; this.M.identity(); this.NM.identity(); const R: Proto = { P: [], N: [], U: [], C: [], L: [], I: [], box: new THREE.Box3(), ds: false }; this.rec = R; fn(); this.rec = rec; this.M.copy(M); this.NM.getNormalMatrix(this.M); return R; }
  /** Place a prototype. `tint` multiplies; `collide:'box'` adds its bounding box to the collision mesh. */
  stamp(p: Proto, o: At & { tint?: string; collide?: 'box' | false } = {}) {
    this.at(o, () => {
      // split by surface is unnecessary: layer is per vertex. Emit directly with per-vertex attributes.
      if (this.rec) { const R = this.rec, b0 = R.P.length / 3, v = new THREE.Vector3(); for (let i = 0; i < p.P.length; i += 3) { v.set(p.P[i], p.P[i + 1], p.P[i + 2]).applyMatrix4(this.M); R.P.push(v.x, v.y, v.z); R.box.expandByPoint(v); v.set(p.N[i], p.N[i + 1], p.N[i + 2]).applyMatrix3(this.NM).normalize(); R.N.push(v.x, v.y, v.z); } for (const k of ['U', 'C', 'L'] as const) for (const x of p[k]) R[k].push(x); for (const i of p.I) R.I.push(i + b0); return; }
      const st = this.st, nv = p.P.length / 3; tmpC.set(o.tint ?? '#ffffff'); const e = this.M.elements; const key = Math.floor(e[12] / this.cell) + ',' + Math.floor(e[14] / this.cell) + '|' + st.lod + (p.ds || st.ds ? 'd' : 's') + (st.shadow ? '1' : '0'); let b = this.buckets.get(key); if (!b) this.buckets.set(key, b = new Bucket()); b.grow(nv, p.I.length); const v = new THREE.Vector3(), n0 = b.n; const enc = (x: number) => Math.min(255, Math.round(Math.sqrt(Math.max(x, 0) / 4) * 255)); const ru = this.r() * 3, rv = this.r() * 3; const evo = 'ABCD'.indexOf(st.ev) + 1;
      for (let i = 0; i < nv; i++) { const j = n0 + i; v.set(p.P[i * 3], p.P[i * 3 + 1], p.P[i * 3 + 2]).applyMatrix4(this.M); b.pos[j * 3] = v.x; b.pos[j * 3 + 1] = v.y; b.pos[j * 3 + 2] = v.z; b.col[j * 4 + 3] = Math.max(0, Math.min(255, Math.round((v.y - e[13]) / 8 * 255))); v.set(p.N[i * 3], p.N[i * 3 + 1], p.N[i * 3 + 2]).applyMatrix3(this.NM).normalize(); b.nor[j * 4] = Math.round(v.x * 127); b.nor[j * 4 + 1] = Math.round(v.y * 127); b.nor[j * 4 + 2] = Math.round(v.z * 127); b.uv[j * 2] = p.U[i * 2] + ru; b.uv[j * 2 + 1] = p.U[i * 2 + 1] + rv; const t = this.mats.baseTintSafe(p.L[i * 3]); b.col[j * 4] = enc(t.r * p.C[i * 3] * tmpC.r); b.col[j * 4 + 1] = enc(t.g * p.C[i * 3 + 1] * tmpC.g); b.col[j * 4 + 2] = enc(t.b * p.C[i * 3 + 2] * tmpC.b); b.lay[j * 4] = p.L[i * 3]; b.lay[j * 4 + 1] = evo; b.lay[j * 4 + 2] = p.L[i * 3 + 2]; }
      for (let i = 0; i < p.I.length; i++) b.idx[b.m++] = p.I[i] + n0; b.n += nv; this.tris += p.I.length / 3;
      if (o.collide === 'box') { const B = p.box; this.blocker(B.max.x - B.min.x, B.max.y - B.min.y, B.max.z - B.min.z, { x: (B.max.x + B.min.x) / 2, y: B.min.y, z: (B.max.z + B.min.z) / 2 }); }
    }); return this;
  }
  /** Standalone mesh from a prototype, for things that move (doors, shutters, carts). */
  object(p: Proto): THREE.Mesh { const sub = new Builder(this.mats); sub.cell = 1e6; sub.st = { ...this.st, collide: false }; sub.stamp(p); const c = sub.finish(); const m = c.chunks[0].mesh; m.frustumCulled = true; return m; }

  /* ---------------------------------------------------------------- finish */
  finish() {
    const chunks: Chunk[] = [];
    for (const [key, b] of this.buckets) {
      if (!b.m) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(b.pos.slice(0, b.n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(b.nor.slice(0, b.n * 4), 4, true)); g.setAttribute('aUv', new THREE.BufferAttribute(b.uv.slice(0, b.n * 2), 2)); g.setAttribute('color', new THREE.BufferAttribute(b.col.slice(0, b.n * 4), 4, true)); g.setAttribute('aLayer', new THREE.BufferAttribute(b.lay.slice(0, b.n * 4), 4, false));
      g.setIndex(new THREE.BufferAttribute(b.n < 65536 ? new Uint16Array(b.idx.subarray(0, b.m)) : b.idx.slice(0, b.m), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
      const fl = key.split('|')[1]; const lod = fl.slice(0, -2) as Lod; const m = new THREE.Mesh(g, fl.at(-2) === 'd' ? this.mats.materialDS : this.mats.material); m.castShadow = fl.at(-1) === '1' && lod !== 'far'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'chunk ' + key; if (lod === 'all') m.layers.enable(2);
      chunks.push({ mesh: m, lod, center: g.boundingSphere.center.clone(), radius: g.boundingSphere.radius });
    }
    this.buckets.clear(); return { chunks, collider: { position: new Float32Array(this.cp), index: new Uint32Array(this.ci) } };
  }
}
const BOXI = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 5, 1, 0, 4, 5, 1, 6, 2, 1, 5, 6, 2, 7, 3, 2, 6, 7, 3, 4, 0, 3, 7, 4];
function quadCCW(P: number[], a: number, b: number, c: number, n: V3) { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; return (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] > 0; }
function dist(a: V3, b: V3) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
export function mat(o: At) { const s = o.s ?? 1; return new THREE.Matrix4().compose(new THREE.Vector3(o.x ?? 0, o.y ?? 0, o.z ?? 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')), new THREE.Vector3(s * (o.sx ?? 1), s * (o.sy ?? 1), s * (o.sz ?? 1))); }
function disp(x: number, y: number, z: number) { return noise3(x * 1.35, y * 1.35, z * 1.35) * 0.65 + noise3(x * 3.7 + 9, y * 3.7, z * 3.7) * 0.35; }
function wobble(v: THREE.Vector3, n: THREE.Vector3, a: number) { const x = v.x, y = v.y, z = v.z, e = 0.12; const d = disp(x, y, z); const gx = (disp(x + e, y, z) - d) / e, gy = (disp(x, y + e, z) - d) / e, gz = (disp(x, y, z + e) - d) / e; const k = a * 0.8; const dn = gx * n.x + gy * n.y + gz * n.z; const px = gx - dn * n.x, py = gy - dn * n.y, pz = gz - dn * n.z; v.x += d * a; v.y += disp(x + 31, y, z) * a * 0.5; v.z += disp(x, y, z + 57) * a; n.set(n.x - px * k, n.y - py * k, n.z - pz * k).normalize(); }
export function smoothNormals(P: number[], N: number[], I: number[]) { N.fill(0); const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < I.length; i += 3) { a.fromArray(P, I[i] * 3); b.fromArray(P, I[i + 1] * 3).sub(a); c.fromArray(P, I[i + 2] * 3).sub(a); b.cross(c); for (let k = 0; k < 3; k++) { N[I[i + k] * 3] += b.x; N[I[i + k] * 3 + 1] += b.y; N[I[i + k] * 3 + 2] += b.z; } } for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } }
