import * as THREE from 'three';
import { layer, layerScale } from '../shared/layers';

export interface MeshData {
  pos: Float32Array;
  nrm: Float32Array;
  uv: Float32Array;
  layer: Float32Array;
  tint: Uint8Array;
  idx: Uint16Array | Uint32Array;
  /** Moving part each vertex belongs to. */ node?: Uint8Array;
}
/** Layer codes for plain colours: painted steel, bare or blued steel, polymer and rubber. Tint then holds 2 sqrt(albedo). */
export const PAINT = 200,
  STEEL = 201,
  SOFT = 202;
export type P2 = [number, number];
export type P3 = [number, number, number];

/** Small procedural modelling kit used for generated props and the weapons. */
export class MeshKit {
  private readonly p: number[] = [];
  private readonly n: number[] = [];
  private readonly t: number[] = [];
  private readonly l: number[] = [];
  private readonly c: number[] = [];
  private readonly i: number[] = [];
  private m = new THREE.Matrix4();
  private nm = new THREE.Matrix3();
  private readonly nd: number[] = [];
  private part = 0;
  private code = 0;
  private scale = 1;
  private col: [number, number, number, number] = [1, 1, 1, 1];
  private readonly v = new THREE.Vector3();

  /** Select texture layer, linear tint (0..2) and roughness multiplier (0..2). */
  mat(id: string, tint: P3 = [1, 1, 1], rough = 1): this {
    this.code = layer(id);
    this.scale = layerScale(this.code);
    this.col = [tint[0], tint[1], tint[2], rough];
    return this;
  }

  /** Plain colour with linear albedo. */
  solid(kind: typeof PAINT | typeof STEEL | typeof SOFT, c: P3, rough: number): this {
    this.code = kind;
    this.scale = 1;
    this.col = [Math.sqrt(c[0]) * 2, Math.sqrt(c[1]) * 2, Math.sqrt(c[2]) * 2, rough];
    return this;
  }
  /** Following geometry moves with node `n`. */
  node(n: number): this {
    this.part = n;
    return this;
  }

  /** Run `f` inside a child transform (translation, then XYZ euler rotation, then scale). */
  at(pos: P3, rot: P3, f: () => void, scale: number | P3 = 1): this {
    const old = this.m.clone(),
      s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
    this.m.multiply(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...pos),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
        s,
      ),
    );
    this.nm.getNormalMatrix(this.m);
    f();
    this.m.copy(old);
    this.nm.getNormalMatrix(this.m);
    return this;
  }

  private vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number): number {
    const q = this.v.set(x, y, z).applyMatrix4(this.m);
    this.p.push(q.x, q.y, q.z);
    q.set(nx, ny, nz).applyMatrix3(this.nm).normalize();
    this.n.push(q.x, q.y, q.z);
    this.t.push(u / this.scale, v / this.scale);
    this.l.push(this.code);
    this.nd.push(this.part);
    this.c.push(...this.col);
    return this.l.length - 1;
  }
  private tri(a: number, b: number, c: number): void {
    // Winding follows the vertex normals, so mirrored transforms stay correct.
    const p = this.p,
      n = this.n,
      ax = p[a * 3]!,
      ay = p[a * 3 + 1]!,
      az = p[a * 3 + 2]!,
      ux = p[b * 3]! - ax,
      uy = p[b * 3 + 1]! - ay,
      uz = p[b * 3 + 2]! - az,
      vx = p[c * 3]! - ax,
      vy = p[c * 3 + 1]! - ay,
      vz = p[c * 3 + 2]! - az;
    const cx = uy * vz - uz * vy,
      cy = uz * vx - ux * vz,
      cz = ux * vy - uy * vx;
    if (cx * cx + cy * cy + cz * cz < 1e-18) return;
    const d =
      cx * (n[a * 3]! + n[b * 3]! + n[c * 3]!) +
      cy * (n[a * 3 + 1]! + n[b * 3 + 1]! + n[c * 3 + 1]!) +
      cz * (n[a * 3 + 2]! + n[b * 3 + 2]! + n[c * 3 + 2]!);
    if (d >= 0) this.i.push(a, b, c);
    else this.i.push(a, c, b);
  }
  private quad(a: number, b: number, c: number, d: number): void {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  /** Surface of revolution around local Y. Profile points are [radius, y]; corners sharper than `crease` get split normals. */
  lathe(prof: P2[], seg = 24, opt: { crease?: number; arc?: [number, number] } = {}): this {
    const cr = Math.cos(opt.crease ?? 0.6),
      [a0, a1] = opt.arc ?? [0, Math.PI * 2],
      N = prof.length;
    const sn: P2[] = [];
    const len: number[] = [0];
    for (let k = 0; k + 1 < N; k++) {
      const dx = prof[k + 1]![0] - prof[k]![0],
        dy = prof[k + 1]![1] - prof[k]![1],
        L = Math.hypot(dx, dy) || 1;
      sn.push([dy / L, -dx / L]);
      len.push(len[k]! + L);
    }
    const rm = Math.max(...prof.map((q) => q[0]));
    const ring = (k: number, nx: number, ny: number): number => {
      const b = this.l.length,
        [r, y] = prof[k]!;
      for (let s = 0; s <= seg; s++) {
        const a = a0 + ((a1 - a0) * s) / seg,
          c = Math.cos(a),
          z = Math.sin(a);
        this.vert(r * c, y, r * z, nx * c, ny, nx * z, len[k]!, (a - a0) * Math.max(rm * 0.6, r * 0.8));
      }
      return b;
    };
    let prev = -1;
    for (let k = 0; k < N; k++) {
      const a = sn[k - 1],
        b = sn[k];
      const smooth = a && b && a[0] * b[0] + a[1] * b[1] > cr;
      if (a) {
        const m: P2 = smooth ? [a[0] + b![0], a[1] + b![1]] : a,
          L = Math.hypot(...m),
          cur = ring(k, m[0] / L, m[1] / L);
        for (let s = 0; s < seg; s++) this.quad(prev + s, prev + s + 1, cur + s + 1, cur + s);
        if (smooth) {
          prev = cur;
          continue;
        }
      }
      if (b) prev = ring(k, b[0], b[1]);
    }
    return this;
  }
  /** Closed cylinder along local Y from y0 to y1 with chamfered rims. */
  cyl(r: number, y0: number, y1: number, seg = 20, ch = 0): this {
    const c = Math.min(ch, r * 0.5, (y1 - y0) * 0.45);
    return this.lathe(
      c > 0
        ? [
            [0, y0],
            [r - c, y0],
            [r, y0 + c],
            [r, y1 - c],
            [r - c, y1],
            [0, y1],
          ]
        : [
            [0, y0],
            [r, y0],
            [r, y1],
            [0, y1],
          ],
      seg,
    );
  }
  /** Tube with wall: outer r1, inner r0. */
  pipe(r0: number, r1: number, y0: number, y1: number, seg = 24, ch = 0.0015): this {
    return this.lathe(
      [
        [r0, y0 + ch],
        [r0 + ch, y0],
        [r1 - ch, y0],
        [r1, y0 + ch],
        [r1, y1 - ch],
        [r1 - ch, y1],
        [r0 + ch, y1],
        [r0, y1 - ch],
        [r0, y0 + ch],
      ],
      seg,
    );
  }
  sphere(r: number, seg = 16, squash = 1): this {
    const h = Math.max(6, seg >> 1),
      pr: P2[] = [];
    for (let k = 0; k <= h; k++) {
      const a = -Math.PI / 2 + (Math.PI * k) / h;
      pr.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r * squash]);
    }
    return this.lathe(pr, seg, { crease: 1.4 });
  }
  /** Sweep a circle along a polyline; `radii` may vary along it. */
  tube(path: P3[], r: number | number[], seg = 8, opt: { closed?: boolean; caps?: boolean; flat?: number } = {}): this {
    const N = path.length,
      P = path.map((q) => new THREE.Vector3(...q)),
      T: THREE.Vector3[] = [];
    for (let k = 0; k < N; k++) {
      const a = opt.closed ? P[(k - 1 + N) % N]! : P[Math.max(0, k - 1)]!,
        b = opt.closed ? P[(k + 1) % N]! : P[Math.min(N - 1, k + 1)]!;
      T.push(b.clone().sub(a).normalize());
    }
    let u = new THREE.Vector3(0, 1, 0);
    if (Math.abs(T[0]!.y) > 0.9) u.set(1, 0, 0);
    let len = 0,
      prev = -1,
      first = -1;
    const R = (k: number): number => (typeof r === 'number' ? r : r[k % N]!),
      fl = opt.flat ?? 1;
    const M = opt.closed ? N + 1 : N;
    for (let k = 0; k < M; k++) {
      const c = P[k % N]!,
        t = T[k % N]!;
      u = u.clone().addScaledVector(t, -u.dot(t)).normalize();
      const w = new THREE.Vector3().crossVectors(t, u),
        b = this.l.length;
      if (k) len += c.distanceTo(P[(k - 1) % N]!);
      for (let s = 0; s <= seg; s++) {
        const a = (s / seg) * Math.PI * 2,
          x = Math.cos(a),
          y = Math.sin(a) * fl;
        this.vert(
          c.x + (u.x * x + w.x * y) * R(k),
          c.y + (u.y * x + w.y * y) * R(k),
          c.z + (u.z * x + w.z * y) * R(k),
          u.x * x * fl + (w.x * y) / fl,
          u.y * x * fl + (w.y * y) / fl,
          u.z * x * fl + (w.z * y) / fl,
          len,
          (s / seg) * 6.28 * R(k),
        );
      }
      if (prev >= 0) for (let s = 0; s < seg; s++) this.quad(prev + s, prev + s + 1, b + s + 1, b + s);
      else first = b;
      prev = b;
    }
    if (opt.caps !== false && !opt.closed)
      for (const [b, k, g] of [
        [first, 0, -1],
        [prev, N - 1, 1],
      ] as const) {
        const c = P[k]!,
          t = T[k]!,
          m = this.vert(c.x, c.y, c.z, t.x * g, t.y * g, t.z * g, 0, 0),
          e: number[] = [];
        for (let s = 0; s <= seg; s++) {
          const q = (b + s) * 3,
            inv = this.v.set(this.p[q]!, this.p[q + 1]!, this.p[q + 2]!).applyMatrix4(this.m.clone().invert());
          e.push(this.vert(inv.x, inv.y, inv.z, t.x * g, t.y * g, t.z * g, Math.cos(s) * R(k), Math.sin(s) * R(k)));
        }
        for (let s = 0; s < seg; s++) this.tri(m, e[s]!, e[s + 1]!);
      }
    return this;
  }
  torus(R: number, r: number, seg = 28, ts = 8, flat = 1): this {
    const path: P3[] = [];
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2;
      path.push([Math.cos(a) * R, 0, Math.sin(a) * R]);
    }
    return this.tube(path, r, ts, { closed: true, flat });
  }
  /** Extrude a convex-or-simple outline (counter-clockwise in xy) along z with bevelled rims. */
  extrude(shape: P2[], z0: number, z1: number, bevel = 0, holes: P2[][] = []): this {
    const area = (s: P2[]): number =>
      s.reduce((a, q, k) => {
        const r = s[(k + 1) % s.length]!;
        return a + q[0] * r[1] - r[0] * q[1];
      }, 0);
    const rings = [
      area(shape) > 0 ? shape : [...shape].reverse(),
      ...holes.map((h) => (area(h) < 0 ? h : [...h].reverse())),
    ];
    const inset = rings.map((s) =>
      s.map((q, k): P2 => {
        const a = s[(k - 1 + s.length) % s.length]!,
          b = s[(k + 1) % s.length]!,
          n0 = norm(q[1] - a[1], a[0] - q[0]),
          n1 = norm(b[1] - q[1], q[0] - b[0]),
          mx = n0[0] + n1[0],
          my = n0[1] + n1[1],
          d = Math.max(0.35, 1 + n0[0] * n1[0] + n0[1] * n1[1]);
        return [q[0] - (mx / d) * bevel, q[1] - (my / d) * bevel];
      }),
    );
    rings.forEach((s, ri) => {
      let len = 0;
      for (let k = 0; k < s.length; k++) {
        const j = (k + 1) % s.length,
          a = s[k]!,
          b = s[j]!,
          ia = inset[ri]![k]!,
          ib = inset[ri]![j]!,
          n = norm(b[1] - a[1], a[0] - b[0]),
          L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const A = this.vert(a[0], a[1], z0 + bevel, n[0], n[1], 0, len, z0),
          B = this.vert(b[0], b[1], z0 + bevel, n[0], n[1], 0, len + L, z0),
          C = this.vert(b[0], b[1], z1 - bevel, n[0], n[1], 0, len + L, z1),
          D = this.vert(a[0], a[1], z1 - bevel, n[0], n[1], 0, len, z1);
        this.quad(A, B, C, D);
        if (bevel)
          for (const g of [1, -1]) {
            const z = g > 0 ? z1 : z0,
              zb = g > 0 ? z1 - bevel : z0 + bevel;
            this.quad(
              this.vert(a[0], a[1], zb, n[0], n[1], g * 0.4, len, 0),
              this.vert(b[0], b[1], zb, n[0], n[1], g * 0.4, len + L, 0),
              this.vert(ib[0], ib[1], z, n[0] * 0.4, n[1] * 0.4, g, len + L, bevel),
              this.vert(ia[0], ia[1], z, n[0] * 0.4, n[1] * 0.4, g, len, bevel),
            );
          }
        len += L;
      }
    });
    const V = (s: P2[]) => s.map((q) => new THREE.Vector2(...q)),
      faces = THREE.ShapeUtils.triangulateShape(V(inset[0]!), inset.slice(1).map(V)),
      all = inset.flat();
    for (const g of [1, -1]) {
      const z = g > 0 ? z1 : z0,
        id = all.map((q) => this.vert(q[0], q[1], z, 0, 0, g, q[0], q[1]));
      for (const f of faces) this.tri(id[f[0]!]!, id[f[1]!]!, id[f[2]!]!);
    }
    return this;
  }
  /** Box centred at the origin with chamfered edges. */
  box(w: number, h: number, d: number, bevel = 0): this {
    const H = [w / 2, h / 2, d / 2] as P3,
      b = Math.min(bevel, w * 0.45, h * 0.45, d * 0.45);
    const V = (sx: number, sy: number, sz: number, ax: number): number => {
      const s = [sx, sy, sz],
        q = s.map((g, k) => g * (H[k]! - (k === ax ? 0 : b))) as P3,
        n: P3 = [0, 0, 0];
      n[ax] = s[ax]!;
      const uv = ax === 0 ? [q[2], q[1]] : ax === 1 ? [q[0], q[2]] : [q[0], q[1]];
      return this.vert(...q, ...n, uv[0]!, uv[1]!);
    };
    const id: number[][] = [];
    for (let c = 0; c < 8; c++) id.push([0, 1, 2].map((ax) => V(c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1, ax)));
    for (let ax = 0; ax < 3; ax++) {
      const u = 1 << ((ax + 1) % 3),
        v = 1 << ((ax + 2) % 3);
      for (const s of [0, 1 << ax]) this.quad(id[s]![ax]!, id[s | u]![ax]!, id[s | u | v]![ax]!, id[s | v]![ax]!);
      if (b > 0)
        for (const [p, q] of [
          [0, 0],
          [u, 0],
          [0, v],
          [u, v],
        ] as const) {
          const e = p | q,
            f = e | (1 << ax),
            uu = (ax + 1) % 3,
            vv = (ax + 2) % 3;
          this.quad(id[e]![uu]!, id[f]![uu]!, id[f]![vv]!, id[e]![vv]!);
        }
    }
    if (b > 0) for (let c = 0; c < 8; c++) this.tri(id[c]![0]!, id[c]![1]!, id[c]![2]!);
    return this;
  }
  /** Append existing triangles (e.g. baked hands) through the current transform and material. */
  raw(pos: ArrayLike<number>, nrm: ArrayLike<number>, uv: ArrayLike<number> | null, idx: ArrayLike<number>): this {
    const b = this.l.length;
    for (let k = 0; k < pos.length / 3; k++)
      this.vert(
        pos[k * 3]!,
        pos[k * 3 + 1]!,
        pos[k * 3 + 2]!,
        nrm[k * 3]!,
        nrm[k * 3 + 1]!,
        nrm[k * 3 + 2]!,
        uv ? uv[k * 2]! : 0,
        uv ? uv[k * 2 + 1]! : 0,
      );
    for (let k = 0; k < idx.length; k += 3) this.tri(b + idx[k]!, b + idx[k + 1]!, b + idx[k + 2]!);
    return this;
  }

  build(): MeshData {
    const big = this.l.length > 65535;
    return {
      pos: new Float32Array(this.p),
      nrm: new Float32Array(this.n),
      uv: new Float32Array(this.t),
      layer: new Float32Array(this.l),
      tint: new Uint8Array(this.c.map((x) => Math.min(255, Math.round(x * 127.5)))),
      node: new Uint8Array(this.nd),
      idx: big ? new Uint32Array(this.i) : new Uint16Array(this.i),
    };
  }
}
function norm(x: number, y: number): P2 {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
}
export const circle = (r: number, n: number, cx = 0, cy = 0, a0 = 0): P2[] =>
  Array.from({ length: n }, (_, k) => {
    const a = a0 + (k / n) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
