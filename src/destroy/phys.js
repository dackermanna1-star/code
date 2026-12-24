// Rigid bodies: a thin layer over the Rapier solver. World metres, kilograms, seconds.
import * as RP from '@dimforge/rapier3d-simd-compat';
import { bytes, hasAsset } from '../core/assets.js';
import { gunzip } from '../core/pack.js';
// who touches whom: membership in the high half, partners in the low half
export const FIX = 1, STR = 2, BIG = 4, LIT = 8, CAR = 16, MAN = 32, ALL = 0xffff;
export const grp = (m, f) => ((m << 16) | f) >>> 0;
export const GR = { fix: grp(FIX, ALL), str: grp(STR, ALL & ~STR & ~FIX), big: grp(BIG, ALL), lit: grp(LIT, ALL & ~LIT & ~MAN), car: grp(CAR, ALL & ~FIX), ray: grp(ALL, FIX | STR | BIG | CAR), solid: grp(ALL, FIX | STR | BIG), house: grp(ALL, STR | BIG) };
export const V3 = (x, y, z) => ({ x, y, z });
export { RP };
let ready = null;
export const loadPhys = () => (ready ||= (async () => { if (!hasAsset('phys/rapier.wasm.gz') || typeof WebAssembly === 'undefined') return false; try { globalThis.__rapier = (await gunzip(bytes('phys/rapier.wasm.gz'))).buffer; const w = console.warn; console.warn = () => 0; /* the loader warns about its own calling convention */ try { await RP.init(); } finally { console.warn = w; } delete globalThis.__rapier; return true; } catch (e) { console.warn('physics unavailable: ' + (e?.message || e)); return false; } })());
export const DT = 1 / 60;
export class Phys {
  constructor() {
    const W = (this.W = new RP.World(V3(0, -9.81, 0))); W.timestep = DT; W.numSolverIterations = 4; W.integrationParameters.maxCcdSubsteps = 1; /* after every step the library compares its lists of all bodies and colliders with the solver's. Everything here comes and goes through its own add and remove, which keep the lists right */ W.mapNewSoftBodies = () => {}; W.colliders.unmapRemovedColliders = () => {}; this.q = new RP.EventQueue(true); this.of = new Map(); /* collider handle -> owner */ this.acc = 0; this.ms = 0; this.steps = 0; this.root = null; this.rn = 0; this.t = V3(0, 0, 0); this.r = { x: 0, y: 0, z: 0, w: 1 }; this.ray = new RP.Ray(V3(0, 0, 0), V3(0, 0, 1)); this.hits = [];
  }
  // ---------------------------------------------------------------- shapes. pts: flat xyz array
  hull(pts) { return RP.ColliderDesc.convexHull(pts instanceof Float32Array ? pts : new Float32Array(pts)); }
  box(hx, hy, hz) { return RP.ColliderDesc.cuboid(Math.max(0.004, hx), Math.max(0.004, hy), Math.max(0.004, hz)); }
  // what stands still hangs on many small fixed bodies: whenever a body gains or loses a shape the solver goes through all it has, and with one body for the whole street that took 30 ms
  ground() { if (!this.root || ++this.rn > 32) { this.root = this.W.createRigidBody(RP.RigidBodyDesc.fixed()); this.rn = 1; } return this.root; }
  add(desc, body, owner) { this.stale = true; body ||= this.ground(); let c; try { c = this.W.createCollider(desc, body); } catch (e) { /* a sliver without volume has no hull: a small box does */ const v = desc.shape?.vertices; if (!v?.length) throw e; const l = [0, 1, 2].map((k) => { let a = 1e9, b = -1e9; for (let i = k; i < v.length; i += 3) { if (v[i] < a) a = v[i]; if (v[i] > b) b = v[i]; } return a <= b ? [(a + b) / 2, Math.min(3, (b - a) / 2)] : [0, 0.02]; }), t = desc.translation; desc.shape = this.box(l[0][1], l[1][1], l[2][1]).shape; desc.setTranslation(t.x + l[0][0], t.y + l[1][0], t.z + l[2][0]); c = this.W.createCollider(desc, body); } if (owner !== undefined) this.of.set(c.handle, owner); return c; }
  drop(c, wake = true) { if (!c) return; this.of.delete(c.handle); this.W.removeCollider(c, wake); }
  body(o = {}) { // dynamic body: {p, q, v, w, ccd, ld, ad}
    const d = (o.kin ? RP.RigidBodyDesc.kinematicPositionBased() : RP.RigidBodyDesc.dynamic()).setCcdEnabled(!!o.ccd).setLinearDamping(o.ld ?? 0.05).setAngularDamping(o.ad ?? 0.35); if (o.p) d.setTranslation(o.p[0], o.p[1], o.p[2]); if (o.q) d.setRotation({ x: o.q[0], y: o.q[1], z: o.q[2], w: o.q[3] }); if (o.v) d.setLinvel(o.v[0], o.v[1], o.v[2]); if (o.w) d.setAngvel(V3(o.w[0], o.w[1], o.w[2])); return this.W.createRigidBody(d);
  }
  kill(b) { if (!b) return; for (let i = b.numColliders() - 1; i >= 0; i--) this.of.delete(b.collider(i).handle); this.W.removeRigidBody(b); }
  // ---------------------------------------------------------------- queries
  cast(o, d, len, groups = GR.ray, normal = true, skip, pred) { // d must be a unit vector -> {t, p, n, own, c}
    const r = this.ray; r.origin.x = o[0]; r.origin.y = o[1]; r.origin.z = o[2]; r.dir.x = d[0]; r.dir.y = d[1]; r.dir.z = d[2]; const h = normal ? this.W.castRayAndGetNormal(r, len, true, undefined, groups, undefined, skip, pred) : this.W.castRay(r, len, true, undefined, groups, undefined, skip, pred); if (!h) return null; const t = h.timeOfImpact, n = h.normal; return { t, p: [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], n: n ? [n.x, n.y, n.z] : null, own: this.of.get(h.collider.handle), c: h.collider };
  }
  near(p, r, fn, groups = GR.ray) { this.W.intersectionsWithShape(V3(p[0], p[1], p[2]), { x: 0, y: 0, z: 0, w: 1 }, new RP.Ball(r), (c) => { fn(this.of.get(c.handle), c); return true; }, undefined, groups); }
  // colliders made since the last step only show up in queries after the tree has been refreshed
  sync() { if (this.stale === false) return; this.W.propagateModifiedBodyPositionsToColliders?.(); this.W.updateSceneQueries?.(); this.stale = false; }
  // ---------------------------------------------------------------- time. Fixed steps; when the machine cannot keep up the wreckage falls a little slower instead of stalling the picture
  step(dt, max, before, after) {
    this.acc = Math.min(this.acc + dt, DT * (max + 0.99)); let n = 0; const t0 = performance.now(); while (this.acc >= DT && n < max) { before?.(DT); this.W.step(this.q); this.acc -= DT; n++; this.steps++; this.hits.length = 0; this.q.drainContactForceEvents((e) => { const d = e.maxForceDirection(); this.hits.push([e.collider1(), e.collider2(), e.totalForceMagnitude(), d.x, d.y, d.z]); }); after?.(DT, this.hits); if (performance.now() - t0 > 11) break; } this.ms += (performance.now() - t0 - this.ms) * 0.1; return n;
  }
}
