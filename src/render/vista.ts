import * as THREE from 'three';
import type { TimeOfDay } from '../shared/atmosphere';
import { Rng } from '../shared/rng';
import { ground } from '../world/ground';
import { MAIN, quay, STYLES, town, type Town } from '../world/penthouse/miami';
import { FACADE, off, TERRACE } from '../world/penthouse/plan';
import { NEAR, paint, skyline, WIDE } from './citymap';
import { material, target, U, type UniformMap } from './gfx';
import type { Land } from './land';
import {
  BLOCK_FS,
  BLOCK_VS,
  DEPTH_FS,
  LAND_FS,
  LAND_VS,
  PLATE_FS,
  THING_FS,
  THING_VS,
  TOWER_FS,
  TOWER_VS,
} from './vista.glsl';

/** Height of the sea below the tower; the shaders are told in uTown.z. */
const SEA = -153,
  STOREY = 3.5,
  REACH = 20000;

/** Share of lit windows, strength of their light, darkness. */
const MOOD: Record<string, [number, number, number]> = {
  golden: [0.05, 0.4, 0.35],
  noon: [0, 0, 0],
  overcast: [0.12, 0.5, 0.2],
  dusk: [0.2, 0.5, 0.75],
  night: [0.25, 0.85, 1],
};

/** Collects small meshes: position, normal and colour per corner. */
class Shape {
  readonly p: number[] = [];
  readonly n: number[] = [];
  readonly c: number[] = [];
  /** Colour; the last number says how much the colour of the single thing replaces it. */
  tint: [number, number, number, number] = [1, 1, 1, 0];
  tri(a: number[], b: number[], c: number[], n?: number[]): void {
    const u = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!],
      v = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!],
      m = n ?? [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!],
      l = Math.hypot(m[0]!, m[1]!, m[2]!) || 1;
    for (const q of [a, b, c]) {
      this.p.push(q[0]!, q[1]!, q[2]!);
      this.n.push(m[0]! / l, m[1]! / l, m[2]! / l);
      this.c.push(...this.tint);
    }
  }
  quad(a: number[], b: number[], c: number[], d: number[]): void {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }
  /** Box between two corners; the top can be narrower along x and z. */
  box(lo: number[], hi: number[], tx = 0, tz = 0): void {
    const [x0, y0, z0] = lo as [number, number, number],
      [x1, y1, z1] = hi as [number, number, number],
      a = [x0, y0, z0],
      b = [x1, y0, z0],
      c = [x1, y0, z1],
      d = [x0, y0, z1],
      e = [x0 + tx, y1, z0 + tz],
      f = [x1 - tx, y1, z0 + tz],
      g = [x1 - tx, y1, z1 - tz],
      h = [x0 + tx, y1, z1 - tz];
    this.quad(d, c, g, h);
    this.quad(b, a, e, f);
    this.quad(c, b, f, g);
    this.quad(a, d, h, e);
    this.quad(h, g, f, e);
  }
  geometry(): THREE.InstancedBufferGeometry {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('aTint', new THREE.BufferAttribute(new Float32Array(this.c), 4));
    return g;
  }
}
const inst = (g: THREE.InstancedBufferGeometry, name: string, size: number, v: number[]): void => {
  g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(v), size));
  g.instanceCount = v.length / size;
};

function palm(fronds: number, parts: number): Shape {
  const s = new Shape(),
    H = 9.5;
  s.tint = [0.34, 0.28, 0.21, 0];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2,
      b = ((i + 1) / 3) * Math.PI * 2,
      p = (t: number, y: number, r: number): number[] => [Math.cos(t) * r + (y / H) ** 2 * 0.7, y, Math.sin(t) * r];
    s.quad(p(a, 0, 0.24), p(b, 0, 0.24), p(b, H, 0.14), p(a, H, 0.14));
  }
  const r = new Rng(5);
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * Math.PI * 2 + r.jitter(0.2),
      up = i % 2 ? 0.75 : 0.25,
      c = Math.cos(a),
      k = Math.sin(a);
    s.tint = i % 3 === 0 ? [0.12, 0.2, 0.05, 0] : [0.15, 0.25, 0.07, 0];
    let q: [number[], number[], number[]] | null = null;
    for (let j = 0; j <= parts; j++) {
      const t = j / parts,
        d = 0.15 + t * 3.1,
        y = H + up * 2.2 * t - (2.1 + up) * t * t * 1.35,
        w = 0.62 * Math.sin(Math.min(1, t * 1.25 + 0.18) * Math.PI * 0.86) + 0.04,
        m = [0.7 + c * d, y, k * d],
        e = [[m[0]! - k * w, y - w * 0.55, m[2]! + c * w], m, [m[0]! + k * w, y - w * 0.55, m[2]! - c * w]] as [
          number[],
          number[],
          number[],
        ];
      if (q) {
        s.quad(q[0], q[1], e[1], e[0]);
        s.quad(q[1], q[2], e[2], e[1]);
      }
      q = e;
    }
  }
  return s;
}
function tree(detail: number): Shape {
  const s = new Shape(),
    g = new THREE.IcosahedronGeometry(1, detail).toNonIndexed().getAttribute('position'),
    f = (i: number): number[] => {
      const x = g.getX(i),
        y = g.getY(i),
        z = g.getZ(i),
        k = 1 + 0.2 * Math.sin(x * 5 + y * 3) * Math.cos(z * 4.3 + y * 2);
      return [x * 3.6 * k, 4.2 + y * 2.7 * k, z * 3.6 * k];
    };
  s.tint = [0.12, 0.17, 0.06, 0.35];
  for (let i = 0; i < g.count; i += 3) s.tri(f(i), f(i + 1), f(i + 2));
  return s;
}
function shade(): Shape {
  const s = new Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2,
      b = ((i + 1) / 8) * Math.PI * 2;
    s.tint = i % 2 ? [1, 1, 1, 1] : [0.88, 0.86, 0.82, 0.55];
    s.tri([0, 2.5, 0], [Math.cos(b) * 1.5, 1.95, Math.sin(b) * 1.5], [Math.cos(a) * 1.5, 1.95, Math.sin(a) * 1.5]);
  }
  s.tint = [0.85, 0.82, 0.76, 0.2];
  for (const x of [-0.95, 0.95]) {
    s.box([x - 0.33, 0.1, -2.1], [x + 0.33, 0.38, 0.1]);
    s.box([x - 0.33, 0.2, 0.1], [x + 0.33, 0.85, 0.42]);
  }
  return s;
}
function car(): Shape {
  const s = new Shape();
  s.tint = [1, 1, 1, 1];
  s.box([-2.2, 0.25, -0.92], [2.2, 0.95, 0.92], 0.08, 0.05);
  s.box([-1.5, 0.95, -0.82], [1.05, 1.46, 0.82], 0.42, 0.14);
  return s;
}
/** One metre long, bow towards +x; stretched to its length. */
function boat(): Shape {
  const s = new Shape();
  s.tint = [0.88, 0.88, 0.86, 0.25];
  const side = (z: number): number[][] => [
    [-0.5, 0, z * 0.12],
    [0.18, 0, z * 0.12],
    [0.5, 0.13, 0],
    [0.2, 0.11, z * 0.15],
    [-0.5, 0.1, z * 0.14],
  ];
  const l = side(1),
    r = side(-1);
  s.quad(l[0]!, l[1]!, l[3]!, l[4]!);
  s.tri(l[1]!, l[2]!, l[3]!);
  s.quad(r[1]!, r[0]!, r[4]!, r[3]!);
  s.tri(r[2]!, r[1]!, r[3]!);
  s.quad(r[0]!, l[0]!, l[4]!, r[4]!);
  s.tint = [0.62, 0.48, 0.33, 0];
  s.quad(l[4]!, l[3]!, r[3]!, r[4]!);
  s.tri(l[3]!, l[2]!, r[3]!);
  s.tint = [0.92, 0.92, 0.91, 0];
  s.box([-0.3, 0.1, -0.1], [0.14, 0.2, 0.1], 0.03, 0.01);
  s.box([-0.26, 0.2, -0.08], [0.0, 0.27, 0.08], 0.03, 0.01);
  return s;
}
function person(): Shape {
  const s = new Shape();
  s.tint = [1, 1, 1, 1];
  s.box([-0.9, 0.02, -0.45], [0.9, 0.05, 0.45]);
  s.tint = [0.45, 0.3, 0.22, 0];
  s.box([-0.16, 0, -0.28], [0.16, 1.65, 0.05], 0.05, 0.05);
  return s;
}
function wake(): Shape {
  const s = new Shape();
  s.quad([0, 0, 0.06], [0, 0, -0.06], [-1, 0, -0.5], [-1, 0, 0.5]);
  return s;
}

/** Miami far below the penthouse: sea, beach, islands, skyline, and the storeys under our own. */
export class Vista implements Land {
  readonly solids: THREE.Object3D[] = [];
  readonly shades: THREE.Object3D[] = [];
  private readonly dark = target(2048, 2048, ['r32f'], { depth: true, filter: 'nearest' });
  private readonly casters = new THREE.Scene();
  private readonly u: UniformMap;
  private stale = true;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    uniforms: UniformMap,
    private readonly shared: UniformMap,
  ) {
    const t = town(),
      near = paint(t, NEAR, 2048),
      wide = paint(t, WIDE, 3072);
    this.u = {
      ...uniforms,
      tTownSun: { value: this.dark.texture },
      uTownVP: { value: new THREE.Matrix4() },
      uTown: { value: new THREE.Vector4(0, 0, SEA, 0) },
      uLit: { value: new THREE.Vector4(1, 0.7, 0.4, 0.45) },
      tNearC: { value: near.colour },
      tNearM: { value: near.mask },
      tWideC: { value: wide.colour },
      tWideM: { value: wide.mask },
      tSkyline: { value: skyline(t) },
      uNearAt: { value: new THREE.Vector3(NEAR.x, NEAR.z, 1 / NEAR.size) },
      uWideAt: { value: new THREE.Vector3(WIDE.x, WIDE.z, 1 / WIDE.size) },
      uMain: { value: MAIN + 160 },
    };
    this.land();
    this.houses(t);
    this.tower();
    this.things(t);
    (this.shared.uHaze!.value as THREE.Vector3).set(1.25e-4, 1 / 1400, SEA);
  }

  private add(
    name: string,
    g: THREE.InstancedBufferGeometry | THREE.BufferGeometry,
    vs: string,
    fs: string,
    opt: { defines?: Record<string, number>; both?: boolean; dark?: boolean } = {},
  ): void {
    const side = opt.both ? THREE.DoubleSide : THREE.FrontSide,
      m = new THREE.Mesh(g, material(name, vs, fs, this.u, { defines: opt.defines ?? {}, side }));
    m.frustumCulled = false;
    this.solids.push(m);
    if (!opt.dark) return;
    const s = new THREE.Mesh(
      g,
      material(name + 'S', vs, DEPTH_FS, this.u, { defines: { ...opt.defines, SHADOW: 1 }, side: THREE.DoubleSide }),
    );
    s.frustumCulled = false;
    this.casters.add(s);
  }

  private land(): void {
    const g = new THREE.BufferGeometry(),
      p: number[] = [],
      ix: number[] = [],
      n = 8;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) p.push(((i / n) * 2 - 1) * REACH, 0, ((j / n) * 2 - 1) * REACH);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i;
        ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
      }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
    g.setIndex(ix);
    this.add('land', g, LAND_VS, LAND_FS);
  }

  private houses(t: Town): void {
    const g = new THREE.InstancedBufferGeometry(),
      K = 3,
      ring: number[] = [],
      cap: number[] = [],
      ix: number[] = [],
      sx = [1, -1, -1, 1],
      sz = [1, 1, -1, -1],
      rim: [number, number][] = [];
    for (let c = 0; c < 4; c++) for (let k = 0; k <= K; k++) rim.push([c, c + k / K]);
    rim.push([4, 4]);
    for (const top of [0, 1])
      for (const [c, a] of rim) {
        ring.push(a, sx[c % 4]!, sz[c % 4]!, top);
        cap.push(c, 0);
      }
    const n = rim.length;
    for (let i = 0; i < n - 1; i++) ix.push(i, i + n, i + 1, i + 1, i + n, i + n + 1);
    const base = ring.length / 4;
    for (let i = 0; i < n - 1; i++) {
      const [c, a] = rim[i]!;
      ring.push(a, sx[c]!, sz[c]!, 1);
      cap.push(c, 1);
      if (i > 1) ix.push(base, base + i, base + i - 1);
    }
    g.setAttribute('aRing', new THREE.BufferAttribute(new Float32Array(ring), 4));
    g.setAttribute('aCap', new THREE.BufferAttribute(new Float32Array(cap), 2));
    g.setIndex(ix);
    const i0: number[] = [],
      i1: number[] = [],
      i2: number[] = [],
      i3: number[] = [];
    for (const b of t.blocks) {
      const s = STYLES.indexOf(b.style),
        r = b.seed * 7.31 - Math.floor(b.seed * 7.31);
      i0.push(b.x, b.y, b.z, b.rot);
      i1.push(
        b.w,
        b.h,
        b.d,
        s === 0
          ? r < 0.4
            ? 5
            : 0.3
          : s === 1
            ? r < 0.5
              ? 6
              : 1.5
            : s === 2
              ? r < 0.4
                ? 3
                : 0.2
              : s === 5
                ? 9
                : 0.1,
      );
      i2.push(...b.tone.map((v) => v ** 1.35 * 0.95), s);
      i3.push(b.seed);
    }
    inst(g, 'i0', 4, i0);
    inst(g, 'i1', 4, i1);
    inst(g, 'i2', 4, i2);
    inst(g, 'i3', 1, i3);
    this.add('houses', g, BLOCK_VS, BLOCK_FS, { dark: true });
  }

  /** The storeys under the lowest one that can be entered. */
  private tower(): void {
    const g = new THREE.InstancedBufferGeometry(),
      p: number[] = [],
      n: number[] = [],
      a: number[] = [];
    // Profile: distance from the glass, height, part. Neighbouring points of one part form a band.
    const bands: [d0: number, y0: number, d1: number, y1: number, part: number][] = [
      [0, 0, TERRACE - 0.12, 0, 0],
      [TERRACE - 0.12, 0, TERRACE, -0.08, 0],
      [TERRACE, -0.08, TERRACE, -0.26, 0],
      [TERRACE, -0.26, TERRACE - 0.16, -0.36, 0],
      [TERRACE - 0.16, -0.36, 0, -0.3, 0],
      [0, 3.2, 0, 0, 1],
      [TERRACE - 0.16, 1.06, TERRACE - 0.16, 0.02, 2],
      [TERRACE - 0.13, 1.1, TERRACE - 0.13, 1.03, 2],
    ];
    let u = 0;
    for (const s of FACADE) {
      for (const [d0, y0, d1, y1, part] of bands) {
        const l = Math.hypot(d1 - d0, y1 - y0),
          up = (d1 - d0) / l,
          out = -(y1 - y0) / l,
          v = (e: 0 | 1, d: number, y: number): void => {
            const q = off(e ? s.b : s.a, e ? s.nb : s.na, d),
              m = e ? s.nb : s.na;
            p.push(q[0], y, q[1]);
            n.push(m[0] * out, up, m[1] * out);
            a.push(part, u + (e ? s.len : 0));
          };
        v(0, d0, y0);
        v(0, d1, y1);
        v(1, d0, y0);
        v(1, d0, y0);
        v(0, d1, y1);
        v(1, d1, y1);
      }
      u += s.len;
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3));
    g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(a), 2));
    const i0: number[] = [];
    for (let y = 1 - STOREY; y > SEA + 5; y -= STOREY) i0.push(y);
    inst(g, 'i0', 1, i0);
    this.add('tower', g, TOWER_VS, TOWER_FS, { both: true, dark: true });
    // The plate everything stands on.
    const f = new THREE.InstancedBufferGeometry(),
      q: number[] = [],
      m: number[] = [],
      put = (x: number, y: number, z: number, nx: number, ny: number, nz: number): void => {
        q.push(x, y, z);
        m.push(nx, ny, nz);
      };
    for (const s of FACADE) {
      const a = off(s.a, s.na, TERRACE),
        b = off(s.b, s.nb, TERRACE);
      put(0, 0, 0, 0, 1, 0);
      put(b[0], 0, b[1], 0, 1, 0);
      put(a[0], 0, a[1], 0, 1, 0);
      for (const [p1, n1, y1] of [
        [a, s.na, 0],
        [b, s.nb, 0],
        [b, s.nb, -0.34],
        [a, s.na, 0],
        [b, s.nb, -0.34],
        [a, s.na, -0.34],
      ] as const)
        put(p1[0], y1, p1[1], n1[0], 0, n1[1]);
      put(0, -0.34, 0, 0, -1, 0);
      put(a[0], -0.34, a[1], 0, -1, 0);
      put(b[0], -0.34, b[1], 0, -1, 0);
    }
    f.setAttribute('position', new THREE.BufferAttribute(new Float32Array(q), 3));
    f.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(m), 3));
    f.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array((q.length / 3) * 2), 2));
    inst(f, 'i0', 1, [1]);
    this.add('plate', f, TOWER_VS, PLATE_FS, { both: true });
  }

  private things(t: Town): void {
    const r = new Rng(91),
      put = (
        name: string,
        s: Shape,
        list: {
          at: [number, number, number];
          turn: number;
          hue: number[];
          size: number;
          long?: number;
          way?: number[];
        }[],
        defines: Record<string, number>,
        dark = true,
      ): void => {
        const g = s.geometry();
        inst(
          g,
          'i0',
          4,
          list.flatMap((o) => [...o.at, o.turn]),
        );
        inst(
          g,
          'i1',
          4,
          list.flatMap((o) => [...o.hue, o.size]),
        );
        inst(
          g,
          'i2',
          1,
          list.map((o) => o.long ?? 1),
        );
        if (defines.MOVE)
          inst(
            g,
            'i3',
            4,
            list.flatMap((o) => o.way!),
          );
        this.add(name, g, THING_VS, THING_FS, { defines, both: true, dark });
      };
    const far = (x: number, z: number): boolean => Math.hypot(x, z) > 420,
      WHITE = [0.8, 0.8, 0.78];
    for (const f of [false, true]) {
      put(
        f ? 'palmF' : 'palmN',
        f ? palm(6, 2) : palm(11, 4),
        t.palms
          .filter((q) => far(q[0], q[1]) === f)
          .map(([x, z, k]) => ({ at: [x, 0, z], turn: r.range(0, 6.28), hue: WHITE, size: k })),
        { SWAY: 1, LEAF: 1 },
      );
      put(
        f ? 'treeF' : 'treeN',
        tree(f ? 0 : 1),
        t.trees
          .filter((q) => far(q[0], q[1]) === f)
          .map(([x, z, k]) => ({
            at: [x, 0, z],
            turn: r.range(0, 6.28),
            hue: r.pick([
              [0.2, 0.25, 0.06],
              [0.1, 0.17, 0.05],
              [0.16, 0.2, 0.1],
              [0.3, 0.1, 0.16],
            ]),
            size: k,
          })),
        { LEAF: 1 },
      );
    }
    const HUES = [
      [0.05, 0.32, 0.5],
      [0.82, 0.78, 0.68],
      [0.72, 0.16, 0.1],
      [0.85, 0.5, 0.08],
      [0.08, 0.45, 0.42],
      [0.75, 0.3, 0.42],
      [0.12, 0.14, 0.2],
    ];
    put(
      'shades',
      shade(),
      t.shades.map(([x, z, h]) => ({ at: [x, 0, z], turn: Math.PI, hue: HUES[Math.floor(h * 7)]!, size: 1 })),
      {},
    );
    put(
      'people',
      person(),
      t.people.map(([x, z]) => ({ at: [x, 0, z], turn: r.range(0, 6.28), hue: r.pick(HUES), size: 1 })),
      {},
    );
    // Traffic on the right-hand side.
    const PAINT = [
        [0.75, 0.75, 0.74],
        [0.75, 0.75, 0.74],
        [0.5, 0.51, 0.53],
        [0.03, 0.03, 0.035],
        [0.12, 0.13, 0.15],
        [0.45, 0.03, 0.03],
        [0.04, 0.12, 0.3],
        [0.7, 0.45, 0.05],
        [0.1, 0.4, 0.42],
      ],
      cars: Parameters<typeof put>[2] = [];
    for (const o of t.roads) {
      const dx = o.b[0] - o.a[0],
        dz = o.b[1] - o.a[1],
        l = Math.hypot(dx, dz),
        n = Math.round((l / 100) * o.busy);
      for (let i = 0; i < n; i++) {
        const w = r.next() < 0.5 ? 1 : -1,
          ux = (dx / l) * w,
          uz = (dz / l) * w,
          side = o.w * (o.w > 12 && r.next() < 0.5 ? 0.38 : 0.2),
          s = w > 0 ? o.a : o.b;
        cars.push({
          at: [s[0] - uz * side, r.next(), s[1] + ux * side],
          turn: Math.atan2(-uz, ux),
          hue: r.pick(PAINT),
          size: r.range(0.95, 1.15),
          way: [ux, uz, o.bridge ? r.range(17, 23) : o.w > 12 ? r.range(8, 12) : r.range(4, 8), l],
        });
      }
    }
    put('cars', car(), cars, { MOVE: 1, CAR: 1 }, false);
    const boats: typeof cars = [],
      wakes: typeof cars = [];
    for (const [x, z, a, l, v] of t.boats) {
      const c = Math.cos(a),
        s = Math.sin(a),
        way = v ? [c, s, v, 1800] : [1, 0, 0, 1];
      const at: [number, number, number] = v ? [x - c * 700, 700 / 1800, z - s * 700] : [x, 0, z];
      boats.push({
        at,
        turn: -a,
        hue: r.pick([
          [0.85, 0.85, 0.83],
          [0.05, 0.1, 0.2],
          [0.8, 0.8, 0.78],
          [0.5, 0.05, 0.05],
        ]),
        size: l,
        way,
      });
      if (v)
        wakes.push({
          at: [at[0] - c * l * 0.3, at[1], at[2] - s * l * 0.3],
          turn: -a,
          hue: WHITE,
          size: l * 1.3,
          long: 2.5 + v * 0.35,
          way,
        });
    }
    put('boats', boat(), boats, { MOVE: 1, BOAT: 1 }, false);
    put('wakes', wake(), wakes, { MOVE: 1, WAKE: 1 }, false);
    void quay;
  }

  height(x: number, z: number): number {
    return ground().height(x, z);
  }
  crater(): void {}
  cut(): void {}
  strip(): void {}
  reset(): void {}
  light(t: TimeOfDay): void {
    const [share, power, dark] = MOOD[t.id] ?? MOOD.noon!;
    (this.u.uTown!.value as THREE.Vector4).set(share, power, SEA, dark);
    this.stale = true;
  }
  /** The sun stands still, so the shadows of the town are drawn once. */
  private shadows(): void {
    this.stale = false;
    const d = U.uSunDir.value,
      vp = this.u.uTownVP!.value as THREE.Matrix4,
      cam = new THREE.OrthographicCamera(-520, 520, 520, -520, 1, 3000),
      at = new THREE.Vector3(0, SEA, 60);
    cam.position.copy(at).addScaledVector(d, 1500);
    cam.up.set(0, 1, 0);
    if (Math.abs(d.y) > 0.98) cam.up.set(1, 0, 0);
    cam.lookAt(at);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const r = this.renderer,
      old = r.getRenderTarget(),
      c = r.getClearColor(new THREE.Color()),
      al = r.getClearAlpha();
    r.setRenderTarget(this.dark);
    r.setClearColor(0xffffff, 1);
    r.state.buffers.depth.setMask(true);
    r.clear(true, true, false);
    r.render(this.casters, new THREE.Camera());
    r.setClearColor(c, al);
    r.setRenderTarget(old);
  }
  update(): void {
    if (this.stale) this.shadows();
  }
}
