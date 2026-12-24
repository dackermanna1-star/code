// Flowers at the scale of trees: petals, florets, stamens, leaves and dew as real geometry, with veins and cells in the shader.
import { THREE, V3, rng, lerp, clamp } from './core.js';
import { makeMaterial } from './materials.js';
import { Mesher, curve } from './flora.js';

const sm = (a, b, x) => {
  const k = clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
// One petal or leaf. o: base point, az: heading, el(t): elevation along it, w(t): half width, cup: cross-section lift, ruf: edge ruffle.
export function blade(
  M,
  {
    o = [0, 0, 0],
    az = 0,
    L = 1,
    W = 0.3,
    n = 14,
    m = 8,
    el = () => 0.3,
    shape = t => Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.04)) ** 0.6,
    cup = 0.3,
    ruf = 0,
    k = 5,
    ph = 0,
    c0 = [1, 1, 1],
    c1 = [1, 1, 1],
    notch = 0,
    twist = 0,
    id = 0,
    fold = 0,
    pts,
  }
) {
  const rows = [],
    p = V3(...o),
    sx = -Math.sin(az),
    sz = Math.cos(az);
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      e = el(t),
      cx = Math.cos(e),
      sy = Math.sin(e),
      dx = Math.cos(az) * cx,
      dz = Math.sin(az) * cx,
      ux = -Math.cos(az) * sy,
      uz = -Math.sin(az) * sy,
      w = W * shape(t),
      tw = twist * t,
      r = [];
    for (let j = 0; j <= m; j++) {
      const v = (j / m) * 2 - 1,
        a = Math.abs(v),
        side = v * w,
        lift = cup * w * a * a + fold * w * a + ruf * w * t * t * Math.sin(v * k + ph + t * 3) * a,
        back = notch * W * (1 - a) ** 2 * sm(0.8, 1, t),
        ca = Math.cos(tw),
        sa = Math.sin(tw),
        S = side * ca - lift * sa,
        U = side * sa + lift * ca,
        c = [0, 1, 2].map(q => lerp(c0[q], c1[q], t));
      r.push([p.x + sx * S + ux * U - dx * back, p.y + cx * U - sy * back, p.z + sz * S + uz * U - dz * back, v + id * 4, t, c]);
    }
    rows.push(r);
    if (pts && i > n * 0.3 && i < n * 0.92) pts.push([p.x, p.y + cx * 0.02, p.z]);
    p.x += (dx * L) / n;
    p.y += (sy * L) / n;
    p.z += (dz * L) / n;
  }
  M.strip(rows, true);
  return p;
}
const place = (M, q, from = 0) => {
  const v = V3(),
    nm = new THREE.Matrix3().getNormalMatrix(q);
  for (let i = from; i < M.p.length; i += 3) {
    v.set(M.p[i], M.p[i + 1], M.p[i + 2]).applyMatrix4(q);
    M.p[i] = v.x;
    M.p[i + 1] = v.y;
    M.p[i + 2] = v.z;
    v.set(M.n[i], M.n[i + 1], M.n[i + 2])
      .applyMatrix3(nm)
      .normalize();
    M.n[i] = v.x;
    M.n[i + 1] = v.y;
    M.n[i + 2] = v.z;
  }
};
const HEAD = {
  daisy(
    P,
    D,
    G,
    q,
    r,
    {
      R = 2.4,
      rings = [
        [26, 1, 0.12],
        [21, 0.86, 0.32],
      ],
      W = 0.19,
      c0,
      c1,
      dr = 0.3,
      droop = 0.5,
      dc0 = [0.42, 0.2, 0.02],
      dc1 = [0.95, 0.62, 0.05],
    }
  ) {
    rings.forEach(([n, k, e], ri) => {
      for (let i = 0; i < n; i++) {
        const az = (i / n) * 6.2832 + ri * 0.13 + r.range(-0.03, 0.03),
          e0 = e + r.range(-0.05, 0.1);
        blade(P, {
          o: [Math.cos(az) * R * dr * 0.8, 0.06 * R * (ri + 0.2), Math.sin(az) * R * dr * 0.8],
          az,
          L: R * k * (1 - dr * 0.7) * r.range(0.94, 1.05),
          W: R * W * k,
          n: q ? 6 : 13,
          m: q ? 2 : 6,
          el: t => e0 - droop * t * t + 0.12 * Math.sin(t * 5 + i),
          shape: t => (0.34 + 0.66 * sm(0, 0.5, t)) * Math.sqrt(1 - sm(0.8, 1.02, t) * 0.92),
          cup: 0.38,
          ruf: 0.1,
          notch: 0.16,
          ph: i,
          c0,
          c1,
          id: i,
        });
      }
    });
    const n = q ? 70 : 330,
      rd = R * dr;
    D.tube(
      [V3(0, -0.1 * R, 0), V3(0, 0.02 * R, 0), V3(0, 0.12 * R, 0), V3(0, 0.155 * R, 0)],
      t => rd * [1, 1.02, 0.8, 0.1][Math.round(t * 3)],
      q ? 10 : 24,
      { tint: dc0.map(v => v * 0.6), cap: true }
    );
    for (let i = 0; i < n; i++) {
      const k = Math.sqrt((i + 0.5) / n),
        a = i * 2.39996,
        y = 0.155 * R * (1 - k * k) + 0.012 * R,
        h = R * lerp(0.026, 0.062, k),
        out = k * 0.5,
        x = Math.cos(a) * k * rd,
        z = Math.sin(a) * k * rd,
        w = (rd * 0.95) / Math.sqrt(n),
        cc = dc0.map((v, j) => lerp(v, dc1[j], sm(0.3, 0.9, k)));
      D.tube(
        [V3(x, y - 0.02 * R, z), V3(x + Math.cos(a) * h * out, y + h, z + Math.sin(a) * h * out)],
        q ? [w, w * 0.7] : [w * 0.82, w * 0.62],
        q ? 3 : 5,
        { tint: cc.map(v => v * 0.55), tint2: cc, cap: true }
      );
    }
    for (let i = 0; i < (q ? 8 : 20); i++) {
      const az = (i * 6.2832) / (q ? 8 : 20);
      blade(G, {
        o: [Math.cos(az) * 0.05 * R, -0.16 * R, Math.sin(az) * 0.05 * R],
        az,
        L: R * 0.4,
        W: R * 0.07,
        n: 4,
        m: 2,
        el: t => -0.25 + 1.0 * t,
        cup: 0.4,
        c0: [0.55, 0.75, 0.3],
        c1: [0.65, 0.85, 0.35],
        id: i,
      });
    }
  },
  poppy(P, D, G, q, r, { R = 2.7, c0, c1 }) {
    for (let i = 0; i < 6; i++) {
      const az = i * 1.0472 * 1 + (i % 2) * 0.06,
        inn = i % 2;
      blade(P, {
        o: [Math.cos(az) * 0.1, inn * 0.05, Math.sin(az) * 0.1],
        az,
        L: R * (inn ? 0.92 : 1),
        W: R * 0.66,
        n: q ? 8 : 22,
        m: q ? 6 : 20,
        el: t => lerp(inn ? 1.05 : 0.86, inn ? 0.42 : 0.15, sm(0, 0.8, t)),
        shape: t => Math.pow(Math.sin(Math.PI * Math.min(0.985, t * 0.62 + 0.03)), 0.85) * (1 - 0.25 * sm(0.9, 1, t)),
        cup: 0.42,
        ruf: 0.2,
        k: 11,
        ph: i * 2.1,
        c0,
        c1,
        id: i,
        notch: 0.1,
      });
    }
    D.tube(
      curve(t => V3(0, t * R * 0.34, 0), 8),
      t => R * (0.05 + 0.085 * Math.sin(Math.min(1, t * 1.15) * 2.6)),
      q ? 8 : 20,
      { tint: [0.2, 0.28, 0.1], tint2: [0.36, 0.42, 0.16] }
    );
    D.tube([V3(0, R * 0.335, 0), V3(0, R * 0.355, 0), V3(0, R * 0.37, 0)], t => R * (t < 0.9 ? 0.12 : 0.03), q ? 8 : 20, {
      tint: [0.08, 0.06, 0.07],
      cap: true,
      bump: a => 1 + 0.1 * Math.cos(a * 10),
    });
    const n = q ? 26 : 120;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4,
        k = r.range(0.35, 1),
        h = R * r.range(0.2, 0.34),
        o = R * 0.26 * k;
      const e = V3(Math.cos(a) * o, h, Math.sin(a) * o);
      D.tube(
        [V3(Math.cos(a) * R * 0.06, 0, Math.sin(a) * R * 0.06), V3(Math.cos(a) * o * 0.6, h * 0.55, Math.sin(a) * o * 0.6), e],
        () => R * 0.0036,
        3,
        { tint: [0.1, 0.04, 0.1] }
      );
      D.tube(
        [e.clone().add(V3(0, -R * 0.014, 0)), e, e.clone().add(V3(Math.cos(a) * 0.03, R * 0.028, Math.sin(a) * 0.03))],
        t => R * (t < 0.9 ? 0.0105 : 0.003),
        q ? 3 : 5,
        { tint: [0.035, 0.028, 0.05], cap: true }
      );
    }
  },
  tulip(P, D, G, q, r, { R = 3.0, c0, c1 }) {
    for (let i = 0; i < 6; i++) {
      const az = i * 1.0472,
        inn = i % 2;
      blade(P, {
        o: [Math.cos(az) * 0.12, 0, Math.sin(az) * 0.12],
        az,
        L: R * 1.18,
        W: R * 0.36,
        n: q ? 9 : 20,
        m: q ? 4 : 12,
        el: t => (t < 0.28 ? lerp(0.25, 1.3, t / 0.28) : lerp(1.3, inn ? 1.72 : 1.5, (t - 0.28) / 0.72) - (inn ? 0 : 0.35 * sm(0.8, 1, t))),
        shape: t => (0.45 + 0.55 * sm(0, 0.4, t)) * Math.pow(1 - sm(0.55, 1.03, t), 0.62),
        cup: 0.72,
        ruf: 0.05,
        ph: i,
        c0,
        c1,
        id: i,
      });
    }
    D.tube([V3(0, 0, 0), V3(0, R * 0.4, 0), V3(0, R * 0.46, 0)], t => R * (t < 0.9 ? 0.06 : 0.1), 10, { tint: [0.5, 0.6, 0.2], cap: true });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + 0.5;
      D.tube(
        [
          V3(Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1),
          V3(Math.cos(a) * R * 0.13, R * 0.24, Math.sin(a) * R * 0.13),
          V3(Math.cos(a) * R * 0.15, R * 0.44, Math.sin(a) * R * 0.15),
        ],
        t => R * (t < 0.5 ? 0.014 : 0.032),
        6,
        { tint: [0.1, 0.05, 0.12], cap: true }
      );
    }
  },
  camellia(P, D, G, q, r, { R = 2.3, c0, c1 }) {
    const n = q ? 26 : 62;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1),
        az = i * 2.39996,
        e0 = lerp(1.45, 0.08, Math.pow(k, 0.9)),
        L = R * lerp(0.34, 1.0, Math.pow(k, 0.8));
      blade(P, {
        o: [Math.cos(az) * R * 0.05 * k, R * 0.3 * (1 - k), Math.sin(az) * R * 0.05 * k],
        az,
        L,
        W: L * 0.5,
        n: q ? 5 : 11,
        m: q ? 4 : 10,
        el: t => e0 + lerp(0.0, 0.55, k < 0.4 ? t : 0) - 0.3 * t * t * k + 0.25 * Math.sin(t * 3) * k,
        shape: t => Math.pow(Math.sin(Math.PI * Math.min(0.96, t * 0.7 + 0.06)), 0.75),
        cup: 0.52 - 0.25 * k,
        ruf: 0.1,
        k: 6,
        ph: i,
        c0: c0.map((v, j) => lerp(c1[j], v, 0.4 + 0.6 * (1 - k))),
        c1,
        id: i,
      });
    }
  },
  allium(P, D, G, q, r, { R = 2.0, c0, c1 }) {
    const n = q ? 90 : 250;
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n,
        s = Math.sqrt(1 - y * y),
        a = i * 2.39996,
        d = V3(Math.cos(a) * s, y, Math.sin(a) * s),
        rr = R * r.range(0.9, 1.06),
        c = d.clone().multiplyScalar(rr),
        t1 = V3()
          .crossVectors(d, V3(0.3, 0.9, 0.1))
          .normalize(),
        t2 = V3().crossVectors(d, t1);
      if (!q || i % 3 === 0)
        D.tube([d.clone().multiplyScalar(R * 0.05), c], () => R * 0.008, 3, { tint: [0.3, 0.42, 0.16], tint2: [0.42, 0.2, 0.45] });
      const w = R * (q ? 0.15 : 0.105),
        B = P.p.length / 3,
        k = r.range(0.8, 1.15),
        cc = c1.map(v => v * k),
        ci = c0.map(v => v * k);
      for (let j = 0; j < 6; j++) {
        const an = j * 1.0472 + i,
          u = t1.clone().multiplyScalar(Math.cos(an)).addScaledVector(t2, Math.sin(an)),
          v = t1.clone().multiplyScalar(-Math.sin(an)).addScaledVector(t2, Math.cos(an)),
          b = P.p.length / 3,
          pt = (x, z, h, uu, vv, col) => {
            const p = c
              .clone()
              .addScaledVector(u, x * w)
              .addScaledVector(v, z * w)
              .addScaledVector(d, h * w);
            P.v(p.x, p.y, p.z, d.x, d.y, d.z, uu, vv, col);
          };
        pt(0, 0, 0, 0, 0.1, ci);
        pt(0.55, 0.17, 0.22, 0.8, 0.5, cc);
        pt(1, 0, 0.16, 0, 1, cc);
        pt(0.55, -0.17, 0.22, -0.8, 0.5, cc);
        P.tri(b, b + 2, b + 1);
        P.tri(b, b + 3, b + 2);
      }
      void B;
      if (!q) D.tube([c, c.clone().addScaledVector(d, w * 0.35)], [w * 0.1, w * 0.16], 4, { tint: [0.65, 0.72, 0.35], cap: true });
    }
  },
  bell(P, D, G, q, r, { R = 1.0, c0, c1 }) {
    const rows = [],
      N = q ? 20 : 45,
      K = q ? 7 : 16;
    for (let i = 0; i <= K; i++) {
      const t = i / K,
        prof = 0.22 + 0.34 * sm(0, 0.3, t) + 0.06 * t + 0.4 * sm(0.72, 1, t) ** 1.6,
        row = [];
      for (let j = 0; j <= N; j++) {
        const a = (j / N) * 6.2832,
          lobe = Math.abs(Math.cos(a * 2.5)),
          y = -t * 1.45 * (1 + 0.16 * lobe * sm(0.7, 1, t)) + 0.36 * sm(0.86, 1, t) * lobe,
          rr = prof * (1 + 0.03 * Math.cos(a * 5)) * (1 + 0.15 * lobe * sm(0.8, 1, t));
        row.push([Math.cos(a) * rr * R, y * R, Math.sin(a) * rr * R, Math.cos(a * 2.5) + 4, t, c0.map((v, q2) => lerp(v, c1[q2], t))]);
      }
      rows.push(row);
    }
    P.strip(rows);
    D.tube([V3(0, 0, 0), V3(0.02, -0.9 * R, 0), V3(0.03, -1.5 * R, 0), V3(0.03, -1.58 * R, 0)], t => R * (t < 0.7 ? 0.035 : 0.075), 7, {
      tint: [0.72, 0.74, 0.45],
      cap: true,
    });
    for (let i = 0; i < 5; i++) {
      const az = i * 1.2566;
      blade(G, {
        o: [Math.cos(az) * 0.08 * R, 0.02, Math.sin(az) * 0.08 * R],
        az,
        L: R * 0.55,
        W: R * 0.1,
        n: 4,
        m: 2,
        el: t => -0.2 - 1.0 * t,
        c0: [0.5, 0.75, 0.3],
        c1: [0.5, 0.75, 0.3],
        id: i,
      });
    }
  },
};
// A whole plant. Returns geometries {petal, disc, green, dew} plus the heads' centres.
export function flower(
  kind,
  seed,
  { H = 10, lean = 0.12, leaves = 3, leafL = 3.6, leafW = 0.42, heads = 1, q = 0, dew = 26, stem = 0.1, tilt = 0.35, ...o } = {}
) {
  const r = rng(seed * 97 + 13),
    P = new Mesher(),
    D = new Mesher(),
    G = new Mesher(),
    W = [],
    tops = [],
    la = r() * 6.283;
  o.c0 ||= [0.8, 0.2, 0.2];
  o.c1 ||= [0.9, 0.3, 0.3];
  for (let h = 0; h < heads; h++) {
    const a = la + h * 2.1,
      k = h ? r.range(0.62, 0.86) : 1,
      hh = H * k,
      l = hh * (lean + (h ? 0.16 : 0)),
      ax = t =>
        V3(
          Math.cos(a) * l * t * t + Math.sin(t * 6 + seed) * 0.012 * H,
          -0.4 + (hh + 0.4) * t,
          Math.sin(a) * l * t * t + Math.cos(t * 5 + seed) * 0.012 * H
        );
    const pts = curve(ax, q ? 7 : 20);
    if (kind === 'bells') {
      const arc = curve(
        t =>
          V3(Math.cos(a) * H * 0.62 * t ** 2.1, -0.4 + ((H * Math.sin(t * 2.05)) / Math.sin(1.6)) * 1.0, Math.sin(a) * H * 0.62 * t ** 2.1),
        q ? 12 : 30
      );
      G.tube(arc, t => stem * 1.1 * (1 - 0.75 * t), q ? 6 : 12, { uv: 2, u0: 2000, tint: [0.42, 0.6, 0.22], tint2: [0.45, 0.36, 0.34] });
      const nb = o.n || 8;
      for (let i = 0; i < nb; i++) {
        const t = lerp(0.52, 0.995, i / (nb - 1)),
          p = arc[Math.round(t * (arc.length - 1))].clone(),
          sd = i % 2 ? 1 : -1,
          e = p.clone().add(V3(-Math.sin(a) * sd * 0.42, -0.38, Math.cos(a) * sd * 0.42));
        G.tube(
          [
            p,
            p
              .clone()
              .lerp(e, 0.5)
              .add(V3(0, 0.14, 0)),
            e,
          ],
          () => 0.022,
          5,
          { tint: [0.45, 0.45, 0.3] }
        );
        const s = lerp(1.05, 0.55, i / nb) * (o.R || 1),
          i0 = [P, D, G].map(m => m.p.length);
        HEAD.bell(P, D, G, q, r, { ...o, R: s });
        const m = new THREE.Matrix4()
          .makeRotationFromEuler(new THREE.Euler(r.range(-0.2, 0.2) + 0.16 * sd * Math.cos(a), r() * 6, r.range(-0.2, 0.2)))
          .setPosition(e);
        [P, D, G].forEach((M, j) => place(M, m, i0[j]));
        tops.push(e);
      }
    } else {
      G.tube(pts, t => stem * (1.25 - 0.45 * t) * k, q ? 6 : 14, {
        uv: 2,
        u0: 2000,
        tint: [0.4, 0.6, 0.2],
        tint2: [0.55, 0.72, 0.3],
        bump: q ? null : an => 1 + 0.05 * Math.cos(an * 7),
      });
      const e = pts[pts.length - 1],
        d = e
          .clone()
          .sub(pts[pts.length - 2])
          .normalize(),
        nod = tilt * r.range(0.5, 1.2),
        ta = r() * 6.283;
      d.add(V3(Math.cos(ta) * nod, 0, Math.sin(ta) * nod)).normalize();
      const i0 = [P, D, G].map(m => m.p.length);
      HEAD[kind](P, D, G, q, r, { ...o, R: (o.R || 2.4) * k });
      const m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d)).setPosition(e);
      [P, D, G].forEach((M, j) => place(M, m, i0[j]));
      tops.push(e);
      if (!q && G.p.length)
        for (let i = 0; i < 90; i++) {
          const t = r.range(0.1, 0.97),
            p = pts[Math.floor(t * 20)],
            an = r() * 6.283,
            R0 = stem * 1.1 * k,
            L = r.range(0.06, 0.16);
          G.tube(
            [
              V3(p.x + Math.cos(an) * R0 * 0.9, p.y + r.range(-0.2, 0.2), p.z + Math.sin(an) * R0 * 0.9),
              V3(p.x + Math.cos(an) * (R0 + L), p.y + r.range(0, 0.1), p.z + Math.sin(an) * (R0 + L)),
            ],
            [0.006, 0.0015],
            3,
            { tint: [0.8, 0.9, 0.6] }
          );
        }
    }
  }
  for (let i = 0; i < leaves; i++) {
    const a = la + i * 2.4 + 1,
      y = i < 2 ? 0.1 : H * r.range(0.1, 0.42),
      L = leafL * r.range(0.75, 1.15),
      e0 = r.range(0.75, 1.25);
    blade(G, {
      o: [Math.cos(a) * 0.05, y, Math.sin(a) * 0.05],
      az: a,
      L,
      W: L * leafW * 0.5,
      n: q ? 6 : 18,
      m: q ? 2 : 8,
      el: t => e0 - 1.75 * t ** 1.4,
      shape: t => (0.16 + 0.84 * sm(0, 0.35, t)) * Math.pow(1 - sm(0.35, 1.02, t), 0.75),
      cup: 0.1,
      fold: 0.42,
      ruf: 0.12,
      k: 7,
      ph: i,
      c0: [0.38, 0.62, 0.2],
      c1: [0.42, 0.68, 0.22],
      id: i,
      pts: W,
    });
  }
  const out = { petal: P.geo(), disc: D.geo(), green: G.geo(), tops, H };
  if (!q && dew && W.length) {
    const N = new Mesher(),
      sp = new THREE.SphereGeometry(1, 12, 8),
      A = sp.attributes;
    for (let i = 0; i < dew; i++) {
      const p = r.pick(W),
        s = r.range(0.018, 0.07) * (r() < 0.15 ? 1.7 : 1),
        b = N.p.length / 3;
      for (let j = 0; j < A.position.count; j++)
        N.v(
          p[0] + r.range(0, 0) + A.position.getX(j) * s,
          p[1] + s * 0.55 + A.position.getY(j) * s * 0.8,
          p[2] + A.position.getZ(j) * s,
          A.normal.getX(j),
          A.normal.getY(j),
          A.normal.getZ(j),
          0,
          0,
          [1, 1, 1]
        );
      for (let j = 0; j < sp.index.count; j++) N.i.push(sp.index.getX(j) + b);
    }
    out.dew = N.geo();
  }
  return out;
}
// Shared materials. pal: list of tints chosen per plant so that no two neighbours match.
export function bloomMats(w, pal = [[1, 1, 1]], { trans = 0.9, wind = 0.1, stripe = 0 } = {}) {
  const wn = { wind: 'leaf', flex: wind },
    pick = pal
      .map(
        (c, i) =>
          `${i < pal.length - 1 ? `vRnd < ${((i + 1) / pal.length).toFixed(3)} ? ` : ''}vec3(${c.map(v => v.toFixed(3)).join(',')})${i < pal.length - 1 ? ' : ' : ''}`
      )
      .join('');
  return {
    petal: makeMaterial(w, {
      tcol: [1.1, 1.0, 0.88],
      two: true,
      vc: 1,
      tint: [1, 1, 1],
      r: [0, 0.5],
      foliage: 1,
      trans,
      spec: 0.7,
      sheen: 0.25,
      ...wn,
      frag: {
        albedo: `{ vec2 q = vec2(mod(vU.x+1.,4.)-1., vU.y); float id = floor((vU.x+1.)/4.); vec3 pc = ${pick}; alb *= pc; float sp = q.x*(3.2+2.*q.y); float vein = 0.; for (int i=0;i<2;i++) { float f = 5.+float(i)*9.; float s = abs(sin(sp*f+vn(vec2(q.x*5.+id,q.y*6.))*1.6)); vein += smoothstep(.0,.42,s)*(i==0?.6:.4); } alb *= mix(.70,1.06,vein); alb *= .86+.28*fbm(vec2(q.x*3.+id*7.,q.y*4.)); vec2 cl = vec2(q.x*70.,q.y*150.); alb *= .94+.12*vn(cl); ${stripe ? 'alb = mix(alb, alb*vec3(.45,.12,.25), smoothstep(.55,.25,abs(q.x))*smoothstep(.75,.1,q.y)*.8);' : ''} alb = mix(alb, alb*vec3(.72,.55,.35), smoothstep(.93,1.,q.y)*step(.6,vn(q*vec2(14.,3.)+id*3.))*.7); rgh = .42+.25*vn(cl*.5); }`,
        normal: `{ vec2 q = vec2(mod(vU.x+1.,4.)-1., vU.y); float sp = q.x*(3.2+2.*q.y); float g = cos(sp*14.+vn(vec2(q.x*5.,q.y*6.))*1.6)*.060; vec2 cl = vec2(q.x*70.,q.y*150.); normal = normalize(normal + (viewMatrix*vec4(g+(vn(cl)-.5)*.07, 0., g*.4+(vn(cl+9.)-.5)*.10, 0.)).xyz); }`,
      },
    }),
    disc: makeMaterial(w, {
      vc: 1,
      tint: [1, 1, 1],
      r: [0, 0.8],
      foliage: 1,
      trans: 0.12,
      ...wn,
      frag: { albedo: 'alb *= .8+.4*vn(vWP.xz*60.+vWP.y*50.);' },
    }),
    green: makeMaterial(w, {
      two: true,
      vc: 1,
      tint: [0.3, 0.36, 0.17],
      r: [0, 0.48],
      foliage: 1,
      trans: 0.55,
      spec: 0.55,
      ...wn,
      frag: {
        albedo:
          'if (vU.x > 1000.) { float r_ = vn(vec2(vU.x*9.,vU.y*.7)); alb *= .74+.42*r_+.12*sin(vU.x*37.7); alb = mix(alb, vec3(.21,.10,.05), smoothstep(.55,.85,fbm(vec2(vU.x*2.,vU.y*.6)+vRnd*9.))*.5); rgh = .5; } else { vec2 q = vec2(mod(vU.x+1.,4.)-1., vU.y); float s = abs(q.x); float mid = smoothstep(.05,.02,s); float v = abs(sin((q.y*22.-s*7.)*1.)); alb *= .82+.30*fbm(vec2(vU.x*4.,vU.y*7.)); alb = mix(alb*mix(.80,1.05,smoothstep(0.,.3,v)), alb*vec3(1.9,1.7,1.5), mid*.75); alb = mix(alb, vec3(.24,.20,.06), smoothstep(.70,.86,fbm(vU*vec2(5.,9.)+vRnd*30.))*.45); rgh = .40+.25*vn(vU*40.); }',
        normal:
          'if (vU.x < 1000.) { vec2 q = vec2(mod(vU.x+1.,4.)-1., vU.y); float s = abs(q.x); float g = cos(q.y*22.-s*7.)*.20; normal = normalize(normal + (viewMatrix*vec4(g*sign(q.x), 0., g, 0.)).xyz*.7); }',
      },
    }),
    dew: dewMat(w),
  };
}
export function dewMat(w) {
  return (w._dew ||= makeMaterial(w, {
    glass: 1,
    transparent: true,
    op: 0.16,
    tint: [0.7, 0.85, 0.7],
    r: [0, 0.03],
    spec: 2.2,
    wind: 'leaf',
    flex: 0.1,
    frag: {
      albedo:
        '{ vec3 N_ = normalize(inverseTransformDirection(Ng, viewMatrix)), V_ = normalize(cameraPosition-vWP); float up = dot(N_,uSunDir); emit_ = uSunE*(.010*smoothstep(.1,-.9,up)*vec3(.9,1.,.75) + .5*smoothstep(.985,.999,dot(reflect(-V_,N_),uSunDir))); }',
    },
  }));
}
