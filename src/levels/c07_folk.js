// The sorters: grey smocks, slow, practised hands. Nobody here is ever in a hurry and nobody is ever rough. What they hold is really in their hands.
import { v3, quat, clamp, lerp, sat, smooth, damp, noise1, TAU } from '../math.js';
import { prop } from '../game.js';
import { dress } from './c04_folk.js';
const SMOCK = [[.150, .162, .160], [.138, .150, .152], [.160, .168, .162]], B0 = { bev: 0 };
const look = (id, o) => ({ id: 70 + id, c: SMOCK[id % 3], w: 1.04, len: .60, fl: 1.10, skirt: null, hat: 'none', hc: [.09, .085, .08], shawl: null, scarf: null, belt: null, arms: 'down', bag: 'case', bc: [.1, .1, .1], s: .97, bend: 3, nod: 12, tint: [.86, .82, .78], ...o });
export const SORT = [look(0, { hat: 'bun', hc: [.12, .115, .11], s: .94 }), look(1, { hat: 'kerchief', hc: [.21, .22, .21], s: .93 }), look(2, { hat: 'cap', hc: [.13, .14, .14], len: .5 }), look(3, { hat: 'none', len: .52 }), look(4, { hat: 'long', hc: [.05, .036, .024], s: .95 }), look(5, { hat: 'bun', hc: [.045, .03, .02], s: .96, w: .99 })];
// the smock is one piece: a band round the waist hides where the coat's two halves meet when somebody leans over a table
const AP = new Map(), apron = id => { const i = (id % 6) % 3; let g = AP.get(i); if (!g || !g.v.byteLength) AP.set(i, g = prop(q => { q.mat('wool', { c: v3.mul(SMOCK[i], .93) }).surf(16, 4, (u, v) => { const a = u * TAU, w = 1 + .05 * (1 - v); return [Math.sin(a) * lerp(.212, .203, v) * w, lerp(-.14, .20, v), Math.cos(a) * lerp(.186, .172, v) * w + .014 * v]; }, { uv: [1.5, 1] }); })); return g; };
const cloth = (k, c, w, d) => k.mat('wool', { c }).box(0, .008, 0, w, .016, d, B0);
// a sorter at (x, y, z) looking along yaw. o.T: height of the table over his floor; o.job: what the hands do; o.t0: where in it he begins
export function sorter(L, id, x, y, z, yaw, o = {}) {
  const g = L.g, n = L.npc({ x, y, z, yaw, clip: 'Idle', stand: o.stand ?? .8, far: o.far || 26, t: x * 3.7 + z, seed: Math.abs(x * 7.13 + z * 3.1) % 97 }), T = o.T ?? .92, s = { n, t: o.t0 || 0, up: 0, k: 1, stop: false, job: o.job, see: 0, x, y, z, yaw, look: null, hand: null }; dress(L, n, SORT[id % 6], { noShadow: o.noShadow }); n.bend = o.bend ?? 9; const band = L.dyn(apron(id), [0, -40, 0], { hide: true, noShadow: 1 }), w0 = n.wear, h0 = n.hands; n.wear = on => { w0(on); band.hide = !on; }; n.wear(true); const wear = (N, r) => { h0(N, r); band.set(r.gp[r.ix.hips], r.gq[r.ix.hips], N.s); };
  const at = (a, u, b) => { const f = [Math.sin(n.yw), 0, Math.cos(n.yw)]; return [n.x + (f[2] * a + f[0] * b) * n.s, n.y + u, n.z + (-f[0] * a + f[2] * b) * n.s]; }; s.at = at;
  const J = o.job && JOBS[o.job](L, s, o); const rest = S => at((S === 'L' ? 1 : -1) * .24, T + .035, .34);
  n.hands = (N, r) => { const q = J ? J.hands(s.t, at, T) : s.hand ? s.hand(at) : null; if (q || o.rest) for (const S of ['L', 'R']) { const m = S === 'L' ? 1 : -1; let p = q && q[S]; p = p ? (s.up > .01 && !(q && q.keep) ? v3.lerp(p, rest(S), smooth(0, 1, s.up)) : p) : rest(S); if (p === 0) continue; const f = [Math.sin(N.yw), 0, Math.cos(N.yw)]; r.ik('uarm' + S, 'farm' + S, 'hand' + S, v3.add(p, v3.add([0, .035, 0], v3.mul(f, -.07))), [f[2] * m * .8 - f[0] * .2, -.75, -f[0] * m * .8 - f[2] * .2], q && q.w !== undefined ? q.w : 1); } wear(N, r); if (J && J.place) J.place(s.t, at, T, r, N); };
  s.step = h => { s.k = damp(s.k, s.stop ? 0 : 1, 3, h); s.t += h * s.k; s.up = damp(s.up, s.stop ? 1 : 0, 2.2, h); if (s.look) { n.head = s.look; } else n.head = s.stop ? [-36 + (id * 7 % 9), ((x * 13) % 14) - 7] : [(o.nod ?? 20) + 5 * noise1(s.t * .31 + x), 9 * noise1(s.t * .23 + x * 2)]; };
  s.reset = () => { s.t = o.t0 || 0; s.up = 0; s.k = 1; s.stop = false; s.see = 0; s.look = null; n.x = x + L.ox; n.y = y + L.oy; n.z = z; n.yaw = n.yw = yaw; n.clip = 'Idle'; n.rate = 1; J && J.reset && J.reset(); }; L.ent({ reset: s.reset, update: h => { if (!o.hand) s.step(h); } }); return s;
}
const ph = (t, a, b) => smooth(a, b, t);
const JOBS = {
  // smooths a cloth, lifts its edge, lays it over, presses the fold, moves it to the pile
  fold(L, s, o) {
    const c = o.c || [.13, .10, .075], w = .30, d = .42, base = L.dyn(k => cloth(k, c, w, d), [0, -50, 0]), flap = L.dyn(k => k.mat('wool', { c: v3.mul(c, 1.12) }).box(w / 2, .006, 0, w, .012, d, B0), [0, -50, 0]), D = 8.6;
    const st = t => { const u = t % D; return { u, a: Math.PI * ph(u, 2.5, 4.3), mv: ph(u, 5.5, 6.6), back: ph(u, 7.4, 8.4) }; }, off = q => .50 * q.mv; // he has it on his left, then the next one comes from the right
    const mid = (t, at, T) => { const q = st(t), x = -.16 + off(q) - (q.u > 7.0 ? .95 * (1 - ph(q.u, 7.0, 8.2)) + .50 : 0); return { q, x: q.u > 7.0 ? x : x, T }; };
    return { hands(t, at, T) { const { q, x } = mid(t, at, T), sw = Math.sin(q.u * 2.6) * .10, a = q.a; if (q.u < 2.2) return { L: at(x + .34 + sw * .5, T + .03, .36 + sw), R: at(x - .06 - sw * .5, T + .03, .36 - sw) }; const e = [x + .02 + Math.cos(a) * w, T + .03 + Math.sin(a) * w]; const k = ph(q.u, 2.2, 2.5) * (1 - ph(q.u, 4.4, 4.8)); const pr = Math.sin(q.u * 4) * .08 * ph(q.u, 4.6, 5) * (1 - ph(q.u, 5.2, 5.5)); return { L: at(lerp(x - .02 + pr, e[0], k), lerp(T + .035, e[1], k), .26), R: at(lerp(x - .22 + pr, e[0], k), lerp(T + .035, e[1], k), .50) }; },
      place(t, at, T, r, N) { const { q, x } = mid(t, at, T), Y = quat.y(N.yw); base.set(at(x - .13, T, .38), Y, 1); flap.set(at(x + .02, T + .017, .38), quat.mul(Y, quat.z(q.a)), 1); } };
  },
  // takes a hat out of a box, turns it slowly and brushes the dust off
  brush(L, s, o) {
    const hat = L.dyn(k => { k.mat('wool', { c: o.c || [.085, .075, .062] }).lathe([0, 0, 0], [0, .13, 0], [[0, 0], [0, .16], [.08, .16], [.1, .095], [.8, .088], [1, .06], [1, 0]], 14); k.mat('black').lathe([0, .014, 0], [0, .04, 0], [[0, .098], [1, .097]], 14); }, [0, -50, 0]), br = L.dyn(k => { k.mat('wood').box(0, .035, 0, .055, .022, .16, B0); k.mat('beige').box(0, .012, 0, .045, .024, .14, B0); }, [0, -50, 0]);
    return { hands(t, at, T) { const a = t * 5.2, on = sat(Math.sin(t * .8) * 4 + 1.6), x = -.02 - .13 * Math.sin(a) * on; return { L: at(.12, T + .20, .34), R: at(x, T + .37 + .03 * Math.abs(Math.cos(a)) + .07 * (1 - on), .36) }; }, place(t, at, T, r, N) { const Y = quat.y(N.yw); hat.set(at(.02, T + .20, .36), quat.mul(Y, quat.y(t * .35)), 1); const h = r.gp[r.ix.handR]; br.set(v3.add(h, [Math.sin(N.yw) * .07, -.085, Math.cos(N.yw) * .07]), quat.mul(Y, quat.y(1.4)), 1); } };
  },
  // writes a label, lays it on the thing in front, takes the next
  write(L, s, o) {
    const lab = L.dyn(k => k.mat('paper', { c: [.46, .37, .215] }).box(0, 0, 0, .13, .004, .075, B0), [0, -50, 0]), pen = L.dyn(k => k.mat('black').beam([0, 0, 0], [-.05, .13, -.02], .009, .009, B0), [0, -50, 0]), D = 6.4;
    return { hands(t, at, T) { const u = t % D, go = ph(u, 4.4, 5.2) * (1 - ph(u, 5.8, 6.4)), w = u < 4.2 ? 1 : 0; return { L: at(.07 + .24 * go, T + .03 + .06 * Math.sin(go * Math.PI), .30 + .12 * go), R: at(-.05 + (w ? (u % 1.4) * .055 : 0), T + .045 + (w ? .006 * Math.sin(t * 22) : .03), .30 + (w ? .006 * Math.sin(t * 17) : 0) - Math.floor(u / 1.4) * .016) }; },
      place(t, at, T, r, N) { const u = t % D, go = ph(u, 4.4, 5.2), Y = quat.y(N.yw); lab.set(at(-.02 + .24 * go, T + .012 + .05 * Math.sin(go * Math.PI), .335 + .12 * go), Y, u > 5.7 && u < 6.0 ? .01 : 1); pen.set(v3.add(r.gp[r.ix.handR], [Math.sin(N.yw) * .08, -.07, Math.cos(N.yw) * .08]), Y, 1); } };
  },
  // takes a shoe from the crate on one side, turns it over, sets it down on the other
  shoe(L, s, o) {
    const sh = L.dyn(k => { k.mat('rub', { c: o.c || [.07, .04, .025], r: .5 }).box(0, .045, -.03, .07, .07, .13, B0); k.box(0, .028, .06, .072, .045, .11, B0); }, [0, -50, 0]), D = 5.2;
    const pos = (t, at, T) => { const u = t % D, a = ph(u, .5, 1.5), b = ph(u, 3.0, 4.0); return [lerp(lerp(-.42, .02, a), .40, b), T + .04 + .24 * a * (1 - b), .36, u]; };
    return { hands(t, at, T) { const [x, y, z, u] = pos(t, at, T), k = ph(u, 4.1, 5.0), f = ph(u, .2, .5), r = [lerp(x - .05, -.44, k), lerp(y + .02, T + .08, k)]; return { R: at(u < .5 ? -.44 : r[0], u < .5 ? T + .10 : r[1], z), L: at(lerp(x + .07, .24, smooth(1.3, .8, u) * 1), lerp(y + .02, T + .04, smooth(1.3, .8, u)), z) }; }, place(t, at, T, r, N) { const [x, y, z, u] = pos(t, at, T); sh.set(at(x, y - .03, z), quat.mul(quat.y(N.yw + ph(u, 1.6, 2.8) * 3), quat.x(Math.sin(Math.PI * ph(u, 1.4, 3)) * .8)), 1); } };
  },
};
export { smooth as sm };
