// Skinned character meshes: loading, material instances, bone texture rows and level of detail.
import * as THREE from 'three';
import * as A from '../core/assets.js';
import { makeMaterial, depthMaterial } from '../render/materials.js';
import { RigDef, Rig } from '../anim/rig.js';
const W = 165;
export class BoneStore {
  constructor(n) {
    this.n = n;
    this.data = new Float32Array(W * 4 * n * 2);
    this.tex = new THREE.DataTexture(this.data, W, n * 2, THREE.RGBAFormat, THREE.FloatType);
    this.tex.needsUpdate = true;
    this.free = Array.from({ length: n }, (_, i) => n - 1 - i);
  }
  alloc() {
    return this.free.length ? this.free.pop() : -1;
  }
  release(i) {
    this.free.push(i);
  }
  push(i) {
    const a = i * 2 * W * 4;
    this.data.copyWithin(a + W * 4, a, a + W * 4);
  }
  both(i) {
    this.push(i);
  }
  dirty() {
    this.tex.needsUpdate = true;
  }
}
export class CharLib {
  constructor() {
    this.models = {};
    this.live = new BoneStore(40);
    this.still = new BoneStore(110);
  }
  async load(ids) {
    await Promise.all(
      ids.map(async id => {
        const [j, b] = await Promise.all([A.json(`chars/${id}.json`), A.get(`chars/${id}.bin`)]);
        const nv = j.nv;
        let o = 0;
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b, 0, nv * 3), 3));
        o = nv * 12;
        g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(b, o, nv * 4), 4), 3, 0, true));
        o += nv * 4;
        g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(b, o, nv * 2), 2, true));
        o += nv * 4;
        g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(b, o, nv * 4), 4));
        o += nv * 4;
        g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(b, o, nv * 4), 4, true));
        o += nv * 4;
        const ix = new Uint16Array(b, o, j.ni);
        const mk = arr => {
          const q = new THREE.BufferGeometry();
          for (const k in g.attributes) q.setAttribute(k, g.attributes[k]);
          q.setIndex(new THREE.BufferAttribute(arr, 1));
          q.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3);
          return q;
        };
        const m = (this.models[id] = {
          id,
          j,
          def: new RigDef(j),
          geo: mk(ix.slice(0, j.opaque)),
          lod: j.lod ? mk(new Uint16Array(b, j.lod[0], j.lod[1])) : null,
          hair: j.hair ? mk(ix.slice(j.opaque)) : null,
          pos: new Float32Array(b, 0, nv * 3),
          si: new Uint8Array(b, nv * 20, nv * 4),
          sw: new Uint8Array(b, nv * 24, nv * 4),
          ix,
        });
        [m.c, m.n, m.h] = await Promise.all([
          A.tex(`chars/${id}_c`, { clamp: 1 }),
          A.tex(`chars/${id}_n`, { clamp: 1 }),
          j.hair ? A.tex(`chars/${id}_h`, { clamp: 1 }) : null,
        ]);
      }),
    );
  }
}
export class CharMesh {
  constructor(lib, id, scene, shadow, o = {}) {
    const m = (this.m = lib.models[id]);
    this.lib = lib;
    this.store = lib.live;
    this.row = this.store.alloc();
    this.rig = new Rig(m.def);
    this.mat = makeMaterial({ kind: 'SKIN', tex: m.c, nrm: m.n, ns: 1 });
    this.mat.uniforms.uTint.value.set(...(o.tint || [1, 1, 1]));
    const u = this.mat.uniforms;
    u.tBones = { value: this.store.tex };
    u.uRow.value = this.row * 2;
    this.mesh = new THREE.Mesh(m.geo, this.mat);
    this.sh = new THREE.Mesh(m.lod || m.geo, depthMaterial(this.mat));
    this.parts = [this.mesh, this.sh];
    scene.add(this.mesh);
    shadow.add(this.sh);
    if (m.hair) {
      this.hmat = makeMaterial({ kind: 'SKIN', tex: m.h, cut: 1, rough: 0.55 });
      for (const k of ['uRow', 'uRoom', 'uTint', 'uWd', 'uWn', 'uBloody', 'uWet']) this.hmat.uniforms[k] = u[k];
      this.hmat.uniforms.tBones = u.tBones;
      this.hair = new THREE.Mesh(m.hair, this.hmat);
      this.hsh = new THREE.Mesh(m.hair, depthMaterial(this.hmat));
      scene.add(this.hair);
      shadow.add(this.hsh);
      this.parts.push(this.hair, this.hsh);
    }
    for (const p of this.parts) {
      p.frustumCulled = false;
      p.matrixAutoUpdate = false;
    }
    this.scene = scene;
    this.shadow = shadow;
    this.first = true;
    this.wi = 0;
  }
  set visible(v) {
    for (const p of this.parts) p.visible = v;
  }
  get visible() {
    return this.mesh.visible;
  }
  setLod(far) {
    if (this.far === far) return;
    this.far = far;
    this.mesh.geometry = far && this.m.lod ? this.m.lod : this.m.geo;
  }
  room(i) {
    this.mat.uniforms.uRoom.value = i;
  }
  commit() {
    this.store.push(this.row);
    this.rig.matrices(this.store.data, this.row * 2, W);
    if (this.first) {
      this.store.push(this.row);
      this.first = false;
    }
  }
  // wound in bind space at the triangle hit; r<0 = bruise/blood only
  wound(x, y, z, r) {
    const u = this.mat.uniforms,
      a = u.uWd.value;
    a[this.wi % 10].set(x, y, z, r);
    this.wi++;
    u.uWn.value = Math.min(10, this.wi);
  }
  // freeze into the static store so finished corpses cost no per-frame uploads
  freeze() {
    const s = this.lib.still,
      r = s.alloc();
    if (r < 0) return false;
    this.rig.matrices(s.data, r * 2, W);
    s.push(r);
    s.dirty();
    this.store.release(this.row);
    this.store = s;
    this.row = r;
    const u = this.mat.uniforms;
    u.tBones.value = s.tex;
    u.uRow.value = r * 2;
    this.frozen = true;
    return true;
  }
  thaw() {
    const s = this.lib.live,
      r = s.alloc();
    if (r < 0) return false;
    const a = this.row * 2 * W * 4;
    s.data.set(this.store.data.subarray(a, a + W * 4), r * 2 * W * 4);
    s.push(r);
    this.store.release(this.row);
    this.store = s;
    this.row = r;
    this.mat.uniforms.tBones.value = s.tex;
    this.mat.uniforms.uRow.value = r * 2;
    this.frozen = false;
    return true;
  }
  // bind-space point for a world point near bone b
  toBind(b, x, y, z, out) {
    const a = this.row * 2 * W * 4 + b * 12,
      D = this.store.data;
    const dx = x - D[a + 3],
      dy = y - D[a + 7],
      dz = z - D[a + 11];
    out[0] = D[a] * dx + D[a + 4] * dy + D[a + 8] * dz;
    out[1] = D[a + 1] * dx + D[a + 5] * dy + D[a + 9] * dz;
    out[2] = D[a + 2] * dx + D[a + 6] * dy + D[a + 10] * dz;
    return out;
  }
  dispose() {
    for (const p of this.parts) p.parent?.remove(p);
    this.store.release(this.row);
    this.mat.dispose();
    this.hmat?.dispose();
  }
}
