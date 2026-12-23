// Constant pool of real-time lights so shader programs never recompile: flashlight, one pair of headlights, two free point lights, moon.
import * as THREE from 'three';
import { gfx } from '../core/settings.js';
import { damp } from '../core/events.js';
export class Lights {
  constructor(scene) {
    const s = this.flash = new THREE.SpotLight(0xffe9c8, 0, 38, .56, .6, 1.5); s.castShadow = true; s.shadow.mapSize.setScalar(gfx.shadows); s.shadow.camera.near = .12; s.shadow.camera.far = 30; s.shadow.bias = -.0012; s.shadow.normalBias = .012; scene.add(s, s.target); s.map = null; this.fPow = 0;
    const h = this.head = new THREE.SpotLight(0xffe2b4, 0, 60, .62, .75, 1.35); scene.add(h, h.target); this.points = [0, 1].map(() => { const p = new THREE.PointLight(0xffffff, 0, 9, 1.7); scene.add(p); return p; }); this.offset = new THREE.Vector3(.2, -.2, 0); this.q = new THREE.Quaternion(); this.dir = new THREE.Vector3(0, 0, -1); this.flickT = 0; this.near = 1; this.v = new THREE.Vector3();
  }
  cookie() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); const r = g.createRadialGradient(128, 128, 0, 128, 128, 126); r.addColorStop(0, '#fff'); r.addColorStop(.22, '#f4f0e6'); r.addColorStop(.36, '#bdb8ab'); r.addColorStop(.42, '#c8c3b6'); r.addColorStop(.6, '#827f76'); r.addColorStop(.9, '#3a3834'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); g.globalAlpha = .1; g.strokeStyle = '#000'; for (let i = 0; i < 7; i++) { g.lineWidth = 2 + i % 3 * 2; g.beginPath(); g.arc(128 + i, 128 - i, 14 + i * 15, 0, 7); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.flash.map = t; }
  /** the sodium lamp over the payphone, the one fixture people stand under outside the canopy */
  lamp(power, t) { const p = this.points[1]; p.position.set(18.8, 4.35, 22.5); p.color.set(0xffa95a); p.distance = 17; p.decay = 1.5; p.intensity = 34 * power * (Math.sin(t * 5.3) * Math.sin(t * 1.9) > .965 ? .4 : 1); }
  update(dt, t, cam, on, inside, npcs) {
    // out in the dark the eye is wide open: throw further, fall off less, and ease back when somebody is right in the beam
    const s = this.flash; let near = 1; if (on) for (const c of npcs) { const v = this.v.copy(c.pos).sub(cam.position).setY(0), d = v.length(); if (d < 9 && v.dot(this.dir) / d > .8) near = Math.min(near, Math.pow(d / 9, 1.25)); } this.near = damp(this.near, near, 9, dt); s.decay = inside ? 1.5 : .8; this.fPow = damp(this.fPow, on ? 1 : 0, 30, dt); s.intensity = this.fPow * this.near * (inside ? 62 : 26); this.q.slerp(cam.quaternion, 1 - Math.exp(-14 * dt)); this.dir.set(0, 0, -1).applyQuaternion(this.q); s.position.copy(this.offset).applyQuaternion(cam.quaternion).add(cam.position); s.target.position.copy(s.position).addScaledVector(this.dir, 6); s.target.position.y += .1; s.shadow.autoUpdate = this.fPow > .02; return { power: Math.min(1, this.fPow), dir: this.dir };
  }
}
