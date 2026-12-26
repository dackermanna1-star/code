// The Camp: power by hand. Thick cables with plugs she picks up, carries over her shoulder and puts into sockets, and the floodlights at the other end of them.
// A cable is a chain of points that hang, lie and drag. It is only looked at: all that matters to the way on is where its plug is and how long it is.
import { prop, lamp } from '../game.js';
import { v3, quat, clamp, lerp, sat, smooth, damp } from '../math.js';
import { H, line } from './c12_land.js';
export const FLOOD = [.86, 1, .93], ORANGE = [.33, .135, .028], RUB = [.020, .020, .021];
const R = .024, UP = [0, 1, 0];
const sheath = c => prop(k => { k.mat('rub', { c, r: .62, g: .8 }).lathe([-.5, 0, 0], [.5, 0, 0], [[0, R * .9], [.02, R], [.98, R], [1, R * .9]], 8); }), knuckle = c => prop(k => { k.mat('rub', { c, r: .62, g: .8 }).lathe([-R, 0, 0], [R, 0, 0], [[0, 0], [.15, R * .7], [.5, R], [.85, R * .7], [1, 0]], 8); });
export const plugMesh = k => { k.mat('rub', { c: RUB }).lathe([-.17, 0, 0], [-.05, 0, 0], [[0, .026], [.5, .034], [1, .046]], 12); k.mat('white', { c: [.36, .035, .022], r: .45 }).lathe([-.05, 0, 0], [.10, 0, 0], [[0, .046], [.04, .058], [.8, .058], [.8, .066], [1, .066]], 16); k.mat('white', { c: [.36, .035, .022] }).lathe([.10, 0, 0], [.104, 0, 0], [[0, .066], [.1, .054], [1, .054]], 16); k.mat('black').lathe([.06, 0, 0], [.064, 0, 0], [[0, .054], [1, 0]], 14); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; k.mat('steel', { c: [.3, .28, .2] }).cyl([.062, Math.cos(a) * .032, Math.sin(a) * .032], [.112, Math.cos(a) * .032, Math.sin(a) * .032], .007, { seg: 6 }); } };
export class Cable {
  // root: where it comes from. T: how long. lie: the way it lies at first, [[x, z], ...] from the root to the plug. reel: it runs off a drum at the root, and only what she has pulled off is seen
  constructor(L, o) {
    this.L = L; this.o = o; this.root = o.root; this.T = o.T; const n = this.n = Math.round(o.T / (o.seg || .3)); this.s = o.T / n; this.p = Array.from({ length: n + 1 }, () => [0, 0, 0]); this.q = this.p.map(a => a.slice()); const c = o.c || ORANGE, A = sheath(c), B = knuckle(c);
    this.a = this.p.slice(1).map((_, i) => L.dyn(A, [0, 0, 0], { hide: 1, noShadow: i % 2 })); this.b = this.p.slice(1).map(() => L.dyn(B, [0, 0, 0], { hide: 1, noShadow: 1 })); this.plug = L.dyn(plugMesh, [0, 0, 0]); this.end = [0, 0, 0]; this.dir = [1, 0, 0]; this.at = 'free'; this.sock = null; this.fs = 1; this.turn = 0; this.keep = {};
  }
  // equal steps along a line on the ground, with as much slack in it as the cable has left
  course(P, to) {
    const T = this.o.reel ? this.paid : this.T, M = 240, len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const W = len[len.length - 1], at = (t, A) => { const d = t * W; let i = 1; while (i < P.length - 1 && len[i] < d) i++; const u = sat((d - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1])), e = Math.min(1, t * 6, (1 - t) * 6), z0 = lerp(P[i - 1][1], P[i][1], u), x = lerp(P[i - 1][0], P[i][0], u) + A * .55 * e * Math.sin(d * 2.9 + 1), z = z0 + A * e * Math.sin(d * 1.9 + this.root[0]); return [x, H(x, z) + R + .02, z]; };
    const line3 = A => { const o = [this.root]; for (let i = 0; i <= M; i++) o.push(at(i / M, A)); if (to) o.push([to[0], (o[o.length - 1][1] + to[1]) / 2 - .1, to[2] + .16], to); return o; }, size = q => { let l = 0; for (let i = 1; i < q.length; i++) l += v3.len(v3.sub(q[i], q[i - 1])); return l; };
    let a = 0, b = 2; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (size(line3(m)) < T) a = m; else b = m; } const q = line3(a), f = size(q), m = this.n - Math.round(T / this.s), o = []; let j = 1, d = 0; for (let i = 0; i <= this.n; i++) { if (i <= m) { o.push(this.root.slice()); continue; } const want = f * (i - m) / (this.n - m); let l = v3.len(v3.sub(q[j], q[j - 1])); while (d + l < want && j < q.length - 1) { d += l; j++; l = v3.len(v3.sub(q[j], q[j - 1])); } o.push(v3.lerp(q[j - 1], q[j], sat((want - d) / Math.max(1e-6, l)))); } return o;
  }
  pose(name, P, to, paid) { this.paid = paid ?? this.o.paid ?? this.T; const K = this.keep[name] || (this.keep[name] = this.course(P, to)); K.forEach((a, i) => { this.p[i] = a.slice(); this.q[i] = a.slice(); }); this.wake = 1.5; this.end = this.p[this.n].slice(); this.turn = this.paid; this.snap = 1; }
  lay(P, paid) { this.at = 'free'; this.sock = null; this.pose('free' + P.length + P[0][0], P, null, paid); }
  fit(s, P, paid) { this.at = 'sock'; this.sock = s; s.c = this; this.pose('sock' + s.p[0], P, s.p, paid); }
  take() { if (this.sock) this.sock.c = null; this.sock = null; this.at = 'hand'; this.hold = 0; this.from = this.end.slice(); this.wake = 1; }
  into(s) { this.at = 'sock'; this.sock = s; s.c = this; this.wake = 2; }
  drop(vx = 0) { if (this.sock) this.sock.c = null; this.sock = null; this.at = 'free'; this.wake = 2; const n = this.n; for (const i of [n, n - 1]) this.q[i] = v3.sub(this.p[i], [vx / 120, 0, i === n ? .002 : 0]); }
  reach() { return v3.len(v3.sub(this.end, this.root)); }
  update(h, g) {
    const P = g.player, ox = this.L.ox, oy = this.L.oy, X = P.x - ox, Y = P.y - oy, n = this.n, p = this.p, q = this.q, s = this.s; this.wake -= h;
    if (this.at === 'hand') { // over her shoulder: the hand in front of her chest, the first loop on her back
      this.wake = 1.5; this.hold += h; this.fs = damp(this.fs, P.face, 9, h); const f = this.fs, bob = Math.sin(X * 4.6) * .018 * sat(Math.abs(P.mv)), low = P.crouch ? .42 : 0; let t = [X + f * .27, Y + .93 + bob - low, .15 + (P.z || 0)], d = v3.norm([f, -.42, .05]); const u = smooth(0, .34, this.hold); if (u < 1) t = v3.lerp(this.from, t, u);
      const i = P.st === 'use' && P.useI && P.useI.sock; if (i) { const k = smooth(0, .40, P.stT / (P.useI.dur || .9)); t = v3.lerp(t, i.p, k); d = v3.norm(v3.lerp(d, i.d, k)); } this.end = t; this.dir = d; this.sh = [X - f * .06, Y + 1.13 + bob * .6 - low, .16 + (P.z || 0)];
    } else if (this.at === 'sock') { this.end = this.sock.p; this.dir = this.sock.d; }
    if (this.wake < 0 && !this.snap) return;
    const fixed = this.at !== 'free', tail = fixed ? v3.mad(this.end, this.dir, -.15) : null; if (this.o.reel) { const w = Math.min(this.T, v3.len(v3.sub(this.end, this.root)) * 1.04 + .7); if (w > this.paid) this.paid = Math.min(w, this.paid + 5 * h); this.turn = damp(this.turn, this.paid, 9, h); }
    const m = Math.max(0, n - Math.ceil((this.o.reel ? this.paid : this.T) / s)), back = this.at === 'hand' && this.hold > .25; this.m = m;
    for (let i = 0; i <= m; i++) { p[i][0] = q[i][0] = this.root[0]; p[i][1] = q[i][1] = this.root[1]; p[i][2] = q[i][2] = this.root[2]; }
    // it is as thick as her wrist and heavy: it is hauled up, it never flies up, and nothing of it gets above the shoulder it lies on
    const cap = !fixed ? 99 : this.at === 'hand' && this.hold > .1 ? Math.max(this.end[1], Math.min(this.sh[1], this.end[1] + this.hold)) + .05 : this.end[1] + .06;
    for (let i = m + 1; i <= n; i++) { const a = p[i], b = q[i], vx = (a[0] - b[0]) * .97, vy = Math.min((a[1] - b[1]) * .985, .9 * h), vz = (a[2] - b[2]) * .97; b[0] = a[0]; b[1] = a[1]; b[2] = a[2]; a[0] += vx; a[1] += vy - 9.8 * h * h; a[2] += vz; }
    const pin = () => { if (tail) { p[n][0] = tail[0]; p[n][1] = tail[1]; p[n][2] = tail[2]; } if (back) { const a = p[n - 1], w = .5; a[0] = lerp(a[0], this.sh[0], w); a[1] = lerp(a[1], this.sh[1], w); a[2] = lerp(a[2], this.sh[2], w); } };
    const tie = (i, j, l, k) => { const a = p[i], b = p[j], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1e-6, e = (L - l) / L * k, wa = i <= m ? 0 : 1, wb = j === n && tail ? 0 : 1, w = wa + wb; if (!w) return; const A = e * wa / w, B = e * wb / w; a[0] += dx * A; a[1] += dy * A; a[2] += dz * A; b[0] -= dx * B; b[1] -= dy * B; b[2] -= dz * B; };
    for (let it = 0; it < 7; it++) { pin(); for (let i = n - 1; i >= m; i--) { const a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); tie(i, i + 1, s, L < s ? .3 : 1); } for (let i = n - 2; i >= m; i--) { const a = p[i], b = p[i + 2]; if (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < s * 1.8) tie(i, i + 2, s * 1.8, .35); } }
    pin(); for (let i = m + 1; i <= n; i++) { const a = p[i], b = q[i]; if (a[1] > cap) { a[1] = lerp(a[1], cap, .6); b[1] = Math.max(b[1], a[1]); } const y = (Math.abs(a[2]) < .7 ? line(a[0]) - .0 : H(a[0], a[2])) + R + .02; if (a[1] < y) { a[1] = y; if (b[1] < y) b[1] = y; const dx = a[0] - b[0], dz = a[2] - b[2], k = Math.hypot(dx, dz) < .0009 ? 1 : .45; b[0] += dx * k; b[2] += dz * k; } }
    if (!fixed) { this.end = v3.mad(p[n], this.dir, .15); this.dir = v3.norm(v3.lerp(this.dir, v3.norm(v3.sub(p[n], p[n - 1])), .1)); if (this.end[1] < line(this.end[0]) + .06) this.end[1] = line(this.end[0]) + .06; }
    // --- only the drawing from here on
    const W = a => [a[0] + ox, a[1] + oy, a[2]]; this.plug.set(W(this.end), quat.between([1, 0, 0], this.dir)); for (let i = 0; i < n; i++) { const A = this.a[i], B = this.b[i]; if (A.hide = B.hide = i < m) continue; const d = v3.sub(p[i + 1], p[i]), l = v3.len(d) || 1e-4; A.set(W(v3.lerp(p[i], p[i + 1], .5)), quat.between([1, 0, 0], v3.mul(d, 1 / l)), [l, 1, 1]); B.set(W(p[i + 1])); } this.snap = 0;
  }
}

// What she can do with them: pick a plug up, carry it, lay it down, put it into a socket, or take out what is in there. One pair of hands for the whole chapter.
export function hands(L, cables) {
  const g = L.g, P = g.player, S = { c: null, pick: 0 }, mood = L.zone('mood', -99, -98, { n: 'Walk_Tired', k: .5 });
  const down = v => { if (S.c) { S.c.drop(v); S.c = null; P.maxWalk = 0; mood.x0 = mood.x1 = -9e4; } }; S.down = down;
  // a socket at p that a plug goes into along d
  S.socket = (x, y, p, d, o = {}) => { const s = { p, d, c: null }, i = L.use(x, y, g => { if (S.c) { const was = s.c, c = S.c; if (was) was.drop(o.throw ?? -2.2); S.c = null; P.maxWalk = 0; mood.x0 = mood.x1 = -9e4; c.into(s); g.snd('couple', { x: L.ox + p[0], y: L.oy + p[1], v: .8 }); o.on && o.on(g, s, c); } else if (s.c) { const c = s.c; c.take(); S.c = c; g.snd('latch', { x: L.ox + p[0], y: L.oy + p[1], v: .8 }); g.snd('spark', { x: L.ox + p[0], y: L.oy + p[1], v: .25 }); o.on && o.on(g, s, null, c); } }, { hand: p, r: .5 }); i.sock = s; s.i = i; return s; };
  L.ent({
    reset() { S.c = null; S.pick = null; mood.x0 = mood.x1 = -9e4; }, update(h, g, I) {
      for (const c of cables) c.update(h, g); const X = P.x - L.ox, Y = P.y - L.oy; for (const s of S.all || []) s.i.off = !S.c && !s.c;
      if (S.pick) { S.t += h; const c = S.pick; if (S.t > .42 && c.at === 'free') { c.take(); S.c = c; g.snd('grab', { v: .6, surf: 'metal' }); g.snd('rope', { v: .3 }); } if (S.t > .95) { S.pick = null; if (P.st === 'scene') P.set('ground'); } return; }
      if (S.c) {
        const c = S.c, d = c.reach(), T = c.T * .97, a = X - c.root[0]; mood.x0 = P.x - 2; mood.x1 = P.x + 2; P.maxWalk = lerp(2.25, 1.55, sat(d / 14)); I.sprint = 0;
        if (d > T - 1.2 && I.x * a > 0) { I.x0 = I.x0 ?? I.x; I.x = I.x0 * sat((T - d) / 1.2); if (d > T - .1 && !S.end) { S.end = 1; g.snd('rope', { v: .6 }); } } else if (d < T - 1.4) S.end = 0;
        S.way = (S.way || 0) + Math.abs(P.vx) * h; if (S.way > 1.1) { S.way = 0; g.snd('shuffle', { v: .16, y: P.y }); g.snd('rope', { v: .10 }); }
        if (P.st !== 'ground' && P.st !== 'use') down(0); else if (I.grabP && P.st === 'ground' && !P.nearUse()) { I.grabP = 0; down(P.face * .8); g.snd('rope', { v: .4 }); g.snd('scrape', { v: .3 }); }
        else if (g.hero) { const f = P.face, s = f > 0 ? 'R' : 'L', q = f > 0 ? 'L' : 'R', w = [c.end[0] + L.ox, c.end[1] + L.oy, c.end[2]], K = v3.norm; if (P.st === 'ground') { g.hero.hands.ask(s, v3.mad(w, c.dir, -.07), K([f * .30, .60, -.72]), K([f * .15, -.6, -.75]), { pole: [-f * .5, -1, .35], curl: 74, k: 30 }); g.hero.hands.ask(q, v3.add(w, [-f * .13, .09, -.02]), K([f * .35, .5, .75]), K([0, -.75, -.4]), { pole: [-f * .2, -1, -.7], curl: 74, k: 30 }); } }
      } else if (I.grabP && P.st === 'ground') { let b = null, bd = .85; for (const c of cables) if (c.at === 'free' && c.end[1] - Y < 1 && Y - c.end[1] < .6) { const d = Math.abs(c.end[0] - X); if (d < bd) { bd = d; b = c; } } const u = g.inter.some(i => !i.off && Math.abs(i.x - P.x) < Math.min(i.r || .75, bd) && Math.abs(i.y - P.y - .8) < 1.3); if (b && !u) { I.grabP = 0; S.pick = b; S.t = 0; stoop(g, L, b, S); } }
    }
  }); return S;
}
// down on one knee to a plug on the ground, and up again with it
function stoop(g, L, c, S) { const P = g.player, dx = c.end[0] + L.ox - P.x; if (Math.abs(dx) > .08) P.face = Math.sign(dx); P.set('scene'); P.sceneKey = 'stoop'; P.sceneBlend = .3; P.sceneHips = undefined; P.scenePlant = 1; P.sceneYaw = P.face * (Math.PI / 2 - .3); P.scene = (H, P) => { const t = S.t, a = smooth(0, .36, t) * (1 - smooth(.55, .95, t)), r = H.r; r.sample('Idle', H.t, H.p); const q = H.cq || (H.cq = r.pose()); r.sample('Crouch_Idle', H.t, q); H.mixInto(H.p, q, a); H.bend(26 * a); const s = P.face > 0 ? 'R' : 'L', e = [c.end[0] + L.ox, c.end[1] + L.oy, c.end[2]]; if (t < .8) H.hands.ask(s, e, v3.norm([P.face * .5, -.75, -.3]), v3.norm([-P.face * .2, -.8, -.5]), { pole: [-P.face * .4, .3, .8], curl: t > .36 ? 74 : 20, k: 20 }); }; }

// A floodlight on a mast. It does not simply go on: one flash, dark again, then it climbs.
export function flood(L, x, y, z, aim, o = {}) {
  const l = L.spot([x, y, z], aim, o.r || 24, o.deg || 34, o.I || 500, o.c || FLOOD, { inn: .12, vol: .0045, soft: .006, pri: 3, k: 0, spec: .4, ...o.l }), D = v3.norm(v3.sub(aim, [x, y, z])), Q = quat.between([0, 0, 1], D), n = o.n || 2, w = (n - 1) / 2;
  const face = L.dyn(k => { for (let i = 0; i < n; i++) k.mat(lamp(o.c || FLOOD, o.e || 14)).bx((i - w) * .52 - .19, (i - w) * .52 + .19, -.13, .13, .165, .172, { bev: 0 }); }, [x, y, z], { hide: 1, noShadow: 1 }), dead = L.dyn(k => { for (let i = 0; i < n; i++) k.mat('glassD', { c: [.05, .056, .058] }).bx((i - w) * .52 - .19, (i - w) * .52 + .19, -.13, .13, .160, .166, { bev: 0 }); }, [x, y, z], { noShadow: 1 }); face.set(v3.add([x, y, z], [L.ox, L.oy, 0]), Q); dead.set(v3.add([x, y, z], [L.ox, L.oy, 0]), Q);
  const halo = o.halo === 0 ? null : L.glow(x + D[0] * .3, y + D[1] * .3, z + D[2] * .3 + .1, o.halo || 5, o.halo || 5, .15, o.c || FLOOD), snd = L.sound('neon', x, y - 1.5, z, { v: 0, r: 13 });
  const F = { l, on: 0, t: 9, k: 0, mast: [x, y, z, n, Q], set(on, now) { on = on ? 1 : 0; if (now) { this.on = on; this.t = 9; } else if (on !== this.on) { this.on = on; this.t = 0; this.n = 0; } }, get lit() { return this.on && this.t > .3; },
    step(h, g) { const t = this.t += h; let k; if (!this.on) k = t > 1 ? 0 : Math.exp(-t * 13); else k = t < .09 ? .75 : t < .34 ? 0 : t < .40 ? .4 : t < .52 ? .08 : lerp(.55, 1, smooth(.52, 2.2, t)); const f = o.dim ? o.dim() : 1; this.k = k * f; l.k = this.k; face.hide = this.k < .06; face.em = Math.min(1, .25 + this.k); if (halo) { halo.hide = this.k < .03; halo.w[3] = .15 * this.k; } snd.v = .35 * this.k; if (this.on && t < .6) { if (!this.n) { this.n = 1; g.snd('flickon', { x: x + L.ox, y: y + L.oy, v: .8, r: 30 }); g.snd('spark', { x: x + L.ox, y: y + L.oy, v: .3, r: 30 }); } } } };
  return F;
}
