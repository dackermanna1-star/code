// Fragmentation grenades: real bodies that roll, bounce off door frames and wait for nobody.
import * as THREE from 'three';
import { surface } from '../render/surface.js';
import { assets } from '../core/assets.js';
import { wireMoving, rollMoving } from '../render/skin.js';
import { LAYER } from '../physics/jolt.js';
import { rand } from '../core/math.js';

const T = {}, _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1);
export function merge(parts) { const P = [], N = [], U = [], C = [], I = []; for (const [g, m, c] of parts) { const e = g.toNonIndexed(); e.applyMatrix4(m); const n = P.length / 3; P.push(...e.attributes.position.array); N.push(...e.attributes.normal.array); U.push(...e.attributes.uv.array); for (let i = 0; i < e.attributes.position.count; i++) { C.push(...c, 1); I.push(n + i); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); return g; }
let geo = null, mat = null;
export function fragModel() {
  if (geo) return [geo, mat]; const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)); const ol = [0.115, 0.125, 0.062], st = [0.42, 0.42, 0.40], ye = [0.55, 0.42, 0.06];
  geo = merge([[new THREE.SphereGeometry(0.032, 24, 16), M(0, 0, 0, 0, 0, 0, 1, 1.02, 1), ol], [new THREE.TorusGeometry(0.0318, 0.0011, 6, 28), M(0, 0, 0, Math.PI / 2), ol], [new THREE.CylinderGeometry(0.0125, 0.0135, 0.010, 18), M(0, 0.034, 0), st], [new THREE.CylinderGeometry(0.009, 0.011, 0.016, 14), M(0, 0.044, 0), st], [new THREE.BoxGeometry(0.0085, 0.0018, 0.024), M(0, 0.0525, 0.008), ol], [new THREE.BoxGeometry(0.0085, 0.046, 0.0016), M(0, 0.030, 0.0265, -0.28), ol], [new THREE.BoxGeometry(0.0085, 0.030, 0.0016), M(0, -0.004, 0.0345, 0.12), ol], [new THREE.TorusGeometry(0.0105, 0.0011, 6, 20), M(0.016, 0.047, -0.002, 0, 0.5), st], [new THREE.CylinderGeometry(0.0325, 0.0325, 0.0035, 26), M(0, 0.0085, 0), ye]]);
  mat = surface({ name: 'frag', tile: 1, rough: [0.5, 0.36], flat: 0, avg: [0.5, 0.5, 0.5], defines: { MOVING: 1, VCOLOR: 1 }, code: { fuv: 'uv = vL.xy * 9.0;', fsurf: 'alb = vCol.rgb * mix(0.72, 1.15, vnoise(vL.xy * 900.0 + vL.z * 700.0)); float st = step(0.3, vCol.r) * step(0.3, vCol.b); metal = st * 0.9; rough = mix(rough, 0.38, st); alb = mix(alb, vec3(0.30), smoothstep(0.62, 0.8, vnoise(vL.yz * 260.0)) * 0.35);' } }); assets.material('paint_metal').then((q) => { mat.uniforms.uMap.value = q.a; mat.uniforms.uNra.value = q.n; }); return [geo, mat];
}
export class Throwables {
  constructor(G) { this.g = G; this.list = []; G.throwables = this; G.systems.push(this); }
  onLevel() { for (const o of this.list) this.g.R.scene.remove(o.mesh); this.list.length = 0; }
  throw(x, y, z, vx, vy, vz, owner, o = {}) {
    const ph = this.g.world.phys, [g, m] = fragModel(), J = ph.J; const sh = ph.shape('frag', () => new J.SphereShape(0.034)); const body = ph.body(sh, { layer: LAYER.DEBRIS, mass: 0.42, feel: 'metal', x, y, z, q: [0, 0, 0, 1], fast: true, obj: { snd: 'frag', debris: true }, damp: 0.12, adamp: 0.9 }); if (!body) return null; ph.setVel(body, vx, vy, vz, rand(-9, 9), rand(-9, 9), rand(-9, 9)); const mesh = new THREE.Mesh(g, m); mesh.matrixAutoUpdate = false; mesh.matrixWorldAutoUpdate = false; wireMoving(mesh); this.g.R.scene.add(mesh); const f = { body, mesh, owner, t: o.fuse ?? 3.1, x, y, z, vx, vy, vz }; this.list.push(f); this.g.emit('fragthrow', { x, y, z, owner }); if (this.g.actors && owner === this.g.player) this.g.later(0.5, () => this.warn(f)); return f;
  }
  // whoever sees it land runs
  warn(f) { if (!this.list.includes(f)) return; for (const a of this.g.actors.list) if (a.team === 'enemy' && a.alive && a.down <= 0 && Math.hypot(a.x - f.x, a.z - f.z) < 4.6 && Math.random() < 0.35 + (a.skill || 0) * 0.6) { const d = Math.hypot(a.x - f.x, a.z - f.z) || 1, x = a.x + ((a.x - f.x) / d) * 4, z = a.z + ((a.z - f.z) / d) * 4; if (a.goTo(x, z)) { a.plan = { kind: 'strafe', until: this.g.time + 1.6 }; a.crouchAt = 1; this.g.actors.bark(a, 'grenade', 0.8); } } }
  step(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) { const f = this.list[i]; f.t -= dt; this.g.world.phys.read(f.body, T); f.x = T.x; f.y = T.y; f.z = T.z; f.q = [T.qx, T.qy, T.qz, T.qw]; if (f.t <= 0) { this.list.splice(i, 1); this.g.world.phys.remove(f.body); this.g.R.scene.remove(f.mesh); this.g.fx.explode(f.x, f.y + 0.05, f.z, 1, f.owner); } }
  }
  frame() { for (const f of this.list) { if (!f.q) continue; rollMoving(f.mesh); f.mesh.matrixWorld.compose(_p.set(f.x, f.y, f.z), _q.set(...f.q), _s); void _m; } }
}
