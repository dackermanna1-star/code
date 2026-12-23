import type { MeshKit, P2, P3 } from './meshkit';

/**
 * Models of the penthouse. Origins are free: genMesh() centres them. Parts of a mesh are
 * dyed with the tone of the element, keep their own colour, or glow while the lamp is on.
 */
const DYED = 0,
  OWN = 1,
  GLOW = 2;
const TAU = Math.PI * 2,
  cos = Math.cos,
  sin = Math.sin;
/** Fabrics are stored as bright greys around their mean: these gains bring them back to full white. */
const CLOTH: P3 = [1.6, 1.58, 1.5],
  GOLD: P3 = [1.28, 0.98, 0.62],
  STEEL: P3 = [1.05, 1.07, 1.1],
  DARK: P3 = [0.16, 0.16, 0.17],
  BLACK: P3 = [0.05, 0.05, 0.055],
  WHITE: P3 = [1.6, 1.58, 1.54];
type K = MeshKit;
const own = (k: K): K => k.node(OWN),
  dyed = (k: K): K => k.node(DYED),
  glow = (k: K): K => k.node(GLOW).mat('smooth', [2, 1.9, 1.75]);
const brass = (k: K): K => own(k).mat('satin', GOLD, 0.8),
  steel = (k: K): K => own(k).mat('satin', STEEL, 0.7),
  black = (k: K): K => own(k).mat('smooth', BLACK, 1.2);
const O: P3 = [0, 0, 0];
const ring = (n: number, f: (a: number, i: number) => void, a0 = 0): void => {
  for (let i = 0; i < n; i++) f(a0 + (i / n) * TAU, i);
};
let seed = 1;
const rnd = (): number => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const rr = (a: number, b: number): number => a + (b - a) * rnd();

/** Upholstered block: superquadric with soft edges. `e` 0.1 boxy … 1 round. */
function pillow(k: K, w: number, h: number, d: number, e = 0.32, ey = 0.55, nu = 24, nv = 12): void {
  const p: number[] = [],
    n: number[] = [],
    uv: number[] = [],
    ix: number[] = [];
  const f = (x: number, m: number): number => Math.sign(x) * Math.abs(x) ** m;
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const a = (i / nu) * TAU,
        b = (j / nv - 0.5) * Math.PI,
        cb = f(cos(b), ey),
        x = (w / 2) * cb * f(cos(a), e),
        y = (h / 2) * f(sin(b), ey),
        z = (d / 2) * cb * f(sin(a), e);
      const c2 = f(cos(b), 2 - ey),
        N = [(c2 * f(cos(a), 2 - e)) / w, f(sin(b), 2 - ey) / h, (c2 * f(sin(a), 2 - e)) / d],
        l = Math.hypot(...N) || 1;
      p.push(x, y, z);
      n.push(...N.map((q) => q / l));
      uv.push(x + Math.sign(x) * y * 0.7, z + Math.sign(z) * y * 0.7);
      if (i < nu && j < nv) {
        const o = j * (nu + 1) + i;
        ix.push(o, o + nu + 1, o + 1, o + 1, o + nu + 1, o + nu + 2);
      }
    }
  k.raw(p, n, uv, ix);
}
/** Closed outline swept along an arc about y: curved upholstery and shells. */
function sweep(k: K, prof: P2[], a0: number, a1: number, seg: number): void {
  const p: number[] = [],
    n: number[] = [],
    uv: number[] = [],
    ix: number[] = [],
    N = prof.length;
  let run = 0;
  const vs = prof.map((q, i) => {
    if (i) run += Math.hypot(q[0] - prof[i - 1]![0], q[1] - prof[i - 1]![1]);
    return run;
  });
  for (let s = 0; s <= seg; s++) {
    const a = a0 + ((a1 - a0) * s) / seg;
    for (let i = 0; i < N; i++) {
      const [r, y] = prof[i]!,
        u = prof[(i + N - 1) % N]!,
        v = prof[(i + 1) % N]!,
        t: P2 = [v[0] - u[0], v[1] - u[1]],
        l = Math.hypot(...t) || 1;
      p.push(cos(a) * r, y, sin(a) * r);
      n.push((cos(a) * t[1]) / l, -t[0] / l, (sin(a) * t[1]) / l);
      uv.push(a * r, vs[i]!);
    }
  }
  for (let s = 0; s < seg; s++)
    for (let i = 0; i < N; i++) {
      const a = s * N + i,
        b = s * N + ((i + 1) % N),
        c = a + N,
        d = b + N;
      ix.push(a, b, c, b, d, c);
    }
  // Ends.
  for (const [s, dir] of [
    [0, -1],
    [seg, 1],
  ] as const) {
    const a = a0 + ((a1 - a0) * s) / seg,
      base = p.length / 3;
    let cr = 0,
      cy = 0;
    for (const q of prof) {
      cr += q[0] / N;
      cy += q[1] / N;
    }
    for (const q of [[cr, cy] as P2, ...prof]) {
      p.push(cos(a) * q[0], q[1], sin(a) * q[0]);
      n.push(-sin(a) * dir, 0, cos(a) * dir);
      uv.push(q[0], q[1]);
    }
    for (let i = 0; i < N; i++) {
      const u = base + 1 + i,
        v = base + 1 + ((i + 1) % N);
      if (dir > 0) ix.push(base, u, v);
      else ix.push(base, v, u);
    }
  }
  k.raw(p, n, uv, ix);
}
/** Outline of a rounded box in the (radius, height) plane, counter-clockwise. */
function oval(r0: number, r1: number, y0: number, y1: number, c: number, seg = 4): P2[] {
  const out: P2[] = [];
  for (const [x, y, a] of [
    [r1 - c, y0 + c, -Math.PI / 2],
    [r1 - c, y1 - c, 0],
    [r0 + c, y1 - c, Math.PI / 2],
    [r0 + c, y0 + c, Math.PI],
  ] as const)
    for (let i = 0; i <= seg; i++) {
      const b = a + (i / seg) * (Math.PI / 2);
      out.push([x + cos(b) * c, y + sin(b) * c]);
    }
  return out;
}
/** Leaf blade along a curve, both sides, folded along its middle rib. `w(t)` = half width. */
function blade(k: K, path: P3[], w: (t: number) => number, fold = 0.25, uvs = 0.5, side?: P3): void {
  const p: number[] = [],
    n: number[] = [],
    uv: number[] = [],
    ix: number[] = [],
    N = path.length;
  for (const s of [1, -1]) {
    const base = p.length / 3;
    for (let i = 0; i < N; i++) {
      const a = path[Math.max(0, i - 1)]!,
        b = path[Math.min(N - 1, i + 1)]!,
        t: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        tl = Math.hypot(...t) || 1,
        T: P3 = [t[0] / tl, t[1] / tl, t[2] / tl];
      let S: P3 = side ?? [T[2], 0, -T[0]];
      let sl = Math.hypot(...S);
      if (sl < 0.15) {
        S = [1, 0, 0];
        sl = 1;
      }
      S = [S[0] / sl, S[1] / sl, S[2] / sl];
      const U: P3 = [T[1] * S[2] - T[2] * S[1], T[2] * S[0] - T[0] * S[2], T[0] * S[1] - T[1] * S[0]],
        up = U[1] < 0 ? -1 : 1,
        q = path[i]!,
        hw = w(i / (N - 1));
      for (const e of [-1, 0, 1]) {
        p.push(...([0, 1, 2].map((c) => q[c]! + S[c]! * hw * e + U[c]! * up * hw * fold * Math.abs(e)) as P3));
        const nx = [0, 1, 2].map((c) => (U[c]! * up - S[c]! * e * fold) * s) as P3,
          nl = Math.hypot(...nx) || 1;
        n.push(nx[0] / nl, nx[1] / nl, nx[2] / nl);
        uv.push((e * hw) / uvs + 0.5, i / (N - 1) / uvs);
      }
      if (i < N - 1)
        for (const e of [0, 1]) {
          const o = base + i * 3 + e;
          if (s * up > 0) ix.push(o, o + 3, o + 1, o + 1, o + 3, o + 4);
          else ix.push(o, o + 1, o + 3, o + 1, o + 4, o + 3);
        }
    }
  }
  k.raw(p, n, uv, ix);
}
const arc = (o: P3, dir: number, out: number, up: number, droop: number, n = 7): P3[] =>
  Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1),
      r = out * t;
    return [o[0] + cos(dir) * r, o[1] + up * t - droop * t * t, o[2] + sin(dir) * r];
  });
const leafy = (k: K, t: P3 = [1, 1, 1]): K => dyed(k).mat('greens', t);
const GREENS: P3[] = [
  [1.1, 1.25, 0.9],
  [0.85, 1.05, 0.7],
  [1.25, 1.3, 0.85],
  [0.7, 0.95, 0.65],
];
const green = (k: K, i: number): K => leafy(k, GREENS[i % 4]!);
/** Drinking glass: outer and inner wall in one profile. */
const vessel = (k: K, prof: P2[], t: number, seg = 24): void => {
  const inner = [...prof]
    .reverse()
    .filter(([r, y]) => r > t * 1.2 && y > prof[0]![1] + t * 2)
    .map(([r, y]) => [r - t, y] as P2);
  k.lathe([...prof, ...inner, [0, inner[inner.length - 1]![1]]], seg, { crease: 0.9 });
};
const tray = (k: K, w: number, h: number, d: number, y: number, b = 0.004): void => {
  k.at([0, y, 0], O, () => k.box(w, h, d, b));
};

export const MODERN: Record<string, (k: K) => void> = {
  // ------------------------------------------------------------------ upholstery
  seat: (k) => pillow(dyed(k).mat('boucle', CLOTH), 0.9, 0.2, 0.86, 0.16, 0.42),
  backrest: (k) => pillow(dyed(k).mat('boucle', CLOTH), 0.9, 0.46, 0.24, 0.2, 0.4),
  cushion: (k) => pillow(dyed(k).mat('linen', CLOTH), 0.5, 0.5, 0.17, 0.42, 0.62, 28, 12),
  roll: (k) => {
    dyed(k).mat('linen', CLOTH);
    k.at(O, [0, 0, Math.PI / 2], () =>
      k.lathe(
        [
          [0, -0.3],
          [0.07, -0.3],
          [0.09, -0.28],
          [0.095, 0],
          [0.09, 0.28],
          [0.07, 0.3],
          [0, 0.3],
        ],
        20,
        { crease: 1 },
      ),
    );
  },
  mattress: (k) => pillow(dyed(k).mat('linen', CLOTH), 1.9, 0.24, 2.05, 0.1, 0.3, 32, 10),
  duvet: (k) => pillow(dyed(k).mat('linen', CLOTH), 1.98, 0.16, 1.5, 0.12, 0.5, 40, 12),
  bedpillow: (k) => pillow(dyed(k).mat('linen', CLOTH), 0.74, 0.2, 0.48, 0.34, 0.6),
  pouf(k) {
    pillow(dyed(k).mat('boucle', CLOTH), 0.62, 0.36, 0.62, 1, 0.45);
    brass(k).at([0, -0.2, 0], O, () => k.cyl(0.27, 0, 0.045, 32, 0.004));
  },
  /** 36 degrees of a round sofa: seat, back and base; radius to the front edge 1.35 m. */
  sofaarc(k) {
    dyed(k).mat('boucle', CLOTH);
    const a = Math.PI / 10;
    sweep(k, oval(1.35, 2.2, 0.16, 0.44, 0.08), -a, a, 10);
    own(k).mat('satin', DARK);
    sweep(k, oval(1.5, 2.1, 0.0, 0.17, 0.01, 1), -a * 0.97, a * 0.97, 8);
  },
  sofaback(k) {
    dyed(k).mat('boucle', CLOTH);
    sweep(k, oval(2.0, 2.28, 0.3, 0.82, 0.12, 6), -Math.PI / 10, Math.PI / 10, 10);
  },
  headboard(k) {
    // A quarter of a padded curve behind the bed.
    dyed(k).mat('boucle', CLOTH);
    sweep(k, oval(2.3, 2.46, 0, 1.18, 0.075, 6), -Math.PI / 20, Math.PI / 20, 8);
  },
  sofaend(k) {
    dyed(k).mat('boucle', CLOTH);
    k.at([1.78, 0, 0], O, () => {
      k.lathe(
        [
          [0, 0.16],
          [0.34, 0.16],
          [0.42, 0.24],
          [0.42, 0.36],
          [0.34, 0.44],
          [0, 0.45],
        ],
        20,
        { crease: 1.2, arc: [0, Math.PI] },
      );
    });
  },
  eggchair(k) {
    // Shell open towards +z with deep cushions on a trumpet foot.
    own(k).mat('smooth', DARK, 0.6);
    const p: number[] = [],
      n: number[] = [],
      ix: number[] = [],
      U = 26,
      V = 14;
    for (const s of [1, -1]) {
      const base = p.length / 3;
      for (let j = 0; j <= V; j++)
        for (let i = 0; i <= U; i++) {
          const a = (i / U) * TAU,
            b = (j / V) * 1.95,
            r = sin(b) * (s > 0 ? 0.5 : 0.47),
            l: P3 = [cos(a) * r * 0.92, sin(a) * r * 1.12, -cos(b) * (s > 0 ? 0.44 : 0.41)],
            q = -0.32,
            y = l[1] * cos(q) - l[2] * sin(q),
            z = l[1] * sin(q) + l[2] * cos(q);
          p.push(l[0], y + 0.86, z + 0.04);
          const m = Math.hypot(...l) || 1;
          n.push((l[0] / m) * s, ((l[1] * cos(q) - l[2] * sin(q)) / m) * s, ((l[1] * sin(q) + l[2] * cos(q)) / m) * s);
          if (i < U && j < V) {
            const o = base + j * (U + 1) + i;
            if (s > 0) ix.push(o, o + U + 1, o + 1, o + 1, o + U + 1, o + U + 2);
            else ix.push(o, o + 1, o + U + 1, o + 1, o + U + 2, o + U + 1);
          }
        }
    }
    k.raw(p, n, null, ix);
    dyed(k).mat('boucle', CLOTH);
    k.at([0, 0.58, 0.02], [-0.12, 0, 0], () => pillow(k, 0.72, 0.18, 0.66, 0.6, 0.5));
    k.at([0, 0.93, -0.22], [-0.42, 0, 0], () => pillow(k, 0.66, 0.6, 0.16, 0.6, 0.6));
    steel(k).lathe(
      [
        [0, 0.0],
        [0.32, 0.0],
        [0.32, 0.012],
        [0.12, 0.03],
        [0.045, 0.09],
        [0.03, 0.42],
        [0, 0.42],
      ],
      32,
    );
  },
  stool(k) {
    pillow(dyed(k).mat('hide', CLOTH), 0.42, 0.12, 0.42, 0.7, 0.5);
    k.at([0, 0.16, -0.17], [-0.12, 0, 0], () => pillow(k, 0.4, 0.24, 0.07, 0.4, 0.5));
    brass(k);
    k.cyl(0.022, -0.66, -0.05, 14);
    k.at([0, -0.67, 0], O, () => k.cyl(0.21, 0, 0.016, 32, 0.004));
    k.at([0, -0.42, 0], O, () => k.torus(0.16, 0.008, 28, 8));
    for (const s of [1, -1])
      k.tube(
        [
          [0, -0.42, 0],
          [s * 0.16, -0.42, 0],
        ],
        0.006,
        6,
      );
  },
  officechair(k) {
    dyed(k).mat('hide', CLOTH);
    k.at([0, 0.47, 0], O, () => pillow(k, 0.52, 0.1, 0.5, 0.3, 0.5));
    k.at([0, 0.86, -0.23], [-0.14, 0, 0], () => pillow(k, 0.5, 0.72, 0.09, 0.3, 0.4));
    steel(k);
    for (const s of [1, -1])
      k.tube(
        [
          [s * 0.24, 0.43, -0.05],
          [s * 0.3, 0.5, -0.02],
          [s * 0.3, 0.68, 0.02],
          [s * 0.3, 0.68, 0.2],
        ],
        0.012,
        8,
      );
    k.cyl(0.03, 0.08, 0.43, 14);
    ring(5, (a) => {
      k.tube(
        [
          [0, 0.12, 0],
          [cos(a) * 0.3, 0.07, sin(a) * 0.3],
        ],
        [0.022, 0.012],
        8,
      );
      black(k).at([cos(a) * 0.3, 0.03, sin(a) * 0.3], [0, 0, 0], () => k.sphere(0.03, 10));
      steel(k);
    });
  },
  xbench(k) {
    // Tufted bench on crossed brass legs.
    dyed(k).mat('linen', CLOTH);
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 2; j++)
        k.at([-0.5 + i * 0.25, 0.42, -0.11 + j * 0.22], O, () => pillow(k, 0.27, 0.13, 0.24, 0.45, 0.6, 14, 8));
    k.at([0, 0.37, 0], O, () => k.box(1.24, 0.06, 0.44, 0.02));
    brass(k);
    for (const s of [1, -1])
      for (const t of [1, -1])
        k.tube(
          [
            [s * 0.42, 0, t * 0.18],
            [s * 0.42, 0.35, -t * 0.18],
          ],
          0.013,
          10,
        );
    for (const t of [1, -1])
      k.tube(
        [
          [-0.42, 0.0, t * 0.18],
          [0.42, 0.0, t * 0.18],
        ],
        0.013,
        10,
      );
  },
  // ------------------------------------------------------------------ lamps
  tablelamp(k) {
    glow(k);
    k.lathe(
      [
        [0.13, 0.3],
        [0.17, 0.3],
        [0.13, 0.52],
        [0.11, 0.52],
        [0.13, 0.3],
      ],
      32,
    );
    k.at([0, 0.38, 0], O, () => k.sphere(0.035, 12));
    brass(k).lathe(
      [
        [0, 0],
        [0.085, 0],
        [0.085, 0.012],
        [0.03, 0.02],
        [0.012, 0.03],
        [0.012, 0.36],
        [0, 0.36],
      ],
      24,
    );
    dyed(k)
      .mat('calacatta', [1, 1, 1])
      .lathe(
        [
          [0.012, 0.06],
          [0.05, 0.08],
          [0.062, 0.13],
          [0.05, 0.18],
          [0.012, 0.21],
        ],
        24,
        { crease: 1 },
      );
  },
  mushroom(k) {
    // Lamp with a glowing dome.
    glow(k).lathe(
      [
        [0.02, 0.17],
        [0.15, 0.17],
        [0.155, 0.19],
        [0.13, 0.25],
        [0.07, 0.29],
        [0, 0.3],
      ],
      32,
      { crease: 1.2 },
    );
    dyed(k)
      .mat('smooth', WHITE)
      .lathe(
        [
          [0, 0],
          [0.075, 0],
          [0.07, 0.03],
          [0.035, 0.08],
          [0.03, 0.17],
          [0, 0.17],
        ],
        24,
        { crease: 1 },
      );
  },
  floorlamp(k) {
    brass(k).lathe(
      [
        [0, 0],
        [0.16, 0],
        [0.16, 0.018],
        [0.02, 0.03],
        [0.012, 0.05],
        [0.012, 1.5],
        [0, 1.5],
      ],
      28,
    );
    for (const s of [1, -1])
      k.tube(
        [
          [0, 1.3, 0],
          [s * 0.17, 1.4, 0],
        ],
        0.004,
        6,
      );
    glow(k).lathe(
      [
        [0.2, 1.33],
        [0.225, 1.33],
        [0.195, 1.68],
        [0.18, 1.68],
        [0.2, 1.33],
      ],
      36,
    );
  },
  /** Shade of the arc lamp; its stand is made of parts in the world. */
  arcshade(k) {
    brass(k).lathe(
      [
        [0.02, 0.13],
        [0.09, 0.11],
        [0.17, 0.0],
        [0.165, 0.0],
        [0.085, 0.1],
        [0.02, 0.12],
      ],
      32,
    );
    glow(k).at([0, 0.02, 0], O, () => k.sphere(0.07, 16));
  },
  lantern(k) {
    // Black garden lantern: open cage; the candle is a part of its own.
    own(k).mat('satin', DARK, 1.2);
    for (const y of [0.012, 0.36]) k.at([0, y, 0], O, () => k.box(0.22, 0.024, 0.22, 0.004));
    for (const s of [1, -1])
      for (const t of [1, -1]) k.at([s * 0.1, 0.186, t * 0.1], O, () => k.box(0.014, 0.33, 0.014, 0.002));
    k.lathe(
      [
        [0.11, 0.37],
        [0.05, 0.43],
        [0, 0.435],
      ],
      4,
      { crease: 0.1 },
    );
    k.at([0, 0.47, 0], [0, 0, 0], () => k.at(O, [Math.PI / 2, 0, 0], () => k.torus(0.045, 0.004, 18, 6)));
    glow(k).at([0, 0.075, 0], O, () => k.cyl(0.034, -0.05, 0.06, 16, 0.004));
  },
  candle3(k) {
    // Group of pillar candles; the tops glow.
    for (const [x, z, h, r] of [
      [0, 0, 0.14, 0.036],
      [0.08, 0.025, 0.1, 0.033],
      [0.03, 0.08, 0.07, 0.036],
    ] as const) {
      own(k)
        .mat('wax', [1.3, 1.24, 1.1])
        .at([x, 0, z], O, () => k.cyl(r, 0, h, 18, 0.003));
      glow(k).at([x, h + 0.012, z], O, () => k.sphere(0.008, 8, 2));
    }
  },
  pendant(k) {
    glow(k).sphere(0.1, 24);
    brass(k).at([0, 0.1, 0], O, () => k.cyl(0.024, -0.01, 0.05, 16, 0.004));
  },
  // ------------------------------------------------------------------ glassware (Mat.Crystal)
  wineglass: (k) =>
    vessel(
      dyed(k).mat('smooth'),
      [
        [0, 0],
        [0.034, 0],
        [0.034, 0.002],
        [0.006, 0.008],
        [0.004, 0.02],
        [0.004, 0.09],
        [0.012, 0.1],
        [0.036, 0.125],
        [0.043, 0.155],
        [0.04, 0.19],
        [0.032, 0.22],
      ],
      0.0014,
      20,
    ),
  flute: (k) =>
    vessel(
      dyed(k).mat('smooth'),
      [
        [0, 0],
        [0.03, 0],
        [0.03, 0.002],
        [0.004, 0.01],
        [0.004, 0.09],
        [0.014, 0.11],
        [0.024, 0.16],
        [0.022, 0.23],
      ],
      0.0014,
      18,
    ),
  tumbler: (k) =>
    vessel(
      dyed(k).mat('smooth'),
      [
        [0, 0],
        [0.036, 0],
        [0.038, 0.004],
        [0.04, 0.09],
      ],
      0.003,
      18,
    ),
  carafe: (k) =>
    vessel(
      dyed(k).mat('smooth'),
      [
        [0, 0],
        [0.08, 0],
        [0.09, 0.02],
        [0.075, 0.08],
        [0.03, 0.14],
        [0.024, 0.2],
        [0.036, 0.25],
      ],
      0.003,
      24,
    ),
  bottle: (k) =>
    vessel(
      dyed(k).mat('smooth'),
      [
        [0, 0],
        [0.036, 0],
        [0.038, 0.005],
        [0.038, 0.19],
        [0.03, 0.215],
        [0.015, 0.24],
        [0.0145, 0.3],
        [0.017, 0.302],
        [0.017, 0.31],
      ],
      0.003,
      18,
    ),
  spirit: (k) =>
    vessel(
      dyed(k).mat('smooth'),
      [
        [0, 0],
        [0.046, 0],
        [0.05, 0.01],
        [0.05, 0.13],
        [0.04, 0.16],
        [0.016, 0.18],
        [0.016, 0.22],
        [0.022, 0.222],
        [0.022, 0.25],
      ],
      0.004,
      8,
    ),
  perfume: (k) =>
    vessel(
      dyed(k).mat('smooth'),
      [
        [0, 0],
        [0.03, 0],
        [0.03, 0.06],
        [0.012, 0.07],
        [0.012, 0.08],
        [0.016, 0.08],
        [0.016, 0.11],
      ],
      0.004,
      6,
    ),
  glassvase: (k) =>
    vessel(
      dyed(k).mat('smooth'),
      [
        [0, 0],
        [0.07, 0],
        [0.1, 0.04],
        [0.11, 0.12],
        [0.08, 0.2],
        [0.045, 0.27],
        [0.05, 0.32],
        [0.07, 0.35],
      ],
      0.005,
      28,
    ),
  // ------------------------------------------------------------------ ceramics
  vaseround: (k) =>
    vessel(
      dyed(k).mat('smooth', WHITE, 1.3),
      [
        [0, 0],
        [0.07, 0],
        [0.13, 0.05],
        [0.155, 0.13],
        [0.13, 0.21],
        [0.07, 0.26],
        [0.045, 0.28],
        [0.05, 0.3],
      ],
      0.008,
      32,
    ),
  vasetall: (k) =>
    vessel(
      dyed(k).mat('smooth', WHITE, 1.2),
      [
        [0, 0],
        [0.09, 0],
        [0.12, 0.06],
        [0.13, 0.22],
        [0.1, 0.42],
        [0.05, 0.54],
        [0.04, 0.6],
        [0.055, 0.64],
      ],
      0.008,
      32,
    ),
  vasering(k) {
    dyed(k).mat('gypsum', [1.3, 1.26, 1.18]);
    k.at([0, 0.2, 0], [Math.PI / 2, 0, 0], () => k.torus(0.14, 0.048, 36, 16));
    k.cyl(0.05, 0, 0.05, 20, 0.006);
    k.lathe(
      [
        [0.035, 0.36],
        [0.03, 0.42],
        [0.04, 0.44],
        [0.03, 0.44],
        [0.022, 0.42],
        [0.022, 0.37],
      ],
      18,
    );
  },
  planter: (k) =>
    vessel(
      dyed(k).mat('concrete', [1.9, 1.9, 1.86]),
      [
        [0, 0],
        [0.17, 0],
        [0.19, 0.02],
        [0.25, 0.42],
        [0.255, 0.46],
      ],
      0.022,
      32,
    ),
  bowl2: (k) =>
    vessel(
      dyed(k).mat('smooth', WHITE, 1.1),
      [
        [0, 0],
        [0.06, 0],
        [0.11, 0.025],
        [0.16, 0.07],
        [0.175, 0.1],
      ],
      0.006,
      32,
    ),
  plate: (k) =>
    vessel(
      dyed(k).mat('smooth', WHITE),
      [
        [0, 0],
        [0.08, 0],
        [0.1, 0.006],
        [0.135, 0.018],
      ],
      0.003,
      32,
    ),
  mug(k) {
    vessel(
      dyed(k).mat('smooth', WHITE),
      [
        [0, 0],
        [0.036, 0],
        [0.04, 0.006],
        [0.042, 0.09],
      ],
      0.004,
      22,
    );
    k.tube(
      [
        [0.04, 0.072, 0],
        [0.07, 0.066, 0],
        [0.072, 0.034, 0],
        [0.04, 0.022, 0],
      ],
      0.006,
      8,
    );
  },
  // ------------------------------------------------------------------ table and kitchen
  cutlery(k) {
    steel(k);
    // Fork, knife, spoon side by side.
    k.at([-0.03, 0.003, 0], O, () => {
      k.box(0.008, 0.003, 0.11, 0.001);
      for (const s of [-1.5, -0.5, 0.5, 1.5]) k.at([s * 0.006, 0, -0.085], O, () => k.box(0.003, 0.002, 0.045, 0.0008));
      k.at([0, 0, -0.06], O, () => k.box(0.022, 0.002, 0.012, 0.001));
    });
    k.at([0, 0.003, 0], O, () => {
      k.at([0, 0, 0.04], O, () => k.box(0.012, 0.005, 0.1, 0.002));
      k.at([0, 0, -0.055], O, () => k.box(0.016, 0.0018, 0.1, 0.0006));
    });
    k.at([0.03, 0.003, 0.01], O, () => {
      k.box(0.008, 0.003, 0.12, 0.001);
      k.at([0, 0.001, -0.08], O, () => k.sphere(0.02, 14, 0.22));
    });
  },
  napkin(k) {
    dyed(k)
      .mat('linen', CLOTH)
      .at([0, 0.012, 0], O, () => pillow(k, 0.09, 0.024, 0.2, 0.2, 0.6, 16, 8));
    brass(k).at([0, 0.012, 0], [Math.PI / 2, 0, 0], () => k.torus(0.03, 0.003, 20, 6, 1));
  },
  pan(k) {
    own(k).mat('satin', DARK, 0.9);
    vessel(
      k,
      [
        [0, 0],
        [0.11, 0],
        [0.125, 0.01],
        [0.14, 0.05],
      ],
      0.004,
      32,
    );
    k.tube(
      [
        [0.135, 0.04, 0],
        [0.2, 0.055, 0],
        [0.33, 0.07, 0],
      ],
      [0.009, 0.01, 0.012],
      8,
      { flat: 0.6 },
    );
  },
  pot(k) {
    dyed(k).mat('satin', [1.05, 1.07, 1.1], 0.7);
    k.lathe(
      [
        [0, 0],
        [0.105, 0],
        [0.115, 0.01],
        [0.115, 0.15],
        [0.12, 0.155],
        [0.1, 0.175],
        [0.03, 0.19],
        [0, 0.19],
      ],
      32,
    );
    black(k).at([0, 0.2, 0], O, () => k.sphere(0.018, 12, 0.8));
    steel(k);
    for (const s of [1, -1])
      k.tube(
        [
          [s * 0.112, 0.12, -0.04],
          [s * 0.15, 0.125, -0.03],
          [s * 0.15, 0.125, 0.03],
          [s * 0.112, 0.12, 0.04],
        ],
        0.006,
        8,
      );
  },
  knives(k) {
    dyed(k)
      .mat('walnut')
      .at([0, 0.11, 0], [-0.22, 0, 0], () => {
        k.box(0.12, 0.22, 0.09, 0.006);
        own(k).mat('smooth', DARK, 1.2);
        for (let i = 0; i < 5; i++)
          k.at([-0.04 + i * 0.02, 0.155 + (i % 2) * 0.012, 0.02 - (i % 2) * 0.035], O, () =>
            k.box(0.013, 0.1, 0.022, 0.004),
          );
      });
  },
  espresso(k) {
    dyed(k).mat('satin', [1.05, 1.07, 1.1], 0.6);
    k.at([0, 0.19, -0.05], O, () => k.box(0.32, 0.34, 0.26, 0.02));
    k.at([0, 0.02, 0.03], O, () => k.box(0.32, 0.04, 0.38, 0.01));
    k.at([0, 0.32, 0.08], O, () => k.box(0.3, 0.09, 0.14, 0.012));
    black(k).at([0, 0.043, 0.13], O, () => k.box(0.24, 0.008, 0.16, 0.002));
    steel(k);
    for (const s of [1, -1]) {
      k.at([s * 0.07, 0.245, 0.1], O, () => k.cyl(0.032, 0, 0.032, 18, 0.004));
      black(k).tube(
        [
          [s * 0.07, 0.255, 0.13],
          [s * 0.07, 0.25, 0.25],
        ],
        0.011,
        8,
      );
      steel(k).tube(
        [
          [s * 0.145, 0.3, 0.1],
          [s * 0.165, 0.24, 0.13],
          [s * 0.16, 0.1, 0.15],
        ],
        0.005,
        8,
      );
      k.at([s * 0.09, 0.33, 0.155], [Math.PI / 2, 0, 0], () => k.cyl(0.02, 0, 0.012, 18, 0.002));
    }
    ring(4, (_, i) => {
      own(k)
        .mat('smooth', WHITE)
        .at([-0.1 + i * 0.066, 0.36, -0.06], O, () => k.cyl(0.026, 0, 0.05, 14, 0.003));
    });
  },
  mixer(k) {
    dyed(k).mat('smooth', WHITE, 0.6);
    k.at([0, 0.02, 0.02], O, () => pillow(k, 0.22, 0.05, 0.36, 0.4, 0.4));
    k.at([0, 0.15, -0.11], O, () => pillow(k, 0.12, 0.28, 0.12, 0.5, 0.3));
    k.at([0, 0.32, 0.02], O, () => pillow(k, 0.14, 0.13, 0.36, 0.7, 0.6));
    steel(k).lathe(
      [
        [0, 0.05],
        [0.05, 0.05],
        [0.09, 0.09],
        [0.105, 0.18],
        [0.108, 0.2],
        [0.1, 0.195],
        [0.08, 0.1],
        [0, 0.065],
      ],
      28,
    );
    k.cyl(0.012, 0.12, 0.28, 10);
  },
  toaster(k) {
    dyed(k)
      .mat('satin', [1.05, 1.07, 1.1], 0.6)
      .at([0, 0.1, 0], O, () => pillow(k, 0.3, 0.19, 0.17, 0.25, 0.3));
    black(k);
    for (const s of [1, -1]) k.at([0, 0.194, s * 0.03], O, () => k.box(0.22, 0.006, 0.022, 0.001));
    k.at([0.155, 0.12, 0], O, () => k.box(0.02, 0.02, 0.04, 0.004));
  },
  kettle(k) {
    dyed(k)
      .mat('satin', [1.05, 1.07, 1.1], 0.6)
      .lathe(
        [
          [0, 0],
          [0.09, 0],
          [0.095, 0.01],
          [0.085, 0.12],
          [0.06, 0.18],
          [0.02, 0.2],
          [0, 0.21],
        ],
        28,
      );
    k.tube(
      [
        [0.08, 0.06, 0],
        [0.13, 0.1, 0],
        [0.15, 0.17, 0],
      ],
      [0.018, 0.012, 0.009],
      10,
    );
    black(k).tube(
      [
        [-0.05, 0.18, 0],
        [-0.1, 0.24, 0],
        [-0.13, 0.19, 0],
        [-0.12, 0.08, 0],
      ],
      0.011,
      8,
    );
  },
  faucet(k) {
    dyed(k).mat('satin', GOLD, 0.7);
    k.cyl(0.026, 0, 0.02, 20, 0.003);
    const p: P3[] = [[0, 0, 0]];
    for (let i = 0; i <= 10; i++)
      p.push([0, 0.26 + 0.08 * sin((i / 10) * Math.PI), 0.08 - 0.08 * cos((i / 10) * Math.PI)]);
    p.push([0, 0.2, 0.16]);
    k.tube(p, 0.012, 10);
    k.tube(
      [
        [0.02, 0.06, 0],
        [0.07, 0.085, 0],
      ],
      [0.008, 0.005],
      8,
    );
  },
  fruit(k) {
    // Fruit pile: lemons, limes and oranges.
    own(k);
    const c: P3[] = [
      [1.75, 1.3, 0.12],
      [0.5, 0.9, 0.1],
      [1.75, 0.62, 0.08],
      [1.3, 0.12, 0.08],
    ];
    seed = 11;
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i / 13) * 0.11;
      k.mat('smooth', c[i % 4]!, 1.1).at([cos(a) * r, 0.05 + (0.11 - r) * 0.5, sin(a) * r], [i, i * 2, 0], () =>
        k.sphere(0.036, 14, i % 4 < 2 ? 0.84 : 1),
      );
    }
  },
  icebucket(k) {
    dyed(k).mat('satin', [1.05, 1.07, 1.1], 0.5);
    vessel(
      k,
      [
        [0, 0],
        [0.075, 0],
        [0.085, 0.01],
        [0.11, 0.2],
        [0.115, 0.21],
      ],
      0.004,
      32,
    );
    own(k)
      .mat('smooth', [0.3, 0.55, 0.3], 0.5)
      .at([0.03, 0.07, 0], [0, 0, -0.3], () =>
        k.lathe(
          [
            [0, 0],
            [0.04, 0],
            [0.042, 0.14],
            [0.015, 0.22],
          ],
          16,
        ),
      );
    k.mat('satin', GOLD).at([0.03, 0.07, 0], [0, 0, -0.3], () =>
      k.lathe(
        [
          [0.0155, 0.21],
          [0.017, 0.3],
          [0, 0.31],
        ],
        14,
      ),
    );
    k.mat('smooth', [1.4, 1.5, 1.55], 0.3);
    seed = 5;
    for (let i = 0; i < 14; i++)
      k.at([rr(-0.07, 0.07), 0.185 + rr(-0.01, 0.015), rr(-0.07, 0.07)], [i, i * 3, i], () =>
        k.box(0.03, 0.028, 0.03, 0.005),
      );
  },
  // ------------------------------------------------------------------ bath
  tub(k) {
    // Free-standing oval bath, 1.7 m.
    dyed(k).mat('smooth', WHITE, 0.7);
    k.at(
      O,
      O,
      () => {
        k.lathe(
          [
            [0, 0],
            [0.62, 0],
            [0.7, 0.03],
            [0.8, 0.3],
            [0.85, 0.56],
            [0.852, 0.58],
            [0.825, 0.585],
            [0.8, 0.55],
            [0.73, 0.28],
            [0.62, 0.12],
            [0, 0.1],
          ],
          48,
          { crease: 0.9 },
        );
      },
      [1, 1, 0.46],
    );
    // Filled, with a little foam.
    own(k)
      .mat('smooth', [0.5, 0.95, 1.05], 0.12)
      .at([0, 0.49, 0], O, () => k.cyl(1, -0.01, 0, 48), [0.79, 1, 0.36]);
    seed = 71;
    k.mat('smooth', WHITE, 2);
    for (let i = 0; i < 26; i++) {
      const u = rnd() * TAU,
        r = 0.55 + rnd() * 0.4,
        q = rr(0.03, 0.07);
      k.at([0.35 + cos(u) * r * 0.36, 0.49, sin(u) * r * 0.3], O, () => k.sphere(q, 8, 0.6));
    }
  },
  basin: (k) =>
    vessel(
      dyed(k).mat('smooth', WHITE, 0.7),
      [
        [0, 0],
        [0.13, 0],
        [0.16, 0.02],
        [0.21, 0.12],
        [0.215, 0.135],
      ],
      0.012,
      36,
    ),
  toilet(k) {
    dyed(k).mat('smooth', WHITE, 0.6);
    k.at([0, 0.2, 0.05], O, () => pillow(k, 0.36, 0.4, 0.52, 0.55, 0.25));
    k.at([0, 0.41, 0.05], O, () => pillow(k, 0.38, 0.04, 0.54, 0.6, 0.3));
    k.at([0, 0.62, -0.26], O, () => k.box(0.38, 0.4, 0.14, 0.02));
    steel(k).at([0, 0.825, -0.26], O, () => k.cyl(0.02, 0, 0.006, 14, 0.002));
  },
  showerhead(k) {
    dyed(k).mat('satin', GOLD, 0.7);
    k.at([0, 0, 0], O, () => k.cyl(0.14, 0, 0.012, 32, 0.003));
    k.cyl(0.012, 0.01, 0.3, 12);
  },
  towels(k) {
    dyed(k).mat('terry', CLOTH);
    for (let i = 0; i < 4; i++)
      k.at([rr(-0.006, 0.006), 0.035 + i * 0.062, 0], O, () => pillow(k, 0.34, 0.066, 0.24, 0.16, 0.5, 18, 8));
  },
  soap(k) {
    dyed(k)
      .mat('smooth', WHITE, 1.1)
      .at([0, 0.07, 0], O, () => k.box(0.06, 0.14, 0.06, 0.008));
    brass(k).cyl(0.014, 0.14, 0.17, 14, 0.002);
    k.tube(
      [
        [0, 0.17, 0],
        [0, 0.182, 0],
        [0, 0.178, 0.045],
      ],
      0.0045,
      8,
    );
  },
  // ------------------------------------------------------------------ electronics
  laptop(k) {
    dyed(k).mat('satin', [0.85, 0.87, 0.9], 1.3);
    tray(k, 0.32, 0.014, 0.22, 0.007, 0.004);
    k.at([0, 0.115, -0.145], [-0.28, 0, 0], () => k.box(0.32, 0.215, 0.007, 0.003));
    black(k).at([0, 0.0145, -0.025], O, () => k.box(0.28, 0.002, 0.1, 0.001));
    own(k)
      .mat('scr1')
      .at([0, 0.116, -0.1405], [-0.28, 0, 0], () => quad(k, 0.3, 0.19));
  },
  monitor(k) {
    black(k).at([0, 0.34, 0], O, () => k.box(0.8, 0.35, 0.025, 0.006));
    steel(k).at([0, 0.09, -0.03], [0.1, 0, 0], () => k.box(0.06, 0.2, 0.02, 0.004));
    tray(k, 0.26, 0.012, 0.2, 0.006);
    k.node(GLOW)
      .mat('scr0', [2, 2, 2])
      .at([0, 0.34, 0.0135], O, () => quad(k, 0.785, 0.335));
  },
  keyboard(k) {
    dyed(k).mat('satin', [0.8, 0.82, 0.86], 1.4);
    tray(k, 0.42, 0.012, 0.12, 0.006, 0.003);
    own(k).mat('smooth', WHITE, 1.2);
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 15; c++)
        k.at([-0.196 + c * 0.028, 0.014, -0.046 + r * 0.023], O, () => k.box(0.024, 0.005, 0.019, 0.002));
  },
  mouse: (k) => pillow(dyed(k).mat('smooth', WHITE, 0.9), 0.06, 0.035, 0.11, 0.7, 0.7, 16, 8),
  phone(k) {
    dyed(k).mat('smooth', [0.12, 0.12, 0.14], 0.4);
    tray(k, 0.074, 0.008, 0.156, 0.004, 0.0035);
  },
  headphones(k) {
    dyed(k).mat('smooth', WHITE, 1.1);
    const p: P3[] = [];
    for (let i = 0; i <= 14; i++) p.push([cos((i / 14) * Math.PI) * 0.085, 0.08 + sin((i / 14) * Math.PI) * 0.1, 0]);
    k.tube(p, 0.009, 8, { flat: 1.8 });
    for (const s of [1, -1])
      k.at([s * 0.083, 0.045, 0], [0, 0, Math.PI / 2], () => {
        dyed(k)
          .mat('smooth', WHITE, 1.1)
          .lathe(
            [
              [0, -0.018],
              [0.034, -0.018],
              [0.04, 0],
              [0.034, 0.018],
              [0, 0.018],
            ],
            20,
            { crease: 1 },
          );
      });
  },
  speaker(k) {
    dyed(k)
      .mat('walnut')
      .at([0, 0.55, 0], O, () => k.box(0.24, 1.1, 0.3, 0.012));
    black(k).at([0, 0.55, 0.151], O, () => k.box(0.21, 1.05, 0.006, 0.002));
    for (const [y, r] of [
      [0.9, 0.045],
      [0.72, 0.08],
      [0.5, 0.08],
      [0.26, 0.08],
    ] as const)
      k.at([0, y, 0.155], [Math.PI / 2, 0, 0], () => {
        own(k)
          .mat('satin', DARK, 1.2)
          .lathe(
            [
              [r, 0],
              [r, 0.006],
              [r * 0.9, 0.007],
              [r * 0.4, -0.012],
              [r * 0.25, -0.004],
              [0, 0.0],
            ],
            24,
          );
      });
  },
  soundbox(k) {
    dyed(k)
      .mat('linen', CLOTH)
      .at([0, 0.09, 0], O, () => pillow(k, 0.34, 0.18, 0.16, 0.5, 0.25, 28, 10));
    black(k).at([0, 0.183, 0], O, () => pillow(k, 0.26, 0.01, 0.1, 0.5, 0.4, 20, 6));
  },
  turntable(k) {
    dyed(k).mat('walnut');
    tray(k, 0.44, 0.07, 0.35, 0.05, 0.008);
    black(k).at([-0.05, 0.088, 0], O, () => k.cyl(0.152, 0, 0.012, 40, 0.002));
    own(k)
      .mat('smooth', [1.5, 0.35, 0.2])
      .at([-0.05, 0.1005, 0], O, () => k.cyl(0.05, 0, 0.001, 28));
    steel(k).at([0.16, 0.085, -0.11], O, () => k.cyl(0.024, 0, 0.04, 18, 0.003));
    k.tube(
      [
        [0.16, 0.13, -0.11],
        [0.15, 0.13, 0.06],
        [0.09, 0.115, 0.1],
      ],
      0.004,
      8,
    );
    for (const s of [1, -1])
      for (const t of [1, -1]) black(k).at([s * 0.18, 0, t * 0.13], O, () => k.cyl(0.018, 0, 0.018, 14, 0.003));
  },
  remote(k) {
    black(k);
    tray(k, 0.045, 0.018, 0.18, 0.009, 0.007);
    own(k).mat('smooth', WHITE);
    for (let i = 0; i < 5; i++)
      k.at([(i % 2 ? 1 : -1) * 0.009, 0.0185, -0.06 + i * 0.022], O, () => k.cyl(0.005, 0, 0.002, 8));
  },
  vr(k) {
    dyed(k)
      .mat('smooth', WHITE, 0.9)
      .at([0, 0.06, 0.05], O, () => pillow(k, 0.18, 0.11, 0.1, 0.4, 0.4));
    black(k).at([0, 0.06, 0.092], O, () => pillow(k, 0.16, 0.085, 0.03, 0.4, 0.4));
    k.at([0, 0.06, -0.04], O, () => k.torus(0.09, 0.012, 24, 8, 1));
  },
  // ------------------------------------------------------------------ things to wear
  sneaker(k) {
    own(k).mat('smooth', WHITE, 1.4);
    k.at([0, 0.014, 0], O, () => pillow(k, 0.1, 0.03, 0.29, 0.6, 0.3));
    dyed(k).mat('linen', CLOTH);
    k.at([0, 0.05, 0.05], [0.18, 0, 0], () => pillow(k, 0.088, 0.075, 0.19, 0.65, 0.8, 18, 10));
    k.at([0, 0.075, -0.07], O, () => pillow(k, 0.085, 0.11, 0.13, 0.7, 0.4, 18, 10));
  },
  heel(k) {
    dyed(k).mat('hide', CLOTH, 0.5);
    k.tube(
      [
        [0, 0.008, 0.12],
        [0, 0.012, 0.05],
        [0, 0.05, -0.02],
        [0, 0.09, -0.08],
        [0, 0.095, -0.11],
      ],
      [0.022, 0.036, 0.024, 0.026, 0.03],
      12,
      { flat: 0.5 },
    );
    k.tube(
      [
        [0, 0.09, -0.115],
        [0, 0, -0.105],
      ],
      [0.013, 0.004],
      8,
    );
  },
  handbag(k) {
    dyed(k)
      .mat('hide', CLOTH, 0.8)
      .at([0, 0.12, 0], O, () => pillow(k, 0.32, 0.24, 0.13, 0.25, 0.3));
    const p: P3[] = [];
    for (let i = 0; i <= 12; i++) p.push([cos((i / 12) * Math.PI) * 0.09, 0.22 + sin((i / 12) * Math.PI) * 0.13, 0]);
    k.tube(p, 0.008, 8);
    brass(k).at([0, 0.16, 0.066], O, () => k.box(0.04, 0.028, 0.008, 0.003));
  },
  suitcase(k) {
    dyed(k)
      .mat('smooth', WHITE, 1.1)
      .at([0, 0.33, 0], O, () => pillow(k, 0.44, 0.6, 0.25, 0.18, 0.2, 28, 14));
    steel(k);
    for (let i = 0; i < 5; i++) k.at([-0.14 + i * 0.07, 0.33, 0.125], O, () => k.box(0.008, 0.52, 0.006, 0.002));
    for (const s of [1, -1]) k.at([s * 0.08, 0.72, -0.09], O, () => k.cyl(0.006, -0.12, 0.16, 8));
    black(k).at([0, 0.885, -0.09], O, () => k.box(0.2, 0.025, 0.03, 0.008));
    for (const s of [1, -1])
      for (const t of [1, -1])
        k.at([s * 0.17, 0.02, t * 0.08], [0, 0, Math.PI / 2], () => k.cyl(0.02, -0.012, 0.012, 14, 0.003));
  },
  hanger(k) {
    // Coat hanger with a garment.
    steel(k).tube(
      [
        [0, 0.0, 0],
        [0, 0.05, 0],
        [0.02, 0.07, 0],
        [0.03, 0.05, 0],
      ],
      0.0025,
      6,
    );
    dyed(k).mat('linen', CLOTH);
    k.at([0, -0.42, 0], O, () => pillow(k, 0.42, 0.84, 0.06, 0.3, 0.16, 24, 12));
    for (const s of [1, -1])
      k.at([s * 0.215, -0.32, 0], [0, 0, s * 0.1], () => pillow(k, 0.1, 0.6, 0.05, 0.5, 0.2, 14, 10));
  },
  hat(k) {
    dyed(k)
      .mat('linen', CLOTH)
      .lathe(
        [
          [0.19, 0.012],
          [0.1, 0],
          [0.095, 0.08],
          [0.075, 0.115],
          [0, 0.105],
          [0, 0.115],
          [0.08, 0.122],
          [0.102, 0.085],
          [0.107, 0.012],
          [0.19, 0.02],
          [0.19, 0.012],
        ],
        30,
        { crease: 1 },
      );
    black(k).at([0, 0.03, 0], O, () => k.torus(0.104, 0.008, 30, 6, 1));
  },
  // ------------------------------------------------------------------ gym and games
  dumbbell(k) {
    steel(k).at(O, [0, 0, Math.PI / 2], () => k.cyl(0.014, -0.08, 0.08, 14));
    black(k);
    for (const s of [1, -1]) k.at([s * 0.1, 0, 0], [0, 0, Math.PI / 2], () => k.cyl(0.055, -0.04, 0.04, 6, 0.008));
  },
  kettlebell(k) {
    dyed(k)
      .mat('smooth', DARK, 1.6)
      .at([0, 0.1, 0], O, () => k.sphere(0.1, 22, 0.92));
    k.tube(
      [
        [0.06, 0.15, 0],
        [0.065, 0.22, 0],
        [0, 0.25, 0],
        [-0.065, 0.22, 0],
        [-0.06, 0.15, 0],
      ],
      0.015,
      10,
    );
  },
  plate20(k) {
    dyed(k)
      .mat('smooth', DARK, 1.6)
      .at(O, [0, 0, Math.PI / 2], () =>
        k.lathe(
          [
            [0.028, -0.02],
            [0.08, -0.02],
            [0.085, -0.012],
            [0.17, -0.012],
            [0.18, -0.024],
            [0.225, -0.024],
            [0.225, 0.024],
            [0.18, 0.024],
            [0.17, 0.012],
            [0.085, 0.012],
            [0.08, 0.02],
            [0.028, 0.02],
            [0.028, -0.02],
          ],
          40,
        ),
      );
  },
  bike(k) {
    // Spinning bike.
    dyed(k).mat('smooth', DARK, 0.9);
    k.tube(
      [
        [0, 0.28, 0.42],
        [0, 0.5, 0.05],
        [0, 0.5, -0.35],
      ],
      0.035,
      10,
    );
    k.tube(
      [
        [0, 0.05, 0.5],
        [0, 0.55, 0.3],
        [0, 1.0, 0.38],
      ],
      [0.035, 0.032, 0.022],
      10,
    );
    k.tube(
      [
        [0, 0.05, -0.45],
        [0, 0.5, -0.3],
        [0, 0.9, -0.36],
      ],
      [0.035, 0.032, 0.02],
      10,
    );
    for (const z of [0.5, -0.45]) k.at([0, 0.035, z], O, () => k.box(0.5, 0.05, 0.06, 0.012));
    steel(k).at([0, 0.35, 0.42], [0, 0, Math.PI / 2], () => k.cyl(0.24, -0.02, 0.02, 40, 0.01));
    black(k).at([0, 0.93, -0.38], O, () => pillow(k, 0.15, 0.07, 0.27, 0.9, 0.6, 16, 8));
    for (const s of [1, -1])
      k.tube(
        [
          [0, 1.0, 0.38],
          [s * 0.2, 1.02, 0.4],
          [s * 0.22, 1.05, 0.56],
        ],
        0.014,
        8,
      );
    k.at([0, 1.17, 0.5], [-0.3, 0, 0], () => k.box(0.36, 0.23, 0.025, 0.008));
    k.node(GLOW)
      .mat('scr2', [2, 2, 2])
      .at([0, 1.172, 0.4855], [0.3, Math.PI, 0], () => quad(k, 0.33, 0.2));
    steel(k);
    for (const s of [1, -1]) {
      k.tube(
        [
          [s * 0.05, 0.36, 0.0],
          [s * 0.09, 0.36 + s * 0.12, 0.08],
        ],
        0.012,
        8,
      );
      black(k).at([s * 0.14, 0.36 + s * 0.12, 0.08], O, () => k.box(0.09, 0.02, 0.09, 0.005));
      steel(k);
    }
  },
  bag(k) {
    // Boxing bag on a chain.
    dyed(k)
      .mat('hide', CLOTH, 0.8)
      .lathe(
        [
          [0, -0.6],
          [0.15, -0.6],
          [0.175, -0.56],
          [0.175, 0.5],
          [0.15, 0.54],
          [0, 0.54],
        ],
        28,
      );
    steel(k);
    ring(4, (a) =>
      k.tube(
        [
          [cos(a) * 0.15, 0.53, sin(a) * 0.15],
          [0, 0.75, 0],
        ],
        0.005,
        6,
      ),
    );
    black(k).at([0, 0.2, 0], O, () => k.cyl(0.1765, 0, 0.05, 28));
  },
  mat2(k) {
    // Rolled yoga mat.
    dyed(k)
      .mat('foam', CLOTH)
      .at([0, 0.06, 0], [0, 0, Math.PI / 2], () =>
        k.lathe(
          [
            [0.02, -0.3],
            [0.06, -0.3],
            [0.06, 0.3],
            [0.02, 0.3],
            [0.02, -0.3],
          ],
          22,
        ),
      );
  },
  pool8(k) {
    // Billiard ball with its white spot.
    dyed(k).mat('smooth', WHITE, 0.3).sphere(0.0285, 20);
    own(k)
      .mat('smooth', WHITE, 0.3)
      .at([0, 0.0263, 0.004], O, () => k.sphere(0.0118, 12, 0.24));
  },
  cue(k) {
    dyed(k)
      .mat('oakveneer')
      .at(O, O, () =>
        k.lathe(
          [
            [0, -0.72],
            [0.014, -0.72],
            [0.0145, -0.7],
            [0.012, -0.1],
            [0.0065, 0.7],
            [0, 0.7],
          ],
          12,
        ),
      );
    black(k).cyl(0.0148, -0.7, -0.35, 12);
    own(k).mat('smooth', WHITE).cyl(0.0068, 0.69, 0.715, 10);
  },
  dartboard(k) {
    const at = (r0: number, r1: number, y: number, seg: number, c: (i: number) => P3): void => {
      for (let i = 0; i < seg; i++) {
        own(k).mat('smooth', c(i), 1.8);
        k.lathe(
          [
            [r1, y],
            [r0, y],
          ],
          3,
          { arc: [(i / seg) * TAU, ((i + 1) / seg) * TAU] },
        );
      }
    };
    k.at(O, [Math.PI / 2, 0, 0], () => {
      black(k).cyl(0.225, -0.02, 0.018, 40, 0.004);
      const bw = (i: number): P3 => (i % 2 ? [0.12, 0.12, 0.12] : [1.45, 1.3, 1.0]),
        rg = (i: number): P3 => (i % 2 ? [0.1, 0.7, 0.2] : [1.4, 0.12, 0.1]);
      at(0.016, 0.1, 0.0195, 20, bw);
      at(0.1, 0.11, 0.0195, 20, rg);
      at(0.11, 0.16, 0.0195, 20, bw);
      at(0.16, 0.17, 0.0195, 20, rg);
      own(k).mat('smooth', [1.4, 0.12, 0.1]).cyl(0.016, 0.01, 0.0205, 16);
    });
  },
  drone(k) {
    dyed(k)
      .mat('smooth', WHITE, 0.9)
      .at([0, 0.06, 0], O, () => pillow(k, 0.12, 0.06, 0.2, 0.5, 0.6));
    for (const s of [1, -1])
      for (const t of [1, -1]) {
        dyed(k)
          .mat('smooth', WHITE)
          .tube(
            [
              [s * 0.04, 0.065, t * 0.06],
              [s * 0.17, 0.075, t * 0.16],
            ],
            [0.012, 0.008],
            8,
          );
        black(k).at([s * 0.17, 0.085, t * 0.16], [0, s * t, 0], () => k.box(0.2, 0.003, 0.016, 0.001));
        k.at([s * 0.17, 0.05, t * 0.16], O, () => k.cyl(0.008, -0.05, 0.03, 8));
      }
    black(k).at([0, 0.04, 0.1], O, () => k.sphere(0.02, 12));
  },
  telescope(k) {
    // On a tripod, aimed at the sea (+z).
    dyed(k).mat('walnut');
    ring(3, (a) =>
      k.tube(
        [
          [cos(a) * 0.04, 1.02, sin(a) * 0.04],
          [cos(a) * 0.42, 0, sin(a) * 0.42],
        ],
        [0.02, 0.014],
        8,
      ),
    );
    brass(k).at([0, 1.05, 0], O, () => k.cyl(0.06, -0.03, 0.05, 20, 0.004));
    k.at([0, 1.2, 0.05], [-0.18, 0, 0], () =>
      k.at(O, [Math.PI / 2, 0, 0], () => {
        own(k).mat('smooth', WHITE, 0.6).cyl(0.052, -0.34, 0.42, 28);
        brass(k).pipe(0.05, 0.062, 0.4, 0.5, 28);
        k.cyl(0.034, -0.45, -0.34, 20, 0.004);
        k.cyl(0.02, -0.55, -0.45, 16, 0.004);
        for (const y of [-0.05, 0.1]) k.pipe(0.05, 0.057, y, y + 0.02, 24);
        own(k).mat('smooth', [0.02, 0.03, 0.05], 0.1).cyl(0.05, 0.4, 0.45, 24);
      }),
    );
    k.at([0, 1.1, 0], O, () => k.cyl(0.02, 0, 0.09, 14));
  },
  // ------------------------------------------------------------------ art
  knot(k) {
    const p: P3[] = [];
    for (let i = 0; i < 90; i++) {
      const t = (i / 90) * TAU,
        r = 0.17 + 0.075 * cos(3 * t);
      p.push([r * cos(2 * t), 0.36 + r * sin(2 * t), 0.075 * sin(3 * t)]);
    }
    dyed(k).mat('satin', GOLD, 0.5).tube(p, 0.034, 14, { closed: true });
    own(k)
      .mat('nero')
      .at([0, 0.04, 0], O, () => k.box(0.2, 0.08, 0.2, 0.004));
    steel(k).cyl(0.01, 0.07, 0.14, 10);
  },
  waves(k) {
    // Standing ribs that form a wave.
    dyed(k).mat('satin', GOLD, 0.6);
    for (let i = 0; i < 15; i++) {
      const x = -0.28 + i * 0.04,
        h = 0.26 + 0.12 * sin(i * 0.75),
        z = 0.05 * sin(i * 0.5);
      k.at([x, 0.03 + h / 2, z], O, () => k.box(0.012, h, 0.1 + 0.03 * cos(i), 0.003));
    }
    own(k)
      .mat('calacatta')
      .at([0, 0.015, 0], O, () => k.box(0.66, 0.03, 0.2, 0.003));
  },
  pebbles(k) {
    // Balanced stones.
    own(k);
    let y = 0;
    [0.17, 0.14, 0.115, 0.085, 0.06].forEach((r, i) => {
      const h = r * (0.62 + (i % 2) * 0.1);
      k.mat(i % 2 ? 'nero' : 'travertine').at(
        [(i % 2 ? 1 : -1) * 0.012 * i, y + h / 2, 0.01 * i],
        [0, i, 0.03 * i],
        () => pillow(k, r * 2, h, r * 1.7, 0.9, 0.8, 22, 12),
      );
      y += h * 0.96;
    });
  },
  orbit(k) {
    // Interlocked rings on a slim column.
    dyed(k).mat('satin', GOLD, 0.5);
    k.at([0, 1.25, 0], [0.4, 0.2, 0], () => k.torus(0.34, 0.028, 56, 12, 1));
    k.at([0.08, 1.3, 0], [1.3, 0.5, 0.4], () => k.torus(0.25, 0.024, 48, 12, 1));
    k.at([-0.03, 1.2, 0], [0.2, 1.2, 1.2], () => k.torus(0.17, 0.02, 40, 12, 1));
    own(k)
      .mat('calacatta')
      .at([0, 0.42, 0], O, () => k.box(0.3, 0.84, 0.3, 0.006));
    steel(k).cyl(0.012, 0.84, 0.95, 10);
  },
  // ------------------------------------------------------------------ outdoors
  float(k) {
    // Swimming ring.
    dyed(k)
      .mat('smooth', [1.7, 0.7, 0.95], 0.8)
      .at([0, 0.12, 0], O, () => k.torus(0.36, 0.13, 40, 16, 1));
    own(k).mat('smooth', WHITE, 0.8);
    ring(6, (a) =>
      k.at([cos(a) * 0.36, 0.12, sin(a) * 0.36], [0, -a, 0], () =>
        k.at(O, [Math.PI / 2, 0, 0], () => k.pipe(0.12, 0.1325, -0.05, 0.05, 18, 0.002)),
      ),
    );
  },
  flamingo(k) {
    // Inflatable flamingo.
    dyed(k).mat('smooth', [1.75, 0.55, 0.75], 0.7);
    k.at([0, 0.14, 0], O, () => k.torus(0.42, 0.15, 40, 14, 1));
    k.tube(
      [
        [0, 0.2, 0.44],
        [0, 0.48, 0.58],
        [0, 0.74, 0.52],
        [0, 0.88, 0.36],
        [0, 0.84, 0.22],
      ],
      [0.12, 0.09, 0.075, 0.09, 0.095],
      14,
    );
    black(k).tube(
      [
        [0, 0.8, 0.17],
        [0, 0.68, 0.1],
      ],
      [0.06, 0.012],
      10,
    );
    dyed(k).mat('smooth', [1.75, 0.55, 0.75], 0.7);
    for (const s of [1, -1])
      k.at([s * 0.4, 0.3, -0.1], [0.4, 0, s * 0.5], () => pillow(k, 0.12, 0.3, 0.42, 0.9, 0.8, 16, 10));
  },
  beachball(k) {
    const c: P3[] = [
      [1.6, 1.58, 1.5],
      [1.5, 0.15, 0.1],
      [1.6, 1.58, 1.5],
      [0.1, 0.45, 1.2],
      [1.6, 1.58, 1.5],
      [1.7, 1.2, 0.1],
    ];
    c.forEach((q, i) => {
      own(k).mat('smooth', q, 0.8);
      const pr: P2[] = [];
      for (let j = 0; j <= 12; j++)
        pr.push([Math.max(0.0001, 0.17 * sin((j / 12) * Math.PI)), -0.17 * cos((j / 12) * Math.PI)]);
      k.lathe(pr, 5, { crease: 2, arc: [(i / 6) * TAU, ((i + 1) / 6) * TAU] });
    });
  },
  grill(k) {
    own(k)
      .mat('satin', DARK, 0.8)
      .at([0, 0.92, 0], O, () => pillow(k, 0.74, 0.36, 0.52, 0.25, 0.5, 28, 12));
    steel(k).at([0, 0.74, 0], O, () => k.box(1.36, 0.04, 0.54, 0.008));
    k.at([0, 0.93, 0.28], [0, 0, Math.PI / 2], () => k.cyl(0.013, -0.26, 0.26, 12));
    own(k)
      .mat('satin', [0.5, 0.52, 0.55], 0.9)
      .at([0, 0.38, 0], O, () => k.box(0.74, 0.66, 0.48, 0.008));
    for (let i = 0; i < 4; i++)
      black(k).at([-0.24 + i * 0.16, 0.7, 0.262], [Math.PI / 2, 0, 0], () => k.cyl(0.024, 0, 0.03, 16, 0.004));
    for (const s of [1, -1])
      for (const t of [1, -1])
        k.at([s * 0.32, 0.025, t * 0.18], [0, 0, Math.PI / 2], () => k.cyl(0.03, -0.012, 0.012, 14, 0.003));
  },
  heater(k) {
    // Gas patio heater.
    steel(k).lathe(
      [
        [0, 0],
        [0.24, 0],
        [0.24, 0.02],
        [0.17, 0.05],
        [0.17, 0.72],
        [0.14, 0.78],
        [0.03, 0.8],
        [0.03, 1.75],
        [0.1, 1.8],
        [0.1, 1.86],
        [0, 1.86],
      ],
      32,
    );
    k.lathe(
      [
        [0, 2.28],
        [0.4, 2.14],
        [0.4, 2.125],
        [0, 2.24],
      ],
      36,
    );
    k.node(GLOW)
      .mat('smooth', [2, 0.75, 0.25])
      .at([0, 1.86, 0], O, () => k.cyl(0.085, 0, 0.26, 24));
    steel(k).cyl(0.012, 1.86, 2.25, 8);
  },
  parasol(k) {
    // Canopy only; the pole is a part of its own.
    dyed(k).mat('linen', CLOTH);
    const n = 8;
    for (const s of [1, -1])
      k.lathe(
        s > 0
          ? [
              [1.5, 0],
              [0.85, 0.24],
              [0.05, 0.42],
              [0, 0.43],
            ]
          : [
              [0, 0.41],
              [0.05, 0.4],
              [0.85, 0.22],
              [1.5, -0.012],
              [1.5, 0],
            ],
        n,
        { crease: 0.05 },
      );
    own(k).mat('teak');
    ring(n, (a) =>
      k.tube(
        [
          [0.03, 0.39, 0],
          [1.46 * cos(a), -0.01, 1.46 * sin(a)],
        ],
        0.008,
        6,
      ),
    );
  },
  surfboard(k) {
    const s: P2[] = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      s.push([0.27 * Math.sign(sin(a)) * Math.abs(sin(a)) ** 0.8, 0.98 * cos(a)]);
    }
    dyed(k).mat('smooth', WHITE, 0.4).extrude(s, -0.03, 0.03, 0.016);
    own(k)
      .mat('smooth', [1.4, 0.4, 0.15], 0.5)
      .at([0, 0, 0.0305], O, () => k.box(0.03, 1.8, 0.002));
    black(k).at([0, -0.78, -0.09], O, () => k.box(0.008, 0.12, 0.12, 0.003));
  },
  hvac(k) {
    // Roof fan unit.
    own(k)
      .mat('satin', [0.9, 0.91, 0.92], 1.5)
      .at([0, 0.5, 0], O, () => k.box(1.5, 1.0, 1.1, 0.02));
    for (let i = 0; i < 9; i++) k.at([0, 0.16 + i * 0.085, 0.555], [0.5, 0, 0], () => k.box(1.36, 0.06, 0.006, 0.001));
    for (const s of [1, -1])
      k.at([s * 0.36, 1.0, 0], O, () => {
        black(k).cyl(0.3, 0, 0.02, 32);
        steel(k).pipe(0.3, 0.32, 0, 0.09, 32);
        for (let r = 1; r < 5; r++) k.at([0, 0.085, 0], O, () => k.torus(r * 0.065, 0.003, 28, 4, 1));
        ring(5, (a) => k.at([cos(a) * 0.15, 0.04, sin(a) * 0.15], [0.5, -a, 0], () => k.box(0.24, 0.004, 0.11, 0.001)));
      });
  },
  dish(k) {
    own(k)
      .mat('smooth', WHITE, 1.3)
      .at([0, 0.9, 0.1], [-0.7, 0, 0], () =>
        k.at(O, [Math.PI / 2, 0, 0], () =>
          k.lathe(
            [
              [0, 0],
              [0.25, 0.04],
              [0.45, 0.14],
              [0.45, 0.13],
              [0.25, 0.02],
              [0, -0.02],
            ],
            32,
          ),
        ),
      );
    steel(k).tube(
      [
        [0, 0, 0],
        [0, 0.6, 0],
        [0, 0.88, 0.06],
      ],
      0.03,
      10,
    );
    k.cyl(0.2, 0, 0.02, 20, 0.003);
    k.at([0, 1.2, 0.44], O, () => k.sphere(0.04, 12));
  },
  bucket(k) {
    dyed(k).mat('smooth', WHITE, 1.4);
    vessel(
      k,
      [
        [0, 0],
        [0.12, 0],
        [0.125, 0.01],
        [0.145, 0.3],
        [0.15, 0.31],
      ],
      0.004,
      28,
    );
    own(k)
      .mat('smooth', [0.8, 1.4, 1.5], 0.6)
      .lathe(
        [
          [0.14, 0.27],
          [0, 0.27],
        ],
        24,
      );
  },
  ladder(k) {
    own(k).mat('satin', [1.0, 1.02, 1.05], 1.2);
    for (const t of [1, -1]) {
      for (const s of [1, -1])
        k.tube(
          [
            [s * 0.22, 0, t * 0.48],
            [s * 0.17, 1.8, t * 0.04],
          ],
          0.018,
          8,
        );
      for (let i = 1; i < 6; i++) {
        const y = i * 0.3,
          z = 0.48 - (0.44 * y) / 1.8;
        k.at([0, y, t * z], O, () => k.box(0.42 - i * 0.012, 0.022, t > 0 ? 0.08 : 0.02, 0.003));
      }
    }
    k.at([0, 1.81, 0], O, () => k.box(0.42, 0.03, 0.18, 0.004));
  },
  conetraffic(k) {
    own(k)
      .mat('smooth', [1.6, 0.4, 0.06], 1.3)
      .lathe(
        [
          [0.14, 0.03],
          [0.025, 0.52],
          [0, 0.52],
        ],
        24,
      );
    k.at([0, 0.015, 0], O, () => k.box(0.36, 0.03, 0.36, 0.008));
    k.mat('smooth', WHITE, 1.1).lathe(
      [
        [0.1, 0.21],
        [0.078, 0.305],
      ],
      24,
    );
  },
  // ------------------------------------------------------------------ plants
  kentia(k) {
    // Palm with arching feathered fronds.
    seed = 77;
    own(k).mat('beam', [0.5, 0.62, 0.32]);
    for (let f = 0; f < 11; f++) {
      const a = f * 2.4 + rr(-0.2, 0.2),
        up = rr(1.9, 2.9) * (f < 7 ? 1 : 0.6),
        out = rr(0.5, 0.95),
        spine = arc([cos(a) * 0.05, 0, sin(a) * 0.05], a, out, up, up * rr(0.3, 0.46), 12);
      own(k)
        .mat('beam', [0.5, 0.7, 0.32])
        .tube(spine, [0.012, 0.011, 0.01, 0.009, 0.008, 0.007, 0.006, 0.005, 0.004, 0.004, 0.003, 0.002], 5);
      green(k, f);
      for (let i = 4; i < 12; i++)
        for (const s of [1, -1])
          for (const h of [0, 0.5]) {
            const p = spine[i]!,
              o = spine[Math.max(0, i - 1)]!,
              q: P3 = [p[0] + (o[0] - p[0]) * h, p[1] + (o[1] - p[1]) * h, p[2] + (o[2] - p[2]) * h],
              L = 0.42 * Math.sin(((i - h - 2.5) / 10.5) * Math.PI) + 0.1,
              d = a + s * (1.15 - i * 0.045);
            blade(
              k,
              arc(q, d, L, L * 0.18, L * 0.5, 5),
              (t) => 0.02 * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) ** 0.7,
              0.3,
            );
          }
    }
  },
  strelitzia(k) {
    // Bird of paradise: big paddles on long stalks.
    seed = 31;
    for (let f = 0; f < 12; f++) {
      const a = f * 2.4,
        up = rr(0.8, 1.7),
        out = rr(0.18, 0.5),
        stem = arc([cos(a) * 0.05, 0, sin(a) * 0.05], a, out, up, up * 0.12, 7),
        e = stem[6]!;
      own(k).mat('beam', [0.5, 0.75, 0.32]).tube(stem, [0.014, 0.013, 0.012, 0.011, 0.01, 0.009, 0.008], 6);
      const L = rr(0.5, 0.74);
      green(k, f);
      blade(
        k,
        arc(e, a, L * 0.62, L * 0.82, L * 0.5, 9),
        (t) => 0.15 * Math.sin(Math.min(1, t * 0.94 + 0.06) * Math.PI) ** 0.62,
        0.22,
        0.35,
      );
    }
    for (let i = 0; i < 2; i++) {
      const a = 1.2 + i * 2.6,
        s = arc([0, 0, 0], a, 0.35, 1.35, 0.16, 6),
        e = s[5]!;
      own(k).mat('beam', [0.5, 0.75, 0.32]).tube(s, 0.009, 6);
      for (let j = 0; j < 5; j++) {
        own(k).mat('smooth', j % 2 ? [0.15, 0.2, 1.3] : [1.9, 0.75, 0.08]);
        blade(k, arc(e, a + (j - 2) * 0.16, 0.12, 0.14 + 0.03 * j, 0.02, 4), (t) => 0.016 * (1 - t) + 0.001, 0.3);
      }
    }
  },
  monstera(k) {
    seed = 9;
    for (let f = 0; f < 14; f++) {
      const a = f * 2.4,
        up = rr(0.35, 0.95),
        out = rr(0.25, 0.55),
        stem = arc([0, 0, 0], a, out, up, up * 0.15, 6),
        e = stem[5]!;
      own(k).mat('beam', [0.42, 0.66, 0.28]).tube(stem, 0.007, 5);
      green(k, f + 1);
      // Split leaf: a middle blade with separate fingers.
      const L = rr(0.3, 0.44),
        rib = arc(e, a, L, L * 0.2, L * 0.55, 8);
      blade(k, rib, (t) => 0.055 * Math.sin(Math.min(1, t + 0.1) * Math.PI) ** 0.5, 0.15);
      for (let i = 1; i < 7; i++)
        for (const s of [1, -1]) {
          const W = L * 0.52 * Math.sin(((i + 0.4) / 7.4) * Math.PI) ** 0.6;
          blade(
            k,
            arc(rib[i]!, a + s * (1.35 - i * 0.1), W, W * 0.1, W * 0.35, 4),
            (t) => 0.028 * (1 - t * t * 0.75),
            0.1,
          );
        }
    }
  },
  snakeplant(k) {
    seed = 3;
    for (let f = 0; f < 13; f++) {
      const a = f * 2.4,
        r = Math.sqrt(f / 13) * 0.1,
        h = rr(0.4, 0.86);
      green(k, f + (f % 3));
      blade(
        k,
        arc([cos(a) * r, 0, sin(a) * r], a, 0.06 + r * 0.7, h, 0.02, 7),
        (t) => 0.034 * (1 - t ** 4) + 0.001,
        0.35,
        0.4,
        [-sin(a + f), 0, cos(a + f)],
      );
    }
  },
  orchid(k) {
    seed = 21;
    for (let f = 0; f < 5; f++) {
      green(k, f);
      blade(
        k,
        arc([0, 0, 0], f * 1.3, 0.16, 0.08, 0.1, 6),
        (t) => 0.03 * Math.sin(Math.min(1, t + 0.15) * Math.PI) ** 0.6,
        0.3,
      );
    }
    for (const a of [0.4, 2.8]) {
      const s = arc([0, 0, 0], a, 0.24, 0.62, 0.2, 9);
      own(k).mat('beam', [0.45, 0.6, 0.3]).tube(s, 0.004, 5);
      dyed(k).mat('smooth', WHITE, 1.5);
      for (let i = 4; i < 9; i++) {
        const p = s[i]!;
        for (let j = 0; j < 5; j++) {
          const b = (j / 5) * TAU + i;
          blade(
            k,
            arc([p[0], p[1] - 0.012, p[2]], b, 0.034, 0.012, 0.006, 4),
            (t) => 0.015 * Math.sin(Math.min(1, t + 0.14) * Math.PI) ** 0.6,
            0.2,
          );
        }
        own(k)
          .mat('smooth', [1.7, 0.5, 0.8])
          .at([p[0], p[1] - 0.006, p[2]], O, () => k.sphere(0.007, 8));
        dyed(k).mat('smooth', WHITE, 1.5);
      }
    }
  },
  bouquet(k) {
    // Loose cut flowers for a vase; stems reach 0.2 m down.
    seed = 13;
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        s = arc([0, -0.2, 0], a, rr(0.04, 0.17), rr(0.42, 0.62), 0.04, 6),
        e = s[5]!;
      own(k).mat('beam', [0.42, 0.62, 0.28]).tube(s, 0.0035, 5);
      dyed(k).mat('smooth', i % 3 ? [1.7, 1.2, 1.15] : [1.75, 1.65, 1.5], 1.6);
      for (let r = 0; r < 3; r++)
        for (let j = 0; j < 6; j++)
          blade(
            k,
            arc(e, (j / 6) * TAU + r, 0.032 - r * 0.008, 0.018 + r * 0.012, 0.004, 4),
            (t) => 0.014 * Math.sin(Math.min(1, t + 0.2) * Math.PI) ** 0.5,
            0.4,
          );
      green(k, i);
      blade(k, arc(s[3]!, a + 1, 0.1, 0.05, 0.04, 5), (t) => 0.018 * Math.sin(Math.min(1, t + 0.1) * Math.PI), 0.3);
    }
  },
  pampas(k) {
    seed = 19;
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4,
        s = arc([0, 0, 0], a, rr(0.08, 0.34), rr(0.7, 1.05), 0.1, 8);
      own(k).mat('straw', [1.2, 1.1, 0.9]).tube(s, 0.0035, 5);
      dyed(k).mat('straw', [1.7, 1.55, 1.3]);
      for (let j = 0; j < 9; j++) {
        const p = s[4 + Math.floor(j / 3)]!,
          q = s[5 + Math.floor(j / 3)] ?? s[7]!,
          t = (j % 3) / 3;
        blade(
          k,
          arc(
            [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t],
            j * 2.2,
            0.05,
            0.12,
            0.03,
            4,
          ),
          (u) => 0.012 * (1 - u) + 0.001,
          0.4,
        );
      }
    }
  },
  olive(k) {
    // Small tree with a gnarled stem and a cloud of narrow leaves.
    seed = 41;
    const trunk: P3[] = [
      [0, 0, 0],
      [0.05, 0.35, 0.02],
      [-0.03, 0.75, 0.05],
      [0.04, 1.15, 0],
    ];
    own(k).mat('beam', [0.62, 0.55, 0.46]).tube(trunk, [0.06, 0.045, 0.04, 0.03], 9);
    for (let b = 0; b < 11; b++) {
      const a = b * 2.4,
        o = trunk[b % 3 === 0 ? 2 : 3]!,
        s = arc(o, a, rr(0.3, 0.62), rr(0.35, 0.95), 0.12, 7);
      own(k).mat('beam', [0.6, 0.54, 0.46]).tube(s, [0.02, 0.016, 0.012, 0.009, 0.007, 0.005, 0.003], 5);
      for (let i = 2; i < 7; i++)
        for (let j = 0; j < 11; j++) {
          const p = s[i]!;
          green(k, j + b);
          blade(
            k,
            arc(
              [p[0] + rr(-0.09, 0.09), p[1] + rr(-0.07, 0.09), p[2] + rr(-0.09, 0.09)],
              rnd() * TAU,
              0.075,
              rr(-0.02, 0.06),
              0.01,
              3,
            ),
            (t) => (t > 0.2 && t < 0.8 ? 0.022 : 0.001),
            0.3,
          );
        }
    }
  },
  tuft(k) {
    // Ornamental grass.
    seed = 51;
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4,
        r = rnd() * 0.05;
      green(k, i);
      blade(
        k,
        arc([cos(a) * r, 0, sin(a) * r], a, rr(0.1, 0.34), rr(0.3, 0.6), rr(0.12, 0.34), 5),
        (t) => 0.007 * (1 - t) + 0.0008,
        0.3,
      );
    }
  },
  mosspad(k) {
    // Cushion of moss and small ferns for the green wall, facing +z.
    seed = 61;
    own(k);
    for (let i = 0; i < 9; i++) {
      leafy(k, GREENS[i % 4]!);
      k.at([rr(-0.2, 0.2), rr(-0.2, 0.2), 0.0], [0, 0, i], () =>
        pillow(k, rr(0.2, 0.34), rr(0.2, 0.34), 0.12, 0.9, 0.8, 12, 6),
      );
    }
    for (let i = 0; i < 15; i++) {
      const x = rr(-0.23, 0.23),
        y = rr(-0.23, 0.23),
        a = rnd() * TAU,
        L = rr(0.09, 0.2);
      green(k, i);
      const p: P3[] = [];
      for (let j = 0; j < 5; j++) {
        const t = j / 4;
        p.push([
          x + cos(a) * L * t * 0.8,
          y + sin(a) * L * t * 0.5 - L * t * t * 0.6,
          0.03 + L * 0.62 * Math.sin(t * 2.2),
        ]);
      }
      blade(k, p, (t) => 0.022 * Math.sin(Math.min(1, t + 0.1) * Math.PI) ** 0.7, 0.3, 0.4, [-sin(a), cos(a), 0]);
    }
  },
  // ------------------------------------------------------------------ piano
  pianobody(k) {
    // Concert grand seen from above: keyboard side towards +z.
    const s: P2[] = [
      [-0.74, 0.6],
      [-0.74, -0.9],
      [-0.7, -1.02],
      [-0.55, -1.1],
      [-0.36, -1.06],
      [-0.2, -0.9],
      [-0.06, -0.6],
      [0.16, -0.32],
      [0.44, -0.16],
      [0.64, 0.0],
      [0.74, 0.2],
      [0.74, 0.6],
    ];
    dyed(k)
      .mat('smooth', [0.05, 0.05, 0.055], 0.22)
      .at(O, [-Math.PI / 2, 0, 0], () =>
        k.extrude(
          s.map(([x, z]) => [x, -z]),
          -0.15,
          0.15,
          0.012,
        ),
      );
    own(k)
      .mat('satin', GOLD, 0.8)
      .at([0, 0.152, 0.02], [-Math.PI / 2, 0, 0], () =>
        k.extrude(
          s.map(([x, z]) => [x * 0.88, -(z * 0.88 - 0.1)]),
          -0.004,
          0.002,
          0,
        ),
      );
    steel(k);
    for (let i = 0; i < 26; i++) {
      const x = -0.6 + i * 0.046,
        z = -0.92 + Math.max(0, i - 8) * 0.05;
      k.tube(
        [
          [x, 0.158, 0.35],
          [x * 0.97, 0.158, Math.min(0.2, z)],
        ],
        0.0014,
        4,
        { caps: false },
      );
    }
  },
  pianolid(k) {
    const s: P2[] = [
      [-0.74, 0.42],
      [-0.74, -0.9],
      [-0.7, -1.02],
      [-0.55, -1.1],
      [-0.36, -1.06],
      [-0.2, -0.9],
      [-0.06, -0.6],
      [0.16, -0.32],
      [0.44, -0.16],
      [0.64, 0.0],
      [0.74, 0.2],
      [0.74, 0.42],
    ];
    dyed(k)
      .mat('smooth', [0.05, 0.05, 0.055], 0.2)
      .at(O, [-Math.PI / 2, 0, 0], () =>
        k.extrude(
          s.map(([x, z]) => [x, -z]),
          -0.012,
          0.012,
          0.005,
        ),
      );
  },
  pianokeys(k) {
    own(k)
      .mat('smooth', [0.05, 0.05, 0.055], 0.3)
      .at([0, -0.02, 0], O, () => k.box(1.44, 0.05, 0.3, 0.006));
    own(k).mat('smooth', WHITE, 0.5);
    for (let i = 0; i < 52; i++) k.at([-0.612 + i * 0.024, 0.015, 0.06], O, () => k.box(0.0225, 0.02, 0.15, 0.002));
    black(k);
    for (let i = 0; i < 51; i++)
      if (![2, 6].includes((i + 5) % 7))
        k.at([-0.6 + i * 0.024, 0.03, 0.03], O, () => k.box(0.012, 0.018, 0.09, 0.002));
  },
  // ------------------------------------------------------------------ small technical things
  sprinkler(k) {
    steel(k).cyl(0.03, 0, 0.004, 18, 0.001);
    k.cyl(0.007, -0.03, 0, 10);
    k.cyl(0.016, -0.034, -0.031, 14);
  },
  keyscard(k) {
    brass(k).at([0, 0.004, 0], O, () => k.torus(0.018, 0.002, 18, 5, 1));
    for (const a of [0.3, 1.0, 1.7])
      k.at([cos(a) * 0.045, 0.004, sin(a) * 0.045], [0, -a, 0], () => k.box(0.05, 0.003, 0.012, 0.001));
  },
  sunglasses(k) {
    black(k);
    for (const s of [1, -1]) {
      k.at([s * 0.034, 0.02, 0.04], [Math.PI / 2 - 0.15, 0, 0], () => k.cyl(0.026, -0.002, 0.002, 20, 0.001));
      k.tube(
        [
          [s * 0.062, 0.028, 0.04],
          [s * 0.064, 0.028, -0.06],
          [s * 0.06, 0.004, -0.09],
        ],
        0.003,
        6,
      );
    }
    k.tube(
      [
        [-0.012, 0.028, 0.042],
        [0.012, 0.028, 0.042],
      ],
      0.003,
      6,
    );
  },
};
/** Upright picture of a w x h plane facing +z, whole texture. */
function quad(k: K, w: number, h: number): void {
  k.raw(
    [-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0],
    [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
    [0, 0, 1, 0, 1, 1, 0, 1],
    [0, 1, 2, 0, 2, 3],
  );
}
