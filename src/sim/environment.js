// Time of day + weather + impossible-sky state. Every parameter eases toward its target, so any state can flow into any other.
import * as THREE from 'three';
import { G } from '../core/glsl.js';
import { transmittance } from '../sky/atmosphere.js';
const D2R = Math.PI / 180, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const base = { tod: 15, cover: .30, dens: 1, base: 1.5, top: 3.3, mega: 0, cirrus: .5, haze: 1, fog: 0, fogTop: 30, wind: .45, rain: 0, bolt: 0, dim: 0, planets: 0, dayMoon: 0, stars: 1, sea: -62, curl: 0, pool: 0, island: 0, heat: 1, sunRate: 0 };
export const STATES = {
  day: { ...base, name: 'Clear day' },
  golden: { ...base, tod: 17.12, cover: .40, cirrus: .9, haze: 1.5, heat: .4, name: 'Golden hour' },
  night: { ...base, tod: 22.6, cover: .18, cirrus: .06, haze: .8, wind: .3, heat: 0, name: 'Night' },
  storm: { ...base, tod: 15.6, cover: .97, dens: 1.7, base: .85, top: 5.6, cirrus: 0, haze: 5, fog: .0022, fogTop: 90, wind: 1.5, rain: 1, bolt: 1, dim: 1, heat: 0, name: 'Massive storm' },
  impossible: { ...base, tod: 18.03, cover: .30, mega: 1, cirrus: .8, haze: 1.1, planets: 1, dayMoon: 1, stars: 2.2, heat: 0, name: 'Impossible sky' },
  endless: { ...base, tod: 17.66, cover: .42, cirrus: 1, haze: 1.7, heat: .2, wind: .3, name: 'Endless sunset' },
  fog: { ...base, tod: 8.2, cover: .55, haze: 3, fog: .016, fogTop: 16, wind: .15, heat: 0, name: 'Morning fog' },
  rain: { ...base, tod: 14, cover: .88, dens: 1.2, base: 1.1, top: 3.6, cirrus: 0, haze: 3, fog: .0008, fogTop: 60, wind: .5, rain: .4, dim: .55, heat: 0, name: 'Soft rain' },
};
export class Environment {
  constructor(sky, probes) {
    this.sky = sky; this.probes = probes; this.c = { ...STATES.day }; this.t = { ...STATES.day }; this.key = 'day'; this.dur = 40; this.wx = 0; this.wz = 0; this.wet = 0; this.flash = 0; this.time = 0; this.sun = new THREE.Vector3(); this.moon = new THREE.Vector3(); this.keyDir = new THREE.Vector3(0, 1, 0); this.keyCol = new THREE.Vector3(); this.version = 0; this.giDirty = true; this.sunK = 0; this.bolts = []; this.onBolt = null; this.skyIrr = new THREE.Vector3(2, 2.4, 3); this.patch = null; this.starRot = 0; this.lastEnv = -9; this.over = {}; this.lim = 0;
    this.apply(true);
  }
  set(key, dur = 40, extra = {}) { this.key = key; const o = { ...STATES[key], ...extra }; for (const k of ['sea', 'curl', 'pool', 'island', 'planets', 'dayMoon']) if (extra[k] === undefined && this.keep?.[k] !== undefined) o[k] = Math.max(o[k], this.keep[k]); this.from = { ...this.c }; this.t = o; let a = this.c.tod, b = o.tod; if (b < a - .05) b += 24; this.todFrom = a; this.todTo = b; this.dur = dur; this.p = 0; if (dur <= 0) { this.p = 1; this.c = { ...o }; this.apply(true); } }
  tune(o, dur = 30) { this.from2 = {}; this.to2 = o; for (const k in o) this.from2[k] = this.c[k]; this.p2 = 0; this.dur2 = dur; }
  step(dt) {
    this.time += dt; let ch = false; if (this.p < 1) { this.p = Math.min(1, this.p + dt / this.dur); const e = this.p * this.p * (3 - 2 * this.p); for (const k in this.t) if (typeof this.t[k] === 'number' && k !== 'tod') this.c[k] = this.from[k] + (this.t[k] - this.from[k]) * (k === 'rain' ? ss(.45, 1, this.p) : k === 'stars' ? this.p : e); this.c.tod = (this.todFrom + (this.todTo - this.todFrom) * e) % 24; ch = true; } else if (this.key !== 'endless') { this.c.tod = (this.c.tod + dt / 3600 * 6 * (this.key === 'impossible' ? 0 : 1)) % 24; }
    if (this.p2 < 1) { this.p2 = Math.min(1, this.p2 + dt / this.dur2); const e = this.p2 * this.p2 * (3 - 2 * this.p2); for (const k in this.to2) { this.c[k] = this.from2[k] + (this.to2[k] - this.from2[k]) * e; this.t[k] = this.to2[k]; if (this.from) this.from[k] = this.c[k]; } if (this.p2 >= 1 && this.from) for (const k in this.to2) this.from[k] = this.to2[k]; }
    const w = this.c.wind; this.wx += dt * .0055 * (.4 + w); this.wz += dt * .0022 * (.4 + w); this.starRot += dt * .0007;
    this.wet += ((this.c.rain > .02 ? 1 : 0) - this.wet) * dt * (this.c.rain > .02 ? .05 + .10 * this.c.rain : .012); if (this.wet < .002) this.wet = 0;
    // lightning
    this.flash *= Math.exp(-dt * 9); if (this.c.bolt > .05 && Math.random() < dt * .16 * this.c.bolt) this.strike(); for (const b of this.bolts) { b.t += dt; for (const f of b.f) if (!f[2] && b.t > f[0]) { f[2] = 1; this.flash = Math.max(this.flash, f[1]); } } this.bolts = this.bolts.filter(b => b.t < 1.2);
    this.apply(false); this.moving = ch;
  }
  strike(dist) { const d = dist ?? 700 + Math.random() * 3600, a = Math.random() * 6.28; const b = { t: 0, x: Math.sin(a) * d, z: Math.cos(a) * d, d, f: [[0, 1], [.07 + Math.random() * .06, .5], [.17 + Math.random() * .12, .85]] }; this.bolts.push(b); this.onBolt?.(b); }
  apply() {
    const c = this.c, t = c.tod, el = 56 * D2R * Math.sin(Math.PI * (t - 6) / 12), u = ((t - 6 + 24) % 24) / 12, az = (u <= 1 ? 120 + u * 102 : 222 + (u - 1) * 258) * D2R; this.sky.sunAt(el, az, this.sun); this.sunEl = el / D2R;
    const mt = cl(((t - 17.5 + 24) % 24) / 13, 0, 1), mel = (6 + 44 * Math.sin(Math.PI * mt)) * D2R * (mt >= 1 ? 0 : 1); this.sky.sunAt(mel, (118 + mt * 105) * D2R, this.moon); const nightK = ss(-1, -7, this.sunEl);
    const tr = transmittance(.05, Math.sin(el)), up = ss(-1.1, .9, this.sunEl), occ = 1 - ss(.62, .93, c.cover) * .985, E0 = this.sky.E0; const sun = new THREE.Vector3(tr[0], tr[1], tr[2]).multiplyScalar(E0 * up * occ); const moonE = .045 * nightK * occ;
    this.isMoon = sun.y < .004 && nightK > .02; if (this.isMoon) { this.keyDir.copy(this.moon); this.keyCol.set(.62, .78, 1).multiplyScalar(moonE); } else { this.keyDir.copy(this.sun); if (this.keyDir.y < .012) { this.keyDir.y = .012; this.keyDir.normalize(); } this.keyCol.copy(sun); }
    G.uSunDir.value.copy(this.keyDir); G.uSunCol.value.copy(this.keyCol); this.sunK = t;
    const tc = transmittance(2.6, Math.max(-.02, Math.sin(el) + .018)), cE = new THREE.Vector3(tc[0], tc[1], tc[2]).multiplyScalar(E0 * ss(-3.4, .2, this.sunEl)); if (this.isMoon) cE.set(.6, .78, 1).multiplyScalar(moonE * 1.1); this.cloudE = cE;
    const dim = c.dim; G.uFogTint.value.set(1 - .62 * dim, 1 - .60 * dim, 1 - .57 * dim); G.uFog.value.set(c.haze / 17000, 1 / 1500, c.fog, c.fogTop); G.uWet.value = this.wet; G.uRain.value = c.rain; G.uTime.value = this.time; const wA = .6 + .2 * Math.sin(this.time * .05); G.uWind.value.set(Math.cos(wA), Math.sin(wA), c.wind * (.8 + .35 * Math.sin(this.time * .31) + .2 * Math.sin(this.time * .83)), 0); G.uCurl.value = c.curl; G.uFlash.value.set(.75, .85, 1.1).multiplyScalar(this.flash * 9);
    G.uCloudSh.value.set(this.wx * .33, this.wz * .33, cl(.76 - c.cover * .5, .3, .8), ss(.12, .35, c.cover) * (1 - ss(.6, .85, c.cover)) * .72 * ss(3, 14, this.sunEl)); this.seaLv = c.sea;
    const gr = new THREE.Vector3(.40, .29, .19).multiplyScalar(1 / Math.PI); const s = Math.max(0, this.keyDir.y); this.ground = new THREE.Vector3((this.keyCol.x * s + this.skyIrr.x) * gr.x, (this.keyCol.y * s + this.skyIrr.y) * gr.y, (this.keyCol.z * s + this.skyIrr.z) * gr.z); if (c.sea > -40) this.ground.lerp(new THREE.Vector3(.02, .07, .09).multiplyScalar(this.skyIrr.y * .5), ss(-20, -1, c.sea) * .85);
  }
  bodies() {
    const B = this.sky.B, c = this.c, D = (el, az, r, i, type, br, spin = 0, tilt = .3) => { const v = this.sky.sunAt(el * D2R, az * D2R, new THREE.Vector3()); B.uB.value[i].set(v.x, v.y, v.z, Math.sin(r * D2R)); B.uBt.value[i].set(type, br, spin, tilt); }; const p = c.planets, m = c.dayMoon, nk = ss(-1, -7, this.sunEl);
    const mv = this.moon; B.uB.value[0].set(mv.x, mv.y, mv.z, Math.sin(.95 * D2R)); B.uBt.value[0].set(1, nk * .9, 0, .1);
    D(17 + 2.5 * Math.sin(this.time * .004), 146, 8.6, 1, 1, m, this.time * .0002, .25); D(37, 206, 13.5, 2, 3, p, this.time * .0008, .55); D(24, 236, 3.1, 3, 4, p, .3, .1); D(52, 160, 1.7, 4, 1, p, .6, .4); D(12, 176, 2.3, 5, 2, p * .9, .1, -.3); const L = this.sun.clone(); if (L.y < .15) L.y = .15; B.uBL.value.copy(p > .01 || m > .01 ? new THREE.Vector3(L.x * .62, Math.max(.0, L.y * .6 - .1), L.z * .2 - .8).normalize() : L.normalize());
    if (nk > .5 && p < .01 && m < .01) B.uBL.value.set(mv.x * .3 - .55, .45, mv.z * .3 - .8).normalize(); const k = 11 * (.10 + .90 * ss(-9, 6, this.sunEl)); B.uBsun.value.set(k, k * .97, k * .92); B.uDisc.value = .10 + .52 * p;
  }
  // refresh sky, clouds, environment slot and ambient SH. `full` renders everything now.
  sky_(full) {
    const c = this.c, S = this.sky; this.bodies(); const tr = transmittance(.05, Math.sin(this.sunEl * D2R)); S.update({ sunDir: this.sun, moonDir: this.moon, moonE: .045 * ss(-1, -7, this.sunEl), cover: c.cover, dens: c.dens, base: c.base, top: c.top, mega: c.mega, cirrus: c.cirrus, wx: this.wx * 100 % 1000, wz: this.wz * 100 % 1000, t: this.time, keyIsMoon: this.isMoon, cloudE: this.cloudE, bodyLight: this.sun, stars: c.stars * .55 * ss(-2, -11, this.sunEl - 3 * c.planets), starRot: this.starRot, sunVis: new THREE.Vector3(...tr).multiplyScalar(this.sunEl > -1.5 ? 1 : 0), ground: this.ground });
    if (full) { S.clouds(true); S.acc = .5; S.clouds(2); S.clouds(2); S.clouds(2); this.env(true); } else S.clouds(false);
  }
  env(sync) { this.probes.sky(this.sky.mEnv); this.probes.readSH(({ sh, patch }) => { for (let k = 0; k < 9; k++)G.uSH.value[k].set(...sh[k]); this.patch = patch; const f = k => sh[0][k] * .886227 + sh[1][k] * 1.023328 + sh[6][k] * -.247708; this.skyIrr.set(f(0), f(1), f(2)); this.sky.amb.top.copy(patch.top).multiplyScalar(1); this.sky.amb.gr.copy(patch.gr); this.sky.amb.ho.copy(patch.ho); this.version++; this.giDirty = true; }, sync); }
}
