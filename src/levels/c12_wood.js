// The Camp: ground, trees, light.
import { cover, TRENCH } from './c12_land.js';
export function ground(L) { const k = L.k; cover(k, 'leafy', undefined, 8, TRENCH[0], -60, 8); cover(k, 'leafy', undefined, TRENCH[1], 222, -60, 8); }
export function woods(L) { }
export function light(L, S, lamps) { L.env(0, { ambLo: [.03, .034, .036], ambHi: [.05, .058, .064] }); L.cam(0, {}); }
