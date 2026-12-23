import { Flag, type ElementStore } from '../shared/elements';
import { MATERIALS } from '../shared/materials';
import type { BondGraph } from './bonds';

const G = 9.81,
  E = 2.0e9;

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
  private readonly r: Float64Array;
  private readonly p: Float64Array;
  private readonly q: Float64Array;
  private readonly z: Float64Array;
  private readonly inv: Float32Array;
  private readonly inside: Uint8Array;
  nodes: number[] = [];
  private bonds: number[] = [];
  private kn = new Float64Array(0);
  private ks = new Float64Array(0);
  private kb = new Float64Array(0);
  private kt = new Float64Array(0);
  private geo = new Float64Array(0);
  private ia = new Int32Array(0);
  private ib = new Int32Array(0);
  private rz = 0;
  private target = 0;
  iter = 0;
  residual = 0;
  active = false;
  /** Extra load per element (N), e.g. rubble or a swaying bell. Optional. */
  readonly mass: Float32Array;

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
    this.inside = new Uint8Array(e.cap);
    this.mass = new Float32Array(e.cap);
  }

  /** Start solving for the given elements; everything else keeps its displacement. */
  begin(nodes: Iterable<number>): void {
    const { e, g } = this;
    for (const i of this.nodes) this.inside[i] = 0;
    this.nodes = [];
    for (const i of nodes)
      if (!(e.flags[i]! & Flag.Anchor) && !this.inside[i]) {
        this.inside[i] = 1;
        this.nodes.push(i);
      }
    const list: number[] = [];
    for (const i of this.nodes)
      for (let h = g.head[i]!; h >= 0; h = g.link(h)) {
        const k = h >> 1;
        if (!g.alive[k]) continue;
        const o = h & 1 ? g.a[k]! : g.b[k]!;
        if (!this.inside[o] || o < i) list.push(k);
      }
    this.bonds = list;
    const n = list.length;
    if (this.kn.length < n) {
      const c = Math.ceil(n * 1.3);
      this.kn = new Float64Array(c);
      this.ks = new Float64Array(c);
      this.kb = new Float64Array(c);
      this.kt = new Float64Array(c);
      this.geo = new Float64Array(c * 9);
      this.ia = new Int32Array(c);
      this.ib = new Int32Array(c);
    }
    for (let m = 0; m < n; m++) {
      const k = list[m]!,
        a = g.a[k]!,
        b = g.b[k]!,
        A = g.area[k]!,
        px = g.pt[k * 3]!,
        py = g.pt[k * 3 + 1]!,
        pz = g.pt[k * 3 + 2]!,
        o = m * 9;
      const ax = px - e.pos[a * 3]!,
        ay = py - e.pos[a * 3 + 1]!,
        az = pz - e.pos[a * 3 + 2]!,
        bx = px - e.pos[b * 3]!,
        by = py - e.pos[b * 3 + 1]!,
        bz = pz - e.pos[b * 3 + 2]!;
      const L = Math.max(0.08, Math.hypot(ax - bx, ay - by, az - bz)),
        ea = MATERIALS[e.mat[a]!]!.stiffness,
        eb = MATERIALS[e.mat[b]!]!.stiffness,
        K = ((E * 2 * ea * eb) / (ea + eb) / L) * (1 - 0.5 * g.dmg[k]!),
        crack = g.crack[k] ? 0.12 : 1;
      this.kn[m] = K * A;
      this.ks[m] = K * A * 0.4 * (g.crack[k] ? 0.6 : 1);
      this.kb[m] = (K * A * A * crack) / 12;
      this.kt[m] = (K * A * A * crack) / 15;
      this.geo[o] = g.nor[k * 3]!;
      this.geo[o + 1] = g.nor[k * 3 + 1]!;
      this.geo[o + 2] = g.nor[k * 3 + 2]!;
      this.geo[o + 3] = ax;
      this.geo[o + 4] = ay;
      this.geo[o + 5] = az;
      this.geo[o + 6] = bx;
      this.geo[o + 7] = by;
      this.geo[o + 8] = bz;
      this.ia[m] = a * 6;
      this.ib[m] = b * 6;
    }
    this.precondition();
    // Residual of the current state is the right-hand side of the correction.
    const { r, u, z, p } = this;
    let load = 0;
    for (const i of this.nodes) {
      const o = i * 6;
      for (let c = 0; c < 6; c++) r[o + c] = 0;
    }
    this.apply(u, r, -1);
    for (const i of this.nodes) {
      const w = this.mass[i]! * G;
      r[i * 6 + 1]! -= w;
      load += w * w;
    }
    this.rz = 0;
    for (const i of this.nodes) {
      this.solveBlock(i, r, z);
      const o = i * 6;
      for (let c = 0; c < 6; c++) {
        p[o + c] = z[o + c]!;
        this.rz += r[o + c]! * z[o + c]!;
      }
    }
    this.target = load * 4e-6 + 1e-9;
    this.iter = 0;
    this.active = this.nodes.length > 0;
  }

  /** out += sign * K x over the active bonds, accumulating only on active nodes. */
  private apply(x: Float64Array, out: Float64Array, sign: number): void {
    const { kn, ks, kb, kt, geo, ia, ib, inside } = this,
      n = this.bonds.length;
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
      const dx = x[b]! + sb * bz - sc * by - x[a]! - tb * az + tc * ay,
        dy = x[b + 1]! + sc * bx - sa * bz - x[a + 1]! - tc * ax + ta * az,
        dz = x[b + 2]! + sa * by - sb * bx - x[a + 2]! - ta * ay + tb * ax;
      const dn = dx * nx + dy * ny + dz * nz,
        k = ks[m]!,
        kd = (kn[m]! - k) * dn,
        fx = k * dx + kd * nx,
        fy = k * dy + kd * ny,
        fz = k * dz + kd * nz;
      const rx = sa - ta,
        ry = sb - tb,
        rz = sc - tc,
        rn = rx * nx + ry * ny + rz * nz,
        kk = kb[m]!,
        kr = (kt[m]! - kk) * rn,
        mx = kk * rx + kr * nx,
        my = kk * ry + kr * ny,
        mz = kk * rz + kr * nz;
      if (inside[b / 6]) {
        out[b]! += sign * fx;
        out[b + 1]! += sign * fy;
        out[b + 2]! += sign * fz;
        out[b + 3]! += sign * (by * fz - bz * fy + mx);
        out[b + 4]! += sign * (bz * fx - bx * fz + my);
        out[b + 5]! += sign * (bx * fy - by * fx + mz);
      }
      if (inside[a / 6]) {
        out[a]! -= sign * fx;
        out[a + 1]! -= sign * fy;
        out[a + 2]! -= sign * fz;
        out[a + 3]! -= sign * (ay * fz - az * fy + mx);
        out[a + 4]! -= sign * (az * fx - ax * fz + my);
        out[a + 5]! -= sign * (ax * fy - ay * fx + mz);
      }
    }
  }

  /** Invert the 6x6 diagonal block of every active node. */
  private precondition(): void {
    const D = this.inv,
      { kn, ks, kb, kt, geo, ia, ib, inside } = this;
    for (const i of this.nodes) D.fill(0, i * 36, i * 36 + 36);
    const T = [0, 0, 0, 0, 0, 0, 0, 0, 0],
      X = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let m = 0; m < this.bonds.length; m++)
      for (let s = 0; s < 2; s++) {
        const i = (s ? ib[m]! : ia[m]!) / 6;
        if (!inside[i]) continue;
        const o = m * 9,
          n = [geo[o]!, geo[o + 1]!, geo[o + 2]!],
          x = geo[o + 3 + s * 3]!,
          y = geo[o + 4 + s * 3]!,
          z = geo[o + 5 + s * 3]!,
          k = ks[m]!,
          dk = kn[m]! - k,
          kk = kb[m]!,
          dr = kt[m]! - kk,
          d = i * 36;
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) T[r * 3 + c] = dk * n[r]! * n[c]! + (r === c ? k : 0);
        // R maps rotation to displacement at the joint: w x r = R w.
        const R = [0, z, -y, -z, 0, x, y, -x, 0];
        for (let r = 0; r < 3; r++)
          for (let c = 0; c < 3; c++)
            X[r * 3 + c] = T[r * 3]! * R[c]! + T[r * 3 + 1]! * R[3 + c]! + T[r * 3 + 2]! * R[6 + c]!;
        for (let r = 0; r < 3; r++)
          for (let c = 0; c < 3; c++) {
            D[d + r * 6 + c]! += T[r * 3 + c]!;
            D[d + r * 6 + 3 + c]! += X[r * 3 + c]!;
            D[d + (3 + c) * 6 + r]! += X[r * 3 + c]!;
            D[d + (3 + r) * 6 + 3 + c]! +=
              R[r]! * X[c]! + R[3 + r]! * X[3 + c]! + R[6 + r]! * X[6 + c]! + dr * n[r]! * n[c]! + (r === c ? kk : 0);
          }
      }
    const A = new Float64Array(36),
      L = new Float64Array(36),
      I = new Float64Array(36);
    for (const i of this.nodes) {
      const d = i * 36;
      for (let c = 0; c < 36; c++) A[c] = D[d + c]!;
      let tr = 0;
      for (let c = 0; c < 6; c++) tr += A[c * 7]!;
      for (let c = 0; c < 6; c++) A[c * 7]! += tr * 1e-7 + 1e-3;
      L.fill(0);
      I.fill(0);
      for (let r = 0; r < 6; r++)
        for (let c = 0; c <= r; c++) {
          let s = A[r * 6 + c]!;
          for (let k = 0; k < c; k++) s -= L[r * 6 + k]! * L[c * 6 + k]!;
          L[r * 6 + c] = r === c ? Math.sqrt(Math.max(s, 1e-9)) : s / L[c * 7]!;
        }
      for (let c = 0; c < 6; c++) {
        const y = [0, 0, 0, 0, 0, 0];
        for (let r = 0; r < 6; r++) {
          let s = r === c ? 1 : 0;
          for (let k = 0; k < r; k++) s -= L[r * 6 + k]! * y[k]!;
          y[r] = s / L[r * 7]!;
        }
        for (let r = 5; r >= 0; r--) {
          let s = y[r]!;
          for (let k = r + 1; k < 6; k++) s -= L[k * 6 + r]! * I[k * 6 + c]!;
          I[r * 6 + c] = s / L[r * 7]!;
        }
      }
      for (let c = 0; c < 36; c++) D[d + c] = I[c]!;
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

  /** Iterate until converged or the budget runs out. Returns true when finished. */
  step(budgetMs: number, maxIter = 1200): boolean {
    if (!this.active) return true;
    const { u, r, p, q, z, nodes } = this,
      t0 = performance.now(),
      N = nodes.length;
    for (;;) {
      for (let k = 0; k < N; k++) {
        const o = nodes[k]! * 6;
        q[o] = 0;
        q[o + 1] = 0;
        q[o + 2] = 0;
        q[o + 3] = 0;
        q[o + 4] = 0;
        q[o + 5] = 0;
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
      if (!(pq > 0)) {
        this.active = false;
        return true;
      }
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
        rr += r[o]! * r[o]! + r[o + 1]! * r[o + 1]! + r[o + 2]! * r[o + 2]!;
        this.solveBlock(i, r, z);
        rz +=
          r[o]! * z[o]! +
          r[o + 1]! * z[o + 1]! +
          r[o + 2]! * z[o + 2]! +
          r[o + 3]! * z[o + 3]! +
          r[o + 4]! * z[o + 4]! +
          r[o + 5]! * z[o + 5]!;
      }
      const be = rz / this.rz;
      this.rz = rz;
      this.iter++;
      this.residual = rr;
      if (rr < this.target || this.iter >= maxIter) {
        this.active = false;
        return true;
      }
      for (let k = 0; k < N; k++) {
        const o = nodes[k]! * 6;
        for (let c = o; c < o + 6; c++) p[c] = z[c]! + be * p[c]!;
      }
      if (performance.now() - t0 > budgetMs) return false;
    }
  }

  /**
   * Load ratio (1 = failure) of every active bond. Masons build course by course, so
   * the standing castle carries plain compression only; bending and shear count from
   * the as-built state onwards.
   */
  evaluate(f: (bond: number, ratio: number, axial: number, tension: boolean) => void): void {
    const { u, u0, kn, ks, kb, kt, geo, ia, ib, g, e } = this,
      d = [0, 0, 0, 0, 0, 0];
    const rel = (v: Float64Array, a: number, b: number, o: number): void => {
      const ax = geo[o + 3]!,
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
    };
    for (let m = 0; m < this.bonds.length; m++) {
      const bond = this.bonds[m]!;
      if (!g.alive[bond]) continue;
      const a = ia[m]!,
        b = ib[m]!,
        o = m * 9,
        nx = geo[o]!,
        ny = geo[o + 1]!,
        nz = geo[o + 2]!;
      rel(u0, a, b, o);
      const N0 = kn[m]! * (d[0]! * nx + d[1]! * ny + d[2]! * nz),
        q0 = d[0]!,
        q1 = d[1]!,
        q2 = d[2]!,
        q3 = d[3]!,
        q4 = d[4]!,
        q5 = d[5]!;
      rel(u, a, b, o);
      const dx = d[0]! - q0,
        dy = d[1]! - q1,
        dz = d[2]! - q2,
        dn = dx * nx + dy * ny + dz * nz,
        N = Math.min(0, N0) + kn[m]! * dn;
      const sx = dx - dn * nx,
        sy = dy - dn * ny,
        sz = dz - dn * nz,
        V = ks[m]! * Math.sqrt(sx * sx + sy * sy + sz * sz),
        rx = d[3]! - q3,
        ry = d[4]! - q4,
        rz = d[5]! - q5,
        rn = rx * nx + ry * ny + rz * nz,
        M = kb[m]! * Math.sqrt(Math.max(0, rx * rx + ry * ry + rz * rz - rn * rn)),
        T = kt[m]! * Math.abs(rn);
      const A = g.area[bond]!,
        W = A * Math.sqrt(A),
        sn = N / A,
        sb = (6 * M) / W,
        tau = V / A + (4 * T) / W;
      const ma = MATERIALS[e.mat[a / 6]!]!,
        mb = MATERIALS[e.mat[b / 6]!]!,
        k = g.gain[bond]! * (1 - g.dmg[bond]!) + 1e-3,
        ft = Math.min(ma.tensile, mb.tensile) * k,
        fs = Math.min(ma.shear, mb.shear) * k,
        fc = Math.min(ma.compressive, mb.compressive) * k;
      const rt = (sn + sb) / ft,
        rs = tau / (fs + 0.6 * Math.max(0, -sn)),
        rc = (-sn + sb) / fc;
      f(bond, Math.max(rt, rs, rc), N, rt >= rs && rt >= rc);
    }
  }
}
