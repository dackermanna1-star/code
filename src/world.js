import * as THREE from 'three';
import { VERT, FRAG, MIRROR, TUBE, GLOW, SHADOW } from './shaders.js';
const V3 = THREE.Vector3, I4 = () => new THREE.Matrix4();
const LAMP = { tubeA: [1, .97, .86, 105], tubeB: [.93, .97, 1, 85], tubeC: [.95, 1, .78, 80], bulb1: [1, .83, .40, 105], bulb2: [1, .93, .80, 95], bulb3: [.90, 1, .86, 100] };   // same radiance as the bake
export class World {
  constructor(renderer, data) {
    const { man, tex, geos } = data; this.r = renderer; this.man = man; this.tex = tex; this.lightAt = data.lightAt; const R = this.room = man.room, scene = this.scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = false; this.items = []; this.dyn = {}; this.doors = [];
    const M = man.mats, uM = []; M.order.forEach(n => { const m = M.T[n]; uM.push(new THREE.Vector4(...m.c, m.rough), new THREE.Vector4(m.metal, m.layer, m.scale, m.mix), new THREE.Vector4(m.wave, m.nrm, m.dirt, m.var), new THREE.Vector4(...m.wear, m.wearrough)); }); const mt = new THREE.DataTexture(new Float32Array(uM.flatMap(v => v.toArray())), 4, M.order.length, THREE.RGBAFormat, THREE.FloatType); mt.minFilter = mt.magFilter = THREE.NearestFilter; mt.needsUpdate = true;
    const u = v => ({ value: v }); const T0 = [], T1 = [], TL = []; this.lamps = {};
    man.tubes.forEach(([n, c, ax, len, g]) => { const a = new V3(...c), b = new V3(...c), k = ax === 'x' ? 'x' : 'y', L = LAMP[n]; a[k] -= len / 2; b[k] += len / 2; T0.push(new THREE.Vector4(a.x, a.y, a.z, g)); T1.push(new THREE.Vector4(b.x, b.y, b.z, .013)); TL.push(new THREE.Vector4(L[0] * L[3], L[1] * L[3], L[2] * L[3], 0)); this.lamps[n] = { a, b, c: new V3(...c), L, g, len, ax }; });
    this.G = { tSh: u(null), uShM: u(new THREE.Matrix4()), uShD: u(new V3(0, 0, 1)), uHer: u(Array.from({ length: 9 }, () => new THREE.Vector4(0, 0, 0, 0))), uFl: u(1), uTime: u(0), uExp: u(3), uRes: u(new THREE.Vector2(1, 1)), uDark: u(.001), tM: u(mt), tBC: u(tex.base_c), tBN: u(tex.base_n), tD0: u(tex.det0), tD1: u(tex.det1), uGain: u(M.gain), uRng: u(man.rng), tTC: u(tex.tex_c), tTN: u(tex.tex_n), tLab: u(tex.lab), tVol: u(tex.vol), uVLo: u(new V3(...man.vol.lo)), uVHi: u(new V3(...man.vol.hi)), uVG: u(new V3(...man.vol.g)), uT0: u(T0), uT1: u(T1), uTL: u(TL), uRoom: u(new THREE.Vector4(R.SX + .05, R.PH, 0, 0)), uEnv: u(1), tRefl: u(null), uReflOn: u(0), uReflM: u(I4()), uPL0: u(new THREE.Vector4(0, 0, 0, .01)), uPL1: u(new THREE.Vector4()), uTo0: u(new THREE.Vector4()), uTo1: u(new THREE.Vector4(1, 0, 0, .3)), uRip: u(Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0))), uPee: u(Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0))), tFilm: u(null), uFilm: u(new THREE.Vector4(1 / R.RX, 1 / R.RY, 1 / 1024, 1 / 1216)), tScr: u(null), uScr: u(0), uEmb: u(0), uSwirl: u(new THREE.Vector4()) }; this.lin = u(0);
    this.ids = { NL: man.tubes.length, TEXID: M.order.indexOf('tex'), WATERID: M.order.indexOf('water'), SLUDGEID: M.order.indexOf('sludge'), SCREENID: M.order.indexOf('screen'), SKINID: M.order.indexOf('skin'), EMBERID: M.order.indexOf('ember') }; this.mirU = { tRefl: u(null), uReflM: u(I4()), uVp: u(new THREE.Vector2(1, 1)) }; this.cache = {};
    // ---- reflection probes: position and the box their image is projected onto
    const st = i => { const [a, b] = R.stalls[i]; return { p: [3.72, (a + b) / 2, 1.25], lo: [R.SX + R.PT, a, 0], hi: [R.RX, b, 2.95] }; };
    this.probes = [{ p: [1.55, 1.7, 1.45], lo: [0, 0, 0], hi: [3.1, R.RY, 2.85] }, { p: [1.6, 4.0, 1.45], lo: [0, 0, 0], hi: [3.1, R.RY, 2.85] }, st(0), st(1), st(2), { p: [3.6, 1.0, 1.4], lo: [1.0, 0, 0], hi: [R.RX, 2.0, 2.85] }].map(o => ({ ...o, p: new V3(...o.p), lo: new V3(...o.lo), hi: new V3(...o.hi), tex: null, e: .1 }));
    for (const g of geos) this.add(g);
    this.makeExtras(); this.vis = { stats: 0 };
  }
  mat(defs, uni, opt = {}) {
    const key = Object.keys(defs).sort().join();   // programs are shared through identical source + defines
    return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, defines: { ...defs, ...this.ids }, uniforms: uni, name: key, ...opt });
  }
  probeU(z) { const p = this.probes[z]; return p.u ||= { tEnv: { value: null }, uEP: { value: p.p }, uELo: { value: p.lo }, uEHi: { value: p.hi }, uEnvE: { value: .1 } }; }
  add(g) {
    const G = this.G, T = this.tex, k = g.kind, loc = { uLo: { value: new V3(...g.lo) }, uS: { value: g.s }, uMdl: { value: I4() }, uRest: { value: I4() } }; let defs = {}, uni = { ...G, ...loc }, opt = {}, z = g.zone ?? 0;
    if (k === 'tube') { const L = this.lamps[g.name]; const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: TUBE.v, fragmentShader: TUBE.f, uniforms: { uTime: G.uTime, uFl: G.uFl, uLo: loc.uLo, uS: loc.uS, uExp: G.uExp, uLin: { value: 0 }, uI: { value: 1 }, uC: { value: new V3(...L.L).multiplyScalar(L.L[3] / 9) }, uA: { value: new THREE.Vector4(L.a.x, L.a.y, L.a.z, 0) }, uB: { value: new THREE.Vector4(L.b.x, L.b.y, L.b.z, 0) } } }); const o = new THREE.Mesh(g.geo, m); this.fin(o); L.mesh = o; L.mat = m; return; }
    if (k === 'mirror') { const a = this.man.atlas.L, t = a[0]; const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: MIRROR.v, fragmentShader: MIRROR.f, uniforms: { ...G, ...loc, ...this.mirU, tPaint: { value: T[`paint${t}`] }, tGrime: { value: T[`grime${t}`] }, tL0: { value: T[`lm${t}0`] }, tL1: { value: T[`lm${t}1`] }, uAt: { value: new THREE.Vector4(a[1], a[2], a[4], a[3]) }, uAt2: { value: new V3(0, this.room.WH, 0) } } }); const o = this.mirror = new THREE.Mesh(g.geo, m); this.fin(o); return; }
    if (k === 'page' || k === 'door') { defs = { ATLAS: 1 }; Object.assign(uni, { tPaint: { value: T[`paint${g.page}`] }, tGrime: { value: T[`grime${g.page}`] }, tL0: { value: T[`lm${g.page}0`] }, tL1: { value: T[`lm${g.page}1`] } }); if (k === 'door') defs.DOOR = 1; }
    if (k === 'floor') { defs = { ATLAS: 1, FLOOR: 1 }; Object.assign(uni, { tPaint: { value: T.floor }, tL0: { value: T.lm40 }, tL1: { value: T.lm41 } }); }
    if (k === 'prop') defs = { PROP: 1, VLIT: 1 }; if (k === 'dyn') defs = { PROP: 1, VLIT: 1, DYN: 1 }; if (k === 'kick') defs = { PROP: 1, KICK: 1 };
    if (k === 'dec') { defs = { DECAL: 1, VLIT: 1 }; uni.tPaint = { value: T.gprops }; opt = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }; }
    if (k === 'dyn' || k === 'kick') { const p = g.info.p; z = p[0] > 3.2 && p[1] > 2.05 ? 2 + (p[1] > 3.25) + (p[1] > 4.45) : p[0] > 3.1 && p[1] < 2.05 ? 5 : p[1] < 2.8 ? 0 : 1; } if (k === 'door') z = g.name.endsWith('O') ? 1 : 2 + +g.door.slice(4);
    if (g.stick) opt.side = THREE.DoubleSide;
    const full = this.mat(defs, { ...uni, ...this.probeU(z) }, opt), lite = this.mat({ ...defs, LITE: 1 }, uni, opt); const o = new THREE.Mesh(g.geo, full); o.userData = { full, lite, kind: k, zone: z, name: g.name, u: uni }; if (k === 'dec') o.renderOrder = 5;
    this.items.push(o);
    if (k === 'dyn' || k === 'kick' || k === 'door') {
      const n = k === 'door' ? g.door : g.name; let grp = this.dyn[n]; if (!grp) { grp = this.dyn[n] = { name: n, node: new THREE.Group(), meshes: [], info: null }; grp.node.matrixAutoUpdate = false; this.scene.add(grp.node); }
      if (g.info) grp.info = g.info; grp.meshes.push(o); grp.node.add(o); o.matrixAutoUpdate = false; return;
    }
    this.fin(o);
  }
  fin(o) { o.matrixAutoUpdate = false; o.updateMatrixWorld(true); this.scene.add(o); }
  settle() {   // place moving parts at the pose they were baked in
    for (const d of Object.values(this.dyn)) { const i = d.info; d.pos = new V3(...i.p); d.q = new THREE.Quaternion(); if (i.angle !== undefined) d.q.setFromAxisAngle(new V3(0, 0, 1), i.angle); if (i.yaw !== undefined) d.q.setFromAxisAngle(new V3(0, 0, 1), i.yaw); this.pose(d); for (const m of d.meshes) m.userData.u.uRest.value.copy(d.node.matrixWorld); }
  }
  pose(d) { d.node.matrix.compose(d.pos, d.q, d.scl || new V3(1, 1, 1)); d.node.updateMatrixWorld(true); for (const m of d.meshes) m.userData.u.uMdl.value.copy(d.node.matrixWorld); }
  makeExtras() {
    // soft contact shadows for loose things
    const g = new THREE.PlaneGeometry(2, 2); this.shadows = {}; for (const [n, d] of Object.entries(this.dyn)) if (n.startsWith('kick')) { const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SHADOW.v, fragmentShader: SHADOW.f, uniforms: { uFl: this.G.uFl, uTime: this.G.uTime, uA: { value: .72 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }); const s = new THREE.Mesh(g, m); s.matrixAutoUpdate = false; s.renderOrder = 3; this.scene.add(s); this.shadows[n] = s; }
    // the little veil of glare any lens (or eye) gets from a bare tube: small and dim, not a bloom
    this.glows = Object.entries(this.lamps).map(([n, L]) => { const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GLOW.v, fragmentShader: GLOW.f, uniforms: { uFl: this.G.uFl, uTime: this.G.uTime, uP: { value: L.c }, uSz: { value: new THREE.Vector2(.5, .34) }, uC: { value: new V3(L.L[0], L.L[1], L.L[2]) }, uI: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }); const s = new THREE.Mesh(g, m); s.frustumCulled = false; s.renderOrder = 9; this.fin(s); return { n, L, s }; });
  }
  swap(lite) { this.lin.value = lite ? 1 : 0; for (const o of this.hide || []) { if (lite) { o.was = o.visible; o.visible = false; } else o.visible = o.was; } for (const o of this.items) o.material = lite ? o.userData.lite : o.userData.full; for (const L of Object.values(this.lamps)) L.mat.uniforms.uLin.value = lite ? 1 : 0; for (const g of this.glows) g.s.visible = !lite && g.on; if (this.tall) this.tall.swap(lite); else if (this.mirror) this.mirror.visible = !lite; for (const s of Object.values(this.shadows)) s.visible = !lite; }
  // ---- capture the finished room into prefiltered probe cubes (once, at load)
  async capture(size, step) {
    const r = this.r, cam = new THREE.PerspectiveCamera(90, 1, .02, 12), HF = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const raw = new THREE.WebGLCubeRenderTarget(size, { ...HF, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.swap(true); for (const L of Object.values(this.lamps)) L.mesh.visible = false;   // lamps are added analytically
    // cube faces in three.js order, room is z-up: sample direction (x, z, -y)
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], U = [[0, -1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [0, -1, 0]], W = a => new V3(a[0], -a[2], a[1]);
    const LV = Math.log2(size) + 1, quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { t: { value: raw.texture }, f: { value: 0 }, a: { value: 0 }, uSz: { value: size } }, vertexShader: 'in vec3 position; out vec2 q; void main(){ q = position.xy; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `precision highp float; uniform samplerCube t; uniform int f; uniform float a, uSz; in vec2 q; out vec4 o;
      vec3 dir(vec2 p){ return f == 0 ? vec3(1., -p.y, -p.x) : f == 1 ? vec3(-1., -p.y, p.x) : f == 2 ? vec3(p.x, 1., p.y) : f == 3 ? vec3(p.x, -1., -p.y) : f == 4 ? vec3(p.x, -p.y, 1.) : vec3(-p.x, -p.y, -1.); }
      float ri(uint b){ b = (b << 16u) | (b >> 16u); b = ((b & 0x55555555u) << 1u) | ((b & 0xAAAAAAAAu) >> 1u); b = ((b & 0x33333333u) << 2u) | ((b & 0xCCCCCCCCu) >> 2u); b = ((b & 0x0F0F0F0Fu) << 4u) | ((b & 0xF0F0F0F0u) >> 4u); b = ((b & 0x00FF00FFu) << 8u) | ((b & 0xFF00FF00u) >> 8u); return float(b) * 2.3283064365386963e-10; }
      void main(){ vec3 N = normalize(dir(q)); if (a < .001) { o = vec4(clamp(textureLod(t, N, 0.).rgb, 0., 6.), 1.); return; } vec3 up = abs(N.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.), T = normalize(cross(up, N)), B = cross(N, T); vec3 c = vec3(0.); float w = 0.; for (uint i = 0u; i < 48u; i++) { vec2 x = vec2((float(i) + .5) / 48., ri(i)); float ph = 6.2831853 * x.x, ct = sqrt((1. - x.y) / (1. + (a * a - 1.) * x.y)), st = sqrt(1. - ct * ct); vec3 H = T * (cos(ph) * st) + B * (sin(ph) * st) + N * ct; vec3 L = 2. * ct * H - N; float nl = dot(N, L); if (nl <= 0.) continue; float d = ct * ct * (a * a - 1.) + 1., D = a * a / (3.14159 * d * d), pdf = D * .25 + 1e-4; float lod = .5 * log2(6. * uSz * uSz / (48. * pdf * 12.566)) + 1.; c += clamp(textureLod(t, L, max(lod, 0.)).rgb, 0., 6.) * nl; w += nl; } o = vec4(c / w, 1.); }` }));
    const qs = new THREE.Scene(); quad.frustumCulled = false; qs.add(quad); const oc = new THREE.Camera(); this.G.uFl.value = 1;
    for (const p of this.probes) {
      cam.position.copy(p.p); r.setClearColor(0, 1); raw.texture.generateMipmaps = false;
      for (let f = 0; f < 6; f++) { cam.up.copy(W(U[f])); cam.lookAt(p.p.clone().add(W(F[f]))); cam.updateMatrixWorld(true); raw.texture.generateMipmaps = f === 5; r.setRenderTarget(raw, f); r.clear(); r.render(this.scene, cam); }
      const out = new THREE.WebGLCubeRenderTarget(size, { ...HF, depthBuffer: false }); out.texture.mipmaps = []; for (let m = 0; m < LV; m++) out.texture.mipmaps.push({}); out.texture.minFilter = THREE.LinearMipmapLinearFilter; out.texture.generateMipmaps = false;
      for (let m = 0; m < LV; m++) for (let f = 0; f < 6; f++) { quad.material.uniforms.f.value = f; quad.material.uniforms.a.value = Math.min(1, m / 5.6) ** 2; out.viewport.set(0, 0, size >> m, size >> m); r.setRenderTarget(out, f, m); r.render(qs, oc); }
      p.tex = out.texture; const pu = this.probeU(this.probes.indexOf(p)); pu.tEnv.value = out.texture; pu.uEnvE.value = Math.max(.02, this.lightAt(p.p.toArray(), 1)); if (step) await step();
    }
    r.setRenderTarget(null); raw.dispose(); quad.material.dispose(); quad.geometry.dispose(); for (const L of Object.values(this.lamps)) L.mesh.visible = true; this.swap(false);
  }
  // ---- planar reflections: walls mirror (x = X) and wet floor (z = 0)
  planar(cam, axis, at, target, uM, rim, vp) {   // rim: outline of the glass, so only that part of the view is drawn
    const c = this.rc ||= new THREE.PerspectiveCamera(); const p = cam.position.clone(), d = new V3(0, 0, -1).applyQuaternion(cam.quaternion), up = new V3(0, 1, 0).applyQuaternion(cam.quaternion); p[axis] = 2 * at - p[axis]; d[axis] *= -1; up[axis] *= -1;
    c.position.copy(p); c.up.copy(up); c.updateMatrixWorld(true); c.lookAt(p.clone().add(d)); c.updateMatrixWorld(true); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c.near = cam.near; c.far = cam.far;
    let sx = 1, sy = 1; const W = target.width, H = target.height; if (rim) { // zoom the projection onto the outline; pixels keep their size
      const m = this.cm ||= new THREE.Matrix4(), q = this.cc ||= new THREE.Vector4(); m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); let x0 = 1, x1 = -1, y0 = 1, y1 = -1, full = false; for (const k of rim) { q.set(k.x, k.y, k.z, 1).applyMatrix4(m); if (q.w < .06) { full = true; break; } const x = q.x / q.w, y = q.y / q.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (!full) { x0 = Math.max(-1, x0 - .09); x1 = Math.min(1, x1 + .09); y0 = Math.max(-1, y0 - .09); y1 = Math.min(1, y1 + .09); if (x1 - x0 < .02 || y1 - y0 < .02) { x0 = y0 = -1; x1 = y1 = 1; } const vw = Math.max(2, Math.ceil(W * (x1 - x0) / 2)), vh = Math.max(2, Math.ceil(H * (y1 - y0) / 2)); sx = Math.min(1, vw / W); sy = Math.min(1, vh / H); const kx = 2 / (x1 - x0), ky = 2 / (y1 - y0); m.set(kx, 0, 0, -(x1 + x0) / 2 * kx, 0, ky, 0, -(y1 + y0) / 2 * ky, 0, 0, 1, 0, 0, 0, 0, 1); c.projectionMatrix.premultiply(m); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); } }
    target.viewport.set(0, 0, Math.round(W * sx), Math.round(H * sy)); target.scissor.copy(target.viewport); target.scissorTest = true; vp?.set(sx - .75 / W, sy - .75 / H);
    uM.value.set(.5 * sx, 0, 0, .5 * sx, 0, .5 * sy, 0, .5 * sy, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // oblique near plane: nothing behind the reflecting surface may show
    const pl = this.cp ||= new THREE.Plane(), P = c.projectionMatrix, v = this.cv ||= new THREE.Vector4(), q = this.cq ||= new THREE.Vector4(); pl.normal.set(0, 0, 0); const sd = cam.position[axis] > at ? 1 : -1; pl.normal[axis] = sd; pl.constant = -sd * at - .0008; pl.applyMatrix4(c.matrixWorldInverse); v.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
    q.set((Math.sign(v.x) + P.elements[8]) / P.elements[0], (Math.sign(v.y) + P.elements[9]) / P.elements[5], -1, (1 + P.elements[10]) / P.elements[14]); v.multiplyScalar(2 / v.dot(q)); P.elements[2] = v.x; P.elements[6] = v.y; P.elements[10] = v.z + 1; P.elements[14] = v.w; c.projectionMatrixInverse.copy(P).invert();
    this.r.setRenderTarget(target); this.r.setClearColor(0x050504, 1); this.r.clear(); this.r.render(this.scene, c);
  }
}
