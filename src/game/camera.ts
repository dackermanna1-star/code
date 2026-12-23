import * as THREE from 'three';
import { clamp, damp, type Vec3 } from '../shared/vec';

const E = new THREE.Euler(0, 0, 0, 'YXZ'),
  OFF = new THREE.Quaternion(),
  HALF_PI = Math.PI / 2 - 0.012;
/** Smooth noise in -1..1. */
const wob = (t: number, k: number): number =>
  (Math.sin(t * 31.3 + k * 17.1) + Math.sin(t * 47.9 + k * 5.3) * 0.7 + Math.sin(t * 19.7 + k * 29.9) * 0.8) / 2.5;

/** The player's eyes: follows the simulated body, looks around at once, and reacts to blasts, steps and recoil. */
export class CameraRig {
  readonly cam: THREE.PerspectiveCamera;
  yaw = 0;
  pitch = 0;
  private stepUp = 0;
  private lastY = 0;
  private wasGrounded = true;
  private bob = 0;
  private phase = 0;
  private dip = 0;
  private dipV = 0;
  private trauma = 0;
  private rumble = 0;
  private time = 0;
  private fall = 0;
  private readonly queued: { t: number; k: number; r: number }[] = [];
  /** Vertical field of view without zoom, degrees; amount of camera shake the player wants. */
  fov = 62;
  shake = 1;
  zoom = 1;
  private wide = 0;
  constructor(aspect: number, far = 900) {
    this.cam = new THREE.PerspectiveCamera(62, aspect, 0.05, far);
    this.cam.rotation.order = 'YXZ';
  }

  turn(dx: number, dy: number): void {
    this.yaw -= dx;
    if (this.yaw > Math.PI) this.yaw -= 2 * Math.PI;
    if (this.yaw < -Math.PI) this.yaw += 2 * Math.PI;
    this.pitch = clamp(this.pitch - dy, -HALF_PI, HALF_PI);
  }
  get dir(): Vec3 {
    const c = Math.cos(this.pitch);
    return [-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c];
  }

  /** Jolt from an explosion `d` metres away; it arrives with the sound. */
  blast(kg: number, d: number): void {
    const s = Math.cbrt(kg),
      k = Math.min(1, (1.25 * s) / (1 + d * 0.42));
    if (k > 0.03) this.queued.push({ t: Math.min(0.5, d / 340), k, r: Math.min(0.8, (0.5 * s) / (1 + d * 0.16)) });
  }
  /** Tremor from falling masonry. */
  tremor(k: number): void {
    this.rumble = Math.min(1, Math.max(this.rumble, k));
  }
  kick(k: number): void {
    this.trauma = Math.min(1, this.trauma + k);
  }
  land(speed: number): void {
    this.dipV -= Math.min(2.4, speed * 0.24);
  }
  /** How hard the view shakes right now, 0..1. */
  get jolt(): number {
    return this.trauma;
  }
  reset(p: ArrayLike<number>): void {
    this.lastY = p[1]!;
    this.stepUp = this.dip = this.dipV = this.trauma = this.rumble = this.fall = 0;
    this.queued.length = 0;
  }

  /** `p`: interpolated player record, `view`: weapon kick (pitch, yaw, roll), `dt` in real and `sim` in slowed time. */
  update(dt: number, sim: number, p: ArrayLike<number>, view: ArrayLike<number>, sprint: boolean): void {
    const c = this.cam,
      grounded = p[7]! > 0.5,
      dead = p[10]! > 0;
    this.time += sim;
    for (const q of this.queued) q.t -= sim;
    for (const q of this.queued)
      if (q.t <= 0) {
        this.trauma = Math.min(1, this.trauma + q.k);
        this.rumble = Math.max(this.rumble, q.r);
      }
    for (let i = this.queued.length - 1; i >= 0; i--) if (this.queued[i]!.t <= 0) this.queued.splice(i, 1);
    // Steps and rubble move the feet in jumps; the head follows smoothly.
    const dy = p[1]! - this.lastY;
    this.lastY = p[1]!;
    if (Math.abs(dy) > 1.2) this.stepUp = 0;
    else if (grounded && this.wasGrounded && Math.abs(dy) > 0.012) this.stepUp = clamp(this.stepUp - dy, -0.55, 0.55);
    this.stepUp *= Math.exp(-13 * sim);
    this.wasGrounded = grounded;
    const sp = Math.hypot(p[3]!, p[5]!),
      walk = grounded && !dead ? clamp(sp / 3.5, 0, 1.6) : 0;
    this.bob += (walk - this.bob) * damp(8, sim);
    this.phase += (sp * sim * Math.PI) / (sprint ? 2 : 1.5);
    this.dipV += (-this.dip * 190 - this.dipV * 19) * sim;
    this.dip = clamp(this.dip + this.dipV * sim, -0.3, 0.12);
    this.trauma = Math.max(0, this.trauma - sim * (0.9 + this.trauma * 1.3));
    this.rumble = Math.max(0, this.rumble - sim * 0.75);
    this.fall += ((dead ? 1 : 0) - this.fall) * damp(dead ? 3.2 : 12, sim);
    const t = this.time,
      a = (this.trauma ** 1.7 * 0.052 + this.rumble ** 2 * 0.011) * this.shake,
      b = this.bob,
      still = 1 - this.fall;
    c.position.set(
      p[0]!,
      p[1]! +
        (p[6]! + this.stepUp + this.dip + Math.abs(Math.cos(this.phase)) * 0.018 * b - 0.012 * b) *
          (1 - this.fall * 0.8) +
        0.02,
      p[2]!,
    );
    c.position.x += Math.cos(this.yaw) * Math.sin(this.phase) * 0.011 * b;
    c.position.z -= Math.sin(this.yaw) * Math.sin(this.phase) * 0.011 * b;
    E.set(
      clamp(this.pitch * still + this.fall * 0.25, -HALF_PI, HALF_PI),
      this.yaw,
      Math.sin(this.phase) * 0.0022 * b + this.fall * 1.15,
    );
    c.quaternion.setFromEuler(E);
    E.set(view[0]! + wob(t, 1) * a + this.dip * 0.12, view[1]! + wob(t, 2) * a, view[2]! + wob(t, 3) * a * 1.25);
    c.quaternion.multiply(OFF.setFromEuler(E));
    const m = a * 0.9;
    c.position.x += wob(t, 4) * m;
    c.position.y += wob(t, 5) * m;
    c.position.z += wob(t, 6) * m;
    this.wide += ((sprint && sp > 4.4 ? 1 : 0) - this.wide) * damp(6, dt);
    const tan = Math.tan(((this.fov * Math.PI) / 360) * (1 + 0.075 * this.wide)) / this.zoom;
    c.fov = (Math.atan(tan) * 360) / Math.PI;
  }
}
