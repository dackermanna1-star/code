// Everything loose in a level: instanced drawing, sleeping rigid bodies, exact bullet hits, damage
// and breaking into pieces of its own geometry.
import * as THREE from 'three';
import { PROPS, PropBatch, propGeo, propMat } from './props.js';
import { LAYER, FEEL, J } from '../physics/jolt.js';
import { rng, clamp } from '../core/math.js';

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _i = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _t = {};
const UP = new THREE.Vector3(0, 1, 0);

export class Prop {
  constructor(type, def) { this.type = type; this.def = def; this.x = this.y = this.z = 0; this.qx = this.qy = this.qz = 0; this.qw = 1; this.px = this.py = this.pz = 0; this.pqx = this.pqy = this.pqz = 0; this.pqw = 1; this.hp = def.hp || 1e9; this.idx = -1; this.body = null; this.alive = true; this.moving = false; this.rest = true; this.surf = def.s; this.r = Math.hypot(Math.max(def.max[0], -def.min[0]), Math.max(def.max[2], -def.min[2]), (def.max[1] - def.min[1]) / 2); this.cy = (def.max[1] + def.min[1]) / 2; this.heat = 0; }
  // centre of the bounding ball
  center(o) { _q.set(this.qx, this.qy, this.qz, this.qw); return o.set(0, this.cy, 0).applyQuaternion(_q).add(_a.set(this.x, this.y, this.z)); }
}

export class PropField {
  constructor(world, phys) { this.w = world; this.ph = phys; this.list = []; this.batches = new Map(); this.awake = new Set(); this.grid = new Map(); this.frac = new Map(); this.pieces = new Set(); this.onMoved = null; }
  batch(type, cap = 0) { let b = this.batches.get(type); if (!b) { b = new PropBatch(type, Math.max(4, cap)); this.batches.set(type, b); for (const m of b.meshes) this.w.group.add(m); } return b; }
  shape(type) {
    const d = PROPS[type]; return this.ph.shape('prop:' + type, () => {
      const [x0, y0, z0] = d.min, [x1, y1, z1] = d.max; if (d.ball) return this.ph.offsetShape(new (this.J().SphereShape)((x1 - x0) / 2), 0, (y0 + y1) / 2, 0); if (d.s === 'drum') return this.ph.offsetShape(new (this.J().CylinderShape)((y1 - y0) / 2, (x1 - x0) / 2, 0.02), 0, (y0 + y1) / 2, 0);
      if (d.boxes.length === 1 && !d.flat) { const g = propGeo(d.parts[0].key), P = g.attributes.position, n = P.count, st = Math.max(1, Math.floor(n / 400)), pts = []; for (let i = 0; i < n; i += st) pts.push(P.getX(i), P.getY(i), P.getZ(i)); const h = this.ph.hullShape(pts); if (h) return h; }
      return this.ph.boxesShape(d.boxes);
    });
  }
  J() { return J; }
  // counts first, so that every batch is allocated once
  reserve(list) { const n = {}; for (const p of list) n[p.type] = (n[p.type] || 0) + 1; for (const k in n) if (PROPS[k]) this.batch(k, n[k] + 6); }
  spawn(type, x, y, z, yaw, o = {}) {
    const def = PROPS[type]; if (!def) { console.warn('unknown prop', type); return null; } const p = new Prop(type, def); _q.setFromAxisAngle(UP, yaw); if (o.quat) _q.set(...o.quat); if (o.tipped) _q.multiply(new THREE.Quaternion().setFromAxisAngle(_a.set(1, 0, 0), o.tipped > 0 ? Math.PI / 2 : -Math.PI / 2));
    p.x = p.px = x; p.y = p.py = y; p.z = p.pz = z; p.qx = p.pqx = _q.x; p.qy = p.pqy = _q.y; p.qz = p.pqz = _q.z; p.qw = p.pqw = _q.w; p.o = o; p.fixed = !!(def.fix || o.fix); p.idx = this.batch(type).add(this.matrix(p, _m));
    p.body = this.ph.body(this.shape(type), { layer: o.layer ?? (p.fixed ? LAYER.STATIC : LAYER.MOVING), mass: def.m, feel: def.s, x, y, z, q: [p.qx, p.qy, p.qz, p.qw], obj: p, sleep: !o.wake }); if (o.wake) this.wakeup(p, false);
    this.list.push(p); this.put(p); this.cast(p); return p;
  }
  matrix(p, m) { return m.compose(_p.set(p.x, p.y, p.z), _q.set(p.qx, p.qy, p.qz, p.qw), _s); }
  // ---- broad grid for rays and blasts (2 m) ----
  key(x, z) { return (Math.floor(x / 2) + 512) * 2048 + Math.floor(z / 2) + 512; }
  put(p) { p.gk = this.key(p.x, p.z); let s = this.grid.get(p.gk); if (!s) this.grid.set(p.gk, (s = new Set())); s.add(p); }
  unput(p) { const s = this.grid.get(p.gk); s && s.delete(p); }
  near(x, z, r, fn) { const a = Math.floor((x - r - 1.2) / 2), b = Math.floor((x + r + 1.2) / 2), c = Math.floor((z - r - 1.2) / 2), d = Math.floor((z + r + 1.2) / 2); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const s = this.grid.get((i + 512) * 2048 + j + 512); if (s) for (const p of [...s]) if (Math.hypot(p.x - x, p.z - z) < r + p.r) fn(p); } }
  // static shadow casters become dynamic while they move
  cast(p) { const S = this.w.R.shadows, dyn = !p.rest; this.uncast(p); if (p.r < 0.09) return; p.center(_o); p.cs = p.def.parts.map((q) => S.add({ geo: propGeo(q.key), matrix: this.matrix(p, new THREE.Matrix4()), x: _o.x, y: _o.y, z: _o.z, r: p.r, dynamic: dyn })); }
  uncast(p) { if (p.cs) for (const c of p.cs) this.w.R.shadows.remove(c); p.cs = null; }
  wakeup(p, phys = true) { if (p.fixed || !p.alive) return; if (phys) this.ph.wake(p.body); if (p.rest) { p.rest = false; this.awake.add(p); if (p.idx >= 0) this.cast(p); if (!p.touched) { p.touched = true; this.w.propLeft && this.w.propLeft(p); } } }
  push(p, ix, iy, iz, x, y, z) { if (p.fixed || !p.alive) return; p.onPush && p.onPush(ix, iy, iz); this.wakeup(p); this.ph.impulse(p.body, ix, iy, iz, x, y, z); }

  step() { // after the physics step
    for (const o of this.awake) { const p = o; if (!p.alive) { this.awake.delete(p); continue; } p.px = p.x; p.py = p.y; p.pz = p.z; p.pqx = p.qx; p.pqy = p.qy; p.pqz = p.qz; p.pqw = p.qw; this.ph.read(p.body, p); const k = this.key(p.x, p.z); if (k !== p.gk) { this.unput(p); this.put(p); }
      if (!this.ph.awake(p.body)) { this.awake.delete(p); p.rest = true; p.px = p.x; p.py = p.y; p.pz = p.z; p.pqx = p.qx; p.pqy = p.qy; p.pqz = p.qz; p.pqw = p.qw; p.settle = 2; this.cast(p); (this.settling || (this.settling = new Set())).add(p); this.w.propRested && this.w.propRested(p); } if (p.y < -6) this.destroy(p); }
    this.stepPieces();
  }
  // bodies woken by contact are found here (cheap: only near moving things)
  scan(list) { for (const e of list) for (const p of [e.a, e.b]) if (p instanceof Prop && p.rest && !p.fixed && p.alive && this.ph.awake(p.body)) this.wakeup(p, false); }
  frame(alpha) {
    const dirty = this.dirtyB || (this.dirtyB = new Set()); for (const b of dirty) b.roll(); dirty.clear();
    const upd = (p, b, a) => { if (!b.rolled) { b.rolled = true; b.roll(); dirty.add(b); } _p.set(p.px + (p.x - p.px) * a, p.py + (p.y - p.py) * a, p.pz + (p.z - p.pz) * a); _q.set(p.pqx, p.pqy, p.pqz, p.pqw).slerp(_o4.set(p.qx, p.qy, p.qz, p.qw), a); _m.compose(_p, _q, _s); b.set(p.idx, _m); if (p.cs && !p.rest) for (const c of p.cs) { c.matrix.copy(_m); c.x = p.x; c.y = p.y + p.cy; c.z = p.z; } };
    for (const p of this.awake) if (p.alive) upd(p, this.batches.get(p.type), alpha); if (this.settling) { for (const p of this.settling) { if (p.alive) upd(p, this.batches.get(p.type), 1); if (--p.settle <= 0 || !p.rest) this.settling.delete(p); } }
    for (const c of this.pieces) if (c.batch && (!c.rest || c.settle-- > 0)) upd(c, c.batch, c.rest ? 1 : alpha);
    for (const b of dirty) b.rolled = false;
  }

  // ---- bullets ----
  // nearest prop triangle on a ray. out: {t, prop, nx, ny, nz, part}
  raycast(ox, oy, oz, dx, dy, dz, max, out) {
    let best = max; out.prop = null; const seen = this.seen || (this.seen = new Set()); seen.clear(); const L = Math.hypot(dx, dz), n = Math.ceil((max * L) / 1.6) + 1;
    for (let k = 0; k <= n; k++) { const t = Math.min(max, (k * 1.6) / Math.max(L, 1e-3)), x = ox + dx * t, z = oz + dz * t; if (t > best + 2.5) break; const i = Math.floor(x / 2), j = Math.floor(z / 2);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const s = this.grid.get((i + a + 512) * 2048 + j + b + 512); if (!s) continue; for (const p of s) { if (seen.has(p)) continue; seen.add(p); if (!p.alive) continue; p.center(_o); const ex = _o.x - ox, ey = _o.y - oy, ez = _o.z - oz, u = ex * dx + ey * dy + ez * dz; if (u < -p.r || u - p.r > best || ex * ex + ey * ey + ez * ez - u * u > p.r * p.r) continue; const h = this.hit(p, ox, oy, oz, dx, dy, dz, best, out); if (h >= 0) best = h; } }
      if (L < 1e-3) break; }
    out.t = best; return !!out.prop;
  }
  hit(p, ox, oy, oz, dx, dy, dz, max, out) {
    _q.set(p.qx, p.qy, p.qz, p.qw).invert(); _o.set(ox - p.x, oy - p.y, oz - p.z).applyQuaternion(_q); _d.set(dx, dy, dz).applyQuaternion(_q); const { min, max: mx } = p.def; let t0 = 0, t1 = max; const O = [_o.x, _o.y, _o.z], D = [_d.x, _d.y, _d.z];
    for (let i = 0; i < 3; i++) { if (Math.abs(D[i]) < 1e-9) { if (O[i] < min[i] || O[i] > mx[i]) return -1; continue; } let a = (min[i] - O[i]) / D[i], b = (mx[i] - O[i]) / D[i]; if (a > b) { const c = a; a = b; b = c; } t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return -1; }
    let best = max, hit = -1; const lx = _o.x, ly = _o.y, lz = _o.z, ux = _d.x, uy = _d.y, uz = _d.z; let nx = 0, ny = 0, nz = 0;
    p.def.parts.forEach((q, part) => { const g = propGeo(q.key), P = g.attributes.position.array, I = g.index.array; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ax = P[a], ay = P[a + 1], az = P[a + 2], e1x = P[b] - ax, e1y = P[b + 1] - ay, e1z = P[b + 2] - az, e2x = P[c] - ax, e2y = P[c + 1] - ay, e2z = P[c + 2] - az, px = uy * e2z - uz * e2y, py = uz * e2x - ux * e2z, pz = ux * e2y - uy * e2x, det = e1x * px + e1y * py + e1z * pz; if (det > -1e-9 && det < 1e-9) continue; const inv = 1 / det, tx = lx - ax, ty = ly - ay, tz = lz - az, u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (ux * qx + uy * qy + uz * qz) * inv; if (v < 0 || u + v > 1) continue; const t = (e2x * qx + e2y * qy + e2z * qz) * inv; if (t > 1e-4 && t < best) { best = t; hit = part; nx = e1y * e2z - e1z * e2y; ny = e1z * e2x - e1x * e2z; nz = e1x * e2y - e1y * e2x; } } });
    if (hit < 0) return -1; _c.set(nx, ny, nz).normalize(); if (_c.dot(_d) > 0) _c.negate(); _c.applyQuaternion(_q.set(p.qx, p.qy, p.qz, p.qw)); out.prop = p; out.part = hit; out.nx = _c.x; out.ny = _c.y; out.nz = _c.z; return best;
  }

  // ---- damage and breaking ----
  hurt(p, dmg, by) { if (!p.alive || p.hp > 1e8) return false; p.hp -= dmg; if (p.hp <= 0) { p.by = by; return true; } return false; }
  destroy(p) { if (!p.alive) return; p.alive = false; p.onGone && p.onGone(); this.uncast(p); this.ph.remove(p.body); this.batches.get(p.type).remove(p.idx); this.unput(p); this.awake.delete(p); const i = this.list.indexOf(p); if (i >= 0) this.list.splice(i, 1); this.w.propLeft && !p.touched && this.w.propLeft(p); this.w.propRested && this.w.propRested(p); }
  // shells cut from the prop's own triangles around random seeds; shared by all props of a type
  fracture(type) {
    if (this.frac.has(type)) return this.frac.get(type); const d = PROPS[type], R = rng(type.length * 7919 + type.charCodeAt(0)), sz = [0, 1, 2].map((i) => d.max[i] - d.min[i]), n = clamp(Math.round(4 + sz[0] * sz[1] * sz[2] * 14), 4, 9), seeds = Array.from({ length: n }, () => [0, 1, 2].map((i) => d.min[i] + R() * sz[i])); const out = [];
    d.parts.forEach((q) => { const g = propGeo(q.key), P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array, C = g.attributes.color && g.attributes.color.array, I = g.index.array, bins = seeds.map(() => []); for (let i = 0; i < I.length; i += 3) { const cx = (P[I[i] * 3] + P[I[i + 1] * 3] + P[I[i + 2] * 3]) / 3, cy = (P[I[i] * 3 + 1] + P[I[i + 1] * 3 + 1] + P[I[i + 2] * 3 + 1]) / 3, cz = (P[I[i] * 3 + 2] + P[I[i + 1] * 3 + 2] + P[I[i + 2] * 3 + 2]) / 3; let b = 0, bd = 1e9; seeds.forEach((s, k) => { const e = (cx - s[0]) ** 2 + (cy - s[1]) ** 2 + (cz - s[2]) ** 2; if (e < bd) { bd = e; b = k; } }); bins[b].push(I[i], I[i + 1], I[i + 2]); }
      for (const b of bins) { if (b.length < 9) continue; const m = b.length; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (const i of b) { x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); y0 = Math.min(y0, P[i * 3 + 1]); y1 = Math.max(y1, P[i * 3 + 1]); z0 = Math.min(z0, P[i * 3 + 2]); z1 = Math.max(z1, P[i * 3 + 2]); } const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], map = new Map(), pp = [], nn = [], uu = [], cc = [], ix = new Uint16Array(m * 2); let k = 0;
        for (const i of b) { let j = map.get(i); if (j === undefined) { j = pp.length / 3; map.set(i, j); pp.push(P[i * 3] - c[0], P[i * 3 + 1] - c[1], P[i * 3 + 2] - c[2]); nn.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); uu.push(U[i * 2], U[i * 2 + 1]); if (C) { const a = C[i * 4 + 3], q = a > 0.75 && a < 0.9; cc.push(C[i * 4] * (q ? 0.05 : 1), C[i * 4 + 1] * (q ? 0.05 : 1), C[i * 4 + 2] * (q ? 0.05 : 1), q ? 0.6 : a); } } ix[k++] = j; } const nv = pp.length / 3; for (let i = 0; i < nv; i++) { pp.push(pp[i * 3] - nn[i * 3] * 0.006, pp[i * 3 + 1] - nn[i * 3 + 1] * 0.006, pp[i * 3 + 2] - nn[i * 3 + 2] * 0.006); nn.push(-nn[i * 3], -nn[i * 3 + 1], -nn[i * 3 + 2]); uu.push(uu[i * 2], uu[i * 2 + 1]); if (C) cc.push(cc[i * 4], cc[i * 4 + 1], cc[i * 4 + 2], cc[i * 4 + 3]); } for (let i = 0; i < m; i += 3) { ix[k++] = ix[i] + nv; ix[k++] = ix[i + 2] + nv; ix[k++] = ix[i + 1] + nv; }
        const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uu, 2)); if (C) G.setAttribute('color', new THREE.Float32BufferAttribute(cc, 4)); G.setIndex(new THREE.BufferAttribute(ix, 1)); G.computeBoundingSphere(); out.push({ geo: G, c, h: [Math.max(0.012, (x1 - x0) / 2), Math.max(0.012, (y1 - y0) / 2), Math.max(0.012, (z1 - z0) / 2)], key: q.key }); } });
    this.frac.set(type, out); return out;
  }
  // replaces a prop by its pieces, thrown away from (x, y, z)
  shatter(p, x, y, z, force = 2, dir = null) {
    if (!p.alive) return []; const F = this.fracture(p.type), v = this.ph.vel(p.body, _t), vx = v.x, vy = v.y, vz = v.z; this.destroy(p); _q.set(p.qx, p.qy, p.qz, p.qw); const rot = _q.clone(), made = []; const vol = F.reduce((s, f) => s + f.h[0] * f.h[1] * f.h[2], 0);
    F.forEach((f, k) => { _a.set(...f.c).applyQuaternion(rot).add(_b.set(p.x, p.y, p.z)); const key = p.type + '#' + k; let b = this.batches.get(key); if (!b) { b = new PropBatch(key, 8, [[f.geo, propMat(f.key, true)]], [f.h.map((v) => -v), f.h]); this.batches.set(key, b); for (const m of b.meshes) this.w.group.add(m); }
      const c = { x: _a.x, y: _a.y, z: _a.z, px: _a.x, py: _a.y, pz: _a.z, qx: rot.x, qy: rot.y, qz: rot.z, qw: rot.w, pqx: rot.x, pqy: rot.y, pqz: rot.z, pqw: rot.w, rest: false, settle: 2, batch: b, key: b.name, surf: p.def.s, born: this.ph.time, piece: true, vol: f.h[0] * f.h[1] * f.h[2] * 8 };
      _m.compose(_a, rot, _s); if (b.n >= 8 && !b.free.length) { const old = [...this.pieces].find((o) => o.batch === b); if (old) this.dropPiece(old); } c.idx = b.add(_m); const mass = clamp((p.def.m * f.h[0] * f.h[1] * f.h[2]) / vol, 0.05, 30);
      c.body = this.ph.body(this.ph.shape('piece:' + key, () => this.ph.boxShape(...f.h)), { layer: LAYER.DEBRIS, mass, feel: p.def.s, x: c.x, y: Math.max(c.y, 0.03), z: c.z, q: [rot.x, rot.y, rot.z, rot.w], obj: c }); const ax = c.x - x, ay = c.y - y + 0.12, az = c.z - z, l = Math.max(0.15, Math.hypot(ax, ay, az)), s = force * (0.5 + Math.random() * 0.8) / (0.45 + l); this.ph.setVel(c.body, vx + (ax / l) * s + (dir ? dir[0] * force * 0.5 : 0), vy + (ay / l) * s + Math.random() * 0.8, vz + (az / l) * s + (dir ? dir[2] * force * 0.5 : 0), (Math.random() - 0.5) * s * 5, (Math.random() - 0.5) * s * 5, (Math.random() - 0.5) * s * 5); this.pieces.add(c); made.push(c); });
    while (this.pieces.size > 90) this.dropPiece(this.pieces.values().next().value); return made;
  }
  dropPiece(c) { this.pieces.delete(c); this.ph.remove(c.body); c.batch.remove(c.idx); }
  stepPieces() { for (const c of this.pieces) { if (c.rest) { if (this.ph.awake(c.body)) c.rest = false; else continue; } c.px = c.x; c.py = c.y; c.pz = c.z; c.pqx = c.qx; c.pqy = c.qy; c.pqz = c.qz; c.pqw = c.qw; this.ph.read(c.body, c); if (!this.ph.awake(c.body)) { c.rest = true; c.settle = 2; } if (c.y < -5) this.dropPiece(c); } }
  clear() { for (const p of this.list) this.uncast(p); this.list.length = 0; this.awake.clear(); this.pieces.clear(); this.grid.clear(); this.settling && this.settling.clear(); for (const b of this.batches.values()) b.release(); this.batches.clear(); for (const F of this.frac.values()) for (const f of F) f.geo.dispose(); this.frac.clear(); }
  // hands the GPU what the camera sees
  cull(S) { for (const b of this.batches.values()) b.cull(S); }
  // something that was part of the building comes loose
  release(p, vx = 0, vy = 0, vz = 0, wx = 0, wy = 0, wz = 0) { if (!p.alive || !p.fixed || p.def.fix) return false; p.fixed = false; this.ph.remove(p.body); p.body = this.ph.body(this.shape(p.type), { layer: LAYER.MOVING, mass: p.def.m, feel: p.def.s, x: p.x, y: p.y, z: p.z, q: [p.qx, p.qy, p.qz, p.qw], obj: p }); this.ph.setVel(p.body, vx, vy, vz, wx, wy, wz); this.wakeup(p, false); return true; }
}
const _o4 = new THREE.Quaternion();
export { FEEL };
