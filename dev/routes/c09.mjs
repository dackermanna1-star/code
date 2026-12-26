// The Line: one part per checkpoint.
const S = b => b.g.flags.line, up = (b, y, T = 5) => b.until(() => b.P.st === 'ground' && b.y > y, { x: 1 }, T, 'up to ' + y), land = b => b.until(() => b.P.st === 'ground', { x: 1 }, 4, 'land');
const low = (b, kind, after) => b.until(() => { const w = S(b).way.find(q => q.kind === kind); return !w || (w.x + (w.bars ? w.bars * w.gap : w.len / 2)) < b.x - .6; }, { crouch: 1, ...after }, 14, 'under the ' + kind);
const near = (b, kind, d) => () => { const w = S(b).way.find(q => q.kind === kind); return w && w.x - (w.bars ? 0 : w.len / 2) - b.x < d; };
export default [
  [1.2, function* (b) { yield* b.go(4.6, { stop: 1 }); yield* b.wait(5.6); b.mark('nothing'); yield* b.go(9.25); }],
  [9.25, function* (b) { yield* b.jumpAt(9.45); yield* land(b); yield* b.go(11.9, { stop: 1 }); yield* b.hop(1); yield* up(b, .9); yield* b.go(12.8, { stop: 1 }); yield* b.hop(1); yield* up(b, 1.9); b.mark('load'); yield* b.go(18.6); yield* b.until(near(b, 'girder', 14), { x: 1 }, 6, 'girder comes'); yield* low(b, 'girder'); yield* b.go(33.0); yield* b.jumpAt(33.05); yield* land(b); yield* b.go(34.9); }],
  [34.9, function* (b) { yield* b.go(58.2); yield* b.jumpAt(58.2); yield* land(b); yield* b.go(60.4); }],
  [60.4, function* (b) { yield* b.go(80.75, { stop: 1 }); b.mark('ladder'); yield* b.until(() => b.P.st === 'ladder', { y: 1 }, 3, 'ladder'); yield* b.until(() => b.P.st === 'ground' && b.y > 2.8, { y: 1 }, 9, 'roof'); yield* b.go(82.2); }],
  [82.2, function* (b) { yield* b.jumpAt(83.8); yield* land(b); yield* b.go(86.8); yield* b.until(near(b, 'truss', 14), { x: 1 }, 7, 'truss comes'); yield* low(b, 'truss'); b.mark('truss'); yield* b.go(97.5, { stop: 1 }); yield* b.wait(4.5); b.mark('look'); yield* b.go(108.6); yield* b.until(() => b.P.st === 'ground' && b.y < .2, { x: .3 }, 4, 'down'); b.mark('arch'); yield* b.until(() => !S(b).way.find(q => q.kind === 'arch' && q.x + q.len / 2 > b.x), {}, 9, 'arch over'); yield* b.jumpAt(109.3); yield* land(b); yield* b.go(111.2); }],
  [111.2, function* (b) { yield* b.jumpAt(121.1); yield* land(b); yield* b.jumpAt(134.0); yield* land(b); yield* b.go(136.4); }],
  [136.4, function* (b) { yield* b.go(146, { stop: 1 }); yield* b.wait(2); yield* b.go(153.4); }],
  [153.4, function* (b) { yield* b.jumpAt(155.4); yield* land(b); yield* b.go(161.75, { stop: 1, T: 20 }); b.mark('hand'); yield* b.wait(3.5); yield* b.go(166.8, { T: 20 }); yield* b.jumpAt(167.2); yield* land(b); yield* b.go(169.2); }],
  [169.2, function* (b) { yield* b.go(168.8, { stop: 1 }); yield { grab: 1, grabP: 1 }; yield* b.until(() => S(b).free, { grab: 1 }, 12, 'pin'); b.mark('free'); yield* b.wait(6); yield* b.go(171.9); }],
  [171.9, function* (b) { yield* b.go(179.1); yield* b.jumpAt(179.1); yield* land(b); yield* b.go(181.0); }],
  [181.0, function* (b) { yield* b.go(181.3, { stop: 1 }); yield* b.hop(1); yield* up(b, .8); yield* b.go(182.2, { stop: 1 }); yield* b.hop(1); yield* up(b, 1.6); yield* b.go(191.2); yield* b.until(() => b.P.st === 'ground' && b.y < .1, { x: 1 }, 4, 'cab'); b.mark('cab'); yield* b.go(193.6, { stop: 1 }); yield* b.wait(2); yield* b.go(215.6, { T: 30 }); yield* b.until(() => S(b).stop, {}, 14, 'stands'); b.mark('stands'); yield* b.wait(1.5); yield* b.go(218.6); }],
  [218.6, function* (b) { yield* b.go(239.5); }],
];
