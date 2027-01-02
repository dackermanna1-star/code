/** Texts and identity of every destination, available without loading the worlds themselves. */
import type { WorldContent } from './types.ts';
const mods = import.meta.glob<{ content: WorldContent }>('../worlds/*/content.ts', { eager: true });
export const ORDER = ['carboniferous', 'hellcreek', 'catalhoyuk', 'amarna', 'athens', 'pompeii', 'york'] as const;
export type WorldId = (typeof ORDER)[number];
export const CONTENT: Record<string, WorldContent> = Object.fromEntries(ORDER.map(id => [id, mods[`../worlds/${id}/content.ts`]?.content]).filter(x => x[1]));
/** one colour per destination, taken from its materials */
export const HUE: Record<string, string> = { carboniferous: '#6f9a72', hellcreek: '#b3a65a', catalhoyuk: '#cf6a4a', amarna: '#e0b04f', athens: '#7ba3cf', pompeii: '#c2473d', york: '#9b8fb8', museum: '#e9e4d6' };
/** where the site lay when it was alive (Merdith et al. 2021 via GPlates), for the ancient maps */
export const PALEO: Record<string, { map: 'ma66' | 'ma318'; lat: number; lon: number }> = { carboniferous: { map: 'ma318', lat: -5.0, lon: -3.5 }, hellcreek: { map: 'ma66', lat: 54.4, lon: -67.7 } };
export const SHORT: Record<string, string> = { carboniferous: '318 million years ago', hellcreek: '66.1 million years ago', catalhoyuk: '6500 BCE', amarna: '1340 BCE', athens: '415 BCE', pompeii: '79 CE', york: '1396 CE', museum: 'Today' };
