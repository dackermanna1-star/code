import * as THREE from 'three';
import type { CarVisual } from '../render/car/CarVisual';
import type { VehicleSim } from '../vehicle/VehicleSim';
import { carModel } from '../render/car/CarVisual';
import { clamp, damp, lerp, noise3, smoothstep, wrapAngle } from '../core/math';

export const CAMS = ['chase', 'far', 'hood', 'bumper', 'cockpit', 'orbit'] as const;
export type CamMode = (typeof CAMS)[number];
export const CAM_NAMES: Record<CamMode, string> = { chase: 'Chase', far: 'Far chase', hood: 'Hood', bumper: 'Bumper', cockpit: 'Cockpit', orbit: 'Orbit' };
const V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
export interface CamWorld { ray(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number; ground(x: number, y: number, z: number): number; /** 0..1 clear fraction past other vehicles */ cars(ax: number, az: number, bx: number, bz: number, y: number, skip: VehicleSim | null): number }

/** Driving cameras plus the cinematic crash camera. */
export class CameraRig {
  mode: CamMode = 'chase'; yaw = 0; private pitch = 0; private dist = 6; private vy = 0; private fov = 62; shake = 0; private trauma = 0; orbitYaw = 0; orbitPitch = 0.2; orbitDist = 6.5; cut = true; vel = new THREE.Vector3(); private last = new THREE.Vector3(); private gz = 0; private gx = 0; private bob = 0; t = 0; headYaw = 0;
  crash: { t: number; dur: number; pos: THREE.Vector3; drift: THREE.Vector3; look: THREE.Vector3; blend: number; fov: number } | null = null; private from = { p: new THREE.Vector3(), q: new THREE.Quaternion(), f: 60, t: 1 };
  constructor(public cam: THREE.PerspectiveCamera, private w: CamWorld, private opt: () => { fov: number; shake: number }) {}
  next() { this.mode = CAMS[(CAMS.indexOf(this.mode) + 1) % CAMS.length]; this.cut = true; return CAM_NAMES[this.mode]; }
  hit(a: number) { this.trauma = Math.min(1, this.trauma + a); }
  /** Pick a clear vantage point beside the impact and hold on it. */
  startCrash(at: THREE.Vector3, v: VehicleSim, dur: number) {
    const dir = V.copy(v.vel).setY(0), speed = dir.length(); if (speed < 2) dir.copy(v.fwd as THREE.Vector3); dir.normalize(); const base = Math.atan2(dir.x, dir.z), px = v.pos.x, pz = v.pos.z, run = Math.min(9, speed * dur * 0.32); let best = -9; const bp = new THREE.Vector3(), o = at.clone().lerp(v.pos as THREE.Vector3, 0.4);
    for (let k = 0; k < 14; k++) {
      const a = base + [0.95, -0.95, 1.4, -1.4, 0.6, -0.6, 1.9, -1.9, 2.3, -2.3, 2.7, -2.7, 0.2, 3.1][k], r = 5.6 + (k % 3) * 0.6, x = o.x + Math.sin(a) * r, z = o.z + Math.cos(a) * r, y = Math.max(this.w.ground(x, at.y + 1.5, z) + 0.75, at.y - 0.4) + (k % 4 > 1 ? 0.5 : 0), f = Math.min(this.w.ray(o.x, at.y + 0.6, o.z, x, y, z), this.w.ray(lerp(at.x, o.x, 0.45), at.y + 0.3, lerp(at.z, o.z, 0.45), x, y, z)), t = clamp((x - px) * dir.x + (z - pz) * dir.z, 0, run), miss = Math.hypot(x - px - dir.x * t, z - pz - dir.z * t);
      const sc = Math.min(f, this.w.cars(o.x, o.z, x, z, y, v) * 1.1) - k * 0.022 - Math.max(0, 3.4 - miss) * 0.35; if (sc > best) { best = sc; const q = Math.max(0.62, f - 0.1); bp.set(lerp(o.x, x, q), y + (f < 0.7 ? 0.9 : 0), lerp(o.z, z, q)); } if (sc >= 0.9 && k > 3) break;
    }
    this.crash = { t: 0, dur, pos: bp, drift: dir.clone().multiplyScalar(Math.min(1.6, speed * 0.12)), look: at.clone().lerp(v.pos as THREE.Vector3, 0.5).setY(at.y), blend: 0, fov: 46 }; this.cut = true;
  }
  endCrash() { if (!this.crash) return; this.from.p.copy(this.cam.position); this.from.q.copy(this.cam.quaternion); this.from.f = this.cam.fov; this.from.t = 0; this.crash = null; }
  snap(v: VehicleSim) { this.yaw = v.yaw; this.cut = true; this.crash = null; this.from.t = 1; }
  /** rdt = real time, dt = game time. */
  update(rdt: number, dt: number, c: CarVisual, v: VehicleSim, look: { back: boolean; x: number; y: number }, mouse: { dx: number; dy: number; wheel: number }) {
    this.t += dt; const cam = this.cam, d = c.sp.dims, S = Math.abs(v.speed), o = this.opt(), m = this.mode; this.trauma = Math.max(0, this.trauma - rdt * 1.5); let fov = o.fov, near = 0.25; c.cockpit = false; const back = look.back ? Math.PI : 0;
    if (this.crash) { const k = this.crash; k.t += rdt; k.pos.addScaledVector(k.drift, rdt * 0.35); if (this.w.cars(k.look.x, k.look.z, k.pos.x, k.pos.z, k.pos.y, v) < 0.97) k.pos.y += rdt * 2.6; { const dx = k.pos.x - c.pos.x, dz = k.pos.z - c.pos.z, q = Math.hypot(dx, dz) || 1; if (q < 3.9) { const m = Math.min(3.9 - q, rdt * 7) / q; k.pos.x += dx * m; k.pos.z += dz * m; } const g = this.w.ground(k.pos.x, k.pos.y + 0.5, k.pos.z) + 0.4; if (k.pos.y < g) k.pos.y = g; } k.look.lerp(V.copy(c.pos).setY(c.pos.y + 0.6), 1 - Math.exp(-rdt * 3)); cam.position.copy(k.pos); const s = this.trauma * this.trauma * 0.05; cam.position.x += noise3(this.t * 40, 1, 0) * s; cam.position.y += noise3(this.t * 40, 5, 0) * s; cam.lookAt(k.look); k.fov = damp(k.fov, 34, 0.5, rdt); this.fin(k.fov, 0.12, rdt); this.yaw = v.yaw; if (k.t > k.dur) this.endCrash(); return; }
    if (m === 'chase' || m === 'far') {
      const vh = S > 3 && v.speed > 0 ? Math.atan2(v.vel.x, v.vel.z) : v.speed < -2.5 ? v.yaw + Math.PI * 0 : v.yaw, tgt = v.yaw + clamp(wrapAngle(vh - v.yaw), -0.75, 0.75) * 0.55; this.yaw += wrapAngle(tgt - this.yaw) * (1 - Math.exp(-rdt * (3.4 + S * 0.09))); if (this.cut) this.yaw = v.yaw; const far = m === 'far'; this.gz = damp(this.gz, v.gz, 3, rdt); this.dist = damp(this.dist, d.L * 0.5 + (far ? 5.4 : 3.35) + clamp(this.gz, -1.1, 0.8) * 0.45 + S * 0.011, 5, rdt); const ph = Math.asin(clamp(v.fwd.y, -0.6, 0.6)); this.pitch = damp(this.pitch, ph, 3.5, rdt); if (this.cut) { this.pitch = ph; this.vy = 0; }
      const a = this.yaw + back + look.x, D = this.dist, h = d.H * (far ? 1.08 : 0.82) + (far ? 1.15 : 0.72) - this.pitch * D * 0.75 + look.y * 1.2; V.set(c.pos.x, c.pos.y + d.H * 0.72, c.pos.z); W.set(c.pos.x - Math.sin(a) * D, c.pos.y + h, c.pos.z - Math.cos(a) * D); let f = this.w.ray(V.x, V.y, V.z, W.x, W.y, W.z); for (let k = 1; f < 0.75 && k < 3; k++) { const f2 = this.w.ray(V.x, V.y, V.z, W.x, W.y + k * 0.9, W.z); if (f2 > f + 0.08) { f = f2; W.y += k * 0.9; } } if (f < 1) W.lerpVectors(V, W, Math.max(0.42, f - 0.06)); const g = this.w.ground(W.x, W.y + 0.4, W.z) + 0.35; if (W.y < g) W.y = g; cam.position.copy(W); V.set(c.pos.x + Math.sin(a) * 3.2, c.pos.y + d.H * 0.66 + this.pitch * 3 * 0.8, c.pos.z + Math.cos(a) * 3.2); cam.lookAt(V); fov = o.fov + smoothstep(8, 62, S) * 17; cam.rotateZ(clamp(-v.gx * 0.012, -0.02, 0.02));
    } else if (m === 'orbit') { this.orbitYaw -= mouse.dx * 0.005; this.orbitPitch = clamp(this.orbitPitch + mouse.dy * 0.004, -0.08, 1.35); this.orbitDist = clamp(this.orbitDist * (1 + mouse.wheel * 0.001), 2.6, 22); this.orbitYaw += look.x * rdt * 1.5; const a = v.yaw + Math.PI + 0.6 + this.orbitYaw, r = this.orbitDist; V.set(c.pos.x, c.pos.y + d.H * 0.55, c.pos.z); W.set(V.x + Math.sin(a) * Math.cos(this.orbitPitch) * r, V.y + Math.sin(this.orbitPitch) * r, V.z + Math.cos(a) * Math.cos(this.orbitPitch) * r); const g = this.w.ground(W.x, W.y + 1, W.z) + 0.2; if (W.y < g) W.y = g; cam.position.copy(W); cam.lookAt(V); fov = o.fov * 0.8; }
    else {
      const M2 = carModel(c.sp, 2); let p: [number, number, number], pit = 0; if (m === 'hood') { p = [0, d.hood + 0.26, d.WB * 0.12 + 0.35]; pit = -0.045; } else if (m === 'bumper') { p = [0, Math.max(0.42, d.clear + 0.32), v.crush.zf + 0.05]; near = 0.12; } else { p = [M2.eye[0], M2.eye[1], M2.eye[2] + 0.02]; pit = -0.085; c.cockpit = true; near = 0.08; }
      this.gx = damp(this.gx, clamp(v.gx, -1.5, 1.5), 7, rdt); this.gz = damp(this.gz, clamp(v.gz, -2.5, 1.5), 7, rdt); const head = m === 'cockpit' ? 1 : 0.25; this.bob = damp(this.bob, v.gy, 10, rdt); V.set(p[0] - this.gx * 0.035 * head, p[1] - clamp(this.bob, -1, 1) * 0.012 * head, p[2] - this.gz * 0.03 * head); if (m !== 'cockpit') { c.worldPoint([V.x, V.y, V.z], cam.position); } else cam.position.copy(V).applyMatrix4(c.group.matrix); this.headYaw = damp(this.headYaw, look.back ? 2.75 : look.x * 0.9 + (m === 'cockpit' ? v.steerAngle * 0.42 : 0), 9, rdt); M.makeRotationY(Math.PI + this.headYaw); Q.setFromRotationMatrix(M); cam.quaternion.copy(c.quat).multiply(Q); cam.rotateX(pit + look.y * -0.4); cam.rotateZ(this.gx * 0.012 * head); fov = o.fov + (m === 'cockpit' ? 5 : 8) + smoothstep(8, 62, S) * 9;
    }
    const sh = o.shake, r = (this.trauma * this.trauma * 0.055 + S * S * 0.0000011 * (m === 'bumper' || m === 'hood' ? 2.2 : 1) + this.shake) * sh; if (r > 1e-5) { cam.rotateX(noise3(this.t * 21, 0, 3) * r); cam.rotateY(noise3(this.t * 19, 9, 3) * r); cam.rotateZ(noise3(this.t * 17, 5, 9) * r * 1.3); }
    if (this.from.t < 1) { this.from.t = Math.min(1, this.from.t + rdt / 0.85); const k = smoothstep(0, 1, this.from.t); cam.position.lerpVectors(this.from.p, V.copy(cam.position), k); cam.quaternion.slerpQuaternions(this.from.q, Q.copy(cam.quaternion), k); fov = lerp(this.from.f, fov, k); }
    this.fin(fov, near, rdt);
  }
  private fin(fov: number, near: number, rdt: number) { const cam = this.cam; this.fov = this.cut || this.crash ? fov : damp(this.fov, fov, 6, rdt); if (Math.abs(cam.fov - this.fov) > 0.01 || cam.near !== near) { cam.fov = this.fov; cam.near = near; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); if (this.cut) this.vel.set(0, 0, 0); else if (rdt > 0) this.vel.copy(cam.position).sub(this.last).multiplyScalar(1 / rdt); this.last.copy(cam.position); }
}
void UP;
