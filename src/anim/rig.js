// Per-character skeleton: forward kinematics in world space, limb IK, and skinning matrices for the bone texture.
import { NB, LEG, B } from './clips.js';
import { qmul, qmulInvA, qrot, qirot, qbetween, qnorm, axis } from './quat.js';
export class RigDef {
  constructor(j) {
    Object.assign(this, {
      n: j.bones.length,
      parents: j.parents,
      J: new Float32Array(j.joints.flat()),
      align: new Float32Array(j.align.flat()),
      names: j.bones,
    });
    this.off = new Float32Array(this.n * 3);
    for (let i = 0; i < this.n; i++) {
      const p = this.parents[i];
      if (p < 0) continue;
      qirot(this.off, i * 3, this.align, p * 4, this.J[i * 3] - this.J[p * 3], this.J[i * 3 + 1] - this.J[p * 3 + 1], this.J[i * 3 + 2] - this.J[p * 3 + 2]);
    }
    const len = i => Math.hypot(this.off[i * 3], this.off[i * 3 + 1], this.off[i * 3 + 2]);
    this.leg = len(B.lcalf) + len(B.lfoot) + this.J[B.lfoot * 3 + 1];
    this.scale = this.leg / LEG;
    this.reach = (len(B.lcalf) + len(B.lfoot)) * 0.997;
    // the foot's sideways axis in its own frame: stays level while the heel lifts, so it tells the heading
    this.across = [B.lfoot, B.rfoot].map(i => {
      const v = [0, 0, 0];
      qirot(v, 0, this.align, i * 4, 1, 0, 0);
      return v;
    });
    this.ankle = this.J[B.lfoot * 3 + 1];
    this.toeH = this.J[B.ltoe * 3 + 1];
    this.armLen = len(B.lfore) + len(B.lhand);
    this.eyeH = this.J[23 * 3 + 1];
  }
}
export class Rig {
  constructor(def) {
    this.d = def;
    const n = def.n;
    this.P = new Float32Array(n * 3);
    this.G = new Float32Array(n * 4);
    this.L = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) this.L[i * 4] = 1;
    this.t = new Float32Array(4);
    this.t2 = new Float32Array(4);
    this.hipDrop = 0;
  }
  // body joints from an animator pose; root = {x,y,z,yaw}
  fkBody(pos, rot, x, y, z, yaw) {
    const { P, G, d, t } = this,
      O = d.off,
      s = d.leg;
    this.L.set(rot.subarray(0, NB * 4));
    const cy = Math.cos(yaw / 2),
      sy = Math.sin(yaw / 2);
    this.t2[0] = cy;
    this.t2[1] = 0;
    this.t2[2] = sy;
    this.t2[3] = 0;
    qmul(G, 0, this.t2, 0, rot, 0);
    const c = Math.cos(yaw),
      q = Math.sin(yaw),
      px = pos[0] * s,
      py = pos[1] * s - this.hipDrop,
      pz = pos[2] * s;
    qrot(t, 0, G, 0, (O[42] + O[54]) / 2, (O[43] + O[55]) / 2, (O[44] + O[56]) / 2);
    P[0] = x + px * c + pz * q - t[0];
    P[1] = y + py - t[1];
    P[2] = z - px * q + pz * c - t[2];
    this.fkFrom(1, NB);
  }
  fkFrom(a, b) {
    const { P, G, L, d, t } = this,
      O = d.off,
      pr = d.parents;
    for (let i = a; i < b; i++) {
      const p = pr[i];
      qmul(G, i * 4, G, p * 4, L, i * 4);
      qrot(t, 0, G, p * 4, O[i * 3], O[i * 3 + 1], O[i * 3 + 2]);
      P[i * 3] = P[p * 3] + t[0];
      P[i * 3 + 1] = P[p * 3 + 1] + t[1];
      P[i * 3 + 2] = P[p * 3 + 2] + t[2];
    }
  }
  // recompute positions/rotations of the chain below joint i for body joints (keeps G of joints listed in keep)
  fkSub(list) {
    const { P, G, L, d, t } = this,
      O = d.off,
      pr = d.parents;
    for (const i of list) {
      const p = pr[i];
      qmul(G, i * 4, G, p * 4, L, i * 4);
      qrot(t, 0, G, p * 4, O[i * 3], O[i * 3 + 1], O[i * 3 + 2]);
      P[i * 3] = P[p * 3] + t[0];
      P[i * 3 + 1] = P[p * 3 + 1] + t[1];
      P[i * 3 + 2] = P[p * 3 + 2] + t[2];
    }
  }
  pre(i, q) {
    qmul(this.t, 0, q, 0, this.G, i * 4);
    this.G.set(this.t.subarray(0, 4), i * 4);
  }
  // Two-bone IK: joints a,b,c; reach target; hint = bend direction; c keeps its global rotation.
  limb(a, b, c, tx, ty, tz, hx, hy, hz, w = 1) {
    const { P, t } = this,
      ax = P[a * 3],
      ay = P[a * 3 + 1],
      az = P[a * 3 + 2],
      bx = P[b * 3],
      by = P[b * 3 + 1],
      bz = P[b * 3 + 2],
      cx = P[c * 3],
      cy = P[c * 3 + 1],
      cz = P[c * 3 + 2];
    if (w < 1) {
      tx = cx + (tx - cx) * w;
      ty = cy + (ty - cy) * w;
      tz = cz + (tz - cz) * w;
    }
    const l1 = Math.hypot(bx - ax, by - ay, bz - az),
      l2 = Math.hypot(cx - bx, cy - by, cz - bz);
    let dx = tx - ax,
      dy = ty - ay,
      dz = tz - az,
      D = Math.hypot(dx, dy, dz) || 1e-5;
    const M = (l1 + l2) * 0.9985,
      m = Math.abs(l1 - l2) * 1.02 + 0.01;
    dx /= D;
    dy /= D;
    dz /= D;
    D = D > M ? M : D < m ? m : D;
    tx = ax + dx * D;
    ty = ay + dy * D;
    tz = az + dz * D;
    const ca = Math.max(-1, Math.min(1, (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D))),
      sa = Math.sqrt(1 - ca * ca);
    let k = hx * dx + hy * dy + hz * dz;
    let ex = hx - dx * k,
      ey = hy - dy * k,
      ez = hz - dz * k;
    let el = Math.hypot(ex, ey, ez);
    if (el < 1e-4) {
      ex = 0;
      ey = 0;
      ez = 1;
      el = 1;
    }
    ex /= el;
    ey /= el;
    ez /= el;
    const nx = ax + (dx * ca + ex * sa) * l1,
      ny = ay + (dy * ca + ey * sa) * l1,
      nz = az + (dz * ca + ez * sa) * l1;
    const q = this.t2;
    qbetween(q, 0, (bx - ax) / l1, (by - ay) / l1, (bz - az) / l1, (nx - ax) / l1, (ny - ay) / l1, (nz - az) / l1);
    this.pre(a, q);
    this.pre(b, q);
    qrot(t, 0, q, 0, (cx - bx) / l2, (cy - by) / l2, (cz - bz) / l2);
    const ux = t[0],
      uy = t[1],
      uz = t[2];
    qbetween(q, 0, ux, uy, uz, (tx - nx) / l2, (ty - ny) / l2, (tz - nz) / l2);
    this.pre(b, q);
    P[b * 3] = nx;
    P[b * 3 + 1] = ny;
    P[b * 3 + 2] = nz;
    P[c * 3] = tx;
    P[c * 3 + 1] = ty;
    P[c * 3 + 2] = tz;
  }
  // rotate joint i globally by q (quat array) and refresh a descendant list; the local rotation is kept too, so turns of different joints add up
  turn(i, q, below) {
    this.pre(i, q);
    const p = this.d.parents[i];
    if (p >= 0) qmulInvA(this.L, i * 4, this.G, p * 4, this.G, i * 4);
    this.fkSub(below);
  }
  extras() {
    this.fkFrom(NB, this.d.n);
  }
  setL(i, q) {
    this.L.set(q, i * 4);
  }
  matrices(out, row, W) {
    const { P, G, d } = this,
      J = d.J,
      A = d.align;
    let o = row * W * 4;
    for (let i = 0; i < d.n; i++, o += 12) {
      // R = G * align^-1
      const g = i * 4,
        w1 = G[g],
        x1 = G[g + 1],
        y1 = G[g + 2],
        z1 = G[g + 3],
        w2 = A[g],
        x2 = -A[g + 1],
        y2 = -A[g + 2],
        z2 = -A[g + 3];
      const w = w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2,
        x = w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2,
        y = w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2,
        z = w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2;
      const a = 1 - 2 * (y * y + z * z),
        b = 2 * (x * y - w * z),
        c = 2 * (x * z + w * y),
        e = 2 * (x * y + w * z),
        f = 1 - 2 * (x * x + z * z),
        h = 2 * (y * z - w * x),
        k = 2 * (x * z - w * y),
        l = 2 * (y * z + w * x),
        m = 1 - 2 * (x * x + y * y),
        jx = J[i * 3],
        jy = J[i * 3 + 1],
        jz = J[i * 3 + 2];
      out[o] = a;
      out[o + 1] = b;
      out[o + 2] = c;
      out[o + 3] = P[i * 3] - (a * jx + b * jy + c * jz);
      out[o + 4] = e;
      out[o + 5] = f;
      out[o + 6] = h;
      out[o + 7] = P[i * 3 + 1] - (e * jx + f * jy + h * jz);
      out[o + 8] = k;
      out[o + 9] = l;
      out[o + 10] = m;
      out[o + 11] = P[i * 3 + 2] - (k * jx + l * jy + m * jz);
    }
  }
  curl(side, amt, thumb = amt, spread = 0) {
    const base = side === 'l' ? 25 : 40,
      s = side === 'l' ? -1 : 1;
    for (let f = 0; f < 5; f++)
      for (let k = 0; k < 3; k++) {
        const a = Array.isArray(amt) ? amt[f] : f === 0 ? thumb : amt;
        const q =
          f === 0
            ? axis(0, 0.8 * s * -1, 0.6, s * a * (k === 0 ? 0.45 : 0.7))
            : axis(0, spread * (f - 2.5) * 0.12, 1, s * a * (k === 0 ? 0.85 : k === 1 ? 1.15 : 0.75));
        qnorm(q, 0);
        this.L.set(q, (base + f * 3 + k) * 4);
      }
  }
}
export const BELOW = {
  spine: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
  spine1: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
  chest: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
  neck: [5],
  head: [],
  larm: [8, 9],
  rarm: [12, 13],
  lclav: [7, 8, 9],
  rclav: [11, 12, 13],
};
