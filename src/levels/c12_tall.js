// The Camp: the ones who stand between the lamps. They are never seen to move: they are where it is dark, and where light falls they are not.
// Nothing here can hurt her. All it does is stand, and look; and in the end bend down, and hold a door open.
import { v3, quat, clamp, lerp, sat, smooth, damp, wrapPi } from '../math.js';
import { H, line } from './c12_land.js';
const DEG = 180 / Math.PI, DARK = [.40, .41, .42, 1];
// one of them. s: how tall (1 is a tall man)
export function one(L, x, z, o = {}) {
  const n = L.thing({ x, y: o.y ?? H(x, z), z, clip: 'Idle', rate: 0, t: o.t ?? 1.3, bend: o.bend ?? 9, stand: o.stand ?? 1, far: 90, s: o.s || 1.4, tint: o.tint || DARK, yaw: o.yaw || 0 }), up = n.update; n.x0 = x; n.z0 = z; const a = (n.t * 7.3) % 1;
  // arms that hang to the knees, no two quite alike; nothing about them is raised against her
  n.pose = m => { for (const s of ['L', 'R']) m.arm(s, 4 + a * 7 * (s === 'L' ? 1 : -.6), 5 + a * 3, 9 + a * 8); m.add('neck', 7 + a * 6); };
  if (n.r) n.update = function (dt) { const M = up.call(this, dt); this.c = [this.x, this.y + .85 * this.s, this.z]; return M; }; return n; // seen by the camera even when only its head is in the picture
}
export const facing = (n, P) => Math.atan2(P.x - n.x, (P.z || 0) + .2 - n.z);
// the whole crowd. q: [x, z, when(S) → is it there, {s, t, bend, block, turn}]. block: it stands in her way, and she will not go up to it
export function crowd(L, S, list) {
  const g = L.g, P = g.player, all = list.map(([x, z, when, o = {}]) => ({ n: one(L, x, z, o), when, o, x })); let still = 0;
  const show = (a, on, now) => { const n = a.n; if (n.hide === !on && !now) return; n.hide = !on; if (on) { n.yaw = n.yw = a.o.yaw ?? facing(n, P); n.hd = 0; n.head = [6, 0]; n.hx = 6; n.hyw = 0; } };
  L.ent({ reset() { for (const a of all) show(a, !!a.when(S), 1); }, update(h, g, I) {
    const X = P.x - L.ox; let near = 9; for (const a of all) { const n = a.n; show(a, !!a.when(S)); if (n.hide) continue;
      // only the head follows her, so slowly that it is never quite seen
      if (a.o.yaw === undefined) { const w = clamp(wrapPi(facing(n, P) - n.yw) * DEG, -70, 70), d = Math.hypot(P.x - n.x, n.z); n.hd = n.hd + clamp(w - n.hd, -9 * h, 9 * h); n.head = [clamp(Math.atan2(n.y + 1.75 * n.s - P.y - 1.1, Math.max(.6, d)) * DEG * .8, 0, 45), n.hd]; }
      if (a.o.block) { const d = a.x - X, D = Math.abs(d); if (I.x * d > 0 && D < 6) { I.x0 = I.x0 ?? I.x; I.x = I.x0 * smooth(2.7, 5.4, D) * (D < 2.8 ? 0 : 1); I.jumpP = 0; I.sprint = 0; near = Math.min(near, D); } } }
    if (near < 3.4) { still += h; if (still > .8 && still < .8 + h * 1.5) g.snd('breath', { v: .9 }); if (still > 2.2) { still = 0; g.snd('heartbeat', { v: .5 }); } } else still = 0;
  } });
  // whoever is in her way is what she looks at
  L.look(9, 222, () => { const a = all.filter(a => a.o.block && !a.n.hide && Math.abs(a.n.x - P.x) < 7).sort((a, b) => Math.abs(a.n.x - P.x) - Math.abs(b.n.x - P.x))[0]; return a ? [a.n.x, a.n.y + 1.7 * a.n.s, a.n.z] : null; }, { if: () => all.some(a => a.o.block && !a.n.hide && Math.abs(a.n.x - P.x) < 7) });
  return all;
}
// The one that bends down. From the hips, with straight legs, until its head is level with hers; it looks as long as she stands there, and lets her go.
export function bender(L, S, x, z, o = {}) {
  const g = L.g, P = g.player, n = one(L, x, z, { bend: 0, s: 1.5, t: 2.1, ...o }), st = { n, b: 0, t: 0, done: 0 }, X = x + L.ox;
  n.pose = m => { const b = m.B || 0, e = smooth(0, 1, b); m.add('hips', 76 * e); m.add('thighL', -76 * e - 7 * e); m.add('thighR', -76 * e + 5 * e); m.add('shinL', 10 * e); m.add('shinR', 3 * e); m.add('spine1', 9 + 14 * e); m.add('spine2', 4 + 12 * e); m.add('chest', 5 * e); m.add('neck', -40 * e); m.add('head', -30 * e); m.arm('L', 114 * e, 5, 10 + 6 * e, e); m.arm('R', 102 * e, 7, 16 + 4 * e, e); };
  L.ent({ reset() { n.hide = !S.dark; st.b = st.t = st.done = 0; n.B = 0; n.x = X; n.z = z; n.yaw = n.yw = -Math.PI / 2 + .1; n.head = [0, 0]; }, update(h, g, I) {
    n.hide = !S.dark; if (n.hide) return; const d = P.x - X, near = d > -3.6 && d < 2.2; if (near && d < .4) st.t += h; else if (d > .4) st.t = Math.min(20, st.t + h * 2);
    const want = d > 1.4 || d < -5 ? 0 : st.t > .7 ? 1 : 0, v = want > st.b ? .22 : .16; st.b = clamp(st.b + clamp(want - st.b, -v * h, v * h), 0, 1); n.B = st.b;
    // while it comes down to her she cannot go on; when it has looked long enough it turns its face aside
    st.look = st.b > .97 ? (st.look || 0) + h : st.b < .1 ? 0 : st.look || 0; const free = st.done || st.look > 2.6; if (free) st.done = 1;
    if (!st.done && d < 0 && I.x > 0) { I.x0 = I.x0 ?? I.x; I.x = I.x0 * smooth(1.72, 3.2, -d); I.sprint = 0; I.jumpP = 0; }
    const w = clamp(wrapPi(facing(n, P) - n.yw) * DEG, -75, 75); n.hd = damp(n.hd || 0, st.done && d < .2 ? w * .4 + 16 : w, 1.1, h); n.head = [0, n.hd];
    const s = st.b > .06 && st.b < .94; if (s && (st.c = (st.c ?? .2) - h) < 0) { st.c = 1.15; g.snd('creak', { x: X, y: n.y + 1.6, v: .28 }); } if (st.b > .9 && !st.br) { st.br = 1; g.snd('breath', { x: X, y: n.y + 1.2, v: 1.3 }); } if (st.b < .2) st.br = 0;
  } }); return st;
}
