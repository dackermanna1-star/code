import { Vector3 } from 'three';
import { RAPIER, PhysicsWorld, GR } from './PhysicsWorld';
import type { PropSystem } from './PropSystem';
import type { VehicleSim } from '../vehicle/VehicleSim';
import type { EventBus, ImpactMaterial } from '../core/events';
import { clamp, qrot, qrotInv } from '../core/math';

const a = new Vector3(), b = new Vector3(), n = new Vector3(), v = new Vector3(), v2 = new Vector3(), t = new Vector3(), tmp = new Vector3(), la = new Vector3(), lb = new Vector3();

/** Accumulates contact impulses for one body pair, then clamps them so contacts never add energy. */
class Accum {
  J = new Vector3(); T = new Vector3(); T2 = new Vector3(); P = new Vector3(); w = 0; vn = 0; count = 0; slide = 0;
  clear() { this.J.set(0, 0, 0); this.T.set(0, 0, 0); this.T2.set(0, 0, 0); this.P.set(0, 0, 0); this.w = 0; this.vn = 0; this.count = 0; this.slide = 0; }
  add(jx: number, jy: number, jz: number, p: Vector3, c1: Vector3, c2: Vector3 | null, vn: number, slide: number) {
    this.J.x += jx; this.J.y += jy; this.J.z += jz;
    let x = p.x - c1.x, y = p.y - c1.y, z = p.z - c1.z;
    this.T.x += y * jz - z * jy; this.T.y += z * jx - x * jz; this.T.z += x * jy - y * jx;
    if (c2) { x = p.x - c2.x; y = p.y - c2.y; z = p.z - c2.z; this.T2.x -= y * jz - z * jy; this.T2.y -= z * jx - x * jz; this.T2.z -= x * jy - y * jx; }
    const m = Math.hypot(jx, jy, jz); this.P.addScaledVector(p, m); this.w += m; this.vn = Math.max(this.vn, vn); this.slide = Math.max(this.slide, slide); this.count++;
  }
}

/**
 * Resolves every contact that involves a car body: car vs world, car vs heavy object, car vs car.
 * Rapier handles the rigid passenger cells and everything else.
 */
export class CrushSolver {
  private acc = new Accum();
  private ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
  private polyCache = new WeakMap<object, { ver: number; p: Float32Array }>();
  private propHits = new Map<number, { f: number; vn: number }>();
  constructor(private pw: PhysicsWorld, private props: PropSystem, private bus: EventBus) {}

  step(vs: VehicleSim[], dt: number) {
    for (const s of vs) if (s.active && !s.dormant) this.world(s, dt);
    for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) {
      const A = vs[i], B = vs[j]; if (!A.active || !B.active || (A.dormant && B.dormant)) continue;
      const R = A.crush.radius + B.crush.radius, dx = A.pos.x - B.pos.x, dz = A.pos.z - B.pos.z;
      if (dx * dx + dz * dz > R * R || Math.abs(A.pos.y - B.pos.y) > 2.6) continue;
      this.pair(A, B, dt);
    }
    for (const s of vs) if (s.active && !s.dormant) s.handOver();
  }

  private world(s: VehicleSim, dt: number) {
    const d = s.spec.dims, c = s.crush, w = this.pw.world;
    const tipped = s.up.y < 0.8 || (s.grounded < 2 && s.up.y < 0.97);
    const g = tipped ? GR.rayCrushGround : GR.rayCrush;
    const zc = (c.zf + c.zr) / 2; qrot(s.quat, 0, d.H / 2 + 0.1, zc, a).add(s.pos);
    if (!w.intersectionWithShape(a, s.quat, new RAPIER.Cuboid(d.W / 2 + 0.06, d.H / 2 - 0.02, d.L / 2 + 0.08), undefined, g, undefined, s.body)) return;
    const acc = this.acc; acc.clear(); this.propHits.clear();
    let mat: ImpactMaterial = 'concrete', prop = -1, topF = 0, loose: RAPIER.RigidBody | null = null, fixedHit = false; this.push.length = 0;
    const nrm = new Vector3();
    for (let i = 0; i < c.nodes.length; i++) {
      const k = c.nodes[i];
      if (k.region === 'roof' && !tipped && s.up.y > 0.9) continue;
      const depth = k.max + 0.06, len = depth - k.c;
      qrot(s.quat, k.x + k.dx * depth, k.y + k.dy * depth, k.z + k.dz * depth, a).add(s.pos);
      qrot(s.quat, -k.dx, -k.dy, -k.dz, b);
      this.ray.origin = a; this.ray.dir = b;
      let hit = w.castRayAndGetNormal(this.ray, len, true, undefined, g, undefined, s.body);
      if (!hit) { k.e = 0; continue; }
      for (let layer = 0; layer < 2; layer++) {
      if (layer) { if (!hit.collider.parent()?.isDynamic()) break; qrot(s.quat, k.x + k.dx * depth, k.y + k.dy * depth, k.z + k.dz * depth, a).add(s.pos); this.ray.origin = a; hit = w.castRayAndGetNormal(this.ray, len, true, undefined, GR.rayStatic, undefined, s.body); if (!hit) break; } // a loose object must not hide the wall behind it
      let pen = len - hit.timeOfImpact; if (pen < 1e-4) continue;
      n.set(hit.normal.x, hit.normal.y, hit.normal.z); const road = tipped && hit.collider.collisionGroups() === GR.ground;
      if (road) { if (n.y < 0) n.negate(); pen *= Math.max(0, -n.dot(b)); if (pen < 1e-4) continue; } // a panel laid on the road slides, it does not hit a wall
      else if (hit.timeOfImpact < 1e-4 || n.dot(b) > -0.05) n.copy(b).negate(); // started inside, or grazing: push straight back
      a.addScaledVector(b, hit.timeOfImpact); // contact point
      s.velAt(a.x, a.y, a.z, v);
      const parent = hit.collider.parent(), dyn = parent && parent.isDynamic() ? parent : null;
      if (dyn) { const lv = dyn.linvel(), av = dyn.angvel(), tr = dyn.translation(); const rx = a.x - tr.x, ry = a.y - tr.y, rz = a.z - tr.z; v.x -= lv.x + av.y * rz - av.z * ry; v.y -= lv.y + av.z * rx - av.x * rz; v.z -= lv.z + av.x * ry - av.y * rx; }
      const vn = -v.dot(n), ix = this.pw.colliderProp.get(hit.collider.handle) ?? -1, pr = ix >= 0 ? this.props.props[ix] : null;
      const kk = k.k * s.heft, fy = c.yieldForce(k) * s.heft * (road ? (k.region === 'roof' ? 0.3 : 0.5) : 1), kd = kk * 0.024;
      let F = kk * pen + kd * vn;
      const cap = pr && pr.anchored && pr.def.brk > 0 ? pr.def.brk : 1e9; // the thing we hit may be the weaker part
      if (F > fy) {
        if (cap > fy * 0.8 && !(dyn && s.heft > 1 && dyn.mass() < s.mass * 0.1)) c.crush(i, Math.min((kk * pen - fy) / kk, 0.35));
        F = fy;
      }
      if (F <= 0) continue;
      if (pr) { const h = this.propHits.get(ix) ?? { f: 0, vn: 0 }; h.f += F; h.vn = Math.max(h.vn, vn); this.propHits.set(ix, h); }
      if (F > topF) { topF = F; nrm.copy(n); mat = (this.pw.colliderMat.get(hit.collider.handle) ?? 'concrete') as ImpactMaterial; prop = ix; if (road) mat = 'ground'; }
      // friction along the surface
      t.copy(v).addScaledVector(n, vn); const sl = t.length(), mu = tipped ? 0.45 : 0.34, ff = (mu * F * Math.min(1, sl / 0.6)) / (sl || 1);
      if (dyn) loose = dyn; else fixedHit = true;
      acc.add((n.x * F - t.x * ff) * dt, (n.y * F - t.y * ff) * dt, (n.z * F - t.z * ff) * dt, a, s.com, null, vn, sl);
      if (dyn) this.push.push({ body: dyn, x: (-n.x * F + t.x * ff) * dt, y: (-n.y * F + t.y * ff) * dt, z: (-n.z * F + t.z * ff) * dt, px: a.x, py: a.y, pz: a.z });
      if (sl > 2) { const r = k.region; s.dmg.scrape[r] = Math.min(1, s.dmg.scrape[r] + sl * dt * 0.05); }
      }
    }
    this.runOver(s);
    if (!acc.count && !this.propHits.size) return;
    const closing = acc.count ? acc.vn : Math.max(...[...this.propHits.values()].map(h => h.vn)); if (!acc.count) { prop = this.propHits.keys().next().value!; const q = this.props.props[prop]; mat = q.def.mat as ImpactMaterial; acc.P.copy(q.pos).setY(s.pos.y + 0.55); acc.w = 1; nrm.set(s.pos.x - q.pos.x, 0, s.pos.z - q.pos.z).normalize(); } if (mat === 'ground' && s.up.y < 0.4 && acc.slide > 3 && Math.random() < dt * 3.5) { const down = s.left.y < -0.25 ? ['glassFL', 'glassRL'] : s.left.y > 0.25 ? ['glassFR', 'glassRR'] : ['windshield', 'rearGlass', 'glassFL', 'glassFR', 'glassRL', 'glassRR']; s.dmg.shatter(down[Math.floor(Math.random() * down.length)] as 'glassFL'); }
    // anchored things give way
    let shed = 0, share = 1;
    for (const [ix, h] of this.propHits) {
      const p = this.props.props[ix]; if (!p.anchored || p.def.brk <= 0) continue;
      if (h.f > p.def.brk || (h.vn > 1.5 && 0.5 * s.mass * h.vn * h.vn * 0.02 > p.def.brk * 0.06)) {
        tmp.copy(s.vel); tmp.y = 0; const sp = tmp.length(); tmp.normalize();
        shed += this.props.break(ix, tmp, sp, acc.P);
      }
    }
    if (shed > 0 && prop >= 0 && this.props.props[prop].state !== 0) {
      // broke free: take only the momentum the object carried away, not a full stop
      const J = acc.J.length(), lim = Math.min(J, shed + this.props.props[prop].def.brk * dt * 1.2);
      if (J > 0) { const q = lim / J; share = q; acc.J.multiplyScalar(q); acc.T.multiplyScalar(q); }
    }
    share *= this.finish(s, null, acc, nrm, fixedHit ? null : loose); for (const o of this.push) o.body.applyImpulseAtPoint({ x: o.x * share, y: o.y * share, z: o.z * share }, { x: o.px, y: o.py, z: o.pz }, true);
    this.report(s, null, acc, nrm, closing, closing, mat, prop);
  }

  private push: { body: RAPIER.RigidBody; x: number; y: number; z: number; px: number; py: number; pz: number }[] = [];
  /** Posts that slipped past the crush nodes still give way before the rigid chassis reaches them. */
  private runOver(s: VehicleSim) {
    if (s.vel.lengthSq() < 9) return; const c = s.crush, hw = s.spec.dims.W / 2, ff = s.vel.x * s.fwd.x + s.vel.z * s.fwd.z, fl = s.vel.x * s.left.x + s.vel.z * s.left.z;
    this.props.near(s.pos.x, s.pos.z, 3.4, (i, p) => {
      if (p.state !== 0 || !p.anchored || p.def.brk <= 0 || this.propHits.has(i) || p.y > s.pos.y + 1.2 || p.pos.y + p.def.hy < s.pos.y + 0.2) return;
      const dx = p.pos.x - s.pos.x, dz = p.pos.z - s.pos.z, z = dx * s.fwd.x + dz * s.fwd.z, x = dx * s.left.x + dz * s.left.z, r = Math.min(p.def.hx, p.def.hz);
      if (z > c.zf - 0.1 + r || z < c.zr + 0.1 - r || Math.abs(x) > hw - 0.1 + r) return;
      const vn = Math.max(0, z > 0 ? ff : -ff, Math.abs(z) < 1.6 ? Math.abs(fl) : 0); if (vn <= 2.5) return; this.propHits.set(i, { f: 0, vn });
      // it went between two nodes: dent the nearest ones
      const face = Math.abs(z) > 1.6 ? (z > 0 ? 'front' : 'rear') : x > 0 ? 'left' : 'right', dent = Math.min(0.22, (vn * p.def.brk) / 6.5e6 / s.heft); c.nodes.forEach((n, k) => { const o = face === 'front' || face === 'rear' ? Math.abs(n.x - x) : Math.abs(n.z - z); if (n.region === face && o < 0.34) c.crush(k, dent * (1 - o / 0.5)); });
    });
  }
  /** Returns the share of the impulse that was used. loose = the free object hit, if nothing fixed was. */
  private finish(A: VehicleSim, B: VehicleSim | null, acc: Accum, nrm: Vector3, loose: RAPIER.RigidBody | null = null) {
    const J = acc.J.length(); if (J < 1e-3) return 1;
    const P = acc.P.multiplyScalar(1 / acc.w); nrm.copy(acc.J).multiplyScalar(1 / J);
    const eff = (s: VehicleSim) => {
      const r = tmp.subVectors(P, s.com).cross(nrm), m = s.mass, d = s.spec.dims;
      const il = 12 / (m * (d.L * d.L + d.W * d.W)), l = r.lengthSq();
      return 1 / m + l * il;
    };
    A.velAt(P.x, P.y, P.z, v); let im = eff(A);
    if (B) { B.velAt(P.x, P.y, P.z, v2); v.sub(v2); im += eff(B); }
    if (loose) { const lv = loose.linvel(); v.x -= lv.x; v.y -= lv.y; v.z -= lv.z; im += 1 / loose.mass(); }
    const vn = -v.dot(nrm), lim = (Math.max(vn, 0) + 0.32) / im, q = Math.min(1, lim / J);
    A.body.applyImpulse({ x: acc.J.x * q, y: acc.J.y * q, z: acc.J.z * q }, true); A.body.applyTorqueImpulse({ x: acc.T.x * q, y: acc.T.y * q, z: acc.T.z * q }, true);
    if (B) { B.body.applyImpulse({ x: -acc.J.x * q, y: -acc.J.y * q, z: -acc.J.z * q }, true); B.body.applyTorqueImpulse({ x: acc.T2.x * q, y: acc.T2.y * q, z: acc.T2.z * q }, true); }
    return q;
  }
  private report(A: VehicleSim, B: VehicleSim | null, acc: Accum, nrm: Vector3, speed: number, ebs: number, mat: ImpactMaterial, prop: number) {
    if (prop >= 0) { const p = this.props.props[prop]; if (p.def.brk > 0) ebs = Math.min(ebs, (3 + p.def.brk / 26000) / A.heft); else if (p.def.mass < 3000) ebs *= p.def.mass / (p.def.mass + A.mass); }
    const fresh = (A.contactT > 0.22 || speed > A.lastHitSpeed * 0.75) && (A.lastHitT > 0.28 || speed > A.lastHitSpeed * 1.4);
    A.contactT = 0;
    if (speed > 1.1 && fresh) {
      A.lastHitSpeed = speed; A.lastHitT = 0;
      this.bus.emit('impact', { vehicle: A, other: B, prop, pos: acc.P.clone(), normal: nrm.clone(), speed, ebs, material: mat });
      if (ebs > 11 && Math.random() < (ebs - 9) * 0.03 && A.engineOn && !A.dmg.engineDead && !A.isPolice) { A.engineOn = false; A.stallT = 1.6; }
    }
    if (acc.slide > 2.5 && A.scrapeT > 0.045) { A.scrapeT = 0; this.bus.emit('scrape', { vehicle: A, pos: acc.P.clone(), speed: acc.slide, force: acc.w }); }
    A.dmg.evaluate(Math.max(ebs, A.lastHitT < 0.4 ? Math.min(A.lastHitSpeed, ebs + 6) : 0));
  }

  /** Deformed outline at bumper height, local XZ. */
  private poly(s: VehicleSim) {
    let e = this.polyCache.get(s.crush); const c = s.crush;
    if (!e) { e = { ver: -1, p: new Float32Array(c.ring.length * 2) }; this.polyCache.set(c, e); }
    if (e.ver !== c.version) { c.ring.forEach((i, k) => { const q = c.nodes[i]; e!.p[k * 2] = q.x + q.dx * q.c; e!.p[k * 2 + 1] = q.z + q.dz * q.c; }); e.ver = c.version; }
    return e.p;
  }
  private pair(A: VehicleSim, B: VehicleSim, dt: number) {
    const acc = this.acc; acc.clear();
    this.probe(A, B, dt, acc, 1); this.probe(B, A, dt, acc, -1);
    if (!acc.count) return;
    A.dormant = B.dormant = false;
    const vn = acc.vn, nrm = new Vector3();
    this.finish(A, B, acc, nrm);
    if (A.heft > B.heft * 3) this.plow(A, B, dt); else if (B.heft > A.heft * 3) this.plow(B, A, dt);
    const mA = A.mass, mB = B.mass;
    this.report(A, B, acc, nrm, vn, (vn * mB) / (mA + mB), 'metal', -1);
    nrm.negate();
    this.report(B, A, acc, nrm, vn, (vn * mA) / (mA + mB), 'metal', -1);
  }
  /** A much heavier car sheds what it hits to the nearer side, so wrecks do not ride along on its bumper. */
  private plow(H: VehicleSim, L: VehicleSim, dt: number) {
    L.flungT = 0.6; const v = Math.abs(H.speed); if (v < 4 || H.up.y < 0.7) return; const dx = L.com.x - H.com.x, dz = L.com.z - H.com.z, ahead = (dx * H.fwd.x + dz * H.fwd.z) * Math.sign(H.speed); if (ahead < 1) return;
    const side = dx * H.left.x + dz * H.left.z, s = Math.abs(side) > 0.05 ? Math.sign(side) : L.id % 2 ? 1 : -1, J = L.mass * Math.min(14, v * 0.6) * dt * s; L.body.applyImpulse({ x: H.left.x * J, y: 0, z: H.left.z * J }, true);
  }
  /** Nodes of S against the outline of O. sign=+1 when S is the accumulator's first body. */
  private probe(S: VehicleSim, O: VehicleSim, dt: number, acc: Accum, sign: number) {
    const c = S.crush, oc = O.crush, od = O.spec.dims, P = this.poly(O), N = oc.ring.length;
    const bigO = O.spec.body === 'box' || O.spec.body === 'van', top = (bigO ? od.H * 0.8 : od.belt) + 0.12;
    for (let i = 0; i < c.nodes.length; i++) {
      const k = c.nodes[i]; if (k.region === 'roof') continue;
      const depth = k.max + 0.06;
      qrot(S.quat, k.x + k.dx * k.c, k.y, k.z + k.dz * k.c, b).add(S.pos); // tip
      const rx = b.x - O.pos.x, rz = b.z - O.pos.z; if (rx * rx + rz * rz > (oc.radius + 0.9) ** 2) continue;
      qrotInv(O.quat, rx, b.y - O.pos.y, rz, lb); if (lb.y < od.clear - 0.12 || lb.y > top) continue;
      qrot(S.quat, k.x + k.dx * depth, k.y, k.z + k.dz * depth, a).add(S.pos);
      qrotInv(O.quat, a.x - O.pos.x, a.y - O.pos.y, a.z - O.pos.z, la);
      const x0 = la.x, z0 = la.z, dx = lb.x - x0, dz = lb.z - z0;
      let best = 2, be = -1, bu = 0, in0 = false, in1 = false;
      for (let e = 0, f = N - 1; e < N; f = e++) {
        const ex = P[f * 2], ez = P[f * 2 + 1], gx = P[e * 2], gz = P[e * 2 + 1];
        if (ez > z0 !== gz > z0 && x0 < ((gx - ex) * (z0 - ez)) / (gz - ez) + ex) in0 = !in0;
        if (ez > lb.z !== gz > lb.z && lb.x < ((gx - ex) * (lb.z - ez)) / (gz - ez) + ex) in1 = !in1;
        const sx = gx - ex, sz = gz - ez, den = dx * sz - dz * sx; if (Math.abs(den) < 1e-9) continue;
        const q = ((ex - x0) * sz - (ez - z0) * sx) / den, u = ((ex - x0) * dz - (ez - z0) * dx) / den;
        if (q >= 0 && q <= 1 && u >= 0 && u <= 1 && q < best) { best = q; be = f; bu = u; }
      }
      if (!in1 || (be < 0 && !in0)) continue;
      const len = depth - k.c; let toi = in0 ? 0 : best;
      if (be < 0) { be = 0; toi = 0; }
      const pen = (1 - toi) * len, o1 = oc.nodes[oc.ring[be]], o2 = oc.nodes[oc.ring[(be + 1) % N]];
      // outward edge normal of O, falling back to our own axis for deep overlaps
      const ex = P[be * 2], ez = P[be * 2 + 1], gx = P[((be + 1) % N) * 2], gz = P[((be + 1) % N) * 2 + 1];
      let nx = gz - ez, nz = -(gx - ex); const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl; if (nx * dx + nz * dz > 0) { nx = -nx; nz = -nz; }
      const al = Math.hypot(dx, dz) || 1, mx = nx * 0.6 - (dx / al) * 0.4, mz = nz * 0.6 - (dz / al) * 0.4, ml = Math.hypot(mx, mz) || 1; // average of both surfaces
      qrot(O.quat, mx / ml, 0, mz / ml, n);
      a.lerp(b, toi);
      S.velAt(a.x, a.y, a.z, v); O.velAt(a.x, a.y, a.z, v2); v.sub(v2);
      const vn = -v.dot(n), fS = c.yieldForce(k) * S.heft, fO = (oc.yieldForce(o1) * (1 - bu) + oc.yieldForce(o2) * bu) * 1.15 * O.heft;
      const kS = k.k * S.heft, kO = o1.k * O.heft, kk = (kS * kO) / (kS + kO), fy = Math.min(fS, fO);
      let F = (kk * pen + kk * 0.03 * vn) * 0.75;
      if (F > fy) {
        const ex2 = clamp(pen - fy / kk, 0, 0.3), r = fS / (fS + fO), toS = clamp(0.5 + (0.5 - r) * 5, 0, 1);
        if (ex2 > 0) { c.crush(i, ex2 * toS); if (toS < 1) { oc.crush(oc.ring[be], ex2 * (1 - toS) * (1 - bu) * 1.2); oc.crush(oc.ring[(be + 1) % N], ex2 * (1 - toS) * bu * 1.2); } }
        F = fy;
      }
      if (F <= 0) continue;
      t.copy(v).addScaledVector(n, vn); const sl = t.length(), ff = (0.32 * F * Math.min(1, sl / 0.6)) / (sl || 1);
      const jx = (n.x * F - t.x * ff) * dt * sign, jy = (n.y * F - t.y * ff) * dt * sign, jz = (n.z * F - t.z * ff) * dt * sign;
      if (sign > 0) acc.add(jx, jy, jz, a, S.com, O.com, vn, sl); else acc.add(jx, jy, jz, a, O.com, S.com, vn, sl);
      if (sl > 2) { S.dmg.scrape[k.region] = Math.min(1, S.dmg.scrape[k.region] + sl * dt * 0.05); O.dmg.scrape[o1.region] = Math.min(1, O.dmg.scrape[o1.region] + sl * dt * 0.05); }
    }
  }
}
