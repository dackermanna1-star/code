// 5. The Overpass. A raised road at the end of the night, jammed with cars that have no drivers, every nose toward the forest.
// The one idea: a light from above with a beat of its own. Whatever makes a noise draws it, and nothing on this road is quieter than she is.
import { Level, pl } from '../game.js';
import { lerp, sat, smooth, damp, clamp, v3 } from '../math.js';
import { enter, leave } from '../necks.js';
import { dressing, pianoMesh, slabMesh, lorryMesh } from './c05_dress.js';
// the end of the road, the ground under it, the water under that; the road climbs a little before it stops
export const END = 247.6, LOW = -12.5, POOL = -16.16, road = x => x < 200 ? 0 : (x - 200) / 47.6 * 5;
const V = (x, y) => new pl.Vec2(x, y);
// there and back at a steady pace with a breath at either end: -1 .. 1
const swing = (t, go, rest) => { const q = go + rest, u = t % (2 * q), w = smooth(0, 1, Math.min(1, (u % q) / go)) * .5 + Math.min(1, (u % q) / go) * .5; return (u < q ? 1 : -1) * (2 * w - 1); };

export function overpass(g, ox, oy) {
  const L = new Level(g, 'The Overpass', ox, oy, 105), P = g.player, X = x => x + ox, Y = y => y + oy; L.k.wet = .35;
  L.check(1.2, .02); enter(L); leave(L);

  // ---------------------------------------------------------------- the road
  L.solid(8, 163.9, -1.4, 0, { climb: false }); L.solid(8.2, 9.3, 2.7, 7, { climb: false });
  L.solid(15.4, 15.7, 0, .84, { surf: 'metal' }); // the barrier somebody has bent open
  const car = (x, y = 0) => { L.solid(x - 2.15, x - 1.0, y, y + .93, { surf: 'metal' }); L.solid(x - 1.0, x + .62, y, y + 1.47, { surf: 'metal' }); L.solid(x + .9, x + 2.15, y, y + .85, { surf: 'metal' }); }; car(25.6);

  // ---------------------------------------------------------------- the beat: under, through, under, through
  L.check(38, .02); L.solid(47, 53.6, 1.16, 4.4, { climb: false });
  L.solid(60.5, 60.85, 0, .18, { surf: 'metal' }); L.solid(60.85, 63.15, 0, .36, { surf: 'metal' }); L.solid(63.15, 63.5, 0, .18, { surf: 'metal' }); L.solid(60.85, 63.15, 2.2, 2.7, { climb: false }); L.check(62.0, .38);
  L.solid(67.6, 69.0, 0, .46, { surf: 'soft' }); L.solid(73.2, 78.4, 1.13, 1.3, { surf: 'metal' });
  L.line([[85.4, 0], [86.8, .42], [90.6, .42], [92.0, 0]], { surf: 'wood' }); L.solid(86.7, 90.7, 2.5, 2.8, { climb: false });

  // ---------------------------------------------------------------- the car with the red light, the trailer with somebody's household on it
  L.check(94.8, .02); car(98.2); L.solid(100.7, 104.6, 0, 2.36, { surf: 'metal' }); L.solid(104.95, 106.6, 0, 1.47, { surf: 'metal' }); L.line([[109, 0], [112, 1.2], [112.2, 1.2]], { surf: 'wood' }); L.solid(112.1, 124, .9, 1.2, { surf: 'wood' }); L.check(113.4, 1.22);
  L.solid(117.2, 117.35, 1.2, 1.38, { surf: 'wood' }); L.solid(117.2, 123.8, 3.3, 3.6, { climb: false });
  // a car that cries out when it is touched: k is how bright its lamps are just now
  const alarm = (x, z) => { const a = { x, z, t: -1, dur: 0, k: 0, n: 0, go(d) { a.t = 0; a.dur = Math.max(d, a.dur); a.n = 0; } }; L.ent({ reset() { a.t = -1; a.dur = 0; a.k = 0; }, update(h) { if (a.t < 0) { a.k = 0; return; } a.t += h; const p = a.t % .72; a.k = p < .36 ? 1 : 0; const n = Math.floor(a.t / .36); if (n !== a.n) { a.n = n; g.snd('carAlarm', { v: .5, x: X(x), y: Y(1), z, r: 90 }); g.snd('horn', { v: .34, pr: n % 2 ? 1.55 : 1.24, x: X(x), y: Y(1), z, r: 90 }); } if (a.t > a.dur) { a.t = -1; a.dur = 0; } } }); return a; };
  const A = g.flags.alarm = alarm(105.78, 0), A2 = g.flags.alarm2 = alarm(58.75, -3.1);
  const piano = g.flags.piano = L.body(115.6, 1.2, 1.5, 1.24, { mass: 120, grab: 1, fr: .02, sp: .95, hit: 'woodhit', surf: 'wood', mesh: pianoMesh, adamp: 1.5, z: -.1 }); let struck = 0;
  L.ent({ reset() { struck = 0; }, update() {
    const lx = P.x - ox, p = piano.b.getPosition(), v = piano.b.getLinearVelocity();
    if (lx > 104.6 && lx < 106.95 && P.y > Y(1.1) && P.y < Y(1.75) && (P.st === 'ground' || P.st === 'hang') && (A.t < 0 || A.t > 2)) { g.snd('metalhit', { v: .8 }); A.go(6.5); }
    if (!struck && p.x < X(107.55)) { struck = 1; A.go(14); g.shake = Math.max(g.shake, .5); g.snd('crash', { v: .8, x: p.x, y: p.y, r: 60 }); for (let i = 0; i < 9; i++) g.snd('mh' + i % 5, { v: .5 - i * .035, pr: [.5, .63, .75, .94, 1.12, .42, .84, 1.4, .56][i], x: p.x, y: p.y, r: 60 }); g.fxBurst && g.fxBurst('glass', p.x - .8, Y(.9), 4); }
    if (!struck && v.x < -1.4 && p.x < X(112) && !piano.roll) { piano.roll = 1; g.snd('rumble', { v: .8, pr: 1.4, x: p.x, y: p.y, r: 40 }); } if (p.x > X(112)) piano.roll = 0;
  } });

  // ---------------------------------------------------------------- the bus
  L.check(141, .02); L.solid(143.1, 143.55, 0, .26, { surf: 'metal' }); L.solid(143.55, 155.0, 0, .52, { surf: 'metal' }); L.solid(143.55, 155.0, 2.95, 3.2, { climb: false }); L.solid(155.0, 155.4, 0, .26, { surf: 'metal' });
  const bus = g.flags.bus = { t: -1, in: 0 }; const IN = lx => lx > 143.6 && lx < 154.9 && P.y < Y(2.6);

  // ---------------------------------------------------------------- the broken deck: a slab on its steel
  L.check(159.6, .02); L.solid(176.6, 186.5, -1.4, 0); L.solid(150, 246.6, LOW - 1.5, LOW, { climb: false });
  const slab = L.body(170.25, -.75, 12.3, .6, { type: 'kinematic', surf: 'conc', hit: null, float: 0, mesh: slabMesh, seed: 4 }), sl = g.flags.slab = { n: 0, y: 0, a: 0, v: 0, w: 0, t: 0, b: slab.b }, SY = Y(-.45), SAG = [0, -.30, -.70, -1.08], TIP = [-.006, -.022, -.042, -.062];
  L.ent({ reset() { Object.assign(sl, { n: g.checks[g.cp].x > X(177) ? 3 : 0, v: 0, w: 0, t: 0 }); sl.y = SAG[sl.n]; sl.a = TIP[sl.n]; slab.b.setPosition(V(X(170.25), SY + sl.y)); slab.b.setAngle(sl.a); }, update(h) {
    const lx = P.x - ox, on = P.st === 'ground' && P.gr && P.gr.b === slab.b; if (on && sl.n < 3 && lx > [166.4, 169.6, 172.6][sl.n]) { sl.n++; sl.v -= .5; g.shake = Math.max(g.shake, .34 + sl.n * .06); g.snd('crack', { v: 1, x: X(176), y: Y(-1) }); g.snd('creak', { v: 1, pr: .55, x: X(170), y: Y(-1), r: 40 }); g.snd('metalhit', { v: .8, pr: .7, x: X(176), y: Y(-.5) }); for (const x of [164.3, 176.2, lx + 1]) g.fxBurst && g.fxBurst('dust', X(x), Y(sl.y - .3), 1.6); }
    if (sl.n === 3 && lx < 177) { sl.t += h; if (sl.t > 9) sl.v -= 20 * h; } if (sl.t <= 9) sl.v += ((SAG[sl.n] - sl.y) * 90 - sl.v * 8) * h; sl.y = Math.max(-40, sl.y + sl.v * h); sl.w += ((TIP[sl.n] + (on ? -(lx - 170.25) * .0016 : 0) - sl.a) * 70 - sl.w * 7) * h; sl.a += sl.w * h;
    const p = slab.b.getPosition(); slab.b.setLinearVelocity(V(0, (SY + sl.y - p.y) / h)); slab.b.setAngularVelocity((sl.a - slab.b.getAngle()) / h);
  } });

  // ---------------------------------------------------------------- the lorry that stands with its front wheels on nothing. It turns about the edge of the deck
  L.check(177.9, .02); const lorry = L.body(186.5, 0, 1, .05, { type: 'kinematic', surf: 'wood', hit: null, float: 0, mesh: lorryMesh, seed: 9 }), lo = g.flags.lorry = { th: 0, w: 0, t: -1, on: 1, dx: 0, dy: 0, vx: 0, vy: 0, b: lorry.b }; {
    const f = (x0, x1, y0, y1, surf) => lorry.b.createFixture({ shape: new pl.Box((x1 - x0) / 2, (y1 - y0) / 2, V((x0 + x1) / 2, (y0 + y1) / 2 - .025), 0), friction: .6, filterCategoryBits: 2, filterMaskBits: 4, userData: { surf, hw: 1, hh: 1 } }); f(-7.5, 3.15, .86, 1.2, 'wood'); f(-7.5, -7.0, .02, 1.2, 'metal'); f(3.15, 5.4, .55, 2.62, 'metal');
  }
  L.ent({ reset() { Object.assign(lo, { th: 0, w: 0, t: g.checks[g.cp].x > X(190) ? 9 : -1, dx: 0, dy: 0, vx: 0, vy: 0, boom: 0 }); lo.on = lo.t < 0 ? 1 : 0; }, update(h) {
    const lx = P.x - ox, on = P.st === 'ground' && P.gr && P.gr.b === lorry.b; if (!lo.on) { lorry.b.setPosition(V(X(186.5), Y(-60))); lorry.b.setLinearVelocity(V(0, 0)); lorry.d.hide = true; return; } lorry.d.hide = false;
    if (lo.t < 0) { const T = on ? -.012 - sat((lx - 186) / 3.4) * .050 : -.012; lo.w += ((T - lo.th) * 26 - lo.w * 3.4) * h; lo.th += lo.w * h; if (on && lx > 187 && !lo.c) { lo.c = 1; g.snd('creak', { v: 1, pr: .5, r: 40 }); g.snd('metalhit', { v: .5, pr: .5 }); g.fxBurst && g.fxBurst('dust', X(186.5), Y(-.2), 1.2); } if (lx < 186) lo.c = 0; if (on && lx > 189.8 && P.y > Y(1.8)) { lo.t = 0; g.snd('creak', { v: 1, pr: .4, r: 60 }); g.snd('squeal', { v: 1, pr: .5, r: 60 }); g.shake = Math.max(g.shake, .4); } }
    else { lo.t += h; if (lo.t < 2.7) { lo.w -= .055 * h; if (lo.t > 1.5) lo.w -= .10 * h; } else { lo.w -= .45 * h; lo.vx = Math.min(2.2, lo.vx + 2.2 * h); if (lo.t > 3.1) lo.vy -= 17 * h; } lo.th += lo.w * h; lo.dx += lo.vx * h; lo.dy += lo.vy * h; if (lo.dy < LOW + 1.5 && !lo.boom) { lo.boom = 1; lo.bt = 0; g.shake = Math.max(g.shake, .95); g.snd('crash', { v: 1, x: X(190), y: Y(-8), r: 99 }); g.snd('boom', { v: 1, x: X(190), y: Y(-8), r: 99 }); g.fxBurst && g.fxBurst('debris', X(190.5), Y(-3), 9); } if (lo.dy < -40) lo.on = 0; }
    const p = lorry.b.getPosition(); lorry.b.setLinearVelocity(V((X(186.5) + lo.dx - p.x) / h, (Y(.025) + lo.dy - p.y) / h)); lorry.b.setAngularVelocity((lo.th - lorry.b.getAngle()) / h);
  } });

  // ---------------------------------------------------------------- the run: over, under, up, across, and no more road
  L.check(197.4, .02, { chase: 1 }); L.zone('trip', 208.6, 209.2, { k: .8 }); /* the road jumps under her */ L.solid(194.6, 200, -1.4, 0); L.line([[200, 0], [235.2, road(235.2)]]); L.line([[235.2, road(235.2)], [235.2, .6]]); L.line([[237.6, .8], [237.6, road(237.6)], [END, road(END)], [END, 3.4]]);
  L.solid(205.6, 206.4, 0, road(206) + .52, { surf: 'soft' }); L.solid(213, 214.5, road(213.75) + 1.12, road(214) + 3.2, { climb: false }); for (const [a, b] of [[221.3, 225.0], [226.8, 230.5]]) L.fix(new pl.Polygon([[a, road(a) - .3], [b, road(b) - .3], [b, road(b) + 2.0], [a, road(a) + 2.0]].map(([x, y]) => V(X(x), Y(y)))), { surf: 'metal' });

  // ---------------------------------------------------------------- the hole under it
  L.solid(245, 246.8, -24, 3.2, { climb: false }); L.solid(246.6, 258, -22, -21.2, { climb: false }); L.solid(258, 262, -22, -16, { surf: 'brick' }); L.line([[246.8, -21.8], [258, -16]], { surf: 'brick' }); /* a brick apron: she wades out */ L.solid(254.6, 262, -13.6, LOW, { climb: false }); L.solid(261.2, 262, LOW, 8, { climb: false }); L.water(246.8, 257.9, POOL, -21.2, { z0: -7, z1: 2.2, col: [.004, .007, .008], dens: 1.0, amp: .5, flow: .5, sec: 1, scol: [.006, .012, .013], sdens: .16, shaft: 1.2, cur: () => [.35, 0] });
  L.check(258.9, -15.98); const drop = g.flags.drop = { t: -1, wet: 0 };

  // ---------------------------------------------------------------- the helicopter. b is where its light stands on the ground, and that moves at a pace that can be counted
  const show = g.flags.show = { t: -1 }, H = g.flags.hel = { m: 'far', t: 0, x: 0, y: 0, z: 0, b: [0, 0, 0], see: 0, k: 1, c: 58, wash: 0, bz: 0 }, l = H.l = L.spot([110, 30, -30], [90, 0, -14], 95, 5.6, 5200, [.86, .94, 1], { vol: .05, inn: .55, soft: .0016, pri: 9 }); l.k = 1; const under = H.pool = L.bounce([90, .6, -14], 9, 5, [.80, .90, 1]); under.k = 0;
  const mode = (m, o = {}) => { if (H.m === m) return; H.m = m; H.t = 0; Object.assign(H, o); };
  // where it hangs, how eagerly it gets there; where its light goes, and how fast
  const plan = { far: t => [[104 + 9 * Math.sin(t * .31), 27, -24], .6, [96 + 15 * Math.sin(t * .42), 0, -14 + 3 * Math.sin(t * .27)], 9],
    show: () => { const a = A2.t >= 0 ? [A2.x, .8, A2.z] : [53.85, 1.2, -3.1]; return [[a[0] + 3, 23, -7], 1.0, a, 17]; },
    beat: (t, lx, h) => { const c = lx < 56 ? 58.5 : lx < 70 ? 71.5 : lx < 84 ? 83.5 : 79.5; H.c += clamp(c - H.c, -3.2 * h, 3.2 * h); const x = H.c + 11 * swing(t, 3.1, .7); return [[lerp(H.c, x, .5) + 2, 23, -5], 1.2, [x, 0, 0], 14]; },
    hold: t => { const far = Math.abs(H.b[0] - X(133.5)) > 5; return [[131, 21, -6], .9, far ? [133.5, 0, -7.5] : [133.5 + 1.2 * Math.sin(t * .5), 0, .2], far ? 13 : 3]; },
    alarm: t => { const far = Math.abs(H.b[0] - X(A.x)) > 3; return [[108, 20, -6], 1.1, far ? [A.x, 0, -6.5] : [A.x + (t > 4 ? 2.4 * Math.sin((t - 4) * 1.1) : 0), .5, 0], far ? 16 : 6]; },
    gone: t => [[232, 24, -92], .28, [214 + 26 * Math.sin(t * .21), -18, -74 + 9 * Math.sin(t * .13)], 34],
    bus: t => [[151.5, 2.0, -31], 1.15, [t < 2.7 ? 158.6 : Math.max(139, 158.6 - (t - 2.7) * 3.0), 1.85, 0], t < 2.4 ? 60 : 9], up: t => [[186.6, lerp(-10, 10, smooth(.2, 2.4, t)), -6.5], 9, t < 1.5 ? [187.5, 26, -9] : [P.x - ox, P.y - oy + .4, 0], 22],
    hunt: (t, lx, h) => { const e = P.x - H.b[0], v = e > 7.4 ? 6.6 : e > 5.4 ? 5.5 : e > 4.2 ? 4.2 : e > 3.2 ? 2.9 : 2.1; H.b[0] += v * h; H.b[1] = Y(road(H.b[0] - ox)); return [[H.b[0] - ox - 6, road(lx) + 13, -4.6], 3, null]; },
    drop: () => [[251.5, 13, -1.5], 1.6, drop.wet ? [251.4 + .5 * Math.sin(drop.wet * .9), POOL, -.6 + .4 * Math.sin(drop.wet * .7)] : [P.x - ox, P.y - oy, 0], 30], off: () => [[251.5, 15, -1.5], 1, [251.5, POOL, -.6], 9] };
  // light on her, and nothing between her and it
  const lit = () => { if (g.grace > 0 || P.dead || H.k < .5 || H.m === 'drop' || H.m === 'off') return 0; let n = 0; for (const y of [.35, .85, 1.25]) { if (P.crouch && y > .9) continue; const q = [P.x, P.y + y, P.z || 0], d = v3.sub(q, l.p), D = v3.len(d); if (v3.dot(d, l.d) / D < Math.cos(.0977 * .82)) continue; if (H.m === 'bus' ? IN(P.x - ox) && (P.crouch || Math.abs(P.x - H.b[0]) > 2.6) : !g.los(l.p[0], l.p[1], q[0], q[1])) continue; n++; } return n; };
  L.ent({ always: 0, reset() {
    const cx = g.checks[g.cp].x - ox, m = cx < 50 ? 'far' : cx < 100 ? 'beat' : cx < 130 ? 'hold' : cx < 190 ? 'gone' : cx < 250 ? 'up' : 'off'; Object.assign(H, { m, t: cx > 90 ? 2 : 0, see: 0, c: cx > 90 ? 79.5 : 71.5, chop: 0 }); H.wide = false; show.t = -1; show.done = cx > 50 ? 1 : 0; bus.t = -1; bus.done = cx > 150 ? 1 : 0; drop.t = -1; drop.wet = cx > 250 ? 20 : 0; H.k = m === 'off' ? 0 : 1;
    const [p, , b] = plan[m === 'up' ? 'gone' : m](H.t, cx, 0); if (m === 'up') { H.x = X(186.6); H.y = Y(-10); H.z = -6.5; H.t = -.6; } else { H.x = X(p[0]); H.y = Y(p[1]); H.z = p[2]; } if (b) H.b = [X(b[0]), Y(b[1]), b[2]];
  }, update(h) {
    const lx = P.x - ox, ly = P.y - oy, m = H.m; H.t += h;
    // what it does next depends on her, and on what it hears
    if (m === 'far' && lx > 40.4 && !show.done) { mode('show'); show.t = -1; } if (m === 'show') { if (show.t < 0 && (Math.abs(H.b[0] - X(53.85)) < 3.4 || H.t > 5)) show.t = 0; if (show.t >= 0) { show.t += h; if (show.t > 2.15 && !show.hit) { show.hit = 1; A2.go(5.4); g.snd('metalhit', { v: .7, x: X(57.85), y: Y(.5), z: -3 }); } } if (show.hit && A2.t < 0) { show.hit = 0; show.done = 1; mode('beat', { c: 58.5 }); } }
    if (m === 'beat' && lx > 96.6) mode('hold'); if ((m === 'hold' || m === 'alarm') && lx > 138.6) mode('gone'); if (m === 'hold' && A.t >= 0) mode('alarm'); if (m === 'alarm' && A.t < 0) mode('hold');
    if (m === 'gone' && !bus.done && lx > 147.6 && IN(lx)) mode('bus'); if (m === 'bus' && H.t > 9.6) { bus.done = 1; mode('gone'); } if (m === 'gone' && lo.boom && lx > 190) mode('up', { x: X(186.6), y: Y(-11), z: -6.5, b: [X(187.5), Y(20), -9], t: -1.3 }); if (m === 'up' && H.t > 2.3) mode('hunt', { b: [Math.min(H.b[0], P.x - 6.4), Y(0), 0] });
    if ((m === 'hunt' || m === 'up') && drop.t >= 0) mode('drop'); if (H.m === 'hunt' || (H.m === 'up' && H.t > 1.7)) g.hunt(H.b[0]);
    // the first time, the picture opens so that she and what it hears are in it together
    const wide = H.m === 'show' && show.t >= 0 && show.t < 5 && lx < 58; if (wide !== !!H.wide) { H.wide = wide; g.camO = wide ? { d: 9.6, h: .6, ty: 1.45, lead: 4.0, yaw: -.14, dof: .1 } : null; }
    // it does not jump from place to place: hull and light both travel
    let [p, r, b, sp] = plan[H.m](Math.max(0, H.t), lx, h); H.vx = (H.vx || 0) * .96 + (X(p[0]) - H.x) * .04; H.x = damp(H.x, X(p[0]), r, h); H.y = damp(H.y, Y(p[1]), r, h); H.z = damp(H.z, p[2], r, h);
    if (b) { let T = [X(b[0]), Y(b[1]), b[2]]; if (H.see > .12) { T = [P.x, P.y + .6, 0]; sp = 9; } const d = v3.sub(T, H.b), D = v3.len(d); if (D > 1e-4) H.b = v3.mad(H.b, d, Math.min(1, sp * h / D)); }
    H.k = damp(H.k, H.m === 'off' || drop.wet > 6.5 ? 0 : 1, 2.2, h); l.p = [H.x + .5, H.y - .95, H.z + .5]; l.d = v3.norm(v3.sub(H.b, l.p)); l.k = H.k; l.vol = H.m === 'drop' ? .024 : .05; const deck = H.b[1] > Y(-6) && H.m !== 'up' && H.m !== 'bus'; under.k = H.k * (deck ? 1 : 0); under.p = [H.b[0], H.b[1] + .9, H.b[2] + .4];
    // found: a third of a second in the full light is enough
    const n = lit(); H.see = n ? H.see + h * (.5 + n * .4) : Math.max(0, H.see - h * 1.3); if (H.see > .10 && !H.nt) { H.nt = 1; g.snd('notice', { v: .5 }); } if (H.see <= 0) H.nt = 0; if (H.see > .46 && !P.dead) { g.alarm = 1; g.snd('alarm', { v: .8 }); P.kill('caught'); }
    // its wind, on her and on everything loose
    const dx = P.x - H.x, dz = H.z, up = clamp((30 - Math.abs(H.y - P.y)) / 14, 0, 1); H.wash = damp(H.wash, up * Math.exp(-(dx * dx + dz * dz) / 170), 3, h); if (P.x < ox + 268 && P.x > ox) g.env.wind = 1.05 + H.wash * 2.6; if (drop.wet && P.x < ox + 268) { g.env.wind = 0; g.env.lp = Math.min(1, .12 + Math.max(0, drop.wet - 3) * .12); }
    H.chop = (H.chop || 0) - h; if (H.chop < 0 && !drop.wet) { H.chop = .102; const D = Math.hypot(dx, H.y - P.y, dz * .8); g.snd('dirt', { v: .32 * Math.exp(-D / 34), pr: .36, x: H.x, y: P.y + 1, z: H.z * .3, r: 200 }); }
  } });

  // ---------------------------------------------------------------- inside the bus she goes softly; over the edge everything is slower than it ought to be
  L.ent({ reset() { bus.in = 0; }, update(h) {
    const lx = P.x - ox, on = IN(lx) && P.y > Y(.3); if (on !== bus.was) { bus.was = on; if (!on) P.maxWalk = 0; } if (on) P.maxWalk = bus.done ? 1.5 : 1.25;
    if (drop.t < 0 && lx > END + .05 && P.y > Y(-4) && P.st === 'air' && !P.dead) { drop.t = 0; g.huntT = 0; g.snd('gasp', { v: .8 }); }
    if (drop.t >= 0 && !drop.wet) { drop.t += h; const v = P.body.getLinearVelocity(); if (P.st === 'air') P.body.setLinearVelocity(V(clamp(v.x, .6, 1.9), Math.max(v.y, -12.6))); if (P.st === 'swim') { drop.wet = .001; g.fxBurst && g.fxBurst('splash', P.x, Y(POOL), 12); g.snd('sp1', { v: 1, pr: .7 }); g.snd('boom', { v: .35, pr: .7 }); g.shake = .5; } } if (drop.wet) drop.wet += h;
  } });

  dressing(L, { H, A, A2, show, piano, bus, sl, lo, drop });
}
