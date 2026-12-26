// The Baths. A dream; then a shelter on the floor of a drained swimming bath, at night, and the way out of it: under the torch, behind the curtains, under the table, past the steam, up the coal chute.
import { Level } from '../game.js';
import { leave } from '../necks.js';
import { hunter } from '../threat.js';
import { quat, damp, lerp, sat, smooth } from '../math.js';
import * as D from './c01_dress.js';
export const ROWX = i => 12.4 + i * 2.9; // the beds nearest her path, the ones she can hide behind
export function baths(g, ox, oy) {
  const L = new Level(g, 'The Baths', ox, oy, 101), k = L.k, P = g.player, S = g.flags.baths = {}; const X = () => P.x - ox;
  // ---------------------------------------------------------------- the dream: x -100..-40, a wood that does not come nearer
  L.check(-86, .15); const dream = D.dream(L); L.solid(-101, -99, -2, 9, { climb: false }); L.solid(-38, -36, -2, 9, { climb: false }); L.zone('mood', -100, -40, { n: 'Walk_Slow', k: .9 }); L.zone('space', -100, -40, { n: 'forest' });
  const low = L.sound('pad_low', -70, 3, -30, { v: 0, r: 200 }), man = L.npc({ x: -60, y: 0, z: .1, yaw: Math.PI / 2, clip: 'Idle', tint: [.05, .05, .055, 1] }); man.hide = true; let hand = 0; man.hands = (N, r) => { if (hand > 0) r.ik('uarmR', 'farmR', 'handR', [P.x - .02, P.y + 1.10, .13], [-.3, -1, .4], smooth(0, .5, hand)); };
  L.ent({ reset() { man.hide = true; hand = 0; S.woke = 0; low.v = 0; }, update(h) {
    const x = X(); if (x > -30) { low.v = 0; P.maxWalk = P.maxWalk === 1.45 ? 0 : P.maxWalk; return; } P.maxWalk = 1.45; const u = sat((x + 86) / 32); low.v = lerp(.13, .55, u); dream.at(P.x - ox, u, g.t);
    if (x > -53 && !S.woke) { S.woke = 1; man.hide = false; man.x = P.x - .62; man.y = P.y; man.yaw = Math.PI / 2; hand = .001; g.snd('gasp', { v: .7 }); let gone = 0; g.cine = { t: 0, fn(t, h) { hand += h * 5; man.x = P.x - .60; if (t > .42 && !gone) { gone = 1; g.fade[3] = 1; g.fadeTo(1, 60); g.snd('notice', { v: .6 }); } if (t > 2.2) { man.hide = true; return false; } return { x: t < .1 ? .3 : 0 }; }, then: wake }; }
  } });
  // she wakes on a cot: the torch goes over her once while she lies still, and so shows how it is done
  function wake() {
    P.reset(ox + 8.3, oy + .02, 1); g.csReset = 1; g.fade[3] = 1; g.fadeTo(1, 60); P.set('scene'); P.sceneHips = 'free'; P.scenePlant = 0; P.sceneYaw = Math.PI / 2; P.sceneKey = 'lie'; P.sceneBlend = .02; let T = 0; const LIE = 4.6, SIT = 6.1, FEET = 7.0, UP = 8.6; P.z = -.62; S.lie = 1; g.csReset = 1; W.x = 24; W.dir = -1;
    P.scene = (H, p, dt) => { const r = H.r, q = H.p; T += dt; if (T < SIT) { r.sample('GetUpBack', T < LIE ? .02 + .012 * Math.sin(T * 1.4) : (T - LIE) * .34, q); q.h[1] = (q.h[1] || 0) + .40; P.sceneYaw = Math.PI / 2; } else if (T < UP) { P.sceneKey = 'sit'; P.sceneBlend = .75; r.sample('Sitting_Exit', .02 + .03 * Math.sin(T), q); P.sceneYaw = .25; q.h[1] = (q.h[1] || 0) + .02; H.add('neck', 14 * smooth(SIT, SIT + .8, T)); H.add('head', 10 * smooth(SIT, SIT + .8, T)); } else { P.sceneYaw = .35; r.sample('Sitting_Exit', Math.min(1.0, (T - UP) * .85), q); } P.z = lerp(-.62, 0, smooth(UP - .2, UP + 1.0, T)); };
    g.cine = { t: 0, fn(t) { if (t > .9 && !this.f) { this.f = 1; g.fadeTo(0, .42); } if (t > UP + 1.15) { P.z = 0; P.scene = null; P.sceneYaw = undefined; P.sceneHips = null; P.sceneKey = ''; S.lie = 0; P.set('ground'); return false; } return {}; } };
  }
  // ---------------------------------------------------------------- the pool: x 4..56, floor 0 falling to -1.6
  L.check(9.6, .02); L.solid(1, 4, -4, 1.5, { climb: false }); L.solid(1, 2, 1.5, 12, { climb: false }); L.line([[4, 0], [38, 0], [47, -1.6], [56, -1.6]], { surf: 'tile' }); L.zone('space', 2, 66, { n: 'bath' });
  D.pool(L); L.water(45.6, 56, -1.47, -1.62, { z0: -7.2, z1: 5, amp: .12, flow: .1, dens: .5 });
  for (let i = 0; i < 9; i++) L.zone('hide', ROWX(i) - .92, ROWX(i) + .92, { y1: 2 });
  // the man with the torch, on the edge of the pool
  const wl = L.spot([30, 2.75, -9.2], [30, 0, -.4], 19, 9.5, 620, [1, .84, .58], { vol: .15, soft: .004, inn: .5, pri: 6 }), wn = L.npc({ x: 44, y: 1.5, z: -9.4, yaw: Math.PI / 2, clip: 'Walk', tint: [.16, .165, .18, 1], far: 60 }), W = S.W = { x: 44, dir: -1, t: 0, wait: 0, n: wn, gone: 0, st: 0 };
  const wat = L.watcher(wl, t => { const s = W.wait > 0 ? 1.9 : 1, q = W.trol ? S.trolley.b.getPosition().x : null; return [q ?? ox + W.x + W.dir * 1.3 * (W.wait > 0 ? .4 : 1) + Math.sin(t * .8 * s) * 1.0, oy + (W.x > 44 ? -.6 : 0), -.35 + .45 * Math.sin(t * .57)]; }, { tol: .34, hidden: () => S.lie || (P.crouch && g.zoneAt('hide', P.x, P.y)) || X() > 56 || X() < 9 });
  L.ent({ reset() { W.x = 44; W.dir = -1; W.wait = 0; W.gone = 0; W.st = 0; }, update(h) {
    const out = X() > 57; if (out) W.gone = 1; wat.on = !W.gone; wn.hide = X() < -30 || W.gone > 0 && W.x < 5; const a = W.gone ? 3 : 14.5, b = X() > 40 ? 51 : 45; let v = 0; if (W.wait > 0) { W.wait -= h; if (W.wait <= 0) W.dir *= -1; } else { v = W.gone ? 1.5 : 1.28; W.x += W.dir * v * h; if (W.dir < 0 ? W.x < a : W.x > b) W.wait = 2.1; }
    wn.x = ox + W.x; wn.y = oy + 1.5; wn.yaw = W.dir * Math.PI / 2 * (W.gone ? 1 : .72) + (W.gone ? 0 : (W.dir < 0 ? .0 : .0)); wn.clip = v ? 'Walk' : 'Wait_A'; wn.vx = v * W.dir; if (v) wn.rate = wn.natural ? v / wn.natural('Walk') : 1; else wn.rate = 1; const s = Math.floor(W.x / .66); if (s !== W.st && v) { W.st = s; g.snd('step', { k: 'walk', surf: 'tile', x: wn.x, y: wn.y, z: -9, v: 1.2 }); if (s % 5 === 0) g.snd('keys', { x: wn.x, y: wn.y, z: -9, v: .5 }); }
    wl.p = [wn.x + W.dir * .36, wn.y + 1.28, -9.0];
  } });
  wn.hands = (N, r) => { const p = wl.p, s = W.dir > 0 ? 'L' : 'R'; r.ik('uarm' + s, 'farm' + s, 'hand' + s, [p[0], p[1], p[2]], [0, -1, .3], 1); }; const torch = L.dyn(D.torch, [0, 0, 0]); L.ent({ update() { torch.hide = wn.hide; torch.em = wat.on ? 1 : 0; torch.set([wl.p[0], wl.p[1], wl.p[2]], quat.between([1, 0, 0], wl.d)); } });
  // a cat, asleep on the last bed until the light finds it
  D.cat(L, S, W);
  // the deep end: a laundry trolley, and a ladder without its rungs
  L.check(48.2, -1.58); L.solid(56, 66, -5, 1.5, { surf: 'tile' }); S.trolley = L.body(51.2, -1.6, 1.15, .98, { mass: 58, grab: 1, surf: 'metal', hit: 'metalhit', sp: 1.35, drag: 'scrapeM', mesh: D.trolley, climb: undefined }); { const z = L.zone('hide', 50.4, 52); L.ent({ update() { const x = S.trolley.b.getPosition().x; z.x0 = x - .85; z.x1 = x + .85; } }); }
  // ---------------------------------------------------------------- poolside and the changing cubicles, floor 1.5
  L.solid(65.9, 66.15, 1.5 + 2.1, 16, { climb: false }); D.side(L); L.check(68.2, 1.52); L.line([[66, 1.5], [139, 1.5]], { surf: 'tile' }); L.zone('space', 66.2, 98, { n: 'stairs' }); L.solid(66, 98, 4.2, 5, { climb: false }); D.cubicles(L, S); L.solid(90.4, 93.4, 1.5 + .80, 4.3, { climb: false });
  // ---------------------------------------------------------------- laundry
  L.solid(97.9, 98.1, 3.6, 7, { climb: false }); L.solid(98, 138, 6.2, 7, { climb: false }); L.zone('space', 98.1, 137.9, { n: 'warehouse' }); D.laundry(L, S); L.check(107, 1.52);
  const sh = L.npc({ x: 118, y: 1.5, z: -3.9, yaw: -Math.PI / 2, clip: 'Walk', tint: [.1, .1, .1, 1], far: 40 }); let sx = 119; L.ent({ reset() { sx = 119; sh.hide = false; }, update(h) { if (X() > 100.5 && sx > 98.6) { sx -= 1.05 * h; const b = Math.floor(sx / .68); if (b !== sh.b) { sh.b = b; g.snd('step', { k: 'walk', surf: 'tile', x: ox + sx, y: oy + 1.5, z: -4, v: 1 }); } } sh.hide = sx <= 98.6 || X() < 90; sh.x = ox + sx; sh.vx = X() > 100.5 ? -1.05 : 0; sh.clip = X() > 100.5 ? 'Walk' : 'Wait_B'; sh.rate = sh.natural && sh.clip === 'Walk' ? 1.05 / sh.natural('Walk') : 1; } });
  L.zone('hide', 112.3, 114.1, { y1: 4 }); L.zone('hide', 117.3, 123.7, { deep: 1, y1: 3 }); L.solid(117.5, 123.5, 1.5 + .80, 1.5 + .93, { climb: false, see: 1 });
  S.wk = hunter(L, { x: 121, y: 1.5, z: .95, face: 1, beat: [115.4, 130.5], reach: [100, 137], wait: 2.6, walk: 1.0, r: 7, surf: 'tile', climb: 0, tint: [.34, .35, .36, 1] });
  // ---------------------------------------------------------------- boiler room, floor 0
  L.solid(137.9, 138.15, 3.6, 9, { climb: false }); L.check(139.3, 1.52); L.line([[139, 1.5], [141.8, 0], [181, 0], [184.2, .9], [187, 1.35], [189.4, 1.35]], { surf: 'conc' }); L.zone('space', 138.2, 189, { n: 'warehouse' }); L.solid(138, 189.4, 7.0, 8, { climb: false });
  const jet = (x, dir) => { const e = L.body(x, 0, .7, 6.5, { type: 'kinematic', climb: false, mask: 4, hit: null, float: 0, see: 1 }), at = on => e.b.setPosition({ x: ox + x, y: oy + 3.25 - (on ? 0 : 60) }); /* stops her, not the tub */ return { e, x, k: 1, dir, set: at, fx: L.fxe('steam', dir ? [x, .05, -.1] : [x, 1.3, -1.15], { v: dir ? [0, 4.2, 0] : [0, .7, 3.0], rate: 46, s: .10, gs: .95, life: 1.0, a: .34, c: [.10, .108, .11] }), st: L.sound('torrent', x, 1.2, -.6, { v: .5, r: 11 }) }; };
  const J = S.J = [jet(156.2, 0), jet(166.3, 1), jet(171.6, 0)]; S.v = [0, 0]; const wheels = [D.valve(L, 152.9, 1.15), D.valve(L, 169.0, 1.15)];
  [152.9, 169.0].forEach((x, i) => { const q = wheels[i]; L.use(x - .28, 0, () => { }, { r: .75, dur: .8, hand: [x, 1.15, -.55], hold: h => { q.on = .1; q.a -= h * (S.v[i] < 1 ? 2.6 : 0); S.v[i] = Math.min(1, S.v[i] + h / 1.5); if (S.v[i] >= 1) q.hold = 6.2; if (Math.random() < h * 3) g.snd('creak', { x: ox + x, y: oy + 1, v: .4 }); }, rim: () => ({ x: ox + x, y: oy + 1.15, z: -.55, r: .19, a: q.a }) }); });
  L.check(159.4, .02); S.tub = L.body(162.2, 0, 1.25, .84, { mass: 92, grab: 1, surf: 'metal', hit: 'metalhit', sp: 1.15, drag: 'scrapeM', mesh: D.tub });
  L.ent({ reset() { S.v[0] = S.v[1] = 0; wheels.forEach(q => { q.hold = 0; q.a = 0; }); J.forEach(j => j.k = 1); }, update(h) {
    for (let i = 0; i < 2; i++) { const q = wheels[i]; q.on = Math.max(0, (q.on || 0) - h); if (q.on <= 0) { if (q.hold > 0) { q.hold -= h; q.a += h * .15; } else if (S.v[i] > 0) { S.v[i] = Math.max(0, S.v[i] - h * .8); q.a += h * 4.5; } } q.d.set([ox + (i ? 169.0 : 152.9), oy + 1.15, -.60], quat.z(q.a)); }
    const cap = Math.abs(S.tub.b.getPosition().x - ox - 166.3) < .42 ? 1 : 0, want = [1 - S.v[0], 1 - cap, cap ? 1 - S.v[1] : .12]; J.forEach((j, i) => { const was = j.k > .3; j.k = damp(j.k, want[i], want[i] > j.k ? 5 : 3, h); if (was !== j.k > .3 && P.x - ox < 215) g.snd('hiss', { x: ox + j.x, y: oy + 1, v: .8 }); j.set(j.k > .3); j.fx.off = j.k < .04; j.fx.rate = 8 + 40 * j.k; j.fx.a = .34 * smooth(0, .7, j.k); j.fx.v = j.dir ? [0, 1 + 3.4 * j.k, 0] : [0, .5 + .3 * j.k, .6 + 2.5 * j.k]; j.st.v = .55 * j.k; });
  } });
  D.boiler(L, S); L.check(174.6, .02);
  // ---------------------------------------------------------------- coal, the chute, the night
  L.solid(189.4, 192, -1, 2.62, { surf: 'metal' }); L.line([[189.4, 2.62], [199.5, 3.0], [202, 3.0]], { surf: 'metal' }); L.solid(189.4, 202, 4.14, 8, { climb: false }); L.zone('space', 189.4, 202, { n: 'wagon' }); D.chute(L);
  leave(L); D.light(L, S);
}
