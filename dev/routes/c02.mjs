// The Estate: one part per checkpoint. Each starts with her standing at that checkpoint and ends at the next one.
import { P } from '../../src/levels/c02_dress.js';
const S = b => b.g.flags.c02;
export default [
  [1.2, function* (b) { yield* b.go(11.6); yield* b.go(14.2); b.mark('out'); yield* b.go(23, { stop: 1 }); yield* b.wait(2); b.mark('looked'); yield* b.jumpAt(P.gap0 - .35); yield* b.go(45.6); }],
  [45.6, function* (b) { b.mark('playground'); yield* b.go(47.8, { stop: 1 }); yield* b.wait(1.5); yield* b.go(57.15); yield* b.push(S(b).play.cart, 56.0); yield* b.hop(); yield* b.go(64.7, { T: 30 }); }],
  [64.7, function* (b) { yield* b.go(89, { T: 40 }); b.mark('men passed'); }],
  // the dog comes out at her and is stopped by its chain; the drum goes down the bank; it goes after the drum
  [89, function* (b) {
    yield* b.go(91.7, { stop: 1 }); yield* b.until(() => S(b).yard.ph === 1 && S(b).yard.dog.d.x - b.ox < 104.8, {}, 6, 'dog at the end of its chain'); b.mark('dog'); yield* b.wait(1.2);
    yield* b.go(92.05); yield* b.push(S(b).yard.drum, 96.2, { edge: 1 }); b.mark('drum'); yield* b.go(100.5, { stop: 1 }); yield* b.until(() => S(b).yard.dog.d.x - b.ox > 113, {}, 9, 'dog gone after it');
    yield* b.go(105.6); yield* b.hop(); b.mark('on the van'); yield* b.go(107.3); yield* b.hop(); yield* b.go(109.9); yield* b.hop(); yield* b.go(114.05); yield* b.hop(); yield* b.go(115.75, { stop: 1 }); yield* b.wait(.8); yield* b.go(115.6); yield* b.push(S(b).yard.tv, 112.0, { edge: 1 }); b.mark('television'); yield* b.until(() => S(b).yard.dog.d.x - b.ox < 113.5, {}, 6, 'dog gone to it'); yield* b.jumpAt(115.95); yield* b.go(120.2); yield* b.hop(); b.mark('wall'); yield* b.go(123.2);
  }],
  [123.2, function* (b) { yield* b.go(P.car - 1.35, { stop: 1 }); yield* b.use(); yield* b.wait(1); yield* b.go(134, { T: 20 }); b.mark('through the car'); yield* b.go(147.9, { T: 40 }); }],
  [147.9, function* (b) { b.mark('wire'); yield* b.go(161.2); b.mark('chase'); yield* b.jumpAt(P.bar - 1.55); yield* b.jumpAt(P.trench[0] - .9); yield* b.go(214.9); }],
  [214.9, function* (b) { b.mark('court'); yield* b.go(217, { stop: 1 }); yield* b.wait(1.5); yield* b.go(221.9, { stop: 1 }); yield* b.wait(1.5); yield* b.use(); yield* b.until(() => S(b).in.a > .45, {}, 8, 'let in'); b.mark('let in'); yield* b.go(239.5); }],
];
