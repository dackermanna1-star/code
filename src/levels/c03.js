// The Block. Seven storeys cut open like a doll's house. She goes up through other people's evenings, one floor at a time,
// to the one window that was lit, and leaves by it. Here: what can be touched and what moves. What is seen: c03_dress.js
import { Level, V, pl } from '../game.js';
import { enter, leave } from '../necks.js';
import { quat, clamp, damp, lerp, sat, smooth, noise1 } from '../math.js';
import * as D from './c03_dress.js';
const P = D.P, FH = 3;
export function block(g, ox, oy) {
  const L = new Level(g, 'The Block', ox, oy, 103), H = g.player, S = g.flags.c03 = { floor: 0, plank: 0, gust: 0, dark: 0 }, base = g.checks.length, cp = () => g.cp - base, X = () => H.x - ox, Y = () => H.y - oy, on = e => H.gr && H.gr.b === e.b && !H.dead, snd = (n, x, y, v = 1, o = {}) => g.snd(n, { x: ox + x, y: oy + y, v, ...o });
  L.check(1.2, .02); enter(L);
  // ---------------------------------------------------------------- the house: floors with holes in them, walls with doors in them
  L.solid(8, 35, -4, 0, { surf: 'conc' }); L.solid(39.4, 49, -4, 0, { surf: 'conc' }); L.solid(35, 39.4, -3.4, -3, { surf: 'mud', climb: false }); L.solid(7.8, 8, 2.7, 22, { climb: false }); L.solid(35, 39.4, 20.7, 21, { climb: false });
  for (const [f, a, b, surf] of P.floors) L.solid(a, b, f * FH - .3, f * FH, { surf }); for (const [x, f, h] of P.walls) L.solid(x - .1, x + .1, f * FH + h, f * FH + 2.7, { climb: false });
  // an open and shut piece of the world
  const flap = (shape, o) => { const f = L.fix(shape, o); let s = 1; return v => { if (v !== s) { s = v; f.setFilterData({ groupIndex: 0, categoryBits: v ? 1 : 0, maskBits: v ? 6 : 0 }); } }; }, box = (x0, x1, y0, y1, o) => flap(new pl.Box((x1 - x0) / 2, (y1 - y0) / 2, V(ox + (x0 + x1) / 2, oy + (y0 + y1) / 2), 0), o), flight = (a, b) => flap(new pl.Edge(V(ox + a[0], oy + a[1]), V(ox + b[0], oy + b[1])), { surf: 'conc' });
  D.house(L);
  // the stairs lie at the foot of the stairs. One goes up them once more, a metre, and there stands the whole house
  L.line([[P.heap[0], 0], [P.heap[2], P.heap[1]], [P.heap[3], P.heap[1] - .06], [P.heap[3] + .16, 0]], { surf: 'conc' }); L.look(11.5, 15.6, [23, 9, -2]);
  // ---------------------------------------------------------------- a table laid for three. The wardrobe goes under the hole
  S.ward = L.body(P.ward, 0, 1.1, 1.7, { mass: 62, grab: 1, sp: 1.25, mesh: D.wardrobe, surf: 'wood', hit: 'woodhit', drag: 'scrape', fixR: 1 });
  // ---------------------------------------------------------------- upstairs a child's room, then a floor that has been wet for years
  L.check(23.1, 3.02, { ry: 1 }); const wet = box(P.weak[0], P.weak[1], 2.7, 3, { surf: 'wood' }), bits = D.bits(L);
  L.ent({ reset() { S.floor = cp() >= 2 ? 9 : 0; S.crk = 0; bits(S.floor ? 99 : 0); wet(S.floor ? 0 : 1); }, update(h) {
    const x = X(), y = Y(); if (S.floor) { S.floor += h; if (S.floor < 4) bits(S.floor); if (S.floor > .02 && S.floor < 1.2 && !S.crk2 && H.st === 'ground' && y < .5) { S.crk2 = 1; H.land = Math.max(H.land, .85); g.splash(H.x, oy + P.pool, 7); } return; }
    if (y < 2.6 || y > 4 || x < P.weak[0] || x > P.weak[1]) return; if (!S.crk) { S.crk = .001; snd('creak', 30, 3, .7); } S.crk += h; if (S.crk > .30 && !S.crk1) { S.crk1 = 1; snd('crack', x, 3, .8); g.shake = Math.max(g.shake, .2); } bits(0, sat(S.crk / .5));
    if (S.crk > .52 && x > P.weak[0] + .5 || x > P.weak[0] + 1.7) { S.floor = .001; S.crk1 = S.crk2 = 0; wet(0); H.noCtl = .75; H.mv = Math.min(H.mv, 1.6); H.vx = H.mv; H.body.setLinearVelocity(V(H.mv, 0)); snd('collapse', 31, 2, .8); snd('crack', x, 3, 1); g.shake = .55; }
  } });
  L.check(P.weak[0] + .6, .02, { ry: 1 }); if (P.pool) L.water(26.1, 34.8, P.pool, -.2, { z0: -3.6, z1: 2.15, amp: .25, col: [.010, .014, .012], dens: 1.4 });
  // ---------------------------------------------------------------- the shaft: a door laid over the pit, a car that hangs, and the weight that holds it
  const board = box(35, 39.4, -.1, 0, { surf: 'wood' }), halves = D.board(L); L.solid(34.8, 35, -3, -.1, { climb: false }); L.water(35, 39.4, P.pit, -3.2, { z0: -2, z1: 2.1, amp: .15 });
  L.ladder(44.55, 0, 3, -1, { top: [44.2, 3, 'tile'], art: 0 });
  L.check(43.75, 3.02, { ry: 1, face: -1 }); S.ice = L.body(P.ice, 3, 1.25, .88, { mass: 78, grab: 1, sp: 1.35, mesh: D.freezer, surf: 'metal', hit: 'platehit', drag: 'scrape', fixR: 1, z: 0, fr: .45 });
  const one = seesaw(L, { w: [35.15, 36.6], y: 3, h: 1.2, c: [36.8, 39.25], cy: 3, ch: .2, mw: D.weight, mc: D.car1, lip: 1 }), two = seesaw(L, { w: [35.15, 36.6], y: 15, h: 1.2, c: [36.8, 38.5], cy: 12, ch: 2.5, mw: D.weight, mc: D.car2 }); S.one = one; S.two = two;
  const loaded = () => { const p = S.ice.b.getPosition(); return p.x - ox > 36.85 && p.x - ox < 38.9 && Math.abs(p.y - oy - (3.44 - one.s)) < .5; };
  const grip = L.use(35.9, 4.1, null, { hold() { S.pull = .12; }, r: .8, handAt: () => [ox + 35.78, oy + 4.08 + one.s, -.50] }), arm = D.grip(L); S.pull = 0; const hum = L.sound('lift', 37, 3, -1, { v: 0, r: 22 }), rope = L.sound('chainrun', 36, 12, -1, { v: 0, r: 20 });
  L.ent({ reset() { const up = cp() >= 4; S.run = up ? 1 : 0; S.pull = 0; one.set(up ? P.lift : 0); two.set(0); S.plank = up ? 9 : 0; halves(up ? 9 : 0); board(up ? 0 : 1); S.wetc = up ? 1 : 0; if (up) { S.ice.b.setPosition(V(ox + 37.6, oy + 3.45 - P.lift)); S.ice.b.setLinearVelocity(V(0, 0)); } }, update(h) {
    // the first: whatever stands in the car pulls the weight up, once the catch is held off
    S.pull = Math.max(0, S.pull - h); const L1 = loaded(); if (S.pull > 0 && L1 && !S.run) { S.run = 1; snd('latch', 36, 4, 1); snd('groan', 37, 6, .6); } S.lost = S.run && one.s < 5.3 && g.player.st === 'ground' && !on(one.a) ? (S.lost || 0) + h : 0; if (S.lost > .35) { S.run = 0; S.lost = 0; snd('latch', 36, 4, 1); } /* it does not go anywhere without her */ one.sp = S.run ? 1.42 : one.s > .6 ? 1.6 : .5; one.acc = S.run ? .75 : 1.2; one.to = S.run ? P.lift : S.pull > 0 ? -.35 : (L1 ? .06 : 0) + (on(one.a) ? -.07 : on(one.b) ? .05 : 0); grip.y = oy + 4.1 + one.s; grip.off = one.s > P.lift - .3; arm(one.s, S.pull > 0 || (S.run && one.s < P.lift - .2) ? 1 : 0, h);
    if (S.run && !S.plank && one.s > 2.72) { S.plank = .001; board(0); snd('crack', 37.5, 0, 1); snd('woodhit', 37.5, 0, 1); g.shake = Math.max(g.shake, .4); } if (S.plank && S.plank < 5) { S.plank += h; halves(S.plank); } if (S.run && !S.wetc && one.s > 2.8 - P.pit) { S.wetc = 1; g.splash(ox + 38, oy + P.pit, 9); g.splash(ox + 37.2, oy + P.pit, 8); snd('plunge', 38, P.pit, .8); }
    if (Y() < P.pit + .3 && X() > 34.9 && X() < 39.5) H.kill('drown');
    // the second: the car is the heavier by a little, until she adds herself to the other side
    two.sp = 1.55; two.acc = 1.5; S.w2 = on(two.a) ? (S.w2 || 0) + h : 0; const w = S.w2 > .12 || (two.to < -.5 && H.st === 'air' && Math.abs(X() - 35.9) < .75 && Y() > 11.5); if (w && !(two.to < -.5)) { snd('groan', 36, 15, .5); snd('chainrun', 36, 16, .5); } two.to = w ? -3 : 0;
    const v = Math.abs(one.v) + Math.abs(two.v); hum.v = damp(hum.v, sat(v / 1.4) * .8, 5, h); hum.y = oy + Y(); rope.v = damp(rope.v, sat(v / 1.4) * .5, 4, h); for (const e of [one, two]) { if (e.hit) { e.hit = 0; snd('metalhit', 37, e === one ? 9 : Y() + 1, .7); snd('boom', 37, 2, .35); g.shake = Math.max(g.shake, .25); } }
  } });
  // ---------------------------------------------------------------- left through two flats, and the only stairs that still are stairs. One flight at a time counts, the other passes behind her
  L.check(34.2, 9.02, { ry: 1, face: -1 }); flight([P.st[1], 9], [P.st[0], 12]); const back = flight([P.st[0], 12], [P.st[1], 15]); const slope = x => 12 + 3 * sat((x - P.st[0]) / (P.st[1] - P.st[0]));
  L.ent({ update() { const x = X(), y = Y(); if (x > 7 && x < 17 && y > 8 && y < 18) back(y > slope(x) - .2 ? 1 : 0); }, reset() { back(cp() >= 5 ? 1 : 0); } });
  L.check(15.7, 15.02, { ry: 1 });
  // ---------------------------------------------------------------- somebody put everything he had against the door, from the inside, and went up through the ceiling
  L.check(39.7, 12.02, { ry: 1 }); for (const [a, b, h] of P.pile) L.solid(a, b, 12, 12 + h, { surf: 'wood' });
  L.ladder(40.55, 15, 18, 1, { top: [40.6, 18, 'wood'], art: 0 });
  // ---------------------------------------------------------------- the lit flat. Ten seconds of nothing, and then somebody at the door
  L.check(42.6, 18.02, { ry: 1 }); const door = box(41.5, 41.7, 18, 20.1, { climb: false }), pane = box(48.8, 49, 18.85, 20.5, { climb: false }), leaf = D.door(L), sash = D.sash(L); L.solid(48.8, 49.12, 17.7, 18.85, { surf: 'wood' });
  S.home = { t: 0, n: 0, k: 0, win: 0, shut: 0, hit: 0, off: 0 }; L.zone('mood', 41.5, 48.8, { n: 'Walk_Slow', k: .8, y0: 17.9, y1: 21 });
  L.use(48.2, 18, () => { if (S.home.win) return; S.home.win = .001; snd('latch', 48.8, 19.4, .9); snd('creak', 48.8, 19.4, .8); }, { hand: [48.72, 19.25, -.12], dur: 1.0, r: .8, once: 1 });
  L.ent({ reset() { const c = cp(), s = S.home; s.in = c >= 7 ? 1 : 0; s.t = 0; s.n = 0; s.k = 0; s.win = c >= 8 ? 9 : 0; s.shut = c >= 7 ? 1 : 0; s.off = c >= 9 ? 9 : 0; s.slam = c >= 8 ? 1 : 0; s.hit = 0; door(s.shut); pane(c >= 8 || !s.win ? 1 : 0); leaf(s.shut, 0); sash(c >= 8 ? 0 : 0); }, update(h) {
    const s = S.home, x = X(), y = Y(), up = y > 17.5 && y < 21; if (up && x > 40.6 && x < 49) { if (x > 42.3) s.in = 1; if (H.maxWalk === 0 || H.maxWalk === 1.9) H.maxWalk = x > 41 && !s.win ? 1.9 : 0; }
    if (s.in) { if (!s.shut && x > 42.4) { s.shut = .001; } if (s.shut && s.shut < 1) { s.shut = Math.min(1, s.shut + h * .55); if (s.shut === 1) { door(1); snd('door', 41.6, 19, .5); snd('latch', 41.6, 19, .5); } } if (up && x < 49) s.t += h; }
    s.hit = Math.max(0, s.hit - h * 5); leaf(s.shut, s.hit);
    // three, and a wait. Three, and a shorter wait. Then without a wait
    if (s.t > P.hush && s.off < .1) { s.n -= h; if (s.n <= 0) { s.k++; const k = s.k; s.n = k < 7 ? (k % 3 ? .52 : k < 4 ? 2.1 : 1.3) : lerp(.50, .36, sat((k - 7) / 30)); s.hit = 1; const w = k < 7 ? .55 : .75; snd('knock', 41.65, 19.3, w * (.92 + .08 * Math.sin(k * 7)), { r: 60 }); if (k > 12) g.shake = Math.max(g.shake, .10); } }
    if (s.win && s.win < 3) { const a = s.win; s.win += h; sash(smooth(.15, 1.1, s.win)); if (a < .5 && s.win >= .5) { pane(0); snd('gust', 48.8, 19.5, .9); snd('curtain', 47, 19.5, .8); } }
    if (!s.slam && x > 51.4 && s.win > .5) { s.slam = .001; pane(1); } if (s.slam && s.slam < 1) { s.slam = Math.min(1, s.slam + h * 3.2); sash(1 - s.slam * s.slam); if (s.slam === 1) { snd('slam', 48.9, 19.4, .8); snd('glass', 48.9, 19.4, .35); } }
    if (s.slam && x > P.out && x < 131 && s.off < 9) { if (!s.off) s.off = .001; s.off += h; }
  } });
  // ---------------------------------------------------------------- the crane. It fell across, and it has not finished falling
  crane(L, g, S, { X, Y, cp, snd, on });
  // ---------------------------------------------------------------- the other roof, the plant room, and down
  L.solid(131.4, 160, 8, 13, { surf: 'conc' }); L.solid(150, 150.2, 15.2, 18, { climb: false }); L.line([[160, 13], [168, 9], [182, 9]], { surf: 'metal' }); L.solid(150, 182, 16.2, 17, { climb: false }); L.solid(181.8, 182, 11.6, 16.2, { climb: false }); L.solid(141.2, 142.6, 13, 13.62, { surf: 'metal' });
  D.dress(L, S); leave(L); return L;
}
// two things on one rope: what the one loses the other gains. s: how far the weight has gone up
function seesaw(L, q) {
  const W = ([a, b], y, h, mesh) => L.body((a + b) / 2, y - h, b - a, h, { type: 'kinematic', mesh, surf: 'metal', hit: null, float: 0, climb: q.lip ? undefined : undefined }), a = W(q.w, q.y, q.h, q.mw), b = L.body((q.c[0] + q.c[1]) / 2, q.cy - .2, q.c[1] - q.c[0], q.ch, { type: 'kinematic', mesh: q.mc, surf: 'metal', hit: null, float: 0 }), pa = a.b.getPosition(), pb = b.b.getPosition(), A = [pa.x, pa.y], B = [pb.x, pb.y], e = { a, b, s: 0, v: 0, to: 0, sp: 1, acc: 1, hit: 0 };
  if (q.lip) b.b.createFixture({ shape: new pl.Box(.04, .05, V(-(q.c[1] - q.c[0]) / 2 + .04, q.ch / 2 + .05), 0), friction: .6, filterCategoryBits: 2, filterMaskBits: 7, userData: { surf: 'metal', climb: false } });
  e.set = s => { e.s = s; e.v = 0; e.to = s; e.hit = 0; a.b.setPosition(V(A[0], A[1] + s)); b.b.setPosition(V(B[0], B[1] - s)); a.b.setLinearVelocity(V(0, 0)); b.b.setLinearVelocity(V(0, 0)); }; const drive = (o, [x, y], h) => { const p = o.b.getPosition(); o.b.setLinearVelocity(V((x - p.x) / h, (y - p.y) / h)); };
  L.ent({ update(h) { const d = e.to - e.s, far = Math.abs(d) > .5, want = Math.sign(d) * Math.min(e.sp, Math.sqrt(2 * e.acc * Math.abs(d)) + .004); e.v += clamp(want - e.v, -e.acc * 2.5 * h, e.acc * h); if (Math.abs(d) < .004 && Math.abs(e.v) < .05) e.v = 0; const s = e.s + e.v * h; if (e.big && Math.abs(e.to - s) < .02) { e.big = 0; e.hit = 1; } if (far) e.big = 1; e.s = s; drive(a, [A[0], A[1] + s], h); drive(b, [B[0], B[1] - s], h); } }); return e;
}
// a length of the crane: a bar she can walk on, that hangs, sways, drops and in the end goes. at: [how far up, how far turned] about pv
function span(L, a, b, mesh, o = {}) {
  const g = L.g, dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), A = Math.atan2(dy, dx), T = .16, cx = (a[0] + b[0]) / 2 + Math.sin(A) * T / 2, cy = (a[1] + b[1]) / 2 - Math.cos(A) * T / 2, e = L.body(cx, cy - T / 2, len, T, { type: 'kinematic', a: A, mesh, surf: o.surf || 'metal', hit: null, float: 0 }), c = [cx + L.ox, cy + L.oy], pv = [(o.pv || a)[0] + L.ox, (o.pv || a)[1] + L.oy];
  for (const [lx, ly, hw, hh, cl] of o.extra || []) e.b.createFixture({ shape: new pl.Box(hw, hh, V(lx, ly + T / 2), 0), friction: .6, filterCategoryBits: 2, filterMaskBits: 7, userData: { surf: 'metal', climb: cl ? undefined : false } });
  e.len = len; e.A = A; e.at = [0, 0, 0]; const pose = () => { const [ux, uy, t] = e.at, rx = c[0] - pv[0], ry = c[1] - pv[1], C = Math.cos(t), Q = Math.sin(t); return [pv[0] + rx * C - ry * Q + ux, pv[1] + rx * Q + ry * C + uy, A + t]; };
  e.snap = () => { const [x, y, t] = pose(); e.b.setPosition(V(x, y)); e.b.setAngle(t); e.b.setLinearVelocity(V(0, 0)); e.b.setAngularVelocity(0); }; e.drive = h => { const [x, y, t] = pose(), p = e.b.getPosition(); e.b.setLinearVelocity(V((x - p.x) / h, (y - p.y) / h)); e.b.setAngularVelocity((t - e.b.getAngle()) / h); }; return e;
}
function crane(L, g, S, { X, Y, cp, snd }) {
  const H = g.player, C = P.crane, ox = L.ox, oy = L.oy, c = S.crane = { drop: 0, dv: 0, t: 0, ph: 0 };
  L.check(51.4, 17.85, { ry: 1.6 }); const j1 = span(L, ...C.j1, D.jib(C.j1, 0), { pv: C.j1[0] }), j2 = span(L, ...C.j2, D.jib(C.j2, 1), { pv: C.j2[1] }); L.solid(C.deck[0], C.deck[1], 14.2, C.deck[2], { surf: 'metal' });
  L.check(94.2, 15.5, { ry: 1.6 }); const m1 = span(L, ...C.m1, D.mast(C.m1, 0), { pv: C.m1[0], extra: [[-1.6, 1.62, .75, .45], [4.6, .33, .55, .33, 1]] }); L.check(108.8, 14.7, { ry: 1.6 }); const m2 = span(L, ...C.m2, D.mast(C.m2, 1), { pv: C.m2[1] }), all = [j1, j2, m1, m2]; S.spans = all;
  const say = L.sound('creak', 70, 17, 0, { v: 0, r: 40 });
  const pose = () => { const t = g.t, d = c.drop, w = (a, b, p) => a * Math.sin(t * b + p), s = 1 + S.gust * 1.6; j1.at = [0, .5 * (w(.030, .8, 0) + w(.012, 2.1, 1)) * s, (w(.0022, .8, 0) + w(.0010, 1.9, 2)) * s - .030 * d]; j2.at = [0, w(.020, .8, 2) * s - .34 * d, (w(.0018, .9, 1)) * s + .012 * d]; m1.at = [0, 0, w(.0016, .7, 3) * s - .004 * d];
    const T = c.t, q = c.ph >= 1 ? sat(T / .25) * .012 : 0, a = c.ph ? .5 * .050 * Math.pow(Math.max(0, T - 1.05), 2) : 0; m2.at = [0, 0, w(.0014, .75, 5) * s + q + Math.min(a, 1.25)]; if (c.go) { const u = c.go, f = 2.4 * Math.pow(u, 2.3); m2.at = [-1.9 * u, -f, m2.at[2] + .15 * u]; const v = Math.max(0, u - .55); m1.at = [0, -v * v * 4.6, m1.at[2] - .10 * v * v]; } };
  L.ent({ reset() { const i = cp(); c.drop = i >= 9 ? 1 : 0; c.dv = 0; c.did = i >= 9 ? 1 : 0; c.t = 0; c.ph = 0; c.go = i >= 11 ? 40 : 0; c.end = i >= 11 ? 3 : 0; S.gust = 0; S.gs = {}; pose(); all.forEach(e => e.snap()); }, update(h) {
    const x = X(), y = Y(), out = x > 49.2 && x < 131;
    // the wind says that it is coming: it is heard, the lamps swing, then it is there. Never where she has to jump
    let G = 0; for (const [a, i] of C.gusts.map((q, i) => [q, i])) { if (out && x > a && x < a + 6 && !S.gs[i]) { S.gs[i] = .001; snd('gust', x + 6, y + 2, 1, { r: 40 }); } if (S.gs[i]) { const t = S.gs[i] += h; G = Math.max(G, smooth(.7, 1.4, t) * (1 - smooth(2.9, 3.9, t))); } } S.gust = G; if (out && !c.ph) H.maxWalk = G > .02 ? lerp(3.95, 1.35, G) : 0; if (g.hero && out && (H.st === 'ground')) g.hero.lLean.v += H.face * h * (420 + 2300 * G);
    if (out && y < 7) H.kill('fall');
    // it shifts under her, once
    if (!c.did && x > C.shift && x < C.shift + 8) { c.did = 1; c.dv = 0; snd('groan', 80, 16, 1, { r: 60 }); snd('crash', 88, 15, .7, { r: 60 }); g.shake = .8; H.land = .9; g.cine = { t: 0, fn: t => t < .75 ? { x: 0, y: 0 } : false }; } if (c.did) { c.dv += ((1 - c.drop) * 60 - c.dv * 7) * h; c.drop += c.dv * h; }
    // the last length lets go behind her. She runs by herself
    if (!c.ph && x > C.slide && x < 131 && !H.dead) { c.ph = 1; c.t = 0; snd('crack', 112, 14.5, 1, { r: 60 }); snd('groan', 112, 14.5, 1, { r: 60 }); g.shake = .6; } if (c.ph === 1) { const a = c.t; c.t += h; if (x > 100 && x < 131) { g.hunt(ox + 105); g.shake = Math.max(g.shake, .12 + .3 * sat(c.t / 5)); } if (a < 1.05 && c.t >= 1.05) { snd('crash', 113, 14, .9, { r: 60 }); snd('groan', 120, 14, 1, { r: 60 }); } if (a < 2.6 && c.t >= 2.6) snd('groan', 124, 14, 1, { r: 60 }); if (!c.go && (c.t > 5.7 || x > 131.35 && H.st === 'ground')) { c.go = .001; snd('groan', 128, 13, 1, { r: 70 }); snd('crash', 130, 13, .8, { r: 70 }); } }
    if (c.go && c.go < 30) { const a = c.go; c.go += h; if (a < 2.85 && c.go >= 2.85) { snd('crash', 118, -10, .9, { r: 90 }); snd('collapse', 112, -12, 1, { r: 90 }); g.shake = Math.max(g.shake, .5); c.end = 1; } if (a < 3.7 && c.go >= 3.7) snd('carAlarm', 116.6, -14, .7, { r: 90 }); if (a < 9 && c.go >= 9) snd('bark', 96, -12, .35, { r: 80 }); if (a < 4.6 && c.go >= 4.6) c.end = 2; }
    say.v = damp(say.v, out ? .25 + .6 * G + (c.ph ? .6 : 0) : 0, 2, h); say.x = H.x; say.y = H.y; pose(); if (!(c.go > 12)) all.forEach(e => e.drive(h)); else if (!c.rest) { c.rest = 1; all.forEach(e => { e.b.setLinearVelocity(V(0, 0)); e.b.setAngularVelocity(0); }); }
  } });
  L.check(133.2, 13.02, { ry: 2 });
}
