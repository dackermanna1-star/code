/** World-space lattices shared by GI, smoke, blast occlusion and audio occlusion. */

/** Region covered by voxels, probes and smoke (metres). */
export const WORLD_MIN = [-48, -4, -48] as const;
export const WORLD_SIZE = [96, 32, 96] as const;

export const VOXEL = 0.5;
export const VNX = 192,
  VNY = 64,
  VNZ = 192;

/** Empty-space skipping bricks: 4^3 voxels = 2 m. */
export const BRICK = 4;
export const BNX = VNX / BRICK,
  BNY = VNY / BRICK,
  BNZ = VNZ / BRICK;

export const PROBE = 1.5;
export const PNX = 64,
  PNY = 22,
  PNZ = 64;
export const PROBE_COUNT = PNX * PNY * PNZ;

/** Smoke simulation cells. */
export const SMOKE = 1;
export const SNX = 96,
  SNY = 32,
  SNZ = 96;

export const probeIndex = (x: number, y: number, z: number): number => x + PNX * (y + PNY * z);
export const voxelIndex = (x: number, y: number, z: number): number => x + VNX * (y + VNY * z);
