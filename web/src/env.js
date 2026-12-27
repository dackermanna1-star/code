// Time of day, sun and moon for Tokyo (35.68 N, 139.77 E, JST), weather, and the shared Env uniform block.
import { ENV_FLOATS } from './shaders.js';
import { DEG, clamp, lerp, smooth, norm } from './math.js';
const LAT = 35.68 * DEG, LON = 139.77;
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
// colour keys by solar altitude in degrees (linear light)
const KEYS = [
  [-18, { zen: [.006, .010, .026], hz: [.030, .032, .055], glow: [.034, .034, .056], sun: [0, 0, 0], sky: [.030, .036, .062], gnd: [.022, .021, .024] }],
  [-8, { zen: [.022, .036, .095], hz: [.10, .095, .15], glow: [.26, .14, .13], sun: [0, 0, 0], sky: [.070, .080, .135], gnd: [.045, .040, .050] }],
  [-3, { zen: [.070, .11, .25], hz: [.32, .25, .30], glow: [.92, .40, .19], sun: [0, 0, 0], sky: [.19, .20, .29], gnd: [.11, .095, .105] }],
  [1, { zen: [.13, .20, .40], hz: [.56, .41, .36], glow: [1.45, .66, .24], sun: [1.15, .42, .14], sky: [.30, .30, .37], gnd: [.17, .14, .13] }],
  [7, { zen: [.17, .30, .56], hz: [.70, .60, .52], glow: [1.35, .88, .46], sun: [1.75, .98, .50], sky: [.40, .43, .52], gnd: [.22, .19, .165] }],
  [18, { zen: [.17, .35, .68], hz: [.66, .74, .82], glow: [1.05, .95, .80], sun: [1.95, 1.62, 1.18], sky: [.46, .53, .66], gnd: [.25, .235, .215] }],
  [50, { zen: [.14, .34, .73], hz: [.62, .75, .88], glow: [.82, .86, .90], sun: [2.0, 1.88, 1.62], sky: [.48, .57, .72], gnd: [.28, .27, .25] }]];
export function solar(day, hour) { // direction in world axes (+x east, +y up, -z north)
  const g = TAU_(day + (hour - 12) / 24 - 1), dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g), eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
  const H = ((hour * 60 + eq + 4 * (LON - 135)) / 4 - 180) * DEG, up = Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(H), e = -Math.cos(dec) * Math.sin(H), n = Math.sin(dec) * Math.cos(LAT) - Math.cos(dec) * Math.sin(LAT) * Math.cos(H); return [e, up, -n];
}
const TAU_ = d => 2 * Math.PI * d / 365;
export const WEATHER = { clear: { cloud: .12, dark: 0, vis: 42000, rain: 0, storm: 0 }, cloudy: { cloud: .72, dark: .35, vis: 24000, rain: 0, storm: 0 }, haze: { cloud: .3, dark: .1, vis: 9000, rain: 0, storm: 0 }, rain: { cloud: 1, dark: .75, vis: 6500, rain: .65, storm: 0 }, storm: { cloud: 1, dark: 1, vis: 4200, rain: 1, storm: 1 } };
export class Env {
  constructor() { this.hour = 16.6; this.day = 288; this.rate = 1 / 60; this.weather = 'clear'; this.w = { ...WEATHER.clear }; this.t = 0; this.flash = 0; this.nextFlash = 5; this.wet = 0; this.onThunder = null; this.f = new Float32Array(ENV_FLOATS); this.expose = 1; this.update(0, [0, 0, 0]); }
  update(dt, cam) {
    this.t += dt; this.hour = (this.hour + dt * this.rate / 60 + 24) % 24; const T = WEATHER[this.weather], k = 1 - Math.exp(-dt * .35), w = this.w; for (const q in w) w[q] += (T[q] - w[q]) * k; this.wet += ((w.rain > .1 ? 1 : 0) - this.wet) * (1 - Math.exp(-dt * (w.rain > .1 ? .12 : .02)));
    const sun = this.sun = solar(this.day, this.hour), alt = Math.asin(clamp(sun[1], -1, 1)) / DEG; this.alt = alt; let i = 0; while (i < KEYS.length - 2 && alt > KEYS[i + 1][0]) i++; const [a, A] = KEYS[i], [b, B] = KEYS[i + 1], t = smooth(a, b, alt), C = {}; for (const q in A) C[q] = mix3(A[q], B[q], clamp(t, 0, 1));
    const g = w.dark, day = smooth(-6, 10, alt), over = mix3([.02, .022, .03], [.42, .45, .48], day); C.zen = mix3(C.zen, over.map(v => v * .8), g * .9); C.hz = mix3(C.hz, over, g * .85); C.glow = mix3(C.glow, over.map(v => v * 1.05), g * .95); C.sun = C.sun.map(v => v * (1 - g * .93)); C.sky = mix3(C.sky, over.map(v => v * .95 + .012), g * .8); C.gnd = mix3(C.gnd, over.map(v => v * .42 + .012), g * .7);
    // night sky glow over the city, stronger under cloud
    const night = this.night = clamp(smooth(3.5, -5, alt) + g * .35 * day, 0, 1), nn = smooth(0, -10, alt); C.hz = C.hz.map((v, j) => v + [.055, .038, .030][j] * nn * (1 + g * 1.2)); C.zen = C.zen.map((v, j) => v + [.010, .008, .009][j] * nn * (1 + g * 3));
    const moonA = this.day / 29.53 * 2 * Math.PI, mh = (this.hour - 12 + 24 - 9.6) % 24 + 0; const m = solar(this.day + 182, (this.hour + 12) % 24); this.moon = norm([m[0], Math.max(m[1], -.2), m[2]]); const moonUp = smooth(-.02, .12, this.moon[1]) * nn * (1 - g);
    let dir = sun, col = C.sun, isSun = 1; if (alt < -2.5) { dir = this.moon; col = [.055, .070, .115].map(v => v * moonUp); isSun = 0; } dir = [dir[0], Math.max(dir[1], .035), dir[2]]; dir = norm(dir);
    if (w.storm > .4) { this.nextFlash -= dt; if (this.nextFlash < 0) { this.nextFlash = 5 + Math.random() * 16; this.flash = 1; this.flash2 = .16 + Math.random() * .2; const d = 400 + Math.random() * 5000; this.onThunder && this.onThunder(d); } } if (this.flash2 > 0) { this.flash2 -= dt; if (this.flash2 <= 0) this.flash = Math.max(this.flash, .75); } this.flash *= Math.exp(-dt * 7); if (this.flash < .004) this.flash = 0;
    const h = this.hour, lit = h < 5 ? lerp(.30, .16, h / 5) : h < 7 ? .34 : h < 16 ? .6 : h < 19 ? lerp(.7, 1, (h - 16) / 3) : h < 22 ? 1 : lerp(1, .32, (h - 22) / 2); this.lit = lit; const f = this.f; this.dir = dir; this.isSun = isSun; const shadow = smooth(.03, .1, dir[1]) * (1 - g * .95) * (isSun ? 1 : moonUp);
    f.set([...dir, isSun], 0); f.set([...col, shadow], 4); f.set([...C.sky, night], 8); f.set([...C.gnd, this.wet], 12); f.set([...C.hz, 3 / w.vis * .75], 16); f.set([...C.glow, this.flash], 20); f.set([...C.zen, this.t % 3600], 24); f.set([...cam, lit], 28); f[34] = smooth(2.5, -3, alt) + g * .5 * day; f[35] = w.cloud; this.C = C; this.stars = smooth(-6, -14, alt) * (1 - w.cloud) * .7;
  }
}
