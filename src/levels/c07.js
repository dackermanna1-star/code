// Lost Property (not built yet: a bare stretch that joins its neighbours)
import { Level } from '../game.js';
import { enter, leave } from '../necks.js';
export function property(g, ox, oy) {
  const L = new Level(g, 'Lost Property', ox, oy, 107), k = L.k; L.check(1.2, .02); enter(L); leave(L);
  L.line([[8, 0], [95.0, 0], [125.0, 6], [212, 6]]); k.mat('concDark').ground([[8, 0], [95.0, 0], [125.0, 6], [212, 6]], -4, 2, -8); L.env(0, { ambLo: [.03, .034, .036], ambHi: [.05, .058, .064] }); L.cam(0, {});
}
