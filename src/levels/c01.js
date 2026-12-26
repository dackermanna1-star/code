// The Baths (not built yet: a bare stretch that joins its neighbours)
import { Level } from '../game.js';
import { enter, leave } from '../necks.js';
export function baths(g, ox, oy) {
  const L = new Level(g, 'The Baths', ox, oy, 101), k = L.k; L.check(1.2, .02); enter(L); leave(L);
  L.line([[-4, 0], [90.0, 0], [120.0, 3], [202, 3]]); k.mat('concDark').ground([[-4, 0], [90.0, 0], [120.0, 3], [202, 3]], -4, 2, -8); L.env(0, { ambLo: [.03, .034, .036], ambHi: [.05, .058, .064] }); L.cam(0, {});
}
