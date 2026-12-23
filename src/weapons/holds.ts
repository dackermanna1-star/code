import type { PoseName } from './hands';
import type { Six } from './pose';

const R = -Math.PI / 2;
/** Where a hand rests on a weapon: hand transform in the weapon's space, and finger shape. */
export interface Hold {
  at: Six;
  pose: PoseName;
}
/** Weapon placement in view space for each stance, and elbows (view space). */
export interface Stance {
  hip: Six;
  aim: Six;
  run: Six;
  low: Six;
  right: Hold;
  left: Hold;
  elbowR: readonly [number, number, number];
  elbowL: readonly [number, number, number];
}

/** Detonator in the left hand's (unmirrored) space. */
export const REMOTE: Six = [-0.004, -0.031, -0.071, -1.45, -Math.PI / 2, 0];

export const HOLDS = {
  rpg: {
    hip: [0.19, -0.16, -0.43, 0.035, 0.105, 0.05],
    aim: [0.05, -0.064, -0.3, 0, 0, 0],
    run: [0.1, -0.235, -0.36, 0.34, 0.5, 0.16],
    low: [0.2, -0.62, -0.3, -0.7, 0.35, 0.2],
    right: { at: [0.0315, -0.0735, 0.0955, -0.24, 0.05, R], pose: 'ready' },
    left: { at: [-0.0335, -0.093, 0.2, 0.1, -0.12, -R], pose: 'fist' },
    elbowR: [0.34, -0.5, 0.02],
    elbowL: [-0.22, -0.52, 0.05],
  },
  mgl: {
    hip: [0.125, -0.19, -0.27, 0.02, 0.045, -0.02],
    aim: [0, -0.147, -0.155, 0, 0, 0],
    run: [0.07, -0.24, -0.24, 0.3, 0.62, 0.3],
    low: [0.16, -0.6, -0.2, -0.8, 0.3, 0.2],
    right: { at: [0.034, -0.024, 0.0955, -0.24, 0.05, R], pose: 'ready' },
    left: { at: [-0.0345, -0.021, -0.238, -0.1, -0.03, -R], pose: 'fist' },
    elbowR: [0.33, -0.44, 0.08],
    elbowL: [-0.3, -0.46, -0.02],
  },
  frag: {
    hip: [0.15, -0.118, -0.37, 0.12, 0.25, 0.06],
    aim: [0.15, -0.118, -0.37, 0.12, 0.25, 0.06],
    run: [0.2, -0.24, -0.3, 0.2, 0.2, 0.1],
    low: [0.22, -0.55, -0.22, -0.3, 0.1, 0.1],
    right: { at: [0.052, -0.022, 0.082, 0.25, 0.42, -1.25], pose: 'ball' },
    left: { at: [-0.1, -0.2, 0.05, 0.3, -0.5, 1.1], pose: 'relaxed' },
    elbowR: [0.33, -0.44, 0.02],
    elbowL: [-0.32, -0.46, 0.0],
  },
  sticky: {
    hip: [0.155, -0.135, -0.38, 0.28, 0.25, 0.08],
    aim: [0.155, -0.135, -0.38, 0.28, 0.25, 0.08],
    run: [0.2, -0.25, -0.3, 0.3, 0.4, 0.2],
    low: [0.22, -0.55, -0.22, -0.3, 0.1, 0.1],
    right: { at: [0.045, -0.006, 0.085, 0.05, 0.45, -2.55], pose: 'slab' },
    left: { at: [-0.31, 0.03, 0.03, 0.15, -0.75, 1.75], pose: 'clack' },
    elbowR: [0.33, -0.44, 0.02],
    elbowL: [-0.32, -0.46, 0.02],
  },
  /** Nothing is held: this is the point between the hands where the sphere forms. */
  purple: {
    hip: [0, -0.07, -0.5, 0, 0, 0],
    aim: [0, -0.07, -0.5, 0, 0, 0],
    run: [0.02, -0.2, -0.42, 0.1, 0.1, 0.05],
    low: [0, -0.55, -0.35, 0, 0, 0],
    right: { at: [0.2, -0.15, 0.16, 0.3, 0.32, -1.75], pose: 'relaxed' },
    left: { at: [-0.2, -0.16, 0.17, 0.26, -0.36, 1.7], pose: 'relaxed' },
    elbowR: [0.36, -0.46, 0.02],
    elbowL: [-0.36, -0.46, 0.02],
  },
  /** The point between the cupped hands. */
  kame: {
    hip: [0, -0.07, -0.5, 0, 0, 0],
    aim: [0, -0.07, -0.5, 0, 0, 0],
    run: [0.02, -0.2, -0.42, 0.1, 0.1, 0.05],
    low: [0, -0.55, -0.35, 0, 0, 0],
    right: { at: [0.2, -0.15, 0.16, 0.3, 0.32, -1.75], pose: 'relaxed' },
    left: { at: [-0.2, -0.16, 0.17, 0.26, -0.36, 1.7], pose: 'relaxed' },
    elbowR: [0.36, -0.46, 0.02],
    elbowL: [-0.36, -0.46, 0.02],
  },
  /** Blue is led by the right palm, Red leaves the left index finger. */
  limitless: {
    hip: [0, -0.07, -0.48, 0, 0, 0],
    aim: [0, -0.07, -0.48, 0, 0, 0],
    run: [0.02, -0.2, -0.42, 0.1, 0.1, 0.05],
    low: [0, -0.55, -0.35, 0, 0, 0],
    right: { at: [0.21, -0.15, 0.15, 0.32, 0.28, -1.9], pose: 'relaxed' },
    left: { at: [-0.21, -0.165, 0.16, 0.26, -0.3, 1.6], pose: 'relaxed' },
    elbowR: [0.36, -0.46, 0.02],
    elbowL: [-0.36, -0.46, 0.02],
  },
  /** Nothing but a gesture. */
  gate: {
    hip: [0, -0.07, -0.5, 0, 0, 0],
    aim: [0, -0.07, -0.5, 0, 0, 0],
    run: [0.02, -0.2, -0.42, 0.1, 0.1, 0.05],
    low: [0, -0.55, -0.35, 0, 0, 0],
    right: { at: [0.215, -0.16, 0.14, 0.3, 0.3, -1.6], pose: 'relaxed' },
    left: { at: [-0.23, -0.22, 0.17, 0.26, -0.3, 1.5], pose: 'relaxed' },
    elbowR: [0.36, -0.46, 0.02],
    elbowL: [-0.36, -0.46, 0.02],
  },
} satisfies Record<string, Stance>;
export type WeaponId = keyof typeof HOLDS;
