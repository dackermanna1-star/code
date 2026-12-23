// Over-the-shoulder camera on a collision-aware arm. Smooth by design: no head bob, shake is short and decays quickly.
import * as THREE from 'three';
import { clamp, damp, lerp } from '../core/math.js';

const SKIP = { skip: c => c.rail || c.soft || (c.y1 - c.y0 < 0.5 && !c.slab) };
export class ShoulderCam {
  constructor() {
    this.cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.07, 90);
    this.yaw = 0;
    this.pitch = -0.05;
    this.side = 1;
    this.s = 1;
    this.dist = 1.8;
    this.h = 1.5;
    this.trauma = 0;
    this.kp = 0;
    this.ky = 0;
    this.kpv = 0;
    this.t = 0;
    this.fov = 60;
    this.baseFov = 60;
    this.aim = 0;
    this.px = this.pz = 0;
    this.py = undefined;
    this.f = [0, 0, 1];
    this.shakeK = 1;
    this.lean = 0;
    this.pull = 0;
  }
  look(dx, dy) {
    this.yaw -= dx;
    this.pitch = clamp(this.pitch - dy, -1.15, 1.05);
  }
  kick(p, y) {
    this.kpv += p * 14;
    this.pitch = Math.min(1.05, this.pitch + p * 0.32);
    this.yaw += y;
  }
  shake(k) {
    this.trauma = Math.min(1, this.trauma + k);
  }
  update(dt, pl, world, o = {}) {
    this.t += dt;
    this.aim += ((o.aim ? 1 : 0) - this.aim) * damp(0.055, dt);
    this.s += (this.side - this.s) * damp(0.09, dt);
    const a = this.aim;
    const wantH = pl.crouchW > 0.5 ? 1.08 : 1.5;
    this.h += ((o.low ?? wantH) - this.h) * damp(0.12, dt);
    if (this.py === undefined) {
      this.px = pl.x;
      this.pz = pl.z;
      this.py = pl.y;
    }
    this.px += (pl.sx - this.px) * damp(0.028, dt);
    this.pz += (pl.sz - this.pz) * damp(0.028, dt);
    this.py += (pl.y - this.py) * damp(Math.abs(pl.y - this.py) > 1.5 ? 0.01 : 0.07, dt);
    this.kpv += (-this.kp * 190 - this.kpv * 20) * dt;
    this.kp += this.kpv * dt;
    const tr = this.trauma * this.trauma * this.shakeK,
      n = q => Math.sin(this.t * 31 + q * 17) * 0.6 + Math.sin(this.t * 47.3 + q * 5) * 0.4;
    this.trauma = Math.max(0, this.trauma - dt * 2.1);
    const br = Math.sin(this.t * 1.35) * 0.0022 + Math.sin(this.t * 0.7 + 1) * 0.0016;
    const yaw = this.yaw + tr * 0.022 * n(1) + (o.swayX || 0),
      pitch = clamp(this.pitch + this.kp * 0.05 + tr * 0.02 * n(2) + br * (1 - a * 0.4) + (o.swayY || 0), -1.3, 1.3),
      cp = Math.cos(pitch),
      sp = Math.sin(pitch),
      sy = Math.sin(yaw),
      cy = Math.cos(yaw),
      F = this.f;
    F[0] = sy * cp;
    F[1] = sp;
    F[2] = cy * cp;
    const px = this.px,
      py = this.py + this.h,
      pz = this.pz,
      side = lerp(0.44, 0.4, a) * this.s,
      back = lerp(o.sprint ? 2.15 : 1.95, 0.88, a) + this.pull,
      up = lerp(0.1, 0.1, a) - Math.min(0, pitch) * 0.12 * (1 - a);
    // shoulder point, kept out of walls
    let rx = -cy * side,
      rz = sy * side;
    const sl = Math.hypot(rx, rz) || 1e-4;
    const h0 = world.ray(px, py, pz, rx / sl, 0, rz / sl, sl + 0.2, SKIP);
    if (h0) {
      const k = Math.max(0, h0.t - 0.2) / sl;
      rx *= k;
      rz *= k;
    }
    const X = px + rx,
      Y = py + up,
      Z = pz + rz;
    let d = back;
    for (const [ox, oy] of [
      [0, 0],
      [0.13, 0.08],
      [-0.13, 0.08],
      [0, -0.12],
    ]) {
      const qx = X - cy * ox,
        qz = Z + sy * ox,
        h = world.ray(qx, Y + oy, qz, -F[0], -F[1], -F[2], back + 0.2, SKIP);
      if (h) d = Math.min(d, Math.max(0.18, h.t - 0.16));
    }
    const gy = world.ground(X - F[0] * d, Y + 0.4, Z - F[2] * d, 0.1).y;
    this.dist = d < this.dist ? lerp(this.dist, d, damp(0.018, dt)) : lerp(this.dist, d, damp(0.2, dt));
    const c = this.cam;
    c.position.set(X - F[0] * this.dist, Math.max(Y - F[1] * this.dist, gy + 0.16), Z - F[2] * this.dist);
    c.up.set(0, 1, 0);
    c.lookAt(c.position.x + F[0], c.position.y + F[1], c.position.z + F[2]);
    if (tr > 0.001) c.rotateZ(tr * 0.02 * n(3));
    const fv = lerp(this.baseFov + (o.sprint ? 4 : 0), this.baseFov * (o.zoom || 0.7), a);
    this.fov += (fv - this.fov) * damp(0.06, dt);
    c.fov = this.fov;
    c.updateMatrixWorld();
    c.updateProjectionMatrix();
  }
}
