// Simulation core. Pure logic, no DOM or GL, so a bot can play the whole thing headlessly.
import * as pl from '../vendor/planck.mjs';
import { Player, G, MASS } from './player.js';
import { Hero, Npc } from './anim.js'; import { Dog } from './beast.js';
import { Kit, prop, MAT, lamp } from './kit.js';
import { v3, quat, mat4, clamp, lerp, sat, smooth, damp, noise1, wrapPi, TAU, RAD } from './math.js';
export const V = (x, y) => new pl.Vec2(x, y); const H = 1 / 120;
const CAM = { d: 9, h: .9, ty: 1.15, yaw: 0, fov: 30, roll: 0, lead: 1.1, dof: .55, tz: 0, sm: 3.2 };
const ENV = { fogA: [.012, .016, .018], fogB: [.016, .022, .026], fogP: [9, .045, .10, 0], ambLo: [.010, .012, .012], ambHi: [.018, .024, .028], exposure: 1.15, haze: 1, rain: 0, wet: 0, wind: 0, storm: 0, fill: .12, lift: [.004, .008, .011, 0], gain: [1, 1, .97, .80], vig: .55, contrast: .30, grain: .020, rev: .3, lp: 1, hero: .16, motes: 1 };
const mixO = (a, b, t) => { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((x, i) => lerp(x, b[k][i], t)) : lerp(a[k], b[k], t); return o; };

export class Game {
  constructor(d) {
    this.d = d; this.pw = new pl.World({ gravity: V(0, -G), allowSleep: true }); this.st = this.pw.createBody(); this.t = 0; this.acc = 0; this.kits = []; for (const k of ['lights', 'ents', 'ladders', 'ropes', 'inter', 'waters', 'camK', 'envK', 'checks', 'trigs', 'emit', 'npcs', 'dyn', 'surf', 'looks', 'fx', 'ev', 'camZ', 'chap', 'zones']) this[k] = [];
    this.ripples = new Float32Array(48); this.ri = 0; this.player = new Player(this); this.hero = d.girl ? new Hero(d.girl, d.clips, this) : null; this.cam = { eye: [0, 2, 9], at: [0, 1, 0], fov: .5, focus: 9, dof: .5, roll: 0 }; this.cs = { ...CAM }; this.env = { ...ENV }; this.fade = [0, 0, 0, 1]; this.fadeT = 1; this.fadeR = .5; this.fx0 = 0; this.fy = 0; this.killY = -1e4; this.cp = 0; this.deaths = 0; this.time = 0; this.cine = null; this.alarm = 0; this.shake = 0; this.cut = true; this.done = false; this.wind = 0; this.flags = {}; this.skins = [];
    // she never shoves anything with her body: a loose thing at her side is met by the controller (Player.side), not by the solver
    this.pw.on('pre-solve', c => { const P = this.player, a = c.getFixtureA().getBody(), b = c.getFixtureB().getBody(), D = a === P.body ? b : b === P.body ? a : null; if (!D || !D.isDynamic() || P.st === 'swim') return; const m = c.getWorldManifold(null); if (m && Math.abs(m.normal.x) > .55) c.setEnabled(false); });
    this.pw.on('begin-contact', c => { const a = c.getFixtureA(), b = c.getFixtureB(), A = a.getBody(), B = b.getBody(); if (A === this.player.body || B === this.player.body) return; const dy = A.isDynamic(), u = (dy ? a : b).getUserData(), D = dy ? A : B; if (!u || !u.hit || !D.isDynamic() || this.t < 1.5 || this.t - (u.ht || -9) < .22) return; const p = D.getPosition(), va = A.getLinearVelocity(), vb = B.getLinearVelocity(), w = D.getAngularVelocity(), s = Math.hypot(va.x - vb.x, va.y - vb.y) + Math.abs(w) * .5; if (s < .85) return; u.ht = this.t; this.snd(u.hit, { v: sat(s / 6) * sat(.35 + D.getMass() / 120), x: p.x, y: p.y }); if (s > 2 && Math.abs(p.x - this.player.x) < 14) { const k = sat((s - 1.5) / 6) * sat(D.getMass() / 80); this.fxBurst && this.fxBurst('dust', p.x, p.y - (u.hh || .3), k * 1.6); this.shake = Math.max(this.shake, k * .55); } });
  }
  snd(name, o = {}) { if (this.ev.length < 64) this.ev.push({ n: name, x: this.player.x, y: this.player.y + .8, z: 0, v: 1, ...o }); }
  step(k, surf, v = .5) { this.snd('step', { k, surf: this.player.wet > .5 || (this.player.water && this.player.water.y > this.player.y + .02) ? 'water' : surf || 'conc', v }); if (this.player.water) this.ripple(this.player.x, 0, .5 + v * .5); }
  ripple(x, z, a) { const i = this.ri++ % 12 * 4; this.ripples[i] = x; this.ripples[i + 1] = z; this.ripples[i + 2] = 0; this.ripples[i + 3] = a; }
  hunt(x) { this.huntT = .5; this.huntX = x; }
  splash(x, y, v) { this.snd('splash', { x, y, v: sat(v / 9) }); this.ripple(x, 0, 1 + v * .25); this.fxBurst && this.fxBurst('splash', x, y, v); }
  bubble(x, y) { this.fxBurst && this.fxBurst('bubble', x, y, 1); }
  waterAt(x, y) { for (const w of this.waters) if (x > w.x0 && x < w.x1 && y < w.y && y > w.yb - .5) return w; return null; }
  zoneAt(kind, x, y) { for (const z of this.zones) if (z.kind === kind && x > z.x0 && x < z.x1 && y > z.y0 && y < z.y1) return z; return null; }
  groundAt(x, y0, y1) { const h = this.player.ray(x, y0, x, y1); return h ? h.y : null; }
  los(x0, y0, x1, y1) { return !this.player.ray(x0, y0, x1, y1, f => !(f.getUserData() || {}).see); }
  onDeath(why) { this.deaths++; this.dieT = 0; this.snd('die_' + why, { v: .8 }); this.fadeTo(1, why === 'caught' ? .8 : why === 'drown' ? .55 : 1.5, why === 'caught' ? .55 : .12); }
  fadeTo(a, rate = 1, delay = 0) { this.fadeT = a; this.fadeR = rate; this.fadeD = delay; }
  respawn(i = this.cp) { this.cp = i; this.grace = 1.6; const c = this.checks[i]; for (const e of this.ents) if (e.cp >= i && e.reset) e.reset(); for (const t of this.trigs) if (t.cp >= i) t.done = false; for (const t of this.inter) if (t.cp >= i) t.done = false; this.alarm = 0; this.huntT = 0; this.player.panic = 0; this.cine = null; this.camF = null; this.camO = null; this.camRate = 0; this.lookAt = null; this.noHero = 0; this.envX = undefined; this.done = false; this.player.maxWalk = 0; this.player.reset(c.x, c.y, c.face || 1); this.fx0 = c.x; this.fy = c.y; this.csReset = true; this.cut = true; this.dieT = undefined; this.fadeTo(0, c.fade || .9, .25); c.fn && c.fn(this); }
  // chapter index containing world x
  chapAt(x) { let i = 0; this.chap.forEach((c, k) => { if (x >= c.x0) i = k; }); return i; }
  update(dt, I) { dt = Math.min(dt, .1); const n = Math.max(1, Math.ceil(dt / H - .25)); for (let i = 0; i < n; i++) this.tick(dt / n, i ? { ...I, jumpP: 0, grabP: 0 } : I); this.late(dt); }
  tick(h, I) {
    if (this.carry) { I = { ...I, jumpP: I.jumpP || this.carry.jumpP, grabP: I.grabP || this.carry.grabP }; this.carry = null; }
    this.t += h; const P = this.player, ci = this.ci = this.chapAt(P.x); if (this.cine) { this.cine.t += h; const r = this.cine.fn(this.cine.t, h, this, I); if (r) I = r; else if (r === false) { const n = this.cine.then; this.cine = null; n && n(this); } }
    // something is after her: she breaks into a run by herself, no button for it
    this.huntT = Math.max(0, (this.huntT || 0) - h); P.panic = damp(P.panic || 0, this.huntT > 0 && !P.dead ? 1 : 0, this.huntT > 0 ? 9 : .7, h); if (P.panic < .01) P.panic = 0;
    for (const e of this.ents) if (Math.abs(e.ch - ci) < 2 || e.always) e.update && e.update(h, this);
    P.step(h, I); this.pw.step(h, 8, 3); const p = P.body.getPosition(); if (P.body.isActive()) { P.x = p.x; P.y = p.y; } if (this.ropeStep) this.ropeStep(h);
    for (const t of this.trigs) if (!t.done && Math.abs(t.ch - ci) < 2 && P.x > t.x0 && P.x < t.x1 && P.y > t.y0 && P.y < t.y1 && !P.dead) { t.done = true; t.fn(this); }
    for (let i = this.checks.length - 1; i > this.cp; i--) { const c = this.checks[i]; if (P.x > c.x && P.x < c.x + 14 && Math.abs(P.y - c.y) < (c.ry || 2.5) && !P.dead && P.st === 'ground') { this.cp = i; this.onCheck && this.onCheck(i); break; } }
    if (this.grace > 0) this.grace -= h; if (this.dieT !== undefined) { this.dieT += h; if (this.dieT > (P.dead === 'caught' ? 2.7 : 2.1)) this.respawn(); } else if (!this.done) this.time += h;
    for (let i = 0; i < 48; i += 4) if (this.ripples[i + 3] > 0) { this.ripples[i + 2] += h; if (this.ripples[i + 2] > 3.5) this.ripples[i + 3] = 0; }
  }
  // buoyancy and drag for loose objects
  float(b, w, hh, k = 1.55) { const p = b.getPosition(), v = b.getLinearVelocity(), m = b.getMass(), sub = sat((w.y - (p.y - hh)) / (2 * hh)); if (sub <= 0) return; b.setAwake(true); b.applyForce(V(-v.x * m * 1.6 * sub, m * G * k * sub - v.y * m * 3.2 * sub), p, true); b.applyTorque(-b.getAngle() * b.getInertia() * 26 - b.getAngularVelocity() * b.getInertia() * 5, true); if (w.cur) { const c = w.cur(p.x, p.y); b.applyForce(V((c[0] - v.x) * m * 1.5 * sub, 0), p, true); } }
  late(dt) {
    const P = this.player, dm = (k) => 1 - Math.exp(-k * dt); for (const d of this.dyn) if (d.b && (Math.abs(d.ch - this.ci) < 2)) { const p = d.b.getPosition(), a = d.b.getAngle(); d.m = mat4.trs([p.x, p.y, d.z || 0], quat.z(a)); d.dirty = 1; } this.shake = Math.max(0, this.shake - dt * .9);
    // camera
    let K = this.interp(this.camK, CAM, P.x); for (const z of this.camZ) if (P.x > z.x0 && P.x < z.x1 && P.y > z.y0 && P.y < z.y1) K = { ...K, ...z.k }; if (this.camO) K = { ...K, ...this.camO }; const c = this.cs, snap = this.csReset; const ks = snap ? 1 : dm(this.camRate || 1.25); for (const k in K) if (typeof K[k] === 'number') c[k] = snap || c[k] === undefined ? K[k] : lerp(c[k], K[k], ks); this.csReset = false; const Z = this.zoom ?? 1.4, cd = c.d * Z, ch = c.h * (1 + (Z - 1) * 1.15);
    this.ldx = snap ? P.face * 1 : damp(this.ldx || 0, P.face * (.35 + sat(Math.abs(P.vx) / 4) * .9), 1.3, dt); const tx = (K.fx ?? P.x) + c.lead * this.ldx, gy = K.fyA ?? (P.st === 'air' && !P.rope && P.vy > -7 && P.y > this.fy - .8 ? this.fy : P.y); this.fx0 = snap ? tx : damp(this.fx0, tx, c.sm, dt); this.fy = snap ? gy : damp(this.fy, gy, P.st === 'air' && P.vy < -7 ? 6 : 2.6, dt); const t = this.t, sh = this.shake * this.shake * .10, n = .012; const at = [this.fx0 + noise1(t * .23) * n * 2 + noise1(t * 21) * sh, this.fy + c.ty * (1 + (Z - 1) * .55) + noise1(t * .29 + 7) * n + noise1(t * 24 + 3) * sh, c.tz]; const eye = [at[0] + Math.sin(c.yaw) * cd + noise1(t * .19 + 3) * n * 3, at[1] + ch + noise1(t * .17 + 5) * n * 2, at[2] + Math.cos(c.yaw) * cd]; this.cam = { eye, at, fov: c.fov * RAD, roll: c.roll, focus: v3.len(v3.sub(eye, [P.x, P.y + .8, 0])), dof: c.dof }; if (this.camF) this.camF(this.cam, dt);
    // atmosphere
    const E = this.interp(this.envK, ENV, this.camF ? this.envX ?? P.x : P.x); this.env = snap ? E : mixO(this.env, E, dm(1.6)); this.wind = this.env.wind * (.6 + .5 * noise1(t * .3));
    if (!this.hl) this.lights.push(this.hl = { type: 1, p: [0, 0, 0], r: 2.7, c: [.80, .92, 1], I: 0, spec: .15, wrap: .8, ao: .2, soften: 1 }); this.hl.p = [P.x - P.face * .25, P.y + 1.55, 1.35]; this.hl.I = this.env.hero;
    this.weather(dt, snap);
    if (this.fadeD > 0) this.fadeD -= dt; else { const a = this.fade[3]; this.fade[3] = a < this.fadeT ? Math.min(this.fadeT, a + dt * this.fadeR) : Math.max(this.fadeT, a - dt * this.fadeR); }
    this.lookAt = null; for (const l of this.looks) if (P.x > l.x0 && P.x < l.x1 && (!l.if || l.if(this))) this.lookAt = typeof l.p === 'function' ? l.p(this) : l.p; for (const l of this.lights) if (l.fl) l.I = l.I0 * l.fl(t, l) * (l.k ?? 1); else if (l.k !== undefined) l.I = l.I0 * l.k; for (const l of this.lights) if (l.sky) l.I = l.I0 * (l.k ?? 1) * (1 + this.flash * l.sky);
    // skinned characters
    this.skins.length = 0; if (this.hero && !this.noHero) { const M = this.hero.update(dt, P); this.skins.push({ who: 0, M, c: this.hero.c, tint: this.tint0 || (this.tint0 = [.96, .98, 1.0, 1]), sk: [P.wet, P.water ? P.water.y : -1e3, 0, this.fill ?? this.env.fill] }); } else if (this.hero && this.noHero) this.hero.update(dt, P); for (const n of this.npcs) { n.vis = !n.hide && Math.abs(n.ch - this.ci) < 2 && Math.abs(n.x - this.cam.at[0]) < (n.far || 30); if (n.vis && this.skins.length < 62) { const M = n.update(dt); this.skins.push({ who: n.who ?? 1, M, c: n.c, tint: n.tint }); } else if (n.r) n.r.first = true; }
  }
  // Lightning behind the clouds: two soft pulses and a long tail, and the thunder when it gets here
  strike(v = 1, far = 1.6) { this.bolt = { t: 0, v }; this.after = { t: far, v }; }
  weather(dt, snap) {
    const s = this.env.storm; this.nS = this.nS || 0; if (snap) this.boltT = 9; if (s > .05) { this.boltT = (this.boltT ?? 9) - dt * s; if (this.boltT < 0) { const h = k => { const x = Math.sin(++this.nS * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }; this.strike(.45 + h(1) * .55, .8 + h(2) * 2.6); this.boltT = 13 + h(3) * 19; } }
    const b = this.bolt; this.flash = 0; if (b) { b.t += dt; const p = (a, k) => b.t < a ? 0 : Math.min(1, (b.t - a) / .04) * Math.exp(-(b.t - a) * k); this.flash = b.v * (p(0, 10) * .7 + p(.36, 6) + p(.36, 1.7) * .22); if (b.t > 3) this.bolt = null; }
    const a = this.after; if (a && (a.t -= dt) < 0) { this.snd('thunder', { v: .30 + a.v * .35, r: 200, x: this.player.x + 14 }); this.after = null; }
  }
  interp(K, D, x) { if (!K.length) return D; let i = 0; while (i < K.length && K[i].x <= x) i++; if (i === 0) return { ...D, ...K[0].k }; if (i === K.length) return { ...D, ...K[i - 1].k }; const a = K[i - 1], b = K[i], t = smooth(a.x, b.x, x); return mixO({ ...D, ...a.k }, { ...D, ...b.k }, t); }
  finish() { for (const k of ['camK', 'envK']) this[k].sort((a, b) => a.x - b.x); for (const k of ['ents', 'trigs', 'inter']) for (const e of this[k]) e.cp = this.checks.findLastIndex(c => c.ch === e.ch); // a chapter's things all reset when she wakes anywhere in it
    this.respawn(0); }
}

// Authoring context: chapters are written in local coordinates and placed at (ox, oy).
export class Level {
  constructor(g, name, ox, oy, seed) { this.g = g; this.ox = ox; this.oy = oy; this.ch = g.chap.length; this.k = new Kit(seed); this.k.xf = { p: [ox, oy, 0], q: [0, 0, 0, 1], s: 1 }; this.R = this.k.R; this.name = name; g.chap.push({ name, x0: ox }); g.kits.push(this.k); }
  tag(o) { o.ch = this.ch; o.cp = Math.max(0, this.g.checks.length - 1); return o; }
  ent(o) { this.g.ents.push(this.tag(o)); return o; }
  fix(shape, o = {}) { return this.g.st.createFixture({ shape, friction: .75, filterCategoryBits: 1, filterMaskBits: 6, userData: { surf: 'conc', ...o } }); }
  solid(x0, x1, y0, y1, o) { return this.fix(new pl.Box((x1 - x0) / 2, (y1 - y0) / 2, V(this.ox + (x0 + x1) / 2, this.oy + (y0 + y1) / 2), 0), o); }
  line(pts, o) { for (let i = 0; i < pts.length - 1; i++) this.fix(new pl.Edge(V(pts[i][0] + this.ox, pts[i][1] + this.oy), V(pts[i + 1][0] + this.ox, pts[i + 1][1] + this.oy)), o); return this; }
  // art + collision slab
  slab(x0, x1, y0, y1, z0, z1, mat, o = {}) { this.k.mat(mat).bx(x0, x1, y0, y1, z0, z1, { bev: o.bev ?? .03, skip: o.skip }); return this.solid(x0, x1, y0, y1, o); }
  // loose rigid box with its own mesh
  body(x, y, w, h, o = {}) {
    const g = this.g, X = x + this.ox, Y = y + this.oy + h / 2, b = g.pw.createBody({ type: o.type || 'dynamic', position: V(X, Y), angle: o.a || 0, linearDamping: o.damp || .05, angularDamping: o.adamp || .4, bullet: !!o.bullet, fixedRotation: !!o.fixR }); const m = o.mass || 60, ud = { surf: o.surf || 'wood', grab: o.grab, hw: w / 2, hh: h / 2, hit: o.hit ?? 'woodhit', climb: o.climb, sp: o.sp, see: o.see }; b.createFixture({ shape: o.poly ? new pl.Polygon(o.poly.map(p => V(...p))) : new pl.Box(w / 2 - .005, h / 2 - .005), density: m / (w * h), friction: o.fr ?? .55, restitution: .04, filterCategoryBits: 2, filterMaskBits: o.mask ?? 7, userData: ud });
    if (o.wheels) for (const s of [-1, 1]) { }
    const d = this.tag({ b, z: o.z || 0, geo: o.mesh ? prop(o.mesh, o.seed) : null, m: mat4.trs([X, Y, o.z || 0], quat.z(o.a || 0)), rad: 1, w, h, em: o.em, wet: o.wet }); if (d.geo) { d.rad = d.geo.rad; g.dyn.push(d); } const e = { b, d, reset: () => { b.setPosition(V(X, Y)); b.setAngle(o.a || 0); b.setLinearVelocity(V(0, 0)); b.setAngularVelocity(0); b.setAwake(!o.sleep); if (o.type0 !== undefined || o.held) { b.setStatic(); } o.onReset && o.onReset(b); }, update: h2 => { if (o.float !== 0 && o.type !== 'kinematic') for (const W of g.waters) { const p = b.getPosition(); if (p.x > W.x0 && p.x < W.x1 && p.y - h / 2 < W.y && p.y > W.yb - 1) g.float(b, W, h / 2, o.buoy); } if (b.isDynamic() && b.isAwake() && o.drag !== 0) { const v = Math.abs(b.getLinearVelocity().x); if (v > .25 && (e.dt = (e.dt || 0) - h2 * v) < 0) { e.dt = .28; if (!o.wet && g.fxBurst) g.fxBurst('dust', b.getPosition().x - Math.sign(b.getLinearVelocity().x) * w * .5, b.getPosition().y - h / 2, .15); g.snd(o.drag || 'scrape', { x: b.getPosition().x, y: b.getPosition().y, v: sat(v / 2) * .55 }); } } o.update && o.update(h2, b, g); } }; if (o.held) b.setStatic(); this.ent(e); return e;
  }
  // moving scenery without physics, or attached to a function
  dyn(mesh, p, o = {}) { const d = this.tag({ geo: typeof mesh === 'function' ? prop(mesh, o.seed) : mesh, m: mat4.trs(v3.add(p, [this.ox, this.oy, 0]), o.q || quat.y(o.ry || 0)), p: v3.add(p, [this.ox, this.oy, 0]), em: o.em, wet: o.wet, hide: o.hide, noShadow: o.noShadow }); d.rad = d.geo.rad; d.set = (pp, q, s) => { d.m = mat4.trs(pp, q || [0, 0, 0, 1], s || 1); }; this.g.dyn.push(d); return d; }
  light(l) { l.p = [l.p[0] + this.ox, l.p[1] + this.oy, l.p[2]]; l.I0 = l.I; this.g.lights.push(l); return l; }
  spot(p, t, r, deg, I, c, o = {}) { return this.light({ type: 0, p, d: v3.norm(v3.sub(t, p)), r, co: Math.cos(deg * RAD), ci: Math.cos(deg * (o.inn ?? .55) * RAD), I, c, soft: .0035, shadow: 1, vol: .012, ...o }); }
  point(p, r, I, c, o = {}) { return this.light({ type: 1, p, r, I, c, spec: .6, wrap: 0, ...o }); }
  bounce(p, r, I, c, o = {}) { return this.light({ type: 1, p, r, I, c, spec: 0, wrap: 1, ao: .8, ...o }); }
  tube(p, len, r, I, c, o = {}) { return this.light({ type: 2, p, d: o.dir || [1, 0, 0], len: len / 2, r, I, c, spec: .8, ...o }); }
  panel(p, d, r, I, c, o = {}) { return this.light({ type: 3, p, d: v3.norm(d), r, I, c, wrap: .3, spec: .5, ...o }); }
  blob(p, s, a) { return this.light({ type: 4, p, s, r: Math.max(...s), I: a, c: [0, 0, 0] }); }
  cam(x, k) { this.g.camK.push({ x: x + this.ox, k }); return this; }
  camZone(x0, x1, y0, y1, k) { this.g.camZ.push({ x0: x0 + this.ox, x1: x1 + this.ox, y0: y0 + this.oy, y1: y1 + this.oy, k }); return this; }
  env(x, k) { const o = { ...k }; if (o.fogP) o.fogP = [o.fogP[0], o.fogP[1], o.fogP[2], o.fogP[3] + this.oy]; this.g.envK.push({ x: x + this.ox, k: o }); return this; }
  check(x, y, o = {}) { this.g.checks.push({ x: x + this.ox, y: y + this.oy, ch: this.ch, ...o }); return this; }
  trig(x0, x1, fn, o = {}) { const t = this.tag({ x0: x0 + this.ox, x1: x1 + this.ox, y0: (o.y0 ?? -99) + this.oy, y1: (o.y1 ?? 99) + this.oy, fn }); this.g.trigs.push(t); return t; }
  use(x, y, fn, o = {}) { const i = this.tag({ x: x + this.ox, y: y + this.oy, fn, ...o }); if (o.hand) i.hand = v3.add(o.hand, [this.ox, this.oy, 0]); this.g.inter.push(i); return i; }
  ladder(x, y0, y1, side, o = {}) { const l = { x: x + this.ox, y0: y0 + this.oy, y1: y1 + this.oy, side, z: o.z || 0, off: o.off, top: o.top ? [o.top[0] + this.ox, o.top[1] + this.oy, o.top[2]] : null }; this.g.ladders.push(l); if (o.art !== 0) this.k.ladderX(x, y0, y1, o.z || 0, o); return l; }
  water(x0, x1, y, yb, o = {}) { const w = { x0: x0 + this.ox, x1: x1 + this.ox, y: y + this.oy, yb: yb + this.oy, cur: o.cur }; this.g.waters.push(w); const z0 = o.z0 ?? -8, z1 = o.z1 ?? 6, geo = prop(k => { k.mat('white').quad([0, 0, z1], [x1 - x0, 0, z1], [x1 - x0, 0, z0], [0, 0, z0]); }); const s = { geo, col: [...(o.col || [.006, .011, .012]), o.dens ?? 1.1], w: [0, o.amp ?? .5, o.flow ?? 1, 1], m: mat4.trs([w.x0, w.y, 0], [0, 0, 0, 1]), lo: [w.x0, w.y - .1, z0], hi: [w.x1, w.y + .1, z1] }; this.g.surf.push(s); let c = null; if (o.sec) { const sg = prop(k => k.mat('white').poly([[0, -24, 0], [x1 - x0, -24, 0], [x1 - x0, .1, 0], [0, .1, 0]], [[0, -24], [x1 - x0, -24], [x1 - x0, .1], [0, .1]], [0, 0, 1])); c = { geo: sg, col: [...(o.scol || [.010, .019, .018]), o.sdens ?? .13], w: [4, o.shaft ?? 1, 1, 1], m: mat4.trs([w.x0, w.y, z1 + .02], [0, 0, 0, 1]), lo: [w.x0, w.y - 24, z1 - .1], hi: [w.x1, w.y + .1, z1 + .1], z: z1 + 1 }; this.g.surf.push(c); } w.s = s; w.set = Y => { if (c) { c.m = mat4.trs([w.x0, Y, z1 + .02], [0, 0, 0, 1]); c.lo[1] = Y - 24; c.hi[1] = Y + .1; } w.y = Y; s.m = mat4.trs([w.x0, Y, 0], [0, 0, 0, 1]); s.lo[1] = Y - .1; s.hi[1] = Y + .1; }; return w; }
  sheet(kind, x0, y0, z, x1, y1, w, col, o = {}) { const p = [this.ox, this.oy, 0], geo = prop(k => k.mat('white').poly([[x0, y0, z], [x1, y0, o.z1 ?? z], [x1, y1, o.z1 ?? z], [x0, y1, z]], [[0, 0], [1, 0], [1, 1], [0, 1]])); const zz = o.z1 ?? z, s = { geo, col: [...col, 1], w, m: mat4.trs(p, [0, 0, 0, 1]), lo: [Math.min(x0, x1) + p[0], y0 + p[1], Math.min(z, zz) - .05], hi: [Math.max(x0, x1) + p[0], y1 + p[1], Math.max(z, zz) + .05], z }; s.w = [kind, ...w]; this.g.surf.push(s); return s; }
  glass(x0, x1, y0, y1, z, o = {}) { return this.sheet(1, x0, y0, z, x1, y1, [o.dirt ?? .5, 0, o.a ?? .02], o.c || [.05, .06, .06], o); }
  fall(x0, x1, y0, y1, z, a = .5, o = {}) { return this.sheet(2, x0, y0, z, x1, y1, [y1 - y0, 0, a], o.c || [.35, .42, .46], o); }
  glow(x, y, z, w, h, a, c) { return this.sheet(3, x - w / 2, y - h / 2, z, x + w / 2, y + h / 2, [0, 0, a], c); }
  sound(n, x, y, z, o = {}) { const e = { n, x: x + this.ox, y: y + this.oy, z, v: 1, r: 12, ch: this.ch, ...o }; this.g.emit.push(e); return e; }
  look(x0, x1, p, o = {}) { this.g.looks.push({ x0: x0 + this.ox, x1: x1 + this.ox, p: typeof p === 'function' ? p : v3.add(p, [this.ox, this.oy, 0]), ...o }); return this; }
  fxe(kind, p, o = {}) { const e = { kind, p: v3.add(p, [this.ox, this.oy, 0]), ch: this.ch, ...o }; this.g.fx.push(e); return e; }
  npc(o) { const g = this.g; o = { ...o, x: o.x + this.ox, y: (o.y || 0) + this.oy }; const n = g.d.man ? new Npc(g.d.man, g.d.clips, o) : { ...o, head: [0, 0], update() { } }; n.ch = this.ch; g.npcs.push(n); return n; }
  dog(o) { const g = this.g; o = { ...o, x: o.x + this.ox, y: (o.y || 0) + this.oy, g }; const n = g.d.dog ? new Dog(g.d.dog, o) : { yaw: 0, vx: 0, mode: 'stand', ...o, bark() { }, update() { } }; n.ch = this.ch; g.npcs.push(n); return n; }
  thing(o) { const g = this.g; o = { clip: 'Idle', who: 3, ...o, x: o.x + this.ox, y: (o.y || 0) + this.oy }; const n = g.d.thing ? new Npc(g.d.thing, g.d.clips, o) : { ...o, head: [0, 0], update() { } }; n.ch = this.ch; g.npcs.push(n); return n; }
  // a stretch of ground with a property: squeeze (narrow gap, she goes sideways), mood (how she carries herself), space (how it sounds)
  zone(kind, x0, x1, o = {}) { const z = { ...o, kind, x0: x0 + this.ox, x1: x1 + this.ox, y0: (o.y0 ?? -99) + this.oy, y1: (o.y1 ?? 99) + this.oy }; this.g.zones.push(z); return z; }
  rope(x, y, len, o = {}) { // chain of small bodies on a fixed anchor
    const g = this.g, n = o.n || Math.round(len / .3), seg = len / n, X = x + this.ox, Y = y + this.oy, links = [], an = g.pw.createBody({ position: V(X, Y) }); let pv = an; for (let i = 0; i < n; i++) { const b = g.pw.createDynamicBody({ position: V(X, Y - seg * (i + .5)), angularDamping: 1.1, linearDamping: .10 }); b.createFixture({ shape: new pl.Box(.02, seg / 2), density: o.den || 260, filterCategoryBits: 8, filterMaskBits: 0 }); g.pw.createJoint(new pl.RevoluteJoint({}, pv, b, V(X, Y - seg * i))); links.push(b); pv = b; } const r = { x: X, y: Y, links, seg, snd: o.snd }; g.ropes.push(r); const geo = prop(k => o.cable ? k.mat('rub').cyl([0, -seg / 2, 0], [0, seg / 2, 0], .017, { seg: 7 }) : (() => { k.mat('rust'); const m = Math.round(seg / .065); for (let i = 0; i < m; i++) { const c = -seg / 2 + seg * (i + .5) / m; if (i % 2) k.box(0, c, 0, .010, .078, .042, { bev: .004 }); else k.box(0, c, 0, .042, .078, .010, { bev: .004 }); } })()); links.forEach((b, i) => g.dyn.push(this.tag({ b, z: 0, geo, m: mat4.id(), rad: geo.rad }))); this.ent({ reset: () => links.forEach((b, i) => { b.setPosition(V(X, Y - seg * (i + .5))); b.setAngle(0); b.setLinearVelocity(V(0, 0)); b.setAngularVelocity(0); }) }); return r;
  }
  // a roaming cone of light that reacts to her: {l: spot, aim(t): [x,y,z], ...}
  watcher(l, aim, o = {}) { const w = this.ent({ see: 0, t: o.t0 || 0, on: true, reset() { this.see = 0; this.t = o.t0 || 0; this.w = 0; }, update(h, g) { if (!this.on) { l.k = damp(l.k ?? 1, 0, 6, h); return; } const P = g.player; l.k = damp(l.k ?? 1, 1, 6, h); this.t += h; const a = this.tr ? this.tr : aim(this.t, g); if (!a) return; const T = v3.norm(v3.sub(a, l.p)); l.d = v3.norm(v3.lerp(l.d, T, 1 - Math.exp(-h * (this.see > .2 ? 7 : 4)))); if (P.dead || g.dieT !== undefined) { return; } let hit = 0; if (g.grace > 0) { this.see = 0; return; } for (const y of [.35, .85, 1.25]) { if (P.crouch && y > .9) continue; const q = [P.x, P.y + y, 0], d = v3.sub(q, l.p), L = v3.len(d); if (L < l.r && v3.dot(v3.mul(d, 1 / L), l.d) > l.co + (1 - l.co) * .35) { const zc = l.p[2]; if (!o.hidden || !o.hidden(P, g, l)) { if (Math.abs(zc) > 1.5 && !o.los ? !g.covered(P, l, q) : g.los(l.p[0], l.p[1], q[0], q[1])) hit++; } } } this.see = hit ? this.see + h * (.5 + hit * .5) * (o.sens || 1) : Math.max(0, this.see - h * 1.2); if (this.see > .12 && !this.w) { this.w = 1; g.snd('notice', { v: .4 }); } if (this.see <= 0) this.w = 0; if (this.see > (o.tol || .42)) { g.snd('alarm', { v: .9 }); g.alarm = 1; this.tr = null; P.kill('caught'); o.on && o.on(g); } } }); return w; }
  cover(x0, x1, y1, o = {}) { (this.g.covers || (this.g.covers = [])).push(this.tag({ x0: x0 + this.ox, x1: x1 + this.ox, y1: y1 + this.oy, ...o })); return this; }
}
// is she tucked behind something that blocks a light coming from in front of or behind the play plane?
Game.prototype.covered = function (P, l, q) { for (const c of this.covers || []) { if (c.zc !== undefined) { const s = q[2] - l.p[2], u = (c.zc - l.p[2]) / s; if (u <= 0 || u >= 1) continue; const hx = lerp(l.p[0], q[0], u), hy = lerp(l.p[1], q[1], u); if (hx > c.x0 - .45 && hx < c.x1 + .45 && hy < c.y1 + .1) return true; continue; } const x0 = c.b ? c.b.getPosition().x - c.w / 2 : c.x0, x1 = c.b ? c.b.getPosition().x + c.w / 2 : c.x1, y1 = c.b ? c.b.getPosition().y + c.h / 2 : c.y1; if (P.x > x0 && P.x < x1 && P.y + (P.crouch ? .85 : 1.4) < y1 + .12 && (!c.side || c.side * l.p[2] > 0)) return true; } return false; };
export { Kit, prop, MAT, lamp, pl };
