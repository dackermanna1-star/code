// The Cistern
const S = b => b.g.flags.cistern;
// the thing is near enough to mind, and has not gone by yet
const close = b => { const T = S(b).T, d = T.x - b.x, c = Math.cos(T.yaw); return T.a > .08 && Math.abs(T.z) < 9 && Math.abs(d) < 12.5 && (d * c < 0 || Math.abs(d) < 9.5); };
function* ride(b, x) { const R = S(b).raft; let t = 0; while (R.x < x) { if ((t += 1 / 60) > 90) b.fail('raft'); if (close(b)) { yield {}; continue; } if (b.P.st !== 'use') { yield { grab: 1, grabP: 1 }; continue; } yield { grab: 1, x: 1 }; } yield* b.wait(.4); }
export default [
  [1.2, function* (b) { const s = S(b); yield* b.go(22, { stop: 1 }); yield* b.wait(1.6); yield* b.go(27.6, { stop: 1 }); yield* b.use0(() => s.to < -6, 6); b.mark('wheel 1'); yield* b.go(31.5, { stop: 1 }); yield* b.until(() => s.y < -5.6, {}, 14, 'the water falls'); yield* b.go(44); }],
  [43, function* (b) { const s = S(b); yield* b.go(68.2, { stop: 1 }); yield* b.push(s.boat, 77, { edge: 1 }); b.mark('boat'); yield* b.go(73.4, { stop: 1 }); yield* b.until(() => s.T.id !== 'b1' || s.T.z > 6.5, {}, 25, 'it passes'); yield* b.go(73.6); yield* b.hop(1); yield* b.go(78.4); yield* b.hop(1); b.mark('trench'); yield* b.go(91.6); }],
  [91, function* (b) { const s = S(b); yield* b.go(91.8, { stop: 1 }); yield* b.use0(() => s.to > -4, 6); b.mark('wheel 2'); yield* b.go(94.0, { stop: 1 }); yield* b.until(() => s.y > -3.1, {}, 14, 'the water rises'); yield* b.go(97.2, { stop: 1 }); yield* ride(b, 117.6); b.mark('raft half'); yield* b.wait(.7); }],
  [116, function* (b) { yield* b.wait(.3); yield* ride(b, 136.8); b.mark('raft'); yield* b.go(138.2); yield* b.hop(1); yield* b.go(140.9); }],
  [140.2, function* (b) { const s = S(b); yield* b.go(142.3, { stop: 1 }); yield* b.use0(() => s.tub.h > 4.4, 6); b.mark('tub'); yield* b.go(144.9, { stop: 1 }); yield* b.until(() => s.T.x < 140, {}, 12, 'it goes'); yield* b.go(156.8); yield* b.until(() => b.P.st === 'ground' && b.y > -2.6, { x: 1, y: 1 }, 6, 'out'); b.mark('across'); yield* b.go(159.6); }],
  [158.8, function* (b) { const s = S(b); yield* b.go(163.2); yield* b.hop(1); yield* b.go(165.6); yield* b.hop(1); yield* b.go(169.1, { stop: 1 }); yield* b.use0(() => s.to > -1, 6); b.mark('wheel 3'); yield* b.go(170.4, { stop: 1 }); yield* b.until(() => s.y > -.65, {}, 14, 'the water rises'); yield* b.go(170.7); yield* b.hop(1); yield* b.wait(.3); }],
  [172.8, function* (b) { const s = S(b); yield* b.go(174.0); yield* b.hop(1); yield* b.go(178.0, { stop: 1 }); b.mark('still'); yield* b.until(() => s.T.x < 172, {}, 25, 'it goes by'); yield* b.go(179.1); yield* b.hop(1); yield* b.go(184.3); yield* b.hop(1); yield* b.go(229.5); }],
];
