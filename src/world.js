// A World = one continuous physical space: rooms (visibility cells), meshes, moving nodes, light state, probes, sun shadow, portals to other worlds.
import * as THREE from 'three';
import { fromTable, shade, white, blackCube } from './materials.js';
const U = v => ({ value: v }), V = THREE.Vector3, _v = new V(), _w = new V(), _v4 = new THREE.Vector4(), _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _s = new THREE.Sphere();
const dummyShadow = new THREE.DepthTexture(1, 1); dummyShadow.compareFunction = THREE.LessEqualCompare; dummyShadow.minFilter = dummyShadow.magFilter = THREE.LinearFilter;
export const img = (() => { const c = new Map(); return (url, cs = THREE.NoColorSpace, o = {}) => { let u = c.get(url); if (u) return u; u = U(white); c.set(url, u); u.ready = fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.blob(); }).then(b => createImageBitmap(b, { imageOrientation: o.flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(i => { const t = new THREE.Texture(i); t.colorSpace = cs; t.flipY = false; t.generateMipmaps = !!o.mips; t.minFilter = o.mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; if (o.wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (o.wrapS) t.wrapS = THREE.RepeatWrapping; t.anisotropy = o.mips ? 8 : 1; t.needsUpdate = true; u.value = t; }).catch(e => console.warn('image', e.message)); return u; }; })();

export class Room {
  constructor(world, name, box) {
    this.w = world; this.name = name; this.box = box && new THREE.Box3(new V(...box.slice(0, 3)), new V(...box.slice(3))); this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.group.name = name; this.items = []; this.opens = []; this.vis = null; this.lampOn = 1; this.lampV = 1; this.lampK = 1;
    this.uni = { uSkyC: U(new THREE.Color(1, 1, 1)), uSunC: U(new THREE.Color(1, 1, 1)), uLampC: U(new THREE.Color(1, 1, 1)), uEmK: U(1), tEnv: U(blackCube), uBoxA: U(new V(-1e4, -1e4, -1e4)), uBoxB: U(new V(1e4, 1e4, 1e4)), uBoxC: U(new V()), uMaxLod: U(7), uProbeI: U(1) };
    if (this.box) { this.uni.uBoxA.value.copy(this.box.min).addScalar(-.02); this.uni.uBoxB.value.copy(this.box.max).addScalar(.02); this.box.getCenter(this.uni.uBoxC.value); this.uni.uBoxC.value.y = this.box.min.y + 1.5; }
  }
}
export class World {
  constructor(sim, name, o = {}) {
    Object.assign(this, { sim, name, media: 'none', sunOn: false, spill: false, gravity: -9.81, expo: 1, key: .16, base: 1, lampC: new THREE.Color(1, 1, 1), nearCull: 1 }, o); this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.rooms = {}; this.nodes = {}; this.nodeList = []; this.portals = []; this.cols = []; this.tris = []; this.marks = {}; this.updaters = []; this.livePortals = []; this.shadowDirty = 2;
    this.env = { uSunDir: U(new V(-.5, .6, .62).normalize()), uSunI: U(new THREE.Color(0, 0, 0)), tSh: U(dummyShadow), uShM: U(new THREE.Matrix4()), uShT: U(1 / 2048), uFogCol: U(new THREE.Color(.5, .6, .7)), uFogSun: U(new THREE.Color(1, .8, .6)), uFog: U(new THREE.Vector4(0, 0, 0, 0)),
      uPp: U([0, 1, 2].map(() => new THREE.Vector4())), uPn: U([0, 1, 2].map(() => new THREE.Vector4())), uPc: U([0, 1, 2].map(() => new THREE.Color(0, 0, 0))), uOp: U([0, 1].map(() => new THREE.Vector4())), uOc: U([0, 1].map(() => new THREE.Color(0, 0, 0))) };
    this.mats = new Map(); this.light = { sky: new THREE.Color(1, 1, 1), sun: new THREE.Color(1, 1, 1), sunI: new THREE.Color(0, 0, 0), lamp: 1 };
  }
  room(name, box) { if (this.rooms[name]) return this.rooms[name]; const r = this.rooms[name] = new Room(this, name, box); this.scene.add(r.group); return r; }
  async load(name = this.name, onp) {
    const b = this.sim.base + 'assets/'; const [J, B] = await Promise.all([fetch(b + name + '.json').then(r => r.json()), fetch(b + name + '.bin').then(r => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); })]); onp?.();
    this.J = J; for (const k in J.rooms) { const r = this.room(k, J.rooms[k].box); const lm = J.rooms[k].lm; if (lm) { r.lm = {}; const s = new V(); ['sky', 'sun', 'lamp'].forEach((l, i) => { const u = lm[l] ? img(b + lm[l][0]) : U(white); s.setComponent(i, lm[l] ? lm[l][1] : 0); r.lm[['lSky', 'lSun', 'lLamp'][i]] = u; }); r.lm.uLS = U(s); } }
    Object.assign(this.marks, J.marks);
    for (const n of J.nodes) { const g = new THREE.Group(), r = this.room(n.room), R = n.rot; g.position.fromArray(n.pos); g.quaternion.setFromRotationMatrix(_m.set(R[0], R[3], R[6], 0, R[1], R[4], R[7], 0, R[2], R[5], R[8], 0, 0, 0, 0, 1)); g.name = n.name; g.matrixAutoUpdate = false; r.group.add(g); const nd = { name: n.name, ia: n.ia || {}, g, room: r, pos0: g.position.clone(), q0: g.quaternion.clone(), box: new THREE.Box3(), chunks: [], open: 0, val: 0, cols: [], w: this }; this.nodes[n.name] = nd; this.nodeList.push(nd); this.sync(nd); }
    for (const c of J.chunks) this._chunk(c, B, J);
    for (const c of J.cols) { if (c.n >= 0) this.nodeList[c.n].cols.push(c); else this.cols.push(c); } for (const t of J.tri) this.tris.push({ r: t.r, p: new Float32Array(B.slice(t.p, t.p + t.v * 12)), i: new Uint32Array(B.slice(t.ix, t.ix + t.i * 4)) });
    for (const o of J.opens) { const q = o.q.map(p => new V(...p)); const e = { q, d: o.d ? this.nodes[o.d] || null : null }; this.rooms[o.a]?.opens.push({ ...e, to: this.rooms[o.b] }); this.rooms[o.b]?.opens.push({ ...e, to: this.rooms[o.a] }); }
    for (const r of Object.values(this.rooms)) r.opens = r.opens.filter(o => o.to); this.scene.updateMatrixWorld(true); return this;
  }
  matFor(name, d, room, lm, shell, node) {
    const lampNode = node?.ia.t === 'lamp' && d.eg === 'lamp' ? node.ia.target : ''; const key = [name, room.name, lm, shell ? 1 : 0, lampNode].join('|'); let m = this.mats.get(key); if (m) return m;
    m = fromTable(this.sim.tex, name, d, { env: this.env, room: lm === 'a' ? { ...room.uni, ...room.lm } : room.uni, lm, shell, sun: this.sunOn && !(this.noSun?.includes(room.name)), spill: this.spill, omni: this.omniRooms?.includes(room.name), media: this.media, sway: this.sway });
    if (lampNode) m.uniforms.uEmK = (this.lampU ||= {})[lampNode] ||= U(1); if (lm === 'v') m.uniforms.uVS.value.set(...this.J.vs); this.mats.set(key, m); return m;
  }
  _chunk(c, B, J) {
    const n = c.v, q = new Uint16Array(B, c.p, n * 4), P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { P[i * 3] = q[i * 4] / 65535 * c.sc[0] + c.lo[0]; P[i * 3 + 1] = q[i * 4 + 1] / 65535 * c.sc[1] + c.lo[1]; P[i * 3 + 2] = q[i * 4 + 2] / 65535 * c.sc[2] + c.lo[2]; }
    const g = c.shell ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(); if (c.shell) g.instanceCount = 14;
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int16Array(B, c.nn, n * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(B, c.uv, n * 2), 2)); let lm = '';
    if (c.u2 !== undefined) { g.setAttribute('uv1', new THREE.BufferAttribute(new Uint16Array(B, c.u2, n * 2), 2, true)); lm = 'a'; } else if (c.lm !== undefined) { const ib = new THREE.InterleavedBuffer(new Uint8Array(B, c.lm, n * 12), 12);['aSky', 'aSun', 'aLamp'].forEach((a, i) => g.setAttribute(a, new THREE.InterleavedBufferAttribute(ib, 4, i * 4, true))); lm = 'v'; }
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(B, c.ix, c.i) : new Uint16Array(B, c.ix, c.i), 1));
    const lo = new V(...c.lo), hi = lo.clone().add(new V(...c.sc)); g.boundingBox = new THREE.Box3(lo, hi); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const room = this.rooms[c.r], node = c.n >= 0 ? this.nodeList[c.n] : null, d = J.mats[c.m]; const m = this.matFor(c.m, d, room, lm, c.shell, node); const mesh = new THREE.Mesh(g, m); mesh.name = c.m; mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.userData = { c, lm, d };
    if (node) { node.box.union(g.boundingBox); node.chunks.push(mesh); mesh.userData.node = node; }
    this.addItem(room, mesh, node?.g); const tr = m.transparent; mesh.userData.cast = !(tr || c.shell || d.glass || d.e || c.r === 'none'); return mesh;
  }
  /** register a renderable with a room so that it takes part in culling */
  addItem(room, mesh, parent, o = {}) {
    if (typeof room === 'string') room = this.rooms[room]; (parent || room.group).add(mesh); mesh.frustumCulled = false; const g = mesh.geometry; if (g && !g.boundingSphere) g.computeBoundingSphere();
    const it = { mesh, s: o.sphere || g?.boundingSphere, c: new V(), r: 0, dyn: !!parent || o.dyn, always: o.always, min: o.min ?? .0045, shell: mesh.userData.c?.shell, near: o.near, level: o.level ?? 9 }; mesh.userData.it = it; room.items.push(it); mesh.updateMatrixWorld(true); this._sphere(it); return mesh;
  }
  _sphere(it) { if (!it.s) return; it.c.copy(it.s.center).applyMatrix4(it.mesh.matrixWorld); it.r = it.s.radius * it.mesh.matrixWorld.getMaxScaleOnAxis(); }
  sync(nd) { nd.g.updateMatrix(); nd.g.updateMatrixWorld(true); for (const c of nd.chunks) this._sphere(c.userData.it); nd.dirty = true; }
  setRoom(nd, room, world = this) { // hand a loose object over to another room/world: it is then lit by that room's probe
    if (nd.room === room && nd.w === world) return; for (const c of nd.chunks) { const it = c.userData.it; const a = nd.room.items; a.splice(a.indexOf(it), 1); room.items.push(it); const ctx = { env: world.env, room: room.uni, lm: c.userData.lm === 'a' ? '' : c.userData.lm, sun: world.sunOn, spill: world.spill, media: world.media, omni: world.omniRooms?.includes(room.name) }; const m = fromTable(this.sim.tex, c.name, c.userData.d, ctx); if (ctx.lm) m.uniforms.uVS.value.set(...nd.w.J.vs); m.uniforms.uMoved.value = 1; c.material = m; }
    room.group.add(nd.g); if (nd.w !== world) { nd.w.nodeList = nd.w.nodeList.filter(x => x !== nd); world.nodeList.push(nd); nd.w = world; } nd.room = room; nd.moved = true; world.sync(nd);
  }
  markMoved(nd) { if (nd.moved) return; nd.moved = true; for (const c of nd.chunks) { const m = c.material.clone(); m.uniforms = { ...c.material.uniforms, uMoved: U(1) }; c.material = m; } }
  frame(name, o = {}) { const m = this.marks[name]; return new THREE.Matrix4().compose(new V(...m.pos), new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), ((o.rz ?? m.rz ?? 0)) * Math.PI / 180), new V(1, 1, 1)); }
  roomAt(p, pad = .12) { let best = null, bd = 1e9; for (const r of Object.values(this.rooms)) { if (!r.box) continue; const d = r.box.distanceToPoint(p); if (d < bd) { bd = d; best = r; } } return best; }
  roomVisible(n) { return !n || !!this.rooms[n]?.vis; }
  _clip(q, cam, rc) { let x0 = 1, y0 = 1, x1 = -1, y1 = -1; for (const c of q) { _v4.set(c.x, c.y, c.z, 1).applyMatrix4(_m); if (_v4.w < .08) return rc; const x = _v4.x / _v4.w, y = _v4.y / _v4.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const R = [Math.max(x0, rc[0]), Math.max(y0, rc[1]), Math.min(x1, rc[2]), Math.min(y1, rc[3])]; return R[2] - R[0] > .002 && R[3] - R[1] > .002 ? R : null; }
  _flood(room, cam, rc, depth, from) {
    const v = room.vis; if (v) { if (rc[0] >= v[0] && rc[1] >= v[1] && rc[2] <= v[2] && rc[3] <= v[3]) return; room.vis = [Math.min(v[0], rc[0]), Math.min(v[1], rc[1]), Math.max(v[2], rc[2]), Math.max(v[3], rc[3])]; } else room.vis = rc;
    if (depth > 7) return; for (const o of room.opens) { if (o.to === from) continue; if (o.d && !o.d.open && !o.d.cur) continue; const R = o.q.length ? this._clip(o.q, cam, rc) : rc; if (R) this._flood(o.to, cam, R, depth + 1, room); }
  }
  prepareView(cam, room, rc, level) {
    const e = _w.setFromMatrixPosition(cam.matrixWorld).clone(); _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const start = room && this.rooms[room] ? this.rooms[room] : this.roomAt(e); for (const k in this.rooms) this.rooms[k].vis = null;
    if (this.allVisible) for (const k in this.rooms) this.rooms[k].vis = rc; else if (start) { this._flood(start, cam, rc, 0, null); if (level === 0) for (const r of Object.values(this.rooms)) if (r.box && r !== start && r.box.distanceToPoint(e) < .25) this._flood(r, cam, rc, 0, null); }
    _f.setFromProjectionMatrix(_m); const px = (level ? 1.9 : 1) * (this.lodK || 1); for (const k in this.rooms) { const r = this.rooms[k]; r.group.visible = !!r.vis; if (!r.vis) continue; for (const it of r.items) { const m = it.mesh; if (it.hide || level > it.level) { m.visible = false; continue; } if (it.always) { m.visible = true; continue; } const d = Math.max(.05, it.c.distanceTo(e)); _s.center.copy(it.c); _s.radius = it.r; m.visible = (it.r / d > it.min * px) && (!it.near || d - it.r < it.near) && (!it.shell || (level === 0 && d - it.r < 5.5)) && _f.intersectsSphere(_s); } }
    this.onView?.(cam, level, e);
  }
  // ---- light state
  applyLight() {
    const L = this.light; this.env.uSunI.value.copy(L.sunI); for (const k in this.rooms) { const r = this.rooms[k], u = r.uni; u.uSkyC.value.copy(L.sky); u.uSunC.value.copy(L.sun); const l = r.lampV * L.lamp * r.lampK; u.uLampC.value.copy(this.lampC).multiplyScalar(l); u.uEmK.value = r.lampV * Math.min(L.lamp * .6 + .4, 1.4); }
  }
  // ---- sun shadow, rendered only when something that casts has moved
  shadow(size = 2048, fit) {
    const r = this.sim.engine.r; if (!this.shRT) { const t = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter; this.shRT = new THREE.WebGLRenderTarget(size, size, { depthTexture: t, depthBuffer: true, generateMipmaps: false }); this.shCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.env.tSh.value = t; this.env.uShT.value = 1 / size; }
    const c = this.shCam, dir = this.env.uSunDir.value, b = fit || this.shadowBox, ce = b.getCenter(new V()), R = b.getSize(_v).length() / 2; c.up.set(Math.abs(dir.y) > .98 ? 1 : 0, Math.abs(dir.y) > .98 ? 0 : 1, 0); c.position.copy(ce).addScaledVector(dir, R + 20); c.lookAt(ce); c.updateMatrixWorld(true); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < 8; i++) { _v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(c.matrixWorldInverse); x0 = Math.min(x0, _v.x); x1 = Math.max(x1, _v.x); y0 = Math.min(y0, _v.y); y1 = Math.max(y1, _v.y); }
    c.left = x0; c.right = x1; c.bottom = y0; c.top = y1; c.near = 1; c.far = 2 * R + 40; c.updateProjectionMatrix(); this.env.uShM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const sw = [], hid = []; for (const k in this.rooms) { const rm = this.rooms[k]; rm.group.visible = true; for (const it of rm.items) { const m = it.mesh, cast = m.userData.cast && !it.hide; m.visible = !!cast; if (cast) { sw.push(m, m.material); m.material = this._depth(m); } } } this.updaters.forEach(u => u.shadow?.(true));
    const bt = this.scene.background; this.scene.background = null; r.setRenderTarget(this.shRT); r.setClearColor(0xffffff, 1); r.clear(true, true, false); r.render(this.scene, c); r.setRenderTarget(null); this.scene.background = bt; for (let i = 0; i < sw.length; i += 2) sw[i].material = sw[i + 1]; this.updaters.forEach(u => u.shadow?.(false));
  }
  _depth(m) {
    if (m.userData.depthMat) return m.userData.depthMat; const s = m.material; const cut = s.defines?.CUT && s.uniforms.tMap; const inst = m.isInstancedMesh; const key = (cut ? s.name : '') + (inst ? 'i' : ''); this._dm ||= new Map(); let d = this._dm.get(key); if (!d) { d = new THREE.ShaderMaterial({ side: THREE.DoubleSide, colorWrite: false, uniforms: cut ? { t: s.uniforms.tMap } : {}, vertexShader: `varying vec2 v;void main(){v=uv;mat4 M=modelMatrix;\n#ifdef USE_INSTANCING\nM=M*instanceMatrix;\n#endif\ngl_Position=projectionMatrix*viewMatrix*M*vec4(position,1.);}`, fragmentShader: cut ? 'uniform sampler2D t;varying vec2 v;void main(){if(texture2D(t,v).a<.4)discard;gl_FragColor=vec4(1.);}' : 'varying vec2 v;void main(){gl_FragColor=vec4(1.);}', polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 }); this._dm.set(key, d); } return m.userData.depthMat = d;
  }
  // ---- reflection probes
  probe(def) { // {rooms, pos, box, size}
    const e = this.sim.engine, r = e.r, G = this.sim.G; const ce = new V(...def.pos); this.sim.pmrem ||= new THREE.PMREMGenerator(r); const cam = { matrixWorld: new THREE.Matrix4().setPosition(ce) }; for (const k in this.rooms) { const rm = this.rooms[k]; const near = def.see ? def.see.includes(k) : rm.group && rm.box && rm.box.distanceToPoint(ce) < 14 || !rm.box; rm.group.visible = !!near; for (const it of rm.items) it.mesh.visible = !it.hide && !it.shell && (it.always || it.r / Math.max(.05, it.c.distanceTo(ce)) > .02) && !it.noProbe; }
    G.uCap.value = 1; this.onProbe?.(true); const old = def.rt; def.rt = this.sim.pmrem.fromScene(this.scene, 0, .05, 6000, { size: def.size || 128, position: ce }); this.onProbe?.(false); G.uCap.value = 0; old?.dispose(); r.setRenderTarget(null);
    for (const k of def.rooms) { const u = this.rooms[k].uni; u.tEnv.value = def.rt.texture; u.uMaxLod.value = def.rt.texture.mipmaps.length - 1; if (def.box) { u.uBoxA.value.set(...def.box.slice(0, 3)); u.uBoxB.value.set(...def.box.slice(3)); } u.uBoxC.value.copy(ce); }
  }
  addPortal(p) { p.src.world ||= this; this.portals.push(p); return p; }
  spillFrom(eye) { // the brightest open portals light their surroundings
    const a = []; for (const p of this.portals) { if (!p.glow) continue; const o = p.open(); if (o <= .01) continue; a.push({ p, o, s: o / (1 + p.p.distanceToSquared(eye) * .05) }); } a.sort((x, y) => y.s - x.s); const E = this.env; for (let i = 0; i < 3; i++) { const x = a[i]; if (!x) { E.uPp.value[i].w = 0; continue; } const { p, o } = x; const g = typeof p.glow === 'function' ? p.glow() : p.glow; E.uPp.value[i].set(p.p.x, p.p.y, p.p.z, p.w / 2 * Math.min(1, o * 1.2)); if (p.shape !== 'disc') E.uPp.value[i].y += p.h / 2; E.uPn.value[i].set(p.n.x, p.n.y, p.n.z, p.h / 2); E.uPc.value[i].setRGB(g[0] * o, g[1] * o, g[2] * o); }
  }
  update(dt) { for (const u of this.updaters) u(dt); for (const k in this.rooms) { const r = this.rooms[k]; r.lampV += (r.lampOn - r.lampV) * Math.min(1, dt * 14); } }
}
