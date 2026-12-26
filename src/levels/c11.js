// The Forest. The only real sunlight in the game, and nobody here. She may play: climb a hollow oak, hop over stones, tip a trunk, swing, ride a birch down.
// Then the jackets. Then the birds stop. Nothing in this chapter can hurt her; there is no way to die in it, and that is what is wrong.
import { Level, pl, V } from '../game.js';
import { enter, leave } from '../necks.js';
import { PATH, WATER } from './c11_land.js';
import * as Life from './c11_life.js';
import { wild } from './c11_wild.js';
import { light } from './c11_light.js';

export function forest(g, ox, oy) {
  const L = new Level(g, 'The Forest', ox, oy, 111); L.check(1.2, .02); enter(L); leave(L);
  // --- the ground. Slopes are for walking, the stretch above a step is for climbing onto
  const run = (pts, o) => L.line(pts, o); let S = [PATH[0]], c = 0; const surf = x => x < 44 ? 'leaves' : x < 77 ? 'dirt' : x < 86 ? 'rock' : x < 112 ? 'gravel' : x < 151 ? 'grass' : x < 169 ? 'leaves' : x < 179 ? 'rock' : x < 239 ? 'grass' : 'rock';
  for (let i = 1; i < PATH.length; i++) { const p = PATH[i], q = PATH[i - 1]; run([q, p], { surf: surf((p[0] + q[0]) / 2), climb: !!q[2] }); }
  const bar = (x0, x1, y0, y1) => L.solid(x0, x1, y0, y1, { climb: false, see: 1 }), chunk = (P, o) => L.fix(new pl.Polygon(P.map(([x, y]) => V(x + ox, y + oy))), o);
  // the thicket closes over her twice: once she stoops, once she goes on hands and knees
  bar(8, 10.6, 2.35, 4); bar(10.6, 14.2, 1.30, 4); bar(14.2, 16.8, 2.3, 4); bar(16.8, 20.4, .97, 4); bar(20.4, 24.2, 2.4, 4.4);
  // a spruce the storm has laid across the way, end on; and a log with a gap beneath it
  chunk([[50.15, 1.7], [50.15, 3.02], [50.3, 3.12], [51.7, 3.12], [51.85, 3.02], [51.85, 1.7]], { surf: 'wood' }); chunk([[56.9, 3.27], [61.0, 3.42], [61.0, 4.06], [56.9, 3.94]], { surf: 'wood' });
  // the hollow oak: in at the foot, up from ledge to ledge inside, out through the hole on to the rock
  bar(64.15, 64.5, 4.3, 12); L.solid(67.55, 67.95, 2.4, 5.95, { surf: 'wood' }); bar(67.55, 67.95, 7.9, 12); L.solid(66.55, 67.6, 3.9, 4.15, { surf: 'wood' }); L.solid(64.45, 65.45, 5.3, 5.55, { surf: 'wood' }); run([[67.9, 5.95], [69.1, 6.32]], { surf: 'wood', climb: true });
  L.check(41, 1.3); L.check(72.2, 6.54);
  // stones across the shallow water
  const stones = [[94.3, 1.5, -1.24], [97.5, 1.35, -1.14], [100.6, 1.3, -1.2]]; for (const [x, w, y] of stones) chunk([[x - w / 2 - .2, -2.6], [x - w / 2, y - .12], [x - w / 2 + .2, y], [x + w / 2 - .2, y], [x + w / 2, y - .12], [x + w / 2 + .2, -2.6]], { surf: 'rock' });
  L.water(30, 176, WATER, -4.6, { z0: -112, z1: 15, col: [.030, .046, .026], dens: .55, amp: .75, flow: 2.2 });
  L.check(109.5, -.72); Life.scale(L, 123.9, 1.92, { w: 12.8 });
  L.check(133.2, .6); const sw = Life.swing(L, 144.6, 9.7, 8.2, [142.5, 1.95, 0], [140.6, 1.36]);
  L.check(152.6, .32); Life.birch(L, 182.4, .5, -.45, 6.9, -.31, 1.408);
  L.check(201.5, -.02);
  // the cleft: rock closes over her on the way down, and once she has to turn sideways
  bar(249.6, 253.4, 2.4, 6); bar(253.4, 258, .75, 6); bar(258, 263.6, -.9, 5); bar(263.6, 272, -1.55, 4); L.zone('squeeze', 257.8, 261.4);
  // how fast she cares to go
  const pace = [[117.5, 130.2, 2.3], [186, 199.5, 2.0], [211, 232, 1.9]]; let set = 0; L.ent({ reset() { set = 0; }, update(h, g) { const x = g.player.x - ox, q = pace.find(p => x > p[0] && x < p[1]); if (q) { g.player.maxWalk = q[2]; set = 1; } else if (set) { g.player.maxWalk = 0; set = 0; } } });
  L.zone('mood', 186, 200, { n: 'Walk_Slow', k: .8 }); L.zone('mood', 211, 238, { n: 'Walk_Feel', k: .35 });
  L.zone('space', 8, 249, { n: 'forest' }); L.zone('space', 249, 272, { n: 'cave' });
  // what she turns her head to
  for (const [x0, x1, p] of [[30, 37, [40, 2.6, -6.6]], [73, 77, [92, 1, -26]], [95, 101, [97, -1.6, -5]], [138, 141, [144, 4, 0]], [152.8, 156.4, [154.7, 2.2, -.8]], [159, 163, [161.6, 3.4, -1]], [177, 180, [190, 2, -5]], [189.5, 195, [192, 5, -2]], [195.4, 198.4, [197.6, 1.4, -1.8]], [206, 211, [204, 9, -5]], [220.5, 224.6, [222.9, .1, -.25]]]) L.look(x0, x1, p);
  light(L); wild(L, sw);
}
