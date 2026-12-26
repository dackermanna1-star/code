// The Camp (not built yet: a bare stretch that joins its neighbours)
import { Level } from '../game.js';
import { enter, leave } from '../necks.js';
export function camp(g, ox, oy) {
  const L = new Level(g, 'The Camp', ox, oy, 112), k = L.k; L.check(1.2, .02); enter(L); leave(L);
  L.line([[8, 0], [100.0, 0], [130.0, 2], [222, 2]]); k.mat('concDark').ground([[8, 0], [100.0, 0], [130.0, 2], [222, 2]], -4, 2, -8); L.env(0, { ambLo: [.03, .034, .036], ambHi: [.05, .058, .064] }); L.cam(0, {});
}
