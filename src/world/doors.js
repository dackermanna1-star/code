// Doors: real leaves on real hinges. You push them, kick them in, shoot the lock off or shoot them
// to pieces; people open them, the Hollowed hammer on them until they give. A shut door keeps light,
// sight and sound on its own side.
import { surface } from '../render/surface.js';
import { assets } from '../core/assets.js';
import { ownProp, PROPS } from './props.js';
import { Geo } from './kit.js';
import { LAYER, J } from '../physics/jolt.js';
import { avg } from './themes.js';
import { clamp, rand, chance } from '../core/math.js';

const TH = 0.021, MAXA = 1.66, SHUT = 0.004, OPENA = 1.5, BRASS = [0.78, 0.57, 0.26, 1], STEEL = [0.60, 0.61, 0.62, 1], DARK = [0.05, 0.05, 0.05, 0];
// colour of the wood or paint, texture, hardware
export const LEAVES = {
  hotel: { tex: 'wood_oak', tile: 0.9, wood: [0.42, 0.62, 0.95, 0], rough: [0.75, 0.05], hard: BRASS, kind: 'panel', hp: 135, m: 26 },
  white: { tex: 'plaster', tile: 1.4, wood: [0.80, 0.78, 0.72, 0], rough: [0.5, 0.2], hard: STEEL, kind: 'panel', hp: 110, m: 20 },
  office: { tex: 'wood_oak', tile: 1.3, wood: [1.2, 1.8, 2.5, 0], rough: [0.6, 0.12], hard: STEEL, kind: 'flat', hp: 115, m: 24 },
  ward: { tex: 'plaster', tile: 1.4, wood: [0.62, 0.70, 0.66, 0], rough: [0.5, 0.2], hard: STEEL, kind: 'swing', hp: 170, m: 30 },
  steel: { tex: 'steel', tile: 1.1, wood: [0.185, 0.235, 0.225, 0], rough: [0.6, 0.3], hard: STEEL, kind: 'steel', hp: 520, m: 52, metal: 1 },
};
// box whose grain runs along the longer side
function plank(g, x0, y0, z0, x1, y1, z1, c, up) { g.paint = c; const n = g.p.length / 3; g.box(x0, y0, z0, x1, y1, z1); for (let i = n; i < g.p.length / 3; i++) { const x = g.p[i * 3], y = g.p[i * 3 + 1], z = g.p[i * 3 + 2], off = x0 * 3.1 + y0 * 1.7; if (Math.abs(g.n[i * 3 + 2]) > 0.5) { g.t[i * 2] = up ? y + off : x + off; g.t[i * 2 + 1] = up ? x : y; } else { g.t[i * 2] = up ? y + off : x + z; g.t[i * 2 + 1] = z + off; } } }
// four sloped faces between two rectangles, seen from +z (s = 1) or -z (s = -1)
function ring(g, a, za, b, zb, s, up) {
  const A = [[a[0], a[1]], [a[2], a[1]], [a[2], a[3]], [a[0], a[3]]], B = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]], n = g.p.length / 3;
  for (let k = 0; k < 4; k++) { const p = A[k], q = A[(k + 1) % 4], r = B[(k + 1) % 4], t = B[k], P = (v, z) => [v[0], v[1], z * s]; if (s > 0) g.face(P(p, za), P(q, za), P(r, zb), P(t, zb)); else g.face(P(q, za), P(p, za), P(t, zb), P(r, zb)); }
  for (let i = n; i < g.p.length / 3; i++) { const x = g.p[i * 3], y = g.p[i * 3 + 1]; g.t[i * 2] = up ? y : x; g.t[i * 2 + 1] = up ? x : y; }
}
const flat = (g, r, z, s, up) => { const n = g.p.length / 3, P = (x, y) => [x, y, z * s]; if (s > 0) g.face(P(r[0], r[1]), P(r[2], r[1]), P(r[2], r[3]), P(r[0], r[3])); else g.face(P(r[2], r[1]), P(r[0], r[1]), P(r[0], r[3]), P(r[2], r[3])); for (let i = n; i < g.p.length / 3; i++) { const x = g.p[i * 3], y = g.p[i * 3 + 1]; g.t[i * 2] = up ? y + r[0] : x; g.t[i * 2 + 1] = up ? x : y + r[0]; } };
const grow = (r, d) => [r[0] - d, r[1] - d, r[2] + d, r[3] + d];

function leafGeo(st, w, h) {
  const g = new Geo([1, 1, 1, 0]), c = st.wood, hw = st.hard, x = w - 0.065, y = 1.0;
  if (st.kind === 'panel') {
    const a = 0.115, m = 0.10, mid = w / 2, rows = [[0.23, 0.82], [1.0, h - 0.13]]; for (const [u0, u1] of [[0, a], [mid - m / 2, mid + m / 2], [w - a, w]]) plank(g, u0, 0, -TH, u1, h, TH, c, true); for (const [v0, v1] of [[0, rows[0][0]], [rows[0][1], rows[1][0]], [rows[1][1], h]]) for (const [u0, u1] of [[a, mid - m / 2], [mid + m / 2, w - a]]) plank(g, u0, v0, -TH, u1, v1, TH, c, false);
    for (const [v0, v1] of rows) for (const [u0, u1] of [[a, mid - m / 2], [mid + m / 2, w - a]]) for (const s of [1, -1]) { const r = [u0, v0, u1, v1]; g.paint = [c[0] * 0.8, c[1] * 0.8, c[2] * 0.8, 0]; ring(g, r, TH, grow(r, -0.012), TH - 0.011, s, true); ring(g, grow(r, -0.012), TH - 0.011, grow(r, -0.022), TH - 0.013, s, true); g.paint = c; ring(g, grow(r, -0.022), TH - 0.013, grow(r, -0.062), TH - 0.004, s, true); flat(g, grow(r, -0.062), TH - 0.004, s, true); }
  } else if (st.kind === 'steel') {
    plank(g, 0, 0, -TH, w, h, TH, c, true); for (const s of [1, -1]) { for (const v of [0.35, 1.25, h - 0.24]) { const r = [0.1, v - 0.035, w - 0.1, v + 0.035]; g.paint = [c[0] * 0.9, c[1] * 0.9, c[2] * 0.9, 0]; ring(g, r, TH, grow(r, -0.014), TH + 0.012, s, false); flat(g, grow(r, -0.014), TH + 0.012, s, false); } }
  } else { plank(g, 0, 0, -TH, w, h, TH, c, true); if (st.kind === 'swing') for (const s of [1, -1]) { g.paint = [hw[0], hw[1], hw[2], 1]; flat(g, [0.02, 0.02, w - 0.02, 0.32], TH + 0.0015, s, false); flat(g, [w - 0.17, 0.95, w - 0.03, 1.3], TH + 0.0015, s, false); } }
  // a knob or lever, its plate, hinges
  for (const s of [1, -1]) {
    g.paint = hw; const z = (d) => s * (TH + d); if (st.kind === 'panel') { g.box(x - 0.024, y - 0.11, Math.min(z(0), z(0.003)), x + 0.024, y + 0.09, Math.max(z(0), z(0.003))); g.tube([0.002, 0.009, 0.0095, 0.03, 0.034, 0.041, 0.052, 0.061, 0.066, 0.068].map((d) => [x, y, z(d)]), [0.024, 0.022, 0.0105, 0.0095, 0.017, 0.0255, 0.0285, 0.0235, 0.012, 0.003], 18, true); g.paint = DARK; g.tube([[x, y - 0.075, z(0.0025)], [x, y - 0.075, z(0.0042)]], 0.005, 8, true); }
    else if (st.kind === 'flat') { g.tube([0.0, 0.008].map((d) => [x, y, z(d)]), 0.026, 20, true); g.tube([0.004, 0.05].map((d) => [x, y, z(d)]), 0.0095, 12, true); g.tube([[x + 0.008, y, z(0.046)], [x - 0.115, y, z(0.046)]], [0.0105, 0.0085], 12, true); g.tube([0.0, 0.006].map((d) => [x, y - 0.09, z(d)]), 0.018, 16, true); }
    else if (st.kind === 'steel') { g.box(x - 0.03, y - 0.13, Math.min(z(0), z(0.006)), x + 0.03, y + 0.13, Math.max(z(0), z(0.006))); g.tube([[x, y - 0.085, z(0.004)], [x, y - 0.085, z(0.05)], [x, y - 0.075, z(0.06)], [x, y + 0.075, z(0.06)], [x, y + 0.085, z(0.05)], [x, y + 0.085, z(0.004)]], 0.0085, 10, true); }
  }
  if (st.kind !== 'swing') { g.paint = [hw[0] * 0.85, hw[1] * 0.85, hw[2] * 0.85, 1]; for (const v of [0.22, h / 2 + 0.05, h - 0.2]) g.tube([[0.001, v - 0.05, 0], [0.001, v + 0.05, 0]], 0.0235, 10, true); }
  return g.build();
}
const mats = new Map();
function leafMat(st, moving) {
  const k = st.tex + st.rough + (moving ? '|m' : ''); if (mats.has(k)) return mats.get(k);
  const m = surface({ name: 'door-' + st.tex, tile: 1 / st.tile, rough: st.rough, bump: 0.9, defines: { VCOLOR: 1, ...(moving ? { INST_PREV: 1 } : {}) }, code: { fsurf: `float mt = vCol.a; { vec4 k = texture(uMasks, vUv * 0.55 + 0.17); alb = mix(alb * vCol.rgb * (1.0 - 0.28 * k.g), vCol.rgb * (0.82 + 0.3 * k.r), mt); float w = smoothstep(0.5, 0.9, k.r) * smoothstep(0.45, 0.0, vL.y); alb *= 1.0 - 0.35 * w * (1.0 - mt); metal = ${st.metal ? 'max(mt, 0.0)' : 'mt'}; rough = mix(rough + 0.12 * k.g, 0.20 + 0.35 * k.g, mt); nx *= 1.0 - mt; ao = mix(ao, 1.0, mt); }` } });
  m.ready = assets.material(st.tex).then(({ a, n }) => { m.uniforms.uMap.value = a; m.uniforms.uNra.value = n; }); mats.set(k, m); return m;
}
// makes sure a leaf of this style and size exists as a prop; returns its name
export function leafType(style, w, h) {
  const st = LEAVES[style] || LEAVES.hotel, W = Math.round(w * 100) / 100, H = Math.round(h * 100) / 100, name = `leaf-${style}-${W}x${H}`; if (PROPS[name]) return name; const hz = TH + 0.07;
  ownProp(name, { m: st.m * (W / 0.95), hp: st.hp, s: st.metal ? 'metal' : 'wood', flat: 1, door: 1, min: [0, 0, -hz], max: [W, H, hz], boxes: [[0, 0, -TH, W, H, TH]], parts: [{ key: name, col: avg(st.tex, st.wood.slice(0, 3)) }] }, leafGeo(st, W, H), (mv) => leafMat(st, mv)); return name;
}

const e1 = {};
export class Doors {
  constructor(G) { this.g = G; G.doors = this; G.systems.push(this); this.list = []; this.tick = 0; }
  // called by the world before furniture is spawned, so that batches have room for the leaves
  static plan(L) { for (const d of L.doors) { d.type = leafType(d.style || 'hotel', d.w, d.h); } }
  onLevel(L) {
    const W = this.g.world; for (const d of this.list) if (d.item) this.g.use.remove(d.item); this.list = []; const n = {}; for (const d of L.doors) n[d.type] = (n[d.type] || 0) + 1; for (const k in n) W.props.batch(k, n[k] + 1);
    for (const r of L.doors) {
      const s = r.hinge || 1, dir = r.alongX ? [s, 0] : [0, s], hx = r.x - (dir[0] * r.w) / 2, hz = r.z - (dir[1] * r.w) / 2, yaw0 = Math.atan2(-dir[1], dir[0]), a = r.open || 0, yaw = yaw0 + a, p = W.props.spawn(r.type, hx, r.y, hz, yaw, { layer: LAYER.DOOR }); if (!p) continue;
      const d = { r, p, box: r.box, x: r.x, z: r.z, w: r.w, hx, hz, dir, yaw0, a, last: a, locked: !!r.locked, lock: r.locked ? 2 : 0, style: r.style || 'hotel', metal: p.def.s === 'metal', open: Math.abs(a) > 0.12, shut: false, motor: 0, quiet: 0, bang: 0, room: r.room || null, alive: true, nx: r.alongX ? 0 : 1, nz: r.alongX ? 1 : 0, swing: r.swing || 0 };
      p.hinged = true; p.leaf = d; d.j = W.phys.hinge(p.body, hx, r.y, hz, dir, [Math.cos(yaw), -Math.sin(yaw)], -MAXA, MAXA, d.style === 'ward' ? 1.5 : 2.4); p.onGone = () => this.gone(d); p.onPush = (ix, iy, iz) => this.pushed(d, Math.hypot(ix, iz)); d.b = p.body.b; d.item = this.g.use.add({ x: 0, y: 1.05, z: 0, r: 1.75, label: () => (d.locked ? 'LOCKED. KICK IT IN' : d.open ? 'CLOSE' : 'OPEN'), pass: () => d.locked, when: () => d.alive && d.motor <= 0 && !d.fresh, on: () => this.use(d) }); this.knob(d); if (!d.open) this.latch(d, true); this.list.push(d);
    }
  }
  get L() { return this.g.world.level; }
  knob(d) { const c = Math.cos(d.yaw0 + d.a), s = Math.sin(d.yaw0 + d.a), k = d.w - 0.08; d.item.x = d.hx + c * k; d.item.z = d.hz - s * k; }
  // which way is "away" for somebody at (x, z): the sign of the opening angle
  away(d, x, z) { const side = (x - d.x) * d.nx + (z - d.z) * d.nz, t = d.dir[0] * d.nz - d.dir[1] * d.nx; return (side > 0 ? 1 : -1) * (t > 0 ? 1 : -1); }
  // light, rays, sight and paths learn that the way is free (or not)
  way(d, free) { const W = this.g.world, L = W.level; if (d.box.dead === free) return; d.box.dead = free; if (W.sight && !d.r.glass) W.sight.edge(d.r.alongX, d.x, d.z, d.w, free ? 0 : 1); W.vox.set(d.vb || (d.vb = W.doorVox({ alongX: d.r.alongX, x: d.x, z: d.z, w: d.w })), !free); W.lights.soon(d.x, d.z, 0.5); W.R.shadows.invalidate(d.x, d.z, 0.6); W.gi.boost = Math.max(W.gi.boost, 0.8); L.version++; if (free && d.room) this.enter(d.room); }
  // a locked room becomes part of the floor
  enter(r) { if (!r.solid) return; r.solid = false; const W = this.g.world, L = W.level, cs = L.cs; for (let i = r.x0; i < r.x1; i++) for (let j = r.z0; j < r.z1; j++) L.solid[L.ci(i, j)] = 0; for (let i = r.x0; i < r.x1; i += 4) for (let j = r.z0; j < r.z1; j += 4) W.nav.area((i + 2) * cs, (j + 2) * cs, 2 * cs + 0.4); L.version++; }
  latch(d, silent) { d.shut = true; d.j.SetLimits(-SHUT, SHUT); d.j.SetMotorState(J.EMotorState_Off); d.motor = 0; d.open = false; this.way(d, false); if (!silent) this.sound(d, 'door_close', clamp(0.35 + d.spd * 0.25, 0.3, 1)); }
  free(d) { if (!d.shut) return; d.shut = false; d.locked = false; d.j.SetLimits(-MAXA, MAXA); d.fresh = 0.25; }
  sound(d, k, g = 0.8, o = {}) { this.g.audio.at(d.metal && k === 'door_open' ? 'mdoor' : k, { x: d.x, y: 1.1, z: d.z }, { g, d0: 2.4, max: 34, ...o }); }
  // a hand on the leaf: turns it to an angle at a walking pace
  drive(d, to, hz = 1.15, t = 1.3, torque = 45) { const m = d.j.GetMotorSettings(), s = m.mSpringSettings; s.mFrequency = hz; s.mDamping = 1; m.mMinTorqueLimit = -torque; m.mMaxTorqueLimit = torque; d.j.SetMotorState(J.EMotorState_Position); d.j.SetTargetAngle(to); d.motor = t; this.g.world.props.wakeup(d.p); }
  use(d) { const P = this.g.player; if (d.open) { this.drive(d, 0, 1.0, 1.6); if (chance(0.5)) this.sound(d, 'creak', 0.35); d.closing = true; return; } this.openBy(d, P.x, P.z); }
  openBy(d, x, z, k = 1) { if (d.locked) return false; this.free(d); this.sound(d, 'door_open', 0.75 * k); if (chance(0.4)) this.sound(d, 'creak', 0.4 * k, { t: 0.12 }); this.drive(d, this.away(d, x, z) * OPENA); this.g.actors.noise(d.x, d.z, 5 * k, 'step'); d.closing = false; return true; }
  // boots, shoulders, brutes. w: rad/s
  slam(d, x, z, w = 8.5, by = null) {
    const G = this.g, s = this.away(d, x, z), W = G.world; this.free(d); d.j.SetMotorState(J.EMotorState_Off); d.motor = 0; W.props.wakeup(d.p); W.phys.setVel(d.p.body, 0, 0, 0, 0, s * w, 0); this.spin(d, s * w); d.closing = false; this.sound(d, 'door_slam', clamp(0.5 + w * 0.06, 0.6, 1.2), { max: 60 }); G.fx.puff(d.x, 1.1, d.z, 0, 0.1, 0, G.fx.dustCol(d.metal ? 'metal' : 'wood'), 5, 0.6, 1.2, 0.35); G.actors.noise(d.x, d.z, 15, 'bang');
    // whoever stands behind it
    for (const a of [...G.actors.list]) { if (a === by || a.down > 0 || !a.alive || a.team === 'ally') continue; const dx = a.x - d.x, dz = a.z - d.z, side = dx * d.nx + dz * d.nz, me = (x - d.x) * d.nx + (z - d.z) * d.nz, along = Math.abs(dx * d.dir[0] + dz * d.dir[1]); if (side * me > 0 || along > d.w * 0.75 || Math.abs(side) > d.w + 0.2) continue; const q = side > 0 ? 1 : -1; G.emit('kickhit', { x: a.x, y: 1.1, z: a.z, surf: 'flesh' }); a.struck({ x: a.x, y: 1.2, z: a.z, dx: d.nx * q, dy: 0, dz: d.nz * q, blade: true, owner: by || G.player, gone: 1 }, { zone: 'chest', part: 1, bone: a.ch.pose ? 5 : 0, t: 0 }, 18); if (a.alive && (a.T.tough || 1) < 1.8) a.knock(d.nx * q * 3.2, 1.1, d.nz * q * 3.2, null, rand(0.9, 1.4)); }
  }
  spin(d, w) { const c = Math.cos(d.yaw0 + d.a), s = Math.sin(d.yaw0 + d.a), r = d.w / 2, B = this.g.world.phys; B.setVel(d.p.body, -s * r * w, 0, -c * r * w, 0, w, 0); }
  // the player's boot
  kick(p, x, y, z, fx, fz) {
    const d = p.leaf, G = this.g; if (!d) return false; if (d.locked) { d.lock--; const hx = x, hz = z; G.fx.puff(hx, y, hz, -fx, 0.1, -fz, G.fx.dustCol(d.metal ? 'metal' : 'wood'), 4, 0.4, 0.9, 0.35); if (d.lock > 0) { this.sound(d, d.metal ? 'mdoor' : 'x_wood', 0.6); this.sound(d, 'lock', 0.7); return true; } this.burst(d); }
    this.slam(d, G.player.x, G.player.z, d.metal ? 5.5 : 8.5); return true;
  }
  // splinters where the bolt tore out
  burst(d) { const G = this.g; d.locked = false; const x = d.item.x, z = d.item.z; this.sound(d, d.metal ? 'x_metal' : 'x_wood', 1); G.fx.chips(x, 1.02, z, d.nx * 0.5, 0.3, d.nz * 0.5, G.fx.dustCol(d.metal ? 'metal' : 'wood'), 12, 3); if (d.room) this.enter(d.room); G.emit('unlock', d); }
  // bullets near the lock of a locked door
  shot(p, x, y, z, dmg) { const d = p.leaf; if (!d || !d.locked || Math.hypot(x - d.item.x, y - 1.02, z - d.item.z) > 0.17) return; d.lockHp = (d.lockHp ?? 55) - dmg; if (d.lockHp <= 0) { this.burst(d); const P = this.g.player; this.free(d); this.g.world.props.wakeup(d.p); this.spin(d, this.away(d, P.x, P.z) * 1.4); } }
  pushed(d, i) { if (d.shut && i > (d.locked ? 170 : 75)) { if (d.locked) this.burst(d); this.free(d); } }
  gone(d) { d.alive = false; if (d.item) { this.g.use.remove(d.item); d.item = null; } this.g.world.phys.unhinge(d.j); if (d.locked) { d.locked = false; if (d.room) this.enter(d.room); } this.way(d, true); this.g.world.nav && this.g.world.nav.area(d.x, d.z, 1); }

  step(dt, inp) {
    const G = this.g, P = G.player, ph = G.world.phys; this.tick++; if (!this.list.length) return;
    for (const d of this.list) {
      if (!d.alive) continue; if (d.fresh > 0 && (d.fresh -= dt) <= 0) d.fresh = 0; const act = ph.awake(d.p.body); if (act && !d.shut) {
        const a = d.j.GetCurrentAngle(); d.spd = Math.abs(a - d.a) / dt; d.a = a; if (d.motor > 0) { d.motor -= dt; if (d.motor <= 0) { d.j.SetMotorState(J.EMotorState_Off); d.closing = false; } } this.knob(d); const was = d.open; if (!d.open && Math.abs(a) > 0.13) { d.open = true; this.way(d, true); } void was;
        if (d.spd > 3.2 && Math.abs(a) > MAXA - 0.05 && G.time - d.quiet > 0.4) { d.quiet = G.time; this.sound(d, 'door_slam', clamp(d.spd * 0.09, 0.25, 0.9)); }
        if (d.style !== 'ward' && !d.fresh && Math.abs(a) < 0.03 && (d.closing || d.spd > 0.25) && (d.open || d.motor <= 0) && !this.inWay(d)) { this.latch(d); d.closing = false; }
        else if (d.style === 'ward' && d.motor <= 0 && Math.abs(a) > 0.02 && d.spd < 2.2 && !this.inWay(d)) this.drive(d, 0, 0.45, 2.2, 14); // double-action hospital doors swing back
        else if (d.style === 'ward' && d.open && Math.abs(a) < 0.1) { d.open = false; this.way(d, false); }
      }
    }
    // sprinting into one
    if (P.alive && P.sprinting && !(this.bashT > G.time)) for (const d of this.list) { if (!d.alive || !d.shut) continue; const dx = d.x - P.x, dz = d.z - P.z; if (Math.abs(dx) > 1.3 || Math.abs(dz) > 1.3) continue; const f = Math.abs(dx * d.nx + dz * d.nz), along = Math.abs(dx * d.dir[0] + dz * d.dir[1]), v = P.vx * d.nx + P.vz * d.nz, to = (dx * d.nx + dz * d.nz) * v; if (f > 0.62 || along > d.w * 0.5 || (to <= 0 && Math.abs(inp.mz) < 0.5)) continue; this.bashT = G.time + 0.6; P.punch(-1.6, 0, 1.6); P.shake(0.2); if (d.locked) { d.lock--; if (d.lock > 0) { this.sound(d, 'kick', 0.8); this.sound(d, 'lock', 0.8); P.vx *= 0.2; P.vz *= 0.2; continue; } this.burst(d); } this.slam(d, P.x, P.z, 6.8); }
    if (this.tick % 3 === 0) this.crowd(dt * 3); if (this.tick % 31 === 0) this.trespass();
  }
  inWay(d) { const P = this.g.player, f = (o, r) => Math.abs((o.x - d.x) * d.nx + (o.z - d.z) * d.nz) < r && Math.abs((o.x - d.x) * d.dir[0] + (o.z - d.z) * d.dir[1]) < d.w / 2 + 0.1; if (P.alive && f(P, 0.36)) return true; for (const a of this.g.actors.list) if (f(a, 0.36)) return true; return false; }
  // people use the handle, the rest do not know what it is for
  crowd(dt) {
    const G = this.g; for (const d of this.list) { if (!d.alive || !d.shut) continue; for (const a of G.actors.list) {
      const dx = d.x - a.x, dz = d.z - a.z; if (!a.alive || a.down > 0 || Math.abs(dx) > 1.6 || Math.abs(dz) > 1.6 || a.y > 0.8) continue; const f = Math.abs(dx * d.nx + dz * d.nz), along = Math.abs(dx * d.dir[0] + dz * d.dir[1]); if (f > a.r + 0.42 || along > d.w * 0.5 + 0.15) continue; const mv = Math.hypot(a.dvx, a.dvz), to = (dx * a.dvx + dz * a.dvz) / Math.max(0.01, mv); if (mv < 0.2 || to < 0.1) continue; if (d.locked && a.team !== 'hollow') continue; a.doorT = a.doorD === d ? (a.doorT || 0) + dt : dt; a.doorD = d;
      if (a.brute) { G.world.props.hurt(d.p, 999, { owner: a }); G.fx.breakProp(d.p, d.x, 1.2, d.z, dx / 1.2, 0.1, dz / 1.2, 5); break; }
      if (a.team === 'hollow') { if (a.doorT > 0.5) { a.doorT = 0; d.bang++; const q = this.away(d, a.x, a.z); this.sound(d, d.metal ? 'mdoor' : 'far_knock', 0.9, { d0: 3, max: 40 }); if (a.ch.swipe === null || !a.ch.swipe) { a.side ^= 1; a.ch.swipe = { t: 0, d: 0.5, side: a.side }; } G.world.props.push(d.p, d.nx * 4, 0, d.nz * 4, d.x, 1.2, d.z); void q; if (d.bang >= (d.locked ? 5 : 3)) { if (d.locked) this.burst(d); this.slam(d, a.x, a.z, 7, a); d.p.hp -= 45; d.bang = 0; } } }
      else if (a.doorT > 0.16) { const hot = a.state && a.state !== 'hunt' && Math.hypot(a.vx, a.vz) > 2.2; if (hot && chance(0.3)) this.slam(d, a.x, a.z, 7, a); else this.openBy(d, a.x, a.z); a.doorT = 0; break; }
    } }
  }
  // the player found another way in
  trespass() { const L = this.L, P = this.g.player, c = L.cellOf(P.x, P.z); if (c < 0 || !L.solid[c]) return; for (const d of this.list) { const r = d.room; if (r && r.solid && P.x > r.x0 * L.cs && P.x < r.x1 * L.cs && P.z > r.z0 * L.cs && P.z < r.z1 * L.cs) this.enter(r); } }
}
export { e1 };
