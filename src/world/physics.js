// Jolt wrapper: static mall geometry, ragdolls and small debris. Everything that needs rigid-body dynamics goes through here.
import initJolt from '../../vendor/jolt.js';
import { B, NB } from '../anim/clips.js';
import { qrot, qirot, qmul, qnlerp, qmulInvA } from '../anim/quat.js';

const LAYER = { STATIC: 0, BODY: 1, DEBRIS: 2 };
const FLAT = [1, 0, 0, 0];

// Ragdoll description. seg: joint the segment starts at, end: joint it ends at (or explicit offset), r: radius, m: mass (kg)
const PARTS = [
  { b: B.hips, half: 0.055, r: 0.125, axis: 'x', at: [0, 0.03, 0], m: 13 },
  { b: B.chest, half: 0.09, r: 0.135, axis: 'x', at: [0, 0.04, 0.015], m: 24, parent: 0, swing: [0.45, 0.35], twist: 0.5 },
  { b: B.head, half: 0.045, r: 0.095, axis: 'y', at: [0, 0.09, 0.02], m: 5, parent: 1, swing: [0.6, 0.55], twist: 0.8 },
  { b: B.larm, end: B.lfore, r: 0.05, m: 2.4, parent: 1, swing: [1.35, 1.25], twist: 0.9 },
  { b: B.lfore, end: B.lhand, r: 0.042, m: 1.8, parent: 3, hinge: [0, -1, 0], lim: [-0.05, 2.35] },
  { b: B.rarm, end: B.rfore, r: 0.05, m: 2.4, parent: 1, swing: [1.35, 1.25], twist: 0.9 },
  { b: B.rfore, end: B.rhand, r: 0.042, m: 1.8, parent: 5, hinge: [0, 1, 0], lim: [-0.05, 2.35] },
  { b: B.lthigh, end: B.lcalf, r: 0.075, m: 8.5, parent: 0, swing: [1.15, 0.6], twist: 0.45, tilt: -0.55 },
  { b: B.lcalf, end: B.lfoot, r: 0.052, m: 4.6, parent: 7, hinge: [1, 0, 0], lim: [-0.03, 2.3] },
  { b: B.rthigh, end: B.rcalf, r: 0.075, m: 8.5, parent: 0, swing: [1.15, 0.6], twist: 0.45, tilt: -0.55 },
  { b: B.rcalf, end: B.rfoot, r: 0.052, m: 4.6, parent: 9, hinge: [1, 0, 0], lim: [-0.03, 2.3] },
];

// joint resistance right after losing control, in newton metres
const TONE = {
  [B.chest]: 150,
  [B.head]: 14,
  [B.larm]: 12,
  [B.rarm]: 12,
  [B.lfore]: 7,
  [B.rfore]: 7,
  [B.lthigh]: 130,
  [B.rthigh]: 130,
  [B.lcalf]: 105,
  [B.rcalf]: 105,
};

export class Physics {
  async init() {
    const J = (this.J = await initJolt());
    const s = new J.JoltSettings();
    s.mMaxWorkerThreads = 0;
    s.mMaxBodies = 4096;
    s.mMaxBodyPairs = 8192;
    s.mMaxContactConstraints = 4096;
    const pair = new J.ObjectLayerPairFilterTable(3);
    pair.EnableCollision(LAYER.STATIC, LAYER.BODY);
    pair.EnableCollision(LAYER.STATIC, LAYER.DEBRIS);
    pair.EnableCollision(LAYER.BODY, LAYER.BODY);
    const bps = [new J.BroadPhaseLayer(0), new J.BroadPhaseLayer(1)],
      bpi = new J.BroadPhaseLayerInterfaceTable(3, 2);
    bpi.MapObjectToBroadPhaseLayer(0, bps[0]);
    bpi.MapObjectToBroadPhaseLayer(1, bps[1]);
    bpi.MapObjectToBroadPhaseLayer(2, bps[1]);
    s.mObjectLayerPairFilter = pair;
    s.mBroadPhaseLayerInterface = bpi;
    s.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bpi, 2, pair, 3);
    this.jolt = new J.JoltInterface(s);
    J.destroy(s);
    this.sys = this.jolt.GetPhysicsSystem();
    this.bi = this.sys.GetBodyInterface();
    this.v = [new J.Vec3(), new J.Vec3(), new J.Vec3()];
    this.rv = [new J.RVec3(), new J.RVec3()];
    this.q = new J.Quat(0, 0, 0, 1);
    this.acc = 0;
    this.group = 1;
    this.ragdolls = new Set();
    this.debris = new Set();
    this.filter = new J.GroupFilterTable(PARTS.length);
    PARTS.forEach((p, i) => {
      if (p.parent !== undefined) this.filter.DisableCollision(p.parent, i);
    });
    for (const [a, b] of [
      [7, 9],
      [0, 3],
      [0, 5],
      [2, 3],
      [2, 5],
    ])
      this.filter.DisableCollision(a, b);
  }

  _v(i, x, y, z) {
    const v = this.v[i];
    v.Set(x, y, z);
    return v;
  }
  _r(i, x, y, z) {
    const v = this.rv[i];
    v.Set(x, y, z);
    return v;
  }
  _q(w, x, y, z) {
    const q = this.q;
    q.SetXYZW ? q.SetXYZW(x, y, z, w) : q.Set(x, y, z, w);
    return q;
  }

  box(hx, hy, hz, x, y, z, w, qx, qy, qz, o = {}) {
    const { J } = this,
      sh = new J.BoxShape(this._v(0, Math.max(hx, 0.012), Math.max(hy, 0.012), Math.max(hz, 0.012)), 0.01);
    const c = new J.BodyCreationSettings(
      sh,
      this._r(0, x, y, z),
      this._q(w, qx, qy, qz),
      o.kinematic ? J.EMotionType_Kinematic : J.EMotionType_Static,
      LAYER.STATIC,
    );
    c.mFriction = o.friction ?? 0.75;
    const b = this.bi.CreateBody(c);
    J.destroy(c);
    this.bi.AddBody(b.GetID(), J.EActivation_DontActivate);
    return b;
  }

  // colliders share their boxes with the gameplay queries, so what stops the player also stops a body
  buildStatic(world, ramps) {
    for (const c of world.cols) this.addCollider(c);
    for (const r of ramps) {
      const L = r.axis === 'x' ? r.x1 - r.x0 : r.z1 - r.z0,
        W = r.axis === 'x' ? r.z1 - r.z0 : r.x1 - r.x0,
        H = r.yb - r.ya;
      const a = Math.atan2(H, L),
        len = Math.hypot(H, L),
        cx = (r.x0 + r.x1) / 2,
        cz = (r.z0 + r.z1) / 2,
        cy = (r.ya + r.yb) / 2 - 0.06 * Math.cos(a);
      if (r.axis === 'x') this.box(len / 2, 0.06, W / 2, cx, cy, cz, Math.cos(a / 2), 0, 0, Math.sin(a / 2));
      else this.box(W / 2, 0.06, len / 2, cx, cy, cz, Math.cos(-a / 2), Math.sin(-a / 2), 0, 0);
    }
    this.sys.OptimizeBroadPhase();
  }
  addCollider(c) {
    if (c.off) return;
    c.body = this.box(c.hx, (c.y1 - c.y0) / 2, c.hz, c.x, (c.y0 + c.y1) / 2, c.z, Math.cos((c.yaw || 0) / 2), 0, Math.sin((c.yaw || 0) / 2), 0);
  }
  removeCollider(c) {
    if (!c.body) return;
    const id = c.body.GetID();
    this.bi.RemoveBody(id);
    this.bi.DestroyBody(id);
    c.body = null;
  }
  moveCollider(c) {
    if (!c.body) return;
    this.bi.SetPositionAndRotation(
      c.body.GetID(),
      this._r(0, c.x, (c.y0 + c.y1) / 2, c.z),
      this._q(Math.cos((c.yaw || 0) / 2), 0, Math.sin((c.yaw || 0) / 2), 0),
      this.J.EActivation_DontActivate,
    );
    this.wakeNear(c.x, (c.y0 + c.y1) / 2, c.z, 2.5);
  }

  step(dt) {
    this.acc = Math.min(this.acc + dt, 0.05);
    const h = 1 / 60;
    if (!this.ragdolls.size && !this.debris.size) {
      this.acc = 0;
      return;
    }
    while (this.acc >= h) {
      for (const r of this.ragdolls) this.slacken(r, h);
      this.jolt.Step(h, 1);
      this.acc -= h;
    }
  }
  // Muscles do not let go at once: joints resist for a moment after the hit, so a body topples before it goes limp.
  slacken(r, h) {
    if (!r.tone.length) return;
    r.age = (r.age || 0) + h;
    const k = Math.min(1, r.age / r.hold),
      w = (1 - k) * (1 - k * k);
    for (const e of r.tone) e.c.SetMaxFrictionTorque(e.end + (e.stiff - e.end) * w);
    if (k >= 1) r.tone.length = 0;
  }

  // o: {hx,hy,hz, x,y,z, q:[w,x,y,z], v:[..], w:[..], mass, life, onHit}
  spawnDebris(o) {
    const { J } = this,
      sh = new J.BoxShape(this._v(0, Math.max(o.hx, 0.006), Math.max(o.hy, 0.006), Math.max(o.hz, 0.006)), 0.002),
      q = o.q || FLAT;
    const c = new J.BodyCreationSettings(sh, this._r(0, o.x, o.y, o.z), this._q(...q), J.EMotionType_Dynamic, LAYER.DEBRIS);
    c.mFriction = o.friction ?? 0.6;
    c.mRestitution = o.rest ?? 0.28;
    c.mAngularDamping = 0.2;
    c.mMotionQuality = o.fast ? J.EMotionQuality_LinearCast : J.EMotionQuality_Discrete;
    const b = this.bi.CreateBody(c);
    J.destroy(c);
    this.bi.AddBody(b.GetID(), J.EActivation_Activate);
    b.SetLinearVelocity(this._v(0, ...o.v));
    b.SetAngularVelocity(this._v(0, ...(o.w || [0, 0, 0])));
    const d = { b, o, x: o.x, y: o.y, z: o.z, q: [...q], t: 0, vy: o.v[1], hits: 0, asleep: false };
    this.debris.add(d);
    return d;
  }
  updateDebris(dt) {
    for (const d of this.debris) {
      d.t += dt;
      if (d.asleep) continue;
      const p = d.b.GetPosition(),
        q = d.b.GetRotation();
      d.x = p.GetX();
      d.y = p.GetY();
      d.z = p.GetZ();
      d.q[0] = q.GetW();
      d.q[1] = q.GetX();
      d.q[2] = q.GetY();
      d.q[3] = q.GetZ();
      const v = d.b.GetLinearVelocity().GetY();
      if (v - d.vy > 1.1 && d.o.onHit) d.o.onHit(d, v - d.vy);
      d.vy = v;
      if (!d.b.IsActive() || d.t > 6) {
        d.asleep = true;
        this.killDebris(d);
      }
    }
  }
  killDebris(d) {
    if (!d.b) return;
    const id = d.b.GetID();
    this.bi.RemoveBody(id);
    this.bi.DestroyBody(id);
    d.b = null;
    this.debris.delete(d);
  }

  // Builds a ragdoll in the pose of rig; vel(joint, out) supplies the joint velocity so motion carries over.
  createRagdoll(rig, vel, o = {}) {
    // a zero or invalid rotation would send the solver into an endless loop
    for (let g = 0; g < NB * 4; g += 4) {
      const l = Math.hypot(rig.G[g], rig.G[g + 1], rig.G[g + 2], rig.G[g + 3]);
      if (!(l > 0.5 && l < 2)) {
        rig.G[g] = 1;
        rig.G[g + 1] = rig.G[g + 2] = rig.G[g + 3] = 0;
      }
    }
    const { J } = this,
      { P, G, d } = rig,
      t = [0, 0, 0],
      out = [0, 0, 0],
      k = d.scale,
      bodies = [],
      cons = [],
      tone = [],
      legs = o.legs ?? 1,
      gid = this.group++;
    PARTS.forEach((p, i) => {
      const g = p.b * 4;
      let half, axis, at;
      if (p.end !== undefined) {
        const e = p.end * 3,
          x = d.off[e],
          y = d.off[e + 1],
          z = d.off[e + 2],
          len = Math.hypot(x, y, z);
        half = Math.max(0.02, len / 2 - p.r * 0.55);
        axis = Math.abs(x) > Math.abs(y) ? 'x' : 'y';
        at = [x / 2, y / 2, z / 2];
        if (p.b === B.lcalf || p.b === B.rcalf) {
          half += 0.035;
          at[1] -= 0.03;
        }
      } else {
        half = p.half * k;
        axis = p.axis;
        at = p.at.map(v => v * k);
      }
      const r = p.r * k * (o.fat || 1);
      let sh;
      if (axis === 'x') {
        const s = new J.RotatedTranslatedShapeSettings(this._v(0, 0, 0, 0), this._q(Math.SQRT1_2, 0, 0, Math.SQRT1_2), new J.CapsuleShapeSettings(half, r));
        sh = s.Create().Get();
      } else sh = new J.CapsuleShape(half, r);
      qrot(t, 0, G, g, at[0], at[1], at[2]);
      const x = P[p.b * 3] + t[0],
        y = P[p.b * 3 + 1] + t[1],
        z = P[p.b * 3 + 2] + t[2];
      const c = new J.BodyCreationSettings(sh, this._r(0, x, y, z), this._q(G[g], G[g + 1], G[g + 2], G[g + 3]), J.EMotionType_Dynamic, LAYER.BODY);
      c.mFriction = 0.85;
      c.mRestitution = 0.02;
      c.mLinearDamping = 0.12;
      c.mAngularDamping = 0.55;
      c.mMaxAngularVelocity = 22;
      c.mMaxLinearVelocity = 16;
      c.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia;
      c.mMassPropertiesOverride.mMass = p.m;
      c.mCollisionGroup = new J.CollisionGroup(this.filter, gid, i);
      c.mMotionQuality = J.EMotionQuality_LinearCast;
      const b = this.bi.CreateBody(c);
      J.destroy(c);
      this.bi.AddBody(b.GetID(), J.EActivation_Activate);
      if (vel) {
        vel(p.b, out);
        b.SetLinearVelocity(this._v(0, out[0], out[1], out[2]));
      }
      bodies.push({ b, at, p });
    });
    PARTS.forEach((p, i) => {
      if (p.parent === undefined) return;
      const a = bodies[p.parent],
        b = bodies[i],
        j = p.b * 3;
      let c;
      if (p.hinge) {
        c = new J.HingeConstraintSettings();
        c.mSpace = J.EConstraintSpace_WorldSpace;

        c.mPoint1 = c.mPoint2 = this._r(0, P[j], P[j + 1], P[j + 2]);
        c.mSpace = J.EConstraintSpace_LocalToBodyCOM;
        const e = p.b * 3; // joint position in each body's local frame, so limits stay relative to the T-pose
        c.mPoint1 = this._r(0, d.off[e] - a.at[0], d.off[e + 1] - a.at[1], d.off[e + 2] - a.at[2]);
        c.mPoint2 = this._r(1, -b.at[0], -b.at[1], -b.at[2]);
        c.mHingeAxis1 = this._v(0, ...p.hinge);
        c.mHingeAxis2 = this._v(1, ...p.hinge);
        c.mNormalAxis1 = this._v(0, 0, 0, 1);
        c.mNormalAxis2 = this._v(1, 0, 0, 1);
        c.mLimitsMin = p.lim[0];
        c.mLimitsMax = p.lim[1];
        c.mMaxFrictionTorque = 2.2;
      } else {
        c = new J.SwingTwistConstraintSettings();
        c.mSpace = J.EConstraintSpace_LocalToBodyCOM;
        const e = p.b * 3;
        let ox = d.off[e],
          oy = d.off[e + 1],
          oz = d.off[e + 2];
        if (p.b === B.chest || p.b === B.head) {
          const chain = p.b === B.chest ? [B.spine, B.spine1, B.chest] : [B.neck, B.head];
          ox = oy = oz = 0;
          for (const q of chain) {
            ox += d.off[q * 3];
            oy += d.off[q * 3 + 1];
            oz += d.off[q * 3 + 2];
          }
        }
        if (p.b === B.larm || p.b === B.rarm) {
          const c0 = B.chest * 3;
          qirot(t, 0, G, B.chest * 4, P[j] - P[c0], P[j + 1] - P[c0 + 1], P[j + 2] - P[c0 + 2]);
          [ox, oy, oz] = t;
        }
        const back = p.b === B.chest ? 0.1 * k : p.b === B.head ? 0.05 * k : 0; // pivot the torso and head slightly below the joint
        c.mPosition1 = this._r(0, ox - a.at[0], oy - back - a.at[1], oz - a.at[2]);
        c.mPosition2 = this._r(1, -b.at[0], -back - b.at[1], -b.at[2]);
        const side = p.b === B.larm ? 1 : p.b === B.rarm ? -1 : 0,
          tw = side ? [side, 0, 0] : p.tilt ? [0, -1, 0] : [0, 1, 0];
        const t1 = p.tilt ? [0, -Math.cos(p.tilt), -Math.sin(p.tilt)] : side ? [side * 0.82, -0.45, 0.35] : tw,
          l = Math.hypot(...t1),
          n1 = t1.map(v => v / l);
        // plane axis perpendicular to the twist axis; built the same way for both bodies
        const perp = a => {
          const r = Math.abs(a[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0],
            k2 = r[0] * a[0] + r[1] * a[1] + r[2] * a[2],
            q = r.map((v, m) => v - a[m] * k2),
            m = Math.hypot(...q);
          return q.map(v => v / m);
        };
        c.mTwistAxis1 = this._v(0, ...n1);
        c.mTwistAxis2 = this._v(1, ...tw);
        c.mPlaneAxis1 = this._v(0, ...perp(n1));
        c.mPlaneAxis2 = this._v(1, ...perp(tw));
        c.mNormalHalfConeAngle = p.swing[0];
        c.mPlaneHalfConeAngle = p.swing[1];
        c.mTwistMinAngle = -p.twist;
        c.mTwistMaxAngle = p.twist;
        c.mMaxFrictionTorque = p.b === B.chest ? 9 : 3;
      }
      const end = p.hinge ? 2.2 : p.b === B.chest ? 9 : 3,
        stiff = TONE[p.b] || 0,
        k2 = J.castObject(c.Create(a.b, b.b), p.hinge ? J.HingeConstraint : J.SwingTwistConstraint);
      J.destroy(c);
      this.sys.AddConstraint(k2);
      cons.push(k2);
      if (stiff > end) tone.push({ c: k2, end, stiff: stiff * (p.b >= B.lthigh ? legs : 1) });
    });
    const r = { bodies, cons, tone, hold: o.hold ?? 0.55, rig, t: 0, still: 0, hand: [...rig.L.subarray(0, NB * 4)] };
    this.ragdolls.add(r);
    return r;
  }
  impulse(r, bone, x, y, z, px, py, pz) {
    if (!Number.isFinite(x + y + z + (px ?? 0) + (py ?? 0) + (pz ?? 0))) return;
    let best = r.bodies[0];
    for (const e of r.bodies) if (e.p.b === bone) best = e;
    this.bi.ActivateBody(best.b.GetID());
    if (px === undefined) best.b.AddImpulse(this._v(0, x, y, z));
    else {
      const c = best.b.GetPosition();
      if (Math.hypot(px - c.GetX(), py - c.GetY(), pz - c.GetZ()) > 0.6) best.b.AddImpulse(this._v(0, x, y, z));
      else best.b.AddImpulse(this._v(0, x, y, z), this._r(0, px, py, pz));
    }
    r.still = 0;
  }
  // Writes the simulated pose back into the rig. Bones without a body follow their neighbours.
  poseRagdoll(r, dt) {
    const { rig } = r,
      { P, G, L, d } = rig,
      t = [0, 0, 0],
      T = new Float32Array(4),
      at = i => r.bodies[i];
    let sp = 0;
    for (const e of r.bodies) {
      const q = e.b.GetRotation(),
        g = e.p.b * 4;
      G[g] = q.GetW();
      G[g + 1] = q.GetX();
      G[g + 2] = q.GetY();
      G[g + 3] = q.GetZ();
    }
    const p0 = at(0).b.GetPosition(),
      a = at(0).at;
    qrot(t, 0, G, 0, a[0], a[1], a[2]);
    P[0] = p0.GetX() - t[0];
    P[1] = p0.GetY() - t[1];
    P[2] = p0.GetZ() - t[2];
    const C = B.chest * 4,
      H = B.head * 4;
    qnlerp(G, B.spine * 4, G, 0, G, C, 0.3);
    qnlerp(G, B.spine1 * 4, G, 0, G, C, 0.68);
    qnlerp(G, B.neck * 4, G, C, G, H, 0.5);
    const pr = d.parents,
      driven = (this.driven ||= new Set([0, ...PARTS.map(p => p.b), B.spine, B.spine1, B.neck]));
    for (let i = 1; i < NB; i++) {
      const p = pr[i];
      if (!driven.has(i)) qmul(G, i * 4, G, p * 4, L, i * 4);
      else {
        qmulInvA(T, 0, G, p * 4, G, i * 4);
        L.set(T, i * 4);
      }
      qrot(t, 0, G, p * 4, d.off[i * 3], d.off[i * 3 + 1], d.off[i * 3 + 2]);
      P[i * 3] = P[p * 3] + t[0];
      P[i * 3 + 1] = P[p * 3 + 1] + t[1];
      P[i * 3 + 2] = P[p * 3 + 2] + t[2];
    }
    for (const i of [0, 1, 4, 6]) {
      const v = at(i).b.GetLinearVelocity();
      sp = Math.max(sp, Math.hypot(v.GetX(), v.GetY(), v.GetZ()));
    }
    r.speed = sp;
    r.t += dt;
    r.still = sp < 0.12 ? r.still + dt : 0;
    r.active = r.bodies.some(e => e.b.IsActive());
  }
  removeRagdoll(r) {
    for (const c of r.cons) this.sys.RemoveConstraint(c);
    for (const e of r.bodies) {
      const id = e.b.GetID();
      this.bi.RemoveBody(id);
      this.bi.DestroyBody(id);
    }
    this.ragdolls.delete(r);
  }
  wakeNear(x, y, z, rad) {
    for (const r of this.ragdolls) {
      const p = r.bodies[0].b.GetPosition();
      if (Math.hypot(p.GetX() - x, p.GetY() - y, p.GetZ() - z) < rad) for (const e of r.bodies) this.bi.ActivateBody(e.b.GetID());
    }
  }
}
