// Breakable assemblies: furniture, fixtures, stairs and loose fragments are all lists of bonded parts on one rigid body.
import R from '@dimforge/rapier3d-simd-compat';
import { GI } from '../engine/geometry.js';
import { MATS, M, PHYS } from '../engine/materials.js';
import * as I from '../engine/instances.js';
import { qmul, qrot, qinv, qaxis, Rng, srgb } from '../engine/math.js';

export const DYN = 0; // instance zone for everything that has been set in motion
export const GRP = { STATIC: 1, DYN: 2, SMALL: 4, PLAYER: 8, RAMP: 16, STEP: 32 };
const groups = (m, f) => ((m << 16) | f) >>> 0;
export const CG = { static: groups(1, 0xffff), dyn: groups(2, 1 | 2 | 4 | 8 | 32), small: groups(4, 1 | 2 | 4 | 32), tiny: groups(4, 1 | 2 | 32), ramp: groups(16, 8), step: groups(32, 2 | 4), player: groups(8, 1 | 2 | 16), noplayer: groups(2, 1 | 2 | 4 | 32) };
export const P = { world: null, owner: new Map(), objs: new Set(), ev: null };
export async function initPhysics() {
  await R.init(); const w = P.world = new R.World({ x: 0, y: -9.81, z: 0 }); w.timestep = 1 / 60; w.numSolverIterations = 4; P.ev = new R.EventQueue(true);
  // After each step Rapier's wrapper walks every body and collider to sync soft bodies. There are none here, so the sweep only has to clear stale entries now and then.
  const sweep = w.mapNewSoftBodies?.bind(w); let n = 0, full = false; if (sweep) {
    w.mapNewSoftBodies = () => { if (++n % 300 === 0) { full = true; sweep(); full = false; } };
    const cs = w.colliders, un = cs.unmapRemovedColliders?.bind(cs); if (un) cs.unmapRemovedColliders = () => { if (full) un(); }; // also runs on every body removal, after that body's own colliders were already dropped
  }
  P.owner.clear(); P.objs.clear();
}
const rnd = new Rng(77); let oid = 1;
const WHITE = [1, 1, 1];
export class Part { constructor() { this.hp = this.hp0 = 1; this.alive = true; this.anchor = null; this.col = null; this.burn = 0; this.heat = 0; this.bonds = null; } }

export class Obj {
  constructor(x, y, z, q, zone, kind = 'prop') {
    this.id = oid++; this.kind = kind; this.zone = zone; this.parts = []; this.dynamic = false; this.q = q; this.p = [x, y, z]; this.r0 = new Float32Array(7); this.r1 = new Float32Array(7); this.r0.set([x, y, z, ...q]); this.r1.set(this.r0); this.size = 0; this.age = 0; this.small = false;
    this.body = P.world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, z).setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] })); this.body.userData = this; P.objs.add(this);
  }
  /** Adds a part. Dimensions are full sizes in metres. opt: {tint, bevel, q, nc, hp, anchor, hang, em} */
  add(geo, mat, x, y, z, w, h, d, opt = {}) {
    const p = new Part(), m = typeof mat === 'string' ? M[mat] : mat; if (m === undefined) throw new Error('material ' + mat); p.geo = GI[geo]; p.mat = m; p.phys = MATS[m].phys; p.obj = this; p.p = [x, y, z]; p.q = opt.q || [0, 0, 0, 1]; p.h = [w / 2, h / 2, d / 2]; p.tint = opt.tint === undefined ? WHITE : typeof opt.tint === 'number' ? srgb(opt.tint).map(v => v * 1.15) : opt.tint; p.nc = !!opt.nc; p.opt = opt; p.g = opt.g ?? this.g ?? 0;
    const vol = w * h * d, th = Math.min(w, h, d); p.mass = Math.max(.02, vol * p.phys.dens * (opt.hollow || 1)); p.hp = p.hp0 = (opt.hp || 1) * p.phys.tough * Math.min(2.2, .35 + th * 18); if (opt.anchor) p.anchor = opt.anchor;
    p.id = I.alloc(this.zone, p.geo, m, p.h[0], p.h[1], p.h[2], opt.bevel ?? Math.min(.006, th * .18), p.tint, opt.tile !== undefined ? (opt.tile + .5) / 16 : rnd.f()); if (opt.em) I.D[p.id * 32 + 17] = opt.em;
    this.parts.push(p); this.place(p, this.p, this.q); if (!p.nc) this.collide(p); this.size = Math.max(this.size, Math.hypot(x, y, z) + Math.max(w, h, d) / 2); return p;
  }
  box(mat, x, y, z, w, h, d, opt) { return this.add('box', mat, x, y, z, w, h, d, opt); }
  collide(p) {
    // plates and slivers get a box with some body to it, or the solver lets them slip through the floor
    const [a, b, c] = p.h, g = p.geo; let s; const thin = Math.min(a, b, c) < .008, tiny = Math.max(a, b, c) < .04; if (p.hull && !thin) s = R.ColliderDesc.convexHull(p.hull); else if (thin && this.dynamic || tiny) s = R.ColliderDesc.cuboid(Math.max(a, .007), Math.max(b, .007), Math.max(c, .007)); if (!s)
      s = g === GI.cyl || g === GI.pot || g === GI.bottle || g === GI.vase || g === GI.pipe ? R.ColliderDesc.cylinder(b, Math.max(a, c)) : g === GI.sphere && Math.abs(a - b) < .01 ? R.ColliderDesc.ball(a) : R.ColliderDesc.cuboid(Math.max(a, .004), Math.max(b, .004), Math.max(c, .004));
    s.setTranslation(p.p[0], p.p[1], p.p[2]).setRotation({ x: p.q[0], y: p.q[1], z: p.q[2], w: p.q[3] }).setMass(p.mass).setFriction(p.phys.fric).setRestitution(p.phys.rest).setCollisionGroups(p.opt?.cg ?? (this.dynamic ? (this.tiny ? CG.tiny : this.small ? CG.small : CG.dyn) : CG.static));
    if (this.dynamic) s.setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(Math.max(6, p.mass * 130));
    p.col = P.world.createCollider(s, this.body); P.owner.set(p.col.handle, p);
  }
  place(p, t, q) { const [x, y, z] = p.p, r = qrot(q, x, y, z), k = p.q[3] === 1 ? q : qmul(q, p.q); I.setXf(p.id, r[0] + t[0], r[1] + t[1], r[2] + t[2], k[0], k[1], k[2], k[3]); if (p.marks) for (const m of p.marks) setMark(m, [r[0] + t[0], r[1] + t[1], r[2] + t[2]], k); }
  /** World position of a local point. */
  world(x, y, z) { const t = this.body.translation(), r = this.body.rotation(), v = qrot([r.x, r.y, r.z, r.w], x, y, z); return [v[0] + t.x, v[1] + t.y, v[2] + t.z]; }
  partPos(p) { const o = p.id * 32; return [I.D[o], I.D[o + 1], I.D[o + 2]]; }
  /** Turns a resting / fixed assembly into a free rigid body. */
  wake(vx = 0, vy = 0, vz = 0) {
    if (this.dynamic || this.gone) return this; if (this.parts.some(p => p.g) && !this.solo) this.spill(); if (this.gone) return this; this.dynamic = true; for (const p of this.parts) p.anchor = null; const b = this.body; b.setBodyType(R.RigidBodyType.Dynamic, true); this.onWake?.(this); P.onWake?.(this);
    for (const p of this.parts) { I.setZone(p.id, DYN); if (p.marks) for (const m of p.marks) for (const i of m.ids) I.setZone(i, DYN); if (p.col) { p.col.setCollisionGroups(this.small ? CG.small : CG.dyn); p.col.setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS); p.col.setContactForceEventThreshold(Math.max(6, p.mass * 130)); } }
    b.recomputeMassPropertiesFromColliders(); b.setAngularDamping(this.drag()); b.setLinearDamping(.03); this.solid(); if (vx || vy || vz) b.setLinvel({ x: vx, y: vy, z: vz }, true); return this;
  }
  /** Small things stop rolling sooner than large ones. */
  drag() { let m = 0; for (const p of this.parts) m = Math.max(m, ...p.h); return this.ad = Math.min(5, .3 + .07 / Math.max(m, .012)); }
  /** A moving assembly needs at least one collider, otherwise it would drift through the building. */
  solid() { if (this.parts.length && !this.parts.some(p => p.col)) { const p = this.parts.reduce((a, b) => b.mass > a.mass ? b : a); p.nc = false; this.collide(p); this.body.recomputeMassPropertiesFromColliders(); } }
  /** Lets go of everything that merely stands on or hangs from this assembly. */
  spill() { this.solo = true; const G = new Map(); for (const p of this.parts) if (p.g) { const l = G.get(p.g); l ? l.push(p) : G.set(p.g, [p]); } const all = G.size && this.parts.every(p => p.g); let first = true; const t = this.body.translation(), r = this.body.rotation(); for (const l of G.values()) { if (all && first) { first = false; for (const p of l) p.g = 0; continue; } const o = this.detach(l, [t.x, t.y, t.z], [r.x, r.y, r.z, r.w], { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }); for (const p of l) p.g = 0; } }
  sync(a) { // interpolate between physics states and push transforms of all parts
    const p = this.r0, n = this.r1; const t = [p[0] + (n[0] - p[0]) * a, p[1] + (n[1] - p[1]) * a, p[2] + (n[2] - p[2]) * a], s = p[3] * n[3] + p[4] * n[4] + p[5] * n[5] + p[6] * n[6] < 0 ? -1 : 1; let x = p[3] + (n[3] * s - p[3]) * a, y = p[4] + (n[4] * s - p[4]) * a, z = p[5] + (n[5] * s - p[5]) * a, w = p[6] + (n[6] * s - p[6]) * a; const l = 1 / Math.hypot(x, y, z, w); const q = [x * l, y * l, z * l, w * l]; for (const k of this.parts) this.place(k, t, q); if (this.mesh) this.mq = q, this.mt = t;
  }
  remove(p) { if (!p.alive) return; p.alive = false; if (p.col) { P.owner.delete(p.col.handle); if (p.col.isValid()) P.world.removeCollider(p.col, true); p.col = null; } for (const c of p.extra || []) P.world.removeCollider(c, true); I.release(p.id); p.id = -1; if (p.marks) for (const m of [...p.marks]) dropMark(m); const i = this.parts.indexOf(p); if (i >= 0) this.parts.splice(i, 1); p.onBreak?.(p); }
  destroy() { if (this.gone) return; this.gone = true; for (const p of [...this.parts]) { p.onBreak = null; this.remove(p); } P.objs.delete(this); this.onGone?.(); P.world.removeRigidBody(this.body); }
  link() { // bonds between touching parts, found once on first damage
    const e = .014, A = this.parts.map(p => { const c = [0, 0, 0], r = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(a => qrot(p.q, ...a)); for (let i = 0; i < 3; i++) c[i] = Math.abs(r[0][i]) * p.h[0] + Math.abs(r[1][i]) * p.h[1] + Math.abs(r[2][i]) * p.h[2] + e; return c; });
    for (const p of this.parts) p.bonds ||= new Set();
    for (let i = 0; i < this.parts.length; i++) for (let j = i + 1; j < this.parts.length; j++) { const a = this.parts[i], b = this.parts[j]; if (a.g !== b.g && a.g && b.g) continue; if (Math.abs(a.p[0] - b.p[0]) < A[i][0] + A[j][0] && Math.abs(a.p[1] - b.p[1]) < A[i][1] + A[j][1] && Math.abs(a.p[2] - b.p[2]) < A[i][2] + A[j][2]) { a.bonds.add(b); b.bonds.add(a); } }
  }
  /** After parts were lost: split into connected groups. Groups without an anchor fall. */
  split() {
    const left = new Set(this.parts); if (!left.size) { this.destroy(); return []; } const out = [], comps = [];
    while (left.size) { const s = [left.values().next().value], c = []; left.delete(s[0]); while (s.length) { const p = s.pop(); c.push(p); for (const b of p.bonds || []) if (left.has(b)) { left.delete(b); s.push(b); } } comps.push(c); }
    comps.sort((a, b) => b.length - a.length); const hold = c => !this.dynamic && c.some(p => p.anchor);
    let keep = comps.find(hold); if (!keep) keep = comps[0];
    const t = this.body.translation(), r = this.body.rotation(), q = [r.x, r.y, r.z, r.w], v = this.dynamic ? this.body.linvel() : { x: 0, y: 0, z: 0 }, w = this.dynamic ? this.body.angvel() : { x: 0, y: 0, z: 0 };
    for (const c of comps) { if (c === keep || hold(c)) continue; out.push(this.detach(c, [t.x, t.y, t.z], q, v, w)); }
    if (!this.dynamic && !this.parts.some(p => p.anchor)) { this.wake(); out.push(this); } else if (this.dynamic) { this.solid(); this.body.recomputeMassPropertiesFromColliders(); } return out;
  }
  detach(list, t, q, v, w) {
    const o = new Obj(t[0], t[1], t[2], q, DYN, this.kind); o.small = this.small; o.tag = this.tag; o.solo = true;
    for (const p of list) { this.parts.splice(this.parts.indexOf(p), 1); if (p.col) { P.owner.delete(p.col.handle); P.world.removeCollider(p.col, true); p.col = null; } for (const c of p.extra || []) P.world.removeCollider(c, true); p.extra = null; if (p.opt) p.opt.cg = undefined; p.obj = o; p.anchor = null; o.parts.push(p); if (!p.nc) o.collide(p); }
    o.size = this.size; o.wake(); if (o.parts.every(p => p.nc)) { const p = o.parts.reduce((a, b) => b.mass > a.mass ? b : a); p.nc = false; o.collide(p); o.body.recomputeMassPropertiesFromColliders(); } o.body.setLinvel(v, true); o.body.setAngvel(w, true); return o;
  }
}
// ---- bullet holes: small discs that stay with the part (or wall) they were shot into ----------------------------------
export const marks = []; const up = n => { const d = 1 + n[1]; return d < 1e-4 ? [1, 0, 0, 0] : (l => [n[2] / l, 0, -n[0] / l, d / l])(Math.hypot(n[2], n[0], d)); };
function setMark(m, t, q) { const a = qrot(q, ...m.l), k = qmul(q, m.q); for (const i of m.ids) I.setXf(i, a[0] + t[0], a[1] + t[1], a[2] + t[2], k[0], k[1], k[2], k[3]); }
export function dropMark(m) { const i = marks.indexOf(m); if (i < 0) return; marks.splice(i, 1); for (const id of m.ids) I.release(id); if (m.p) { m.p.marks.splice(m.p.marks.indexOf(m), 1); if (!m.p.marks.length) m.p.marks = null; } }
/** x, y, z: hit point, n: surface normal. owner: part or panel. */
export function addMark(owner, x, y, z, n, zone, rad = .006) {
  if (marks.length > 260) dropMark(marks[0]); const part = owner.obj ? owner : null, ph = owner.phys, ids = [], put = (mat, r, h, tint) => { const i = I.alloc(part ? (part.obj.dynamic ? DYN : part.obj.zone) : zone, GI.cyl, M[mat], r, h, r, 0, tint, rnd.f()); if (i >= 0) ids.push(i); };
  if (/wood|board/.test(ph.name)) put('rawWood', rad * rnd.r(1.7, 2.6), .0007, [1.1, 1, .9]); else if (/steel|tin|castiron/.test(ph.name)) put('steel', rad * 1.7, .0008, [1.1, 1.1, 1.1]); else if (!part) put('gypsumRaw', rad * rnd.r(1.8, 2.8), .0007, [.8, .76, .7]); put('rubber', rad, .0014, [.02, .018, .016]); if (!ids.length) return;
  const m = { ids, p: part, panel: part ? null : owner, l: null, q: null, at: [x, y, z] }; marks.push(m); if (!part) { const q = up([n.x, n.y, n.z]); m.l = [0, 0, 0]; m.q = q; setMark(m, [x, y, z], [0, 0, 0, 1]); return; }
  const o = part.id * 32, D = I.D, qi = qinv([D[o + 4], D[o + 5], D[o + 6], D[o + 7]]); m.l = qrot(qi, x - D[o], y - D[o + 1], z - D[o + 2]); m.q = up(qrot(qi, n.x, n.y, n.z)); (part.marks ||= []).push(m); setMark(m, [D[o], D[o + 1], D[o + 2]], [D[o + 4], D[o + 5], D[o + 6], D[o + 7]]);
}
export function dropMarks(panel) { for (let i = marks.length - 1; i >= 0; i--) { const m = marks[i]; if (m.panel !== panel) continue; const [u, v] = panel.toLocal(...m.at); if (!panel.solid(u, v)) dropMark(m); } }

/** A loose convex fragment. hull: 8 corners (24 floats) in the given frame (pos p, quat q). */
const SWAP = { pic: 'paper', picGl: 'laminate', tv: 'glassDk', glow: 'glass' };
export function fragment(hull, p, q, mat, tint, o = {}) {
  const sw = SWAP[MATS[mat].name]; if (sw) { mat = M[sw]; if (sw === 'paper') tint = [.62, .56, .46]; }
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < 24; i += 3) { x0 = Math.min(x0, hull[i]); x1 = Math.max(x1, hull[i]); y0 = Math.min(y0, hull[i + 1]); y1 = Math.max(y1, hull[i + 1]); z0 = Math.min(z0, hull[i + 2]); z1 = Math.max(z1, hull[i + 2]); }
  const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [Math.max((x1 - x0) / 2, .003), Math.max((y1 - y0) / 2, .003), Math.max((z1 - z0) / 2, .003)], w = qrot(q, ...c);
  const ob = new Obj(p[0] + w[0], p[1] + w[1], p[2] + w[2], q, DYN, 'piece'); ob.small = true; ob.size = Math.hypot(...h); ob.tiny = ob.size < .1; /* slivers ignore each other */ const pt = new Part(); pt.geo = GI.hex; pt.mat = mat; pt.phys = MATS[mat].phys; pt.obj = ob; pt.p = [0, 0, 0]; pt.q = [0, 0, 0, 1]; pt.h = h; pt.tint = tint; pt.nc = false; pt.opt = {}; const vol = 8 * h[0] * h[1] * h[2] * .72; pt.mass = Math.max(.01, vol * pt.phys.dens); pt.hp = pt.hp0 = pt.phys.tough * Math.min(1.4, .3 + Math.min(...h) * 10);
  pt.id = I.alloc(DYN, GI.hex, mat, h[0], h[1], h[2], 0, tint, rnd.f()); if (pt.id < 0) { P.objs.delete(ob); P.world.removeRigidBody(ob.body); return null; } const d = pt.id * 32, H = pt.hull = new Float32Array(24);
  for (let i = 0; i < 8; i++) { let f = 0; for (let a = 0; a < 3; a++) { const s = i >> a & 1 ? 1 : -1, v = (hull[i * 3 + a] - c[a]); H[i * 3 + a] = v; f += Math.round(Math.max(0, Math.min(1, (v / h[a] - s) * .25 + .5)) * 255) * (1 << 8 * a); } I.D[d + 20 + i] = f; }
  if (o.raw !== undefined) { I.D[d + 30] = o.raw + 1; I.D[d + 31] = o.axis; pt.raw = o.raw; pt.rawAx = o.axis; } if (o.finA) I.D[d + 28] = pack3(o.finA); if (o.finB) I.D[d + 29] = pack3(o.finB); if (o.burn) { I.D[d + 15] = o.burn; pt.burn = o.burn; }
  if (o.box) pt.hull = null; ob.parts.push(pt); ob.dynamic = true; ob.body.setBodyType(R.RigidBodyType.Dynamic, true); ob.collide(pt); ob.body.recomputeMassPropertiesFromColliders(); ob.body.setAngularDamping(ob.drag()); ob.body.setLinearDamping(.05); I.touch(pt.id); ob.place(pt, ob.p, q); return ob;
}
const pack3 = c => Math.max(1, Math.round(Math.sqrt(Math.min(1, c[0])) * 255) + Math.round(Math.sqrt(Math.min(1, c[1])) * 255) * 256 + Math.round(Math.sqrt(Math.min(1, c[2])) * 255) * 65536);
export const yaw = a => qaxis(0, 1, 0, a);
