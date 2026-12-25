// Rigid-body solver written for this game.
//
// Maximal-coordinate, sub-stepped sequential impulses ("soft step": solve with
// bias -> integrate -> relax without bias). Muscles are implicit, torque-limited
// angular springs that live inside the same solver as the contacts, so a punch
// that lands really does fight the muscles behind the guard.
import { type V3, type Q4, qrot, qirot, qconj, qmul, qlog, clamp } from './math.ts';

export class Body {
  id = 0;
  p: V3 = [0, 0, 0]; q: Q4 = [0, 0, 0, 1];
  v: V3 = [0, 0, 0]; w: V3 = [0, 0, 0];
  f: V3 = [0, 0, 0]; t: V3 = [0, 0, 0];      // external force / torque for this tick
  im: number; ii: V3;                        // inverse mass / local inverse inertia
  I = new Float64Array(6);                   // world inverse inertia: xx xy xz yy yz zz
  linDamp = 0.02; angDamp = 0.25;
  gravity = 1; asleep = false;
  tag = 0;                                   // owner index (0/1 fighters, 2 props, -1 world)
  constructor(public mass: number, public inertia: V3) {
    this.im = mass > 0 ? 1 / mass : 0;
    this.ii = mass > 0 ? [1 / inertia[0], 1 / inertia[1], 1 / inertia[2]] : [0, 0, 0];
  }
  updateInertia() {
    const [x, y, z, w] = this.q, [a, b, c] = this.ii, I = this.I;
    const r00 = 1 - 2 * (y * y + z * z), r01 = 2 * (x * y - w * z), r02 = 2 * (x * z + w * y);
    const r10 = 2 * (x * y + w * z), r11 = 1 - 2 * (x * x + z * z), r12 = 2 * (y * z - w * x);
    const r20 = 2 * (x * z - w * y), r21 = 2 * (y * z + w * x), r22 = 1 - 2 * (x * x + y * y);
    I[0] = r00 * r00 * a + r01 * r01 * b + r02 * r02 * c;
    I[1] = r00 * r10 * a + r01 * r11 * b + r02 * r12 * c;
    I[2] = r00 * r20 * a + r01 * r21 * b + r02 * r22 * c;
    I[3] = r10 * r10 * a + r11 * r11 * b + r12 * r12 * c;
    I[4] = r10 * r20 * a + r11 * r21 * b + r12 * r22 * c;
    I[5] = r20 * r20 * a + r21 * r21 * b + r22 * r22 * c;
  }
  toWorld(l: V3): V3 { const r = qrot(this.q, l); return [this.p[0] + r[0], this.p[1] + r[1], this.p[2] + r[2]]; }
  toLocal(w: V3): V3 { return qirot(this.q, [w[0] - this.p[0], w[1] - this.p[1], w[2] - this.p[2]]); }
  velAt(w: V3): V3 {
    const x = w[0] - this.p[0], y = w[1] - this.p[1], z = w[2] - this.p[2], o = this.w;
    return [this.v[0] + o[1] * z - o[2] * y, this.v[1] + o[2] * x - o[0] * z, this.v[2] + o[0] * y - o[1] * x];
  }
  addForce(f: V3) { this.f[0] += f[0]; this.f[1] += f[1]; this.f[2] += f[2]; }
  addForceAt(f: V3, at: V3) {
    this.addForce(f); const x = at[0] - this.p[0], y = at[1] - this.p[1], z = at[2] - this.p[2];
    this.t[0] += y * f[2] - z * f[1]; this.t[1] += z * f[0] - x * f[2]; this.t[2] += x * f[1] - y * f[0];
  }
  addTorque(t: V3) { this.t[0] += t[0]; this.t[1] += t[1]; this.t[2] += t[2]; }
  impulse(j: V3, at: V3) { applyImp(this, at[0] - this.p[0], at[1] - this.p[1], at[2] - this.p[2], j[0], j[1], j[2], 1); }
}

function applyImp(b: Body, rx: number, ry: number, rz: number, jx: number, jy: number, jz: number, s: number) {
  const m = b.im * s, v = b.v, w = b.w, I = b.I;
  v[0] += jx * m; v[1] += jy * m; v[2] += jz * m;
  const tx = (ry * jz - rz * jy) * s, ty = (rz * jx - rx * jz) * s, tz = (rx * jy - ry * jx) * s;
  w[0] += I[0] * tx + I[1] * ty + I[2] * tz; w[1] += I[1] * tx + I[3] * ty + I[4] * tz; w[2] += I[2] * tx + I[4] * ty + I[5] * tz;
}
function applyAng(b: Body, tx: number, ty: number, tz: number, s: number) {
  const w = b.w, I = b.I; tx *= s; ty *= s; tz *= s;
  w[0] += I[0] * tx + I[1] * ty + I[2] * tz; w[1] += I[1] * tx + I[3] * ty + I[4] * tz; w[2] += I[2] * tx + I[4] * ty + I[5] * tz;
}
/** Adds the point-constraint mass matrix of one body to a symmetric 3x3 (xx xy xz yy yz zz). */
function addPointK(K: Float64Array, b: Body, x: number, y: number, z: number) {
  const I = b.I, m = b.im;
  // K = m*1 - [r]x I [r]x
  const a00 = I[1] * z - I[2] * y, a01 = I[2] * x - I[0] * z, a02 = I[0] * y - I[1] * x;
  const a10 = I[3] * z - I[4] * y, a11 = I[4] * x - I[1] * z, a12 = I[1] * y - I[3] * x;
  const a20 = I[4] * z - I[5] * y, a21 = I[5] * x - I[2] * z, a22 = I[2] * y - I[4] * x;
  K[0] += m + z * a10 - y * a20; K[1] += z * a11 - y * a21; K[2] += z * a12 - y * a22;
  K[3] += m + x * a21 - z * a01; K[4] += x * a22 - z * a02; K[5] += m + y * a02 - x * a12;
}
function invSym(K: Float64Array, o: Float64Array) {
  const [a, b, c, d, e, f] = K as unknown as number[];
  const A = d * f - e * e, B = c * e - b * f, C = b * e - c * d; let det = a * A + b * B + c * C; det = det !== 0 ? 1 / det : 0;
  o[0] = A * det; o[1] = B * det; o[2] = C * det; o[3] = (a * f - c * c) * det; o[4] = (b * c - a * e) * det; o[5] = (a * d - b * b) * det;
}

export interface JointDef {
  a: Body; b: Body; la: V3; lb: V3; name: string;
  hinge?: boolean;                 // hinge about local X; otherwise ball
  min: V3; max: V3;                // hinge: x only. ball: x,z swing range, y twist range
}
/** Ball or hinge joint with anatomical limits and an implicit muscle drive. */
export class Joint {
  a: Body; b: Body; la: V3; lb: V3; hinge: boolean; min: V3; max: V3; name: string;
  target: Q4 = [0, 0, 0, 1]; wt: V3 = [0, 0, 0];           // drive target (b relative to a), feed-forward (world)
  kp = 0; kd = 1; maxT = 0;                                // N*m/rad, N*m*s/rad, N*m
  load = 0;                                                // |muscle torque| of the last tick, N*m
  strain = 0;                                              // limit impulse of the last tick, N*m*s
  private j: V3 = [0, 0, 0]; private jd: V3 = [0, 0, 0]; private jh = [0, 0]; private jl = [0, 0];
  private ra: V3 = [0, 0, 0]; private rb: V3 = [0, 0, 0]; private bias: V3 = [0, 0, 0];
  private K = new Float64Array(6); private M = new Float64Array(6); private D = new Float64Array(6);
  private derr: V3 = [0, 0, 0]; private gam = 0; private bet = 0;
  private h1: V3 = [0, 0, 0]; private h2: V3 = [0, 0, 0]; private hb = [0, 0]; private hm = [0, 0];
  private lax: V3[] = [[0, 0, 0], [0, 0, 0]]; private lc = [0, 0]; private lm = [0, 0]; private lon = [false, false];
  constructor(d: JointDef) { this.a = d.a; this.b = d.b; this.la = d.la; this.lb = d.lb; this.hinge = !!d.hinge; this.min = d.min; this.max = d.max; this.name = d.name; }

  prepare(h: number) {
    const { a, b, ra, rb, K, M } = this;
    const A = qrot(a.q, this.la), B = qrot(b.q, this.lb);
    ra[0] = A[0]; ra[1] = A[1]; ra[2] = A[2]; rb[0] = B[0]; rb[1] = B[1]; rb[2] = B[2];
    K.fill(0); addPointK(K, a, A[0], A[1], A[2]); addPointK(K, b, B[0], B[1], B[2]); invSym(K, M);
    const k = 0.2 / h;
    for (let i = 0; i < 3; i++) this.bias[i] = clamp((b.p[i] + B[i] - a.p[i] - A[i]) * k, -6, 6);
    const rel = qmul(qconj(a.q), b.q);
    // muscle drive
    if (this.maxT > 0 && this.kp > 0) {
      const e = qlog(qmul(rel, qconj(this.target))), ew = qrot(a.q, e); // error of b past its target, world
      this.derr[0] = ew[0]; this.derr[1] = ew[1]; this.derr[2] = ew[2];
      const s = h * (this.kd + h * this.kp); this.gam = 1 / s; this.bet = h * this.kp / (this.kd + h * this.kp) / h;
      const I = a.I, J = b.I, g = this.gam;
      K[0] = I[0] + J[0] + g; K[1] = I[1] + J[1]; K[2] = I[2] + J[2]; K[3] = I[3] + J[3] + g; K[4] = I[4] + J[4]; K[5] = I[5] + J[5] + g;
      invSym(K, this.D);
    } else this.jd[0] = this.jd[1] = this.jd[2] = 0;
    // limits
    this.lon[0] = this.lon[1] = false;
    if (this.hinge) {
      const xa = qrot(a.q, [1, 0, 0]), xb = qrot(b.q, [1, 0, 0]);
      const y = qrot(a.q, [0, 1, 0]), z = qrot(a.q, [0, 0, 1]);
      const cx = xa[1] * xb[2] - xa[2] * xb[1], cy = xa[2] * xb[0] - xa[0] * xb[2], cz = xa[0] * xb[1] - xa[1] * xb[0];
      this.h1 = y; this.h2 = z;
      this.hb[0] = clamp((cx * y[0] + cy * y[1] + cz * y[2]) * k, -12, 12); this.hb[1] = clamp((cx * z[0] + cy * z[1] + cz * z[2]) * k, -12, 12);
      this.hm[0] = 1 / angK(a, b, y); this.hm[1] = 1 / angK(a, b, z);
      const ang = 2 * Math.atan2(rel[0], rel[3]); const an = ang > Math.PI ? ang - 2 * Math.PI : ang < -Math.PI ? ang + 2 * Math.PI : ang;
      if (an < this.min[0]) this.setLimit(0, [-xa[0], -xa[1], -xa[2]], this.min[0] - an);
      else if (an > this.max[0]) this.setLimit(0, xa, an - this.max[0]);
    } else {
      // swing-twist about local Y (the bone axis)
      const tl = Math.hypot(rel[1], rel[3]);
      if (tl > 1e-4) {
        const tw: Q4 = [0, rel[1] / tl, 0, rel[3] / tl], sw = qmul(rel, qconj(tw)), s = qlog(sw);
        const lx = s[0] > 0 ? this.max[0] : -this.min[0], lz = s[2] > 0 ? this.max[2] : -this.min[2];
        const e = Math.hypot(s[0] / lx, s[2] / lz), th = Math.hypot(s[0], s[2]);
        if (e > 1 && th > 1e-4) { const ax = qrot(a.q, [s[0] / th, 0, s[2] / th]); this.setLimit(0, ax, th - th / e); }
        let ty = 2 * Math.atan2(tw[1], tw[3]); if (ty > Math.PI) ty -= 2 * Math.PI; if (ty < -Math.PI) ty += 2 * Math.PI;
        const yb = qrot(b.q, [0, 1, 0]);
        if (th < 2.4) { if (ty < this.min[1]) this.setLimit(1, [-yb[0], -yb[1], -yb[2]], this.min[1] - ty); else if (ty > this.max[1]) this.setLimit(1, yb, ty - this.max[1]); }
      }
    }
    for (let i = 0; i < 2; i++) if (!this.lon[i]) this.jl[i] = 0;
  }
  private setLimit(i: number, ax: V3, c: number) { this.lon[i] = true; this.lax[i] = ax; this.lc[i] = c; this.lm[i] = 1 / angK(this.a, this.b, ax); }
  warm() {
    const { a, b, ra, rb, j, jd } = this;
    applyImp(a, ra[0], ra[1], ra[2], j[0], j[1], j[2], -1); applyImp(b, rb[0], rb[1], rb[2], j[0], j[1], j[2], 1);
    let x = jd[0], y = jd[1], z = jd[2];
    if (this.hinge) { const { h1, h2, jh } = this; x += h1[0] * jh[0] + h2[0] * jh[1]; y += h1[1] * jh[0] + h2[1] * jh[1]; z += h1[2] * jh[0] + h2[2] * jh[1]; }
    for (let i = 0; i < 2; i++) if (this.lon[i]) { const l = this.lax[i], s = this.jl[i]; x -= l[0] * s; y -= l[1] * s; z -= l[2] * s; }
    applyAng(a, x, y, z, -1); applyAng(b, x, y, z, 1);
  }
  solve(h: number, bias: boolean) {
    const { a, b, ra, rb, M, j } = this;
    // muscle
    if (this.maxT > 0 && this.kp > 0) {
      const jd = this.jd, D = this.D, e = this.derr, bt = this.bet, g = this.gam;
      const cx = -(b.w[0] - a.w[0] - this.wt[0] + bt * e[0] + g * jd[0]), cy = -(b.w[1] - a.w[1] - this.wt[1] + bt * e[1] + g * jd[1]), cz = -(b.w[2] - a.w[2] - this.wt[2] + bt * e[2] + g * jd[2]);
      let nx = jd[0] + D[0] * cx + D[1] * cy + D[2] * cz, ny = jd[1] + D[1] * cx + D[3] * cy + D[4] * cz, nz = jd[2] + D[2] * cx + D[4] * cy + D[5] * cz;
      const l = Math.hypot(nx, ny, nz), m = this.maxT * h; if (l > m) { const s = m / l; nx *= s; ny *= s; nz *= s; }
      const dx = nx - jd[0], dy = ny - jd[1], dz = nz - jd[2]; jd[0] = nx; jd[1] = ny; jd[2] = nz;
      applyAng(a, dx, dy, dz, -1); applyAng(b, dx, dy, dz, 1);
    }
    if (this.hinge) for (let i = 0; i < 2; i++) {
      const x = i ? this.h2 : this.h1, rv = (b.w[0] - a.w[0]) * x[0] + (b.w[1] - a.w[1]) * x[1] + (b.w[2] - a.w[2]) * x[2];
      const l = -(rv + (bias ? this.hb[i] : 0)) * this.hm[i]; this.jh[i] += l;
      applyAng(a, x[0] * l, x[1] * l, x[2] * l, -1); applyAng(b, x[0] * l, x[1] * l, x[2] * l, 1);
    }
    for (let i = 0; i < 2; i++) if (this.lon[i]) {
      const x = this.lax[i], rv = (b.w[0] - a.w[0]) * x[0] + (b.w[1] - a.w[1]) * x[1] + (b.w[2] - a.w[2]) * x[2];
      const o = this.jl[i], n = Math.max(0, o + (rv + (bias ? Math.min(this.lc[i] * 0.12 / h, 8) : 0)) * this.lm[i]), l = o - n; this.jl[i] = n;
      applyAng(a, x[0] * l, x[1] * l, x[2] * l, -1); applyAng(b, x[0] * l, x[1] * l, x[2] * l, 1);
    }
    // point
    const av = a.v, aw = a.w, bv = b.v, bw = b.w, s = bias ? 1 : 0;
    const cx = -(bv[0] + bw[1] * rb[2] - bw[2] * rb[1] - av[0] - aw[1] * ra[2] + aw[2] * ra[1] + s * this.bias[0]);
    const cy = -(bv[1] + bw[2] * rb[0] - bw[0] * rb[2] - av[1] - aw[2] * ra[0] + aw[0] * ra[2] + s * this.bias[1]);
    const cz = -(bv[2] + bw[0] * rb[1] - bw[1] * rb[0] - av[2] - aw[0] * ra[1] + aw[1] * ra[0] + s * this.bias[2]);
    const x = M[0] * cx + M[1] * cy + M[2] * cz, y = M[1] * cx + M[3] * cy + M[4] * cz, z = M[2] * cx + M[4] * cy + M[5] * cz;
    j[0] += x; j[1] += y; j[2] += z;
    applyImp(a, ra[0], ra[1], ra[2], x, y, z, -1); applyImp(b, rb[0], rb[1], rb[2], x, y, z, 1);
  }
  finish(h: number) { this.load = Math.hypot(this.jd[0], this.jd[1], this.jd[2]) / h; this.strain = this.jl[0] + this.jl[1]; }
  reset() { this.j = [0, 0, 0]; this.jd = [0, 0, 0]; this.jh = [0, 0]; this.jl = [0, 0]; }
}
function angK(a: Body, b: Body, n: V3) {
  const s = (I: Float64Array) => n[0] * (I[0] * n[0] + I[1] * n[1] + I[2] * n[2]) + n[1] * (I[1] * n[0] + I[3] * n[1] + I[4] * n[2]) + n[2] * (I[2] * n[0] + I[4] * n[1] + I[5] * n[2]);
  return s(a.I) + s(b.I) + 1e-9;
}

/** Force-limited spring that pulls a body point to a (moving) goal or to a point on another body. */
export class Pull {
  on = false; goal: V3 = [0, 0, 0]; gv: V3 = [0, 0, 0];
  kp = 0; kd = 1; maxF = 0; load = 0;
  anchor: Body | null = null; la: V3 = [0, 0, 0];          // attached mode (grips)
  react: Body | null = null; lr: V3 = [0, 0, 0];           // where the reaction force goes in goal mode
  private j: V3 = [0, 0, 0]; private r: V3 = [0, 0, 0]; private ra: V3 = [0, 0, 0]; private rr: V3 = [0, 0, 0];
  private e: V3 = [0, 0, 0]; private M = new Float64Array(6); private K = new Float64Array(6); private g = 0; private bt = 0;
  constructor(public b: Body, public lb: V3) { }
  prepare(h: number) {
    if (!this.on) { this.j[0] = this.j[1] = this.j[2] = 0; return; }
    const r = this.r = qrot(this.b.q, this.lb), K = this.K; K.fill(0); addPointK(K, this.b, r[0], r[1], r[2]);
    let gx = this.goal;
    if (this.anchor) { const q = this.ra = qrot(this.anchor.q, this.la); addPointK(K, this.anchor, q[0], q[1], q[2]); gx = [this.anchor.p[0] + q[0], this.anchor.p[1] + q[1], this.anchor.p[2] + q[2]]; }
    else if (this.react) this.rr = qrot(this.react.q, this.lr);
    for (let i = 0; i < 3; i++) this.e[i] = this.b.p[i] + r[i] - gx[i];
    this.g = 1 / (h * (this.kd + h * this.kp)); this.bt = this.kp / (this.kd + h * this.kp);
    K[0] += this.g; K[3] += this.g; K[5] += this.g; invSym(K, this.M);
  }
  private push(x: number, y: number, z: number) {
    applyImp(this.b, this.r[0], this.r[1], this.r[2], x, y, z, 1);
    if (this.anchor) applyImp(this.anchor, this.ra[0], this.ra[1], this.ra[2], x, y, z, -1);
    else if (this.react) applyImp(this.react, this.rr[0], this.rr[1], this.rr[2], x, y, z, -1);
  }
  warm() { if (this.on) this.push(this.j[0], this.j[1], this.j[2]); }
  solve(h: number) {
    if (!this.on) return;
    const { b, r, e, M, j, g, bt } = this, v = b.v, w = b.w;
    let x = v[0] + w[1] * r[2] - w[2] * r[1], y = v[1] + w[2] * r[0] - w[0] * r[2], z = v[2] + w[0] * r[1] - w[1] * r[0];
    if (this.anchor) { const a = this.anchor, q = this.ra; x -= a.v[0] + a.w[1] * q[2] - a.w[2] * q[1]; y -= a.v[1] + a.w[2] * q[0] - a.w[0] * q[2]; z -= a.v[2] + a.w[0] * q[1] - a.w[1] * q[0]; }
    else { x -= this.gv[0]; y -= this.gv[1]; z -= this.gv[2]; }
    const cx = -(x + bt * e[0] + g * j[0]), cy = -(y + bt * e[1] + g * j[1]), cz = -(z + bt * e[2] + g * j[2]);
    let nx = j[0] + M[0] * cx + M[1] * cy + M[2] * cz, ny = j[1] + M[1] * cx + M[3] * cy + M[4] * cz, nz = j[2] + M[2] * cx + M[4] * cy + M[5] * cz;
    const l = Math.hypot(nx, ny, nz), m = this.maxF * h; if (l > m) { const s = m / l; nx *= s; ny *= s; nz *= s; }
    this.load = l / h;
    this.push(nx - j[0], ny - j[1], nz - j[2]); j[0] = nx; j[1] = ny; j[2] = nz;
  }
}

export interface Shape {
  id: number; body: Body; p0: V3; p1: V3; r: number;       // capsule (or sphere when p0 == p1) in body space
  half?: V3;                                               // oriented box when present
  mu: number; soft: number;                                // friction, contact stiffness in Hz (flesh is low)
  part: number;                                            // body-part id for damage bookkeeping
  w0: V3; w1: V3;                                          // cached world endpoints
  light?: boolean;                                         // two light shapes pass through each other
}
interface Contact {
  key: number; sa: Shape | null; sb: Shape; a: Body; b: Body; n: V3; p: V3; sep: number;
  ra: V3; rb: V3; t1: V3; t2: V3; mn: number; mt: number; jn: number; j1: number; j2: number; mu: number;
  br: number; ms: number; is: number; stamp: number; vn0: number; fresh: boolean; flesh: boolean;
}
/** One touch between two shapes, integrated over its first milliseconds. */
export interface Touch {
  key: number; sa: Shape | null; sb: Shape; p: V3; n: V3; vn: number; vrel: V3; J: number; peak: number; t: number; sent: boolean; last: number; slide: number;
}
export interface Plane { n: V3; d: number; mat: number }

export class World {
  bodies: Body[] = []; joints: Joint[] = []; pulls: Pull[] = []; shapes: Shape[] = [];
  planes: Plane[] = [];                                    // inside is n·x > d
  statics: Shape[] = [];
  g = -9.81; sub = 4; tick = 0;
  touches = new Map<number, Touch>();
  private contacts = new Map<number, Contact>(); private live: Contact[] = [];
  private fixed = new Body(0, [1, 1, 1]);
  private pairs: [Shape, Shape][] | null = null;
  /** Decides which shape pairs may collide. */
  filter: (a: Shape, b: Shape) => boolean = () => true;
  constructor() { this.fixed.tag = -1; this.fixed.updateInertia(); }

  addBody(b: Body) { b.id = this.bodies.length; this.bodies.push(b); b.updateInertia(); return b; }
  addShape(s: Omit<Partial<Shape>, "body"> & { body: Body | null; p0: V3; r: number }) {
    const o: Shape = { id: 0, p1: s.p1 ?? s.p0, mu: 0.6, soft: 60, part: -1, w0: [0, 0, 0], w1: [0, 0, 0], ...s, body: s.body ?? this.fixed } as Shape;
    o.id = this.shapes.length + this.statics.length + 1; (s.body ? this.shapes : this.statics).push(o); this.pairs = null;
    o.w0 = o.body.toWorld(o.p0); o.w1 = o.body.toWorld(o.p1); return o;
  }
  private buildPairs() {
    const P: [Shape, Shape][] = [], S = this.shapes;
    for (let i = 0; i < S.length; i++) {
      for (let j = i + 1; j < S.length; j++) if (S[i].body !== S[j].body && this.filter(S[i], S[j])) P.push([S[i], S[j]]);
      for (const t of this.statics) if (this.filter(t, S[i])) P.push([t, S[i]]);
    }
    this.pairs = P;
  }
  refilter() { this.pairs = null; }

  step(dt: number) {
    const h = dt / this.sub; if (!this.pairs) this.buildPairs();
    for (let s = 0; s < this.sub; s++) this.substep(h);
    for (const j of this.joints) j.finish(h);
    for (const b of this.bodies) { b.f[0] = b.f[1] = b.f[2] = 0; b.t[0] = b.t[1] = b.t[2] = 0; }
    this.tick++;
    for (const [k, t] of this.touches) if (this.tick - t.last > 3) this.touches.delete(k);
  }
  private substep(h: number) {
    for (const b of this.bodies) {
      b.updateInertia(); const I = b.I, v = b.v, w = b.w, t = b.t, m = b.im * h, ld = 1 / (1 + h * b.linDamp), ad = 1 / (1 + h * b.angDamp);
      v[0] = (v[0] + b.f[0] * m) * ld; v[1] = (v[1] + b.f[1] * m + this.g * b.gravity * h) * ld; v[2] = (v[2] + b.f[2] * m) * ld;
      w[0] = (w[0] + h * (I[0] * t[0] + I[1] * t[1] + I[2] * t[2])) * ad; w[1] = (w[1] + h * (I[1] * t[0] + I[3] * t[1] + I[4] * t[2])) * ad; w[2] = (w[2] + h * (I[2] * t[0] + I[4] * t[1] + I[5] * t[2])) * ad;
    }
    this.collide(h);
    const { joints, pulls, live } = this;
    for (const j of joints) j.prepare(h); for (const p of pulls) p.prepare(h);
    for (const j of joints) j.warm(); for (const p of pulls) p.warm(); for (const c of live) warmContact(c);
    for (let k = 0; k < 2; k++) { for (const p of pulls) p.solve(h); for (const j of joints) j.solve(h, true); for (const c of live) solveContact(c, true, h); }
    for (const b of this.bodies) {
      const v = b.v, w = b.w, p = b.p, q = b.q;
      const sp = v[0] * v[0] + v[1] * v[1] + v[2] * v[2]; if (sp > 900) { const s = 30 / Math.sqrt(sp); v[0] *= s; v[1] *= s; v[2] *= s; }
      const sw = w[0] * w[0] + w[1] * w[1] + w[2] * w[2]; if (sw > 6400) { const s = 80 / Math.sqrt(sw); w[0] *= s; w[1] *= s; w[2] *= s; }
      p[0] += v[0] * h; p[1] += v[1] * h; p[2] += v[2] * h;
      const hx = w[0] * h / 2, hy = w[1] * h / 2, hz = w[2] * h / 2, x = q[0], y = q[1], z = q[2], ww = q[3];
      q[0] += hx * ww + hy * z - hz * y; q[1] += hy * ww + hz * x - hx * z; q[2] += hz * ww + hx * y - hy * x; q[3] -= hx * x + hy * y + hz * z;
      const l = 1 / Math.hypot(q[0], q[1], q[2], q[3]); q[0] *= l; q[1] *= l; q[2] *= l; q[3] *= l;
    }
    for (const j of joints) j.solve(h, false); for (const c of live) solveContact(c, false, h);
    for (const c of live) this.record(c, h);
  }
  private record(c: Contact, h: number) {
    if (c.jn <= 0) return; const k = Math.floor(c.key / 8);
    let t = this.touches.get(k);
    if (!t) {
      const va = c.a.velAt(c.p), vb = c.b.velAt(c.p);
      t = { key: k, sa: c.sa, sb: c.sb, p: c.p, n: c.n, vn: c.vn0, vrel: [va[0] - vb[0], va[1] - vb[1], va[2] - vb[2]], J: 0, peak: 0, t: 0, sent: false, last: this.tick, slide: 0 }; this.touches.set(k, t);
    }
    if (c.fresh) t.vn = Math.max(t.vn, c.vn0);
    t.last = this.tick; t.J += c.jn; t.t += h; t.peak = Math.max(t.peak, c.jn / h); t.p = c.p; t.n = c.n;
    const va = c.a.velAt(c.p), vb = c.b.velAt(c.p), x = va[0] - vb[0], y = va[1] - vb[1], z = va[2] - vb[2], vn = x * c.n[0] + y * c.n[1] + z * c.n[2];
    t.slide = Math.sqrt(Math.max(0, x * x + y * y + z * z - vn * vn)); c.fresh = false;
  }

  private collide(h: number) {
    this.live.length = 0;
    for (const s of this.shapes) { s.w0 = s.body.toWorld(s.p0); if (s.p1 !== s.p0) s.w1 = s.body.toWorld(s.p1); else s.w1 = s.w0; }
    const PL = this.planes;
    for (const s of this.shapes) for (let i = 0; i < PL.length; i++) {
      const { n, d } = PL[i];
      if (s.half) {
        const c = s.w0, ext = s.half[0] + s.half[1] + s.half[2]; if (n[0] * c[0] + n[1] * c[1] + n[2] * c[2] - d > ext) continue;
        for (let k = 0; k < 8; k++) {
          const q = s.body.toWorld([s.p0[0] + (k & 1 ? 1 : -1) * s.half[0], s.p0[1] + (k & 2 ? 1 : -1) * s.half[1], s.p0[2] + (k & 4 ? 1 : -1) * s.half[2]]);
          const sep = n[0] * q[0] + n[1] * q[1] + n[2] * q[2] - d; if (sep < 0.005) this.touch(null, s, n, q, sep, (i * 128 + s.id) * 8 + k, h);
        }
      } else for (let k = 0; k < (s.w0 === s.w1 ? 1 : 2); k++) {
        const c = k ? s.w1 : s.w0, sep = n[0] * c[0] + n[1] * c[1] + n[2] * c[2] - d - s.r;
        if (sep < 0.005) this.touch(null, s, n, [c[0] - n[0] * s.r, c[1] - n[1] * s.r, c[2] - n[2] * s.r], sep, (i * 128 + s.id) * 8 + k, h);
      }
    }
    for (const [a, b] of this.pairs!) {
      if (a.light && b.light) continue;
      const R = reach(a) + reach(b), dx = (a.w0[0] + a.w1[0] - b.w0[0] - b.w1[0]) / 2, dy = (a.w0[1] + a.w1[1] - b.w0[1] - b.w1[1]) / 2, dz = (a.w0[2] + a.w1[2] - b.w0[2] - b.w1[2]) / 2;
      if (dx * dx + dy * dy + dz * dz > R * R) continue;
      const key = (4096 + a.id * 256 + b.id) * 8;
      if (a.half || b.half) this.boxPair(a, b, key, h); else this.capPair(a, b, key, h);
    }
    if (this.contacts.size > this.live.length) for (const [k, c] of this.contacts) if (c.stamp !== this.stamp) this.contacts.delete(k);
    this.stamp++;
  }
  private stamp = 0;
  private capPair(a: Shape, b: Shape, key: number, h: number) {
    const [s, t] = closestSegSeg(a.w0, a.w1, b.w0, b.w1);
    const p: V3 = [a.w0[0] + (a.w1[0] - a.w0[0]) * s, a.w0[1] + (a.w1[1] - a.w0[1]) * s, a.w0[2] + (a.w1[2] - a.w0[2]) * s];
    const q: V3 = [b.w0[0] + (b.w1[0] - b.w0[0]) * t, b.w0[1] + (b.w1[1] - b.w0[1]) * t, b.w0[2] + (b.w1[2] - b.w0[2]) * t];
    const d: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(d[0], d[1], d[2]), sep = l - a.r - b.r; if (sep > 0.005) return;
    const n: V3 = l > 1e-6 ? [d[0] / l, d[1] / l, d[2] / l] : [0, 1, 0], m = a.r + sep / 2;
    this.touch(a, b, n, [p[0] + n[0] * m, p[1] + n[1] * m, p[2] + n[2] * m], sep, key, h);
  }
  private boxPair(a: Shape, b: Shape, key: number, h: number) {
    if (a.half && b.half) { this.boxCorners(a, b, key, h, 1); this.boxCorners(b, a, key, h, -1); return; }
    const box = a.half ? a : b, cap = a.half ? b : a, H = box.half!, C = box.p0;
    const L0 = box.body.toLocal(cap.w0), L1 = box.body.toLocal(cap.w1);
    // deepest of a few samples along the capsule; plenty for limbs against furniture
    const N = cap.w0 === cap.w1 ? 1 : 4; let cnt = 0;
    for (let i = 0; i < N; i++) {
      const t = N === 1 ? 0 : i / (N - 1), x: V3 = [L0[0] + (L1[0] - L0[0]) * t - C[0], L0[1] + (L1[1] - L0[1]) * t - C[1], L0[2] + (L1[2] - L0[2]) * t - C[2]];
      const c: V3 = [clamp(x[0], -H[0], H[0]), clamp(x[1], -H[1], H[1]), clamp(x[2], -H[2], H[2])];
      let n: V3 = [x[0] - c[0], x[1] - c[1], x[2] - c[2]], l = Math.hypot(n[0], n[1], n[2]), sep: number;
      if (l > 1e-6) { n = [n[0] / l, n[1] / l, n[2] / l]; sep = l - cap.r; }
      else { let k = 0, m = 1e9; for (let u = 0; u < 3; u++) { const e = H[u] - Math.abs(x[u]); if (e < m) { m = e; k = u; } } n = [0, 0, 0]; n[k] = x[k] < 0 ? -1 : 1; c[k] = n[k] * H[k]; sep = -m - cap.r; }
      if (sep > 0.005) continue;
      const nw = qrot(box.body.q, n), pw = box.body.toWorld([c[0] + C[0], c[1] + C[1], c[2] + C[2]]);
      // normal must point from a to b
      if (box === a) this.touch(a, b, nw, pw, sep, key + i, h); else this.touch(a, b, [-nw[0], -nw[1], -nw[2]], pw, sep, key + i, h);
      if (++cnt >= 4) break;
    }
  }
  private boxCorners(box: Shape, oth: Shape, key: number, h: number, sgn: number) {
    const H = box.half!, C = box.p0, O = oth.half!;
    for (let k = 0; k < 8; k++) {
      const w = oth.body.toWorld([oth.p0[0] + (k & 1 ? 1 : -1) * O[0], oth.p0[1] + (k & 2 ? 1 : -1) * O[1], oth.p0[2] + (k & 4 ? 1 : -1) * O[2]]);
      const L = box.body.toLocal(w), x: V3 = [L[0] - C[0], L[1] - C[1], L[2] - C[2]]; let m = 1e9, u = 0;
      for (let i = 0; i < 3; i++) { const e = H[i] - Math.abs(x[i]); if (e < m) { m = e; u = i; } } if (m < -0.003) continue;
      const n: V3 = [0, 0, 0]; n[u] = x[u] < 0 ? -1 : 1; const nw = qrot(box.body.q, n);
      if (sgn > 0) this.touch(box, oth, nw, w, -m, key + k, h); else this.touch(oth, box, [-nw[0], -nw[1], -nw[2]], w, -m, key + k, h);
    }
  }
  private touch(sa: Shape | null, sb: Shape, n: V3, p: V3, sep: number, key: number, h: number) {
    const a = sa ? sa.body : this.fixed, b = sb.body; let c = this.contacts.get(key);
    if (!c) { c = { key, sa, sb, a, b, jn: 0, j1: 0, j2: 0, fresh: true, vn0: 0 } as Contact; this.contacts.set(key, c); }
    c.n = n; c.p = p; c.sep = sep; c.stamp = this.stamp;
    const ra = c.ra = [p[0] - a.p[0], p[1] - a.p[1], p[2] - a.p[2]], rb = c.rb = [p[0] - b.p[0], p[1] - b.p[1], p[2] - b.p[2]];
    const t1: V3 = Math.abs(n[1]) > 0.7 ? unit(0, n[2], -n[1]) : unit(-n[2], 0, n[0]); c.t1 = t1; c.t2 = [n[1] * t1[2] - n[2] * t1[1], n[2] * t1[0] - n[0] * t1[2], n[0] * t1[1] - n[1] * t1[0]];
    const kn = dirK(a, ra as V3, n) + dirK(b, rb as V3, n); c.mn = 1 / kn; c.mt = 1 / Math.max(dirK(a, ra as V3, t1) + dirK(b, rb as V3, t1), dirK(a, ra as V3, c.t2) + dirK(b, rb as V3, c.t2));
    c.mu = sa ? Math.sqrt(sa.mu * sb.mu) : sb.mu;
    c.flesh = !!sa && sb.part >= 0 && sa.part >= 0;
    const hz = sa ? Math.min(sa.soft, sb.soft) : sb.soft, z = c.flesh ? 0.75 : 3, om = 6.2832 * hz, a1 = 2 * z + h * om, a2 = h * om * a1, a3 = 1 / (1 + a2);
    c.br = om / a1; c.ms = a2 * a3; c.is = a3;
    if (c.fresh) { const va = a.velAt(p), vb = b.velAt(p); c.vn0 = -((vb[0] - va[0]) * n[0] + (vb[1] - va[1]) * n[1] + (vb[2] - va[2]) * n[2]); }
    this.live.push(c);
  }
  /** Distance along a ray to the nearest wall plane or static pillar. */
  raycast(o: V3, d: V3, max: number) {
    let best = max;
    for (const { n, d: k } of this.planes) { const v = n[0] * d[0] + n[1] * d[1] + n[2] * d[2]; if (v < -1e-6) { const t = (k - n[0] * o[0] - n[1] * o[1] - n[2] * o[2]) / v; if (t > 0 && t < best) best = t; } }
    return best;
  }
}
const unit = (x: number, y: number, z: number): V3 => { const l = 1 / Math.hypot(x, y, z); return [x * l, y * l, z * l]; };
const reach = (s: Shape) => s.half ? Math.hypot(s.half[0], s.half[1], s.half[2]) : s.r + Math.hypot(s.w1[0] - s.w0[0], s.w1[1] - s.w0[1], s.w1[2] - s.w0[2]) / 2 + 0.01;
function dirK(b: Body, r: V3, n: V3) {
  if (!b.im) return 0; const x = r[1] * n[2] - r[2] * n[1], y = r[2] * n[0] - r[0] * n[2], z = r[0] * n[1] - r[1] * n[0], I = b.I;
  return b.im + x * (I[0] * x + I[1] * y + I[2] * z) + y * (I[1] * x + I[3] * y + I[4] * z) + z * (I[2] * x + I[4] * y + I[5] * z);
}
function warmContact(c: Contact) {
  const { n, t1, t2, jn, j1, j2 } = c, x = n[0] * jn + t1[0] * j1 + t2[0] * j2, y = n[1] * jn + t1[1] * j1 + t2[1] * j2, z = n[2] * jn + t1[2] * j1 + t2[2] * j2;
  if (c.a.im) applyImp(c.a, c.ra[0], c.ra[1], c.ra[2], x, y, z, -1); applyImp(c.b, c.rb[0], c.rb[1], c.rb[2], x, y, z, 1);
}
function solveContact(c: Contact, bias: boolean, h: number) {
  const { a, b, ra, rb, n, t1, t2 } = c, av = a.v, aw = a.w, bv = b.v, bw = b.w;
  let x = bv[0] + bw[1] * rb[2] - bw[2] * rb[1] - av[0] - aw[1] * ra[2] + aw[2] * ra[1];
  let y = bv[1] + bw[2] * rb[0] - bw[0] * rb[2] - av[1] - aw[2] * ra[0] + aw[0] * ra[2];
  let z = bv[2] + bw[0] * rb[1] - bw[1] * rb[0] - av[2] - aw[0] * ra[1] + aw[1] * ra[0];
  const vn = x * n[0] + y * n[1] + z * n[2]; let bs = 0, ms = 1, is = 0;
  // flesh on flesh is a real spring-damper and keeps its bias in both passes; hard contacts relax rigidly
  if (c.sep > 0) bs = c.sep / h; else if (bias || c.flesh) { bs = Math.max(c.br * c.sep, c.flesh ? -2.6 : -4); ms = c.ms; is = c.is; }
  const o = c.jn, nn = Math.max(0, o - c.mn * ms * (vn + bs) - is * o), d = nn - o; c.jn = nn;
  let jx = n[0] * d, jy = n[1] * d, jz = n[2] * d;
  if (a.im) applyImp(a, ra[0], ra[1], ra[2], jx, jy, jz, -1); applyImp(b, rb[0], rb[1], rb[2], jx, jy, jz, 1);
  x = bv[0] + bw[1] * rb[2] - bw[2] * rb[1] - av[0] - aw[1] * ra[2] + aw[2] * ra[1];
  y = bv[1] + bw[2] * rb[0] - bw[0] * rb[2] - av[1] - aw[2] * ra[0] + aw[0] * ra[2];
  z = bv[2] + bw[0] * rb[1] - bw[1] * rb[0] - av[2] - aw[0] * ra[1] + aw[1] * ra[0];
  let n1 = c.j1 - c.mt * (x * t1[0] + y * t1[1] + z * t1[2]), n2 = c.j2 - c.mt * (x * t2[0] + y * t2[1] + z * t2[2]);
  const l = Math.hypot(n1, n2), m = c.mu * c.jn; if (l > m) { const s = m / l; n1 *= s; n2 *= s; }
  const d1 = n1 - c.j1, d2 = n2 - c.j2; c.j1 = n1; c.j2 = n2;
  jx = t1[0] * d1 + t2[0] * d2; jy = t1[1] * d1 + t2[1] * d2; jz = t1[2] * d1 + t2[2] * d2;
  if (a.im) applyImp(a, ra[0], ra[1], ra[2], jx, jy, jz, -1); applyImp(b, rb[0], rb[1], rb[2], jx, jy, jz, 1);
}
export function closestSegSeg(p1: V3, q1: V3, p2: V3, q2: V3): [number, number] {
  const d1x = q1[0] - p1[0], d1y = q1[1] - p1[1], d1z = q1[2] - p1[2], d2x = q2[0] - p2[0], d2y = q2[1] - p2[1], d2z = q2[2] - p2[2];
  const rx = p1[0] - p2[0], ry = p1[1] - p2[1], rz = p1[2] - p2[2];
  const a = d1x * d1x + d1y * d1y + d1z * d1z, e = d2x * d2x + d2y * d2y + d2z * d2z, f = d2x * rx + d2y * ry + d2z * rz; let s = 0, t = 0;
  if (a < 1e-9 && e < 1e-9) return [0, 0];
  if (a < 1e-9) return [0, clamp(f / e, 0, 1)];
  const c = d1x * rx + d1y * ry + d1z * rz; if (e < 1e-9) return [clamp(-c / a, 0, 1), 0];
  const b = d1x * d2x + d1y * d2y + d1z * d2z, dn = a * e - b * b;
  s = dn > 1e-9 ? clamp((b * f - c * e) / dn, 0, 1) : 0.5; t = (b * s + f) / e;
  if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
  return [s, t];
}
