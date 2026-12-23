import { Mat } from '../shared/materials';
import { castleGround } from './terrain';

/** What lies under the building: nothing can destroy it. */
export interface Ground {
  /** Height of the untouched ground in metres. */
  height(x: number, z: number): number;
  /** Explosions dig craters into it. */
  soft: boolean;
  mat: number;
  /** Things that fall below this height are gone for good. */
  abyss: number;
  /** Outline of a level plate (x, z pairs, convex) used instead of a height field, and its top. */
  plate?: { outline: readonly (readonly [number, number])[]; top: number };
}
export const CASTLE_GROUND: Ground = { height: castleGround, soft: true, mat: Mat.Earth, abyss: -14 };

let active: Ground = CASTLE_GROUND;
/** Every thread chooses the ground of its map before it builds anything. */
export const useGround = (g: Ground): void => {
  active = g;
};
export const ground = (): Ground => active;
export const terrainHeight = (x: number, z: number): number => active.height(x, z);
