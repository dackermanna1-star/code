// One planar reflection per frame: the store floor when inside, the wet lot when outside. Blurred through its mip chain by roughness.
import * as THREE from 'three';
import { gfx } from '../core/settings.js';
import { U } from './uniforms.js';
const cam = new THREE.PerspectiveCamera(), up = new THREE.Vector3(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
export class Reflection {
  constructor(r) { this.r = r; this.rt = null; this.blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.blank.needsUpdate = true; U.uRefl.value = this.blank; }
  resize(w, h) { this.rt?.dispose(); this.rt = null; U.uRefl.value = this.blank; if (!gfx.reflections) return; this.rt = new THREE.WebGLRenderTarget(Math.max(8, w * gfx.reflections | 0), Math.max(8, h * gfx.reflections | 0), { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); }
  render(scene, camera, y, hide) {
    U.uReflOn.value = 0; if (!this.rt || camera.getWorldPosition(up).y < y + .02) return; camera.updateMatrixWorld();
    const p = up.clone(), e = camera.matrixWorld.elements, fw = new THREE.Vector3(-e[8], -e[9], -e[10]), u2 = new THREE.Vector3(e[4], e[5], e[6]); cam.up.set(u2.x, -u2.y, u2.z); cam.position.set(p.x, 2 * y - p.y, p.z); cam.lookAt(p.x + fw.x, 2 * y - p.y - fw.y, p.z + fw.z); cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix); cam.far = camera.far;
    U.uReflM.value.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse.copy(cam.matrixWorld).invert());
    plane.set(new THREE.Vector3(0, 1, 0), -y + .005).applyMatrix4(cam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const pm = cam.projectionMatrix; // oblique near plane keeps what is under the floor out
    q.x = (Math.sign(clip.x) + pm.elements[8]) / pm.elements[0]; q.y = (Math.sign(clip.y) + pm.elements[9]) / pm.elements[5]; q.z = -1; q.w = (1 + pm.elements[10]) / pm.elements[14]; clip.multiplyScalar(2 / clip.dot(q)); pm.elements[2] = clip.x; pm.elements[6] = clip.y; pm.elements[10] = clip.z + 1; pm.elements[14] = clip.w; cam.projectionMatrixInverse.copy(pm).invert();
    const vis = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; }); const sh = this.r.shadowMap.autoUpdate; this.r.shadowMap.autoUpdate = false; U.uRefl.value = this.blank; this.r.setRenderTarget(this.rt); this.r.clear(); this.r.render(scene, cam); this.r.setRenderTarget(null); this.r.shadowMap.autoUpdate = sh; hide.forEach((o, i) => { o.visible = vis[i]; }); U.uRefl.value = this.rt.texture; U.uReflOn.value = 1; U.uReflY.value = y;
  }
}
