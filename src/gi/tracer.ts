import type { Ground } from '../world/ground';
import {
  BNX,
  BNY,
  BNZ,
  PNX,
  PNY,
  PNZ,
  PROBE,
  PROBE_COUNT,
  VNX,
  VNY,
  VNZ,
  VOXEL,
  WORLD_MIN,
  voxelIndex,
} from '../shared/grid';
import { skyBend, type Atmosphere } from '../shared/atmosphere';
import { MATERIALS, toneAlbedo, type MatId } from '../shared/materials';
import type { ElementStore } from '../shared/elements';
import type { Vec3 } from '../shared/vec';
import { PANE, SOLID, VoxelGrid } from '../shared/voxels';

const MX = WORLD_MIN[0],
  MY = WORLD_MIN[1],
  MZ = WORLD_MIN[2];
/** Numbers kept per probe: L0 rgb, sky visibility, direction xyz (length = directionality), sample weight. */
export const IND = 8;
/** Direct lamp light per probe: L0 rgb and luminance-weighted direction. */
export const LAM = 6;

export interface GiLamp {
  id: number;
  pos: Vec3;
  color: Vec3;
  radius: number;
  size: number;
}

/** Mean transmission per glass design. */
const PANE_TINT: readonly Vec3[] = [
  [0.16, 0.06, 0.16],
  [0.42, 0.47, 0.37],
  [0.2, 0.08, 0.1],
  [0.12, 0.09, 0.22],
  [0.12, 0.17, 0.2],
  // Clear architectural glass.
  [0.86, 0.9, 0.9],
];
const lum = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Traces diffuse global illumination for the probe lattice through the voxelised castle. */
export class GiScene {
  readonly grid = new VoxelGrid();
  readonly ind = new Float32Array(PROBE_COUNT * IND);
  readonly lam = new Float32Array(PROBE_COUNT * LAM);
  /** 0 inside solid, 1 near geometry, 2 open air. */
  readonly state = new Uint8Array(PROBE_COUNT);
  /** Relocation in voxels, one byte per axis. */
  readonly off = new Int8Array(PROBE_COUNT * 3);
  /** Per voxel: 0 unknown, 1 shadowed, 2 lit, 3 + d lit through glass design d. Valid for empty voxels. */
  private readonly sunVis = new Uint8Array(VNX * VNY * VNZ);
  private readonly paneDesign = new Map<number, number>();
  /** Dye of the element that fills a voxel. */
  private readonly tone = new Uint8Array(VNX * VNY * VNZ);
  atm: Atmosphere = {
    gain: 1,
    rot: 0,
    bend: { el: 0.5, lift: 0, az: 0 },
    table: new Float32Array(1536).fill(0.3),
    horizon: [0.2, 0.2, 0.2],
    sunDir: [0, 1, 0],
    sun: [0, 0, 0],
  };
  readonly lamps = new Map<number, GiLamp>();
  private dirs = fibonacci(64);
  private rng = 0x1234567;
  private readonly o = new Float64Array(6);
  private readonly albedo: Float32Array;

  constructor(
    readonly store: ElementStore,
    ground: Pick<Ground, 'height' | 'mat'>,
  ) {
    for (let i = 0; i < store.n; i++) if (store.body[i] === 0 && store.group[i] === 0) this.stamp(i, 1);
    this.grid.fillGround(ground.height, ground.mat);
    this.albedo = new Float32Array(64 * 64 * 3);
    for (let t = 0; t < 64; t++)
      MATERIALS.forEach((_, m) =>
        toneAlbedo(m as MatId, t).forEach((a, c) => (this.albedo[(m + 64 * t) * 3 + c] = Math.min(0.75, a))),
      );
    for (let i = 0; i < PROBE_COUNT; i++) this.classify(i);
  }

  stamp(i: number, sign: 1 | -1, touched?: (v: number) => void): void {
    const design = this.store.sub[i]!,
      tone = this.store.tone[i]!;
    this.grid.stamp(this.store, i, sign, (v) => {
      if (this.grid.occ[v] === PANE) this.paneDesign.set(v, design);
      else this.tone[v] = tone;
      touched?.(v);
    });
  }
  invalidateSun(): void {
    this.sunVis.fill(0);
  }

  /** Decide whether a probe can be used and where exactly it samples from. */
  classify(i: number): void {
    const g = this.grid,
      x = i % PNX,
      y = ((i / PNX) | 0) % PNY,
      z = (i / (PNX * PNY)) | 0;
    const vx = x * 3 + 1,
      vy = y * 3 + 1,
      vz = z * 3 + 1,
      solid = (a: number, b: number, c: number): boolean =>
        a < 0 || b < 0 || c < 0 || a >= VNX || b >= VNY || c >= VNZ ? b < 0 : g.occ[voxelIndex(a, b, c)] === SOLID;
    this.off[i * 3] = this.off[i * 3 + 1] = this.off[i * 3 + 2] = 0;
    if (solid(vx, vy, vz)) {
      // Slide out of thick walls only; thin partitions would leak light from the other side.
      for (let s = 1; s <= 2; s++)
        for (let a = 0; a < 6; a++) {
          const d = a & 1 ? -1 : 1,
            dx = a >> 1 === 0 ? d : 0,
            dy = a >> 1 === 1 ? d : 0,
            dz = a >> 1 === 2 ? d : 0;
          if (
            solid(vx + dx * s, vy + dy * s, vz + dz * s) ||
            !solid(vx - dx, vy - dy, vz - dz) ||
            !solid(vx - dx * 2, vy - dy * 2, vz - dz * 2)
          )
            continue;
          this.off[i * 3] = dx * s;
          this.off[i * 3 + 1] = dy * s;
          this.off[i * 3 + 2] = dz * s;
          this.state[i] = 1;
          return;
        }
      this.state[i] = 0;
      this.ind.fill(0, i * IND, i * IND + IND);
      return;
    }
    const bx = vx >> 2,
      by = vy >> 2,
      bz = vz >> 2;
    let near = false;
    for (let c = Math.max(0, bz - 1); c <= Math.min(BNZ - 1, bz + 1) && !near; c++)
      for (let b = Math.max(0, by - 1); b <= Math.min(BNY - 1, by + 1) && !near; b++)
        for (let a = Math.max(0, bx - 1); a <= Math.min(BNX - 1, bx + 1); a++)
          if (g.brick[a + BNX * (b + BNY * c)]) {
            near = true;
            break;
          }
    this.state[i] = near ? 1 : 2;
  }
  probePos(i: number): Vec3 {
    const x = i % PNX,
      y = ((i / PNX) | 0) % PNY,
      z = (i / (PNX * PNY)) | 0,
      o = this.off;
    return [
      MX + (x + 0.5) * PROBE + o[i * 3]! * VOXEL,
      MY + (y + 0.5) * PROBE + o[i * 3 + 1]! * VOXEL,
      MZ + (z + 0.5) * PROBE + o[i * 3 + 2]! * VOXEL,
    ];
  }

  /** Sky radiance; mirrors skyColor() in the shaders. */
  sky(out: Float64Array, dx: number, dy: number, dz: number): void {
    const a = this.atm,
      az = Math.atan2(dz, dx),
      t = 1 - skyBend(a.bend, 1 - Math.acos(Math.min(1, Math.max(0, dy))) / (Math.PI / 2), az);
    let u = az / (2 * Math.PI) + a.rot;
    u = (u - Math.floor(u)) * 32 - 0.5;
    const v = Math.max(0, Math.min(15, t * 16 - 0.5)),
      x0 = Math.floor(u),
      y0 = Math.min(14, Math.floor(v)),
      fx = u - x0,
      fy = v - y0,
      X0 = (x0 + 32) % 32,
      X1 = (x0 + 33) % 32,
      T = a.table;
    const k = dy < 0 ? Math.min(1, -dy * 12) : 0;
    for (let c = 0; c < 3; c++) {
      const s =
        ((T[(y0 * 32 + X0) * 3 + c]! * (1 - fx) + T[(y0 * 32 + X1) * 3 + c]! * fx) * (1 - fy) +
          (T[(y0 * 32 + 32 + X0) * 3 + c]! * (1 - fx) + T[(y0 * 32 + 32 + X1) * 3 + c]! * fx) * fy) *
        a.gain;
      out[c] = s * (1 - k) + a.horizon[c]! * k;
    }
  }

  private sunAt(v: number, x: number, y: number, z: number): number {
    const c = this.sunVis[v]!;
    if (c) return c;
    const s = this.atm.sunDir,
      t = this.grid.trace(
        MX + (x + 0.5) * VOXEL,
        MY + (y + 0.5) * VOXEL,
        MZ + (z + 0.5) * VOXEL,
        s[0],
        s[1],
        s[2],
        120,
      );
    const r = t >= 0 ? 1 : this.grid.paneVoxel >= 0 ? 3 + (this.paneDesign.get(this.grid.paneVoxel) ?? 1) : 2;
    this.sunVis[v] = r;
    return r;
  }

  /** Irradiance / pi at a surface point from one stochastically chosen nearby probe. */
  private bounce(out: Float64Array, x: number, y: number, z: number, nx: number, ny: number, nz: number): boolean {
    const fx = (x - MX) / PROBE - 0.5,
      fy = (y - MY) / PROBE - 0.5,
      fz = (z - MZ) / PROBE - 0.5;
    for (let k = 0; k < 3; k++) {
      const a = Math.floor(fx + this.rand()),
        b = Math.floor(fy + this.rand()),
        c = Math.floor(fz + this.rand());
      if (a < 0 || b < 0 || c < 0 || a >= PNX || b >= PNY || c >= PNZ) continue;
      const i = a + PNX * (b + PNY * c);
      if (this.state[i]) {
        this.irradiance(out, i, nx, ny, nz);
        return true;
      }
    }
    return false;
  }
  irradiance(out: Float64Array, i: number, nx: number, ny: number, nz: number): void {
    const d = this.ind,
      l = this.lam,
      o = i * IND,
      q = i * LAM;
    const r = d[o]! + l[q]!,
      g = d[o + 1]! + l[q + 1]!,
      b = d[o + 2]! + l[q + 2]!,
      li = lum(d[o]!, d[o + 1]!, d[o + 2]!),
      lt = lum(r, g, b) + 1e-9;
    const vx = (d[o + 4]! * li + l[q + 3]!) / lt,
      vy = (d[o + 5]! * li + l[q + 4]!) / lt,
      vz = (d[o + 6]! * li + l[q + 5]!) / lt;
    const len = Math.min(0.98, Math.sqrt(vx * vx + vy * vy + vz * vz)),
      c = 0.5 * (1 + (vx * nx + vy * ny + vz * nz) / Math.max(len, 1e-4)),
      p = 1 + 2 * len,
      a = (1 - len) / (1 + len);
    const w = a + (1 - a) * (p + 1) * Math.pow(Math.max(c, 0), p);
    out[0] = r * w;
    out[1] = g * w;
    out[2] = b * w;
  }
  private rand(): number {
    let s = this.rng;
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    this.rng = s;
    return (s >>> 0) / 4294967296;
  }

  /** Trace one probe and blend the result in; `keep` is the weight of what is already stored. */
  trace(i: number, rays: number, keep: number): void {
    if (!this.state[i]) return;
    if (this.dirs.length !== rays * 3) this.dirs = fibonacci(rays);
    const p = this.probePos(i),
      g = this.grid,
      D = this.dirs,
      a = this.atm,
      T = this.o,
      alb = this.albedo;
    // Random rotation from a random unit quaternion.
    const u1 = this.rand(),
      u2 = this.rand() * 6.28319,
      u3 = this.rand() * 6.28319,
      s1 = Math.sqrt(1 - u1),
      s2 = Math.sqrt(u1),
      qx = s1 * Math.sin(u2),
      qy = s1 * Math.cos(u2),
      qz = s2 * Math.sin(u3),
      qw = s2 * Math.cos(u3);
    const m0 = 1 - 2 * (qy * qy + qz * qz),
      m1 = 2 * (qx * qy - qz * qw),
      m2 = 2 * (qx * qz + qy * qw),
      m3 = 2 * (qx * qy + qz * qw),
      m4 = 1 - 2 * (qx * qx + qz * qz),
      m5 = 2 * (qy * qz - qx * qw),
      m6 = 2 * (qx * qz - qy * qw),
      m7 = 2 * (qy * qz + qx * qw),
      m8 = 1 - 2 * (qx * qx + qy * qy);
    let R = 0,
      G = 0,
      B = 0,
      X = 0,
      Y = 0,
      Z = 0,
      W = 0,
      sky = 0,
      up = 0;
    for (let k = 0; k < rays; k++) {
      const e0 = D[k * 3]!,
        e1 = D[k * 3 + 1]!,
        e2 = D[k * 3 + 2]!,
        dx = m0 * e0 + m1 * e1 + m2 * e2,
        dy = m3 * e0 + m4 * e1 + m5 * e2,
        dz = m6 * e0 + m7 * e1 + m8 * e2;
      const t = g.trace(p[0], p[1], p[2], dx, dy, dz, 140),
        pane = g.paneVoxel;
      let r = 0,
        gr = 0,
        b = 0;
      if (dy > 0) up++;
      if (t < 0) {
        this.sky(T, dx, dy, dz);
        r = T[0]!;
        gr = T[1]!;
        b = T[2]!;
        if (dy > 0) sky += pane < 0 ? 1 : this.paneDesign.get(pane) === 5 ? 0.9 : 0.35;
      } else if (t > 0.02) {
        const ax = g.hitAxis,
          sg = g.hitSign,
          nx = ax === 0 ? sg : 0,
          ny = ax === 1 ? sg : 0,
          nz = ax === 2 ? sg : 0,
          hx = g.hitX,
          hy = g.hitY,
          hz = g.hitZ,
          hv = voxelIndex(hx, hy, hz),
          mat = (g.mat[hv]! + 64 * this.tone[hv]!) * 3;
        const x = p[0] + dx * t,
          y = p[1] + dy * t,
          z = p[2] + dz * t;
        if (this.bounce(T, x + nx * 0.75, y + ny * 0.75, z + nz * 0.75, nx, ny, nz)) {
          r = T[0]!;
          gr = T[1]!;
          b = T[2]!;
        }
        const cs = nx * a.sunDir[0] + ny * a.sunDir[1] + nz * a.sunDir[2];
        if (cs > 0 && a.sun[1] > 0) {
          const ex = hx + nx,
            ey = hy + ny,
            ez = hz + nz;
          if (ex >= 0 && ey >= 0 && ez >= 0 && ex < VNX && ey < VNY && ez < VNZ) {
            const vis = this.sunAt(voxelIndex(ex, ey, ez), ex, ey, ez);
            if (vis >= 2) {
              const f = cs / Math.PI,
                tint = vis > 2 ? PANE_TINT[vis - 3] : null;
              r += a.sun[0] * f * (tint ? tint[0] : 1);
              gr += a.sun[1] * f * (tint ? tint[1] : 1);
              b += a.sun[2] * f * (tint ? tint[2] : 1);
            }
          }
        }
        r *= alb[mat]!;
        gr *= alb[mat + 1]!;
        b *= alb[mat + 2]!;
      }
      if (pane >= 0) {
        const q = PANE_TINT[this.paneDesign.get(pane) ?? 1]!;
        r *= q[0];
        gr *= q[1];
        b *= q[2];
      }
      R += r;
      G += gr;
      B += b;
      const l = lum(r, gr, b);
      X += dx * l;
      Y += dy * l;
      Z += dz * l;
      W += l;
    }
    const d = this.ind,
      o = i * IND,
      w = 1 - keep,
      li = lum(d[o]!, d[o + 1]!, d[o + 2]!) * keep,
      ln = (W / rays) * w,
      lt = li + ln + 1e-9;
    d[o + 4] = (d[o + 4]! * li + (X / Math.max(W, 1e-9)) * ln) / lt;
    d[o + 5] = (d[o + 5]! * li + (Y / Math.max(W, 1e-9)) * ln) / lt;
    d[o + 6] = (d[o + 6]! * li + (Z / Math.max(W, 1e-9)) * ln) / lt;
    d[o] = d[o]! * keep + (R / rays) * w;
    d[o + 1] = d[o + 1]! * keep + (G / rays) * w;
    d[o + 2] = d[o + 2]! * keep + (B / rays) * w;
    d[o + 3] = d[o + 3]! * keep + (up ? sky / up : 0) * w;
  }

  /** Direct light of all lamps at one probe. */
  gatherLamps(i: number): void {
    const l = this.lam,
      q = i * LAM;
    l.fill(0, q, q + LAM);
    if (!this.state[i]) return;
    const p = this.probePos(i);
    for (const s of this.lamps.values()) {
      const dx = s.pos[0] - p[0],
        dy = s.pos[1] - p[1],
        dz = s.pos[2] - p[2],
        d2 = dx * dx + dy * dy + dz * dz,
        r2 = s.radius * s.radius;
      if (d2 >= r2) continue;
      const d = Math.sqrt(d2) + 1e-4,
        back = Math.max(0, d - 0.55);
      // The flame hangs close to a wall, so stop the ray short of it.
      if (back > 0.1) {
        const t = this.grid.trace(p[0], p[1], p[2], dx / d, dy / d, dz / d, back);
        if (t >= 0) continue;
      }
      const f = 1 - (d2 / r2) ** 2,
        e = (f * f) / (d2 + s.size * s.size + 0.12) / (4 * Math.PI),
        r = s.color[0] * e,
        g = s.color[1] * e,
        b = s.color[2] * e,
        y = lum(r, g, b);
      l[q]! += r;
      l[q + 1]! += g;
      l[q + 2]! += b;
      l[q + 3]! += (dx / d) * y;
      l[q + 4]! += (dy / d) * y;
      l[q + 5]! += (dz / d) * y;
    }
  }

  /** Octahedral variance shadow map (rg = mean distance, mean squared) of one lamp. */
  lampShadow(pos: Vec3, radius: number, size: number): Float32Array {
    const g = this.grid,
      d = new Float32Array(size * size),
      out = new Float32Array(size * size * 2);
    // Start from open space next to the lamp.
    let [ox, oy, oz] = pos;
    let best = 1e9;
    const cx = Math.floor((ox - MX) / VOXEL),
      cy = Math.floor((oy - MY) / VOXEL),
      cz = Math.floor((oz - MZ) / VOXEL);
    const open = (x: number, y: number, z: number): boolean =>
      x >= 0 && y >= 0 && z >= 0 && x < VNX && y < VNY && z < VNZ && g.occ[voxelIndex(x, y, z)] !== SOLID;
    if (
      !open(cx, cy, cz) ||
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([a, b]) => !open(cx + a!, cy, cz + b!))
    )
      for (let z = -2; z <= 2; z++)
        for (let y = -1; y <= 1; y++)
          for (let x = -2; x <= 2; x++) {
            if (!open(cx + x, cy + y, cz + z)) continue;
            const wx = MX + (cx + x + 0.5) * VOXEL,
              wy = MY + (cy + y + 0.5) * VOXEL,
              wz = MZ + (cz + z + 0.5) * VOXEL;
            let closed = 0;
            for (const [a, b] of [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ] as const)
              if (!open(cx + x + a, cy + y, cz + z + b)) closed++;
            const e = Math.hypot(wx - pos[0], wy - pos[1], wz - pos[2]) + closed * 0.22;
            if (e < best) {
              best = e;
              ox = wx;
              oy = wy;
              oz = wz;
            }
          }
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        let u = ((x + 0.5) / size) * 2 - 1,
          v = ((y + 0.5) / size) * 2 - 1;
        u *= size / (size - 2);
        v *= size / (size - 2);
        const nz = 1 - Math.abs(u) - Math.abs(v);
        let nx = u,
          ny = v;
        if (nz < 0) {
          nx = (1 - Math.abs(v)) * (u >= 0 ? 1 : -1);
          ny = (1 - Math.abs(u)) * (v >= 0 ? 1 : -1);
        }
        const l = Math.hypot(nx, ny, nz),
          t = g.trace(ox, oy, oz, nx / l, ny / l, nz / l, radius);
        d[y * size + x] = t < 0 ? 1 : Math.min(1, (t + 0.12) / radius);
      }
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        let a = 0,
          b = 0,
          w = 0;
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const X = Math.min(size - 1, Math.max(0, x + i)),
              Y = Math.min(size - 1, Math.max(0, y + j)),
              k = (2 - Math.abs(i)) * (2 - Math.abs(j)),
              s = d[Y * size + X]!;
            a += s * k;
            b += s * s * k;
            w += k;
          }
        out[(y * size + x) * 2] = a / w;
        out[(y * size + x) * 2 + 1] = b / w;
      }
    return out;
  }
}
export function fibonacci(n: number): Float32Array {
  const d = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n,
      r = Math.sqrt(1 - y * y),
      a = i * 2.399963;
    d[i * 3] = r * Math.cos(a);
    d[i * 3 + 1] = y;
    d[i * 3 + 2] = r * Math.sin(a);
  }
  return d;
}

// Compact storage of baked light: shared exponent colour, direction and sky visibility in 8 bytes.
export function packProbes(s: GiScene): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < PROBE_COUNT; i++) {
    if (!s.state[i]) continue;
    const o = i * IND,
      d = s.ind,
      m = Math.max(d[o]!, d[o + 1]!, d[o + 2]!, 1e-9),
      e = Math.max(-20, Math.min(20, Math.ceil(Math.log2(m)))),
      k = 255 / 2 ** e;
    out.push(
      Math.round(d[o]! * k),
      Math.round(d[o + 1]! * k),
      Math.round(d[o + 2]! * k),
      e + 128,
      Math.round(d[o + 4]! * 127) + 128,
      Math.round(d[o + 5]! * 127) + 128,
      Math.round(d[o + 6]! * 127) + 128,
      Math.round(d[o + 3]! * 255),
    );
  }
  return new Uint8Array(out);
}
export function unpackProbes(s: GiScene, b: Uint8Array): boolean {
  let n = 0;
  for (let i = 0; i < PROBE_COUNT; i++) if (s.state[i]) n++;
  if (b.length !== n * 8) return false;
  for (let i = 0, p = 0; i < PROBE_COUNT; i++) {
    if (!s.state[i]) continue;
    const o = i * IND,
      d = s.ind,
      k = 2 ** (b[p + 3]! - 128) / 255;
    d[o] = b[p]! * k;
    d[o + 1] = b[p + 1]! * k;
    d[o + 2] = b[p + 2]! * k;
    d[o + 3] = b[p + 7]! / 255;
    d[o + 4] = (b[p + 4]! - 128) / 127;
    d[o + 5] = (b[p + 5]! - 128) / 127;
    d[o + 6] = (b[p + 6]! - 128) / 127;
    d[o + 7] = 64;
    p += 8;
  }
  return true;
}
