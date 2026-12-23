// Player settings, persisted. Graphics presets write the individual switches below.
import { bus } from './events.js';
const KEY = 'nightshift.settings';
export const PRESETS = {
  low: { scale: .6, msaa: 0, shadows: 512, reflections: 0, ssao: false, bloom: true, trees: .45, scrub: .25, rain: .4, grain: true, far: 90, tex: 512 },
  medium: { scale: .8, msaa: 2, shadows: 1024, reflections: .4, ssao: false, bloom: true, trees: .75, scrub: .6, rain: .7, grain: true, far: 130, tex: 1024 },
  high: { scale: 1, msaa: 4, shadows: 1024, reflections: .5, ssao: true, bloom: true, trees: 1, scrub: 1, rain: 1, grain: true, far: 170, tex: 1024 },
  ultra: { scale: 1.4, msaa: 4, shadows: 2048, reflections: .75, ssao: true, bloom: true, trees: 1, scrub: 1, rain: 1, grain: true, far: 230, tex: 1024 },
};
const DEFAULTS = { quality: 'medium', sensitivity: 1, invertY: false, fov: 72, headBob: true, subtitles: true, subtitleSize: 1, brightness: 1, grain: true, master: .9, sfx: 1, voice: 1, music: .8, ambience: .9, shift: 'full' };
let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* storage may be blocked */ }
export const settings = { ...DEFAULTS, ...saved };
export const gfx = { ...(PRESETS[settings.quality] || PRESETS.medium) };
export function setSetting(k, v) {
  settings[k] = v; if (k === 'quality') Object.assign(gfx, PRESETS[v]);
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* ignore */ }
  bus.emit('setting', { k, v });
}
