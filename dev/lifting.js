// The power at each level, side by side: ?lab=lifting
import { Level } from '../src/game.js'; import { boulder } from '../src/nature.js'; import { car } from '../src/city.js';
export default function lifting(g, ox, oy) {
  const L = new Level(g, 'Lifting', ox, oy, 5), k = L.k; k.wet = .3; L.check(0, .1); k.mat('concDark').floor(-12, 180, -14, 8, 0); k.mat('concDark').wall(-12, 180, 0, 12, -7, .3, []); L.line([[-10, 0], [40, 0]]); L.line([[44, 0], [90, 0]]); L.line([[96, 0], [180, 0]]);
  const rock = (x, y, w, h, m, tk = 1) => L.body(x, y, w, h, { mass: m, surf: 'rock', hit: 'rock', tk, mesh: q => boulder(q, 0, 0, 0, w * 1.12, h * 1.15, w, { n: 9, seed: x }) });
  L.power(5, 1, 50); L.power(50, 2, 100); L.power(100, 3, 150); L.power(150, 5); L.rock = rock(10, 0, 1.0, .8, 180); rock(20, 0, 1.4, 1.2, 300); L.solid(26, 28, 0, 2.6); k.bx(26, 28, 0, 2.6, -2, .8); g.LAB = { L, rock };
  g.LAB.car = L.body(56, 0, 4.3, 1.4, { mass: 1100, surf: 'metal', hit: 'metalhit', tk: 1, mesh: q => q.at([0, -.7, 0], 0, z => car(z, { seed: 2 })) }); for (let i = 0; i < 3; i++) L.body(105 + i * 4, 0, 2.6, .4, { mass: 900, surf: 'conc', tk: 1, mesh: q => q.mat('conc').box(0, 0, 0, 2.6, .4, 1.6, { bev: .04 }) });
  for (let x = 0; x < 180; x += 11) L.spot([x + 3, 7.5, 3], [x + 4, 0, -2], 16, 40, 150, [1, .9, .75], { vol: 0 }); L.env(0, { ambLo: [.03, .034, .036], ambHi: [.05, .058, .064], exposure: 1.2, hero: .1 }); L.cam(0, { d: 8 });
}
