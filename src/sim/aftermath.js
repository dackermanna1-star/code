// What a blow or a blast does beyond the spot it hits: the pressure wave (windows, lamps, loose plaster, car alarms,
// the player), burst water pipes, torn wiring and the lights that depend on it.
import { W, trace, roomAt } from '../world/world.js';
import { H, LEVELS } from '../world/plan.js';
import { paint } from '../world/panels.js';
import { PHYS } from '../engine/materials.js';
import { slabPanel } from '../world/kit.js';
import { P } from '../world/objects.js';
import * as I from '../engine/instances.js';
import * as FX from './particles.js';
import { bit } from './debris.js';
import { DS, breakPart, Q } from './destruction.js';
import { F as Fire, douse } from './fire.js';
import { Water, stepWater, wetAt, wetSpots, resetWater } from './water.js';
import { A } from './atmos.js';
import { Pl } from '../game/player.js';
import { play, setLoop } from '../audio/audio.js';
import { Rng, clamp, qaxis, qmul, qinv, qrot } from '../engine/math.js';

const r = new Rng(8086), todo = [], leaks = [], arcs = [], alarms = [], swings = new Set(), flick = new Set();
export const AM = { leaks, arcs, alarms, swings };
const later = (t, f) => todo.push([t, f]), cam = (x, y, z) => Math.hypot(x - DS.camera[0], y - DS.camera[1], z - DS.camera[2]);

// ---- water -------------------------------------------------------------------------------------------------------------
// name: [x, y, z of the supply in the object's frame, flow, hot]
const PIPE = { sinkCab: [0, .5, .05, 1, 0], basin: [.05, .5, .04, 1, 0], shower: [.2, 1, .05, 1, 0], tub: [.3, .55, .05, 1.2, 0], wc: [.14, .3, .05, .9, 0], heater: [.1, -.35, .05, 1, 1], towelRail: [.25, -.2, .05, .8, 1], radiator: [.4, .2, .06, 1.1, 1], riser: [.09, 1.1, .06, 1.8, 0], duct: [0, 0, 0, 1.5, 1], pipesBoiler: [-.3, 1.1, .5, 2.2, 1] };
/** A water-carrying fixture was broken or torn off: its supply pipe bursts. */
export function burst(o) {
  const D = PIPE[o.pipe]; if (!D || o.burst) return; o.burst = 1; const y = o.pipe === 'riser' ? r.r(.3, 1.9) : D[1], w = qrot(o.q, D[0], y, D[2]), d = qrot(o.q, r.r(-.5, .5), r.r(.1, .8), 1), L = { x: o.p[0] + w[0], y: o.p[1] + w[1], z: o.p[2] + w[2], d, q: D[3], hot: D[4], t: 0, life: r.r(45, 80), acc: 0, st: 0 };
  if (o.pipe === 'duct') L.d = [r.r(-1, 1), r.r(-.6, .2), r.r(-.6, .6)]; if (leaks.length > 5) leaks.shift(); leaks.push(L); play('metal_m', L.x, L.y, L.z, .6, { ref: 2 });
}
function stepLeaks(dt) {
  let best = null, loud = 0; for (let i = leaks.length - 1; i >= 0; i--) {
    const L = leaks[i]; L.t += dt; if (L.t > L.life) { leaks.splice(i, 1); continue; } const q = L.q * (.35 + .65 * Math.exp(-L.t / 9)) * Math.min(1, (L.life - L.t) / 6) * (.9 + .1 * Math.sin(L.t * 31)), D = cam(L.x, L.y, L.z), l = q / (1 + D * D * .12); if (l > loud) { loud = l; best = L; }
    const v = 2.2 + 2.6 * q; if (D < 16) { L.acc += dt * 170 * q * FX.Parts.scale * (D > 8 ? .5 : 1); while (L.acc > 1) { L.acc--; const s = v * r.r(.75, 1.1); FX.water(L.x, L.y, L.z, L.d[0] * s + r.r(-.35, .35), L.d[1] * s + r.r(-.3, .4), L.d[2] * s + r.r(-.35, .35), r.r(.0028, .0075)); } if (L.hot && L.t < 40 && (L.st += dt) > .16) { L.st = 0; FX.smoke(L.x + L.d[0] * .3, L.y + .05, L.z + L.d[2] * .3, .2, .75, .09 * Math.min(1, q + .2), 2.4, 1); } }
    for (let k = 0; k < 2; k++) { const u = r.r(.1, .55); wetAt(L.x + L.d[0] * v * u * r.r(.6, 1) + r.r(-.12, .12), L.y, L.z + L.d[2] * v * u * r.r(.6, 1) + r.r(-.12, .12), q * dt * 1.5); }
  }
  setLoop('~hose', best ? clamp(loud * 1.1, 0, .6) : 0, best ? [best.x, best.y, best.z] : null, { mono: 1, ref: 1.8, tc: .15, rate: best ? 1 + .1 * best.q : 1 });
}
let drips = 0; Water.drip = (x, y, z, q) => { if (drips > 40 || cam(x, y, z) > 12) return; drips++; FX.water(x, y, z, r.r(-.1, .1), -.3, r.r(-.1, .1), r.r(.0025, .005)); };

// ---- electricity -------------------------------------------------------------------------------------------------------
const WIRE = { meter: 3, cab: 4.5, fuse: 7, socket: 1.3, light: 1.3, lamp: .8, tv: 1.2 };
/** Live ends after something electrical was torn up: crackling arcs for a while, and whatever it fed goes dark. */
export function short(o) {
  const k = WIRE[o.wire]; if (!k || o.shorted) return; o.shorted = 1; if (o.live && !o.live()) return; const w = qrot(o.q, 0, .05, .06); if (arcs.length > 6) arcs.shift(); arcs.push({ x: o.p[0] + w[0], y: o.p[1] + w[1], z: o.p[2] + w[2], d: qrot(o.q, 0, 0, 1), t: k * r.r(.7, 1.3), n: 0, big: k > 2 });
  const rm = o.room, L = W.lamps.filter(l => l.room !== undefined && !l.dead && l.on); if (o.wire === 'fuse') for (const l of L) flicker(l, r.r(.4, 1.6), 0); else if (o.wire === 'cab') { for (const l of L) if (W.rooms[l.room].level === rm?.level) flicker(l, r.r(.3, 1.1), 0); } else if (o.wire === 'meter') { for (const l of L) if (rm?.apt && W.rooms[l.room].apt === rm.apt) flicker(l, r.r(.2, .8), 0); } else for (const l of L) if (l.room === rm?.id) flicker(l, r.r(.2, .9), o.wire === 'light' ? 0 : 1);
}
const arcL = { x: 0, y: 0, z: 0, r: 0, g: 0, b: 0, R: 5, hot: true, flash: true, pr: 2 }; let arcOn = false;
function stepArcs(dt) {
  let e = Math.max(0, arcL.r - dt * 260); arcL.r = e; for (let i = arcs.length - 1; i >= 0; i--) {
    const a = arcs[i]; a.t -= dt; if (a.t < 0) { arcs.splice(i, 1); continue; } if ((a.n -= dt) > 0) continue; a.n = r.chance(.65) ? r.r(.03, .12) : r.r(.2, .9); const D = cam(a.x, a.y, a.z); if (D > 18) continue; const n = a.big ? 16 : 9;
    for (let k = 0; k < n; k++) { const s = r.r(.6, a.big ? 4.5 : 3); FX.spark(a.x, a.y, a.z, a.d[0] * s + r.r(-1.6, 1.6), a.d[1] * s + r.r(-.6, 2.2), a.d[2] * s + r.r(-1.6, 1.6), k & 1 ? [1, .72, .36] : [.75, .85, 1], 20, .7, .005); } if (r.chance(.4)) FX.smoke(a.x, a.y + .05, a.z, .07, .3, .3, 1.4, .7);
    e = a.big ? 22 : 12; arcL.x = a.x + a.d[0] * .12; arcL.y = a.y; arcL.z = a.z + a.d[2] * .12; play('spark', a.x, a.y, a.z, a.big ? .75 : .5, { ref: 1.8 });
  }
  arcL.r = e; arcL.g = e * 1.05; arcL.b = e * 1.35; const on = e > .3; if (on !== arcOn) { arcOn = on; if (on) A.extra.push(arcL); else A.extra = A.extra.filter(l => l !== arcL); }
}
/** Unsteady light for a while. keep: does it recover? */
export function flicker(l, t, keep = 1) { if (l.dead || !l.on && keep) return; if (!l.c0) { l.c0 = [l.r, l.g, l.b]; l.gi = l.r + l.g; } l.f = { t, n: 0, k: 1, keep }; flick.add(l); }
const dim = (l, k) => { l.r = l.c0[0] * k; l.g = l.c0[1] * k; l.b = l.c0[2] * k; for (const p of l.parts) if (p.alive) { I.D[p.id * 32 + 17] = l.on ? l.em * k : .02; I.touch(p.id); } };
function stepFlicker(dt) { for (const l of flick) { const f = l.f; f.t -= dt; if (l.dead) { flick.delete(l); continue; } if (f.t <= 0) { dim(l, 1); if (!f.keep) { l.dead = true; l.set(false); } flick.delete(l); continue; } if ((f.n -= dt) < 0) { f.n = r.r(.02, .11); f.k = r.chance(.45) ? r.r(0, .2) : r.r(.5, 1.1); dim(l, f.k); } } }

// ---- hanging lamps swing like pendulums --------------------------------------------------------------------------------
export function swing(l, vx, vz) { const o = l.o; if (!o || o.gone || o.dynamic || o.p[1] - l.y < .3) return; const s = l.sw ||= { x: 0, z: 0, vx: 0, vz: 0, at: qrot(qinv(o.q), l.x - o.p[0], l.y - o.p[1], l.z - o.p[2]) }; s.vx = clamp(s.vx + vx, -5, 5); s.vz = clamp(s.vz + vz, -5, 5); swings.add(l); }
function stepSwings(dt) {
  for (const l of swings) { const s = l.sw, o = l.o; if (o.gone || o.dynamic) { swings.delete(l); continue; } const w = 9.81 / .55, c = Math.exp(-dt * .42); s.vx = (s.vx - Math.sin(s.x) * w * dt) * c; s.vz = (s.vz - Math.sin(s.z) * w * dt) * c; s.x = clamp(s.x + s.vx * dt, -1.35, 1.35); s.z = clamp(s.z + s.vz * dt, -1.35, 1.35); const still = Math.abs(s.x) + Math.abs(s.z) + (Math.abs(s.vx) + Math.abs(s.vz)) * .2 < .012; if (still) s.x = s.z = 0;
    const q = qmul(qmul(qaxis(0, 0, 1, s.x), qaxis(1, 0, 0, -s.z)), o.q); for (const p of o.parts) o.place(p, o.p, q); const v = qrot(q, ...s.at); l.x = o.p[0] + v[0]; l.y = o.p[1] + v[1]; l.z = o.p[2] + v[2]; if (still) { s.vx = s.vz = 0; swings.delete(l); } }
}

// ---- cars ------------------------------------------------------------------------------------------------------------------
export function alarm(o) { if (!W.cars?.includes(o) || o.siren || o.gone) return; o.siren = 1; alarms.push({ o, t: r.r(16, 26), l: { x: 0, y: 0, z: 0, r: 0, g: 0, b: 0, R: 7, flash: true }, on: null }); }
function stepAlarms(dt) {
  let best = null, d0 = 1e9; for (let i = alarms.length - 1; i >= 0; i--) { const a = alarms[i], o = a.o; a.t -= dt; const end = a.t < 0 || o.gone, on = !end && a.t % .8 < .4; if (on !== a.on) { a.on = on; for (const p of o.parts) if (p.sig) { I.D[p.id * 32 + 17] = on ? 9 : 0; I.touch(p.id); } if (on) A.extra.push(a.l); else A.extra = A.extra.filter(l => l !== a.l); } a.l.x = o.r1[0]; a.l.y = o.r1[1] + 1.1; a.l.z = o.r1[2]; a.l.r = 5; a.l.g = 2.2; a.l.b = .3; if (end) { alarms.splice(i, 1); o.siren = 0; continue; } const d = cam(a.l.x, a.l.y, a.l.z); if (d < d0) { d0 = d; best = a; } }
  setLoop('~alarm', best ? .5 : 0, best ? [best.l.x, best.l.y, best.l.z] : null, { ref: 5, mono: 1, tc: .03 });
}

// ---- pressure wave --------------------------------------------------------------------------------------------------------
/** Everything an explosion reaches beyond its crater. Strength 1 equals one hand grenade. */
export function wave(x, y, z, rad, pow) {
  const E = pow / 330 * rad / 2.35, far = 7 + 7 * E, press = (X, Y, Z, k = 1) => { const d2 = (X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2; return E * 34 / (d2 + 3) * (.1 + .9 * k * trace(x, y, z, X, Y, Z, true)); }, panes = [];
  for (const o of P.objs) {
    if (o.gone || o.dynamic) continue; const t = o.p, d = Math.hypot(t[0] - x, t[1] - y, t[2] - z); if (d > far + 3) continue;
    if (o.kind === 'window' || o.kind === 'balcony' || o.door) { let n = 0; for (const p of o.parts) if (p.pane && p.alive) n++; if (!n) continue; const at = o.partPos(o.parts.find(p => p.pane && p.alive)), l = Math.hypot(at[0] - x, at[1] - y, at[2] - z) || 1, q = press(at[0] + (x - at[0]) / l * .3, at[1], at[2] + (z - at[2]) / l * .3); for (const p of o.parts) if (p.pane && p.alive) panes.push([p, q * r.r(.7, 1.3), l]); continue; }
    if (o.hung && o.kind === 'prop' && !o.pipe && !o.wire) { let m = 0; for (const p of o.parts) m += p.mass; if (m < 9) { const q = press(t[0], t[1], t[2]); if (q > r.r(.55, 1.7)) { const k = Math.min(3, q); later(d / 340 + r.r(0, .06), () => { if (!o.gone && !o.dynamic) o.wake((t[0] - x) / d * k * .5, .5, (t[2] - z) / d * k * .5); }); } } }
  }
  panes.sort((a, b) => a[2] - b[2]); let full = 0; for (const [p, q, d] of panes) { const c = p.obj.partPos(p), lite = cam(...c) > 9 || ++full > 9; if (q > .5) later(d / 340 + r.r(0, .05), () => { if (!p.alive) return; const l = Math.hypot(c[0] - x, c[1] - y, c[2] - z) || 1, v = [(c[0] - x) / l, (c[1] - y) / l, (c[2] - z) / l]; DS.lite = lite; breakPart(p, c[0] + r.r(-.5, .5) * p.h[0], c[1] + r.r(-.5, .5) * p.h[1], c[2], v, 2 + Math.min(7, q * 4)); DS.lite = false; }); else if (q > .2 && p.hp > p.hp0 * .45) { p.hp = p.hp0 * r.r(.2, .5); later(d / 340, () => { if (p.alive) { I.D[p.id * 32 + 19] = 1 - p.hp / p.hp0; I.touch(p.id); } }); } }
  for (const l of W.lamps) { if (l.dead || l.room === undefined) continue; const d = Math.hypot(l.x - x, l.y - y, l.z - z); if (d > far + 5) continue; const q = press(l.x, l.y, l.z), k = Math.min(4, q * 2.2 + E * .9 / (1 + d * .35)); later(d / 340, () => { swing(l, (l.x - x) / d * k, (l.z - z) / d * k); if (l.on && r.chance(.25 + q)) flicker(l, r.r(.3, 1.5), !(q > .5 && r.chance(.4))); }); }
  // plaster and dust come down in the rooms around, cracks run across the walls
  const R = 3 + 3.2 * Math.min(1.6, E), l0 = Math.floor((y + .1) / H); for (let i = 0; i < 22 * Q.scale; i++) {
    const X = x + r.r(-R, R), Z = z + r.r(-R, R), l = l0 + (i % 3 === 2 ? r.sign() : 0), p = slabPanel(l + 1, X, Z); if (!p || p.dead || l < -1) continue; const c = p.toLocal(X, p.y0, Z); if (!p.solid(c[0], c[1])) continue; const d = Math.hypot(X - x, Z - z), Y = p.y0 - p.T / 2 - .01;
    later(d / 120 + r.r(.02, .7) ** 1.5, () => { FX.dust(X, Y - .03, Z, [0, -1.1, 0], r.i(1, 2), PHYS.plaster.dust, r.r(.07, .2), .5, .42, 1.1); const k = r.chance(.35) ? 9 : 3; if (k > 3) { paint(p, 1, c[0], c[1], r.r(.1, .26), r.r(.5, 1), .6, 0); play('dustfall', X, Y, Z, r.r(.15, .4), { ref: 1.6 }); } else paint(p, 1, c[0], c[1], r.r(.2, .5), 0, r.r(.25, .7), 0); for (let j = 0; j < k * Q.scale; j++) bit(X + r.r(-.12, .12), Y, Z + r.r(-.12, .12), r.r(-.3, .3), r.r(-.8, 0), r.r(-.3, .3), r.r(.005, k > 3 ? .034 : .014), PHYS.plaster.dust, r.chance(.6) ? 1 : 0); });
  }
  const near = W.walls.filter(p => !p.dead && !p.earth && p.kind !== 'parapet' && p.min[1] < y + 3 && p.max[1] > y - 2).map(p => { const c = p.toLocal(x, y, z); return [p, c, Math.hypot(c[0] - clamp(c[0], 0, p.W), c[1] - clamp(c[1], 0, p.H), c[2])]; }).filter(a => a[2] < R + 1); for (const [p, c, d] of near) for (let i = 0; i < 3; i++) { const s = r.chance(.5) ? 1 : 0; if (p.bare[s]) continue; const u = clamp(c[0] + r.r(-2, 2), .1, p.W - .1), v = clamp(c[1] + r.r(-1.4, 1.4), .1, p.H - .1), k = Math.min(1, E * 2.4 / (1 + d * .7)); paint(p, s, u, v, r.r(.25, .7), 0, k * r.r(.4, 1), 0); if (r.chance(k * .5)) paint(p, s, u, v, r.r(.07, .2), r.r(.45, .9), .6, 0); }
  for (const o of W.cars || []) { const t = o.r1, d = Math.hypot(t[0] - x, t[1] - y, t[2] - z); if (d < 24 && E / (1 + d * d * .02) * (.15 + .85 * trace(x, y, z, t[0], t[1] + 1, t[2], true)) > .09) later(.1 + d / 340 + r.r(0, .3), () => alarm(o)); }
  if (E > 1.2) later(.5, () => play('creak', x, y + 1, z, .6, { ref: 5 }));
  // the player is thrown back
  const px = Pl.x - x, py = Pl.y + 1 - y, pz = Pl.z - z, d = Math.hypot(px, py, pz) || 1, k = Math.min(7.5, 4.2 * press(Pl.x, Pl.y + 1, Pl.z)); if (k > .25 && !Pl.ladder) { Pl.vx += px / d * k; Pl.vz += pz / d * k; if (k > 1.2) { Pl.vy = Math.max(Pl.vy, k * .42); Pl.ground = false; Pl.jumped = .15; } Pl.stun = Math.max(Pl.stun || 0, Math.min(.5, k * .09)); Pl.dipV -= Math.min(2.2, k * .4); }
}

// ---- wiring it together ------------------------------------------------------------------------------------------------
export function hookAftermath() {
  DS.onExplode = wave; P.onWake = o => { if (o.pipe) burst(o); if (o.wire) short(o); }; const was = W.onBroken; W.onBroken = (o, p) => { was?.(o, p); if (o.pipe && !p.nc) burst(o); if (o.wire) short(o); };
  for (const l of W.lamps) if (l.o) l.o.onHit = (p, k) => { const a = DS.camera, dx = l.x - a[0], dz = l.z - a[2], d = Math.hypot(dx, dz) || 1, v = clamp(k * .03, .4, 3.2); swing(l, dx / d * v, dz / d * v); if (r.chance(.5)) flicker(l, .4); }; for (const o of W.cars || []) o.onHit = (p, k) => { if (k > 12) alarm(o); };
}
export function resetAftermath() { todo.length = leaks.length = arcs.length = alarms.length = 0; swings.clear(); flick.clear(); arcOn = false; arcL.r = 0; A.extra.length = 0; resetWater(); setLoop('~hose', 0); setLoop('~alarm', 0); }
export function stepAftermath(dt) {
  for (let i = todo.length - 1; i >= 0; i--) if ((todo[i][0] -= dt) <= 0) { const f = todo[i][1]; todo.splice(i, 1); f(); }
  drips = Math.max(0, drips - dt * 60); stepLeaks(dt); stepWater(dt); stepArcs(dt); stepFlicker(dt); stepSwings(dt); stepAlarms(dt); if (Fire.count && Water.wet) wetSpots(4, (x, y, z, d) => douse(x, y + .05, z, .35, dt * 6 * d));
}
