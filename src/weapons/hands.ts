import * as THREE from 'three';
import { BONES, fingerDir, FINGERS, FOREARM, joints } from '../shared/hand';

/** Per finger (index .. little, thumb): three bends and a sideways angle, radians. The thumb's fourth value swings it under the palm. */
export type HandPose = readonly (readonly [number, number, number, number])[];

export const POSES = {
  open: [
    [0.18, 0.2, 0.15, 0.04],
    [0.14, 0.2, 0.15, 0],
    [0.18, 0.24, 0.16, -0.03],
    [0.24, 0.26, 0.18, -0.08],
    [0.1, 0.1, 0.1, 0.1],
  ],
  relaxed: [
    [0.45, 0.5, 0.3, 0],
    [0.52, 0.6, 0.35, 0],
    [0.58, 0.66, 0.38, 0],
    [0.62, 0.68, 0.4, 0],
    [0.2, 0.25, 0.2, 0.35],
  ],
  /** Pistol grip, trigger finger along the frame, on the trigger, and squeezed. */
  ready: [
    [0.32, 0.18, 0.1, 0.05],
    [1.12, 1.35, 0.7, 0.02],
    [1.18, 1.4, 0.72, 0],
    [1.22, 1.42, 0.75, -0.02],
    [0.42, 0.42, 0.3, 0.75],
  ],
  trigger: [
    [0.56, 0.92, 0.42, 0.04],
    [1.12, 1.35, 0.7, 0.02],
    [1.18, 1.4, 0.72, 0],
    [1.22, 1.42, 0.75, -0.02],
    [0.42, 0.42, 0.3, 0.75],
  ],
  squeeze: [
    [0.62, 1.22, 0.62, 0.04],
    [1.14, 1.38, 0.72, 0.02],
    [1.2, 1.42, 0.74, 0],
    [1.24, 1.44, 0.77, -0.02],
    [0.46, 0.46, 0.34, 0.75],
  ],
  /** Around a thick tube, a fore grip, and a small object between thumb and fingertips. */
  tube: [
    [0.62, 0.72, 0.4, 0.06],
    [0.66, 0.74, 0.42, 0.01],
    [0.7, 0.78, 0.44, -0.03],
    [0.74, 0.82, 0.46, -0.08],
    [0.18, 0.3, 0.28, 0.72],
  ],
  fist: [
    [1.08, 1.3, 0.68, 0.02],
    [1.14, 1.36, 0.7, 0.01],
    [1.2, 1.4, 0.72, 0],
    [1.24, 1.42, 0.75, -0.02],
    [0.5, 0.5, 0.38, 0.85],
  ],
  pinch: [
    [0.72, 0.8, 0.45, 0.02],
    [0.82, 0.86, 0.48, 0],
    [1.0, 1.05, 0.6, -0.02],
    [1.1, 1.15, 0.65, -0.04],
    [0.34, 0.42, 0.34, 0.95],
  ],
  /** Holding a ball-sized grenade, and a flat block on the fingers. */
  ball: [
    [0.66, 0.74, 0.46, 0.1],
    [0.66, 0.78, 0.48, 0.02],
    [0.74, 0.82, 0.5, -0.05],
    [0.86, 0.86, 0.52, -0.14],
    [0.22, 0.4, 0.42, 0.78],
  ],
  slab: [
    [0.42, 0.62, 0.5, 0.06],
    [0.42, 0.64, 0.52, 0.01],
    [0.46, 0.66, 0.52, -0.04],
    [0.52, 0.68, 0.54, -0.1],
    [0.16, 0.22, 0.34, 0.62],
  ],
  /** Thumb reaching up to a hammer behind the grip, then pulling it down. */
  cock: [
    [0.34, 0.2, 0.1, 0.05],
    [1.12, 1.35, 0.7, 0.02],
    [1.18, 1.4, 0.72, 0],
    [1.22, 1.42, 0.75, -0.02],
    [0.05, 0.1, 0.05, -0.1],
  ],
  cocked: [
    [0.34, 0.2, 0.1, 0.05],
    [1.12, 1.35, 0.7, 0.02],
    [1.18, 1.4, 0.72, 0],
    [1.22, 1.42, 0.75, -0.02],
    [0.3, 0.5, 0.35, 0.1],
  ],
  /** Detonator: lever under the fingers. */
  clack: [
    [0.78, 0.92, 0.5, 0.02],
    [0.82, 0.98, 0.52, 0],
    [0.88, 1.02, 0.54, -0.02],
    [0.94, 1.06, 0.56, -0.04],
    [0.36, 0.4, 0.3, 0.7],
  ],
  clacked: [
    [1.0, 1.2, 0.62, 0.02],
    [1.04, 1.24, 0.64, 0],
    [1.1, 1.28, 0.66, -0.02],
    [1.14, 1.3, 0.68, -0.04],
    [0.42, 0.46, 0.34, 0.7],
  ],
  /** Index finger straight, the rest curled. */
  point: [
    [0.04, 0.08, 0.05, 0.02],
    [1.0, 1.3, 0.7, 0.02],
    [1.12, 1.36, 0.72, 0],
    [1.18, 1.4, 0.75, -0.02],
    [0.45, 0.5, 0.36, 0.72],
  ],
  /** Around a ball of energy that must not be touched, and pushing it away. */
  claw: [
    [0.3, 0.5, 0.42, 0.13],
    [0.24, 0.46, 0.4, 0.02],
    [0.3, 0.52, 0.42, -0.1],
    [0.4, 0.6, 0.46, -0.22],
    [0.2, 0.3, 0.32, 0.5],
  ],
  cup: [
    [0.5, 0.62, 0.5, 0.1],
    [0.46, 0.6, 0.48, 0.01],
    [0.52, 0.64, 0.5, -0.08],
    [0.6, 0.7, 0.52, -0.17],
    [0.34, 0.36, 0.34, 0.62],
  ],
  push: [
    [-0.12, 0.1, 0.08, 0.16],
    [-0.16, 0.08, 0.08, 0.03],
    [-0.12, 0.12, 0.08, -0.11],
    [-0.04, 0.16, 0.1, -0.25],
    [-0.05, 0.05, 0.05, 0.05],
  ],
} satisfies Record<string, HandPose>;
export type PoseName = keyof typeof POSES;
export const mixPose = (a: HandPose, b: HandPose, t: number): HandPose =>
  a.map((f, i) => f.map((v, k) => v + (b[i]![k]! - v) * t) as unknown as HandPose[number]);

const V = THREE.Vector3,
  UP = new V(0, 1, 0),
  J = FINGERS.map((f) => joints(f).map((p) => new V(...p)));
const AXES = FINGERS.map((f, i) => {
  const d = new V(...fingerDir(f));
  if (i < 4) return new V().crossVectors(UP, d).normalize();
  const c = new V(0.72, -0.62, 0.1);
  c.addScaledVector(d, -c.dot(d)).normalize();
  return new V().crossVectors(d, c).normalize();
});
const WRIST = new V(0, 0, 0.012),
  Q = new THREE.Quaternion(),
  A = new THREE.Matrix4(),
  B = new THREE.Matrix4(),
  T = new V(),
  BACK = new V(0, 0, 1);

/** Turn a hand transform, finger pose and elbow position into skinning matrices. */
export class HandRig {
  readonly bones = Array.from({ length: BONES }, () => new THREE.Matrix4());
  readonly root = new THREE.Matrix4();
  /** `elbow` in the same space as `root`. For a left hand `root` must include the mirror. */
  solve(pose: HandPose, elbow: THREE.Vector3): void {
    const { bones, root } = this;
    bones[0]!.copy(root);
    FINGERS.forEach((_, i) => {
      const p = pose[i]!,
        q = J[i]!;
      let m = bones[0]!;
      for (let k = 0; k < 3; k++) {
        const c = q[k]!;
        Q.setFromAxisAngle(AXES[i]!, p[k]!);
        A.makeRotationFromQuaternion(Q);
        if (k === 0) {
          if (i < 4) A.premultiply(B.makeRotationY(p[3]));
          else A.premultiply(B.makeRotationZ(p[3] * 0.62));
        }
        const b = bones[1 + i * 3 + k]!;
        b.copy(m)
          .multiply(B.makeTranslation(c.x, c.y, c.z))
          .multiply(A)
          .multiply(B.makeTranslation(-c.x, -c.y, -c.z));
        m = b;
      }
    });
    T.copy(elbow).applyMatrix4(A.copy(root).invert()).sub(WRIST);
    const reach = Math.max(1, Math.min(1.5, T.length() / 0.52));
    Q.setFromUnitVectors(BACK, T.normalize());
    bones[FOREARM]!.copy(root)
      .multiply(B.makeTranslation(WRIST.x, WRIST.y, WRIST.z))
      .multiply(A.makeRotationFromQuaternion(Q))
      .multiply(A.makeScale(1, 1, reach))
      .multiply(B.makeTranslation(-WRIST.x, -WRIST.y, -WRIST.z));
  }
}

/** Skinned arm geometry written by tools/hands. */
export function handGeometry(bin: ArrayBuffer): THREE.BufferGeometry {
  const h = new Uint32Array(bin, 0, 2),
    nv = h[0]!,
    ni = h[1]!,
    g = new THREE.BufferGeometry(),
    a = new THREE.InterleavedBuffer(new Int16Array(bin.slice(8, 8 + nv * 20)), 10),
    b = new THREE.InterleavedBuffer(new Uint8Array(bin.slice(8, 8 + nv * 20)), 20);
  g.setAttribute('aPos', new THREE.InterleavedBufferAttribute(a, 4, 0));
  g.setAttribute('aNrm', new THREE.InterleavedBufferAttribute(a, 3, 4, true));
  g.setAttribute('aSkin', new THREE.InterleavedBufferAttribute(b, 4, 16));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, 8 + nv * 20, ni), 1));
  return g;
}
