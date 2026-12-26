// 9 The Line. A whole train that stands still in the world while the country goes by behind it, and slowly turns grey.
// Every wagon is a moving thing of its own (c09_train.js), everything outside is a belt that runs to the left (c09_land.js), all of it on one speed: T.v
import { Level } from '../game.js'; import { enter, leave } from '../necks.js';
import { v3, quat, lerp, sat, smooth, damp, clamp, noise1, TAU } from '../math.js';
import { Train, X, NOM, BED } from './c09_train.js'; import { land } from './c09_land.js'; import { dress } from './c09_dress.js';

export function line(g, ox, oy) {
  const L = new Level(g, 'The Line', ox, oy, 109), P = g.player; enter(L);
  for (const [x, y, o] of [[1.2, .02], [9.25, .02], [34.9, .02], [60.4, .02], [82.2, X.roof + .02], [111.2, .02], [136.4, .02], [153.4, .02], [169.2, .02], [171.9, .02], [181.0, .02], [218.6, BED + .02, { ry: 1.2 }]]) L.check(x, y, o);
  const T = new Train(L), S = g.flags.line = { T, flap: 0, hand: 0, held: 0, u: 0, lost: 0, vl: 0, free: 0, br: 0, r: 1e3, stop: 0, br14: 0 };
  const px = () => P.x - ox, py = () => P.y - oy, mine = () => g.ci === L.ch, wake = () => g.checks[g.cp].ch === L.ch ? g.checks[g.cp].x - ox : g.checks[g.cp].ch < L.ch ? 0 : 240; S.px = px; S.py = py; S.mine = mine; S.wake = wake;

  // ---------------------------------------------------------------- what bears her
  const wd = { surf: 'wood' }, mt = { surf: 'metal' }, no = { climb: false }, gate = (x0, x1, y0, y1) => { const e = L.body((x0 + x1) / 2, y0, x1 - x0, y1 - y0, { type: 'kinematic', climb: false, hit: 0 }); return { e, on: v => { if (e.b.isActive() !== !!v) e.b.setActive(!!v); } }; };
  L.line([[8, 0], [9.7, 0]], wd); L.solid(8, 8.72, 2.45, 2.95, no); L.solid(8.60, 8.72, .80, 2.45, no); const flap = gate(8.60, 8.72, 0, .80);           // 13: low in its end wall some boards hang on one nail
  L.solid(8.72, 9.05, 2.45, 7, no);
  L.solid(10.5, 12.1, -.12, 0, wd); L.solid(12.1, 13.05, -.12, 1.05, wd); L.line(X.load, { surf: 'soft' }); L.solid(13.05, 13.25, -.12, 2.02, wd); L.solid(31.05, 31.25, -.12, 2.02, wd); L.solid(31.25, 32.1, -.12, 1.05, wd); L.solid(32.1, 33.2, -.12, 0, wd); // 12: timber under a tarpaulin
  L.solid(34.3, 58.4, -.12, 0, wd); L.solid(47.05, 48.25, .92, 1.75, { climb: false, surf: 'soft' }); L.solid(47.05, 48.25, 1.7, 7, no);                  // 11: she goes along its edge, and under what sticks out
  L.solid(59.4, 85.0 - 1.0, -.12, 0, wd); L.solid(60.3, 60.42, 2.05, 5, no); L.solid(60.42, 80.0, X.ceil, X.roof, mt); L.solid(78.5, 79.85, X.roof, X.roof + 1.12, no); L.solid(81.1, 84.0, X.ceil, X.roof, mt); L.solid(81.85, 82.0, 0, X.ceil, no); // 10: the bunks, a hatch, the roof
  L.ladder(81.1, 0, X.roof, 1, { top: [81.1, X.roof, 'metal'], art: 0, off: 0 });
  L.solid(85.1, 108.3, X.roof - .14, X.roof, mt); L.solid(85.1, 85.25, -.12, X.roof - .14, no); L.solid(108.15, 108.3, -.12, X.roof - .14, no); L.solid(108.3, 109.5, -.12, 0, wd); // 9: tall and shut
  L.solid(110.4, 121.3, -.12, 0, mt); L.solid(122.5, 134.2, -.12, 0, mt);                                                                     // 8: a tank, the board along its side, and where the board is gone
  L.solid(135.2, 155.6, -.12, 0, wd);                                                                                                        // 7: nothing on it but ropes
  L.solid(156.5, 167.4, -.12, 0, wd);                                                                                                        // 14
  L.solid(168.3, 179.3, -.12, 0, wd); const back = gate(168.18, 168.3, -.1, 3.2); L.solid(170.6, 170.72, 2.05, 5, no); L.solid(170.72, 178.0, X.ceil, 3.3, no); L.solid(177.9, 178.02, 2.05, 5, no); // the guard's van
  L.solid(180.2, 181.6, -.12, 0, mt); L.solid(181.6, 182.5, -.12, 1.0, mt); L.line(X.coal, { surf: 'gravel' }); L.solid(182.5, 182.7, -.12, 1.75, mt); L.solid(190.6, 190.8, -.12, 1.55, mt); L.solid(190.8, 216.0, -.12, 0, mt); L.solid(191.6, 195.6, 2.5, 4, no); // tender, cab, the board along the boiler
  L.solid(216.0, 216.6, BED - .5, -.76, mt); L.solid(215.9, 216.0, BED - .5, -.12, no); const front = gate(216.0, 216.12, 0, 3.2);
  L.line([[8.72, BED], [216.6, BED]], { surf: 'gravel' }); L.line([[216.6, BED], [219.6, BED], [221.6, -1.22], [224.4, -.62], [227.4, -.16], [229.6, 0], [232, 0]], { surf: 'gravel' });
  leave(L);

  // while she is on the train nothing else is drawn, neither the neighbours nor the still things of this chapter: all she sees moves
  L.ent({ always: 1, update() { const s = mine() && S.ext && px() < 233 ? L.ch : undefined; if (s !== undefined) { g.solo = s; g.bare = S.stop && px() > 216.9 ? 0 : 1; this.on = 1; } else if (this.on) { this.on = 0; g.solo = undefined; g.bare = 0; } } });

  // ---------------------------------------------------------------- how it feels to be up there
  L.zone('space', 0, 8.7, { n: 'wagon', tone: 0 }); L.zone('space', 8.7, 60.4, { n: 'field', far: 0 }); L.zone('space', 60.4, 81.9, { n: 'wagon', y1: X.ceil + .1, tone: 0 }); L.zone('space', 170.7, 178, { n: 'wagon', tone: 0 }); L.zone('space', 60.4, 170.7, { n: 'field', far: 0 }); L.zone('space', 178, 232, { n: 'field', far: 0 });
  L.zone('squeeze', 158.8, 166.3, { y0: -.5, y1: 1.5, yaw: Math.PI }); L.zone('mood', 60.6, 81.8, { n: 'Walk_Slow', k: .7, y1: 2 }); L.zone('mood', 110.6, 134, { n: 'Walk_Feel', k: .8 }); L.zone('mood', 196, 215.6, { n: 'Walk_Feel', k: .6 }); L.zone('mood', 13, 31, { n: 'Walk_Tired', k: .7, y0: 1.5 }); L.zone('mood', 81, 108.3, { n: 'Walk_Tired', k: .8, y0: 2.4 }); L.zone('mood', 216.8, 239, { n: 'Walk_Tired', k: .4 });
  // where she walks on the outside, and how fast the wind lets her. [x0, x1, z, top speed]
  const side = [[34.6, 58.1, 1.02, 2.75], [110.9, 133.7, 1.52, 2.3], [156.9, 167.0, 1.50, 1.5], [195.4, 215.2, 1.50, 2.6]], gale = g => { const x = px(), y = py(), v = T.v / NOM; return !mine() || x < 9 ? 0 : v * (y > 1.4 ? 1 : x > 60.3 && x < 82 || x > 170.6 && x < 178 ? 0 : x > 191 && x < 195.5 ? .2 : .55); };
  if (g.hero && !g.hero.gale0) { const h = g.hero, st = h.stance; h.gale0 = 1; h.gale = 0; h.stance = function (...a) { st.apply(this, a); const w = this.gale * P.face; if (Math.abs(w) > .01) { this.bend(w * 11); this.add('neck', w * 3); this.add('head', w * 5, 0, 0); this.add('uarmL', 0, 0, Math.abs(w) * 7); this.add('uarmR', 0, 0, -Math.abs(w) * 7); } }; } // she bends into the wind of the train
  L.ent({ g9: 0, reset() { P.zt = 0; }, update(h) {
    if (!mine()) return; const x = px(), y = py(); let z = 0, w = 0; for (const [a, b, d, m] of side) { const k = smooth(a - .55, a + .55, x) * (1 - smooth(b - .55, b + .55, x)); if (y < 1.5 && k > 0) { z = k * d; if (k > .5) w = m; } }
    if (x > 157 && x < 167 && S.bulge) z += S.bulge(x) * .8; P.zt = damp(P.zt || 0, P.st === 'climb' || P.st === 'ladder' ? 0 : z, 14, h); P.z = Math.abs(P.zt) < .002 ? 0 : P.zt / Math.exp(-7 * h); // the player's own damping comes after this and brings it back to where it should be
    const roof = y > 1.4 && x > 9 && x < 190; P.maxWalk = roof ? (P.st === 'ground' ? 2.6 : 0) : w ? lerp(3, w, T.v / NOM) : x > 60.6 && x < 80.6 ? 2.75 : x > 216.6 && x < 240 ? 2.9 : 0; if (x > 81.2 && x < 108.4 && y > 2.4 && P.I && P.I.crouch) { this.lie = (this.lie || 0) + h; P.lowT = .45; if (this.lie > .30) P.crT = .18; } else this.lie = 0; // on a roof she does not crouch, she lies down on it
    // stepping down off a load or a roof without jumping, the wind holds her back enough to land on the platform and not in the gap behind it
    if (P.st !== 'air') this.up = 0; else { if (P.vy > .5) this.up = 1; if (!this.up && y > .02) for (const [a, b] of [[30.9, 32.65], [107.9, 108.95]]) if (x > a && x < b + .3) { const G = 20, v = Math.max(0, (b - x) / Math.max(.05, (P.vy + Math.sqrt(P.vy * P.vy + 2 * G * y)) / G)); if (P.vx > v) { P.vx = lerp(P.vx, v, 1 - Math.exp(-12 * h)); P.body.setLinearVelocity({ x: P.vx, y: P.body.getLinearVelocity().y }); } } }
    this.g9 = damp(this.g9, gale(), 3, h); if (g.hero) g.hero.gale = this.g9;
  } });

  // ---------------------------------------------------------------- the run of the train: one speed, everything hangs on it
  L.ent({ always: 1, reset() { const w = wake(); S.stop = w > 217 ? 1 : 0; S.br = S.stop; S.r = S.stop ? 0 : 1e3; T.v = S.stop ? 0 : NOM; T.k = 0; }, update(h) {
    if (!mine()) { T.show(false); return; } T.show(true); const x = px(), st = g.flags.station; if (st && st.in !== 2) { st.in = 2; st.hunt = 0; } for (const n of g.npcs) if (n.ch === L.ch - 1) n.hide = true; /* she may also wake here without having run: then nobody at the station is after her either */
    if (!S.br && x > 191.0 && x < 240) { S.br = 1; S.r = 72; g.snd('brake', { x: P.x + 14, y: P.y, v: .30, r: 120 }); }
    T.want = x > 92 && x < 106 && py() > 2 ? 10.5 : NOM + .8 * noise1(T.t * .11); if (S.br && !S.stop) { T.v = Math.min(T.v, Math.max(.12, Math.sqrt(2 * 1.09 * S.r))); S.r -= T.v * h; if (S.r <= 0) { S.r = 0; S.stop = 1; S.tStop = 0; T.v = 0; T.jolt = 1; g.shake = .5; g.snd('couple', { x: P.x + 3, y: P.y, v: .8 }); g.snd('hiss', { x: P.x + 4, y: P.y, v: 1 }); } } else if (!S.stop) T.v = damp(T.v, T.want, .5, h); else S.tStop = (S.tStop || 0) + h;
    T.kt = x > 90.5 && x < 105 && py() > 2 && !S.arch ? 1 / 78 : 0; T.k = damp(T.k, T.kt, T.kt ? .55 : 1.1, h); T.step(h, S);
  } });
  L.ent({ reset() { front.on(!S.stop); }, update() { front.on(!S.stop); } });

  const M = S.M = land(L, S, T);

  // ---------------------------------------------------------------- 13: ten seconds of nothing, and boards that give
  // The train goes under something as she comes out: in that blink of black the open doll's house is changed for a shut wagon
  L.ent({ reset() { S.flap = 0; S.out = S.ext = wake() > 9 ? 1 : 0; flap.on(S.out); this.c = 0; }, update(h) { const x = px(); if (!mine()) return; const near = !S.out && P.crawl && x > 7.9 && x < 9.0; S.flap = damp(S.flap, near ? smooth(7.95, 8.45, x) * (1 - smooth(8.75, 9.0, x) * .6) : 0, near ? 9 : 5, h); if (near && !this.c) { this.c = 1; g.snd('creak', { x: ox + 8.6, y: .4, v: .5 }); } if (!S.out && x > 9.08) { S.out = 1; this.c = 0; flap.on(1); g.snd('woodhit', { x: ox + 8.6, y: .4, v: .7 }); M.blink(() => { S.ext = 1; S.fill(); }); } } });

  // ---------------------------------------------------------------- bridges. Each is told by a whistle, then a lamp and hanging cords that show how low it is, then it comes
  const hit = why => { if (P.dead || g.god) return; P.kill('caught'); g.shake = 1; g.fadeTo(1, 12, 0); g.snd('metalhit', { v: .5 }); }; S.hit = hit;
  L.trig(9.35, 9.9, () => M.bridge('first', 28)); L.trig(18.2, 24, () => M.bridge('girder', 68), { y0: 1.5 }); L.trig(86.6, 92, () => M.bridge('truss', 66), { y0: 2 }); L.trig(98.8, 106, () => { S.arch = 1; M.bridge('arch', 120); }, { y0: 2 }); L.ent({ reset() { S.arch = 0; } });

  // she must not come down between two wagons
  L.ent({ update() { const x = px(); if (!mine() || P.dead || x < 9.4 || x > 215.8 || py() > -.62) return; P.kill('caught'); g.fadeTo(1, 14, 0); g.snd('trainby', { v: .5 }); g.shake = .8; } });

  // ---------------------------------------------------------------- 14. It breathes
  const hx = 162.0, br = S.breath = { t: 0, a: 0, hold: 0, v: 0 }; S.hx = hx;
  L.ent({ reset() { br.t = 0; br.a = 0; br.hold = 0; S.hand = 0; S.shut = 0; S.near = 0; S.done14 = 0; S.held = 0; }, update(h) {
    const x = px(); br.hold = damp(br.hold, S.held > .1 ? 1 : 0, S.held > .1 ? 2.2 : .5, h); br.t += h * (1 - br.hold) / 4.3; const u = br.t % 1, up = smooth(0, .42, u) * (1 - smooth(.50, .98, u)); br.v = (up - br.a) / Math.max(h, 1e-4); br.a = up * (1 - br.hold * .25) + br.hold * .22;
    if (!mine()) return; const f = Math.floor(br.t * 2); if (f !== this.f) { this.f = f; const d = Math.abs(x - 162); if (d < 26 && S.lost < 60) g.snd(f % 2 ? 'groan' : 'creak', { x: ox + clamp(x, 158, 166) - S.lost, y: oy + 1.4, z: .8, v: (f % 2 ? .16 : .22) * sat(1.4 - d / 24), r: 30, pr: f % 2 ? .62 : .7 }); }
    // the hand. It comes when she is near, and waits. If she stops by it, it closes again and goes in; if she only passes, it stays open
    const d = Math.abs(x - hx), still = d < .85 && Math.abs(P.vx) < .15 && P.st === 'ground'; if (S.held > 0 && P.st !== 'use') { S.held = 0; S.shut = Math.max(S.shut, .3); S.near = 9; }
    S.near = still ? S.near + h : S.near > 1.6 ? S.near : Math.max(0, S.near - h); if (S.near > 1.7 && S.held <= 0) S.shut = Math.min(1, S.shut + h * .42); const out = x > 159.2 && x < 190 ? 1 : 0; const cl = S.hand > .35 && Math.abs(x - hx) < .95 && !S.free && P.sq ? 1 : 0; if (cl !== (this.cl || 0)) { this.cl = cl; if (cl) g.camO = { fx: ox + hx - .06, tz: 1.1, yaw: .62, d: 2.45, h: .16, ty: .98, lead: 0, dof: .55 }; else if (!S.free) g.camO = null; g.camRate = cl ? .75 : 1.0; } S.hand = damp(S.hand, out * (1 - smooth(.55, 1, S.shut)), out && S.shut < .5 ? 1.1 : 1.6, h);
  } });
  const take = L.use(hx + .02, .8, null, { r: .5, hand: [hx + .06, 1.02, 1.36], dur: 1.1, hold: h => { if (S.shut < .4 || S.held > 0) S.held += h; } }); L.ent({ update() { take.off = !(S.hand > .7 && S.shut < .25) && P.st !== 'use'; } });
  // both hands on the slats while she goes along
  L.ent({ update() { const x = px(); if (!mine() || P.sq == null || !(x > 157.5 && x < 166.4)) { if (this.on) { this.k = damp(this.k, 0, 6, 1 / 60); if (this.k < .03) { P.hands = null; this.on = 0; } else for (const s of ['L', 'R']) P.hands[s].w = this.k; } return; } if (P.st !== 'ground') return; if (!this.on) this.k = 0; this.on = 1; this.k = damp(this.k, 1, 2.6, 1 / 60); const q = (s, o) => { const st = .52, c = (Math.floor((x + o) / st) + .5) * st - o * .2, k = smooth(.0, .22, ((x + o) / st) % 1), pc = c - st * (1 - k), H = 1.18 + (s > 0 ? .10 : 0) + (s > 0 ? .26 : .16) * Math.exp(-Math.pow((pc - 162.02) / .30, 2)); return [ox + pc + s * .20, oy + H + .05 * Math.sin(k * Math.PI), 1.29 + (S.bulge ? S.bulge(pc) : 0) + .06 * Math.sin(k * Math.PI)]; }, w = this.k; P.hands = { L: { p: q(-1, 0), w }, R: { p: q(1, .26), w } }; } });

  // ---------------------------------------------------------------- letting go
  const pin = L.use(168.86, .15, null, { r: .6, hand: [168.42, .52, .22], dur: 1.0, hold: h => { if (S.free) return; const sl = T.slack(); S.u = clamp(S.u + h * (sl > .5 ? .55 : .04), 0, 1); if (Math.random() < h * 3 * (1 - sl)) g.snd('creak', { x: ox + 168.4, y: .4, v: .25 }); if (S.u >= 1) { S.free = 1; S.tf = 0; g.shake = .45; g.snd('couple', { x: ox + 168, y: .3, v: 1 }); g.snd('chainrun', { x: ox + 168, y: .3, v: .4 }); g.snd('hiss', { x: ox + 168, y: 0, v: .9 }); T.jolt = .6; } } });
  L.ent({ reset() { const w = wake(); S.u = S.free = w > 170 ? 1 : 0; S.lost = S.free ? 400 : 0; S.vl = 0; S.tf = S.free ? 99 : 0; back.on(S.free); this.look = 0; }, update(h) {
    pin.off = S.free; back.on(S.free); if (!mine()) return; const x = px(); if (S.free) { S.tf += h; S.vl = Math.min(T.v * .8, S.vl + h * (.55 + S.vl * .10)); if (S.lost < 400) S.lost += S.vl * h; if (P.st === 'use' && P.useI === pin && S.tf > .5) P.set('ground'); } else S.u = Math.max(0, S.u - (P.st === 'use' ? 0 : h * .3));
    const w = !!S.free && S.tf < 60 && x < 169.7 && x > 168; if (w !== !!this.look) { this.look = w; if (w) g.camO = { fx: ox + 167.6, tz: 2.4, yaw: 1.14, d: 6.3, h: .55, ty: 1.15, lead: 0, roll: 0, dof: .3 }; else g.camO = null; g.camRate = w ? .8 : 2.4; }
  } });

  dress(L, S, T, M);
  return L;
}
