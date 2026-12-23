import type { Quat, Vec3 } from './vec';

/** Numbers the simulation and the picture of the anime attacks must agree on. Metres, seconds. */

/** Kamehameha: a beam from the hands that goes where the player looks for as long as it lasts. */
export const BEAM = {
  /** Radius at the lowest and the highest charge. */
  r0: 0.62,
  r1: 1.15,
  /** How long it lasts at the lowest and the highest charge. */
  t0: 1.5,
  t1: 3.6,
  /** Speed of its front through air, and how far it bores in one step. */
  speed: 125,
  bite: 0.34,
  range: 185,
  /** The end of the beam runs after its front before that bursts. */
  tail: 0.24,
} as const;
export const beamRadius = (power: number): number => BEAM.r0 + (BEAM.r1 - BEAM.r0) * power;
/** It leaves the hands as a narrow jet and opens out on the first metres. */
export const beamWidth = (r: number, t: number): number => Math.min(r, 0.16 + 0.15 * t);
export const beamTime = (power: number): number => BEAM.t0 + (BEAM.t1 - BEAM.t0) * power;

/** Blue: a point everything falls towards, led by the player's view on a long leash. */
export const BLUE = {
  /** Radius of the core. */
  r: 0.55,
  /** Time until it pulls with full strength, shortest and longest life. */
  rise: 1.3,
  least: 1.6,
  most: 9,
  /** Everything loose within this distance is drawn in; masonry within `rip` comes apart. */
  reach: 14,
  rip: 4.4,
  /** Time it takes to crush what it holds before it lets go. */
  crush: 0.42,
  /** Shortest and longest leash. */
  near: 5,
  far: 26,
  /** Speed at which the ball of rubble is hurled away. */
  hurl: 23,
} as const;

/** Red: a small orb that turns into one enormous push. */
export const RED = { r: 0.16, speed: 62, life: 1.1, reach: 14, cone: 11 } as const;

/** Gate of Babylon: what comes out of the portals. */
export const BLADE = {
  /** Kinds of weapon, and the first one that goes off when it strikes. */
  kinds: 7,
  noble: 5,
  speed: 82,
  /** How long it stays where it struck, and how long it takes to turn into light. */
  stay: 6.5,
  fade: 1.1,
  /** Distance from the middle to the point. */
  tip: 0.62,
} as const;

/** Something made of light: an orb, a well or a beam. `r` is negative while it ends. */
export interface Light {
  id: number;
  kind: number;
  p: Vec3;
  /** Direction it points in. */
  d: Vec3;
  r: number;
  /** Seconds it has been drawn. */
  age: number;
  /** Material a beam bores into or -1, things a Blue holds. */
  extra: number;
}
/** A blade that is only just coming out of its portal. */
export interface Rising {
  p: Vec3;
  q: Quat;
  blade: number;
  /** Local z beyond which nothing is there yet. */
  cut: number;
}
