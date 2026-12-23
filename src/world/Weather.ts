import { U } from '../render/shared';
import type { Sky } from '../render/Sky';
import type { Ground } from './Ground';
import { damp, moveTowards, saturate } from '../core/math';

export const WEATHERS = {
  clear: { name: 'Clear', cover: 0.18, rain: 0, fog: 0, wind: 1.5 }, overcast: { name: 'Overcast', cover: 0.82, rain: 0, fog: 0.04, wind: 3 }, drizzle: { name: 'Light rain', cover: 0.88, rain: 0.35, fog: 0.08, wind: 3 },
  rain: { name: 'Heavy rain', cover: 0.96, rain: 0.8, fog: 0.13, wind: 6 }, storm: { name: 'Thunderstorm', cover: 1, rain: 1, fog: 0.18, wind: 10 }, fog: { name: 'Fog', cover: 0.7, rain: 0, fog: 1, wind: 0.6 },
} as const;
export type WeatherId = keyof typeof WEATHERS;
/** Blends between presets. Roads take a while to soak and longer to dry; puddles lag behind the surface film. */
export class Weather {
  id: WeatherId = 'clear'; rain = 0; cover = 0.18; fog = 0; wind = 1.5; wx = 0; wz = 0; wet = 0; puddle = 0; bolt = 0; private nextBolt = 6; private lt = 0; private skyT = 0; onThunder: (dist: number) => void = () => {}; private forcedWet = -1;
  constructor(private sky: Sky, private ground: Ground) {}
  set(id: WeatherId, instant = false, wet = -1) { this.id = id; this.forcedWet = wet; if (instant) { const w = WEATHERS[id]; this.rain = w.rain; this.cover = w.cover; this.fog = w.fog; this.wind = w.wind; this.wet = wet >= 0 ? wet : saturate(w.rain * 1.6); this.puddle = wet >= 0 ? wet * 0.8 : saturate(w.rain * 1.1); this.apply(true); } }
  update(dt: number) {
    const w = WEATHERS[this.id], k = 0.12; this.rain = damp(this.rain, w.rain, k * 2, dt); this.cover = damp(this.cover, w.cover, k, dt); this.fog = damp(this.fog, w.fog, k, dt); this.wind = damp(this.wind, w.wind, k, dt); this.lt += dt;
    const tw = this.forcedWet >= 0 ? this.forcedWet : saturate(this.rain * 1.6); this.wet = moveTowards(this.wet, tw, dt * (tw > this.wet ? 0.05 : 0.006)); this.puddle = moveTowards(this.puddle, Math.min(1, tw * 0.9), dt * (tw > this.puddle ? 0.02 : 0.004));
    const g = 0.7 + 0.5 * Math.sin(this.lt * 0.37) * Math.sin(this.lt * 0.83 + 1); this.wx = Math.cos(0.7 + Math.sin(this.lt * 0.03)) * this.wind * g; this.wz = Math.sin(0.7 + Math.sin(this.lt * 0.03)) * this.wind * g;
    if (this.id === 'storm') { this.nextBolt -= dt; if (this.nextBolt <= 0) { this.nextBolt = 5 + Math.random() * 13; this.bolt = 1; const d = 0.4 + Math.random() * 2.6; setTimeout(() => this.onThunder(d), d * 900); } }
    this.bolt = Math.max(0, this.bolt - dt * 2.6); this.sky.flash = this.bolt > 0 ? this.bolt * (Math.sin(this.lt * 90) > -0.2 ? 1 : 0.25) : 0; this.skyT -= dt; const f = this.bolt > 0; if (this.skyT <= 0 || f) { this.skyT = 0.5; this.apply(false); }
    U.uWet.value = this.wet; U.uPuddle.value = this.puddle; U.uRain.value = this.rain; this.ground.wet = this.wet; this.ground.puddles = this.puddle;
  }
  private apply(force: boolean) { const s = this.sky; s.cover = this.cover; s.rainDim = this.rain; s.fogAmt = this.fog; s.update(force); U.uWet.value = this.wet; U.uPuddle.value = this.puddle; U.uRain.value = this.rain; this.ground.wet = this.wet; this.ground.puddles = this.puddle; }
}
