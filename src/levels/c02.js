// 2. The Estate. Out of the cellars into the rain, between towers nobody is allowed to live in any more.
// This file is what can be touched and what moves; c02_dress.js is what can be seen.
// The idea: a chain is a length. She is shown it (the bare half circle, the bowl just outside), uses it (a drum rolled down the bank draws the dog to the far end)
// and then finds a second half circle with a chain in it and no dog.
import { Level, pl } from '../game.js';
import { quat, lerp, sat, smooth, damp, clamp, noise1 } from '../math.js';
import { enter, leave } from '../necks.js';
import { mover } from '../parts.js';
import { hound } from '../threat.js';
import { P, dress, drumMesh, gateMesh, doorMesh, carDoorMesh, trolleyMesh, tvMesh } from './c02_dress.js';
const V = (x, y) => new pl.Vec2(x, y);

export function estate(g, ox, oy) {
  const L = new Level(g, 'The Estate', ox, oy, 102), pc = P; L.check(1.2, .02); enter(L);
  // ---------------------------------------------------------------- the ground, left to right
  const wall = (x0, x1, y0, y1, o) => L.solid(x0, x1, y0, y1, { climb: false, ...o });
  L.line([[8, 0], [pc.gap0, 0]]); wall(8, pc.hoard0, 2.7, 3.2); wall(pc.hoard0, pc.hoard1, .84, 4.4); // the bricked-up mouth of the cellars, with a hole knocked through at the bottom
  L.solid(8, pc.gap0, -4, -.02); L.solid(pc.gap1, 39, -4, -.02); L.line([[pc.gap0, -1.62], [32.1, -1.40], [pc.gap1, -1.70]], { surf: 'rock' }); // the missing span, its pieces below: a way back up
  L.line([[pc.gap1, 0], [39, 0], [44.5, pc.Y1], [pc.pipe0, pc.Y1]]);
  L.line([[pc.pipe0, pc.Y1], [pc.pipe0 + .01, pc.Y1 + .10], [pc.pipe1 - .01, pc.Y1 + .10], [pc.pipe1, pc.Y1]], { surf: 'conc' }); wall(pc.pipe0, pc.pipe1, pc.Y1 + 1.14, 3); L.zone('space', pc.pipe0, pc.pipe1, { n: 'under' });
  L.line([[pc.pipe1, pc.Y1], [85.6, pc.Y1], [88.0, pc.Y2], [96, pc.Y2], [102.5, pc.Y], [pc.trench[0], pc.Y], [pc.trench[0] + .01, pc.Y - 1.45], [pc.trench[1] - .01, pc.Y - 1.45], [pc.trench[1], pc.Y], [225.2, pc.Y], [231, 0], [232, 0]]); L.water(pc.trench[0], pc.trench[1], pc.Y - .95, pc.Y - 1.45, { z0: -3.4, z1: 3.2, amp: .3 });
  // ---------------------------------------------------------------- the yard: a van on blocks, a site hut, the end wall
  const thru = f => { f.setFilterData({ groupIndex: -7, categoryBits: 1, maskBits: 6 }); return f; }; // the drum rolls past in front of them
  thru(L.solid(106.0, 107.75, pc.Y + .45, pc.Y + 1.0, { surf: 'metal', see: 1 })); thru(L.solid(107.75, 110.5, pc.Y + .45, pc.Y + 2.0, { surf: 'metal', see: 1 })); thru(L.solid(112.2, pc.hut1, pc.Y + .45, pc.Y + 2.6, { surf: 'metal', see: 1 })); thru(L.solid(pc.hut1 - .10, pc.hut1, pc.Y + 2.6, pc.Y + 2.72, { surf: 'metal', see: 1 })); // a lip: what stands on the roof goes over the other side or not at all
  thru(L.solid(118.95, 120.15, pc.Y + .42, pc.Y + .72, { surf: 'wood', see: 1 })); L.solid(pc.wall, pc.wall + .45, -8, pc.Y + 2.66, { surf: 'brick' });
  // ---------------------------------------------------------------- the passage with the burnt car across it: through the back doors and nowhere else
  wall(pc.car - 1.55, pc.car + 1.55, pc.Y + 1.27, 3); L.line([[pc.car - .80, pc.Y], [pc.car - .79, pc.Y + .17], [pc.car + .79, pc.Y + .17], [pc.car + .80, pc.Y]], { surf: 'metal' });
  wall(pc.sq0, pc.sq1, pc.Y + 2.15, 3); L.zone('squeeze', pc.sq0 + .1, pc.sq1 - .1);
  // the road: something fallen across it, something dug out of it
  L.solid(pc.bar - .27, pc.bar + .27, pc.Y, pc.Y + .72);
  L.check(45.6, pc.Y1 + .02); L.check(64.7, pc.Y1 + .02); L.check(89, pc.Y2 + .02); L.check(123.2, pc.Y + .02); L.check(147.9, pc.Y + .02); L.check(214.9, pc.Y + .02);
  wall(211.75, 212.25, pc.Y + 2.5, 6); wall(222.35, 222.65, pc.Y + 2.2, 6); wall(222.6, 232, 2.7, 6);
  const S = g.flags.c02 = {}; playground(L, S); men(L, S); yard(L, S); passage(L, S); chase(L, S); foot(L, S);
  dress(L, S); leave(L);
}

// ---------------------------------------------------------------- the playground: the roundabout stops for her, and when she has gone the swing begins
function playground(L, S) {
  const s = S.play = { a: 0, w: .9, sw: 0, on: 0, t: 0 }; s.cart = L.body(P.pipe0 + .35, P.Y1 + .02, .86, .93, { mass: 44, grab: 1, sp: 1.25, surf: 'metal', hit: 'metalhit', drag: 'scrapeM', mesh: trolleyMesh, fixR: 1 }); // jammed into the mouth of the pipe, from this side
  L.ent({ reset() { s.w = .9; s.sw = 0; s.on = 0; }, update(h, g) {
    const x = g.player.x - L.ox; if (Math.abs(x - 52) > 40) return; const gone = x > P.round - 1.5; s.w = damp(s.w, gone ? 0 : .8 + .35 * noise1(g.t * .4), gone ? .55 : 1, h); const a0 = s.a; s.a += s.w * h; if (Math.floor(a0 / 2.1) !== Math.floor(s.a / 2.1)) g.snd('creak', { x: L.ox + P.round, y: L.oy + P.Y1 + .4, z: -2.4, v: .30 });
    if (!s.on && x > P.swing + 2.1) { s.on = 1; s.t = 0; } if (s.on) { s.t += h; s.sw = .42 * (1 - Math.exp(-s.t * 1.1)) * Math.sin(s.t * 2.15); const q = Math.floor(s.t * 2.15 / Math.PI); if (q !== s.q) { s.q = q; g.snd('creak', { x: L.ox + P.swing, y: L.oy + P.Y1 + 2.1, z: -1, v: .22 }); } }
  } });
}

// ---------------------------------------------------------------- men round a drum. They stop talking and turn their heads, all together, and that is all
function men(L, S) {
  const g = L.g, X = P.fire, Y = P.Y1, face = (x, z) => Math.atan2(X - x, -1.75 - z), at = [[-1.45, -1.9, 0, 'Wait_A'], [-.95, -3.0, 0, 'Idle'], [.35, -3.35, 0, 'Wait_B'], [1.35, -2.75, 0, 'Idle'], [1.75, -1.55, .15, 'Wait_A'], [1.95, 1.30, 0, 'Idle']], tint = [[.115, .10, .085, 1], [.13, .095, .07, 1], [.08, .09, .105, 1], [.12, .11, .09, 1], [.105, .08, .07, 1], [.07, .07, .075, 1]];
  const s = S.men = { hush: 0, f: 1 }, N = at.map(([x, z, d, clip], i) => { const yaw = i === 5 ? Math.PI + .75 : face(X + x, z) + d; const n = L.npc({ x: X + x, y: Y, z, yaw, clip, t: i * 3.7, s: [1, 1.04, .97, 1.02, .95, 1.03][i], bend: [10, 6, 9, 5, 12, 6][i], stand: i % 2, tint: tint[i], far: 34 }); n.yaw0 = yaw; n.i = i; return n; }); s.N = N;
  s.talk = L.sound('murmur', X, Y + 1.5, -2.2, { v: .5, r: 17 });
  L.ent({ reset() { s.hush = 0; for (const n of N) { n.yaw = n.yaw0; n.head = [0, 0]; } if (s.slow) { s.slow = 0; g.player.maxWalk = 0; } }, update(h) {
    const x = g.player.x - L.ox, d = x - X; if (Math.abs(d) > 45) return; if (!s.hush && d > -6.2) s.hush = .001; if (s.hush) s.hush += h; s.talk.k = s.hush ? 0 : 1;
    for (const n of N) { // the heads go round as one; the bodies follow only when she is nearly gone, until every one of them faces the way she went
      const t = s.hush - .25 - n.i * .02, a = Math.atan2(g.player.x - n.x, g.player.z - n.z + .02), w = q => Math.atan2(Math.sin(q), Math.cos(q)); if (t > 0) { const rel = w(a - n.yaw); if (Math.abs(rel) > 1.35 || d > 5) n.yaw += clamp(w((d > 7 ? Math.PI / 2 : a) - n.yaw), -h * .9, h * .9); n.head = [n.i === 5 ? 4 : 10, clamp(w(a - n.yaw), -1.2, 1.2) * 57.3]; } else n.head = [n.i === 4 ? 14 : 6, Math.sin(g.t * .5 + n.i * 2) * 14]; }
    const slow = d > -7 && d < 6.5 && !g.player.dead; if (slow) g.player.maxWalk = lerp(1.55, 3.0, smooth(2.5, 7, Math.abs(d))); else if (s.slow) g.player.maxWalk = 0; s.slow = slow;
  } }); L.zone('mood', X - 7, X + 7, { n: 'Walk_Feel', k: .55 }); L.look(X - 6, X + 5, [X - .1, Y + 1.0, -1.75]);
}

// ---------------------------------------------------------------- the dog on the chain
// Its head is simple. It hunts what it can see or hear inside the circle; it goes to whatever makes the most noise; what it cannot reach it gives up after a while,
// and then it lies down beside the last thing that made a noise. So the drum moves it to the far end for good, and the old television moves it back.
function yard(L, S) {
  const g = L.g, Y = P.Y, A = P.anchor, LEN = P.len, x0 = 113.3, xe = A + LEN - .9, s = S.yard = { ph: 0, t: 0, lamp: 0, used: 0, post: x0, tv0: 0 }, X = x => x + L.ox;
  const dog = s.dog = hound(L, { x: x0, y: Y, z: P.lane, face: -1, rest: 'lie', r: 26, run: 6.5, chain: { x: A, y: Y + .62, z: 1.34, len: LEN } }), d = dog.d; dog.on = false;
  // the drum: a round thing that slides; the picture of it rolls. Pushed over the edge of the bank it goes on by itself
  const R = P.dr, D = s.drum = L.body(P.drum, P.Y2, R * 2, R * 2, { mass: 26, grab: 1, sp: 1.45, surf: 'metal', hit: 'platehit', fixR: 1, drag: 0, damp: 0, fr: .1 }), b = D.b; b.destroyFixture(b.getFixtureList()); b.createFixture({ shape: new pl.Circle(R), density: 26 / (Math.PI * R * R), friction: .02, restitution: .12, filterCategoryBits: 2, filterMaskBits: 7, filterGroupIndex: -7, userData: { surf: 'metal', grab: 1, hw: R, hh: R, hit: 'platehit', sp: 1.45 } });
  const art = L.dyn(drumMesh, [P.drum, P.Y2 + R, 0]), roll = L.sound('rumble', P.drum, P.Y2, 0, { v: 0, r: 26, rate: 1.7 }); let a = 0, px = X(P.drum), st = 0;
  const TV = s.tv = L.body(114.75, Y + 2.62, .78, .70, { mass: 34, grab: 1, sp: 1.35, surf: 'wood', hit: 'woodhit', mesh: tvMesh, a: 0 });
  const say = (n, v = 1, r = 60) => g.snd(n, { x: d.x, y: d.y + .6, z: d.z, v, r }), yap = (h, v, lo, hi) => { s.bk = (s.bk || 0) - h; if (s.bk < 0) { s.bk = lo + Math.abs(noise1(g.t * 3)) * hi; d.bark(1); say('bark', v, 70); } };
  const go = (tx, sp, h) => { const e = X(tx) - d.x, v = clamp(e * 6, -sp, sp); d.vx = Math.abs(e) < .03 ? 0 : v; d.x += clamp(d.vx * h, -Math.abs(e), Math.abs(e)); if (Math.abs(d.vx) > .4) turn(Math.sign(d.vx)); return Math.abs(e); }, turn = f => { dog.face = f; d.yaw = f * Math.PI / 2; };
  const to = ph => { s.ph = ph; s.t = 0; s.w = 0; dog.on = false; dog.st = 'rest'; }, hunt = () => { s.ph = 1; s.t = s.back = 0; dog.on = true; dog.tn = dog.face; dog.wake(); };
  L.ent({ reset() { to(0); s.lamp = s.used = s.back = s.snap = s.tv0 = 0; s.post = x0; d.z = P.lane; d.mode = 'lie'; d.look = null; a = 0; px = X(P.drum); st = 0; }, update(h) {
    const p = g.player, x = p.x - L.ox, dx = d.x - L.ox; if (x < 70 || x > 150) return; s.t += h; const low = p.y - d.y < .85, bx = b.getPosition().x - L.ox, prey = !p.dead && low && x > 103.6 && x < 120.4;
    // ---- the drum
    const v = b.getLinearVelocity(), held = p.st === 'push' && p.obj && p.obj.b === b, on = bx > 102.4; if (!held && bx < 95.8) b.setLinearVelocity(V(v.x * Math.exp(-h * 2.2), v.y)); else if (!held) { const T = on ? lerp(5.4, 3.6, sat((bx - 102) / 17)) : 9; if (v.x > T) b.setLinearVelocity(V(lerp(v.x, T, 1 - Math.exp(-h * 2)), v.y)); else if (on && bx < P.drumEnd - .05 && v.x > .05) b.setLinearVelocity(V(damp(v.x, T * .8, 2.6, h), v.y)); }
    if (bx < 90.6 && v.x < 0) b.setLinearVelocity(V(0, v.y)); if (bx > P.drumEnd && v.x > 0) { if (v.x > 1) { g.snd('metalhit', { x: X(bx), y: L.oy + Y, v: 1, r: 60 }); g.snd('boom', { x: X(bx), y: L.oy + Y, v: .35, r: 60 }); g.shake = Math.max(g.shake, .25); } b.setLinearVelocity(V(-v.x * .12, v.y)); } if (!s.used && bx > 97) { s.used = 1; g.snd('platehit', { x: X(bx), y: L.oy + P.Y2, v: 1, r: 60 }); }
    const vx = Math.abs(v.x), q = Math.floor(b.getPosition().x / 1.05); if (q !== st && vx > 1.2 && bx > 96) { st = q; g.snd('platehit', { x: X(bx), y: L.oy + Y, v: .25 + sat(vx / 7) * .5, r: 50 }); } roll.x = X(bx); roll.v = sat(vx / 5) * .7;
    // ---- the television
    const T0 = TV.b.getPosition(); if (!s.tv0 && T0.y - L.oy < Y + 1.2) { s.tv0 = 1; for (const n of ['crash', 'glass']) g.snd(n, { x: T0.x, y: T0.y, v: 1, r: 60 }); g.fxBurst && g.fxBurst('glass', T0.x, T0.y, .7, .5); g.shake = Math.max(g.shake, .3); s.post = T0.x - L.ox + .2; to(7); }
    // ---- the dog. Whatever it is doing, the drum coming down at it comes first
    if (s.used === 1 && bx > 99.5) { s.used = 2; s.post = xe; to(2); say('whine', .5); }
    if (s.ph === 0) { d.mode = 'lie'; d.vx = 0; d.look = null; turn(-1); if (x > 91.4 && x < 119 && !p.dead) { say('growl', .9); g.snd('chain', { x: d.x, y: d.y, v: 1, r: 60 }); s.ph = .5; s.t = 0; } }
    else if (s.ph === .5) { d.mode = 'alert'; d.look = [p.x, p.y + .9, 0]; s.lamp = 1; if (s.t > .55) hunt(); }
    else if (s.ph === 1) { // after her: hound() does the running, the chain does the stopping
      if (dx < A - LEN + .06 && !s.snap && x < dx) { s.snap = 1; g.snd('chain', { x: d.x, y: d.y, v: 1, r: 60 }); g.shake = Math.max(g.shake, .18); } if (dx > A - LEN + 1) s.snap = 0; s.back = prey ? 0 : s.back + h;
      if (s.used ? s.back > (x < 103 ? 3.2 : 4.5) : x < 86.5) to(4); else if (dog.st === 'back' || dog.st === 'rest') dog.wake();
    } else if (s.ph === 2) { // the drum comes at it; it gives way, then it is after it and cannot let it lie
      d.look = [X(bx), L.oy + Y + .3, P.lane]; if (bx < dx + .3) { d.mode = 'low'; go(A - LEN + .9, 2.2, h); turn(-1); } else { d.mode = 'stand'; const e = go(Math.min(bx - 1.0, xe), 6.4, h); yap(h, .9, .5, .6); if (e < .1 && vx < .6) to(3); } if (prey && s.t > 1.2 && Math.abs(x - dx) < 4.2) hunt();
    } else if (s.ph === 7) { d.mode = 'stand'; d.look = [T0.x, T0.y, 0]; if (go(s.post, 6.4, h) < .1) to(3); }
    else if (s.ph === 3 || s.ph === 5) { // worries it a while (3), then lies down next to it (5)
      const tv = s.post < 115; d.vx = 0; go(s.post, 1.5, h); turn(tv ? -1 : 1); d.look = tv ? [T0.x, T0.y, 0] : [X(bx), L.oy + Y + .3, P.lane]; if (s.ph === 3) { d.mode = s.t % 1.7 < .9 ? 'low' : 'alert'; yap(h, .8, .6, .9); if (s.t > 5) to(5); } else d.mode = s.t < 2.2 ? 'sniff' : 'lie';
      if (prey && x > 104.2) { s.w += h * (Math.abs(x - dx) < 6 ? 2 : 1); if (s.w > (tv && x > 116 ? 1.6 : .7)) { say('growl', 1); hunt(); } } else s.w = 0;
    } else if (s.ph === 4) { d.mode = 'stand'; d.look = null; if (go(s.post, 2.6, h) < .1) to(s.used ? 5 : 0); if (prey || (!s.used && x > 91.4)) hunt(); }
    d.y = L.oy + Y; { const back = dx < 105.4 ? 1 - smooth(103.9, 105.4, dx) : 0, T = s.ph === 1 && prey && Math.abs(x - dx) < 2 ? .1 : lerp(P.lane, .5, back); d.z = damp(d.z, T, 5, h); }
    // what rolls: from the bank it swings out in front of the van
    { const z = smooth(96, 104.5, bx) * P.lane; a -= (b.getPosition().x - px) / R; px = b.getPosition().x; art.set([px, b.getPosition().y, z], quat.mul(quat.y(-.22 * smooth(96, 98, bx) * (1 - smooth(102, 105, bx))), quat.z(a))); }
  } });
}

// ---------------------------------------------------------------- the passage: a car burnt out across it. The door screams, and something hears
function passage(L, S) {
  const g = L.g, X = P.car, Y = P.Y, s = S.door = { a: 0, on: 0 }, blk = mover(L, X - .95, Y + .3, .12, 1.0, null, { climb: false, see: 1, acc: 300 }); // the shut door
  const d = L.dyn(carDoorMesh, [X - .84, Y, -.42]); L.ent({ reset() { s.a = s.on = 0; }, update(h) { s.a = damp(s.a, s.on, 2.6, h); blk.to(0, s.on ? 3 : 0, 30); d.set([L.ox + X - .86, L.oy + Y - .06, -.43], quat.y(-Math.PI / 2 - 1.2 * s.a)); } });
  L.use(X - 1.35, Y + .5, () => { s.on = 1; g.snd('squeal', { v: 1, r: 40 }); g.snd('platehit', { v: .5 }); }, { hand: [X - .9, Y + .82, -.1], dur: 1.5, once: 1, r: .9 });
}

// ---------------------------------------------------------------- the dog without a chain, the road, the gate
function chase(L, S) {
  const g = L.g, Y = P.Y, X = x => x + L.ox, s = S.run = { ph: 0, t: 0 }, dog = s.dog = hound(L, { x: 150.6, y: Y, z: P.back, face: 1, rest: 'stand', r: 18, run: 6.2, leap: 2.9, reach: [140, 216] }), d = dog.d; dog.on = false;
  const TR = P.trench; L.zone('trip', 186.5, 187, { k: .9 }); // a bar somebody pulled out of the fence lies across the road
  const G = s.gate = mover(L, 212, Y, .18, 2.5, gateMesh, { climb: false, dy0: 2.45, acc: 9, stop: e => { if (e.dy < .1) { g.snd('slam', { x: X(212), y: L.oy + Y, v: 1, r: 60 }); g.shake = Math.max(g.shake, .5); } } });
  const mot = L.sound('machine', 212, Y + 2.6, -1, { v: 0, r: 30, rate: 1.3 });
  const say = (n, v = 1) => g.snd(n, { x: d.x, y: d.y + .6, z: d.z, v, r: 60 }), past = () => g.checks[g.cp].ch > L.ch || (g.checks[g.cp].ch === L.ch && g.checks[g.cp].x > X(212));
  L.ent({ reset() { s.ph = past() ? 9 : 0; s.t = 0; s.hold = 0; s.slam = past() ? 1 : 0; dog.on = false; d.hide = past(); d.x = X(150.6); d.z = P.back; d.mode = 'stand'; d.look = null; if (past()) { G.dy = G.ty = 0; G.b.setPosition(V(G.X0, G.Y0)); } }, update(h) {
    const p = g.player, x = p.x - L.ox, dx = d.x - L.ox; if (x < 130) return; s.t += h; const go = (tx, sp) => { const e = X(tx) - d.x, v = clamp(e * 3, -sp, sp); d.vx = Math.abs(e) < .04 ? 0 : v; d.x += d.vx * h; if (Math.abs(d.vx) > .25) dog.face = Math.sign(d.vx); d.yaw = dog.face * Math.PI / 2; return Math.abs(e); };
    if (s.ph === 0) { d.mode = 'stand'; if (x > 149.3) { s.ph = 1; s.t = 0; } } // behind the wire. It does not bark
    else if (s.ph === 1) { d.look = [p.x, p.y + .9, 0]; d.mode = Math.abs(d.vx) > .1 ? 'stand' : 'low'; const e = go(clamp(x + 1.3, 151, P.hole), 3.1); if (x > P.hole + 3.6 || (e < .2 && x > P.hole - 1 && (s.near = (s.near || 0) + h) > 3)) { s.ph = 2; s.t = 0; s.near = 0; say('growl', 1); } if (x < P.hole - 1) s.near = 0; }
    else if (s.ph === 2) { g.hunt(d.x); if (s.t > .45) { const u = sat((s.t - .45) / .55); d.mode = 'stand'; dog.face = 1; d.yaw = .35 + 1.2 * u; d.z = lerp(P.back, .05, smooth(0, 1, u)); d.x = X(P.hole + 1.1 * u); d.vx = 3.4; if (u >= 1) { s.ph = 3; s.t = 0; d.z = .05; dog.on = true; dog.tn = 1; d.vx = 3.4; dog.w.v = 3.4; dog.wake(); say('bark'); } } }
    else if (s.ph === 3) {
      if (x < 212 && !p.dead) g.hunt(d.x);
      // it balks at the water
      if (!s.hold && dx > TR[0] - 1.0 && dx < TR[0]) { s.hold = .01; dog.on = false; } if (s.hold > 0 && s.hold < 1) { s.hold += h; d.mode = 'low'; d.vx = 0; d.look = [p.x, p.y + .9, 0]; if (s.hold > .4) { s.hold = 2; dog.on = true; dog.w.v = 4.5; dog.hop = { t: 0, T: .55, a: [d.x, d.y], b: [X(TR[1] + .7), L.oy + Y], k: .5 }; say('bark'); } }
      // never quite: as long as she runs it stays a length behind
      if ((p.mv > 3.2 || (x > 209 && p.mv > .4)) && !p.dead && p.x - d.x < 1.7 && p.x > d.x && !dog.hop) { d.x = p.x - 1.7; }
      if (s.slam && dx > 208 && s.t0 === undefined) s.t0 = g.t; if (s.slam && g.t - (s.t0 ?? g.t) > 5) { s.ph = 9; s.t = 0; s.t0 = undefined; dog.on = false; }
    } else if (s.ph === 9) { d.mode = 'sniff'; d.look = null; if (!d.hide) { go(196, 2.2); if (dx < 198) d.hide = true; } }
    // the gate comes down as she comes near, and behind her it falls
    if (!s.slam) { if (x > 212.55 && x < 230) { s.slam = 1; G.to(0, 0, 6); } else { const T = lerp(2.45, .98, smooth(186, 208, x)); G.to(0, T, .9); } } mot.v = !s.slam && G.mv ? .7 : 0;
  } });
}

// ---------------------------------------------------------------- the foot of the tower. She rings. Somebody lets her in
function foot(L, S) {
  const g = L.g, X = 222.5, Y = P.Y, s = S.in = { a: 0, on: 0, t: -1 }, blk = mover(L, X, Y, .10, 2.15, null, { climb: false, acc: 300 }), d = L.dyn(doorMesh, [X, Y, -.55]);
  L.ent({ reset() { s.a = s.on = 0; s.t = -1; }, update(h) { // a buzz; far up somebody goes past the light, and stops; the lock
    if (s.t >= 0) { const t0 = s.t, at = q => t0 < q && s.t >= q; s.t += h; if (at(.7)) g.snd('buzz', { v: .5 }); if (at(6.9)) { g.snd('latch', { v: 1 }); g.snd('lever', { v: .5 }); s.on = 1; } if (at(7.1)) g.snd('creakdoor', { v: .7, r: 30 }); if (s.t > 9) s.t = -1; }
    s.a = damp(s.a, s.on, 1.5, h); blk.to(0, s.a > .3 ? 4 : 0, 30); d.set([L.ox + X, L.oy + Y, -.62], quat.y(-Math.PI / 2 + 1.35 * s.a));
  } });
  L.use(X - .62, Y + .6, () => { s.t = 0; g.snd('flickon', { v: .5 }); g.cine = { t: 0, fn(t, h, g) { g.camRate = 1.7; g.camO = t > .9 && t < 5.1 ? { ...P.up, fx: L.ox + 218.4 } : null; return t < 7.2 ? { x: 0, y: 0 } : false; }, then(g) { g.camO = null; g.camRate = 0; } }; }, { hand: [X - .10, Y + 1.15, .62], dur: 1.5, once: 1, r: .7 });
}
