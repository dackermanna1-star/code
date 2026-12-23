import { MATERIALS } from '../shared/materials';
import { clamp, damp, type Vec3 } from '../shared/vec';
import { ground as land } from '../world/ground';
import { type Bodies, type Body, GROUPS, RAPIER } from './bodies';
import { PLAYER, type MoveInput, type SimEvent } from './protocol';

const RADIUS = 0.32,
  STAND = 1.76,
  CROUCH = 1.15,
  SKIN = 0.02;
const SPEED = { walk: 3.5, sprint: 6.1, crouch: 1.7 } as const;
const JUMP = 4.5,
  GRAVITY = 11.5;

/** First-person character: kinematic capsule, sweeps against castle and debris, gets hurt. */
export class Player {
  pos: Vec3;
  vel: Vec3 = [0, 0, 0];
  health = 100;
  dead = 0;
  grounded = true;
  /** 0 standing, 1 crouched. */
  crouch = 0;
  private airborne = 0;
  private fallSpeed = 0;
  private stride = 0;
  private hurtAt = -10;
  private stuck = 0;
  private coyote = 0;
  private jumpBuffer = 0;
  private readonly rb: RAPIER.RigidBody;
  private readonly col: RAPIER.Collider;
  private readonly ctl: RAPIER.KinematicCharacterController;
  private height = STAND;
  invulnerable = false;
  now = 0;
  held: Body | null = null;
  /** Asked when the player walks into settled rubble; true when it can move again. */
  onKick: (b: Body) => boolean = () => false;
  focus = 0;
  private focusTimer = 0;
  events: SimEvent[] = [];
  /** Metres of water above the feet. */
  wet = 0;
  private dry = true;

  constructor(
    private readonly b: Bodies,
    private readonly spawn: Vec3,
    private readonly ground: (x: number, z: number) => number,
  ) {
    this.pos = [spawn[0], this.floor() + 0.03, spawn[2]];
    this.rb = b.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn[0], this.pos[1] + STAND / 2, spawn[2]),
    );
    this.col = b.world.createCollider(
      RAPIER.ColliderDesc.capsule(STAND / 2 - RADIUS, RADIUS)
        .setCollisionGroups(GROUPS.player)
        .setFriction(0.2),
      this.rb,
    );
    const c = (this.ctl = b.world.createCharacterController(SKIN));
    c.enableAutostep(0.46, 0.16, true);
    c.enableSnapToGround(0.38);
    c.setMaxSlopeClimbAngle(0.92);
    c.setMinSlopeSlideAngle(1.0);
    c.setApplyImpulsesToDynamicBodies(true);
    c.setCharacterMass(90);
  }
  /** Height of the floor the player starts on: the ground, or an upper storey. */
  private floor(): number {
    const [x, y, z] = this.spawn,
      g = this.ground(x, z);
    return y - g > 2 ? y : g;
  }
  get eye(): Vec3 {
    return [this.pos[0], this.pos[1] + this.eyeHeight, this.pos[2]];
  }
  get eyeHeight(): number {
    return 1.63 - 0.62 * this.crouch;
  }

  private resize(h: number): void {
    if (Math.abs(h - this.height) < 1e-3) return;
    this.height = h;
    this.col.setHalfHeight(h / 2 - RADIUS);
  }
  private place(): void {
    const y = this.pos[1] + this.height / 2;
    this.rb.setNextKinematicTranslation({ x: this.pos[0], y, z: this.pos[2] });
  }
  /** Put the player at the start, on top of whatever lies there now. */
  private restart(): void {
    const [x, , z] = this.spawn,
      top = this.floor() + 3,
      h = this.b.world.castRay(
        new RAPIER.Ray({ x, y: top, z }, { x: 0, y: -1, z: 0 }),
        4,
        true,
        undefined,
        GROUPS.player,
        this.col,
      );
    this.teleport([x, h ? top - h.timeOfImpact + 0.03 : top - 2.97, z]);
  }
  private teleport(p: Vec3): void {
    this.pos = [...p];
    this.vel = [0, 0, 0];
    this.rb.setTranslation({ x: p[0], y: p[1] + this.height / 2, z: p[2] }, true);
  }
  private blocked(): boolean {
    let hit = false;
    const h = STAND / 2 - RADIUS;
    this.b.world.intersectionsWithShape(
      { x: this.pos[0], y: this.pos[1] + STAND / 2 + 0.03, z: this.pos[2] },
      { x: 0, y: 0, z: 0, w: 1 },
      new RAPIER.Capsule(h, RADIUS * 0.9),
      () => {
        hit = true;
        return false;
      },
      undefined,
      GROUPS.player,
      this.col,
    );
    return hit;
  }

  hurt(amount: number, from: Vec3, blast = 0): void {
    if (this.dead > 0) return;
    this.events.push({ k: 'hurt', amount, from, blast });
    if (this.invulnerable) return;
    this.health -= amount;
    this.hurtAt = this.now;
    if (this.health <= 0) {
      this.health = 0;
      this.dead = 2.6;
      this.events.push({ k: 'dead' });
    }
  }
  /** Overpressure in kPa and its direction. */
  blast(kPa: number, dir: Vec3, from: Vec3): void {
    if (kPa < 3) return;
    const s = Math.min(11, Math.sqrt(kPa) * 0.62);
    this.vel[0] += dir[0] * s;
    this.vel[1] += Math.min(5, dir[1] * s + s * 0.35);
    this.vel[2] += dir[2] * s;
    this.grounded = false;
    this.coyote = 0;
    this.hurt(Math.max(0, (kPa - 28) * 0.34), from, clamp(kPa / 120, 0, 1));
  }

  step(dt: number, m: MoveInput): void {
    this.now += dt;
    if (this.dead > 0) {
      this.dead -= dt;
      if (this.dead <= 0) {
        this.health = 100;
        this.restart();
      }
    }
    const sy = Math.sin(m.yaw),
      cy = Math.cos(m.yaw),
      l = Math.max(1, Math.hypot(m.x, m.z)),
      ix = this.dead > 0 ? 0 : m.x / l,
      iz = this.dead > 0 ? 0 : m.z / l,
      wx = ix * cy + iz * sy,
      wz = -ix * sy + iz * cy,
      p = this.pos,
      v = this.vel;
    if (this.now - this.hurtAt > 4) this.health = Math.min(100, this.health + dt * 14);
    if (m.fly) {
      const cp = Math.cos(m.pitch),
        sp = Math.sin(m.pitch),
        s = m.sprint ? 16 : 6,
        k = damp(9, dt),
        f = -iz;
      const t: Vec3 = [(ix * cy - f * sy * cp) * s, (f * sp + m.up) * s, (-ix * sy - f * cy * cp) * s];
      for (let c = 0; c < 3; c++) {
        v[c]! += (t[c]! - v[c]!) * k;
        p[c]! += v[c]! * dt;
      }
      p[1] = Math.max(p[1], this.ground(p[0], p[2]) - 1.2);
      this.rb.setTranslation({ x: p[0], y: p[1] + this.height / 2, z: p[2] }, false);
      this.grounded = false;
      this.crouch = 0;
      return;
    }
    // Crouch only gets up where there is room.
    const want = m.crouch || (this.crouch > 0.5 && this.blocked()) ? 1 : 0;
    this.crouch += (want - this.crouch) * damp(13, dt);
    if (Math.abs(want - this.crouch) < 0.01) this.crouch = want;
    this.resize(want ? CROUCH : STAND);
    if (this.wet > 0.15 && this.dry) {
      const drop = Math.max(0.6, -v[1]);
      this.events.push({ k: 'splash', pos: [p[0], p[1] + this.wet, p[2]], power: Math.min(8, drop * 1.3) });
      v[1] *= 0.4;
    }
    this.dry = this.wet < 0.1;
    const heavy = 1 - 0.5 * clamp(this.wet / 1.1, 0, 1),
      speed = heavy * (want ? SPEED.crouch : m.sprint && iz < 0.1 ? SPEED.sprint : SPEED.walk),
      k = this.grounded ? damp(ix || iz ? 11 : 13, dt) : damp(1.6, dt);
    v[0] += (wx * speed - v[0]) * k;
    v[2] += (wz * speed - v[2]) * k;
    this.jumpBuffer = m.jump ? 0.12 : this.jumpBuffer - dt;
    this.coyote = this.grounded ? 0.1 : this.coyote - dt;
    if (this.jumpBuffer > 0 && this.coyote > 0 && this.dead <= 0) {
      v[1] = JUMP;
      this.grounded = false;
      this.coyote = this.jumpBuffer = 0;
      this.ctl.disableSnapToGround();
    } else if (this.grounded) {
      v[1] = -1.2;
      this.ctl.enableSnapToGround(0.38);
    } else {
      v[1] -= GRAVITY * (this.wet > 0.6 ? 0.45 : 1) * dt;
      if (this.wet > 0.3) v[1] *= Math.exp(-dt * 1.6);
    }
    this.ctl.computeColliderMovement(
      this.col,
      { x: v[0] * dt, y: v[1] * dt, z: v[2] * dt },
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
      GROUPS.player,
      this.held
        ? (c) => {
            const i = this.b.elemOf.get(c.handle);
            return i === undefined || this.b.bodyOf[i] !== this.held;
          }
        : undefined,
    );
    const d = this.ctl.computedMovement(),
      was = this.grounded;
    this.grounded = this.ctl.computedGrounded() && v[1] <= 0.5;
    const moved = Math.hypot(d.x, d.z),
      asked = Math.hypot(v[0], v[2]) * dt;
    if (moved < asked * 0.9) this.kick();
    if (asked > 1e-4 && moved < asked * 0.98) {
      const f = Math.max(0.05, moved / asked),
        r = 0.35;
      v[0] *= 1 - r + r * f;
      v[2] *= 1 - r + r * f;
    }
    if (!was && v[1] > 0 && d.y < v[1] * dt * 0.3) v[1] = 0;
    p[0] += d.x;
    p[1] += d.y;
    p[2] += d.z;
    // Never fall through the soil, and climb out when buried.
    const g = this.ground(p[0], p[2]);
    if (p[1] < g - 0.05) {
      p[1] = g + 0.02;
      this.grounded = true;
      v[1] = 0;
    }
    this.stuck = (ix || iz) && moved < asked * 0.05 && Math.abs(d.y) < 1e-3 ? this.stuck + dt : 0;
    if (this.stuck > 0.9 && this.overlapping()) {
      p[1] += 0.12;
    }
    p[0] = clamp(p[0], -46, 46);
    p[2] = clamp(p[2], -46, 46);
    if (!this.grounded) {
      this.airborne += dt;
      this.fallSpeed = Math.max(0, -v[1]);
    } else {
      if (this.airborne > 0.12) {
        this.events.push({ k: 'land', speed: this.fallSpeed, mat: this.under().mat });
        if (this.fallSpeed > 9.5) this.hurt((this.fallSpeed - 9.5) * 11, [p[0], p[1] - 1, p[2]]);
        // Nobody climbs back up a tower: those who cannot die start again at the top.
        if (p[1] < land().abyss && this.dead <= 0) this.restart();
      }
      this.airborne = 0;
      this.stride += moved;
      const step = want ? 1.15 : m.sprint ? 2.0 : 1.5;
      if (this.stride > step) {
        this.stride -= step;
        if (this.wet > 0.08)
          this.events.push({ k: 'splash', pos: [p[0], p[1] + this.wet, p[2]], power: want ? 0.5 : 1 });
        else this.events.push({ k: 'step', pos: [...p], ...this.under(), loud: want ? 0.35 : m.sprint ? 1 : 0.65 });
      }
    }
    this.place();
  }
  private overlapping(): boolean {
    let hit = false;
    this.b.world.intersectionsWithShape(
      { x: this.pos[0], y: this.pos[1] + this.height / 2 + 0.02, z: this.pos[2] },
      { x: 0, y: 0, z: 0, w: 1 },
      new RAPIER.Capsule(this.height / 2 - RADIUS, RADIUS * 0.85),
      () => {
        hit = true;
        return false;
      },
      undefined,
      GROUPS.player,
      this.col,
    );
    return hit;
  }
  private under(): { mat: number; loose: boolean } {
    const h = this.b.world.castRay(
        new RAPIER.Ray({ x: this.pos[0], y: this.pos[1] + 0.3, z: this.pos[2] }, { x: 0, y: -1, z: 0 }),
        0.8,
        true,
        undefined,
        GROUPS.player,
        this.col,
      ),
      i = h ? this.b.elemOf.get(h.collider.handle) : undefined;
    return i === undefined
      ? { mat: land().mat, loose: false }
      : { mat: this.b.e.mat[i]!, loose: this.b.e.body[i] !== 0 };
  }

  /** Debris that lands on the player hurts and shoves. Call before velocities are refreshed. */
  struck(): void {
    if (this.dead > 0) return;
    this.b.world.contactPairsWith(this.col, (c) => {
      const i = this.b.elemOf.get(c.handle),
        b = i === undefined ? null : this.b.bodyOf[i];
      if (!b || b.frozen || b === this.held || b.kind === 'door') return;
      const T = b.rb.translation(),
        dx = this.pos[0] - T.x,
        dy = this.pos[1] + 0.9 - T.y,
        dz = this.pos[2] - T.z,
        l = Math.hypot(dx, dy, dz) + 0.01,
        s = (b.vx * dx + b.vy * dy + b.vz * dz) / l;
      if (s < 2.6) return;
      const soft = MATERIALS[this.b.e.mat[i!]!]!.sound === 'soft' ? 0.3 : 1;
      this.hurt(Math.min(100, (s - 2.2) * Math.sqrt(b.mass) * 0.75 * soft), [T.x, T.y, T.z]);
      const k = Math.min(5, (s * b.mass) / (b.mass + 90));
      this.vel[0] += (dx / l) * k;
      this.vel[2] += (dz / l) * k;
    });
  }

  /** What the player is looking at and could use: 1 door, 2 something to pick up. */
  look(dir: Vec3): { kind: number; body: Body | null; point: Vec3 } {
    const e = this.eye,
      ray = new RAPIER.Ray({ x: e[0], y: e[1], z: e[2] }, { x: dir[0], y: dir[1], z: dir[2] }),
      h = this.b.world.castRay(ray, 2.5, true, undefined, GROUPS.rayAll, this.col),
      i = h ? this.b.elemOf.get(h.collider.handle) : undefined,
      b = i === undefined ? null : this.b.bodyOf[i]!;
    const point: Vec3 = h
      ? [e[0] + dir[0] * h.timeOfImpact, e[1] + dir[1] * h.timeOfImpact, e[2] + dir[2] * h.timeOfImpact]
      : e;
    return {
      kind: !b ? 0 : b.joint && b.kind === 'door' ? 1 : b.kind !== 'hanging' && !b.joint && b.mass < 75 ? 2 : 0,
      body: b,
      point,
    };
  }
  take(b: Body): void {
    this.drop();
    this.held = b;
    b.held = true;
    b.rb.wakeUp();
  }
  drop(): void {
    if (this.held) this.held.held = false;
    this.held = null;
  }
  /** Small settled debris in the way gives and rolls aside. */
  private kick(): void {
    for (let k = 0; k < this.ctl.numComputedCollisions(); k++) {
      const c = this.ctl.computedCollision(k),
        i = c?.collider ? this.b.elemOf.get(c.collider.handle) : undefined,
        b = i === undefined ? null : this.b.bodyOf[i];
      if (!b?.frozen || b.mass > 80 || !this.onKick(b)) continue;
      const s = 1.2 / (1 + b.mass / 40);
      b.rb.setLinvel({ x: this.vel[0] * s, y: 0.5, z: this.vel[2] * s }, true);
    }
  }
  carry(dt: number, dir: Vec3): void {
    this.focusTimer -= dt;
    if (this.focusTimer <= 0) {
      this.focusTimer = 0.1;
      this.focus = this.held ? 3 : this.look(dir).kind;
    }
    const b = this.held;
    if (!b) return;
    if (!this.b.all.has(b) || b.frozen || this.dead > 0) return this.drop();
    const e = this.eye,
      r = 0.75 + Math.min(0.9, Math.cbrt(b.mass / 300)),
      T = b.rb.translation(),
      t: Vec3 = [e[0] + dir[0] * r * 1.35, e[1] + dir[1] * r * 1.35 - 0.22, e[2] + dir[2] * r * 1.35],
      d: Vec3 = [t[0] - T.x, t[1] - T.y, t[2] - T.z];
    if (Math.hypot(...d) > 2.6) return this.drop();
    const s = 11 / (1 + b.mass / 60);
    b.rb.setLinvel({ x: d[0] * s + this.vel[0], y: d[1] * s + 0.16, z: d[2] * s + this.vel[2] }, true);
    const w = b.rb.angvel();
    b.rb.setAngvel({ x: w.x * 0.86, y: w.y * 0.86, z: w.z * 0.86 }, true);
    b.shield = 0.1;
  }
  respawn(): void {
    this.health = 100;
    this.dead = 0;
    this.drop();
    this.restart();
  }
  write(): Float32Array {
    const f = new Float32Array(PLAYER),
      p = this.pos,
      v = this.vel;
    f.set([
      p[0],
      p[1],
      p[2],
      v[0],
      v[1],
      v[2],
      this.eyeHeight,
      this.grounded ? 1 : 0,
      this.health,
      this.focus,
      this.dead,
      this.crouch,
    ]);
    return f;
  }
}
