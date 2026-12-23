import * as THREE from 'three';

/** Position in metres and rotation in radians, applied as Ry Rx Rz. */
export type Six = readonly [number, number, number, number, number, number];
const E = new THREE.Euler(0, 0, 0, 'YXZ'),
  P = new THREE.Vector3(),
  Q = new THREE.Quaternion(),
  S = new THREE.Vector3(1, 1, 1),
  P2 = new THREE.Vector3(),
  Q2 = new THREE.Quaternion(),
  S2 = new THREE.Vector3(),
  MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1);
export const matrix = (v: Six, out = new THREE.Matrix4()): THREE.Matrix4 =>
  out.compose(P.set(v[0], v[1], v[2]), Q.setFromEuler(E.set(v[3], v[4], v[5], 'YXZ')), S.set(1, 1, 1));
export const smooth = (t: number): number => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
};
/** Rigid blend from a to b. */
export function blend(a: THREE.Matrix4, b: THREE.Matrix4, t: number, out: THREE.Matrix4): THREE.Matrix4 {
  if (t <= 0) return out.copy(a);
  if (t >= 1) return out.copy(b);
  a.decompose(P, Q, S);
  b.decompose(P2, Q2, S2);
  return out.compose(P.lerp(P2, t), Q.slerp(Q2, t), S.set(1, 1, 1));
}
/** Turn a right-hand transform into its mirror for the left arm. */
export const mirrored = (m: THREE.Matrix4): THREE.Matrix4 => m.multiply(MIRROR);

/** Smooth curve through keyframes `[time, ...values]`; stops at the ends and wherever two neighbours agree. */
export function track(keys: readonly (readonly number[])[], t: number, out: number[]): number[] {
  const n = keys.length,
    w = keys[0]!.length - 1;
  if (t <= keys[0]![0]!) {
    for (let c = 0; c < w; c++) out[c] = keys[0]![c + 1]!;
    return out;
  }
  if (t >= keys[n - 1]![0]!) {
    for (let c = 0; c < w; c++) out[c] = keys[n - 1]![c + 1]!;
    return out;
  }
  let i = 0;
  while (t > keys[i + 1]![0]!) i++;
  const a = keys[i]!,
    b = keys[i + 1]!,
    z = keys[i - 1],
    y = keys[i + 2],
    h = b[0]! - a[0]!,
    u = (t - a[0]!) / h,
    u2 = u * u,
    u3 = u2 * u;
  for (let c = 1; c <= w; c++) {
    const d = (b[c]! - a[c]!) / h,
      before = z ? (a[c]! - z[c]!) / (a[0]! - z[0]!) : 0,
      after = y ? (y[c]! - b[c]!) / (y[0]! - b[0]!) : 0,
      ma = before * d > 0 ? (2 * before * d) / (before + d) : 0,
      mb = after * d > 0 ? (2 * after * d) / (after + d) : 0;
    out[c - 1] =
      (2 * u3 - 3 * u2 + 1) * a[c]! + (u3 - 2 * u2 + u) * h * ma + (3 * u2 - 2 * u3) * b[c]! + (u3 - u2) * h * mb;
  }
  return out;
}

/** Damped spring for several values at once, stable for any time step. */
export class Spring {
  readonly x: Float64Array;
  readonly v: Float64Array;
  constructor(
    readonly n: number,
    private readonly freq: number,
    private readonly damp: number,
  ) {
    this.x = new Float64Array(n);
    this.v = new Float64Array(n);
  }
  step(target: ArrayLike<number> | null, dt: number): void {
    const w = this.freq * Math.PI * 2;
    let left = Math.min(dt, 0.1);
    while (left > 1e-6) {
      const h = Math.min(left, 1 / 240);
      left -= h;
      for (let i = 0; i < this.n; i++) {
        const f = 1 + 2 * h * this.damp * w,
          k = h * w * w,
          det = 1 / (f + h * k),
          x = this.x[i]!,
          v = this.v[i]!,
          g = target ? target[i]! : 0;
        this.x[i] = (f * x + h * v + h * k * g) * det;
        this.v[i] = (v + k * (g - x)) * det;
      }
    }
  }
  set(target: ArrayLike<number>): void {
    for (let i = 0; i < this.n; i++) {
      this.x[i] = target[i]!;
      this.v[i] = 0;
    }
  }
}
