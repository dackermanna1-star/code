// The Verge. From the city to where things grow: a grey morning, a road that nobody drives on, and a wall that looks the other way.
// Nothing in this chapter can hurt her. One of them has noticed her; it walks when she does not look, and it is heavier than she is.
import { Level, pl, V } from '../game.js';
import { mover } from '../parts.js';
import { enter, leave } from '../necks.js';
import { v3, clamp, lerp, sat, smooth, damp } from '../math.js';
import { PATH, PATH2, RAMP, ROAD, POND, TOP, CREST, line } from './c10_land.js';
import { tall } from './c10_tall.js';
import * as G from './c10_gear.js';
import { light } from './c10_light.js';
import { dress } from './c10_dress.js';
export const GATE = 146, STUBS = 143.7, CART = 139.6, WALL = 157.4, PLATE = 197.6, GRATE = 202;

export function verge(g, ox, oy) {
  const L = new Level(g, 'The Verge', ox, oy, 110), P = g.player, S = g.flags.verge = {}, X = () => P.x - ox, Y = () => P.y - oy, chunk = (p, o) => L.fix(new pl.Polygon(p.map(([x, y]) => V(x + ox, y + oy))), o), wall = (x0, x1, y0, y1, o) => L.solid(x0, x1, y0, y1, { climb: false, surf: 'conc', ...o });
  L.check(1.2, .02); enter(L); leave(L); for (const [x, y] of [[32.4, ROAD], [92.5, ROAD], [133.5, ROAD], [158.3, TOP], [176, ROAD + .02], [217, 3.84]]) L.check(x, y);
  const surf = x => x < 18 ? 'gravel' : x < 30 ? 'grass' : 'asph'; for (let i = 1; i < PATH.length; i++) L.line([PATH[i - 1], PATH[i]], { surf: surf((PATH[i][0] + PATH[i - 1][0]) / 2) }); L.line(RAMP.slice(1), { surf: 'metal' }); for (let i = 1; i < PATH2.length; i++) L.line([PATH2[i - 1], PATH2[i]], { surf: PATH2[i][0] < 203 ? 'dirt' : PATH2[i][0] < 215 ? 'conc' : 'grass' });
  wall(8, 12.6, 4.3, 5.6); L.water(43, 58, POND, 2, { z0: -9.5, z1: 5, col: [.020, .024, .022], dens: 1.6, amp: .25, flow: .3 });

  // ---------------------------------------------------------------- the pile-up: one car still rolls, and it is just high enough
  S.car = L.body(57.6, ROAD, 3.75, 1.42, { mass: 270, fr: .28, grab: 1, sp: 1.0, surf: 'metal', hit: 'metal', drag: 'squeal', poly: [[-1.86, -.70], [1.86, -.70], [1.90, -.05], [1.80, .20], [.70, .27], [-1.88, .27]], mesh: G.hatch }); { const f = S.car.b.getFixtureList(); S.car.b.createFixture({ shape: new pl.Polygon([[-1.84, .20], [.72, .20], [.16, .70], [-1.60, .70]].map(p => V(...p))), density: .5, friction: .28, restitution: .04, filterCategoryBits: 2, filterMaskBits: 7, userData: f.getUserData() }); }
  chunk([[64.4, ROAD], [75.0, ROAD], [75.0, 6.44], [64.4, 6.30]], { surf: 'metal' }); chunk([[74.9, ROAD], [77, ROAD], [77, 4.22], [74.9, 4.30]], { surf: 'metal' }); chunk([[76.7, ROAD], [79.4, ROAD], [79.3, 5.68], [77.0, 5.80]], { surf: 'metal' }); // trailer on its side, what is crushed beneath, the cab
  chunk([[79.3, ROAD], [83.3, ROAD], [83.3, 4.18], [82.1, 4.30], [81.0, 4.62], [79.3, 4.62]], { surf: 'metal' });

  // ---------------------------------------------------------------- the one who follows
  const T = S.tall = tall(L, S), a = v => Math.abs(v); S.A = 0; S.beam = 0;
  // ---------------------------------------------------------------- the cordon. Its eyes are for what moves on two legs and is not one of us: then the gate falls
  wall(GATE - .5, GATE + .5, ROAD + 2.4, ROAD + 9); S.cart = L.body(CART, ROAD, 1.5, 1.22, { mass: 150, fr: .24, grab: 1, sp: 1.55, surf: 'metal', hit: 'metal', drag: 'scrapeM', mesh: G.cart });
  S.gate = mover(L, GATE, ROAD, .22, 2.38, G.gate, { acc: 7, climb: false, dy0: 2.36, stop(e) { g.snd(e.dy < .1 ? 'slam' : 'latch', { x: ox + GATE, y: oy + ROAD + 1, v: e.dy < .1 ? .9 : .6 }); if (e.dy < .1) { g.shake = Math.max(g.shake, .35 * smooth(16, 4, a(X() - GATE))); g.fxBurst && g.fxBurst('dust', ox + GATE, oy + ROAD, 1); } } });
  S.stubs = mover(L, STUBS, ROAD - .5, .2, .5, G.stubs, { acc: 9, climb: false, dy0: -.06 }); for (let f = S.stubs.b.getFixtureList(); f; f = f.getNext()) f.setFilterData({ groupIndex: 0, categoryBits: 2, maskBits: 2 }); // two stubs in the road that let her through and stop the cart
  const eyes = G.eyes(L), motor = L.sound('crank', GATE, ROAD + 3, 0, { v: 0, r: 22 }), servo = L.sound('machine', 150, ROAD + 5, -1, { v: 0, r: 26 });
  L.ent({ reset() { S.A = 0; S.shut = 0; S.lamp = 0; motor.v = servo.v = 0; eyes.reset(); }, update(h) {
    const x = X(); if (x < 100 || x > 246) return; const near = T.ph === 2 && T.x() > 129 && x > 136.2 && x < 200, sees = near && T.stir; S.A = clamp(S.A + (sees ? h / .28 : -h / 1.3), 0, 1); if (S.A >= 1 && !S.shut) { S.shut = 1; g.snd('latch', { x: ox + GATE, y: oy + 6, v: .9 }); } if (S.A <= 0 && S.shut) S.shut = 0; if (T.ph !== 2 && T.ph !== 3 && T.ph !== 4) S.shut = 0; if (T.ph >= 3) S.shut = 1;
    // it never comes down on anybody, nor on what they push
    const c = S.cart.b.getPosition().x - ox, under = a(x - GATE) < .28 && Y() < ROAD + 2.3 || a(c - GATE) < .835, E = S.gate; if (S.shut && !under) E.to(0, 0, 4.4); else E.to(0, 2.36, S.shut ? 3 : .95); S.stubs.to(0, S.shut && a(c - STUBS) > .83 ? .36 : -.06, 1.4); motor.v = damp(motor.v, !S.shut && E.v > .05 ? .5 : 0, 6, h);
    S.lamp = damp(S.lamp, S.shut && x < 200 ? 1 : 0, S.shut ? 9 : 3, h); const hot = T.ph === 3 ? T.stir || S.see3 > 0 : S.A > 0; servo.v = damp(servo.v, eyes.aim(h, hot ? [T.n.x - ox, T.n.y - oy + 2, T.n.z] : null) * .55, 8, h);
  } });
  // the wall she cannot reach the top of alone, and the lamp mast that has come down across the spikes
  L.solid(WALL, WALL + 2.7, ROAD - .4, TOP, { surf: 'metal' });
  // ---------------------------------------------------------------- it is always a little nearer than it was
  L.ent({ reset() { const x = g.checks[g.cp].x - ox; if (g.checks[g.cp].ch !== L.ch) return; if (x < 100) T.set(0); else if (x < 140) T.set(x < 130 ? 0 : 2, 131); else if (x < 170) T.set(2, 143); else if (x < 210) T.set(3, x < 170 ? 155.6 : 158.6); else { T.set(4, 215.8); T.lim = 215.8; } S.see3 = 0; S.put = x; S.wait = 0; }, update(h) {
    const x = X(); if (S.put !== undefined) { if (S.put > 140) { S.cart.b.setPosition(V(ox + WALL - 1.1, oy + ROAD + .61)); S.cart.b.setAngle(0); } S.put = undefined; } if (x < -5 || x > 255) return;
    if (T.ph === 0 && x > 122.4 && x < 124.6) T.set(1); // the kiosk stands between them
    if (T.ph === 1 && x > 129.6) T.set(2); if (T.ph === 0 && x > 130 && x < 200) T.set(2);
    if (T.ph === 2) { T.lim = x > GATE && S.cart.b.getPosition().x - ox > GATE + .9 ? 144.7 : 135.6; if (x > 167.4 && x < 200) T.set(3, 156); }
    if (T.ph === 3) { T.lim = x > 204.3 ? 200 : x > 179 ? PLATE : 159.4; S.see3 = T.stir ? 1 : Math.max(0, S.see3 - h); if (x > 208 && x < 230) { T.set(4, 215.8); T.lim = 215.8; T.n.B = .75; } }
    if (T.ph === 4) { T.min = 1.75; T.pace = 2.7; T.lim = x > 216.3 ? 231.6 : 215.8; } else { T.min = 3.4; T.pace = 1.5; }
  } });
  // ---------------------------------------------------------------- the sluice: a plate that weighs, a wheel, a grate. She is too light for it
  const w0 = .40; S.plate = mover(L, PLATE, 3.5 + w0 - .10, 1.5, .10, G.plate, { acc: 1.6, surf: 'wood' }); S.grate = mover(L, GRATE, 3.5, .12, 1.14, G.grate, { acc: 2.4, climb: false, stop(e) { if (e.dy < .05 && S.fell) g.snd('slam', { x: ox + GRATE, y: oy + 4, v: .9 }); S.fell = 0; } }); const wheel = G.sluice(L), turn = L.sound('crank', 200.2, 6.4, -.6, { v: 0, r: 20 });
  L.ent({ reset() { S.load = 0; S.fell = 0; turn.v = 0; }, update(h) {
    const x = X(); if (x < 180 || x > 246) return; const p = S.plate, she = a(x - PLATE) < .8 && Y() < 4.4 && P.st !== 'air', it = T.ph === 3 && a(T.x() - PLATE) < .7, l = it ? 1 : she ? .27 : 0; if (it) T.n.y = damp(T.n.y, oy + 3.5 + w0 + p.dy, 14, h); if (l !== S.load) { g.snd(it ? 'groan' : 'creak', { x: ox + PLATE, y: oy + 4, v: it ? .8 : .5 }); if (l < S.load && S.load === 1) S.fell = 1; S.load = l; }
    p.to(0, -.36 * l, it ? .24 : .4); const open = -p.dy / .36, under = x > GRATE - .55 && x < GRATE + .5 && Y() < 4.6; if (!(under && open < S.grate.dy)) S.grate.to(0, open * 1.12, l ? 1.4 : 3.2); wheel(S.grate.dy); turn.v = damp(turn.v, S.grate.v > .05 ? .5 : 0, 7, h);
  } });
  // the drain: first she stoops, then she goes on hands and knees, and something walks over it
  wall(GRATE + .06, 206.2, 3.5 + 1.15, CREST); wall(206.2, 212.3, 3.5 + .82, CREST); wall(212.3, 214.0, 3.5 + 1.2, CREST); { let n = 0; L.ent({ reset() { n = 0; }, update() { const x = X(); if (x < 203 || x > 214) return; const k = Math.floor((x - 204.6) / .95); if (k >= 0 && k < 7 && k >= n) { n = k + 1; const sx = 203.4 + k * 2.0; g.snd('thud', { x: ox + sx, y: oy + CREST, z: -.4, v: .85, r: 30 }); g.shake = Math.max(g.shake, .22); g.fxBurst && g.fxBurst('dust', ox + clamp(sx, x - 1.2, x + 1.6), oy + 4.25, .5); } } }); }
  // ---------------------------------------------------------------- how fast she cares to go
  const pace = [[17, 21, 3.2], [171, 184.4, 2.0], [216.2, 238, 2.05]]; let set = 0; L.ent({ reset() { set = 0; }, update() { const q = pace.find(p => X() > p[0] && X() < p[1]); if (q) { P.maxWalk = q[2]; set = 1; } else if (set) { P.maxWalk = 0; set = 0; } } });
  L.zone('mood', 170.6, 186, { n: 'Walk_Slow', k: .6 }); L.zone('mood', 214.5, 238, { n: 'Walk_Slow', k: .7 }); L.zone('space', 8, 202, { n: 'field' }); L.zone('space', 202, 214, { n: 'tunnel' }); L.zone('space', 214, 236, { n: 'field' });
  // ---------------------------------------------------------------- the wall seen from the other side: the picture turns round while she walks away from it
  let far = 0; L.ent({ reset() { far = 0; S.look = 0; }, update(h) { const x = X(); far = clamp(far + (x > 170.8 && x < 184.4 && Y() < 6 ? h / 3.2 : -h / 2.6), 0, 1); S.look = far; if (far > .001 && !g.camF && x > 150 && x < 215) g.camF = S.cam || (S.cam = c => { const s = smooth(0, 1, S.look); if (s <= 0) return; const E = [P.x + 12.2, oy + 5.7, 11.2], A = [P.x - 11, oy + 6.5, -3.4]; c.eye = v3.lerp(c.eye, E, s); c.at = v3.lerp(c.at, A, s); c.focus = lerp(c.focus, 24, s); c.dof *= 1 - s; c.fov = lerp(c.fov, .55, s); }); if (far <= .001 && g.camF === S.cam) g.camF = null; } });
  // what she turns her head to
  for (const [x0, x1, p] of [[12, 18, [15, 2.6, -5]], [40, 46, [46, 9, -4]], [84, 88, [87.5, 6.5, -2.6]], [114.8, 118, [116.6, 4.2, -1.4]], [124.5, 129.5, [128.6, 5, -1.4]], [140.2, 143.4, [142.6, 4.8, -2]], [148.6, 151.4, [150.9, 5, -2.9]], [151.8, 156, [152.6, 12, -7.6]], [157.6, 160.4, [159.2, 6.5, -1]], [212, 214, [213.1, 4.2, -.85]]]) L.look(x0, x1, p);
  light(L, S); dress(L, S);
}
