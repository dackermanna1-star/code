import type * as THREE from 'three';
import type { TimeOfDay } from '../shared/atmosphere';
import type { Vec3 } from '../shared/vec';

/** The country around a building: drawn, never taken apart, at most dug into. */
export interface Land {
  /** Drawn into the g-buffer. */
  readonly solids: readonly THREE.Object3D[];
  /** Casts sun shadows. */
  readonly shades: readonly THREE.Object3D[];
  height(x: number, z: number): number;
  crater(x: number, z: number, r: number, depth: number): void;
  cut(a: Vec3, b: Vec3, r: number): void;
  /** Limit shadow casters to rows between two z coordinates. */
  strip(z0: number, z1: number): void;
  reset(): void;
  light(t: TimeOfDay): void;
  update(dt: number): void;
}
