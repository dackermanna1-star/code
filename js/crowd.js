// The people in the station: who is here, what they want, and how they get on with each other, the trains and you.
// Every person runs a small script (a generator) that yields once per frame; walking, looking, sitting and boarding are building blocks.
import * as THREE from '../vendor/three.module.min.js';
import { Body, J } from './people.js';
import { NF, AH, clamp, wrap, rnd, damp } from './motion.js';
import { Routes, LANES } from './routes.js';
import { CARL, DOORS, TRACKS } from './trains.js';
import { Things } from './things.js';
import { hand, phoneAt, pocketAt, lapAt } from './hands.js';
const { abs, min, max, sin, cos, hypot, atan2, floor, sqrt, exp, PI } = Math, V3 = THREE.Vector3, V4 = THREE.Vector4, pick = a => a[floor(Math.random() * a.length)], chance = p => Math.random() < p, dist = (a, b) => hypot(a.x - b.x, a.z - b.z), W3 = new V3();
// style in the roster -> captured style, comfortable speed (m/s), stoop
const GAIT = { swing: ['swing', 1.16], neutral: ['neutral', 1.22], tired: ['tired', .95], heavy: ['stiff', 1.02], stiff: ['stiff', 1.05], old: ['stiff', .68, .24], slouch: ['pocket', 1.14], strut: ['strut', 1.12], limp: ['limp', .74], rush: ['proud', 1.5], proud: ['proud', 1.3] };
const STEP = { s: 'foot_s', h: 'foot_h', b: 'foot_b', f: 'foot_f' };

export class Agent {
  constructor(C, i, look) {
    this.C = C; this.i = i; this.b = new Body(C.cast, i, look); this.m = this.b.m; this.p = this.b.p; const g = GAIT[this.m.style] || GAIT.neutral; this.sty = g[0]; this.walk = g[1] * rnd(.94, 1.06); this.b.bend = g[2] || 0; this.tags = this.m.tags || []; this.vx = this.vz = 0; this.yaw = this.yT = rnd(-PI, PI); this.path = null; this.mt = 0; this.mode = 'idle'; this.t = 0; this.gz = { t: 0, tw: 0 }; this.train = null; this.dead = false; this.busy = 0; this.near = 99; this.zn = ''; this.nerve = rnd(.2, 1); this.fut = new Float32Array(12); this.nextCough = rnd(20, 160); this.stuck = 0; this.r = .27;
    this.b.onStep = (s, k) => { if (this.d2p < 26) { const q = this.b.jw, o = (s ? J.foot_r : J.foot_l) * 3; C.snd.foot(STEP[this.m.shoe] || 'foot_s', this.p.x, this.p.y, this.p.z, k * (.55 + .45 * min(1.2, this.spd / 1.2)), !!this.train); } };
  }
  get spd() { return hypot(this.vx, this.vz); }
  run(gen) { this.gen = gen; return this; }
  // ---------------------------------------------------------------- per frame
  update(dt) {
    this.dt = dt; this.t += dt; if (this.gen && this.gen.next().done) this.gen = null; if (this.dead) return; if (this.train) this.ride(dt); else if (!this.fixed) this.move(dt); this.gaze(dt); this.animate(dt);
  }
  // ---- walking the path: pure pursuit, slowing to a stop at the end, steering round people
  move(dt) {
    let tx = 0, tz = 0; const p = this.p, P = this.path; this.on = 0;
    if (P) {
      const N = P.length; let k = this.pi, best = 1e9, bs = this.s; for (let i = k; i < min(N - 1, k + 3); i++) { const a = P[i], b = P[i + 1], l = P.c[i + 1] - P.c[i], ux = (b.x - a.x) / (l || 1), uz = (b.z - a.z) / (l || 1), t = clamp((p.x - a.x) * ux + (p.z - a.z) * uz, 0, l), d = hypot(a.x + ux * t - p.x, a.z + uz * t - p.z) + (i - k) * .05; if (d < best && P.c[i] + t >= this.s - .02) { best = d; bs = P.c[i] + t; this.pi = i; } if (P[i + 1].on && t < l - .03) break; }
      this.s = max(this.s, bs); const rem = P.c[N - 1] - this.s, seg = P[this.pi + 1]; this.on = seg.on ? 1 : 0; const la = this.on ? .45 : .55 + .45 * this.spd, q = this.along(this.s + la), dx = q.x - p.x, dz = q.z - p.z, d = hypot(dx, dz) || 1; let v = this.gs * (this.on && seg.gate === undefined ? .66 : seg.gate !== undefined ? .75 : 1); v = min(v, sqrt(1.7 * max(0, rem - .02)) + .04); if (rem < .09 || rem < .35 && this.stuck > .8) { this.path = null; this.arrived = true; v = 0; }
      tx = dx / d * v; tz = dz / d * v; if (seg.gate !== undefined && this.gate !== seg.gate) { this.gate = seg.gate; this.C.tap(this, seg.gate); }
      if (!this.on || seg.gate === undefined) { const a = this.C.steer(this, tx, tz); tx = a[0]; tz = a[1]; }
      const mv = hypot(this.vx, this.vz); if (mv < .12 && rem > .3) this.stuck += dt; else this.stuck = max(0, this.stuck - dt * 2);
    } else { this.stuck = 0; const a = this.C.yieldTo(this); tx = a[0]; tz = a[1]; }
    const k = damp(P ? 3.6 : 5, dt); this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k; p.x += this.vx * dt; p.z += this.vz * dt; this.C.solid(this); const sp = this.spd; if (sp > .22 && (P || sp > .4)) { const y = atan2(this.vx, this.vz); this.yT = y; this.yaw += clamp(wrap(y - this.yaw) * 5.5, -3.4, 3.4) * dt; } else if (!P) this.face(dt);
    this.b.gy = this.C.ground(this);
  }
  face(dt) { const d = wrap(this.yT - this.yaw), w = clamp(d * 2.4, -1.9, 1.9) * (abs(d) < .06 ? 0 : 1); this.yv = (this.yv || 0) + (w - (this.yv || 0)) * damp(6, dt); this.yaw = wrap(this.yaw + this.yv * dt); }
  along(s) { const P = this.path; s = min(s, P.c[P.length - 1]); let i = this.pi; while (i < P.length - 2 && P.c[i + 1] < s) i++; const a = P[i], b = P[i + 1], l = P.c[i + 1] - P.c[i], t = l ? clamp((s - P.c[i]) / l, 0, 1) : 1; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; }
  setPath(P, v) { P.c = [0]; for (let i = 1; i < P.length; i++) P.c.push(P.c[i - 1] + hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z)); this.path = P.length > 1 && P.c[P.length - 1] > .05 ? P : null; this.pi = 0; this.s = 0; this.gs = v || this.walk; this.arrived = !this.path; this.stuck = 0; this.gate = -1; }
  // ---- aboard: same thing in the car's own coordinates
  ride(dt) {
    const T = this.train, d = T.T.dir; let tx = 0, tz = 0; if (this.tp) { const q = this.tp[0], dx = q[0] - this.lx, dz = q[1] - this.lz, l = hypot(dx, dz); if (l < .10) { this.tp.shift(); if (!this.tp.length) { this.tp = null; } } else { let v = min(this.gs, l + (this.tp.length > 1 ? .7 : .12)); if (this.C.ahead(this, dx / l, dz / l)) v = 0; tx = dx / l * v; tz = dz / l * v; } }
    const p0 = this.p, ox = p0.x, oz = p0.z; T.toWorld(this.lx, this.lz, p0); if (!this.fresh_) { this.fresh_ = 1; } else this.b.carry(p0.x - ox, p0.z - oz); const k = damp(5, dt); this.lvx = (this.lvx || 0) + (tx - (this.lvx || 0)) * k; this.lvz = (this.lvz || 0) + (tz - (this.lvz || 0)) * k; this.lx += this.lvx * dt; this.lz += this.lvz * dt; T.toWorld(this.lx, this.lz, p0); const w = this.C.dirW(T, this.lvx, this.lvz); this.vx = w[0]; this.vz = w[1];
    if (this.tp && this.spd > .15) { this.yT = atan2(this.vx, this.vz); this.yaw += clamp(wrap(this.yT - this.yaw) * 5, -3.4, 3.4) * dt; } else if (!this.fixed) this.face(dt);
    const a = T.a || 0, j = T.v / 13 * .010; this.b.sx = sin(this.t * 2.3 + this.i) * j; this.b.sz = cos(this.t * 1.7 + this.i) * j; const f = this.C.dirW(T, 1, 0), fw = f[0] * sin(this.yaw) + f[1] * cos(this.yaw); this.sw = (this.sw || 0) + (a * .05 - (this.sw || 0)) * damp(2.5, dt); if (!this.seat) this.b.bend = (GAIT[this.m.style]?.[2] || 0) + this.sw * fw;
  }
  // ---- eyes: something to look at, changed every few seconds
  gaze(dt) {
    const g = this.gz, l = this.b.look; g.t -= dt; if (g.hold) { const h = g.hold(); if (h) { l.x = h.x; l.y = h.y; l.z = h.z; l.tw = 1; return; } } if (g.t < 0) { this.C.interest(this, g); } if (g.a && !g.a.dead) { const q = g.a; l.x = q.p.x; l.z = q.p.z; l.y = q.eye ? q.eye() : q.p.y + 1.55; } l.tw += ((g.a || g.pt ? g.w : 0) - l.tw) * damp(4, dt);
  }
  eye() { return this.p.y + (this.b.jw[J.head * 3 + 1] || 1.5) + .08; }
  lookAt(o, t = 2, w = 1) { const g = this.gz; g.t = t; g.w = w; if (o.p) { g.a = o; g.pt = 0; } else { g.a = null; g.pt = 1; const l = this.b.look; l.x = o.x; l.y = o.y; l.z = o.z; } }
  // ---------------------------------------------------------------- animation
  animate(dt) {
    const b = this.b, an = b.an, L = this.C.lib, LL = this.m.L, S = L.S, X = L.X, sp = this.spd, vis = b.vis; let go = !!(this.path || this.tp) || sp > .3; if (this.seat || this.floor) go = false;
    if (!vis && this.far) { b.yaw = this.yaw; if (!this.train) this.p.y = b.gy; if (go) { this.mode = 'walk'; this.mt = 0; } an.dt = dt; return; }
    if (go) {
      const st = this.gaitSty || this.sty, pace = (L.pace[st] || .9) * LL; b.stride = clamp(this.walk / (pace * 1.22), 1, 1.17); b.idle = false; an.rate += (clamp(max(sp, .55 * this.walk) / (pace * b.stride), .8, 1.55) - an.rate) * damp(6, dt); this.mt -= dt; const set = L.set('walk,start,stop', st), c = an.clip, end = an.f > c.b - 3;
      if (this.mode !== 'walk' || this.mt < 0 || end) {
        const q = this.q ||= new Float32Array(NF), i = floor(an.f) * NF; for (let j = 0; j < 15; j++) q[j] = X[i + j]; this.future(an.rate); const F = this.fut, cy = cos(this.yaw), sy = sin(this.yaw), kk = 1 / (LL * b.stride);
        for (let t = 0; t < 3; t++) { const x = F[t * 4], z = F[t * 4 + 1], dy = F[t * 4 + 2]; q[15 + t * 2] = (x * cy - z * sy) * kk * S[15 + t * 2]; q[16 + t * 2] = (x * sy + z * cy) * kk * S[16 + t * 2]; q[21 + t * 2] = sin(dy) * S[21 + t * 2]; q[22 + t * 2] = cos(dy) * S[22 + t * 2]; }
        const keep = this.mode === 'walk' && !end ? floor(an.f) : -1, f = L.search(q, set, keep); if (f >= 0 && f !== keep) an.go(f, this.mode === 'walk' && f >= c.a && f <= c.b ? .13 : .2); this.mode = 'walk'; this.mt = rnd(.16, .24);
      }
    } else {
      b.idle = !this.floor; if (this.mode === 'walk') { this.mode = 'idle'; const c = an.clip; if (c.t !== 'stop' || an.f > c.b - 8) this.next(); an.rate = 1; this.ax = this.p.x; this.az = this.p.z; } if (an.fresh) this.next(); an.rate += (((this.slow || 1) - an.rate)) * damp(4, dt);
    }
    if (!an.tick(dt)) { if (go) this.mt = -1; else { if (this.onEnd) { const f = this.onEnd; this.onEnd = null; f(); } this.next(); } }
    // captured idles shift about a little: let them, on a short leash
    if (!go && !this.fixed && !this.train && !this.seat && !this.path) { const v = an.vel, cy = cos(this.yaw), sy = sin(this.yaw); if (this.ax === undefined) { this.ax = this.p.x; this.az = this.p.z; } this.p.x += (v[0] * cy + v[1] * sy) * LL * .95 + (this.ax - this.p.x) * .3 * dt; this.p.z += (-v[0] * sy + v[1] * cy) * LL * .95 + (this.az - this.p.z) * .3 * dt; this.yaw += v[2] * .9; }
    b.yaw = this.yaw; if (!this.train) this.p.y += (b.gy - this.p.y) * (abs(b.gy - this.p.y) > .7 ? 1 : damp(14, dt)); if (!vis) return; this.pd = (this.pd || 0) + dt; if (++this.fr % this.skip) return; const d = this.pd; this.pd = 0; if (this.stairs) this.stT = this.t + .9; b.pose(d, this.C.t, !this.train && this.stT > this.t ? this.gh ||= (x, z) => this.C.R.tread(x, z, this.p.y) - this.p.y : null);
  }
  // what the body will be doing in the next second, for the motion matcher
  future(rate) {
    let x = 0, z = 0, vx = this.vx, vz = this.vz, y = 0, s = this.s, k = 0; const F = this.fut, dt = .1; let t = 0; for (let i = 0; i < 3; i++) {
      const T = AH[i] / 30 / rate; while (t < T - 1e-4) { const h = min(dt, T - t); let tx = 0, tz = 0; if (this.path) { const P = this.path, rem = P.c[P.length - 1] - s, q = this.along(s + .55 + .45 * hypot(vx, vz)), dx = q.x - this.p.x - x, dz = q.z - this.p.z - z, d = hypot(dx, dz) || 1, v = min(this.gs * (this.on ? .66 : 1), sqrt(1.7 * max(0, rem)) + .02); tx = dx / d * v; tz = dz / d * v; if (this.dodge > 0) { const w = max(0, 1 - t * 2); tx = tx * (1 - w) + this.vx * w; tz = tz * (1 - w) + this.vz * w; } } else if (this.tp) { tx = vx; tz = vz; } const a = 1 - exp(-3.6 * h); vx += (tx - vx) * a; vz += (tz - vz) * a; x += vx * h; z += vz * h; s += hypot(vx, vz) * h; if (hypot(vx, vz) > .2) y += clamp(wrap(atan2(vx, vz) - this.yaw - y) * 5.5, -3.4, 3.4) * h; t += h; }
      F[i * 4] = x; F[i * 4 + 1] = z; F[i * 4 + 2] = y;
    }
  }
  // choose the next clip for standing or sitting still
  next() {
    const L = this.C.lib, an = this.b.an; let ids; const s = this.stance || (this.phone || this.item ? 'still' : 'loose'); if (this.seat) ids = L.set('sit', ''); else if (this.floor) ids = L.set('floor', ''); else if (s === 'loose') ids = chance(.72) ? L.set('wait', '') : L.set('idle', this.sty); else ids = L.set('idle', this.gaitSty || this.sty); if (!ids.length) ids = L.set('idle', 'neutral');
    const id = pick(ids), c = L.clips[id]; if (this.seat || this.floor) { an.go(c.a + (this.floor ? floor(rnd(0, c.f * .5)) : 0), .32); return; } const q = this.q ||= new Float32Array(NF), i = (an.fresh ? c.a : floor(an.f)) * NF; for (let j = 0; j < NF; j++) q[j] = L.X[i + j]; for (let j = 15; j < 21; j++) q[j] = 0; for (const j of [21, 23, 25]) { q[j] = 0; q[j + 1] = L.S[j + 1]; } const f = L.search(q, [id], -1, floor(c.f * .45)); an.go(f < 0 ? c.a : f, .24);
  }
  clip(tag, sty = '', hl = .24) { const L = this.C.lib, id = pick(L.set(tag, sty)); this.b.an.go(L.clips[id].a, hl); return L.clips[id]; }
  // ---------------------------------------------------------------- building blocks
  *sleep(t, f) { const T = this.t + t; while (this.t < T) { if (f?.()) return true; yield; } return false; }
  *go(x, y, z, v, stop) {                                                            // walk somewhere; false if it proved impossible
    for (let k = 0; k < 4; k++) { while (!this.C.turn()) yield; const P = this.C.R.route(this.p, { x, y, z }); if (!P) return false; this.setPath(P, v); while (!this.arrived) { if (stop?.()) { this.path = null; return false; } if (this.stuck > 3.2) break; yield; } if (this.arrived) { this.ax = this.p.x; this.az = this.p.z; return true; } this.path = null; yield* this.sleep(rnd(.4, 1.4)); } return false;
  }
  *straight(x, z, v = .6) { this.setPath([{ x: this.p.x, y: this.p.y, z: this.p.z }, { x, y: this.p.y, z, on: 1 }], v); while (!this.arrived && this.stuck < 2) yield; this.path = null; this.ax = this.p.x; this.az = this.p.z; }
  *turnTo(y, tol = .2) { this.yT = wrap(y); const T = this.t + 3; while (abs(wrap(this.yT - this.yaw)) > tol && this.t < T) yield; }
  *act(tag, sty) { const c = this.clip(tag, sty, .42); let done = false; this.onEnd = () => { done = true; }; const T = this.t + c.f / 30 + 1; while (!done && this.t < T && !this.path) yield; this.onEnd = null; }
  // ---- things in the hands
  usePhone(on, side = this.item ? 1 - this.item.side : 1) {
    if (!on) side = this.phone?.side ?? side; if (!!this.phone === on || on && this.item?.both) return; const b = this.b, h = b.hand[side]; if (on) { this.phone = this.C.things.give(this, 'phone', side); h.to = phoneAt; h.tw = 1; h.pose = 'phone'; h.tap = (t, j) => (j ? .10 : .16) * max(0, sin(t * 7.3 + this.i) * sin(t * 2.1 + this.i * 3)); this.gz.hold = () => this.glance > 0 ? null : b.at('middle_01_' + 'lr'[side], W3); this.glance = 0; if (this.stance !== 'still') { this.stance = 'still'; if (!this.path && !this.seat) this.next(); } }
    else { h.tw = 0; h.pose = 'relax'; h.tap = null; this.phone.drop(); this.phone = null; this.gz.hold = null; b.u.uGlow.value.w = 0; this.stance = null; }
  }
  pockets(on) { const b = this.b; for (let s = 0; s < 2; s++) { const h = b.hand[s]; if (h.to && h.to !== pocketAt || this.item?.side === s || this.item?.both) continue; h.to = pocketAt; h.k = 3.5; h.tw = on ? 1 : 0; h.pose = on ? 'flat' : 'relax'; } }
  // ---- seats
  *sit(s) {
    s.by = this; const fx = sin(s.yaw), fz = cos(s.yaw); if (!(yield* this.go(s.x + fx * .92, s.fy, s.z + fz * .92))) { s.by = null; return false; } yield* this.straight(s.x + fx * .47, s.z + fz * .47, .5); yield* this.turnTo(s.yaw, .25); yield* this.lower(s, this.p.x, this.p.z); return true;
  }
  *lower(s, x0, z0, local) {                                                           // sit down: the captured movement, carried back onto the seat
    this.pockets(false); this.fixed = true; const c = this.clip('down', '', .22), b = this.b, st = b.seat = { y: s.h + .125 + (this.m.bulk ? .02 : 0), w: 0 }; b.idle = true; const y0 = this.yaw, T = c.f / 30; let t = 0; this.onEnd = () => { }; this.seat = s;
    while (t < T) { t += this.dt; const k = clamp(t / T, 0, 1), q = k * k * (3 - 2 * k), u = clamp((k - .15) / .75, 0, 1); st.w = u * u * (3 - 2 * u); if (local) { this.lx = x0 + (s.x - x0) * q; this.lz = z0 + (s.z - z0) * q; } else { this.p.x = x0 + (s.x - x0) * q; this.p.z = z0 + (s.z - z0) * q; } this.yaw = y0 + wrap(s.yaw - y0) * q; yield; } this.onEnd = null; this.yaw = this.yT = s.yaw; st.w = 1; this.next();
  }
  *rise(local) {
    const s = this.seat, b = this.b; if (!s) return; const c = this.clip('up', '', .2), T = c.f / 30 * 1.15, d = .44; b.an.rate = .87; let t = 0; this.onEnd = () => { }; const x0 = local ? this.lx : this.p.x, z0 = local ? this.lz : this.p.z, ax = local ? s.ux : sin(s.yaw), az = local ? s.uz : cos(s.yaw);
    while (t < T) { t += this.dt; const k = clamp(t / T, 0, 1), q = k * k * (3 - 2 * k), u = clamp((k - .2) / .6, 0, 1); b.seat.w = 1 - u * u * (3 - 2 * u); if (local) { this.lx = x0 + ax * d * q; this.lz = z0 + az * d * q; } else { this.p.x = x0 + ax * d * q; this.p.z = z0 + az * d * q; } yield; } this.onEnd = null; b.seat = null; this.seat = null; s.by = null; this.fixed = false; this.ax = this.p.x; this.az = this.p.z; this.next();
  }
  // ---- passing the time: small believable things, until `until` says stop
  *loiter(until, yaw, o = {}) {
    let first = true; this.stance = null; while (!until()) {
      const r = Math.random(), ph = this.tags.includes('phone'), T = this.t + rnd(5, 13); if (yaw !== undefined && !this.seat) this.yT = wrap(yaw() + rnd(-.45, .45)); if (!first || o.rush) { } first = false;
      if (this.item?.kind === 'paper') { yield* this.sleep(rnd(8, 20), until); if (chance(.5)) { this.lookUp(rnd(1.2, 2.6)); this.C.snd.at('paper', this.p.x, this.p.y + 1.2, this.p.z, .16, { ref: 1 }); } }
      else if (r < (ph ? .55 : .24) && !this.item?.both) { this.pockets(false); this.usePhone(true); const e = this.t + rnd(9, 34); while (this.t < e && !until()) { if (chance(this.dt * .13)) this.lookUp(rnd(.8, 2.2)); yield; } if (chance(.55) || until()) this.usePhone(false); }
      else if (r < .62 && !this.item && !this.seat) { this.usePhone(false); this.pockets(true); this.stance = 'still'; this.next(); yield* this.sleep(rnd(7, 18), until); if (chance(.6)) this.pockets(false); this.stance = null; }
      else if (r < .70 && !this.seat && !this.phone && !this.item) { this.pockets(false); yield* this.act(pick(['cold', 'yawn', 'palm']), ''); }
      else if (r < .84 && !this.seat && o.peer) { yield* o.peer(this, until); }
      else { if (this.phone) this.usePhone(false); if (this.item?.kind === 'cup' && chance(.7)) this.sipT = this.t; while (this.t < T && !until()) yield; }
    } if (this.phone) { this.usePhone(false); } this.pockets(false); this.stance = null;
  }
  lookUp(t) { this.glance = t; this.gz.t = 0; }
}
export class Crowd {
  constructor(cast, W, nav, trains, props, snd, J_, scene) {
    Object.assign(this, { cast, W, nav, trains, props, snd, geo: J_, scene, lib: cast.lib }); this.R = new Routes(nav); this.A = []; this.t = 0; this.by = Object.fromEntries(trains.map(t => [t.T.id, t])); this.things = new Things(this); this.seats = this.benches(); this.spots = []; this.doors = new Map(); this.groups = []; this.budget = 0; this.flow = rnd(4, 10); this.frame = 0; this.pl = { p: new V3(), vx: 0, vz: 0, eye: () => this.eyeY }; this.look = new V3(0, 0, -1); this.used = new Map(); this.max = 40;
    // roll of places worth standing against
    this.P = { street: [[45.1, 8.84, 7], [45.1, 8.84, -7]] };
  }
  get S() { return this.trains; }
  // ---- population
  make(who, place, look) { const n = this.cast.names, i = typeof who === 'string' ? n.indexOf(who) : who; const a = new Agent(this, i, look || this.tint(i)); if (place) { a.p.set(...place); a.b.gy = place[1]; } a.fr = floor(rnd(0, 6)); a.skip = 1; a.d2p = 99; this.A.push(a); this.used.set(i, (this.used.get(i) || 0) + 1); return a; }
  // the same coat in another colour, for the rare time two people share a build
  // the same face twice in one night is somebody else's coat: ordinary winter dye lots, as ratios of the cloth's own brightness
  tint(i) {
    const c = this.used.get(i) || 0; if (!c) return {}; const dye = (L, lo, hi) => { const q = pick(L), k = rnd(lo, hi); return new V4(q[0] * k, q[1] * k, q[2] * k, .9); };
    return { t1: dye([[.62, .92, 1.7], [1, 1, 1.02], [1.55, .95, .58], [1.08, 1.06, .62], [2.1, .62, .7], [.66, 1.2, .82], [1.4, 1.02, .62], [.5, .5, .52], [.8, 1.05, 1.35], [1.5, .8, 1.25]], .6, 1.5), t2: dye([[.75, 1, 1.45], [.5, .5, .53], [1.25, 1, .72], [.95, 1, 1.06], [.6, .8, 1.2]], .55, 1.25), t3: dye([[2, .65, .5], [.7, .95, 1.7], [1.6, 1, .4], [1, 1, 1], [.55, 1.2, .8], [.4, .4, .42], [1.5, .75, 1.2]], .7, 1.5) };
  }
  remove(a) { a.dead = true; a.gen = null; if (a.seat) a.seat.by = null; for (const s of this.seats) if (s.by === a) s.by = null; this.spots = this.spots.filter(s => s.a !== a); this.things.clear(a); a.b.dispose(); const k = this.A.indexOf(a); if (k >= 0) this.A.splice(k, 1); this.used.set(a.i, this.used.get(a.i) - 1); }
  // whoever is seen least, and is not already standing around near the player
  who(ok = () => true) { const nr = new Map(); for (const a of this.A) if (a.d2p < 32) nr.set(a.i, (nr.get(a.i) || 0) + 1); const n = this.cast.names.length, L = []; for (let i = 0; i < n; i++) { const m = this.cast.men[i], t = m.tags || []; if (t.includes('homeless') || t.includes('friends') || t.includes('couple') || t.includes('tourist') || t.includes('worker')) continue; if (!ok(m, i)) continue; L.push([(this.used.get(i) || 0) * 10 + (nr.get(i) || 0) * 25 + Math.random() * 3, i]); } L.sort((a, b) => a[0] - b[0]); return L.length ? L[0][1] : 0; }
  // only one path search per frame
  turn() { if (this.budget > 0) { this.budget--; return true; } return false; }
  benches() { const o = [], add = (x, z, yaw, y) => o.push({ x, z, yaw, fy: y, h: .465, by: null }); for (const s of [1, -1]) for (const [l, t, f] of [[-11.87, 6.05, 1], [-11.87, 7.95, 1], [40.2, 7, 1], [39.75, 7, -1], [-61.2, 7, 1], [-61.65, 7, -1], [1.1, 7, -1], [1.55, 7, 1]]) for (const k of [-1, 0, 1]) add(l + f * .13, s * (t + k * .597), f * PI / 2, 0); for (const sx of [1, -1]) for (const sz of [1, -1]) for (const l of [21.6, 48.1]) for (const [o_, f] of [[.3, 1], [-.16, -1]]) for (const k of [-1, 0, 1]) add(sx * (.95 + k * .597), sz * (l + o_ + f * .13), sz * f > 0 ? 0 : PI, -9.1); return o; }
  // ---------------------------------------------------------------- collisions
  ground(a) { const h = this.nav.height(a.p.x, a.p.z, a.b.gy ?? a.p.y, .5, .62); a.stairs = !!this.nav.ramp; a.rz = (a.rz || 0) + ((a.stairs ? .085 : 0) - (a.rz || 0)) * damp(6, a.dt || .03); return h === null ? a.b.gy : h + a.rz; }
  solid(a) {
    const p = a.p; for (const o of this.around(a)) { const dx = p.x - o.p.x, dz = p.z - o.p.z, d = hypot(dx, dz), r = o === this.pl ? .46 : a.g && a.g === o.g ? .40 : .46; if (d < r && d > 1e-4) { const k = (r - d) / d * (a.path && !o.path ? 1 : .5) * .35; p.x += dx * k; p.z += dz * k; } }
    if (!a.on) { const l = this.R.level(this.R.zone(p.x, a.b.gy ?? p.y, p.z)); if (!a.free && !this.R.cost(l, p.x, p.z)) { const g = a.last; if (g && dist(g, p) < 1) { const q = { x: g.x, z: p.z }, r = { x: p.x, z: g.z }; if (this.R.cost(l, r.x, r.z)) { p.z = g.z; } else if (this.R.cost(l, q.x, q.z)) { p.x = g.x; } else { p.x = g.x; p.z = g.z; } } } else a.last = { x: p.x, z: p.z }; } else a.last = { x: p.x, z: p.z };
  }
  around(a) { return a.nb || []; }
  // neighbours, refreshed a few times a second
  scan(a) { const L = [], p = a.p; for (const o of this.A) if (o !== a && !o.dead && abs(o.p.y - p.y) < 1.2 && !o.train === !a.train) { const d = dist(o.p, p); if (d < 4.2) { L.push(o); if (o.ob) L.push(o.ob); } } if (this.plOn && abs(this.pl.p.y - p.y) < 1.2 && dist(this.pl.p, p) < 4.5) L.push(this.pl); a.nb = L; }
  // sampled velocity obstacles: the cheapest velocity near the one we want that hits nobody soon
  steer(a, tx, tz) {
    const N = this.around(a), v = hypot(tx, tz); if (!N.length || v < .05) { a.dodge = 0; return [tx, tz]; } if ((a.sk = (a.sk || 0) - a.dt) > 0 && a.so) { const c = cos(a.so[0]), s = sin(a.so[0]); return [(tx * c - tz * s) * a.so[1], (tx * s + tz * c) * a.so[1]]; }
    a.sk = .11; const p = a.p, l = this.R.level(this.R.zone(p.x, a.b.gy ?? p.y, p.z)); let best = 1e9, bo = [0, 1]; for (const an of [0, .2, -.2, .42, -.42, .7, -.7, 1.05, -1.05, 1.5, -1.5]) for (const sp of [1, .55, .12]) {
      const c = cos(an), s = sin(an), vx = (tx * c - tz * s) * sp, vz = (tx * s + tz * c) * sp; let e = abs(an) * .9 + (an < 0 ? .06 : 0) + (1 - sp) * 1.15 + (a.so ? abs(an - a.so[0]) * .35 : 0);
      for (const o of N) { const mate = a.g && o.g === a.g; const dx = o.p.x - p.x, dz = o.p.z - p.z, rx = vx - o.vx, rz = vz - o.vz, R = o === this.pl ? .66 : mate ? .44 : .60, A_ = rx * rx + rz * rz, B = dx * rx + dz * rz, C_ = dx * dx + dz * dz - R * R; if (C_ < 0) { if (B > 0) e += 3; continue; } if (B <= 0 || A_ < 1e-4) continue; const D = B * B - A_ * C_; if (D <= 0) continue; const t = (B - sqrt(D)) / A_; if (t < 2.6) e += (2.6 - t) * 1.7; }
      if (!a.on) for (const t of [.35, .8]) if (!this.R.cost(l, p.x + vx * t, p.z + vz * t)) e += t < .5 ? 4 : 1.4; if (e < best) { best = e; bo = [an, sp]; }
    } a.so = bo; a.dodge = bo[0] || bo[1] < 1 ? 1 : 0; const c = cos(bo[0]), s = sin(bo[0]); return [(tx * c - tz * s) * bo[1], (tx * s + tz * c) * bo[1]];
  }
  // standing people make a little room for someone walking into them
  yieldTo(a) { if (a.seat || a.fixed || !a.nb) return [0, 0]; let x = 0, z = 0; for (const o of a.nb) { const dx = a.p.x - o.p.x, dz = a.p.z - o.p.z, d = hypot(dx, dz); if (d > .74 || d < 1e-3 || a.g && o.g === a.g) continue; const v = hypot(o.vx, o.vz); if (v < .2) continue; const into = (o.vx * dx + o.vz * dz) / (v * d); if (into < .2) continue; const s = (o.vx * dz - o.vz * dx) > 0 ? 1 : -1; x += (dx / d * .5 - o.vz / v * -s * .6) * .7; z += (dz / d * .5 + o.vx / v * -s * .6) * .7; if (o === this.pl && a.gz.t < .5) a.lookAt(this.pl, rnd(.8, 1.8)); } if (x || z) { a.ax = a.p.x; a.az = a.p.z; const l = this.R.level(this.R.zone(a.p.x, a.p.y, a.p.z)); if (!this.R.cost(l, a.p.x + x * .3, a.p.z + z * .3)) return [0, 0]; } return [x, z]; }
  ahead(a, dx, dz) { for (const o of this.A) if (o !== a && o.train === a.train && !o.seat) { const ex = o.lx - a.lx, ez = o.lz - a.lz, d = hypot(ex, ez); if (d < .62 && d > .01 && (ex * dx + ez * dz) / d > .75 && (o.tp || !a.tpx)) return a.stuckT = (a.stuckT || 0) + a.dt, a.stuckT < 2.5; } if (this.pl.train === a.train) { const l = this.pl, ex = l.lx - a.lx, ez = l.lz - a.lz, d = hypot(ex, ez); if (d < .6 && (ex * dx + ez * dz) / d > .7) return a.stuckT = (a.stuckT || 0) + a.dt, a.stuckT < 3; } a.stuckT = 0; return false; }
  dirW(T, x, z) { const t = T.T, d = t.dir; return t.zone === 'S' ? [x * d, z * d] : d > 0 ? [-z, x] : [z, -x]; }
  // you cannot walk through anyone
  bump(pl) {
    if (pl.focus) return; for (const a of this.A) { if (abs(a.p.y - pl.p.y) > 1.1 || a.dead) continue; const R = a.seat || a.floor ? .34 : .40; if (a.ob && !pl.train) { const dx = pl.p.x - a.ob.p.x, dz = pl.p.z - a.ob.p.z, d = hypot(dx, dz); if (d < .46 && d > 1e-3) { const k = (.46 - d) / d, q = { x: pl.p.x + dx * k, y: pl.p.y, z: pl.p.z + dz * k }; this.nav.push(q, .27); if (this.nav.height(q.x, q.z, pl.p.y) !== null) { pl.p.x = q.x; pl.p.z = q.z; } } } if (pl.train) { if (a.train !== pl.train) continue; const dx = pl.lx - a.lx, dz = pl.lz - a.lz, d = hypot(dx, dz), r = a.seat ? .30 : .38; if (d < r && d > 1e-3) { const k = (r - d) / d, x = pl.lx + dx * k, z = pl.lz + dz * k; if (pl.train.walk(x, z)) { pl.lx = x; pl.lz = z; } else if (pl.train.walk(x, pl.lz)) pl.lx = x; else if (pl.train.walk(pl.lx, z)) pl.lz = z; } }
      else if (!a.train) { const dx = pl.p.x - a.p.x, dz = pl.p.z - a.p.z, d = hypot(dx, dz); if (d < R && d > 1e-3) { const k = (R - d) / d, q = { x: pl.p.x + dx * k, y: pl.p.y, z: pl.p.z + dz * k }; this.nav.push(q, .27); if (this.nav.height(q.x, q.z, pl.p.y) !== null) { pl.p.x = q.x; pl.p.z = q.z; } } } }
  }
  tap(a, g) { this.props.pass?.(g, a.p.x > 21.336 ? -1 : 1, a); }
  // ---------------------------------------------------------------- what catches the eye
  interest(a, g) {
    g.t = rnd(1.4, 5); g.w = rnd(.6, 1); g.a = null; g.pt = 0; if (a.glance > 0) a.glance = 0; const p = a.p, l = a.b.look, pd = this.plOn ? dist(this.pl.p, p) : 99; if (a.asleep) return;
    // you, if you stand close or stare
    if (pd < 3.2 && abs(this.pl.p.y - p.y) < 1) { const s = this.stare === a ? .8 : pd < 1.4 ? .5 : .16; if (chance(s)) { g.a = this.pl; g.t = this.stare === a ? rnd(1.2, 3.4) : rnd(.5, 1.5); if (a.nerve < .4 && chance(.5)) { g.a = null; g.pt = 1; l.x = p.x + sin(a.yaw) * 3; l.z = p.z + cos(a.yaw) * 3; l.y = p.y + .3; } return; } }
    if (a.g && a.nb && chance(.7)) { const q = a.g.speaker && a.g.speaker !== a ? a.g.speaker : pick(a.g.m.filter(o => o !== a)); if (q) { g.a = q; return; } }
    // a train pulling in
    for (const T of this.trains) if (T.state === 'in' && T.s > -190 && (T.T.zone === 'F') === p.y < -6 && !a.train && p.y < 2) { if (chance(.75)) { const x = T.axis + 78 * T.T.dir; g.pt = 1; l.y = p.y + 1.5; if (T.T.zone === 'F') { l.x = T.T.off; l.z = x; } else { l.x = x; l.z = T.T.off; } g.t = rnd(1, 2.4); return; } }
    if (a.path && chance(.55)) return; if (a.nb?.length && chance(.35)) { const q = pick(a.nb); if (q !== this.pl) { g.a = q; g.t = rnd(.6, 1.8); return; } }
    if (a.wait && chance(.45)) { const T = a.wait, d = -T.T.dir; g.pt = 1; l.y = p.y + 1.4; if (T.T.zone === 'F') { l.x = T.T.off; l.z = p.z + d * 30; } else { l.x = p.x + d * 30; l.z = T.T.off; } g.t = rnd(1.5, 4); return; }
    if (!a.path && chance(.3)) { const c = this.geo.screens.filter(s => abs(s.c[1] - p.y - 2.6) < 1.6).sort((u, v) => hypot(u.c[0] - p.x, u.c[2] - p.z) - hypot(v.c[0] - p.x, v.c[2] - p.z))[0]; if (c && hypot(c.c[0] - p.x, c.c[2] - p.z) < 14) { g.pt = 1; [l.x, l.y, l.z] = c.c; return; } }
    if (!a.path) { g.pt = 1; const y = a.yaw + rnd(-1, 1), d = rnd(2, 8); l.x = p.x + sin(y) * d; l.z = p.z + cos(y) * d; l.y = p.y + pick([.1, .8, 1.5, 1.6, 2.2]); }
  }
  // ---------------------------------------------------------------- trains
  atStop(T, lx, lz) { const d = T.T.dir, o = T.T.off; return T.T.zone === 'S' ? { x: lx * d, y: 0, z: o + lz * d } : d > 0 ? { x: o - lz, y: -9.1, z: lx } : { x: o + lz, y: -9.1, z: -lx }; }
  // somewhere sensible to wait: beside where a door will open, behind the yellow strip, not on top of anyone
  spot(T, near, a) {
    let b = null, bs = 1e9; for (let i = 0; i < 26; i++) { const k = floor(rnd(0, 10)), d = pick(DOORS), sg = chance(.5) ? 1 : -1, lx = (4.5 - k) * CARL + d + sg * rnd(.85, 1.7), lz = T.T.side * (1.45 + rnd(.95, 2.1)), w = this.atStop(T, lx, lz); if (!this.R.free(w.x, w.y, w.z)) continue; let s = hypot(w.x - near.x, w.z - near.z) * rnd(.7, 1.3); for (const o of this.spots) if (hypot(o.x - w.x, o.z - w.z) < .85) s += 100; for (const q of this.seats) if (hypot(q.x - w.x, q.z - w.z) < .9) s += 60; if (s < bs) { bs = s; b = { ...w, T, k, d, sg, a }; } } if (b) { this.spots = this.spots.filter(s => s.a !== a); this.spots.push(b); } return b;
  }
  door(T, k, d) { const n = `${T.T.id}|${k}|${d}`; let o = this.doors.get(n); if (!o) this.doors.set(n, o = { out: 0, by: null, in: 0 }); return o; }
  carSeats(T) { if (T.seatList) return T.seatList; const L = []; for (let k = 0; k < 10; k++) for (const [a, b] of [[-4.22, -.83], [.83, 4.22]]) for (const z of [1, -1]) { const n = 8, p = (b - a) / n; for (let i = 0; i < n; i++) L.push({ k, u: a + (i + .5) * p, x: (4.5 - k) * CARL + a + (i + .5) * p, z: z * .985, ux: 0, uz: -z, h: T.T.kind === 'A' ? .435 : .455, by: null }); } return T.seatList = L; }
  seatYaw(T, s) { const w = this.dirW(T, s.ux, s.uz); return atan2(w[0], w[1]); }
  pole(T, k) { const taken = this.A.filter(a => a.train === T && a.stand && a.stand.k === k); const L = []; for (const d of DOORS) for (const [x, z, kind] of [[.46, .06, 'pole'], [-.46, -.06, 'pole'], [.02, .46, 'pole'], [0, -T.T.side * 1.02, 'lean'], [.55, -T.T.side * .95, 'lean']]) { const q = { k, d, x: (4.5 - k) * CARL + d + x, z, kind, px: (4.5 - k) * CARL + d }; if (!taken.some(a => hypot(a.stand.x - q.x, a.stand.z - q.z) < .55)) L.push(q); } return L.length ? pick(L) : null; }
  // riders already aboard when a train pulls in: more where you are likely to see them
  fill(T, more = 0) {
    const here = T.T.zone === 'F' ? this.plZ === 'F' : this.plZ === 'S', want = this.low ? 7 : here || more ? 16 : 7; if (this.cast.free.length - 4 < want || this.A.length + want > this.max + 38) this.thin(want); const room = min(want, this.max + 38 - this.A.length, this.cast.free.length - 4); if (room < 1) return; const P = this.pl.p, zone = T.T.zone === 'F' ? this.plZ === 'F' : this.plZ === 'S'; const n = zone || more ? room : min(room, 4), c = zone ? clamp(4.5 - T.toLocal({ x: T.T.zone === 'F' ? P.x : clamp(P.x, -60, 60) - T.axis * 0, z: P.z })[0] / CARL, 0, 9) : 4.5; const S = this.carSeats(T), ax = T.T.zone === 'F' ? P.z : P.x, kc = clamp(4.5 - ax * T.T.dir / CARL, 0, 9);
    for (let i = 0; i < n; i++) { const k = clamp(Math.round(kc + rnd(-1, 1) * rnd(.2, zone || more ? 2.4 : 4)), 0, 9), a = this.make(this.who((m, j) => !this.A.some(o => o.i === j && o.train === T))); a.train = T; a.common = 1; a.gz.t = rnd(0, 2); const F = S.filter(s => s.k === k && !s.by && !S.some(o => o.k === k && o.by && abs(o.x - s.x) < .5 && o.z === s.z)), sit = chance(.8) && F.length; let st = null; if (sit) { const s = pick(F); s.by = a; a.lx = s.x; a.lz = s.z; } else { st = this.pole(T, k); if (!st) { this.remove(a); continue; } a.lx = st.x; a.lz = st.z; a.stand = st; } a.run(rider(a, sit ? S.find(s => s.by === a) : null, st, chance(.38))); T.toWorld(a.lx, a.lz, a.p); }
  }
  // make room: people the player cannot see, farthest first
  thin(n) { const L = this.A.filter(a => a.common && !a.b.vis && !a.gate && !(a.train && a.train.state === 'dwell') && a !== this.keep && (!a.train ? this.hidden(a.p.x, a.p.y, a.p.z) && a.d2p > 24 : a.train !== this.pl.train)).sort((a, b) => b.d2p - a.d2p); for (const a of L.slice(0, n)) this.remove(a); }
  gone(T) { for (const a of [...this.A]) if (a.train === T) this.remove(a); for (const s of T.seatList || []) s.by = null; for (const [k, d] of this.doors) if (k.startsWith(T.T.id)) { d.out = d.in = 0; d.by = null; } }
  event(e, T, pl) { if (e === 'approach') { if (!pl?.train || pl.train !== T) { this.gone(T); this.fill(T); } } if (e === 'gone') this.gone(T); }
  // ---------------------------------------------------------------- arrivals
  portal() { const L = this.P.street.filter(q => !(this.plOn && hypot(this.pl.p.x - q[0], this.pl.p.z - q[2]) < 16 && this.pl.p.y > 3.9)); return L.length ? pick(L) : null; }
  start(low) {
    this.low = low; const n = low ? .55 : 1; this.want = { S: { S: 34, N: 17, MP: 8 }, N: { N: 34, S: 17, MP: 8 }, MP: { MP: 30, MU: 12, S: 12, N: 10 }, MU: { MU: 18, MP: 24, S: 6 }, W: { W: 14, F: 24, S: 14 }, F: { F: 36, W: 7, S: 6 }, A: { MU: 12, MP: 8 }, B: { MU: 12, MP: 8 } }; for (const k in this.want) for (const z in this.want[k]) this.want[k][z] = Math.ceil(this.want[k][z] * n); this.max = low ? 40 : 88;
    this.scenes(); for (const [z, c] of [['S', 26], ['N', 15], ['F', 8], ['W', 4], ['MP', 13], ['MU', 7]]) for (let i = 0; i < Math.ceil(c * n); i++) this.seed(z, true); for (const T of this.trains) if (T.state === 'dwell') this.fill(T, 2);
  }
  zoneOf(p) { return this.R.zone(p.x, p.y, p.z); }
  trainIn(z) { return z === 'S' ? this.by[pick(['u1', 'u1', 'u2'])] : z === 'N' ? this.by[pick(['d1', 'd1', 'd2'])] : z === 'F' ? this.by[pick(['q7', 'h7'])] : pick(this.trains); }
  // out of the player's sight?
  hidden(x, y, z, far = 60) { if (!this.plOn) return true; const c = this.cam.position, dx = x - c.x, dy = y + 1 - c.y, dz = z - c.z, d = hypot(dx, dy, dz), here = this.zoneOf({ x: c.x, y: c.y - 1.6, z: c.z }), zn = this.zoneOf({ x, y, z }), lv = k => ({ S: 0, N: 0, MP: 1, MU: 1, A: 2, B: 2, W: -1, F: -2 })[k]; if (abs(lv(here) - lv(zn)) >= 1 && d > 14 && c.y - y > -9) return abs(lv(here) - lv(zn)) > 1 || d > 22; return d > far || d > 13 && (dx * this.look.x + dy * this.look.y + dz * this.look.z) / d < .15; }
  // one more person, already part way through whatever they are doing
  seed(z, first) {
    const T = this.trainIn(z), P = this.pl.p, X = first ? -7 : P.x, F = z === 'F'; if (z === 'S' || z === 'N' || F) {
      if (chance(.22)) { const S = this.seats.filter(q => !q.by && (F ? q.fy < -6 : q.fy > -1 && q.z > 0 === (z === 'S')) && abs((F ? q.z - P.z : q.x - X)) < 48 && !this.seats.some(o => o.by && dist(o, q) < .7 && chance(.8)) && (first || this.hidden(q.x, q.fy, q.z))); if (S.length) { const q = pick(S), a = this.make(this.who((m, k) => (m.tags || []).includes('sit') || chance(.4))); a.common = 1; place(a, q); this.kit(a, true); a.run(commuter(a, T, null, q)); return a; } }
      const a = this.make(this.who()); a.common = 1; const near = F ? { x: 0, z: (first ? 0 : P.z) + rnd(-34, 34) } : { x: clamp(X + rnd(-30, 30), -66, 66), z: 0 }, s = this.spot(T, near, a); if (!s || !first && !this.hidden(s.x, s.y, s.z)) { this.remove(a); return null; }
      a.p.set(s.x, s.y, s.z); a.b.gy = s.y; a.yaw = a.yT = F ? atan2(T.T.off - s.x, 0) : atan2(0, T.T.off - s.z); a.ax = s.x; a.az = s.z; this.kit(a); a.run(commuter(a, T, s)); return a;
    }
    for (let k = 0; k < 12; k++) { const l = this.R.level(z), x = z === 'MU' ? rnd(23, 35) : z === 'MP' ? (first || k > 7 ? rnd(-34, 19) : clamp(P.x + rnd(-26, 26), -34, 19)) : rnd(-7, 4), zz = z === 'W' ? rnd(-10, 10) : rnd(-10, 10); if (this.R.cost(l, x, zz) !== 1 || !first && !this.hidden(x, l.y, zz) || this.A.some(o => dist(o.p, { x, z: zz }) < 1.2 && abs(o.p.y - l.y) < 1)) continue; const a = this.make(this.who(), [x, l.y, zz]); a.common = 1; this.kit(a); a.run(chance(.45) ? leave(a) : chance(.3) && z !== 'W' ? pauser(a) : commuter(a, T)); return a; } return null;
  }
  direct() {
    const here = this.pl.train ? (this.pl.train.T.zone === 'F' ? 'F' : this.pl.p.z > 0 ? 'S' : 'N') : this.zoneOf(this.pl.p), W = this.want[here] || this.want.S, n = {}; let tot = 0; for (const a of this.A) if (!a.train) { const z = this.zoneOf(a.p); n[z] = (n[z] || 0) + 1; tot++; }
    let z = null, g = 0; for (const k in W) { const d = (W[k] - (n[k] || 0)) / W[k]; if (d > g + .01) { g = d; z = k; } } if (!z) return; if (tot >= this.max || this.cast.free.length < 14) { const o = this.A.filter(a => a.common && !a.train && !W[this.zoneOf(a.p)] && a.d2p > 16 && !a.b.vis); if (o.length) this.remove(pick(o)); return; } this.seed(z);
  }
  // hand out coffee, newspapers and shopping
  kit(a, sit) { const r = Math.random(), t = a.tags; if (t.includes('paper') && r < .6) this.things.give(a, 'paper'); else if (t.includes('bag') && r < .6 || t.includes('bags')) this.things.give(a, chance(.6) ? 'kraft' : 'plastic', chance(.5) ? 0 : 1); else if (r < .16) this.things.give(a, 'cup', chance(.7) ? 1 : 0); else if (r < .24 && !sit) this.things.give(a, 'case', chance(.5) ? 0 : 1); }
  scenes() {
    const g = this, grp = (names, at, T, r = .62) => { const G = { m: [], speaker: null, t: 0, r }; const s = at; names.forEach((n, i) => { const a = this.make(n), y = i / names.length * 2 * PI + .4; a.g = G; G.m.push(a); a.p.set(s[0] + sin(y) * r, s[1], s[2] + cos(y) * r); a.b.gy = s[1]; a.yaw = a.yT = y + PI; }); G.at = s; G.T = T; this.groups.push(G); G.m.forEach((a, i) => { if (i === 1 && names.length > 2) this.things.give(a, 'kraft', 1); if (i === 0 && names.length === 2 && chance(.5)) this.things.give(a, 'cup', 1); a.run(friend(a, G, i)); }); return G; };
    grp(['imani', 'daniela', 'rafa'], [-21.4, 0, 7.2], this.by.u1, .60); grp(['sofia', 'mei'], [21.0, 0, -7.4], this.by.d2, .52); grp(['ben', 'ada'], [6.2, 4.42, 3.0], this.by.d1, .50); const t = grp(['gary', 'linda'], [18.3, 4.42, 7.4], this.by.u2, .50); t.map = 1;
    const ray = this.make('ray', [-12.6, 4.42, 10.22]); ray.yaw = ray.yT = PI; ray.run(floorSitter(ray)); const gl = this.make('gloria'), gs = this.seats.find(s => abs(s.x + 61.07) < .2 && s.z > 7.4 && s.fy === 0); gs.by = gl; gl.run(sleeper(gl, gs)); const mc = this.make('marcus', [30, 0, 7.4]); mc.run(wanderer(mc)); const cu = this.make('curtis', [-3.0, 0, 4.9]); cu.run(worker(cu));
    for (const n of ['kip', 'max']) { const a = this.make(n, n === 'kip' ? [-37.2, 0, 8.4] : [-26, 4.42, -10.2]); a.yaw = a.yT = n === 'kip' ? 0 : 0; a.run(floorKid(a, n === 'kip' ? this.by.u1 : this.by.d1)); }
  }
  trainFor(z, y) { return y < -6 ? this.by[pick(['q7', 'h7'])] : z > 0 ? this.by[pick(['u1', 'u1', 'u2'])] : this.by[pick(['d1', 'd1', 'd2'])]; }
  // ---------------------------------------------------------------- frame
  update(dt, t, player, cam) {
    if (dt <= 0) dt = 1e-4; this.t = t; this.budget = 1; this.frame++; const P = this.pl; P.p.copy(player.p); P.vx = player.vx; P.vz = player.vz; P.train = player.train; P.lx = player.lx; P.lz = player.lz; this.eyeY = cam.position.y; this.plOn = true; this.cam = cam; const y = cam.position.y; this.plZ = y < -5.6 ? 'F' : y < -1.2 ? 'L' : y > 4.6 ? 'M' : 'S';
    cam.getWorldDirection(this.look); this.stare = null; let bd = .985; for (const a of this.A) { const dx = a.p.x - cam.position.x, dy = a.eye() - cam.position.y, dz = a.p.z - cam.position.z, d = hypot(dx, dy, dz); if (d < 4) { const c = (dx * this.look.x + dy * this.look.y + dz * this.look.z) / d; if (c > bd) { bd = c; this.stare = a; } } }
    for (let i = this.A.length - 1; i >= 0; i--) { const a = this.A[i]; if (!a) continue; if ((this.frame + i) % 9 === 0 || !a.nb) this.scan(a); this.detail(a, cam); a.update(dt); if (a.item?.kind === 'cart') { const o = a.ob ||= { p: new V3(), vx: 0, vz: 0, eye: () => a.p.y + .7, cart: 1 }; o.p.set(a.p.x + sin(a.yaw) * .66, a.p.y, a.p.z + cos(a.yaw) * .66); o.vx = a.vx; o.vz = a.vz; o.path = a.path; o.g = a.g; } if (!a.dead && (a.nextCough -= dt) < 0) { a.nextCough = rnd(50, 240); if (a.d2p < 22 && !a.path) this.snd.at(pick(['cough0', 'cough1', 'cough2', 'throat']), a.p.x, a.p.y + 1.5, a.p.z, .3, { ref: 1.6, wet: .6 }); } }
    for (const G of this.groups) this.converse(G, dt); this.things.update(dt, t);
    if ((this.dir = (this.dir || 0) - dt) < 0) { this.dir = .45; this.direct(); }
    if ((this.flow -= dt) < 0) { this.flow = rnd(4, 12); const free = this.max + 6 - this.A.filter(a => !a.train).length, q = this.portal(); if (free > 0 && q && this.cast.free.length > 8) { const a = this.make(this.who((m, j) => !this.A.some(o => o.i === j)), [q[0] + rnd(-.5, .5), q[1], q[2] + rnd(-.6, .6)]); a.common = 1; a.yaw = a.yT = -PI / 2; this.kit(a); a.run(commuter(a, pick(this.trains))); } }
    if (this.cast.dirty) { this.cast.tex.needsUpdate = true; this.cast.dirty = false; } this.bump(player);
  }
  // how carefully to draw somebody
  detail(a, cam) {
    const b = a.b, p = a.p, dx = p.x - cam.position.x, dz = p.z - cam.position.z, dy = p.y + .9 - cam.position.y, d = hypot(dx, dy, dz), z = p.y < -5.6 ? 'F' : p.y < -1.2 && !(a.train) ? 'L' : p.y > 3 ? 'M' : 'S', me = this.plZ; a.d2p = d; let v = z === me || (z === 'S' && me === 'M' || z === 'M' && me === 'S') && d < 45 || (z === 'L' && (me === 'S' || me === 'F') || (z === 'S' || z === 'F') && me === 'L') && d < 28; if (a.train) v = v && a.train.group.visible; const f = (dx * this.look.x + dy * this.look.y + dz * this.look.z) / (d || 1), out = f < .25 && d > 3.5;
    a.far = d > 8; if (v !== b.vis || a.fresh === undefined) { a.fresh = 0; b.show(v); } b.car = a.train; b.sh.visible = v && !a.train && d < 30; a.skip = !v ? 1 : out ? 6 : d > 34 ? 3 : d > 18 ? 2 : 1; b.setLod(d < 4.6 ? 0 : d < 13 ? 1 : 2);
    if (!v) return; const C = b.u.uCar.value; if (a.train) { const T = a.train, k = clamp(Math.round(4.5 - a.lx / CARL), 0, 9), rot = T.T.kind === 'B' && k === 9; C.set(1, T.T.kind === 'A' ? 0 : 1, T.inl.value, 0); b.u.uCarInv.value.makeRotationY(-(T.group.rotation.y + (rot ? PI : 0))); } else { C.x = 0; if ((this.frame + a.i) % 5 === 0 || a.lmy === undefined) { a.lmy = 1; const l = this.props.lm(p.x, b.gy ?? p.y, p.z); if (l) b.u.uLmc.value.set(...l); } }
  }
  // ---- turns in a conversation
  converse(G, dt) {
    if (G.quiet) { if (G.speaker) hush(G.speaker); G.speaker = null; return; } G.t -= dt; if (G.t > 0 || G.m.length < 2) return; const o = G.speaker; if (o) hush(o); if (o && chance(.28)) { G.speaker = null; G.t = rnd(.8, 3.5); return; } const a = pick(G.m.filter(q => q !== o)); G.speaker = a; G.t = rnd(2.2, 7); const b = a.b; b.talk = 1; const L = this.lib, c = L.clips[L.set('sitalk', '')[0]]; a.gest = { f: c.a + rnd(0, c.f - 260), c }; for (const m of G.m) if (m !== a && chance(.8)) m.lookAt(a, G.t); a.lookAt(pick(G.m.filter(q => q !== a)), rnd(1.5, 4)); if (a.d2p < 16) this.snd.at(pick(['voices0', 'voices1', 'voices2']), a.p.x, a.p.y + 1.5, a.p.z, .20, { ref: 1.3, roll: 1.5, wet: .5, seg: [rnd(.1, 4), G.t * .9], rate: a.m.sex === 'f' ? 1.06 : .97 });
  }
}
function hush(a) { a.b.talk = 0; a.gest = null; }

// ================================================================== lives
// someone on their way somewhere: down from the street, wait, board, ride off
function* commuter(a, T, s, seat) {
  const C = a.C; a.dest = T; if (seat) { place(a, seat); yield* waitSeated(a, T); } if (!s) { if (!seat && chance(weary(a) ? .45 : .2)) { const L = C.seats.filter(q => !q.by && q.fy < -6 === (T.T.zone === 'F') && (T.T.zone === 'F' || q.z > 0 === T.T.off > 0)); if (L.length) { const q = pick(L); if (yield* a.sit(q)) yield* waitSeated(a, T); } } const nx = a.p.y > 3 ? { x: pick([-36, 5]) + rnd(-14, 14), z: 0 } : a.p; s = C.spot(T, T.T.zone === 'F' ? { x: 0, z: pick([-14, 14]) + rnd(-14, 14) } : nx, a); if (!s) { yield* leave(a); return; } }
  let tire = a.t + (weary(a) ? rnd(5, 45) : rnd(15, 160));
  for (;;) {
    if (dist(a.p, s) > .4 || abs(a.p.y - s.y) > .5) { const ph = a.tags.includes('phone') && chance(.35); if (ph) { a.gaitSty = 'neutral'; a.usePhone(true); } const ok = yield* a.go(s.x, s.y, s.z); if (ph) { a.usePhone(false); a.gaitSty = null; } if (!ok) { yield* leave(a); return; } }
    a.wait = T; const F = T.T.zone === 'F', yaw = () => F ? atan2(T.T.off - a.p.x, 0) : atan2(0, T.T.off - a.p.z), here = () => T.state === 'dwell' && T.open > .85 && T.t < T.dwell - 9 || a.wantAway, far = () => T.state === 'gone' || T.state === 'out'; let q = null; const rest = () => a.t > tire && !a.free && !a.g && far() && (!!(q = bench(a)) || (tire = a.t + 12, false)); yield* a.loiter(() => here() || rest(), yaw, { peer: peerDown(T, s) }); if (q) { tire = a.t + rnd(60, 200); if (!q.by && (yield* a.sit(q))) yield* waitSeated(a, T); continue; } if (yield* board(a, T, s)) return; yield* a.sleep(rnd(1, 3)); if (chance(.4)) yield* a.act('palm', '');
  }
}
const weary = a => a.tags.some(t => t === 'sit' || t === 'tired' || t === 'bags') || a.m.style === 'old';
// the nearest free place on a bench, leaving a gap to strangers when there is a choice
function bench(a) { let b = null, bs = 13; for (const q of a.C.seats) { if (q.by || abs(q.fy - a.p.y) > .6) continue; let d = dist(q, a.p) + rnd(0, 2); for (const o of a.C.seats) if (o.by && dist(o, q) < .75) d += 5; if (d < bs) { bs = d; b = q; } } return b; }
// lean out and look down the tunnel for headlights
const peerDown = (T, s) => function* (a, until) { const d = -T.T.dir, F = T.T.zone === 'F', out = .34, sx = a.p.x, sz = a.p.z, tx = F ? sx + Math.sign(T.T.off - sx) * out : sx, tz = F ? sz : sz + Math.sign(T.T.off - sz) * out; if (T.state === 'dwell') return; a.lookAt(F ? { x: T.T.off, y: a.p.y + 1.3, z: sz + d * 40 } : { x: sx + d * 40, y: a.p.y + 1.3, z: T.T.off }, 6); a.yT = F ? atan2(T.T.off - sx, d * 1.2) : atan2(d * 1.2, T.T.off - sz); a.free = true; yield* a.straight(tx, tz, .45); a.b.lean = 1; for (let k = 0, T0 = a.t + rnd(2, 4.5); a.t < T0 && !until(); k++) { a.b.bend += (.16 - a.b.bend) * damp(3, a.dt); yield; } while (a.b.bend > .01 && !a.b.bendBase) { a.b.bend *= exp(-4 * a.dt); if (a.b.bend < .02) a.b.bend = 0; yield; } a.b.lean = 0; yield* a.straight(sx, sz, .45); a.free = false; };
function place(a, s) { s.by = a; a.seat = s; a.fixed = true; a.p.set(s.x, s.fy, s.z); a.b.gy = s.fy; a.yaw = a.yT = s.yaw; a.b.seat = { y: s.h + .125 + (a.m.bulk ? .02 : 0), w: 1 }; }
function* waitSeated(a, T) { const F = T.T.zone === 'F'; a.wait = T; const here = () => T.state === 'in' && T.s > -60 || T.state === 'dwell' && T.t < 8; yield* a.loiter(() => here() && a.t > 3); yield* a.sleep(rnd(0, 1.5)); yield* a.rise(); }
// onto the train: stand aside for people getting off, then file in, find a seat or a pole
function* board(a, T, s) {
  const C = a.C; let D = C.door(T, s.k, s.d); if (T.state !== 'dwell' || T.open < .8) return false; const cx = (4.5 - s.k) * CARL + s.d, sd = T.T.side, w = C.atStop(T, cx, sd * 1.95); while (D.out > 0 && T.t < T.dwell - 7.5) yield; yield* a.sleep(rnd(0, .5)); a.free = true;
  yield* a.straight(w.x, w.z, .95); while (D.by && D.by !== a && !D.by.dead && T.t < T.dwell - 6) yield; if (T.state !== 'dwell' || T.open < .9 || T.t > T.dwell - 5.6) { a.free = false; const b = C.atStop(T, cx + s.sg * 1.2, sd * 2.6); yield* a.straight(b.x, b.z, .8); return false; }
  D.by = a; const l = T.toLocal(a.p); a.train = T; a.lx = l[0]; a.lz = l[1]; a.path = null; a.free = false; a.wait = null; C.spots = C.spots.filter(q => q.a !== a); a.gs = 1.05; a.tp = [[cx, sd * 1.35], [cx + s.sg * .30, sd * .62]]; const S = C.carSeats(T).filter(q => q.k === s.k && !q.by && abs(q.u - s.d) < 5), gap = S.filter(q => !C.carSeats(T).some(o => o.by && o.k === q.k && o.z === q.z && abs(o.x - q.x) < .5)), seat = chance(.72) ? (gap.length ? pick(gap) : S.length ? pick(S) : null) : null; if (seat) seat.by = a; const st = seat ? null : C.pole(T, s.k) || { x: cx + rnd(-1.6, 1.6), z: 0, kind: 'free', k: s.k, px: cx }; a.stand = st;
  while (a.tp) { if (D.by === a && a.lz * sd < .95) D.by = null; yield; } if (D.by === a) D.by = null; yield* rider(a, seat, st, false, true); return true;
}
// aboard: settle, ride, and maybe get off here
function* rider(a, seat, st, off, walked) {
  const C = a.C, T = a.train, sd = T.T.side; a.gs = .85;
  if (seat) { if (walked) { a.tp = [[seat.x + (seat.x > a.lx ? -.0 : .0), seat.z * .30], [seat.x, seat.z * .52]]; while (a.tp) yield; } const s = { ...seat, yaw: C.seatYaw(T, seat) }; if (walked) { yield* a.turnTo(s.yaw, .3); yield* a.lower(s, a.lx, a.lz, true); a.seat = seat; seat.yaw = s.yaw; } else { a.fixed = true; a.seat = seat; seat.yaw = s.yaw; a.yaw = a.yT = s.yaw; a.b.seat = { y: seat.h + .125 + (a.m.bulk ? .02 : 0), w: 1 }; } }
  else { a.stand = st; if (walked) { a.tp = [[st.x, st.z]]; while (a.tp) yield; } if (st.kind !== 'pole') { const w = C.dirW(T, 0, sd); a.yT = atan2(w[0], w[1]); } else { const w = C.dirW(T, st.px - st.x || .01, -st.z), y = atan2(w[0], w[1]); a.yT = y + pick([.5, -.5]); const sd_ = a.item && !a.item.both ? 1 - a.item.side : a.yT > y ? 0 : 1, h = a.b.hand[sd_]; if (a.item?.both) a.yT = y; else h.to = grip(a, T, st.px, 1.28 + rnd(-.1, .14)); h.tw = 1; h.pose = 'grip'; a.gripH = h; } if (!walked) a.yaw = a.yT; }
  if (!a.item) a.b.out = 0; const here = () => off && T.state === 'dwell' && T.t < 6; const ph = chance(.55) && !a.item && !a.gripH; if (ph) a.usePhone(true); else if (a.seat && chance(.25)) { a.asleep = true; a.b.lids = .5; a.b.nod = -.35; a.slow = .5; }
  while (!here()) { if (a.phone && chance(a.dt * .06)) a.lookUp(rnd(1, 2)); if (C.pl.train === T && T.state === 'in' && T.brake && !a.asked) { a.asked = 1; off = chance(.4); } if (T.state === 'gone') return; yield; }
  a.asleep = false; a.b.lids = 0; a.b.nod = 0; a.slow = 1; if (a.phone) a.usePhone(false); if (a.gripH) { a.gripH.tw = 0; a.gripH.pose = 'relax'; a.gripH = null; }
  const k = clamp(Math.round(4.5 - a.lx / CARL), 0, 9), u = a.lx - (4.5 - k) * CARL, d = DOORS.reduce((p, q) => abs(q - u) < abs(p - u) ? q : p), cx = (4.5 - k) * CARL + d, D = C.door(T, k, d); D.out++; let dec = true; const undo = () => { if (dec) { dec = false; D.out = max(0, D.out - 1); } }; a.stand = null;
  if (a.seat) { const s = a.seat; yield* a.rise(true); s.by = null; } a.gs = 1.1; a.tp = [[cx + clamp(a.lx - cx, -.35, .35), sd * .55], [cx, sd * 1.05]]; while (a.tp) { if (T.state !== 'dwell') { undo(); return yield* rider(a, null, C.pole(T, k) || { x: cx + rnd(-1.6, 1.6), z: 0, px: cx, kind: 'free', k }, true, true); } yield; }
  while (T.open < .85 && T.t < 4) yield; if (T.state !== 'dwell' || T.t > T.dwell - 4.4) { undo(); return yield* rider(a, null, C.pole(T, k) || { x: cx + rnd(-1.6, 1.6), z: 0, px: cx, kind: 'free', k }, true, true); }
  a.tp = [[cx, sd * 1.75], [cx + rnd(-.3, .3), sd * 2.3]]; while (a.tp) yield; undo(); a.train = null; const w = T.toWorld(a.lx, a.lz, new V3()); a.p.set(w.x, T.T.zone === 'F' ? -9.1 : 0, w.z); a.b.gy = a.p.y; a.last = { x: w.x, z: w.z }; a.b.sx = a.b.sz = 0; a.tp = null; if (!C.R.free(a.p.x, a.p.y, a.p.z)) { a.free = true; const q = C.atStop(T, cx, sd * 2.7); yield* a.straight(q.x, q.z, 1.1); a.free = false; } if (chance(.12)) { const n = C.trainFor(-a.p.z || 1, a.p.y < -6 ? 0 : -9); yield* commuter(a, n); } else yield* leave(a);
}
const grip = (a, T, px, h) => { const o = { p: [0, 0, 0], q: null, out: .5 }, w = new V3(); return (b, s) => { T.toWorld(px, 0, w); const dx = w.x - b.p.x, dz = w.z - b.p.z, c = cos(b.yaw), n = sin(b.yaw), x = dx * c - dz * n, z = dx * n + dz * c, d = hypot(x, z) || 1; o.p[0] = x - x / d * .085; o.p[1] = h; o.p[2] = z - z / d * .085; o.q = hand(s, [x / d, .25, z / d], [s ? .8 : -.8, 0, .1]); return o; }; };
// up to the street and away
function* leave(a) { const C = a.C, q = pick(C.P.street); a.wait = null; a.b.out = 0; if (chance(.25) && !a.item) { a.gaitSty = 'neutral'; a.usePhone(true); } for (let k = 0; k < 5; k++) { if (yield* a.go(q[0] + rnd(-.4, .4), q[1], q[2] + rnd(-.5, .5), a.walk * rnd(1, 1.12))) break; } while (a.d2p < 9) yield; C.remove(a); }
// stops to read the map or check a message, then carries on
function* pauser(a) { const C = a.C; a.yT = a.yaw; if (chance(.6)) { a.usePhone(true); yield* a.sleep(rnd(6, 22)); a.usePhone(false); } else yield* a.sleep(rnd(3, 9)); yield* commuter(a, pick(C.trains)); }
// friends: stand in a loose ring, talk over each other, glance about, take the same train
function* friend(a, G, i) {
  const C = a.C, me = G.m.length, T = G.T, spotOf = () => { const y = i / me * 2 * PI + .4; return [G.at[0] + sin(y) * G.r, G.at[1], G.at[2] + cos(y) * G.r]; }; a.stance = null; if (!i) G.until = a.t + rnd(35, 80); const C0 = () => ({ x: G.m.reduce((s, o) => s + o.p.x, 0) / me, z: G.m.reduce((s, o) => s + o.p.z, 0) / me });
  const chat = function* (until) { let n = 0; while (!until()) { const c = C0(); a.yT = atan2(c.x - a.p.x, c.z - a.p.z) + sin(a.t * .13 + i) * .15; if (a.gest) { const g = a.gest; g.f += a.dt * 30; const L = C.lib, k = floor(min(g.f, g.c.b)) * 88; for (const s of [0, 1]) { const r = a.b.arm[s]; if (a.item?.side === s || a.item?.both) continue; r.pre = L.Q.subarray(k, k + 88); r.tw = .85; } } else for (const r of a.b.arm) r.tw = 0; if (!a.gest && (n -= a.dt) < 0) { n = rnd(5, 12); if (chance(.35)) a.pockets(true); else a.pockets(false); if (chance(.10)) yield* a.act('laugh', ''); } if (a.gest) a.pockets(false); a.nodT = (a.nodT || rnd(1, 4)) - a.dt; if (a.nodT < -.7) a.nodT = rnd(2, 7); a.b.nod = !a.gest && G.speaker && a.nodT < 0 ? -.09 * abs(sin(a.nodT * 9)) : 0; yield; } for (const r of a.b.arm) r.tw = 0; a.b.nod = 0; a.pockets(false); };
  if (G.at[1] > 3) { yield* chat(() => a.t > G.until || G.go); G.go = true; if (!i) { const s = C.spot(T, { x: pick([-20, 0, 18]), z: 0 }, a); G.at2 = [s.x, 0, s.z + Math.sign(s.z - T.T.off) * .5]; G.s = s; } while (!G.at2) yield; G.at = G.at2; yield* a.sleep(i * .5); G.quiet = true; const q = spotOf(); for (let k = 0; k < 6 && !(yield* a.go(...q, G.v ||= .98)); k++); G.quiet = false; }
  a.wait = T; for (;;) { yield* chat(() => T.state === 'dwell' && T.open > .85 && T.t < T.dwell - 9); G.s ||= C.spot(T, a.p, G.m[0]); yield* a.sleep(i * .35); const s = { ...G.s, sg: i % 2 ? 1 : -1, a }; G.quiet = true; if (dist(a.p, s) > 3) yield* a.go(s.x, s.y, s.z); if (yield* board(a, T, s)) { G.m = G.m.filter(o => o !== a); return; } G.quiet = false; }
}
// people for whom the station is the warmest place tonight
function* floorSitter(a) { a.floor = true; a.fixed = true; a.b.seat = { y: .16, w: 0, free: true }; a.b.nolock = true; a.r = .5; a.C.things.camp(a); a.slow = .7; for (;;) { yield* a.sleep(rnd(4, 11)); if (a.C.plOn && dist(a.C.pl.p, a.p) < 4 && chance(.7)) { a.lookAt(a.C.pl, rnd(2, 4)); yield* a.sleep(1); a.b.nod = -.1; yield* a.sleep(.3); a.b.nod = 0; } } }
function* sleeper(a, s) { place(a, s); a.asleep = true; a.b.shut = 1; a.b.nod = -.62; a.b.bend = .22; a.slow = .3; a.C.things.bundle(a); for (const h of a.b.hand) { h.to = lapAt; h.tw = 1; h.pose = 'knee'; } let n = 3; for (;;) { n -= a.dt; if (n < 0) { n = rnd(4.5, 7); if (a.d2p < 14) a.C.snd.at('snore', a.p.x, a.p.y + .9, a.p.z, .2, { ref: 1, wet: .5 }); } if (chance(a.dt * .012)) { a.b.shut = .35; yield* a.sleep(rnd(2, 5)); a.b.shut = 1; } yield; } }
function* wanderer(a) { const C = a.C, X = [[30, 0, 7.4], [-46, 0, 7.6], [-8, 0, 4.9], [54, 0, 9.0], [18, 0, 7.6]]; C.things.give(a, 'cart'); a.walk = .55; a.gaitSty = 'tired'; let k = 0; for (;;) { const q = X[k++ % X.length]; yield* a.go(q[0] + rnd(-3, 3), q[1], q[2], .55); const T = a.t + rnd(10, 26); a.yT = a.yaw + rnd(-.8, .8); while (a.t < T) { if (chance(a.dt * .07)) a.lookAt({ x: a.p.x + sin(a.yaw) * .7, y: a.p.y + .6, z: a.p.z + cos(a.yaw) * .7 }, 3); yield; } } }
// night crew: looks things over, stands with arms folded, moves on
function* worker(a) { const C = a.C, X = [[-3, 0, 4.9], [12, 0, 9.4], [-19, 0, 9.4], [17.6, 4.42, 7.6], [-30, 0, 4.6]]; let k = 0; for (;;) { const T = a.t + rnd(16, 40); a.stance = 'still'; const up = { x: a.p.x + sin(a.yaw) * 1.4, y: a.p.y + pick([.2, 2.6, 3]), z: a.p.z + cos(a.yaw) * 1.4 }; a.lookAt(up, 6); const f = chance(.5); if (f) for (const r of a.b.arm) { r.pre = C.cast.pre.fold; r.tw = 1; } while (a.t < T) { if (chance(a.dt * .1)) a.lookAt({ x: a.p.x + rnd(-4, 4), y: a.p.y + pick([0, 1.5, 2.8]), z: a.p.z + rnd(-4, 4) }, rnd(2, 5)); yield; } for (const r of a.b.arm) r.tw = 0; if (chance(.4)) { a.usePhone(true); yield* a.sleep(rnd(8, 16)); a.usePhone(false); } a.stance = null; const q = X[++k % X.length]; yield* a.go(q[0] + rnd(-1, 1), q[1], q[2]); a.yT = a.yaw + rnd(-1.4, 1.4); yield* a.sleep(1.2); } }
// kids sitting on the floor against the wall with a phone
function* floorKid(a, T) { a.floor = true; a.fixed = true; a.b.seat = { y: .16, w: 0, free: true }; a.b.nolock = true; a.usePhone(true); for (;;) { if (chance(a.dt * .09)) a.lookUp(rnd(1, 3)); yield; } }
