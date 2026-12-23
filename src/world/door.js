// The way down: a door that was not there before. It leaks light, and nobody has ever seen a room behind it.
import * as THREE from 'three';
import { surface } from '../render/surface.js';
import { assets } from '../core/assets.js';
import { wireMoving, rollMoving } from '../render/skin.js';
import { merge } from '../player/throwables.js';
import { clamp, damp, rand, smooth } from '../core/math.js';

const W = 0.88, H = 2.06, D = 0.13;
// picks a wall far from the arrival point before anything is lit; the lamp behind the door is part of the level
export function planExit(L) {
  const F = L.kit, R = L.R, S = L.start; let best = null, bs = -1e9; const far = Math.min(34, Math.max(L.W, L.D) * 0.55); if (F && L.rooms) for (let i = 0; i < 160; i++) { const r = R.pick(L.rooms), w = F.wall(r, 1.34, 0.2, { gap: 0, tries: 6 }); if (!w || (F.high || []).some((u) => Math.hypot(u[0] - w.x, u[1] - w.z) < u[2] + 0.75)) continue; const x = w.x + w.out[0] * 0.95, z = w.z + w.out[1] * 0.95; if (!F.okay(x, z, 0.5)) continue; const d = Math.hypot(w.x - S.x, w.z - S.z), s = -Math.abs(d - far) + R() * 3; if (s > bs) { bs = s; best = w; } }
  if (!best) return; const T2 = L.theme.wallT ? L.theme.wallT / 2 : 0.1; void T2; const x = best.x - best.out[0] * 0.1, z = best.z - best.out[1] * 0.1; F.take(best.x, best.z, 0.8); F.take(best.x + best.out[0] * 0.95, best.z + best.out[1] * 0.95, 0.6); (F.high || (F.high = [])).push([best.x, best.z, 0.8]); L.exit = { x, z, yaw: best.yaw, out: best.out, along: best.along, lamp: L.fixtures.length };
  L.fixtures.push({ type: 'cone', x: x + best.out[0] * 0.2, y: 1.35, z: z + best.out[1] * 0.2, ax: [best.out[0] * 0.93, -0.36, best.out[1] * 0.93], tan: Math.tan(1.22), r: 0.34, power: 15, range: 9.5, tint: [0.80, 0.93, 1], state: 'off', level: 0, exit: true, emergency: true });
}
let G0 = null;
function geos() {
  if (G0) return G0; const M = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(sx, sy, sz)), B = (x, y, z, w, h, d, c) => [new THREE.BoxGeometry(1, 1, 1), M(x, y, z, w, h, d), c]; const wh = [0.60, 0.58, 0.52], rd = [0.23, 0.014, 0.011], dk = [0.15, 0.009, 0.008], br = [0.55, 0.42, 0.20];
  const frame = merge([B(-W / 2 - 0.045, H / 2, D / 2, 0.09, H + 0.09, D, wh), B(W / 2 + 0.045, H / 2, D / 2, 0.09, H + 0.09, D, wh), B(0, H + 0.045, D / 2, W, 0.09, D, wh), B(-W / 2 - 0.05, H / 2 + 0.01, D + 0.008, 0.12, H + 0.13, 0.016, wh), B(W / 2 + 0.05, H / 2 + 0.01, D + 0.008, 0.12, H + 0.13, 0.016, wh), B(0, H + 0.055, D + 0.008, W + 0.22, 0.12, 0.016, wh), B(0, 0.006, D / 2, W, 0.012, D, br)]);
  // hinge at x = 0, slab to +x
  const p = []; const w = W - 0.014, h = H - 0.02, t = 0.042, st = 0.115; p.push(B(st / 2, h / 2 + 0.012, 0, st, h, t, rd), B(w - st / 2, h / 2 + 0.012, 0, st, h, t, rd)); for (const [y, q] of [[0.13, 0.24], [0.98, 0.17], [h - 0.06, 0.13]]) p.push(B(w / 2, y, 0, w - st * 2, q, t, rd)); p.push(B(w / 2, 0.57, 0, w - st * 2, 0.66, t * 0.45, dk), B(w / 2, 1.5, 0, w - st * 2, 0.9, t * 0.45, dk)); for (const s of [-1, 1]) { p.push(B(w / 2, 0.57, s * 0.013, w - st * 2 - 0.12, 0.54, 0.010, rd), B(w / 2, 1.5, s * 0.013, w - st * 2 - 0.12, 0.78, 0.010, rd)); p.push([new THREE.CylinderGeometry(0.026, 0.026, 0.006, 24), M(w - 0.06, 1.02, s * (t / 2 + 0.003), 1, 1, 1, Math.PI / 2), br], [new THREE.CylinderGeometry(0.009, 0.009, 0.04, 14), M(w - 0.06, 1.02, s * (t / 2 + 0.02), 1, 1, 1, Math.PI / 2), br], [new THREE.SphereGeometry(0.027, 22, 14), M(w - 0.06, 1.02, s * (t / 2 + 0.048), 1, 1, 0.8), br]); }
  return (G0 = { frame, slab: merge(p), back: new THREE.PlaneGeometry(W, H).translate(0, H / 2, 0.012), sign: new THREE.BoxGeometry(0.46, 0.18, 0.05) });
}
function signTex() { const c = document.createElement('canvas'); c.width = 256; c.height = 100; const x = c.getContext('2d'); x.fillStyle = '#1a0202'; x.fillRect(0, 0, 256, 100); x.fillStyle = '#ff3020'; x.font = '700 78px "Barlow Condensed", "Helvetica Neue", Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('EXIT', 128, 55); const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; return t; }
export class ExitDoor {
  constructor(G) { this.g = G; G.door = this; G.systems.push(this); this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.on = false; this.a = this.want = 0; this.meshes = null; }
  build() {
    const code = { fuv: 'vec3 an = abs(Ng); uv = (an.y > an.x && an.y > an.z ? vL.xz : an.x > an.z ? vL.zy : vL.xy) * 0.9;', fsurf: 'float bz = step(0.4, vCol.r) * step(vCol.b, 0.3); alb = vCol.rgb * mix(0.55, 1.12, dot(a.rgb, vec3(0.8))); float w1 = texture(uMasks, uv * 1.3).r, w2 = texture(uMasks, uv * 4.0 + 0.3).g; alb = mix(alb, vec3(0.24, 0.17, 0.10) * a.rgb, smoothstep(0.66, 0.78, w2) * (1.0 - bz)); alb *= 1.0 - 0.45 * smoothstep(0.45, 0.8, w1) * (1.0 - bz); rough = mix(0.42 + 0.35 * w2, 0.3, bz); metal = bz * 0.95;' };
    const mat = surface({ name: 'exit-door', tile: 1, flat: 1, defines: { MOVING: 1, VCOLOR: 1 }, code }); assets.material('wood_dark').then((q) => { mat.uniforms.uMap.value = q.a; mat.uniforms.uNra.value = q.n; }); this.mBack = surface({ name: 'exit-light', cls: 2, defines: { MOVING: 1 }, emis: 0, tint: [0.80, 0.93, 1], rough: [0, 1], code: { fsurf: 'alb = uTint; emis = uMisc.x * (0.72 + 0.28 * smoothstep(0.0, 1.2, vL.y));' } }); this.mSign = surface({ name: 'exit-sign', cls: 2, map: signTex(), defines: { MOVING: 1 }, emis: 0, rough: [0, 0.4], tint: [1, 1, 1] });
    const g = geos(), mk = (geo, m) => { const e = new THREE.Mesh(geo, m); e.matrixAutoUpdate = e.matrixWorldAutoUpdate = false; wireMoving(e); return e; }; this.frame_ = mk(g.frame, mat); this.slab = mk(g.slab, mat); this.back = mk(g.back, this.mBack); this.sign = mk(g.sign, this.mSign); this.meshes = [this.frame_, this.slab, this.back, this.sign];
  }
  onLevel(L) { this.hide(); this.e = L.exit || null; this.lamp = this.e ? this.g.world.lights.list[this.e.lamp] : null; }
  hide() { if (this.on && this.meshes) for (const m of this.meshes) this.g.R.scene.remove(m); this.on = this.open = false; this.a = this.want = 0; if (this.item) { this.g.use.remove(this.item); this.item = null; } if (this.lamp) { this.lamp.state = 'off'; this.lamp.level = 0; } }
  place() { const e = this.e, B = new THREE.Matrix4().makeRotationY(e.yaw).setPosition(e.x, 0, e.z); this.B = B; this.frame_.matrixWorld.copy(B); this.back.matrixWorld.copy(B); this.sign.matrixWorld.multiplyMatrices(B, new THREE.Matrix4().makeTranslation(0, Math.min(H + 0.32, this.g.world.level.H - 0.12), 0.06)); this.swing(); for (const m of this.meshes) m.userData.fresh = true; }
  swing() { rollMoving(this.slab); this.slab.matrixWorld.multiplyMatrices(this.B, _h.makeTranslation(-W / 2 + 0.007, 0, D - 0.025)).multiply(_r.makeRotationY(-this.a)); }
  appear() {
    if (this.on || !this.e) return false; if (!this.meshes) this.build(); const G = this.g, e = this.e, L = G.world.level; this.on = true; this.place(); for (const m of this.meshes) G.R.scene.add(m); this.item = G.use.add({ x: e.x + e.out[0] * 0.15, y: 1.15, z: e.z + e.out[1] * 0.15, r: 2, hold: 0.45, label: 'OPEN THE DOOR', on: () => this.unlatch() }); if (this.lamp) { this.lamp.state = 'on'; this.lamp.level = 0.05; } G.audio.at('far_knock', { x: e.x, y: 1.2, z: e.z }, { g: 1.6, d0: 7, max: 90, wet: 2 }); void L; return true;
  }
  unlatch() { const G = this.g, e = this.e; this.g.use.remove(this.item); this.item = null; this.open = true; this.want = 1.92; G.audio.at('lock', { x: e.x, y: 1, z: e.z }, { g: 0.8 }); G.audio.at('creak', { x: e.x, y: 1.2, z: e.z }, { g: 0.9, d0: 2.6, t: 0.1 }); G.audio.at('door_open', { x: e.x, y: 1.2, z: e.z }, { g: 0.7 }); }
  step(dt) {
    if (!this.on) return; const G = this.g, P = G.player, e = this.e; this.a = damp(this.a, this.want, this.want ? 1.7 : 4, dt); if (this.lamp) { const f = 0.93 + 0.07 * Math.sin(G.time * 31) * Math.sin(G.time * 7.3); this.lamp.level = (0.05 + 1.25 * smooth(0, 1.5, this.a)) * f; }
    if (this.open && this.a > 0.7 && P.alive) { const dx = P.x - e.x, dz = P.z - e.z, f = dx * e.out[0] + dz * e.out[1], s = dx * e.along[0] + dz * e.along[1]; if (f < 0.72 && Math.abs(s) < 0.55) { this.open = false; G.emit('exit'); } }
    if (this.a > 0.2 && Math.random() < dt * 14) G.fx.pt.add({ t: 0, x: e.x + e.along[0] * rand(-0.4, 0.4) + e.out[0] * 0.2, y: rand(0.02, 0.3), z: e.z + e.along[1] * rand(-0.4, 0.4) + e.out[1] * 0.2, vx: e.out[0] * rand(0.3, 0.8), vy: 0.02, vz: e.out[1] * rand(0.3, 0.8), life: rand(2.5, 4.5), s: 0.2, s1: 0.9, c: [0.5, 0.55, 0.6], a: 0.16, drag: 0.6, g: 0, vr: 0, fade: 1.4 });
  }
  frame() { if (!this.on) return; this.swing(); const k = clamp(0.4 + this.a); this.mBack.uniforms.uMisc.value.x = 9 * k * (this.lamp ? 0.9 + 0.1 * Math.sin(this.g.time * 23) : 1); this.mSign.uniforms.uMisc.value.x = 5; }
}
const _h = new THREE.Matrix4(), _r = new THREE.Matrix4();
