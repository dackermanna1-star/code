// Vehicle dynamics shared by the traffic and the car the visitor drives: engine, converter, gearbox, four sprung corners and brush-type tyres.
// Car frame: +z forward, +x left, y up. Positive yaw rate turns left, positive pitch lowers the nose, positive roll lifts the left side.
import RIG from './rig.json';
import { clamp, lerp, sat } from '../core/math.js';
import * as P from '../world/street.js';
const RPM = Math.PI / 30, G = 9.81;
// mass kg, engine kind, peak torque Nm, rpm at peak, red line, gears, final drive, driven axle, ride [frequency Hz, damping, roll stiffness], CdA, steering ratio, brake feel, voice
const A4 = [2.85, 1.55, 1.0, 0.7], A5 = [3.4, 2.05, 1.45, 1.0, 0.73], A6 = [4.15, 2.37, 1.56, 1.16, 0.86, 0.68], A3 = [2.5, 1.5, 1.0];
export const SPEC = {
  sedan10: [1360, 'i4', 178, 4200, 6600, A6, 3.35, 'F', [1.32, 0.33, 1], 0.63, 15], suvgen: [1520, 'i4', 205, 4100, 6500, A6, 3.6, 'F', [1.38, 0.33, 1.1], 0.82, 15.5], truckhp: [1720, 'v6', 305, 3000, 5400, A5, 3.55, 'R', [1.42, 0.27, 1], 0.95, 17],
  hatchmod: [1270, 'i4t', 265, 3000, 6700, A6, 3.7, 'F', [1.62, 0.4, 1.6], 0.65, 13.5], coupe07: [1560, 'v6', 345, 4300, 6800, A5, 3.35, 'R', [1.42, 0.35, 1.3], 0.62, 14.5], compact95: [1120, 'i4', 143, 4000, 6300, A4, 3.75, 'F', [1.25, 0.25, 0.8], 0.66, 17],
  van: [2150, 'v8', 420, 2600, 4800, A4, 3.4, 'R', [1.3, 0.2, 0.9], 1.45, 19], sedan88us: [1480, 'v6', 228, 3000, 5000, A4, 3.1, 'F', [1.08, 0.17, 0.7], 0.72, 18], jpsedan86: [1190, 'i4', 165, 3400, 5800, A4, 3.9, 'R', [1.2, 0.22, 0.8], 0.7, 18],
  pickup90: [1850, 'v8', 370, 2800, 4900, A4, 3.55, 'R', [1.45, 0.2, 0.9], 1.1, 19], wagon80: [1720, 'v8', 330, 2200, 4500, A3, 2.9, 'R', [1.02, 0.16, 0.65], 0.85, 19.5], muscle71: [1690, 'v8l', 560, 3000, 5600, A3, 3.23, 'R', [1.3, 0.24, 1], 0.8, 18],
  sedan80mid: [1650, 'v8', 325, 2200, 4500, A4, 2.9, 'R', [1.02, 0.16, 0.65], 0.82, 19], suv60: [1850, 'v8', 405, 2600, 4700, A3, 3.7, 'R', [1.5, 0.2, 0.9], 1.2, 20], minivan: [2020, 'v6', 338, 4400, 6400, A5, 3.5, 'F', [1.22, 0.29, 0.9], 0.92, 16],
  suvfull: [2560, 'v8', 560, 3800, 6000, A6, 3.42, 'A', [1.28, 0.32, 1], 1.15, 17], pickupcrew: [2450, 'v8', 515, 4000, 5900, A6, 3.42, 'R', [1.46, 0.27, 1], 1.2, 17.5], offroad: [1880, 'v6', 350, 4300, 6400, A5, 3.73, 'R', [1.42, 0.25, 0.8], 1.2, 17],
  hatch5: [1330, 'i4', 188, 4200, 6400, A5, 3.9, 'F', [1.32, 0.31, 1], 0.66, 15.5], sedanlux: [1660, 'v6', 322, 3300, 6700, A6, 3.2, 'R', [1.3, 0.35, 1.2], 0.64, 15], wagoneu: [1740, 'v6', 325, 3300, 6600, A6, 3.4, 'A', [1.32, 0.35, 1.2], 0.68, 15], compact3: [1180, 'ev', 205, 2600, 9800, [1], 8.6, 'F', [1.35, 0.32, 1], 0.6, 14.5],
};
export const RIGS = RIG;
const NOISE = new Float32Array(1024); { let s = 12345; for (let i = 0; i < 1024; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; NOISE[i] = (s / 0x7fffffff) * 2 - 1; } }
const n1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(NOISE[i & 1023], NOISE[(i + 1) & 1023], u); };
export const rough = (x, z) => 0.0032 * n1(x * 0.9 + z * 0.37) + 0.0026 * n1(z * 1.7 - x * 0.8 + 311) + 0.0015 * n1(x * 3.9 + z * 2.9 + 71); // old asphalt under a tyre, m
const grip = (r) => Math.sin(1.45 * Math.atan(r / 1.45)); // friction used against demand; peaks at 2.7, falls away beyond

export class Vehicle {
  constructor(type, o = {}) {
    const s = SPEC[type], R = RIG[type], w = R.w; this.type = type; this.rig = R; [this.m, this.engine, this.Tp, this.rpmP, this.red, this.gears, this.final, this.drive, this.ride, this.cda, this.ratio] = s; this.ev = this.engine === 'ev'; this.L = R.dim[2]; this.W = R.dim[0]; this.H = R.dim[1];
    const zf = (w[0][2] + w[1][2]) / 2, zr = (w[2][2] + w[3][2]) / 2; this.zf = zf; this.zr = zr; this.wb = zf - zr; this.cg = this.drive === 'F' ? 0.6 : 0.53; /* share of the weight on the front axle */ this.zc = zr + this.wb * this.cg; this.hc = 0.5 * Math.min(R.dim[1], 1.75) * 0.8; this.front = R.dim[2] / 2;
    this.wh = w.map((g, i) => ({ x: g[0], z: g[2] - this.zc, cy: g[1], R: g[3], hw: g[4], fr: i < 2, om: 0, ul: 0, ut: 0, spin: Math.random() * 6, trav: 0, N: 0, st: 0, sl: 0, ht: 0, pr: null })); const Nf = (this.m * G * this.cg) / 2, Nr = (this.m * G * (1 - this.cg)) / 2; this.Iw = 0.9 + this.m * 0.00025; this.Iy = this.m * (this.wb * this.wb * 0.26); this.Ix = this.m * (0.21 * this.L) ** 2 * 1.5; this.Iz = this.m * (this.W * 0.31) ** 2;
    for (const q of this.wh) { q.N0 = q.fr ? Nf : Nr; const ms = q.N0 / G, k = ms * (2 * Math.PI * this.ride[0] * (q.fr ? 1 : 1.12)) ** 2; q.k = k; q.c = 2 * this.ride[1] * Math.sqrt(k * ms); } this.arb = this.ride[2] * this.m * 11; this.It = this.ev ? 0.03 : 0.045; this.capT = this.Tp / (225 * 225); this.tc = 0; this.hasTC = this.ev || this.gears.length > 4; this.maxSteer = 0.61; this.mu = 0.98; this.wet = 0;
    this.x = 0; this.z = 0; this.yaw = 0; this.y = 0; this.vx = 0; this.vz = 0; this.r = 0; this.vy = 0; this.pitch = 0; this.roll = 0; this.vp = 0; this.vr = 0; this.om = this.ev ? 0 : 780 * RPM; this.gear = 1; this.shift = 0; this.thr = 0; this.brk = 0; this.steer = 0; this.hand = 0; this.sel = 1; /* 1 drive, 0 neutral, -1 reverse */ this.on = true; this.ax = this.az = 0; this.load = 0; this.lock = 0; this.v = 0; this.odo = 0; this.assist = true; this.hit = 0; Object.assign(this, o);
  }
  place(x, z, yaw, v = 0) { // x, z: the model's origin (middle of the car)
    const s = Math.sin(yaw), c = Math.cos(yaw); this.yaw = yaw; this.x = x + s * this.zc; this.z = z + c * this.zc; this.vx = s * v; this.vz = c * v; this.r = 0; for (const q of this.wh) { q.om = v / q.R; q.ul = q.ut = 0; q.pr = null; } this.ground(); const h = this.wh.map((q) => q.h), yf = (h[0] + h[1]) / 2, yr = (h[2] + h[3]) / 2; this.pitch = Math.atan2(yr - yf, this.wb); this.roll = Math.atan2((h[0] + h[2] - h[1] - h[3]) / 2, this.wh[0].x - this.wh[1].x); this.y = yr + ((yf - yr) * (this.zc - this.zr)) / this.wb; this.vy = v * Math.sin(-this.pitch); this.vp = this.vr = 0; this.v = v; if (!this.ev && this.sel === 1) { this.gear = 1; while (this.gear < this.gears.length && this.rpmAt(this.gear) > 2100) this.gear++; this.om = Math.max(780 * RPM, this.rpmAt(this.gear) * RPM); } return this;
  }
  get origin() { return [this.x - Math.sin(this.yaw) * this.zc, this.z - Math.cos(this.yaw) * this.zc]; }
  get rpm() { return this.om / RPM; }
  rpmAt(g) { const q = this.wh[this.drive === 'F' ? 0 : 2]; return ((Math.abs(this.v) / q.R) * this.gears[g - 1] * this.final) / RPM; }
  ground() { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); for (const q of this.wh) { q.wx = this.x + c * q.x + s * q.z; q.wz = this.z - s * q.x + c * q.z; q.h = (this.height ? this.height(q.wx, q.wz) : P.heightAt(q.wx, q.wz)) + rough(q.wx, q.wz) - (q.low || 0); } }
  torque(om) { const x = om / RPM / this.rpmP; if (this.ev) return om < this.rpmP * RPM ? this.Tp : (this.Tp * this.rpmP * RPM) / om; const lo = 0.66 + 0.34 * Math.sin((Math.min(x, 1) * Math.PI) / 2), hi = 1 - 0.55 * Math.max(0, x - 1) ** 1.6; return this.Tp * (x < 1 ? lo : Math.max(0.3, hi)); }
  gearbox(dt) {
    if (this.ev || this.sel !== 1) { this.gear = 1; this.shift = 0; return; } if (this.shift > 0) { this.shift -= dt; return; } const n = this.gears.length, t = Math.max(this.thr, 0), kick = t * t; this.since = (this.since || 0) + dt; if (this.since < 0.6 || (this.lat || 0) > 5) return;
    const up = lerp(this.engine[0] === 'v' ? 1750 : 2050, this.red * 0.94, kick), dn = lerp(this.engine[0] === 'v' ? 1000 : 1150, this.red * 0.5, kick), r = this.rpmAt(this.gear); if (this.gear < n && r > up && (this.rpmAt(this.gear + 1) > dn * 1.12 || r > this.red * 0.93)) { this.gear++; this.shift = 0.32; this.since = 0; } else if (this.gear > 1 && r < dn && this.rpmAt(this.gear - 1) < this.red * 0.9) { this.gear--; this.shift = 0.26; this.since = 0; }
  }
  // thr 0..1, brk 0..1, steer = road-wheel angle (rad, left positive), hand 0..1
  step(dt) {
    this.ground(); this.gearbox(dt); const n = Math.max(1, Math.ceil(dt * 480)), h = dt / n, m = this.m, W = this.wh, ox = this.vx, oz = this.vz, drv = this.drive === 'F' ? [0, 1] : this.drive === 'R' ? [2, 3] : [0, 1, 2, 3], mu0 = this.mu * (1 - 0.32 * this.wet), v0 = Math.hypot(this.vx, this.vz); let sumN = 0, slipMax = 0, lat = 0; if (this.hasTC) { let u = 0; for (const i of drv) u = Math.max(u, Math.abs(W[i].ul)); this.tc += (clamp((u - 0.09) * 9, 0, 0.92) - this.tc) * Math.min(1, dt * 18); }
    for (const q of W) { q.dh = q.pr == null ? 0 : clamp((q.h - q.pr) / dt, -3, 3); q.pr = q.h; q.h0 = q.h - q.dh * dt; }
    const st = clamp(this.steer, -this.maxSteer, this.maxSteer); if (Math.abs(st) > 1e-4) { const Rt = this.wb / Math.tan(st), tw = (W[0].x - W[1].x) / 2; W[0].st = Math.atan(this.wb / (Rt - tw)); W[1].st = Math.atan(this.wb / (Rt + tw)); } else W[0].st = W[1].st = st; if (this.bent) for (let i = 0; i < 4; i++) W[i].st = (i < 2 ? W[i].st : 0) + this.bent[i];
    const ratio = this.sel === 0 ? 0 : this.sel < 0 ? -this.gears[0] * 0.82 * this.final * (this.ev ? 1.22 : 1) : this.gears[this.gear - 1] * this.final, Tb = this.brk * m * G * 1.12, slope = (W[0].h + W[1].h - W[2].h - W[3].h) / 2 / this.wb, bank = (W[0].h + W[2].h - W[1].h - W[3].h) / 2 / (W[0].x - W[1].x);
    for (let k = 0; k < n; k++) {
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw), vl = this.vx * c - this.vz * s, vf = this.vx * s + this.vz * c; let Fx = -m * G * bank, Fz = -m * G * slope - 0.6 * this.cda * vf * Math.abs(vf), Mz = 0, Fy = 0, Tp = 0, Tr = 0;
      // engine and driveline
      let tw = 0; for (const i of drv) tw += W[i].om; tw /= drv.length; const tr = tw * ratio, cut = this.shift > 0 ? 0.15 : 1; let Tw = 0;
      if (this.ev) { this.om = Math.abs(tr); const reg = this.thr < 0.02 ? -0.16 * this.Tp * sat(Math.abs(tr) / 60) : 0; Tw = this.on ? (this.thr * this.torque(this.om) + (this.thr < 0.02 && this.brk < 0.02 && this.sel ? 0.10 * this.Tp * sat(1 - Math.abs(this.v) / 1.6) : 0)) * ratio + reg * Math.abs(ratio) * Math.sign(tr) * Math.sign(ratio || 1) : 0; this.load = this.thr; }
      else { const e = Math.max(this.om, 1), idle = this.on ? 730 * RPM : 0, th = this.on ? Math.max(this.thr * cut, clamp((idle - this.om) * 0.03 + 0.06, 0, 0.5)) : 0, lim = this.om > this.red * RPM ? 0 : 1, fr = this.Tp * (0.07 + 0.13 * (e / RPM / this.red)) * (1 - 0.6 * th), Te = th * lim * this.torque(e) - (e > 2 ? fr : 0); this.load = th * lim; let Tc = 0, To = 0;
        if (ratio) { const sr = clamp(Math.max(0, tr) / e, 0, 1.6); if (sr < 1) { const cap = this.capT * e * e * (1 - Math.pow(sr, 7)) * (this.gear > 2 ? 1.8 : 1); Tc = cap; To = cap * lerp(1.95, 1, sat(sr / 0.86)); } else { Tc = -this.capT * e * e * 2.2 * Math.min(1, (sr - 1) * 5); To = Tc; } if (this.shift > 0) { To *= 0.35; Tc *= 0.6; } const mx = (0.4 * Math.abs(e - tr) * (this.Iw * drv.length + this.It * ratio * ratio)) / (h * ratio * ratio); if (Math.abs(To) > mx) { const f = mx / Math.abs(To); To *= f; Tc *= f; } /* a stiff coupling must not overshoot within one step */ }
        this.om = Math.max(0, this.om + ((Te - Tc) / (0.09 + this.Tp * 0.00035)) * h); Tw = To * ratio * 0.9; }
      if (this.assist && this.tc > 0.01) Tw *= 1 - this.tc; const Tq = Tw / drv.length, Iq = this.Iw + (this.It * ratio * ratio) / drv.length; this.Tw = Tw;
      // corners
      let am = 0; for (let i = 0; i < 4; i += 2) { const a = this.y + this.roll * W[i].x - this.pitch * W[i].z, b = this.y + this.roll * W[i + 1].x - this.pitch * W[i + 1].z; const ra = lerp(W[i].h0, W[i].h, (k + 1) / n) - a, rb = lerp(W[i + 1].h0, W[i + 1].h, (k + 1) / n) - b; W[i].d = ra; W[i + 1].d = rb; W[i].bar = ((ra - rb) * this.arb) / 2; W[i + 1].bar = -W[i].bar; }
      for (let i = 0; i < 4; i++) {
        const q = W[i], dd = q.dh - (this.vy + this.vr * q.x - this.vp * q.z); let N = q.N0 + q.k * q.d + q.c * dd * (dd > 0 ? 0.75 : 1.2) + q.bar; if (q.d > 0.075) N += (q.d - 0.075) * q.k * 9; if (q.d < -0.13) N = 0; N = clamp(N, 0, q.N0 * 4); q.N = N; sumN += N; Fy += N; Tr += N * q.x; Tp -= N * q.z;
        const sd = Math.sin(q.st), cd = Math.cos(q.st), px = vl + this.r * q.z, pz = vf - this.r * q.x, vlong = px * sd + pz * cd, vlat = px * cd - pz * sd, sL = q.om * q.R - vlong, sT = -vlat, Vr = Math.max(Math.abs(q.om * q.R), Math.abs(vlong)), Lr = 0.24; q.ul += ((sL - Vr * q.ul) / Lr) * h; q.ut += ((sT - Vr * q.ut) / Lr) * h;
        const mu = mu0 * (1 - 0.06 * (N / q.N0 - 1)) * (q.mu || 1), a = 19 * q.ul, b = 14.5 * q.ut, rho = Math.hypot(a, b) / mu; let g; if (rho > 4.5) { const f = 4.5 / rho; q.ul *= f; q.ut *= f; g = grip(4.5) / 4.5 / f; g = grip(4.5) / rho; } else g = rho > 1e-6 ? grip(rho) / rho : 1; q.rho = rho; const dmp = (0.9 * N) / (1 + Vr * 2.2) * sat(1.6 - rho); let Fl = N * a * g + dmp * sL, Ft = N * b * g + dmp * sT; const f = Math.hypot(Fl, Ft), fm = mu * N; if (f > fm) { Fl *= fm / f; Ft *= fm / f; }
        const drive = drv.includes(i) ? Tq : 0; let tb = (Tb * q.R * (q.fr ? 0.33 : 0.17)) + (q.fr ? 0 : this.hand * m * G * 0.35 * q.R); if (this.assist && this.brk > 0 && q.ul < -0.14 && v0 > 2) tb *= 0.35; /* anti-lock */ const rr = 0.0125 * N * q.R; const I = drv.includes(i) ? Iq : this.Iw; let om = q.om + (h * (drive - Fl * q.R)) / I; const dec = (h * (tb + rr)) / I; om = Math.abs(om) <= dec ? 0 : om - Math.sign(om) * dec; q.om = om; q.sl = Math.hypot(sL, sT); q.fl = Fl; q.ft = Ft; if (rho > slipMax) slipMax = rho;
        const X = Fl * sd + Ft * cd, Z = Fl * cd - Ft * sd; Fx += X; Fz += Z; Mz += X * q.z - Z * q.x;
      }
      // sprung body
      const hx = this.hc; Tp += -hx * (Fz + m * G * slope); Tr += hx * (Fx + m * G * bank); this.vy += ((Fy - m * G) / m) * h; this.vp += (Tp / this.Ix) * h; this.vr += (Tr / this.Iz) * h; this.y += this.vy * h; this.pitch += this.vp * h; this.roll += this.vr * h;
      const axw = (Fx * c + Fz * s) / m, azw = (-Fx * s + Fz * c) / m; this.vx += axw * h; this.vz += azw * h; this.r += (Mz / this.Iy) * h; this.yaw += this.r * h; this.x += this.vx * h; this.z += this.vz * h; lat = Fx / m;
      for (const q of W) q.spin += q.om * h;
    }
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.v = this.vx * s + this.vz * c; this.vl = this.vx * c - this.vz * s; const ax = (this.vx - ox) / dt, az = (this.vz - oz) / dt; this.ax += ((ax * s + az * c) - this.ax) * Math.min(1, dt * 14); this.lat = Math.abs(lat); this.slip = slipMax; this.odo += Math.abs(this.v) * dt; this.sumN = sumN / n;
    for (const q of W) { const by = this.y + this.roll * q.x - this.pitch * q.z; q.trav = clamp(q.h - by, -0.11, 0.09); if (q.spin > 6.2831853) q.spin -= 6.2831853; else if (q.spin < 0) q.spin += 6.2831853; } if (!(Math.abs(this.x) < 1e5 && Math.abs(this.y) < 1e4 && Math.abs(this.yaw) < 1e5)) this.broken = true;
  }
  // pedals that produce the wanted acceleration (m/s2): what a driver's foot has learnt about this car
  pedals(a, dt) {
    const v = this.v, m = this.m, q = this.wh[this.drive === 'F' ? 0 : 2], ratio = this.gears[this.gear - 1] * this.final, slope = (this.wh[0].h + this.wh[1].h - this.wh[2].h - this.wh[3].h) / 2 / this.wb, need = m * (a * 1.06 + G * (slope || 0) + 0.0125 * G) + 0.6 * this.cda * v * v; const e = a - this.ax; this.pi = clamp((this.pi || 0) + e * dt * 0.5, -0.5, 0.5); const F = need + m * this.pi * 0.8;
    const om = Math.max(this.om, 900 * RPM), mult = this.ev ? 1 : lerp(1.9, 1, sat((Math.max(0, this.wh[2].om) * ratio) / om / 0.86)), full = (this.torque(om) * mult * ratio * 0.9) / q.R, creep = this.ev ? (0.1 * this.Tp * ratio * sat(1 - v / 1.6)) / q.R : (this.capT * (730 * RPM) ** 2 * 1.95 * this.gears[0] * this.final * 0.9 * sat(1 - v / 2.2)) / q.R, drag = -(this.Tp * 0.12 * ratio) / q.R; let t = 0, b = 0; if (F > creep) t = clamp((F - Math.min(0, drag * 0.4)) / full, 0, 1); else if (F < drag * 0.7 + creep) b = clamp((creep - F) / (m * G * 1.12), 0, 1); const k = 1 - Math.exp(-dt * 7), kb = 1 - Math.exp(-dt * (b > this.brk ? 9 : 12)); this.thr += (t - this.thr) * k; this.brk += (b - this.brk) * kb; if (this.thr < 0.004) this.thr = 0; if (this.brk < 0.002) this.brk = 0;
  }
}
