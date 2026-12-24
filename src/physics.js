// Rapier wrapper: one physics space per world. Static architecture, kinematic doors/drawers, dynamic objects, and a capsule character.
import * as THREE from 'three';
import RAPIER from '../vendor/rapier.mjs';
let ready; export const initPhysics = () => ready ||= RAPIER.init(); export { RAPIER };
const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();
const G = { STATIC: 0x0001ffff, DOOR: 0x0002ffff, LOOSE: 0x0004ffff, HELD: 0x00080005, PLAYER: 0x0010ffff };
const qOf = R => _q.setFromRotationMatrix(_m.set(R[0], R[3], R[6], 0, R[1], R[4], R[7], 0, R[2], R[5], R[8], 0, 0, 0, 0, 1));
export class Phys {
  constructor(world) {
    this.w = world; this.r = new RAPIER.World({ x: 0, y: world.gravity, z: 0 }); this.r.timestep = 1 / 60; this.acc = 0; this.bodies = new Map(); const F = this.fixed = this.r.createRigidBody(RAPIER.RigidBodyDesc.fixed()); this.owner = new Map();
    for (const c of world.cols) this.box(c); for (const t of world.tris) if (t.i.length) { const col = this.r.createCollider(RAPIER.ColliderDesc.trimesh(t.p, t.i).setCollisionGroups(G.STATIC).setFriction(.8), F); this.owner.set(col.handle, { tag: 'furniture', room: t.r }); }
    for (const n of world.nodeList) this.addNode(n);
    const kc = this.kcc = this.r.createCharacterController(.02); kc.enableAutostep(.28, .12, false); kc.enableSnapToGround(.28); kc.setMaxSlopeClimbAngle(.95); kc.setMinSlopeSlideAngle(1.05); kc.setApplyImpulsesToDynamicBodies(true); kc.setCharacterMass(70); kc.setSlideEnabled(true); if (world.up) kc.setUp(world.up);
    this.body = this.r.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -500, 0)); this.cap = this.r.createCollider(RAPIER.ColliderDesc.capsule(.60, .24).setCollisionGroups(G.PLAYER), this.body); this.ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }); this.r.step();
  }
  box(c, body = this.fixed, g = G.STATIC, own) { const q = qOf(c.q); const col = this.r.createCollider(RAPIER.ColliderDesc.cuboid(Math.max(.004, c.h[0]), Math.max(.004, c.h[1]), Math.max(.004, c.h[2])).setTranslation(...c.c).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }).setCollisionGroups(g).setFriction(.8), body); this.owner.set(col.handle, own || { tag: c.t || '', room: c.r }); return col; }
  addNode(n) {
    const t = n.ia.t; n.g.updateMatrixWorld(true); n.g.matrixWorld.decompose(_p, _q, _s); const tr = { x: _p.x, y: _p.y, z: _p.z }, ro = { x: _q.x, y: _q.y, z: _q.z, w: _q.w };
    if (t === 'pick' || t === 'move' || t === 'spin' || t === 'remote' || n.loose) {
      const pts = []; for (const m of n.chunks) { const a = m.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 160)); for (let i = 0; i < a.count; i += st) pts.push(a.getX(i), a.getY(i), a.getZ(i)); const b = m.geometry.boundingBox; if (st > 1) for (let i = 0; i < 6; i++) { let best = 0, bv = -1e9; for (let k = 0; k < a.count; k++) { const v = (i & 1 ? -1 : 1) * (i < 2 ? a.getX(k) : i < 4 ? a.getY(k) : a.getZ(k)); if (v > bv) { bv = v; best = k; } } pts.push(a.getX(best), a.getY(best), a.getZ(best)); } }
      const s = n.g.scale.x; const P = new Float32Array(pts.map(v => v * s)); const b = this.r.createRigidBody((n.awake ? RAPIER.RigidBodyDesc.dynamic() : RAPIER.RigidBodyDesc.fixed()).setTranslation(tr.x, tr.y, tr.z).setRotation(ro).setLinearDamping(.15).setAngularDamping(.6).setCcdEnabled(true));
      let d = RAPIER.ColliderDesc.convexHull(P); if (!d) { const bb = n.box, h = bb.getSize(_s).multiplyScalar(s / 2), c = bb.getCenter(_p).multiplyScalar(s); d = RAPIER.ColliderDesc.cuboid(Math.max(.01, h.x), Math.max(.01, h.y), Math.max(.01, h.z)).setTranslation(c.x, c.y, c.z); }
      const col = this.r.createCollider(d.setMass(n.ia.mass || .4).setFriction(.75).setRestitution(.08).setCollisionGroups(G.LOOSE), b); this.owner.set(col.handle, { node: n, tag: 'loose' }); n.body = b; n.col = col; n.phys = this; this.bodies.set(n, b); return;
    }
    if (n.cols.length) { const b = this.r.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(tr.x, tr.y, tr.z).setRotation(ro)); for (const c of n.cols) this.box(c, b, G.DOOR, { node: n, tag: c.t || 'node', room: c.r }); n.kbody = b; n.phys = this; }
  }
  removeNode(n) { if (n.body) { this.owner.delete(n.col.handle); this.r.removeRigidBody(n.body); n.body = n.col = null; this.bodies.delete(n); } }
  wake(n) { if (n.body && n.body.bodyType() !== RAPIER.RigidBodyType.Dynamic) n.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); n.body?.wakeUp(); n.live = true; }
  wakeNear(p, r = .7) { for (const [n, b] of this.bodies) { const t = b.translation(); if (Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) < r && b.bodyType() === RAPIER.RigidBodyType.Fixed && n.ia.t !== 'move') this.wake(n); } }
  held(n, on) { n.col?.setCollisionGroups(on ? G.HELD : G.LOOSE); }
  kin(n) { if (!n.kbody) return; n.g.matrixWorld.decompose(_p, _q, _s); n.kbody.setNextKinematicTranslation(_p); n.kbody.setNextKinematicRotation(_q); }
  /** nearest solid hit; returns {t, own, n} */
  cast(o, d, max, skip, solidOnly) { this.ray.origin = { x: o.x, y: o.y, z: o.z }; this.ray.dir = { x: d.x, y: d.y, z: d.z }; const h = this.r.castRayAndGetNormal(this.ray, max, true, undefined, undefined, this.cap, undefined, c => { const w = this.owner.get(c.handle); return !(skip && w?.node && (w.node === skip || skip.has?.(w.node))) && !(solidOnly && w?.tag === 'loose'); }); return h && { t: h.timeOfImpact ?? h.toi, own: this.owner.get(h.collider.handle), n: h.normal }; }
  step(dt) {
    this.acc = Math.min(this.acc + dt, .1); let k = 0; while (this.acc >= 1 / 60 && k++ < 5) { this.r.step(); this.acc -= 1 / 60; }
    for (const [n, b] of this.bodies) { if (!n.live || n.carried) continue; const t = b.translation(), q = b.rotation(); n.g.position.set(t.x, t.y, t.z); n.g.quaternion.set(q.x, q.y, q.z, q.w); this.w.sync(n); if (b.isSleeping()) { n.live = false; this.w.shadowDirty = Math.max(this.w.shadowDirty, 1); } const v = b.linvel(); n.onVel?.(v); const s = Math.hypot(v.x, v.y, v.z); if (n.pv > 1.1 && s < n.pv * .55) this.w.sim.onImpact?.(n, n.pv); n.pv = s; if (t.y < -60 && !this.w.abyss) { b.setTranslation({ x: n.pos0.x, y: n.pos0.y + .05, z: n.pos0.z }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); } }
  }
}
