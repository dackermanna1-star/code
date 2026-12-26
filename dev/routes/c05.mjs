// The Overpass: one part per checkpoint. Each starts with her standing at that checkpoint and ends at the next one.
const H = b => b.g.flags.hel;
// the light has just gone by to the right of x: now is the time to follow it
const passed = (b, x) => { const h = H(b), bx = h.b[0] - b.ox, v = b.g.t - (b.lt ?? -9) < .05 ? bx - b.lb : 0; b.lb = bx; b.lt = b.g.t; return h.m === 'beat' && v > .02 && bx > x + 2.7 && bx < x + 7; };
export default [
  [1.2, function* (b) { yield* b.go(12, { stop: 1 }); yield* b.wait(1.4); yield* b.jumpAt(14.6); yield* b.go(22.9); yield* b.jumpAt(23.0); yield* b.until(() => b.P.st === 'ground' && b.y > .8, { x: 1 }, 4, 'boot'); yield* b.jumpAt(24.2); yield* b.until(() => b.P.st === 'ground' && b.y > 1.3, { x: 1 }, 4, 'roof'); yield* b.go(25.3, { stop: 1 }); b.mark('on the roof'); yield* b.wait(2.4); yield* b.go(38, { stop: 1, tol: .04 }); }],
  [38, function* (b) {
    yield* b.go(46.6); yield* b.go(52.6, { crouch: 1, T: 12 }); b.mark('under the transporter'); yield* b.until(() => passed(b, 53.6), { crouch: 1 }, 30, 'it goes by'); yield* b.go(60.4); yield* b.go(62.0, { stop: 1, tol: .05 });
  }],
  [62.0, function* (b) {
    yield* b.until(() => passed(b, 63.2), {}, 30, 'it goes by'); b.mark('out of the ambulance'); yield* b.jumpAt(66.8); yield* b.go(73.0); yield* b.go(77.6, { crouch: 1, T: 12 }); b.mark('under the sign'); yield* b.until(() => passed(b, 78.6), { crouch: 1 }, 30, 'it goes by'); yield* b.go(88.6, { stop: 1 }); b.mark('horsebox'); yield* b.until(() => H(b).b[0] - b.ox < 84, {}, 30, 'it turns back'); yield* b.go(94.8, { stop: 1, tol: .04 });
  }],
  [94.8, function* (b) {
    yield* b.jumpAt(95.4); yield* b.until(() => b.P.st === 'ground' && b.y > .8, { x: 1 }, 4); yield* b.jumpAt(96.8); yield* b.until(() => b.P.st === 'ground' && b.y > 1.3, { x: 1 }, 4); yield* b.go(99.9, { stop: 1 }); yield* b.jumpAt(100.3); yield* b.until(() => b.P.st === 'ground' && b.y > 2.2, { x: 1 }, 5, 'the caravan'); yield* b.go(102, { stop: 1 }); b.mark('caravan'); yield* b.wait(1.5); yield* b.jumpAt(104.35, { sprint: 1 }); b.mark('over the red light'); yield* b.go(113.4, { stop: 1, tol: .04 });
  }],
  [113.4, function* (b) {
    const f = b.g.flags; yield* b.go(114.4, { stop: 1 }); yield* b.jumpAt(114.5); yield* b.until(() => b.P.st === 'ground' && b.y > 2.3, { x: 1 }, 5, 'piano'); yield* b.go(118.4, { stop: 1 }); yield* b.go(122.6, { stop: 1 }); yield* b.wait(1.5); b.mark('the empty circle'); yield* b.go(116.9, { stop: 1 }); yield* b.push(f.piano, 111.6, { edge: 1 }); b.mark('the piano goes'); yield* b.until(() => f.alarm.t >= 0, {}, 8, 'it strikes'); yield* b.until(() => f.hel.b[0] - b.ox < 119, { x: 0 }, 6, 'the light comes');
    yield* b.go(141, { stop: 1, tol: .04 });
  }],
  [141, function* (b) { yield* b.go(149.8, { stop: 1 }); const h = H(b); yield* b.until(() => h.m === 'bus' && h.b[0] - b.ox < 155, {}, 12, 'light at the windows'); yield* b.until(() => h.m === 'gone' || h.b[0] - b.ox < 143.5, { crouch: 1 }, 12, 'it looks in'); b.mark('it looked in'); yield* b.wait(1); yield* b.go(159.6, { stop: 1, tol: .04, T: 20 }); }],
  [159.6, function* (b) { yield* b.go(163.4, { stop: 1 }); yield* b.wait(1.6); yield* b.go(175.4); yield* b.jumpAt(175.6); yield* b.until(() => b.P.st === 'ground' && b.y > -.1, { x: 1, y: 1 }, 5, 'up'); b.mark('off the slab'); yield* b.go(177.9, { stop: 1, tol: .04 }); }],
  [177.9, function* (b) { yield* b.wait(.5); yield* b.jumpAt(178.4); yield* b.until(() => b.P.st === 'ground' && b.y > 1, { x: 1 }, 5); yield* b.go(188.7); yield* b.jumpAt(189.35); yield* b.until(() => b.P.st === 'ground' && b.y > 2, { x: 1 }, 5, 'cab'); yield* b.jumpAt(191.5, { sprint: 1 }); yield* b.until(() => b.x > 194.6 && b.P.st === 'ground', { x: 1, y: 1 }, 5, 'across'); b.mark('across'); yield* b.go(197.4, { stop: 1, tol: .04 }); }],
  [197.4, function* (b) { const h = H(b); yield* b.until(() => h.m === 'hunt', {}, 12, 'it comes up'); b.mark('it has her'); yield* b.jumpAt(204.7); yield* b.go(220.8); yield* b.jumpAt(220.9); yield* b.until(() => b.P.st === 'ground' && b.y > 3.4, { x: 1, y: 1 }, 5, 'van'); yield* b.jumpAt(224.75); yield* b.jumpAt(234.8); yield* b.jumpAt(247.3); b.mark('no more road'); yield* b.until(() => b.P.st === 'swim', { x: .4 }, 6, 'water'); yield* b.wait(3); yield* b.until(() => b.x > 258.2 && b.P.st === 'ground', { x: 1, y: 1 }, 14, 'out of the water'); yield* b.go(258.9, { stop: 1, tol: .04 }); }],
  [258.9, function* (b) { yield* b.wait(1); yield* b.go(269.5); }],
];
export const safe = [[50.5, .02, 14, { crouch: 1 }, 'under the transporter'], [76, .02, 14, { crouch: 1 }, 'under the sign'], [88.7, .44, 14, {}, 'in the horsebox'], [120.5, 1.22, 14, {}, 'under the canvas'], [150, .54, 14, { crouch: 1 }, 'under the windows']];
