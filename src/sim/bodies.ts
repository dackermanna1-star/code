import RAPIER from '@dimforge/rapier3d-simd-compat';
import { elementCorners, Flag, Shape, type ElementStore } from '../shared/elements';
import { FRAGS } from '../shared/fraglib';
import { GEN } from '../shared/gen';
import { Mat, MATERIALS } from '../shared/materials';
import { props } from '../shared/props';
import { qconj, qmul, qrotv, type Quat, type Vec3 } from '../shared/vec';
import { MAX_SLOTS } from './slots';
import { elementMass } from './structure';

export type BodyKind = 'debris' | 'furniture' | 'prop' | 'door' | 'hanging';

// Collision groups: membership in the high half, filter in the low half.
const STATIC = 1,
  SOLID = 2,
  SMALL = 4,
  PLAYER = 8,
  SHOT = 16,
  DOOR = 32;
const grp = (m: number, f: number): number => ((m << 16) | f) >>> 0;
export const GROUPS = {
  static: grp(STATIC, 0xffff),
  solid: grp(SOLID, STATIC | SOLID | SMALL | PLAYER | SHOT | DOOR),
  small: grp(SMALL, STATIC | SOLID | SHOT | DOOR),
  player: grp(PLAYER, STATIC | SOLID | DOOR),
  shot: grp(SHOT, STATIC | SOLID | SMALL | DOOR),
  /** A leaf on its hinges does not rub against its own frame. */
  door: grp(DOOR, SOLID | SMALL | PLAYER | SHOT),
  /** Circling in a Blue. */
  captive: grp(SOLID, STATIC | PLAYER | SHOT),
  /** Ray filters. */
  rayAll: grp(0xffff, STATIC | SOLID | SMALL | DOOR),
  raySolid: grp(0xffff, STATIC | SOLID | DOOR),
  rayStatic: grp(0xffff, STATIC),
};
/** Below this volume a part ignores the player and other small parts. */
const SMALL_VOLUME = 0.0035;

export class Body {
  slot = 0;
  elems: number[] = [];
  mass = 0;
  frozen = false;
  joint: RAPIER.ImpulseJoint | null = null;
  group = 0;
  /** Velocity after the previous step. */
  vx = 0;
  vy = 0;
  vz = 0;
  wx = 0;
  wy = 0;
  wz = 0;
  /** Strongest contact in the current step. */
  hitElem = -1;
  hitOther = -1;
  hitForce = 0;
  age = 0;
  /** Seconds it has been nearly at rest. */
  calm = 0;
  /** Carried by the player. */
  held = false;
  /** Seconds during which contacts do not damage it (freshly separated parts still touch). */
  shield = 0;
  /** Elements that carry the joint; without them the rest comes loose. */
  pins: number[] | null = null;
  constructor(
    readonly rb: RAPIER.RigidBody,
    readonly kind: BodyKind,
  ) {}
}

/** Rapier world plus the mapping between elements, colliders and bodies. */
export class Bodies {
  readonly world: RAPIER.World;
  readonly events = new RAPIER.EventQueue(true);
  readonly bodyOf: (Body | null)[];
  readonly col: (RAPIER.Collider | null)[];
  readonly elemOf = new Map<number, number>();
  readonly all = new Set<Body>();
  readonly active: Body[] = [];
  private readonly slots: number[] = [];
  /** Elements created or moved between frames since the last message, and slots to forget. */
  readonly changed = new Set<number>();
  readonly removed: number[] = [];
  readonly ground: RAPIER.RigidBody;
  private readonly hullPts: Float32Array;
  readonly mass: Float32Array;
  private readonly t = { x: 0, y: 0, z: 0 };
  private readonly r = { x: 0, y: 0, z: 0, w: 1 };

  constructor(
    readonly e: ElementStore,
    hulls: Float32Array,
  ) {
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    // No soft bodies here, so skip the wrapper's scans over every collider after each step and removal.
    this.world.mapNewSoftBodies = () => {};
    this.world.colliders.unmapRemovedColliders = () => {};
    const ip = this.world.integrationParameters;
    ip.dt = 1 / 60;
    ip.numSolverIterations = 4;
    this.hullPts = hulls;
    this.mass = new Float32Array(e.cap);
    this.bodyOf = new Array<Body | null>(e.cap).fill(null);
    this.col = new Array<RAPIER.Collider | null>(e.cap).fill(null);
    for (let i = MAX_SLOTS - 1; i > 0; i--) this.slots.push(i);
    this.ground = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  }
  get freeSlots(): number {
    return this.slots.length;
  }
  get canThaw(): boolean {
    return this.slots.length > 0;
  }

  private shape(i: number): RAPIER.ColliderDesc {
    const e = this.e,
      hx = e.half[i * 3]!,
      hy = e.half[i * 3 + 1]!,
      hz = e.half[i * 3 + 2]!,
      C = RAPIER.ColliderDesc,
      sub = e.sub[i]!;
    const hull = (h: [number, number], s: number): RAPIER.ColliderDesc => {
      const a = this.hullPts.slice(h[0] * 3, (h[0] + h[1]) * 3);
      for (let k = 0; k < a.length; k++) a[k]! *= s;
      return C.convexHull(a) ?? C.cuboid(hx, hy, hz);
    };
    switch (e.shape[i]) {
      case Shape.Cyl:
        return C.cylinder(hy, hx);
      case Shape.Frag: {
        const f = FRAGS[sub]!,
          n = f.hull.length / 3,
          a = new Float32Array(n * 3);
        for (let k = 0; k < n; k++) {
          a[k * 3] = (f.hull[k * 3]! - f.c[0]) * hx * 0.965;
          a[k * 3 + 1] = (f.hull[k * 3 + 1]! - f.c[1]) * hy * 0.965;
          a[k * 3 + 2] = (f.hull[k * 3 + 2]! - f.c[2]) * hz * 0.965;
        }
        return C.convexHull(a) ?? C.ball(0.05);
      }
      case Shape.Prop: {
        const p = props().list[sub]!,
          by = hx / p.half[0];
        return p.collider === 'cylinder'
          ? C.cylinder(hy, Math.min(hx, hz) * (e.mat[i] === Mat.Leaf ? 0.35 : 1))
          : p.collider === 'box'
            ? C.cuboid(hx, hy, hz)
            : hull(p.hull, 0.98 * by);
      }
      case Shape.Piece:
        return hull(props().pieces[sub]!.hull, (0.95 * hx) / props().pieces[sub]!.half[0]);
      case Shape.Gen: {
        const g = GEN[sub]!;
        // Leaves give way: only the middle of a plant is solid.
        if (g.mat === Mat.Leaf) return C.cylinder(hy, hx * 0.22);
        return g.collider === 'cyl' ? C.cylinder(hy, hx) : g.collider === 'hull' ? C.ball(hx) : C.cuboid(hx, hy, hz);
      }
      default:
        if (e.hasShear(i)) {
          const c = new Float64Array(24),
            q = e.quat.slice(i * 4, i * 4 + 4),
            p = e.pos.slice(i * 3, i * 3 + 3),
            a = new Float32Array(24);
          e.quat.set([0, 0, 0, 1], i * 4);
          e.pos.set([0, 0, 0], i * 3);
          elementCorners(e, i, c);
          e.quat.set(q, i * 4);
          e.pos.set(p, i * 3);
          a.set(c);
          return C.convexHull(a) ?? C.cuboid(hx, hy, hz);
        }
        return C.cuboid(hx, hy, hz);
    }
  }

  /** Create the collider of an element from the pose in the store. */
  attach(i: number, b: Body | null): void {
    const e = this.e,
      m = MATERIALS[e.mat[i]!]!;
    if (!b && e.flags[i]! & Flag.Ghost) return;
    const d = this.shape(i);
    this.r.x = e.quat[i * 4]!;
    this.r.y = e.quat[i * 4 + 1]!;
    this.r.z = e.quat[i * 4 + 2]!;
    this.r.w = e.quat[i * 4 + 3]!;
    d.setTranslation(e.pos[i * 3]!, e.pos[i * 3 + 1]!, e.pos[i * 3 + 2]!)
      .setRotation(this.r)
      .setFriction(m.friction)
      .setRestitution(m.restitution);
    if (b) {
      const small = b.kind === 'debris' && this.mass[i]! / m.density < SMALL_VOLUME;
      d.setMass(this.mass[i]!)
        .setCollisionGroups(small ? GROUPS.small : b.kind === 'door' ? GROUPS.door : GROUPS.solid)
        .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS)
        .setContactForceEventThreshold(Math.max(1, this.mass[i]!) * 45);
    } else d.setCollisionGroups(GROUPS.static);
    const c = this.world.createCollider(d, b?.rb);
    this.col[i] = c;
    this.elemOf.set(c.handle, i);
    this.bodyOf[i] = b;
  }
  detach(i: number, wake = true): void {
    const c = this.col[i];
    if (c) {
      this.elemOf.delete(c.handle);
      this.world.removeCollider(c, wake);
      this.col[i] = null;
    }
    this.bodyOf[i] = null;
  }

  /** New rigid body around elements whose store poses are already relative to (T, R). */
  create(elems: number[], T: Vec3, R: Quat, kind: BodyKind, v: Vec3, w: Vec3, asleep = false): Body | null {
    const slot = this.slots.pop();
    if (slot === undefined) return null;
    const d = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(T[0], T[1], T[2])
      .setRotation({ x: R[0], y: R[1], z: R[2], w: R[3] })
      .setLinvel(v[0], v[1], v[2])
      .setAngvel({ x: w[0], y: w[1], z: w[2] })
      .setLinearDamping(0.04)
      .setAngularDamping(kind === 'hanging' ? 0.7 : 0.35)
      .setSleeping(asleep);
    const rb = this.world.createRigidBody(d),
      b = new Body(rb, kind);
    rb.userData = b;
    b.slot = slot;
    b.elems = elems;
    b.vx = v[0];
    b.vy = v[1];
    b.vz = v[2];
    for (const i of elems) {
      this.attach(i, b);
      b.mass += this.mass[i]!;
      this.e.body[i] = slot;
      this.changed.add(i);
    }
    this.all.add(b);
    return b;
  }
  /** Give the parts of a body the collision groups they were made with. */
  regroup(b: Body): void {
    for (const i of b.elems) this.col[i]?.setCollisionGroups(this.group(i, b));
  }
  private group(i: number, b: Body): number {
    const small = b.kind === 'debris' && this.mass[i]! / MATERIALS[this.e.mat[i]!]!.density < SMALL_VOLUME;
    return small ? GROUPS.small : b.kind === 'door' && b.joint ? GROUPS.door : GROUPS.solid;
  }
  /** Loose from its hinges: from now on it collides with everything. */
  unhinge(b: Body): void {
    for (const i of b.elems) this.col[i]?.setCollisionGroups(GROUPS.solid);
  }
  /** Remove a body; its elements must already be detached or are dropped with it. */
  destroy(b: Body): void {
    if (b.joint) {
      this.world.removeImpulseJoint(b.joint, false);
      b.joint = null;
    }
    for (const i of b.elems) {
      const c = this.col[i];
      if (c) this.elemOf.delete(c.handle);
      this.col[i] = null;
      this.bodyOf[i] = null;
    }
    this.world.removeRigidBody(b.rb);
    this.all.delete(b);
    if (b.slot) this.slots.push(b.slot);
  }
  pose(b: Body): { T: Vec3; R: Quat } {
    const t = b.rb.translation(this.t),
      r = b.rb.rotation(this.r);
    return { T: [t.x, t.y, t.z], R: [r.x, r.y, r.z, r.w] };
  }

  /** World position and orientation of an element. */
  worldPose(i: number): { p: Vec3; q: Quat } {
    const e = this.e,
      l: Vec3 = [e.pos[i * 3]!, e.pos[i * 3 + 1]!, e.pos[i * 3 + 2]!],
      q: Quat = [e.quat[i * 4]!, e.quat[i * 4 + 1]!, e.quat[i * 4 + 2]!, e.quat[i * 4 + 3]!],
      b = this.bodyOf[i];
    if (!b || b.frozen) return { p: l, q };
    const { T, R } = this.pose(b),
      r = qrotv(R, l);
    return { p: [T[0] + r[0], T[1] + r[1], T[2] + r[2]], q: qmul(R, q) };
  }
  worldPos(i: number): Vec3 {
    return this.worldPose(i).p;
  }
  /** Velocity of a point on a body. */
  velocityAt(b: Body, p: Vec3): Vec3 {
    const c = b.rb.worldCom(this.t),
      rx = p[0] - c.x,
      ry = p[1] - c.y,
      rz = p[2] - c.z,
      v = b.rb.linvel(),
      w = b.rb.angvel();
    return [v.x + w.y * rz - w.z * ry, v.y + w.z * rx - w.x * rz, v.z + w.x * ry - w.y * rx];
  }

  /** Turn settled rubble into static geometry, freeing its slot. */
  freeze(b: Body): void {
    if (b.frozen || b.joint) return;
    const { T, R } = this.pose(b),
      e = this.e;
    for (const i of b.elems) {
      const r = qrotv(R, [e.pos[i * 3]!, e.pos[i * 3 + 1]!, e.pos[i * 3 + 2]!]),
        q = qmul(R, [e.quat[i * 4]!, e.quat[i * 4 + 1]!, e.quat[i * 4 + 2]!, e.quat[i * 4 + 3]!]);
      e.pos.set([T[0] + r[0], T[1] + r[1], T[2] + r[2]], i * 3);
      e.quat.set(q, i * 4);
      e.body[i] = 0;
      this.changed.add(i);
    }
    b.rb.setBodyType(RAPIER.RigidBodyType.Fixed, false);
    b.frozen = true;
    this.slots.push(b.slot);
    b.slot = 0;
  }
  /** Let frozen rubble move again. */
  thaw(b: Body): boolean {
    if (!b.frozen) return true;
    const slot = this.slots.pop();
    if (slot === undefined) return false;
    const { T, R } = this.pose(b),
      inv = qconj(R),
      e = this.e;
    for (const i of b.elems) {
      const l = qrotv(inv, [e.pos[i * 3]! - T[0], e.pos[i * 3 + 1]! - T[1], e.pos[i * 3 + 2]! - T[2]]),
        q = qmul(inv, [e.quat[i * 4]!, e.quat[i * 4 + 1]!, e.quat[i * 4 + 2]!, e.quat[i * 4 + 3]!]);
      e.pos.set(l, i * 3);
      e.quat.set(q, i * 4);
      e.body[i] = slot;
      this.changed.add(i);
    }
    b.slot = slot;
    b.frozen = false;
    b.calm = 0;
    b.rb.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    b.vx = b.vy = b.vz = 0;
    b.shield = 0.05;
    return true;
  }

  /** Advance physics and collect which bodies moved and what they hit. */
  step(): void {
    for (const b of this.active) {
      b.hitElem = -1;
      b.hitForce = 0;
    }
    this.world.step(this.events);
    this.active.length = 0;
    this.world.forEachActiveRigidBody((rb) => {
      const b = rb.userData as Body | undefined;
      if (b instanceof Body && !b.frozen) this.active.push(b);
    });
    this.events.drainContactForceEvents((ev) => {
      const f = ev.maxForceMagnitude(),
        a = this.elemOf.get(ev.collider1()),
        c = this.elemOf.get(ev.collider2()),
        A = a === undefined ? null : this.bodyOf[a],
        C = c === undefined ? null : this.bodyOf[c];
      if (A && f > A.hitForce) {
        A.hitForce = f;
        A.hitElem = a!;
        A.hitOther = c ?? -2;
      }
      if (C && f > C.hitForce) {
        C.hitForce = f;
        C.hitElem = c!;
        C.hitOther = a ?? -2;
      }
    });
  }
  newElementMass(i: number): void {
    this.mass[i] = elementMass(this.e, i);
  }
}
export { RAPIER };
