import type { PoseName } from './hands';
import { HOLDS } from './holds';
import { DRUM } from './models';
import type { Six } from './pose';

/** What a keyframe is measured from: the body, the weapon, the left hand, or one of the weapon's nodes. */
export type Anchor = 'view' | 'gun' | 'left' | number;
export interface HandKey {
  t: number;
  on: Anchor;
  at: Six;
  pose: PoseName;
}
export interface PartKey {
  t: number;
  on: Anchor;
  at: Six;
}
/**
 * One action. `gun` holds `[time, x, y, z, rx, ry, rz]` offsets from the current stance, `parts`
 * replace node transforms while the clip runs, `dials` are named scalars the weapon reads, and
 * `cues` fire sounds and state changes.
 */
export interface Clip {
  len: number;
  gun: number[][];
  left?: HandKey[];
  right?: HandKey[];
  parts?: Record<number, PartKey[]>;
  dials?: Record<string, number[][]>;
  cues: [number, string][];
}

const R = -Math.PI / 2,
  OFF: Six = [-0.3, -0.62, -0.28, 0.4, -0.2, 1.3],
  key = (t: number, on: Anchor, at: Six, pose: PoseName): HandKey => ({ t, on, at, pose });

// ------------------------------------------------------------------ rocket launcher
const rl = HOLDS.rpg.left,
  rr = HOLDS.rpg.right,
  SEAT = -0.182;
/** Left hand under the warhead's neck, in the round's space. */
const CARRY: Six = [-0.062, -0.052, -0.145, 0.05, -0.62, 2.45];
export const RPG_FIRE: Clip = {
  len: 0.42,
  gun: [[0, 0, 0, 0, 0, 0, 0]],
  right: [key(0, 'gun', rr.at, 'squeeze'), key(0.16, 'gun', rr.at, 'squeeze'), key(0.4, 'gun', rr.at, 'ready')],
  dials: {
    hammer: [
      [0, 1],
      [0.025, 0],
    ],
    trigger: [
      [0, 1],
      [0.15, 1],
      [0.24, 0],
    ],
  },
  cues: [[0.02, 'launch']],
};
export const RPG_RELOAD: Clip = {
  len: 3.0,
  gun: [
    [0, 0, 0, 0, 0, 0, 0],
    [0.32, -0.005, -0.03, 0.06, 0.07, 0.06, 0.05],
    [0.78, -0.035, -0.035, 0.24, 0.2, 0.34, 0.2],
    [1.34, -0.04, -0.03, 0.25, 0.21, 0.36, 0.22],
    [1.72, -0.035, -0.047, 0.285, 0.165, 0.34, 0.2],
    [1.86, -0.037, -0.035, 0.255, 0.2, 0.355, 0.2],
    [2.0, -0.037, -0.035, 0.253, 0.195, 0.35, 0.29],
    [2.44, -0.012, -0.03, 0.07, 0.05, 0.1, 0.07],
    [2.68, 0.004, -0.016, 0.012, 0.05, 0.015, 0.09],
    [2.98, 0, 0, 0, 0, 0, 0],
  ],
  left: [
    key(0, 'gun', rl.at, 'fist'),
    key(0.1, 'gun', rl.at, 'fist'),
    key(0.24, 'gun', [-0.08, -0.12, 0.22, 0.15, -0.15, R * -0.9], 'open'),
    key(0.52, 'view', OFF, 'relaxed'),
    key(0.64, 3, CARRY, 'tube'),
    key(2.0, 3, CARRY, 'tube'),
    key(2.14, 'gun', [-0.11, -0.08, -0.3, 0.05, -0.5, 2.1], 'open'),
    key(2.4, 'gun', [-0.1, -0.13, 0.05, 0.1, -0.3, 1.7], 'relaxed'),
    key(2.64, 'gun', rl.at, 'fist'),
  ],
  right: [
    key(0, 'gun', rr.at, 'ready'),
    key(2.4, 'gun', rr.at, 'ready'),
    key(2.56, 'gun', [0.029, -0.058, 0.102, -0.3, 0.05, R], 'cock'),
    key(2.76, 'gun', [0.029, -0.063, 0.106, -0.3, 0.05, R], 'cocked'),
    key(2.95, 'gun', rr.at, 'ready'),
  ],
  parts: {
    3: [
      { t: 0.55, on: 'view', at: [-0.36, -0.8, -0.62, 0.7, 0.1, -0.6] },
      { t: 1.0, on: 'gun', at: [-0.085, -0.075, SEAT - 0.53, 0.14, -0.1, -0.7] },
      { t: 1.3, on: 'gun', at: [0, 0, SEAT - 0.425, 0, 0, -0.6] },
      { t: 1.36, on: 'gun', at: [0, 0, SEAT - 0.41, 0, 0, -0.6] },
      { t: 1.74, on: 'gun', at: [0, 0, SEAT - 0.01, 0, 0, -0.6] },
      { t: 1.8, on: 'gun', at: [0, 0, SEAT - 0.008, 0, 0, -0.6] },
      { t: 1.98, on: 'gun', at: [0, 0, SEAT, 0, 0, 0] },
    ],
  },
  dials: {
    hammer: [
      [2.58, 0],
      [2.76, 1],
    ],
  },
  cues: [
    [0.08, 'cloth'],
    [0.5, 'pouch'],
    [0.7, 'fetch'],
    [1.34, 'slide'],
    [1.74, 'seat'],
    [1.97, 'lock'],
    [2.2, 'cloth'],
    [2.74, 'cock'],
  ],
};

// ------------------------------------------------------------------ revolver launcher
const ml = HOLDS.mgl.left,
  mr = HOLDS.mgl.right,
  GUARD: Six = [-0.079, 0.05, -0.26, -0.05, -0.12, -R * 0.95];
/** Round held from below by the fingers, and pushed home by the thumb. */
const CUP: Six = [-0.056, -0.044, 0.05, 0.22, -0.36, 2.15],
  PUSH: Six = [-0.052, -0.05, 0.106, 0.16, -0.36, 2.15];
export const MGL_FIRE: Clip = {
  len: 0.3,
  gun: [[0, 0, 0, 0, 0, 0, 0]],
  right: [key(0, 'gun', mr.at, 'squeeze'), key(0.12, 'gun', mr.at, 'squeeze'), key(0.28, 'gun', mr.at, 'trigger')],
  dials: {
    trigger: [
      [0, 1],
      [0.12, 1],
      [0.2, 0],
    ],
  },
  cues: [
    [0.012, 'launch'],
    [0.09, 'turn'],
  ],
};
/** Chamber position on the drum circle that faces the loading hand, in gun space with the front swung open. */
export const LOAD_ANGLE = 2.05,
  SWING = -1.55;
const PER = 0.5,
  FIRST = 1.32;
/** Swing open, tip out the empties, feed `empty.length` rounds one at a time, close. */
export function mglReload(
  empty: readonly number[],
  spent: boolean,
  hold: (chamber: number, back: number) => Six,
): Clip {
  const n = empty.length,
    begin = spent ? FIRST : 0.95,
    end = begin + n * PER,
    left: HandKey[] = [
      key(0, 2, ml.at, 'fist'),
      key(0.08, 2, ml.at, 'fist'),
      key(0.26, 2, GUARD, 'tube'),
      key(0.56, 2, GUARD, 'tube'),
      key(0.72, 'view', [-0.27, -0.2, -0.45, 0.25, -0.35, 0.7], 'open'),
      key(Math.max(0.86, begin - 0.22), 'view', OFF, 'pinch'),
    ],
    parts: Record<number, PartKey[]> = {};
  const gun: number[][] = [
      [0, 0, 0, 0, 0, 0, 0],
      [0.26, -0.012, 0.012, -0.012, 0.13, 0.02, 0.2],
      [0.54, -0.03, 0.03, -0.02, 0.16, 0.05, 0.05],
    ],
    cues: [number, string][] = [
      [0.05, 'cloth'],
      [0.24, 'latch'],
      [0.52, 'open'],
    ];
  if (spent) {
    gun.push([0.76, -0.035, 0.05, -0.02, 0.68, 0.06, 0], [0.98, -0.035, 0.045, -0.02, 0.62, 0.06, 0.02]);
    cues.push([0.72, 'eject']);
  }
  gun.push(
    [begin, 0.03, 0.055, -0.06, -0.13, 0.33, -0.04],
    [end, 0.03, 0.053, -0.06, -0.12, 0.33, -0.04],
    [end + 0.2, 0.0, 0.03, -0.03, -0.02, 0.12, 0.08],
    [end + 0.4, -0.008, 0.002, 0.0, 0.05, 0.02, 0.16],
    [end + 0.78, 0, 0, 0, 0, 0, 0],
  );
  const turn: number[][] = [[0, 0]];
  empty.forEach((c, i) => {
    const t = begin + i * PER,
      node = 4 + c,
      aside: Six = [-0.05, -0.04, 0.035, 0.2, -0.3, 0];
    parts[node] = [
      { t: t - 0.05, on: 'view', at: [-0.27, -0.55, -0.22, 0.5, -0.4, 0] },
      { t: t + 0.2, on: 'gun', at: hold(c, 0.1).map((v, k) => v + aside[k]! * 0.5) as unknown as Six },
      { t: t + 0.27, on: 'gun', at: hold(c, 0.075) },
      { t: t + 0.37, on: 'gun', at: hold(c, 0) },
    ];
    left.push(
      key(t - 0.02, node, CUP, 'pinch'),
      key(t + 0.26, node, CUP, 'pinch'),
      key(t + 0.37, node, PUSH, 'pinch'),
      key(t + 0.42, 'gun', hold(c, 0.02).map((v, k) => v + PUSH[k]!) as unknown as Six, 'pinch'),
    );
    if (i < n - 1) left.push(key(t + PER - 0.05, 'view', [-0.3, -0.5, -0.2, 0.4, -0.3, 1.9], 'pinch'));
    turn.push([t + 0.39, i], [t + 0.49, Math.min(i + 1, n - 1)]);
    cues.push([t + 0.04, 'pouch'], [t + 0.35, `insert:${c}`], [t + 0.44, 'click']);
  });
  left.push(key(end + 0.14, 2, GUARD, 'tube'), key(end + 0.42, 2, GUARD, 'tube'), key(end + 0.74, 2, ml.at, 'fist'));
  cues.push([end + 0.38, 'close'], [end + 0.62, 'cloth']);
  return {
    len: end + 0.8,
    gun,
    left,
    parts,
    right: [key(0, 'gun', mr.at, 'ready')],
    dials: {
      swing: [
        [0.3, 0],
        [0.54, 1],
        [end + 0.14, 1],
        [end + 0.38, 0],
      ],
      turn,
      loading: [
        [0.4, 0],
        [0.7, 1],
        [end + 0.05, 1],
        [end + 0.3, 0],
      ],
    },
    cues,
  };
}

// ------------------------------------------------------------------ hand grenade
const fr = HOLDS.frag.right,
  RING: Six = [-0.085, 0.052, 0.098, -0.05, -0.62, 0.95],
  AWAY: Six = [-0.24, -0.2, -0.24, 0.3, -0.35, 1.2];
export const COCKED: readonly number[] = [0.045, 0.085, 0.13, 0.62, -0.25, -0.35],
  LOW: readonly number[] = [0.03, -0.09, 0.1, -0.35, -0.15, 0.15];
export const FRAG_PRIME: Clip = {
  len: 0.62,
  gun: [
    [0, 0, 0, 0, 0, 0, 0],
    [0.2, -0.055, 0.02, 0.02, 0.05, 0.2, -0.1],
    [0.34, -0.05, 0.018, 0.02, 0.04, 0.16, -0.1],
    [0.62, ...COCKED],
  ],
  left: [
    key(0, 'view', OFF, 'relaxed'),
    key(0.2, 'gun', RING, 'pinch'),
    key(0.27, 'gun', RING, 'pinch'),
    key(0.4, 'view', AWAY, 'pinch'),
    key(0.62, 'view', OFF, 'pinch'),
  ],
  right: [key(0, 'gun', fr.at, 'ball')],
  parts: {
    2: [
      { t: 0, on: 'gun', at: [0, 0, 0, 0, 0, 0] },
      { t: 0.27, on: 'gun', at: [0, 0, 0, 0, 0, 0] },
      { t: 0.33, on: 'gun', at: [-0.05, 0.012, 0.012, 0, 0.3, 0.2] },
      { t: 0.38, on: 'left', at: [0.05, -0.084, -0.108, 0, 0.1, 0] },
    ],
  },
  cues: [
    [0.02, 'cloth'],
    [0.28, 'pin'],
  ],
};
const swing = (from: readonly number[], under: boolean): Clip => ({
  len: 0.62,
  gun: under
    ? [
        [0, ...from],
        [0.09, 0.02, -0.12, 0.13, -0.55, -0.1, 0.2],
        [0.2, -0.02, 0.0, -0.13, 0.35, 0.05, 0.1],
        [0.34, -0.05, 0.03, -0.14, 0.75, 0.1, 0],
        [0.6, 0.05, -0.5, 0.1, -0.2, 0, 0],
      ]
    : [
        [0, ...from],
        [0.07, 0.05, 0.1, 0.15, 0.8, -0.25, -0.4],
        [0.17, -0.05, 0.075, -0.17, -0.25, 0.1, 0.05],
        [0.3, -0.15, -0.14, -0.2, -1.05, 0.35, 0.5],
        [0.58, -0.05, -0.55, 0.05, -1.2, 0.2, 0.3],
      ],
  right: [
    key(0, 'gun', fr.at, 'ball'),
    key(0.14, 'gun', fr.at, 'ball'),
    key(0.21, 'gun', fr.at, 'open'),
    key(0.5, 'gun', fr.at, 'relaxed'),
  ],
  cues: [
    [0.03, 'swing'],
    [0.165, 'release'],
  ],
});
export const FRAG_OVER = swing(COCKED, false),
  FRAG_UNDER = swing(LOW, true);
/** Bring the next one up from the pouch. */
export const DRAW: Clip = {
  len: 0.4,
  gun: [
    [0, 0.02, -0.42, 0.1, -0.7, 0.1, 0.1],
    [0.26, 0.004, 0.012, 0, 0.07, 0, 0],
    [0.4, 0, 0, 0, 0, 0, 0],
  ],
  cues: [
    [0.03, 'pouch'],
    [0.22, 'cloth'],
  ],
};

// ------------------------------------------------------------------ sticky charge
export const STICKY_THROW: Clip = {
  ...swing([0, 0, 0, 0, 0, 0], false),
  len: 0.6,
  gun: [
    [0, 0, 0, 0, 0, 0, 0],
    [0.12, 0.05, 0.06, 0.12, 0.5, -0.2, -0.3],
    [0.22, -0.04, 0.06, -0.17, -0.2, 0.1, 0.05],
    [0.34, -0.12, -0.12, -0.2, -0.9, 0.3, 0.4],
    [0.58, -0.05, -0.55, 0.05, -1.1, 0.2, 0.3],
  ],
  right: [
    key(0, 'gun', HOLDS.sticky.right.at, 'slab'),
    key(0.17, 'gun', HOLDS.sticky.right.at, 'slab'),
    key(0.25, 'gun', HOLDS.sticky.right.at, 'open'),
    key(0.5, 'gun', HOLDS.sticky.right.at, 'relaxed'),
  ],
  cues: [
    [0.05, 'swing'],
    [0.21, 'release'],
  ],
};

// ------------------------------------------------------------------ Hollow Purple
/** Moments of the forming clip: the orbs light up, close in on each other, and are one. */
export const HOLLOW_TIMES = { blue: 0.24, red: 0.42, close: 0.98, merge: 1.56, ready: 1.95 } as const;
const HR = HOLDS.purple.right.at,
  HL = HOLDS.purple.left.at,
  /** Palms up beside the view, around the point where the orbs meet, and one palm pushing forward. */
  UP_R: Six = [0.215, -0.105, 0.13, 0.34, 0.3, -2.72],
  UP_L: Six = [-0.215, -0.105, 0.13, 0.34, -0.3, 2.72],
  IN_R: Six = [0.135, -0.055, 0.115, 0.3, 0.42, -1.95],
  IN_L: Six = [-0.135, -0.055, 0.115, 0.3, -0.42, 1.95],
  HUG_R: Six = [0.112, -0.05, 0.1, 0.34, 0.36, -1.72],
  HUG_L: Six = [-0.112, -0.05, 0.1, 0.34, -0.36, 1.72],
  BACK_R: Six = [0.13, -0.09, 0.2, 0.7, 0.4, -1.3],
  BACK_L: Six = [-0.14, -0.09, 0.19, 0.6, -0.4, 1.5],
  OUT_R: Six = [0.135, -0.105, -0.03, 1.12, 0.42, -0.3],
  OUT_L: Six = [-0.2, -0.17, 0.1, 0.8, -0.5, 1.2];
export const HOLLOW_FORM: Clip = {
  len: HOLLOW_TIMES.ready,
  gun: [
    [0, 0, 0, 0, 0, 0, 0],
    [0.35, 0, 0.012, 0, 0, 0, 0],
    [1.2, 0, 0, 0.015, 0, 0, 0],
    [1.54, 0, -0.004, 0.03, 0, 0, 0],
    [1.62, 0, 0.012, 0, 0, 0, 0],
    [1.95, 0, 0, 0, 0, 0, 0],
  ],
  right: [
    key(0, 'gun', HR, 'relaxed'),
    key(0.34, 'gun', UP_R, 'claw'),
    key(0.95, 'gun', UP_R, 'claw'),
    key(1.5, 'gun', IN_R, 'cup'),
    key(1.6, 'gun', UP_R.map((x, i) => x + (IN_R[i]! - x) * 0.72) as unknown as Six, 'claw'),
    key(1.95, 'gun', HUG_R, 'claw'),
  ],
  left: [
    key(0, 'gun', HL, 'relaxed'),
    key(0.28, 'gun', UP_L, 'claw'),
    key(0.95, 'gun', UP_L, 'claw'),
    key(1.5, 'gun', IN_L, 'cup'),
    key(1.6, 'gun', UP_L.map((x, i) => x + (IN_L[i]! - x) * 0.72) as unknown as Six, 'claw'),
    key(1.95, 'gun', HUG_L, 'claw'),
  ],
  cues: [
    [0.02, 'cloth'],
    [HOLLOW_TIMES.blue, 'purple.blue'],
    [HOLLOW_TIMES.red, 'purple.red'],
    [HOLLOW_TIMES.close, 'purple.rise'],
    [HOLLOW_TIMES.merge, 'merge'],
  ],
};
export const HOLLOW_HOLD: Clip = {
  len: 1e9,
  gun: [[0, 0, 0, 0, 0, 0, 0]],
  right: [key(0, 'gun', HUG_R, 'claw')],
  left: [key(0, 'gun', HUG_L, 'claw')],
  cues: [],
};
/** Seconds into the release at which the sphere leaves. */
export const HOLLOW_LEAVES = 0.17;
export const HOLLOW_FIRE: Clip = {
  len: 1.15,
  gun: [
    [0, 0, 0, 0, 0, 0, 0],
    [0.1, 0, 0, 0.05, 0, 0, 0],
    [0.2, 0, 0.01, -0.1, 0, 0, 0],
    [0.5, 0, 0, -0.07, 0, 0, 0],
    [0.85, 0, -0.01, 0, 0, 0, 0],
  ],
  right: [
    key(0, 'gun', HUG_R, 'claw'),
    key(0.09, 'gun', BACK_R, 'cup'),
    key(0.2, 'gun', OUT_R, 'push'),
    key(0.46, 'gun', OUT_R, 'push'),
    key(1.12, 'gun', HR, 'relaxed'),
  ],
  left: [
    key(0, 'gun', HUG_L, 'claw'),
    key(0.09, 'gun', BACK_L, 'claw'),
    key(0.24, 'gun', OUT_L, 'open'),
    key(0.6, 'gun', OUT_L, 'relaxed'),
    key(1.1, 'gun', HL, 'relaxed'),
  ],
  cues: [
    [0.02, 'swing'],
    [HOLLOW_LEAVES, 'release'],
    [0.7, 'cloth'],
  ],
};

// ------------------------------------------------------------------ Kamehameha
/** Hands meet, are drawn back to the hip, and from then on the light between them grows until `full`. */
export const KAME_TIMES = { lit: 0.42, back: 0.8, least: 0.95, full: 2.9 } as const;
const KR = HOLDS.kame.right.at,
  KL = HOLDS.kame.left.at,
  /** Held at the right hip, tilted so that the light shows between the fingers. */
  SIDE: readonly number[] = [0.175, -0.085, 0.075, 0.05, 0.42, -0.55],
  /** Palms facing each other, fingers bent around the ball. */
  CUP_R: Six = [0.098, -0.052, 0.098, 0.34, 0.34, -1.72],
  CUP_L: Six = [-0.098, -0.052, 0.098, 0.34, -0.34, 1.72],
  /** Both palms thrust forward, heels together. */
  PALM_R: Six = [0.074, -0.105, 0.035, 1.16, 0.3, -0.34],
  PALM_L: Six = [-0.074, -0.105, 0.035, 1.16, -0.3, 0.34],
  THRUST: readonly number[] = [0, -0.1, -0.075, 0.1, 0, 0];
export const KAME_CHARGE: Clip = {
  len: 1e9,
  gun: [
    [0, 0, 0, 0, 0, 0, 0],
    [0.3, 0, 0.012, -0.02, 0, 0, 0],
    [0.46, 0.01, 0.01, -0.015, 0, 0.03, -0.03],
    [KAME_TIMES.back, ...SIDE],
  ],
  right: [key(0, 'gun', KR, 'relaxed'), key(0.28, 'gun', CUP_R, 'claw')],
  left: [key(0, 'gun', KL, 'relaxed'), key(0.28, 'gun', CUP_L, 'claw')],
  cues: [
    [0.02, 'cloth'],
    [KAME_TIMES.lit, 'kame.lit'],
    [0.6, 'cloth'],
  ],
};
/** Seconds into the thrust at which the beam leaves. */
export const KAME_LEAVES = 0.16;
export const KAME_FIRE: Clip = {
  len: 0.34,
  gun: [
    [0, ...SIDE],
    [0.06, SIDE[0]! + 0.02, SIDE[1]! - 0.012, SIDE[2]! + 0.03, 0.05, 0.46, -0.6],
    [0.17, ...THRUST],
    [0.34, 0, -0.1, -0.055, 0.1, 0, 0],
  ],
  right: [key(0, 'gun', CUP_R, 'claw'), key(0.06, 'gun', CUP_R, 'claw'), key(0.17, 'gun', PALM_R, 'push')],
  left: [key(0, 'gun', CUP_L, 'claw'), key(0.06, 'gun', CUP_L, 'claw'), key(0.17, 'gun', PALM_L, 'push')],
  cues: [
    [0.01, 'swing'],
    [KAME_LEAVES, 'release'],
  ],
};
export const KAME_FLOW: Clip = {
  len: 1e9,
  gun: [[0, 0, -0.1, -0.055, 0.1, 0, 0]],
  right: [key(0, 'gun', PALM_R, 'push')],
  left: [key(0, 'gun', PALM_L, 'push')],
  cues: [],
};
export const KAME_END: Clip = {
  len: 0.95,
  gun: [
    [0, 0, -0.1, -0.055, 0.1, 0, 0],
    [0.12, 0, -0.06, 0.02, 0.05, 0, 0],
    [0.6, 0, -0.02, 0, 0, 0, 0],
    [0.95, 0, 0, 0, 0, 0, 0],
  ],
  right: [key(0, 'gun', PALM_R, 'push'), key(0.24, 'gun', PALM_R, 'open'), key(0.92, 'gun', KR, 'relaxed')],
  left: [key(0, 'gun', PALM_L, 'push'), key(0.24, 'gun', PALM_L, 'open'), key(0.9, 'gun', KL, 'relaxed')],
  cues: [[0.3, 'cloth']],
};

// ------------------------------------------------------------------ Blue and Red
const LR = HOLDS.limitless.right.at,
  LL = HOLDS.limitless.left.at,
  /** Palm up under a new light, then the arm stretched out with the palm towards it. */
  OFFER: Six = [0.17, -0.12, 0.09, 0.34, 0.26, -2.75],
  LEAD: Six = [0.175, -0.07, 0.0, 0.98, 0.22, -0.2],
  CLENCH: Six = [0.165, -0.085, 0.045, 0.7, 0.2, -0.45],
  CAST: Six = [0.15, -0.075, -0.05, 1.12, 0.3, -0.3],
  POINT: Six = [-0.115, -0.045, 0.045, 0.2, 0.26, 0.5],
  JERK: Six = [-0.125, -0.02, 0.095, 0.62, 0.2, 0.55];
export const BLUE_LEAVES = 0.36;
export const BLUE_CAST: Clip = {
  len: 0.5,
  gun: [[0, 0, 0, 0, 0, 0, 0]],
  right: [
    key(0, 'gun', LR, 'relaxed'),
    key(0.2, 'gun', OFFER, 'claw'),
    key(0.28, 'gun', OFFER, 'claw'),
    key(0.42, 'gun', LEAD, 'claw'),
  ],
  cues: [
    [0.02, 'cloth'],
    [0.08, 'blue.lit'],
    [BLUE_LEAVES, 'blue'],
  ],
};
export const BLUE_HOLD: Clip = {
  len: 1e9,
  gun: [[0, 0, 0, 0, 0, 0, 0]],
  right: [key(0, 'gun', LEAD, 'claw'), key(0.5, 'gun', LEAD, 'cup')],
  cues: [],
};
/** The fist closes on what Blue holds, then casts it away. */
export const BLUE_CRUSH: Clip = {
  len: 1.15,
  gun: [[0, 0, 0, 0, 0, 0, 0]],
  right: [
    key(0, 'gun', LEAD, 'cup'),
    key(0.2, 'gun', CLENCH, 'fist'),
    key(0.4, 'gun', CLENCH, 'fist'),
    key(0.5, 'gun', CAST, 'push'),
    key(0.7, 'gun', CAST, 'open'),
    key(1.12, 'gun', LR, 'relaxed'),
  ],
  cues: [[0.42, 'swing']],
};
export const RED_TIMES = { lit: 0.14, fire: 0.52 } as const;
/** Runs on its own while the other hand does something else. */
export const RED_SHOT: Clip = {
  len: 1.15,
  gun: [],
  left: [
    key(0, 'gun', LL, 'relaxed'),
    key(0.2, 'gun', POINT, 'point'),
    key(RED_TIMES.fire - 0.01, 'gun', POINT, 'point'),
    key(RED_TIMES.fire + 0.07, 'gun', JERK, 'point'),
    key(0.78, 'gun', JERK, 'point'),
    key(1.12, 'gun', LL, 'relaxed'),
  ],
  cues: [
    [0.02, 'cloth'],
    [RED_TIMES.lit, 'red.lit'],
    [RED_TIMES.fire, 'red'],
  ],
};

// ------------------------------------------------------------------ Gate of Babylon
const GR = HOLDS.gate.right.at,
  /** Palm turned up beside the view, the arm sweeping to the front, and raised to the sky. */
  BECKON: Six = [0.205, -0.075, 0.1, 0.5, 0.3, -2.6],
  COMMAND: Six = [0.185, -0.045, 0.0, 0.42, 0.24, -0.35],
  SKY: Six = [0.17, 0.05, 0.06, 1.35, 0.1, -0.1],
  FALL: Six = [0.15, -0.085, -0.03, -0.1, 0.22, -0.25];
export const GATE_OPEN: Clip = {
  len: 0.5,
  gun: [[0, 0, 0, 0, 0, 0, 0]],
  right: [
    key(0, 'gun', GR, 'relaxed'),
    key(0.24, 'gun', BECKON, 'open'),
    key(0.32, 'gun', BECKON, 'open'),
    key(0.48, 'gun', COMMAND, 'open'),
  ],
  cues: [
    [0.02, 'cloth'],
    [0.1, 'gate.open'],
    [0.34, 'swing'],
  ],
};
export const GATE_HOLD: Clip = {
  len: 1e9,
  gun: [[0, 0, 0, 0, 0, 0, 0]],
  right: [key(0, 'gun', COMMAND, 'open')],
  cues: [],
};
export const GATE_END: Clip = {
  len: 0.6,
  gun: [[0, 0, 0, 0, 0, 0, 0]],
  right: [key(0, 'gun', COMMAND, 'open'), key(0.58, 'gun', GR, 'relaxed')],
  cues: [[0.1, 'gate.close']],
};
/** Raise a hand to the sky and let everything come down. */
export const GATE_RAIN: Clip = {
  len: 1.75,
  gun: [[0, 0, 0, 0, 0, 0, 0]],
  right: [
    key(0, 'gun', GR, 'relaxed'),
    key(0.3, 'gun', SKY, 'open'),
    key(0.86, 'gun', SKY, 'open'),
    key(1.0, 'gun', FALL, 'open'),
    key(1.35, 'gun', FALL, 'open'),
    key(1.72, 'gun', GR, 'relaxed'),
  ],
  cues: [
    [0.02, 'cloth'],
    [0.24, 'gate.sky'],
    [0.88, 'swing'],
  ],
};
export const DRUM_Y = DRUM.y;
