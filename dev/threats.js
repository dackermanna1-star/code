// People, dogs and the others, each with room to run: ?lab=threats
import { Level } from '../src/game.js'; import { hunter, hound, stalker } from '../src/threat.js';
export default function threats(g, ox, oy) {
  const L = new Level(g, 'Threats', ox, oy, 5), k = L.k; L.check(1, .1); L.check(100, .1); L.check(200, .1); L.check(300, .1); L.line([[-10, 0], [400, 0]]); k.mat('asph').floor(-12, 400, -14, 8, 0); k.mat('brickDark').wall(-12, 400, 0, 12, -7, .3, []); const T = g.LAB = {};
  T.man = hunter(L, { x: 30, face: -1, torch: 1, reach: [0, 90] }); L.solid(12, 12.8, 0, 1.3); k.mat('conc').bx(12, 12.8, 0, 1.3, -1, 1); T.dog = hound(L, { x: 130, face: -1, rest: 'sleep', reach: [95, 190] }); L.solid(112, 112.6, 0, .8); k.bx(112, 112.6, 0, .8, -1, 1); L.solid(106, 108, 0, 1.7); k.bx(106, 108, 0, 1.7, -1, 1);
  T.chain = hound(L, { x: 215, face: -1, chain: { x: 216, y: .4, len: 4.5 } }); T.tall = stalker(L, { x: 330, face: -1 }); T.cop = hunter(L, { x: 260, face: -1, torch: 1, beat: [250, 266], reach: [235, 290] }); T.k9 = hound(L, { x: 259, face: -1, heel: T.cop, reach: [235, 290] });
  for (let x = 0; x < 400; x += 12) L.spot([x + 3, 7.5, 3], [x + 4, 0, -2], 16, 42, 110, [1, .85, .6], { vol: 0, shadow: x % 24 ? 0 : 1 }); L.env(0, { ambLo: [.03, .034, .036], ambHi: [.05, .058, .064], exposure: 1.2, hero: .1 }); L.cam(0, { d: 9 });
}
