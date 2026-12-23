import { BNX, BNY, BNZ, BRICK, VNX, VNY, VNZ, VOXEL, WORLD_MIN } from '../shared/grid';
import type { ElementStore } from '../shared/elements';
import { qrotv, type Quat, type Vec3 } from '../shared/vec';
import { SOLID, type VoxelGrid } from '../shared/voxels';

const [MX, MY, MZ] = WORLD_MIN;
const BRICK_M = BRICK * VOXEL;
/** Frames a brick stays visible after a ray went through it. */
const MEMORY = 110;
/** Rays in the first frame after a cut, when nothing is known yet. */
const FLOOD = 14000;

/** Gap in a wall that is narrower than a voxel: window, arrow slit. */
export interface Hole {
  pos: Vec3;
  quat: Quat;
  half: Vec3;
}

/**
 * Finds out which parts of the castle can be seen by sending a few hundred rays per frame
 * through its voxels. Every 2 m brick a ray passes counts as visible for the next second or
 * two. Matter only hides things where it certainly fills its voxel, so mistakes are on the
 * side of drawing too much.
 */
export class Sight {
  /** 1 where a voxel stops the eye, and how many of those each brick holds. */
  private readonly wall = new Uint8Array(VNX * VNY * VNZ);
  private readonly count = new Uint8Array(BNX * BNY * BNZ);
  private readonly seen = new Int32Array(BNX * BNY * BNZ);
  private frame = MEMORY * 2;
  private n = 0;
  private readonly last: Vec3 = [1e9, 0, 0];
  private readonly drift: Vec3 = [0, 0, 0];
  private blind = true;
  /** Nothing seen before this frame counts any more. */
  private floor = 0;
  rays = 700;

  constructor(
    vox: VoxelGrid,
    private readonly holes: readonly Hole[],
  ) {
    this.rebuild(vox);
  }

  /** Start over from an undamaged castle. */
  rebuild(vox: VoxelGrid): void {
    const { wall, count } = this;
    for (let k = 0; k < wall.length; k++) wall[k] = vox.occ[k] === SOLID && vox.cov[k]! >= 7 ? 1 : 0;
    count.fill(0);
    for (let z = 0, k = 0; z < VNZ; z++)
      for (let y = 0; y < VNY; y++)
        for (let x = 0; x < VNX; x++, k++) if (wall[k]) count[(x >> 2) + BNX * ((y >> 2) + BNY * (z >> 2))]!++;
    for (const h of this.holes) this.carve(h.pos, h.quat, h.half);
    this.reset();
  }

  /** Elements are about to leave the castle: what they filled no longer hides anything. */
  open(e: ElementStore, ids: ArrayLike<number>): void {
    for (let k = 0; k < ids.length; k++) {
      const i = ids[k]!;
      if (e.body[i] !== 0) continue;
      this.carve(
        [e.pos[i * 3]!, e.pos[i * 3 + 1]!, e.pos[i * 3 + 2]!],
        [e.quat[i * 4]!, e.quat[i * 4 + 1]!, e.quat[i * 4 + 2]!, e.quat[i * 4 + 3]!],
        [e.half[i * 3]!, e.half[i * 3 + 1]!, e.half[i * 3 + 2]!],
      );
    }
  }

  /** Forget everything after a jump of the camera. */
  reset(): void {
    this.blind = true;
  }

  /** Clear every voxel touched by a box. */
  private carve(p: Vec3, q: Quat, h: Vec3): void {
    const ax = qrotv(q, [h[0], 0, 0]),
      ay = qrotv(q, [0, h[1], 0]),
      az = qrotv(q, [0, 0, h[2]]);
    const lo: number[] = [],
      hi: number[] = [],
      size = [VNX, VNY, VNZ];
    for (let c = 0; c < 3; c++) {
      const ext = Math.abs(ax[c]!) + Math.abs(ay[c]!) + Math.abs(az[c]!),
        o = WORLD_MIN[c]!;
      lo.push(Math.max(0, Math.floor((p[c]! - ext - o) / VOXEL)));
      hi.push(Math.min(size[c]! - 1, Math.floor((p[c]! + ext - o) / VOXEL)));
    }
    const l = [1 / (h[0] || 1e-3), 1 / (h[1] || 1e-3), 1 / (h[2] || 1e-3)],
      pad = VOXEL * 0.6;
    for (let z = lo[2]!; z <= hi[2]!; z++)
      for (let y = lo[1]!; y <= hi[1]!; y++)
        for (let x = lo[0]!; x <= hi[0]!; x++) {
          const k = x + VNX * (y + VNY * z);
          if (!this.wall[k]) continue;
          const dx = MX + (x + 0.5) * VOXEL - p[0],
            dy = MY + (y + 0.5) * VOXEL - p[1],
            dz = MZ + (z + 0.5) * VOXEL - p[2];
          const u = (dx * ax[0]! + dy * ax[1]! + dz * ax[2]!) * l[0]!,
            v = (dx * ay[0]! + dy * ay[1]! + dz * ay[2]!) * l[1]!,
            w = (dx * az[0]! + dy * az[1]! + dz * az[2]!) * l[2]!;
          if (Math.abs(u) > h[0] + pad || Math.abs(v) > h[1] + pad || Math.abs(w) > h[2] + pad) continue;
          this.wall[k] = 0;
          this.count[(x >> 2) + BNX * ((y >> 2) + BNY * (z >> 2))]!--;
        }
  }

  /**
   * Look around from the eye. `right`, `up` and `fwd` span the view, `tx` and `ty` are the
   * tangents of its half angles.
   */
  update(eye: Vec3, right: Vec3, up: Vec3, fwd: Vec3, tx: number, ty: number): void {
    const f = ++this.frame,
      jump = Math.hypot(eye[0] - this.last[0], eye[1] - this.last[1], eye[2] - this.last[2]);
    for (let c = 0; c < 3; c++) {
      this.drift[c] = jump > 2 ? 0 : this.drift[c]! * 0.8 + (eye[c]! - this.last[c]!) * 0.2;
      this.last[c] = eye[c]!;
    }
    const cut = this.blind || jump > 6,
      n = cut ? FLOOD : this.rays;
    if (cut) this.floor = f;
    this.blind = false;
    const wx = tx * 1.12,
      wy = ty * 1.12;
    for (let i = 0; i < n; i++) {
      // Low-discrepancy directions: most inside a slightly enlarged view, every third anywhere.
      const k = this.n++,
        a = (k * 0.7548776662466927) % 1,
        b = (k * 0.5698402909980532) % 1;
      let dx: number, dy: number, dz: number;
      if (k % 3) {
        const u = (a * 2 - 1) * wx,
          v = (b * 2 - 1) * wy;
        dx = fwd[0] + right[0] * u + up[0] * v;
        dy = fwd[1] + right[1] * u + up[1] * v;
        dz = fwd[2] + right[2] * u + up[2] * v;
      } else {
        const y = a * 2 - 1,
          r = Math.sqrt(1 - y * y),
          t = b * 6.283185307;
        dx = Math.cos(t) * r;
        dy = y;
        dz = Math.sin(t) * r;
      }
      // Half of the rays start where the eye will be a moment from now.
      const s = k & 1 ? 14 : 0;
      this.ray(eye[0] + this.drift[0] * s, eye[1] + this.drift[1] * s, eye[2] + this.drift[2] * s, dx, dy, dz, f);
    }
    this.n %= 1 << 24;
  }

  /** Mark all bricks from the eye to the first wall. */
  private ray(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, f: number): void {
    const { wall, count, seen } = this;
    const px = (ox - MX) / VOXEL,
      py = (oy - MY) / VOXEL,
      pz = (oz - MZ) / VOXEL;
    if (px < 0 || py < 0 || pz < 0 || px >= VNX || py >= VNY || pz >= VNZ) {
      this.outside(px, py, pz, dx, dy, dz, f);
      return;
    }
    this.walk(px, py, pz, dx, dy, dz, f, wall, count, seen);
  }
  /** Rays that start outside the lattice enter it first. */
  private outside(px: number, py: number, pz: number, dx: number, dy: number, dz: number, f: number): void {
    let t0 = 0,
      t1 = 1e9;
    const p = [px, py, pz],
      d = [dx, dy, dz],
      n = [VNX, VNY, VNZ];
    for (let c = 0; c < 3; c++) {
      if (Math.abs(d[c]!) < 1e-9) {
        if (p[c]! < 0 || p[c]! >= n[c]!) return;
        continue;
      }
      const a = -p[c]! / d[c]!,
        b = (n[c]! - p[c]!) / d[c]!;
      t0 = Math.max(t0, Math.min(a, b));
      t1 = Math.min(t1, Math.max(a, b));
    }
    if (t0 >= t1) return;
    t0 += 1e-3;
    this.walk(px + dx * t0, py + dy * t0, pz + dz * t0, dx, dy, dz, f, this.wall, this.count, this.seen);
  }
  private walk(
    px: number,
    py: number,
    pz: number,
    dx: number,
    dy: number,
    dz: number,
    f: number,
    wall: Uint8Array,
    count: Uint8Array,
    seen: Int32Array,
  ): void {
    const ix = 1 / (Math.abs(dx) < 1e-9 ? 1e-9 : dx),
      iy = 1 / (Math.abs(dy) < 1e-9 ? 1e-9 : dy),
      iz = 1 / (Math.abs(dz) < 1e-9 ? 1e-9 : dz);
    const sx = ix > 0 ? 1 : -1,
      sy = iy > 0 ? 1 : -1,
      sz = iz > 0 ? 1 : -1,
      tx = Math.abs(ix),
      ty = Math.abs(iy),
      tz = Math.abs(iz);
    // Walk bricks; inside bricks with walls walk voxels. Directions are not normalised.
    const near = 1.7 / Math.hypot(dx, dy, dz);
    let bx = Math.floor(px / BRICK),
      by = Math.floor(py / BRICK),
      bz = Math.floor(pz / BRICK),
      t = 0;
    let mx = ((sx > 0 ? bx + 1 : bx) * BRICK - px) * ix,
      my = ((sy > 0 ? by + 1 : by) * BRICK - py) * iy,
      mz = ((sz > 0 ? bz + 1 : bz) * BRICK - pz) * iz;
    while (bx >= 0 && by >= 0 && bz >= 0 && bx < BNX && by < BNY && bz < BNZ) {
      const b = bx + BNX * (by + BNY * bz),
        end = mx < my ? (mx < mz ? mx : mz) : my < mz ? my : mz;
      seen[b] = f;
      if (count[b]) {
        let x = Math.min(bx * BRICK + 3, Math.max(bx * BRICK, Math.floor(px + dx * t))),
          y = Math.min(by * BRICK + 3, Math.max(by * BRICK, Math.floor(py + dy * t))),
          z = Math.min(bz * BRICK + 3, Math.max(bz * BRICK, Math.floor(pz + dz * t)));
        let vx = ((sx > 0 ? x + 1 : x) - px) * ix,
          vy = ((sy > 0 ? y + 1 : y) - py) * iy,
          vz = ((sz > 0 ? z + 1 : z) - pz) * iz,
          u = t;
        for (;;) {
          // Close to a wall the eye can be inside a voxel that counts as solid.
          if (u > near && wall[x + VNX * (y + VNY * z)]) return;
          if (vx < vy) {
            if (vx < vz) {
              u = vx;
              x += sx;
              vx += tx;
            } else {
              u = vz;
              z += sz;
              vz += tz;
            }
          } else if (vy < vz) {
            u = vy;
            y += sy;
            vy += ty;
          } else {
            u = vz;
            z += sz;
            vz += tz;
          }
          if (u >= end - 1e-6 || x >> 2 !== bx || y >> 2 !== by || z >> 2 !== bz) break;
        }
      }
      t = end;
      if (mx < my) {
        if (mx < mz) {
          bx += sx;
          mx += tx * BRICK;
        } else {
          bz += sz;
          mz += tz * BRICK;
        }
      } else if (my < mz) {
        by += sy;
        my += ty * BRICK;
      } else {
        bz += sz;
        mz += tz * BRICK;
      }
    }
  }

  /** Could any part of this box have been in view lately? Boxes outside the lattice always can. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
    const a0 = Math.floor((x0 - MX) / BRICK_M),
      b0 = Math.floor((y0 - MY) / BRICK_M),
      c0 = Math.floor((z0 - MZ) / BRICK_M),
      a1 = Math.floor((x1 - MX) / BRICK_M),
      b1 = Math.floor((y1 - MY) / BRICK_M),
      c1 = Math.floor((z1 - MZ) / BRICK_M);
    if (a0 < 0 || c0 < 0 || b1 >= BNY || a1 >= BNX || c1 >= BNZ) return true;
    const { seen } = this,
      since = Math.max(this.floor, this.frame - MEMORY);
    for (let c = c0; c <= c1; c++)
      for (let b = Math.max(0, b0); b <= b1; b++) {
        const o = BNX * (b + BNY * c);
        for (let a = a0; a <= a1; a++) if (seen[o + a]! >= since) return true;
      }
    return false;
  }
}
