// Storm simulation: a supercell with a rotating updraft, precipitation core and hook, a cyclic
// tornado life cycle, an analytic 3-D wind field, and lightning. No rendering in here: clouds,
// debris, trees, buildings, the car and the audio all read this one state.
import { clamp, lerp, smooth, damp, noise1, noise2, rng, TAU, mod } from './util.js';
import { groundHeight, fromUV, fieldType, toUV, QTR, FIELD } from './land.js';

// three-second-gust speeds (m/s) near the middle of each Enhanced Fujita bin
export const EF = [
  { v: 34, name: 'EF0', word: 'Weak', shape: 'rope' }, { v: 44, name: 'EF1', word: 'Moderate', shape: 'rope' }, { v: 55, name: 'EF2', word: 'Significant', shape: 'cone' },
  { v: 68, name: 'EF3', word: 'Severe', shape: 'stovepipe' }, { v: 84, name: 'EF4', word: 'Devastating', shape: 'wedge' }, { v: 104, name: 'EF5', word: 'Incredible', shape: 'wedge' }];
// radius at ground / at cloud base (m), wobble, edge softness, sub-vortices, debris
export const SHAPES = {
  rope: { base: 14, top: 75, bend: 1.0, soft: .10, multi: 0, curve: 2.6 }, cone: { base: 48, top: 390, bend: .35, soft: .2, multi: 0, curve: 1.5 },
  stovepipe: { base: 105, top: 230, bend: .22, soft: .22, multi: 0, curve: 1.9 }, wedge: { base: 430, top: 640, bend: .08, soft: .42, multi: 0, curve: 1.25 },
  multivortex: { base: 210, top: 520, bend: .12, soft: .5, multi: 4, curve: 1.3 }, funnel: { base: 6, top: 210, bend: .3, soft: .25, multi: 0, curve: 1.4 } };

const efScale = [.75, .95, 1.0, 1.1, 1.2, 1.75];

export class Storm {
  constructor(cfg, px, pz) {
    this.cfg = cfg; this.r = rng((cfg.seed || 1) * 7919); this.t = 0; this.ef = cfg.ef;
    const D = cfg.distance; this.x = px - D * .97; this.z = pz + D * .10;
    this.heading = Math.atan2(-.27, .96); this.speed = 12.5; this.vx = this.vz = 0;
    this.ax = .9; this.az = -.436;                       // anvil / steering-flow direction
    this.base = cfg.type === 'lp' ? 1250 : cfg.type === 'hp' ? 780 : 980;     // cloud base above ground
    this.m = cfg.stage === 'initiation' ? .22 : cfg.stage === 'developing' ? .84 : .95;
    this.wall = cfg.stage === 'mature' ? .7 : cfg.stage === 'developing' ? .25 : 0;
    this.spin = 0; this.groundY = groundHeight(this.x, this.z);
    this.cells = [{ dx: -17000, dz: 15000, m: .62, s: .7 }, { dx: 6000, dz: -24000, m: .8, s: .85 }, { dx: 25000, dz: 9000, m: .3, s: .5 }];
    this.next = cfg.stage === 'mature' ? 6 : cfg.stage === 'developing' ? 75 : 1e9;
    this.tor = { phase: 'none', age: 0, I: 0, gx: this.x, gz: this.z, cx: this.x, cz: this.z, gy: this.groundY, rBase: 10, rTop: 100, tip: 1, V: 0, rm: 30, dust: 0, dustR: 100, dustH: 50, dustCol: [.42, .33, .24], bend: .5, soft: .2, multi: 0, curve: 1.5, spin: 0, n: 0, debris: 0, count: 0 };
    this.flashes = [0, 1, 2].map(() => ({ x: 0, y: 5000, z: 0, i: 0, t: 9, dur: .5, pow: 0, seed: 0 }));
    this.nextFlash = 1.5; this.nextCG = 5; this.events = []; this.gust = 0; this.flashLight = { x: 0, y: 1, z: 0, i: 0 };
    this.anvilCrawl = 8; this.target = fromUV(8000, -60, [0, 0]); this.peak = 0; this.w = { x: 0, y: 0, z: 0 };
  }
  shapeFor(age, life) {
    const c = this.cfg, k = c.shape === 'auto' ? EF[this.ef].shape : c.shape, f = age / life;
    if (c.shape !== 'auto' && c.shape !== 'multivortex') return k;
    if (f < .07) return 'funnel'; if (f < .2) return this.ef > 2 ? 'cone' : 'rope';
    if (this.ef >= 4 && f > .24 && f < .34) return 'multivortex';
    if (f > .86) return this.ef > 2 ? 'stovepipe' : 'rope'; return k;
  }
  startTornado() {
    const T = this.tor; T.phase = 'genesis'; T.age = 0; T.n++; T.count++;
    T.life = this.cfg.shape === 'rope' && this.ef < 2 ? 260 : 330 + this.r() * 120 + this.ef * 50; T.gen = 34 + this.r() * 16;
    T.gx = T.cx = this.x; T.gz = T.cz = this.z; T.tip = 1; T.I = 0; T.rBase = 5; T.rTop = 130; T.dust = 0; T.offA = this.r() * TAU;
    this.events.push({ type: 'touchdown' });
  }
  update(dt, wx, wz) {
    this.t += dt; const t = this.t, T = this.tor, C = this.cfg;
    // --- motion: supercells deviate right of the steering flow once they rotate hard
    const toT = Math.atan2(this.target[1] - this.z, this.target[0] - this.x), dist = Math.hypot(this.target[0] - this.x, this.target[1] - this.z);
    let want = -.27; if (this.m > .85 && dist < 9000 && dist > 600 && Math.abs(toT) < 1.2) want = toT;
    this.heading = damp(this.heading, want, .006, dt) + noise1(t / 47, 3) * .0012 * dt;
    const sp = this.speed * (T.phase === 'mature' ? 1.05 : 1) * (.9 + .15 * noise1(t / 90, 4));
    this.vx = Math.cos(this.heading) * sp; this.vz = Math.sin(this.heading) * sp;
    this.x += this.vx * dt; this.z += this.vz * dt; this.groundY = damp(this.groundY, groundHeight(this.x, this.z), .05, dt);
    // --- life of the storm
    const mT = C.stage === 'initiation' ? .22 + .78 * smooth(0, 330, t) : 1; this.m = Math.max(this.m, Math.min(1, C.stage === 'initiation' ? mT : this.m + dt * .0012));
    if (this.next > 1e8 && this.m > .93) this.next = t + 45;
    const wantWall = T.phase === 'none' ? smooth(60, 5, this.next - t) * .85 + .1 * smooth(.8, .95, this.m) : T.phase === 'ropeout' ? .35 : 1;
    this.wall = damp(this.wall, wantWall, .035, dt); this.spin += dt * (.010 + .022 * this.wall);
    for (const c of this.cells) { c.m = clamp(c.m + dt * .0004 * (c.s > .6 ? 1 : 1.8), 0, .97); c.dx += dt * .6; }
    if (T.phase === 'none' && t > this.next) this.startTornado();
    if (T.phase !== 'none') this.updateTornado(dt);
    this.gust = .55 + .45 * noise1(t / 4.1, 8) + .25 * noise1(t / 1.3, 9);
    this.updateLightning(dt, wx, wz);
    this.radius = Math.max(1500, T.rBase * 2.1 + 500);
  }
  updateTornado(dt) {
    const T = this.tor, C = this.cfg, V = EF[this.ef].v, t = this.t; T.age += dt;
    if (T.phase === 'genesis' && T.age > T.gen) { T.phase = 'mature'; T.m0 = T.age; }
    if (T.phase === 'mature' && T.age > T.life - 70) { T.phase = 'ropeout'; T.rx = T.gx - this.x; T.rz = T.gz - this.z; this.events.push({ type: 'ropeout' }); }
    if (T.age > T.life + 12) { T.phase = 'none'; T.I = 0; T.dust = 0; T.tip = 1; this.next = t + 70 + this.r() * 70; const a = this.heading + 1.0; this.x += 0; this.shift = [Math.cos(a) * 1100, Math.sin(a) * 1100]; this.events.push({ type: 'dissipated' }); }
    if (this.shift) { const k = 1 - Math.exp(-dt * .02); this.x += this.shift[0] * k; this.z += this.shift[1] * k; this.shift[0] *= 1 - k; this.shift[1] *= 1 - k; }
    if (T.phase === 'none') return;
    const f = T.age / T.life, S = SHAPES[this.shapeFor(T.age, T.life)], es = efScale[this.ef], ro = T.phase === 'ropeout' ? smooth(T.life - 70, T.life, T.age) : 0;
    const grow = smooth(0, T.gen, T.age), pulse = 1 + .13 * noise1(t / 23, 11) + .07 * noise1(t / 7, 12);
    const wantI = T.phase === 'genesis' ? .55 * grow * grow : (1 - ro) * lerp(.72, 1, smooth(T.gen, T.gen + 80, T.age)) * clamp(.93 + .1 * noise1(t / 31, 13), 0, 1);
    T.I = damp(T.I, wantI, .3, dt);
    const user = C.width || 1, k = .05;
    T.rBase = damp(T.rBase, Math.max(5, S.base * es * user * pulse * (.25 + .75 * grow) * lerp(1, .16, ro)), k, dt);
    T.rTop = damp(T.rTop, S.top * es * Math.sqrt(user) * pulse * lerp(1, .3, ro), k, dt);
    T.soft = damp(T.soft, S.soft, k, dt); T.curve = damp(T.curve, S.curve, k, dt); T.multi = damp(T.multi, S.multi ? 1 : 0, .12, dt); T.multiN = this.ef > 3 ? 4 : 3;
    T.bend = damp(T.bend, lerp(S.bend, 2.3, ro), k, dt);
    T.tip = ro > 0 ? smooth(.55, 1, ro) : 1 - smooth(.12, 1, T.age / (T.gen * .92)); if (C.instant) { T.tip = 0; }
    // position: the ground circulation lags and wanders under the mesocyclone, then is left behind as it ropes out
    const wob = Math.min(260, 60 + T.rBase), ox = noise1(t / 37, 20) * wob, oz = noise1(t / 41, 21) * wob;
    if (ro > 0) { T.rx -= this.vx * dt * .55 * ro; T.rz -= (this.vz + 3) * dt * .5 * ro; T.gx = this.x + T.rx; T.gz = this.z + T.rz; }
    else { T.gx = this.x + ox - 90; T.gz = this.z + oz + 60; }
    T.vx = this.vx; T.vz = this.vz; T.cx = this.x + noise1(t / 53, 22) * 60; T.cz = this.z + noise1(t / 59, 23) * 60; T.gy = damp(T.gy, groundHeight(T.gx, T.gz), 1.5, dt);
    T.V = V * T.I; T.rm = T.rBase * 1.08 + 12; T.spin += dt * clamp(T.V / T.rm, .04, 1.6);
    // dust: bare soil gives far more of it than wet pasture
    const uv = toUV(T.gx, T.gz), q = fieldType(Math.floor(uv[0] / QTR), Math.floor(uv[1] / QTR)), soil = q === FIELD.TILLED ? 1.25 : q === FIELD.WHEAT_RIPE ? .95 : q === FIELD.TOWN ? 1.2 : .74;
    T.dust = damp(T.dust, smooth(.15, .8, T.I) * soil * (T.tip < .5 ? 1 : .55) * lerp(.7, 1.15, this.ef / 5), .22, dt);
    T.dustR = damp(T.dustR, (T.rBase * 1.7 + 45 + this.ef * 14) * lerp(.7, 1, T.I), .2, dt); T.dustH = damp(T.dustH, (45 + this.ef * 38 + T.rBase * .22) * lerp(.4, 1, T.I), .15, dt);
    T.debris = damp(T.debris, 0, .06, dt); this.peak = Math.max(this.peak, T.V);
  }
  updateLightning(dt, wx, wz) {
    const R = this.r, m = this.m; this.nextFlash -= dt; this.nextCG -= dt;
    const rate = lerp(9, 1.7, smooth(.4, 1, m));
    if (this.nextFlash < 0 && m > .4) {
      this.nextFlash = -Math.log(1 - R() * .98) * rate + .15; const a = (R() - .3) * 9000, b = (R() - .7) * 6500, hi = R();
      this.flash(this.x + this.ax * a - this.az * b, this.groundY + this.base + 900 + hi * 6500 * m, this.z + this.az * a + this.ax * b, .5 + R() * 1.1, .25 + R() * .6);
    }
    if (this.nextCG < 0 && m > .55) {
      this.nextCG = 3.5 + -Math.log(1 - R() * .98) * 7; const near = R() < .16; let x, z;
      if (near) { const a = R() * TAU, d = 500 + R() * 2600; x = wx + Math.cos(a) * d; z = wz + Math.sin(a) * d; const q = this.local(x, z); if (Math.hypot(q[0] - 3000, q[1] + 800) > 9500) { x = NaN; } }
      if (!near || x !== x) { const a = 800 + R() * 8000, b = (R() - .72) * 7000; x = this.x + this.ax * a - this.az * b; z = this.z + this.az * a + this.ax * b; }
      const y = groundHeight(x, z), top = this.groundY + this.base + 250, d = Math.hypot(x - wx, z - wz);
      this.flash(x, top + 500, z, 1.5 + R(), .5 + R() * .35);
      this.events.push({ type: 'bolt', x, y, z, top, seed: (R() * 1e9) | 0, dur: .42 + R() * .5, strokes: 1 + (R() * 4 | 0), dist: d });
    }
    let L = this.flashLight; L.i = 0;
    for (const f of this.flashes) {
      f.t += dt; const u = f.t / f.dur; if (u >= 1) { f.i = 0; continue; }
      const fl = .35 + .65 * Math.abs(noise1(f.t * 26, f.seed)) * 1.7; f.i = f.pow * fl * (1 - u) * (1 - u) * (f.t < .03 ? 1.6 : 1);
      const d = Math.hypot(f.x - wx, f.z - wz, f.y), e = f.i * 5.5e7 / (d * d + 6e6); if (e > L.i) { L.i = e; L.x = f.x; L.y = f.y; L.z = f.z; }
    }
  }
  flash(x, y, z, pow, dur) { let f = this.flashes[0]; for (const g of this.flashes) if (g.i < f.i || g.t > g.dur) f = g; f.x = x; f.y = y; f.z = z; f.pow = pow; f.dur = dur; f.t = 0; f.seed = (this.r() * 1000) | 0; if (pow <= 1.5) this.events.push({ type: 'icflash', x, y, z, pow }); }
  local(x, z) { const dx = x - this.x, dz = z - this.z; return [dx * this.ax + dz * this.az, -dx * this.az + dz * this.ax]; }

  /** precipitation intensity 0..1 at the surface. Mirrors rainMap() in volumetrics.js */
  rainAt(x, z) {
    const q = this.local(x, z), type = this.cfg.type, hp = type === 'hp' ? 1 : 0, lp = type === 'lp' ? 1 : 0;
    const nz = noise2(x / 1500, z / 1500), e = Math.hypot((q[0] - lerp(4700, 3600, hp)) / 5800, (q[1] + lerp(3500, 2300, hp)) / 4000) + nz * .16;
    let r = (1 - smooth(.42, 1, e)) * lerp(1, .3, lp);
    const d = Math.hypot(q[0], q[1]), psi = mod(-Math.atan2(q[1], q[0]), TAU), R = this.radius || 1500, Rh = R * (1.55 - .62 * clamp((psi - .9) / 3.4)), w = R * lerp(.24, .4, hp);
    const hook = Math.exp(-(((d - Rh) / w) ** 2)) * smooth(.6, 1.3, psi) * (1 - smooth(lerp(3.7, 5.2, hp), lerp(4.6, 6.1, hp), psi)) * lerp(lerp(.8, 1, hp), .12, lp);
    r = Math.max(r, hook * smooth(.75, .95, this.m)); return clamp(r * smooth(.45, .8, this.m));
  }
  hailAt(x, z) { const q = this.local(x, z), hp = this.cfg.type === 'hp' ? .8 : 1; return (1 - smooth(.3, 1, Math.hypot((q[0] - 1900) / 2300, (q[1] + 2500) / 1500))) * smooth(.7, .95, this.m) * hp; }

  /** wind vector (m/s). Modified Rankine vortex + frictional inflow + updraft jet + storm inflow and rear-flank outflow */
  windAt(x, y, z, out = this.w) {
    const T = this.tor, dx = x - this.x, dz = z - this.z, D = Math.hypot(dx, dz) + 1, g = .75 + .4 * this.gust, m = this.m;
    const inflow = 9 * m * Math.exp(-D / 11000) * smooth(400, 2600, D); let q0 = dx * this.ax + dz * this.az;
    let wx = (-2.5 - dx / D * inflow) * g, wz = (-4.5 - dz / D * inflow) * g, wy = 0;
    const rf = Math.exp(-(((D - 1500) / 900) ** 2)) * smooth(.2, -.6, q0 / D) * 13 * this.wall; wx += rf * g; wz -= rf * .3 * g;     // rear-flank downdraft
    if (T.phase !== 'none' && T.V > 1) {
      const h = Math.max(0, y - T.gy), lean = clamp(h / this.base), cx = lerp(T.gx, T.cx, lean), cz = lerp(T.gz, T.cz, lean);
      let ex = x - cx, ez = z - cz; const r = Math.hypot(ex, ez) + .01; ex /= r; ez /= r;
      if (r < T.rm * 40) {
        const rm = T.rm * (1 + h * .0006), u = r / rm; let vt = T.V * (u < 1 ? u * (1.6 - .6 * u) : Math.pow(u, -.72)) * smooth(40, 24, u) * (.72 + .28 * clamp(h / 12));
        const nb = 1 + .22 * noise2(x / 21 + this.t * 1.7, z / 21 - this.t * 1.3); vt *= nb;
        const vr = -.42 * vt * Math.exp(-h / 70) * smooth(.4, 1.1, u) + .14 * vt * smooth(60, 220, h) * Math.exp(-u);
        wx += ez * vt + ex * vr; wz += -ex * vt + ez * vr; wy += T.V * .72 * Math.exp(-u * u * .55) * clamp(h / 22 + .06) * nb + vt * .1;
        const tr = Math.exp(-u * .3); wx += T.vx * tr; wz += T.vz * tr;
        if (T.multi > .3) { const n = T.multiN, a = Math.atan2(ez, ex) + T.spin * .55, s = Math.cos(a * n); wx += ez * vt * .3 * s * T.multi * (u < 2 ? 1 : 0); wz -= ex * vt * .3 * s * T.multi * (u < 2 ? 1 : 0); }
      }
    }
    out.x = wx; out.y = wy; out.z = wz; return out;
  }
}
