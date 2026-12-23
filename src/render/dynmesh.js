// Movable rigid props (weapons in hand, doors, pickups). Each keeps last frame's matrix so motion vectors stay correct.
import * as THREE from 'three';
import * as A from '../core/assets.js';
import { makeMaterial, depthMaterial } from './materials.js';

export class DynKit {
  constructor(view, scene, shadow) {
    this.view = view;
    this.scene = scene;
    this.shadow = shadow;
    this.all = new Set();
    this.jobs = [];
  }
  matFor(m) {
    if (m.startsWith('L:')) {
      const d = this.view.L.mats[m.slice(2)],
        at = d.t?.startsWith('@'),
        o = { kind: 'DYN', color: d.c, rough: d.r ?? 1, metal: d.m || 0, cut: d.cut, emtex: at },
        src = at ? 'atlas/' + d.t.slice(1) : d.t ? 'stex/' + d.t + '.c' : null;
      return this.make(o, src, !at && d.t ? 'stex/' + d.t + '.n' : null, d.e ? [d.e, d.ec] : null);
    }
    return this.make({ kind: 'DYN', cut: this.view.cuts.has(m) }, 'ptex/' + m + '.c', 'ptex/' + m + '.n');
  }
  make(o, c, n, em) {
    if (c) o.tex = grey;
    if (n) o.nrm = flat;
    const m = makeMaterial(o);
    if (c)
      this.jobs.push(
        A.tex(c).then(t => {
          m.uniforms.tC.value = t;
        }),
      );
    if (n)
      this.jobs.push(
        A.tex(n).then(t => {
          m.uniforms.tN.value = t;
        }),
      );
    if (em) {
      m.userData.em = em;
      this.view.emMats.push(m);
      this.view.updateEmissive();
    }
    return m;
  }
  // names: prop names merged into one rigid object
  prop(names, o = {}) {
    const parts = [];
    for (const n of [].concat(names)) for (const s of this.view.propGeo(n, o.lod || 0)) parts.push({ g: s.g, m: this.matFor(s.m), n });
    return new DynMesh(this, parts, o);
  }
  box(w, h, d, mat, o = {}) {
    const g = new THREE.BoxGeometry(w, h, d),
      uv = g.attributes.uv,
      p = g.attributes.position,
      n = g.attributes.normal,
      s = this.view.L.mats[mat]?.s || 1;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)),
        ay = Math.abs(n.getY(i));
      uv.setXY(i, (ax > 0.5 ? p.getZ(i) : p.getX(i)) / s, (ay > 0.5 ? p.getZ(i) : -p.getY(i)) / s);
    }
    if (o.at) g.translate(...o.at);
    return { g, m: this.matFor('L:' + mat) };
  }
  group(parts, o) {
    return new DynMesh(this, parts, o);
  }
  commit() {
    for (const d of this.all) d.commit();
  }
}
export class DynMesh {
  constructor(kit, parts, o = {}) {
    this.kit = kit;
    this.m = new THREE.Matrix4();
    this.prev = new THREE.Matrix4();
    this.first = true;
    this.parts = parts.map(p => {
      const mesh = new THREE.Mesh(p.g, p.m),
        sh = new THREE.Mesh(p.g, depthMaterial(p.m));
      for (const q of [mesh, sh]) {
        q.frustumCulled = false;
        q.matrixAutoUpdate = false;
      }
      if (o.tint) p.m.uniforms.uTint.value.set(...o.tint);
      kit.scene.add(mesh);
      if (!o.noShadow) kit.shadow.add(sh);
      return { mesh, sh, mat: p.m, n: p.n, local: null };
    });
    kit.all.add(this);
    this.visible = true;
  }
  part(name) {
    return this.parts.filter(p => p.n === name);
  }
  set visible(v) {
    this._v = v;
    for (const p of this.parts) p.mesh.visible = p.sh.visible = v && !p.hide;
  }
  get visible() {
    return this._v;
  }
  hidePart(name, h) {
    for (const p of this.parts)
      if (p.n === name) {
        p.hide = h;
        p.mesh.visible = p.sh.visible = this._v && !h;
      }
  }
  // position, quaternion [w,x,y,z], uniform scale
  set(x, y, z, q = ID, s = 1, room = 0) {
    this.m.compose(tv.set(x, y, z), tq.set(q[1], q[2], q[3], q[0]), ts.set(s, s, s));
    this.room = room;
  }
  commit() {
    for (const p of this.parts) {
      const w = p.local ? tm.multiplyMatrices(this.m, p.local) : this.m;
      if (this.first) p.mat.uniforms.uPM.value.copy(w);
      else p.mat.uniforms.uPM.value.copy(p.mesh.matrixWorld);
      p.mesh.matrixWorld.copy(w);
      p.sh.matrixWorld.copy(w);
      p.mat.uniforms.uRoom.value = this.room || 0;
    }
    this.first = false;
  }
  dispose() {
    for (const p of this.parts) {
      p.mesh.parent?.remove(p.mesh);
      p.sh.parent?.remove(p.sh);
      p.mat.dispose();
      p.sh.material.dispose();
    }
    this.kit.all.delete(this);
  }
}
const ID = [1, 0, 0, 0],
  tv = new THREE.Vector3(),
  ts = new THREE.Vector3(),
  tq = new THREE.Quaternion(),
  tm = new THREE.Matrix4();
const grey = new THREE.DataTexture(new Uint8Array([140, 140, 140, 170]), 1, 1);
grey.needsUpdate = true;
const flat = new THREE.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1);
flat.needsUpdate = true;
