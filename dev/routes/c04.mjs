// The Queue: one part per checkpoint. Each starts with her standing at that checkpoint and ends at the next one.
const F = -9;
// into the nearest empty place ahead, and stay in it, in step, until f() says so
function* line(b, f, T = 60) { const q = b.g.flags.queue, m = b.g.flags.me; let t = 0; while (!f()) { const g = m.gap, e = g ? g.x - b.x : 0; let x = 0; if (!m.in) x = Math.abs(e) > .3 ? Math.sign(e) * (Math.abs(e) > 1.4 ? 1 : .32) : 0; else if (q.ph === 1) x = 1; yield { x }; if ((t += 1 / 60) > T) b.fail('line'); } }
export default [
  [1.2, function* (b) { yield* b.go(25.8); yield* b.until(() => b.y < -3 && b.P.st === 'ground', { x: .2 }, 5, 'fall'); yield* b.go(27.2, { stop: 1 }); }],
  [27.0, function* (b) {
    const a = b.g.flags.act; yield* b.wait(.6); yield* b.go(33.7, { stop: 1 }); yield* b.jumpAt(33.9); yield* b.go(40.6); yield* b.go(42.6, { crouch: 1 }); yield* b.until(() => a.ph > 2, { crouch: 1 }, 14, 'taken away'); yield* b.go(45, { crouch: 1 }); yield* b.go(52, { stop: 1 }); yield* b.until(() => a.ph > 4, {}, 14, 'gone'); b.mark('watched');
    yield* b.go(57.3); yield* b.go(62.4, { T: 8 }); yield* b.until(() => b.y < F + .1, { x: .2 }, 4, 'down'); yield* b.go(62.8, { stop: 1 });
  }],
  [62.6, function* (b) {
    const f = b.g.flags, c = f.c1, d = f.c0, by = s => s.n.x < b.P.x - 3 && s.face < 0; yield* b.until(() => c.n.x - b.ox < 84.5 && c.face < 0, {}, 60, 'they come'); b.mark('they come'); yield* b.jumpAt(63.9); yield* b.until(() => b.x > 65.2 && b.P.st === 'ground', { x: 1 }, 5, 'over the sacks'); yield* b.go(67.4);
    yield* line(b, () => by(c)); b.mark('passed'); yield* b.until(() => (d.n.x - b.P.x < 17 && b.g.flags.me.gap && Math.abs(b.g.flags.me.gap.x - b.x - .4) < .5) || b.x > 98, { x: 1 }, 20); yield* line(b, () => by(d)); b.mark('and the other'); yield* b.go(98.9); yield* b.go(103.9, { crouch: 1, T: 16 }); yield* b.go(104.8, { stop: 1 });
  }],
  [104.6, function* (b) { const t = b.g.flags.tarp; yield* b.go(111.2); yield* b.until(() => b.x > 118.9, { x: 1, crouch: 1 }, 30, 'under the cloth'); b.mark('looked at'); yield* b.go(126.6, { stop: 1 }); yield* b.jumpAt(126.9); yield* b.go(130.4, { stop: 1 }); }],
  [130.2, function* (b) {
    const q = b.g.flags.queue, m = b.g.flags.me; yield* b.go(133.4, { stop: 1 }); yield* b.until(() => m.gap && m.gap.x > 131.8 && m.gap.x < 135.3, {}, 30, 'a place'); yield* line(b, () => b.x > 142.4 && q.ph === 0, 70); b.mark('through the light'); yield* b.go(146.5, { stop: 1 });
  }],
  [146.3, function* (b) { const e = b.g.flags.end; yield* b.go(149.3, { stop: 1 }); yield* b.until(() => e.ph > 3, {}, 12, 'the hatch'); yield* b.until(() => b.g.flags.gate.dy > .95, {}, 4, 'shutter'); yield* b.go(153.6, { crouch: 1 }); yield* b.go(155.8, { stop: 1 }); }],
  [155.6, function* (b) {
    const f = b.g.flags.face; yield* b.wait(1); yield* b.go(163.8, { stop: 1 }); yield* b.until(() => f.ph > 4, {}, 12, 'they turn'); b.mark('they turn'); yield* b.jumpAt(170.6, { sprint: 1 }); yield* b.go(180.2, { sprint: 1 }); yield* b.go(184.1, { crouch: 1 }); yield* b.jumpAt(191.9, { sprint: 1 }); yield* b.go(203, { sprint: 1 }); b.mark('the stair'); yield* b.go(229.5);
  }],
];
export const safe = [[101.6, F + .02, 12, { crouch: 1 }, 'under the carpets'], [63.0, F + .02, 14, {}, 'behind the sacks'], [105.6, F + .02, 12, {}, 'behind the soup']];
