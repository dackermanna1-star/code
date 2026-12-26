// 4. The Queue. A covered market at night. Several hundred people in one line, all facing the forest, who take one step together now and then.
// The one idea: a place in the line is a person-sized gap that moves with it. In the gap and in step she is one of them; anywhere else she is not.
import { Level } from '../game.js';
import { v3, quat, lerp, sat, smooth, damp, clamp, noise1 } from '../math.js';
import { enter, leave } from '../necks.js';
import { hunter } from '../threat.js';
import { mover } from '../parts.js';
import { LOOKS, POLICE, dress, figure } from './c04_folk.js';
import { dressing } from './c04_dress.js';
// street, gallery under the roof; the line: one metre a place, 140 places, every seventh of them empty
export const F = -9, G = -3.2, N = 140, X0 = 13, GAP = 7, PLACE = 3, POOL = 28;
// how far back the line stands: it comes round the first stall, runs beside her, passes behind the row of stalls and comes back
export const zq = x => -.52 - 2.4 * smooth(67, 60, x) - 3.9 * smooth(96.5, 102, x) * smooth(133, 127.5, x);
const PI2 = Math.PI / 2, LINED = [[66.4, 98], [131.5, 148.4]], SHUT = 152;

export function queue(g, ox, oy) {
  const L = new Level(g, 'The Queue', ox, oy, 104), P = g.player, R = L.R, X = x => x + ox, Y = y => y + oy; L.k.wet = .5;
  L.check(1.2, .02); enter(L); leave(L);

  // ---------------------------------------------------------------- the ground
  L.line([[8, 0], [10.2, 0], [12.6, .62], [19.4, .62], [21.6, .1], [24.6, .1]], { surf: 'metal' }); L.solid(28.8, 30, -.4, 7, { climb: false }); L.line([[28.6, .1], [28.8, .1]], { surf: 'metal' });
  L.solid(8, 24.4, -.9, -.5, { climb: false }); L.solid(24.2, 24.6, -3.2, .06, { climb: false }); L.solid(28.8, 57.4, -.5, -.1, { climb: false });
  L.check(27.0, G + .02); L.solid(24.2, 57, G - .25, G, { surf: 'wood', climb: false }); L.solid(41.0, 44.6, G + 1.12, G + 2.9, { climb: false }); L.solid(34.2, 35.4, G, G + .62, { surf: 'soft' });
  L.line([[57.2, -5.0], [61.7, -6.75]], { surf: 'soft', climb: false }); L.solid(56.6, 61.0, F, -7.0, { climb: false }); L.solid(56.4, 57.2, -7, G - .25, { climb: false });
  L.line([[60, F], [203.4, F], [214.6, -3], [222, -3]]); L.check(62.6, F + .02);
  L.solid(64.5, 65.9, F, F + 1.42, { surf: 'soft' }); // a barrow of sacks: the last thing she can stand behind
  L.solid(99.8, 103.4, F + .80, F + 3.4, { climb: false }); L.check(104.6, F + .02); L.solid(111.8, 118.6, F + 1.12, F + 3.4, { climb: false }); L.zone('hide', 99.6, 103.6, { y0: F - .5, y1: F + 2, deep: 1 }); L.zone('hide', 111.6, 118.8, { y0: F - .5, y1: F + 2, deep: 1 });
  L.solid(127.6, 128.9, F, F + .98, { surf: 'wood' }); L.check(130.2, F + .02);

  // ---------------------------------------------------------------- the line
  const Q = g.flags.queue = { step: 1.15, s: 0, t: 0, ph: 0, v: 0, n: 0, hold: 2.1, run: 0, shut: 0, turn: 0, x: i => X0 + (i + Q.s) % N }, HATCH = [149.9, F + 1.3, -1.9];
  const still = Array.from({ length: N }, (_, i) => i % GAP === PLACE ? null : L.dyn(figure(LOOKS[i % POOL]), [X0 + i, F, zq(X0 + i)], { hide: true })), off = Array.from({ length: N }, () => [R.r(-.07, .07), R.r(-.10, .08), R.r(-.13, .13), R.r(0, .16)]);
  const pool = LOOKS.map((k, i) => { if (i % GAP === PLACE) return null; const n = dress(L, L.npc({ x: 60, y: F, z: -3, yaw: PI2, clip: 'Idle', t: i * 1.7, far: 40, hide: true, stand: .8 }), k); n.puff = L.fxe('steam', [60, F, 0], { rate: 22, v: [.42, .07, .02], life: 1.5, s: .035, gs: .17, a: .22, c: [.27, .26, .24], off: 1 }); return n; });
  const gapAt = lx => { let b = null; for (let i = PLACE; i < N; i += GAP) { const x = Q.x(i); if (!b || Math.abs(x - lx) < Math.abs(b.x - lx)) b = { i, x }; } return b; };
  // her own place in it: she slips into a gap when she stops there, and keeps it by walking when the line walks
  const me = g.flags.me = { in: 0, ok: 0, out: 0, z: 0, gap: null, mood: L.zone('mood', 64, 149, { n: 'Walk_Tired', k: 0 }) };
  const place = h => {
    const lx = P.x - ox, lined = LINED.some(([a, b]) => lx > a && lx < b) && P.y < Y(F + .4) && !P.dead; me.gap = lined ? gapAt(lx) : null; const e = me.gap ? me.gap.x - lx : 9, a = Math.abs(e), hunted = g.huntT > 0;
    if (me.in) { if (!lined || a > .64 || P.crouch || P.st !== 'ground' || hunted) me.in = 0; } else if (lined && a < .5 && Math.abs(P.mv) < 1.5 && !P.crouch && P.st === 'ground' && !hunted) me.in = 1;
    me.out = me.in ? 0 : me.out + h; me.ok = me.in || me.out < .28; me.z = damp(me.z, me.in ? zq(lx) + .06 : 0, me.in ? 3.2 : 5, h); if (Math.abs(me.z) > .004) P.z = me.z * Math.exp(7 * h); me.mood.k = me.in ? .8 : 0;
    if (me.in) { me.held = 1; P.maxWalk = Q.ph === 1 ? clamp(Q.v + e * 2.4, .12, 1.5) : 1.15; } else if (me.held) { me.held = 0; P.maxWalk = 0; }
  };
  L.ent({ reset() { const cx = g.checks[g.cp].x - ox; Q.s = 0; Q.t = 0; Q.ph = 0; Q.v = 0; Q.n = 0; Q.hold = 2.1; Q.shut = cx > 143 ? 2 : 0; Q.run = cx > 20 && !Q.shut ? 1 : 0; Q.creep = 0; Q.long = 0; me.in = me.held = 0; me.z = 0; for (const n of pool) if (n) n.slot = -1; },
    update(h) {
      Q.t += h; Q.v = 0; const lx = P.x - ox, was = Q.s;
      if (Q.ph === 0 && Q.t > Q.hold && Q.run) { Q.ph = .5; Q.t = 0; g.snd('lever2', { v: .9, x: X(HATCH[0]), y: Y(HATCH[1]), r: 150 }); }
      else if (Q.ph === .5 && Q.t > .34) { Q.ph = 1; Q.t = 0; Q.s0 = Q.s; const cx = clamp(P.x, X(20), X(146)); g.snd('scrape', { v: 1, pr: .62, x: cx, y: Y(F), z: -2, r: 60 }); for (let i = 0; i < 5; i++) g.snd('step', { k: 'walk', surf: i % 2 ? 'soft' : 'conc', v: .7, x: cx + (i - 2) * 2.1, y: Y(F), z: -1 - i % 3 }); }
      else if (Q.ph === 1) { const u = sat(Q.t / Q.step), e = u * u * (3 - 2 * u); Q.s = Q.s0 + e; Q.v = (Q.s - was) / h; if (u >= 1) { Q.s = Q.s0 + 1; Q.ph = 0; Q.t = 0; Q.n++; Q.hold = lx > 128 ? 1.35 : 2.0; Q.step = lx > 128 ? 1.0 : 1.15; if (Q.once) { Q.run = 0; Q.once = 0; } if (me.in && lx > 138.6 && lx < 140.4 && !Q.long) { Q.long = 1; Q.hold = 4.0; } } }
      if (Q.shut === 1) Q.creep += h * 1.1; // the last ones go through under the falling shutter
      place(h); if (g.cam) paint(h);
    } });
  // near her they are real people, further off they are still figures in the same clothes
  const paint = h => {
    const cx = g.cam.at[0] - ox, go0 = Q.ph === 1, used = new Set(); for (let i = 0; i < N; i++) { if (i % GAP === PLACE) continue; let x = Q.x(i); if (Q.shut && x > 147.6) { x += Q.creep; if (Q.shut === 2) x = 999; } const o = off[i], d = still[i], gone = x > SHUT + .6 || P.x > X(153.5) || i === Q.gone, near = !gone && Math.abs(x - cx) < 11.2 && (g.cam.wide === undefined);
      const z = zq(x) + o[1], yaw = PI2 + o[2] - Math.atan2(zq(x + .4) - zq(x - .4), .8), go = (go0 && Q.t > o[3] && Q.t < Q.step - .14 + o[3]) || (Q.shut === 1 && x > 147.7);
      d.hide = near || gone; if (!d.hide) { const b = go ? Math.sin(Q.t * 11 + i) : 0; d.set([X(x + o[0]), Y(F) + Math.abs(b) * .022, z], quat.mul(quat.y(yaw), quat.z(b * .03)), LOOKS[i % POOL].s); }
      if (near) { const n = pool[i % POOL]; used.add(n); if (n.slot !== i) { n.slot = i; n.yaw = n.yw = yaw; n.key = ''; if (n.r) n.r.first = true; } n.hide = false; n.wear(true); n.x = X(x + o[0]); n.y = Y(F); n.z = z; n.yaw = yaw; const c = go ? (n.look.hat === 'bun' ? 'Walk_Old' : 'Walk_Slow') : 'Idle'; if (n.clip !== c) n.clip = c; n.bend = damp(n.bend, c === 'Walk_Old' ? 0 : n.look.bend, 4, h); n.rate = go ? Math.max(.8, (Q.shut === 1 ? 1.1 : Q.v) / (n.natural ? n.natural(c) : 1)) : .55; n.head = Q.stare ? Q.stare(n) : [n.look.nod, 0]; const e = n.puff, w = Q.ph === 0 ? Q.t - .35 - o[3] * 2.4 : -1; e.off = !(w > 0 && w < .62); e.p = [n.x + .20, n.y + (n.look.nod > 14 ? 1.50 : 1.56) * n.s, n.z + .04]; } }
    for (const n of pool) if (n && !used.has(n)) { n.hide = true; n.slot = -1; n.wear(false); n.puff.off = 1; }
  };

  // ---------------------------------------------------------------- two men counting. The first carries the torch and is the one who sees
  const MATE = { ...POLICE, id: 41, w: 1.0, s: 1.0, c: [.019, .022, .029] };
  const pair = (o, m = {}) => {
    const s = hunter(L, { y: F, torch: 1, z: -1.75, run: 4.5, think: 1.15, r: 9, climb: 1.2, post: 'Wait_A', npc: { far: 34 }, ...o }), n = dress(L, s.n, POLICE), b = m.none ? null : dress(L, L.npc({ x: o.x + 1.2 * -(o.face || 1), y: F, z: m.z ?? -2.35, yaw: (o.face || 1) * PI2, clip: 'Idle', far: 34, stand: 0 }), MATE); s.mate = b; n.tint = [...POLICE.tint, 1];
    L.ent({ reset() { if (b) { b.x = n.x - s.face * 1.2; b.v = 0; b.z = m.z ?? -2.35; } s.nt = 0; n.z = o.z ?? -1.75; }, update(h) {
      const calm = s.st === 'calm' || s.st === 'home', busy = s.st === 'shout' || s.st === 'chase' || s.st === 'search'; n.wear(!n.hide && Math.abs(n.x - g.cam.at[0]) < 34);
      if (!busy && (me.ok || (o.blind && o.blind(P.x - ox)))) { s.see = 0; if (s.st === 'notice') { s.t = Math.min(s.t, .8); s.nt += h; if (s.nt > 1.5) { s.nt = 0; s.set('home'); } } } n.z = damp(n.z, busy ? -.22 : o.z ?? -1.75, 2.4, h);
      // the light goes from face to face, and drops to the ground where nobody stands
      if (calm && !s.held && s.l) { const f = s.face, u = n.x - ox + f * 2.1 - X0 - Q.s, i = ((Math.round(u) % N) + N) % N, x = X(Q.x(i)), empty = i % GAP === PLACE && !(me.in && me.gap && me.gap.i === i), t = o.aim ? [X(o.aim[0]), Y(o.aim[1]), o.aim[2]] : [x, Y(F) + (i % GAP === PLACE ? empty ? .1 : 1.2 : 1.5), zq(x - ox)]; s.at = s.at && Math.abs(s.at[0] - t[0]) < 6 ? s.at.map((q, j) => damp(q, t[j], 7, h)) : t; s.l.d = v3.norm(v3.sub(s.at, s.l.p)); if (i !== s.ci && Math.abs(n.vx) > .3) { s.ci = i; g.snd('flickon', { v: .10, pr: 1.9, x: n.x, y: n.y + 1, r: 11 }); } }
      if (b) { if (m.stay) { b.wear(Math.abs(b.x - g.cam.at[0]) < 34 && !b.hide); return; } b.hide = n.hide; b.wear(!n.hide && Math.abs(b.x - g.cam.at[0]) < 34); const e = n.x - s.face * 1.25 - b.x, v = clamp(e * 2.6, -4.6, 4.6); b.v = damp(b.v, Math.abs(e) < .12 ? 0 : v, 6, h); b.x += b.v * h; const V = Math.abs(b.v), c = V > 2.1 ? 'Jog_Fwd' : V > .12 ? 'Walk' : 'Idle'; b.clip = c; b.rate = V > .12 && b.natural ? V / b.natural(c) : 1; b.yaw = (V > .12 ? Math.sign(b.v) : s.face) * PI2; b.y = n.y; b.z = damp(b.z, busy ? -.75 : m.z ?? -2.35, 2.4, h); b.head = calm ? [16, s.face * 26] : [0, 0]; }
    } }); return s;
  };
  // the first pair waits at the far end until she has come down, so that what they do can be watched from behind the barrow. The third man walks alone
  const c1 = g.flags.c1 = pair({ x: 86, face: -1, beat: [66.4, 86], reach: [62, 98.6], wait: 1.8, walk: 1.2 }); const c0 = g.flags.c0 = pair({ x: 97, face: 1, beat: [77.5, 97], reach: [62, 98.6], wait: 1.8, walk: 1.25 }, { none: 1 });
  L.ent({ reset() { c0.go = 0; }, update() { const wait = (c, t) => { if (c.st === 'calm') { c.dir = 1; c.wt = t; } }; if (P.y > Y(F + 1)) wait(c1, .4); if (P.x > X(68) && P.y < Y(F + 1) && c1.n.x < P.x - 2) c0.go = 1; if (!c0.go) wait(c0, .4); } });

  // ---------------------------------------------------------------- seen from the gallery: a man steps out of line
  const act = g.flags.act = { t: -1, i: PLACE + GAP * 4 }; { // place 31: x 44 to begin with
    const man = dress(L, L.npc({ x: 44, y: F, z: -2.9, yaw: PI2, clip: 'Idle', far: 40, stand: .8 }), LOOKS[9]), c = [0, 1].map(j => dress(L, L.npc({ x: 57 + j * 1.2, y: F, z: -4.1 - j * .5, yaw: -PI2, clip: 'Walk', far: 40, stand: 0 }), j ? MATE : POLICE)), l = L.spot([57, F + 1.3, -4], [52, F + .6, -3], 14, 15, 60, [.90, .96, 1], { vol: .05, soft: .004, inn: .3, pri: 2 }); let aim = null;
    const go = (n, x, z, sp, h, yaw) => { const d = [x - n.x, z - n.z], a = Math.hypot(d[0], d[1]); if (a < .06) { n.clip = 'Idle'; n.rate = .6; if (yaw !== undefined) n.yaw = yaw; return 1; } const s = Math.min(a, sp * h); n.x += d[0] / a * s; n.z += d[1] / a * s; n.clip = 'Walk'; n.rate = n.natural ? sp / n.natural('Walk') : 1; n.yaw = Math.atan2(d[0], d[1]); return 0; };
    L.ent({ reset() { act.t = -1; act.ph = 0; aim = null; man.z = zq(44); man.yaw = PI2; c.forEach((n, j) => { n.x = X(58 + j * 1.2); n.z = -4.1 - j * .5; }); }, update(h) {
      const lx = P.x - ox, up = P.y > Y(F + 3) && lx > 20, x0 = X(Q.x(act.i)), on = lx < 64 && act.ph < 6 && g.checks[g.cp].x < X(60); man.hide = !on; c.forEach(n => n.hide = !on); [man, ...c].forEach(n => n.wear(on && !n.hide)); l.k = on ? 1 : 0; if (!on) return; if (act.t < 0 && up && (lx > 31.5 || Q.n > 3)) act.t = 0; if (act.t >= 0) act.t += h; const t = act.t;
      if (act.ph === 0) { man.x = x0; man.z = zq(x0 - ox); const w = Q.ph === 1; man.clip = w ? 'Walk_Slow' : 'Idle'; man.rate = w && man.natural ? Math.max(.8, Q.v / man.natural('Walk_Slow')) : .6; man.head = [t > 2.4 ? -6 : 10, t > 2.4 ? 14 : 0]; if (t > 3.4 && Q.ph === 0) { act.ph = 1; act.mx = man.x + 2.6; } }
      if (act.ph > 0 && act.ph < 5) Q.t = Math.min(Q.t, Q.hold - .6); // nobody else moves while it happens
      if (act.ph === 1) { man.head = [0, 0]; if (go(man, act.mx, -1.75, .85, h, PI2)) { act.ph = 2; act.u = t; } } const far = c[0].x - man.x;
      if (act.ph === 2) { man.head = [22, 0]; man.yaw = PI2 * .8; }
      if (t >= 0 && act.ph < 3) { const T = act.ph ? man.x + .85 : -1e9; c.forEach((n, j) => { const s = act.ph ? 1.55 : 1.05, d = act.ph && !j ? man.x + .8 : man.x - .75; if (act.ph ? go(n, d, j ? -2.35 : -1.9, s, h, j ? PI2 * .9 : -PI2) : go(n, n.x - 9, n.z, s, h)) n.there = 1; else n.there = 0; }); if (act.ph === 2 && c[0].there && c[1].there) { act.ph = 3; act.u = t; } }
      if (act.ph === 3 && t > act.u + 1.5) { act.ph = 4; act.u = t; Q.t = 0; act.to = [man.x + 3.2, -7.6]; }
      if (act.ph >= 4) { const k = [0, .1, -.9]; let done = go(man, act.to[0], act.to[1], .82, h); go(c[0], act.to[0] + .75, act.to[1] - .9, .92, h); go(c[1], act.to[0] - .7, act.to[1] + .55, .84, h); if (act.ph === 4 && t > act.u + 2.4) act.ph = 5; if (done) act.ph = 6; }
      const s = c[0], f = Math.sin(s.yw), w = Math.cos(s.yw), T = act.ph === 0 ? [s.x - 3.4, Y(F + 1.35), zq(s.x - ox - 3.4)] : act.ph < 4 ? [man.x, Y(F + 1.25), man.z] : [s.x + f * 4, Y(F + .3), s.z + w * 4]; l.p = [s.x + f * .42, Y(F + 1.3), s.z + w * .42]; aim = aim ? aim.map((q, j) => damp(q, T[j], 5, h)) : T; l.d = v3.norm(v3.sub(aim, l.p));
    } });
  }

  // ---------------------------------------------------------------- the roof: a patched hole, held shut by a tarpaulin with the rain in it
  const tarp = L.body(26.6, -.14, 4.0, .24, { type: 'kinematic', surf: 'soft', climb: false, hit: null, float: 0, onReset: b => b.setActive(true) }), rip = g.flags.rip = { t: -1 };
  L.ent({ reset() { rip.t = -1; if (g.checks[g.cp].x > X(20)) { rip.t = 9; tarp.b.setActive(false); } }, update(h) { const on = P.x > X(25.1) && P.x < X(28.7) && P.y < Y(.4) && P.y > Y(-.4) && P.st === 'ground'; if (rip.t < 0 && on) { rip.t = 0; g.snd('rope', { v: .8 }); g.snd('creak', { v: .9 }); } if (rip.t >= 0) rip.t += h; if (rip.t > .75 && tarp.b.isActive()) { tarp.b.setActive(false); g.snd('tarp', { v: 1 }); g.snd('sf3', { v: .9, pr: .6 }); g.snd('splash', { v: .5, y: Y(G) }); g.fxBurst && g.fxBurst('splash', P.x, Y(-.1), 6); Q.run = 1; } } });

  // ---------------------------------------------------------------- under the trestles: he lifts the cloth, looks at her, and lets it fall
  const tp = g.flags.tarp = { t: -1, ph: 0, up: 0, k: 0 }; { const a = dress(L, L.npc({ x: 126, y: F, z: -2.35, yaw: -PI2, clip: 'Walk', far: 30, stand: 0, hide: true }), POLICE), b = dress(L, L.npc({ x: 127.4, y: F, z: -2.9, yaw: -PI2, clip: 'Walk', far: 30, stand: 0, hide: true }), MATE), l = L.spot([126, F + 1.3, -2.3], [120, F + .4, -1.8], 12, 19, 70, [.92, .97, 1], { vol: .05, soft: .004, inn: .3, pri: 3 }), fill = L.point([115, F + .8, -1.5], 2.6, 0, [1, .88, .74], { spec: .2 }); l.k = 0; fill.k = 0; fill.I0 = 1.5; tp.a = a; const h0 = a.hands;
    a.hands = (N, r) => { const f = [Math.sin(N.yw), 0, Math.cos(N.yw)], s = [f[2], 0, -f[0]], k = tp.up; h0(N, r); const T = v3.add([N.x, N.y, N.z], v3.add(v3.mul(f, .42 + .12 * k), v3.mul(s, -.16))); T[1] += lerp(1.26, .92, k); r.ik('uarmR', 'farmR', 'handR', T, [0, -1, 0], 1); if (tp.edge && k > .05) r.ik('uarmL', 'farmL', 'handL', tp.edge, [s[0], -.4, s[2]], smooth(0, .3, k)); };
    const walk = (n, x, sp, h) => { const d = x - n.x, s = Math.min(Math.abs(d), sp * h); n.x += Math.sign(d) * s; const m = Math.abs(d) > .03; n.clip = m ? 'Walk' : 'Idle'; n.rate = m && n.natural ? sp / n.natural('Walk') : .8; if (m) { n.yaw = Math.sign(d) * PI2; const q = Math.floor(n.x / .72); if (q !== n.q) { n.q = q; g.snd('step', { k: 'walk', surf: 'conc', v: 1, x: n.x, y: n.y, z: -2 }); } } return !m; };
    L.ent({ reset() { tp.t = -1; tp.ph = 0; tp.up = 0; tp.i = -1; a.x = X(121.5); b.x = X(122.9); tp.cam = 0; a.z = -2.35; a.hide = b.hide = true; g.camO = null; tp.slow = 0; }, update(h) {
      const lx = P.x - ox; a.wear(!a.hide); b.wear(!b.hide); if (tp.t < 0) { l.k = 0; if (lx > 112.1 && lx < 118 && P.y < Y(F + 1) && g.checks[g.cp].x < X(120)) { tp.t = 0; a.hide = b.hide = false; } else return; }
      tp.t += h; let to = 0; const f = [Math.sin(a.yw), Math.cos(a.yw)];
      if (tp.ph === 0) { const T = clamp(P.x + .74, X(112.3), X(118.2)); walk(b, T + 1.7, 1.45, h); P.maxWalk = lerp(1.2, .35, smooth(4.5, 1.2, a.x - P.x)); tp.slow = 1; if (walk(a, T, 1.45, h) || a.x < T) { tp.ph = 1; tp.u = 0; tp.i = clamp(Math.floor((P.x - ox + .62 - 111.8) / 1.133), 0, 5); } }
      else if (tp.ph === 1) { tp.u += h; P.maxWalk = .02; a.yaw = Math.atan2(P.x - a.x, 1.6); a.clip = 'Idle'; if (tp.u > .9) { a.clip = 'Crouch_Idle'; to = 1; if (!tp.s1) { tp.s1 = 1; g.snd('tarp', { v: .9 }); g.snd('cloth', { v: 1, pr: .8 }); } } g.camO = { d: 3.7, h: .15, ty: .66, yaw: .10, lead: .75, dof: .5 }; if (tp.u > 5.1) { tp.ph = 2; tp.s1 = 0; g.snd('cloth', { v: 1, pr: .7 }); g.snd('sf2', { v: .4 }); } }
      else if (tp.ph === 2) { tp.u += h; a.clip = 'Idle'; P.maxWalk = tp.u < 6.4 ? .02 : .9; if (tp.u > 6.6) { tp.ph = 3; tp.slow = 0; P.maxWalk = 0; g.camO = null; g.camRate = .7; } }
      else { walk(a, X(100), 1.15, h); walk(b, X(100.5), 1.15, h); if (a.x < X(101)) { a.hide = b.hide = true; } if (lx > 119.5) g.camRate = 0; }
      tp.up = damp(tp.up, to, to ? 5 : 9, h); a.bend = 2 + 64 * tp.up; a.y = Y(F) - .17 * tp.up; a.head = tp.ph === 1 ? [-84 * tp.up, 0] : [6, 0]; b.head = tp.ph === 1 ? [0, 30] : [6, 0]; a.z = -2.35 + .25 * tp.up;
      l.p = [a.x + f[0] * .45, Y(F) + lerp(1.28, .95, tp.up), a.z + f[1] * .45]; const T = tp.ph === 1 ? [P.x, P.y + .55, 0] : [a.x + f[0] * 5, Y(F + .5), a.z + f[1] * 5]; l.d = v3.norm(v3.lerp(l.d, v3.norm(v3.sub(T, l.p)), 1 - Math.exp(-h * 5))); l.k = a.hide ? 0 : tp.ph === 1 ? .30 : .8; fill.k = tp.up; fill.p = [lerp(a.x, P.x, .45), Y(F + .85), -1.35];
    } });
  }

  // ---------------------------------------------------------------- the beam: two men who do not walk. Every face goes through the light
  const c2 = g.flags.c2 = pair({ x: 141.6, face: -1, z: -2.05, r: 9.5, reach: [128, 151], post: 'Idle', aim: [139.5, F + 1.42, -.45], blind: x => x < 136.0 || x > 142.0 }, { stay: 1, z: -2.5 }); c2.l.I = c2.l.I0 = 105; c2.l.vol = .085; { const b = c2.mate; L.ent({ reset() { b.x = X(143.0); b.yaw = PI2 * .75; b.head = [26, 20]; } }); }

  // ---------------------------------------------------------------- the front of it: a hatch, a chair, a hook
  L.solid(SHUT - .3, SHUT + .3, F + 2.75, 0, { climb: false }); const gate = g.flags.gate = mover(L, SHUT, F, .16, 2.75, null, { sp: 1.3, acc: 3, climb: false, dy0: 2.6, stop: (e, G2) => { if (e.dy < .1 && G2.t > 2) { G2.snd('slam', { v: 1, x: X(SHUT), y: Y(F + 1), r: 60 }); G2.shake = Math.max(G2.shake, .35); } } });
  L.check(146.3, F + .02); const end = g.flags.end = { t: -1, lid: 0, room: 1 }; const c3 = [g.flags.c2];
  L.ent({ reset() { const cx = g.checks[g.cp].x - ox; end.t = -1; end.ph = 0; end.lid = cx > 150 ? 1 : 0; if (cx > 143) { gate.dy = gate.ty = 0; } c2.held = 0; }, update(h) {
    const lx = P.x - ox, low = P.y < Y(F + 2); if (!Q.shut && low && lx > 143.2 && lx < 152) { Q.shut = 1; Q.run = 0; gate.to(0, 0, 1.25); g.snd('gate', { v: 1, x: X(SHUT), y: Y(F + 2), r: 60 }); } if (Q.shut === 1 && gate.dy < .02) Q.shut = 2;
    g.camO = end.t > .15 && end.t < 3.1 && lx < 151.6 ? { d: 3.6, h: .9, ty: .95, lead: .45, yaw: 0, dof: .25 } : end.t >= 0 && end.t < 9 ? null : g.camO; if (end.t < 0) { if (Q.shut === 2 && low && lx > 148.7 && lx < 152) end.t = 0; else return; } end.t += h; const t = end.t, at = (n, s, f) => { if (t > s && end.ph === n) { end.ph++; f(); } };
    at(0, 2.8, () => { end.lid = 1; g.snd('lever2', { v: 1, x: X(HATCH[0]), y: Y(HATCH[1]) }); g.snd('slam', { v: .5, x: X(HATCH[0]), y: Y(HATCH[1]) }); });
    at(1, 3.3, () => { Q.run = 1; Q.once = 1; Q.ph = .5; Q.t = .2; }); at(2, 5.3, () => { g.snd('whistle', { v: 1, x: X(138), y: Y(F + 1.5), r: 80 }); g.snd('hiss', { v: .5, pr: 2.6, x: X(141), y: Y(F + 1.5), r: 60 }); c2.face = 1; c2.held = 1; });
    at(3, 5.7, () => { gate.to(0, 1.2, 1.5); g.snd('gate', { v: 1, x: X(SHUT), r: 60 }); }); at(4, 6.9, () => { if (lx < 152) { g.snd('shout', { v: .9, x: c2.n.x, y: Y(F + 1.5), r: 60 }); c2.wake(); } }); if (t > 5.4 && lx < 152.6) g.hunt(X(141)); if (end.ph > 3 && lx > 153.3 && !end.down) { end.down = 1; gate.to(0, 0, 3.2); c2.on = false; }
    if (end.ph < 4) end.down = 0;
  } });

  // ---------------------------------------------------------------- the other side: the rest of the line
  L.check(155.6, F + .02); const TURN = 163.4, face = g.flags.face = { t: -1, a: 0 };
  const far = []; { const put = (x, z, id, sk) => { const k = LOOKS[id % POOL], o = { x, z, k, d: R.r(0, .20), y0: PI2 + R.r(-.16, .16), yw: 0 }; if (sk) { o.n = dress(L, L.npc({ x, y: F, z, yaw: PI2, clip: 'Idle', t: R() * 9, far: z > 0 ? 9.5 : 9.8, stand: .9 }), k); } o.s = L.dyn(figure(k), [x, F, z], { noShadow: z < -4.6 }); far.push(o); }; let id = 5;
    const free = x => !((x > 170.4 && x < 173.4) || (x > 179.6 && x < 184.6) || (x > 191.6 && x < 194.8)); for (let x = 166.2; x < 201; x += R.r(.95, 1.35)) if (free(x)) put(x, R.r(-1.05, -.78), id += 5, 1); for (const x of [167.9, 177.4, 188.6, 198.2]) put(x, R.r(1.0, 1.35), id += 5, 1);
    for (const [z, a, st] of [[-2.0, 165.4, 1.15], [-3.1, 164.8, 1.2], [-4.4, 164.2, 1.25], [-5.8, 163.6, 1.35], [-7.4, 163.0, 1.5]]) for (let x = a + R.r(0, .5); x < 203; x += st * R.r(.82, 1.25)) if (R() > .08) put(x, z + R.r(-.22, .22), id += 3, 0); }
  // two men come in under the shutter when it is over
  const c3p = g.flags.c3 = pair({ x: 153.4, face: 1, z: -.4, reach: [150, 203], hide: true, asleep: true, run: 4.7, climb: 1.9, onReset: s => { s.gone = 0; } }, { z: -1.0 });
  L.ent({ reset() { face.t = -1; face.ph = 0; face.a = 0; for (const o of far) { o.yw = o.y0; if (o.n) { o.n.yaw = o.n.yw = o.y0; o.n.head = [o.k.nod, 0]; } } c3p.n.hide = true; }, update(h) {
    const lx = P.x - ox, here = lx > 146; if (!here) { if (!face.off) { face.off = 1; for (const o of far) { o.s.hide = true; if (o.n) { o.n.hide = true; o.n.wear(false); } } } return; } face.off = 0;
    if (face.t < 0 && lx > TURN && P.y < Y(F + 2)) { face.t = 0; } if (face.t >= 0) face.t += h; const t = face.t, at = (n, s, f) => { if (t > s && face.ph === n) { face.ph++; f(); } };
    at(0, .8, () => { g.snd('whistle', { v: .5, x: X(146), y: Y(F + 1), r: 90 }); g.snd('hiss', { v: .22, pr: 2.6, x: X(148), y: Y(F + 1.5), r: 90 }); }); at(1, 1.7, () => { for (let i = 0; i < 4; i++) g.snd('scrape', { v: 1, pr: .5 + i * .06, x: P.x + 3 + i * 4, y: Y(F), r: 99 }); for (let i = 0; i < 8; i++) g.snd('step', { k: 'land', surf: i % 2 ? 'soft' : 'conc', v: .8, x: P.x + 2 + i * 1.4, y: Y(F), z: -1 }); });
    at(2, 2.75, () => { g.snd('breaker', { v: 1, x: X(154), y: Y(F + 3), r: 90 }); face.a = 1; }); at(3, 5.6, () => { gate.to(0, 1.7, 2.2); g.snd('gate', { v: 1, x: X(SHUT), r: 90 }); }); at(4, 6.5, () => { c3p.n.hide = false; g.snd('shout', { v: 1, x: X(154), y: Y(F + 1.5), r: 90 }); c3p.wake(); });
    if (face.ph > 4 && c3p.st !== 'chase' && lx < 200 && P.y < Y(F + 1.6)) { c3p.lx = P.x; c3p.see = 1; if (c3p.st !== 'home') c3p.set('chase'); }
    if (t > 1.2 && t < 7.4) { g.camO = { d: lerp(7.6, 6.2, smooth(1.5, 6, t)), h: .3, ty: 1.15, lead: 3.1, yaw: -.32, dof: .25 }; g.camRate = .9; face.cam = 1; } else if (face.cam) { face.cam = 0; g.camO = null; g.camRate = 0; }
    // they turn all at once, and after that they keep looking at her
    for (const o of far) { const sk = o.n && Math.abs(X(o.x) - g.cam.at[0]) < (o.z > 0 ? 9.2 : 9.5); if (o.n) { o.n.hide = !sk; o.n.wear(!!sk); } o.s.hide = !!sk; if (t > 1.7 + o.d) { const dx = P.x - X(o.x), T = Math.atan2(dx, -o.z), e = Math.atan2(Math.sin(T - o.yw), Math.cos(T - o.yw)), w = t < 3.4 ? smooth(1.7 + o.d, 2.1 + o.d, t) * 5.2 : 2.6; o.yw += clamp(e * (1 - Math.exp(-h * 9)), -w * h, w * h); if (o.n) { o.n.yaw = o.yw; o.n.head = [lerp(o.k.nod, 4 + clamp((-dx * dx + 4) * .5, 0, 6), sat((t - 1.7) * 2)), clamp(e * 57, -62, 62)]; } } if (!sk) o.s.set([X(o.x), Y(F), o.z], quat.y(o.yw), o.k.s); }
  } });
  // what is in her way: a barrow on its side, a table, a cellar hatch
  L.solid(171.2, 172.4, F, F + .95, { surf: 'wood' }); L.solid(180.6, 183.6, F + 1.12, F + 1.35, { climb: false }); L.solid(180.6, 183.6, F + 1.35, F + 2.6, { climb: false });

  L.solid(192.6, 194.0, F, F + .80, { surf: 'wood' });

  dressing(L, { Q, me, act, rip, tp, end, face, gate, tarp });
}
