import { MeshKit, PAINT, SOFT, STEEL, type MeshData, type P2, type P3 } from '../render/meshkit';

const GOLD: P3 = [1, 0.62, 0.2],
  PALE: P3 = [1, 0.76, 0.42],
  SILVER: P3 = [0.74, 0.75, 0.78],
  DARK: P3 = [0.05, 0.045, 0.05];

/** Kit for weapons that point along +Y; `treasure` lays them down so that the point looks along -Z. */
class Forge extends MeshKit {
  gold(rough = 0.24): this {
    return this.solid(STEEL, GOLD, rough);
  }
  steel(rough = 0.16): this {
    return this.solid(STEEL, SILVER, rough);
  }
  gem(c: P3, x: number, y: number, z: number, r: number): this {
    this.solid(SOFT, c, 0.06);
    for (const s of [1, -1]) this.at([x, y, z * s], [0, 0, 0], () => this.sphere(r, 10, 1.25));
    return this;
  }
  /**
   * A blade lofted over stations `[y, half width, half thickness, sideways offset]`. `fuller` 0..1 is the
   * depth of the groove, and `edge` the colour of the ground edges.
   */
  blade(st: readonly (readonly [number, number, number, number])[], fuller: number, body: P3, edge: P3): this {
    // Cross-section of one side from the left edge to the right one.
    const sec: P2[] = fuller
        ? [
            [-1, 0],
            [-0.46, 0.92],
            [-0.32, 1],
            [-0.2, 1 - fuller],
            [0.2, 1 - fuller],
            [0.32, 1],
            [0.46, 0.92],
            [1, 0],
          ]
        : [
            [-1, 0],
            [-0.5, 0.62],
            [0, 1],
            [0.5, 0.62],
            [1, 0],
          ],
      n = sec.length;
    for (let j = 0; j + 1 < n; j++) {
      const rim = j === 0 || j === n - 2;
      this.solid(STEEL, rim ? edge : body, rim ? 0.09 : 0.2);
      for (const side of [1, -1]) {
        const pos: number[] = [],
          nrm: number[] = [],
          idx: number[] = [];
        st.forEach(([y, w, t, o], i) => {
          const [a, b] = [sec[j]!, sec[j + 1]!],
            dx = (b[0] - a[0]) * w,
            dz = (b[1] - a[1]) * t,
            l = Math.hypot(dx, dz) || 1,
            up = i ? st[i - 1]! : st[1]!,
            lean = ((up[1] - w) / Math.abs(up[0] - y || 1)) * 0.4;
          for (const q of [a, b]) {
            pos.push(o + q[0] * w, y, q[1] * t * side);
            nrm.push(-dz / l, i ? lean : 0, (dx / l) * side);
          }
          if (i) {
            const k = i * 2;
            idx.push(k - 2, k - 1, k + 1, k - 2, k + 1, k);
          }
        });
        this.raw(pos, nrm, null, idx);
      }
    }
    return this;
  }
  /** Grip wound with wire, from y0 down to y1. */
  grip(y0: number, y1: number, r: number, c: P3): this {
    this.solid(SOFT, c, 0.6).lathe(
      [
        [r * 0.9, y1],
        [r * 1.12, (y0 + y1) / 2],
        [r * 0.95, y0],
      ],
      12,
      { crease: 2 },
    );
    this.gold(0.3);
    const wire: P3[] = [],
      turns = 7;
    for (let i = 0; i <= turns * 8; i++) {
      const u = i / (turns * 8),
        a = u * turns * 6.283,
        q = r * (0.95 + 0.17 * Math.sin(u * Math.PI)) + 0.0008;
      wire.push([Math.cos(a) * q, y1 + (y0 - y1) * u, Math.sin(a) * q]);
    }
    return this.tube(wire, 0.0019, 5);
  }
  pommel(y: number, r: number, gem: P3): this {
    this.gold(0.2).lathe(
      [
        [0, y - r * 1.5],
        [r * 0.7, y - r * 1.3],
        [r, y - r * 0.6],
        [r * 0.55, y],
        [r * 0.75, y + r * 0.25],
        [0, y + r * 0.3],
      ],
      14,
    );
    return this.gem(gem, 0, y - r * 0.62, r * 0.8, r * 0.42);
  }
  /** Curved arms on both sides, swept towards the point by `rise`. */
  guard(y: number, w: number, rise: number, r: number): this {
    this.gold(0.22);
    for (const s of [1, -1]) {
      const path: P3[] = [],
        rad: number[] = [];
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        path.push([s * w * u, y + rise * u ** 2.2 - rise * 0.12 * Math.sin(u * 6.2), 0]);
        rad.push(r * (1.15 - 0.65 * u + 0.75 * Math.max(0, u - 0.86) * 4));
      }
      this.tube(path, rad, 8, { flat: 0.75 });
    }
    return this.at([0, y, 0], [0, 0, 0], () => this.box(r * 3.6, r * 3, r * 3, r * 0.6));
  }
}

const taper = (y0: number, y1: number, w: number, t: number, n = 9, tip = 0.2): [number, number, number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n,
      e = u > 1 - tip ? Math.sqrt(Math.max(0, (1 - u) / tip)) : 1;
    return [y0 + (y1 - y0) * u, Math.max(0.0008, w * (1 - 0.28 * u) * e), Math.max(0.0006, t * (1 - 0.35 * u) * e), 0];
  });

const DESIGNS: ((k: Forge) => void)[] = [
  // A knightly sword with a broad guard.
  (k) => {
    k.blade(taper(-0.2, 0.62, 0.034, 0.0075), 0.45, SILVER, [0.9, 0.9, 0.93]);
    k.gold(0.2).extrude(
      [
        [-0.03, -0.21],
        [0.03, -0.21],
        [0.034, -0.15],
        [0, -0.09],
        [-0.034, -0.15],
      ],
      -0.0105,
      0.0105,
      0.003,
    );
    k.guard(-0.215, 0.135, 0.035, 0.0115)
      .gem([0.02, 0.09, 0.6], 0, -0.215, 0.016, 0.011)
      .grip(-0.235, -0.4, 0.0145, [0.05, 0.02, 0.07])
      .pommel(-0.405, 0.027, [0.02, 0.09, 0.6]);
  },
  // A curved sabre, broad towards the point.
  (k) => {
    const st: [number, number, number, number][] = [];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      st.push([
        -0.22 + 0.84 * u,
        Math.max(
          0.001,
          (0.025 + 0.026 * Math.sin(Math.min(1, u * 1.15) * 2.2) ** 2) * (u > 0.8 ? ((1 - u) / 0.2) ** 0.7 : 1),
        ),
        Math.max(0.0006, 0.007 * (1 - 0.6 * u)),
        0.13 * u * u - 0.02 * u,
      ]);
    }
    k.blade(st, 0.3, PALE, SILVER)
      .guard(-0.235, 0.085, -0.045, 0.012)
      .gem([0.5, 0.01, 0.02], 0, -0.235, 0.017, 0.012)
      .grip(-0.255, -0.4, 0.015, [0.12, 0.015, 0.012]);
    k.gold(0.22).tube(
      [
        [0.085, -0.28, 0],
        [0.1, -0.34, 0],
        [0.075, -0.41, 0],
        [0.012, -0.43, 0],
      ],
      0.0062,
      8,
    );
    k.pommel(-0.405, 0.025, [0.5, 0.01, 0.02]);
  },
  // A winged spear.
  (k) => {
    k.blade(
      [
        [0.22, 0.012, 0.009, 0],
        [0.27, 0.03, 0.0095, 0],
        [0.32, 0.048, 0.0095, 0],
        [0.38, 0.047, 0.009, 0],
        [0.46, 0.034, 0.008, 0],
        [0.55, 0.016, 0.006, 0],
        [0.62, 0.0008, 0.0008, 0],
      ],
      0,
      SILVER,
      [0.92, 0.92, 0.95],
    );
    k.gold(0.2).lathe(
      [
        [0.0125, 0.02],
        [0.021, 0.05],
        [0.0145, 0.09],
        [0.0135, 0.16],
        [0.021, 0.2],
        [0.009, 0.245],
      ],
      14,
    );
    for (const s of [1, -1])
      k.tube(
        [
          [0, 0.1, 0],
          [s * 0.05, 0.115, 0],
          [s * 0.086, 0.16, 0],
          [s * 0.083, 0.23, 0],
          [s * 0.066, 0.285, 0],
        ],
        [0.011, 0.012, 0.0105, 0.007, 0.0008],
        8,
        { flat: 0.6 },
      );
    k.gem([0.02, 0.4, 0.14], 0, 0.115, 0.015, 0.011);
    k.solid(PAINT, [0.1, 0.012, 0.014], 0.35).cyl(0.0115, -1.02, 0.03, 12);
    k.gold(0.25);
    for (const y of [-0.12, -0.45, -0.78])
      k.at([0, y, 0], [0, 0, 0], () => k.pipe(0.01, 0.0155, -0.016, 0.016, 14, 0.003));
    k.at([0, -1.02, 0], [0, 0, 0], () =>
      k.lathe(
        [
          [0, -0.1],
          [0.012, -0.04],
          [0.0165, -0.01],
          [0.012, 0.01],
        ],
        12,
      ),
    );
  },
  // A slender estoc behind a ring guard.
  (k) => {
    k.blade(taper(-0.24, 0.62, 0.0185, 0.0105, 8, 0.12), 0, [0.62, 0.68, 0.8], [0.9, 0.93, 1]);
    k.gold(0.18).at([0, -0.235, 0], [0, 0, 0], () => k.torus(0.055, 0.0062, 26, 8));
    k.at([0, -0.205, 0], [0, 0, 0], () => k.torus(0.034, 0.0045, 22, 7));
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      k.tube(
        [
          [0, -0.25, 0],
          [Math.cos(a) * 0.055, -0.235, Math.sin(a) * 0.055],
          [Math.cos(a) * 0.034, -0.205, Math.sin(a) * 0.034],
          [Math.cos(a) * 0.012, -0.17, Math.sin(a) * 0.012],
        ],
        0.0042,
        6,
      );
    }
    k.guard(-0.25, 0.115, 0.05, 0.0082)
      .grip(-0.262, -0.41, 0.0125, [0.015, 0.03, 0.1])
      .pommel(-0.415, 0.022, [0.75, 0.75, 0.85]);
  },
  // A royal blade of gold with steel edges.
  (k) => {
    k.blade(
      [
        [-0.2, 0.04, 0.0095, 0],
        [-0.12, 0.052, 0.0098, 0],
        [0.02, 0.046, 0.0092, 0],
        [0.2, 0.043, 0.0086, 0],
        [0.36, 0.047, 0.0078, 0],
        [0.46, 0.05, 0.0072, 0],
        [0.55, 0.029, 0.0052, 0],
        [0.62, 0.0008, 0.0008, 0],
      ],
      0.5,
      GOLD,
      SILVER,
    );
    k.solid(PAINT, [0.012, 0.05, 0.3], 0.18);
    for (let i = 0; i < 7; i++)
      for (const s of [1, -1])
        k.at([0, -0.12 + i * 0.085, 0.0052 * s], [0, 0, Math.PI / 4], () => k.box(0.0105, 0.0105, 0.003, 0.001));
    k.guard(-0.22, 0.16, 0.075, 0.0135)
      .guard(-0.235, 0.1, -0.055, 0.0095)
      .gem([0.012, 0.08, 0.7], 0, -0.222, 0.02, 0.015)
      .grip(-0.25, -0.43, 0.0155, [0.02, 0.03, 0.12])
      .pommel(-0.435, 0.032, [0.012, 0.08, 0.7]);
  },
  // A flame-bladed sword of black iron that goes off where it strikes.
  (k) => {
    const st: [number, number, number, number][] = [];
    for (let i = 0; i <= 26; i++) {
      const u = i / 26,
        e = u > 0.86 ? Math.sqrt((1 - u) / 0.14) : 1;
      st.push([
        -0.2 + 0.82 * u,
        Math.max(0.0008, (0.042 - 0.014 * u + 0.006 * Math.sin(u * 40)) * e),
        Math.max(0.0008, 0.0095 * (1 - 0.35 * u) * e),
        0.011 * Math.sin(u * 40 + 0.7) * (0.3 + 0.7 * u) * e,
      ]);
    }
    k.blade(st, 0.55, DARK, [0.95, 0.16, 0.05]);
    k.solid(SOFT, [0.85, 0.03, 0.01], 0.1);
    for (let i = 0; i < 9; i++)
      for (const s of [1, -1])
        k.at([0, -0.14 + i * 0.064, 0.005 * s], [0, 0, i * 0.6], () => k.box(0.005, 0.034, 0.003, 0.001));
    k.guard(-0.215, 0.15, -0.07, 0.015)
      .gem([0.8, 0.02, 0.01], 0, -0.215, 0.021, 0.016)
      .grip(-0.24, -0.42, 0.0155, [0.02, 0.012, 0.012])
      .pommel(-0.425, 0.031, [0.8, 0.02, 0.01]);
  },
  // Three rings of stone turning against each other around a point.
  (k) => {
    const rings: [number, number, number, number][] = [
      [-0.2, 0.06, 0.05, 0.046],
      [0.07, 0.33, 0.045, 0.04],
      [0.34, 0.52, 0.039, 0.024],
    ];
    rings.forEach(([y0, y1, r0, r1], i) => {
      k.solid(STEEL, [0.03, 0.028, 0.034], 0.28).lathe(
        [
          [0, y0],
          [r0 * 0.86, y0],
          [r0, y0 + 0.012],
          [r1, y1 - 0.012],
          [r1 * 0.86, y1],
          [0, y1],
        ],
        18,
      );
      k.solid(SOFT, [1, 0.05, 0.015], 0.12);
      for (let j = 0; j < 3; j++) {
        const path: P3[] = [];
        for (let q = 0; q <= 12; q++) {
          const u = q / 12,
            a = j * 2.094 + u * 2.6 * (i % 2 ? -1 : 1),
            r = r0 + (r1 - r0) * u;
          path.push([Math.cos(a) * r, y0 + 0.014 + (y1 - y0 - 0.028) * u, Math.sin(a) * r]);
        }
        k.tube(path, 0.0034, 5);
      }
      k.gold(0.2).at([0, y0, 0], [0, 0, 0], () => k.torus(r0 * 0.98, 0.0062, 24, 7));
    });
    k.solid(STEEL, [0.035, 0.03, 0.036], 0.24).lathe(
      [
        [0.023, 0.515],
        [0.016, 0.57],
        [0.0006, 0.62],
      ],
      14,
    );
    k.guard(-0.22, 0.13, 0.05, 0.016)
      .gem([0.95, 0.75, 0.2], 0, -0.22, 0.021, 0.015)
      .grip(-0.245, -0.42, 0.0165, [0.02, 0.03, 0.16])
      .pommel(-0.425, 0.031, [0.95, 0.75, 0.2]);
  },
];

/** The treasures in the order of `Shell.power`: point at -Z, middle at the origin. */
export function treasure(kind: number): MeshData {
  const k = new Forge();
  k.at([0, 0, 0], [-Math.PI / 2, 0, 0], () => DESIGNS[kind]!(k));
  return k.build();
}
