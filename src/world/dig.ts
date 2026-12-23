import type { Vec3 } from '../shared/vec';
import { terrainHeight } from './ground';
import { craterProfile } from './terrain';

/** Cells per side, and half the side length in metres. */
export const DIG_N = 160,
  DIG_HALF = 48;
const CELL = (2 * DIG_HALF) / DIG_N,
  /** Nothing digs deeper than this; the voxel ground ends below. */
  DEEPEST = 3.2,
  at = (i: number): number => -DIG_HALF + i * CELL;
/** Range of grid points that changed: first and last column, first and last row. */
export type DigBox = [number, number, number, number];

/** What was taken out of the ground, as depths on a grid. Physics and picture dig in the same way. */
export class Dig {
  readonly depth = new Float32Array((DIG_N + 1) * (DIG_N + 1));

  private box(x0: number, x1: number, z0: number, z1: number): DigBox {
    return [
      Math.max(0, Math.floor((x0 + DIG_HALF) / CELL)),
      Math.min(DIG_N, Math.ceil((x1 + DIG_HALF) / CELL)),
      Math.max(0, Math.floor((z0 + DIG_HALF) / CELL)),
      Math.min(DIG_N, Math.ceil((z1 + DIG_HALF) / CELL)),
    ];
  }
  /** A crater with a raised rim. */
  crater(x: number, z: number, r: number, depth: number): DigBox {
    const R = r * 1.9,
      b = this.box(x - R, x + R, z - R, z + R);
    for (let j = b[2]; j <= b[3]; j++)
      for (let i = b[0]; i <= b[1]; i++)
        this.depth[j * (DIG_N + 1) + i]! += craterProfile(Math.hypot(at(i) - x, at(j) - z) / r, depth);
    return b;
  }
  /** Everything a sphere of radius `r` passes on its way from `a` to `b`. */
  cut(a: Vec3, b: Vec3, r: number): DigBox {
    const box = this.box(
        Math.min(a[0], b[0]) - r,
        Math.max(a[0], b[0]) + r,
        Math.min(a[2], b[2]) - r,
        Math.max(a[2], b[2]) + r,
      ),
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2],
      l2 = dx * dx + dz * dz + 1e-6;
    for (let j = box[2]; j <= box[3]; j++)
      for (let i = box[0]; i <= box[1]; i++) {
        const x = at(i),
          z = at(j),
          u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / l2)),
          d2 = (a[0] + dx * u - x) ** 2 + (a[2] + dz * u - z) ** 2;
        if (d2 >= r * r) continue;
        const k = j * (DIG_N + 1) + i,
          low = terrainHeight(x, z) - (a[1] + dy * u - Math.sqrt(r * r - d2));
        if (low > this.depth[k]!) this.depth[k] = Math.min(DEEPEST, low);
      }
    return box;
  }
  at(x: number, z: number): number {
    const u = (x + DIG_HALF) / CELL,
      v = (z + DIG_HALF) / CELL,
      i = Math.floor(u),
      j = Math.floor(v);
    if (i < 0 || j < 0 || i >= DIG_N || j >= DIG_N) return 0;
    const f = u - i,
      g = v - j,
      a = j * (DIG_N + 1) + i,
      d = this.depth;
    return (d[a]! * (1 - f) + d[a + 1]! * f) * (1 - g) + (d[a + DIG_N + 1]! * (1 - f) + d[a + DIG_N + 2]! * f) * g;
  }
  clear(): void {
    this.depth.fill(0);
  }
}
