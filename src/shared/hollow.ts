import { smoothstep } from './vec';

/** The Hollow Purple after it left the hands: metres, seconds. Simulation and picture use the same curve. */
export const HOLLOW = {
  /** Radius in the hands and at full size, and the distance over which it grows. */
  r0: 0.2,
  r1: 2.4,
  grow: 12,
  /** Speed at the start and later. */
  v0: 11,
  v1: 48,
  /** It bursts after this distance at the latest. */
  range: 210,
  /** Time it takes to fall into itself before it bursts. */
  implode: 0.3,
} as const;
/** Radius of what it erases after `s` metres. */
export const hollowRadius = (s: number): number =>
  HOLLOW.r0 + (HOLLOW.r1 - HOLLOW.r0) * smoothstep(0, HOLLOW.grow, s) + Math.max(0, s - 60) * 0.02;
export const hollowSpeed = (age: number): number => HOLLOW.v1 - (HOLLOW.v1 - HOLLOW.v0) * Math.exp(-age * 2.6);
