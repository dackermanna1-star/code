// One generator per chapter. Coordinates are local to the chapter.
export function* ch1(b) {
  yield* b.go(23.4); yield* b.hop(1); yield* b.go(32.9); yield* b.hop(1); yield* b.jumpAt(38.6); yield* b.go(49, {}); yield* b.go(53.4, { crouch: 1 }); b.mark('gate'); yield* b.go(67.4); yield* b.go(76); b.mark('plank');
  yield* b.go(79.4, { stop: 1 }); const e = b.g.ents.find(e => e.b && e.d.w === 1.25); yield* b.push(e, 87.3); yield* b.hop(1); yield* b.hop(1); yield* b.go(91.5); b.mark('wall');
  const l = b.g.lights.find(l => l.r === 60), hit = () => l.p[0] + l.d[0] / -l.d[1] * (l.p[1] - 3 - b.oy) - b.ox; let ph = hit(), dir = 0; const past = (x, d) => { const h = hit(); dir = Math.sign(h - ph) || dir; ph = h; return d < 0 ? h < x && dir < 0 : h > x && dir > 0; };
  yield* b.until(() => past(97, 1), {}, 14); yield* b.go(97.2, { stop: 1 }); yield* b.until(() => past(95, -1), { crouch: 1 }, 14); yield* b.go(104.2, { sprint: 1, stop: 1 }); yield* b.until(() => past(101.5, -1), { crouch: 1 }, 14); yield* b.go(119.6, { sprint: 1 }); b.mark('light'); yield* b.go(124.5, { crouch: 1 }); yield* b.go(130);
}
export function* ch2(b) {
  const v = b.g.flags.van; yield* b.go(45.5, { stop: 1 }); yield* b.until(() => v.x < 45, { crouch: 1 }, 30); b.mark('van'); yield* b.hop(1); yield* b.go(52.3); yield* b.hop(1); yield* b.go(57, { stop: 1 });
  yield* b.push(b.g.flags.dump, 67.9); b.mark('dumpster'); yield* b.hop(1); yield* b.go(68.35, { stop: 1 }); yield { jumpP: 1, jump: 1, y: 1 }; yield* b.until(() => b.P.st === 'ladder', { y: 1 }, 2); yield* b.climb(6.5); b.mark('ladder'); yield* b.go(75.8); yield* b.go(84.1); yield* b.hop(1); b.mark('gap'); yield* b.go(97.5);
}
export function* ch3(b) {
  yield* b.go(-.5); yield* b.hop(1); yield* b.go(16.4, { T: 12 }); yield* b.until(() => b.y < -3 && b.P.st === 'ground', { x: 0 }, 6); b.mark('fell'); yield* b.wait(.6); yield* b.go(21.7, { stop: 1 });
  yield* b.push(b.g.flags.wardrobe, 17.25); b.mark('wardrobe'); yield* b.hop(1); yield* b.go(17.35, { stop: 1 }); yield* b.hop(1); yield* b.go(20, {});
  const l = b.g.lights.find(l => l.I0 === 4400), hit = () => l.p[0] + l.d[0] / l.d[2] * -l.p[2] - b.ox; yield* b.go(29.2, { crouch: 1, stop: 1 }); let ph = hit(), d = 0; yield* b.until(() => { const h = hit(); d = Math.sign(h - ph); ph = h; return d < 0 && h < 28; }, { crouch: 1 }, 12); yield* b.go(33); b.mark('windows'); yield* b.go(34.6); yield* b.hop(1); yield* b.until(() => b.P.st === 'rope', { x: 1 }, 2); b.mark('rope'); yield* b.until(() => b.P.st === 'ground' && b.y < -7, { y: -1 }, 20); yield* b.until(() => b.y < -12.35, {}, 14); yield* b.wait(.5); b.mark('car');
  yield* b.go(45.7, { stop: 1 }); yield { grab: 1, grabP: 1 }; yield* b.until(() => b.g.flags.shutter.dy > 2.2, { grab: 1 }, 6); yield* b.go(52.4, { sprint: 1 }); b.mark('shutter'); yield* b.go(56.6); yield* b.hop(1); yield* b.go(61.5, { crouch: 1 }); yield* b.go(65);
}
