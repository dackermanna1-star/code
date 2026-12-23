// Meshes gloved arms from a signed distance field and attaches skin weights.
//   node tools/hands/bake.mjs   ->  public/assets/hands.bin
// Layout: u32 vertex count, u32 index count, then per vertex 8 x i16 (position / 0.5 m, part, normal, 0), 4 x u8 (bone a, bone b, weight b, occlusion), then u16 indices.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { MeshoptSimplifier } from 'meshoptimizer';
import { FINGERS, joints } from '../../src/shared/hand.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
await MeshoptSimplifier.ready;
const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const smax = (a, b, k) => -smin(-a, -b, k),
  clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  mix = (a, b, t) => a + (b - a) * t,
  smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
/** Distance to a cone with round ends. */
function cone(p, a, b, ra, rb) {
  const bx = b[0] - a[0],
    by = b[1] - a[1],
    bz = b[2] - a[2],
    px = p[0] - a[0],
    py = p[1] - a[1],
    pz = p[2] - a[2],
    t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - mix(ra, rb, t);
}
const ellipsoid = (p, c, r) => {
  const x = (p[0] - c[0]) / r[0],
    y = (p[1] - c[1]) / r[1],
    z = (p[2] - c[2]) / r[2],
    k = Math.hypot(x, y, z),
    g = Math.hypot(x / r[0], y / r[1], z / r[2]);
  return k < 1e-6 ? -Math.min(...r) : (k * (k - 1)) / g;
};
const J = FINGERS.map(joints);
/** Cheap smooth noise for folds. */
const wob = (x, y, z) =>
  Math.sin(x * 1.3 + y * 2.1) * Math.sin(y * 1.7 - z * 1.1 + 1.3) +
  0.5 * Math.sin(z * 2.9 + x * 2.3 + 0.7) * Math.sin(y * 3.1 + 2.1);

function glove(p) {
  let palm = 1;
  // Metacarpals, heel of the hand and thumb muscle.
  FINGERS.slice(0, 4).forEach((f, i) => {
    const s = [mix(-0.014, 0.017, i / 3), 0.001, -0.006];
    palm = smin(palm, cone(p, s, f.base, 0.0185, f.r[0] + 0.0024), 0.016);
  });
  palm = smin(palm, ellipsoid(p, [-0.019, -0.0125, -0.044], [0.0185, 0.0165, 0.034]), 0.014);
  palm = smin(palm, ellipsoid(p, [0.0225, -0.0105, -0.04], [0.0165, 0.0145, 0.036]), 0.014);
  palm = smin(palm, cone(p, [0, 0, 0.02], [0, 0, -0.012], 0.0255, 0.0245), 0.022);
  let d = palm;
  FINGERS.forEach((f, i) => {
    const q = J[i];
    let g = 1;
    for (let k = 0; k < 3; k++) g = smin(g, cone(p, q[k], q[k + 1], f.r[k], f.r[k + 1]), 0.0025);
    // Knuckles slightly thicker, bands of folded material on either side of each joint.
    for (let k = 1; k < 3; k++) {
      const c = q[k],
        l = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]);
      if (l < 0.03) {
        const e = [q[k + 1][0] - q[k][0], q[k + 1][1] - q[k][1], q[k + 1][2] - q[k][2]],
          m = Math.hypot(...e),
          t = ((p[0] - c[0]) * e[0] + (p[1] - c[1]) * e[1] + (p[2] - c[2]) * e[2]) / m;
        g -= 0.00075 * Math.exp(-((t / 0.0052) ** 2));
        g +=
          0.0006 *
          Math.cos(t * 1000) *
          Math.exp(-((t / 0.0095) ** 2)) *
          smooth(-0.2, 0.7, i === 4 ? 0.4 : (p[1] - c[1]) / f.r[k]);
      }
    }
    d = smin(d, g, i === 4 ? 0.013 : 0.0075);
  });
  // Loose material across the back and palm.
  const back = smooth(-0.004, 0.012, p[1]);
  d += 0.00055 * wob(p[0] * 150, p[1] * 90, p[2] * 95) * smooth(-0.1, -0.075, p[2]) * (0.4 + 0.6 * back);
  // Cuff
  const cuff = smax(
    Math.hypot(p[0] / 1.22, p[1] + 0.001) - mix(0.0262, 0.0305, smooth(-0.01, 0.045, p[2])),
    Math.max(-0.006 - p[2], p[2] - 0.052),
    0.003,
  );
  d = smin(d, cuff, 0.005);
  const seam =
    Math.abs(Math.hypot(p[0] / 1.22, p[1] + 0.001) - 0.0305) < 0.004 && Math.abs(p[2] - 0.0475) < 0.0022 ? 0.0006 : 0;
  return d - seam;
}
/** Moulded guard following the glove: one piece over the knuckles and a small plate on each finger. */
const KNUCKLES = FINGERS.slice(0, 4).map((f, i) => [J[i][0][0], J[i][0][2] + 0.0035]);
function guard(p) {
  if (p[1] < -0.002) return 0.01;
  const g = glove(p);
  let line = 1,
    dome = 0;
  for (let i = 0; i < 3; i++) {
    const [ax, az] = KNUCKLES[i],
      [bx, bz] = KNUCKLES[i + 1],
      ex = i === 2 ? bx + 0.002 : bx,
      dx = ex - ax,
      dz = bz - az,
      t = clamp(((p[0] - ax) * dx + (p[2] - az) * dz) / (dx * dx + dz * dz), 0, 1);
    line = Math.min(line, Math.hypot(p[0] - ax - dx * t, p[2] - az - dz * t));
  }
  KNUCKLES.forEach(([x, z]) => {
    const r = Math.hypot((p[0] - x) / 0.0098, (p[2] - z) / 0.0115);
    dome = Math.max(dome, smooth(1, 0.35, r));
  });
  const up = smooth(0.0035, 0.007, p[1] - (0.004 - Math.abs(p[0]) * 0.1));
  let d = smax(g - (0.0021 + 0.0034 * dome), smax(line - 0.0118, (0.5 - up) * 0.01, 0.0016), 0.0016);
  FINGERS.slice(0, 4).forEach((f, i) => {
    const a = J[i][0],
      b = J[i][1],
      u = [(b[0] - a[0]) / f.len[0], (b[2] - a[2]) / f.len[0]],
      t = (p[0] - a[0]) * u[0] + (p[2] - a[2]) * u[1],
      w = Math.abs((p[0] - a[0]) * u[1] - (p[2] - a[2]) * u[0]);
    if (p[1] < a[1] + f.r[0] * 0.35) return;
    const mid = f.len[0] * 0.63;
    d = Math.min(d, smax(g - 0.0017, smax(w - 0.0056, Math.abs(t - mid) - 0.0092, 0.004), 0.0012));
  });
  return smax(d, -(g + 0.0012), 0.0008);
}
const strap = (p) => {
  const r = Math.hypot(p[0] / 1.22, p[1] + 0.001) - 0.0296,
    z = Math.abs(p[2] - 0.0195) - 0.0112,
    band = smax(Math.abs(r) - 0.0018, z, 0.0012),
    tab = smax(
      smax(Math.abs(p[1] - 0.0305) - 0.0016, Math.abs(p[2] - 0.0195) - 0.0098, 0.001),
      Math.abs(p[0] - 0.006) - 0.017,
      0.001,
    );
  return Math.min(band, tab);
};
/** Jacket sleeve with folds. */
function sleeve(p) {
  const z = p[2],
    r0 = mix(0.0335, 0.052, smooth(0.03, 0.32, z)) + 0.008 * smooth(0.28, 0.47, z),
    a = Math.atan2(p[1], p[0]),
    fold =
      0.0022 *
        Math.sin(z * 120 + Math.sin(a * 2 + z * 21) * 1.9) *
        smooth(0.045, 0.1, z) *
        (0.6 + 0.4 * Math.sin(a * 3 + 1)) +
      0.0014 * wob(p[0] * 70, p[1] * 70, z * 60);
  const hem =
      0.0016 * smooth(0.0135, 0.012, Math.abs(z - 0.0545)) + 0.0009 * smooth(0.0012, 0.0004, Math.abs(z - 0.0605)),
    r = Math.hypot(p[0] / 1.14, p[1]),
    out = smax(r - r0 - fold - hem, Math.max(0.041 - z, z - 0.485), 0.0035);
  return smax(out, -smax(r - (r0 - 0.0048), z - 0.066, 0.003), 0.002);
}

/** Naive surface nets with vertices pulled onto the surface. */
function mesh(f, lo, hi, h, target, part) {
  const n = [0, 1, 2].map((c) => Math.ceil((hi[c] - lo[c]) / h) + 1),
    v = new Float32Array(n[0] * n[1] * n[2]),
    at = (i, j, k) => i + n[0] * (j + n[1] * k);
  for (let k = 0; k < n[2]; k++)
    for (let j = 0; j < n[1]; j++)
      for (let i = 0; i < n[0]; i++) v[at(i, j, k)] = f([lo[0] + i * h, lo[1] + j * h, lo[2] + k * h]);
  const id = new Int32Array(v.length).fill(-1),
    pos = [],
    idx = [];
  const grad = (p) => {
    const e = h * 0.35,
      g = [0, 1, 2].map((c) => {
        const a = [...p],
          b = [...p];
        a[c] += e;
        b[c] -= e;
        return f(a) - f(b);
      }),
      l = Math.hypot(...g) || 1;
    return { g: g.map((x) => x / l), s: l / (2 * e) };
  };
  for (let k = 0; k < n[2] - 1; k++)
    for (let j = 0; j < n[1] - 1; j++)
      for (let i = 0; i < n[0] - 1; i++) {
        let x = 0,
          y = 0,
          z = 0,
          m = 0;
        const c = (a, b, q) => v[at(i + a, j + b, k + q)];
        for (const [a, b] of [
          [
            [0, 0, 0],
            [1, 0, 0],
          ],
          [
            [0, 1, 0],
            [1, 1, 0],
          ],
          [
            [0, 0, 1],
            [1, 0, 1],
          ],
          [
            [0, 1, 1],
            [1, 1, 1],
          ],
          [
            [0, 0, 0],
            [0, 1, 0],
          ],
          [
            [1, 0, 0],
            [1, 1, 0],
          ],
          [
            [0, 0, 1],
            [0, 1, 1],
          ],
          [
            [1, 0, 1],
            [1, 1, 1],
          ],
          [
            [0, 0, 0],
            [0, 0, 1],
          ],
          [
            [1, 0, 0],
            [1, 0, 1],
          ],
          [
            [0, 1, 0],
            [0, 1, 1],
          ],
          [
            [1, 1, 0],
            [1, 1, 1],
          ],
        ]) {
          const s = c(...a),
            t = c(...b);
          if (s < 0 === t < 0) continue;
          const w = s / (s - t);
          x += a[0] + (b[0] - a[0]) * w;
          y += a[1] + (b[1] - a[1]) * w;
          z += a[2] + (b[2] - a[2]) * w;
          m++;
        }
        if (!m) continue;
        let p = [lo[0] + (i + x / m) * h, lo[1] + (j + y / m) * h, lo[2] + (k + z / m) * h];
        for (let q = 0; q < 3; q++) {
          const d = f(p),
            { g, s } = grad(p),
            w = clamp(d / Math.max(s, 0.3), -h * 0.6, h * 0.6);
          p = p.map((u, c2) => u - g[c2] * w);
        }
        id[at(i, j, k)] = pos.length / 3;
        pos.push(...p);
      }
  const U = [1, n[0], n[0] * n[1]];
  for (let k = 1; k < n[2] - 1; k++)
    for (let j = 1; j < n[1] - 1; j++)
      for (let i = 1; i < n[0] - 1; i++) {
        const o = at(i, j, k),
          s = v[o] < 0;
        for (let c = 0; c < 3; c++) {
          if (v[o + U[c]] < 0 === s) continue;
          const a = U[(c + 1) % 3],
            b = U[(c + 2) % 3],
            q = [id[o], id[o - a], id[o - a - b], id[o - b]];
          if (q.some((x) => x < 0)) continue;
          if (s) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
          else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
        }
      }
  const P = new Float32Array(pos),
    full = new Uint32Array(idx),
    nrm = new Float32Array(P.length);
  for (let i = 0; i < P.length; i += 3) {
    const { g } = grad([P[i], P[i + 1], P[i + 2]]);
    nrm.set(g, i);
  }
  const [small, err] = MeshoptSimplifier.simplifyWithAttributes(
    full,
    P,
    3,
    nrm,
    3,
    [0.35, 0.35, 0.35],
    null,
    target * 3,
    0.02,
    [],
  );
  console.log(part, 'verts', P.length / 3, 'tris', full.length / 3, '->', small.length / 3, 'error', err.toFixed(4));
  const map = new Map(),
    out = { p: [], n: [], i: [], part };
  for (const q of small) {
    let k = map.get(q);
    if (k === undefined) {
      map.set(q, (k = map.size));
      out.p.push(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]);
      out.n.push(nrm[q * 3], nrm[q * 3 + 1], nrm[q * 3 + 2]);
    }
    out.i.push(k);
  }
  return out;
}

const parts = [
  mesh(glove, [-0.115, -0.05, -0.215], [0.07, 0.05, 0.06], 0.00165, 9600, 0),
  mesh(guard, [-0.06, -0.012, -0.16], [0.06, 0.04, -0.06], 0.0009, 3000, 1),
  mesh(strap, [-0.05, -0.05, 0.0], [0.05, 0.05, 0.04], 0.0016, 900, 2),
  mesh(sleeve, [-0.085, -0.08, 0.03], [0.085, 0.08, 0.492], 0.0028, 3800, 3),
];
/** Bones and blend weight for a rest position. */
function skin(p, part) {
  if (part === 3) {
    const w = smooth(0.05, 0.1, p[2]);
    return [0, 16, 0.35 + 0.65 * w];
  }
  if (part === 2) return [0, 16, 0.35 * smooth(0.0, 0.05, p[2])];
  let best = 0,
    bd = 1e9;
  FINGERS.forEach((f, i) => {
    const q = J[i];
    for (let k = 0; k < 3; k++) {
      const d = cone(p, q[k], q[k + 1], f.r[k], f.r[k + 1]);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
  });
  if (part === 1) {
    const f = FINGERS[best],
      q = J[best],
      t = Math.hypot(p[0] - q[0][0], p[2] - q[0][2]);
    return p[2] < q[0][2] - 0.012 && t > 0.0145 ? [1 + best * 3, 0, 0] : [0, 0, 0];
  }
  const f = FINGERS[best],
    q = J[best],
    d = [0, 1, 2].map((c) => (q[3][c] - q[0][c]) / (f.len[0] + f.len[1] + f.len[2])),
    t = (p[0] - q[0][0]) * d[0] + (p[1] - q[0][1]) * d[1] + (p[2] - q[0][2]) * d[2],
    b = 1 + best * 3;
  const w0 = best === 4 ? 0.012 : 0.0125,
    off = best === 4 ? 0.004 : 0.002,
    a = smooth(off - w0, off + w0, t);
  if (a < 1) {
    const near = smooth(0.012, 0.0, bd);
    return [0, b, a * near];
  }
  const e1 = f.len[0],
    e2 = f.len[0] + f.len[1],
    w = 0.0072;
  if (t < e1 + w) return [b, b + 1, smooth(e1 - w, e1 + w, t)];
  return [b + 1, b + 2, smooth(e2 - w, e2 + w, t)];
}
const whole = (p) => Math.min(glove(p), sleeve(p), strap(p), guard(p));
/** Short-range occlusion between fingers and under the straps. */
function ao(p, n) {
  let s = 0;
  for (const [d, w] of [
    [0.0025, 0.4],
    [0.006, 0.35],
    [0.012, 0.25],
  ])
    s += w * clamp(whole([p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d]) / d, 0, 1);
  return s;
}
const nv = parts.reduce((a, q) => a + q.p.length / 3, 0),
  ni = parts.reduce((a, q) => a + q.i.length, 0),
  buf = Buffer.alloc(8 + nv * 20 + ni * 2);
buf.writeUInt32LE(nv, 0);
buf.writeUInt32LE(ni, 4);
let o = 8,
  base = 0;
const q16 = (x) => clamp(Math.round(x * 32767), -32767, 32767);
for (const m of parts)
  for (let i = 0; i < m.p.length; i += 3) {
    const p = m.p.slice(i, i + 3),
      n = m.n.slice(i, i + 3);
    for (const x of p) {
      buf.writeInt16LE(q16(x / 0.5), o);
      o += 2;
    }
    buf.writeInt16LE(m.part, o);
    o += 2;
    for (const x of n) {
      buf.writeInt16LE(q16(x), o);
      o += 2;
    }
    buf.writeInt16LE(0, o);
    o += 2;
    const [a, b, w] = skin(p, m.part);
    buf[o++] = a;
    buf[o++] = b;
    buf[o++] = Math.round(w * 255);
    buf[o++] = Math.round(ao(p, n) * 255);
  }
for (const m of parts) {
  for (const i of m.i) {
    buf.writeUInt16LE(i + base, o);
    o += 2;
  }
  base += m.p.length / 3;
}
writeFileSync(join(root, 'public/assets/hands.bin'), buf);
console.log('hands.bin', (buf.length / 1024).toFixed(0), 'KB', nv, 'vertices', ni / 3, 'triangles');
