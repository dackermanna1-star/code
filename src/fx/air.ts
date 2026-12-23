import * as THREE from 'three';
import { dataTexture } from '../render/gfx';
import { SNX, SNY, SNZ, VNX, VNY, VNZ, VOXEL, voxelIndex, WORLD_MIN } from '../shared/grid';
import type { ElementStore } from '../shared/elements';
import { SOLID, VoxelGrid } from '../shared/voxels';
import { ground } from '../world/ground';

export const TILES = 8,
  ATLAS_W = SNX * TILES,
  ATLAS_H = SNZ * (SNY / TILES);
const [MX, MY, MZ] = WORLD_MIN;

/**
 * Where air can flow: openness of the three positive faces of every 1 m cell (rgb) and
 * whether the cell is under open sky (a). Kept up to date as walls come down.
 */
export class Air {
  readonly vox = new VoxelGrid();
  readonly texture: THREE.DataTexture;
  private readonly d = new Uint8Array(ATLAS_W * ATLAS_H * 4);
  private dirty: [number, number, number, number, number, number] | null = null;
  private since = 0;

  constructor(private readonly e: ElementStore) {
    this.texture = dataTexture(this.d, ATLAS_W, ATLAS_H, 'rgba8');
    this.rebuild();
  }
  /** Start over from the undamaged castle in the element store. */
  rebuild(): void {
    const { e, vox } = this;
    vox.cov.fill(0);
    vox.occ.fill(0);
    vox.mat.fill(0);
    vox.brick.fill(0);
    const g = ground();
    vox.fillGround(g.height, g.mat);
    for (let i = 0; i < e.n; i++) if (e.body[i] === 0) vox.stamp(e, i, 1);
    this.cells(0, 0, 0, SNX - 1, SNY - 1, SNZ - 1);
    this.texture.needsUpdate = true;
    this.dirty = null;
  }
  /** Take out elements that left the static castle. Call before the store is changed. */
  lose(ids: ArrayLike<number>): void {
    const { e, vox } = this;
    let b = this.dirty;
    for (let k = 0; k < ids.length; k++) {
      const i = ids[k]!;
      if (e.body[i] !== 0) continue;
      vox.stamp(e, i, -1, (v) => {
        const x = (v % VNX) >> 1,
          y = (Math.floor(v / VNX) % VNY) >> 1,
          z = Math.floor(v / (VNX * VNY)) >> 1;
        if (!b) b = [x, y, z, x, y, z];
        else {
          b[0] = Math.min(b[0], x);
          b[1] = Math.min(b[1], y);
          b[2] = Math.min(b[2], z);
          b[3] = Math.max(b[3], x);
          b[4] = Math.max(b[4], y);
          b[5] = Math.max(b[5], z);
        }
      });
    }
    this.dirty = b;
  }
  update(now: number): void {
    if (!this.dirty || now - this.since < 150) return;
    this.since = now;
    const b = this.dirty;
    this.dirty = null;
    this.cells(
      Math.max(0, b[0] - 1),
      0,
      Math.max(0, b[2] - 1),
      Math.min(SNX - 1, b[3]),
      Math.min(SNY - 1, b[4]),
      Math.min(SNZ - 1, b[5]),
    );
    this.texture.needsUpdate = true;
  }
  private cells(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    const { d } = this,
      occ = this.vox.occ,
      S = (x: number, y: number, z: number): number =>
        x < VNX && y < VNY && z < VNZ && occ[voxelIndex(x, y, z)] === SOLID ? 0 : 1;
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++)
        for (let y = Math.max(y1, y0); y >= y0; y--) {
          const X = x * 2,
            Y = y * 2,
            Z = z * 2;
          let px = 0,
            py = 0,
            pz = 0;
          for (let a = 0; a < 2; a++)
            for (let b = 0; b < 2; b++) {
              px += S(X + 1, Y + a, Z + b) & S(X + 2, Y + a, Z + b);
              py += S(X + a, Y + 1, Z + b) & S(X + a, Y + 2, Z + b);
              pz += S(X + a, Y + b, Z + 1) & S(X + a, Y + b, Z + 2);
            }
          const o = this.index(x, y, z);
          d[o] = px * 63.75;
          d[o + 1] = py * 63.75;
          d[o + 2] = pz * 63.75;
          const above = y === SNY - 1 ? 255 : d[this.index(x, y + 1, z) + 3]!;
          d[o + 3] = py >= 2 && above > 100 ? 255 : 0;
        }
  }
  private index(x: number, y: number, z: number): number {
    return ((y & 7) * SNX + x + ((y >> 3) * SNZ + z) * ATLAS_W) * 4;
  }
  /** 1 under open sky, else 0. */
  outdoors(x: number, y: number, z: number): number {
    const i = Math.floor(x - MX),
      j = Math.floor(y - MY),
      k = Math.floor(z - MZ);
    if (i < 0 || j < 0 || k < 0 || i >= SNX || j >= SNY || k >= SNZ) return 1;
    return this.d[this.index(i, j, k) + 3]! > 100 ? 1 : 0;
  }
  solid(x: number, y: number, z: number): boolean {
    const i = Math.floor((x - MX) / VOXEL),
      j = Math.floor((y - MY) / VOXEL),
      k = Math.floor((z - MZ) / VOXEL);
    return i >= 0 && j >= 0 && k >= 0 && i < VNX && j < VNY && k < VNZ && this.vox.occ[voxelIndex(i, j, k)] === SOLID;
  }
}
