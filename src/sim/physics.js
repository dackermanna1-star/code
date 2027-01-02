// Rapier world: building colliders per sector, rigid bodies, contact reporting, character controller.
import RAPIER from '../../vendor/rapier.mjs';
export { RAPIER };
const T = 0.6;
export const GRP = { STATIC: 1, DYN: 2, PLAYER: 4, FRAG: 8 };
export const grp = (m, f) => ((m << 16) | f) >>> 0;
const G_STATIC = grp(1, 0xffff), G_DYN = grp(2, 0xffff), G_FRAG = grp(8, 1 | 2), G_PLAYER = grp(4, 1 | 2);

export class Physics {
  static async init() { await RAPIER.init(); }
  constructor(g) {
    this.g = g; const w = this.w = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); w.timestep = 1 / 60; w.integrationParameters.numSolverIterations = 4; this.q = new RAPIER.EventQueue(true); this.ref = new Map(); this.acc = 0; this.hits = []; this.grav = true;
    const b = this.pb = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1, 0)); this.pc = w.createCollider(RAPIER.ColliderDesc.capsule(0.56, 0.27).setCollisionGroups(G_PLAYER).setFriction(0), b); this.ref.set(this.pc.handle, { t: 'player' });
    const c = this.kcc = w.createCharacterController(0.015); c.enableAutostep(0.34, 0.14, false); c.enableSnapToGround(0.28); c.setApplyImpulsesToDynamicBodies(true); c.setCharacterMass(74); c.setMaxSlopeClimbAngle(0.9); c.setMinSlopeSlideAngle(0.8); this.ph = 0.56;
  }
  // ------------------------------------------------------------ building
  box(body, x, y, z, hx, hy, hz, ry, ref, fr = 0.85) { const d = RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setCollisionGroups(G_STATIC).setFriction(fr).setRestitution(0.05); if (ry) d.setRotation({ x: 0, y: Math.sin(ry / 2), z: 0, w: Math.cos(ry / 2) }); const c = this.w.createCollider(d, body); this.ref.set(c.handle, ref); return c; }
  addSector(s) {
    const L = s.layout, b = s.body = this.w.createRigidBody(RAPIER.RigidBodyDesc.fixed()), X0 = L.x0 * T, Z0 = L.z0 * T, X1 = L.x1 * T, Z1 = L.z1 * T;
    this.box(b, (X0 + X1) / 2, -0.2, (Z0 + Z1) / 2, (X1 - X0) / 2, 0.2, (Z1 - Z0) / 2, 0, { t: 'floor', s }, 0.95);
    for (const a of L.areas) this.box(b, (a.x0 + a.x1) / 2 * T, a.H + 0.82, (a.z0 + a.z1) / 2 * T, (a.x1 - a.x0) / 2 * T, 0.1, (a.z1 - a.z0) / 2 * T, 0, { t: 'deck', s });
    for (const w of L.walls) this.addWall(s, w, null); this.addCeiling(s);
  }
  wallFrame(w) { const L = Math.hypot(w.bx - w.ax, w.bz - w.az), ux = (w.bx - w.ax) / L, uz = (w.bz - w.az) / L; return { L, ux, uz, ry: Math.atan2(-uz, ux) }; }
  /** rects: null for the whole wall, else [[s0,y0,s1,y1],...] of what still stands */
  addWall(s, w, rects) {
    for (const c of w.cols || []) { this.ref.delete(c.handle); this.w.removeCollider(c, true); } w.cols = []; const f = this.wallFrame(w), ht = Math.max(0.03, w.th / 2), ref = { t: 'wall', s, w };
    const put = (a, y0, b, y1) => { if (b - a < 0.01 || y1 - y0 < 0.01) return; const m = (a + b) / 2; w.cols.push(this.box(s.body, w.ax + f.ux * m, (y0 + y1) / 2, w.az + f.uz * m, (b - a) / 2, (y1 - y0) / 2, ht, f.ry, ref, 0.7)); };
    if (rects) for (const r of rects) put(...r);
    else if (w.arch) { const n = 9, a = f.L / 2; for (let i = 0; i < n; i++) { const s0 = f.L * i / n, s1 = f.L * (i + 1) / n, m = Math.max(Math.abs(s0 - a), Math.abs(s1 - a)) * 0.5 + Math.min(Math.abs(s0 - a), Math.abs(s1 - a)) * 0.5, y = w.arch.spring + w.arch.rise * Math.sqrt(Math.max(0, 1 - (m / a) ** 2)); put(s0, y, s1, w.y1); } }
    else put(0, w.y0, f.L, w.y1);
  }
  addCeiling(s) {
    for (const c of s.ceilCols || []) { this.ref.delete(c.handle); this.w.removeCollider(c, true); } s.ceilCols = []; const L = s.layout, W = L.W, D = L.D, used = new Uint8Array(W * D), ref = { t: 'ceil', s }, Hh = (x, z) => L.H[(z + 1) * (W + 2) + x + 1];
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const o = z * W + x; if (used[o] || L.tiles[o] === 1) continue; const h = Hh(x, z), ok = (a, b) => { const q = b * W + a; return !used[q] && L.tiles[q] !== 1 && Hh(a, b) === h; }; let w = 1; while (x + w < W && w < 24 && ok(x + w, z)) w++; let d = 1; for (; z + d < D && d < 24; d++) { let k = 0; while (k < w && ok(x + k, z + d)) k++; if (k < w) break; } for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) used[(z + b) * W + x + a] = 1; s.ceilCols.push(this.box(s.body, (L.x0 + x + w / 2) * T, h + 0.015, (L.z0 + z + d / 2) * T, w * T / 2, 0.015, d * T / 2, 0, ref)); }
    s.ceilDirty = false;
  }
  removeSector(s) { if (!s.body) return; const n = s.body.numColliders(); for (let i = 0; i < n; i++) this.ref.delete(s.body.collider(i).handle); this.w.removeRigidBody(s.body); s.body = null; for (const w of s.layout.walls) w.cols = []; s.ceilCols = []; }
  // ------------------------------------------------------------ bodies
  /** parts: [{h:[x,y,z], c:[x,y,z], m, hull?:Float32Array}] in body space */
  body(o, parts, opt = {}) {
    const d = opt.fixed ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.dynamic(); d.setTranslation(o.px, o.py, o.pz).setRotation({ x: o.qx, y: o.qy, z: o.qz, w: o.qw }).setLinearDamping(0.04).setAngularDamping(opt.ang ?? 0.25); if (opt.ccd) d.setCcdEnabled(true); const b = this.w.createRigidBody(d);
    for (const p of parts) { let c = null; if (p.hull) c = RAPIER.ColliderDesc.convexHull(p.hull); if (!c) c = RAPIER.ColliderDesc.cuboid(Math.max(0.006, p.h[0]), Math.max(0.006, p.h[1]), Math.max(0.006, p.h[2])); c.setTranslation(p.c[0], p.c[1], p.c[2]).setMass(Math.max(0.004, p.m)).setFriction(opt.fr ?? 0.62).setRestitution(opt.re ?? 0.08).setCollisionGroups(opt.small ? G_FRAG : G_DYN);
      if (!opt.small || opt.loud) c.setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(Math.max(6, (opt.mass || p.m) * 42)); const k = this.w.createCollider(c, b); this.ref.set(k.handle, { t: 'obj', o }); }
    return b;
  }
  remove(b) { if (!b) return; const n = b.numColliders(); for (let i = 0; i < n; i++) this.ref.delete(b.collider(i).handle); this.w.removeRigidBody(b); }
  hinge(o, anchorWorld, anchorLocal, lim) { const f = this.w.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(anchorWorld[0], anchorWorld[1], anchorWorld[2]).setRotation({ x: 0, y: Math.sin(o.r0 / 2), z: 0, w: Math.cos(o.r0 / 2) })); const j = RAPIER.JointData.revolute({ x: 0, y: 0, z: 0 }, { x: anchorLocal[0], y: anchorLocal[1], z: anchorLocal[2] }, { x: 0, y: 1, z: 0 }); j.limitsEnabled = true; j.limits = lim; const J = this.w.createImpulseJoint(j, f, o.body, true); J.setContactsEnabled(false); o.hb = f; o.joint = J; return J; }
  unhinge(o) { if (o.joint) { this.w.removeImpulseJoint(o.joint, true); o.joint = null; } if (o.hb) { this.w.removeRigidBody(o.hb); o.hb = null; } }
  // ------------------------------------------------------------ stepping
  step(dt) {
    this.acc = Math.min(this.acc + dt, 1 / 60 * 2.5); this.hits.length = 0; let n = 0;
    while (this.acc >= 1 / 60) { this.acc -= 1 / 60; n++; this.g.onSubstep?.(1 / 60); this.w.step(this.q); this.q.drainContactForceEvents(e => { const a = this.ref.get(e.collider1()), b = this.ref.get(e.collider2()); if (!a || !b) return; const f = e.maxForceMagnitude(); if (f < 8) return; this.hits.push([a, b, e.totalForceMagnitude() / 60, e.collider1(), e.collider2()]); }); }
    return n;
  }
  contactPoint(h1, h2) { const a = this.w.getCollider(h1), b = this.w.getCollider(h2); let r = null, N = null; if (!a || !b) return null; this.w.contactPair(a, b, (m, flip) => { if (r || !m.numSolverContacts()) return; const p = m.solverContactPoint(0); if (p) { r = [p.x, p.y, p.z]; const n = m.normal(); N = flip ? [-n.x, -n.y, -n.z] : [n.x, n.y, n.z]; } }); return r ? { p: r, n: N } : null; }
  ray(ox, oy, oz, dx, dy, dz, max, mask = 1 | 2, skip = null) { const r = this.w.castRayAndGetNormal(new RAPIER.Ray({ x: ox, y: oy, z: oz }, { x: dx, y: dy, z: dz }), max, true, undefined, grp(0xffff, mask), undefined, skip || undefined); return r ? { t: r.timeOfImpact, n: r.normal, ref: this.ref.get(r.collider.handle), x: ox + dx * r.timeOfImpact, y: oy + dy * r.timeOfImpact, z: oz + dz * r.timeOfImpact } : null; }
  // ------------------------------------------------------------ player capsule (feet position)
  setHeight(h) { const k = Math.max(0.05, h / 2 - 0.27); if (Math.abs(k - this.ph) > 0.002) { this.ph = k; this.pc.setHalfHeight(k); } }
  headroom(x, y, z, h) { const r = this.w.castRay(new RAPIER.Ray({ x, y: y + 0.5, z }, { x: 0, y: 1, z: 0 }), h - 0.5 + 0.05, true, undefined, grp(0xffff, 1 | 2), this.pc); return !r; }
  move(p, dx, dy, dz) {
    const c = this.ph + 0.27; this.pc.setTranslation({ x: p.x, y: p.y + c, z: p.z }); this.kcc.computeColliderMovement(this.pc, { x: dx, y: dy, z: dz }, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, grp(4, 1 | 2)); const m = this.kcc.computedMovement(); p.x += m.x; p.y += m.y; p.z += m.z; this.pb.setNextKinematicTranslation({ x: p.x, y: p.y + c, z: p.z }); this.pb.setTranslation({ x: p.x, y: p.y + c, z: p.z }, false); this.pc.setTranslationWrtParent?.({ x: 0, y: 0, z: 0 }); return this.kcc.computedGrounded();
  }
}
