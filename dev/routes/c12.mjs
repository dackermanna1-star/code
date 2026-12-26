// The Camp. Three plugs, two sockets, one breaker, and the last switch, which puts everything out.
const lit = (b, i) => () => b.g.flags.camp.lamps[i].lit;
function* pick(b) { yield { grab: 1, grabP: 1 }; yield* b.until(() => b.P.st === 'ground' && b.P.maxWalk > 0, {}, 2, 'has it in her hand'); }
export default [
  [1.2, function* (b) { yield* b.go(18.4); yield* b.hop(); yield* b.go(27.4); }],
  [27.4, function* (b) { yield* b.go(35, { stop: 1 }); yield* b.wait(1.2); yield* b.go(45, { stop: 1 }); yield* b.wait(.8); yield* b.go(54, { stop: 1 }); yield* b.wait(1.8); b.mark('dip'); yield* b.go(61.6); yield* b.hop(); yield* b.go(66.2); }],
  [66.2, function* (b) { yield* b.go(76.4); yield* b.wait(.4); yield* b.hop(); yield* b.go(83.5, { stop: 1 }); yield* b.wait(2.5); yield* b.go(90.6); }],
  [90.6, function* (b) { yield* b.go(96.8, { stop: 1 }); yield* pick(b); yield* b.go(92.5, { stop: 1 }); yield* b.use(); yield* b.until(lit(b, 0), {}, 2, 'first lamp'); b.mark('lamp0'); yield* b.go(116.4); }],
  [116.4, function* (b) {
    yield* b.go(123.4, { stop: 1 }); yield* pick(b); yield* b.go(121.9, { stop: 1 }); yield* b.use(); yield* b.until(() => !b.g.flags.camp.main, {}, 2, 'breaker goes'); b.mark('trip'); yield* b.wait(1.2); yield* b.go(119.8, { stop: 1 }); yield* b.use(); yield* b.until(lit(b, 2), {}, 2, 'second lamp');
    yield* b.go(134.2, { stop: 1 }); yield* pick(b); yield* b.go(120.8, { stop: 1, T: 14 }); yield* b.use(); yield* b.until(lit(b, 3), {}, 2, 'third lamp'); b.mark('lamp3'); yield* b.wait(1); yield* b.go(140.7); yield* b.hop(); yield* b.go(148.4);
  }],
  [148.4, function* (b) { yield* b.go(155.4, { stop: 1 }); yield* b.wait(.6); yield* b.use(); b.mark('dark'); yield* b.wait(4); yield* b.go(159.4); yield* b.go(175, { T: 45 }); }],
  [175, function* (b) { yield* b.go(186, { stop: 1 }); yield* b.wait(2); yield* b.go(199.4); }],
  [199.4, function* (b) { yield* b.go(229.5, { T: 40 }); }],
];
