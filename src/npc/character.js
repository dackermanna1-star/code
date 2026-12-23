// A person in the world: loads the model, walks the nav grid, looks, talks, carries things.
import * as THREE from 'three';
import { character, assets } from '../core/assets.js';
import { propMaterial } from '../render/materials.js';
import { Animator } from './animator.js';
import { PEOPLE } from '../data/cast.js';
import { damp, angDiff, Aborted } from '../core/events.js';
const conv = new Map();
function material(m) { if (conv.has(m)) return conv.get(m); const n = m.name, x = { vertexColors: false }; let e = {}; if (n.startsWith('skin')) { x.roughness = .52; x.metalness = 0; e.fend = 'gl_FragColor.rgb += diffuseColor.rgb * vec3(.05, .012, .006) * pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 2.) * lum(gi) * 4.;'; } else if (n.startsWith('hair')) { x.alphaTest = .42; x.side = THREE.DoubleSide; x.roughness = .58; x.transparent = false; } else if (n.startsWith('eyes')) { x.roughness = .12; } else if (n.startsWith('coat')) { x.roughness = .3; x.metalness = .02; } else if (n.startsWith('mouth')) x.roughness = .5; else x.roughness = Math.max(.75, m.roughness); const r = propMaterial(m, e, x); conv.set(m, r); return r; }
export class Character {
  constructor(g, id) { this.g = g; this.id = id; this.def = PEOPLE[id]; this.group = new THREE.Group(); this.group.name = 'npc_' + id; this.pos = this.group.position; this.yaw = 0; this.path = null; this.speed = 0; this.ready = this.load(); this.tasks = []; this.alive = true; this.items = []; this.bag = null; this.shadow = g.world.blob ? null : null; }
  async load() { const gl = await character(this.def.model || this.id); this.model = gl.scene; this.model.traverse(o => { if (o.isMesh) { if (!o.userData.done) { o.material = material(o.material); o.userData.done = 1; } o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.isSkinnedMesh) o.boundingSphere ??= new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.2); o.frustumCulled = true; } }); this.model.position.set(0, 0, 0); this.model.rotation.set(0, 0, 0); this.group.clear(); this.model.removeFromParent(); this.group.rotation.set(0, 0, 0); const p = this.pos.clone(); this.pos.set(0, 0, 0); this.group.updateMatrixWorld(true); this.group.add(this.model); this.an = new Animator(this.model); Object.assign(this.an.mood, this.def.mood); this.pos.copy(p); this.an.play(this.def.idle || 'idle'); if (this.def.scale) this.group.scale.setScalar(this.def.scale); this.setLayers(); return this; }
  setLayers() { const l = this.def.noCam || this.layer === 1 ? 1 : this.layer === 2 ? 2 : 0; this.group.traverse(o => { if (o.isMesh) o.layers.set(l); }); }
  spawn(x, z, yaw = 0) { this.pos.set(x, this.g.world.heightAt(x, z), z); this.yaw = yaw; this.group.rotation.y = yaw; this.g.scene.add(this.group); this.group.visible = true; this.g.npcs.add(this); this.alive = true; return this; }
  remove() { this.alive = false; this.group.removeFromParent(); this.g.npcs.delete(this); for (const i of this.items) i.removeFromParent(); this.items = []; this.path = null; this.resolve?.(); this.resolve = null; }
  hand(s = 'r') { return this.an.b['hand_' + s]; }
  /** parent an object to a hand; offsets are metres in world scale */
  hold(o, s = 'r', off = [0, -.09, .05]) { const h = this.hand(s); h.updateWorldMatrix(true, false); const sc = h.getWorldScale(new THREE.Vector3()); this.carry ??= {}; if (this.carry[s]) this.carry[s].o.removeFromParent(); this.g.scene.add(o); this.carry[s] = { o, off: new THREE.Vector3(...off) }; o.traverse(m => m.layers.set(this.def.noCam ? 1 : 0)); return o; }
  drop(s = 'r') { const c = this.carry?.[s]; if (!c) return null; delete this.carry[s]; return c.o; }
  faceTo(x, z) { this.wantYaw = Math.atan2(x - this.pos.x, z - this.pos.z); }
  walk(points, { speed = 1, clip } = {}) { this.path = points.slice(); this.walkSpeed = speed; this.walkClip = clip || this.def.walk || 'walk'; this.resolve?.(); return new Promise(r => { this.resolve = r; }); }
  async go(x, z, o) { if (!this.alive) throw new Aborted(); const p = this.g.nav.find(this.pos.x, this.pos.z, x, z); await this.walk(p, o); if (!this.alive) throw new Aborted(); if (o?.yaw !== undefined) { this.wantYaw = o.yaw; } }
  headPos(o = new THREE.Vector3()) { return this.an ? this.an.b.head.getWorldPosition(o) : o.copy(this.pos).setY(this.pos.y + 1.6); }
  update(dt, t) {
    if (!this.an) return; const a = this.an; let sp = 0;
    if (this.path?.length) { const [x, z] = this.path[0], dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz); if (d < (this.path.length > 1 ? .28 : .07)) { this.path.shift(); if (!this.path.length) { this.path = null; const r = this.resolve; this.resolve = null; r?.(); } } else { this.wantYaw = Math.atan2(dx, dz); const turn = Math.abs(angDiff(this.yaw, this.wantYaw)); const c = a.clip(this.walkClip); let base = c.speed * a.hip * this.walkSpeed * (this.def.scale || 1); base = Math.max(base, .55); sp = turn > 1 ? base * .25 : base * (1 - turn * .5); if (this.path.length === 1 && d < .5) sp *= Math.max(.45, d / .5); if (this.blocked(dx / d, dz / d)) sp = 0; this.speed = damp(this.speed, sp, 6, dt); const m = Math.min(d, this.speed * dt); this.pos.x += dx / d * m; this.pos.z += dz / d * m; } } else this.speed = damp(this.speed, 0, 10, dt);
    if (this.wantYaw !== undefined) { const d = angDiff(this.yaw, this.wantYaw); this.yaw += d * (1 - Math.exp(-(this.path ? 7 : 4.5) * dt)); this.group.rotation.y = this.yaw; }
    const h = this.g.world.heightAt(this.pos.x, this.pos.z); this.pos.y = damp(this.pos.y, h + (this.lift || 0), 14, dt); const moving = this.speed > .12 && this.path;
    if (moving) { a.play(this.walkClip, .3); a.rate = this.speed / (a.clip(this.walkClip).speed * a.hip * (this.def.scale || 1)); this.stepAcc = (this.stepAcc || 0) + this.speed * dt; if (this.stepAcc > .7) { this.stepAcc = 0; if (!this.silent) this.g.audio?.npcStep(this); } } else { a.rate = 1; a.play(this.talking ? (this.talkClip || this.def.talk || 'talk_a') : (this.idleClip || this.def.idle || 'idle'), .45); }
    a.update(dt, t); this.group.updateMatrixWorld(true); if (this.carry) for (const s in this.carry) { const c = this.carry[s], hb = this.hand(s); hb.getWorldPosition(c.o.position); c.o.position.add(c.off.clone().applyAxisAngle(UP, this.yaw)); c.o.rotation.set(0, this.yaw, 0); }
  }
  blocked(dx, dz) { const p = this.g.player.pos; if (this.ghost) return false; const ax = p.x - this.pos.x, az = p.z - this.pos.z, d = Math.hypot(ax, az); if (d < .62 && (ax * dx + az * dz) / d > .4) { this.bump = (this.bump || 0) + 1; return this.bump < 240; } this.bump = 0; return false; }
}
const UP = new THREE.Vector3(0, 1, 0);
