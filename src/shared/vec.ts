/** Allocation-free vector/quaternion helpers on number arrays. Quaternions are x,y,z,w. */
export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];
export type NumArray = Float32Array | Float64Array | number[];

export const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent exponential approach factor. */
export const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

/** out[o..o+2] = q * v */
export function qrot(
  out: NumArray,
  o: number,
  qx: number,
  qy: number,
  qz: number,
  qw: number,
  x: number,
  y: number,
  z: number,
): void {
  const tx = 2 * (qy * z - qz * y),
    ty = 2 * (qz * x - qx * z),
    tz = 2 * (qx * y - qy * x);
  out[o] = x + qw * tx + qy * tz - qz * ty;
  out[o + 1] = y + qw * ty + qz * tx - qx * tz;
  out[o + 2] = z + qw * tz + qx * ty - qy * tx;
}

export function qrotv(q: ArrayLike<number>, v: ArrayLike<number>): Vec3 {
  const o: Vec3 = [0, 0, 0];
  qrot(o, 0, q[0]!, q[1]!, q[2]!, q[3]!, v[0]!, v[1]!, v[2]!);
  return o;
}
/** Rotate by the inverse of q. */
export function qrotInv(q: ArrayLike<number>, v: ArrayLike<number>): Vec3 {
  const o: Vec3 = [0, 0, 0];
  qrot(o, 0, -q[0]!, -q[1]!, -q[2]!, q[3]!, v[0]!, v[1]!, v[2]!);
  return o;
}
export function qmul(a: ArrayLike<number>, b: ArrayLike<number>): Quat {
  const ax = a[0]!,
    ay = a[1]!,
    az = a[2]!,
    aw = a[3]!,
    bx = b[0]!,
    by = b[1]!,
    bz = b[2]!,
    bw = b[3]!;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}
export const qconj = (q: ArrayLike<number>): Quat => [-q[0]!, -q[1]!, -q[2]!, q[3]!];
export function qnorm(q: Quat): Quat {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}
export function axisAngle(x: number, y: number, z: number, a: number): Quat {
  const s = Math.sin(a / 2);
  return [x * s, y * s, z * s, Math.cos(a / 2)];
}
export const yaw = (a: number): Quat => axisAngle(0, 1, 0, a);

/** Quaternion whose local x, y, z axes map to the given orthonormal world axes. */
export function basisQuat(x: Vec3, y: Vec3, z: Vec3): Quat {
  const m00 = x[0],
    m10 = x[1],
    m20 = x[2],
    m01 = y[0],
    m11 = y[1],
    m21 = y[2],
    m02 = z[0],
    m12 = z[1],
    m22 = z[2];
  const t = m00 + m11 + m22;
  let q: Quat;
  if (t > 0) {
    const s = 0.5 / Math.sqrt(t + 1);
    q = [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s];
  } else if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    q = [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s];
  } else if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    q = [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s];
  } else {
    const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
    q = [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s];
  }
  return qnorm(q);
}

export const v3 = {
  add: (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  scale: (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s],
  addScaled: (a: Vec3, b: Vec3, s: number): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a: ArrayLike<number>, b: ArrayLike<number>): number => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!,
  cross: (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a: ArrayLike<number>): number => Math.hypot(a[0]!, a[1]!, a[2]!),
  norm: (a: Vec3): Vec3 => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  dist: (a: ArrayLike<number>, b: ArrayLike<number>): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!),
};
/** Point on the line from a to b that is closest to c. */
export function nearest(a: Vec3, b: Vec3, c: Vec3): Vec3 {
  const x = b[0] - a[0],
    y = b[1] - a[1],
    z = b[2] - a[2],
    l = x * x + y * y + z * z,
    u = l < 1e-9 ? 0 : clamp(((c[0] - a[0]) * x + (c[1] - a[1]) * y + (c[2] - a[2]) * z) / l, 0, 1);
  return [a[0] + x * u, a[1] + y * u, a[2] + z * u];
}
/** Quaternion turning -Z towards a direction. */
export function aim(d: Vec3): Quat {
  const l = Math.hypot(d[0], d[1], d[2]) || 1,
    x = d[0] / l,
    y = d[1] / l,
    z = d[2] / l;
  if (z > 0.99999) return [0, 1, 0, 0];
  return qnorm([y, -x, 0, 1 - z]);
}
