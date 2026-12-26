// The Verge (not built yet: a bare stretch that joins its neighbours)
import { Level } from '../game.js';
import { enter, leave } from '../necks.js';
export function verge(g, ox, oy) {
  const L = new Level(g, 'The Verge', ox, oy, 110), k = L.k; L.check(1.2, .02); enter(L); leave(L);
  L.line([[8, 0], [110.0, 0], [140.0, 6], [242, 6]]); k.mat('concDark').ground([[8, 0], [110.0, 0], [140.0, 6], [242, 6]], -4, 2, -8); L.env(0, { ambLo: [.03, .034, .036], ambHi: [.05, .058, .064] }); L.cam(0, {});
}
