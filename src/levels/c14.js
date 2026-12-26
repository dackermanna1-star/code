// The Hole. A clearing, a round dark two hundred metres wide, the way down its wall, and what happens at the end of the way.
import { Level } from '../game.js';
import { enter, leave } from '../necks.js';
import { quat, v3, clamp, damp, lerp, sat, smooth, noise1, TAU } from '../math.js';
import * as D from './c14_dress.js';
// the way: [x0, x1, y] ledges, in order
export const STEPS = [[59.4, 61.6, -.9], [61.6, 63.4, -2.1], [63.4, 66.3, -2.7], [66.3, 68.0, -4.1], [68.0, 70.3, -5.0], [70.3, 72.0, -5.8], [72.0, 74.7, -7.3], [74.7, 76.8, -8.4], [76.8, 86.2, -9.4]];
export const LEDGES = [[86.2, 91.0, -16.4], [92.8, 103.2, -16.4], [106.5, 114.0, -26.6], [118.8, 129.6, -27.6], [139.0, 142.2, -35.4], [151.6, 157.0, -40.6]];
export function hole(g, ox, oy) {
  const L = new Level(g, 'The Hole', ox, oy, 114), k = L.k, P = g.player, S = g.flags.hole = { w: 0, fall: 0, turn: 0 }, X = () => P.x - ox; L.check(1.2, .02); enter(L);
  // ---------------------------------------------------------------- the clearing
  const gy = [[8, 0], [16, .25], [26, .1], [38, .5], [50, .35], [59.4, .1]]; L.line(gy, { surf: 'grass', climb: false }); D.clearing(L, gy); L.check(21, .3); L.zone('mood', 30, 59, { n: 'Walk_Slow', k: .7 });
  const big = D.ring(L), leaves = D.leaves(L); let far = null;
  // the camera goes back and back for as long as she stands there
  const ease = u => u * u * (3 - 2 * u), cam = (c, dt) => { const s = ease(sat(S.w)), E = [ox + 110 + 3 * Math.sin(g.t * .05), oy + 150, 255], A = [ox + 108, oy - 14, 72], d0 = v3.len(v3.sub(c.eye, c.at)), d1 = 246, d = d0 * Math.pow(d1 / d0, s), a = v3.lerp(c.at, A, sat((d - d0) / (d1 - d0))), dir = v3.norm(v3.lerp(v3.norm(v3.sub(c.eye, c.at)), v3.norm(v3.sub(E, A)), s)); c.eye = v3.mad(a, dir, d); c.at = a; c.fov = lerp(c.fov, .62, s); c.dof *= 1 - s; c.focus = d; if (d > 40) { c.near = 2; c.far = 640; } };
  L.ent({ reset() { S.w = 0; g.camF = null; g.solo = g.soloL = undefined; }, update(h) {
    const x = X(), on = x > 43 && x < 59.6 && P.y > oy - .5; S.w = clamp(S.w + (on ? h / 15 : -h / 4.5), 0, 1); const wide = S.w > .002; if (wide && !far) { far = 1; g.camF = cam; } if (!wide && far) { far = null; if (g.camF === cam) g.camF = null; } g.solo = g.soloL = S.w > .12 ? L.ch : undefined; big.set(S.w, x > 30 && x < 80, x); (D.haze.l || []).forEach(l => l.I = l.I0 * Math.max(.004, 1 - sat(S.w * 3))); if (D.haze.k) { const w = ease(sat(S.w * 1.5)); D.haze.k.fogP = [D.haze.p[0] + 24 * w, lerp(D.haze.p[1], .0007, w), lerp(D.haze.p[2], .004, w), D.haze.p[3]]; D.haze.k.fogA = v3.lerp(D.haze.a, [.035, .042, .047], w); D.haze.k.ambHi = v3.mul(D.haze.h, 1 + 2.2 * w); D.haze.k.ambLo = v3.mul(D.haze.h, .36 + .9 * w); D.haze.k.exposure = lerp(1.02, 2.5, w); D.haze.k.contrast = lerp(.24, .34, w); D.haze.k.hero = lerp(.05, 1.6, w); D.haze.k.pit = [oy - 2, .052 * w]; } leaves(h, x);
  } });
  // ---------------------------------------------------------------- the stair that was not made for feet
  L.solid(8, 59.4, -9, -.05, { surf: 'rock', climb: false }); for (const [a, b, y] of STEPS) L.solid(a, b, y - 1.7, y, { surf: 'rock' }); L.check(78.2, -9.38); D.stair(L);
  // over the edge there is nothing to land on
  const path = [...STEPS, ...LEDGES, [129.6, 139, -36], [142.2, 151.6, -41], [86, 93, -17], [103, 107, -27], [114, 119, -28]]; L.ent({ update() { const x = X(), y = P.y - oy; if (S.fall || P.dead || x < 59 || x > 157.2) return; let f = 99; for (const [a, b, q] of path) if (x > a - 1 && x < b + 1) f = Math.min(f, q); if (y < f - 7) P.kill('fall'); } });
  // ---------------------------------------------------------------- the men's ladder and planks
  L.ladder(86.27, -16.4, -9.4, -1, { top: [85.95, -9.4, 'rock'], m: 'steel' }); LEDGES.forEach(([a, b, y], i) => L.solid(a, b, y - (i < 2 ? .16 : 1.6), y, { surf: i < 2 ? 'wood' : 'rock' })); D.camp(L);
  L.rope(104.9, -10.6, 14.6, { cable: 1 }); D.wall(L);
  // ---------------------------------------------------------------- things that hang: a case that keeps going
  L.check(107.4, -26.58); S.trunk = float(L, 111.0, -26.56, 1.5, .78, D.flightcase, { to: 116.4, edge: 113.4, sink: .16 });
  L.zone('hide', 121.6, 126.4); L.solid(122.2, 126.6, -27.6 + .82, -24, { climb: false }); L.check(127.9, -27.58); L.line([[129.6, -27.6], [139, -35.4]], { surf: 'wood' }); S.stones = [[144.3, -36.2, 1.5], [147.2, -37.5, 1.35], [150.1, -38.9, 1.35]].map(([x, y, w], i) => slow(L, x, y, w, .5, i)); D.deep(L, S);
  // ---------------------------------------------------------------- the last ledge
  L.check(140.3, -35.38); L.check(152.4, -40.58); const gate = L.body(157.15, -40.6, .2, 9, { type: 'kinematic', climb: false, hit: null, float: 0, see: 1 }), G0 = gate.b.getPosition(), g0 = { x: G0.x, y: G0.y }; L.solid(161.6, 162, -57.2, -20, { climb: false }); L.line([[157, -60], [170, -60]], { surf: 'rock' }); L.solid(156.8, 157, -60, -42.4, { climb: false }); let lean = 0; const sky = D.eye(L, S);
  L.ent({ reset() { S.fall = 0; S.turn = 0; lean = 0; (S.near || []).forEach(l => l.I = l.I0); gate.b.setPosition(g0); sky.off(); }, update(h, G, I) {
    const x = X(); if (S.fall) return; S.turn = damp(S.turn, 0, 1, h); if (x < 155.4 || x > 160 || P.y - oy < -41.4) { lean = 0; return; } const i = I || {}; lean = i.x > .2 ? lean + h : 0; if (lean > 1.6 || (i.jump && lean > .05) || i.jump && x > 156.2) go();
  } });
  function go() {
    S.fall = 1; const x0 = P.x, y0 = P.y; let T = 0, up = 0; P.set('scene'); P.sceneKey = 'let'; P.sceneBlend = 1.6; P.sceneHips = 'free'; P.scenePlant = 0; P.sceneYaw = 1.1; g.snd('breath', { v: 1 });
    P.scene = (H, p, dt) => { const r = H.r, q = H.p, n = (a, b) => noise1(g.t * a + b), w = smooth(.6, 6, T); r.sample('Idle', g.t * .3, q); H.bend(lerp(14, -7, w) + 2 * n(.2, 1)); H.add('hips', 3 * n(.17, 4), 0, 4 * n(.13, 2)); for (const s of ['L', 'R']) { const m = s === 'L' ? 1 : -1; H.add('thigh' + s, 8 + (m > 0 ? 9 : -3) + 4 * n(.21, m * 3), 0, m * 4); H.add('shin' + s, 16 + (m > 0 ? 12 : 2) + 4 * n(.19, m * 6)); H.add('foot' + s, 34); H.arm(s, lerp(30, -8, w) + 5 * n(.2, m * 5), lerp(20, 36, w) + 5 * n(.16, m * 9), 16); } H.add('neck', lerp(-6, 12, w)); H.add('head', lerp(-8, 16, w)); };
    const near = g.lights.filter(l => l.ch === L.ch && l !== g.hl && Math.abs(l.p[0] - P.x) < 14 && l.I0 > .01); S.near = near; const E0 = { ...g.cam }, C0 = { eye: [...E0.eye], at: [...E0.at], fov: E0.fov, dof: E0.dof }; g.solo = L.ch; g.camF = c => { const s = smooth(1.5, 11, T), a = .55 * smooth(4, 14, T), X0 = P.x, Y0 = P.y + .75, side = [X0 + lerp(3.2, .45, s), Y0 + lerp(1.6, -8.8, s), lerp(9.5, 1.5, s)], q = smooth(0, 2.6, T); c.eye = v3.lerp(C0.eye, side, q); c.at = v3.lerp(C0.at, [X0, Y0 + lerp(0, .7, s), 0], q); c.fov = lerp(C0.fov, .50, q); c.roll = a; c.dof = 0; c.focus = v3.len(v3.sub(c.eye, [X0, Y0, 0])); };
    g.cine = { t: 0, fn(t, h, G, I) { T = t; const u = 1 - Math.exp(-t / 3.4), v = smooth(0, .8, t); P.x = x0 + 2.3 * u * v; P.y = y0 + .10 * Math.sin(Math.min(t * 4, 3)) - 9.2 * u * v; P.body.setPosition({ x: P.x, y: P.y }); P.sceneYaw = 1.1 - .05 * t + (up += (I ? I.x : 0) * h * .35); S.turn = smooth(3, 15, t) * 1.6; sky.shut(smooth(8.5, 16.5, t), t); near.forEach(l => l.I = l.I0 * Math.max(.001, 1 - smooth(1.5, 7.5, t))); if (t > 15.2 && !this.f) { this.f = 1; g.fadeTo(1, .55); } if (t > 19.4) return false; return {}; }, then: land };
  }
  // the floor. A stone by her hand moves away from it
  function land() {
    g.camF = null; g.solo = undefined; sky.off(); (S.near || []).forEach(l => l.I = l.I0); S.turn = 0; P.reset(ox + 160.0, oy - 59.98, 1); g.csReset = 1; g.fade[3] = 1; g.fadeTo(1, 60); P.set('scene'); P.sceneHips = 'free'; P.scenePlant = 0; P.sceneKey = 'floor'; P.sceneBlend = .02; P.sceneYaw = Math.PI / 2; let T = 0, up = 0; S.stone = .001; P.scene = H => { H.r.sample('GetUpBack', up ? Math.min(2.6, .02 + (T - up) * .72) : .02 + .01 * Math.sin(T * 1.3), H.p); };
    g.cine = { t: 0, fn(t, h, G, I) { T = t; if (t > 1.4 && !this.f) { this.f = 1; g.fadeTo(0, .30); g.snd('gasp', { v: .6 }); } if (t > 5.2) S.stone = Math.max(S.stone, smooth(5.2, 6.8, t)); if (t > 5.3 && !this.s) { this.s = 1; g.snd('rock', { x: ox + 160.8, y: oy - 60, v: .3 }); } if (!up && t > 7.2) up = T; if (up && T - up > 3.5) { P.scene = null; P.sceneYaw = undefined; P.sceneHips = null; P.sceneKey = ''; P.set('ground'); S.fall = 0; return false; } return {}; } };
  }
  const peb = L.dyn(D.pebble, [160.62, -59.94, .34]); L.ent({ reset() { S.stone = 0; }, update() { const u = S.stone || 0; if (D.haze.low) D.haze.low.I = D.haze.low.I0 * smooth(oy - 44, oy - 58, P.y) + .001; peb.set([ox + 160.62 + .55 * u, oy - 59.94 + .02 * Math.sin(u * 9), .34], quat.z(-u * 5)); } });
  L.check(159.6, -59.98); D.floor(L); leave(L); D.light(L, S);
}
// a loose thing that has forgotten how to fall. It can be pushed; past the edge it goes on by itself, slowly, and stops where it likes
function float(L, x, y, w, h, mesh, o) {
  const g = L.g, e = L.body(x, y, w, h, { mass: 46, grab: 1, sp: 1.2, mesh, hit: 'woodhit', drag: 0, fixR: 1, damp: .6, fr: .3, float: 0 }), Y = L.oy + y + h / 2, b = e.b; b.setGravityScale(0); let dip = 0;
  L.ent({ reset() { dip = 0; }, update(dt) { const p = b.getPosition(), v = b.getLinearVelocity(), P = g.player, on = P.gr && P.gr.b === b, past = p.x > L.ox + o.edge; dip = damp(dip, on ? o.sink : 0, 2.2, dt); const vy = clamp((Y - dip + (past ? .04 * Math.sin(g.t * .7) : 0) - p.y) * 5, -1.2, 1.2), vx = past ? damp(v.x, clamp((L.ox + o.to - p.x) * .9, -.75, .75), 1.6, dt) : P.obj ? v.x : damp(v.x, 0, 1.4, dt); b.setLinearVelocity({ x: on ? vx * .3 : vx, y: vy }); b.setAwake(true); } }); return e;
}
// a stone in the air: it gives under her, and comes back up when she has gone
function slow(L, x, y, w, h, i) {
  const g = L.g, e = L.body(x, y - h, w, h, { type: 'kinematic', mesh: k => D.slabstone(k, w, h, i), surf: 'rock', float: 0 }), Y = L.oy + y - h / 2, b = e.b; let v = 0; L.ent({ reset() { v = 0; }, update(dt) { const p = b.getPosition(), P = g.player, on = P.gr && P.gr.b === b; v = damp(v, on ? (p.y > Y - 1.5 ? -.42 : 0) : clamp((Y + .05 * Math.sin(g.t * .6 + i * 2) - p.y) * 1.2, -.5, .5), 3, dt); b.setLinearVelocity({ x: 0, y: v }); } }); return e;
}
