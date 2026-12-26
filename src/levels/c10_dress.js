// The Verge: what it looks like, place by place.
import { Kit } from '../kit.js';
import { cover } from './c10_land.js';
import { road, alive as roadAlive } from './c10_road.js';
import { stop, moves } from './c10_stop.js';
import { cordon, alive } from './c10_cordon.js';
export function dress(L, S) { roadAlive(L, S); moves(L, S); alive(L, S); if (Kit.dry) return; road(L); stop(L); cordon(L); cover(L.k, 'dirt', {}, 203, 243, -60, 12); }
