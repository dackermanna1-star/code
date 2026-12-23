import { BNX, BNY, BNZ, BRICK, VNX, VNY, VNZ, VOXEL, WORLD_MIN } from './grid';
import { Flag, Shape, type ElementStore } from './elements';
import { qrot } from './vec';

const MX = WORLD_MIN[0],
  MY = WORLD_MIN[1],
  MZ = WORLD_MIN[2];
const SOLID_AT = 4; // of 8 sub-samples

/** Voxel states. */
export const EMPTY = 0,
  SOLID = 1,
  PANE = 2;

/**
 * Occupancy of the static castle at 0.5 m. Elements are rasterised with 2x2x2
 * sub-samples into integer coverage, so removing one restores the grid exactly.
 */
export class VoxelGrid {
  readonly cov = new Uint8Array(VNX * VNY * VNZ);
  readonly occ = new Uint8Array(VNX * VNY * VNZ);
  readonly mat = new Uint8Array(VNX * VNY * VNZ);
  readonly brick = new Uint8Array(BNX * BNY * BNZ);

  /** Set by `trace`. */
  hitX = 0;
  hitY = 0;
  hitZ = 0;
  /** Face normal axis and sign of the last hit. */
  hitAxis = 0;
  hitSign = 0;
  /** Glass voxel crossed by the last ray, or -1. */
  paneVoxel = -1;

  /** Rasterise (sign = 1) or remove (sign = -1). Calls `touched` for voxels that changed state. */
  stamp(e: ElementStore, i: number, sign: 1 | -1, touched?: (v: number) => void): void {
    const f = e.flags[i]!;
    if (f & Flag.NoVoxel) return;
    const pane = (f & Flag.Pane) !== 0;
    const q0 = -e.quat[i * 4]!,
      q1 = -e.quat[i * 4 + 1]!,
      q2 = -e.quat[i * 4 + 2]!,
      q3 = e.quat[i * 4 + 3]!;
    const px = e.pos[i * 3]!,
      py = e.pos[i * 3 + 1]!,
      pz = e.pos[i * 3 + 2]!;
    // Thin parts (floorboards, doors) are inflated so they still close a voxel layer.
    const min = pane ? 0.13 : 0.26;
    const hx = Math.max(e.half[i * 3]!, min),
      hy = Math.max(e.half[i * 3 + 1]!, min),
      hz = Math.max(e.half[i * 3 + 2]!, min);
    const round = e.shape[i] === Shape.Cyl;
    // World AABB of the inflated box.
    const v = [0, 0, 0];
    let ex = 0,
      ey = 0,
      ez = 0;
    for (let k = 0; k < 3; k++) {
      qrot(v, 0, -q0, -q1, -q2, q3, k === 0 ? hx : 0, k === 1 ? hy : 0, k === 2 ? hz : 0);
      ex += Math.abs(v[0]!);
      ey += Math.abs(v[1]!);
      ez += Math.abs(v[2]!);
    }
    const x0 = Math.max(0, Math.floor((px - ex - MX) / VOXEL)),
      x1 = Math.min(VNX - 1, Math.floor((px + ex - MX) / VOXEL));
    const y0 = Math.max(0, Math.floor((py - ey - MY) / VOXEL)),
      y1 = Math.min(VNY - 1, Math.floor((py + ey - MY) / VOXEL));
    const z0 = Math.max(0, Math.floor((pz - ez - MZ) / VOXEL)),
      z1 = Math.min(VNZ - 1, Math.floor((pz + ez - MZ) / VOXEL));
    for (let z = z0; z <= z1; z++)
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          let c = 0;
          for (let s = 0; s < 8; s++) {
            const wx = MX + (x + (s & 1 ? 0.75 : 0.25)) * VOXEL - px,
              wy = MY + (y + (s & 2 ? 0.75 : 0.25)) * VOXEL - py,
              wz = MZ + (z + (s & 4 ? 0.75 : 0.25)) * VOXEL - pz;
            qrot(v, 0, q0, q1, q2, q3, wx, wy, wz);
            if (Math.abs(v[1]!) > hy) continue;
            if (round ? v[0]! * v[0]! + v[2]! * v[2]! <= hx * hx : Math.abs(v[0]!) <= hx && Math.abs(v[2]!) <= hz) c++;
          }
          if (!c) continue;
          const k = x + VNX * (y + VNY * z);
          if (pane) {
            if (this.occ[k] !== SOLID) {
              const next = sign > 0 ? PANE : EMPTY;
              if (this.occ[k] !== next) {
                this.setOcc(k, x, y, z, next);
                this.mat[k] = e.mat[i]!;
                touched?.(k);
              }
            }
            continue;
          }
          const n = Math.max(0, Math.min(255, this.cov[k]! + sign * c));
          this.cov[k] = n;
          if (sign > 0) this.mat[k] = e.mat[i]!;
          const now = n >= SOLID_AT ? SOLID : this.occ[k] === PANE ? PANE : EMPTY;
          if (now !== this.occ[k]) {
            this.setOcc(k, x, y, z, now);
            touched?.(k);
          }
        }
  }

  private setOcc(k: number, x: number, y: number, z: number, s: number): void {
    const b = (x >> 2) + BNX * ((y >> 2) + BNY * (z >> 2));
    if (this.occ[k] !== EMPTY) this.brick[b]!--;
    if (s !== EMPTY) this.brick[b]!++;
    this.occ[k] = s;
  }

  /** Fill everything below a height field with earth. */
  fillGround(height: (x: number, z: number) => number, mat: number): void {
    for (let z = 0; z < VNZ; z++)
      for (let x = 0; x < VNX; x++) {
        const h = height(MX + (x + 0.5) * VOXEL, MZ + (z + 0.5) * VOXEL);
        const top = Math.min(VNY, Math.floor((h - MY) / VOXEL + 0.35));
        for (let y = 0; y < top; y++) {
          const k = x + VNX * (y + VNY * z);
          this.cov[k] = Math.min(255, this.cov[k]! + 8);
          this.mat[k] = mat;
          if (this.occ[k] !== SOLID) this.setOcc(k, x, y, z, SOLID);
        }
      }
  }

  solidAt(x: number, y: number, z: number): boolean {
    const i = Math.floor((x - MX) / VOXEL),
      j = Math.floor((y - MY) / VOXEL),
      k = Math.floor((z - MZ) / VOXEL);
    if (i < 0 || j < 0 || k < 0 || i >= VNX || j >= VNY || k >= VNZ) return j < 0;
    return this.occ[i + VNX * (j + VNY * k)] === SOLID;
  }

  /**
   * First solid voxel along a ray; returns distance in metres or -1 when it escapes.
   * Bricks without content are skipped in one step.
   */
  trace(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxDist: number): number {
    const occ = this.occ,
      brick = this.brick;
    const px = (ox - MX) / VOXEL,
      py = (oy - MY) / VOXEL,
      pz = (oz - MZ) / VOXEL;
    const ix = 1 / (Math.abs(dx) < 1e-9 ? 1e-9 : dx),
      iy = 1 / (Math.abs(dy) < 1e-9 ? 1e-9 : dy),
      iz = 1 / (Math.abs(dz) < 1e-9 ? 1e-9 : dz);
    const sx = ix > 0 ? 1 : -1,
      sy = iy > 0 ? 1 : -1,
      sz = iz > 0 ? 1 : -1;
    const maxT = maxDist / VOXEL;
    let t = 0,
      axis = 1;
    // Enter the grid if the origin is outside.
    if (px < 0 || py < 0 || pz < 0 || px >= VNX || py >= VNY || pz >= VNZ) {
      const ax = ((sx > 0 ? 0 : VNX) - px) * ix,
        ay = ((sy > 0 ? 0 : VNY) - py) * iy,
        az = ((sz > 0 ? 0 : VNZ) - pz) * iz;
      const bx = ((sx > 0 ? VNX : 0) - px) * ix,
        by = ((sy > 0 ? VNY : 0) - py) * iy,
        bz = ((sz > 0 ? VNZ : 0) - pz) * iz;
      const tin = Math.max(ax, ay, az, 0),
        tout = Math.min(bx, by, bz);
      if (tin >= tout || tin > maxT) return -1;
      t = tin + 1e-4;
      axis = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2;
    }
    let x = Math.floor(px + dx * t),
      y = Math.floor(py + dy * t),
      z = Math.floor(pz + dz * t);
    let mx = ((sx > 0 ? x + 1 : x) - px) * ix,
      my = ((sy > 0 ? y + 1 : y) - py) * iy,
      mz = ((sz > 0 ? z + 1 : z) - pz) * iz;
    const tx = Math.abs(ix),
      ty = Math.abs(iy),
      tz = Math.abs(iz);
    this.paneVoxel = -1;
    for (let guard = 0; guard < 1024; guard++) {
      if (t > maxT || x < 0 || y < 0 || z < 0 || x >= VNX || y >= VNY || z >= VNZ) return -1;
      const bx = x >> 2,
        by = y >> 2,
        bz = z >> 2;
      if (brick[bx + BNX * (by + BNY * bz)] === 0) {
        const ex = ((sx > 0 ? bx + 1 : bx) * BRICK - px) * ix,
          ey = ((sy > 0 ? by + 1 : by) * BRICK - py) * iy,
          ez = ((sz > 0 ? bz + 1 : bz) * BRICK - pz) * iz;
        if (ex < ey && ex < ez) {
          t = ex;
          axis = 0;
          x = sx > 0 ? (bx + 1) * BRICK : bx * BRICK - 1;
          y = Math.min(by * BRICK + 3, Math.max(by * BRICK, Math.floor(py + dy * t)));
          z = Math.min(bz * BRICK + 3, Math.max(bz * BRICK, Math.floor(pz + dz * t)));
        } else if (ey < ez) {
          t = ey;
          axis = 1;
          y = sy > 0 ? (by + 1) * BRICK : by * BRICK - 1;
          x = Math.min(bx * BRICK + 3, Math.max(bx * BRICK, Math.floor(px + dx * t)));
          z = Math.min(bz * BRICK + 3, Math.max(bz * BRICK, Math.floor(pz + dz * t)));
        } else {
          t = ez;
          axis = 2;
          z = sz > 0 ? (bz + 1) * BRICK : bz * BRICK - 1;
          x = Math.min(bx * BRICK + 3, Math.max(bx * BRICK, Math.floor(px + dx * t)));
          y = Math.min(by * BRICK + 3, Math.max(by * BRICK, Math.floor(py + dy * t)));
        }
        mx = ((sx > 0 ? x + 1 : x) - px) * ix;
        my = ((sy > 0 ? y + 1 : y) - py) * iy;
        mz = ((sz > 0 ? z + 1 : z) - pz) * iz;
        continue;
      }
      const k = x + VNX * (y + VNY * z),
        o = occ[k];
      if (o !== EMPTY) {
        if (o === SOLID) {
          this.hitX = x;
          this.hitY = y;
          this.hitZ = z;
          this.hitAxis = axis;
          this.hitSign = axis === 0 ? -sx : axis === 1 ? -sy : -sz;
          return t * VOXEL;
        }
        this.paneVoxel = k;
      }
      if (mx < my) {
        if (mx < mz) {
          x += sx;
          t = mx;
          mx += tx;
          axis = 0;
        } else {
          z += sz;
          t = mz;
          mz += tz;
          axis = 2;
        }
      } else if (my < mz) {
        y += sy;
        t = my;
        my += ty;
        axis = 1;
      } else {
        z += sz;
        t = mz;
        mz += tz;
        axis = 2;
      }
    }
    return -1;
  }

  /** Metres of solid matter between two points (0 = clear line of sight). */
  thickness(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az,
      d = Math.hypot(dx, dy, dz);
    const n = Math.max(1, Math.ceil(d / (VOXEL * 0.6)));
    let c = 0;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (this.solidAt(ax + dx * t, ay + dy * t, az + dz * t)) c++;
    }
    return (c / n) * d;
  }
}
