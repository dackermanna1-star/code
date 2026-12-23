// Warehouse-scale smoke & heat solver. Semi-Lagrangian Navier-Stokes on 128x16x96 cells (0.75 m), run in a worker.
// Buoyant plumes rise, hit the deck, spread as a ceiling jet and bank down as the hot layer thickens.
const NX = 128,
  NY = 16,
  NZ = 96,
  N = NX * NY * NZ,
  SX = 1,
  SZ = NX,
  SY = NX * NZ;
const f = () => new Float32Array(N);
let u = f(),
  v = f(),
  w = f(),
  u2 = f(),
  v2 = f(),
  w2 = f(),
  T = f(),
  S = f(),
  A = f(),
  t2 = f(),
  s2 = f(),
  a2 = f();
const p = f(),
  div = f(),
  dep = f();
let occ = new Uint8Array(N);
let box = null;
const CX = 0.75,
  CY = 0.65;
const grow = (x, y, z) => {
  if (!box) box = [x, x, z, z];
  else {
    if (x < box[0]) box[0] = x;
    if (x > box[1]) box[1] = x;
    if (z < box[2]) box[2] = z;
    if (z > box[3]) box[3] = z;
  }
};
function step(dt, src, amb) {
  for (let k = 0; k < src.length; k += 5) {
    const i = src[k];
    T[i] = Math.max(0, Math.min(3.2, T[i] + src[k + 1] * dt));
    S[i] = Math.min(2.2, S[i] + src[k + 2] * dt);
    A[i] = Math.min(1.8, A[i] + src[k + 3] * dt);
    v[i] += src[k + 4] * dt;
    grow(i % NX, 0, Math.floor((i % SY) / NX));
  }
  if (!box) return null;
  const x0 = Math.max(1, box[0] - 5),
    x1 = Math.min(NX - 2, box[1] + 5),
    z0 = Math.max(1, box[2] - 5),
    z1 = Math.min(NZ - 2, box[3] + 5);
  const each = (fn) => {
    for (let y = 0; y < NY; y++)
      for (let z = z0; z <= z1; z++) {
        let i = x0 + SZ * z + SY * y;
        for (let x = x0; x <= x1; x++, i++) fn(i, x, y, z);
      }
  };
  const drag = Math.exp(-dt * 0.28);
  each((i, x, y, z) => {
    const b = occ[i] / 255;
    v[i] += dt * (T[i] * 7.5 - S[i] * 0.35 - 0.0);
    const k = drag * (1 - b * 0.62);
    u[i] *= k;
    v[i] *= k;
    w[i] *= k;
  });
  // vents nudge the air around so plumes lean and swirl
  each((i, x, y, z) => {
    const t = amb;
    u[i] += dt * 0.1 * Math.sin(z * 0.13 + t * 0.11 + y * 0.4);
    w[i] += dt * 0.1 * Math.sin(x * 0.11 - t * 0.09 + y * 0.3);
  });
  each((i, x, y) => {
    const vu = y < NY - 1 ? v[i + SY] : 0,
      vd = y ? v[i - SY] : 0;
    div[i] =
      0.5 * ((u[i + SX] - u[i - SX]) / CX + (w[i + SZ] - w[i - SZ]) / CX + ((y < NY - 1 ? vu : -v[i]) - (y ? vd : -v[i])) / CY) * CX * CX -
      T[i] * 0.012;
  });
  const ky = (CX / CY) ** 2,
    den = 4 + 2 * ky;
  for (let it = 0; it < 14; it++)
    for (let c = 0; c < 2; c++)
      for (let y = 0; y < NY; y++)
        for (let z = z0; z <= z1; z++) {
          let i = x0 + ((x0 + y + z + c) & 1) + SZ * z + SY * y;
          const e = x1 + SZ * z + SY * y;
          for (; i <= e; i += 2) {
            const pu = y < NY - 1 ? p[i + SY] : p[i],
              pd = y ? p[i - SY] : p[i];
            p[i] += 1.55 * ((p[i + SX] + p[i - SX] + p[i + SZ] + p[i - SZ] + ky * (pu + pd) - div[i]) / den - p[i]);
          }
        }
  each((i, x, y) => {
    u[i] -= (0.5 * (p[i + SX] - p[i - SX])) / CX;
    w[i] -= (0.5 * (p[i + SZ] - p[i - SZ])) / CX;
    v[i] -= (0.5 * ((y < NY - 1 ? p[i + SY] : p[i]) - (y ? p[i - SY] : p[i]))) / CY;
    if (y === 0 && v[i] < 0) v[i] = 0;
    if (y === NY - 1 && v[i] > 0) v[i] = 0;
  });
  let nb = null,
    mxS = 0,
    hot = 0,
    layer = 0,
    ln = 0;
  const kT = Math.exp(-dt * 0.11),
    kS = Math.exp(-dt * 0.0085),
    kA = Math.exp(-dt * 0.055);
  each((i, x, y, z) => {
    let X = x - (u[i] * dt) / CX,
      Y = y - (v[i] * dt) / CY,
      Z = z - (w[i] * dt) / CX;
    X = X < 0 ? 0 : X > NX - 1.01 ? NX - 1.01 : X;
    Y = Y < 0 ? 0 : Y > NY - 1.01 ? NY - 1.01 : Y;
    Z = Z < 0 ? 0 : Z > NZ - 1.01 ? NZ - 1.01 : Z;
    const a = X | 0,
      b = Y | 0,
      c = Z | 0,
      fx = X - a,
      fy = Y - b,
      fz = Z - c,
      o = a + SZ * c + SY * b;
    const w00 = (1 - fx) * (1 - fz),
      w10 = fx * (1 - fz),
      w01 = (1 - fx) * fz,
      w11 = fx * fz,
      g = 1 - fy;
    const s = (q) =>
      g * (q[o] * w00 + q[o + 1] * w10 + q[o + SZ] * w01 + q[o + SZ + 1] * w11) +
      fy * (q[o + SY] * w00 + q[o + SY + 1] * w10 + q[o + SY + SZ] * w01 + q[o + SY + SZ + 1] * w11);
    u2[i] = s(u);
    v2[i] = s(v);
    w2[i] = s(w);
    const t = s(T) * kT,
      sm = s(S) * kS,
      st = s(A) * kA;
    t2[i] = t < 0.002 ? 0 : t;
    s2[i] = sm < 0.0015 ? 0 : sm;
    a2[i] = st < 0.002 ? 0 : st;
    const near = y === NY - 1 ? 1.9 : 1;
    if (sm > 0.02) dep[i] = Math.min(1, dep[i] + sm * dt * 0.022 * near * (1 + t));
    if (t > 0.01 || sm > 0.006 || st > 0.006) {
      if (!nb) nb = [x, x, z, z];
      else {
        if (x < nb[0]) nb[0] = x;
        if (x > nb[1]) nb[1] = x;
        if (z < nb[2]) nb[2] = z;
        if (z > nb[3]) nb[3] = z;
      }
      if (sm > mxS) mxS = sm;
      if (t > hot) hot = t;
    }
  });
  each((i) => {
    u[i] = u2[i];
    v[i] = v2[i];
    w[i] = w2[i];
    T[i] = t2[i];
    S[i] = s2[i];
    A[i] = a2[i];
  });
  box = nb || box;
  if (!nb) {
    box = null;
  } // smoke layer height averaged over smoky columns
  each((i, x, y, z) => {
    if (y) return;
    let h = NY;
    for (let q = NY - 1; q >= 0; q--)
      if (S[i + SY * q] > 0.05) h = q;
      else if (q < NY - 2) break;
    if (h < NY) {
      layer += h;
      ln++;
    }
  });
  return { max: mxS, hot, layer: ln > 20 ? (layer / ln) * CY : 10.4, cover: ln / (NX * NZ) };
}
let last = 0;
self.onmessage = (e) => {
  const m = e.data;
  if (m.occ) {
    occ = m.occ;
    return;
  }
  if (m.vent) {
    for (let i = 0; i < N; i++) {
      S[i] *= m.vent;
      A[i] *= m.vent;
      T[i] *= m.vent;
    }
    return;
  }
  const t0 = Date.now();
  const st = step(m.dt, m.src, m.time);
  const o = m.tex,
    q = m.vel;
  for (let i = 0; i < N; i++) {
    const j = i * 4;
    o[j] = Math.min(255, S[i] * 200);
    o[j + 1] = Math.min(255, T[i] * 130);
    o[j + 2] = Math.min(255, dep[i] * 255);
    o[j + 3] = Math.min(255, A[i] * 200);
    q[i * 3] = Math.max(-127, Math.min(127, u[i] * 16));
    q[i * 3 + 1] = Math.max(-127, Math.min(127, v[i] * 16));
    q[i * 3 + 2] = Math.max(-127, Math.min(127, w[i] * 16));
  }
  self.postMessage({ tex: o, vel: q, st, active: !!box, ms: Date.now() - t0 }, [o.buffer, q.buffer]);
  last = t0;
  void last;
};
