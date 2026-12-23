import type * as THREE from 'three';
import { smoothstep, type Vec3 } from '../shared/vec';
import type { TourShot } from './places';

/** Slow camera moves behind the title. */
export class Tour {
  private i = 0;
  private t = 0;
  /** Darkness between two shots, 0..1. */
  fade = 1;
  private shots: readonly TourShot[] = [];
  restart(shots: readonly TourShot[]): void {
    this.shots = shots;
    this.i = 0;
    this.t = 0;
  }
  /** Move the camera; true when it jumped to another place. */
  update(cam: THREE.PerspectiveCamera, dt: number, fov: number): boolean {
    this.t += dt;
    let cut = false;
    if (this.t > this.shots[this.i]!.secs) {
      this.i = (this.i + 1) % this.shots.length;
      this.t = 0;
      cut = true;
    }
    const s = this.shots[this.i]!,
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
