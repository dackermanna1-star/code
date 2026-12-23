import type { FxQuality } from '../fx/effects';
import type { PipelineOptions } from '../render/pipeline';
import type { SimQuality } from '../sim/protocol';
import { MAPS, type MapId } from '../world/maps';

export type PresetId = 'performance' | 'balanced' | 'high' | 'ultra';

/** Everything a graphics preset decides. Most of it is fixed when the engine is built. */
export interface Preset {
  id: PresetId;
  name: string;
  note: string;
  /** Tallest picture that is sent to the screen, and range of the internal resolution relative to it. */
  maxHeight: number;
  minScale: number;
  maxScale: number;
  pipe: Omit<PipelineOptions, 'maxW' | 'maxH'>;
  shadows: [number, number, number];
  textures: { hero: number; detail: number; aniso: number };
  /** Grass blades per row around the camera. */
  grass: number;
  lod: number;
  giWorkers: number;
  fx: FxQuality;
  sim: SimQuality;
}

const sim = (maxActive: number, maxBodies: number, minFragment: number, maxFires: number): SimQuality => ({
  maxActive,
  maxBodies,
  minFragment,
  cloth: true,
  maxFires,
});
export const PRESETS: readonly Preset[] = [
  {
    id: 'performance',
    name: 'Performance',
    note: 'For battery power or older graphics',
    maxHeight: 900,
    minScale: 0.42,
    maxScale: 0.67,
    pipe: { ao: 1, ssr: false, volumeSteps: 12, volumeDiv: 4, motionBlur: false, sunTaps: 5 },
    shadows: [1024, 1024, 2048],
    textures: { hero: 512, detail: 256, aniso: 2 },
    grass: 64,
    lod: 12,
    giWorkers: 1,
    fx: { puffs: 650, sparks: 1400, gravel: 1200, smoke: true, smokeIterations: 6 },
    sim: sim(420, 1000, 0.0042, 130),
  },
  {
    id: 'balanced',
    name: 'Balanced',
    note: 'Tuned for MacBook M1 at 60 frames per second',
    maxHeight: 1080,
    minScale: 0.45,
    maxScale: 0.72,
    pipe: { ao: 1, ssr: true, volumeSteps: 16, volumeDiv: 4, motionBlur: true, sunTaps: 8 },
    shadows: [1536, 1536, 3072],
    textures: { hero: 1024, detail: 512, aniso: 4 },
    grass: 92,
    lod: 17,
    giWorkers: 2,
    fx: { puffs: 1000, sparks: 2400, gravel: 2400, smoke: true, smokeIterations: 8 },
    sim: sim(800, 1800, 0.0024, 220),
  },
  {
    id: 'high',
    name: 'High',
    note: 'For M1 Pro and newer, or a dedicated graphics card',
    maxHeight: 1440,
    minScale: 0.5,
    maxScale: 0.8,
    pipe: { ao: 2, ssr: true, volumeSteps: 24, volumeDiv: 3, motionBlur: true, sunTaps: 10 },
    shadows: [2048, 2048, 4096],
    textures: { hero: 1024, detail: 512, aniso: 8 },
    grass: 120,
    lod: 26,
    giWorkers: 2,
    fx: { puffs: 1500, sparks: 3600, gravel: 4000, smoke: true, smokeIterations: 11 },
    sim: sim(1200, 2600, 0.0016, 300),
  },
  {
    id: 'ultra',
    name: 'Ultra',
    note: 'For the fastest desktop graphics cards',
    maxHeight: 2160,
    minScale: 0.6,
    maxScale: 1,
    pipe: { ao: 2, ssr: true, volumeSteps: 32, volumeDiv: 2, motionBlur: true, sunTaps: 14 },
    shadows: [2048, 3072, 4096],
    textures: { hero: 1024, detail: 512, aniso: 16 },
    grass: 150,
    lod: 40,
    giWorkers: 3,
    fx: { puffs: 2000, sparks: 5000, gravel: 6000, smoke: true, smokeIterations: 16 },
    sim: sim(1600, 3400, 0.0012, 400),
  },
];
export const preset = (id: PresetId): Preset => PRESETS.find((p) => p.id === id) ?? PRESETS[1]!;

/** Preset for a graphics chip, judged by its name. */
export function suggestPreset(renderer: string): PresetId {
  const n = renderer.toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(n)) return 'performance';
  const m = /apple m(\d+)( pro| max| ultra)?/.exec(n);
  if (m) return m[2] || Number(m[1]) >= 3 ? 'high' : 'balanced';
  if (/apple/.test(n)) return 'balanced';
  if (/rtx [345]0[789]0|rx (7[89]|9)\d\d0/.test(n)) return 'ultra';
  if (/rtx|radeon rx|geforce|arc/.test(n)) return 'high';
  return /intel|mali|adreno|uhd|iris/.test(n) ? 'performance' : 'balanced';
}

export interface Settings {
  map: MapId;
  preset: PresetId;
  time: string;
  fov: number;
  sensitivity: number;
  invertY: boolean;
  volume: number;
  /** Let the governor change resolution and effect budgets. */
  adaptive: boolean;
  motionBlur: boolean;
  shake: number;
  hurt: boolean;
  stats: boolean;
}
export const DEFAULTS: Settings = {
  map: 'penthouse',
  preset: 'balanced',
  time: 'golden',
  fov: 62,
  sensitivity: 1,
  invertY: false,
  volume: 0.8,
  adaptive: true,
  motionBlur: true,
  shake: 1,
  hurt: true,
  stats: false,
};

const KEY = 'bastion.settings.v1';
/** Saved settings, or null when nothing usable was stored. */
export function loadSettings(): Settings | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Settings> | null;
    if (!raw || typeof raw !== 'object') return null;
    const s = { ...DEFAULTS } as Record<keyof Settings, unknown>;
    for (const k of Object.keys(DEFAULTS) as (keyof Settings)[])
      if (typeof raw[k] === typeof DEFAULTS[k]) s[k] = raw[k];
    if (!(String(s.map) in MAPS)) s.map = DEFAULTS.map;
    return s as unknown as Settings;
  } catch {
    return null;
  }
}
export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode: settings last for this visit */
  }
}
