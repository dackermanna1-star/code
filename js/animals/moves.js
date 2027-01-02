// How each kind of body moves. Angles are radians in the animal's own axes: x = nose down, y = to its left, z = roll.
import { clamp, lerp, smooth, TAU } from '../util.js';
const S = Math.sin, C = Math.cos, fr = x => x - Math.floor(x), wrap = a => a - TAU * Math.round(a / TAU), ez = k => k * k * (3 - 2 * k);

/** Two-bone leg in the sagittal plane: puts joint c at its rest place + (dy, dz), keeps the way the knee bends, tilts the foot. */
export function leg(rig, a, b, c, dy, dz, tilt = 0, pre = 0) {
  const N = rig.names, J = rig.j, i = N[a] * 3, j = N[b] * 3, k = N[c] * 3, ay = J[i + 1], az = J[i + 2], by = J[j + 1], bz = J[j + 2], cy = J[k + 1], cz = J[k + 2], l1 = Math.hypot(by - ay, bz - az), l2 = Math.hypot(cy - by, cz - bz), r1 = Math.atan2(bz - az, by - ay), r2 = Math.atan2(cz - bz, cy - by), rb = Math.atan2(cz - az, cy - ay), sd = Math.sign(wrap(r1 - rb)) || 1, ty = cy + dy - ay, tz = cz + dz - az, d = clamp(Math.hypot(ty, tz), Math.abs(l1 - l2) + 1e-4, (l1 + l2) * .9985), n1 = Math.atan2(tz, ty) + sd * Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), m = d / Math.max(1e-6, Math.hypot(ty, tz)), n2 = Math.atan2(tz * m - S(n1) * l1, ty * m - C(n1) * l1), t1 = wrap(n1 - r1), t2 = wrap(n2 - r2); rig.turn(a, t1 - pre); rig.turn(b, t2 - t1); rig.turn(c, tilt - t2);
}
/** One foot of a walk cycle: returns [dy, dz, tilt]. */
function step(s, duty, stride, lift, flex) { if (s < duty) { const k = s / duty; return [0, (.5 - k) * stride, flex * smooth(.7, 1, k)]; } const k = (s - duty) / (1 - duty), e = ez(k); return [S(Math.PI * Math.pow(k, .8)) * lift, (-.5 + e) * stride, flex * lerp(1, -.35, smooth(0, .75, k)) + flex * .35 * smooth(.8, 1, k)]; }

export const GAIT = {
  jaguar: { legs: [['hl', 'hl2', 'hl3', 0, 'hl4'], ['fl2', 'fl3', 'fl4', .27, null, 'fl', 'sfl'], ['hr', 'hr2', 'hr3', .5, 'hr4'], ['fr2', 'fr3', 'fr4', .77, null, 'fr', 'sfr']], duty: .64, lift: .085, flex: .55, height: .72 },
  capybara: { legs: [['hl', 'hl2', 'hl3', 0, 'hl4'], ['fl', 'fl2', 'fl3', .25, null, null, 'sfl'], ['hr', 'hr2', 'hr3', .5, 'hr4'], ['fr', 'fr2', 'fr3', .75, null, null, 'sfr']], duty: .66, lift: .05, flex: .45, height: .5 },
};
/** Walk of a four-footed mammal. ph: cycles; amp 0..1; stride in metres; ground: four foot offsets (hl, fl, hr, fr). */
export function quad(rig, kind, ph, amp, stride, run = 0, ground) {
  const G = GAIT[kind], b = C(ph * TAU * 2) * .012 * amp * (1 + run * 2), dy0 = b - .012 * amp - run * .03; rig.t[1] += dy0; const sw = S(ph * TAU) * amp;
  rig.turn('root', run * .1 * S(ph * TAU) * amp, .035 * sw, .03 * sw); rig.turn('s1', -run * .12 * S(ph * TAU), -.03 * sw, -.02 * sw); rig.turn('chest', 0, -.03 * sw, -.03 * sw);
  G.legs.forEach(([a, bb, c, off, toe, up, scap], i) => { const o = run > .5 ? [0, .55, .12, .67][i] : off; let [y, z, t] = step(fr(ph + o), lerp(G.duty, .42, run), stride * amp, G.lift * amp * (1 + run), G.flex * amp); y += (ground ? ground[i] : 0) - dy0; let pre = 0; if (up) { const f = clamp(z / (stride || 1), -.6, .6); pre = -f * .42 * amp; rig.turn(up, pre); } if (scap) { const k = S((ph + o) * TAU) * .05 * amp; rig.turn(scap, k * .6); pre += k * .6; } leg(rig, a, bb, c, y, z, t, pre); if (toe) rig.turn(toe, -t * .8); });
}
/** Spreads a gaze over neck and head. */
export function look(rig, names, yaw, pitch, roll = 0) { const n = names.length; names.forEach((m, i) => { const w = (i + 1) / (n * (n + 1) / 2); rig.turn(m, pitch * w, yaw * w, roll * w); }); }
/** Lazy tail: a wave running to the tip. */
export function tail(rig, pre, n, t, amp, lag = .55, lift = 0) { for (let i = 0; i < n; i++) rig.turn(pre + i, lift * (i / n), S(t - i * lag) * amp * (.35 + i / n)); }
/** Sets a joint's rotation in model space (children follow). Call from root to tip. */
const G = new Float32Array(64 * 4); export function global(rig, i, x, y, z, w) { const p = rig.par[i], o = i * 4, q = rig.q; G[o] = x; G[o + 1] = y; G[o + 2] = z; G[o + 3] = w; if (p < 0) { q[o] = x; q[o + 1] = y; q[o + 2] = z; q[o + 3] = w; return; } const P = p * 4, a = -G[P], b = -G[P + 1], c = -G[P + 2], d = G[P + 3]; q[o] = d * x + a * w + b * z - c * y; q[o + 1] = d * y - a * z + b * w + c * x; q[o + 2] = d * z + a * y - b * x + c * w; q[o + 3] = d * w - a * x - b * y - c * z; }
/** Lays a snake along a path. at(s) gives [x, y, z] relative to the head, s metres behind it. */
export function lay(rig, at, lift = 0) { const J = rig.j, n = rig.n; rig.t[0] = -J[0]; rig.t[2] = -J[2]; let s = 0, a = at(0), y0 = J[1]; for (let i = 0; i < n; i++) { const k = Math.min(i, n - 2) * 3, dx = J[k] - J[k + 3], dy = J[k + 1] - J[k + 4], dz = J[k + 2] - J[k + 5], l = Math.hypot(dx, dz), b = i < n - 1 ? at(s + l) : a; let ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2]; if (i === n - 1) { const c = at(s + .02); ux = a[0] - c[0]; uy = a[1] - c[1]; uz = a[2] - c[2]; } const yaw = Math.atan2(ux, uz) - Math.atan2(dx, dz), pit = -Math.atan2(uy, Math.hypot(ux, uz)) + Math.atan2(dy, l) - (i < 3 ? lift * (3 - i) / 3 : 0), sx = S(pit / 2), cx = C(pit / 2), sy = S(yaw / 2), cy = C(yaw / 2); const ry = Math.atan2(dx, dz), ca = C(ry), sa = S(ry); global(rig, i, cy * sx * ca - 0 + sy * 0, sy * cx, 0 - cy * sx * sa, cy * cx); const N = Math.hypot(G[i * 4], G[i * 4 + 1], G[i * 4 + 2], G[i * 4 + 3]); void N; s += l; a = b; } void y0; }

/** Wing beat for the gliding bird mesh. ph: cycles; amp: 0 glide … 1 full beat; sink: wing droop in a glide. */
export function flap(rig, ph, amp, bank = 0, pitch = 0) { const a = ph * TAU, w = -S(a) * .62 * amp + .22 + .1 * (1 - amp), e = -S(a - .75) * .5 * amp + .12, h = -S(a - 1.35) * .55 * amp + .06, fold = smooth(-.2, .9, C(a)) * .34 * amp; rig.t[1] += S(a - .35) * .022 * amp; rig.turn('root', pitch - .05 * C(a) * amp, 0, 0); for (const [s, k] of [['wl', 1], ['wr', -1]]) { rig.turn(s, -.12 * C(a) * amp, k * -fold * .5, k * w); rig.turn(s + '2', 0, k * fold, k * e); rig.turn(s + '3', 0, k * fold * .7, k * h); } rig.turn('neck', -pitch * .4, -.38); rig.turn('head', -pitch * .5, -.34, -bank * .5); rig.turn('tail', .03 * S(a), 0, bank * .25); }
/** A bird skin sitting upright on a perch. up: how steeply; yaw/pitch/roll: where the head points. */
export function perch(rig, t, up, yaw = 0, pitch = 0, roll = 0, puff = 0) { rig.turn('root', -up + .012 * S(t * 2.1) + puff * .1); rig.turn('rump', up * .12); rig.turn('tail', up * .1 + .05 * S(t * .7)); rig.turn('neck', up * .45 + pitch * .4, yaw * .42, roll * .3); rig.turn('head', up * .5 + pitch * .6, yaw * .58, roll * .7); }
/** Side-to-side swimming. */
export function swim(rig, names, t, amp, lag = .8) { names.forEach((n, i) => rig.turn(n, 0, S(t - i * lag) * amp * (.3 + .7 * (i + 1) / names.length))); }
/** Frog jump: k 0 sit … 1 stretched in the air. */
export function hop(rig, k) { rig.turn('root', -.4 * k); rig.turn('hl', .25 * k, -.35 * k); rig.turn('hr', .25 * k, .35 * k); rig.turn('hl2', 2.55 * k, -.5 * k); rig.turn('hr2', 2.55 * k, .5 * k); rig.turn('al', .8 * k); rig.turn('ar', .8 * k); rig.turn('head', .25 * k); }
/** Caiman: gape 0 closed … 1 wide, tail wave, head lift. */
export function croc(rig, t, gape, wave, speed, yaw = 0, lift = 0) { const c = 1 - gape; rig.turn('head', .25 * c - lift, yaw * .5); rig.turn('jaw', -.22 * c - lift * .5, yaw * .5); rig.turn('neck', -lift * .3, yaw * .5); rig.turn('t4', 0, -.45); rig.turn('t5', 0, -.75); for (let i = 1; i <= 5; i++) rig.turn('t' + i, 0, S(t * speed - i * .75) * wave * (.25 + i * .17)); rig.turn('root', 0, -S(t * speed) * wave * .12); }
/** Hummingbird on the spot: wings blur, body hangs, tail steers. */
export function hover(rig, t, seed, lean, yaw = 0) { const a = Math.random() * TAU, w = S(a); rig.turn('root', -lean); rig.turn('head', lean * .9, yaw); rig.turn('tail', lean * .35 + .18 * S(t * 5 + seed), 0, .1 * S(t * 3)); rig.turn('wl', -lean * .4, .9 * w - .35, .25 * C(a)); rig.turn('wr', -lean * .4, -.9 * w + .35, -.25 * C(a)); }
/** Ground bird: walk, head thrust, peck. */
export function strut(rig, ph, amp, stride, peck = 0, yaw = 0, pitch = 0) { const b = C(ph * TAU * 2) * .008 * amp; rig.t[1] += b - .006 * amp - .03 * peck; rig.turn('root', .05 * amp + .34 * peck, .04 * S(ph * TAU) * amp, .05 * S(ph * TAU) * amp); const th = S(ph * TAU * 2) * .24 * amp; rig.turn('n1', .14 * amp + th + peck * .95 + pitch * .2, yaw * .25); rig.turn('n2', -th * .8 + peck * .5 + pitch * .3, yaw * .3); rig.turn('head', -.14 * amp - th * .25 + peck * .15 + pitch * .5, yaw * .45); rig.turn('tail', -.08 * amp + .1 * S(ph * TAU * 2) * amp - .25 * peck); for (const [l, o] of [['ll', 0], ['lr', .5]]) { const [y, z, t] = step(fr(ph + o), .6, stride * amp, .07 * amp, .8 * amp); leg(rig, l, l + '2', l + '3', y - b + .006 * amp + .03 * peck, z, t, .34 * peck); } }
/** Monkey. act: sit, eat, run (along a branch), leap (k 0..1 through the air), hang. amount blends from sitting. */
export function monk(rig, t, act, ph, yaw = 0, pitch = 0, amount = 1) {
  const sit = act === 'sit' || act === 'eat', A = sit ? 1 : amount; if (sit) { rig.turn('chest', .025 * S(t * 1.7)); look(rig, ['neck', 'head'], yaw, pitch); for (let i = 1; i < 5; i++) rig.turn('t' + i, .05 * i * S(t * .37), .2 * S(t * .6 - i * .7)); if (act === 'eat') { const e = smooth(-.3, .8, S(t * 1.1)), c = S(t * 9) * .05 * e; rig.turn('al', -.95 * e, -.35 * e); rig.turn('al2', -1.5 * e + c, -.25 * e, .2 * e); rig.turn('al3', .9 * e); rig.turn('head', .12 * e + c * .6); } return; }
  const s = S(ph * TAU), c = C(ph * TAU), s2 = S(ph * TAU - .6), run = act === 'run' ? 1 : 0, L = 1 - run, up = L ? S(clamp(ph) * Math.PI) : 0; rig.t[1] += (.165 + .02 * Math.abs(s) * run) * A; rig.turn('root', (.95 + .16 * s * run - .25 * L) * A); rig.turn('chest', (.12 - .2 * s * run) * A); rig.turn('neck', -.45 * A, yaw * .4); rig.turn('head', (-.55 + .1 * s * run) * A, yaw * .6);
  for (const [k, q] of [['l', s], ['r', s2]]) { rig.turn('a' + k, (-1.05 * run + .6 * q * run - (1.3 + .7 * up) * L) * A); rig.turn('a' + k + '2', (-.2 - .35 * Math.max(0, C(ph * TAU)) * run + .1 * L) * A); rig.turn('a' + k + '3', (.25 * run + .6 * L) * A); const w = -q; rig.turn('l' + k, ((1.2 + .55 * w) * run + lerp(.9, 2.35, up) * L) * A); rig.turn('l' + k + '2', ((-1.75 - .35 * c) * run - lerp(1.6, 2.1, up) * L) * A); rig.turn('l' + k + '3', (-.35 * run + .9 * L) * A); }
  for (let i = 1; i < 5; i++) rig.turn('t' + i, (-.42 + .1 * i + .12 * S(ph * TAU - i * .8)) * A, .1 * S(t - i));
}

// Strips for looking at each movement outside the game: t runs 0..1 over one cycle.
export const MOVES = {
  jwalk: (r, t) => quad(r, 'jaguar', t, 1, .95), jrun: (r, t) => quad(r, 'jaguar', t, 1, 1.3, 1), cwalk: (r, t) => quad(r, 'capybara', t, 1, .5), idle: (r, t) => r.clip('idle', t * 14), fly: (r, t) => { r.clip('fly', t * (r.clips.fly.dur)); r.t.fill(0); }, walk: (r, t) => r.clip('walk', t * r.clips.walk.dur), swimc: (r, t) => r.clip('swim', t * r.clips.swim.dur),
  flap: (r, t) => flap(r, t, 1), glide: (r, t) => flap(r, t, .1), perch: (r, t, up = .9) => perch(r, t * 6, up, S(t * TAU) * 1.1, 0), hop: (r, t) => hop(r, S(t * Math.PI)), croc: (r, t) => croc(r, t * TAU, t < .5 ? 0 : 1, .5, 1), hover: (r, t) => hover(r, t, 0, .7), strut: (r, t) => strut(r, t, 1, .3), peck: (r, t) => strut(r, 0, 0, .3, S(t * Math.PI)), sit: (r, t) => monk(r, t * 8, 'sit', 0, S(t * TAU) * .8, 0), mrun: (r, t) => monk(r, t, 'run', t), leap: (r, t) => monk(r, t, 'leap', t), eat: (r, t) => monk(r, t * 5.7, 'eat', 0),
  clip: (r, t, n = 'walk', d = 1) => r.clip(n, t * d),
  slither: (r, t) => lay(r, s => { const a = (s * 5 + t) * TAU * .6; return [S(a) * .07, 0, -s * .93]; }), fish: (r, t) => swim(r, ['b1', 'b2', 'tail'], t * TAU, .35),
};
