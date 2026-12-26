import * as Life from './c11_life.js'; import { Kit } from '../kit.js'; import { H, cover } from './c11_land.js';
export function wild(L, sw) { const k = L.k; if (!Kit.dry) cover(k, 'leafy', undefined, 0, 280, -90, 13, {}); }
