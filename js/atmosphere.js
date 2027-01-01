// Sky, sun, moon and weather. One unit of light is 1000 lux, and the ratios between noon, moonlight, a flashlight and a
// flame are the real ones; `pre` rescales everything by a slowly moving factor so half-float buffers keep precision at night.
import { clamp, lerp, smooth, rng, TAU } from './util.js';
const LAT = -3.1 * Math.PI / 180, DEC = -.16;                           // Manaus, early in the rainy season
const body = (h, dec) => { const H = (h - 12) / 24 * TAU, sl = Math.sin(LAT), cl = Math.cos(LAT), y = sl * Math.sin(dec) + cl * Math.cos(dec) * Math.cos(H), x = -Math.cos(dec) * Math.sin(H), z = -(Math.sin(dec) - sl * y) / cl; const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
/** Weather keeps its own slow clock: dry spells, drizzle, showers, downpours, storms. */
export const WEATHER = { clear: { rain: 0, cloud: .22, wind: .22, storm: 0 }, mist: { rain: 0, cloud: .5, wind: .1, storm: 0, mist: 1 }, overcast: { rain: 0, cloud: .9, wind: .35, storm: 0 }, drizzle: { rain: .14, cloud: .92, wind: .25, storm: 0 }, rain: { rain: .45, cloud: 1, wind: .42, storm: .15 }, downpour: { rain: 1, cloud: 1, wind: .68, storm: .5 }, storm: { rain: .85, cloud: 1, wind: 1, storm: 1 } };
const NEXT = { clear: ['clear', 'overcast', 'mist', 'overcast'], mist: ['clear', 'overcast', 'drizzle'], overcast: ['drizzle', 'rain', 'clear', 'downpour'], drizzle: ['rain', 'overcast', 'mist', 'downpour'], rain: ['downpour', 'drizzle', 'storm', 'overcast'], downpour: ['storm', 'rain', 'drizzle'], storm: ['downpour', 'rain', 'drizzle'] };

export class Atmosphere {
  constructor() { this.hour = 15.4; this.dayMinutes = 24; this.mode = 'auto'; this.kind = 'overcast'; this.left = 70; this.r = rng(Date.now() & 0xffff); this.cur = { ...WEATHER.clear, cloud: .4, mist: 0 }; this.wet = .35; this.puddle = .28; this.windT = 0; this.gust = 0; this.time = 0; this.flash = 0; this.bolts = []; this.onThunder = null; this.nextBolt = 8; this.exposure = 0; }
  set(mode) { this.mode = mode; if (mode !== 'auto') this.kind = mode; else this.left = 20; }
  update(dt, run = true) {
    this.time += dt; if (run && this.dayMinutes > 0) this.hour = (this.hour + dt * 24 / (this.dayMinutes * 60)) % 24;
    if (this.mode === 'auto' && (this.left -= dt) < 0) { let k = this.r.pick(NEXT[this.kind]); if (k === 'mist' && this.hour > 9 && this.hour < 18) k = 'overcast'; this.kind = k; this.left = this.r.range(60, 190); }
    const t = WEATHER[this.kind], c = this.cur, k = (r) => 1 - Math.exp(-dt / r); c.cloud += (t.cloud - c.cloud) * k(11); const ramp = c.cloud > .8 || t.rain < c.rain ? 1 : .15; c.rain += (t.rain * (.86 + .14 * Math.sin(this.time * .13) * Math.sin(this.time * .047)) - c.rain) * k(t.rain > c.rain ? 9 : 14) * ramp; c.wind += (t.wind - c.wind) * k(8); c.storm += (t.storm - c.storm) * k(10); const dawn = smooth(4, 5.6, this.hour) * (1 - smooth(7.2, 9.5, this.hour)); c.mist = lerp(c.mist, Math.max(t.mist || 0, dawn * .8, clamp(this.wet - .5) * .7 * (1 - c.rain)), k(12)); if (c.rain < .002) c.rain = 0;
    const g = .5 + .5 * Math.sin(this.time * .19 + 2 * Math.sin(this.time * .061)); this.gust = c.wind * (.55 + .75 * g * g); this.windT += dt * (.5 + 1.5 * this.gust);
    this.wet = clamp(this.wet + dt * (c.rain > .01 ? .012 + c.rain * .10 : -.0022 * (1 + .6 * (1 - c.cloud))), .12, 1); this.puddle = clamp(this.puddle + dt * (c.rain * .010 - .0011), .12, 1); this.drip = clamp(Math.max(c.rain, (this.wet - .3) * .5));
    // lightning: a few return strokes inside one flash, thunder follows at the speed of sound
    this.nextBolt -= dt * c.storm; if (this.nextBolt < 0 && c.storm > .08) { this.nextBolt = this.r.range(3.5, 17); this.strike(); }
    let f = 0; for (const b of this.bolts) { b.t += dt; for (const s of b.s) { const x = b.t - s[0]; if (x > 0) f = Math.max(f, s[1] * Math.exp(-x * 17) * b.e); } } this.flash = f; this.bolts = this.bolts.filter(b => b.t < 1.6); if (f > .01) this.flashDir = this.bolts[this.bolts.length - 1].dir;
  }
  strike(km = Math.pow(this.r(), 1.5) * 7 + .25) { const r = this.r, a = r() * TAU, e = clamp(1.5 / (km + .6), .08, 1.5); const s = [[0, r.range(.5, 1)]]; for (let i = 0, n = r.int(4); i < n; i++) s.push([s[i][0] + r.range(.045, .17), r.range(.35, 1)]); const y = clamp(1.3 - km * .16, .5, 1.3), l = Math.hypot(1, y); this.bolts.push({ t: 0, s, e, km, dir: [Math.cos(a) / l, y / l, Math.sin(a) / l] }); this.onThunder?.(km, a); }

  /** Writes light colours into the renderer's uniforms; returns what the other systems need to know. */
  apply(U, lampOn) {
    const S = body(this.hour, DEC), M = body((this.hour + 11.1) % 24, .22), c = this.cur, el = Math.asin(S[1]) * 180 / Math.PI, me = Math.asin(M[1]) * 180 / Math.PI;
    const am = 1 / Math.max(.045, S[1] + .05), ext = [Math.exp(-.07 * am), Math.exp(-.14 * am), Math.exp(-.30 * am)], clr = 1 - smooth(.25, .85, c.cloud), day = smooth(-1, 7, el); const sun = ext.map(e => 112 * e * day * clr * (1 - c.rain));
    // sky light falls by orders of magnitude through dusk, as it does outside
    const tw = el > 8 ? 1 : Math.exp((el - 8) * (el > -4 ? .24 : .24) + (el < 0 ? el * .36 : 0)), over = lerp(1, lerp(.95, .22, c.rain), smooth(.4, 1, c.cloud)); let sky = mix3([12.5, 15, 18.5], [13, 14.2, 14.8], smooth(.3, .9, c.cloud)).map(v => v * tw * over); const warm = smooth(14, 1, el) * smooth(-9, 0, el) * (1 - .75 * smooth(.4, 1, c.cloud)); sky = [sky[0] * (1 + .5 * warm), sky[1] * (1 + .02 * warm), sky[2] * (1 - .25 * warm)];
    const moonUp = smooth(-1, 12, me) * (1 - .93 * smooth(.3, 1, c.cloud)), ms = [.00030, .00033, .00040].map(v => v * moonUp); sky = sky.map((v, i) => v + [.9e-5, 1.15e-5, 1.7e-5][i] * (.35 + 1.6 * moonUp)); const level = sky[1] + sun[1] * .1; const night = 1 - smooth(-9, -1.5, el);
    const pre = clamp(.9 / (level + .07), 1, 12); const useSun = sun[1] > ms[1]; let dir = useSun ? S : M, dc = useSun ? sun : ms; let flashed = false; const fl = this.flash * lerp(1, .011, night);      // an eye open to the dark takes a strike as a lit frame, not a white one
    if (fl > 2e-5) { const e = fl * 5.5; if (e > dc[1]) { dir = this.flashDir; dc = [e * .82, e * .9, e * 1.08]; flashed = true; } sky = sky.map((v, i) => v + fl * [.5, .56, .68][i]); }
    const sy = Math.max(0, dir[1]), v = (u, a, k = pre) => u.value.set(a[0] * k, a[1] * k, a[2] * k); U.uSunDir.value.set(...dir); const low = flashed ? 1 : smooth(.03, .22, dir[1]); v(U.uSunCol, dc.map(x => x * low)); v(U.uSkyCol, sky);
    const can = sky.map((s, i) => (s * .030 + dc[i] * sy * .0085) * [.66, .92, .40][i]); v(U.uCanCol, can); v(U.uBounce, sky.map((s, i) => (s * .012 + dc[i] * sy * .005) * [1.1, .82, .5][i]));
    const hz = mix3(sky, [sky[0] * 1.5, sky[1] * 1.05, sky[2] * .7], warm), zen = mix3([.30, .52, .95].map((k, i) => sky[i] * k), sky.map(s => s * .5), smooth(.3, .9, c.cloud)); v(U.uSkyZen, zen, pre * 1.15); v(U.uSkyHor, hz, pre * 1.25); v(U.uDiscCol, useSun ? sun.map(x => x * 30) : ms.map(x => x * 60)); U.uDiscDir.value.set(...(useSun ? S : M)); U.uCloud.value.set(clamp(c.cloud), smooth(.5, 1, c.cloud) * .4 + c.rain * .6); U.uStars.value = night * 2.4e-4 * pre; U.uFlash.value = fl * .5 * pre; if (this.flashDir) U.uFlashDir.value.set(...this.flashDir);
    U.uFog.value.set(.0016 + .021 * c.mist + .013 * c.rain + .0012 * night, .045 * c.mist + .0022 * clamp(this.wet), 1.1 + 1.6 * c.mist, .62); U.uWet.value = smooth(.15, .9, this.wet); U.uRain.value = c.rain; U.uPuddle.value = this.puddle; U.uWind.value.set(.83, .56, this.gust, 0); U.uWindT.value = this.windT; U.uTime.value = this.time;
    // the eye: log-average by day, highlight-weighted at night so a lit patch never bleaches out; the floor keeps the dark dark
    const dusk = smooth(9, -3, el); U.uArith.value = lerp(.12, 1, night); U.uEx.value.set(lerp(.006, lampOn ? .0058 : .0005, night), lerp(3, 1.6, night), lerp(.19 * lerp(1, .42, dusk), lampOn ? .12 : .10, night) * Math.pow(2, this.exposure), lerp(.9, .8, night)); U.uGrade.value.set(lerp(.05, .075, night), .3, lerp(.020, .034, night), night); U.uExp.value = lerp(.35, 7, night);
    return { night, el, pre, useSun, moon: moonUp, drip: this.drip };
  }
}
