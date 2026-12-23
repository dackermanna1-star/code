import type * as THREE from 'three';
import type { PostSettings } from '../render/Post';
import type { Preset } from './Save';

export interface Quality { name: string; scale: number; minScale: number; dpr: number; msaa: number; shadow: number; shadowFar: number; ao: boolean; ssr: boolean; ssrSteps: number; dyn: number; bloom: boolean; tex: number; aniso: number; detail: number; view: number; props: number; hiDist: number; midDist: number; particles: number; traffic: number; peds: number; parked: number; probe: boolean; units: number; /** share of small debris */ debris: number; /** spill map size in pixels */ spill: number; note: string }
/** Presets are tuned so "High" is the target for a fanless laptop with dynamic resolution on. */
export const QUALITY_PRESETS: Record<Preset, Quality> = {
  low: { name: 'Low', scale: 0.75, minScale: 0.5, dpr: 1, msaa: 0, shadow: 1024, shadowFar: 110, ao: false, ssr: false, ssrSteps: 0, dyn: 4, bloom: true, tex: 512, aniso: 2, detail: 80, view: 420, props: 0.55, hiDist: 0, midDist: 26, particles: 0.45, traffic: 26, peds: 18, parked: 0.6, probe: false, units: 6, debris: 0.4, spill: 1024, note: 'Older or integrated graphics' },
  medium: { name: 'Medium', scale: 1, minScale: 0.6, dpr: 1, msaa: 2, shadow: 1536, shadowFar: 150, ao: false, ssr: true, ssrSteps: 10, dyn: 5, bloom: true, tex: 512, aniso: 4, detail: 120, view: 620, props: 0.8, hiDist: 5, midDist: 38, particles: 0.75, traffic: 36, peds: 32, parked: 0.85, probe: true, units: 7, debris: 0.7, spill: 1024, note: 'Steady frame rate on thin laptops' },
  high: { name: 'High', scale: 1, minScale: 0.6, dpr: 1.35, msaa: 4, shadow: 2048, shadowFar: 200, ao: true, ssr: true, ssrSteps: 16, dyn: 6, bloom: true, tex: 1024, aniso: 8, detail: 170, view: 900, props: 1, hiDist: 8, midDist: 55, particles: 1, traffic: 46, peds: 46, parked: 1, probe: true, units: 8, debris: 1, spill: 2048, note: 'Target for Apple silicon' },
  ultra: { name: 'Ultra', scale: 1, minScale: 0.75, dpr: 2, msaa: 4, shadow: 4096, shadowFar: 260, ao: true, ssr: true, ssrSteps: 28, dyn: 8, bloom: true, tex: 1024, aniso: 16, detail: 240, view: 1300, props: 1.25, hiDist: 16, midDist: 90, particles: 1.3, traffic: 60, peds: 70, parked: 1, probe: true, units: 8, debris: 1.3, spill: 2048, note: 'Dedicated graphics card' },
};
/** Nudges the render scale so frame time settles just under the target. */
export class AutoRes {
  /** Seconds spent below 30 fps with nothing left to scale down. */
  starved = 0; k = 1; private ema = 16; private hold = 0; private hist: number[] = [];
  /** ms = time between frames. Returns true when the scale moved. */
  update(ms: number, min: number, on: boolean) {
    if (!on) { const c = this.k !== 1; this.k = 1; this.starved = 0; return c; } if (ms > 250) return false; this.ema += (ms - this.ema) * 0.06; this.starved = this.k <= min * 1.02 && this.ema > 34 ? this.starved + ms / 1000 : 0; this.hold -= ms; this.hist.push(ms); if (this.hist.length > 90) this.hist.shift(); if (this.hold > 0) return false;
    if (this.ema > 21.5 && this.k > min) { this.k = Math.max(min, this.k * (this.ema > 30 ? 0.86 : 0.93)); this.hold = 900; return true; } if (this.ema < 17.4 && this.k < 1 && Math.max(...this.hist) < 24) { this.k = Math.min(1, this.k * 1.05); this.hold = 2600; return true; } return false;
  }
  get fps() { return 1000 / this.ema; }
}
export const postSettings = (q: Quality, k: number, mb: number, grain: boolean): PostSettings => ({ ao: q.ao, bloom: q.bloom, motionBlur: mb, ssr: q.ssr, msaa: q.msaa, scale: q.scale * k, grain });
/** WebGL reports the GPU on most browsers; use it only to pick a sensible first preset. */
export function suggestPreset(r: THREE.WebGLRenderer): Preset { try { const gl = r.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'), n = String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase(); if (/swiftshader|llvmpipe|software|basic render/.test(n)) return 'low'; if (/apple m[1-9]|apple gpu/.test(n)) return 'high'; if (/rtx|rx [67]\d\d\d|radeon pro/.test(n)) return 'ultra'; if (/gtx|radeon|arc/.test(n)) return 'high'; if (/mali|adreno|powervr/.test(n)) return 'low'; if (/intel|uhd|iris/.test(n)) return 'medium'; } catch { /* fall through */ } return 'medium'; }
