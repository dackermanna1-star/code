/** Two-cascade sun shadows. Near map: every frame (or every other). Far map: only when the sun or the visitor moved. */
import * as THREE from 'three';
import type { Sky } from './Sky.ts';

export class SunRig {
  readonly near = new THREE.DirectionalLight(0xffffff, 1);
  readonly far = new THREE.DirectionalLight(0x000000, 1);
  nearSize = 26; farSize = 130; private farC = new THREE.Vector3(1e9, 0, 0); private farSun = new THREE.Vector3();
  private frame = 0; nearEvery = 1; lightDir = new THREE.Vector3(0, 1, 0);

  constructor(scene: THREE.Scene, res = 2048) {
    for (const [l, d] of [[this.near, 120], [this.far, 520]] as const) {
      l.castShadow = true; l.shadow.mapSize.set(res, res); l.shadow.camera.near = 1; l.shadow.camera.far = d * 2;
      l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; scene.add(l, l.target);
    }
    this.near.shadow.bias = -0.0002; this.near.shadow.normalBias = 0.018; this.near.shadow.radius = 1.6;
    this.far.shadow.bias = -0.0005; this.far.shadow.normalBias = 0.12; this.far.shadow.radius = 1.4;
  }
  configure(res: number, nearSize: number, farSize: number, every: number) {
    this.nearSize = nearSize; this.farSize = farSize; this.nearEvery = every;
    for (const l of [this.near, this.far]) if (l.shadow.mapSize.x !== res) { l.shadow.mapSize.set(res, res); l.shadow.map?.depthTexture?.dispose(); l.shadow.map?.dispose(); l.shadow.map = null; }
    this.near.shadow.normalBias = 0.9 * nearSize * 2 / res; this.far.shadow.normalBias = 1.0 * farSize * 2 / res;
    this.invalidate();
  }
  invalidate() { this.farC.set(1e9, 0, 0); this.frame = 0; }
  private place(l: THREE.DirectionalLight, c: THREE.Vector3, half: number, dist: number) {
    const cam = l.shadow.camera; const res = l.shadow.mapSize.x; const d = this.lightDir;
    if (cam.right !== half) { cam.left = cam.bottom = -half; cam.right = cam.top = half; cam.updateProjectionMatrix(); }
    // snap to texels so that edges do not crawl
    const right = new THREE.Vector3(0, 1, 0).cross(d); if (right.lengthSq() < 1e-4) right.set(1, 0, 0); right.normalize();
    const up = new THREE.Vector3().crossVectors(d, right); const t = 2 * half / res;
    const x = Math.round(c.dot(right) / t) * t, y = Math.round(c.dot(up) / t) * t, z = c.dot(d);
    l.target.position.set(0, 0, 0).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(d, z);
    l.position.copy(l.target.position).addScaledVector(d, dist); l.target.updateMatrixWorld(); l.updateMatrixWorld();
    l.shadow.needsUpdate = true;
  }
  update(sky: Sky, cam: THREE.Camera, enabled: boolean) {
    const night = sky.sunDir.y < -0.02;
    this.lightDir.copy(night ? sky.moonDir : sky.sunDir); if (this.lightDir.y < 0.035) { this.lightDir.y = 0.035; this.lightDir.normalize(); }
    if (night) this.near.color.setRGB(0.10, 0.14, 0.22).multiplyScalar(1 - sky.cover * 0.7); else this.near.color.copy(sky.sunColor);
    this.near.intensity = 1;
    if (!enabled) return;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion); fwd.y *= 0.3;
    if (this.frame++ % this.nearEvery === 0) this.place(this.near, new THREE.Vector3().copy(cam.position).addScaledVector(fwd, this.nearSize * 0.62), this.nearSize, 120);
    const p = new THREE.Vector3().copy(cam.position).addScaledVector(fwd, this.farSize * 0.35);
    if (p.distanceTo(this.farC) > this.farSize * 0.22 || this.farSun.angleTo(this.lightDir) > 0.006) {
      this.farC.copy(p); this.farSun.copy(this.lightDir); this.place(this.far, p, this.farSize, 420);
    }
  }
  dispose() { for (const l of [this.near, this.far]) { l.shadow.map?.depthTexture?.dispose(); l.shadow.map?.dispose(); l.shadow.map = null; } }
}
