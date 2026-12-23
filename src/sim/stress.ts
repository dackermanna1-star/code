import { Flag, type ElementStore } from '../shared/elements';
import { MATERIALS } from '../shared/materials';
import type { BondGraph } from './bonds';

const G = 9.81,
  E = 2.0e9,
  /** Preparation work done between two looks at the clock. */
  BLOCK = 128;

/** What `step` works on next. */
const Phase = { Joints: 0, Blocks: 1, Residual: 2, Solve: 3 } as const;

/**
 * Static equilibrium of the bonded castle. Elements are rigid blocks, joints are
 * elastic patches with axial, shear and bending stiffness. A preconditioned
 * conjugate-gradient solve runs in small time slices over the region around
 * recent damage, starting from the last known displacements.
 */
export class StressSolver {
  /** Displacement and rotation per element, now and as built. */
  readonly u: Float64Array;
  readonly u0: Float64Array;
  /** Weight per element in kg. */
  readonly mass: Float32Array;
  nodes: number[] = [];
  iter = 0;
  residual = 0;
  active = false;

  private readonly r: Float64Array;
  private readonly p: Float64Array;
  private readonly q: Float64Array;
  private readonly z: Float64Array;
  /** Inverse 6x6 diagonal block per element, and the state of the joints it was made for. */
  private readonly inv: Float32Array;
  private readonly made: Int32Array;
  private readonly inside: Uint8Array;

  /** Active joints, packed for the solve: stiffness, normal and lever arms, element offsets. */
  private count = 0;
  private bonds = new Int32Array(0);
  private kn = new Float64Array(0);
  private ks = new Float64Array(0);
  private kb = new Float64Array(0);
  private kt = new Float64Array(0);
  private geo = new Float64Array(0);
  private ia = new Int32Array(0);
  private ib = new Int32Array(0);

  private phase: number = Phase.Joints;
  private at = 0;
  private rz = 0;
  private target = 0;

  constructor(
    private readonly e: ElementStore,
    private readonly g: BondGraph,
  ) {
    const n = e.cap * 6;
    this.u = new Float64Array(n);
    this.u0 = new Float64Array(n);
    this.r = new Float64Array(n);
    this.p = new Float64Array(n);
    this.q = new Float64Array(n);
    this.z = new Float64Array(n);
    this.inv = new Float32Array(e.cap * 36);
    this.made = new Int32Array(e.cap).fill(-1);
    this.inside = new Uint8Array(e.cap);
    this.mass = new Float32Array(e.cap);
  }

  /** Start solving for the given elements; everything else keeps its displacement. */
  begin(nodes: Iterable<number>): void {
    const { e, g, inside } = this;
    for (const i of this.nodes) inside[i] = 0;
    this.nodes = [];
    for (const i of nodes)
      if (!(e.flags[i]! & Flag.Anchor) && !inside[i]) {
        inside[i] = 1;
        this.nodes.push(i);
      }
    if (this.kn.length < g.n) this.reserve(g.n);
    this.count = this.at = this.iter = 0;
    this.phase = Phase.Joints;
    this.active = this.nodes.length > 0;
  }
  private reserve(n: number): void {
    this.bonds = new Int32Array(n);
    this.kn = new Float64Array(n);
    this.ks = new Float64Array(n);
    this.kb = new Float64Array(n);
    this.kt = new Float64Array(n);
    this.geo = new Float64Array(n * 9);
    this.ia = new Int32Array(n);
    this.ib = new Int32Array(n);
  }

  /** Continue until converged or the budget runs out. Returns true when finished. */
  step(budgetMs: number, maxIter = 1200): boolean {
    if (!this.active) return true;
    const end = performance.now() + budgetMs;
    while (this.phase !== Phase.Solve) if (!this.prepare(end)) return false;
    while (this.iterate(maxIter)) if (performance.now() > end) return false;
    this.active = false;
    return true;
  }

  // ------------------------------------------------------------ preparation

  /** One phase of setting up the equations; false when time ran out before it was complete. */
  private prepare(end: number): boolean {
    const { nodes, phase } = this;
    if (phase !== Phase.Residual) {
      while (this.at < nodes.length) {
        const stop = Math.min(nodes.length, this.at + BLOCK);
        if (phase === Phase.Joints) for (; this.at < stop; this.at++) this.gather(nodes[this.at]!);
        else for (; this.at < stop; this.at++) this.block(nodes[this.at]!);
        if (performance.now() > end) return false;
      }
    } else this.residue();
    this.phase++;
    this.at = 0;
    return performance.now() < end;
  }

  /** Add the joints of an element that are not on the list yet. */
  private gather(i: number): void {
    const { g, inside } = this;
    for (let h = g.head[i]!; h >= 0; h = g.link(h)) {
      const k = h >> 1;
      if (!g.alive[k]) continue;
      const o = h & 1 ? g.a[k]! : g.b[k]!;
      if (!inside[o] || o < i) this.pack(k);
    }
  }
  /** Stiffness of joint `k` along its normal, per unit of area. */
  private stiffness(k: number): number {
    const { e, g } = this,
      a = g.a[k]! * 3,
      b = g.b[k]! * 3,
      p = e.pos,
      L = Math.max(0.08, Math.hypot(p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!)),
      ea = MATERIALS[e.mat[g.a[k]!]!]!.stiffness,
      eb = MATERIALS[e.mat[g.b[k]!]!]!.stiffness;
    return ((E * 2 * ea * eb) / (ea + eb) / L) * (1 - 0.5 * g.dmg[k]!);
  }
  private pack(k: number): void {
    const { e, g, geo } = this,
      m = this.count++,
      a = g.a[k]!,
      b = g.b[k]!,
      A = g.area[k]!,
      K = this.stiffness(k),
      open = g.crack[k]!,
      bend = (K * A * A * (open ? 0.12 : 1)) / 12,
      o = m * 9;
    this.bonds[m] = k;
    this.kn[m] = K * A;
    this.ks[m] = K * A * (open ? 0.24 : 0.4);
    this.kb[m] = bend;
    this.kt[m] = bend * 0.8;
    for (let c = 0; c < 3; c++) {
      const p = g.pt[k * 3 + c]!;
      geo[o + c] = g.nor[k * 3 + c]!;
      geo[o + 3 + c] = p - e.pos[a * 3 + c]!;
      geo[o + 6 + c] = p - e.pos[b * 3 + c]!;
    }
    this.ia[m] = a * 6;
    this.ib[m] = b * 6;
  }

  private readonly D = new Float64Array(36);
  private readonly L = new Float64Array(36);
  private readonly y = new Float64Array(6);
  /** Invert the 6x6 diagonal block of an element, unless its joints are the same as last time. */
  private block(i: number): void {
    const { g, D } = this;
    let state = 0;
    for (let h = g.head[i]!; h >= 0; h = g.link(h)) if (g.alive[h >> 1]) state += g.crack[h >> 1] ? 257 : 1;
    if (state === this.made[i]) return;
    this.made[i] = state;
    D.fill(0);
    for (let h = g.head[i]!; h >= 0; h = g.link(h)) if (g.alive[h >> 1]) this.accumulate(h >> 1, i);
    this.invert(i * 36);
  }
  /** Add one joint to the lower triangle of the block of element `i`. */
  private accumulate(b: number, i: number): void {
    const { g, D } = this,
      pos = this.e.pos,
      A = g.area[b]!,
      K = this.stiffness(b),
      open = g.crack[b]!,
      k = K * A * (open ? 0.24 : 0.4),
      dk = K * A - k,
      kk = (K * A * A * (open ? 0.12 : 1)) / 12,
      dr = kk * -0.2,
      nx = g.nor[b * 3]!,
      ny = g.nor[b * 3 + 1]!,
      nz = g.nor[b * 3 + 2]!,
      x = g.pt[b * 3]! - pos[i * 3]!,
      y = g.pt[b * 3 + 1]! - pos[i * 3 + 1]!,
      z = g.pt[b * 3 + 2]! - pos[i * 3 + 2]!;
    // T: joint force per displacement. X = T R, where R turns a rotation into displacement at the joint.
    const t00 = k + dk * nx * nx,
      t01 = dk * nx * ny,
      t02 = dk * nx * nz,
      t11 = k + dk * ny * ny,
      t12 = dk * ny * nz,
      t22 = k + dk * nz * nz;
    const x00 = t02 * y - t01 * z,
      x01 = t00 * z - t02 * x,
      x02 = t01 * x - t00 * y,
      x10 = t12 * y - t11 * z,
      x11 = t01 * z - t12 * x,
      x12 = t11 * x - t01 * y,
      x20 = t22 * y - t12 * z,
      x21 = t02 * z - t22 * x,
      x22 = t12 * x - t02 * y;
    D[0]! += t00;
    D[6]! += t01;
    D[7]! += t11;
    D[12]! += t02;
    D[13]! += t12;
    D[14]! += t22;
    D[18]! += x00;
    D[19]! += x10;
    D[20]! += x20;
    D[24]! += x01;
    D[25]! += x11;
    D[26]! += x21;
    D[30]! += x02;
    D[31]! += x12;
    D[32]! += x22;
    D[21]! += y * x20 - z * x10 + kk + dr * nx * nx;
    D[27]! += z * x00 - x * x20 + dr * nx * ny;
    D[28]! += z * x01 - x * x21 + kk + dr * ny * ny;
    D[33]! += x * x10 - y * x00 + dr * nx * nz;
    D[34]! += x * x11 - y * x01 + dr * ny * nz;
    D[35]! += x * x12 - y * x02 + kk + dr * nz * nz;
  }
  /** Cholesky inverse of `D` into the block at `d`. */
  private invert(d: number): void {
    const { D, L, y, inv } = this;
    let tr = 0;
    for (let c = 0; c < 6; c++) tr += D[c * 7]!;
    for (let c = 0; c < 6; c++) D[c * 7]! += tr * 1e-7 + 1e-3;
    for (let r = 0; r < 6; r++)
      for (let c = 0; c <= r; c++) {
        let s = D[r * 6 + c]!;
        for (let k = 0; k < c; k++) s -= L[r * 6 + k]! * L[c * 6 + k]!;
        L[r * 6 + c] = r === c ? Math.sqrt(Math.max(s, 1e-9)) : s / L[c * 7]!;
      }
    for (let c = 0; c < 6; c++) {
      for (let r = 0; r < 6; r++) {
        let s = r === c ? 1 : 0;
        for (let k = c; k < r; k++) s -= L[r * 6 + k]! * y[k]!;
        y[r] = r < c ? 0 : s / L[r * 7]!;
      }
      for (let r = 5; r >= 0; r--) {
        let s = y[r]!;
        for (let k = r + 1; k < 6; k++) s -= L[k * 6 + r]! * inv[d + k * 6 + c]!;
        inv[d + r * 6 + c] = s / L[r * 7]!;
      }
    }
  }

  /** The residual of the current state is the right-hand side of the correction. */
  private residue(): void {
    const { r, u, z, p, nodes } = this;
    let load = 0;
    for (const i of nodes) for (let c = i * 6; c < i * 6 + 6; c++) r[c] = 0;
    this.apply(u, r, -1);
    this.rz = 0;
    for (const i of nodes) {
      const w = this.mass[i]! * G,
        o = i * 6;
      r[o + 1]! -= w;
      load += w * w;
      this.solveBlock(i, r, z);
      for (let c = o; c < o + 6; c++) {
        p[c] = z[c]!;
        this.rz += r[c]! * z[c]!;
      }
    }
    this.target = load * 4e-6 + 1e-9;
  }

  // ------------------------------------------------------------ solve

  /** out += sign * K x over the active joints, accumulating only on active elements. */
  private apply(x: Float64Array, out: Float64Array, sign: number): void {
    const { kn, ks, kb, kt, geo, ia, ib, inside } = this,
      n = this.count;
    for (let m = 0; m < n; m++) {
      const a = ia[m]!,
        b = ib[m]!,
        o = m * 9,
        nx = geo[o]!,
        ny = geo[o + 1]!,
        nz = geo[o + 2]!,
        ax = geo[o + 3]!,
        ay = geo[o + 4]!,
        az = geo[o + 5]!,
        bx = geo[o + 6]!,
        by = geo[o + 7]!,
        bz = geo[o + 8]!;
      const ta = x[a + 3]!,
        tb = x[a + 4]!,
        tc = x[a + 5]!,
        sa = x[b + 3]!,
        sb = x[b + 4]!,
        sc = x[b + 5]!;
      // Opening of the joint, and the force it answers with.
      const dx = x[b]! + sb * bz - sc * by - x[a]! - tb * az + tc * ay,
        dy = x[b + 1]! + sc * bx - sa * bz - x[a + 1]! - tc * ax + ta * az,
        dz = x[b + 2]! + sa * by - sb * bx - x[a + 2]! - ta * ay + tb * ax;
      const k = ks[m]!,
        kd = (kn[m]! - k) * (dx * nx + dy * ny + dz * nz),
        fx = (k * dx + kd * nx) * sign,
        fy = (k * dy + kd * ny) * sign,
        fz = (k * dz + kd * nz) * sign;
      const rx = sa - ta,
        ry = sb - tb,
        rz = sc - tc,
        kk = kb[m]!,
        kr = (kt[m]! - kk) * (rx * nx + ry * ny + rz * nz),
        mx = (kk * rx + kr * nx) * sign,
        my = (kk * ry + kr * ny) * sign,
        mz = (kk * rz + kr * nz) * sign;
      if (inside[b / 6]) {
        out[b]! += fx;
        out[b + 1]! += fy;
        out[b + 2]! += fz;
        out[b + 3]! += by * fz - bz * fy + mx;
        out[b + 4]! += bz * fx - bx * fz + my;
        out[b + 5]! += bx * fy - by * fx + mz;
      }
      if (inside[a / 6]) {
        out[a]! -= fx;
        out[a + 1]! -= fy;
        out[a + 2]! -= fz;
        out[a + 3]! -= ay * fz - az * fy + mx;
        out[a + 4]! -= az * fx - ax * fz + my;
        out[a + 5]! -= ax * fy - ay * fx + mz;
      }
    }
  }
  private solveBlock(i: number, r: Float64Array, z: Float64Array): void {
    const D = this.inv,
      d = i * 36,
      o = i * 6,
      a = r[o]!,
      b = r[o + 1]!,
      c = r[o + 2]!,
      e = r[o + 3]!,
      f = r[o + 4]!,
      g = r[o + 5]!;
    for (let k = 0; k < 6; k++) {
      const q = d + k * 6;
      z[o + k] = D[q]! * a + D[q + 1]! * b + D[q + 2]! * c + D[q + 3]! * e + D[q + 4]! * f + D[q + 5]! * g;
    }
  }

  /** One conjugate-gradient iteration; false when the solution is good enough. */
  private iterate(maxIter: number): boolean {
    const { u, r, p, q, z, nodes } = this,
      N = nodes.length;
    for (let k = 0; k < N; k++) {
      const o = nodes[k]! * 6;
      q[o] = q[o + 1] = q[o + 2] = q[o + 3] = q[o + 4] = q[o + 5] = 0;
    }
    this.apply(p, q, 1);
    let pq = 0;
    for (let k = 0; k < N; k++) {
      const o = nodes[k]! * 6;
      pq +=
        p[o]! * q[o]! +
        p[o + 1]! * q[o + 1]! +
        p[o + 2]! * q[o + 2]! +
        p[o + 3]! * q[o + 3]! +
        p[o + 4]! * q[o + 4]! +
        p[o + 5]! * q[o + 5]!;
    }
    if (!(pq > 0)) return false;
    const al = this.rz / pq;
    let rr = 0,
      rz = 0;
    for (let k = 0; k < N; k++) {
      const i = nodes[k]!,
        o = i * 6;
      for (let c = o; c < o + 6; c++) {
        u[c]! += al * p[c]!;
        r[c]! -= al * q[c]!;
      }
      this.solveBlock(i, r, z);
      const a = r[o]!,
        b = r[o + 1]!,
        c = r[o + 2]!;
      rr += a * a + b * b + c * c;
      rz +=
        a * z[o]! +
        b * z[o + 1]! +
        c * z[o + 2]! +
        r[o + 3]! * z[o + 3]! +
        r[o + 4]! * z[o + 4]! +
        r[o + 5]! * z[o + 5]!;
    }
    const be = rz / this.rz;
    this.rz = rz;
    this.iter++;
    this.residual = rr;
    if (rr < this.target || this.iter >= maxIter) return false;
    for (let k = 0; k < N; k++) {
      const o = nodes[k]! * 6;
      for (let c = o; c < o + 6; c++) p[c] = z[c]! + be * p[c]!;
    }
    return true;
  }

  // ------------------------------------------------------------ result

  /** Opening (0..2) and twist (3..5) of packed joint `m` under displacements `v`. */
  private opening(v: Float64Array, m: number, d: Float64Array): void {
    const { geo } = this,
      a = this.ia[m]!,
      b = this.ib[m]!,
      o = m * 9,
      ax = geo[o + 3]!,
      ay = geo[o + 4]!,
      az = geo[o + 5]!,
      bx = geo[o + 6]!,
      by = geo[o + 7]!,
      bz = geo[o + 8]!,
      ta = v[a + 3]!,
      tb = v[a + 4]!,
      tc = v[a + 5]!,
      sa = v[b + 3]!,
      sb = v[b + 4]!,
      sc = v[b + 5]!;
    d[0] = v[b]! + sb * bz - sc * by - v[a]! - tb * az + tc * ay;
    d[1] = v[b + 1]! + sc * bx - sa * bz - v[a + 1]! - tc * ax + ta * az;
    d[2] = v[b + 2]! + sa * by - sb * bx - v[a + 2]! - ta * ay + tb * ax;
    d[3] = sa - ta;
    d[4] = sb - tb;
    d[5] = sc - tc;
  }

  /**
   * Load ratio (1 = failure) of every active joint. Masons build course by course, so
   * the standing castle carries plain compression only; bending and shear count from
   * the as-built state onwards.
   */
  evaluate(f: (bond: number, ratio: number, axial: number, tension: boolean) => void): void {
    const { u, u0, kn, ks, kb, kt, geo, ia, ib, g, e } = this,
      was = new Float64Array(6),
      now = new Float64Array(6);
    for (let m = 0; m < this.count; m++) {
      const k = this.bonds[m]!;
      if (!g.alive[k]) continue;
      const o = m * 9,
        nx = geo[o]!,
        ny = geo[o + 1]!,
        nz = geo[o + 2]!;
      this.opening(u0, m, was);
      this.opening(u, m, now);
      const built = kn[m]! * (was[0]! * nx + was[1]! * ny + was[2]! * nz);
      for (let c = 0; c < 6; c++) now[c]! -= was[c]!;
      const [dx, dy, dz, rx, ry, rz] = now as unknown as [number, number, number, number, number, number],
        dn = dx * nx + dy * ny + dz * nz,
        rn = rx * nx + ry * ny + rz * nz,
        N = Math.min(0, built) + kn[m]! * dn,
        V = ks[m]! * Math.hypot(dx - dn * nx, dy - dn * ny, dz - dn * nz),
        M = kb[m]! * Math.sqrt(Math.max(0, rx * rx + ry * ry + rz * rz - rn * rn)),
        T = kt[m]! * Math.abs(rn);
      const A = g.area[k]!,
        W = A * Math.sqrt(A),
        axial = N / A,
        bending = (6 * M) / W,
        shear = V / A + (4 * T) / W;
      const a = MATERIALS[e.mat[ia[m]! / 6]!]!,
        b = MATERIALS[e.mat[ib[m]! / 6]!]!,
        left = g.gain[k]! * (1 - g.dmg[k]!) + 1e-3,
        tensile = Math.min(a.tensile, b.tensile) * left,
        cohesion = Math.min(a.shear, b.shear) * left,
        crushing = Math.min(a.compressive, b.compressive) * left;
      const rt = (axial + bending) / tensile,
        rs = shear / (cohesion + 0.6 * Math.max(0, -axial)),
        rc = (bending - axial) / crushing;
      f(k, Math.max(rt, rs, rc), N, rt >= rs && rt >= rc);
    }
  }
}
