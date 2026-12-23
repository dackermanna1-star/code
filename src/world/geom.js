// Mesh builder + archetype geometry. Archetypes live in unit half-extent space [-1,1]^3 and are
// scaled per instance; `bev` is an absolute (metre) inset so bevels stay crisp at any size.
import * as THREE from 'three';
const T = Math.PI * 2;
export class GB {
  constructor() {
    this.p = [];
    this.n = [];
    this.uv = [];
    this.b = [];
    this.c = [];
    this.m = [];
    this.i = [];
    this.col = [1, 1, 1];
    this.mr = [0.6, 0, 0, 0];
  }
  mat(color, rough = 0.6, metal = 0, emis = 0, cell = 0) {
    const c = new THREE.Color(color);
    this.col = [c.r, c.g, c.b];
    this.mr = [rough, metal, emis, cell];
    return this;
  }
  v(x, y, z, nx, ny, nz, u, v, bx = 0, by = 0, bz = 0) {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.uv.push(u, v);
    this.b.push(bx, by, bz);
    this.c.push(...this.col);
    this.m.push(...this.mr);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) {
    this.i.push(a, b, c);
  }
  quad(a, b, c, d) {
    this.i.push(a, b, c, a, c, d);
  }
  // axis aligned box; uv: null => wood/plain planar mapping in metres, rect => [u0,v0,u1,v1] on the ±z faces
  box(cx, cy, cz, hx, hy, hz, o = {}) {
    const f = [
      [0, 0, 1, 1, 0, 0, 0, 1, 0],
      [0, 0, -1, -1, 0, 0, 0, 1, 0],
      [1, 0, 0, 0, 0, -1, 0, 1, 0],
      [-1, 0, 0, 0, 0, 1, 0, 1, 0],
      [0, 1, 0, 1, 0, 0, 0, 0, -1],
      [0, -1, 0, 1, 0, 0, 0, 0, 1],
    ];
    const rot = o.rot || 0,
      cr = Math.cos(rot),
      sr = Math.sin(rot),
      rz = o.rz || 0,
      cz2 = Math.cos(rz),
      sz2 = Math.sin(rz),
      rx = o.rx || 0,
      cx2 = Math.cos(rx),
      sx2 = Math.sin(rx);
    const R = (x, y, z) => {
      let a = x * cz2 - y * sz2,
        b = x * sz2 + y * cz2,
        c = z;
      let y2 = b * cx2 - c * sx2,
        z2 = b * sx2 + c * cx2;
      return [a * cr + z2 * sr, y2, -a * sr + z2 * cr];
    };
    f.forEach(([nx, ny, nz, ux, uy, uz, vx, vy, vz], k) => {
      if (o.skip && o.skip.includes(k)) return;
      const id = [];
      const N = R(nx, ny, nz);
      const hu = Math.abs(ux) * hx + Math.abs(uz) * hz,
        hv = Math.abs(vy) * hy + Math.abs(vz) * hz;
      for (const [su, sv] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const P = R(nx * hx + ux * su * hx + vx * sv * hx, ny * hy + uy * su * hy + vy * sv * hy, nz * hz + uz * su * hz + vz * sv * hz);
        let u, v;
        if (o.uv && (k < 2 || o.all)) {
          const [a, b, c, d] = o.uv;
          u = su < 0 ? a : c;
          v = sv < 0 ? d : b;
        } else {
          const s = o.s || 0.8;
          const long = hu > hv;
          u = 0.5 + (long ? su * hu : sv * hv) * s * 0.5 + cx * 0.13;
          v = 0.5 + (long ? sv * hv : su * hu) * s * 0.5 + cz * 0.17;
        }
        id.push(this.v(cx + P[0], cy + P[1], cz + P[2], N[0], N[1], N[2], u, v));
      }
      this.quad(...id);
    });
    return this;
  }
  // tube from a to b
  cyl(a, b, r0, r1 = r0, seg = 8, cap = true) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(),
      u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(),
      w = d.clone().cross(u);
    const ring = [[], []];
    for (let e = 0; e < 2; e++)
      for (let i = 0; i <= seg; i++) {
        const t = (i / seg) * T,
          x = Math.cos(t),
          y = Math.sin(t),
          r = e ? r1 : r0,
          q = e ? b : a;
        const nx = u.x * x + w.x * y,
          ny = u.y * x + w.y * y,
          nz = u.z * x + w.z * y;
        ring[e].push(this.v(q[0] + nx * r, q[1] + ny * r, q[2] + nz * r, nx, ny, nz, i / seg, 0.5 + e * 0.3));
      }
    for (let i = 0; i < seg; i++) this.quad(ring[0][i], ring[0][i + 1], ring[1][i + 1], ring[1][i]);
    if (cap)
      for (let e = 0; e < 2; e++) {
        const q = e ? b : a,
          r = e ? r1 : r0,
          s = e ? 1 : -1;
        if (r < 1e-4) continue;
        const c = this.v(q[0], q[1], q[2], d.x * s, d.y * s, d.z * s, 0.5, 0.5);
        const ids = [];
        for (let i = 0; i <= seg; i++) {
          const t = (i / seg) * T,
            x = Math.cos(t) * r,
            y = Math.sin(t) * r;
          ids.push(this.v(q[0] + u.x * x + w.x * y, q[1] + u.y * x + w.y * y, q[2] + u.z * x + w.z * y, d.x * s, d.y * s, d.z * s, 0.5, 0.5));
        }
        for (let i = 0; i < seg; i++) e ? this.tri(c, ids[i], ids[i + 1]) : this.tri(c, ids[i + 1], ids[i]);
      }
    return this;
  }
  // surface of revolution about y. prof: [r, y, regionV] ; label wraps uv u over 0..1
  lathe(prof, seg, uvf, cx = 0, cy = 0, cz = 0) {
    const rows = [];
    for (let j = 0; j < prof.length; j++) {
      const [r, y] = prof[j];
      const a = prof[Math.max(0, j - 1)],
        b = prof[Math.min(prof.length - 1, j + 1)];
      let nr = b[1] - a[1],
        ny = a[0] - b[0];
      const l = Math.hypot(nr, ny) || 1;
      nr /= l;
      ny /= l;
      const row = [];
      for (let i = 0; i <= seg; i++) {
        const t = (i / seg) * T,
          s = Math.sin(t),
          c = Math.cos(t);
        const [u, v] = uvf(i / seg, j, r, y, s, c);
        row.push(this.v(cx + s * r, cy + y, cz + c * r, s * nr, ny, c * nr, u, v));
      }
      rows.push(row);
    }
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < seg; i++) this.quad(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]);
    return this;
  }
  build(norm) {
    // norm: divide positions by half extents => unit space
    const g = new THREE.InstancedBufferGeometry(),
      p = new Float32Array(this.p);
    if (norm)
      for (let i = 0; i < p.length; i += 3) {
        p[i] /= norm[0];
        p[i + 1] /= norm[1];
        p[i + 2] /= norm[2];
        for (let k = 0; k < 3; k++) this.n[i + k] *= norm[k];
      }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('bev', new THREE.BufferAttribute(new Float32Array(this.b), 3));
    g.setAttribute('col', new THREE.BufferAttribute(new Uint8Array(this.c.map((v) => Math.round(Math.sqrt(v) * 255))), 3, true));
    g.setAttribute('mr', new THREE.BufferAttribute(new Uint8Array(this.m.map((v) => Math.round(v * 255))), 4, true));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    g.setIndex(
      this.p.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1),
    );
    return g;
  }
}
const pad = 0.006;
function boxUV(k, su, sv) {
  const a = (su + 1) / 2,
    b = 1 - (sv + 1) / 2;
  if (k < 2) return [pad + a * (1 - 2 * pad), pad + b * (0.5 - 2 * pad)];
  if (k < 4) return [pad + a * (0.5 - 2 * pad), 0.5 + pad + b * (0.5 - 2 * pad)];
  return [0.5 + pad + a * (0.5 - 2 * pad), 0.5 + pad + b * (0.5 - 2 * pad)];
}
const FACES = [
  [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
  [
    [0, 0, -1],
    [-1, 0, 0],
    [0, 1, 0],
  ],
  [
    [1, 0, 0],
    [0, 0, -1],
    [0, 1, 0],
  ],
  [
    [-1, 0, 0],
    [0, 0, 1],
    [0, 1, 0],
  ],
  [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, -1],
  ],
  [
    [0, -1, 0],
    [1, 0, 0],
    [0, 0, 1],
  ],
];
function unitBox(bevel, rough) {
  const g = new GB();
  g.mat('#fff', rough);
  const B = bevel;
  const corner = (k, su, sv, uk = k, us = su, vs = sv) => {
    const [n, u, v] = FACES[k];
    const P = [0, 1, 2].map((a) => n[a] + u[a] * su + v[a] * sv);
    const b = [0, 1, 2].map((a) => (n[a] ? 0 : -P[a] * B));
    const [U, V] = boxUV(uk, us, vs);
    return g.v(...P, ...n, U, V, ...b);
  };
  const C = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  FACES.forEach((_, k) => g.quad(...C.map(([a, b]) => corner(k, a, b))));
  if (!bevel) return g.build();
  // edge strips: positions from two faces, colour from the first so no texture smears across the seam
  for (let k = 0; k < 6; k++)
    for (let l = k + 1; l < 6; l++) {
      const [n1, u1, v1] = FACES[k],
        [n2] = FACES[l];
      if (n1.some((x, a) => x && n2[a])) continue;
      const ends = C.filter(([a, b]) => [0, 1, 2].some((q) => n2[q] && u1[q] * a + v1[q] * b === n2[q]));
      const other = (a, b) => {
        const P = [0, 1, 2].map((q) => n1[q] + u1[q] * a + v1[q] * b);
        const [, u2, v2] = FACES[l];
        const d = (w) => w[0] * P[0] + w[1] * P[1] + w[2] * P[2];
        return [d(u2), d(v2)];
      };
      const [e0, e1] = ends,
        o0 = other(...e0),
        o1 = other(...e1);
      const A = corner(k, ...e0),
        Bq = corner(k, ...e1),
        D = corner(l, ...o0, k, ...e0),
        Cq = corner(l, ...o1, k, ...e1);
      orient(g, [A, Bq, Cq], [n1, n2]) ? g.quad(A, Bq, Cq, D) : g.quad(A, D, Cq, Bq);
    }
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) {
        const ks = [sz > 0 ? 0 : 1, sx > 0 ? 2 : 3, sy > 0 ? 4 : 5];
        const id = ks.map((k) => {
          const [, u, v] = FACES[k];
          const d = (w) => w[0] * sx + w[1] * sy + w[2] * sz;
          const [, u0, v0] = FACES[ks[0]];
          const e = (w) => w[0] * sx + w[1] * sy + w[2] * sz;
          return corner(k, d(u), d(v), ks[0], e(u0), e(v0));
        });
        sx * sy * sz > 0 ? g.tri(id[0], id[1], id[2]) : g.tri(id[0], id[2], id[1]);
      }
  return g.build();
}
function orient(g, [a, b, c], ns) {
  const q = (i) => [0, 1, 2].map((k) => g.p[i * 3 + k] + g.b[i * 3 + k] * 10);
  const A = q(a),
    B = q(b),
    C = q(c);
  const u = B.map((x, i) => x - A[i]),
    v = C.map((x, i) => x - A[i]);
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const m = ns[0].map((x, i) => x + ns[1][i]);
  return n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > 0;
}
// soft deformed box: grid per face pushed through f(x,y,z)
function softBox(nu, nv, f, rough, uvmode) {
  const g = new GB();
  g.mat('#fff', rough);
  const ids = [];
  FACES.forEach(([n, u, v], k) => {
    const a = k < 4 ? nu : nu,
      b = k < 4 ? (uvmode === 'bag' ? 2 : nv) : nu;
    const row = [];
    for (let j = 0; j <= b; j++)
      for (let i = 0; i <= a; i++) {
        const su = (i / a) * 2 - 1,
          sv = (j / b) * 2 - 1;
        const P = [0, 1, 2].map((q) => n[q] + u[q] * su + v[q] * sv);
        const Q = f(...P, k);
        let uv;
        if (uvmode === 'bag') {
          uv =
            k === 4
              ? [pad + ((P[2] + 1) / 2) * 0 + ((P[0] + 1) / 2) * (1 - 2 * pad), pad + ((P[2] + 1) / 2) * (0.5 - 2 * pad)]
              : k === 5
                ? [pad + ((P[0] + 1) / 2) * (1 - 2 * pad), 0.5 + pad + ((P[2] + 1) / 2) * (0.5 - 2 * pad)]
                : [0.55 + (P[0] + 1) * 0.1, 0.52 + (P[1] + 1) * 0.02];
        } else uv = boxUV(k, su, sv);
        row.push(g.v(...Q, 0, 0, 0, ...uv));
      }
    for (let j = 0; j < b; j++)
      for (let i = 0; i < a; i++) g.quad(row[j * (a + 1) + i], row[j * (a + 1) + i + 1], row[(j + 1) * (a + 1) + i + 1], row[(j + 1) * (a + 1) + i]);
    ids.push(row);
  });
  // smooth normals over welded positions
  const acc = new Map(),
    key = (i) =>
      g.p
        .slice(i * 3, i * 3 + 3)
        .map((x) => x.toFixed(3))
        .join();
  for (let t = 0; t < g.i.length; t += 3) {
    const [a, b, c] = [g.i[t], g.i[t + 1], g.i[t + 2]].map((i) => new THREE.Vector3(...g.p.slice(i * 3, i * 3 + 3)));
    const n = b.sub(a).cross(c.sub(a));
    for (let q = 0; q < 3; q++) {
      const k = key(g.i[t + q]);
      acc.has(k) ? acc.get(k).add(n) : acc.set(k, n.clone());
    }
  }
  for (let i = 0; i < g.p.length / 3; i++) {
    const n = acc.get(key(i)).clone().normalize();
    g.n[i * 3] = n.x;
    g.n[i * 3 + 1] = n.y;
    g.n[i * 3 + 2] = n.z;
  }
  return g.build();
}
const pillow = (x, y, z, k) => {
  const e = Math.max(Math.abs(x) ** 3, Math.abs(z) ** 4);
  const h = 0.22 + 0.78 * Math.sqrt(Math.max(0, 1 - e * 0.93));
  const w = 1 - 0.05 * (1 - Math.abs(z)) * 1;
  return [x * w + 0.012 * Math.sin(z * 9 + y), y * h + 0.05 * Math.sin(x * 5.1 + z * 3.7) * (y > 0 ? 1 : 0), z * (1 - 0.03 * Math.cos(x * 4))];
};
const cloth = (x, y, z) => {
  const e = Math.max(Math.abs(x), Math.abs(z)) ** 8;
  return [x * (1 - 0.04 * y * y), y * (1 - 0.25 * e) + 0.05 * Math.sin(x * 4 + z * 3), z * (1 - 0.05 * y * y)];
};
const rolls = (x, y, z) => {
  const b = (a, n) => 0.93 + 0.07 * Math.abs(Math.sin((((a + 1) * Math.PI) / 2) * n));
  return [x * b(z, 2), y * (0.95 + 0.05 * b(x, 3)), z * b(x, 3)];
};
function lath(prof, seg, rough, top, bottomV = 0.5) {
  // prof [r,y,region] region: 'l' label | 't' top/lid | 's' solid
  const g = new GB();
  g.mat('#fff', rough);
  const lab = prof.filter((p) => p[2] === 'l'),
    y0 = lab[0][1],
    y1 = lab[lab.length - 1][1];
  g.lathe(prof, seg, (u, j, r, y, s, c) => {
    const k = prof[j][2];
    if (k === 'l') return [u, 0.5 - pad - ((y - y0) / (y1 - y0)) * (0.5 - 2 * pad)];
    if (k === 't') return [0.75 + s * r * 0.235, 0.75 + c * r * 0.235];
    return [0.02 + u * 0.44, 0.55 + (1 - (y + 1) / 2) * 0.4];
  });
  return g.build();
}
const jugProf = [
  [0, -1, 's'],
  [0.9, -1, 's'],
  [0.98, -0.92, 's'],
  [0.98, -0.8, 'l'],
  [0.98, 0.3, 'l'],
  [0.9, 0.46, 's'],
  [0.62, 0.66, 's'],
  [0.36, 0.76, 's'],
  [0.36, 0.8, 's'],
  [0.4, 0.8, 't'],
  [0.4, 1, 't'],
  [0, 1, 't'],
];
const tubProf = [
  [0, -1, 's'],
  [0.93, -1, 's'],
  [0.98, -0.94, 'l'],
  [0.98, 0.6, 'l'],
  [0.9, 0.66, 's'],
  [0.97, 0.68, 's'],
  [0.97, 0.96, 's'],
  [0.92, 1, 't'],
  [0, 1, 't'],
];
const tireProf = [
  [0.55, -0.72, 't'],
  [0.62, -0.92, 't'],
  [0.8, -1, 't'],
  [0.93, -0.86, 't'],
  [0.985, -0.62, 'l'],
  [1, 0, 'l'],
  [0.985, 0.62, 'l'],
  [0.93, 0.86, 't'],
  [0.8, 1, 't'],
  [0.62, 0.92, 't'],
  [0.55, 0.72, 't'],
  [0.55, -0.72, 't'],
];
function bottlePack() {
  // 6x4 bottles in shrink film
  const g = new GB();
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 4; j++) {
      const x = ((i - 2.5) / 3) * 0.985,
        z = ((j - 1.5) / 2) * 0.98,
        r = 0.163,
        rz = 1;
      g.mat('#fff', 0.12);
      const prof = [
        [r, -1],
        [r, 0.3],
        [r * 0.8, 0.52],
        [r * 0.38, 0.74],
        [r * 0.42, 1],
        [0, 1],
      ];
      const base = g.p.length / 3;
      g.lathe(prof, 7, (u, q, rr, y) => (q >= 4 ? [0.583 + 0.0, 0.6] : [((i + u) / 6) * 0.999, Math.max(0.004, 0.25 - y * 0.245)]), x, 0, 0);
      for (let k = base; k < g.p.length / 3; k++) {
        g.p[k * 3 + 2] = z + g.p[k * 3 + 2] * 1.5;
        if (g.p[k * 3 + 1] > 0.75 && g.p[k * 3 + 1] <= 1) {
          g.uv[k * 2] = 0.5 + (0.5 / 6) * 0.5;
          g.uv[k * 2 + 1] = 0.5 + 0.05;
        }
      }
    }
  return g.build();
}

// --- fixtures (built in metres, normalised to their half extents) --------------------------------------
const WOOD = '#ffffff';
function pallet(blue) {
  const g = new GB(),
    H = [0.6, 0.07, 0.5];
  g.mat(blue || WOOD, 0.85);
  for (let i = 0; i < 7; i++) g.box(0, 0.061, -0.45 + i * 0.15, 0.6, 0.009, 0.052);
  for (const x of [-0.575, 0, 0.575]) g.box(x, 0.0, 0, 0.022, 0.052, 0.5);
  for (const z of [-0.44, 0, 0.44]) g.box(0, -0.061, z, 0.6, 0.009, 0.05);
  return g.build(H);
}
function shelf(steel) {
  // 2.7m rack level: orange beams + wire deck/boards
  const g = new GB(),
    H = [1.35, 0.065, 0.55];
  for (const z of [-0.53, 0.53]) {
    g.mat('#e8590c', 0.42, 0.1);
    g.box(0, 0, z, 1.35, 0.062, 0.02);
    g.box(0, 0.03, z * 0.985, 1.35, 0.018, 0.034);
  }
  g.mat('#b9bdbf', 0.4, 0.7);
  for (let i = 0; i < 9; i++) g.box(-1.26 + i * 0.315, 0.045, 0, 0.006, 0.006, 0.52);
  for (let i = 0; i < 5; i++) g.box(0, 0.055, -0.42 + i * 0.21, 1.33, 0.004, 0.005);
  g.mat('#9c835f', 0.85);
  g.box(0, 0.058, 0, 1.33, 0.006, 0.5);
  return g.build(H);
}
function upright(h = 2.9) {
  const g = new GB(),
    H = [0.045, h, 0.55];
  g.mat('#2c4a45', 0.45, 0.2);
  for (const z of [-0.51, 0.51]) {
    g.box(0, 0, z, 0.04, h, 0.035);
  }
  g.mat('#2f514b', 0.5, 0.2);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const y0 = -h + 0.2 + (i * (2 * h - 0.4)) / n,
      y1 = y0 + (2 * h - 0.4) / n;
    g.cyl([0, y0, i % 2 ? 0.5 : -0.5], [0, y1, i % 2 ? -0.5 : 0.5], 0.016, 0.016, 4, false);
    g.cyl([0, y0, -0.5], [0, y0, 0.5], 0.014, 0.014, 4, false);
  }
  g.mat('#e3b21d', 0.5);
  for (const z of [-0.51, 0.51]) g.box(0, -h + 0.25, z + Math.sign(z) * 0.0, 0.045, 0.24, 0.04);
  return g.build(H);
}
function signpost() {
  const g = new GB(),
    H = [0.16, 0.4, 0.03];
  g.mat('#d8dadb', 0.3, 0.8);
  g.cyl([0, -0.4, 0], [0, 0.05, 0], 0.007, 0.007, 6);
  g.mat('#ffffff', 0.55, 0, 0, 1);
  g.box(0, 0.235, 0, 0.16, 0.16, 0.004, { uv: [0.02, 0.02, 0.98, 0.98] });
  g.box(0, 0.235, -0.006, 0.16, 0.16, 0.002, { uv: [0.02, 0.02, 0.98, 0.98], skip: [0] });
  return g.build(H);
}
function board(uv, w = 1, h = 1, d = 1) {
  const g = new GB();
  g.mat('#ffffff', 0.5, 0, 0, 1);
  g.box(0, 0, 0, w, h, d, { uv: uv || [0.01, 0.01, 0.99, 0.99] });
  return g.build([w, h, d]);
}
function bannerSeg() {
  const g = new GB();
  g.mat('#ffffff', 0.4, 0, 0, 0);
  g.box(0, 0, 0, 1, 1, 1, { uv: [0.004, 0.004, 0.996, 0.496] });
  return g.build();
}
function dtable() {
  const g = new GB(),
    H = [1.2, 0.39, 0.6];
  g.mat('#e9e8e4', 0.4);
  g.box(0, 0.37, 0, 1.2, 0.018, 0.6);
  g.mat('#9aa0a4', 0.35, 0.8);
  for (const x of [-1.05, 1.05]) for (const z of [-0.5, 0.5]) g.cyl([x, -0.39, z], [x, 0.35, z], 0.018, 0.018, 6);
  for (const x of [-1.05, 1.05]) g.cyl([x, -0.1, -0.5], [x, -0.1, 0.5], 0.012, 0.012, 5);
  g.cyl([-1.05, -0.1, 0], [1.05, -0.1, 0], 0.012, 0.012, 5);
  return g.build(H);
}
function foodtable() {
  const g = new GB(),
    H = [0.75, 0.38, 0.8];
  g.mat('#f2f1ee', 0.22);
  g.box(0, 0.36, 0, 0.73, 0.02, 0.36);
  g.mat('#cfcfca', 0.3);
  g.box(0, 0.335, 0, 0.72, 0.008, 0.35);
  g.mat('#a81a1f', 0.28, 0.1);
  for (const s of [-1, 1]) {
    g.box(0, 0.06, s * 0.66, 0.72, 0.022, 0.13);
    for (const x of [-0.5, 0.5]) {
      g.cyl([x, -0.38, s * 0.66], [x, 0.05, s * 0.66], 0.028, 0.028, 8);
      g.cyl([x, -0.02, s * 0.62], [x, 0.33, s * 0.15], 0.024, 0.024, 8);
    }
  }
  g.cyl([0, -0.38, 0], [0, 0.34, 0], 0.035, 0.035, 10);
  for (const x of [-0.5, 0.5]) {
    g.cyl([x, -0.36, -0.66], [x, -0.36, 0.66], 0.02, 0.02, 6);
  }
  return g.build(H);
}
function umbrella() {
  const g = new GB(),
    H = [0.15, 1.05, 0.15];
  g.mat('#d9dcde', 0.3, 0.8);
  g.cyl([0, -1.05, 0], [0, 1.02, 0], 0.019, 0.019, 8);
  for (let i = 0; i < 8; i++) {
    g.mat(i % 2 ? '#8e1218' : '#ecebe7', 0.75);
    const a = (i / 8) * T,
      b = ((i + 1) / 8) * T,
      r = [0.05, 0.13, 0.145, 0.1],
      y = [0.98, 0.55, 0.05, -0.32];
    const at = (t, k) => [Math.cos(t + k * 0.12) * r[k], y[k], Math.sin(t + k * 0.12) * r[k]];
    const m = (a + b) / 2;
    for (let k = 0; k < 3; k++)
      for (const [p, q] of [
        [a, m],
        [m, b],
      ]) {
        const w = (t) => (t === m ? 0.72 : 1);
        const P = [at(p, k), at(q, k), at(q, k + 1), at(p, k + 1)].map((v, z) => {
          const t = z === 0 || z === 3 ? p : q;
          return [v[0] * w(t), v[1], v[2] * w(t)];
        });
        const n = [Math.cos((p + q) / 2 + (p < m ? -0.6 : 0.6)), 0.1, Math.sin((p + q) / 2 + (p < m ? -0.6 : 0.6))];
        const id = P.map((v) => g.v(...v, ...n, 0.5, 0.5));
        g.quad(id[0], id[1], id[2], id[3]);
        g.quad(id[3], id[2], id[1], id[0]);
      }
  }
  g.mat('#8e1218', 0.7);
  g.cyl([0, 0.97, 0], [0, 1.05, 0], 0.055, 0.01, 8);
  return g.build(H);
}
function register() {
  const g = new GB(),
    H = [0.42, 0.62, 1.7];
  g.mat('#4a4f55', 0.5);
  g.box(0, -0.22, 0, 0.34, 0.4, 1.68);
  g.mat('#8c1218', 0.4);
  g.box(0, 0.1, 0, 0.36, 0.05, 1.7);
  g.mat('#17181a', 0.55);
  g.box(-0.02, 0.17, 0.55, 0.26, 0.02, 1.05);
  g.mat('#c9ccce', 0.25, 0.9);
  for (const x of [-0.32, 0.3]) g.box(x, 0.185, 0.55, 0.03, 0.03, 1.1);
  g.box(0, 0.165, -0.95, 0.33, 0.018, 0.72);
  g.mat('#24272b', 0.4);
  g.box(0.12, 0.42, -0.55, 0.16, 0.12, 0.015, { rot: 0.5 });
  g.cyl([0.12, 0.17, -0.55], [0.12, 0.34, -0.55], 0.02, 0.02, 6);
  g.mat('#7fb4e6', 0.2, 0, 0.22);
  g.box(0.12 - 0.009, 0.42, -0.55 + 0.016, 0.145, 0.105, 0.004, { rot: 0.5 });
  g.mat('#2b2e33', 0.5);
  g.box(-0.2, 0.24, -0.45, 0.06, 0.07, 0.1);
  g.box(0.25, 0.24, -1.0, 0.07, 0.06, 0.12);
  return g.build(H);
}
function cart() {
  // warehouse cart: tube frame + wire basket + child seat + casters
  const g = new GB(),
    H = [0.31, 0.52, 0.5];
  const B = (y, x, z0, z1) => [
    [-x, y, z0],
    [x, y, z0],
    [x, y, z1],
    [-x, y, z1],
  ];
  g.mat('#b8bcc0', 0.28, 0.9);
  const top = B(0.36, 0.29, -0.46, 0.4),
    bot = B(-0.06, 0.22, -0.36, 0.34);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    g.cyl(top[i], top[j], 0.011, 0.011, 6, false);
    g.cyl(bot[i], bot[j], 0.009, 0.009, 5, false);
    g.cyl(top[i], bot[i], 0.01, 0.01, 5, false);
  }
  const L = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4,
      n = i % 2 ? 11 : 8;
    for (let k = 1; k < n; k++) g.cyl(L(top[i], top[j], k / n), L(bot[i], bot[j], k / n), 0.0032, 0.0032, 3, false);
    for (let k = 1; k < 5; k++) g.cyl(L(top[i], bot[i], k / 5), L(top[j], bot[j], k / 5), 0.0036, 0.0036, 3, false);
  }
  for (let k = 1; k < 9; k++) g.cyl(L(bot[0], bot[1], k / 9), L(bot[3], bot[2], k / 9), 0.0034, 0.0034, 3, false);
  for (let k = 1; k < 8; k++) g.cyl(L(bot[0], bot[3], k / 8), L(bot[1], bot[2], k / 8), 0.0034, 0.0034, 3, false);
  for (const x of [-0.25, 0.25]) {
    g.cyl([x, -0.4, -0.4], [x, -0.06, -0.33], 0.013, 0.013, 6, false);
    g.cyl([x, -0.4, -0.4], [x, -0.4, 0.42], 0.013, 0.013, 6);
    g.cyl([x, -0.4, 0.42], [x, 0.36, 0.4], 0.013, 0.013, 6, false);
    g.cyl([x * 1.1, 0.36, 0.4], [x * 1.1, 0.47, 0.48], 0.011, 0.011, 6, false);
  }
  g.cyl([-0.25, -0.4, 0.1], [0.25, -0.4, 0.1], 0.01, 0.01, 5);
  g.mat('#a81a1f', 0.35);
  g.cyl([-0.29, 0.47, 0.48], [0.29, 0.47, 0.48], 0.018, 0.018, 8);
  g.box(0, 0.25, 0.415, 0.2, 0.07, 0.004);
  g.mat('#1a1b1d', 0.6);
  for (const x of [-0.25, 0.25])
    for (const z of [-0.4, 0.42]) {
      g.cyl([x - 0.012, -0.465, z], [x + 0.012, -0.465, z], 0.055, 0.055, 10);
    }
  g.mat('#8f9498', 0.3, 0.9);
  for (const x of [-0.25, 0.25]) for (const z of [-0.4, 0.42]) g.box(x, -0.425, z, 0.018, 0.03, 0.016);
  return g.build(H);
}
function flatcart() {
  const g = new GB(),
    H = [0.38, 0.52, 0.76];
  g.mat('#c5521a', 0.45, 0.2);
  g.box(0, -0.32, 0, 0.37, 0.025, 0.74);
  g.mat('#b8bcc0', 0.3, 0.9);
  for (const x of [-0.34, 0.34]) g.cyl([x, -0.3, 0.72], [x, 0.5, 0.74], 0.016, 0.016, 8);
  g.cyl([-0.34, 0.5, 0.74], [0.34, 0.5, 0.74], 0.016, 0.016, 8);
  g.cyl([-0.34, 0.1, 0.73], [0.34, 0.1, 0.73], 0.012, 0.012, 6);
  g.mat('#1a1b1d', 0.6);
  for (const x of [-0.3, 0.3]) for (const z of [-0.6, 0.6]) g.cyl([x - 0.02, -0.43, z], [x + 0.02, -0.43, z], 0.085, 0.085, 12);
  return g.build(H);
}
function tree(R, dense) {
  // evergreen: whorls of needle fronds on a trunk + string lights
  const g = new GB(),
    H = [0.62, 1.15, 0.62];
  g.mat('#4a3421', 0.9);
  g.cyl([0, -1.15, 0], [0, 0.95, 0], 0.04, 0.012, 6);
  g.mat('#6b1a1a', 0.6);
  g.cyl([0, -1.15, 0], [0, -1.0, 0], 0.26, 0.2, 12);
  const N = 15;
  for (let l = 0; l < N; l++) {
    const t = l / (N - 1),
      y = -0.86 + t * 1.86,
      rad = 0.62 * (1 - t) ** 0.85 + 0.05,
      n = Math.round(15 - t * 8);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * T + l * 0.7 + R() * 0.3,
        len = rad * (0.86 + R() * 0.22),
        droop = 0.16 * len + 0.03,
        w = 0.085 + 0.06 * (1 - t);
      const dx = Math.cos(a),
        dz = Math.sin(a),
        px = -dz,
        pz = dx;
      const c = ['#0f3a1d', '#174a26', '#0c2f18', '#1f5a2e'][Math.floor(R() * 4)];
      g.mat(c, 0.8);
      const m = [dx * len * 0.5, y + 0.015, dz * len * 0.5],
        e = [dx * len, y - droop, dz * len];
      for (const s of [-1, 1]) {
        const id = [
          g.v(0, y + 0.06, 0, dx * 0.3, 0.95, dz * 0.3, 0.5, 0.5),
          g.v(m[0], m[1] + 0.02, m[2], dx * 0.2, 0.97, dz * 0.2, 0.5, 0.5),
          g.v(m[0] + px * w * s, m[1] - 0.045, m[2] + pz * w * s, px * s * 0.6 + dx * 0.3, 0.7, pz * s * 0.6 + dz * 0.3, 0.5, 0.5),
          g.v(...e, dx * 0.7, 0.6, dz * 0.7, 0.5, 0.5),
        ];
        s > 0
          ? (g.tri(id[0], id[1], id[2]), g.tri(id[1], id[3], id[2]), g.tri(id[2], id[1], id[0]), g.tri(id[2], id[3], id[1]))
          : (g.tri(id[0], id[2], id[1]), g.tri(id[1], id[2], id[3]), g.tri(id[1], id[2], id[0]), g.tri(id[3], id[2], id[1]));
      }
      if (dense)
        for (let q = 0; q < 11; q++) {
          // needle sprays: thin slivers fanned along the branch
          const u = 0.18 + (q / 11) * 0.84,
            sd = q % 2 ? 1 : -1,
            bx = dx * len * u,
            bz = dz * len * u,
            by = y + 0.05 - (u > 0.5 ? (u - 0.5) * 2 * (droop + 0.02) : u * 0.05),
            L = (0.05 + 0.085 * (1 - u * 0.55)) * (1.15 - t * 0.4),
            ya = R() * 0.05 - 0.02,
            sx = px * sd * 0.85 + dx * 0.55,
            sz = pz * sd * 0.85 + dz * 0.55;
          g.mat(['#12421f', '#1c5a2c', '#0e3519', '#2a6e3a'][Math.floor(R() * 4)], 0.78);
          const hw = 0.017;
          const A = g.v(bx - dx * hw, by, bz - dz * hw, dx * 0.3, 0.9, dz * 0.3, 0.5, 0.5),
            B = g.v(bx + dx * hw, by + 0.008, bz + dz * hw, dx * 0.3, 0.9, dz * 0.3, 0.5, 0.5),
            C2 = g.v(bx + sx * L, by + ya, bz + sz * L, sx * 0.5, 0.8, sz * 0.5, 0.5, 0.5);
          g.tri(A, B, C2);
          g.tri(C2, B, A);
        }
      if (R() < 0.62) {
        g.mat(['#ffd68a', '#ffd68a', '#ff4a3a', '#5ad06a', '#5a8cff'][Math.floor(R() * 5)], 0.3, 0, 0.45);
        const s = 0.011;
        g.box(e[0] * 0.95, e[1] + 0.035, e[2] * 0.95, s, s, s);
      }
    }
  }
  g.mat('#ffe2a0', 0.3, 0, 0.45);
  g.box(0, 1.08, 0, 0.035, 0.035, 0.012, { rz: 0.78 });
  g.box(0, 1.08, 0, 0.035, 0.035, 0.012);
  return g.build(H);
}
function tvset() {
  const g = new GB(),
    H = [0.73, 0.46, 0.12];
  g.mat('#0c0d0f', 0.25);
  g.box(0, 0.04, 0, 0.73, 0.42, 0.02);
  g.box(-0.4, -0.43, 0.02, 0.02, 0.03, 0.11);
  g.box(0.4, -0.43, 0.02, 0.02, 0.03, 0.11);
  g.mat('#ffffff', 0.15, 0, 0.38, 1);
  g.box(0, 0.045, 0.0212, 0.715, 0.403, 0.001, { uv: [0.01, 0.01, 0.99, 0.99], skip: [1, 2, 3, 4, 5] });
  return g.build(H);
}
function extinguisher() {
  const g = new GB(),
    H = [0.08, 0.27, 0.08];
  g.mat('#b3131a', 0.22, 0.1);
  g.lathe(
    [
      [0, -0.27],
      [0.068, -0.27],
      [0.075, -0.25],
      [0.075, 0.1],
      [0.06, 0.15],
      [0.025, 0.17],
      [0.025, 0.19],
      [0, 0.19],
    ],
    14,
    () => [0.5, 0.5],
  );
  g.mat('#1a1b1d', 0.4, 0.5);
  g.box(0, 0.215, 0, 0.022, 0.025, 0.022);
  g.box(0.03, 0.25, 0, 0.055, 0.008, 0.012, { rz: 0.25 });
  g.box(0.03, 0.225, 0, 0.05, 0.007, 0.012);
  g.cyl([-0.02, 0.21, 0], [-0.075, 0.1, 0.0], 0.009, 0.009, 6);
  g.cyl([-0.075, 0.1, 0], [-0.08, -0.12, 0], 0.009, 0.014, 6);
  g.mat('#ecebe5', 0.5);
  g.box(0, -0.05, 0.072, 0.045, 0.07, 0.006);
  return g.build(H);
}
function flare() {
  const g = new GB();
  g.mat('#b3131a', 0.5);
  g.cyl([0, -1, 0], [0, 0.8, 0], 1, 1, 10);
  g.mat('#ffffff', 0.5, 0, 0.49);
  g.cyl([0, 0.8, 0], [0, 1, 0], 0.8, 0.6, 8);
  return g.build();
}
export function makeArchetypes(R) {
  const box = { near: unitBox(0.0045, 0.46), far: unitBox(0, 0.46) };
  const A = {
    box,
    bag: { near: softBox(8, 8, pillow, 0.28, 'bag'), far: softBox(2, 2, pillow, 0.28, 'bag') },
    cloth: { near: softBox(6, 3, cloth, 0.95), far: unitBox(0, 0.95) },
    rolls: { near: softBox(7, 4, rolls, 0.22), far: unitBox(0, 0.22) },
    pack: { near: bottlePack(), far: unitBox(0, 0.16) },
    jug: {
      near: lath(jugProf, 16, 0.3),
      far: lath(
        [
          [0.98, -1, 'l'],
          [0.98, 0.35, 'l'],
          [0.4, 0.78, 's'],
          [0.4, 1, 't'],
          [0, 1, 't'],
        ],
        7,
        0.3,
      ),
      round: true,
    },
    tub: {
      near: lath(tubProf, 18, 0.35),
      far: lath(
        [
          [0.97, -1, 'l'],
          [0.97, 0.7, 'l'],
          [0.95, 1, 't'],
          [0, 1, 't'],
        ],
        8,
        0.35,
      ),
      round: true,
    },
    tire: {
      near: lath(tireProf, 26, 0.85),
      far: lath(
        [
          [0.55, -0.8, 't'],
          [0.85, -1, 't'],
          [1, -0.5, 'l'],
          [1, 0.5, 'l'],
          [0.85, 1, 't'],
          [0.55, 0.8, 't'],
        ],
        12,
        0.85,
      ),
      round: true,
    },
    pallet: { near: pallet(), dims: [1.2, 0.14, 1.0] },
    shelf: { near: shelf(), dims: [2.7, 0.13, 1.1] },
    upright: { near: upright(2.9), dims: [0.09, 5.8, 1.1] },
    sign: { near: signpost(), dims: [0.32, 0.8, 0.06] },
    board: { near: board(), dims: [1, 1, 0.04] },
    banner: { near: bannerSeg() },
    dtable: {
      near: dtable(),
      dims: [2.4, 0.78, 1.2],
      col: [
        [0, 0.37, 0, 1.2, 0.02, 0.6],
        [-1.05, -0.02, 0, 0.03, 0.37, 0.55],
        [1.05, -0.02, 0, 0.03, 0.37, 0.55],
      ],
    },
    foodtable: {
      near: foodtable(),
      dims: [1.5, 0.76, 1.6],
      col: [
        [0, 0.35, 0, 0.73, 0.03, 0.36],
        [0, -0.15, 0, 0.5, 0.23, 0.05],
        [0, 0.06, 0.66, 0.72, 0.025, 0.13],
        [0, 0.06, -0.66, 0.72, 0.025, 0.13],
        [-0.5, -0.17, 0, 0.03, 0.21, 0.68],
        [0.5, -0.17, 0, 0.03, 0.21, 0.68],
      ],
    },
    umbrella: { near: umbrella(), dims: [0.3, 2.1, 0.3] },
    register: {
      near: register(),
      dims: [0.84, 1.24, 3.4],
      col: [
        [0, -0.2, 0, 0.36, 0.42, 1.7],
        [0.12, 0.4, -0.55, 0.16, 0.16, 0.08],
      ],
    },
    cart: {
      near: cart(),
      dims: [0.62, 1.04, 1.0],
      col: [
        [0, -0.07, 0, 0.23, 0.012, 0.36],
        [-0.265, 0.16, 0, 0.012, 0.21, 0.42],
        [0.265, 0.16, 0, 0.012, 0.21, 0.42],
        [0, 0.16, -0.42, 0.26, 0.21, 0.012],
        [0, 0.16, 0.385, 0.26, 0.21, 0.012],
        [0, -0.44, 0, 0.25, 0.075, 0.42],
      ],
      lowFriction: true,
    },
    flatcart: {
      near: flatcart(),
      dims: [0.76, 1.04, 1.52],
      col: [
        [0, -0.4, 0, 0.37, 0.1, 0.74],
        [0, 0.1, 0.73, 0.35, 0.4, 0.02],
      ],
      lowFriction: true,
    },
    tree: { near: tree(R, true), far: tree(R, false), dims: [1.24, 2.3, 1.24], round: true },
    tvset: { near: tvset(), dims: [1.46, 0.92, 0.24] },
    extinguisher: { near: extinguisher(), dims: [0.16, 0.54, 0.16], round: true },
    flare: { near: flare(), round: true },
    block: { near: unitBox(0.01, 0.5), far: unitBox(0, 0.5) },
  };
  for (const k in A) {
    A[k].name = k;
    A[k].far = A[k].far || A[k].near;
  }
  return A;
}
