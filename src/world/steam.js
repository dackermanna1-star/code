// Pipes under pressure. A bullet opens them, a handwheel opens a whole line, and now and then one of them
// gives way by itself. Steam burns whoever stands in it and nobody sees through it.
import * as THREE from 'three';
import { clamp, rand, chance, gauss, smooth } from '../core/math.js';

const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _z = new THREE.Vector3(0, 0, 1), _m = new THREE.Matrix4();
export class Steam {
  constructor(G) { this.g = G; G.steam = this; G.systems.push(this); this.jets = []; this.lines = []; this.fans = []; this.t = 0; }
  onLevel(L) {
    const G = this.g; for (const l of this.lines) G.use.remove(l.item); this.jets.length = 0; this.lines = []; this.fans = []; this.mains = L.boxes.filter((b) => b.steam); this.ownT = rand(25, 60); if (this.mains.length && !L.vents) L.vents = [];
    for (const l of L.lines || []) { const p = l.wheel && l.wheel.ref; if (!p) continue; const e = { ...l, p, cool: 0, spin: 0, ang: 0 }; e.item = G.use.add({ x: p.x, y: p.y, z: p.z, r: 1.5, label: 'OPEN STEAM VALVE', hold: 0.7, when: () => e.cool <= 0, begin: () => { G.audio.at('creak', p, { g: 0.8, r: 1.2 }); e.spin = 0.8; }, on: () => this.open(e) }); this.lines.push(e); }
    for (const e of L.props) if (e.type === 'fanrotor' && e.ref) this.fans.push({ p: e.ref, a: rand(0, 6), v: e.speed || 2.6, lamp: e.light }); this.level = L;
  }
  // everything on this line blows off for a while
  open(l) { const G = this.g; l.cool = 26; l.spin = 1.4; G.audio.at('steam', l.p, { g: 1.1, d0: 3, max: 60 }); G.actors.noise(l.p.x, l.p.z, 18, 'bang'); l.jets.forEach((j, k) => G.later(0.35 + k * 0.10, () => this.jet(j.x, j.y, j.z, ...j.ax, rand(6.5, 7.5), 1.15, l))); G.emit('steam', { line: l }); }
  hit(x, y, z, nx, ny, nz, dmg) { this.g.audio.at('x_metal', { x, y, z }, { g: 0.35, r: rand(1.1, 1.4), lim: 0.05 }); if (chance(clamp(dmg / 85, 0.08, 0.8))) this.jet(x, y, z, nx, ny * 0.7 - 0.15, nz, rand(5, 9), rand(0.7, 0.95), null, true); }
  jet(x, y, z, ax, ay, az, t, k, line = null, shot = false) {
    const G = this.g, A = G.audio, l = Math.hypot(ax, ay, az) || 1; if (this.jets.length > 9) { const o = this.jets.findIndex((j) => !j.line); if (o >= 0) this.end(o); } for (const j of this.jets) if (Math.hypot(j.v.x - x, j.v.y - y, j.v.z - z) < 0.5) { j.t = Math.max(j.t, t); return j; }
    const v = { kind: 'steam', x, y, z, ax: [ax / l, ay / l, az / l], rate: 46 * k, k, amp: 1 }, s = A.loop('a_steamloop', { x, y, z, g: 0.8 * k, r: rand(1.0, 1.25), d0: 1.8, max: 34 }), j = { v, t, d: t, k, s, tick: 0, line, own: shot || line ? G.player : null }; this.level.vents.push(v); this.jets.push(j); A.at(shot ? 'hiss' : 'steam', { x, y, z }, { g: 0.9 * k, d0: 2.4, max: 46, lim: 0.08 }); if (shot) G.fx.sparks(x, y, z, ax, ay, az, 6, 3); return j;
  }
  end(i) { const j = this.jets[i], V = this.level.vents, n = V.indexOf(j.v); if (n >= 0) V.splice(n, 1); this.g.audio.stop(j.s, 0.5); this.jets.splice(i, 1); }
  // how deep a point is inside a jet, 0..1
  inside(j, x, y, z) { const v = j.v, a = v.ax, dx = x - v.x, dy = y - v.y, dz = z - v.z, u = dx * a[0] + dy * a[1] + dz * a[2], len = 2.5 * j.k; if (u < 0.02 || u > len) return 0; const r = Math.hypot(dx - a[0] * u, dy - a[1] * u, dz - a[2] * u), w = 0.30 + u * 0.30; return r > w ? 0 : (1 - (0.6 * u) / len) * (1 - (0.5 * r) / w) * clamp(j.t * 1.6); }
  // does steam hide b from a
  fogged(ax, ay, az, bx, by, bz) { for (const j of this.jets) { if (j.t < 0.7 || j.d - j.t < 0.5) continue; const v = j.v, q = 1.0 * j.k, cx = v.x + v.ax[0] * q - ax, cy = v.y + v.ax[1] * q - ay, cz = v.z + v.ax[2] * q - az, dx = bx - ax, dy = by - ay, dz = bz - az, t = clamp((cx * dx + cy * dy + cz * dz) / (dx * dx + dy * dy + dz * dz + 1e-6)); if (Math.hypot(cx - dx * t, (cy - dy * t) * 0.8, cz - dz * t) < 0.62 * j.k) return true; } return false; }
  burn(j) {
    const G = this.g, P = G.player, v = j.v, a = v.ax; if (P.alive) { let q = 0; for (const h of [0.4, 1.0, 1.55]) q = Math.max(q, this.inside(j, P.x, P.y + h * (1 - 0.35 * P.crouch), P.z)); if (q > 0.06) { G.hurtPlayer(9 * q * G.actors.dmg + 1.5, { x: v.x, y: v.y, z: v.z, ox: v.x, oz: v.z, dx: a[0], dy: a[1], dz: a[2], melee: true, owner: null }); G.audio.at('hiss', { x: P.x, y: P.y + 1, z: P.z }, { g: 0.25, r: 1.6, lim: 0.3 }); } }
    for (const b of [...G.actors.list]) { if (!b.alive || Math.abs(b.x - v.x) > 3.2 || Math.abs(b.z - v.z) > 3.2) continue; let q = 0; for (const h of b.down > 0 || b.quad ? [0.35] : [0.5, 1.1, 1.6]) q = Math.max(q, this.inside(j, b.x, b.y + h, b.z)); if (q < 0.06) continue; b.struck({ x: b.x - a[0] * 0.1, y: b.y + (b.down > 0 ? 0.3 : 1.2), z: b.z - a[2] * 0.1, dx: a[0], dy: a[1] * 0.3, dz: a[2], blade: true, blunt: true, steam: true, owner: j.own, gone: 1 }, { zone: 'chest', part: 1, bone: 5, t: 0 }, (j.line ? 30 : 17) * q + 5);
      if (b.alive && b.goTo && b.down <= 0 && (b.fleeT || 0) < G.time && (b.T.tough || 1) < 3) { b.fleeT = G.time + 1.3; const s = (b.x - v.x) * -a[2] + (b.z - v.z) * a[0] >= 0 ? 1 : -1; if (b.goTo(b.x + (-a[2] * s + a[0] * 0.5) * 2.6, b.z + (a[0] * s + a[2] * 0.5) * 2.6) && b.plan !== undefined) b.plan = { kind: 'strafe', until: G.time + 1.1 }; G.actors.bark(b, 'hurt', 0.8); } }
  }
  turn(p, a) { if (!p.alive || !p.fixed) return; if (!p.q0) p.q0 = [p.qx, p.qy, p.qz, p.qw]; _q.set(...p.q0).multiply(_r.setFromAxisAngle(_z, a)); p.qx = _q.x; p.qy = _q.y; p.qz = _q.z; p.qw = _q.w; const b = this.g.world.props.batch(p.type); b.set(p.idx, _m.compose(_p.set(p.x, p.y, p.z), _q, _s)); }
  step(dt) {
    const G = this.g; for (let i = this.jets.length - 1; i >= 0; i--) { const j = this.jets[i]; j.t -= dt; j.v.amp = clamp(j.t * 0.9, 0.12, 1) * (0.86 + 0.14 * Math.sin(G.time * 23 + i)); if (j.t <= 0) { this.end(i); continue; } j.tick -= dt; if (j.tick <= 0 && j.d - j.t > 0.15) { j.tick = 0.34; this.burn(j); } }
    for (const l of this.lines) { l.cool = Math.max(0, l.cool - dt); if (l.spin > 0) { l.spin -= dt; l.ang -= dt * 4.6 * smooth(0, 0.3, l.spin); } }
    for (const f of this.fans) { f.a += f.v * dt; if (f.lamp !== undefined) { const e = G.world.lights.list[f.lamp]; if (e && e.state !== 'dead') e.shade0 = 0.62 + 0.38 * Math.sin(f.a * 5); } }
    // the building does it by itself: first a groan, then a bang
    if (this.mains && this.mains.length && G.run && G.run.state === 'wave' && (this.ownT -= dt) <= 0) { this.ownT = rand(26, 60); const P = G.player, C = []; for (let k = 0; k < 40; k++) { const b = this.mains[(Math.random() * this.mains.length) | 0].b, x = rand(b[0], b[3]), z = rand(b[2], b[5]), d = Math.hypot(x - P.x, z - P.z); if (d > 4.5 && d < 13 && b[1] < 2.6) C.push([d, b, x, z]); } if (C.length) { const [, b, x, z] = C.sort((p, q) => p[0] - q[0])[0], y = (b[1] + b[4]) / 2, w = b[3] - b[0] > b[5] - b[2]; G.audio.at('creak', { x, y, z }, { g: 1, r: 0.6, d0: 3, max: 40 }); const s = chance(0.5) ? 1 : -1, r = w ? (b[5] - b[2]) / 2 : (b[3] - b[0]) / 2; G.later(1.1, () => { this.jet(x + (w ? 0 : s * r), y, z + (w ? s * r : 0), w ? gauss() * 0.3 : s, -0.55, w ? s : gauss() * 0.3, rand(4, 7), 1); G.audio.at('x_metal', { x, y, z }, { g: 0.8, r: 0.9, d0: 3, max: 50 }); G.player.shake(0.12); }); } }
  }
  frame() { const S = this.g.world.sight; for (const f of this.fans) if (!S || S.sees(f.p.x, f.p.y, f.p.z, 1.2)) this.turn(f.p, f.a); for (const l of this.lines) if (l.spin > 0) this.turn(l.p, l.ang); }
}
const _r = new THREE.Quaternion();
