import * as THREE from 'three';
import { U } from './shared';

/** Low-res cube of the surroundings for car paint and glass. One face per frame keeps it cheap. */
export class Probe {
  private rt: THREE.WebGLCubeRenderTarget; private cube: THREE.CubeCamera; private face = 0; private warm = false; enabled = true; private n = 0;
  constructor(private r: THREE.WebGLRenderer, size = 128) {
    this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cube = new THREE.CubeCamera(0.4, 420, this.rt); this.cube.layers.set(1); for (const c of this.cube.children) (c as THREE.Camera).layers.set(1); this.cube.coordinateSystem = this.r.coordinateSystem; this.cube.updateCoordinateSystem(); U.uProbe.value = this.rt.texture;
  }
  /** Mark static scenery so only it appears in the probe. */
  static show(o: THREE.Object3D) { o.traverse(c => c.layers.enable(1)); }
  update(scene: THREE.Scene, x: number, y: number, z: number, all = false) {
    if (!this.enabled) { U.uProbeK.value = 0; return; } if (all) this.warm = false; const r = this.r, faces = this.warm ? 1 : 6; if (this.warm && this.n++ % 2) return;
    const auto = r.shadowMap.autoUpdate, ssr = U.uSSR.value, dn = U.uDynN.value, k = U.uProbeK.value; r.shadowMap.autoUpdate = false; U.uSSR.value = 0; U.uDynN.value = 0; U.uProbeK.value = 0; this.cube.position.set(x, y, z); this.cube.updateMatrixWorld(true);
    for (let i = 0; i < faces; i++) { r.setRenderTarget(this.rt, this.face); r.clear(); r.render(scene, this.cube.children[this.face] as THREE.Camera); this.face = (this.face + 1) % 6; }
    r.setRenderTarget(null); r.shadowMap.autoUpdate = auto; U.uSSR.value = ssr; U.uDynN.value = dn; void k; U.uProbeK.value = 1; this.warm = true;
  }
}
