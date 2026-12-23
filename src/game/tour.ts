import type * as THREE from 'three';
import { smoothstep, type Vec3 } from '../shared/vec';

interface Shot {
  from: Vec3;
  to: Vec3;
  at: Vec3;
  at2: Vec3;
  secs: number;
}
/** Slow camera moves behind the title. */
const SHOTS: readonly Shot[] = [
  { from: [15.5, 2.0, 19.5], to: [9, 2.7, 17], at: [-3, 6.5, -8], at2: [-2, 7.4, -14], secs: 15 },
  { from: [0.6, 3.1, -9.6], to: [-0.4, 2.7, -15], at: [0, 4.6, -30], at2: [0.2, 3.6, -30], secs: 13 },
  { from: [-21, 9.5, 21], to: [-14, 11.5, 22.5], at: [0, 5, -6], at2: [4, 6, -12], secs: 14 },
  { from: [8.2, 2.3, -21], to: [10, 2.8, -22.5], at: [11.5, 4.4, -30], at2: [11, 5.4, -30], secs: 11 },
  { from: [30, 13, 44], to: [18, 9, 48], at: [0, 7, 0], at2: [0, 8, -4], secs: 15 },
];
export class Tour {
  private i = 0;
  private t = 0;
  /** Darkness between two shots, 0..1. */
  fade = 1;
  restart(): void {
    this.i = 0;
    this.t = 0;
  }
  /** Move the camera; true when it jumped to another place. */
  update(cam: THREE.PerspectiveCamera, dt: number, fov: number): boolean {
    this.t += dt;
    let cut = false;
    if (this.t > SHOTS[this.i]!.secs) {
      this.i = (this.i + 1) % SHOTS.length;
      this.t = 0;
      cut = true;
    }
    const s = SHOTS[this.i]!,
      u = this.t / s.secs,
      k = u * u * (3 - 2 * u) * 0.35 + u * 0.65,
      m = (a: Vec3, b: Vec3, c: 0 | 1 | 2): number => a[c] + (b[c] - a[c]) * k;
    cam.position.set(m(s.from, s.to, 0), m(s.from, s.to, 1), m(s.from, s.to, 2));
    cam.up.set(0, 1, 0);
    cam.lookAt(m(s.at, s.at2, 0), m(s.at, s.at2, 1), m(s.at, s.at2, 2));
    cam.fov = fov;
    this.fade = 1 - smoothstep(0, 1.1, this.t) * smoothstep(s.secs, s.secs - 1.1, this.t);
    return cut;
  }
}
