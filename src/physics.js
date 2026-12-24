import { V3, M4, Q4, T } from './gl.js';
const A = new V3(), B = new V3(), C = new V3(), D = new V3(), E = new V3(), N = new V3();
// Collision primitives: 0 box, 1 cylinder (upright in its own frame), 2 sphere. Bucketed on an XZ grid.
export class Colliders {
  constructor() { this.cell = 8; this.grid = new Map(); this.big = []; this.all = []; this.dyn = []; this.stamp = 0; }
  add(t, d, m, o = {}) {
    const s = { t, x: d[0], y: d[1], z: d[2], m: m.clone(), inv: m.clone().invert(), c: new V3().setFromMatrixPosition(m), r: t === 2 ? d[0] : t === 1 ? Math.hypot(d[0], d[1]) : Math.hypot(...d), bounce: o.bounce || 0, tag: o.tag || null, k: 0, off: false, delta: null };
    if (o.dyn) { s.delta = new V3(); this.dyn.push(s); return s; } this.all.push(s);
    if (s.r > 40) { this.big.push(s); return s; }
    const e = this.cell; for (let i = Math.floor((s.c.x - s.r) / e); i <= Math.floor((s.c.x + s.r) / e); i++) for (let j = Math.floor((s.c.z - s.r) / e); j <= Math.floor((s.c.z + s.r) / e); j++) { const k = i * 73856093 ^ j * 19349663; let l = this.grid.get(k); if (!l) this.grid.set(k, (l = [])); l.push(s); }
    return s;
  }
  move(s, m) { s.delta.setFromMatrixPosition(m).sub(s.c); s.m.copy(m); s.inv.copy(m).invert(); s.c.setFromMatrixPosition(m); }
  each(x, z, r, fn) { const e = this.cell, st = ++this.stamp; for (let i = Math.floor((x - r) / e); i <= Math.floor((x + r) / e); i++) for (let j = Math.floor((z - r) / e); j <= Math.floor((z + r) / e); j++) { const l = this.grid.get(i * 73856093 ^ j * 19349663); if (l) for (const s of l) if (s.k !== st && !s.off) { s.k = st; fn(s); } } for (const s of this.big) if (!s.off) fn(s); for (const s of this.dyn) if (!s.off) fn(s); }
  free(x, y, z, r) { let ok = true; this.each(x, z, r, (s) => { if (ok && s.t !== 9) { A.set(x, y, z).applyMatrix4(s.inv); let d; if (s.t === 2) d = A.length() - s.x; else if (s.t === 1) d = Math.max(Math.hypot(A.x, A.z) - s.x, Math.abs(A.y) - s.y); else d = Math.max(Math.abs(A.x) - s.x, Math.abs(A.y) - s.y, Math.abs(A.z) - s.z); if (d < r) ok = false; } }); return ok; }
  // sphere push-out; returns true and accumulates into p; normal in N
  push(p, r, cb) {
    this.each(p.x, p.z, r + 0.1, (s) => {
      if (p.distanceToSquared(s.c) > (s.r + r) * (s.r + r)) return; A.copy(p).applyMatrix4(s.inv); let dx, dy, dz, dist;
      if (s.t === 2) { const l = A.length(); dist = l - s.x; if (dist >= r) return; if (l < 1e-5) A.set(0, 1, 0); else A.multiplyScalar(1 / l); dx = A.x; dy = A.y; dz = A.z; }
      else if (s.t === 1) { const q = Math.hypot(A.x, A.z), ex = q - s.x, ey = Math.abs(A.y) - s.y, ux = q > 1e-5 ? A.x / q : 1, uz = q > 1e-5 ? A.z / q : 0; if (ex >= r || ey >= r) return; if (ex <= 0 && ey <= 0) { if (ex > ey) { dx = ux; dy = 0; dz = uz; dist = ex; } else { dx = 0; dy = Math.sign(A.y) || 1; dz = 0; dist = ey; } } else { const mx = Math.max(ex, 0), my = Math.max(ey, 0); dist = Math.hypot(mx, my); if (dist >= r) return; dx = (ux * mx) / dist; dz = (uz * mx) / dist; dy = (Math.sign(A.y) * my) / dist; } }
      else { const ex = Math.abs(A.x) - s.x, ey = Math.abs(A.y) - s.y, ez = Math.abs(A.z) - s.z; if (ex >= r || ey >= r || ez >= r) return; if (ex <= 0 && ey <= 0 && ez <= 0) { dx = dy = dz = 0; if (ex >= ey && ex >= ez) { dx = Math.sign(A.x) || 1; dist = ex; } else if (ez >= ey) { dz = Math.sign(A.z) || 1; dist = ez; } else { dy = Math.sign(A.y) || 1; dist = ey; } } else { const mx = Math.max(ex, 0), my = Math.max(ey, 0), mz = Math.max(ez, 0); dist = Math.hypot(mx, my, mz); if (dist >= r) return; dx = (Math.sign(A.x) * mx) / dist; dy = (Math.sign(A.y) * my) / dist; dz = (Math.sign(A.z) * mz) / dist; } }
      N.set(dx, dy, dz).transformDirection(s.m); p.addScaledVector(N, r - dist); cb && cb(N, s);
    });
  }
  ray(o, d, max) {
    let best = max, hit = null; const n = new V3(); const test = (s) => {
      B.copy(s.c).sub(o); const tc = B.dot(d); if (tc < -s.r || tc - s.r > best) return; if (B.lengthSq() - tc * tc > s.r * s.r * 1.001) return;
      A.copy(o).applyMatrix4(s.inv); C.copy(d).transformDirection(s.inv); let t = Infinity, nx = 0, ny = 0, nz = 0;
      if (s.t === 2) { const b = A.dot(C), c = A.lengthSq() - s.x * s.x, q = b * b - c; if (q < 0) return; t = -b - Math.sqrt(q); if (t < 0) return; nx = A.x + C.x * t; ny = A.y + C.y * t; nz = A.z + C.z * t; }
      else if (s.t === 1) { const a = C.x * C.x + C.z * C.z, b = A.x * C.x + A.z * C.z, c = A.x * A.x + A.z * A.z - s.x * s.x; if (a > 1e-9) { const q = b * b - a * c; if (q >= 0) { const u = (-b - Math.sqrt(q)) / a; if (u >= 0 && Math.abs(A.y + C.y * u) <= s.y) { t = u; nx = A.x + C.x * u; nz = A.z + C.z * u; } } } if (Math.abs(C.y) > 1e-9) for (const g of [-1, 1]) { const u = (g * s.y - A.y) / C.y; if (u >= 0 && u < t) { const X = A.x + C.x * u, Z = A.z + C.z * u; if (X * X + Z * Z <= s.x * s.x) { t = u; nx = 0; ny = g; nz = 0; } } } }
      else { let t0 = -Infinity, t1 = Infinity, ax = -1, sg = 0; const O = [A.x, A.y, A.z], R = [C.x, C.y, C.z], H = [s.x, s.y, s.z]; for (let i = 0; i < 3; i++) { if (Math.abs(R[i]) < 1e-9) { if (Math.abs(O[i]) > H[i]) return; continue; } let a = (-H[i] - O[i]) / R[i], b = (H[i] - O[i]) / R[i], g = -1; if (a > b) { const w = a; a = b; b = w; g = 1; } if (a > t0) { t0 = a; ax = i; sg = g; } t1 = Math.min(t1, b); } if (t0 > t1 || t0 < 0 || ax < 0) return; t = t0; if (ax === 0) nx = sg; else if (ax === 1) ny = sg; else nz = sg; }
      if (t < best) { best = t; hit = s; n.set(nx, ny, nz).normalize().transformDirection(s.m); }
    };
    D.copy(d).multiplyScalar(max * 0.5).add(o); this.each(D.x, D.z, Math.max(Math.abs(d.x), Math.abs(d.z)) * max * 0.5 + 0.2, test); return hit ? { t: best, n, s: hit } : null;
  }
}
// ray against colliders + heightfield
export function rayWorld(dim, o, d, max) { let h = dim.col.ray(o, d, max); if (dim.ground) { let pt = 0; for (let t = 0; t < (h ? h.t : max); t += 0.25) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < dim.ground(x, z)) { let a = pt, b = t; for (let i = 0; i < 8; i++) { const m = (a + b) / 2; if (o.y + d.y * m < dim.ground(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } h = { t: b, n: groundNormal(dim, o.x + d.x * b, o.z + d.z * b), s: null }; break; } pt = t; } } return h; }
export function groundNormal(dim, x, z) { const e = 0.3, g = dim.ground; return new V3(g(x - e, z) - g(x + e, z), 2 * e, g(x, z - e) - g(x, z + e)).normalize(); }

export class Player {
  constructor() { this.p = new V3(); this.v = new V3(); this.frame = new Q4(); this.up = new V3(0, 1, 0); this.yaw = 0; this.pitch = 0; this.grounded = false; this.air = 0; this.bob = 0; this.land = 0; this.eye = 1.62; this.step = 0; this.h = 1.62; this.head = new Q4(); this.roll = 0; this.jumps = 0; this.events = []; }
  basis(fwd, right) { E.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).applyQuaternion(this.frame); fwd.copy(E); right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).applyQuaternion(this.frame); }
  camQuat(q) { q.setFromEuler(new T.Euler(this.pitch, this.yaw, this.roll, 'YXZ')); return q.premultiply(this.frame); }
  setPose(pos, quat) { // decompose a world camera orientation into frame + yaw + pitch
    this.p.copy(pos); const f = new V3(0, 0, -1).applyQuaternion(quat); f.applyQuaternion(this.frame.clone().invert()); this.yaw = Math.atan2(-f.x, -f.z); this.pitch = Math.asin(Math.max(-1, Math.min(1, f.y)));
  }
  update(dt, inp, dim) {
    const want = dim.up ? dim.up(this.p, A.clone()) : N.set(0, 1, 0).clone(); this.up.set(0, 1, 0).applyQuaternion(this.frame);
    if (this.up.dot(want) < 0.99999) { const q = new Q4().setFromUnitVectors(this.up, want); const ang = 2 * Math.acos(Math.min(1, Math.abs(q.w))); const k = Math.min(1, (dt * (dim.turn || 7)) / Math.max(ang, 1e-4) * Math.max(ang, 0.25)); this.frame.premultiply(new Q4().slerp(q, k)).normalize(); this.up.set(0, 1, 0).applyQuaternion(this.frame); }
    const up = this.up, f = new V3(), r = new V3(); this.basis(f, r); const w = new V3().addScaledVector(f, inp.y).addScaledVector(r, inp.x); if (w.lengthSq() > 1) w.normalize();
    const env = dim.def, sp = (inp.run ? 8.4 : 5) * (env.speed || 1); let vu = this.v.dot(up); const vh = this.v.clone().addScaledVector(up, -vu); const ac = this.grounded ? (env.slip ? 2.2 : 13) : env.swim ? 4 : 3.4;
    vh.lerp(w.multiplyScalar(sp), 1 - Math.exp(-ac * dt)); const g = env.gravity ?? 19; vu -= g * dt; if (env.swim) vu = Math.max(vu, -3.2);
    if (inp.jump) { if (this.grounded || this.air < 0.12) { vu = env.jump ?? 7.2; this.grounded = false; this.air = 1; this.events.push('jump'); inp.jump = false; } else if (env.swim || (env.multi && this.jumps < env.multi)) { vu = Math.max(vu, 0) * 0.3 + (env.jump ?? 7.2) * 0.75; this.jumps++; this.events.push(env.swim ? 'swim' : 'jump'); inp.jump = false; } }
    this.v.copy(vh).addScaledVector(up, vu);
    const dist = this.v.length() * dt, n = Math.min(12, Math.max(1, Math.ceil(dist / 0.22))), h = dt / n; const was = this.grounded, fall = vu;
    for (let i = 0; i < n; i++) this.sub(h, dim, up);
    if (this.grounded && !was) { this.land = Math.min(0.28, Math.max(0, -fall) * 0.018); if (fall < -3) this.events.push('land'); this.jumps = 0; } this.air = this.grounded ? 0 : this.air + dt;
    if (dim.def.bound) { const [bx, bz, R] = dim.def.bound; const X = this.p.x - bx, Z = this.p.z - bz, l = Math.hypot(X, Z); if (l > R) { this.p.x = bx + (X / l) * R; this.p.z = bz + (Z / l) * R; } }
    const s = this.v.clone().addScaledVector(up, -this.v.dot(up)).length(); if (this.grounded && s > 0.5) { this.bob += dt * (3.2 + s * 1.05); if (Math.floor(this.bob / Math.PI) !== this.step) { this.step = Math.floor(this.bob / Math.PI); this.events.push('step'); } } this.sp = s; this.land *= Math.exp(-9 * dt);
    if (this.p.y < (dim.def.floorY ?? -60) || this.p.length() > 900) this.events.push('fell');
  }
  sub(h, dim, up) {
    const old = this.p.clone(); this.p.addScaledVector(this.v, h); const flat = !dim.up;
    if (flat && dim.ground) { const g0 = dim.ground(old.x, old.z), g1 = dim.ground(this.p.x, this.p.z), dh = Math.hypot(this.p.x - old.x, this.p.z - old.z); if (g1 > this.p.y && g1 - g0 > dh * 1.55 + 0.02 && g1 - old.y > 0.12) { this.p.x = old.x; this.p.z = old.z; } }
    for (const k of [0.72, 1.12, 1.5]) { C.copy(this.p).addScaledVector(up, k); const c = new V3().copy(C); dim.col.push(c, 0.34, (n, s) => { const vn = this.v.dot(n); if (vn < 0) this.v.addScaledVector(n, -vn * (1 + (s.bounce || 0) * 0.6)); }); this.p.add(c.addScaledVector(up, -k).sub(this.p)); }
    const vu = this.v.dot(up), snap = this.grounded ? 0.34 : 0.02; let best = null, bs = null, gN = null; const dn = up.clone().multiplyScalar(-1);
    if (vu <= 0.01) for (const [ox, oz] of FEET) { const o = this.p.clone().addScaledVector(up, 0.62); if (ox || oz) { D.set(ox, 0, oz).applyQuaternion(this.frame); o.add(D); } const hit = dim.col.ray(o, dn, 0.62 + snap); if (hit && hit.n.dot(up) > 0.5) { const d = 0.62 - hit.t; if (best === null || d > best) { best = d; bs = hit.s; gN = hit.n; } } }
    if (flat && dim.ground) { const g = dim.ground(this.p.x, this.p.z) - this.p.y; if (g >= (vu <= 0.01 ? -snap : 0) && (best === null || g > best)) { best = g; bs = null; } }
    this.grounded = false; if (best !== null) { this.p.addScaledVector(up, best); const b = bs ? bs.bounce : dim.def.bounce || 0; if (b && vu < -2.5) { this.v.addScaledVector(up, -vu + Math.min(-vu * b, 17)); this.events.push('bounce'); } else { if (vu < 0) this.v.addScaledVector(up, -vu); this.grounded = true; if (bs && bs.delta) this.p.add(bs.delta); } this.on = bs; }
  }
}
const FEET = [[0, 0], [0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]];
