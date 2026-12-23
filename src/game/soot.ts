import * as THREE from 'three';
import { data3D } from '../render/gfx';
import { WORLD_MIN } from '../shared/grid';
import type { VoxelGrid } from '../shared/voxels';
import type { Vec3 } from '../shared/vec';

const NX = 96,
  NY = 32,
  NZ = 96;
/** World-space volume of soot deposits: explosions and fires blacken every surface around them. */
export class Soot {
  private readonly d = new Uint8Array(NX * NY * NZ);
  readonly texture: THREE.Data3DTexture;
  private dirty = false;
  private at = 0;
  constructor() {
    this.texture = data3D(this.d, NX, NY, NZ, 'r8');
  }
  add(p: Vec3, r: number, amount: number, vox?: VoxelGrid): void {
    const lo = [0, 1, 2].map((c) => Math.max(0, Math.floor(p[c]! - r - WORLD_MIN[c]!))),
      hi = [NX, NY, NZ].map((n, c) => Math.min(n - 1, Math.ceil(p[c]! + r - WORLD_MIN[c]!)));
    for (let z = lo[2]!; z <= hi[2]!; z++)
      for (let y = lo[1]!; y <= hi[1]!; y++)
        for (let x = lo[0]!; x <= hi[0]!; x++) {
          const wx = WORLD_MIN[0] + x + 0.5,
            wy = WORLD_MIN[1] + y + 0.5,
            wz = WORLD_MIN[2] + z + 0.5,
            d = Math.hypot(wx - p[0], wy - p[1], wz - p[2]) / r;
          if (d >= 1) continue;
          let a = amount * (1 - d * d) ** 1.5;
          if (vox && a > 0.02 && vox.thickness(p[0], p[1], p[2], wx, wy, wz) > 1.4) a *= 0.12;
          const k = x + NX * (y + NY * z);
          this.d[k] = Math.min(255, this.d[k]! + a * 255);
        }
    this.dirty = true;
  }
  flush(now: number): void {
    if (this.dirty && now - this.at > 50) {
      this.dirty = false;
      this.at = now;
      this.texture.needsUpdate = true;
    }
  }
  clear(): void {
    this.d.fill(0);
    this.texture.needsUpdate = true;
  }
}
