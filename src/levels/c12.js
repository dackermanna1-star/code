// The Camp. The forest again, the day is going, fog comes up. The men who came to measure the hole have left from one minute to the next; their lamps still burn, all of them pointing at the trees.
// Between the lamps somebody stands. She lights her way from pool to pool with her own hands, until the only way on is to put the light out herself.
// Nothing in this chapter ever touches her, and there is no way to die in it. She does not know that.
import { Level, pl, V } from '../game.js';
import { v3, quat, clamp, lerp, sat, smooth, damp } from '../math.js';
import { mover } from '../parts.js';
import { enter, leave } from '../necks.js';
import { PATH, H, line } from './c12_land.js';
import { Cable, hands, flood } from './c12_power.js';
import { crowd, bender, one, facing } from './c12_tall.js';
import { ground, woods, light } from './c12_wood.js';
import * as D from './c12_dress.js';

export function camp(g, ox, oy) {
  const L = new Level(g, 'The Camp', ox, oy, 112), P = g.player; L.check(1.2, .02); enter(L); leave(L);
  // S.main: the breaker of the middle generator. S.trip: it has gone once. S.dark: she has put everything out. S.dip: the camp's own lamps falter. S.trench: she has been down there
  const S = g.flags.camp = { main: 1, trip: 0, dark: 0, dip: 0, dips: 0, trench: 0, eye: 0 };
  // --- the ground. Slopes are for walking, the stretch above a step is for climbing onto
  for (let i = 1; i < PATH.length; i++) { const p = PATH[i], q = PATH[i - 1], m = (p[0] + q[0]) / 2; L.line([q, p], { surf: m < 14 ? 'rock' : m < 26 ? 'leaves' : m < 60 ? 'wood' : m < 73 ? 'grass' : m < 78 ? 'mud' : m < 92 ? 'grass' : m < 150 ? 'leaves' : m < 172 ? 'dirt' : m < 197.2 ? 'wood' : 'leaves', climb: !!q[2] }); }
  const chunk = (Q, o) => L.fix(new pl.Polygon(Q.map(([x, y]) => V(x + ox, y + oy))), o), log = (x, y, r) => chunk([[x - r, y - .1], [x - r * .96, y + r * 1.25], [x - r * .55, y + r * 1.88], [x + r * .55, y + r * 1.88], [x + r * .96, y + r * 1.25], [x + r, y - .1]], { surf: 'wood' });
  L.solid(8, 12.4, 2.5, 6, { climb: false, see: 1 }); log(20, .44, .50); log(142, 1.6, .52);
  // the drum they rolled into the way: over the top of it
  chunk([[62.0, .86], [61.95, 1.7], [62.35, 2.42], [63.25, 2.42], [63.65, 1.7], [63.6, .86]], { surf: 'wood' });
  L.check(27.4, .86); L.check(66.2, 1.02); L.check(90.6, 1.32); L.check(116.4, 1.46); L.check(148.4, 1.75); L.check(175, 1.95); L.check(199.4, 2.0);

  // --- lamps she can switch, by putting a plug into a socket
  const B = D.board(L, 121, S), lamps = [
    flood(L, 98.2, 7.4, -3.9, [104.2, 1.3, .3], { deg: 33, I: 620 }), // the lesson
    flood(L, 110.4, 7.8, -4.2, [115.4, 1.4, .3], { deg: 32, I: 640 }), flood(L, 124.6, 7.6, -4.3, [129.4, 1.3, .3], { deg: 32, I: 640 }), flood(L, 136.4, 7.9, -4.3, [141.6, 1.6, .3], { deg: 34, I: 660 }),
  ];
  const c0 = new Cable(L, { root: [98.1, H(98.1, -3.7) + .25, -3.7], T: 9.4 }), c1 = new Cable(L, { root: [110.3, H(110.3, -4) + .25, -4], T: 14.6, seg: .32 }), c2 = new Cable(L, { root: [124.5, H(124.5, -4) + .25, -4], T: 7.6 }), c3 = new Cable(L, { root: [135.9, H(135.9, -1.5) + .30, -1.5], T: 19, seg: .32, reel: 1, paid: 3.2 });
  const cables = [c0, c1, c2, c3], T = hands(L, cables), post = D.post(L, 92.4), s0 = T.socket(...post.at, { throw: -2 }), sA = T.socket(...B.at(0), { throw: -2.6, on: (g, s, c) => load(c) }), sB = T.socket(...B.at(1), { throw: 2.6, on: (g, s, c) => load(c) }); T.all = [s0, sA, sB]; T.cables = cables; S.hands = T;
  // two loads on it for the first time: the lamp comes on, the machine groans, and everything is gone
  const load = c => { if (c && sA.c && sB.c && !S.trip && S.main) S.fuse = .85; };
  const lever = L.use(119.75, line(119.75) + 1.05, g => { S.main = 1; g.snd('breaker', { v: 1, x: ox + 119.75 }); g.snd('lever2', { v: .7 }); }, { hand: [119.75, line(119.75) + 1.12, -.72], r: .5 });
  const on = i => i === 0 ? !!s0.c : S.main && [sA.c, sB.c].includes(cables[i]) && !S.dark, seg = i => !lamps[i].lit; S.on = on; S.lamps = lamps;
  L.ent({
    reset() {
      const x = g.checks[g.cp].x - ox, past = x > 140; S.main = 1; S.fuse = 0; S.dark = x > 172 ? 1 : 0; S.trip = past ? 1 : 0; S.again = past ? 1 : 0; S.dip = 0; S.dips = x > 60 ? 1 : 0; S.trench = x > 80 ? 1 : 0; S.gen = S.dark ? 0 : 1; S.eye = S.dark; for (const s of T.all) s.c = null;
      if (x > 100) c0.fit(s0, [[98, -3.6], [96.4, -1.9], [94.2, -1.0], [92.6, -.6]]); else c0.lay([[98, -3.6], [99.4, -2.4], [98.6, -1.1], [96.9, -.34]]);
      const a = [[110.3, -3.9], [112.6, -1.6], [116.8, -.85], [119.6, -.95]], b = [[124.5, -3.9], [126, -2.4], [125, -1.2], [123.6, -.32]];
      if (past) { c3.fit(sA, [[135.9, -1.5], [134.4, -.6], [128, -.75], [122.6, -.9]], 16.6); c2.fit(sB, [[124.5, -3.9], [124.4, -2.2], [122.6, -1.0]]); c1.lay([...a.slice(0, 3), [118.7, -.5]]); } else { c1.fit(sA, a); c2.lay(b); c3.lay([[135.9, -1.5], [135.4, -.7], [134.3, -.28]], 3.2); }
      lamps.forEach((f, i) => f.set(on(i), 1));
    },
    update(h, g) {
      if (S.fuse > 0 && (S.fuse -= h) <= 0) { S.trip = 1; S.main = 0; S.fuse = 0; g.snd('breaker', { v: 1, x: ox + 119.8, r: 40 }); g.snd('spark', { v: .7, x: ox + 121 }); g.shake = .35; } if (S.trip && S.main) S.again = 1;
      lever.off = !!S.main || !!T.c; lamps.forEach((f, i) => { f.set(on(i)); f.step(h, g); }); B.step(h, g); post.step(h, !!s0.c);
      const y = P.y - oy; if (!S.trench && y < .3 && P.x - ox > 74 && P.x - ox < 77) S.trench = 1;
    }
  });
  D.reel(L, 135.9, -1.5, c3);

  // --- who stands where. [x, z, when, how]
  const dark = i => () => seg(i), st = (a, b = 9) => S => { const n = S.again ? 2 : S.trip ? 1 : 0; return n >= a && n <= b; }, gone = i => S => !on(i);
  const out1 = S => S.trip && seg(1);
  crowd(L, S, [
    // the camp: one at the edge of the light, as thin as the trunks beside it. After the lamps have faltered there are two, and the first is not where it was
    [43.6, -15.2, S => !S.dips, { s: 1.5 }], [47.4, -9.6, S => S.dips && !S.dark, { s: 1.45, t: 2 }], [35.2, -13.5, S => S.dips && !S.dark, { s: 1.5, t: .6 }],
    // the measuring field: among so many poles one more is easily missed
    [80.4, -19.6, S => !S.trench, { s: 1.6 }], [82.9, -8.4, S => S.trench && !S.dark, { s: 1.5, t: 2.4 }], [90.5, -13, S => S.trench && !S.dark, { s: 1.55 }],
    // in her way, where no lamp reaches
    [103.6, -.15, dark(0), { s: 1.45, block: 1 }], [106.8, -3.4, dark(0), { s: 1.5, t: 3 }], [108.9, -8.2, S => !seg(0), { s: 1.5 }],
    [127.4, -.2, dark(2), { s: 1.45, block: 1 }], [131.7, .1, dark(2), { s: 1.5, t: 2.2, block: 1 }], [129.6, -3.6, dark(2), { s: 1.55, t: .4 }], [139.0, -.1, dark(3), { s: 1.5, block: 1 }], [143.6, -3.8, dark(3), { s: 1.45, t: 2 }], [139.8, -5.6, dark(3), { s: 1.6, t: 3 }],
    // every time the light goes and comes again there is one more, and nearer
    [113.2, -10.4, st(0, 0), { s: 1.5 }], [115.6, -7.2, st(1), { s: 1.5, t: 2 }], [126.2, -8.8, st(1), { s: 1.55, t: .9 }], [123.0, -5.3, st(1), { s: 1.5, t: 3.1 }], [124.3, 3.1, st(1, 1), { s: 1.4, t: 1.9 }],
    // the light she gave up: they have come right up to where it was
    [115.7, -.3, out1, { s: 1.45, block: 1 }], [112.4, 0, out1, { s: 1.5, block: 1 }], [118.2, -2.6, out1, { s: 1.55, t: 2.6 }], [114.7, -1.8, out1, { s: 1.4, t: .7 }],
    // the gate, once she has put it out
    [152.9, -1.45, S => S.dark, { s: 1.5, t: 2 }], [150.6, .1, S => S.dark, { s: 1.45, t: .5, block: 1 }], [158.3, 2.5, S => S.dark, { s: 1.45, t: 3 }], [162.4, -1.5, S => S.dark, { s: 1.55, t: 1 }], [162.0, 2.2, S => S.dark, { s: 1.4, t: 2.7 }], [168.9, -1.35, S => S.dark, { s: 1.45, t: 1.6 }], [170.2, 1.9, S => S.dark, { s: 1.5, t: .3 }], [163.6, -5.4, S => S.dark, { s: 1.6, t: 2 }], [158.6, -4.6, S => S.dark, { s: 1.5, t: 3.3 }],
    // and in the end they have all turned away, towards where she is going
    ...[202, 204.7, 207.3, 210.1, 212.7, 215.6].flatMap((x, i) => [[x, -1.9 - (i % 3) * .5, S => S.dark, { s: 1.4 + (i * .37 % .2), t: i * .7, yaw: Math.PI / 2 - .12, bend: 5 }], [x + 1.2, -5.2 - (i * 1.7 % 2), S => S.dark, { s: 1.5, t: i * 1.1, yaw: Math.PI / 2, bend: 5 }]]),
  ]);

  // --- the gate. One line feeds the lamps on it and the magnet that holds it down; its counterweight wants it up
  const G = D.gate(L, 160, line(160), S), box = D.box(L, 155.4, S); S.G = G;
  const sw = L.use(155.4, line(155.4) + 1.05, g => { S.dark = 1; S.t = 0; g.snd('breaker', { v: 1, x: ox + 155.4 }); g.snd('lever', { v: .8 }); }, { hand: [155.4, line(155.4) + 1.2, -.60], r: .62 });
  const bend = bender(L, S, 166.7, -.92), hold = D.last(L, S, 172.6);
  let went = 0, tug = 0; L.ent({
    reset() { went = 0; S.twig = 0; S.t = S.dark ? 99 : 0; S.gen = S.dark ? 0 : 1; }, update(h, g, I) {
      const x = P.x - ox; sw.off = !!S.dark || !!T.c; if (S.dark) { S.t += h; S.gen = Math.exp(-Math.max(0, S.t - .25) * .75) * (S.t < 6 ? 1 : 0); } S.eye = damp(S.eye, S.dark ? 1 : 0, S.t > 1.2 ? .55 : .1, h);
      // it will not be shaken open
      if (!S.dark && P.wall > 0 && Math.abs(x - 159.7) < .5 && I.x > .5) { tug += h; if (tug > .3 && tug < .3 + h * 1.5) { g.snd('gate', { v: .35, x: ox + 160 }); G.rattle = 1; } if (tug > 2) tug = 0; } else tug = 0;
      // through the dark she goes step by step
      const q = x > 149 && x < 172.4 && S.dark ? (x < 159 ? 1.7 : 1.15) : x > 172.4 && x < 197 ? 2.1 : x > 199 && x < 218 ? 1.9 : 0; if (q) { P.maxWalk = q; I.sprint = 0; went = 1; } else if (went) { P.maxWalk = 0; went = 0; }
      if (S.dark && !S.twig && S.t > 3.1 && S.t < 9 && x > 150) { S.twig = 1; g.snd('twig', { x: P.x - 4.5, y: P.y + .2, z: -1, v: .55 }); } // the only sound there is, and she did not make it
      if (S.dark && x > 157 && x < 172) { S.br = (S.br ?? 1) - h; if (S.br < 0) { S.br = 2.6; g.snd('breath', { v: .8 }); } }
    }
  });
  // it is cold enough to see her breathe; and, once, to see that the other one does
  const puff = (r, s, a) => L.fxe('steam', [20, 1, 0], { rate: r, v: [.2, .06, .04], life: 1.3, s, gs: .22, a, c: [.10, .115, .125], off: 1 }), own = puff(16, .022, .11), its = puff(20, .035, .13); let pt = 1.5;
  L.ent({ update(h) { const x = P.x - ox, f = P.face; pt -= h * (S.dark && x < 172 ? 1.25 : 1); if (pt < -.55) pt = 2.3; own.off = pt > 0 || x < 10 || x > 221; if (!own.off) { own.p[0] = P.x + f * .16; own.p[1] = P.y + 1.17; own.p[2] = .06; own.v[0] = f * .28 + P.vx * .5; } const t = bend.look || 0; its.off = !S.dark || !((t > .35 && t < 1.0) || (t > 2.0 && t < 2.6)); if (!its.off) { its.p[0] = ox + 165.42; its.p[1] = oy + line(165.4) + 1.22; its.p[2] = -.72; its.v = [-.30, -.03, .22]; } } });
  L.zone('mood', 160.5, 172.4, { n: 'Walk_Slow', k: .9 }); L.zone('mood', 199, 218, { n: 'Walk_Feel', k: .4 });

  // --- the camp's own machine stumbles: all the lamps dip for a second
  L.trig(53.5, 58, () => { S.dip = 1.7; g.snd('spark', { v: .3, x: ox + 57 }); }); L.ent({ update(h) { if (S.dip > 0) { S.dip -= h; if (S.dip < 1.1) S.dips = 1; } } });

  L.zone('space', 8, 230, { n: 'forest' }); L.zone('space', 173, 197, { n: 'room' });
  for (const [x0, x1, p] of [[31, 36, [35, 1.6, -2]], [42.5, 47, [45, 2, -1.6]], [49.5, 54, [52, 1.6, -2.2]], [83, 87.5, [88, 1.5, -.8]], [176, 192, null]]) if (p) L.look(x0, x1, p);
  L.look(163.6, 166.6, () => [ox + 165.5, oy + line(165.5) + 1.3, -.75], { if: () => S.dark });
  ground(L); woods(L); light(L, S, lamps); D.dress(L, S, lamps);
}
