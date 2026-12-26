// The Camp: the things the men left standing, first those she needs. Everything here was put down a minute ago.
import { prop, lamp } from '../game.js';
import { v3, quat, clamp, lerp, sat, smooth, damp, noise1, TAU } from '../math.js';
import { mover } from '../parts.js';
import { H, line } from './c12_land.js';
import { flood, FLOOD, ORANGE, RUB } from './c12_power.js';
import { one, facing } from './c12_tall.js';
export { dress } from './c12_camp.js';
const B0 = { bev: 0 }, HULL = { c: [.115, .105, .040], r: .6 }, SHELL = { c: [.050, .056, .050], r: .55 }, RED = [1, .10, .05], AMB = [1, .56, .18], WARM = [1, .72, .40];
const wheel = (k, x, y, z, r, w = .16) => { k.mat('rub', { c: [.022, .022, .022], r: .9 }).lathe([x, y, z - w / 2], [x, y, z + w / 2], [[0, r * .55], [0, r * .9], [.15, r], [.85, r], [1, r * .9], [1, r * .55]], 20); k.mat('steel', { c: [.09, .085, .04] }).lathe([x, y, z + w / 2 - .05], [x, y, z + w / 2 - .02], [[0, r * .56], [1, r * .5], [1, 0]], 14); };
// a socket with its lid folded up, looking forward and a little down
export const SOCK = v3.norm([0, .32, -1]);
export function socketArt(k, x, y, z) { k.at([x, y, z], 0, q => { q.mat('rub', { c: RUB }).box(0, 0, -.10, .21, .23, .06, { bev: .02 }); q.mat('white', { c: [.36, .035, .022], r: .45 }).lathe([0, 0, -.10], [0, 0, .04], [[0, .086], [.6, .080], [1, .080], [1, .067], [.45, .066]], 18); q.mat('black').lathe([0, 0, -.03], [0, 0, -.026], [[0, .066], [1, 0]], 14); q.mat('white', { c: [.30, .03, .02], r: .45 }).box(0, .125, .035, .15, .15, .018, { rx: -.5, bev: .008 }); }, 1, quat.x(.31)); }
const bead = (L, x, y, z, c, r = .018) => L.dyn(k => k.mat(lamp(c, 16)).lathe([0, 0, -.01], [0, 0, .02], [[0, r], [.5, r], [1, 0]], 10), [x, y, z], { noShadow: 1 });
const cage = (k, x, y, z) => { k.mat('steel', { c: [.06, .062, .06] }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; k.cyl([x + Math.cos(a) * .055, y, z + Math.sin(a) * .055], [x + Math.cos(a) * .05, y - .16, z + Math.sin(a) * .05], .004, { seg: 4 }); } k.cyl([x, y - .165, z], [x, y - .16, z], .05, { seg: 9 }); k.cyl([x, y + .05, z], [x, y, z], .06, { seg: 10 }); };
const bulbAt = (L, x, y, z) => L.dyn(k => k.mat(lamp(WARM, 11)).lathe([0, 0, 0], [0, -.14, 0], [[0, .02], [.3, .034], [.75, .036], [1, 0]], 9), [x, y, z], { noShadow: 1 });

// The machine in the middle of the wood: an engine on a trailer, and in its side two sockets and one breaker for both
export function board(L, x, S) {
  const k = L.k, g = L.g, y = line(x), z = -.86, Y = y + 1.0; // z: the panel
  k.mat('paint', HULL).bx(x - 1.72, x + 1.75, y + .42, y + 1.62, z - 1.25, z - .06, { bev: .05 }); k.mat('paint', { ...HULL, c: [.095, .088, .036] }).bx(x - 1.66, x + 1.69, y + 1.62, y + 1.70, z - 1.2, z - .1, { bev: .03 }); k.mat('steel', { c: [.05, .052, .05] }).bx(x - 1.8, x + 1.8, y + .32, y + .43, z - 1.2, z - .1, { bev: .01 });
  for (const s of [-1, 1]) wheel(k, x + s * 1.05, y + .29, z - .18, .30); k.mat('steel', { c: [.05, .052, .05] }).beam([x + 1.8, y + .37, z - .65], [x + 2.9, y + .18, z - .6], .07, .07); k.cyl([x + 2.75, y - .05, z - .6], [x + 2.75, y + .5, z - .6], .025, { seg: 8 });
  // louvres over the engine at one end, the panel at the other
  k.mat('paintD', SHELL).bx(x - 1.62, x + 1.3, y + .62, y + 1.46, z - .062, z - .03, { bev: .012 }); for (let i = 0; i < 9; i++) k.mat('paint', { c: [.075, .07, .03] }).box(x + 1.52, y + .62 + i * .10, z - .05, .30, .02, .05, { rx: .6, bev: 0 }); k.mat('steel', { c: [.045, .045, .043], r: .8 }).cyl([x + 1.4, y + 1.68, z - .9], [x + 1.4, y + 2.35, z - .9], .05, { seg: 10 }); k.box(x + 1.4, y + 2.38, z - .9, .16, .012, .14, { rz: -.4, bev: 0 });
  const X = [x - .1, x + .85]; for (const q of X) { socketArt(k, q, Y, z + .10); k.mat('paint', { c: [.20, .19, .16] }).box(q, Y + .27, z - .022, .16, .05, .006, B0); }
  // breaker: a slot, a red handle that stands up while it holds
  const lx = x - 1.25; k.mat('yellow', { c: [.27, .19, .035] }).box(lx, Y + .10, z - .02, .30, .52, .05, { bev: .012 }); k.mat('black').box(lx, Y + .10, z + .008, .07, .36, .01, B0); const h0 = L.dyn(k => { k.mat('steel').box(0, .0, .06, .05, .05, .12, { bev: .01 }); k.mat('red', { c: [.30, .03, .018] }).box(0, 0, .15, .17, .055, .06, { bev: .018 }); }, [lx, Y + .1, z + .01]); let a = 1;
  // one dial for the load
  k.mat('black').lathe([x - .74, Y + .22, z - .03], [x - .74, Y + .22, z + .02], [[0, .1], [1, .1], [1, .088], [.7, .086]], 18); k.mat('white', { c: [.40, .39, .33] }).lathe([x - .74, Y + .22, z + .0], [x - .74, Y + .22, z + .004], [[0, .088], [1, 0]], 18); const nd = L.dyn(k => k.mat('red', { c: [.30, .03, .018] }).box(0, .03, 0, .007, .085, .004, B0), [x - .74, Y + .19, z + .012], { noShadow: 1 }); let n = .3;
  const red = bead(L, lx, Y + .45, z - .005, RED), grn = bead(L, x - .74, Y + .40, z - .005, AMB), rl = L.point([lx, Y + .46, z + .22], 3.4, .5, RED, { k: 0, spec: .3 }), wl = L.point([x + .35, y + 2.12, z + .28], 6.5, 3.2, WARM, { k: 1, vol: .02 }), bu = bulbAt(L, x + .35, y + 2.22, z + .28); cage(k, x + .35, y + 2.22, z + .28); k.mat('steel').beam([x + .35, y + 1.66, z - .4], [x + .35, y + 2.30, z + .26], .03, .03, B0);
  const eng = L.sound('gen', x + .6, y + 1, z - .5, { v: .42, r: 26, rk: 1 }); let rk = 1;
  return { at: i => [X[i], Y, [X[i], Y + .02, z + .06], SOCK], step(h, g) { const on = S.main && !S.dark, nl = on ? [1, 2, 3].filter(i => S.on(i)).length : 0; a = damp(a, S.main ? 1 : 0, 16, h); h0.set(v3.add(h0.p, [0, lerp(-.12, .12, a), 0]), quat.x(lerp(.5, -.5, a))); n = damp(n, S.fuse > 0 ? 1.15 : nl * .42 + noise1(g.t * 3) * .03, S.fuse > 0 ? 3 : 7, h); nd.set(nd.p, quat.z(lerp(1.0, -1.1, n))); red.hide = !!S.main || S.dark; grn.hide = bu.hide = !on; rl.k = !S.main && !S.dark ? .7 + .3 * Math.sin(g.t * 5) : 0; wl.k = on ? 1 : 0;
      // under load it labours, without any it races, and in the end it dies with the others
      rk = damp(rk, S.dark ? .3 : S.fuse > 0 ? .72 : !S.main ? 1.28 : 1.04 - nl * .05, S.fuse > 0 ? 3 : 1.4, h); eng.rk = rk; eng.v = .42 * S.gen * (S.main ? 1 : .7); } };
}
// The end of the camp's own line: a post, one socket, one bulb
export function post(L, x) {
  const k = L.k, y = line(x), z = -.78, Y = y + 1.0; k.mat('wood', { c: [.12, .095, .065] }).box(x, y + 1.05, z - .16, .13, 2.4, .13, { rz: .02, bev: .012 }); k.beam([x - .55, y - .1, z - .3], [x, y + .9, z - .2], .06, .06); k.mat('paintD', SHELL).box(x, Y + .12, z - .04, .36, .62, .13, { bev: .015 }); socketArt(k, x, Y, z + .15); cage(k, x, y + 2.1, z + .05); k.mat('steel').beam([x, y + 2.17, z - .12], [x, y + 2.17, z + .07], .03, .03, B0);
  bulbAt(L, x, y + 2.1, z + .05); L.point([x, y + 2.0, z + .2], 6.5, 3.4, WARM, { vol: .02 }); const p = bead(L, x + .11, Y + .32, z + .03, AMB); return { at: [x, Y, [x, Y + .02, z + .11], SOCK], step(h, on) { p.hide = on; } };
}
// the drum that the third cable runs off, turning as she pulls
export function reel(L, x, z, c) {
  const k = L.k, y = H(x, z) + .74, w = .36; k.mat('steel', { c: [.10, .035, .025] }); for (const s of [-1, 1]) { k.beam([x - .42, y - .74, z + s * .30], [x, y + .03, z + s * .30], .045, .045); k.beam([x + .42, y - .74, z + s * .30], [x, y + .03, z + s * .30], .045, .045); k.beam([x - .42, y - .70, z + s * .30], [x + .42, y - .70, z + s * .30], .04, .04); } k.cyl([x, y, z - .38], [x, y, z + .38], .022, { seg: 8 });
  const d = L.dyn(k => { for (const s of [-1, 1]) { k.mat('steel', { c: [.10, .035, .025] }).lathe([0, 0, s * w / 2 - .01], [0, 0, s * w / 2 + .01], [[0, .50], [0, .53], [1, .53], [1, .50]], 24); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.beam([0, 0, s * w / 2], [Math.cos(a) * .51, Math.sin(a) * .51, s * w / 2], .035, .012, B0); } } k.mat('rub', { c: ORANGE, r: .62 }); for (let i = 0; i < 7; i++) { const a = -w / 2 + .03 + i * .05; k.lathe([0, 0, a - .024], [0, 0, a + .024], [[0, .40], [.2, .425], [.5, .435], [.8, .425], [1, .40]], 26); } k.mat('paint').box(.2, .2, w / 2 + .02, .05, .05, .10, { bev: .01 }); }, [x, y, z]); let last = 0;
  L.ent({ update(h, g) { d.set(d.p, quat.z(-c.turn / .42)); if (Math.abs(c.turn - last) > 2.1) { last = c.turn; g.snd('creak', { x: x + L.ox, y: y + L.oy, v: .18, pr: 1.4 }); } } });
}

// The gate. It hangs in a tall frame and would go up by itself: its counterweight is heavier. Two magnets hold it down, and they are on the line of the lamps.
export function gate(L, x, y, S) {
  const k = L.k, g = L.g, h = 2.5, zb = -1.30, zf = 1.30, top = y + 5.35, st = { c: [.085, .090, .088] }; k.mat('steel', st);
  for (const z of [zb, zf]) { k.bx(x - .10, x + .10, y - .3, top, z - .10, z + .10, { bev: .012 }); k.mat('concDark').bx(x - .32, x + .32, y - .2, y + .10, z - .3, z + .3, { bev: .03 }); k.mat('steel', st); k.beam([x + (z < 0 ? 1.4 : 1.2), y - .1, z], [x + .05, y + 2.9, z], .07, .07); } k.bx(x - .10, x + .10, top - .2, top, zb, zf, { bev: .012 });
  // wheels at the top, wires over them
  for (const z of [zb + .28, zf - .28]) { k.mat('steel', { c: [.05, .05, .048] }).lathe([x - .2, top + .12, z - .02], [x - .2, top + .12, z + .02], [[0, .14], [.3, .12], [.7, .12], [1, .14], [1, .03]], 16); } k.mat('steel', st).bx(x - .3, x + .06, top - .02, top + .05, zb + .1, zf - .1, { bev: 0 });
  const leaf = mover(L, x, y + .02, .12, h, q => { q.mat('steel', { c: [.13, .125, .11] }); const a = -1.12, b = 1.12, t = -h / 2, u = h / 2; for (const z of [a, 0, b]) q.bx(-.04, .04, t, u, z - .04, z + .04, { bev: .008 }); for (const w of [t + .04, t + .85, t + 1.66, u - .04]) q.bx(-.035, .035, w - .04, w + .04, a, b, { bev: .008 }); for (let z = a + .14; z < b; z += .14) q.cyl([0, t, z], [0, u, z], .010, { seg: 6 }); q.mat('steel', { c: [.16, .15, .13], r: .5 }); for (const z of [a, b]) q.box(-.07, t + 1.05, z, .05, .30, .26, { bev: .01 }); }, { acc: 1.1, sp: .85, stop: () => g.snd('metalhit', { x: L.ox + x, y: L.oy + top, v: .5 }), fn: (e, dt) => { if (S.dark && S.t > .55) e.to(0, 2.42); } });
  // the magnets, fat and dark, each with a small red eye that goes out
  const eyes = []; for (const z of [zb + .18, zf - .18]) { k.mat('paintD', { c: [.03, .033, .036], r: .5 }).lathe([x - .33, y + 1.07, z], [x - .11, y + 1.07, z], [[0, 0], [0, .13], [.1, .16], [.7, .16], [.75, .145], [1, .145], [1, 0]], 20); k.mat('steel', st).bx(x - .36, x - .20, y + .1, y + .95, z - .05, z + .05, { bev: .01 }); eyes.push(bead(L, x - .34, y + 1.30, z, RED, .02)); }
  k.mat('rub', { c: ORANGE, r: .62 }); // one line, from the machine along the ground, up the post, to both magnets and both lamps
  const run = P => { for (let i = 0; i < P.length - 1; i++) k.lathe(P[i], v3.mad(P[i + 1], v3.sub(P[i + 1], P[i]), .06), [[0, .024], [1, .024]], 8); }; run([[x - .30, y + 1.0, zb + .18], [x - .36, y + .55, zb + .14], [x - .34, y + .12, zb + .05], [x - .24, y + .10, zb - .16], [x - .13, y + .4, zb - .13], [x - .13, y + 2.4, zb - .13], [x - .13, top - .3, zb - .13], [x - .2, top + .35, zb - .1]]); run([[x - .36, y + .55, zb + .14], [x - .42, y + .2, zb + .5], [x - .46, y + .06, zb + 1.0], [x - .47, y + .05, zb + 1.7], [x - .42, y + .16, zf - .5], [x - .36, y + .5, zf - .22], [x - .30, y + 1.0, zf - .18]]);
  // the weight
  const cw = L.dyn(k => { k.mat('concDark', { c: [.12, .12, .115] }).box(0, 0, 0, .34, .62, .42, { bev: .03 }); k.mat('steel').cyl([0, .3, 0], [0, .42, 0], .02, { seg: 7 }); }, [x - .36, 0, zb - .42]), wire = L.dyn(k => k.mat('steel').box(0, -.5, 0, .014, 1, .014, B0), [x - .36, top + .15, zb - .42], { noShadow: 1 }), wl = [zb + .3, zf - .3].map(z => L.dyn(k => k.mat('steel').box(0, -.5, 0, .012, 1, .012, B0), [x, top + .12, z], { noShadow: 1 }));
  k.mat('steel', st).bx(x - .46, x + .05, top - .1, top, zb - .6, zb + .1, { bev: .01 }); k.lathe([x - .36, top + .10, zb - .44], [x - .36, top + .10, zb - .40], [[0, .13], [.3, .11], [.7, .11], [1, .13], [1, .03]], 16);
  const dim = () => S.dark ? 0 : 1, F = [flood(L, x - .3, top + .35, -1.25, [x - 7.2, y, .4], { deg: 40, I: 560, dim, r: 20 }), flood(L, x + .3, top + .35, -1.1, [x + 6.8, y, .3], { deg: 36, I: 520, dim, r: 20 })]; const hum = L.sound('buzz', x - .3, y + 1.1, 0, { v: .30, r: 9 });
  const G = { rattle: 0, F, leaf }; L.ent({ reset() { F.forEach(f => f.set(!S.dark, 1)); if (S.dark) { leaf.dy = leaf.ty = 2.42; } }, update(h, g) {
    F.forEach(f => { f.set(!S.dark); f.step(h, g); }); for (const e of eyes) e.hide = !!S.dark; hum.v = S.dark ? 0 : .3; if (S.dark && S.t > .5 && !G.let) { G.let = 1; g.snd('latch', { x: L.ox + x, y: L.oy + y + 1, v: 1 }); g.snd('chainrun', { x: L.ox + x, y: L.oy + top, v: .32 }); } if (!S.dark) G.let = 0;
    if (G.rattle > 0) { G.rattle = Math.max(0, G.rattle - h * 2.2); } const dy = leaf.dy, sh = G.rattle > 0 ? Math.sin(g.t * 60) * .012 * G.rattle : 0; leaf.X0 = L.ox + x + sh; const Y = top - .9 - dy + .1; cw.set([L.ox + x - .36, L.oy + Y - .6, zb - .42]); wire.set(wire.p.map((v, i) => i === 1 ? L.oy + top + .15 : v), [0, 0, 0, 1], [1, Math.max(.1, top + .15 - (Y - .2)), 1]); wl.forEach((w, i) => w.set(w.p, [0, 0, 0, 1], [1, Math.max(.05, top + .12 - (y + h + dy)), 1]));
  } }); return G;
}
// the machine at the gate, with the big switch
export function box(L, x, S) {
  const k = L.k, g = L.g, y = line(x), z = -.80, Y = y + 1.12; k.mat('paint', { c: [.045, .070, .085], r: .55 }).bx(x - .75, x + 1.35, y + .30, y + 1.72, z - 1.15, z - .08, { bev: .05 }); k.mat('steel', { c: [.05, .052, .05] }).bx(x - .8, x + 1.4, y, y + .30, z - 1.1, z - .14, { bev: .02 }); for (let i = 0; i < 11; i++) k.mat('paint', { c: [.03, .046, .056] }).box(x + .92, y + .55 + i * .09, z - .07, .62, .02, .05, { rx: .6, bev: 0 }); k.mat('steel', { c: [.045, .045, .043], r: .8 }).cyl([x + 1.0, y + 1.7, z - .8], [x + 1.0, y + 2.5, z - .8], .055, { seg: 10 });
  k.mat('yellow', { c: [.27, .19, .035] }).box(x, Y + .02, z - .05, .50, .86, .06, { bev: .015 }); k.mat('black').box(x, Y + .02, z - .015, .10, .66, .012, B0); k.mat('steel').box(x, Y - .02, z + .0, .20, .12, .07, { bev: .012 });
  const h0 = L.dyn(k => { k.mat('steel', { c: [.14, .14, .13] }); for (const s of [-1, 1]) k.box(s * .075, .17, .02, .022, .36, .03, { bev: .005 }); k.mat('red', { c: [.32, .032, .02] }).cyl([-.12, .35, .02], [.12, .35, .02], .026, { seg: 12 }); }, [x, Y - .02, z + .04]); let a = 1; const p = bead(L, x + .17, Y + .36, z - .01, AMB), eng = L.sound('gen', x + .7, y + 1, z - .5, { v: .6, r: 28, rk: 1 });
  k.mat('rub', { c: ORANGE, r: .62 }); const P = [[x - .28, y + .75, z - .02], [x - .30, y + .55, z + .12], [x - .22, y + .16, z + .16], [x + .1, y + .03, z + .13], [x + .9, y + .03, z + .22], [x + 1.8, line(x + 1.8) + .03, z + .05], [x + 2.8, line(x + 2.8) + .03, z - .32], [x + 3.7, line(x + 3.7) + .03, z - .28], [x + 4.35, line(x + 4.3) + .06, z - .62]]; for (let i = 0; i < P.length - 1; i++) k.lathe(P[i], v3.mad(P[i + 1], v3.sub(P[i + 1], P[i]), .04), [[0, .026], [1, .026]], 8);
  L.ent({ update(h, g) { a = damp(a, S.dark ? 0 : 1, 13, h); h0.set(h0.p, quat.x(lerp(2.5, .22, a))); p.hide = !!S.dark; eng.v = .6 * S.gen; eng.rk = S.dark ? .25 + .75 * S.gen : 1 + noise1(g.t * .7) * .015; } });
}

// The door of the last tent, and the one who holds it up for her
export function last(L, S, x) {
  const g = L.g, P = g.player, y = line(x), hy = y + 2.42, l1 = 1.32, l2 = 1.02, TH = 2.02, n = one(L, x - 1.35, -1.12, { s: 1.5, t: 1.7, bend: 14 }), wave = (w, h) => k => { k.mat('linen', { c: [.115, .118, .095], g: .8 }); const f = (u, v) => [Math.sin(v * 9 + u * 3) * .025 * u + Math.sin(u * 5) * .02, -u * h, (v - .5) * w]; k.surf(6, 12, f, { two: 1, uv: [h, w] }); }, A = L.dyn(wave(1.9, l1), [x, hy, .05]), B = L.dyn(wave(1.9, l2), [x, hy - l1, .05]); let a = 0;
  const hand = () => [x - Math.sin(lerp(.10, TH, a)) * l1 * .92, hy - Math.cos(lerp(.10, TH, a)) * l1 * .92 - .03, -.72];
  if (n.r) n.hands = (N, r) => { const h = hand(); r.ik('uarmL', 'farmL', 'handL', [h[0] + L.ox, h[1] + L.oy, h[2]], [-.5, -1, -.4], smooth(0, .06, a)); };
  L.ent({ reset() { n.hide = !S.dark; a = P.x - L.ox > x + 1 ? 1 : 0; n.yaw = n.yw = -.75; }, update(h, g, I) {
    n.hide = !S.dark; const X = P.x - L.ox, go = S.dark && X > x - 4.2 && X < x + 30; a = clamp(a + (go ? h / 3.4 : -h / 4), 0, 1); if (go && a > .02 && a < .03) g.snd('tarp', { x: L.ox + x, y: P.y + 1.6, v: .6 }); if (go && a > .55 && a < .555) g.snd('curtain', { x: L.ox + x, y: P.y + 1.6, v: .4 });
    if (S.dark && a < .8 && X > x - 2.6 && X < x + 1 && I.x > 0) { I.x0 = I.x0 ?? I.x; I.x = I.x0 * smooth(1.25, 2.4, x - X); } n.head = [clamp(22 + 10 * a, 0, 40), clamp((facing(n, P) - n.yw) * 57.3, -60, 60)];
    const e = smooth(0, 1, a), th = lerp(.02, TH, e), sw = Math.sin(g.t * 1.1) * .02; A.set([x + L.ox, hy + L.oy, .05], quat.z(-th)); B.set([x - Math.sin(th) * l1 + L.ox, hy - Math.cos(th) * l1 + L.oy, .05], quat.z(-lerp(.02, .10, e) + sw)); a = clamp(a, 0, 1);
  } }); return n;
}
