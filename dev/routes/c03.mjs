// The Block: one part per checkpoint. Each starts with her standing at that checkpoint and ends at the next one.
import { P } from '../../src/levels/c03_dress.js';
const S = b => b.g.flags.c03;
export default [
  [1.2, function* (b) { yield* b.go(12.5, { stop: 1, tol: .3 }); yield* b.wait(2.4); yield* b.go(18.3); b.mark('table'); yield* b.push(S(b).ward, 21.95); yield* b.hop(); yield* b.go(22.3, { tol: .1 }); yield* b.hop(); yield* b.until(() => b.P.st === 'ground' && b.y > 2.9, {}, 3, 'upstairs'); }],
  [23.1, function* (b) { yield* b.go(24, { stop: 1 }); b.mark('child'); yield* b.until(() => S(b).floor > 0, { x: 1 }, 8, 'floor gives way'); yield* b.until(() => b.y < .4 && b.P.st === 'ground', {}, 3, 'one storey down'); yield* b.wait(1.2); }],
  [29.6, function* (b) { b.mark('fallen'); yield* b.go(36, { stop: 1 }); yield* b.wait(.8); yield* b.go(44.72, { stop: 1, tol: .06 }); yield* b.climb(3); yield* b.until(() => b.P.st === 'ground' && b.y > 2.9, { y: 1 }, 3, 'kitchen'); }],
  // something heavy in the car, over it, on to the weight, and the catch
  [43.75, function* (b) {
    b.mark('kitchen'); yield* b.go(43.6, { stop: 1, tol: .05 }); yield* b.push(S(b).ice, 37.75); b.mark('in the car'); yield* b.hop(-1); yield* b.go(36.0, { stop: 1 }); yield* b.wait(.2); yield* b.use0(() => S(b).one.s > 1, 4); yield* b.until(() => S(b).one.s > P.lift - .02 && b.y > 8.95, {}, 9, 'the weight carries her up'); yield* b.until(() => S(b).plank > 0, {}, 1, 'the car broke the board'); b.mark('up two floors'); yield* b.go(34.5);
  }],
  [34.2, function* (b) { yield* b.go(15.5); b.mark('stairs'); yield* b.go(9.2, { stop: 1 }); yield* b.go(15.8); }],
  [15.7, function* (b) { b.mark('fifth'); yield* b.go(34.4, { stop: 1 }); yield* b.wait(.4); yield* b.go(35.7, { stop: 1 }); yield* b.until(() => S(b).two.s < -2.97, {}, 6, 'she is the weight'); yield* b.wait(.3); yield* b.go(35.4, { stop: 1 }); yield* b.jumpAt(36.45); yield* b.until(() => b.P.st === 'ground' && b.x > 38.6, { x: 1, y: 1 }, 3, 'across'); yield* b.go(40); }],
  [39.7, function* (b) { b.mark('barricade'); yield* b.until(() => S(b).two.s > -.05, {}, 6, 'the car comes back and shuts the hole'); yield* b.go(42.8); yield* b.hop(); yield* b.go(45.0); yield* b.hop(); yield* b.go(45.75, { tol: .06, stop: 1 }); yield* b.hop(-1); b.mark('rough'); yield* b.go(40.28, { stop: 1, tol: .06 }); yield* b.climb(18); yield* b.until(() => b.P.st === 'ground' && b.y > 17.9, { y: 1 }, 3, 'landing'); yield* b.go(42.8); }],
  [42.6, function* (b) { b.mark('lit'); yield* b.go(45.2, { stop: 1 }); yield* b.until(() => S(b).home.k > 4, {}, 20, 'somebody knocks'); b.mark('knocks'); yield* b.go(48.2, { stop: 1 }); yield* b.use(); yield* b.until(() => S(b).home.win > .9, {}, 3); yield* b.hop(); yield* b.go(51.8); }],
  [51.4, function* (b) { b.mark('crane'); yield* b.until(() => b.x > P.crane.shift + .3, { x: 1 }, 20); yield* b.until(() => !b.g.cine, {}, 2); yield* b.until(() => S(b).crane.drop > .5, {}, 3, 'it shifts'); b.mark('shift'); yield* b.jumpAt(P.crane.j1[1][0] - .45); yield* b.until(() => b.P.st === 'ground', { x: 1, y: 1 }, 3); yield* b.go(87.4, { T: 25 }); yield* b.hop(); b.mark('cab'); yield* b.go(94.5); }],
  [94.2, function* (b) { yield* b.go(106.0, { T: 25 }); yield* b.hop(); yield* b.go(109.2); }],
  [108.8, function* (b) { yield* b.go(P.crane.slide + .3); b.mark('it goes'); yield* b.go(130.0, { T: 12 }); yield* b.hop(); yield* b.until(() => b.P.st === 'ground' && b.x > 131.3, { x: 1, y: 1 }, 3, 'the other roof'); yield* b.go(133.6, { stop: 1 }); }],
  [133.2, function* (b) { yield* b.wait(3.4); b.mark('roof'); yield* b.go(140.8); yield* b.hop(); yield* b.go(189.5); }],
];
