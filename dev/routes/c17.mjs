// The City Kneels
const take = function* (b, e, t = .3) { yield* b.wait(t); yield { grab: 1, grabP: 1 }; if (b.g.power.held !== e.d.tk) b.fail('holds the wrong thing'); };
const Y = (b, e) => e.b.getPosition().y - b.oy;
export default [
  [1.2, function* (b) { yield* b.go(24, { T: 20 }); }],
  [24, function* (b) { const S = b.g.flags.city; yield* b.go(26.8, { stop: 1 }); yield* take(b, S.bus, .8); yield* b.until(() => Y(b, S.bus) > 5.4, { grab: 1, y: 1 }, 6, 'the bus goes up'); b.mark('bus'); yield* b.wait(.8); yield* b.go(52.5, { T: 20 }); }],
  [52.5, function* (b) { const S = b.g.flags.city; yield* b.go(55.2, { stop: 1 }); yield* take(b, S.a, .8); yield* b.until(() => Y(b, S.a) > -.80, { grab: 1, y: 1 }, 7, 'first car'); yield* b.wait(.4); yield* b.hop(1); yield* b.until(() => b.x > 57.0 && b.P.st === 'ground', { x: 1 }, 5, 'on the first'); yield* b.go(59.6, { stop: 1, T: 5 }); yield* b.wait(.3); yield* take(b, S.b); yield* b.until(() => Y(b, S.b) > -.80, { grab: 1, y: 1 }, 7, 'second car'); yield* b.wait(.3); yield* b.jumpAt(60.7); yield* b.until(() => b.x > 62.6 && b.P.st === 'ground', {}, 3, 'on the second'); yield* b.go(65.6, { stop: 1, T: 5 }); yield* take(b, S.tram); yield* b.until(() => Y(b, S.tram) > -1.6, { grab: 1, y: 1 }, 8, 'the tram'); b.mark('tram'); yield* b.wait(.3); yield* b.jumpAt(66.9); yield* b.go(84.4, { T: 16 }); }],
  [84.4, function* (b) { const S = b.g.flags.city; yield* b.go(86.5, { stop: 1 }); yield* b.wait(4.0); b.mark('shields'); yield* b.go(94.4, { stop: 1, T: 14 }); yield* take(b, S.slab, .8); yield* b.until(() => Y(b, S.slab) > 4.4, { grab: 1, y: 1 }, 8, 'the road goes up'); yield* b.wait(.6); b.mark('slab'); yield* b.go(114.5, { T: 16 }); }],
  [114.5, function* (b) { const S = b.g.flags.city; yield* b.go(117.2, { stop: 1 }); yield* take(b, S.stair, .8); yield* b.until(() => Y(b, S.stair) < 2.33, { grab: 1, y: -1 }, 8, 'the stairs come down'); yield* b.wait(.5); b.mark('stairs'); yield* b.go(134, { T: 16 }); }],
  [134, function* (b) { yield* b.go(143, { stop: 1 }); yield* b.wait(1.5); b.mark('over them'); yield* b.go(168.4, { T: 20 }); }],
  [168.4, function* (b) { yield* b.go(178.4, { stop: 1, T: 14 }); yield* b.wait(1.6); b.mark('the child'); yield* b.go(192, { T: 14 }); }],
  [192, function* (b) { const S = b.g.flags.city; yield* b.go(198.6, { stop: 1 }); yield* take(b, S.floor, .8); yield* b.until(() => Y(b, S.floor) > 5.5, { grab: 1, y: 1 }, 10, 'the tower opens'); yield* b.wait(1.4); b.mark('tower'); yield* b.go(236.5, { T: 24 }); }],
  [236.5, function* (b) { yield* b.go(279.4, { T: 30 }); }],
];
