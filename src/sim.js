import { IMPACT_AZ } from './config.js';
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, E = Math.exp;
const rnd = (n, k) => { const s = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const DENSITY = 2650, G = 9.81;
export const DEFAULTS = { distance: 55, diameter: 12, velocity: 20, angle: 42, approach: 60, rate: 1 };

// The event is evaluated, never integrated: every quantity below is a function of `t`
// (seconds relative to first contact), which is what makes pausing, slow motion and scrubbing exact.
export class Sim {
  constructor(hf) { this.hf = hf; this.p = { ...DEFAULTS }; this.running = false; this.paused = false; this.t = -1e9; this.shR = [16, 62, 330]; this.shDirty = [true, true, true]; this.hits = []; this.v = {}; this.configure(); }
  configure() {
    const p = this.p, D = p.distance * 1000, K = this.K = cl(p.distance / 55, .55, 1.7); this.D = D; this.imp = { x: Math.sin(IMPACT_AZ) * D, y: 0, z: -Math.cos(IMPACT_AZ) * D };
    this.Tb = p.distance * .47; this.craterR = Math.min(27e3, D * .5) * Math.cbrt(p.diameter / 12); this.R = p.diameter * 500;
    this.tE = this.Tb + 13 + 9 * K; this.gE = 2 * (p.distance - 14 * K) / (this.tE * this.tE); // ejecta landing time and matching effective gravity [km/s^2]
    const e = p.angle * Math.PI / 180, a = IMPACT_AZ + .66; this.u = [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
    this.s0 = 1500e3; this.sE = 190e3; this.T = p.approach / Math.log(1 + this.s0 / this.sE);
    const m = Math.PI / 6 * (p.diameter * 1000) ** 3 * DENSITY; this.energy = .5 * m * (p.velocity * 1000) ** 2; this.mass = m; this.end = this.tE + 150;
  }
  start(px, pz) { this.configure(); this.running = true; this.paused = false; this.t = -this.p.approach; this.origin = [px, pz]; this.makeHits(px, pz); }
  reset() { this.running = false; this.paused = false; this.t = -1e9; this.hits = []; }
  // Deterministic ejecta strikes around the player: 12 that dig craters close by, 52 on the horizon, and a hail of small shrapnel.
  makeHits(px, pz) {
    this.origin = [px, pz]; this.hits = []; const add = (a, d, r, t, az, near, small) => { const x = px + Math.sin(a) * d, z = pz - Math.cos(a) * d; this.hits.push({ x, z, y: this.hf.height(x, z), r, t, az, near, small }); };
    const D = [74, 19, 130, 40, 96, 24, 205, 56, 34, 160, 82, 47]; for (let i = 0; i < 12; i++) { const d = D[i] * (.93 + .14 * rnd(i, 2)); add(i % 3 < 2 ? IMPACT_AZ + (rnd(i, 1) - .5) * 1.7 : rnd(i, 1) * 6.283, d, Math.min(1.9 + d * .055 + 3.4 * rnd(i, 3), d * .18), this.tE - 1.5 + 50 * (i / 12) ** 1.1 + 2 * rnd(i, 4), rnd(i, 5) * .8 - .4, true, false); }
    for (let i = 12; i < 64; i++) add(rnd(i, 1) * 6.283, 240 + 2300 * rnd(i, 2), 8 + 34 * rnd(i, 3) ** 2, this.tE - 7 + 66 * rnd(i, 4), rnd(i, 5) * .8 - .4, false, false);
    for (let i = 64; i < 180; i++) add(rnd(i, 1) * 6.283, 6 + 74 * rnd(i, 2) ** .9, .2 + .6 * rnd(i, 3) ** 2, this.tE - 5 + 68 * rnd(i, 4) ** 1.35, rnd(i, 5) * .8 - .4, false, true);
  }
  // until the first one is on its way, the barrage follows the player
  aim(x, z) { if (!this.running || this.t > this.tE - 8.5 || Math.hypot(x - this.origin[0], z - this.origin[1]) < 6) return false; this.makeHits(x, z); return true; }
  arrival(x, z) { return this.Tb * Math.pow(Math.hypot(x - this.imp.x, z - this.imp.z) / this.D, 2.5); }
  hitDepth(x, z) { let h = 0; for (const q of this.hits) { if (!q.near) continue; const age = this.t - q.t; if (age < 0) continue; const dx = x - q.x, dz = z - q.z; let r = Math.hypot(dx, dz) / q.r; if (r > 3.5) continue; const g = cl(age * 3), a = Math.atan2(dz, dx); r *= 1 + .13 * Math.sin(a * 5 + q.x) + .08 * Math.sin(a * 11 + q.z); h += g * q.r * (r < 1 ? -.42 + .59 * r * r : .17 * E(-(r - 1) * 3.2)); } return h; }
  // position of the asteroid centre along its path; the last instants are eased so its size can be read
  path(t) { if (t >= 0) return -t * this.sE / this.T; return this.sE * (E(-t / this.T) - 1); }
  speed(t) { return t >= 0 ? this.sE / this.T : this.sE * E(-t / this.T) / this.T; }

  step(dt, cam) {
    if (this.running && !this.paused) this.t = Math.min(this.t + dt * this.p.rate, this.end + 600);
    const t = this.running ? this.t : -1e9, v = this.v, { K, Tb, tE, R, u } = this, D55 = 55 / this.p.distance;
    this.phase = !this.running ? 'calm' : t < 0 ? 'approach' : t < Tb * .3 ? 'flash' : t < Tb ? 'seismic' : t < Tb + 12 ? 'blast' : t < tE + 62 ? 'ejecta' : 'aftermath';
    // --- asteroid
    const s = this.running ? this.path(t) : 1e9, ax = this.imp.x + u[0] * s, ay = this.imp.y + R * .92 + u[1] * s, az = this.imp.z + u[2] * s; this.ast = [ax, ay, az]; this.alt = ay - R; this.range = Math.hypot(ax - cam.x, ay - cam.y, az - cam.z);
    this.astVisible = this.running && t < 2.2; this.entry = this.running ? ss(135e3, 14e3, this.alt) ** .8 : 0; this.astFade = t < 0 ? 1 : cl(1 - t / 2.2); this.angular = 2 * Math.atan(R / this.range) * 57.2958;
    v.astDir = [(ax - cam.x) / this.range, (ay - cam.y) / this.range, (az - cam.z) / this.range];
    // --- light from the bolide, then the fireball
    const age = t - Tb, dustIn = ss(-.1, 1.6, age); let I = 0, T = 3; const near = Math.min(6, (Math.atan(R / this.range) / .11) ** 1.5); if (t < 0) { I = 15 * this.entry ** 2.2 * near; T = 1.7 + 2.6 * this.entry; } else { I = (1700 * E(-t / .30) + 120 * E(-t / 2.4) + 24 * E(-t / 8) + 4.5 * E(-t / 26)) * D55 ** 1.15 + 15 * near * E(-t * 3); T = 1.55 + 5 * E(-t / 1.4) + 1.1 * E(-t / 12); }
    I *= 1 - .965 * dustIn; const bb = x => { const c = [1, cl(.39 * Math.log(x * 10) - .632), x < 1.9 ? 0 : cl(.543 * Math.log(x * 10 - 10) - 1.186)]; return c.map(k => k * k); }, c = bb(T); v.impCol = this.running ? c.map(k => k * I) : [0, 0, 0]; v.impI = I;
    const ballY = K * 84 * (1 - E(-Math.max(t - .8, 0) / 52)), ballR = K * (15 * (1 - E(-Math.max(t, 0) / 1.5)) + .20 * Math.max(t, 0) + .85 * Math.max(0, t - 18) * ss(18, 60, t)); let lx, ly, lz; if (t < 0) [lx, ly, lz] = v.astDir; else { const fy = (ballY * .55 + ballR * .35) * 1000 + 1500, dx = this.imp.x - cam.x, dz = this.imp.z - cam.z, l = Math.hypot(dx, fy, dz); lx = dx / l; ly = fy / l; lz = dz / l; } v.impDir = [lx, ly, lz];
    // --- damage and atmosphere
    const run = t > -1e8 && t > 0; this.burn = run ? ss(1.0, Math.min(Tb * .92, 17), t) * cl(1.35 * D55 ** .5, .25, 1) : 0; v.heat = run ? (E(-t / 14)) * (1 - dustIn) : 0;
    v.sunK = run ? Math.max(0, 1 - .93 * dustIn - .07 * ss(4, 30, age)) : 1; v.ashSky = run ? ss(3, 38, age) : 0; const dark = run ? ss(3, 46, age) : 0; v.re = run ? ss(tE - 5, tE + 20, t) * (1 - .93 * ss(tE + 55, tE + 150, t)) : 0;
    const daylight = run ? (1 - .55 * dustIn) * (1 - .97 * dark) : 1, amb = daylight, fl = run ? .085 * I : t > -1e8 ? .05 * I : 0;
    v.day = [daylight, daylight * (1 - .18 * dustIn), daylight * (1 - .42 * dustIn)]; v.ambS = [1.10 * amb + fl * c[0] + v.re * .62, 1.42 * amb + fl * c[1] + v.re * .165, 1.98 * amb + fl * c[2] + v.re * .05].map((x, i) => x * (run ? 1 - dustIn * [.0, .22, .46][i] : 1) + .010); v.ambG = [.42 * amb + fl * c[0] * .5 + v.re * .3, .43 * amb + fl * c[1] * .4 + v.re * .07, .27 * amb + fl * c[2] * .3 + v.re * .015].map(x => x + .006);
    const smoke = run ? this.burn * (1 - dustIn) : 0; v.ashW = run ? smoke * 4.5e-5 + dustIn * (1 / 420 * E(-age / 7) + 1 / 3600 * E(-age / 60) + 1 / 15000) : 0; const al = v.ambS; v.ash = [al[0] * .205 + .004, al[1] * .178 + .003, al[2] * .135 + .003];
    v.fire = run ? (this.burn * .10 * (1 - dustIn) + dustIn * (.42 * E(-Math.max(age, 0) / 55) + .05)) * (.85 + .15 * Math.sin(t * 9.1) * Math.sin(t * 5.3)) : 0; v.haze = run ? v.heat * 1.1 + dustIn * .55 * E(-Math.max(age, 0) / 60) : 0;
    v.glow = run ? bb(1.35 + .9 * E(-t / 14)).map(k => k * (6 * E(-t / 9) + 2.4 * E(-t / 60) + .16)) : [0, 0, 0]; v.smoke = smoke;
    // --- volumes seen in the sky [km]
    const drop = .5 * this.gE * t * t, cr = 14 * K * (1 - E(-Math.max(t, 0) / 2.6)); v.p1 = [ballR + .01, ballY, 1.6 + 3.2 * ss(0, 30, t), run ? this.p.distance * Math.pow(t / Tb, .4) : 0]; v.p2 = [7.5 * K * (1 - E(-Math.max(t, 0) / 3.5)) + .01, cr, drop, run ? ss(.6, 5, t) * (1 - ss(tE - 6, tE + 22, t)) : 0]; v.p3 = [run ? 2.05 * E(-t / 34) + .62 : 0, run ? 1 + 90 * E(-t / .55) + 7 * E(-t / 4.5) : 1, 1 + .9 * ss(12, 60, t), Math.min(64, 2.5 * Math.max(t, 0)) * K];
    v.crater = run ? 1 - E(-t / 5) : 0; v.cut = this.running ? Math.max(ss(-this.p.approach, -this.p.approach * .35, t), ss(0, .1, t)) : 0; v.cloud = run ? 1 - ss(4, 26, age) : 1;
    // --- ground motion felt at the player
    const ts = t - .29 * Tb; let q = run ? ss(-.4, 1.2, ts) * (.35 + .65 * E(-Math.max(ts - 2, 0) / 4)) : t > -4 && t < 0 && this.running ? .05 * ss(-4, 0, t) : 0; if (run) { q = q * (1 - .75 * ss(2, 22, age)) + 2.1 * ss(0, .06, age) * E(-Math.max(age, 0) / 2.4); if (age > 30) q *= E(-(age - 30) / 25); }
    let hI = 0, jolt = 0; const hd = [0, 1e-3, 0]; if (run && t > tE - 8) for (const h of this.hits) { const a = t - h.t; if (a < 0 || a > 9) continue; const dx = h.x - cam.x, dz = h.z - cam.z, d = Math.hypot(dx, dz), k = h.r * 16 / (d + 16), b = a - d / 1500, s = a - d / 343;
      if (b > 0) q += E(-b * 2) * Math.min(1.5, k); if (s > 0) jolt += E(-s * 6.5) * Math.min(1.5, k); if (a < 2) { const i = 3.4 * E(-a * 3.4) * Math.min(1.2, (h.r * 9 / (d + 12)) ** 1.3); hI += i; hd[0] += dx / d * i; hd[1] += Math.min(1.2, (h.r * 4 + h.y - cam.y) / d) * i; hd[2] += dz / d * i; } }
    if (age > 0) jolt += 1.6 * E(-age * 4); if (ts > 0) jolt += .7 * E(-ts * 3); const hl = Math.hypot(...hd); v.hitDir = hd.map(x => x / hl); v.hitCol = [hI, hI * .43, hI * .13]; this.jolt = jolt; this.quake = q; this.gust = run && age > 0 ? E(-age / 5) : 0; this.age = age;
    return v;
  }
  activeHits() { const o = []; for (const h of this.hits) if (h.near && this.t > h.t) o.push(h); return o; }
}
