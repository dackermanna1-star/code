// The Hollow: the ones who walk, and what keeps away from them.
import { v3, clamp, lerp, sat, smooth, damp, wrapPi, noise1, TAU } from '../math.js';
import { H, line } from './c13_land.js';
const DEG = 180 / Math.PI, DARK = [.42, .43, .44, 1], WALK = 'Walk_Slow';
export const SAFE = 3.5; // this near to one of them nothing comes

// one of them. s: how tall (1 is a tall man). Arms that hang to the knees; nothing about them is raised against her. n.B: how far it bows
export function one(L, x, z, o = {}) {
  const n = L.thing({ x, y: o.y ?? H(x, z), z, clip: 'Idle', rate: .3, t: o.t ?? 1.3, bend: o.bend ?? 7, stand: 1, far: 90, s: o.s || 1.5, tint: o.tint || DARK, yaw: o.yaw ?? Math.PI / 2 }), up = n.update; n.lx = x; n.v = 0; n.B = 0; const a = Math.abs(x * .73 + z * 1.31) % 1;
  n.pose = m => { const b = smooth(0, 1, n.B), w = sat(n.v * 1.2); for (const s of ['L', 'R']) m.arm(s, 3 + a * 6 * (s === 'L' ? 1 : -.6) + 10 * b, 5 + a * 3, 8 + a * 7, 1 - w * .55); m.add('spine1', 9 * b); m.add('spine2', 13 * b); m.add('chest', 10 * b); m.add('neck', 6 + a * 5 + 17 * b); m.add('head', 22 * b); if (o.pose) o.pose(m, n); };
  if (n.r) n.update = function (dt) { const M = up.call(this, dt); this.c = [this.x, this.y + .85 * this.s, this.z]; return M; }; return n;
}
// moves one of them over the ground at speed v and keeps its feet honest
function stride(L, n, v, h, k = 2.2) {
  n.v = damp(n.v, v, k, h); if (n.v < .06 && !v) { n.v = 0; n.clip = 'Idle'; n.rate = .3; return; } n.x += Math.sin(n.yaw) * n.v * h; n.z += Math.cos(n.yaw) * n.v * h; n.y = damp(n.y, L.oy + H(n.x - L.ox, n.z), 9, h); n.clip = n.fast ? 'Walk' : WALK; n.rate = n.natural ? n.v / n.natural(n.clip) : 1;
  n.sp = (n.sp || 0) + n.v * h; if (n.sp > .78 * n.s) { n.sp = 0; if (Math.abs(n.x - L.g.player.x) < 13 && n.z > -7) L.g.snd('thud', { x: n.x, y: n.y, z: n.z, v: .10 * n.s, r: 14 }); }
}
// where the head turns: her, if she is close; else ahead
const gaze = (n, P, h, w = 1) => { const d = Math.hypot(P.x - n.x, P.z - n.z || 0), t = clamp(wrapPi(Math.atan2(P.x - n.x, .1 - n.z) - n.yaw) * DEG, -74, 74) * w * smooth(5.5, 3, d); n.gy = damp(n.gy || 0, t, 1.1, h); n.head = [Math.abs(n.gy) > 6 ? clamp((n.s * 1.7 - 1.1) / Math.max(1.2, d) * 40, 0, 34) * Math.abs(n.gy) / 74 : 0, n.gy]; };

// One that goes along the path. way: [[x, how long it waits there], ...]. go(): may it set off. It never waits for her, only for whatever it is that they wait for
export function walker(L, x, z, way, o = {}) {
  const P = L.g.player, n = one(L, x, z, o), s = { n, i: 0, w: 0, on: 0 };
  L.ent({ walker: s, reset() { n.x = L.ox + x; n.z = z; n.y = L.oy + H(x, z); n.yaw = n.yw = Math.PI / 2; n.v = 0; n.gy = 0; s.i = 0; s.w = 0; s.on = 0; s.tail = 0; n.hide = !!o.late; }, update(h) {
    const X = P.x - L.ox; if (!s.on) { if (!(o.go ? o.go(X) : true)) return; s.on = 1; n.hide = false; } const at = way[s.i]; gaze(n, P, h); if (!at) { stride(L, n, 0, h); return; }
    const d = at[0] - (n.x - L.ox); if (d < .15) { s.w += h; stride(L, n, 0, h, 3); if (s.w > (at[1] || 0)) { s.i++; s.w = 0; } return; } if (at[2]) n.z = damp(n.z, at[2], .5, h); stride(L, n, (o.v || 1.5) * Math.min(1, .35 + d), h);
  } }); return s;
}
// Those that cross: one behind the other on a slant, out of the dark behind us and away into the mist. a, b: [x, z]; gap: seconds between two of them
export function lane(L, a, b, N, gap, o = {}) {
  const g = L.g, P = g.player, len = Math.hypot(b[0] - a[0], b[1] - a[1]), v = o.v || 1.5, T = N * gap, yaw = Math.atan2(b[0] - a[0], b[1] - a[1]), Q = Array.from({ length: N }, (_, i) => { const n = one(L, a[0], a[1], { ...o, yaw, t: i * 1.9, s: (o.s || 1.5) * (1 + .09 * Math.sin(i * 2.3 + a[0])) }); n.i = i; return n; }), s = { n: Q, t: o.t0 || 0 };
  const put = (h) => { for (const n of Q) { const u = ((s.t - n.i * gap) % T + T) % T * v / len; n.hide = u > 1; if (n.hide) { n.gy = 0; continue; } n.x = L.ox + lerp(a[0], b[0], u); n.z = lerp(a[1], b[1], u); n.y = L.oy + H(n.x - L.ox, n.z); n.yaw = yaw; n.v = v; n.clip = WALK; n.rate = n.natural ? v / n.natural(WALK) : 1; if (h) { gaze(n, P, h, .8); n.sp = (n.sp || 0) + v * h; if (n.sp > .78 * n.s) { n.sp = 0; if (Math.abs(n.x - P.x) < 12 && n.z > -7) g.snd('thud', { x: n.x, y: n.y, z: n.z, v: .10 * n.s, r: 14 }); } } } };
  L.ent({ reset() { s.t = o.t0 || 0; put(0); }, update(h) { s.t += h; put(h); } }); return s;
}

// What is in the grass. It is never seen; the grass lies down where it goes. It keeps clear of the tall ones and of bare rock, and it is quick.
// zones: [[x0, x1], ...] where grass is; tall(): the ones on the path now; lead: { x, z } it goes for that first
export function low(L, o) {
  const g = L.g, P = g.player, N = o.n || 1, mk = i => ({ i, x: 0, z: 0, a: Math.PI, v: 0, on: 0, T: [], q: i * 2.1 }), all = Array.from({ length: N }, (_, i) => mk(i)), s = { all, e: 0, hunt: 0, near: 99, calm: 0, free: 1 }; const em = L.sound('leaves', 0, 0, 0, { v: 0, r: 22 }), em2 = L.sound('beastbreath', 0, 0, 0, { v: 0, r: 9 });
  const X = () => P.x - L.ox, zone = x => o.zones.find(q => x > q[0] && x < q[1]), prey = () => { const x = X(), q = zone(x); if (!q || P.dead || P.y - L.oy > line(x) + .8) return null; for (const n of o.tall()) if (!n.hide && Math.hypot(n.x - P.x, n.z) < SAFE) return null; return q; };
  const gap = (q, x) => Math.max(q[0] - x, x - q[1]); const wipe = m => { m.on = 0; m.T.length = 0; m.v = 0; };
  s.send = (m, x, z, a) => { m.on = 1; m.x = x; m.z = z; m.a = a; m.v = 5; m.T = [[x, z]]; };
  L.ent({ low: s, reset() { all.forEach(wipe); s.e = s.hunt = 0; s.near = 99; g.lay = null; em.v = em2.v = 0; s.goal = null; }, update(h) {
    const x = X(); if (x < o.x0 || x > o.x1) { if (g.lay && s.mine) { g.lay = null; s.mine = 0; em.v = em2.v = 0; all.forEach(wipe); } return; } s.mine = 1;
    const pz = s.goal ? null : prey(), z0 = zone(x) || o.zones.reduce((a, b) => gap(b, x) < gap(a, x) ? b : a); s.e = pz ? s.e + h * (g.player.vx * g.player.vx > 20 ? 1.5 : 1) : Math.max(0, s.e - 2.5 * h); s.hunt = s.e > .7 ? 1 : s.e < .1 ? 0 : s.hunt; s.near = 99; if (!pz || s.e < .05 || s.from === undefined) s.from = x; const reach = pz ? Math.min(11.4, (pz[1] - pz[0]) * .72) : 0, dash = pz && s.e < 5 && Math.abs(x - s.from) < reach && Math.abs(P.vx) > 1.6; /* a short dash from one tall one to the next is always hers: it runs at her heels. Who stops, or stays, is taken */ const lay = [], per = Math.floor(20 / N); let big = 0, bx = 0, bz = 0;
    for (const m of all) {
      if (!m.on) { if (!z0 || o.hold && o.hold()) continue; const c = clamp(x + 9 + m.i * 3, z0[0] + 1, z0[1] - 1); s.send(m, c, -7.5 - m.i, Math.PI * .5); m.v = 0; }
      // where it wants to be: at her, or going round her, just outside of what it does not dare
      let tx, tz, want; m.t = (m.t ?? m.q * 7) + h; if (s.goal) { [tx, tz] = s.goal; want = s.gv || 6; } else if (s.hunt) { tx = dash ? x - Math.sign(P.vx) * 1.7 : x; tz = 0; want = dash && Math.hypot(m.x - x, m.z) < 3.4 ? Math.abs(P.vx) + .5 : Math.abs(x - s.from) < reach ? 7.4 : 8.8; } else { const f = Math.sin(m.t * .33 + m.q) * 2.4 + m.t * .22 * (m.i % 2 ? -1 : 1) + m.q, idle = smooth(.05, .3, Math.sin(m.t * .55 + m.q * 3) * .5 + .4); tx = x + 3.2 + Math.cos(f) * 5.0; tz = -1.5 + Math.sin(f) * 4.5; want = 3.6 * idle; if (Math.hypot(tx - m.x, tz - m.z) < 1) want *= .3; }
      let dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; if (dash) { const ex = m.x - x, ez = m.z - .01, q = Math.hypot(ex, ez) || 1, k = smooth(2.3, 1.2, q) * 2.4; dx += ex / q * k; dz += ez / q * k; } if (!s.goal) for (const n of o.tall()) if (!n.hide) { const ex = m.x - (n.x - L.ox), ez = m.z - n.z, q = Math.hypot(ex, ez) || 1, k = smooth(SAFE + 1.9, SAFE + .5, q) * (s.hunt ? 1.2 : 2.6); dx += ex / q * k; dz += ez / q * k; if (q < SAFE + .4) want = Math.max(want, 4.5); }
      const aim = Math.atan2(dz, dx), turn = (s.hunt ? 8 : 3.4) * h; m.a += clamp(wrapPi(aim - m.a), -turn, turn); m.v = damp(m.v, want, s.hunt ? 5 : 2.4, h); const Z = s.goal ? [-90, 400] : z0 || [-99, 999]; m.x = clamp(m.x + Math.cos(m.a) * m.v * h, Z[0] + .5, Z[1] - .5); m.z = clamp(m.z + Math.sin(m.a) * m.v * h, -9, 3.0);
      const l = m.T[m.T.length - 1]; if (!l || Math.hypot(l[0] - m.x, l[1] - m.z) > 14 / per * .9) { m.T.push([m.x, m.z]); if (m.T.length > per - 1) m.T.shift(); } const pts = [...m.T, [m.x, m.z]].slice(-per); pts.forEach((p, i) => { const f = .25 + .75 * (i + 1) / pts.length; lay.push(p[0] + L.ox, p[1], i ? f : -f, H(p[0], p[1]) + L.oy); });
      const D = Math.hypot(m.x - x, m.z); if (D < s.near) { s.near = D; bx = m.x; bz = m.z; } big = Math.max(big, m.v * smooth(16, 2, D)); if (pz && s.hunt && !dash && D < .85 && !P.dead) { P.kill('caught'); g.snd('leaves', { x: P.x, y: P.y, v: 1.4 }); g.snd('thud', { x: P.x, y: P.y, v: 1 }); }
    }
    em.x = em2.x = bx + L.ox; em.y = em2.y = line(bx) + L.oy; em.z = em2.z = bz; em.v = damp(em.v, big * .20, 5, h); em2.v = damp(em2.v, s.near < 7 && big < 9 ? .5 : 0, 2, h); if (s.hunt && s.near < 14) { g.hunt(bx + L.ox); if (!s.cry) { s.cry = 1; g.snd('gasp', { v: .6 }); } } else s.cry = 0; g.lay = lay;
  } }); return s;
}
