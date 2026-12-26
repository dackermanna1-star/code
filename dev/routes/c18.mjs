// The Baths, Again
export default [
  [1.2, function* (b) { yield* b.go(47.6, { T: 60 }); }],
  [47.6, function* (b) { yield* b.go(53.5, { stop: 1 }); yield* b.use(); yield* b.wait(3.5); b.mark('jacket'); yield* b.go(74.6, { T: 40 }); }],
  [74.6, function* (b) { yield* b.go(78, { stop: 1 }); yield* b.wait(1.5); yield* b.until(() => b.P.st === 'fly', { y: 1 }, 3, 'she rises'); b.mark('up'); yield* b.until(() => b.g.flags.again.gone, { y: 1 }, 110, 'above the clouds'); b.mark('stars'); yield* b.until(() => b.g.done, {}, 70, 'the last picture'); }],
];
