// World base class: static geometry, colliders, crowds, interactables, pip.
import { T, V3, M4, Q4, INK, INK2, GLASS, GLOW, makeSky, makeParticles, resolveEnv, hex } from './gl.js';
import { Kit, proto, rng, terrain, clamp, sign, panel } from './kit.js';
import { Colliders } from './physics.js';
const _m = new M4(), _q = new Q4(), _p = new V3(), _s = new V3(), Y = new V3(0, 1, 0);

export class Dim {
  constructor(def, game) {
    this.def = def; this.game = game; this.scene = new T.Scene(); this.scene.matrixWorldAutoUpdate = true; this.col = new Colliders(); this.k = new Kit({ chunk: def.chunk ?? 56, col: this.col }); this.g = new Kit({}); this.gw = new Kit({}); for (const e of [this.g, this.gw]) { e.m = this.k.m; e.stack = this.k.stack; } /* glass and glow follow the object being built */ this.r = rng(def.id * 7 + 13);
    this.v = resolveEnv(def.env); this.crowds = []; this.acts = []; this.ups = []; this.ground = null; this.up = null; this.t = 0; this.ready = false; this.state = {}; this.spawnM = new M4(); this.ts = 1; this.trees = 0;
    this.scene.add(makeSky(def.env)); for (const p of [].concat(def.env.parts || [])) this.scene.add(makeParticles(p));
  }
  *make() { const it = this.def.build(this); if (it && it.next) { let r; while (!(r = it.next()).done) yield; } yield; this.finish(); }
  makeNow() { for (const _ of this.make()); return this; }
  finish() {
    for (const m of this.k.build()) this.scene.add(m); for (const m of this.g.build(GLASS)) { m.renderOrder = 5; this.scene.add(m); } for (const m of this.gw.build(GLOW)) { m.renderOrder = 6; this.scene.add(m); }
    const s = this.def.spawn; if (this.spawnMat) this.spawnM.copy(this.spawnMat); else { let y = s[1]; if (y === null || y === undefined) y = this.ground ? this.ground(s[0], s[2]) : 0; this.spawnM.makeRotationY(s[3] || 0).setPosition(s[0], y + 1.42, s[2]); }
    if (this.def.pip && !this.pipAt) { const p = this.def.pip; this.pipAt = new V3(p[0], (this.ground && p[3] !== 'abs' ? this.ground(p[0], p[2]) : 0) + p[1], p[2]); }
    if (this.pipAt) this.addPip(); this.ready = true;
  }
  addPip() { const m = this.pip = new T.Mesh(pipGeo(), INK); m.position.copy(this.pipAt); const h = this.pipHalo = new T.Mesh(haloGeo(), GLOW); h.renderOrder = 8; m.add(h); this.scene.add(m); if (this.def.id && this.game.save.pips.has(this.def.id)) m.visible = false; }
  terrain(o) { const t = terrain(o); this.scene.add(t.mesh); if (!o.deco) this.ground = t.f; return t; }
  h(x, z) { return this.ground ? this.ground(x, z) : 0; }
  add(o) { this.scene.add(o); return o; }
  // moving prop: returns a Mesh you can transform
  prop(fn, x = 0, y = 0, z = 0, ry = 0, mat = INK) { const m = new T.Mesh(proto(fn), mat); m.position.set(x, y, z); m.rotation.y = ry; this.scene.add(m); return m; }
  sign(text, w, h, x, y, z, ry = 0, o = {}) { const s = sign(text, w, h, o); s.position.set(x, y, z); s.rotation.set(o.rx || 0, ry, o.rz || 0, 'YXZ'); this.scene.add(s); return s; }
  panel(w, h, draw, x, y, z, ry = 0, o = {}) { const s = panel(w, h, draw, o); s.position.set(x, y, z); s.rotation.set(o.rx || 0, ry, o.rz || 0, 'YXZ'); this.scene.add(s); return s; }
  // many copies of a prototype. list: [x,y,z,ry,scale,(tint)] ; y null = on ground
  inst(fn, list, o = {}) {
    if (!list.length) return null; const g0 = fn.isBufferGeometry ? fn : proto(fn);
    if (!o.one && list.length > 14) { // split into culled chunks that share one prototype
      const cells = new Map(), cs = o.cell || 34; for (const l of list) { const c = Math.floor(l[0] / cs) + ',' + Math.floor(l[2] / cs); let a = cells.get(c); if (!a) cells.set(c, (a = [])); a.push(l); } if (cells.size > 1) { for (const l of cells.values()) this.inst(g0, l, { ...o, one: 1 }); return null; } }
    const g = new T.BufferGeometry(); for (const n in g0.attributes) g.setAttribute(n, g0.attributes[n]); g.setIndex(g0.index); const m = new T.InstancedMesh(g, o.mat || INK, list.length); const ai = new Float32Array(list.length * 4), at = new Float32Array(list.length * 3).fill(1);
    list.forEach((l, i) => { const y = l[1] ?? this.h(l[0], l[2]); const s = l[4] ?? 1; _m.compose(_p.set(l[0], y - (o.sink || 0) * (Array.isArray(s) ? s[1] : s), l[2]), l[6] || _q.setFromAxisAngle(Y, l[3] || 0), Array.isArray(s) ? _s.set(...s) : _s.set(s, s, s)); m.setMatrixAt(i, _m); ai[i * 4] = (i * 1.7) % 6.28; ai[i * 4 + 1] = 1; if (l[5] !== undefined) { const c = hex(l[5]); at.set(c, i * 3); } if (o.solid) { const k = Array.isArray(s) ? Math.max(s[0], s[2]) : s; _m.makeTranslation(l[0], y + (o.solid[1] * k) / 2, l[2]); this.col.add(1, [o.solid[0] * k, (o.solid[1] * k) / 2, 0], _m, o); } });
    g.setAttribute('aInst', new T.InstancedBufferAttribute(ai, 4)); g.setAttribute('aTint', new T.InstancedBufferAttribute(at, 3)); m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); m.boundingSphere.radius += 4; m.frustumCulled = true; if (o.noShadow) m.userData.noShadow = 1; this.scene.add(m); return m;
  }
  scatter(n, o) { const out = []; let guard = n * 12; while (out.length < n && guard--) { let x, z; if (o.ring) { const a = this.r() * 6.283, d = Math.sqrt(this.r.r(o.ring[0] ** 2, o.ring[1] ** 2)); x = (o.x || 0) + Math.cos(a) * d; z = (o.z || 0) + Math.sin(a) * d; } else { x = (o.x || 0) + this.r.r(-o.w / 2, o.w / 2); z = (o.z || 0) + this.r.r(-o.d / 2, o.d / 2); } if (o.ok && !o.ok(x, z)) continue; if (o.avoid && o.avoid.some((a) => Math.hypot(x - a[0], z - a[1]) < a[2])) continue; if (o.gap && out.some((q) => Math.hypot(q[0] - x, q[2] - z) < o.gap)) continue; if (o.clear && !this.col.free(x, this.h(x, z) + 1, z, o.clear)) continue; const s = o.s ? this.r.r(o.s[0], o.s[1]) : 1; out.push([x, o.y ?? null, z, this.r() * 6.283, s, o.tints ? this.r.pick(o.tints) : undefined]); } return out; }
  crowd(o) { const c = new Crowd(this, o); this.crowds.push(c); return c; }
  act(o) { const a = { r: 2.6, y: 1, ...o, p: o.p instanceof V3 ? o.p : new V3(...o.p) }; this.acts.push(a); return a; }
  on(fn) { this.ups.push(fn); return fn; }
  light(i, k) { const l = this.v.lights[i]; l.c.copy(l.h).multiplyScalar(k); }
  update(dt, player, here) { dt *= this.ts; this.t += dt; for (const f of this.ups) f(dt, this.t, player, here); for (const c of this.crowds) c.update(dt, player, here); if (this.pip && this.pip.visible) { this.pip.rotation.y += dt * 1.6; const u = this.up ? this.up(this.pipAt, new V3()) : Y; this.pip.position.copy(this.pipAt).addScaledVector(u, Math.sin(this.t * 2) * 0.08); this.pipHalo.scale.setScalar(1 + 0.15 * Math.sin(this.t * 4)); } }
  dispose() { this.scene.traverse((o) => { if (o.geometry && o.geometry !== pipG && o.geometry !== haloG) o.geometry.dispose(); if (o.userData.tex) { o.userData.tex.dispose(); o.material.dispose(); } if (o.renderOrder === -10 || o.isPoints) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
}
let pipG, haloG;
export const pipGeo = () => pipG || (pipG = proto((k) => { k.lathe(0, -0.26, 0, [[0.001, 0], [0.13, 0.1], [0.16, 0.22], [0.09, 0.4], [0.001, 0.56]], [0xffb02e, 0xfff0b0], { em: 0.9, gl: 1, sg: 14 }); for (let i = 0; i < 5; i++) k.push(0, 0, 0, (i * Math.PI * 2) / 5).tube([[0.13, -0.16, 0], [0.17, 0, 0], [0.09, 0.2, 0]], 0.012, 0xff6a1f, { em: 0.8 }).pop(); }));
const haloGeo = () => haloG || (haloG = proto((k) => { k.sph(0, 0, 0, 0.42, 0xff9a2e, { em: 0.45, pat: 1 }); k.tor(0, 0, 0, 0.4, 0.014, 0xffd070, { em: 0.9, rx: 1.35 }); k.tor(0, 0, 0, 0.5, 0.01, 0xff7a4a, { em: 0.8, rx: 1.9, ry: 0.4 }); }));

/* Crowd: one instanced species. o = { n, make(kit), mode, speed, region:[x,z,r], at:[[x,y,z,yaw]], lines, name, voice, tints, scale, y, stride, solid }
   modes: wander, idle, path (pts loop), orbit, hop, fly, custom(agent, dt, t, player) */
export class Crowd {
  constructor(dim, o) {
    this.d = dim; this.o = o; const r = dim.r, at = o.at, n = this.n = at ? at.length : o.n; const g = proto(o.make); this.m = new T.InstancedMesh(g, o.mat || INK, n); this.m.frustumCulled = false; this.ai = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.ai.setUsage(T.DynamicDrawUsage); this.m.instanceMatrix.setUsage(T.DynamicDrawUsage); const ti = new Float32Array(n * 3).fill(1); g.setAttribute('aInst', this.ai); this.a = [];
    const reg = o.region || [0, 0, 20]; this.speed = o.speed ?? 1.2; this.stride = o.stride ?? 5;
    for (let i = 0; i < n; i++) { let x, y, z, yaw = r() * 6.283; if (at) { [x, y, z] = at[i]; if (at[i][3] !== undefined) yaw = at[i][3]; } else if (o.pts) { x = z = 0; } else { let q = 20; do { const a = r() * 6.283, d = Math.sqrt(r()) * reg[2]; x = reg[0] + Math.cos(a) * d; z = reg[1] + Math.sin(a) * d; } while (q-- && !this.clear(x, z)); }
      const s = Array.isArray(o.scale) ? r.r(...o.scale) : o.scale || 1; if (o.tints) ti.set(hex(r.pick(o.tints)), i * 3); const a = { i, x, y: y ?? (o.y ?? dim.h(x, z)), z, yaw, yt: yaw, ph: r() * 6.283, act: 0, s, w: r.r(0.5, 4), tx: x, tz: z, go: false, u: o.pts ? (i + r() * 0.5) / n : r(), sp: this.speed * r.r(0.8, 1.2), li: Math.floor(r() * 8), talk: 0, k: r(), fixed: at ? at[i][1] !== undefined && at[i][1] !== null : false, q: null, vy: 0 }; if (at && (at[i][1] === null || at[i][1] === undefined)) a.y = dim.h(x, z); this.a.push(a); if (o.lines) { a.actr = dim.act({ p: new V3(x, a.y, z), y: (o.ty ?? 1.2) * s, r: o.tr || 3, label: o.verb || 'Talk to ' + (o.name || 'them'), agent: a, crowd: this, fn: () => this.say(a) }); } }
    g.setAttribute('aTint', new T.InstancedBufferAttribute(ti, 3)); this.tint = g.attributes.aTint; if (o.shadow === false) this.m.userData.noShadow = 1; dim.scene.add(this.m); if (o.solid) for (const a of this.a) { const mm = new M4().makeTranslation(a.x, a.y + o.solid[1] / 2, a.z); a.c = dim.col.add(1, [o.solid[0] * a.s, (o.solid[1] * a.s) / 2, 0], mm, { dyn: 1 }); }
    this.write(0);
  }
  clear(x, z) { const sp = this.d.def.spawn; if (this.o.at === undefined && sp && Math.hypot(x - sp[0], z - sp[2]) < 5) return false; if (this.o.ok && !this.o.ok(x, z)) return false; if (this.o.free === false) return true; return this.d.col.free(x, (this.o.y ?? this.d.h(x, z)) + 0.9, z, this.o.rad || 0.6); }
  say(a) { a.talk = 4; const l = this.o.lines; const t = typeof l === 'function' ? l(a, this.d) : l[a.li++ % l.length]; const nm = Array.isArray(this.o.names) ? this.o.names[a.i % this.o.names.length] : this.o.name; this.d.game.say(nm, t, this.o.voice || 1, this.o.vox); if (this.o.onTalk) this.o.onTalk(a, this.d); }
  update(dt, pl, here) {
    const o = this.o, d = this.d, reg = o.region || [0, 0, 20], r = d.r; const px = pl.x, pz = pl.z;
    for (const a of this.a) {
      const dx = px - a.x, dz = pz - a.z, pd = Math.hypot(dx, dz); a.talk = Math.max(0, a.talk - dt);
      if (o.mode === 'custom') o.tick(a, dt, d.t, pl, this);
      else if (a.talk > 0) { a.act = Math.max(0, a.act - dt * 5); a.yt = Math.atan2(dx, dz); }
      else if (o.mode === 'path') { const L = o.len || (o.len = plen(o.pts)); a.u = (a.u + (a.sp * dt) / L) % 1; const [x, z, yw] = palong(o.pts, a.u, L); const lx = o.lane ? (a.k - 0.5) * o.lane : 0; a.x = x + Math.cos(yw) * lx; a.z = z - Math.sin(yw) * lx; a.yt = yw; a.act = 1; if (!o.fly) a.y = o.y ?? d.h(a.x, a.z); }
      else if (o.mode === 'orbit') { a.u += (a.sp * dt) / (reg[2] * (0.5 + a.k)); const R = reg[2] * (0.5 + a.k * 0.6), t = a.u * 6.283; a.x = reg[0] + Math.cos(t) * R; a.z = reg[1] + Math.sin(t) * R; a.y = (o.y ?? 6) + Math.sin(d.t * 0.7 + a.ph) * (o.vary ?? 1.5) + a.k * (o.vary ?? 1.5); a.yt = -t + (o.rev ? Math.PI : 0); a.yaw = a.yt; a.act = 1; }
      else if (o.mode === 'wander' || o.mode === 'hop') {
        if (a.go) { const X = a.tx - a.x, Z = a.tz - a.z, l = Math.hypot(X, Z); if (l < 0.3 || (o.shy && pd < o.shy && a.w <= 0)) { a.go = false; a.w = r.r(...(o.rest || [1, 5])); } else { a.yt = Math.atan2(X, Z); const sp = a.sp * dt * (o.mode === 'hop' ? Math.max(0, Math.sin(a.ph)) * 1.6 : 1); a.x += (X / l) * Math.min(sp, l); a.z += (Z / l) * Math.min(sp, l); a.act = Math.min(1, a.act + dt * 5); if (!a.fixed || o.free) a.y = o.y ?? d.h(a.x, a.z); if (pd < 0.9 * a.s && here) { a.go = false; a.w = 1; } } }
        else { a.act = Math.max(o.mode === 'hop' ? 0 : 0, a.act - dt * 5); a.w -= dt; if (o.curious && pd < 7) a.yt = Math.atan2(dx, dz); if (a.w <= 0) { for (let t = 0; t < 5; t++) { const an = r() * 6.283, q = Math.sqrt(r()) * reg[2]; let x = reg[0] + Math.cos(an) * q, z = reg[1] + Math.sin(an) * q; const ln = Math.hypot(x - a.x, z - a.z), mx = o.range || 14; if (ln > mx) { x = a.x + ((x - a.x) / ln) * mx; z = a.z + ((z - a.z) / ln) * mx; } let ok = true; const st = Math.ceil(Math.min(ln, mx)); for (let s = 1; s <= st && ok; s++) ok = this.clear(a.x + ((x - a.x) * s) / st, a.z + ((z - a.z) * s) / st); if (ok) { a.tx = x; a.tz = z; a.go = true; break; } } if (!a.go) a.w = 1.5; } }
      } else { if (o.look !== false && pd < (o.see || 8)) a.yt = Math.atan2(dx, dz); a.act = o.busy || 0; }
      let q = a.yt - a.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); a.yaw += q * Math.min(1, dt * (o.turn || 6)); a.ph += dt * this.stride * (o.mode === 'idle' ? 1 : 0.35 + a.act * 0.65) * (a.sp / (this.speed || 1)); if (a.actr) a.actr.p.set(a.x, a.y, a.z); if (a.c) d.col.move(a.c, _m.makeTranslation(a.x, a.y + (o.solid[1] * a.s) / 2, a.z));
    }
    this.write(d.t);
  }
  write(t) { const o = this.o, ar = this.ai.array; for (const a of this.a) { const hop = o.mode === 'hop' ? Math.abs(Math.sin(a.ph)) * (o.hop || 0.5) * a.act : 0; if (a.q) _q.copy(a.q); else _q.setFromAxisAngle(Y, a.yaw); const sq = a.talk > 0 ? 1 + Math.sin(t * 14) * 0.035 : 1; _m.compose(_p.set(a.x, a.y + hop, a.z), _q, _s.set(a.s / sq, a.s * sq, a.s / sq)); this.m.setMatrixAt(a.i, _m); ar[a.i * 4] = a.ph; ar[a.i * 4 + 1] = a.act; ar[a.i * 4 + 3] = a.em || 0; } this.m.instanceMatrix.needsUpdate = true; this.ai.needsUpdate = true; }
}
const plen = (p) => { let l = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; l += Math.hypot(b[0] - a[0], b[1] - a[1]); } return l; };
const palong = (p, u, L) => { let d = u * L; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= l) { const t = d / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])]; } d -= l; } return [p[0][0], p[0][1], 0]; };

// Shared limb helpers for walking creatures (front is +Z)
export const legs = (k, o) => { const { gap = 0.14, y = 0.5, r = 0.07, c = 0x333344, foot = 0x221a33, amp = 0.6, z = 0, ph = 0 } = o; for (const s of [-1, 1]) { const an = [5, amp, y, z, (s > 0 ? Math.PI : 0) + ph]; k.cyl(s * gap, 0.05, z, r * 0.9, r, y - 0.05, c, { an }); k.sph(s * gap, 0.06, z + r * 0.9, r * 1.5, foot, { sy: 0.62, sz: 1.6, an, gl: 0.3 }); } };
export const arms = (k, o) => { const { gap = 0.4, y = 1, r = 0.05, len = 0.5, c = 0x333344, hand = 0xffe0c0, amp = 0.5, out = 0.22, z = 0 } = o; for (const s of [-1, 1]) { const an = [5, amp, y, z, s > 0 ? 0 : Math.PI]; k.tube([[s * gap, y, z], [s * (gap + out * 0.7), y - len * 0.45, z], [s * (gap + out), y - len, z + 0.05]], r, c, { an, rs: 6, sg: 6 }); k.sph(s * (gap + out), y - len - r * 0.6, z + 0.05, r * 1.7, hand, { an }); } };
export { proto, sign, panel, clamp };
