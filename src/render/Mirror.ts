/** Planar reflection shared by water and polished floors. Renders the scene from below the plane at reduced size. */
import * as THREE from 'three';

export class Mirror {
  readonly target: THREE.WebGLRenderTarget; readonly matrix = new THREE.Matrix4(); private cam = new THREE.PerspectiveCamera(); enabled = true; every = 1; private n = 0; private clip = new THREE.Plane(); /** lets a material release the texture while it is being drawn */ bind: (t: THREE.Texture | null) => void = () => {};
  constructor(public y: number, size = 512, mips = false) { this.target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, generateMipmaps: mips, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter }); }
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, main: THREE.PerspectiveCamera, hide: THREE.Object3D[], far?: number) {
    if (!this.enabled || main.position.y < this.y + 0.02 || this.n++ % this.every) return; const c = this.cam; const e = new THREE.Euler().setFromQuaternion(main.quaternion, 'YXZ');
    c.fov = main.fov; c.aspect = main.aspect; c.near = main.near; c.far = far ?? main.far; c.position.copy(main.position); c.position.y = 2 * this.y - main.position.y; c.quaternion.setFromEuler(new THREE.Euler(-e.x, e.y, -e.z, 'YXZ')); c.updateProjectionMatrix(); c.updateMatrixWorld();
    // the virtual camera sees an upright world from below; texture v is flipped when sampled
    const vp = this.clip.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, this.y + 0.005, 0)).clone().applyMatrix4(c.matrixWorldInverse); const q = new THREE.Vector4(vp.normal.x, vp.normal.y, vp.normal.z, vp.constant), P = c.projectionMatrix.elements; const Q = new THREE.Vector4((Math.sign(q.x) + P[8]) / P[0], (Math.sign(q.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); q.multiplyScalar(2 / q.dot(Q)); P[2] = q.x; P[6] = q.y; P[10] = q.z + 1; P[14] = q.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    this.matrix.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); const vis = hide.map(h => h.visible); hide.forEach(h => h.visible = false); const sm = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; this.bind(null); r.setRenderTarget(this.target); r.clear(); r.render(scene, c); this.bind(this.target.texture); r.shadowMap.autoUpdate = sm; r.setRenderTarget(null); hide.forEach((h, i) => h.visible = vis[i]);
  }
  dispose() { this.target.dispose(); }
}
