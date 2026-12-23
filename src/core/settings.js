// Player preferences and progress, kept in localStorage (which may be missing on file://).
const KEY = 'backrooms2';
export const store = { get(k, d) { try { const s = localStorage.getItem(KEY + '-' + k); return s === null ? d : JSON.parse(s); } catch { return d; } }, set(k, v) { try { localStorage.setItem(KEY + '-' + k, JSON.stringify(v)); } catch {} } };
export const DEFAULTS = { sens: 1, fov: 90, volume: 0.8, music: 0.6, voice: 0.9, quality: 'high', dynamic: true, bodycam: 1, gore: true, toggleAds: false, toggleCrouch: true, toggleLean: false, invert: false, fps: false, minimap: true, bob: 1, shake: 1, subtitles: true, crosshair: true, cap: true, difficulty: 'normal' };
export const settings = { ...DEFAULTS, ...store.get('settings', {}) };
export const saveSettings = () => store.set('settings', settings);
