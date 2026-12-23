// First-person controller: capsule-vs-box collision with step-up, stamina, weighty acceleration, head bob tied to footsteps, flashlight.
import * as THREE from 'three';
import { input } from '../core/input.js';
import { settings } from '../core/settings.js';
import { bus, damp, clamp, rand } from '../core/events.js';
const R = .27, EYE = 1.66;
export class Player {
  constructor(camera, world, forest, lights) { Object.assign(this, { camera, world, forest, lights }); this.pos = new THREE.Vector3(-14.8, -.12, -3.4); this.vel = new THREE.Vector3(); this.yaw = -.9; this.pitch = 0; this.stamina = 1; this.bob = 0; this.eye = EYE; this.frozen = false; this.shake = 0; this.roll = 0; this.flash = false; this.battery = 1; this.lookAt = null; this.speedMul = 1; this.bounds = null; this.stepT = 0; this.sway = new THREE.Vector2(); this.breath = 0; this.dist = 0; this.fovKick = 0; this.landed = 0; }
  get room() { return this.world.roomAt(this.pos.x, this.pos.z); }
  get inside() { return this.room > 0; }
  teleport(x, z, yaw) { this.pos.set(x, this.world.heightAt(x, z), z); this.vel.set(0, 0, 0); if (yaw !== undefined) this.yaw = yaw; }
  dir(out = new THREE.Vector3()) { return out.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }
  surface() { const r = this.room, w = this.world; if (r) return r === 2 || r === 8 ? 'concrete' : 'tile'; const { x, z } = this.pos; if (z < 1.9 && z > 0 && Math.abs(x) < 7.9) return 'concrete'; if (z > 0 && z < 36 && Math.abs(x) < 24 || (z > 28 && z < 36)) return w.weather?.wet > .35 && !(Math.abs(x) < 8 && z > 7.4 && z < 18.2) ? 'wet' : 'concrete'; if (x < -9 && z > -20 && z < 6) return 'gravel'; return Math.abs(x + 1) < 4 && z < -22 ? 'gravel' : 'grass'; }
  collide(p) {
    for (let it = 0; it < 3; it++) for (const c of this.world.cols) { if (c.off) continue; if (c.max[1] < p.y + .32 || c.min[1] > p.y + 1.72) continue; const nx = clamp(p.x, c.min[0], c.max[0]), nz = clamp(p.z, c.min[2], c.max[2]); let dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz); if (d >= R) continue; if (d < 1e-5) { const l = p.x - c.min[0], r = c.max[0] - p.x, f = p.z - c.min[2], b = c.max[2] - p.z, m = Math.min(l, r, f, b); if (m === l) p.x = c.min[0] - R; else if (m === r) p.x = c.max[0] + R; else if (m === f) p.z = c.min[2] - R; else p.z = c.max[2] + R; } else { p.x = nx + dx / d * R; p.z = nz + dz / d * R; } }
    for (const o of this.world.bodies || []) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = R + .24; if (d < m && d > 1e-4) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } } if (!this.world.roomAt(p.x, p.z)) this.forest.collide(p, R); return p;
  }
  update(dt, t) {
    const [mx, my] = input.take(dt), fz = this.frozen; if (!fz || fz === 'look') { const s = .0021 * settings.sensitivity * (this.camera.fov / settings.fov); this.yaw -= mx * s; this.pitch = clamp(this.pitch - my * s * (settings.invertY ? -1 : 1), -1.48, 1.48); this.sway.x = damp(this.sway.x, clamp(-mx * .0016, -.05, .05), 9, dt); this.sway.y = damp(this.sway.y, clamp(my * .0016, -.05, .05), 9, dt); }
    if (this.lookAt) { const d = this.lookAt.clone().sub(this.camera.position), y = Math.atan2(-d.x, -d.z), p = Math.atan2(d.y, Math.hypot(d.x, d.z)); let e = (y - this.yaw) % (2 * Math.PI); if (e > Math.PI) e -= 2 * Math.PI; if (e < -Math.PI) e += 2 * Math.PI; const k = 1 - Math.exp(-(this.lookSpeed || 3) * dt); this.yaw += e * k; this.pitch += (p - this.pitch) * k; }
    let fx = 0, fzv = 0; if (!fz && input.enabled) { fx = (input.down('KeyD') || input.down('ArrowRight') ? 1 : 0) - (input.down('KeyA') || input.down('ArrowLeft') ? 1 : 0); fzv = (input.down('KeyS') || input.down('ArrowDown') ? 1 : 0) - (input.down('KeyW') || input.down('ArrowUp') ? 1 : 0); }
    if (this.auto) { fx = 0; fzv = -1; } const l = Math.hypot(fx, fzv) || 1, want = !fz && (input.down('ShiftLeft') || input.down('ShiftRight')) && fzv < 0 && !this.heavy; if (this.stamina <= 0) this.winded = true; if (this.stamina > .3) this.winded = false; const sprint = want && !this.winded && (fx || fzv); this.stamina = clamp(this.stamina + (sprint ? -dt / 7.5 : dt / (this.winded ? 11 : 6))); this.breath = damp(this.breath, 1 - this.stamina, 1, dt);
    const sp = (sprint ? 4.35 : 2.25) * this.speedMul * (this.heavy ? .78 : 1), sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), wx = (fx * cs + fzv * sn) / l * sp, wz = (-fx * sn + fzv * cs) / l * sp, moving = fx || fzv, k = moving ? 9 : 11; this.vel.x = damp(this.vel.x, wx, k, dt); this.vel.z = damp(this.vel.z, wz, k, dt);
    const ox = this.pos.x, oz = this.pos.z, p = this.pos; const n = Math.ceil(Math.hypot(this.vel.x, this.vel.z) * dt / .12) || 1; for (let i = 0; i < n; i++) { p.x += this.vel.x * dt / n; p.z += this.vel.z * dt / n; this.collide(p); } if (this.bounds) this.bounds(p);
    const h = this.world.heightAt(p.x, p.z); p.y = damp(p.y, h, h > p.y ? 16 : 12, dt); const moved = Math.hypot(p.x - ox, p.z - oz); this.dist += moved; const v = moved / Math.max(dt, 1e-4); this.v = v;
    this.stepT += moved / (sprint ? 1.18 : .76); if (this.stepT >= 1) { this.stepT -= 1; this.foot = !this.foot; if (v > .4) bus.emit('footstep', { surface: this.surface(), run: sprint, pos: p }); }
    this.amp = damp(this.amp || 0, moving && v > .3 ? (sprint ? 1.65 : 1) : 0, 7, dt); const hb = settings.headBob ? this.amp : 0, ph = (this.stepT + (this.foot ? 1 : 0)) * Math.PI; const by = -Math.abs(Math.sin(ph)) * .034 * hb + .017 * hb, bx = Math.cos(ph) * .02 * hb;
    this.shake = Math.max(0, this.shake - dt * .9); const s2 = this.shake * this.shake, br = Math.sin(t * (1.3 + this.breath * 2.6)) * (.003 + this.breath * .011); this.eyeH = damp(this.eyeH ?? EYE, this.eye, 6, dt);
    const c = this.camera; c.position.set(p.x + bx * cs, p.y + this.eyeH + by + br, p.z - bx * sn); c.rotation.set(this.pitch + Math.sin(t * 31) * s2 * .02 + by * .12, this.yaw + Math.sin(t * 27) * s2 * .02, this.roll - bx * .16 + (fx ? -fx * .005 * hb : 0), 'YXZ'); this.fovKick = damp(this.fovKick, sprint ? 4 : 0, 5, dt); const f = this.fov ?? settings.fov + this.fovKick; if (Math.abs(c.fov - f) > .01) { c.fov = f; c.updateProjectionMatrix(); }
  }
}
