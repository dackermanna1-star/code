// The Verge: what it looks like, place by place. First everything that moves or shines (it exists in both builds), then what only stands there.
import { Kit } from '../kit.js';
import * as Road from './c10_road.js';
import * as Stop from './c10_stop.js';
import * as Cordon from './c10_cordon.js';
import * as Edge from './c10_edge.js';
// What one hears. Birds as far as the telephone; from there on none, until the trees
function hear(L) { for (const [n, x, y, z, v, r] of [['drips', 9, 4, -2, .5, 9], ['birds', 29, 8, -8, .55, 24], ['birds', 62, 9, -10, .40, 26], ['birds', 90, 9, -4, .75, 22], ['wind', 42, 9, -8, .35, 34], ['signwind', 46, 9, -3, .45, 16], ['drips', 51, 4, -2, .35, 9], ['leaves', 87, 9, -2, .55, 16], ['wind', 76, 9, -6, .3, 26], ['drips', 107, 5, -4, .5, 10], ['leaves', 118, 7, -4, .25, 14], ['signwind', 148, 10, -4, .5, 26], ['wind', 176, 9, -4, .5, 40], ['stream', 208, 3.6, 0, .10, 9], ['leaves', 222, 9, -6, .45, 24], ['leaves', 238, 9, -4, .5, 20]]) L.sound(n, x, y, z, { v, r }); }
export function dress(L, S) { hear(L); Road.alive(L); Stop.moves(L, S); Cordon.alive(L, S); Edge.lie(L, S); if (Kit.dry) return; Road.road(L); Stop.stop(L); Cordon.cordon(L); Edge.edge(L); }
