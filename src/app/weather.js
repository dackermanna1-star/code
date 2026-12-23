// Weather: what is happening overhead, and how slowly the street follows. Clouds gather before the rain, surfaces wet within seconds,
// puddles take a minute to fill and longer to go.
import { clamp, lerp, smooth } from '../core/math.js';
export const WEATHERS = [['clear', 'Clear'], ['overcast', 'Overcast'], ['drizzle', 'Drizzle'], ['rain', 'Rain'], ['storm', 'Thunderstorm'], ['after', 'After rain']];
//                  cloud  darkness rain   wet    puddles  wind    mist (1/m)    storm
const K = {
  clear:    { over: 0,    dark: 0,    rain: 0,    wet: 0,    pud: 0,    wind: 0.5,  mist: 0,       storm: 0 },
  overcast: { over: 1,    dark: 0,    rain: 0,    wet: 0,    pud: 0,    wind: 0.55, mist: 1.6e-4,  storm: 0 },
  drizzle:  { over: 1,    dark: 0.22, rain: 0.2,  wet: 0.8,  pud: 0.45, wind: 0.42, mist: 1.0e-3,  storm: 0 },
  rain:     { over: 1,    dark: 0.5,  rain: 0.62, wet: 1,    pud: 0.82, wind: 0.7,  mist: 1.15e-3, storm: 0 },
  storm:    { over: 1,    dark: 1,    rain: 1,    wet: 1,    pud: 1,    wind: 1.15, mist: 1.9e-3,  storm: 1 },
  after:    { over: 0.42, dark: 0,    rain: 0,    wet: 0.86, pud: 0.86, wind: 0.4,  mist: 2.0e-4,  storm: 0 },
};
const toward = (a, b, r) => (a < b ? Math.min(b, a + r) : Math.max(b, a - r));
export class Weather {
  constructor(R, calm) { this.R = R; this.calm = calm; this.kind = 'clear'; this.s = { ...K.clear }; this.next = 9; this.fl = []; this.acc = 0; this.onThunder = null; this.push(); }
  set(kind, now) { if (!K[kind]) kind = 'clear'; this.kind = kind; if (now) { Object.assign(this.s, K[kind]); this.fl.length = 0; this.push(); this.changed = true; } if (K[kind].storm) this.next = Math.min(this.next, 5); }
  push() { const x = this.R.wx, s = this.s; x.over = s.over; x.dark = s.dark; x.rain = s.rain; x.wet = s.wet; x.pud = s.pud; x.mist = s.mist; this.R.env.wind = s.wind; }
  // returns true when the light has changed enough for the sky to be redrawn
  update(dt, relight) {
    const s = this.s, k = K[this.kind], o0 = s.over, d0 = s.dark; s.over = toward(s.over, k.over, dt * 0.14); s.dark = toward(s.dark, k.dark, dt * 0.10); s.wind = toward(s.wind, k.wind, dt * 0.08); s.mist = toward(s.mist, k.mist, dt * 2.4e-4);
    const may = k.rain > s.rain ? smooth(0.45, 0.95, s.over) : 1; s.rain = toward(s.rain, k.rain, dt * 0.12 * may); // no rain before there is a cloud to fall from
    const tw = s.rain > 0.02 || this.kind === 'after' ? k.wet : Math.min(k.wet, s.wet), tp = s.rain > 0.02 || this.kind === 'after' ? k.pud : Math.min(k.pud, s.pud); s.wet = toward(s.wet, tw, dt * (tw > s.wet ? 0.05 + 0.12 * s.rain + (this.kind === 'after' ? 0.09 : 0) : 0.022)); s.pud = toward(s.pud, tp, dt * (tp > s.pud ? 0.015 + 0.045 * s.rain + (this.kind === 'after' ? 0.06 : 0) : 0.016)); s.storm = toward(s.storm, k.storm, dt * 0.1);
    this.push(); this.lightning(dt); this.acc += Math.abs(s.over - o0) + Math.abs(s.dark - d0); this.lt = (this.lt || 0) + dt; const moving = s.over !== k.over || s.dark !== k.dark; if (this.changed || (this.lt > 0.22 && this.acc > 0.004) || (this.acc > 0 && !moving)) { this.changed = false; this.acc = 0; this.lt = 0; relight(); }
  }
  lightning(dt) {
    const x = this.R.wx, s = this.s; if (s.storm > 0.85 && (this.next -= dt) < 0) { // a strike is a few return strokes a few hundredths of a second apart
      this.next = 7 + Math.random() ** 1.6 * 24; const far = 0.35 + Math.random() ** 0.8 * 4.2, seen = Math.random() < 0.62 && far < 3.4; x.az = Math.random() * 6.283; x.seed = Math.random() * 50; let t = 0; for (let i = 0, n = 2 + ((Math.random() * 4) | 0); i < n; i++) { this.fl.push([t, (i ? 0.35 + Math.random() * 0.65 : 1) * lerp(1.25, 0.35, clamp(far / 4.5, 0, 1)), seen]); t += 0.045 + Math.random() * 0.13; } this.onThunder?.(far, x.az);
    }
    let f = 0, b = 0; for (const e of this.fl) { e[0] -= dt; if (e[0] < 0) { const v = e[1] * Math.exp(e[0] * 13); f += v; if (e[2]) b = Math.max(b, e[1] * Math.exp(e[0] * 24)); } } this.fl = this.fl.filter((e) => e[0] > -0.6); const L = this.R.f, base = (L[this.R.overAt] || 0) * 1.5 + 0.035; x.flash = f > 0.004 ? f * base * (this.calm ? 0.18 : 1) : 0; x.bolt = b > 0.01 ? b * base * (this.calm ? 0.25 : 1) : 0;
  }
  get wetness() { return this.s.wet; }
}
