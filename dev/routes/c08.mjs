// The Station: one part per checkpoint. Each starts with her standing at that checkpoint and ends at the next one.
const S = b => b.g.flags.station;
const land = b => b.until(() => b.P.st === 'ground', { x: 1 }, 3, 'land'), up = (b, y) => b.until(() => b.P.st === 'ground' && b.y > y, { x: 1 }, 4, 'up to ' + y);
export default [
  [1.2, function* (b) { yield* b.go(45.2); }],
  [45.2, function* (b) { yield* b.go(45.5, { stop: 1 }); for (const x of [50.4, 53, 55.5, 57.7]) { yield* b.push(S(b).trunk, x, { T: 30 }); yield* b.until(() => S(b).nap.din < .25, {}, 6, 'quiet'); } b.mark('trunk'); yield* b.hop(1); yield* up(b, .5); yield* b.go(57.8, { stop: 1 }); yield* b.use0(() => S(b).s1.u > 2.3, 5); yield* b.go(61.6); }],
  [61.6, function* (b) { yield* b.go(68.3, { stop: 1 }); yield* b.until(() => b.P.st === 'ground' && b.y < -1, { x: .3 }, 3, 'down'); yield* b.go(73.4, { crouch: 1 }); yield* b.until(() => b.P.st === 'ground' && b.y < -2.8, {}, 3, 'pit'); b.mark('pit'); yield* b.go(79.0, { stop: 1 }); yield* b.use(); yield* b.wait(.8); yield* b.go(80.3, { stop: 1 }); yield* b.use(); b.mark('rolls'); yield* b.until(() => S(b).roll.z < -3.4, {}, 12, 'away'); yield* b.jumpAt(80.6); yield* up(b, -1.4); yield* b.hop(1); yield* up(b, -.1); yield* b.go(83.2); }],
  [83.2, function* (b) { yield* b.go(86.6, { stop: 1 }); yield* b.use0(() => S(b).flat.z >= 0, 14); b.mark('wagon'); yield* b.wait(.5); yield* b.go(93); }],
  [93, function* (b) { b.mark('hole'); yield* b.jumpAt(116.2); yield* land(b); yield* b.go(120.2); }],
  [120.2, function* (b) { yield* b.go(138.6); yield* b.use0(() => S(b).A, 3); b.mark('shutter'); yield* b.go(139.6); }],
  [139.6, function* (b) { yield* b.go(155.4, { T: 12 }); yield* b.use0(() => S(b).B, 3); b.mark('trolley down'); yield* b.go(158.2); }],
  [158.2, function* (b) { yield* b.go(162.5); yield* b.until(() => b.P.st === 'ladder', { x: 0, y: 1 }, 2, 'ladder'); yield* b.until(() => b.P.st === 'ground' && b.y > 8.5, { y: 1 }, 8, 'roof'); b.mark('roof'); yield* b.until(() => b.y < 2 && b.P.st === 'ground', { x: 1 }, 9, 'through'); b.mark('through'); }],
  [180.6, function* (b) { yield* b.go(198.7); yield* b.hop(1); yield* b.until(() => b.P.st === 'ground' && b.x > 199.5, { x: 1 }, 3); yield* b.go(200.6); }],
  [200.6, function* (b) { yield* b.jumpAt(206.6); yield* land(b); yield* b.jumpAt(215.7); yield* land(b); yield* b.go(233); b.mark('dock'); }],
  [233, function* (b) { yield* b.jumpAt(248.6); yield* b.until(() => S(b).in, { x: 1 }, 14, 'the door'); b.mark('in'); yield* b.until(() => b.P.st === 'ground', {}, 20, 'wagon'); }],
  [283.2, function* (b) { yield* b.wait(1.2); yield* b.go(289.5); }],
];
