// Everything that grows, in one place: ?lab=garden
import { Level } from '../src/game.js'; import * as N from '../src/nature.js';
export default function garden(g, ox, oy) {
  const L = new Level(g, 'Garden', ox, oy, 5), k = L.k; k.wet = 0; L.check(2, .1);
  const f = N.terrain(L, [[-10, 0], [10, 0], [16, .6], [24, .4], [30, 1.2], [40, 1.0], [70, 1.0]], { surf: 'leaves' });
  N.wood(L, -8, 66, f, { near: .5 });
  N.grass(k, -8, 66, -7, 3, f, 2200, { keep: (x, z) => .15 + .85 * (N.fbm(x * .3, z * .3) > 0) * (Math.abs(z) > .5) }); N.ferns(k, -8, 66, -9, -1.2, f, 130); N.bush(k, 6, f(6, -2.4), -2.4, 1.6, 1.1); N.bush(k, 21, f(21, -3), -3, 2, 1.2, { m: 'leaf' });
  N.fallen(k, [11, f(11, -2) + .3, -2], [16.5, f(16.5, -3) + .35, -3.2], .34); N.stump(k, 4, f(4, -1.6), -1.6, .32, .5, { f }); N.shrooms(k, 4.6, f(4.6, -1.3), -1.3); N.boulder(k, 27, f(27, -2.2) + .3, -2.2, 2.2, 1.5, 1.8); N.boulder(k, 33, f(33, -3) + .5, -3, 3.4, 2.4, 2.6, { m: 'rock' });
  N.tree(k, 8.5, f(8.5, -1.7), -1.7, { kind: 'oak', f, h: 13 }); N.tree(k, 19, f(19, -1.6), -1.6, { kind: 'birch', f }); N.tree(k, 24.5, f(24.5, -2), -2, { kind: 'spruce', f }); N.tree(k, 38, f(38, -2), -2, { kind: 'dead', f, h: 10 }); N.tree(k, 43, f(43, -2), -2, { kind: 'willow', f, h: 10 });
  N.shafts(L, 0, 60); L.panel([20, 14, 8], [0, -1, -.5], 60, 60, [.55, .75, 1], { spec: .1, wrap: .8 });
  L.env(0, { fogA: [.10, .13, .10], fogB: [.34, .40, .30], fogP: [7, .020, .06, 0], ambLo: [.050, .055, .035], ambHi: [.13, .16, .14], exposure: 1.0, haze: 1, sky: 1, skyH: [.55, .60, .50], skyZ: [.16, .26, .40], cloud: .35, sunD: [.45, .55, -.7], sunR: .012, sunC: [1.4, 1.1, .7], wind: .5, hero: .05, contrast: .24, vig: .35, lift: [0, 0, 0, 0], gain: [1, 1, 1, 1] }); L.cam(0, { d: 9 });
}
