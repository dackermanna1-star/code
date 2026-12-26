// The Hollow. Moon, mist to the knee, an old wood. The tall ones walk here, dozens, the same way as she does.
// Something else is in the grass. It is never seen. It does not come near them; so she must walk beside them, stop when they stop, and cross from one to the next.
import { Level } from '../game.js';
import { enter, leave } from '../necks.js';
import { v3, clamp, lerp, sat, smooth, damp } from '../math.js';
import { PATH, PATH2, BED, H, line } from './c13_land.js';
import { one, walker, lane, low } from './c13_tall.js';
import { deer } from './c11_life.js';
import { dress } from './c13_dress.js';

export function hollow(g, ox, oy) {
  const L = new Level(g, 'The Hollow', ox, oy, 113), P = g.player, X = () => P.x - ox, X0 = () => g.checks[g.cp].x - ox; enter(L); leave(L);
  // all of them first: whoever is made after a checkpoint starts afresh from it
  L.check(1.2, .02); for (const x of [31.6, 73.4, 93.7, 111.2, 119.6, 148.8, 179.5]) L.check(x, line(x) + .02);
  // --- the ground
  const surf = x => x < 29 ? 'leaves' : (x > 30 && x < 34.4) || (x > 70.4 && x < 75.6) || (x > 92.2 && x < 95.2) || (x > 109.8 && x < 121.4) || (x > 147.4 && x < 150.4) ? 'rock' : x < 178 ? 'grass' : 'leaves';
  for (const Q of [PATH, PATH2]) for (let i = 1; i < Q.length; i++) L.line([Q[i - 1], Q[i]], { surf: surf((Q[i][0] + Q[i - 1][0]) / 2), climb: false });
  // the cut: too wide to jump, and she can climb out of it again on the side she came from
  L.line([[113, .55], [113, -1.45], [114.1, -1.45], [114.1, BED], [117.6, BED], [117.6, .55]], { surf: 'rock' });

  // --- the ones she walks with
  const A = walker(L, 9, -3.4, [[24, 0, -2.2], [44, 3.2, -1.15], [58, 3.6, -1.15], [73.2, 1e9, -1.6]], { s: 1.55, v: 1.55, go: x => x > 21 && x < 73, late: 1 });
  const C1 = lane(L, [71.5, 13], [101, -31], 5, 7.6, { s: 1.5, v: 1.5, t0: 9 }), C2 = lane(L, [90.2, 13], [119.6, -31], 4, 11, { s: 1.6, v: 1.5, t0: 3 }), C3 = lane(L, [97.2, 13], [126.6, -31], 4, 11, { s: 1.45, v: 1.5, t0: 0 });
  const B = walker(L, 116.6, -5.4, [[121.2, 0, -2], [139.6, 4.4, -1.25], [149, 1e9, -1.9]], { s: 1.75, v: 1.6, go: x => x > 118.6 && x < 148, late: 1 });
  // the last of them are in a hurry. Nobody can say from what
  const last = [[139, -1.3, 176.8, 2.0], [136.4, -2.9, 179.6, 1.7], [133.6, -1.1, 172.6, 1.85], [129, -4.6, 183.6, 1.9], [130.6, -2.2, 168.8, 1.6]].map(([x, z, to, s], i) => { const w = walker(L, x, z, [[to, 1e9, i === 0 ? -1.35 : i === 2 ? -1.2 : z]], { s, v: 3.45 - i * .06, go: x => x > 149.6 && x < 205, late: 1 }); w.n.fast = 1; return w; });
  // behind everything, dozens more
  const far = Array.from({ length: 12 }, (_, i) => { const lanes = [-9.4, -13.4, -18.6, -25], z = lanes[i % 4], n = one(L, 0, z, { s: 1.45 + (i * .37 % .6), t: i * 1.7 }); n.q = i; n.w = [1.25, 1.4, 1.5, 1.6][i % 4]; return n; }); let stop = 0;
  L.ent({ reset() { stop = X0() > 176 ? 1 : 0; for (const n of far) { n.px = undefined; } }, update(h) {
    const x = X(); if (x < 24 || x > 212) { for (const n of far) n.hide = true; return; } stop = x > 176 ? 1 : 0; const W = 62; for (const n of far) { n.hide = false; if (n.px === undefined) n.px = x - 31 + (n.q * 5.17 + (n.q % 4) * 3.3) % W; n.vv = damp(n.vv ?? n.w, stop ? 0 : n.w * (x > 150 ? 2 : 1), 1.4, h); n.px += n.vv * h; const wide = 31 + Math.abs(n.z) * .35; if (n.px - x > wide) n.px -= wide * 2; else if (n.px - x < -wide) n.px += wide * 2; n.x = n.px + ox; n.y = oy + H(n.px, n.z); n.v = n.vv; n.clip = n.vv < .1 ? 'Idle' : 'Walk_Slow'; n.rate = n.natural && n.vv >= .1 ? n.vv / n.natural('Walk_Slow') : .3; n.head = [n.vv < .1 ? 10 : 3, 0]; }
  } });

  // --- what is in the grass
  const path = [A.n, ...C1.n, ...C2.n, ...C3.n, B.n, ...last.map(w => w.n)], T = low(L, { x0: 27, x1: 181, zones: [[34.4, 70.2], [75.8, 92], [95.4, 109.6]], tall: () => path, hold: () => !S.doe });
  const T3 = low(L, { x0: 121.4, x1: 184, n: 3, zones: [[121.6, 147.3], [150.5, 177.4]], tall: () => path }); T3.off = 1;
  // it takes a hind, so that she knows
  const S = g.flags.hollow = { doe: 0, t: 0, give: 0, T, T3 }, doe = deer(L, 42.4, -2.7, { H, yaw: 2.7, near: 0, far: 0, stay: 1e9, look: .8, s: 1.05 });
  L.ent({ reset() { S.doe = X0() > 33 ? 2 : 0; S.got = 0; S.t = 0; doe.gone = S.doe ? 1 : 0; doe.sink = 0; }, update(h) {
    const x = X(); if (!S.doe && x > 29 && x < 60) { S.doe = 1; S.t = 0; T.send(T.all[0], 35.4, 2.9, .1); S.way = [[38.6, 2.7], [42.4, 1.7], [43.6, -.4], [42.5, -2.6]]; T.goal = S.way.shift(); T.gv = 1.7; } /* it lay in the short grass before her rock all the time */ if (S.doe !== 1) return; S.t += h; const m = T.all[0], d = Math.hypot(m.x - 42.4, m.z + 2.7); if (S.way.length && Math.hypot(m.x - T.goal[0], m.z - T.goal[1]) < 1.5) { T.goal = S.way.shift(); T.gv = S.way.length > 1 ? 3 : 7.2; }
    if (d < 5.4 && doe.st === 'graze') { doe.st = 'look'; doe.t = 0; g.snd('twig', { x: ox + 50, y: P.y, v: .5 }); } if (!S.got && d < 1.1) { S.got = 1; S.t = 0; g.snd('thud', { x: 42.4 + ox, y: P.y, z: -2.7, v: 1.1 }); g.snd('leaves', { x: 42.4 + ox, y: P.y, z: -2.7, v: 1.3 }); g.fxBurst && g.fxBurst('dust', 42.4 + ox, oy + .5, .8, -2.7); T.gv = .4; }
    if (S.got) { doe.sink = 1.5 * smooth(0, .22, S.t); if (S.t > .25) doe.gone = 1; if (S.t > 1.7) { S.doe = 2; S.got = 0; T.goal = null; } }
  } });

  // --- one kneels, so that she can go over
  const G = kneel(L, S);
  // --- rows
  const rows = []; for (let i = 0; i < 7; i++) for (const [z, dx] of i === 6 ? [[-3.4, -.4], [-6.2, .7]] : i % 2 ? [[-1.75, 0], [-4.6, .9], [-8.6, -.6]] : [[-2.3, 0], [-6.2, .7], [2.9, 1.3]]) { const x = 184.6 + i * 3.35 + dx; rows.push(one(L, x, z, { s: 1.5 + ((i * 3 + (z < -3 ? 1 : 0)) % 5) * .13, t: i * 2.3 + z, yaw: Math.PI / 2 - (z > 0 ? -.12 : .10) })); }
  const kid = one(L, 206.6, -1.05, { s: .66, t: 4, bend: 0 });
  L.ent({ reset() { for (const n of [...rows, kid]) { n.B = 0; n.hide = X0() < 118; n.gy = 0; } }, update(h) { const x = X(); if (x < 118 || x > 262) { if (!rows[0].hide) for (const n of [...rows, kid]) n.hide = true; return; } if (rows[0].hide) for (const n of [...rows, kid]) n.hide = false; for (const n of rows) { const d = P.x - n.x; n.B = damp(n.B, d > -2.6 ? 1 : 0, .9, h); if (d > 6 && !n.bowed) { n.bowed = 1; n.B = 1; } if (d > -2.6 && !n.bowed) { n.bowed = 1; g.snd('creak', { x: n.x, y: n.y + 1.6, z: n.z, v: .16 }); } else if (d < -5) n.bowed = 0; n.head = [0, 0]; } const d = P.x - kid.x, w = smooth(6, 3, Math.abs(d)); kid.gy = damp(kid.gy || 0, w * clamp(Math.atan2(-d, 1) * -57 - 0, -80, 80) * -1, 1.2, h); kid.head = [0, d < 0 ? -72 * w : lerp(-72, 60, sat(d / 2)) * w]; } });
  for (const w of last) L.ent({ update(h) { w.n.B = damp(w.n.B, X() > 177 && P.x > w.n.x - 2.4 ? 1 : 0, .9, h); } });

  // --- how she goes, what she looks at, where she is
  L.zone('mood', 12, 29.5, { n: 'Walk_Slow', k: .3 }); L.zone('mood', 183, 211, { n: 'Walk_Slow', k: .8 }); L.zone('space', 8, 212, { n: 'forest' });
  let set = 0; L.ent({ reset() { set = 0; }, update() { const x = X(), q = x > 181 && x < 211 ? 1.75 : 0; if (q) { P.maxWalk = q; set = 1; } else if (set) { P.maxWalk = 0; set = 0; } } });
  L.look(29, 40, () => S.doe === 1 && !doe.gone ? [42.4 + ox, P.y + .9, -2.7] : null, { if: () => S.doe === 1 }); L.look(30, 178, () => { let n = null, d = 7; for (const q of path) { const e = Math.hypot(q.x - P.x, q.z); if (!q.hide && e < d) { d = e; n = q; } } return n ? [n.x, n.y + 1.65 * n.s, n.z] : null; }); L.look(181, 211, () => { const n = rows.find(n => n.x > P.x + .6); return n ? [n.x, n.y + 1.5 * n.s, n.z] : null; });
  dress(L, S, { A, B, G, kid, rows });
}

// It stands in the cut, as tall as a house. When she comes to the edge it bends down, lays its hands on the other bank, and holds still
function kneel(L, S) {
  const g = L.g, P = g.player, sc = 3.25, x0 = 113.95, n = one(L, x0, -.1, { y: BED, s: sc, bend: 0, yaw: Math.PI / 2 }), st = { n, b: 0, w: 0 }, Y = BED + L.oy;
  n.pose = m => { const e = smooth(0, 1, m.K || 0), a = m.a || 0; m.add('hips', 82 * e); m.add('thighL', -82 * e - 5 * e); m.add('thighR', -82 * e + 4 * e); m.add('shinL', 5 * e); m.add('shinR', 1 * e); m.add('spine1', 5 * e); m.add('spine2', 3 * e); m.add('neck', 10 * (1 - e) - 6 * e); m.add('head', 14 * (1 - e) - 4 * e); m.arm('L', lerp(4, 172, e), lerp(6, 8, e), 8, 1); m.arm('R', lerp(4, 168, e), lerp(6, 9, e), 10, 1); };
  // the back: from the bank to the back of its head. The last step she has to jump
  const back = L.body(115.0, -40, 3.9, .3, { type: 'kinematic', surf: 'soft', climb: false, hit: null, see: 1, poly: [[-2.02, .06], [-2.02, .28], [-1.0, .30], [.4, .28], [1.62, .20], [1.62, .02]] }), B0 = { x: L.ox + 115.0, y: L.oy + .30 };
  L.ent({ kneel: st, reset() { st.b = 0; st.done = g.checks[g.cp].x - L.ox > 118 ? 1 : 0; back.b.setPosition({ x: B0.x, y: L.oy - 40 }); n.K = 0; n.hide = false; }, update(h) {
    const x = P.x - L.ox, want = !st.done && x > 110.4 ? 1 : 0; if (x > 119.4) st.done = 1; if (x < 108) st.done = 0; if (x < 80 || x > 150) return; const v = want ? .26 : .20, b0 = st.b; st.b = clamp(st.b + clamp(want - st.b, -v * h, v * h), 0, 1); n.K = st.b; n.v = 0; n.gy = damp(n.gy || 0, 0, 1, h); n.head = [0, 0]; const down = st.b > .985; back.b.setPosition(down ? B0 : { x: B0.x, y: L.oy - 40 });
    if (st.b !== b0 && (st.c = (st.c ?? 0) - h) < 0) { st.c = .9; g.snd('creak', { x: n.x + 1, y: L.oy + 1, v: .45, r: 26 }); } if (down && b0 <= .985) { g.snd('thud', { x: L.ox + 117.4, y: L.oy + .5, v: .8 }); g.snd('beastbreath', { x: L.ox + 116, y: L.oy + .5, v: .6 }); } if (down && b0 > .985 && x > 112.6 && x < 117 && P.st === 'ground') { st.br = (st.br ?? 0) - h; if (st.br < 0) { st.br = 2.6; g.snd('breath', { x: L.ox + 116.4, y: L.oy + .4, v: .9 }); } }
  } }); return st;
}
