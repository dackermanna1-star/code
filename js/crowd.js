// The people in the station: who is here, what they want, and how they get on with each other, the trains and you.
// Every person runs a small script (a generator) that yields once per frame; walking, looking, sitting and boarding are building blocks.
import * as THREE from '../vendor/three.module.min.js';
import { Body, J } from './people.js';
import { NF, AH, clamp, wrap, rnd, damp, cd, ease } from './motion.js';
import { Routes, LANES } from './routes.js';
import { CARL, DOORS, TRACKS } from './trains.js';
import { Things } from './things.js';
import { hand, phoneAt, pocketAt, lapAt, callAt } from './hands.js';
const { abs, min, max, sin, cos, hypot, atan2, floor, sqrt, exp, PI } = Math, V3 = THREE.Vector3, V4 = THREE.Vector4, pick = a => a[floor(Math.random() * a.length)], chance = p => Math.random() < p, dist = (a, b) => hypot(a.x - b.x, a.z - b.z), W3 = new V3();
// style in the roster -> whose walk it is, comfortable speed (m/s), stoop
const bv = new V3();
const PACKS = new Set(['marisol', 'hector', 'max', 'omar', 'eleni', 'tyrell']);   // backpacks: nothing to lean with
const GAIT = { neutral: ['a', 1.12], swing: ['e', 1.16], tired: ['tired', .92], heavy: ['d', .92], stiff: ['b', 1.06], old: ['d', .66, .20], slouch: ['pocket', 1.04], strut: ['c', 1.0], limp: ['limp', .72], rush: ['q', 1.36], proud: ['q', 1.22] };
const STEP = { s: 'foot_s', h: 'foot_h', b: 'foot_b', f: 'foot_f' };

export class Agent {
  constructor(C, i, look) {
    this.C = C; this.i = i; this.b = new Body(C.cast, i, look); this.m = this.b.m; this.p = new V3(); const g = GAIT[this.m.style] || GAIT.neutral, fem = this.m.sex === 'f' && (g[0] === 'a' || g[0] === 'e' || g[0] === 'c'); this.sty = fem ? 'f' : g[0]; this.walk = (fem ? min(g[1], 1.06) : g[1]) * rnd(.95, 1.05); { const n = C.lib.pace[this.sty] * this.m.L; this.walk = clamp(this.walk, n * .9, n * 1.2); } this.b.bend = g[2] || 0; this.tags = this.m.tags || []; this.vx = this.vz = 0; this.yaw = this.yT = rnd(-PI, PI); this.path = null; this.mt = 0; this.mode = 'idle'; this.t = rnd(0, 9); this.gz = { t: 0, tw: 0 }; this.train = null; this.dead = false; this.busy = 0; this.near = 99; this.zn = ''; this.nerve = rnd(.2, 1); this.fut = new Float32Array(12); this.nextCough = rnd(20, 160); this.stuck = 0; this.r = .27; this.dirn = 1; this.idleT = rnd(20, 60); this.wsT = rnd(2, 14); this.cool = 0; this.vs = this.walk; this.jt = 0;
    this.b.onStep = (s, k) => { if (this.d2p < 26) { const q = this.b.jw, o = (s ? J.foot_r : J.foot_l) * 3; C.snd.foot(STEP[this.m.shoe] || 'foot_s', this.p.x, this.p.y, this.p.z, k * (.55 + .45 * min(1.2, this.spd / 1.2)), !!this.train); } };
  }
  get spd() { return hypot(this.vx, this.vz); }
  run(gen) { this.gen = gen; return this; }
  // ---------------------------------------------------------------- per frame
  // this.p and this.yaw are where the person means to be; this.b.p and this.b.yaw are where the captured movement has actually taken the body
  update(dt) {
    this.dt = dt; this.t += dt; if (this.gen && this.gen.next().done) this.gen = null; if (this.dead) return; if (this.train) this.ride(dt); else if (!this.fixed) this.move(dt); this.gaze(dt); this.animate(dt);
  }
  // ---- walking the path: pure pursuit, slowing to a stop at the end, steering round people
  move(dt) {
    let tx = 0, tz = 0; const p = this.p, P = this.path; this.on = 0; this.cool -= dt;
    if (P) {
      const N = P.length; let k = this.pi, best = 1e9, bs = this.s; for (let i = k; i < min(N - 1, k + 3); i++) { const a = P[i], b = P[i + 1], l = P.c[i + 1] - P.c[i], ux = (b.x - a.x) / (l || 1), uz = (b.z - a.z) / (l || 1), t = clamp((p.x - a.x) * ux + (p.z - a.z) * uz, 0, l), d = hypot(a.x + ux * t - p.x, a.z + uz * t - p.z) + (i - k) * .05; if (d < best && P.c[i] + t >= this.s - .02) { best = d; bs = P.c[i] + t; this.pi = i; } if (P[i + 1].on && t < l - .03) break; }
      this.s = max(this.s, bs); const rem = P.c[N - 1] - this.s, seg = P[this.pi + 1]; this.on = seg.on ? 1 : 0; const la = this.on ? .45 : .65 + .5 * this.spd, q = this.along(this.s + la), dx = q.x - p.x, dz = q.z - p.z, d = hypot(dx, dz) || 1; let v = this.gs * (this.led || 1) * (this.on && seg.gate === undefined ? .66 : seg.gate !== undefined ? .75 : 1); v = min(v, sqrt(1.7 * max(0, rem - .02 - this.spd * .12)) + .05); if (rem < .09 || rem < .35 && this.stuck > .8) { this.path = null; this.arrived = true; v = 0; }
      // facing the wrong way: turn round first, and only then set off
      const off = wrap(atan2(dx, dz) - this.yaw); if (this.mode === 'idle' && this.b.vis && !this.tn && !this.ss && rem > .3 && abs(off) > 1.0) this.turn(off, 1.3); if (this.tn) v = this.tn.k > .72 ? v * .6 : 0; else v *= clamp(1.3 - abs(off) / 1.5, .25, 1);
      tx = dx / d * v; tz = dz / d * v; const v1 = v; if (seg.gate !== undefined && this.gate !== seg.gate) { this.gate = seg.gate; this.C.tap(this, seg.gate); }
      if (!this.on || seg.gate === undefined) { const a = this.C.steer(this, tx, tz); tx = a[0]; tz = a[1]; }
      // held up: stand and wait for a gap instead of creeping
      const w = hypot(tx, tz) / (v1 || 1); if (this.held) { if (w > .5 && (this.heldT -= dt) < 0) this.held = false; else tx = tz = 0; } else if (v1 > .1 && w < .3 && rem > .5 && !this.tn) { this.held = true; this.heldT = rnd(.3, .6); }
      const mv = hypot(this.vx, this.vz); if (mv < .12 && rem > .3 && !this.tn) this.stuck += dt; else this.stuck = max(0, this.stuck - dt * 2);
    } else { this.stuck = 0; this.held = false; this.C.yieldTo(this); }
    const v0 = this.spd, w = hypot(tx, tz), hl = w > v0 ? .24 : .17; cd(this, 'vx', tx, hl, dt); cd(this, 'vz', tz, hl, dt); if (P || this.spd > .06) { p.x += this.vx * dt; p.z += this.vz * dt; } this.C.solid(this); const sp = this.spd; if (P && this.mode === 'walk' && !this.tn && (sp > .2 || w > .2)) { const y = sp > .3 ? atan2(this.vx, this.vz) : atan2(tx, tz); this.yT = y; cd(this, 'yaw', this.yaw + wrap(y - this.yaw), .25, dt); } else { this.yaw_ = 0; if (!P) this.face(dt); }
    this.b.gy = this.C.ground(this);
  }
  // standing: a small change of interest is left to the eyes, head and shoulders; a big one is a few real steps round
  face() { if (this.tn || this.ss || this.seat || this.floor || this.mode === 'walk' || !this.b.vis) { if (!this.b.vis && !this.tn) this.yaw = this.yT; return; } const d = wrap(this.yT - this.yaw), a = abs(d); if (a > .78 || this.tight && a > .55) this.turn(d, this.tight ? 1.3 : 1.05); else if (this.tight && a > .16) this.ss = { x: 0, z: 0, y: d, t: 0, T: .55 + a * .7, k: 0 }; }
  turn(d, r = 1) {
    const L = this.C.lib, ids = L.set('turn', d > 0 ? 'L' : 'R'); let id = ids[0], bs = 1e9; for (const i of ids) { const c = L.clips[i], w = L.R[c.b * 3 + 2] - L.R[c.a * 3 + 2], e = abs(Math.log(clamp(abs(d), .3, 2.4) / abs(w))) + rnd(0, .25); if (e < bs) { bs = e; id = i; } }
    const c = L.clips[id], w = L.R[c.b * 3 + 2] - L.R[c.a * 3 + 2]; this.one = { r }; this.b.an.rate = r; this.b.an.rate_ = 0; this.plant(c.a, .26); this.tn = { s: clamp(d / w, .5, 1.42), k: 0, c };
  }
  along(s) { const P = this.path; s = min(s, P.c[P.length - 1]); let i = this.pi; while (i < P.length - 2 && P.c[i + 1] < s) i++; const a = P[i], b = P[i + 1], l = P.c[i + 1] - P.c[i], t = l ? clamp((s - P.c[i]) / l, 0, 1) : 1; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; }
  setPath(P, v) { P.c = [0]; for (let i = 1; i < P.length; i++) P.c.push(P.c[i - 1] + hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z)); this.path = P.length > 1 && P.c[P.length - 1] > .05 ? P : null; this.pi = 0; this.s = 0; this.gs = v || this.walk; this.arrived = !this.path; this.stuck = 0; this.gate = -1; this.held = false; if (this.path && this.mode === 'walk') this.mt = min(this.mt, .05); }
  // ---- aboard: same thing in the car's own coordinates
  ride(dt) {
    const T = this.train, d = T.T.dir; let tx = 0, tz = 0; this.cool -= dt; if (this.tp) { const q = this.tp[0], dx = q[0] - this.lx, dz = q[1] - this.lz, l = hypot(dx, dz); if (l < .10) { this.tp.shift(); if (!this.tp.length) { this.tp = null; } } else { let v = min(this.gs, l * 1.6 + (this.tp.length > 1 ? .6 : .10)); const w = this.C.dirW(T, dx, dz), off = wrap(atan2(w[0], w[1]) - this.yaw); if (this.mode === 'idle' && this.b.vis && !this.tn && !this.ss && l > .3 && abs(off) > 1.0) this.turn(off, 1.35); if (this.tn) v = this.tn.k > .72 ? v * .6 : 0; else v *= clamp(1.35 - abs(off) / 1.6, .3, 1); if (this.C.ahead(this, dx / l, dz / l)) v = 0; tx = dx / l * v; tz = dz / l * v; } }
    const p0 = this.p, o0 = this.o0 ||= new V3(), ox = o0.x, oz = o0.z; T.toWorld(0, 0, o0); if (this.fresh_ !== T) { this.fresh_ = T; } else this.b.carry(o0.x - ox, o0.z - oz); cd(this, 'lvx', tx, .17, dt); cd(this, 'lvz', tz, .17, dt); this.lx += this.lvx * dt; this.lz += this.lvz * dt; T.toWorld(this.lx, this.lz, p0); const w = this.C.dirW(T, this.lvx, this.lvz); this.vx = w[0]; this.vz = w[1];
    if (this.tp && this.mode === 'walk' && !this.tn && this.spd > .12) { this.yT = atan2(this.vx, this.vz); cd(this, 'yaw', this.yaw + wrap(this.yT - this.yaw), .25, dt); } else { this.yaw_ = 0; if (!this.fixed && !this.tp) this.face(dt); }
    const a = T.a || 0, j = T.v / 13 * .010; this.b.sx = (sin(this.t * 2.3 + this.i) * .6 + sin(this.t * 3.7 + this.i * 2) * .4) * j; this.b.sz = (cos(this.t * 1.7 + this.i) * .6 + sin(this.t * 3.1 + this.i) * .4) * j; const f = this.C.dirW(T, 1, 0), fw = f[0] * sin(this.yaw) + f[1] * cos(this.yaw); cd(this, 'sw', a * .05, .3, dt); if (!this.seat) this.b.bend = (GAIT[this.m.style]?.[2] || 0) + this.sw * fw;
  }
  // ---- eyes: something to look at, kept for a good few seconds
  gaze(dt) {
    const g = this.gz, l = this.b.look; g.t -= dt; if (g.hold) { const h = g.hold(); if (h) { l.x = h.x; l.y = h.y; l.z = h.z; l.tw = 1; return; } } if (g.t < 0) { this.C.interest(this, g); }
    if (g.a && !g.a.dead) { const q = g.a, dx = q.p.x - this.p.x, dz = q.p.z - this.p.z, d = hypot(dx, dz), o = abs(wrap(atan2(dx, dz) - this.b.yaw)); // somebody walking past is let go, not followed round like a camera
      if (o > 1.5 || q !== this.C.pl && d < 1.7 && hypot(q.vx, q.vz) > .5 && !(this.g && q.g === this.g)) g.a = null; else { l.x = q.p.x; l.z = q.p.z; l.y = q.eye ? q.eye() : q.p.y + 1.55; } }
    l.tw = (g.a || g.pt) && !this.asleep ? g.w : 0;
  }
  eye() { return this.p.y + (this.b.jw[J.head * 3 + 1] || 1.5) + .08; }
  lookAt(o, t = 2, w = 1) { const g = this.gz; g.t = t; g.w = w; if (o.p) { g.a = o; g.pt = 0; } else { g.a = null; g.pt = 1; const l = this.b.look; l.x = o.x; l.y = o.y; l.z = o.z; } }
  // ---------------------------------------------------------------- animation
  animate(dt) {
    const b = this.b, an = b.an, L = this.C.lib, LL = this.m.L, S = L.S, X = L.X, sp = this.spd, vis = b.vis, bp = b.p, far = hypot(this.p.x - bp.x, this.p.z - bp.z) > 1.3; if (!this.train) this.p.y = b.gy;
    if (!vis && this.far || far) { bp.copy(this.p); b.yaw = this.yaw; b.reset(); this.tn = this.ss = null; if (this.one && !this.fixed) { this.one = null; const f = this.onEnd; this.onEnd = null; f?.(); } if (!vis && this.far) { if (this.path || this.tp) { this.mode = 'walk'; this.mt = 0; } an.dt = dt; return; } }
    let go = this.mode === 'walk' ? !!(this.path && !this.held || this.tp) || sp > .14 || (this.cap || 0) > .42 && (this.lag = (this.lag || 0) + dt) < .9 : !!(this.path && !this.held || this.tp) && sp > .10 && (!this.tn || this.tn.k > .72); if (this.seat || this.floor || this.fixed) go = false; if (this.path || this.tp) this.lag = 0;
    if (go) {
      const st = this.gaitSty || this.sty, pace = (L.pace[st] || .9) * LL, on = this.mode === 'walk'; cd(this, 'vs', clamp(sp, .52 * this.walk, 1.7), .34, dt); const r = clamp(this.vs / pace, .45, 1.6), str = clamp(sqrt(r), .80, 1.13), rt = clamp(r / str, .80, 1.24); if (on) { cd(b, 'stride', str, .3, dt); cd(an, 'rate', rt, .3, dt); } else { b.stride = str; b.stride_ = 0; an.rate = rt; an.rate_ = 0; this.one = this.tn = this.ss = null; this.shift0(); } b.idle = false; b.quick = false; this.mt -= dt; const set = L.gait(st), c = an.clip, end = an.f > c.b - 3;
      if (!on || this.mt < 0 || end) {
        const q = this.q ||= new Float32Array(NF), i = floor(an.f) * NF; for (let j = 0; j < 15; j++) q[j] = X[i + j]; this.future(an.rate); const F = this.fut, cy = cos(b.yaw), sy = sin(b.yaw), kk = 1 / (LL * b.stride), dy0 = wrap(this.yaw - b.yaw);
        for (let t = 0; t < 3; t++) { const x = F[t * 4], z = F[t * 4 + 1], dy = F[t * 4 + 2] + dy0; q[15 + t * 2] = (x * cy - z * sy) * kk * S[15 + t * 2]; q[16 + t * 2] = (x * sy + z * cy) * kk * S[16 + t * 2]; q[21 + t * 2] = sin(dy) * S[21 + t * 2]; q[22 + t * 2] = cos(dy) * S[22 + t * 2]; }
        const keep = on && !end && set.includes(L.co[floor(an.f)]) ? floor(an.f) : -1, f = L.search(q, set, keep, 12, 0, this.t - this.jt < 1.1 ? 9 : 2.2); if (f >= 0 && f !== keep) { this.jt = this.t; const e = this.cv || [0, 0, 0]; an.rv[0] = e[0]; an.rv[1] = e[1]; an.rv[2] = e[2]; an.go(f, on ? .17 : .2, null, b.stride); } this.mode = 'walk'; this.mt = rnd(.34, .46);
      }
    } else {
      b.idle = !this.floor; if (this.mode === 'walk') { this.mode = 'idle'; this.settle(); this.vx_ = this.vz_ = 0; this.next(.34); this.wsT = rnd(1.5, 5); } if (an.fresh) this.next();
      // quiet clips are played forwards and back again at an easy pace, so nothing ever snaps to a new start
      const c = an.clip; if (this.one) cd(an, 'rate', this.one.r, .15, dt); else { if (an.f > c.b - 14) this.dirn = -1; else if (an.f < c.a + 14) this.dirn = 1; cd(an, 'rate', (this.slow || (this.seat ? .42 : .8)) * this.dirn, .30, dt); }
      // hands with nothing to do lie in the lap
      if (this.seat && !this.one) for (let s = 0; s < 2; s++) { const h = b.hand[s]; if (h.to === lapAt) h.tw = this.lapped || this.asleep ? 1 : 0; else if (this.lapped && !h.tw && h.w < .04 && !this.item?.both && this.item?.side !== s) { h.to = lapAt; h.hl = .4; h.tw = 1; h.pose = 'knee'; } } else for (const h of b.hand) if (h.to === lapAt && h.tw) { h.tw = 0; h.pose = 'relax'; }
      if (!this.floor && (this.idleT -= dt) < 0 && !this.one && !this.tn && !this.ss) { this.idleT = this.seat ? rnd(35, 110) : rnd(28, 80); this.next(this.seat ? .55 : .42); }
      if ((this.wsT -= dt) < 0) { this.wsT = rnd(9, 32); b.shiftTo = this.seat || this.one || this.tn ? 0 : pick([-1, 1, 1, -1, 0]) * rnd(.45, 1); }
    }
    const y0 = b.yaw, live = an.tick(dt), v = an.vel; let mx = 0, mz = 0, my = 0;
    if (!live) { if (go) this.mt = -1; else if (this.one) { this.one = null; this.tn = null; const f = this.onEnd; this.onEnd = null; f?.(); if (!this.one) this.next(.36); } else this.dirn = an.f > (an.clip.a + an.clip.b) / 2 ? -1 : 1; }
    // carry the body along with the capture, and let it drift back to where the person means to be
    { const g = (go ? b.stride : 1) * LL, cy = cos(y0), sy = sin(y0), tw = this.tn ? .6 : 1, k = this.fixed ? 0 : g * tw, cx = (v[0] * cy + v[1] * sy) * k, cz = (-v[0] * sy + v[1] * cy) * k, i = 1 / dt; my = this.fixed ? 0 : v[2] * (this.tn ? this.tn.s : 1); mx = cx; mz = cz; this.cap = hypot(cx, cz) * i; if (go && this.path) cd(this, 'led', clamp(this.cap / (this.gs * (this.on ? .66 : 1)), .84, 1.14), .4, dt); // their own rhythm sets the pace, within reason
      (this.cv ||= [0, 0, 0])[0] = v[0] * (go ? b.stride : 1) * i; this.cv[1] = v[1] * (go ? b.stride : 1) * i; this.cv[2] = v[2] * i; }
    if (this.fixed) { const e = this.fo ||= { x: bp.x - this.p.x, z: bp.z - this.p.z, y: wrap(y0 - this.yaw) }, k = exp(-6 * dt); e.x *= k; e.z *= k; e.y *= k; mx = this.p.x + e.x - bp.x; mz = this.p.z + e.z - bp.z; bp.x += mx; bp.z += mz; b.yaw = wrap(this.yaw + e.y); my = wrap(b.yaw - y0); }
    else if (go) { this.fo = null; const ox = this.p.x - bp.x - mx, oz = this.p.z - bp.z - mz, l = hypot(ox, oz), oy = wrap(this.yaw - y0 - my), k = 1 - exp(-dt * (1.5 + 14 * max(0, l - .13))); mx += ox * k; mz += oz * k; my = clamp(my + clamp(oy * (1 - exp(-dt * (2.4 + 5 * max(0, abs(oy) - .3)))), -2.2 * dt, 2.2 * dt), -3.4 * dt, 3.4 * dt); bp.x += mx; bp.z += mz; b.yaw = wrap(y0 + my); }
    else { this.fo = null;
      if (this.ss) { const s = this.ss; s.t += dt; const k = ease(s.t / s.T), e = k - s.k; s.k = k; mx += s.x * e; mz += s.z * e; my += (s.y || 0) * e; b.quick = true; if (s.t >= s.T) { this.ss = null; this.cool = rnd(2.5, 5); } } else b.quick = !!this.tn || this.nice > this.t;
      bp.x += mx; bp.z += mz; b.yaw = wrap(y0 + my); this.settle(); if (this.tn) this.tn.k = (an.f - this.tn.c.a) / (this.tn.c.f - 1);
    }
    { const i = 1 / dt, cy = cos(b.yaw), sy = sin(b.yaw), q = this.bv ||= [0, 0, 0]; q[0] = (mx * cy - mz * sy) * i / LL; q[1] = (mx * sy + mz * cy) * i / LL; q[2] = my * i; }
    const ty = this.train ? this.p.y : b.gy; if (abs(ty - bp.y) > .7) { bp.y = ty; bp.y_ = 0; } else cd(bp, 'y', ty, .05, dt); b.climb = this.stairs && !this.train && go ? bp.y_ || 0 : 0;
    if (this.back && b.vis) { const [x, z, nx, nz, bk] = this.back; b.at('spine_03', bv); b.tip = clamp(b.tip + ((bv.x - x) * nx + (bv.z - z) * nz - bk) / 1.15 * min(1, dt * 1.6), .04, .19); }   // tip back until the shoulders touch
    if (!vis) { b.reset(); return; } this.pd = (this.pd || 0) + dt; if (this.skip > 1 && b.lp && ++this.fr % this.skip) { b.tween(b.cx || 0, 0, b.cz || 0); b.cx = b.cz = 0; return; } const d = this.pd; this.pd = 0; if (this.stairs) this.stT = this.t + .9; b.pose(d, this.C.t, !this.train && this.stT > this.t ? this.gh ||= (x, z) => { const h = this.C.R.tread(x, z, this.p.y) - bp.y; return abs(h) > .45 ? 0 : h; } : null, this.skip);
  }
  // standing still, the person means to be exactly where their feet are
  settle() {
    const q = this.b.p; if (this.fixed) return; const R = this.C.R, g = this.last;
    if (!this.train && !this.free && !this.on && g && !R.cost(R.level(R.zone(q.x, this.b.gy ?? this.p.y, q.z)), q.x, q.z)) { const x = g.x - q.x, z = g.z - q.z, d = hypot(x, z); if (d < .7 && d > 1e-3) { const k = min(1, .28 * (this.dt || 0) / d); q.x += x * k; q.z += z * k; } }   // too close to something: shift the weight away from it and let the feet follow
     if (this.train) { [this.lx, this.lz] = this.train.toLocal(q); this.p.x = q.x; this.p.z = q.z; } else { this.p.x = q.x; this.p.z = q.z; } this.yaw = this.b.yaw; }
  shift0() { this.b.shiftTo = 0; this.wsT = rnd(4, 12); }
  // start a standing clip with its feet where the feet already are
  plant(f, hl) {
    const b = this.b, an = b.an, L = this.C.lib, T = b.ft, g = floor(f) * 6, F = L.FP, LL = this.m.L; if (an.fresh || !b.vis || !T || this.fixed) { if (this.bv) an.rv.fill(0); an.go(f, hl); return; }
    let x = (T[0][0] + T[1][0]) / 2 / LL - (F[g] + F[g + 3]) / 2, z = (T[0][2] + T[1][2]) / 2 / LL - (F[g + 2] + F[g + 5]) / 2; const l = hypot(x, z), m = l > .4 ? .4 / l : 1; x *= m; z *= m; const cy = cos(b.yaw), sy = sin(b.yaw); b.p.x += (x * cy + z * sy) * LL; b.p.z += (-x * sy + z * cy) * LL; an.rv.set(this.bv || [0, 0, 0]); an.go(f, hl, [x, z, 0]); this.settle();
  }
  // what the body will be doing in the next second, for the motion matcher
  future(rate) {
    let x = 0, z = 0, vx = this.vx, vz = this.vz, y = 0, s = this.s, k = 0; const F = this.fut, dt = .1; let t = 0; for (let i = 0; i < 3; i++) {
      const T = AH[i] / 30 / rate; while (t < T - 1e-4) { const h = min(dt, T - t); let tx = 0, tz = 0; if (this.path && !this.held) { const P = this.path, rem = P.c[P.length - 1] - s, q = this.along(s + .65 + .5 * hypot(vx, vz)), dx = q.x - this.p.x - x, dz = q.z - this.p.z - z, d = hypot(dx, dz) || 1, v = min(this.gs * (this.led || 1) * (this.on ? .66 : 1), sqrt(1.7 * max(0, rem)) + .02); tx = dx / d * v; tz = dz / d * v; if (this.dodge > 0) { const w = max(0, 1 - t * 1.4); tx = tx * (1 - w) + this.vx * w; tz = tz * (1 - w) + this.vz * w; } } else if (this.tp) { tx = vx; tz = vz; } const a = 1 - exp(-4 * h); vx += (tx - vx) * a; vz += (tz - vz) * a; x += vx * h; z += vz * h; s += hypot(vx, vz) * h; if (hypot(vx, vz) > .2) y += clamp(wrap(atan2(vx, vz) - this.yaw - y) * 4, -3, 3) * h; t += h; }
      F[i * 4] = x; F[i * 4 + 1] = z; F[i * 4 + 2] = y;
    }
  }
  // choose the next clip for standing or sitting still
  next(hl = .4) {
    const L = this.C.lib, an = this.b.an; let ids; const s = this.stance; this.one = this.tn = null; if (this.seat) { ids = this.asleep ? L.set('sit', 'lap') : this.phone || this.item?.both ? L.set('sit', 'thighs').concat(L.set('sit', 'cross'), L.set('sit', 'lap')) : L.set('sit', ''); } else if (this.floor) ids = L.set('floor', ''); else if (s === 'talk') ids = L.set('talk', ''); else if (s) ids = L.set('idle', s); else if (this.sty === 'tired' && chance(.5)) ids = L.set('idle', 'tired'); else { const A = L.set('stand', ''); this.mine ||= [0, 1, 2].map(() => pick(A)); ids = this.mine; } if (!ids.length) ids = L.set('stand', '');
    const now = L.co[floor(an.f)], O = ids.filter(i => i !== now), id = pick(O.length ? O : ids), c = L.clips[id]; if (this.seat || this.floor) { this.lapped = c.s === 'lap' || c.s === 'cross'; an.rv.fill(0); an.go(c.a + 2 + floor(rnd(0, max(1, c.f - 6))), this.floor ? .5 : hl); this.dirn = chance(.5) ? 1 : -1; return; }
    if (s === 'talk') { this.one = { r: rnd(.84, .95) }; an.rate = this.one.r; an.rate_ = 0; this.plant(c.a + floor(rnd(0, max(1, c.f - 200))), hl); return; }
    const q = this.q ||= new Float32Array(NF), i = (an.fresh ? c.a : floor(an.f)) * NF; for (let j = 0; j < NF; j++) q[j] = L.X[i + j]; for (let j = 15; j < 21; j++) q[j] = 0; for (const j of [21, 23, 25]) { q[j] = 0; q[j + 1] = L.S[j + 1]; } const f = L.search(q, [id], -1, 16, 16); this.dirn = 1; an.rate = max(.3, min(.8, an.rate)); an.rate_ = 0; this.plant(f < 0 ? c.a : f, hl);
  }
  clip(tag, sty = '', hl = .3, r = 1) { const L = this.C.lib, id = pick(L.set(tag, sty)); this.one = { r }; this.tn = null; this.b.an.rate = r; this.b.an.rate_ = 0; this.plant(L.clips[id].a, hl); return L.clips[id]; }
  // one deliberate step somewhere close by
  step(dx, dz) { if (this.fixed || this.seat || this.ss || this.tn) return false; const d = hypot(dx, dz); this.ss = { x: dx, z: dz, t: 0, T: .62 + d * 1.0, k: 0 }; return true; }
  // ---------------------------------------------------------------- building blocks
  *sleep(t, f) { const T = this.t + t; while (this.t < T) { if (f?.()) return true; yield; } return false; }
  *go(x, y, z, v, stop) {                                                            // walk somewhere; false if it proved impossible
    for (let k = 0; k < 4; k++) { while (!this.C.turn()) yield; const P = this.C.R.route(this.p, { x, y, z }); if (!P) return false; this.setPath(P, v); while (!this.arrived) { if (stop?.()) { this.path = null; return false; } if (this.stuck > 3.2) break; yield; } if (this.arrived) return true; this.path = null; yield* this.sleep(rnd(.4, 1.4)); } return false;
  }
  *straight(x, z, v = .6) {
    const dx = x - this.p.x, dz = z - this.p.z; if (hypot(dx, dz) < .5 && this.b.vis && this.mode === 'idle' && !this.train) { while (this.tn || this.ss) yield; if (this.step(x - this.p.x, z - this.p.z)) while (this.ss) yield; return; }
    this.setPath([{ x: this.p.x, y: this.p.y, z: this.p.z }, { x, y: this.p.y, z, on: 1 }], v); const T = this.t + 9; while (!this.arrived && this.stuck < 2 && this.t < T) yield; this.path = null;
  }
  *turnTo(y, tol = .2) { this.yT = wrap(y); const T = this.t + 5; this.tight = true; while ((this.tn || this.ss || this.mode === 'walk' || abs(wrap(this.yT - this.yaw)) > tol) && this.t < T) yield; this.tight = false; }
  *act(tag, sty, r = 1) { while (this.tn || this.ss) yield; if (this.path || this.mode === 'walk' || !this.b.vis) return; const c = this.clip(tag, sty, .42, r); let done = false; this.onEnd = () => { done = true; }; const T = this.t + c.f / 30 / r + 1; while (!done && this.t < T && !this.path) yield; this.onEnd = null; }
  // ---- things in the hands
  usePhone(on, side = this.item ? 1 - this.item.side : 1, call) {
    if (!on) side = this.phone?.side ?? side; if (!!this.phone === on || on && this.item?.both) return; const b = this.b, h = b.hand[side]; if (on) { this.pockets(false); this.phone = this.C.things.give(this, 'phone', side); h.to = call ? callAt : phoneAt; h.tw = 1; h.hl = .26; h.pose = 'phone'; b.call = !!call; if (call) { this.calling = 1; b.u.uGlow.value.w = 0; } else { h.tap = thumb(this.i * 1.7); this.gz.hold = () => this.glance > this.t ? null : b.at('middle_01_' + 'lr'[side], W3); } this.glance = 0; }
    else { h.tw = 0; h.pose = 'relax'; h.tap = null; this.phone.drop(); this.phone = null; this.calling = 0; b.talk = 0; this.gz.hold = null; this.gz.t = 0; b.u.uGlow.value.w = 0; }
  }
  // hands in pockets, arms folded: the stance is captured too, not only the arms
  pose(k, hl = .5) { if ((this.stance || null) === (k || null)) return; this.stance = k || null; if (!this.seat && !this.floor && this.mode === 'idle' && !this.tn && !this.ss && !(this.one && this.onEnd)) this.next(hl); }
  pockets(on) { const b = this.b; if (on && (this.item || this.phone || this.seat)) return; for (let s = 0; s < 2; s++) { const h = b.hand[s]; if (h.to && h.to !== pocketAt || this.item?.side === s || this.item?.both) continue; h.to = pocketAt; h.k = 3.5; h.hl = .3; h.tw = on ? 1 : 0; h.pose = on ? 'flat' : 'relax'; } if (on) this.pose('pocket'); else if (this.stance === 'pocket') this.pose(null); }
  // ---- seats
  *sit(s) {
    // come at the seat from the side, so sitting down is a quarter turn and not a pirouette
    s.by = this; const fx = sin(s.yaw), fz = cos(s.yaw), e = ((this.p.x - s.x) * fz - (this.p.z - s.z) * fx) > 0 ? 1 : -1; let ok = false; for (const [o, l] of [[.92, .55], [.92, 0]]) { const x = s.x + fx * o + fz * e * l, z = s.z + fz * o - fx * e * l; if (l && !this.C.R.free(x, s.fy, z)) continue; if (yield* this.go(x, s.fy, z)) { ok = true; break; } } if (!ok) { s.by = null; return false; }
    yield* this.straight(s.x + fx * .50, s.z + fz * .50, .6); if (hypot(s.x + fx * .5 - this.p.x, s.z + fz * .5 - this.p.z) > .34) { s.by = null; return false; } yield* this.turnTo(s.yaw, .3); yield* this.lower(s, this.p.x, this.p.z); return true;
  }
  *lower(s, x0, z0, local) {                                                           // sit down: the captured movement, carried back onto the seat
    while (this.tn || this.ss || this.mode === 'walk' && this.b.vis) yield; this.pockets(false); this.stance = null; const c = this.clip('down', '', .26, .9), b = this.b; x0 = local ? this.lx : this.p.x; z0 = local ? this.lz : this.p.z; const st = b.seat = { y: s.h + .125 + (this.m.bulk ? .02 : 0), w: 0 }; b.idle = true; this.fixed = true; const bb = b.bend, y0 = this.yaw, T = c.f / 30 / .9; let t = 0; this.onEnd = () => { }; this.seat = s;
    while (t < T) { t += this.dt; const k = clamp(t / T, 0, 1), q = ease(k), u = clamp((k - .15) / .75, 0, 1); st.w = ease(u); b.bend = bb - .26 * sin(PI * k); if (local) { this.lx = x0 + (s.x - x0) * q; this.lz = z0 + (s.z - z0) * q; } else { this.p.x = x0 + (s.x - x0) * q; this.p.z = z0 + (s.z - z0) * q; } this.yaw = y0 + wrap(s.yaw - y0) * q; yield; } this.onEnd = null; b.bend = bb; this.yaw = this.yT = s.yaw; st.w = 1; this.next(.5);
  }
  *rise(local) {
    const s = this.seat, b = this.b; if (!s) return; const rr = .84, c = this.clip('up', '', .28, rr), T = c.f / 30 / rr, d = .44; let t = 0; this.onEnd = () => { }; const x0 = local ? this.lx : this.p.x, z0 = local ? this.lz : this.p.z, ax = local ? s.ux : sin(s.yaw), az = local ? s.uz : cos(s.yaw);
    while (t < T) { t += this.dt; const k = clamp(t / T, 0, 1), q = ease(k), u = clamp((k - .15) / .7, 0, 1); b.seat.w = 1 - ease(u); if (local) { this.lx = x0 + ax * d * q; this.lz = z0 + az * d * q; } else { this.p.x = x0 + ax * d * q; this.p.z = z0 + az * d * q; } yield; } this.onEnd = null; b.seat = null; this.seat = null; s.by = null; this.fixed = false;  this.settle(); this.next(.36);
  }
  // ---- passing the time: small believable things, one at a time and none of them hurried, until `until` says stop
  *loiter(until, yaw, o = {}) {
    let first = true; const free = () => !this.seat && !this.item && !this.phone; if (this.stance !== 'folded') this.pose(null); while (!until()) {
      const r = Math.random(), ph = this.tags.includes('phone'), T = this.t + rnd(12, 36); if (yaw !== undefined && !this.seat && (first || chance(.22))) this.yT = wrap(yaw() + rnd(-.5, .5)); if (first) { first = false; yield* this.sleep(rnd(1, 4), until); if (until()) break; }
      if (this.item?.kind === 'paper') { yield* this.sleep(rnd(12, 30), until); if (chance(.5)) { this.lookUp(rnd(2, 5)); this.C.snd.at('paper', this.p.x, this.p.y + 1.2, this.p.z, .16, { ref: 1 }); } }
      else if (r < (ph ? .58 : .27) && !this.item?.both) { this.pose(null); this.usePhone(true); const e = this.t + rnd(20, 70); while (this.t < e && !until()) { if (chance(this.dt * .05)) this.lookUp(rnd(1.8, 5)); yield; } if (chance(.55) || until()) { this.usePhone(false); yield* this.sleep(rnd(3, 9), until); } }
      else if (r < .33 && !this.item && !this.seat) { this.usePhone(false); this.usePhone(true, 1, true); const e = this.t + rnd(18, 50); let n = rnd(1, 3); while (this.t < e && !until()) { if ((n -= this.dt) < 0) { this.b.talk = this.b.talk ? 0 : 1; n = this.b.talk ? rnd(1.5, 5) : rnd(1.5, 6); } yield; } this.usePhone(false); yield* this.sleep(rnd(2, 6), until); }
      else if (r < .55 && free()) { this.pockets(true); yield* this.sleep(rnd(18, 55), until); if (chance(.6)) this.pockets(false); }
      else if (r < .64 && free()) { this.pockets(false); this.pose('folded'); yield* this.sleep(rnd(18, 50), until); this.pose(null); }
      else if (r < .80 && o.lean && !this.seat && !this.phone && (yield* this.lean(until))) { yield* this.sleep(rnd(2, 6), until); }
      else if (r < .84 && free()) { this.pockets(false); yield* this.sleep(rnd(1.5, 4), until); if (!until()) yield* this.act(pick(['cold', 'yawn', 'palm']), '', .92); yield* this.sleep(rnd(6, 14), until); }
      else if (r < .91 && !this.seat && !this.calling && o.peer) { this.usePhone(false); this.pockets(false); yield* o.peer(this, until); yield* this.sleep(rnd(5, 14), until); }
      else { if (this.phone) this.usePhone(false); if (this.item?.kind === 'cup' && chance(.5)) this.sipT = this.t; while (this.t < T && !until()) yield; }
    } if (this.phone) this.usePhone(false); this.pockets(false); this.pose(null);
  }
  // a shoulder blade against the nearest column, feet a little out in front
  *lean(until) {
    const C = this.C, p = this.p, y0 = p.y; let b = null, bs = 6.5; if (this.seat || PACKS.has(C.cast.names[this.i]) || this.train) return false; for (const q of C.posts()) { if (abs(q.y - y0) > .3) continue; const d = dist(q, p); if (d > bs) continue; if (C.A.some(o => o !== this && !o.dead && abs(o.p.y - y0) < 1 && (dist(o.p, q) < .7 || o.post === q))) continue; const e = d + rnd(0, 2.5); if (e < bs) { bs = e; b = q; } }
    if (!b) return false; this.post = b; const nx = sin(b.yaw), nz = cos(b.yaw), D = this.m.bulk ? .335 : .295; this.usePhone(false); this.pockets(false); this.pose(null);
    if (!(yield* this.go(b.x + nx * .42, y0, b.z + nz * .42)) || until()) { this.post = null; return false; } this.free = true; yield* this.turnTo(b.yaw, .18); { const x = b.x + nx * D - p.x, z = b.z + nz * D - p.z; if (hypot(x, z) < .5 && this.step(x, z)) while (this.ss) yield; } if (dist(p, { x: b.x + nx * D, z: b.z + nz * D }) > .12) { this.free = false; this.post = null; return true; }
    this.cool = 1e9; const b0 = this.b.bend; this.nice = this.t + 1.1; yield* this.sleep(.5); this.b.bend = .13; this.b.tip = .13; this.back = [b.x, b.z, nx, nz, this.m.bulk ? .135 : .080]; yield* this.sleep(1.6); const r = Math.random(), ph = !this.item; if (ph && r < .5) this.usePhone(true); else if (ph && r < .78) this.pockets(true); else if (ph) this.pose('folded'); const e = this.t + rnd(35, 110); while (this.t < e && !until()) { if (this.phone && chance(this.dt * .05)) this.lookUp(rnd(2, 5)); yield; }
    this.usePhone(false); this.pockets(false); this.pose(null); this.back = null; this.b.tip = 0; this.b.bend = b0; this.cool = 0; yield* this.sleep(.75); this.free = false; this.post = null; return true;
  }
  lookUp(t) { this.glance = this.t + t; this.gz.t = 0; this.up = t; }
}
// thumbs on a phone: a swipe now and then, a burst of typing, and long stretches of just reading
const thumb = ph => (t, j) => { const T = t + ph * 3.1, k = floor(T / 3.4), u = T - k * 3.4, h = n => { const x = sin(n * 127.1 + ph * 311.7) * 43758.5453; return x - floor(x); }, w = h(k), a = j ? .10 : .15; if (w < .45) return 0; if (w < .85) { const s = clamp((u - h(k + .5) * 2) / .55, 0, 1); return a * 1.3 * sin(PI * s) ** 2; } const e = clamp(u / .4, 0, 1) * clamp((3.2 - u) / .4, 0, 1); return a * .8 * e * max(0, sin(u * 13 + 2 * sin(u * 2.3))); };
export class Crowd {
  constructor(cast, W, nav, trains, props, snd, J_, scene) {
    Object.assign(this, { cast, W, nav, trains, props, snd, geo: J_, scene, lib: cast.lib }); this.R = new Routes(nav); this.A = []; this.t = 0; this.by = Object.fromEntries(trains.map(t => [t.T.id, t])); this.things = new Things(this); this.seats = this.benches(); this.spots = []; this.doors = new Map(); this.groups = []; this.budget = 0; this.flow = rnd(4, 10); this.frame = 0; this.pl = { p: new V3(), vx: 0, vz: 0, eye: () => this.eyeY }; this.look = new V3(0, 0, -1); this.used = new Map(); this.max = 40;
    // roll of places worth standing against
    this.P = { street: [[45.1, 8.84, 7], [45.1, 8.84, -7]] };
  }
  get S() { return this.trains; }
  // the sides of columns a person could put their back against without standing in the way
  posts() {
    if (this.posts_) return this.posts_; const L = this.posts_ = []; for (const y of [0, 4.42, -9.1]) for (const b of this.nav.B) { if (b[2] > y + .15 || b[3] < y + 1.8 || max(b[1] - b[0], b[5] - b[4]) > .6 || min(b[1] - b[0], b[5] - b[4]) < .3) continue; const cx = (b[0] + b[1]) / 2, cz = (b[4] + b[5]) / 2; for (const [nx, nz, h] of [[1, 0, (b[1] - b[0]) / 2], [-1, 0, (b[1] - b[0]) / 2], [0, 1, (b[5] - b[4]) / 2], [0, -1, (b[5] - b[4]) / 2]]) { const x = cx + nx * h, z = cz + nz * h; if (![.44, .7, 1].every(k => this.R.free(x + nx * k, y, z + nz * k))) continue; if (!y && abs(z + nz * .4) < 5.1) continue; L.push({ x, y, z, yaw: atan2(nx, nz) }); } } return L;
  }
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
    const p = a.p, tp = a.tp && a.mode === 'walk', mv = !!a.path && !a.held || tp; for (const o of this.around(a)) { const dx = p.x - o.p.x, dz = p.z - o.p.z, d = hypot(dx, dz), r = tp ? .36 : a.g && a.g === o.g ? .40 : .46; if (d >= r || d < 1e-4) continue; if (mv) { const nx = dx / d, nz = dz / d, inw = min(0, a.vx * nx + a.vz * nz), k = -inw * a.dt * clamp((r - d) / .06, 0, 1) + (r - d) * min(1, (d < .36 ? 9 : 4) * a.dt); p.x += nx * k; p.z += nz * k; } else if (d < .37 && a.cool < 1.6 && !(o.path && !o.held && o !== this.pl)) { const k = (.50 - d) / d; if (this.R.cost(this.R.level(this.R.zone(p.x, a.b.gy ?? p.y, p.z)), p.x + dx * k, p.z + dz * k)) a.step(dx * k, dz * k); a.cool = 2; } }
    if (!a.on) { const l = this.R.level(this.R.zone(p.x, a.b.gy ?? p.y, p.z)); if (!a.free && !this.R.cost(l, p.x, p.z)) { const g = a.last; if (g && dist(g, p) < 1) { const q = { x: g.x, z: p.z }, r = { x: p.x, z: g.z }; if (this.R.cost(l, r.x, r.z)) { p.z = g.z; a.vz *= .5; } else if (this.R.cost(l, q.x, q.z)) { p.x = g.x; a.vx *= .5; } else { p.x = g.x; p.z = g.z; a.vx *= .5; a.vz *= .5; } } } else a.last = { x: p.x, z: p.z }; } else a.last = { x: p.x, z: p.z };
  }
  around(a) { return a.nb || []; }
  // neighbours, refreshed a few times a second
  scan(a) { const L = [], p = a.p; for (const o of this.A) if (o !== a && !o.dead && abs(o.p.y - p.y) < 1.2 && !o.train === !a.train) { const d = dist(o.p, p); if (d < 4.2) { L.push(o); if (o.ob) L.push(o.ob); } } if (this.plOn && abs(this.pl.p.y - p.y) < 1.2 && dist(this.pl.p, p) < 4.5) L.push(this.pl); a.nb = L; }
  // sampled velocity obstacles: the cheapest velocity near the one we want that hits nobody soon.  Seen well ahead, chosen a few times a second, and eased into
  steer(a, tx, tz) {
    const N = this.around(a), v = hypot(tx, tz), w = a.so ||= { an: 0, sp: 1, a: 0, s: 1 }; if (v < .05) return [tx, tz]; if ((a.sk = (a.sk || 0) - a.dt) < 0) {
      a.sk = rnd(.20, .28); const p = a.p, l = this.R.level(this.R.zone(p.x, a.b.gy ?? p.y, p.z)), tight = a.on || !this.R.cost(l, p.x, p.z); let best = 1e9; if (!N.length) { w.an = 0; w.sp = 1; } else { const an0 = w.an, sp0 = w.sp; for (const an of [0, .14, -.14, .30, -.30, .52, -.52, .82, -.82, 1.2, -1.2]) for (const sp of [1, .72, .45, 0]) {
        const c = cos(an), s = sin(an), vx = (tx * c - tz * s) * sp, vz = (tx * s + tz * c) * sp; let e = abs(an) * .9 + (an < 0 ? .05 : 0) + (1 - sp) * 1.25 + abs(an - an0) * .45 + abs(sp - sp0) * .3;
        for (const o of N) { const mate = a.g && o.g === a.g; const dx = o.p.x - p.x, dz = o.p.z - p.z, rx = vx - o.vx, rz = vz - o.vz, R = o === this.pl ? .70 : mate ? .46 : .62, A_ = rx * rx + rz * rz, B = dx * rx + dz * rz, C_ = dx * dx + dz * dz - R * R; if (C_ < 0) { if (B > 0) e += 3; continue; } if (B <= 0 || A_ < 1e-4) continue; const D = B * B - A_ * C_; if (D <= 0) continue; const t = (B - sqrt(D)) / A_; if (t < 3.2) e += (3.2 - t) * 1.35; }
        if (!tight && sp) for (const t of [.35, .8]) if (!this.R.cost(l, p.x + vx * t, p.z + vz * t)) e += t < .5 ? 4 : 1.4; if (e < best) { best = e; w.an = an; w.sp = sp; }
      } } }
    cd(w, 'a', w.an, .26, a.dt); cd(w, 's', w.sp, .26, a.dt); a.dodge = abs(w.a) > .06 || w.s < .92 ? 1 : 0; const c = cos(w.a), s = sin(w.a); return [(tx * c - tz * s) * w.s, (tx * s + tz * c) * w.s];
  }
  // somebody is coming straight at a person who is standing: one clear step aside, and then they stay there
  yieldTo(a) {
    if (a.seat || a.fixed || !a.nb || a.cool > 0 || a.ss || a.tn || a.mode === 'walk' || !a.b.vis) return; for (const o of a.nb) { if (a.g && o.g === a.g || o.held) continue; const v = hypot(o.vx, o.vz); if (v < .3) continue; const dx = a.p.x - o.p.x, dz = a.p.z - o.p.z, d = hypot(dx, dz), ux = o.vx / v, uz = o.vz / v, al = dx * ux + dz * uz, la = -dx * uz + dz * ux; if (al < .1 || al > (o === this.pl ? 1.25 : .95) || abs(la) > .42) continue; const g = la >= 0 ? 1 : -1, l = this.R.level(this.R.zone(a.p.x, a.p.y, a.p.z)); for (const q of [g, -g]) { const m = .52 - q * la, x = -uz * q * m + ux * .08, z = ux * q * m + uz * .08; if (m > .75 || !this.R.cost(l, a.p.x + x, a.p.z + z) || a.nb.some(n => n !== o && hypot(n.p.x - a.p.x - x, n.p.z - a.p.z - z) < .5)) continue; a.step(x, z); if (o === this.pl && chance(.7)) a.lookAt(this.pl, rnd(1, 2)); return; } a.cool = 1; return; }
  }
  ahead(a, dx, dz) { for (const o of this.A) if (o !== a && o.train === a.train && !o.seat) { const ex = o.lx - a.lx, ez = o.lz - a.lz, d = hypot(ex, ez); if (d < .62 && d > .01 && (ex * dx + ez * dz) / d > .75 && (o.tp || !a.tpx)) return a.stuckT = (a.stuckT || 0) + a.dt, a.stuckT < 2.5; } if (this.pl.train === a.train) { const l = this.pl, ex = l.lx - a.lx, ez = l.lz - a.lz, d = hypot(ex, ez); if (d < .6 && (ex * dx + ez * dz) / d > .7) return a.stuckT = (a.stuckT || 0) + a.dt, a.stuckT < 3; } a.stuckT = 0; return false; }
  dirW(T, x, z) { const t = T.T, d = t.dir; return t.zone === 'S' ? [x * d, z * d] : d > 0 ? [-z, x] : [z, -x]; }
  // you cannot walk through anyone
  bump(pl) {
    if (pl.focus) return; for (const a of this.A) { if (abs(a.p.y - pl.p.y) > 1.1 || a.dead) continue; const R = a.seat || a.floor ? .34 : .40; if (a.ob && !pl.train) { const dx = pl.p.x - a.ob.p.x, dz = pl.p.z - a.ob.p.z, d = hypot(dx, dz); if (d < .46 && d > 1e-3) { const k = (.46 - d) / d, q = { x: pl.p.x + dx * k, y: pl.p.y, z: pl.p.z + dz * k }; this.nav.push(q, .27); if (this.nav.height(q.x, q.z, pl.p.y) !== null) { pl.p.x = q.x; pl.p.z = q.z; } } } if (pl.train) { if (a.train !== pl.train) continue; const dx = pl.lx - a.lx, dz = pl.lz - a.lz, d = hypot(dx, dz), r = a.seat ? .30 : .38; if (d < r && d > 1e-3) { const k = (r - d) / d, x = pl.lx + dx * k, z = pl.lz + dz * k; if (pl.train.walk(x, z)) { pl.lx = x; pl.lz = z; } else if (pl.train.walk(x, pl.lz)) pl.lx = x; else if (pl.train.walk(pl.lx, z)) pl.lz = z; } }
      else if (!a.train) { const dx = pl.p.x - a.b.p.x, dz = pl.p.z - a.b.p.z, d = hypot(dx, dz); if (d < R && d > 1e-3) { const k = (R - d) / d, q = { x: pl.p.x + dx * k, y: pl.p.y, z: pl.p.z + dz * k }; this.nav.push(q, .27); if (this.nav.height(q.x, q.z, pl.p.y) !== null) { pl.p.x = q.x; pl.p.z = q.z; } } } }
  }
  tap(a, g) { this.props.pass?.(g, a.p.x > 21.336 ? -1 : 1, a); }
  // ---------------------------------------------------------------- what catches the eye
  interest(a, g) {
    g.t = rnd(4, 11); g.w = rnd(.6, 1); g.a = null; g.pt = 0; const p = a.p, l = a.b.look, pd = this.plOn ? dist(this.pl.p, p) : 99, yw = a.b.yaw, seen = q => { const dx = q.p.x - p.x, dz = q.p.z - p.z, d = hypot(dx, dz); return d > 1.5 && abs(wrap(atan2(dx, dz) - yw)) < .95; }; if (a.asleep) return; if (a.up) { g.t = a.up; a.up = 0; }
    // you, if you stand close or stare
    if (pd < 3.2 && abs(this.pl.p.y - p.y) < 1) { const s = this.stare === a ? .8 : pd < 1.4 ? .5 : .2; if (chance(s)) { g.a = this.pl; g.t = this.stare === a ? rnd(2, 4.5) : rnd(1.2, 2.4); if (a.nerve < .4 && chance(.5)) { g.a = null; g.pt = 1; l.x = p.x + sin(a.yaw) * 3; l.z = p.z + cos(a.yaw) * 3; l.y = p.y + .3; } return; } }
    if (a.g && a.nb && !a.path && chance(.78)) { const q = a.g.speaker && a.g.speaker !== a ? a.g.speaker : pick(a.g.m.filter(o => o !== a)); if (q) { g.a = q; return; } }
    // a train pulling in
    for (const T of this.trains) if (T.state === 'in' && T.s > -190 && (T.T.zone === 'F') === p.y < -6 && !a.train && p.y < 2) { if (chance(.75)) { const x = T.axis + 78 * T.T.dir; g.pt = 1; l.y = p.y + 1.5; if (T.T.zone === 'F') { l.x = T.T.off; l.z = x; } else { l.x = x; l.z = T.T.off; } g.t = rnd(3, 6); return; } }
    // walking, you mostly watch where you are going
    if (a.path) { if (chance(.8)) return; g.pt = 1; g.t = rnd(1.4, 2.8); g.w = rnd(.5, .8); const y = yw + pick([-1, 1]) * rnd(.3, .8), d = rnd(5, 9); l.x = p.x + sin(y) * d; l.z = p.z + cos(y) * d; l.y = p.y + pick([1.4, 1.6, 2.3]); return; }
    if (chance(.25)) return; if (a.nb?.length && chance(.3)) { const q = pick(a.nb.filter(o => o !== this.pl && seen(o))); if (q) { g.a = q; g.t = rnd(1.6, 3.6); g.w = rnd(.5, .8); return; } }
    if (a.wait && chance(.45)) { const T = a.wait, d = -T.T.dir; g.pt = 1; l.y = p.y + 1.4; if (T.T.zone === 'F') { l.x = T.T.off; l.z = p.z + d * 30; } else { l.x = p.x + d * 30; l.z = T.T.off; } g.t = rnd(3, 7); return; }
    if (!a.path && chance(.3)) { const c = this.geo.screens.filter(s => abs(s.c[1] - p.y - 2.6) < 1.6).sort((u, v) => hypot(u.c[0] - p.x, u.c[2] - p.z) - hypot(v.c[0] - p.x, v.c[2] - p.z))[0]; if (c && hypot(c.c[0] - p.x, c.c[2] - p.z) < 14) { g.pt = 1; [l.x, l.y, l.z] = c.c; return; } }
    if (!a.path) { g.pt = 1; const y = a.yaw + rnd(-.8, .8), d = rnd(3, 9); l.x = p.x + sin(y) * d; l.z = p.z + cos(y) * d; l.y = p.y + pick([.4, 1.1, 1.5, 1.6, 2.2]); }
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
  // no pole free: wherever in the vestibule is furthest from everybody else
  gap(T, k, cx) { const O = this.A.filter(a => a.train === T && !a.seat && abs(a.lx - cx) < 4); let b = null, bs = -1; for (let i = 0; i < 14; i++) { const x = cx + rnd(-3.2, 3.2), z = rnd(-.22, .22), d = min(3, ...O.map(a => hypot((a.stand?.x ?? a.lx) - x, (a.stand?.z ?? a.lz) - z))) - abs(x - cx) * .08; if (d > bs) { bs = d; b = { x, z, px: cx, kind: 'free', k }; } } return b; }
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
      a.p.set(s.x, s.y, s.z); a.b.gy = s.y; a.yaw = a.yT = F ? atan2(T.T.off - s.x, 0) : atan2(0, T.T.off - s.z); this.kit(a); a.run(commuter(a, T, s)); return a;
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
    if ((this.flow -= dt) < 0) { this.flow = rnd(4, 12); const free = this.max + 6 - this.A.filter(a => !a.train).length, q = this.portal(); if (free > 0 && q && this.cast.free.length > 8 && !this.A.some(o => o.p.y > 7 && hypot(o.p.x - q[0], o.p.z - q[2]) < 1.3)) { const a = this.make(this.who((m, j) => !this.A.some(o => o.i === j)), [q[0] + rnd(-.5, .5), q[1], q[2] + rnd(-.6, .6)]); a.common = 1; a.yaw = a.yT = -PI / 2; this.kit(a); a.run(commuter(a, pick(this.trains))); } }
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
    if (G.quiet) { if (G.speaker) hush(G.speaker); G.speaker = null; return; } G.t -= dt; if (G.t > 0 || G.m.length < 2) return; const o = G.speaker; if (o) hush(o); if (o && chance(.4)) { G.speaker = null; G.t = rnd(1.5, 6); return; } const a = pick(G.m.filter(q => q !== o)); G.speaker = a; G.t = rnd(4, 11); a.b.talk = 1; if (chance(.7)) a.say = true; for (const m of G.m) if (m !== a && chance(.85)) m.lookAt(a, G.t); a.lookAt(pick(G.m.filter(q => q !== a)), rnd(3, 6)); if (a.d2p < 16) this.snd.at(pick(['voices0', 'voices1', 'voices2']), a.p.x, a.p.y + 1.5, a.p.z, .20, { ref: 1.3, roll: 1.5, wet: .5, seg: [rnd(.1, 2), G.t * .9], rate: a.m.sex === 'f' ? 1.06 : .97 });
  }
}
function hush(a) { a.b.talk = 0; a.say = false; }

// ================================================================== lives
// someone on their way somewhere: down from the street, wait, board, ride off
function* commuter(a, T, s, seat) {
  const C = a.C; a.dest = T; if (seat) { place(a, seat); yield* waitSeated(a, T); } if (!s) { if (!seat && chance(weary(a) ? .45 : .2)) { const L = C.seats.filter(q => !q.by && q.fy < -6 === (T.T.zone === 'F') && (T.T.zone === 'F' || q.z > 0 === T.T.off > 0)); if (L.length) { const q = pick(L); if (yield* a.sit(q)) yield* waitSeated(a, T); } } const nx = a.p.y > 3 ? { x: pick([-36, 5]) + rnd(-14, 14), z: 0 } : a.p; s = C.spot(T, T.T.zone === 'F' ? { x: 0, z: pick([-14, 14]) + rnd(-14, 14) } : nx, a); if (!s) { yield* leave(a); return; } }
  let tire = a.t + (weary(a) ? rnd(5, 45) : rnd(15, 160));
  for (;;) {
    if (dist(a.p, s) > .4 || abs(a.p.y - s.y) > .5) { const ph = a.tags.includes('phone') && chance(.35); if (ph) { a.gaitSty = 'neutral'; a.usePhone(true); } const ok = yield* a.go(s.x, s.y, s.z); if (ph) { a.usePhone(false); a.gaitSty = null; } if (!ok) { yield* leave(a); return; } }
    a.wait = T; const F = T.T.zone === 'F', yaw = () => F ? atan2(T.T.off - a.p.x, 0) : atan2(0, T.T.off - a.p.z), here = () => T.state === 'dwell' && T.open > .85 && T.t < T.dwell - 9 || a.wantAway, far = () => T.state === 'gone' || T.state === 'out'; let q = null; const rest = () => a.t > tire && !a.free && !a.g && far() && (!!(q = bench(a)) || (tire = a.t + 12, false)); yield* a.loiter(() => here() || rest(), yaw, { peer: peerDown(T, s), lean: true }); if (q) { tire = a.t + rnd(60, 200); if (!q.by && (yield* a.sit(q))) yield* waitSeated(a, T); continue; } if (yield* board(a, T, s)) return; yield* a.sleep(rnd(1, 3)); if (chance(.4)) yield* a.act('shrug', '');
  }
}
const weary = a => a.tags.some(t => t === 'sit' || t === 'tired' || t === 'bags') || a.m.style === 'old';
// the nearest free place on a bench, leaving a gap to strangers when there is a choice
function bench(a) { let b = null, bs = 13; for (const q of a.C.seats) { if (q.by || abs(q.fy - a.p.y) > .6) continue; let d = dist(q, a.p) + rnd(0, 2); for (const o of a.C.seats) if (o.by && dist(o, q) < .75) d += 5; if (d < bs) { bs = d; b = q; } } return b; }
// lean out and look down the tunnel for headlights
const peerDown = (T, s) => function* (a, until) { const d = -T.T.dir, F = T.T.zone === 'F', out = .34, sx = a.p.x, sz = a.p.z, tx = F ? sx + Math.sign(T.T.off - sx) * out : sx, tz = F ? sz : sz + Math.sign(T.T.off - sz) * out; if (T.state === 'dwell') return; a.lookAt(F ? { x: T.T.off, y: a.p.y + 1.3, z: sz + d * 40 } : { x: sx + d * 40, y: a.p.y + 1.3, z: T.T.off }, 9); a.yT = F ? atan2(T.T.off - sx, d * 1.2) : atan2(d * 1.2, T.T.off - sz); a.free = true; yield* a.straight(tx, tz, .45); const b0 = a.b.bend; a.b.lean = 1; a.b.bend = b0 + .15; for (const T0 = a.t + rnd(3.5, 7); a.t < T0 && !until();) yield; a.b.bend = b0; a.b.lean = 0; yield* a.sleep(.5); yield* a.straight(sx, sz, .45); a.free = false; };
function place(a, s) { s.by = a; a.seat = s; a.fixed = true; a.p.set(s.x, s.fy, s.z); a.b.gy = s.fy; a.yaw = a.yT = s.yaw; a.b.seat = { y: s.h + .125 + (a.m.bulk ? .02 : 0), w: 1 }; }
function* waitSeated(a, T) { const F = T.T.zone === 'F'; a.wait = T; const here = () => T.state === 'in' && T.s > -60 || T.state === 'dwell' && T.t < 8; yield* a.loiter(() => here() && a.t > 3); yield* a.sleep(rnd(0, 1.5)); yield* a.rise(); }
// onto the train: stand aside for people getting off, then file in, find a seat or a pole
function* board(a, T, s) {
  const C = a.C; let D = C.door(T, s.k, s.d); if (T.state !== 'dwell' || T.open < .8) return false; const cx = (4.5 - s.k) * CARL + s.d, sd = T.T.side, w = C.atStop(T, cx, sd * 1.95); while (D.out > 0 && T.t < T.dwell - 7.5) yield; yield* a.sleep(rnd(0, .5)); a.free = true;
  yield* a.straight(w.x, w.z, .95); while (D.by && D.by !== a && !D.by.dead && T.t < T.dwell - 6) yield; if (T.state !== 'dwell' || T.open < .9 || T.t > T.dwell - 5.6) { a.free = false; const b = C.atStop(T, cx + s.sg * 1.2, sd * 2.6); yield* a.straight(b.x, b.z, .8); return false; }
  D.by = a; const l = T.toLocal(a.p); a.train = T; a.lx = l[0]; a.lz = l[1]; a.path = null; a.free = false; a.wait = null; C.spots = C.spots.filter(q => q.a !== a); a.gs = 1.05; a.tp = [[cx, sd * 1.35], [cx + s.sg * .30, sd * .62]]; const S = C.carSeats(T).filter(q => q.k === s.k && !q.by && abs(q.u - s.d) < 5), gap = S.filter(q => !C.carSeats(T).some(o => o.by && o.k === q.k && o.z === q.z && abs(o.x - q.x) < .5)), seat = chance(.72) ? (gap.length ? pick(gap) : S.length ? pick(S) : null) : null; if (seat) seat.by = a; const st = seat ? null : C.pole(T, s.k) || C.gap(T, s.k, cx); a.stand = st;
  while (a.tp) { if (D.by === a && a.lz * sd < .95) D.by = null; yield; } if (D.by === a) D.by = null; yield* rider(a, seat, st, false, true); return true;
}
// aboard: settle, ride, and maybe get off here
function* rider(a, seat, st, off, walked) {
  const C = a.C, T = a.train, sd = T.T.side; a.gs = .9;
  if (seat) { if (walked) { a.tp = [[seat.x + (seat.x > a.lx ? -.0 : .0), seat.z * .30], [seat.x, seat.z * .52]]; while (a.tp) yield; } const s = { ...seat, yaw: C.seatYaw(T, seat) }; if (walked) { yield* a.turnTo(s.yaw, .3); yield* a.lower(s, a.lx, a.lz, true); a.seat = seat; seat.yaw = s.yaw; } else { a.fixed = true; a.seat = seat; seat.yaw = s.yaw; a.yaw = a.yT = s.yaw; a.b.seat = { y: seat.h + .125 + (a.m.bulk ? .02 : 0), w: 1 }; } }
  else { a.stand = st; if (walked) { a.tp = [[st.x, st.z]]; while (a.tp) yield; } if (st.kind !== 'pole') { const w = C.dirW(T, 0, sd); a.yT = atan2(w[0], w[1]); } else { const w = C.dirW(T, st.px - st.x || .01, -st.z), y = atan2(w[0], w[1]); const sd_ = a.item && !a.item.both ? 1 - a.item.side : pick([0, 1]), h = a.b.hand[sd_]; a.yT = y + (sd_ ? 1 : -1) * rnd(.4, .75); if (a.item?.both) a.yT = y; else h.to = grip(a, T, st.px, a.m.L * rnd(1.34, 1.5)); h.tw = 1; h.pose = 'grip'; a.gripH = h; } if (!walked) a.yaw = a.yT; }
  if (!a.item) a.b.out = 0; const here = () => off && T.state === 'dwell' && T.t < 6; const ph = chance(.55) && !a.item && !a.gripH; if (ph) a.usePhone(true); else if (a.seat && chance(.25)) { a.asleep = true; a.b.lids = .5; a.b.nod = -.35; a.slow = .3; }
  while (!here()) { if (a.phone && chance(a.dt * .04)) a.lookUp(rnd(2, 4)); if (C.pl.train === T && T.state === 'in' && T.brake && !a.asked) { a.asked = 1; off = chance(.4); } if (T.state === 'gone') return; yield; }
  a.asleep = false; a.b.lids = 0; a.b.nod = 0; a.slow = 0; if (a.phone) a.usePhone(false); if (a.gripH) { a.gripH.tw = 0; a.gripH.pose = 'relax'; a.gripH = null; }
  const k = clamp(Math.round(4.5 - a.lx / CARL), 0, 9), u = a.lx - (4.5 - k) * CARL, d = DOORS.reduce((p, q) => abs(q - u) < abs(p - u) ? q : p), cx = (4.5 - k) * CARL + d, D = C.door(T, k, d); D.out++; let dec = true; const undo = () => { if (dec) { dec = false; D.out = max(0, D.out - 1); } }; a.stand = null;
  if (a.seat) { const s = a.seat; yield* a.rise(true); s.by = null; } a.gs = 1.1; a.tp = [[cx + clamp(a.lx - cx, -.35, .35), sd * .55], [cx, sd * 1.05]]; while (a.tp) { if (T.state !== 'dwell') { undo(); return yield* rider(a, null, C.pole(T, k) || C.gap(T, k, cx), true, true); } yield; }
  while (T.open < .85 && T.t < 4) yield; if (T.state !== 'dwell' || T.t > T.dwell - 4.4) { undo(); return yield* rider(a, null, C.pole(T, k) || C.gap(T, k, cx), true, true); }
  a.tp = [[cx, sd * 1.75], [cx + rnd(-.3, .3), sd * 2.3]]; while (a.tp) yield; undo(); a.train = null; const w = T.toWorld(a.lx, a.lz, new V3()); a.p.set(w.x, T.T.zone === 'F' ? -9.1 : 0, w.z); a.b.gy = a.p.y; a.vx_ = a.vz_ = 0; a.last = { x: w.x, z: w.z }; a.b.sx = a.b.sz = 0; a.tp = null; if (!C.R.free(a.p.x, a.p.y, a.p.z)) { a.free = true; const q = C.atStop(T, cx, sd * 2.7); yield* a.straight(q.x, q.z, 1.1); a.free = false; } if (chance(.12)) { const n = C.trainFor(-a.p.z || 1, a.p.y < -6 ? 0 : -9); yield* commuter(a, n); } else yield* leave(a);
}
const grip = (a, T, px, h) => { const o = { p: [0, 0, 0], q: null, out: .5 }, w = new V3(); return (b, s) => { T.toWorld(px, 0, w); const dx = w.x - b.p.x, dz = w.z - b.p.z, c = cos(b.yaw), n = sin(b.yaw), x = dx * c - dz * n, z = dx * n + dz * c, d = hypot(x, z) || 1; const g = s ? 1 : -1, ux = x / d, uz = z / d, nx = g * uz, nz = -g * ux; o.p[0] = x - ux * .088 - nx * .030; o.p[1] = h; o.p[2] = z - uz * .088 - nz * .030; o.q = hand(s, [ux, .12, uz], [nx, 0, nz]); return o; }; };
// up to the street and away
function* leave(a) { const C = a.C, q = pick(C.P.street); a.wait = null; a.b.out = 0; if (chance(.12) && !a.item) { a.gaitSty = 'call'; a.usePhone(true, 1, true); a.b.talk = 1; } else if (chance(.25) && !a.item) { a.gaitSty = 'neutral'; a.usePhone(true); } for (let k = 0; k < 5; k++) { if (yield* a.go(q[0] + rnd(-.4, .4), q[1], q[2] + rnd(-.5, .5), a.walk * rnd(1, 1.12))) break; } while (a.d2p < 9) yield; C.remove(a); }
// stops to read the map or check a message, then carries on
function* pauser(a) { const C = a.C; a.yT = a.yaw; if (chance(.6)) { a.usePhone(true); yield* a.sleep(rnd(6, 22)); a.usePhone(false); } else yield* a.sleep(rnd(3, 9)); yield* commuter(a, pick(C.trains)); }
// friends: stand in a loose ring, talk over each other, glance about, take the same train
function* friend(a, G, i) {
  const C = a.C, me = G.m.length, T = G.T, spotOf = () => { const y = i / me * 2 * PI + .4; return [G.at[0] + sin(y) * G.r, G.at[1], G.at[2] + cos(y) * G.r]; }; a.stance = null; if (!i) G.until = a.t + rnd(35, 80); const C0 = () => ({ x: G.m.reduce((s, o) => s + o.p.x, 0) / me, z: G.m.reduce((s, o) => s + o.p.z, 0) / me });
  const chat = function* (until) { let n = rnd(4, 20); while (!until()) { const c = C0(); a.yT = atan2(c.x - a.p.x, c.z - a.p.z); if (a.say && !a.item?.both && a.mode === 'idle' && !a.tn && !a.ss) { a.say = false; a.pockets(false); a.talking = 1; a.stance = 'talk'; a.next(.42); } else if (a.talking && a.b.talk === 0 && a.mode === 'idle') { a.talking = 0; a.stance = null; a.next(.55); }
    if (!a.talking && (n -= a.dt) < 0) { n = rnd(16, 45); const q = Math.random(); if (q < .35) a.pockets(true); else { a.pockets(false); if (q < .5 && !a.item) a.pose('folded'); else if (a.stance === 'folded') a.pose(null); else if (q < .62 && !a.item) yield* a.act('laugh', '', .92); else if (q < .72) yield* a.act('shrug', '', .92); } }
    a.nodT = (a.nodT ?? rnd(2, 6)) - a.dt; if (a.nodT < -1.1) a.nodT = rnd(4, 13); const u = -a.nodT / 1.1; a.b.nod = !a.talking && G.speaker && G.speaker !== a && u > 0 ? -.085 * sin(PI * 2.2 * u) ** 2 * (1 - u * .6) : 0; yield; } a.talking = 0; if (a.stance) { a.stance = null; } for (const r of a.b.arm) r.tw = 0; a.b.nod = 0; a.pockets(false); };
  if (G.at[1] > 3) { yield* chat(() => a.t > G.until || G.go); G.go = true; if (!i) { const s = C.spot(T, { x: pick([-20, 0, 18]), z: 0 }, a); G.at2 = [s.x, 0, s.z + Math.sign(s.z - T.T.off) * .5]; G.s = s; } while (!G.at2) yield; G.at = G.at2; yield* a.sleep(i * .5); G.quiet = true; const q = spotOf(); for (let k = 0; k < 6 && !(yield* a.go(...q, G.v ||= .98)); k++); G.quiet = false; }
  a.wait = T; for (;;) { yield* chat(() => T.state === 'dwell' && T.open > .85 && T.t < T.dwell - 9); G.s ||= C.spot(T, a.p, G.m[0]); yield* a.sleep(i * .35); const s = { ...G.s, sg: i % 2 ? 1 : -1, a }; G.quiet = true; if (dist(a.p, s) > 3) yield* a.go(s.x, s.y, s.z); if (yield* board(a, T, s)) { G.m = G.m.filter(o => o !== a); return; } G.quiet = false; }
}
// people for whom the station is the warmest place tonight
function* floorSitter(a) { a.floor = true; a.fixed = true; a.b.seat = { y: .16, w: 0, free: true }; a.b.nolock = true; a.r = .5; a.C.things.camp(a); a.slow = .45; for (;;) { yield* a.sleep(rnd(8, 20)); if (a.C.plOn && dist(a.C.pl.p, a.p) < 4 && chance(.7)) { a.lookAt(a.C.pl, rnd(3, 6)); yield* a.sleep(1.2); a.b.nod = -.12; yield* a.sleep(.35); a.b.nod = 0; } } }
function* sleeper(a, s) { place(a, s); a.asleep = true; a.b.shut = 1; a.b.nod = -.62; a.b.bend = .22; a.slow = .15; a.C.things.bundle(a); for (const h of a.b.hand) { h.to = lapAt; h.tw = 1; h.pose = 'knee'; } let n = 3; for (;;) { n -= a.dt; if (n < 0) { n = rnd(4.5, 7); if (a.d2p < 14) a.C.snd.at('snore', a.p.x, a.p.y + .9, a.p.z, .2, { ref: 1, wet: .5 }); } if (chance(a.dt * .012)) { a.b.shut = .35; yield* a.sleep(rnd(2, 5)); a.b.shut = 1; } yield; } }
function* wanderer(a) { const C = a.C, X = [[30, 0, 7.4], [-46, 0, 7.6], [-8, 0, 4.9], [54, 0, 9.0], [18, 0, 7.6]]; C.things.give(a, 'cart'); a.walk = .55; a.gaitSty = 'tired'; let k = 0; for (;;) { const q = X[k++ % X.length]; yield* a.go(q[0] + rnd(-3, 3), q[1], q[2], .55); const T = a.t + rnd(10, 26); a.yT = a.yaw + rnd(-.8, .8); while (a.t < T) { if (chance(a.dt * .07)) a.lookAt({ x: a.p.x + sin(a.yaw) * .7, y: a.p.y + .6, z: a.p.z + cos(a.yaw) * .7 }, 3); yield; } } }
// night crew: looks things over, stands with arms folded, moves on
function* worker(a) { const C = a.C, X = [[-3, 0, 4.9], [12, 0, 9.4], [-19, 0, 9.4], [17.6, 4.42, 7.6], [-30, 0, 4.6]]; let k = 0; for (;;) { const T = a.t + rnd(20, 50); const up = { x: a.p.x + sin(a.yaw) * 1.4, y: a.p.y + pick([.2, 2.6, 3]), z: a.p.z + cos(a.yaw) * 1.4 }; a.lookAt(up, 9); if (chance(.6)) a.pose('folded'); while (a.t < T) { if (chance(a.dt * .06)) a.lookAt({ x: a.p.x + rnd(-4, 4), y: a.p.y + pick([0, 1.5, 2.8]), z: a.p.z + rnd(-4, 4) }, rnd(4, 8)); yield; } a.pose(null); if (chance(.4)) { a.usePhone(true); yield* a.sleep(rnd(8, 16)); a.usePhone(false); } const q = X[++k % X.length]; yield* a.go(q[0] + rnd(-1, 1), q[1], q[2]); a.yT = a.yaw + rnd(-1.4, 1.4); yield* a.sleep(1.2); } }
// kids sitting on the floor against the wall with a phone
function* floorKid(a, T) { a.floor = true; a.fixed = true; a.b.seat = { y: .16, w: 0, free: true }; a.b.nolock = true; a.usePhone(true); for (;;) { if (chance(a.dt * .05)) a.lookUp(rnd(2, 5)); yield; } }
