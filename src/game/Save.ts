export const ACTIONS = { throttle: 'Accelerate', brake: 'Brake / reverse', left: 'Steer left', right: 'Steer right', handbrake: 'Handbrake', shiftUp: 'Shift up', shiftDown: 'Shift down', camera: 'Change camera', look: 'Look back', horn: 'Horn', lights: 'Headlights', signalL: 'Signal left', signalR: 'Signal right', reset: 'Recover vehicle (hold)', replay: 'Crash replay', skip: 'Skip crash camera', weight: 'Plow weight on / off', map: 'Enlarge map' } as const;
export type Action = keyof typeof ACTIONS;
export type Preset = 'low' | 'medium' | 'high' | 'ultra';
export interface Settings {
  preset: Preset; /** false once the player has picked a preset */ autoPreset: boolean; autoRes: boolean; motionBlur: number; crashCam: boolean; shake: number; fov: number; grain: boolean;
  master: number; engine: number; effects: number; radio: number; subtitles: boolean;
  steer: number; vibration: boolean; abs: boolean; tcs: number; esc: number; manual: boolean; mph: boolean; keys: Record<Action, string[]>; traffic: number; damage: number; /** index into WEIGHTS */ weight: number; /** the weight the plow key switches to */ plow: number;
}
export interface SaveData { v: 1; settings: Settings; car: string; paint: Record<string, { hex: string; finish: number; rim: string }>; medals: Record<string, { medal: number; score: number }>; best: { escape: number; survive: number; topSpeed: number; crash: number }; distance: number; seenHelp: boolean }
export const DEFAULT_KEYS: Record<Action, string[]> = { throttle: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], handbrake: ['Space'], shiftUp: ['KeyE'], shiftDown: ['KeyQ'], camera: ['KeyC'], look: ['KeyV'], horn: ['KeyH'], lights: ['KeyL'], signalL: ['Comma'], signalR: ['Period'], reset: ['KeyR'], replay: ['KeyB'], skip: ['Enter'], weight: ['KeyG'], map: ['KeyM'] };
export const defaults = (): SaveData => ({
  v: 1, car: 'vandal', paint: {}, medals: {}, best: { escape: 0, survive: 0, topSpeed: 0, crash: 0 }, distance: 0, seenHelp: false,
  settings: { preset: 'high', autoPreset: true, autoRes: true, motionBlur: 0.55, crashCam: true, shake: 1, fov: 62, grain: true, master: 0.8, engine: 0.85, effects: 1, radio: 0.8, subtitles: true, steer: 1, vibration: true, abs: true, tcs: 0.7, esc: 0.5, manual: false, mph: true, keys: structuredClone(DEFAULT_KEYS), traffic: 1, damage: 1, weight: 0, plow: 3 },
});
const KEY = 'pursuit-wanted-save';
/** Browser storage can be missing or blocked, in which case progress lasts for the session only. */
export class Save {
  data: SaveData = defaults(); persistent = true;
  constructor() { try { const s = localStorage.getItem(KEY); if (s) { const d = JSON.parse(s) as SaveData, b = defaults(); if (d?.v === 1) this.data = { ...b, ...d, best: { ...b.best, ...d.best }, settings: { ...b.settings, ...d.settings, keys: { ...b.settings.keys, ...d.settings?.keys } } }; } } catch { this.persistent = false; } }
  write() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { this.persistent = false; } }
}
