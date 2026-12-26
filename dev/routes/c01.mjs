// The Baths
const lit = b => { const W = b.g.flags.baths.W; return { x: W.x + W.dir * 1.3, d: W.wait > 0 ? 0 : W.dir }; };
export default [
  [-86, function* (b) { yield* b.go(-52.8, { T: 40 }); yield* b.until(() => b.x > 5 && b.P.st === 'ground', {}, 20, 'wake'); b.mark('awake'); yield* b.go(9.6); }],
  [9.6, function* (b) { yield* b.go(12.4, { stop: 1 }); yield* b.until(() => lit(b).x < 9.9 || (lit(b).x < 11.2 && lit(b).d >= 0) || lit(b).x > 24, { crouch: 1 }, 60, 'torch goes by'); if (lit(b).x > 24) { yield* b.go(18.2, { stop: 1 }); yield* b.until(() => lit(b).x < 15.4, { crouch: 1 }, 40, 'torch goes over'); } b.mark('torch'); yield* b.go(48.2); }],
  [48.2, function* (b) { yield* b.go(50.3, { stop: 1 }); yield* b.push(b.g.flags.baths.trolley, 55.3); yield* b.wait(.3); yield* b.hop(1); yield* b.hop(1); yield* b.until(() => b.y > 1.4 && b.P.st === 'ground', { x: 1, y: 1 }, 6, 'out of the pool'); b.mark('pool'); yield* b.go(68.2); }],
  [68.2, function* (b) { yield* b.go(107); }],
  [107, function* (b) { const n = b.g.flags.baths.wk; yield* b.until(() => n.face > 0 && n.n.x - b.ox > 121, {}, 40, 'he walks off'); yield* b.go(113.2, { stop: 1 }); yield* b.until(() => n.face > 0 && n.n.x - b.ox > 118.5 && n.n.x - b.ox < 125, { crouch: 1 }, 60, 'he turns'); yield* b.go(118.4, { crouch: 1 }); yield* b.go(122.9); yield* b.until(() => n.face < 0 && n.n.x - b.ox < 119.6, { crouch: 1 }, 60, 'he goes by'); b.mark('table'); yield* b.go(139.3); }],
  [139.3, function* (b) { yield* b.go(152.7, { stop: 1 }); yield* b.use0(() => b.g.flags.baths.v[0] >= 1, 6); yield* b.go(159.4); }],
  [159.4, function* (b) { const S = b.g.flags.baths; yield* b.go(161.2, { stop: 1 }); yield* b.push(S.tub, 166.3); b.mark('vent'); yield* b.wait(.5); yield* b.hop(1); yield* b.go(168.7, { stop: 1 }); yield* b.use0(() => S.v[1] >= 1, 6); yield* b.go(174.6); }],
  [174.6, function* (b) { yield* b.go(188.6); yield* b.hop(1); yield* b.go(209.5); }],
];
export const safe = [[ROW(1), .02, 34, { crouch: 1 }, 'behind a bed'], [ROW(4), .02, 34, { crouch: 1 }, 'behind a bed'], [ROW(8), .02, 34, { crouch: 1 }, 'behind the last bed'], [120.5, 1.52, 30, { crouch: 1 }, 'under the table'], [113.2, 1.52, 30, { crouch: 1 }, 'behind the hamper']];
function ROW(i) { return 12.4 + i * 2.9; }
