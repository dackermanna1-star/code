/** Right-hand skeleton in the rest pose. Wrist at the origin, fingers along -z, palm down, thumb towards -x. Metres. */
export type V3 = readonly [number, number, number];

export interface Finger {
  base: V3;
  /** Yaw and pitch of the straight finger. */ yaw: number;
  pitch: number;
  len: V3;
  r: readonly [number, number, number, number];
}
/** index, middle, ring, little, thumb */
export const FINGERS: readonly Finger[] = [
  {
    base: [-0.029, 0.002, -0.093],
    yaw: 0.1,
    pitch: 0,
    len: [0.045, 0.027, 0.021],
    r: [0.0118, 0.0106, 0.0099, 0.0086],
  },
  {
    base: [-0.0085, 0.005, -0.098],
    yaw: 0.02,
    pitch: 0,
    len: [0.05, 0.031, 0.022],
    r: [0.0121, 0.0109, 0.0101, 0.0088],
  },
  {
    base: [0.0125, 0.003, -0.0935],
    yaw: -0.07,
    pitch: 0,
    len: [0.046, 0.029, 0.022],
    r: [0.0115, 0.0104, 0.0097, 0.0085],
  },
  {
    base: [0.0315, -0.002, -0.085],
    yaw: -0.17,
    pitch: 0,
    len: [0.036, 0.022, 0.019],
    r: [0.0105, 0.0094, 0.0087, 0.0077],
  },
  {
    base: [-0.026, -0.011, -0.027],
    yaw: 0.78,
    pitch: -0.16,
    len: [0.044, 0.034, 0.026],
    r: [0.0165, 0.0134, 0.0124, 0.0102],
  },
];
/** Bones: 0 hand, 1 + finger * 3 + joint, 16 forearm. */
export const BONES = 17,
  FOREARM = 16;
export const fingerDir = (f: Finger): V3 => [
  -Math.sin(f.yaw) * Math.cos(f.pitch),
  Math.sin(f.pitch),
  -Math.cos(f.yaw) * Math.cos(f.pitch),
];
/** Joint positions of a straight finger, base to tip. */
export function joints(f: Finger): V3[] {
  const d = fingerDir(f),
    out: V3[] = [f.base];
  let p = f.base;
  for (const l of f.len) {
    p = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l];
    out.push(p);
  }
  return out;
}
