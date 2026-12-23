// First-person body: Rapier character capsule, mouse look, footsteps, and what heat and smoke do to a person.
import { clamp, lerp } from './util.js';
import { DORMANT } from './world/items.js';

export const PLAYER_GROUP = (0x0002 << 16) | 0xffff; // member of group 2 only, so carried things can ignore us
export const CARRIED_GROUP = (0x0001 << 16) | 0xfffd;
const RADIUS = 0.27;
const STAND = 1.7,
  CROUCH = 1.02; // eye heights

export class Player {
  constructor(R, world, items, cam, spawn) {
    Object.assign(this, { R, world, items, cam, spawn });
    this.pos = { x: spawn[0], y: 0.05, z: spawn[1] };
    this.yaw = spawn[2];
    this.pitch = 0;
    this.vx = this.vy = this.vz = 0;
    this.eye = STAND;
    this.grounded = true;
    this.bob = 0;
    this.stride = 0;
    this.kick = 0;
    this.heat = 0;
    this.smoke = 0;
    this.blackout = 0;
    this.speedCap = Infinity;
    this.sound = null;
    this.half = 0.56;
    this.body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn[0], this.half + RADIUS + 0.05, spawn[1]));
    this.col = world.createCollider(R.ColliderDesc.capsule(this.half, RADIUS).setCollisionGroups(PLAYER_GROUP).setFriction(0), this.body);
    const c = (this.ctrl = world.createCharacterController(0.02));
    c.enableAutostep(0.3, 0.12, true);
    c.enableSnapToGround(0.25);
    c.setMaxSlopeClimbAngle(0.9);
    c.setApplyImpulsesToDynamicBodies(true);
    c.setCharacterMass(55);
  }

  look(dx, dy) {
    this.yaw -= dx;
    this.pitch = clamp(this.pitch - dy, -1.53, 1.53);
  }
  get forward() {
    const c = Math.cos(this.pitch);
    return { x: -Math.sin(this.yaw) * c, y: Math.sin(this.pitch), z: -Math.cos(this.yaw) * c };
  }
  get eyePos() {
    return { x: this.pos.x, y: this.pos.y + this.eye, z: this.pos.z };
  }

  // one fixed physics step. input: {x, z, run, crouch, jump}
  step(h, input, ignore) {
    const wantCrouch = input.crouch || (this.eye < STAND - 0.1 && this.ceilingLow());
    this.crouching = wantCrouch;
    const run = input.run && !wantCrouch && input.z < 0;
    const top = Math.min(this.speedCap, wantCrouch ? 1.5 : run ? 5.6 : 3.1);
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw),
      l = Math.hypot(input.x, input.z) || 1;
    const wx = ((input.x * c + input.z * s) / l) * top,
      wz = ((-input.x * s + input.z * c) / l) * top;
    const k = 1 - Math.exp(-h * (this.grounded ? 11 : 2.2)),
      move = input.x || input.z;
    this.vx = lerp(this.vx, move ? wx : 0, k);
    this.vz = lerp(this.vz, move ? wz : 0, k);
    if (this.grounded) {
      this.vy = -0.6;
      if (input.jump) {
        this.vy = 4.3;
        this.grounded = false;
      }
    } else this.vy -= 11.5 * h;

    const half = wantCrouch ? 0.24 : 0.56;
    if (half !== this.half) {
      this.half = half;
      this.col.setHalfHeight(half);
    }
    const cy = this.pos.y + this.half + RADIUS;
    this.body.setTranslation({ x: this.pos.x, y: cy, z: this.pos.z }, false);
    this.col.setTranslation({ x: this.pos.x, y: cy, z: this.pos.z });
    this.ctrl.computeColliderMovement(
      this.col,
      { x: this.vx * h, y: this.vy * h, z: this.vz * h },
      undefined,
      undefined,
      (o) => !ignore.has(this.items.h2i.get(o.handle)),
    );
    this.bump();
    const m = this.ctrl.computedMovement(),
      was = this.grounded,
      fall = this.vy;
    this.grounded = this.ctrl.computedGrounded();
    if (this.vy > 0 && m.y < this.vy * h * 0.4) this.vy = 0;
    this.pos.x += m.x;
    this.pos.y = Math.max(0, this.pos.y + m.y);
    this.pos.z += m.z;
    if (this.pos.y <= 0.001) this.grounded = this.grounded || this.vy <= 0;
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + this.half + RADIUS, z: this.pos.z });

    const d = Math.hypot(m.x, m.z);
    this.shove(h, d);
    this.speed = d / h;
    if (this.grounded && !was && fall < -2.5) {
      this.kick = clamp(-fall * 0.03, 0, 0.22);
      this.sound?.step(this.pos.x, this.pos.z, true, false);
    }
    if (this.grounded && d > 0.002) {
      this.stride += d;
      this.bob += d * (run ? 3.6 : 4.4);
      if (this.stride > (run ? 1.25 : wantCrouch ? 0.6 : 0.82)) {
        this.stride = 0;
        this.sound?.step(this.pos.x, this.pos.z, run, this.wetFloor?.(this.pos.x, this.pos.z));
      }
    }
    this.running = run && this.speed > 3.5;
  }

  ceilingLow() {
    const h = this.items.raycast(this.pos.x, this.pos.y + 1, this.pos.z, 0, 1, 0, 0.85);
    return !!h;
  }

  // walking into light stock knocks it loose instead of treating it like a wall
  bump() {
    const speed = Math.hypot(this.vx, this.vz);
    if (speed < 1.8) return;
    for (let i = 0; i < this.ctrl.numComputedCollisions(); i++) {
      const hit = this.ctrl.computedCollision(i),
        id = hit?.collider && this.items.h2i.get(hit.collider.handle);
      if (id === undefined || this.items.st[id] !== DORMANT || this.items.anch[id]) continue;
      const m = this.items.mass(id);
      if (m > speed * 4.5) continue;
      const top = this.items.pos[id * 3 + 1] + this.items.half[id * 3 + 1];
      if (top < this.pos.y + 0.28) continue; // step over it
      const k = clamp(14 / (m + 8)) * 0.8;
      this.items.wake(id, [this.vx * k, 0.4 * k, this.vz * k]);
    }
  }

  // feet stopped by a pallet while the body keeps going: shoulder into whatever stands at chest height
  shove(h, moved) {
    this.shoveT = Math.max(0, (this.shoveT || 0) - h);
    const v = Math.hypot(this.vx, this.vz);
    if (v < 3.6 || moved > v * h * 0.4) return;
    if (this.shoveT <= 0) {
      const dx = this.vx / v,
        dz = this.vz / v,
        it = this.items,
        near = [];
      it.query(this.pos.x + dx * 0.55, this.pos.y + 0.95, this.pos.z + dz * 0.55, 0.3, 0.5, 0.3, (i) => {
        if (it.st[i] === DORMANT && !it.anch[i] && it.mass(i) < 16) near.push(i);
      });
      near.sort((a, b) => it.pos[b * 3 + 1] - it.pos[a * 3 + 1]);
      for (const i of near.slice(0, 4)) {
        const k = (v * 0.75) / (1 + it.mass(i) * 0.12);
        it.wake(i, [dx * k, 0.35 * k, dz * k], [dz * k, 0, -dx * k]);
      }
      if (near.length) {
        this.shoveT = 0.55;
        this.kick = 0.05;
        this.sound?.play('fall', this.pos.x + dx * 0.5, 1, this.pos.z + dz * 0.5, 0.6);
      }
    }
    this.vx *= 0.25;
    this.vz *= 0.25; // you stop, too
  }

  // per rendered frame: camera, exposure to heat and smoke
  update(dt, fire) {
    this.eye = lerp(this.eye, this.crouching ? CROUCH : STAND, 1 - Math.exp(-dt * 10));
    this.kick *= Math.exp(-dt * 9);
    const amp = clamp((this.speed || 0) / 5) * (this.grounded ? 1 : 0);
    this.sway = lerp(this.sway || 0, amp, 1 - Math.exp(-dt * 8));
    const e = this.eyePos;
    this.cam.position.set(
      e.x + Math.cos(this.yaw) * Math.cos(this.bob * 0.5) * 0.018 * this.sway,
      e.y - this.kick - Math.abs(Math.sin(this.bob * 0.5)) * 0.045 * this.sway,
      e.z - Math.sin(this.yaw) * Math.cos(this.bob * 0.5) * 0.018 * this.sway,
    );
    this.cam.rotation.set(this.pitch, this.yaw, Math.cos(this.bob * 0.5) * 0.0025 * this.sway, 'YXZ');

    let flux = 0;
    for (const c of fire.lit || []) {
      const d2 = (c.x - e.x) ** 2 + (c.y - e.y) ** 2 + (c.z - e.z) ** 2;
      flux += (c.p * 1.1) / (d2 + 0.5);
    }
    const gas = (fire.gasAt(e.x, e.y, e.z, 1) * 255) / 130,
      dens = (fire.gasAt(e.x, e.y, e.z, 0) * 255) / 200;
    this.dose = Math.max(0, flux - 1.6) * 0.09 + Math.max(0, gas - 0.18) * 0.5;
    this.heat = clamp(this.heat + (this.dose > 0.004 ? this.dose : -0.1) * dt, 0, 1.05);
    this.smoke = clamp(this.smoke + (dens > 0.06 ? dens * 0.11 : -0.07) * dt, 0, 1.05);
    this.density = dens;
    return this.heat >= 1 || this.smoke >= 1;
  }

  respawn() {
    const [x, z, yaw] = this.spawn;
    this.pos = { x, y: 0.05, z };
    this.yaw = yaw;
    this.pitch = 0;
    this.vx = this.vy = this.vz = 0;
    this.heat = this.smoke = 0;
  }
}
