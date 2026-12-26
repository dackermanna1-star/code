// The City Kneels. The streets of the beginning, down the middle of the road. Nothing here can stop her, and nobody tries.
import { Level } from '../game.js';
import { enter, leave } from '../necks.js';
import { quat, v3, clamp, damp, lerp, sat, smooth, noise1, TAU } from '../math.js';
import * as D from './c17_dress.js';
export function city(g, ox, oy) {
  const L = new Level(g, 'The City Kneels', ox, oy, 117), P = g.player, S = g.flags.city = {}, X = () => P.x - ox, V = (x, y) => ({ x, y }); L.check(1.2, .02); enter(L); L.power(8.5, 3); L.zone('space', 8, 272, { n: 'street' });
  // ---------------------------------------------------------------- ground. The pit is where the underpass was; the dip is the bed of a piece of road
  L.line([[8, 0], [56, 0], [56, -9]], { surf: 'asph' }); L.line([[81, -9], [81, 0], [97.0, 0], [97.8, -.5], [108.2, -.5], [109, 0], [272, 0]], { surf: 'asph' }); L.solid(56, 81, -11, -9.4, { surf: 'conc' }); L.trig(56.1, 80.9, () => { if (!P.dead) P.kill('fall'); }, { y0: -40, y1: -5.2 }); D.ground(L);
  // ---------------------------------------------------------------- 1. a bus across the road. It goes up, and it stays there
  L.check(24, .02); S.bus = L.body(33.2, .02, 2.5, 3.0, { mass: 8200, surf: 'metal', hit: 'metal', climb: false, tk: { r: 10, a: 0, v: 2.7, box: [31.8, 34.6, 1.5, 7.2] }, mesh: D.busMesh });
  // ---------------------------------------------------------------- 2. the pit: what fell into it comes up again when it is asked
  L.check(52.5, .02); const lift = (x, w, h, m, y0, mesh, v) => { let e = null; e = L.body(x, y0, w, h, { mass: m, surf: 'metal', hit: 'metal', climb: true, fixR: 1, held: 1, tk: { r: 14, a: 0, v, box: [x, x, y0 + h / 2, -h / 2 - .04], off_: (G, q) => { if (q.b.getPosition().y - oy > -h / 2 - .5) { q.off = 1; q.hp = [ox + x, oy - h / 2 - .04]; } } }, mesh, onReset: () => { e && (e.d.tk.off = 0); } }); return e; }; // once it is level with the street it is a bridge, and stays one
  S.a = lift(58.9, 4.3, 1.36, 1300, -6.6, D.carA, 3.4); S.b = lift(65.0, 4.5, 1.36, 1500, -7.0, D.carB, 3.4); S.tram = lift(74.6, 11.2, 2.9, 9000, -8.9, D.tramMesh, 3.2);
  // waking on the far side, they hang where she left them; waking on this side they lie where they fell
  // ---------------------------------------------------------------- 3. a line of shields. One after another they put them down
  L.check(84.4, .02); const line = D.shields(L); L.ent({ reset() { S.kneel = -1; line(0, -1); }, update(h) { const x = X(); if (S.kneel < 0 && x > 84.9 && x < 260) { S.kneel = 0; g.snd('huh', { x: ox + 91, y: oy + 1.4, v: .6 }); } if (S.kneel >= 0) S.kneel += h; if (x > 40 && x < 150) line(h, S.kneel); } });
  // ---------------------------------------------------------------- 4. a piece of the road, and those who kneel on it
  S.slab = L.body(103, -.5, 10.2, 2.4, { type: 'kinematic', surf: 'asph', hit: null, climb: false, see: 1, float: 0, tk: { r: 9, a: 0, m: 9000, v: 1.7, box: [103, 103, .7, 6.2], stay: 1 } }); { const show = D.slabPeople(L); let last = 0; L.ent({ update(h) { const y = S.slab.b.getPosition().y - oy + .7 - 1.4; /* how far it is up */ if (X() > 60 && X() < 170) { show(y, h); if (y > .3 && last <= .3) { g.snd('groan', { x: ox + 103, y: oy, v: .9 }); g.snd('rock', { x: ox + 98, y: oy, v: .8 }); g.shk = Math.max(g.shk || 0, .4); } } last = y; } }); }
  // ---------------------------------------------------------------- 5. a flight of stairs, taken out of a house; and up on what is left of the overpass
  L.check(114.5, .02); { const w = 10.4, y1 = 4.6; S.stair = L.body(124.6, 7.6, w, y1, { type: 'kinematic', poly: [[-w / 2, -y1 / 2], [w / 2, -y1 / 2], [w / 2, y1 / 2], [w / 2 - .25, y1 / 2], [-w / 2, -y1 / 2 + .06]], surf: 'conc', hit: null, climb: false, float: 0, see: 1, tk: { r: 13, a: 0, m: 9000, v: 3.0, box: [124.6, 124.6, y1 / 2 - .02, 12], stay: 1 }, mesh: D.stairMesh }); L.solid(129.8, 132, 0, 4.58, { surf: 'conc', climb: false }); L.line([[129.8, 4.6], [150.4, 4.6], [166.2, 0]], { surf: 'asph' }); let last = 9; L.ent({ update() { const y = S.stair.b.getPosition().y - oy - y1 / 2; if (y < .05 && last >= .05) { g.snd('stonegrind', { x: ox + 121, y: oy, v: 1 }); g.snd('thud', { x: ox + 121, y: oy, v: 1 }); g.shk = Math.max(g.shk || 0, .35); } last = y; } }); }
  L.check(134, 4.62);
  // ---------------------------------------------------------------- 6. a child in a denim jacket, who does not kneel
  L.check(168.4, .02); { const c = S.child = D.child(L, 178.6, -1.15); L.zone('mood', 166, 190, { n: 'Walk_Slow', k: .5 }); L.ent({ reset() { c.head = [0, 0]; }, update(h) { const x = X(); if (x < 140 || x > 230) return; const d = P.x - c.x, a = Math.atan2(d, 1.15 + 0) * 57.3; /* the head comes round with her, further than a head does */ c.head = [2, clamp(a, -78, 78)]; void h; } }); }
  // ---------------------------------------------------------------- 7. the tower with the lit window
  L.check(192, .02); { const T = D.TOWER; S.floor = L.body((T.x0 + T.x1) / 2, 0, T.x1 - T.x0, 2.9, { type: 'kinematic', surf: 'conc', hit: null, climb: false, float: 0, tk: { r: 9, a: 0, m: 9000, v: 1.5, box: [(T.x0 + T.x1) / 2, (T.x0 + T.x1) / 2, 1.45, 6.2], stay: 1 } }); const open = D.tower(L); let d0 = 0; L.ent({ reset() { d0 = 0; open(0, 0, true); }, update(h) { const x = X(); if (x < 150) return; const d = S.floor.b.getPosition().y - oy - 1.45; open(d, h); if (d > .06 && d0 <= .06) { g.snd('collapse', { x: ox + 212, y: oy + 4, v: .8 }); g.snd('groan', { x: ox + 212, y: oy + 6, v: 1 }); g.shk = Math.max(g.shk || 0, .6); } d0 = d; } }); }
  L.check(236.5, .02);
  // things that are only there to be lifted, because she can
  for (const [x, w, h, m, mesh] of [[44.2, 1.9, .86, 90, D.benchMesh], [115.4 - 4.6, .95, .95, 60, D.binMesh], [186.4, 1.02, 1.0, 160, D.stoveMesh], [246, 1.9, .86, 90, D.benchMesh]]) L.body(x, .02, w, h, { mass: m, surf: 'metal', hit: 'metal', mask: 3, z: -1.5, climb: false, see: 1, tk: { r: 8, a: 0, pri: -1 }, mesh });
  leave(L); D.light(L, S);
}
