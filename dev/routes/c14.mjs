// The Hole
const S = b => b.g.flags.hole;
export default [
  [1.2, function* (b) { yield* b.go(21); }],
  [21, function* (b) { yield* b.go(56, { T: 40 }); b.mark('edge'); yield* b.wait(12); for (const x of [60.6, 62.6, 64.9, 67.2, 69.2, 71.2, 73.4, 75.8]) yield* b.go(x); yield* b.go(78.2); }],
  [78.2, function* (b) { yield* b.go(85.9, { stop: 1 }); yield* b.until(() => b.P.st === 'ladder', { y: -1 }, 4, 'ladder'); yield* b.until(() => b.P.st === 'ground', { y: -1 }, 12, 'down'); b.mark('planks'); yield* b.go(88.5); yield* b.jumpAt(90.8); yield* b.go(102.4); yield* b.jumpAt(103.0); yield* b.until(() => b.P.st === 'rope', { x: 1 }, 3, 'rope'); yield* b.until(() => b.y < b.oy - 23.6, { y: -1 }, 14, 'rope down'); yield* b.until(() => b.P.st === 'ground', { x: 1, jump: 1, jumpP: 1 }, 5, 'off the rope'); yield* b.go(107.4); }],
  [107.4, function* (b) { const t = S(b).trunk.b; yield* b.go(109.6, { stop: 1 }); yield* b.until(() => t.getPosition().x - b.ox > 113.6, { x: 1, grab: 1, grabP: 1 }, 14, 'push the case'); b.mark('case'); yield* b.until(() => t.getPosition().x - b.ox > 116.2, {}, 12, 'case goes on'); yield* b.go(112.4, { stop: 1 }); yield* b.jumpAt(113.8); yield* b.until(() => b.P.st === 'ground', { x: .4 }, 3); yield* b.jumpAt(116.9); yield* b.until(() => b.P.st === 'ground', { x: 1 }, 3); yield* b.go(121.4, { stop: 1 }); yield* b.go(127.9, { crouch: 1 }); }],
  [127.9, function* (b) { yield* b.go(140.3); }],
  [140.3, function* (b) { yield* b.go(141.2, { stop: 1 }); yield* b.jumpAt(142.0); yield* b.until(() => b.P.st === 'ground', { x: .5 }, 3); yield* b.jumpAt(144.8); yield* b.until(() => b.P.st === 'ground', { x: .5 }, 3); yield* b.jumpAt(147.6); yield* b.until(() => b.P.st === 'ground', { x: .5 }, 3); yield* b.jumpAt(150.5); yield* b.until(() => b.P.st === 'ground', { x: .5 }, 3); yield* b.go(152.4); }],
  [152.4, function* (b) { yield* b.go(156.2, { stop: 1 }); yield* b.wait(3); yield* b.until(() => b.P.st === 'scene', { x: 1 }, 4, 'let go'); b.mark('fall'); yield* b.until(() => b.P.st === 'ground', {}, 45, 'floor'); b.mark('floor'); }],
  [159.6, function* (b) { yield* b.go(169.5); }],
];
