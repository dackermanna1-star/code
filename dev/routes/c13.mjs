// The Hollow: one part per checkpoint. Each starts with her standing at that checkpoint and ends at the next one.
// keep: walk beside one of them until x, never further from it than an arm's length or two
function* keep(b, n, x, T = 60) { let t = 0; while (b.x < x) { const d = n().x - b.P.x; yield { x: d > .5 ? Math.min(1, .35 + d * .5) : d > -.6 ? (n().v > .3 ? .38 : 0) : 0 }; if ((t += 1 / 60) > T) b.fail('lost it'); } }
const W = b => b.g.ents.filter(e => e.walker && e.walker.n.x > b.ox - 5 && e.walker.n.x < b.ox + 225).map(e => e.walker.n), S = b => b.g.flags.hollow;
const near = (b, x, r, lo = -r) => b.g.npcs.find(n => !n.hide && n.x > b.ox && n.x < b.ox + 220 && n.z > lo && n.z < r && Math.abs(n.x - b.ox - x) < r && n.s < 2.4);
export default [
  [1.2, function* (b) { yield* b.go(32); }],
  // the hind goes, then one comes past her into the grass; and what is in there turns aside
  [31.6, function* (b) {
    yield* b.wait(1); if (S(b).doe < 2) yield* b.until(() => S(b).doe === 2, {}, 14, 'the hind is gone'); b.mark('doe'); const A = () => W(b)[0]; yield* b.until(() => A().x > b.P.x + .8 && !A().hide, {}, 25, 'it goes by'); b.mark('with it'); yield* keep(b, A, 70.8); if (S(b).T.near > 40) b.fail('nothing came round'); yield* b.go(73.6);
  }],
  // from rock to rock, past those that cross
  [73.4, function* (b) { yield* b.go(75.2, { stop: 1 }); yield* b.until(() => near(b, 81.4, 1.7, -.2), {}, 14, 'one crosses'); yield* b.go(83.2, { stop: 1 }); b.mark('across 1'); yield* b.go(93.8); }],
  [93.7, function* (b) { yield* b.go(94.9, { stop: 1 }); yield* b.until(() => near(b, 98.4, 1.5, -.2), {}, 16, 'one crosses'); yield* b.go(99.8, { stop: 1 }); yield* b.until(() => near(b, 105.2, 1.9), {}, 4, 'and the next'); b.mark('across 2'); yield* b.go(111.3); }],
  [111.2, function* (b) { yield* b.go(112.3, { stop: 1 }); yield* b.until(() => b.g.ents.find(e => e.kneel).kneel.b > .99, {}, 9, 'it bends down'); b.mark('back'); yield* b.wait(.6); yield* b.go(116.2, { tol: .05 }); yield* b.hop(1); yield* b.go(119.7); }],
  [119.6, function* (b) { const n = () => W(b)[1]; yield* b.until(() => n().x > b.P.x + .8 && !n().hide, {}, 25, 'the big one'); b.mark('wood'); yield* keep(b, n, 147.8); yield* b.go(148.9); }],
  [148.8, function* (b) { yield* b.go(149.9, { stop: 1 }); const n = () => W(b)[2]; yield* b.until(() => n().x > b.P.x - .5 && !n().hide, {}, 12, 'they come'); b.mark('run'); yield* keep(b, n, 175); yield* b.go(179.6); }],
  [179.5, function* (b) { b.mark('rows'); yield* b.go(219.5, { T: 50 }); }],
];
