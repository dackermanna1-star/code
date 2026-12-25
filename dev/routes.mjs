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
export function* ch4(b) {
  const l = b.g.flags.line; yield* b.go(8.8); yield* b.hop(1); yield* b.go(14.8, { stop: 1 }); yield* b.until(() => l.ph === 1 && l.t > 2.75, {}, 9); b.mark('line'); let T = 0;
  while (b.x < 49.0) { const go = l.ph === 0 ? l.t < 2.35 : l.t > 2.86; yield { x: go ? (b.P.mv > 1.75 ? 0 : 1) : 0 }; if ((T += 1 / 60) > 150) b.fail('line too slow'); } b.mark('gate'); yield* b.go(62.8, { crouch: 1 }); yield* b.go(64.4); yield* b.hop(1); yield* b.go(67.4); yield* b.hop(1); yield* b.go(68.65, { stop: 1 }); yield* b.push(b.g.flags.crates[0], 72.35, { edge: 1 }); yield* b.wait(1.2); b.mark('crate');
  const c = b.g.flags.crates, X = i => c[i].b.getPosition().x - b.ox; globalThis.DBG = b => c.map(q => [q.b.getPosition().x - b.ox, q.b.getPosition().y - b.oy, q.b.getAngle()].map(v => v.toFixed(2)).join(",")); yield* b.go(75.4, { T: 9 }); yield* b.push(c[1], 81.2); yield* b.go(X(0) + 1.05, { stop: 1 }); yield* b.push(c[0], 77.2); yield* b.hop(-1); yield* b.go(X(0) - .95, { stop: 1 }); yield* b.push(c[0], 79.9); b.mark('scale'); yield* b.hop(1); yield* b.go(86.3, { T: 9 }); yield* b.until(() => b.g.flags.door4.dy > 1.7, {}, 8); yield* b.go(111);
}
export function* ch5(b) {
  yield* b.go(17, { stop: 1 }); yield* b.wait(2); b.mark('engine'); yield* b.go(40.4, {}); yield* b.go(47, { crouch: 1, stop: 1 }); yield* b.wait(3, { crouch: 1 }); yield* b.go(53.8, { crouch: 1 }); b.mark('wagon'); yield* b.go(59.9); yield* b.hop(1); yield* b.go(64.75, { stop: 1 }); yield* b.use(); b.mark('ride'); const hz = [[104, 0], [122, 0], [140, 1], [156, 0], [171, 1], [184, 0]]; let T = 0; while (b.x < 206 && b.P.st !== 'swim') { let I = {}; for (const [x, h] of hz) { const d = x - b.x; if (!h && d < 3 && d > -.6) I.crouch = 1; if (h && d < 2.2 && d > 1.9) I = { jumpP: 1, jump: 1 }; } yield I; if ((T += 1 / 60) > 60) b.fail('ride'); } b.mark('end'); yield* b.wait(2);
}
