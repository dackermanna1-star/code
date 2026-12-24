// Things that move when you or a train goes by: turnstiles, exit gate, tap readers, cans, newspaper, a rat.
import * as THREE from '../vendor/three.module.min.js';
import { screenMat, unmirror } from './world.js';
const FX = 21.336, YM = 4.42, TS = Array.from({ length: 7 }, (_, k) => 1.95 + .86 * k), M4 = THREE.Matrix4, V3 = THREE.Vector3, Qt = THREE.Quaternion, rnd = (a, b) => a + Math.random() * (b - a), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const AX = new V3(0, -Math.SQRT2, -1).normalize(), UP = new V3(0, 1, 0);

const LZ = g => (g < 7 ? 1 : -1) * (1.95 + .86 * (g % 7) - .43);
export class Props {
  constructor(scene, W, J, snd, geo) {
    this.snd = snd; this.scene = scene; this.W = W; const G = this.G = Object.fromEntries(geo.map(e => [e.n, e])); this.n = 0; this.tm = new M4(); this.tq = new Qt(); this.floorIndex(W.st);
    // turnstiles
    this.arms = []; this.lanes = []; const cv = (txt, bg, fg) => { const c = document.createElement('canvas'); c.width = 128; c.height = 288; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 128, 288); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 50px Helvetica,Arial,sans-serif'; x.fillText(txt, 64, 200); x.lineWidth = 8; x.strokeStyle = fg; for (const r of [16, 30, 44]) { x.beginPath(); x.arc(64, 118, r, -2.3, -.84); x.stroke(); } const t = new THREE.CanvasTexture(c); return t; };
    const idle = screenMat(W.U, cv('TAP', '#0a1c3d', '#cfe0ff'), .9), ok = screenMat(W.U, cv('GO', '#0c5a2a', '#e8ffe9'), 1.5), pg = new THREE.PlaneGeometry(.085, .19);
    for (const sz of [1, -1]) TS.forEach((t, k) => {
      const m = this.mesh('arm'), z = sz * (t - .21), L = { m, z: sz * (t - .43), sz, a: 0, p: 0, d: 0, pos: new V3(FX + .01, YM + .81, z), on: 0 }; this.light(m, FX, YM, z, true); const s = new THREE.Mesh(pg, idle); s.matrixAutoUpdate = false; s.matrix.makeBasis(new V3(0, 0, -1), new V3(-1, 0, 0), UP).setPosition(FX + .39, YM + 1.1822, sz * (t + .07)); s.matrixWorldNeedsUpdate = true; scene.add(s); L.scr = s; this.lanes.push(L); this.arm(L);
    }); this.idle = idle; this.ok = ok;
    // exit gate
    this.leaf = [1, -1].map(sz => { const p = this.mesh('post'); this.set(p, new V3(FX, YM, sz * 1.2), new Qt(), 1); this.light(p, FX, YM, 1.2 * sz, true); const m = this.mesh('leaf'); if (sz < 0) m.geometry = unmirror(this.G.leaf); this.light(m, FX, YM, .5, true); return { m, sz, a: 0, d: 0, v: 0 }; }); this.gate(0);
    // loose things
    this.cans = [['can1', -3.4, 7.9], ['can2', 27.3, 5.6], ['cup', -15.9, 9.3], ['can1', 9.6, 9.4], ['cup', -44.2, 6.1], ['can2', -8.1, -5.4], ['can1', 40.4, -8.3], ['can2', -31, 3.9, 4.42], ['can1', -1.2, 24.5, -9.1], ['cup', 1.1, -37.2, -9.1]].map(([n, x, z, y = 0]) => ({ m: this.mesh(n), r: n === 'cup' ? .038 : .033, cup: n === 'cup', p: new V3(x, y, z), v: new V3(), th: rnd(0, 6.28), ph: rnd(0, 6), wy: 0, y, fell: 0, dirty: 1, k: n })); for (const c of this.cans) this.can(c, 0);
    this.sheets = Array.from({ length: 9 }, (_, i) => ({ m: this.mesh(`sheet${i % 2}`), p: new V3(rnd(-62, 62), .008, [4.4, 9.9, 4.9, 9.4, -4.3, -9.9, -9.5, 4.2, 10.1][i]), v: new V3(), q: new Qt().setFromAxisAngle(UP, rnd(0, 6.28)), w: new V3(), air: 0, ph: i * 1.7, dirty: 1 })); this.sheets[0].p.set(-1.4, .008, 4.5); this.sheets[1].p.set(3.2, .008, 9.7); this.sheets[6].p.set(-6, .008, -9.6);
    this.rat = { m: this.mesh('rat'), x: 6, z: 11.2, tx: -4, tz: 11.2, w: 2, on: true, yaw: 0, ph: 0, dirty: 1 };
  }
  mesh(n) { const e = this.G[n], u = { uQ: { value: new THREE.Vector4(...e.c, e.s) }, uUv: { value: new V3(1 / e.u, 0, 0) }, uLmc: { value: new V3() } }, m = new THREE.Mesh(e.geo, this.W.mk('dyn', n + this.n++, u)); m.userData.e = e; m.matrixAutoUpdate = false; m.layers.set(0); this.scene.add(m); return m; }
  set(m, p, q, mz = 1, sx = 1) { const e = m.userData.e; m.matrix.compose(p, q, new V3(1, 1, sx)); if (mz < 0) m.matrix.premultiply(this.tm.makeScale(1, 1, -1)); m.matrix.multiply(this.tm.makeTranslation(...e.c)).multiply(this.tm.makeScale(e.s, e.s, e.s)); m.matrixWorldNeedsUpdate = true; }
  // ---- lightmap lookup so loose objects pick up the baked light where they lie
  floorIndex(st) {
    this.tri = new Map(); for (const e of st) { const n = e.n; if (!/^[SMF]:/.test(n)) continue; const P = e.geo.attributes.position.array, N = e.geo.attributes.aN.array, L = e.geo.attributes.aLm.array, M = e.geo.attributes.aM.array, I = e.geo.index.array;
      for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2], ly = M[a * 4]; if (N[a * 4 + 1] < 120 || !(ly === 0 || ly === 8 || ly === 5 || ly === 2)) continue; const t = [a, b, c].map(v => [P[v * 4] * e.s + e.c[0], P[v * 4 + 1] * e.s + e.c[1], P[v * 4 + 2] * e.s + e.c[2], L[v * 2] / 65535, L[v * 2 + 1] / 65535]); t.pg = M[a * 4 + 1]; const F = n[0] === 'F', k = F ? 2 : 0, lo = Math.floor(Math.min(t[0][k], t[1][k], t[2][k]) / 4), hi = Math.floor(Math.max(t[0][k], t[1][k], t[2][k]) / 4); for (let q = lo; q <= hi; q++) { const key = (F ? 'F' : 'S') + q; if (!this.tri.has(key)) this.tri.set(key, []); this.tri.get(key).push(t); } } }
  }
  lm(x, y, z) { const F = y < -7; z = Math.abs(z); if (F) x = Math.abs(x); let b = null, bd = .8; for (const t of this.tri.get((F ? 'F' : 'S') + Math.floor((F ? z : x) / 4)) || []) { const [A, B, C] = t, dy = Math.abs(A[1] - y); if (dy > bd) continue; const d = (B[2] - C[2]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[2] - C[2]); if (Math.abs(d) < 1e-9) continue; const u = ((B[2] - C[2]) * (x - C[0]) + (C[0] - B[0]) * (z - C[2])) / d, v = ((C[2] - A[2]) * (x - C[0]) + (A[0] - C[0]) * (z - C[2])) / d, w = 1 - u - v; if (u < -.01 || v < -.01 || w < -.01) continue; b = [u * A[3] + v * B[3] + w * C[3], u * A[4] + v * B[4] + w * C[4], t.pg]; bd = dy; } return b; }
  light(m, x, y, z, any) { let l = this.lm(x, y, z); if (!l && any) for (const o of [.4, -.4, .9, -.9, 1.4]) if ((l = this.lm(x + o, y, z))) break; if (l) m.material.uniforms.uLmc.value.set(...l); }
  arm(L) { this.set(L.m, L.sz > 0 ? L.pos : L.pos.clone().setZ(-L.pos.z), this.tq.setFromAxisAngle(AX, L.a), L.sz); }
  pass(g, dir, who) { const z = LZ(g), L = this.lanes.reduce((a, b) => Math.abs(b.z - z) < Math.abs(a.z - z) ? b : a); L.who = who; }
  gate() { for (const l of this.leaf) this.set(l.m, new V3(FX, YM, l.sz > 0 ? 0 : 0).setZ(1.17), this.tq.setFromAxisAngle(UP, Math.PI - l.a), l.sz, 1.24); }
  lite() { }
  update(dt, T, pl, trains, cam) {
    const p = pl.p, up = p.y > 4 && p.y < 5;
    // turnstiles
    for (const L of this.lanes) {
      const me = up && Math.abs(p.z - L.z) < .5, q = L.who && !L.who.dead ? L.who.p : me ? p : null; if (L.who && (L.who.dead || L.who.p.y < 4 || Math.abs(L.who.p.x - FX) > 2.4)) L.who = null; const dx = q ? q.x - FX : 9, dz = q ? Math.abs(q.z - L.z) : 9, near = dz < .34 && Math.abs(dx) < .62, zz = q ? q.z : 0; const want = dz < .5 && dx > 0 && dx < 1.15 && !L.d ? 1 : 0; if (want !== L.on && !(L.on && near)) { L.on = want; L.scr.material = want ? this.ok : this.idle; if (want) this.snd.at('tap', L.pos.x, L.pos.y, zz, .5); }
      if (near && !L.d && Math.abs(dx) > .3) { L.d = dx > 0 ? -1 : 1; L.p = 0; }
      if (L.d) { const k = near ? Math.min(1, Math.max(L.p, (dx * L.d + .40) / .62)) : L.p > .45 ? 1 : 0; const v = near ? k : damp(L.p, k, 9, dt); if (L.p < .3 && v >= .3) this.snd.at('turn', L.pos.x, L.pos.y, zz, .9); L.p = v; if (!near) { if (k === 1 && v > .985) { L.base = (L.base || 0) + L.d; L.p = 0; L.d = 0; } else if (k === 0 && v < .02) { L.p = 0; L.d = 0; } } L.a = ((L.base || 0) + L.p * L.d) * Math.PI * 2 / 3; this.arm(L); }
    }
    // exit gate leaves give way and swing back
    { const dx = p.x - FX, inz = up && Math.abs(p.z) < 1.12; let mv = false; for (const l of this.leaf) { const c = inz && p.z * l.sz > -.28 && Math.abs(dx) < 1.05; if (c && !l.d) { l.d = dx > 0 ? 1 : -1; if (Math.abs(dx) < .9) this.snd.at('gate', FX, YM + 1, p.z, .5); } const tg = c ? l.d * 1.5 * Math.min(1, Math.max(0, (1.08 - Math.abs(dx)) / .72)) : 0, o = l.a; if (c && Math.abs(tg) > Math.abs(l.a)) l.a = damp(l.a, tg, 16, dt); else l.a = damp(l.a, tg, 1.6, dt); if (!c && Math.abs(l.a) < .012 && l.d) { l.a = 0; l.d = 0; this.snd.at('clang', FX, YM + 1, l.sz * .5, .5); } mv ||= o !== l.a; } if (mv) this.gate(); }
    // cans and cups
    for (const c of this.cans) { const dx = c.p.x - p.x, dz = c.p.z - p.z, d = Math.hypot(dx, dz); if (Math.abs(c.y - p.y) < .5 && d < .30 && pl.speed > .35 && !c.fell) { const k = (pl.speed * 1.15 + .5) * rnd(.8, 1.25), a = Math.atan2(dz, dx) + rnd(-.5, .5); c.v.set(Math.cos(a) * k, 0, Math.sin(a) * k); c.wy = rnd(-7, 7); this.snd.at(c.cup ? 'cup' : 'can', c.p.x, c.y, c.p.z, .7); } const s = Math.hypot(c.v.x, c.v.z); if (s > .02 || c.fell === 1) this.can(c, dt); }
    // wind of a moving train picks up paper
    for (const s of this.sheets) {
      let wx = 0; for (const t of trains) if (t.T.zone === 'S' && t.state !== 'gone' && t.v > 2 && t.T.off * s.p.z > 0) { const e = t.axis * t.T.dir, u = s.p.x * t.T.dir - t.s; if (u < 96 && u > -92) { const g = Math.exp(-Math.pow((Math.abs(t.T.off) - Math.abs(s.p.z)) / 3.2, 2)); wx += t.T.dir * t.v * .32 * g; } } const w = Math.abs(wx);
      if (w > 1.3 || s.air) { s.ph += dt; const g = Math.max(0, Math.sin(s.ph * 1.9) + Math.sin(s.ph * 4.7) * .6), sd = Math.sign(s.p.z); if (w > 1.3 && s.p.y < .03 && g > .9 && Math.random() < dt * 2.2 * w) { s.v.y = rnd(.5, 1.0) * Math.min(1.5, w * .55); s.air = 1; s.w.set(rnd(-3, 3), rnd(-2, 2), rnd(-3, 3)); this.snd.at('paper', s.p.x, 0, s.p.z, .35); }
        const k = s.air ? 2.2 : .5; s.v.x = damp(s.v.x, wx * (s.air ? 1 : .12 * g), k, dt); s.v.z = damp(s.v.z, sd * Math.sin(s.ph * 1.3) * .4 * w * (s.air ? 1 : 0), k, dt); if (s.air) s.v.y = Math.max(s.v.y - 2.1 * dt, -.55); s.p.addScaledVector(s.v, dt); const az = Math.abs(s.p.z); if (az < 3.6 || az > 10.4) { s.p.z = sd * Math.min(10.4, Math.max(3.6, az)); s.v.z *= -.4; } if (Math.abs(s.p.x) > 79) s.p.x *= .98;
        if (s.p.y < .008) { s.p.y = .008; s.v.y = 0; s.air = 0; const y = Math.atan2(2 * (s.q.w * s.q.y + s.q.x * s.q.z), 1 - 2 * (s.q.y * s.q.y + s.q.x * s.q.x)); s.rest = new Qt().setFromAxisAngle(UP, y); } if (s.air) { const a = s.w.length() * dt; s.q.premultiply(new Qt().setFromAxisAngle(s.w.clone().normalize(), a)); s.p.y = Math.max(s.p.y, .06); } s.dirty = 1; }
      if (!s.air && s.rest) { s.q.slerp(s.rest, 1 - Math.exp(-7 * dt)); s.p.y = Math.max(.008, s.p.y); s.dirty = 1; if (s.q.angleTo(s.rest) < .01 && w < 1.3) s.rest = null; } if (s.dirty) { this.set(s.m, s.p, s.q); this.light(s.m, s.p.x, 0, s.p.z); s.dirty = 0; }
    }
    // the rat keeps to the roadbed beside the local track and knows about trains
    { const r = this.rat, tr = trains.find(t => t.T.id === 'u1'), dg = tr.state === 'in' || tr.state === 'dwell' || tr.state === 'out' && tr.s < 120; if (dg && r.on) { r.tx = r.x + 1.5; r.tz = 10.72; r.w = 0; if (Math.abs(r.z - 10.72) < .05) r.on = false; } if (!dg && !r.on && Math.random() < dt * .08) { r.on = true; r.x = p.x + rnd(4, 11) * (Math.random() < .5 ? -1 : 1); r.z = 10.72; r.tz = 11.2; r.tx = r.x + rnd(-3, 3); } r.m.visible = r.on && p.y < 3 && p.y > -1;
      if (r.on) { const dx = r.tx - r.x, dz = r.tz - r.z, d = Math.hypot(dx, dz); if (d < .06) { r.w -= dt; if (r.w < 0) { r.w = rnd(.4, 4.5); r.tx = Math.max(-70, Math.min(70, r.x + rnd(-5, 5))); r.tz = rnd(10.95, 11.35); if (Math.random() < .3) this.snd.at('squeak', r.x, -1.2, r.z, .25); } } else { const s = Math.min(d, (dg ? 3 : 1.35) * dt); r.x += dx / d * s; r.z += dz / d * s; const y = Math.atan2(-dz, dx); r.yaw += Math.atan2(Math.sin(y - r.yaw), Math.cos(y - r.yaw)) * Math.min(1, dt * 14); r.ph += s * 40; } const e = new THREE.Euler(0, r.yaw, d > .06 ? Math.sin(r.ph) * .05 : Math.sin(T * 9) * .012); this.set(r.m, new V3(r.x, -1.285 + (d > .06 ? Math.abs(Math.sin(r.ph)) * .008 : 0), r.z), new Qt().setFromEuler(e)); if ((r.lt = (r.lt || 0) - dt) < 0) { r.lt = .3; this.light(r.m, r.x, -1.285, r.z, true); } } }
  }
  can(c, dt) {
    const s = Math.hypot(c.v.x, c.v.z), ax = new V3(Math.cos(c.th), 0, Math.sin(c.th)); if (dt > 0) {
      const f = Math.max(0, 1 - dt * (1.0 + .25 / Math.max(s, .05))); const al = c.v.dot(ax); c.v.addScaledVector(ax, -al * Math.min(1, dt * 5)); c.v.x *= f; c.v.z *= f; c.th += c.wy * dt; c.wy *= Math.exp(-dt * 2.4); const pr = c.v.x * -ax.z + c.v.z * ax.x; c.ph += pr / c.r * dt; const q = { x: c.p.x + c.v.x * dt, y: c.y, z: c.p.z + c.v.z * dt }, o = { x: q.x, z: q.z }; if (!c.fell) { this.W.nav.push(q, c.r + .01); if (Math.hypot(q.x - o.x, q.z - o.z) > 1e-4) { const nx = q.x - o.x, nz = q.z - o.z, l = Math.hypot(nx, nz), d = (c.v.x * nx + c.v.z * nz) / l; if (d < 0) { c.v.x -= 1.4 * d * nx / l; c.v.z -= 1.4 * d * nz / l; if (d < -.3) this.snd.at(c.cup ? 'cup' : 'can', c.p.x, c.y, c.p.z, .4); } } }
      c.p.x = q.x; c.p.z = q.z; const a = Math.abs(c.p.z); if (!c.fell && c.y === 0 && (a < 3.38 || a > 10.62)) { c.fell = 1; c.vy = 0; } if (c.fell === 1) { c.vy -= 9.8 * dt; c.y += c.vy * dt; if (c.y < -1.28) { c.y = -1.28; c.fell = 2; c.v.multiplyScalar(.2); this.snd.at('can', c.p.x, -1.2, c.p.z, .8); } } }
    const q = new Qt().setFromUnitVectors(UP, ax).premultiply(new Qt().setFromAxisAngle(ax, c.ph)); this.set(c.m, new V3(c.p.x, c.y + c.r + .001, c.p.z), q); this.light(c.m, c.p.x, c.fell ? -1.285 : c.y, c.p.z);
  }
}
