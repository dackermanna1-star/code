// Loose objects as rigid bodies: panels, rafters, branches, tanks, bales. Wind drag scales with each
// piece's area-to-mass ratio, so sheet metal goes for miles while a brick wall just falls over.
import { T } from './gl.js';
import { Pool, SH } from './structures.js';
import { STRUCT as S } from './textures.js';
import { groundHeight } from './land.js';
import { clamp, TAU } from './util.js';
const DENS = { [S.CONCRETE]: 1900, [S.BRICK]: 1500, [S.CORRUGATED]: 95, [S.RUSTY]: 95, [S.PANEL]: 110, [S.SHINGLE]: 170, [S.BARK]: 520, [S.LEATHER]: 260, [S.INSUL]: 170, [S.WINDOW]: 300, [S.SHOP]: 260, [S.SMOOTH]: 420 };
const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), C = new T.Vector3(), dq = new T.Quaternion(), up = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
export class Debris {
  constructor(scene, st, max) { this.max = max; this.pool = {}; for (const k in SH) this.pool[k] = new Pool(scene, st.geo[SH[k]], SH[k] < 2 ? st.mB : st.mC, k === 'box' ? max : max >> 2, true); this.rub = new Pool(scene, st.geo[0], st.mB, 4200, true); this.rubI = 0; this.a = []; this.rest = []; this.hits = []; this.w = { x: 0, y: 0, z: 0 }; this.scan = 0; this.lands = []; }
  /** what stays behind: splintered boards and panels scattered around the slab */
  rubble(p, w, s) { const n = p.frame ? 3 : 1, u = 1 / Math.max(s, 1); for (let i = 0; i < n; i++) { const board = Math.random() < .62, a = Math.random() * TAU, d = Math.abs(Math.random() + Math.random() - 1) * 13, x = p.m[12] + Math.cos(a) * d + w.x * u * Math.random() * 9, z = p.m[14] + Math.sin(a) * d + w.z * u * Math.random() * 9; if (board) C.set(.09 + Math.random() * .1, .05, .7 + Math.random() * 2.6); else C.set(.5 + Math.random() * 1.5, .07 + Math.random() * .1, .5 + Math.random() * 1.2); const near = clamp(1 - d / 11); P.set(x, groundHeight(x, z) + .05 + Math.random() * Math.random() * .9 * near, z); dq.setFromAxisAngle(up.set(Math.random() - .5, 0, Math.random() - .5).normalize(), (Math.random() - .5) * (.25 + near)); Q.setFromAxisAngle(Y, Math.random() * TAU).premultiply(dq); const k = this.rubI = (this.rubI + 1) % 4200, lum = board && p.layer !== S.BRICK && p.layer !== S.CONCRETE; const o = { m: M.compose(P, Q, C).toArray(new Float32Array(16)), layer: lum ? S.LUMBER : p.layer === S.WINDOW || p.layer === S.SHOP ? S.INSUL : p.layer, tile: lum ? 2 : 2.4, vary: Math.random(), col: lum ? [.72, .62, .48] : p.col }; if (k >= this.rub.n) this.rub.add(o); else { this.rub.M.array.set(o.m, k * 16); this.rub.set(k, o); } } }
  fromPart(p, w, s, cam) {
    if (p.str < 900) this.rubble(p, w, s); M.fromArray(p.m); M.decompose(P, Q, C); if (cam && Math.hypot(P.x - cam.x, P.z - cam.z) > 1700) return; const n = p.shape === 'box' && Math.max(C.x, C.y, C.z) > 2.2 ? 3 : 1, ax = C.x >= C.y && C.x >= C.z ? 'x' : C.y >= C.z ? 'y' : 'z', L = C[ax];
    for (let i = 0; i < n; i++) { const c = C.clone(), o = new T.Vector3(); if (n > 1) { c[ax] = L / n * (.6 + Math.random() * .7); o[ax] = L * ((i + .5) / n - .5); const b = ax === 'x' ? (C.y > C.z ? 'y' : 'z') : ax === 'y' ? (C.x > C.z ? 'x' : 'z') : (C.x > C.y ? 'x' : 'y'); if (Math.random() < .4) c[b] *= .35 + Math.random() * .5; } o.applyQuaternion(Q).add(P); this.spawn(p.shape, o, Q, c, p, { x: w.x * .22 + (Math.random() - .5) * 8, y: Math.max(0, w.y * .3) + Math.random() * (p.frame === 2 ? 11 : 5), z: w.z * .22 + (Math.random() - .5) * 8 }); }
  }
  spawn(shape, p, q, c, look, v, k) {
    if (this.a.length + this.rest.length >= this.max) { const o = this.rest.shift() || this.a.shift(); this.pool[o.shape].hide(o.i, true); }
    const d = DENS[look.layer] || 380, A = c.x * c.y + c.y * c.z + c.x * c.z, m = Math.max(.4, c.x * c.y * c.z * d * (shape === 'cyl' && look.layer !== S.BARK && look.layer !== S.INSUL ? .08 : 1)); const o = { shape, p: p.clone(), q: q.clone(), c: c.clone(), v: { ...v }, w: { x: (Math.random() - .5) * 9, y: (Math.random() - .5) * 9, z: (Math.random() - .5) * 9 }, m, k: k ?? clamp(.6 * 1.05 * A / m * .55, .0008, .09), t: 0, still: 0, layer: look.layer, r: Math.min(c.x, c.y, c.z) * .5, R: c.length() * .5 };
    look.m = look.m || new Float32Array(16); o.i = this.pool[shape].add({ ...look, m: M.compose(o.p, o.q, o.c).toArray(new Float32Array(16)), glow: 0 }); if (o.i < 0) return null; this.a.push(o); return o;
  }
  branch(x, y, z, w) { const l = .8 + Math.random() * 2.6, t = .04 + Math.random() * .1; C.set(t, l, t); P.set(x, y, z); Q.set(Math.random() - .5, Math.random() - .5, Math.random() - .5, Math.random()).normalize(); return this.spawn('cyl', P, Q, C, { layer: S.BARK, tile: 1.5, vary: Math.random(), col: [.9, .82, .74] }, { x: w.x * .4, y: 3 + Math.random() * 6, z: w.z * .4 }); }
  /** one step of free flight, ground contact and settling; true once it has come to rest */
  integrate(o, dt, storm) {
    const w = this.w, p = o.p, v = o.v; o.t += dt; storm.windAt(p.x, p.y, p.z, w); const rx = w.x - v.x, ry = w.y - v.y, rz = w.z - v.z, s = Math.hypot(rx, ry, rz), k = Math.min(o.k * s, 6); v.x += rx * k * dt; v.y += (ry * k - 9.81) * dt; v.z += rz * k * dt; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    const ws = Math.hypot(o.w.x, o.w.y, o.w.z), sp = Math.hypot(v.x, v.y, v.z); if (ws > .01) { dq.set(o.w.x / ws, o.w.y / ws, o.w.z / ws, 0); const h = ws * dt * .5, sn = Math.sin(h); dq.set(dq.x * sn, dq.y * sn, dq.z * sn, Math.cos(h)); o.q.premultiply(dq); }
    const g = groundHeight(p.x, p.z); up.set(0, 1, 0).applyQuaternion(dq.copy(o.q).conjugate()); const ext = .5 * (Math.abs(up.x) * o.c.x + Math.abs(up.y) * o.c.y + Math.abs(up.z) * o.c.z);
    if (p.y < g + ext) { if (v.y < -5 && o.m > 8) this.lands.push({ x: p.x, y: g, z: p.z, m: o.m, v: -v.y, layer: o.layer }); p.y = g + ext; const f = Math.exp(-dt * (o.fr || 5)); v.x *= f; v.z *= f; v.y = Math.abs(v.y) > 1.5 ? Math.abs(v.y) * .28 : 0; const q = Math.exp(-dt * 7); o.w.x = o.w.x * q + v.z * .9 * dt * 8 / Math.max(1, o.R); o.w.z = o.w.z * q - v.x * .9 * dt * 8 / Math.max(1, o.R); o.w.y *= q;
      if (sp < 2.2) { const c = o.c, ax = o.flat ?? (c.x <= c.y && c.x <= c.z ? 0 : c.y <= c.z ? 1 : 2); if (o.car) { const b = Math.max(Math.abs(up.x), Math.abs(up.y), Math.abs(up.z)); up.set(Math.abs(up.x) === b ? Math.sign(up.x) : 0, Math.abs(up.y) === b ? Math.sign(up.y) : 0, Math.abs(up.z) === b ? Math.sign(up.z) : 0).applyQuaternion(o.q); } else { up.set(ax === 0 ? 1 : 0, ax === 1 ? 1 : 0, ax === 2 ? 1 : 0).applyQuaternion(o.q); if (up.y < 0) up.multiplyScalar(-1); } dq.setFromUnitVectors(up, Y); Q.identity().slerp(dq, clamp(dt * 6)); o.q.premultiply(Q); if ((o.still += dt) > .8) return true; } else o.still = 0; }
    else { const u = Math.min(4, s * .08) * dt / Math.max(1, o.R * .7); o.w.x += (Math.random() - .5) * u * 22; o.w.y += (Math.random() - .5) * u * 16; o.w.z += (Math.random() - .5) * u * 22; const l = Math.min(1, 14 / Math.max(1, o.R) / Math.max(ws, 1)); o.w.x *= l; o.w.y *= l; o.w.z *= l; } return false;
  }
  clear() { for (const o of [...this.a, ...this.rest]) this.pool[o.shape].hide(o.i, true); this.a = []; this.rest = []; for (let i = 0; i < this.rub.n; i++) this.rub.hide(i); this.rub.n = 0; this.rubI = 0; this.hits.length = this.lands.length = 0; }
  step(dt, storm, car) {
    const w = this.w, a = this.a; for (let i = a.length - 1; i >= 0; i--) {
      const o = a[i], p = o.p, v = o.v; if (this.integrate(o, dt, storm)) { a.splice(i, 1); this.rest.push(o); }
      if (car) { const dx = p.x - car.p.x, dy = p.y - car.p.y - .3, dz = p.z - car.p.z; if (dx * dx + dy * dy + dz * dz < (2.1 + o.R * .7) ** 2) { const vx = v.x - car.v.x, vy = v.y - car.v.y, vz = v.z - car.v.z, n = Math.hypot(vx, vy, vz); if (n > 3 && !(o.hit > o.t - .5)) { o.hit = o.t; this.hits.push({ x: p.x, y: p.y, z: p.z, vx, vy, vz, n, m: o.m, layer: o.layer }); v.x = car.v.x + vx * -.2 + dx * 2; v.y = Math.abs(vy) * .3 + 3; v.z = car.v.z + vz * -.2 + dz * 2; } } }
      const O = this.pool[o.shape]; M.compose(p, o.q, o.c).toArray(O.M.array, o.i * 16); O.touch(o.i);
    }
    for (let n = 0; n < 24 && this.rest.length; n++) { this.scan = (this.scan + 1) % this.rest.length; const o = this.rest[this.scan]; storm.windAt(o.p.x, o.p.y, o.p.z, w); const s = Math.hypot(w.x, w.z); if (o.k * s * s > 14 && s > 32) { this.rest.splice(this.scan, 1); o.v.x = w.x * .1; o.v.y = 2 + w.y * .2; o.v.z = w.z * .1; o.still = 0; this.a.push(o); } }
    for (const k in this.pool) this.pool[k].flush(); this.rub.flush();
  }
}
