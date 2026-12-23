/** Small 3D smoke solver on a staggered grid: MacCormack advection, SOR projection, vorticity confinement. */
export class Fluid {
  constructor(nx, ny, nz) {
    Object.assign(this, { nx, ny, nz, n: nx * ny * nz, sy: nx, sz: nx * ny });
    const a = () => new Float32Array(this.n);
    this.u = a();
    this.v = a();
    this.w = a();
    this.p = a();
    this.div = a();
    this.src = a();
    this.t = a();
    this.d = a();
    this.a = a();
    this.b = a();
    this.c = a();
    this.cx = a();
    this.cy = a();
    this.cz = a();
    this.cm = a();
    this.vort = 0.3;
    this.buoy = 0;
    this.weight = 0;
    this.iters = 26;
  }
  /** Trilinear sample with clamping; coordinates in cells. */
  at(f, x, y, z) {
    const { nx, ny, nz, sy, sz } = this;
    x = x < 0 ? 0 : x > nx - 1.001 ? nx - 1.001 : x;
    y = y < 0 ? 0 : y > ny - 1.001 ? ny - 1.001 : y;
    z = z < 0 ? 0 : z > nz - 1.001 ? nz - 1.001 : z;
    const i = x | 0,
      j = y | 0,
      k = z | 0,
      fx = x - i,
      fy = y - j,
      fz = z - k,
      o = i + j * sy + k * sz;
    const a = f[o] + (f[o + 1] - f[o]) * fx,
      b = f[o + sy] + (f[o + sy + 1] - f[o + sy]) * fx,
      q = o + sz,
      c = f[q] + (f[q + 1] - f[q]) * fx,
      d = f[q + sy] + (f[q + sy + 1] - f[q + sy]) * fx;
    const e = a + (b - a) * fy,
      g = c + (d - c) * fy;
    return e + (g - e) * fz;
  }
  /** Advect `f` whose samples sit at cell + (ox, oy, oz). MacCormack with clamping; result replaces f. */
  advect(f, dt, ox, oy, oz) {
    const { nx, ny, nz, sy, sz, u, v, w, a, b } = this;
    const pass = (src, dst, s) => {
      for (let k = 1; k < nz - 1; k++)
        for (let j = 1; j < ny - 1; j++)
          for (let i = 1, o = 1 + j * sy + k * sz; i < nx - 1; i++, o++) {
            const x = i + ox,
              y = j + oy,
              z = k + oz,
              U = this.at(u, x + 0.5, y, z),
              V = this.at(v, x, y + 0.5, z),
              W = this.at(w, x, y, z + 0.5);
            dst[o] = this.at(src, i - s * dt * U, j - s * dt * V, k - s * dt * W);
          }
    };
    a.fill(0);
    b.fill(0);
    pass(f, a, 1);
    pass(a, b, -1);
    for (let k = 1; k < nz - 1; k++)
      for (let j = 1; j < ny - 1; j++)
        for (let i = 1, o = 1 + j * sy + k * sz; i < nx - 1; i++, o++) {
          let r = a[o] + 0.5 * (f[o] - b[o]);
          const x = i + ox,
            y = j + oy,
            z = k + oz;
          let X = i - dt * this.at(u, x + 0.5, y, z),
            Y = j - dt * this.at(v, x, y + 0.5, z),
            Z = k - dt * this.at(w, x, y, z + 0.5);
          X = X < 0 ? 0 : X > nx - 2 ? nx - 2 : X | 0;
          Y = Y < 0 ? 0 : Y > ny - 2 ? ny - 2 : Y | 0;
          Z = Z < 0 ? 0 : Z > nz - 2 ? nz - 2 : Z | 0;
          const q = X + Y * sy + Z * sz;
          const m0 = f[q],
            m1 = f[q + 1],
            m2 = f[q + sy],
            m3 = f[q + sy + 1],
            m4 = f[q + sz],
            m5 = f[q + sz + 1],
            m6 = f[q + sz + sy],
            m7 = f[q + sz + sy + 1];
          const lo = Math.min(m0, m1, m2, m3, m4, m5, m6, m7),
            hi = Math.max(m0, m1, m2, m3, m4, m5, m6, m7);
          r = r < lo ? lo : r > hi ? hi : r;
          this.c[o] = r;
        }
    f.set(this.c);
    this.c.fill(0);
  }
  forces(dt) {
    const { nx, ny, nz, sy, sz, u, v, w, t, d, cx, cy, cz, cm } = this;
    for (let k = 1; k < nz - 1; k++)
      for (let j = 1; j < ny - 1; j++)
        for (let i = 1, o = 1 + j * sy + k * sz; i < nx - 1; i++, o++)
          v[o] += dt * (this.buoy * 0.5 * (t[o] + t[o - sy]) - this.weight * 0.5 * (d[o] + d[o - sy]));
    if (!this.vort) return;
    for (let k = 1; k < nz - 1; k++)
      for (let j = 1; j < ny - 1; j++)
        for (let i = 1, o = 1 + j * sy + k * sz; i < nx - 1; i++, o++) {
          const x = 0.5 * (w[o + sy] - w[o - sy] - v[o + sz] + v[o - sz]),
            y = 0.5 * (u[o + sz] - u[o - sz] - w[o + 1] + w[o - 1]),
            z = 0.5 * (v[o + 1] - v[o - 1] - u[o + sy] + u[o - sy]);
          cx[o] = x;
          cy[o] = y;
          cz[o] = z;
          cm[o] = Math.sqrt(x * x + y * y + z * z);
        }
    const e = this.vort * dt;
    for (let k = 2; k < nz - 2; k++)
      for (let j = 2; j < ny - 2; j++)
        for (let i = 2, o = 2 + j * sy + k * sz; i < nx - 2; i++, o++) {
          let gx = cm[o + 1] - cm[o - 1],
            gy = cm[o + sy] - cm[o - sy],
            gz = cm[o + sz] - cm[o - sz];
          const l = Math.sqrt(gx * gx + gy * gy + gz * gz) + 1e-5;
          gx /= l;
          gy /= l;
          gz /= l;
          u[o] += e * (gy * cz[o] - gz * cy[o]);
          v[o] += e * (gz * cx[o] - gx * cz[o]);
          w[o] += e * (gx * cy[o] - gy * cx[o]);
        }
  }
  /** Make velocity match the wanted divergence in `src`. */
  project() {
    const { nx, ny, nz, sy, sz, u, v, w, p, div, src } = this;
    for (let k = 1; k < nz - 1; k++)
      for (let j = 1; j < ny - 1; j++)
        for (let i = 1, o = 1 + j * sy + k * sz; i < nx - 1; i++, o++)
          div[o] = u[o + 1] - u[o] + v[o + sy] - v[o] + w[o + sz] - w[o] - src[o];
    const W = 1.72;
    for (let it = 0; it < this.iters; it++)
      for (let c = 0; c < 2; c++)
        for (let k = 1; k < nz - 1; k++)
          for (let j = 1; j < ny - 1; j++)
            for (let i = 1 + ((j + k + c) & 1), o = i + j * sy + k * sz; i < nx - 1; i += 2, o += 2)
              p[o] += W * ((p[o - 1] + p[o + 1] + p[o - sy] + p[o + sy] + p[o - sz] + p[o + sz] - div[o]) / 6 - p[o]);
    for (let k = 1; k < nz - 1; k++)
      for (let j = 1; j < ny - 1; j++)
        for (let i = 1, o = 1 + j * sy + k * sz; i < nx - 1; i++, o++) {
          u[o] -= p[o] - p[o - 1];
          v[o] -= p[o] - p[o - sy];
          w[o] -= p[o] - p[o - sz];
        }
  }
  step(dt) {
    this.forces(dt);
    this.project();
    const u0 = this.u.slice(),
      v0 = this.v.slice(),
      w0 = this.w.slice(),
      U = this.u,
      V = this.v,
      W = this.w;
    this.advect(this.t, dt, 0, 0, 0);
    this.advect(this.d, dt, 0, 0, 0);
    // Velocity components are carried by the field as it was before the step.
    const mv = (f, ox, oy, oz) => {
      const g = f.slice();
      this.u = u0;
      this.v = v0;
      this.w = w0;
      this.advect(g, dt, ox, oy, oz);
      return g;
    };
    const a = mv(u0, -0.5, 0, 0),
      b = mv(v0, 0, -0.5, 0),
      c = mv(w0, 0, 0, -0.5);
    U.set(a);
    V.set(b);
    W.set(c);
    this.u = U;
    this.v = V;
    this.w = W;
  }
}

/** Gradient noise, about [-1, 1], summed over octaves. */
export function noise3(seed) {
  const perm = new Uint8Array(512),
    G = [
      [1, 1, 0],
      [-1, 1, 0],
      [1, -1, 0],
      [-1, -1, 0],
      [1, 0, 1],
      [-1, 0, 1],
      [1, 0, -1],
      [-1, 0, -1],
      [0, 1, 1],
      [0, -1, 1],
      [0, 1, -1],
      [0, -1, -1],
      [1, 1, 0],
      [0, -1, 1],
      [-1, 1, 0],
      [0, -1, -1],
    ];
  let r = seed * 7919 + 1;
  const rnd = () => {
    r = (Math.imul(r, 1664525) + 1013904223) >>> 0;
    return r / 4294967296;
  };
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1)),
      t = perm[i];
    perm[i] = perm[j];
    perm[j] = t;
  }
  perm.copyWithin(256, 0, 256);
  const s = (t) => t * t * t * (t * (t * 6 - 15) + 10),
    g = (h, x, y, z) => {
      const q = G[h & 15];
      return q[0] * x + q[1] * y + q[2] * z;
    },
    L = (a, b, t) => a + (b - a) * t;
  const n = (x, y, z) => {
    const X = Math.floor(x),
      Y = Math.floor(y),
      Z = Math.floor(z);
    x -= X;
    y -= Y;
    z -= Z;
    const i = X & 255,
      j = Y & 255,
      k = Z & 255,
      u = s(x),
      v = s(y),
      w = s(z),
      A = perm[i] + j,
      B = perm[i + 1] + j,
      a = perm[A & 255] + k,
      b = perm[(A + 1) & 255] + k,
      c = perm[B & 255] + k,
      d = perm[(B + 1) & 255] + k;
    return L(
      L(
        L(g(perm[a & 255], x, y, z), g(perm[c & 255], x - 1, y, z), u),
        L(g(perm[b & 255], x, y - 1, z), g(perm[d & 255], x - 1, y - 1, z), u),
        v,
      ),
      L(
        L(g(perm[(a + 1) & 255], x, y, z - 1), g(perm[(c + 1) & 255], x - 1, y, z - 1), u),
        L(g(perm[(b + 1) & 255], x, y - 1, z - 1), g(perm[(d + 1) & 255], x - 1, y - 1, z - 1), u),
        v,
      ),
      w,
    );
  };
  return (x, y, z, o = 4) => {
    let a = 0,
      q = 0.62,
      f = 1;
    for (let c = 0; c < o; c++) {
      a += n(x * f + c * 17.13, y * f + c * 5.37, z * f - c * 9.71) * q;
      q *= 0.5;
      f *= 2.03;
    }
    return a * 1.25;
  };
}

/**
 * Render a frame seen along -z, cropped to `win` = [size, centre height]. Returns 8 planes: light arriving from right, left, top,
 * bottom, front, back (as a fraction of what falls on the volume), opacity and heat.
 */
export function render(f, W, H, { sigma, emit, soft = 0.42 }, win = [1, 0.5]) {
  const { nx, ny, nz, sy, sz, d, t, n } = f,
    dirs = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ],
    light = [];
  for (const [dx, dy, dz] of dirs) {
    const L = new Float32Array(n),
      st = dx + dy * sy + dz * sz;
    const run = (a, b, len, stepA, stepB) => {
      for (let q = 0; q < b; q++)
        for (let r = 0; r < a; r++) {
          let o = r * stepA + q * stepB + (st > 0 ? (len - 1) * Math.abs(st) : 0),
            tau = 0;
          for (let s = 0; s < len; s++, o -= st) {
            const e = d[o] * sigma;
            L[o] = tau + e * 0.5;
            tau += e;
          }
        }
    };
    if (dx) run(ny, nz, nx, sy, sz);
    else if (dy) run(nx, nz, ny, 1, sz);
    else run(nx, ny, nz, 1, sy);
    // Two exponentials stand in for multiple scattering.
    for (let o = 0; o < n; o++) L[o] = (1 - soft) * Math.exp(-L[o] * 0.8) + soft * Math.exp(-L[o] * 0.14);
    light.push(L);
  }
  const out = Array.from({ length: 8 }, () => new Float32Array(W * H));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const gx = (0.5 + ((x + 0.5) / W - 0.5) * win[0]) * nx - 0.5,
        gy = (win[1] + (0.5 - (y + 0.5) / H) * win[0]) * ny - 0.5;
      let T = 1,
        heat = 0;
      const s = [0, 0, 0, 0, 0, 0];
      for (let k = nz - 1; k >= 0; k--) {
        const D = f.at(d, gx, gy, k) * sigma,
          e = emit ? emit(f.at(t, gx, gy, k), D) : 0;
        if (D < 1e-4 && e < 1e-4) continue;
        const a = 1 - Math.exp(-D);
        for (let c = 0; c < 6; c++) s[c] += T * a * f.at(light[c], gx, gy, k);
        heat += T * e;
        T *= 1 - a;
        if (T < 0.004) break;
      }
      const o = x + y * W,
        A = 1 - T;
      for (let c = 0; c < 6; c++) out[c][o] = A > 1e-3 ? s[c] / A : 0;
      out[6][o] = A;
      out[7][o] = heat;
    }
  return out;
}
