import { DEFAULTS, EASY, type Keys } from './input.ts';
import { type ArenaId } from '../sim/arena.ts';
export type Mode = 'solo' | 'duel' | 'practice' | 'watch';
export interface Settings { mode: Mode; a: number; b: number; arena: ArenaId; level: number; rounds: number; partner: 'stand' | 'guard' | 'fight'; quality: number; master: number; voice: number; ambience: number; slowmo: boolean; replay: boolean; blood: number; shake: boolean; readout: boolean; easy: boolean; keys: [Keys, Keys]; easyKeys: [Keys, Keys] }
const KEY = 'rawbone.1', calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches;
const base = (): Settings => ({ mode: 'solo', a: 0, b: 1, arena: 'cistern', level: 1, rounds: 3, partner: 'stand', quality: (navigator.hardwareConcurrency || 4) > 6 && !matchMedia('(pointer:coarse)').matches ? 2 : 1, master: .8, voice: .8, ambience: .6, slowmo: true, replay: true, blood: 1, shake: !calm, readout: false, easy: true, keys: [{ ...DEFAULTS[0] }, { ...DEFAULTS[1] }], easyKeys: [{ ...EASY[0] }, { ...EASY[1] }] });
export function load(): Settings { const s = base(); try { const o = JSON.parse(localStorage.getItem(KEY) ?? '{}'); for (const k in s) if (k in o && typeof o[k] === typeof s[k as keyof Settings]) (s as unknown as Record<string, unknown>)[k] = o[k]; s.keys = [{ ...DEFAULTS[0], ...o.keys?.[0] }, { ...DEFAULTS[1], ...o.keys?.[1] }]; s.easyKeys = [{ ...EASY[0], ...o.easyKeys?.[0] }, { ...EASY[1], ...o.easyKeys?.[1] }]; } catch { /* private mode or blocked storage */ } return s; }
export function save(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* fine, it just will not be remembered */ } }
/** The key set in use. */
export const keysOf = (s: Settings) => (s.easy ? s.easyKeys : s.keys);
