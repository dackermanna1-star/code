import * as THREE from 'three';
import type { Simulation } from './Simulation';
import type { Playback } from './Replay';
import type { CarVisual } from '../render/car/CarVisual';
import type { Input } from './Input';
import { GR } from '../sim/PhysicsWorld';
import { clamp, damp, noise3 } from '../core/math';

export const RCAMS = { orbit: 'Orbit', impact: 'Impact close-up', track: 'Trackside', chase: 'Chase', wheel: 'Wheel', free: 'Free camera' } as const;
export type RCam = keyof typeof RCAMS;
const V = new THREE.Vector3(), W = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ');
/** Camera work for the replay theatre. */
export class ReplayCam {
  mode: RCam = 'orbit'; private yaw = 0.8; private pitch = 0.22; private dist = 6.2; private post = new THREE.Vector3(); private postSet = false; private fy = 0; private fp = 0; private fly = new THREE.Vector3(); private trauma = 0; private t = 0; private hitP = new THREE.Vector3(); cut = true; private sm = new THREE.Vector3(); fov = 40;
  constructor(private cam: THREE.PerspectiveCamera, private sim: Simulation) {}
  reset(pb: Playback) { this.mode = 'orbit'; this.postSet = false; this.cut = true; const w = pb.rec.worst(); if (w) { this.hitP.copy(w.pos); const n = w.n; this.yaw = Math.atan2(n.x, n.z) + 0.9; } this.dist = 6.4; this.pitch = 0.2; }
  hit(a: number) { this.trauma = Math.min(1, this.trauma + a); }
  next(): RCam { const k = Object.keys(RCAMS) as RCam[]; this.set(k[(k.indexOf(this.mode) + 1) % k.length]); return this.mode; }
  set(m: RCam) { this.mode = m; this.cut = true; this.postSet = false; if (m === 'free') { this.fly.copy(this.cam.position); E.setFromQuaternion(this.cam.quaternion); this.fy = E.y; this.fp = E.x; } }
  update(dt: number, pb: Playback, c: CarVisual, i: Input) {
    const cam = this.cam, d = c.sp.dims, m = i.mouse, p = c.pos; this.t += dt; this.trauma = Math.max(0, this.trauma - dt * 1.2 * (pb.playing ? 1 : 0.4)); this.yaw += i.lookX * dt * 2; this.pitch = clamp(this.pitch + i.lookY * dt, -0.1, 1.4); if (this.cut) this.sm.copy(p); else this.sm.lerp(p, 1 - Math.exp(-dt * 14)); let fov = 42; const ground = (v: THREE.Vector3, k: number) => { const g = this.sim.groundY(v.x, v.y + 1, v.z) + k; if (v.y < g) v.y = g; };
    if (this.mode === 'orbit' || this.mode === 'impact') { this.yaw -= m.dx * 0.005; this.pitch = clamp(this.pitch + m.dy * 0.004, -0.1, 1.4); this.dist = clamp(this.dist * (1 + m.wheel * 0.001), 1.6, 26); const near = this.mode === 'impact', T = near ? c.worldPoint([0, d.hood * 0.75, d.WB / 2 + d.FO * 0.4], V) : V.set(this.sm.x, this.sm.y + d.H * 0.5, this.sm.z), r = near ? Math.min(this.dist, 26) * 0.52 : this.dist; W.set(T.x + Math.sin(this.yaw) * Math.cos(this.pitch) * r, T.y + Math.sin(this.pitch) * r, T.z + Math.cos(this.yaw) * Math.cos(this.pitch) * r); const l = W.distanceTo(T), f = this.sim.cast(T.x, T.y, T.z, W.x - T.x, W.y - T.y, W.z - T.z, l, GR.raySolid) / l; if (f < 1) W.lerpVectors(T, W, Math.max(0.35, f - 0.05)); ground(W, 0.18); cam.position.copy(W); cam.lookAt(T); fov = near ? 38 : 42; }
    else if (this.mode === 'track') { if (!this.postSet || this.post.distanceTo(p) > 34) { this.postSet = true; const f = V.set(0, 0, 1).applyQuaternion(c.quat).setY(0).normalize(), s = Math.random() < 0.5 ? 1 : -1; this.post.set(p.x + f.x * 15 + f.z * s * 6, p.y + 0.9 + Math.random() * 1.6, p.z + f.z * 15 - f.x * s * 6); const l = this.post.distanceTo(p), q = this.sim.cast(p.x, p.y + 1, p.z, this.post.x - p.x, this.post.y - p.y - 1, this.post.z - p.z, l) / l; if (q < 1) this.post.lerpVectors(p, this.post, Math.max(0.3, q - 0.1)); ground(this.post, 0.7); this.cut = true; } cam.position.copy(this.post); cam.lookAt(this.sm.x, this.sm.y + 0.6, this.sm.z); fov = clamp(70 - this.post.distanceTo(p) * 1.9, 16, 58); }
    else if (this.mode === 'chase') { const a = Math.atan2(2 * (c.quat.w * c.quat.y + c.quat.x * c.quat.z), 1 - 2 * (c.quat.x ** 2 + c.quat.y ** 2)); cam.position.set(this.sm.x - Math.sin(a) * 6, this.sm.y + 1.9, this.sm.z - Math.cos(a) * 6); ground(cam.position, 0.4); cam.lookAt(this.sm.x + Math.sin(a) * 2, this.sm.y + 0.9, this.sm.z + Math.cos(a) * 2); fov = 60; }
    else if (this.mode === 'wheel') { c.worldPoint([d.W / 2 + 0.62, 0.46, d.WB / 2 - 1.55], cam.position); ground(cam.position, 0.12); c.worldPoint([d.W / 2 - 0.05, 0.42, d.WB / 2 + 0.5], V); cam.lookAt(V); fov = 58; }
    else { this.fy -= m.dx * 0.0035; this.fp = clamp(this.fp - m.dy * 0.0035, -1.5, 1.5); this.fy += i.lookX * dt * 1.5; const k = i.keys, v = (k.has('ShiftLeft') ? 22 : 7) * dt, f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0), s = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0), u = (k.has('KeyE') ? 1 : 0) - (k.has('KeyQ') ? 1 : 0); E.set(this.fp, this.fy, 0); cam.quaternion.setFromEuler(E); this.fly.add(V.set(s, 0, -f).applyQuaternion(cam.quaternion).multiplyScalar(v)); this.fly.y += u * v; ground(this.fly, 0.15); cam.position.copy(this.fly); fov = 55; }
    const r = this.trauma * this.trauma * 0.03; if (r > 1e-5 && this.mode !== 'free') { cam.rotateX(noise3(this.t * 24, 0, 3) * r); cam.rotateY(noise3(this.t * 22, 9, 3) * r); } this.fov = this.cut ? fov : damp(this.fov, fov, 4, dt); cam.fov = this.fov; cam.near = 0.1; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.cut = false;
  }
}
