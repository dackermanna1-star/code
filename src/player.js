// First-person body: weighty acceleration, breathing and gait, capsule collision, swimming, and seamless crossing of portals (including mirrored space).
import * as THREE from 'three';
const V = THREE.Vector3, _a = new V(), _b = new V(), _d = new V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), UP = new V(0, 1, 0);
export class Player {
  constructor(sim) { this.sim = sim; this.pos = new V(); this.vel = new V(); this.yaw = 0; this.pitch = 0; this.roll = 0; this.h = 1; this.eye = 1.66; this.crouch = 0; this.gait = 0; this.bob = 0; this.land = 0; this.ground = true; this.fly = false; this.air = 0; this.sway = new V(); this.sens = .0021; this.keys = {}; this.mv = { x: 0, z: 0 }; this.cam = sim.engine.cam; this.cam.matrixAutoUpdate = false; this.cam.matrixWorldAutoUpdate = false; this.head = new V(); this.t = 0; this.speedMul = 1; }
  place(world, p, yawDeg = 0, room) { this.sim.world = world; this.pos.copy(p); this.vel.set(0, 0, 0); this.yaw = yawDeg * Math.PI / 180; this.pitch = 0; this.h = 1; this.room = room; this.sim.enter(world, true); this._cam(0); }
  look(dx, dy) { this.yaw -= dx * this.sens * this.h; this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch - dy * this.sens)); this.sway.x += dx * .00018; this.sway.y += dy * .00012; }
  forward(o = new V()) { return o.set(0, 0, -1).transformDirection(this.cam.matrixWorld); }
  update(dt) {
    const S = this.sim, w = S.world, K = this.keys; this.t += dt; let fx = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + this.mv.x, fz = (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0) + this.mv.z; const L = Math.hypot(fx, fz); if (L > 1) { fx /= L; fz /= L; } fx *= this.h; const run = K.ShiftLeft || K.ShiftRight;
    const swim = w.swim && w.swim(this.pos); const wantC = (K.KeyC || K.ControlLeft) && !swim ? 1 : 0; this.crouch += (wantC - this.crouch) * Math.min(1, dt * 9); if (!wantC && this.crouch > .02 && this.crouch < .98 && S.phys?.cast(this.head, UP, .35)) this.crouch = Math.min(1, this.crouch + dt * 9);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); _d.set(fx * cy + fz * sy, 0, -fx * sy + fz * cy); let sp = (run ? 3.3 : 1.62) * (1 - .45 * this.crouch) * (w.pace || 1) * this.speedMul; const g = w.gravity;
    if (swim || this.fly) {
      const cp = Math.cos(this.pitch), sp2 = Math.sin(this.pitch); _d.set(fx * cy + fz * sy * cp, -fz * sp2, -fx * sy + fz * cy * cp); if (K.Space) _d.y += .8; if (K.KeyC) _d.y -= .8; const k = 1 - Math.exp(-dt * (this.fly ? 8 : 1.5)); const s = this.fly ? sp * 2.5 : run ? 2.6 : 1.45; this.vel.x += (_d.x * s - this.vel.x) * k; this.vel.y += (_d.y * s - (this.fly ? 0 : .02) - this.vel.y) * k; this.vel.z += (_d.z * s - this.vel.z) * k; w.current?.(this, dt);
    } else {
      const acc = L > 0 ? 7.5 : 9.5, k = 1 - Math.exp(-dt * acc * (this.ground ? 1 : .18)); this.vel.x += (_d.x * sp - this.vel.x) * k; this.vel.z += (_d.z * sp - this.vel.z) * k; if (this.ground && this.vel.y < 0) this.vel.y = -.6; this.vel.y += g * dt; if (K.Space && this.ground && this.t - (this.tj || 0) > .5 && !this.crouch) { this.vel.y = 2.75; this.tj = this.t; this.ground = false; } this.vel.y = Math.max(this.vel.y, -22);
    }
    const ph = S.phys; _a.copy(this.vel).multiplyScalar(dt); const hh = .60 - .3 * this.crouch, r = .24, up = hh + r + .02;
    if (ph && !this.noclip) {
      ph.cap.setHalfHeight(hh); ph.body.setTranslation({ x: this.pos.x, y: this.pos.y + up, z: this.pos.z }, false); this.passing = null; const cr = w.portals.length ? this._near(w) : null; const fl = c => { const o = ph.owner.get(c.handle); if (!o) return true; if (o.node && o.node.carried) return false; if (cr && ((o.node && o.node === cr.door) || (cr.pass && cr.pass(o)))) return false; return !(o.node && o.node.ia.t === 'pick'); };
      ph.r.propagateModifiedBodyPositionsToColliders(); ph.kcc.computeColliderMovement(ph.cap, _a, undefined, undefined, fl); const m = ph.kcc.computedMovement(); const gr = ph.kcc.computedGrounded(); if (gr && !this.ground && this.vel.y < -1.6) { this.land = Math.min(1, -this.vel.y * .13); S.audio?.step(this, 1.5); } this.ground = gr; if (!gr) this.air += dt; else this.air = 0;
      if (dt > 0) { const ix = m.x / dt, iz = m.z / dt; if (Math.hypot(ix, iz) < Math.hypot(this.vel.x, this.vel.z) * .92) { this.vel.x += (ix - this.vel.x) * .6; this.vel.z += (iz - this.vel.z) * .6; } if (this.vel.y > 0 && m.y < _a.y * .4) this.vel.y = 0; } _a.set(m.x, m.y, m.z);
    }
    const before = this.head.clone(); this.pos.add(_a); const v = Math.hypot(_a.x, _a.z) / Math.max(dt, 1e-4); this.speed = v; if (this.ground && !swim) { const pg = this.gait; this.gait += v * dt / (run ? 1.02 : .74); if (Math.floor(pg) !== Math.floor(this.gait) && v > .35) S.audio?.step(this, run ? 1.25 : .5 + v * .28); }
    this.bobA = (this.bobA || 0) + ((this.ground && !swim ? Math.min(1, v / 1.6) : 0) - (this.bobA || 0)) * Math.min(1, dt * 7); this.land *= Math.exp(-dt * 7); this._cam(dt); this._cross(before, w); const wy = w.killY; if (wy !== undefined && this.pos.y < wy) w.onFall?.(this);
  }
  _cam(dt) {
    const b = this.bobA || 0, ph = this.gait * Math.PI, t = this.t, k = this.sim.set.bob ?? 1; const by = -Math.abs(Math.sin(ph)) * .026 * b * k, bx = Math.sin(ph) * .011 * b * k, br = Math.sin(t * 1.15) * .0032 + Math.sin(t * .43) * .0021; this.sway.multiplyScalar(Math.exp(-dt * 6)); const sw = this.sim.world?.swim?.(this.pos) ? 1 : 0; this.sm = (this.sm || 0) + (sw - (this.sm || 0)) * Math.min(1, dt * 2);
    const e = this.eye * (1 - .36 * this.crouch) + by + br - this.land * .16; this.head.copy(this.pos); this.head.y += e; const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); this.head.x += bx * cy; this.head.z -= bx * sy; this.roll += ((-this.sway.x * .5) - this.roll) * Math.min(1, dt * 8);
    _q.setFromEuler(new THREE.Euler(this.pitch + Math.sin(ph * 2) * .0016 * b * k + Math.sin(t * .8) * .006 * this.sm, this.yaw + Math.sin(t * .31) * .0011, this.roll * this.h + Math.sin(ph) * .0016 * b * k + Math.sin(t * .6) * .014 * this.sm, 'YXZ')); this.cam.matrixWorld.compose(this.head, _q, UP.clone().set(1, 1, 1)); if (this.h < 0) this.cam.matrixWorld.multiply(_m.makeScale(-1, 1, 1)); this.cam.matrixWorldInverse.copy(this.cam.matrixWorld).invert(); this.cam.position.copy(this.head);
  }
  _near(w) { for (const p of w.portals) { if (!p.enter || p.off || p.open() < .3) continue; p.local(this.head, _b); if (Math.abs(_b.x) < p.w / 2 + .35 && Math.abs(_b.z) < 1.1 && _b.y > -.6 && _b.y < p.h + .6) return p; } return null; }
  _cross(a, w) {
    for (const p of w.portals) {
      if (!p.enter || p.off || p.open() < .3) continue; const sa = p.side(a), sb = p.side(this.head); if (!(sa > 0 && sb <= 0) || sa - sb > 1.5) continue; const f = sa / (sa - sb); p.local(_b.lerpVectors(a, this.head, f), _b); if (Math.abs(_b.x) > p.w / 2 + .05 || _b.y < (p.shape === 'disc' ? -p.h : -.2) || _b.y > p.h + .1) continue;
      this.through(p); return;
    }
  }
  through(p) {
    const S = this.sim, from = S.world; const m = _m.multiplyMatrices(p.M, this.cam.matrixWorld), f = new V(0, 0, -1).transformDirection(m), hd = new V().setFromMatrixPosition(m), foot = this.pos.clone().applyMatrix4(p.M), vel = this.vel.clone().transformDirection(p.M).multiplyScalar(this.vel.length()); if (p.flip) this.h *= -1; const off = this.head.y - this.pos.y; this.pos.copy(hd); this.pos.y = p.keepFoot === false ? hd.y - off : foot.y; this.vel.copy(vel); this.pitch = Math.asin(Math.max(-1, Math.min(1, f.y))); this.yaw = Math.atan2(-f.x, -f.z); this.room = p.dst.room; const held = S.held; S.world = p.dst.world; S.enter(p.dst.world, false, p, from); if (held) S.carryThrough(p, from); this._cam(0); p.onCross?.(this);
  }
}
