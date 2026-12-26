// What lives in the cistern. It is only ever water: a long low swelling that goes between the columns, and what it does to the things that float.
// It hears. It goes to whatever makes the most noise near it, and what does not make a noise it goes by.
import { prop } from '../game.js';
import { quat, mat4, lerp, sat, smooth, damp, clamp, wrapPi as wrap } from '../math.js';
export const LEN = 15, TOP = .46, STEPS = 23;
// the shape of it, s along (the front is at +), u across; 0..1
export function shape(s, u) {
  const w = 1.55 + .35 * smooth(0, -10, s), a = s > 0 ? Math.exp(-Math.pow(s / 2.7, 2)) : Math.max(Math.exp(-Math.pow(s / 5.2, 2)), 0) + .34 * Math.exp(-Math.pow((s + 8.8) / 2.1, 2)) * smooth(-3, -8, s);
  return a * Math.exp(-Math.pow(u / w, 2));
}
const amp = s => shape(s, 0), wid = s => 1.55 + .35 * smooth(0, -10, s);
const hump = a => prop(k => { // only so much of it as stands above the still water; its rim lies a finger's breadth under
  const on = s => a * amp(s) > .0165; let s0 = -13.5, s1 = 6.6; while (!on(s0) && s0 < 0) s0 += .05; while (!on(s1) && s1 > 0) s1 -= .05;
  k.mat('blackM', { c: [.0010, .0110, .0130], r: .055, e: .048 }); k.surf(84, 26, (p, q) => { const s = lerp(s0, s1, p), U = Math.max(.02, wid(s) * Math.sqrt(Math.max(0, Math.log(Math.max(1, a * amp(s) / .016))))), t = 1 - 2 * q, u = U * Math.sign(t) * (1 - Math.pow(1 - Math.abs(t), 1.7)); return [s, a * shape(s, u) - .017 - (Math.abs(t) > .97 ? .05 : 0), u]; });
});
export function thing(L, S) {
  const g = L.g, P = g.player, ox = L.ox, oy = L.oy, T = { x: 100, z: -30, yaw: Math.PI, v: 0, a: 0, k: 1, at: .2, sp: 2, way: null, i: 0, goal: null, hold: 0, deaf: 0, mine: 0, take: 0, near: 0, ns: [], self: 0, selfT: 9 };
  const geos = Array.from({ length: STEPS }, (_, i) => hump(TOP * (i + 1) / STEPS)), D = geos.map(q => L.dyn(q, [0, -40, 0], { noShadow: true, hide: true }));
  T.h = (x, z = 0) => { if (T.a < .01) return 0; const dx = x - T.x, dz = z - T.z, c = Math.cos(T.yaw), s = Math.sin(T.yaw), a = dx * c + dz * s, b = -dx * s + dz * c; return Math.abs(b) > 4.4 || a > 6.6 || a < -13.5 ? 0 : T.a * shape(a, b); };
  T.say = (x, z, s, t = .8) => { T.ns.push({ x, z, s, t }); };
  T.put = (x, z, yaw, a = 0) => { T.x = x; T.z = z; T.yaw = yaw; T.a = a; T.v = 0; T.goal = null; T.hold = 0; };
  T.route = (id, W, o = {}) => { if (T.id === id) return; T.id = id; T.way = W; T.i = 0; T.loop = o.loop ?? true; T.exit = o.exit; T.done = 0; };
  T.reset = () => { T.id = null; T.way = null; T.goal = null; T.ns.length = 0; T.take = T.deaf = T.hold = T.a = T.v = T.self = 0; T.selfT = 9; T.stay = 0; T.done = 0; };
  const low = L.sound('under', 100, -4, -5, { v: 0, r: 26 }), rush = L.sound('hush', 100, -4, -5, { v: 0, r: 18 }); let gT = 0, rp = 0;
  T.step = h => {
    const X = P.x - ox, best = { v: 0 }; T.deaf = Math.max(0, T.deaf - h);
    // the loudest thing, weighed by how near it is. Her it hears only from so far as she is loud; and while any part of it is under her it feels every move
    for (let i = T.ns.length - 1; i >= 0; i--) { const n = T.ns[i]; n.t -= h; if (n.t <= 0) { T.ns.splice(i, 1); continue; } if (n.me) continue; const v = n.s / (1 + Math.hypot(n.x - T.x, n.z - T.z) / 9); if (v > best.v) Object.assign(best, { v, x: n.x, z: n.z }); }
    let me = T.self; for (const n of T.ns) if (n.me) me = Math.max(me, n.s); const dx = X - T.x, dm = Math.hypot(dx, T.z), ahead = dx * Math.cos(T.yaw) - T.z * Math.sin(T.yaw) > -1.5, over = T.h(X, 0) > .055;
    if (me > .05) { T.selfT = 0; if (over && !ahead ? T.selfN > .45 : dm < 21 * me * (ahead ? 1 : .6) && (T.deaf <= 0 || S.swims())) if (dm < 5 || best.v < .3) Object.assign(best, { v: 1, x: X, z: -.5, me: 1 }); if (over) T.selfN = (T.selfN || 0) + h; } else { T.selfT += h; T.selfN = 0; }
    if (!T.goal && over && !ahead) T.deaf = 7;
    if (best.v > .06 && !T.stay) { if (!T.goal && best.me && gT <= 0) { g.snd('groan', { v: .30, x: ox + T.x, y: oy + S.y, z: T.z, r: 60 }); gT = 7; } T.goal = { x: best.x, z: best.z, me: best.me }; T.hold = 1.5; }
    gT -= h; let to = null, sp = 2.2, am = T.at;
    if (T.goal) { to = T.goal; sp = T.goal.me ? 4.3 : 6.2; am = .34; if ((T.hold -= h) <= 0) { // it was here, somewhere. It goes on the way it was going
      const c = Math.cos(T.yaw), s = Math.sin(T.yaw); T.goal = null; T.after = { x: T.x + c * 12, z: clamp(T.z + s * 12, -16, 3), t: 5 }; T.deaf = 6; if (T.exit) T.i = Math.max(T.i, T.exit); } }
    else if (T.after) { to = T.after; sp = 2.7; am = .30; if ((T.after.t -= h) < 0 || Math.hypot(to.x - T.x, to.z - T.z) < 3) T.after = null; }
    else if (T.way) { const w = T.way[T.i]; to = { x: w[0], z: w[1] }; sp = w[2] ?? 2.2; am = w[3] ?? T.at; if (Math.hypot(to.x - T.x, to.z - T.z) < 2.2) { if (T.i < T.way.length - 1) T.i++; else if (T.loop) T.i = 0; else T.done = 1; } }
    if (to && !T.done || T.goal) { const d = Math.hypot(to.x - T.x, to.z - T.z), want = Math.atan2(to.z - T.z, to.x - T.x), e = wrap(want - T.yaw), rate = clamp(T.v / 3.2, .25, 1.5) * (T.goal ? 1.35 : 1); T.yaw += clamp(e, -rate * h, rate * h); const slow = T.goal && !T.goal.me ? smooth(0, 5, d) * .85 + .15 : 1; T.v = damp(T.v, sp * slow * (Math.abs(e) > 1.4 ? .6 : 1), T.goal ? 1.6 : .8, h); } else { T.v = damp(T.v, 0, .6, h); am = 0; }
    T.a = T.take ? damp(T.a, .46, 3, h) : damp(T.a, Math.min(am, S.deep(T.x, T.z) * .30), T.goal ? 1.5 : .8, h); T.x += Math.cos(T.yaw) * T.v * h; T.z += Math.sin(T.yaw) * T.v * h;
    // how near its front is, for the ears and the camera
    const d = Math.hypot(X - T.x, T.z), q = T.near = sat(1 - (d - 3) / 16) * sat(T.a * 5); low.x = rush.x = ox + T.x; low.z = rush.z = T.z; low.y = rush.y = oy + S.y; low.v = damp(low.v, .25 + 1.1 * q, 2, h); rush.v = damp(rush.v, .5 * q * sat(T.v / 3), 2, h); if (T.a < .03) low.v = damp(low.v, 0, 1, h);
    if ((rp -= h * T.v) < 0 && T.a > .06) { rp = 2.4; const c = Math.cos(T.yaw), s = Math.sin(T.yaw), o = T.odd = -(T.odd || 1); g.ripple(ox + T.x + c * 2 - s * o * 2.0, T.z + s * 2 + c * o * 2.0, .30 + T.a); }
    // she is over it, and she was heard
    if (!T.take && T.selfT < .7 && S.open() && !P.dead && (d < 2.6 || over && !ahead) && T.goal && T.goal.me && S.grace <= 0) { T.take = 1; S.taken(); }
  };
  // the light that lies along its back
  const sheen = { geo: prop(k => { k.mat('white').surf(40, 8, (p, q) => { const s = lerp(-11.5, 4.6, p), u = lerp(1.7, -1.5, q); return [s, TOP * shape(s, u) + .10, u]; }, { uv: [1 / k.m.s, 1 / k.m.s] }); }), col: [.50, .72, .78, 1], w: [3, 0, 0, 0], m: mat4.trs([0, -60, 0], [0, 0, 0, 1]), lo: [0, 0, 0], hi: [1, 1, 1], z: 23, ch: L.ch }; g.surf.push(sheen);
  T.D = D; T.sheen = sheen;
  T.draw = () => { sheen.hide = T.a < .04; if (!sheen.hide) { const X = ox + T.x, Y = oy + S.y; sheen.m = mat4.trs([X, Y, T.z], quat.y(-T.yaw), [1, T.a / TOP, 1]); sheen.lo = [X - 14, Y - 1, T.z - 14]; sheen.hi = [X + 14, Y + 1, T.z + 14]; sheen.w[3] = (.115 * Math.pow(Math.abs(Math.cos(T.yaw)), 1.5)) * sat(T.a / .3); } const a = T.a, i = clamp(Math.round(a / TOP * STEPS) - 1, -1, STEPS - 1); for (let j = 0; j < STEPS; j++) D[j].hide = j !== i; if (i >= 0) { const b = TOP * (i + 1) / STEPS; D[i].em = S.y < -4.6 ? .26 : .72; D[i].set([ox + T.x, oy + S.y + (a - b) * .5, T.z], quat.y(-T.yaw), 1); } };
  return T;
}
