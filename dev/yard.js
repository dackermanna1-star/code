// Cars, buses, tents, coats, cots and people: ?lab=yard
import { Level } from '../src/game.js'; import * as C from '../src/city.js';
export default function yard(g, ox, oy) {
  const L = new Level(g, 'Yard', ox, oy, 5), k = L.k; k.wet = .6; L.check(1, .1); L.line([[-10, 0], [80, 0]]); k.mat('asph').floor(-12, 82, -30, 8, 0); const at = (x, z, ry, f) => k.at([x, 0, z], ry, f);
  at(3, -1.9, .2, q => C.car(q, { seed: 1 })); at(8.6, -2.1, 3.3, q => C.car(q, { seed: 2, kind: 'hatch', doors: [0, .9] })); at(13.6, -2, .1, q => C.car(q, { seed: 3, kind: 'van', c: [.12, .13, .125] })); at(19, -2.2, -.2, q => C.car(q, { seed: 4, kind: 'estate', burnt: 1, glass: 'broken' })); at(24, -2, 0, q => C.car(q, { seed: 5, blocks: 1, dust: 1 }));
  at(33, -2.4, 0, q => C.bus(q, {})); at(46, -1.4, 0, q => C.bus(q, { cut: 1 })); C.tent(k, 54, 0, -1.6); C.tent(k, 57, 0, -2.4, 2.6, 2.4, 1.5, { c: [.05, .07, .10] }); for (let i = 0; i < 6; i++) C.coat(k, 60 + i * .7, 1.9, -1, { kind: ['coat', 'denim', 'parka', 'dress', 'shirt', 'denim'][i], s: i === 5 ? .72 : 1, old: i === 5 ? 1 : 0 });
  C.cot(k, 66, 0, -1, {}); C.cot(k, 68.4, 0, -1, { who: 1 }); ['stand', 'queue', 'kneel', 'bow', 'sit', 'hang'].forEach((p, i) => C.person(k, 71 + i * .9, 0, -1.2, { pose: p, ry: i % 2 ? 1.4 : .3 })); C.crowd(L, { x0: 70, x1: 79, z0: -4, z1: -12, nx: 12, nz: 6 }, { pose: 'kneel', ry: -1.3 });
  for (let x = 0; x < 80; x += 12) L.spot([x + 4, 7, 3], [x + 5, 0, -2], 16, 40, 190, [1, .9, .75], { shadow: 1, vol: 0 }); L.env(0, { haze: 0, ambLo: [.03, .034, .036], ambHi: [.05, .058, .064], exposure: 1.2, hero: .1, wet: .5 }); L.cam(0, { d: 7 });
}
