// Skinning support: every skeleton keeps this frame's and last frame's bone matrices in two float
// textures that swap roles, so that motion vectors are exact and only one upload happens per frame.
import * as THREE from 'three';

const _m = new THREE.Matrix4();
export class SkinTex {
  constructor(skeleton) {
    const sk = this.sk = skeleton, n = sk.bones.length, size = Math.max(4, Math.ceil(Math.sqrt(n * 4) / 4) * 4); this.n = n;
    const mk = () => { const d = new Float32Array(size * size * 4), t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return { d, t }; };
    this.a = mk(); this.b = mk(); this.fresh = true; sk.boneMatrices = this.a.d; sk.boneTexture = this.a.t; sk.update = () => {}; this.post = new Map();
  }
  // reads bone.matrixWorld; `post` holds extra local transforms (hidden or stretched parts)
  update(cut = false) {
    if (cut) this.fresh = true; const p = this.a; this.a = this.b; this.b = p; const o = this.a.d, B = this.sk.bones, I = this.sk.boneInverses;
    for (let i = 0; i < this.n; i++) { const x = this.post.get(i); _m.multiplyMatrices(B[i].matrixWorld, x ? _x.multiplyMatrices(x, I[i]) : I[i]); o.set(_m.elements, i * 16); }
    this.a.t.needsUpdate = true; if (this.fresh) { this.b.d.set(o); this.b.t.needsUpdate = true; this.fresh = false; } this.sk.boneMatrices = o; this.sk.boneTexture = this.a.t;
  }
  get prev() { return this.b.t; }
  dispose() { this.a.t.dispose(); this.b.t.dispose(); }
}
const _x = new THREE.Matrix4();
const _bone = new THREE.Matrix4();
export { _bone };

// glTF texture coordinates run downwards, our images upwards
export function flipUv(g) { const a = g.attributes.uv; if (!a || g.userData.flipped) return; const f = new Float32Array(a.count * 2); for (let i = 0; i < a.count; i++) { f[i * 2] = a.getX(i); f[i * 2 + 1] = 1 - a.getY(i); } g.setAttribute('uv', new THREE.BufferAttribute(f, 2)); g.userData.flipped = true; }

// hooks a skinned mesh to its bone textures
export function wireSkinned(mesh, tex) { mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.userData.skin = tex; mesh.onBeforeRender = function (r, s, c, g, mat) { const u = mat.uniforms.uPrevBones; if (u) { u.value = tex.prev; mat.uniformsNeedUpdate = true; } }; }
// rigid mesh with its own previous transform (material needs the MOVING define)
export function wireMoving(mesh) { const p = mesh.userData.prev = new THREE.Matrix4(); mesh.userData.fresh = true; mesh.frustumCulled = false; mesh.onBeforeRender = function (r, s, c, g, mat) { const u = mat.uniforms.uPrevModel; if (u) { if (mesh.userData.fresh) p.copy(mesh.matrixWorld); u.value.copy(p); mat.uniformsNeedUpdate = true; } }; }
export function rollMoving(mesh) { mesh.userData.prev.copy(mesh.matrixWorld); mesh.userData.fresh = false; }
