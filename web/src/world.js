// Builds the scene graph from scene.json/bin: static lightmapped shells, instanced props, stocked shelves, litter, movable nodes.
import * as T from '../vendor/three.module.js';
const ENV = { shop: 'shop', inlit: 'shop', back: 'hall', backlit: 'hall', restlit: 'rest', bay: 'bay', baylit: 'bay', canopy: 'fore', station: 'fore', signs: 'fore', rear: 'rear', street: 'street', ground: 'street', litter: 'fore', cone: 'fore', s1: 'street', s2: 'street', s3: 'street', w1: 'west', w2: 'west', e1: 'east', n1: 'rear', apts: 'street', strip: 'street', pkg: 'east' };
const INSIDE = new Set(['shop', 'inlit', 'back', 'backlit', 'restlit', 'bay', 'baylit']);
export function envFor(x, y, z) {   // three coords
  if (x > -8.98 && x < 9.95 && z < -4.1 && z > -13.95 && y < 3.6) { if (x > 4.05) return 'bay'; if (z > -9.5) return 'shop'; if (x > 1.36) return 'office'; if (x > -.05) return 'hall'; if (z < -11) return 'rest'; return z < -9.5 && x < -3.4 ? 'shop' : 'hall'; }
  if (z < -14) return 'rear'; if (x < -9.5 && z < 9) return 'west'; if (x > 10 && z < 9.5) return 'east'; if (z > 11) return 'street'; return 'fore';
}
export class World {
  constructor(data, bin, mats, q) {
    this.d = data; this.mats = mats; this.q = q; this.root = new T.Group(); this.root.matrixAutoUpdate = false; const o = data.bin; this.pos = new Float32Array(bin, o[0], data.nv * 3); this.nrm = new Int8Array(bin, o[1], data.nv * 4); this.uv = new Float32Array(bin, o[2], data.nv * 2); this.uv1 = new Uint16Array(bin, o[3], data.nv * 2); this.idx = new Uint32Array(bin, o[4], data.ni); this.gh = new Int16Array(bin, o[5], data.ground.nx * data.ground.ny);
    this.zones = {}; this.nodes = {}; this.dynInst = {}; this.items = []; this.lod = []; this.drawn = 0; this.geoms = new Map();
  }
  ground(x, z) { const g = this.d.ground, u = (x - g.x0) / g.step, v = (-z - g.y0) / g.step; const i = Math.max(0, Math.min(g.nx - 2, Math.floor(u))), j = Math.max(0, Math.min(g.ny - 2, Math.floor(v))), a = Math.min(1, Math.max(0, u - i)), b = Math.min(1, Math.max(0, v - j)), h = this.gh, k = j * g.nx + i; return ((h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + g.nx] * (1 - a) + h[k + g.nx + 1] * a) * b) / 4000; }
  geom(r, uv1) {
    const key = r.i; if (this.geoms.has(key)) return this.geoms.get(key); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.pos.subarray(r.v * 3, (r.v + r.nv) * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(this.nrm.subarray(r.v * 4, (r.v + r.nv) * 4), 4, true)); g.setAttribute('uv', new T.BufferAttribute(this.uv.subarray(r.v * 2, (r.v + r.nv) * 2), 2)); if (uv1) g.setAttribute('uv1', new T.BufferAttribute(this.uv1.subarray(r.v * 2, (r.v + r.nv) * 2), 2, true));
    const src = this.idx.subarray(r.i, r.i + r.ni); g.setIndex(new T.BufferAttribute(r.nv < 65536 ? new Uint16Array(src) : src, 1)); g.boundingBox = new T.Box3(new T.Vector3(...r.lo), new T.Vector3(...r.hi)); g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere()); this.geoms.set(key, g); return g;
  }
  zone(z) { if (!this.zones[z]) { const g = this.zones[z] = new T.Group(); g.name = z; g.matrixAutoUpdate = false; g.inside = INSIDE.has(z); this.root.add(g); } return this.zones[z]; }
  add(z, mesh, order = 0) { mesh.matrixAutoUpdate = false; mesh.updateMatrix(); mesh.renderOrder = order; this.zone(z).add(mesh); return mesh; }
  build() { this.statics(); this.library(); this.instances(); this.stock(); this.dyn(); }
  statics() {
    for (const r of this.d.meshes) {
      const def = this.d.mats[r.mat]; let env = ENV[r.z] || 'street'; if (env === 'hall') { const c = [(r.lo[0] + r.hi[0]) / 2, (r.lo[2] + r.hi[2]) / 2]; if (r.mat === 'rtile' || r.mat === 'rfloor' || r.mat === 'mirror') env = 'rest'; else if (r.mat === 'intwall_b') env = 'office'; }
      const fol = def.tex === 'foliage' && !def.blend; const m = this.mats.make(def, { lm: r.lm, env, name: r.mat, sway: fol || (r.z === 'litter' && r.mat === 'products') });
      const me = new T.Mesh(this.geom(r, r.lm || fol || r.z === 'litter'), m); me.name = r.mat; const t = def.glass ? 5 : (def.paint ? 1 : (def.blend ? 3 : 0)); this.add(r.z, me, t); if (def.ground) this.groundMat = m;
      const S = { grit: 26, litter: 60, grass: 85, webs: 24, inlit: 30, wires: 400 }[r.z]; if (S && r.z !== 'wires' && r.z !== 'webs') this.chunk(r, me, S);
    }
  }
  // split a scattered layer into 12 m cells so distance culling actually removes work
  chunk(r, me, far) {
    const g = me.geometry, p = g.attributes.position.array, ix = g.index.array, cell = 12, B = new Map(); for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3, k = Math.floor(p[a] / cell) + ':' + Math.floor(p[a + 2] / cell); let b = B.get(k); if (!b) B.set(k, b = []); b.push(ix[i], ix[i + 1], ix[i + 2]); }
    if (B.size < 2) { this.lod.push({ o: me, far, c: g.boundingSphere.center.clone(), r: g.boundingSphere.radius }); return; } me.parent.remove(me); this.geoms.delete(r.i); const total = new (g.index.array.constructor)(ix.length); let off = 0; const G = new Map();
    for (const [k, b] of B) { total.set(b, off); G.set(k, [off, b.length]); off += b.length; } g.setIndex(new T.BufferAttribute(total, 1));
    for (const [k, [o, n]] of G) { const s = new T.BufferGeometry(); for (const a in g.attributes) s.setAttribute(a, g.attributes[a]); s.setIndex(g.index); s.setDrawRange(o, n); const bb = new T.Box3(), v = new T.Vector3(); for (let i = o; i < o + n; i++) { const q = total[i] * 3; bb.expandByPoint(v.set(p[q], p[q + 1], p[q + 2])); } s.boundingBox = bb; s.boundingSphere = bb.getBoundingSphere(new T.Sphere()); const m = new T.Mesh(s, me.material); m.name = me.name; this.add(r.z, m, me.renderOrder); this.lod.push({ o: m, far, c: s.boundingSphere.center.clone(), r: s.boundingSphere.radius }); }
  }
  partMat(q, prop, env, inst, plant, tint) {
    const m = q.mat, key = prop + ':' + q.pi;
    if (q.tag === 'body') return this.mats.make({ col: tint || m.col, r: .42, metal: 0 }, { env, key: 'body' + (tint || '').toString(), coat: 1.1, inst });
    if (q.tag === 'glass') return this.mats.make({ glass: true, dark: true, col: [1, 1, 1] }, { env, key: 'carglass', inst });
    if (q.tag === 'tail') return this.mats.make({ ...m, r: .5 }, { env, key: key + 'tail', inst, coat: .8 });
    if (q.tag === 'head' || q.tag === 'lightsall') return this.mats.make({ ...m, col: [Math.max(m.col[0], .5), Math.max(m.col[1], .5), Math.max(m.col[2], .5)], r: .35 }, { env, key: key + 'head', inst, coat: 1 });
    return this.mats.make({ ...m, r: (m.r || 1), nrm: 1 }, { env, key: m.tex ? m.tex + (m.alpha ? 'a' : '') : key, inst, plant: plant || undefined });
  }
  instances() {
    const groups = new Map(), cell = 26, M = new T.Matrix4(), P = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3();
    for (const i of this.d.inst) {
      const p = this.d.props[i.n]; if (i.dyn) { this.dynInst[i.dyn] = i; continue; } const env = envFor(...i.p), k = [i.n, i.z, env, p.plant ? 0 : Math.floor(i.p[0] / cell), p.plant ? 0 : Math.floor(i.p[2] / cell), (i.tint || '').toString()].join('|'); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i);
    }
    for (const [k, L] of groups) {
      const [n, z, env] = k.split('|'), p = this.d.props[n], inst = L.length > 1, rad = Math.hypot(p.hi[0] - p.lo[0], p.hi[1] - p.lo[1], p.hi[2] - p.lo[2]) / 2; const far = L[0].far || (p.veh || p.plant && rad > 1 ? 400 : (rad < .1 ? 14 : (rad < .25 ? 30 : (rad < .6 ? 60 : 110))));
      p.parts.forEach((q, qi) => { q.pi = qi; const g = this.geom(q), m = this.partMat(q, n, env, inst, p.plant, L[0].tint); let o; const local = i => { M.compose(P.set(...i.p), Q.set(...i.q), S.setScalar(i.s || 1)); if (q.piv) M.multiply(new T.Matrix4().makeTranslation(...q.piv)); return M; };
        if (inst) { o = new T.InstancedMesh(g, m, L.length); L.forEach((i, j) => o.setMatrixAt(j, local(i))); o.computeBoundingSphere(); } else { o = new T.Mesh(g, m); local(L[0]); M.decompose(o.position, o.quaternion, o.scale); }
        o.name = n; this.add(z, o, q.tag === 'glass' ? 4 : 0); const bs = inst ? o.boundingSphere : g.boundingSphere.clone().applyMatrix4(o.matrix); if (far < 400) this.lod.push({ o, far, c: bs.center.clone(), r: bs.radius }); });
    }
  }
  library() { this.lib = {}; for (const n in this.d.lib) { const e = this.d.lib[n], r = e.meshes[0]; this.lib[n] = { r, dims: e.dims, g: this.geom(r) }; } }
  // every stocked item is merged into one buffer per room; picking one up collapses its vertices
  stock() {
    const by = {}; this.d.items.forEach((it, i) => { it.id = i; it.gone = false; let z = it.z; if (z === 'litter') z = 'litter#' + Math.floor(it.p[0] / 20) + ':' + Math.floor(it.p[2] / 20); (by[z] ||= []).push(it); });
    const M = new T.Matrix4(), Nm = new T.Matrix3(), P = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3(1, 1, 1), v = new T.Vector3();
    for (const key in by) {
      const L = by[key]; let nv = 0, ni = 0; for (const it of L) { const r = this.lib[it.n].r; it.v0 = nv; it.nv = r.nv; nv += r.nv; ni += r.ni; } const pos = new Float32Array(nv * 3), nrm = new Int8Array(nv * 4), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni); let o = 0;
      for (const it of L) { const r = this.lib[it.n].r; M.compose(P.set(...it.p), Q.set(...it.q), S); Nm.setFromMatrix4(M); for (let i = 0; i < r.nv; i++) { const a = (r.v + i) * 3, b = (it.v0 + i) * 3; v.set(this.pos[a], this.pos[a + 1], this.pos[a + 2]).applyMatrix4(M); pos[b] = v.x; pos[b + 1] = v.y; pos[b + 2] = v.z; const c = (r.v + i) * 4, e = (it.v0 + i) * 4; v.set(this.nrm[c], this.nrm[c + 1], this.nrm[c + 2]).applyMatrix3(Nm); nrm[e] = v.x; nrm[e + 1] = v.y; nrm[e + 2] = v.z; uv[(it.v0 + i) * 2] = this.uv[(r.v + i) * 2]; uv[(it.v0 + i) * 2 + 1] = this.uv[(r.v + i) * 2 + 1]; } for (let i = 0; i < r.ni; i++) idx[o++] = this.idx[r.i + i] + it.v0; }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nrm, 4, true)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(new T.BufferAttribute(idx, 1)); g.computeBoundingSphere(); const z = key.split('#')[0]; const me = new T.Mesh(g, this.mats.make(this.d.mats.products, { env: ENV[z] || 'fore', name: 'products' })); me.name = 'stock'; this.add(z, me); if (z === 'litter') this.lod.push({ o: me, far: 45, c: g.boundingSphere.center.clone(), r: g.boundingSphere.radius }); for (const it of L) { it.mesh = me; this.items.push(it); }
    }
  }
  removeItem(it) { it.gone = true; const a = it.mesh.geometry.attributes.position, s = it.v0 * 3; for (let i = 0; i < it.nv * 3; i++) a.array[s + i] = -50; a.addUpdateRange(s, it.nv * 3); a.needsUpdate = true; }
  itemMesh(n, env) { const e = this.lib[n]; const m = new T.Mesh(e.g, this.mats.make(this.d.mats.products, { env, name: 'products' })); m.castShadow = true; return m; }
  propMesh(n, env, tint) { const p = this.d.props[n], g = new T.Group(); p.parts.forEach((q, i) => { q.pi = i; const m = new T.Mesh(this.geom(q), this.partMat(q, n, env, false, p.plant, tint)); if (q.piv) m.position.set(...q.piv); m.name = q.tag || 'part'; if (q.tag === 'glass') m.renderOrder = 4; g.add(m); }); return g; }
  dyn() {
    for (const n in this.d.dyn) { const e = this.d.dyn[n], g = new T.Group(); g.name = n; g.position.set(...e.p); for (const r of e.meshes) { const def = this.d.mats[r.mat], m = new T.Mesh(this.geom(r), this.mats.make(def, { env: envFor(e.p[0], e.p[1], e.p[2]), name: r.mat })); m.name = r.mat; if (def.glass) m.renderOrder = 5; g.add(m); } this.zone(n === 'door_rear' ? 'station' : e.z).add(g); this.nodes[n] = { o: g, e, name: n }; }
  }
  setEnvOf(obj, env) { obj.traverse(o => { if (o.isMesh && o.material.uniforms?.uEnv) { const w = this.mats.env(env); if (o.material.uniforms.uEnv.value !== w.tex) { const id = o.material.uuid + env; let m = this._em?.get(id); if (!m) { const u0 = o.material.uniforms; o.material.uniforms = {}; m = o.material.clone(); o.material.uniforms = u0; m.uniforms = { ...u0, uEnv: { value: null }, uEnP: { value: null }, uEnL: { value: null }, uEnH: { value: null } }; this.mats.setEnv(m, env); (this._em ||= new Map()).set(id, m); } o.material = m; } } }); }
  cull(cam, inside, openRear, openFront) {
    const x = cam.x, y = cam.y, z = cam.z, back = inside && z < -9.3, bay = inside && x > 3.9; let k = this.q.lod; for (const l of this.lod) { const d = Math.hypot(l.c.x - x, l.c.y - y, l.c.z - z) - l.r; l.o.visible = d < l.far * k; }
    const Z = this.zones, v = (n, s) => { if (Z[n]) Z[n].visible = s; }; const front = z > -4.3 || inside && !bay, rearView = !inside && z < -13.6 && openRear;
    v('shop', (!inside && z > -4.6 && z < 60) || (inside && !bay) || rearView); v('inlit', Z.shop.visible && (inside || z > -9 && z < 6)); v('back', inside || rearView); v('backlit', inside || rearView); v('restlit', inside && !bay); v('bay', inside && (bay || z < -9.4)); v('baylit', Z.bay.visible);
    const out = !inside || front && !back || openRear; for (const n in Z) if (!Z[n].inside) Z[n].visible = out || n === 'canopy' && front; if (Z.webs) Z.webs.visible = true; if (inside && !openRear) { v('rear', false); v('n1', false); }
  }
}
