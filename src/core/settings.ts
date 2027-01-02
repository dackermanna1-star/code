/** Graphics, comfort and sound settings with presets tuned for an M1 MacBook Air (8-core GPU, fanless, shared memory). */
export interface Settings {
  preset: 'low' | 'medium' | 'high' | 'custom';
  /** maximum rendered pixels (millions) before upscaling to the display */
  megapixels: number; dynamicRes: boolean; fpsCap: 30 | 60 | 0;
  shadows: 0 | 1 | 2 | 3; msaa: 0 | 2 | 4; ao: 0 | 1 | 2; bloom: boolean; shafts: boolean; reflections: 0 | 1 | 2;
  textureSize: 256 | 512 | 1024; anisotropy: 1 | 4 | 8; vegetation: number; detail: number; particles: number; people: number;
  fov: number; sensitivity: number; invertY: boolean; headBob: number; volume: number; ambience: number; effects: number;
  guide: boolean; subtitles: boolean; reducedMotion: boolean; textScale: number; freezeTime: boolean;
}
type Gfx = Pick<Settings, 'megapixels' | 'dynamicRes' | 'fpsCap' | 'shadows' | 'msaa' | 'ao' | 'bloom' | 'shafts' | 'reflections' | 'textureSize' | 'anisotropy' | 'vegetation' | 'detail' | 'particles' | 'people'>;
export const PRESETS: Record<'low' | 'medium' | 'high', Gfx> = {
  low: { megapixels: 0.9, dynamicRes: true, fpsCap: 60, shadows: 1, msaa: 2, ao: 0, bloom: true, shafts: false, reflections: 0, textureSize: 512, anisotropy: 1, vegetation: 0.4, detail: 0.6, particles: 0.4, people: 0.5 },
  medium: { megapixels: 1.5, dynamicRes: true, fpsCap: 60, shadows: 2, msaa: 4, ao: 1, bloom: true, shafts: true, reflections: 1, textureSize: 1024, anisotropy: 4, vegetation: 0.7, detail: 1, particles: 0.8, people: 1 },
  high: { megapixels: 2.3, dynamicRes: true, fpsCap: 60, shadows: 3, msaa: 4, ao: 2, bloom: true, shafts: true, reflections: 2, textureSize: 1024, anisotropy: 8, vegetation: 1, detail: 1.35, particles: 1, people: 1 },
};
export const DEFAULTS: Settings = { preset: 'medium', ...PRESETS.medium, fov: 68, sensitivity: 1, invertY: false, headBob: 0.6, volume: 0.8, ambience: 1, effects: 1, guide: false, subtitles: true, reducedMotion: false, textScale: 1, freezeTime: false };
const KEY = 'ttm.settings.v1';
export function loadSettings(): Settings { let s = { ...DEFAULTS }; try { const j = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (j) s = { ...s, ...j }; else if (matchMedia('(prefers-reduced-motion: reduce)').matches) { s.reducedMotion = true; s.headBob = 0; } } catch { /* storage unavailable */ } return s; }
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }
