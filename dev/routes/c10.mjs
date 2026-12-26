// The Verge: one part per checkpoint. Each starts with her standing at that checkpoint and ends at the next one.
const S = b => b.g.flags.verge, px = (b, e) => e.b.getPosition().x - b.ox;
export default [
  [1.2, function* (b) { yield* b.go(32.5); }],
  // over the pile-up: the one car that still rolls is the step she lacks
  [32.4, function* (b) { const s = S(b); yield* b.go(55.2, { stop: 1 }); yield* b.push(s.car, 62.4); b.mark('car'); yield* b.hop(1, { rel: .1 }); yield* b.go(64.0, { tol: .05, T: 6 }); yield* b.hop(1); if (b.y < 6.2) b.fail('not on the trailer'); yield* b.jumpAt(74.8); b.mark('over'); yield* b.go(92.6); }],
  [92.5, function* (b) { yield* b.go(117.5); if (S(b).tall.ph !== 0) b.fail('seen too early'); yield* b.go(126.4, { stop: 1 }); b.mark('phone'); yield* b.wait(1.2); yield* b.go(133.6); }],
  // the gate falls when it moves. Turned round, she holds it still; walking backwards with the cart she holds it still the whole way
  [133.5, function* (b) {
    const s = S(b), T = s.tall; yield* b.go(137.6, { stop: 1 }); yield* b.until(() => s.gate.dy < .05, {}, 12, 'the gate falls'); b.mark('gate'); yield* b.go(138.55, { tol: .05 }); yield* b.hop(1, { rel: .1 }); yield* b.go(141.6, { stop: 1 }); yield { x: -.3 }; yield* b.until(() => T.seen && s.gate.dy > 2.3, {}, 9, 'the gate opens while she looks'); if (T.x() < 128) b.fail('it is not near');
    yield* b.go(140.62, { stop: 1, tol: .05 }); const x0 = T.x(); yield* b.push(s.cart, 152.6, { T: 30 }); if (Math.abs(T.x() - x0) > .05) b.fail('it moved though she looked'); if (s.gate.dy < 2.2) b.fail('gate closed'); b.mark('cart in');
    yield* b.hop(-1, { rel: .1 }); yield* b.go(px(b, s.cart) - 1.6, { stop: 1 }); yield* b.go(px(b, s.cart) - 1.0, { stop: 1, tol: .05 }); yield* b.push(s.cart, 156.5); yield* b.until(() => s.gate.dy < .05, { grab: 1 }, 9, 'the gate falls behind her'); yield* b.go(155.5, { tol: .02 }); yield* b.hop(1, { rel: .1 }); yield* b.go(157.0, { tol: .05 }); yield* b.hop(1); if (b.y < 6.4) b.fail('not on the wall'); b.mark('wall');
  }],
  [158.3, function* (b) { yield* b.go(176.2); }],
  // looking away on purpose: it comes, and stands on the plate that is too heavy for her
  [176, function* (b) {
    const s = S(b), T = s.tall; yield* b.go(196.4, { tol: .05 }); yield* b.go(197.6, { stop: 1 }); yield* b.wait(.6); if (s.grate.dy > .5) b.fail('she is heavy enough'); yield* b.go(201.6, { stop: 1 }); b.mark('grate'); yield* b.until(() => s.grate.dy > 1.05, {}, 25, 'it stands on the plate'); if (Math.abs(T.x() - 197.6) > .5) b.fail('not the thing');
    b.mark('open'); yield* b.go(213.6, { crouch: 1, T: 40 }); if (T.ph !== 4) b.fail('it is not there'); yield* b.go(217.1);
  }],
  [217, function* (b) { yield* b.go(230); if (b.P.x - S(b).tall.n.x > 2.6) b.fail('it does not follow'); yield* b.go(249.5); if (Math.abs(S(b).tall.x() - 231.6) > .4) b.fail('it did not stay behind'); }],
];
