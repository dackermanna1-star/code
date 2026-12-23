// Rigid bodies: a thin layer over Jolt. Bullets, sight and walking enemies use the level's own
// queries; Jolt moves props, debris, bodies and the player.
import initJolt from 'jolt-physics/wasm';
import wasm from 'wasm64:jolt-physics/dist/jolt-physics.wasm.wasm';

export let J = null;
export const LAYER = { STATIC: 0, MOVING: 1, DEBRIS: 2, RAGDOLL: 3, PLAYER: 4, ENEMY: 5, DOOR: 6, N: 7 };
const PAIRS = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [3, 3], [6, 1], [6, 3], [6, 4], [6, 5]]; // a door leaf clears its frame by its hinge limits, not by contact
// friction, restitution per surface family
export const FEEL = { wood: [0.55, 0.12], metal: [0.42, 0.16], plastic: [0.4, 0.28], card: [0.6, 0.05], cloth: [0.85, 0.02], ceramic: [0.45, 0.12], glass: [0.35, 0.1], concrete: [0.7, 0.06], drum: [0.45, 0.2], flesh: [0.8, 0.03], rubber: [0.9, 0.55], shell: [0.35, 0.34] };

export async function initPhysics() {
  if (J) return J; const s = atob(wasm), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i);
  J = await initJolt({ locateFile: (f) => f, instantiateWasm: (imports, done) => { WebAssembly.instantiate(b, imports).then((r) => done(r.instance, r.module)); return {}; } }); return J;
}

const fin = (a, b, c) => Number.isFinite(a + b + c);
const va = [0, 0, 0], vb = [0, 0, 0];
// velocity of a body at a world point
function pointVel(B, x, y, z, o) { if (B.IsStatic()) { o[0] = o[1] = o[2] = 0; return; } const l = B.GetLinearVelocity(), lx = l.GetX(), ly = l.GetY(), lz = l.GetZ(), w = B.GetAngularVelocity(), wx = w.GetX(), wy = w.GetY(), wz = w.GetZ(), c = B.GetCenterOfMassPosition(), rx = x - c.GetX(), ry = y - c.GetY(), rz = z - c.GetZ(); o[0] = lx + wy * rz - wz * ry; o[1] = ly + wz * rx - wx * rz; o[2] = lz + wx * ry - wy * rx; }

export class Physics {
  constructor() {
    const S = new J.JoltSettings(), n = LAYER.N, pf = new J.ObjectLayerPairFilterTable(n); for (const [a, b] of PAIRS) pf.EnableCollision(a, b);
    const bp = new J.BroadPhaseLayerInterfaceTable(n, 2), b0 = new J.BroadPhaseLayer(0), b1 = new J.BroadPhaseLayer(1); for (let i = 0; i < n; i++) bp.MapObjectToBroadPhaseLayer(i, i === 0 ? b0 : b1); J.destroy(b0); J.destroy(b1);
    S.mObjectLayerPairFilter = pf; S.mBroadPhaseLayerInterface = bp; S.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, pf, n); S.mMaxBodies = 6000; S.mMaxBodyPairs = 12000; S.mMaxContactConstraints = 4000; S.mMaxWorkerThreads = 0;
    const I = this.jolt = new J.JoltInterface(S); J.destroy(S); this.sys = I.GetPhysicsSystem(); this.bi = this.sys.GetBodyInterface(); const ps = this.sys.GetPhysicsSettings(); ps.mTimeBeforeSleep = 0.55; ps.mPointVelocitySleepThreshold = 0.045; this.sys.SetPhysicsSettings(ps); this.ps = ps;
    this.v = new J.Vec3(); this.v2 = new J.Vec3(); this.r = new J.RVec3(); this.r2 = new J.RVec3(); this.q = new J.Quat(0, 0, 0, 1); this.v.Set(0, -9.81 * 1.12, 0); this.sys.SetGravity(this.v);
    this.objs = new Map(); this.shapes = new Map(); this.events = []; this.active = new Set(); this.time = 0; this.groups = 1; this.joints = new Set(); this.live = new Set(); this.none = new J.BodyID(); this.listen(); this.extra = [];
  }
  listen() {
    const C = this.listener = new J.ContactListenerJS(), self = this; C.OnContactValidate = () => J.ValidateResult_AcceptAllContactsForThisBodyPair; C.OnContactPersisted = () => {}; C.OnContactRemoved = () => {};
    C.OnContactAdded = (a, b, m) => {
      if (self.events.length > 90) return; const A = J.wrapPointer(a, J.Body), B = J.wrapPointer(b, J.Body), oa = self.objs.get(A.GetID().GetIndexAndSequenceNumber()), ob = self.objs.get(B.GetID().GetIndexAndSequenceNumber()); if (!oa && !ob) return;
      const M = J.wrapPointer(m, J.ContactManifold), n = M.mWorldSpaceNormal, nx = n.GetX(), ny = n.GetY(), nz = n.GetZ(), p = M.GetWorldSpaceContactPointOn1(0), x = p.GetX(), y = p.GetY(), z = p.GetZ(); 
      pointVel(A, x, y, z, va); pointVel(B, x, y, z, vb); const dx = va[0] - vb[0], dy = va[1] - vb[1], dz = va[2] - vb[2], vn = Math.abs(dx * nx + dy * ny + dz * nz); if (vn < 0.35) return;
      self.events.push({ a: oa, b: ob, x, y, z, nx, ny, nz, v: vn, slide: Math.hypot(dx - nx * vn, dy - ny * vn, dz - nz * vn) });
    };
    this.sys.SetContactListener(C);
  }
  get J() { return J; }
  // ---- shapes ----
  boxShape(hx, hy, hz) { hx = Math.max(hx, 0.004); hy = Math.max(hy, 0.004); hz = Math.max(hz, 0.004); this.v.Set(hx, hy, hz); return new J.BoxShape(this.v, Math.min(0.02, hx * 0.4, hy * 0.4, hz * 0.4)); }
  // compound of boxes [x0,y0,z0,x1,y1,z1] in the object's own space
  boxesShape(list) {
    if (list.length === 1) { const b = list[0]; return this.offsetShape(this.boxShape((b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2), (b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2); }
    const S = new J.StaticCompoundShapeSettings(); this.q.Set(0, 0, 0, 1); for (const b of list) { const s = this.boxShape((b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2); this.v2.Set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2); S.AddShapeShape(this.v2, this.q, s, 0); } const r = S.Create().Get(); r.AddRef(); J.destroy(S); return r;
  }
  // a compound with a single child becomes a translated shape inside Jolt
  offsetShape(s, x, y, z) { const S = new J.StaticCompoundShapeSettings(); this.v2.Set(x, y, z); this.q.Set(0, 0, 0, 1); S.AddShapeShape(this.v2, this.q, s, 0); const r = S.Create().Get(); r.AddRef(); J.destroy(S); return r; }
  hullShape(pts) { const S = new J.ConvexHullShapeSettings(); const v = this.v2; for (let i = 0; i < pts.length; i += 3) { v.Set(pts[i], pts[i + 1], pts[i + 2]); S.mPoints.push_back(v); } S.mMaxConvexRadius = 0.01; const R = S.Create(); if (R.HasError()) { J.destroy(S); return null; } const r = R.Get(); r.AddRef(); J.destroy(S); return r; }
  shape(key, make) { let s = this.shapes.get(key); if (!s) { s = make(); s.AddRef(); this.shapes.set(key, s); } return s; }
  // ---- bodies ----
  // o: {layer, mass, feel, x,y,z, q:[x,y,z,w], obj, sleep, fast, kinematic, damp}
  // a rotation that is not one (all zeros, NaN) makes the solver spin for ever or write past its memory: nothing gets in unchecked
  rot(q) { const l = Math.hypot(q[0], q[1], q[2], q[3]); if (l > 1e-4 && l < 1e4) this.q.Set(q[0] / l, q[1] / l, q[2] / l, q[3] / l); else this.q.Set(0, 0, 0, 1); }
  body(shape, o) {
    const st = o.layer === LAYER.STATIC; this.r.Set(o.x, o.y, o.z); this.rot(o.q || [0, 0, 0, 1]); const B = new J.BodyCreationSettings(shape, this.r, this.q, st ? J.EMotionType_Static : o.kinematic ? J.EMotionType_Kinematic : J.EMotionType_Dynamic, o.layer), f = FEEL[o.feel] || FEEL.wood;
    B.mFriction = f[0]; B.mRestitution = f[1]; if (!st && !o.kinematic) { B.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; B.mMassPropertiesOverride.mMass = o.mass || 1; B.mLinearDamping = o.damp ?? 0.06; B.mAngularDamping = o.adamp ?? 0.12; B.mMaxLinearVelocity = 60; if (o.fast) B.mMotionQuality = J.EMotionQuality_LinearCast; } if (o.group) { B.mCollisionGroup = o.group; }
    const b = this.bi.CreateBody(B); J.destroy(B); if (!b || !b.GetID) return null; const id = b.GetID(), key = id.GetIndexAndSequenceNumber(); this.bi.AddBody(id, st || o.sleep ? J.EActivation_DontActivate : J.EActivation_Activate); const h = { b, id, key, obj: o.obj || null, st, mass: o.mass || 1, layer: o.layer }; if (o.obj) this.objs.set(key, o.obj); this.live.add(h); return h;
  }
  staticBox(b, obj = null, feel = 'concrete') { const s = this.boxShape((b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2); return this.body(s, { layer: LAYER.STATIC, x: (b[0] + b[3]) / 2, y: (b[1] + b[4]) / 2, z: (b[2] + b[5]) / 2, feel, obj }); }
  // a handle that outlives its body points at no body at all: its memory may belong to somebody else by now
  remove(h) { if (!h || h.dead) return; h.dead = true; this.live.delete(h); this.objs.delete(h.key); const id = h.id; h.id = this.none; this.bi.RemoveBody(id); this.bi.DestroyBody(id); }
  awake(h) { return this.bi.IsActive(h.id); }
  wake(h) { this.bi.ActivateBody(h.id); }
  // out: {x,y,z,qx,qy,qz,qw}
  read(h, o) { this.bi.GetPositionAndRotation(h.id, this.r, this.q); const r = this.r, q = this.q; o.x = r.GetX(); o.y = r.GetY(); o.z = r.GetZ(); o.qx = q.GetX(); o.qy = q.GetY(); o.qz = q.GetZ(); o.qw = q.GetW(); return o; }
  place(h, x, y, z, q, wake = true) { if (!fin(x, y, z)) return; this.r.Set(x, y, z); this.rot(q); this.bi.SetPositionAndRotation(h.id, this.r, this.q, wake ? J.EActivation_Activate : J.EActivation_DontActivate); }
  moveTo(h, x, y, z, q, dt) { if (!fin(x, y, z)) return; this.r.Set(x, y, z); this.rot(q); this.bi.MoveKinematic(h.id, this.r, this.q, dt); }
  vel(h, o) { const v = this.bi.GetLinearVelocity(h.id); o.x = v.GetX(); o.y = v.GetY(); o.z = v.GetZ(); return o; }
  setVel(h, x, y, z, ax, ay, az) { if (!fin(x, y, z) || (ax !== undefined && !fin(ax, ay, az))) return; this.v.Set(x, y, z); if (ax === undefined) { this.bi.SetLinearVelocity(h.id, this.v); return; } this.v2.Set(ax, ay, az); this.bi.SetLinearAndAngularVelocity(h.id, this.v, this.v2); }
  // velocity and spin in one go, and a change to both
  motion(h, o) { this.bi.GetLinearAndAngularVelocity(h.id, this.v, this.v2); const v = this.v, w = this.v2; o.x = v.GetX(); o.y = v.GetY(); o.z = v.GetZ(); o.wx = w.GetX(); o.wy = w.GetY(); o.wz = w.GetZ(); return o; }
  nudge(h, x, y, z, wx, wy, wz) { if (!fin(x, y, z) || !fin(wx, wy, wz)) return; this.v.Set(x, y, z); this.v2.Set(wx, wy, wz); this.bi.AddLinearAndAngularVelocity(h.id, this.v, this.v2); }
  weight(h, k) { this.bi.SetGravityFactor(h.id, k); }
  // lift and drag of water whose surface passes through a point; nx, nz: slope of a wave
  float(h, x, y, z, nx, nz, lift, drag, spin, dt) { if (h.dead) return; this.r.Set(x, y, z); this.v.Set(nx, 1, nz); this.v2.Set(0, 0, 0); if (!this.g3) this.g3 = new J.Vec3(0, -9.81 * 1.12, 0); this.bi.ApplyBuoyancyImpulse(h.id, this.r, this.v, lift, drag, spin, this.v2, this.g3, dt); }
  layer(h, l) { this.bi.SetObjectLayer(h.id, l); }
  sleep(h) { this.bi.DeactivateBody(h.id); }
  impulse(h, ix, iy, iz, px, py, pz) { if (h.dead || h.st || !fin(ix, iy, iz) || (px !== undefined && !fin(px, py, pz))) return; this.v.Set(ix, iy, iz); if (px === undefined) this.bi.AddImpulse(h.id, this.v); else { this.r.Set(px, py, pz); this.bi.AddImpulse(h.id, this.v, this.r); } }
  // a vertical hinge between the building and h. dir0 is where the leaf points when shut, dir where it points now
  hinge(h, x, y, z, dir0, dir, lo, hi, fr = 1.2) { if (!this.anchor) this.anchor = this.staticBox([-9, -9, -9, -8, -8, -8]); const S = new J.HingeConstraintSettings(); S.mSpace = J.EConstraintSpace_WorldSpace; S.mPoint1.Set(x, y, z); S.mPoint2.Set(x, y, z); S.mHingeAxis1.Set(0, 1, 0); S.mHingeAxis2.Set(0, 1, 0); S.mNormalAxis1.Set(dir0[0], 0, dir0[1]); S.mNormalAxis2.Set(dir[0], 0, dir[1]); S.mLimitsMin = lo; S.mLimitsMax = hi; S.mMaxFrictionTorque = fr; const c = J.castObject(S.Create(this.anchor.b, h.b), J.HingeConstraint); J.destroy(S); this.sys.AddConstraint(c); this.joints.add(c); return c; }
  unhinge(c) { if (this.joints.delete(c)) this.sys.RemoveConstraint(c); }
  step(dt) { this.time += dt; this.jolt.Step(dt, 1); }
  drain() { const e = this.events; this.events = []; return e; }
  // everything except cached shapes goes; called between levels
  clear() { for (const c of this.joints) this.sys.RemoveConstraint(c); this.joints.clear(); const ids = new J.BodyIDVector(); this.sys.GetBodies(ids); for (let i = 0; i < ids.size(); i++) { const id = ids.at(i); if (this.bi.IsAdded(id)) this.bi.RemoveBody(id); this.bi.DestroyBody(id); } J.destroy(ids); for (const h of this.live) { h.dead = true; h.id = this.none; } this.live.clear(); this.objs.clear(); this.events.length = 0; this.anchor = null; }

  // ---- the player's capsule ----
  character(x, y, z, r, h) {
    const S = new J.CharacterVirtualSettings(); S.mMass = 82; S.mMaxStrength = 260; S.mMaxSlopeAngle = 0.9; S.mCharacterPadding = 0.02; S.mPenetrationRecoverySpeed = 0.6; S.mPredictiveContactDistance = 0.08; S.mEnhancedInternalEdgeRemoval = true; S.mShape = this.capsule(r, h); this.v.Set(0, 1, 0); const plane = new J.Plane(this.v, -r); S.mSupportingVolume = plane; J.destroy(plane);
    this.r.Set(x, y, z); this.q.Set(0, 0, 0, 1); const c = new J.CharacterVirtual(S, this.r, this.q, this.sys); J.destroy(S); if (!this.chF) { this.chF = [new J.DefaultBroadPhaseLayerFilter(this.jolt.GetObjectVsBroadPhaseLayerFilter(), LAYER.PLAYER), new J.DefaultObjectLayerFilter(this.jolt.GetObjectLayerPairFilter(), LAYER.PLAYER), new J.BodyFilter(), new J.ShapeFilter()]; this.chU = new J.ExtendedUpdateSettings(); }
    return c;
  }
  // capsule whose lowest point is the origin
  capsule(r, h) { return this.shape(`cap${r}|${h}`, () => this.offsetShape(new J.CapsuleShape(Math.max(0.01, h / 2 - r), r), 0, h / 2, 0)); }
  charMove(c, dt, vx, vy, vz, step) { this.v.Set(vx, vy, vz); c.SetLinearVelocity(this.v); const U = this.chU; this.v2.Set(0, step, 0); U.mWalkStairsStepUp = this.v2; this.v2.Set(0, -step, 0); U.mStickToFloorStepDown = vy <= 0.05 ? this.v2 : (this.v2.Set(0, 0, 0), this.v2); this.v.Set(0, -9.81, 0); c.ExtendedUpdate(dt, this.v, U, this.chF[0], this.chF[1], this.chF[2], this.chF[3], this.jolt.GetTempAllocator()); }
  charShape(c, r, h) { return c.SetShape(this.capsule(r, h), 0.04, this.chF[0], this.chF[1], this.chF[2], this.chF[3], this.jolt.GetTempAllocator()); }
}
