// The Baths, Again. The building with its front gone; forty cots; the circle; and up. The controls are hers until there is nobody left to steer.
import { Level } from '../game.js';
import { enter } from '../necks.js';
import { quat, v3, clamp, damp, lerp, sat, smooth, noise1, TAU } from '../math.js';
import * as D from './c18_dress.js';
const PX = 48; // where the pool hall of the first chapter stands in this one
export function again(g, ox, oy) {
  const L = new Level(g, 'The Baths, Again', ox, oy, 118), k = L.k, P = g.player, S = g.flags.again = {}, X = () => P.x - ox, Y = () => P.y - oy; L.check(1.2, .02); enter(L);
  L.line([[8, 0], [41, 0]], { surf: 'conc', climb: false }); for (const [a, b, y] of [[41, 42.3, .3], [42.3, 43.6, .6], [43.6, 44.9, .9], [44.9, 46.2, 1.2]]) L.solid(a, b, y - 1.5, y, { surf: 'conc' }); L.solid(46.2, 52, -3, 1.5, { surf: 'tile' }); L.zone('space', 47, 108, { n: 'bath' }); L.zone('mood', 8, 80, { n: 'Walk_Slow', k: .55 }); D.street(L);
  L.check(47.6, 1.52); L.line([[52, 0], [84, 0]], { surf: 'tile' }); L.solid(80.6, 81, 0, 30, { climb: false }); D.hall(L, PX);
  // the bed next to hers
  const pane = D.panes(L), sheet = D.blanket(L, 53.6, 0, -1.0); let lift = 0; L.use(53.6, 0, () => { S.seen = 1; g.snd('cloth', { v: .8 }); }, { once: 1, r: .9, hand: [53.7, .55, -.55], dur: 1.4 }); L.look(51.8, 56, [53.6, .5, -1.0]); L.ent({ reset() { S.seen = 0; lift = 0; }, update(h) { lift = damp(lift, S.seen ? 1 : 0, .45, h); sheet(mor ? -1 : lift, g.t); pane(mor || Y() < 5 || Y() > 60); } });
  // the circle
  L.check(74.6, .02); L.power(77.0, 5); const E = D.shards(L, 78, -2.7), city = D.city(L), cloud = D.clouds(L), star = D.star(L), far = D.far(L);
  const K = { air: null, base: null }; D.light(L, K); S.K = K;
  // up: how high she really is grows much faster than how far she has flown, because the world below her shrinks
  const Z0 = -2.75, ROOF = 17, TOP = 172, SKY = 196; let near = null, z = 0, u = 0, gone = 0, T = 0, away = [0, .79, -.61], mor = 0, px = 0, still = null;
  const reset = () => { S.end = S.gone = 0; z = u = gone = T = mor = px = 0; still = null; g.camF = null; g.solo = undefined; g.faceBias = undefined; g.tint0 = undefined; g.done = 0; g.bare = 0; g.hl && (g.hl.r = 2.7); P.z = 0; P.flyV = 0; P.maxWalk = 0; near = null; city.set(0, 0, 0, 0, 0); cloud.show(false); star(0); far.hide = true; K.dawn ? K.dawn(0) : 0; };
  L.ent({ reset, update(h) {
    const x = X(), y = Y(); if (mor || S.end) return; const here = x > 2.5; if (here !== near) { near = here; city.show(here); } /* the model of the city stands across the streets of the chapter before */ if (!here) return; P.maxWalk = x > 10 ? 1.9 : 0; if (x < 60) { P.z = 0; return; }
    if (!gone) P.z = z = P.st === 'fly' ? damp(z, Z0, 1.2, h) : lerp(0, Z0, smooth(75.2, 77.9, x)); E(h, P.st === 'fly' || y > 1 ? 1 : 0, y); if (P.st !== 'fly' && y < 2) { g.camF = null; g.faceBias = undefined; return; }
    if (y > 2.4 && !g.camF) g.camF = view; if (!gone) P.flyV = lerp(2.4, 6.4, smooth(6, 40, y)); g.faceBias = damp(g.faceBias ?? .16, y > 9 ? -1.25 : .3, .5, h);
    // through the hole and not beside it; after that wherever she likes, within reason
    { const c = y < ROOF ? 1.1 : lerp(1.1, 26, smooth(ROOF, 40, y)), dx = x - 78; if (Math.abs(dx) > c) { P.body.setPosition({ x: ox + 78 + Math.sign(dx) * c, y: P.y }); P.vx = 0; } }
    u = smooth(0, 1, sat((y - 20) / (TOP - 20))); px += P.vx * h * 1.4 * u; g.solo = y > 15 ? L.ch : undefined; g.bare = y > 32; city.show(y < SKY + 6); S.dark = sat((y - 92) / 46); city.set(y, u, px, h, S.dark); cloud.show(y > 130); cloud.set(y, h); K.warm = 1 - S.dark; K.set(sat((y - 12) / 14), smooth(TOP - 3, SKY - 10, y) * (1 - smooth(SKY - 8, SKY + 7, y)), smooth(SKY - 10, SKY + 8, y));
    if (gone) K.out(away, 1.5 * Math.pow(sat((T - 19.6) / 7.6), 1.7)); if (y > SKY + 40 && !gone) go(); if (K.beam) K.beam.I = K.beam.I0 * (1 - smooth(8, 13, y)) + .001;
  } });
  // the camera leaves the wall, goes behind her and looks down; above the clouds it looks up and lets her go
  function view(c) {
    const y = Y(), a = smooth(14.5, 27, y), b = smooth(24, 70, y), s = smooth(SKY + 10, SKY + 38, y), X0 = P.x, Y0 = P.y, q = smooth(2.4, 9, y), e0 = [X0 + lerp(.4, 1.5, q), Math.max(oy + .8, Y0 + lerp(.9, -3.7, q)), lerp(9.5, 3.7, q)], e1 = [X0 + 2.4 * Math.sin(g.t * .07), Y0 + lerp(3.6, 6.2, b), P.z + lerp(9.5, 9, b)], e2 = [X0 - 3.0, Y0 - 3.4, P.z + 10.5], a0 = [X0, Y0 + lerp(1.1, 1.7, q), P.z], a1 = [X0, Y0 + lerp(.6, -2.6, b), P.z - lerp(1, 4.2, b)], a2 = [X0 + .3, Y0 + 2.1, P.z - 2];
    const w = smooth(2.4, 7, y); let eye = v3.lerp(v3.lerp(e0, e1, a), e2, s), at = v3.lerp(v3.lerp(a0, a1, a), a2, s); if (w < 1) { eye = v3.lerp(c.eye, eye, w); at = v3.lerp(c.at, at, w); }
    if (gone) { if (!still) still = { eye: [...eye], t: 0 }; eye = still.eye; const q = smooth(0, 9, T); at = v3.lerp(a2, v3.add(still.eye, v3.mul(v3.norm(v3.sub([X0, Y0 + .7, P.z], still.eye)), 10)), q); }
    c.eye = eye; c.at = at; c.fov = lerp(c.fov, lerp(.62, .50, s), a); c.roll = .05 * Math.sin(g.t * .11) * b * (1 - s); c.dof *= 1 - a; c.focus = v3.len(v3.sub(eye, [X0, Y0 + .8, P.z])); if (y > 14) { c.near = .3; c.far = 1400; }
  }
  // nobody steers any more. She gets smaller, is the figure from the dream, is a star, is not; and without her there are no others
  function go() {
    gone = 1; T = 0; S.gone = 1; const y0 = P.y, x0 = P.x, v0 = Math.max(2, P.vy); let zz = P.z; P.set('scene'); P.sceneKey = 'gone'; P.sceneBlend = 3; P.sceneHips = 'free'; P.scenePlant = 0; P.scene = D.hang(g); P.sceneYaw = Math.PI - .5; let v = v0;
    g.cine = { t: 0, fn(t, h) { T = t; v += h * lerp(.2, 5.5, smooth(2, 18, t)); P.y += v * h * .8; P.x = x0 + .4 * Math.sin(t * .3); P.z = zz -= v * h * .62; P.sceneYaw = Math.PI - .5 - .06 * t; P.body.setPosition({ x: P.x, y: P.y }); const d = still ? v3.len(v3.sub([P.x, P.y, P.z], still.eye)) : 0; if (still) { const n = v3.norm(v3.sub([P.x, P.y + .7, P.z], still.eye)); away = n; star(smooth(70, 130, d) * (1 - smooth(16.4, 19.6, t)), v3.add(still.eye, v3.mul(n, 60))); } g.noHero = d > 135; if (t > 19.6 && !this.o) { this.o = 1; g.snd('breaker', { v: .10 }); } /* and then the others, from there outward, as the city did from the edge towards her */ if (t > 28.4) { g.fade[3] = 1; g.fadeTo(1, 60); return false; } return {}; }, then: morning };
  }
  // the pool floor, in the morning. A child wakes
  function morning() {
    mor = 1; g.noHero = false; g.solo = undefined; g.camF = null; g.faceBias = undefined; star(0); g.bare = 0; city.show(false); cloud.show(false); K.dawn(1); P.reset(ox + 53.42, oy + .02, 1); g.csReset = 1; g.tint0 = [.12, .13, .15, 1]; far.hide = false; g.fade[3] = 1; g.fadeTo(1, 60); P.set('scene'); P.sceneHips = 'free'; P.scenePlant = 0; P.sceneYaw = Math.PI / 2; P.sceneKey = 'child'; P.sceneBlend = .02; P.z = -.98; let t0 = 0, cut = 0;
    P.scene = H => { const w = smooth(4.2, 7.4, t0); H.r.sample('GetUpBack', .02 + .012 * Math.sin(t0 * 1.3) + .44 * w, H.p); H.p.h[1] = (H.p.h[1] || 0) + .33; H.add('neck', -22 * smooth(7.6, 10.4, t0)); H.add('head', -26 * smooth(7.6, 10.8, t0)); H.add('chest', -8 * smooth(7.8, 11, t0)); };
    g.camF = c => { c.near = c.far = undefined; c.roll = 0; if (t0 < 12.4) { const s = smooth(1.6, 12, t0); c.eye = [ox + lerp(52.3, 52.5, s), oy + lerp(1.9, 1.35, s), lerp(2.9, 1.7, s)]; c.at = [ox + lerp(54.6, 54.3, s), oy + lerp(.45, .95, s), -1.5]; c.fov = .52; c.dof = .3; c.focus = v3.len(v3.sub(c.eye, c.at)); return; }
      // what the child sees: the round hole, straight overhead, and in it, very small, somebody who hangs there
      const u = t0 - 12.4; if (!cut) { cut = 1; g.cut = true; } c.eye = [ox + 78, oy + .5 + .05 * u, -2.6]; c.at = [ox + 78.001, oy + 12, -2.62]; c.roll = .03 * u; c.fov = lerp(.72, .60, sat(u / 6)); c.dof = 0; c.focus = 20; c.far = 400; };
    g.cine = { t: 0, fn(t) { t0 = t; if (t > 1.6 && !this.a) { this.a = 1; g.fadeTo(0, .22); } if (t > 17.6 && !this.b) { this.b = 1; g.fade[3] = 1; g.fadeTo(1, 90); } if (t > 21) { K.dawn(0); far.hide = true; S.end = 1; g.done = 1; return false; } return {}; } };
  }
}
