// The Forest: one part per checkpoint. Each starts with her standing at that checkpoint and ends at the next one.
const hopTo = function* (b, x, d = 1) { yield* b.go(x, { tol: .06 }); yield* b.hop(d); };
export default [
  [1.2, function* (b) { yield* b.go(33); yield* b.wait(3); yield* b.go(41); }],
  // over the trunk, under the log, up through the hollow oak
  [41, function* (b) {
    yield* hopTo(b, 49.6); yield* b.go(66.0, { stop: 1 }); b.mark('oak'); yield* b.wait(1.5); yield* b.hop(1, { rel: .2 }); yield* b.until(() => b.P.st === 'ground' && b.y > 4, {}, 3, 'ledge 1'); yield* b.wait(.3);
    yield* b.hop(-1); yield* b.until(() => b.P.st === 'ground' && b.y > 5.4, {}, 4, 'ledge 2'); yield* b.wait(.4); yield* b.go(64.75, { stop: 1 }); yield* b.jumpAt(65.15, { d: 1 }); yield* b.go(72.2);
  }],
  [72.2, function* (b) { yield* b.go(74.6, { stop: 1 }); yield* b.wait(3); yield* hopTo(b, 91.7); b.mark('stones'); yield* b.wait(.05); yield* hopTo(b, 94.8); yield* hopTo(b, 97.95); yield* hopTo(b, 101.0); yield* b.go(109.5); }],
  [109.5, function* (b) { yield* b.go(120); b.mark('trunk'); yield* b.go(133.2); }],
  // she lets the tyre go, waits until it has come back, and jumps
  [133.2, function* (b) { yield* b.go(140.5, { stop: 1 }); b.mark('tyre'); yield* b.use(); yield* b.wait(.2); const r = b.g.ropes.find(q => q.x > b.ox && q.x < b.ox + 280 && q.links.length > 9), e = () => r.links[r.links.length - 5].getPosition().x - b.ox; yield* b.until(() => e() > 145.5, {}, 5, 'out'); yield* b.until(() => e() < 144.7, {}, 6, 'back'); yield { x: 1, sprint: 1 }; while (b.x < 141.05) yield { x: 1 }; yield* b.hop0(); b.mark('across'); if (b.y < -.5) { yield* b.go(149.3); yield* b.hop(1); } yield* b.go(152.6); }],
  [152.6, function* (b) { yield* b.go(168.9); yield* b.hop(1); yield* b.go(178.2, { stop: 1 }); yield* b.wait(1.2); b.mark('birch'); yield* b.go(178.75, { tol: .05 }); yield { x: 1, jumpP: 1, jump: 1 }; yield* b.until(() => b.P.st === 'rope', { x: 1, jump: 1 }, 1.5, 'catch the birch'); yield* b.until(() => b.P.st === 'ground', {}, 8, 'ride'); b.mark('down'); yield* b.wait(.8); yield* b.go(201.5); }],
  [201.5, function* (b) { yield* b.go(212, { stop: 1 }); yield* b.wait(5); yield* b.go(222.5, { stop: 1 }); yield* b.wait(4); yield* b.go(238.9); yield* b.hop(1); yield* hopTo(b, 242.9); yield* b.go(279.5, { T: 60 }); }],
];
