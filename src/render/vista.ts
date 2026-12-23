import type * as THREE from 'three';
import { ground } from '../world/ground';
import type { UniformMap } from './gfx';
import type { Land } from './land';

export class Vista implements Land {
  readonly solids: THREE.Object3D[] = [];
  readonly shades: THREE.Object3D[] = [];
  constructor(_a: UniformMap, _b: UniformMap) {}
  height(x: number, z: number): number {
    return ground().height(x, z);
  }
  crater(): void {}
  cut(): void {}
  strip(): void {}
  reset(): void {}
  light(): void {}
  update(): void {}
}
