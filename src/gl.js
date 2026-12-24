import * as T from '../vendor/three.module.min.js';
import * as S from './shaders.js';
T.ColorManagement.enabled = false;
export const V3 = T.Vector3, M4 = T.Matrix4, Q4 = T.Quaternion;
export const hex = (h, out = []) => { out[0] = ((h >> 16) & 255) / 255; out[1] = ((h >> 8) & 255) / 255; out[2] = (h & 255) / 255; return out; };
const c3 = (h) => new V3(...hex(h));
const U = (value) => ({ value });

// One set of uniforms shared by every material. applyEnv() swaps the values between worlds.
export const G = {
  uTime: U(0), uPlayer: U(new V3()), uSunDir: U(new V3(0, 1, 0)), uSunCol: U(new V3()), uAmbS: U(new V3()), uAmbG: U(new V3()),
  uFogCol: U(new V3()), uFogCol2: U(new V3()), uFog: U(new T.Vector4()), uPl: U(Array.from({ length: 10 }, () => new T.Vector4())), uPlc: U(Array.from({ length: 10 }, () => new V3())), uPlN: U(0),
  uShadow: U(null), uShadowM: U(new M4()), uShadowOn: U(1), uHt: U(6),
};
const mk = (vs, fs, extra = {}, u = {}) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...G, ...u }, ...extra });
export const INK = mk(S.INK_V, S.INK_F);
export const INK2 = mk(S.INK_V, S.INK_F, { side: T.DoubleSide });
const KEEPA = { blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };
export const GLASS = mk(S.INK_V, S.GLOW_F, { transparent: true, depthWrite: false, ...KEEPA }, { uMode: U(0) });
export const GLOW = mk(S.INK_V, S.GLOW_F, { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor }, { uMode: U(1) });
export const DEPTH = mk(S.DEPTH_V, S.DEPTH_F, { side: T.DoubleSide });
export const inkMap = (tex, side = T.FrontSide) => mk(S.INK_V, S.INK_F, { defines: { MAP: 1 }, side }, { map: U(tex) });

export function makeSky(e) {
  const plan = [], pc = [];
  for (let i = 0; i < 4; i++) { const p = e.planets && e.planets[i]; plan.push(new T.Vector4(...(p ? [p[0], p[1], p[2], p[3]] : [0, 1, 0, 0]))); pc.push(new T.Vector4(...(p ? hex(p[4]) : [0, 0, 0]), p && p[5] ? 1 : 0)); }
  const m = new T.ShaderMaterial({
    glslVersion: T.GLSL3, vertexShader: S.SKY_V, fragmentShader: S.SKY_F, side: T.BackSide, depthWrite: false, depthTest: true,
    uniforms: { uTime: G.uTime, uHt: G.uHt, uTop: U(c3(e.sky[0])), uMid: U(c3(e.sky[1])), uBot: U(c3(e.sky[2])), uSunDir: U(new V3(...(e.sunAt || e.sun)).normalize()), uSunC: U(c3(e.sunDisc ?? 0xfff2c0)), uCloudC: U(c3((e.clouds || [])[1] ?? 0xffffff)), uCloudS: U(c3((e.clouds || [])[2] ?? 0xd8c8e8)),
      uSk: U(new T.Vector4(e.sunSize ?? 0.05, (e.clouds || [])[0] || 0, e.stars || 0, e.feature || 0)), uPlan: U(plan), uPlanC: U(pc) },
  });
  const o = new T.Mesh(new T.IcosahedronGeometry(700, 3), m); o.frustumCulled = false; o.renderOrder = -10; o.matrixAutoUpdate = false; return o;
}
export function makeParticles(p) {
  const n = p.n || 400, g = new T.BufferGeometry(), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random();
  g.setAttribute('aSeed', new T.BufferAttribute(a, 4)); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
  const kinds = { dot: 0, streak: 1, bubble: 2, paper: 3, star: 4, petal: 5 };
  const m = new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: S.PART_V, fragmentShader: S.PART_F, transparent: true, depthWrite: false, ...(p.glow ? { blending: T.AdditiveBlending } : KEEPA),
    uniforms: { uTime: G.uTime, uPx: PX, uPa: U(new T.Vector4(p.size || 0.08, kinds[p.kind] || 0, p.drift ?? 0.4, 0)), uVel: U(new V3(...(p.vel || [0, -0.3, 0]))), uBox: U(new V3(...(p.box || [40, 24, 40]))), uC1: U(c3(p.c[0])), uC2: U(c3(p.c[1] ?? p.c[0])), uGl: U(p.glow ? 1 : 0) } });
  const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 20; return o;
}
const PX = U(900);

// Per-world look, resolved once.
export function resolveEnv(e) {
  const sun = new V3(...e.sun).normalize(); const f = e.fog || [0.008, 0xffffff];
  return { sun, sunCol: c3(e.sunCol ?? 0xfff0d0).multiplyScalar(e.sunI ?? 0.62), ambS: c3(e.amb[0]).multiplyScalar(e.ambI ?? 1), ambG: c3(e.amb[1]).multiplyScalar(e.ambI ?? 1), fogC: c3(f[1]), fogC2: c3(f[2] ?? f[1]), fog: new T.Vector4(f[0], f[3] ?? 0, f[4] ?? 0, f[5] ?? 0), lights: (e.lights || []).map((l) => ({ p: new T.Vector4(l[0], l[1], l[2], l[3]), c: c3(l[4]).multiplyScalar(l[5] ?? 1), base: l[5] ?? 1, h: c3(l[4]) })),
    shadow: e.shadow !== false, ext: e.shadowExt || 34, ink: c3(e.ink ?? 0x1b1038), sat: e.sat ?? 1.06, con: e.con ?? 1.05, vig: (e.vig ?? 0.42) * 0.5, mono: e.mono ? 1 : 0, tA: c3((e.mono || [])[0] ?? 0), tB: c3((e.mono || [])[1] ?? 0xffffff), bloom: e.bloom ?? 0.9, line: e.line ?? 1 };
}
export function applyEnv(v, sh) {
  G.uSunDir.value.copy(v.sun); G.uSunCol.value.copy(v.sunCol); G.uAmbS.value.copy(v.ambS); G.uAmbG.value.copy(v.ambG); G.uFogCol.value.copy(v.fogC); G.uFogCol2.value.copy(v.fogC2); G.uFog.value.copy(v.fog);
  const n = Math.min(10, v.lights.length); G.uPlN.value = n; for (let i = 0; i < n; i++) { G.uPl.value[i].copy(v.lights[i].p); G.uPlc.value[i].copy(v.lights[i].c); }
  G.uShadowOn.value = v.shadow && sh && sh.ready ? 1 : 0; if (sh) { G.uShadow.value = sh.rt.depthTexture; G.uShadowM.value.copy(sh.m); }
}

export class ShadowMap {
  constructor(size = 2048) {
    const d = new T.DepthTexture(size, size, T.UnsignedIntType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter;
    this.rt = new T.WebGLRenderTarget(size, size, { depthTexture: d, generateMipmaps: false }); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 220); this.m = new M4(); this.ready = false; this.size = size; this.last = new V3(1e9, 0, 0); this.dim = null;
  }
  render(r, scene, v, at) {
    if (!v.shadow) { this.ready = true; return; }
    const e = v.ext, c = this.cam; c.left = -e; c.right = e; c.top = e; c.bottom = -e; c.updateProjectionMatrix();
    c.position.copy(at).addScaledVector(v.sun, 110); c.up.set(0, 1, 0); if (Math.abs(v.sun.y) > 0.99) c.up.set(0, 0, 1); c.lookAt(at); c.updateMatrixWorld();
    // snap to texels so shadow edges do not crawl
    const t = (2 * e) / this.size, x = new V3().setFromMatrixColumn(c.matrixWorld, 0), y = new V3().setFromMatrixColumn(c.matrixWorld, 1); const px = c.position.dot(x), py = c.position.dot(y);
    c.position.addScaledVector(x, Math.round(px / t) * t - px).addScaledVector(y, Math.round(py / t) * t - py); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    r.setRenderTarget(this.rt); r.clear(true, true, false); scene.overrideMaterial = DEPTH; const hid = [];
    scene.traverseVisible((o) => { if ((o.isMesh || o.isPoints) && (o.isPoints || o.userData.noShadow || o.material.transparent || o.renderOrder < 0)) hid.push(o); }); hid.forEach((o) => (o.visible = false));
    r.render(scene, c); hid.forEach((o) => (o.visible = true)); scene.overrideMaterial = null; this.ready = true; this.last.copy(at);
  }
}

export class Pipeline {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance' });
    r.autoClear = false; r.outputColorSpace = T.LinearSRGBColorSpace; r.setClearColor(0x000000, 0); r.info.autoReset = false;
    this.half = !!r.getContext().getExtension('EXT_color_buffer_float') || !!r.getContext().getExtension('EXT_color_buffer_half_float');
    this.fs = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))); this.fs.frustumCulled = false; this.fcam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const pm = (f, u, x = {}) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: S.FS_V, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, ...x });
    const res = U(new T.Vector2());
    this.comp = pm(S.COMPOSITE_F, { tC: U(null), tG: U(null), tB: U(null), uRes: res, uTime: G.uTime, uLine: U(1.6), uAO: U(1), uBloom: U(1), uHt: G.uHt, uInk: U(new V3()), uFog: U(new T.Vector4()), uFogCol: U(new V3()) });
    this.fin = pm(S.FINAL_F, { tC: U(null), uRes: res, uTime: G.uTime, uSat: U(1), uCon: U(1), uVig: U(0.4), uMono: U(0), uFlash: U(0), uWarp: U(0), uFx: U(1), uTintA: U(new V3()), uTintB: U(new V3(1, 1, 1)), uFlashC: U(new V3(1, 0.75, 0.35)) });
    this.down = pm(S.DOWN_F, { tC: U(null), uPxl: U(new T.Vector2()) }); this.blur = pm(S.BLUR_F, { tC: U(null), uPxl: U(new T.Vector2()) });
    this.maskMat = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide, stencilWrite: true, stencilRef: 1, stencilFunc: T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp });
    this.depthClr = pm('precision highp float; layout(location=0) out vec4 o; void main(){o=vec4(0.);gl_FragDepth=1.;}', {}, { depthTest: true, depthWrite: true, depthFunc: T.AlwaysDepth, colorWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: T.EqualStencilFunc });
    this.maskScene = new T.Scene(); this.maskMesh = new T.Mesh(new T.BufferGeometry(), this.maskMat); this.maskMesh.matrixAutoUpdate = false; this.maskMesh.frustumCulled = false; this.maskScene.add(this.maskMesh);
    this.membMat = new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: S.MEMBRANE_V, fragmentShader: S.MEMBRANE_F, transparent: true, ...KEEPA, depthTest: false, depthWrite: false, side: T.DoubleSide, stencilWrite: true, stencilRef: 1, stencilFunc: T.EqualStencilFunc, uniforms: { uTime: G.uTime, uK: U(0), uOpen: U(1), uHt: G.uHt } });
    this.membScene = new T.Scene(); this.membMesh = new T.Mesh(new T.CircleGeometry(1, 48), this.membMat); this.membMesh.matrixAutoUpdate = false; this.membMesh.frustumCulled = false; this.membScene.add(this.membMesh);
    this.scale = 1; this.w = this.h = 0; this.vcam = new T.PerspectiveCamera(); this.vcam.matrixAutoUpdate = false; this.sh = [new ShadowMap(2048), new ShadowMap(1024)]; this.frame = 0; this.fx = { flash: 0, warp: 0 };
  }
  resize(w, h, scale) {
    const W = Math.max(16, Math.round(w * scale)), H = Math.max(16, Math.round(h * scale)); if (W === this.w && H === this.h && w === this.cw && h === this.ch) return;
    this.cw = w; this.ch = h; this.w = W; this.h = H; this.scale = scale; this.r.setPixelRatio(1); this.r.setSize(w, h, false);
    for (const k of ['rt', 'rc', 'b1', 'b2']) if (this[k]) this[k].dispose();
    const o = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false };
    this.rt = new T.WebGLRenderTarget(W, H, { ...o, count: 2, depthBuffer: true, stencilBuffer: true }); this.rt.textures[1].type = T.HalfFloatType; this.rt.textures[1].minFilter = this.rt.textures[1].magFilter = T.NearestFilter;
    this.rc = new T.WebGLRenderTarget(W, H, { ...o, depthBuffer: false }); const bw = Math.max(8, W >> 2), bh = Math.max(8, H >> 2); this.b1 = new T.WebGLRenderTarget(bw, bh, { ...o, depthBuffer: false }); this.b2 = new T.WebGLRenderTarget(bw, bh, { ...o, depthBuffer: false });
    this.comp.uniforms.uRes.value.set(W, H); G.uHt.value = Math.max(3.2, (H / 1080) * 6.2); this.comp.uniforms.uLine.value = Math.max(1, (H / 1080) * 1.75); PX.value = H;
  }
  pass(mat, target) { this.fs.material = mat; this.r.setRenderTarget(target); this.r.render(this.fs, this.fcam); }
  // view: {dim, cam, portal?:{geo, matrix, vm(virtual world matrix), clip:Plane, dim, memb, open, near}, vm:{scene,cam}, eye}
  render(view) {
    const r = this.r, { dim, cam, portal } = view; this.frame++; r.info.reset();
    const pos = new V3().setFromMatrixPosition(cam.matrixWorld);
    const s0 = this.sh[0], s1 = this.sh[1];
    if (s0.dim !== dim) { s0.ready = false; s0.dim = dim; } if (!s0.ready || this.frame % (view.lowq ? 4 : 2) === 0) s0.render(r, dim.scene, dim.v, pos);
    let see = portal && portal.dim && portal.open > 0.02;
    if (see) { if (s1.dim !== portal.dim) { s1.ready = false; s1.dim = portal.dim; } if (!s1.ready || this.frame % 5 === 1) { const p2 = new V3().setFromMatrixPosition(portal.vm); s1.render(r, portal.dim.scene, portal.dim.v, p2.lerp(portal.at, 0.7)); } }
    r.setRenderTarget(this.rt); r.clear(true, true, true);
    G.uPlayer.value.copy(pos); applyEnv(dim.v, s0); r.render(dim.scene, cam);
    if (see) {
      const st = r.state.buffers.stencil; this.maskMat.depthTest = !portal.near; this.maskMesh.geometry = portal.geo; this.maskMesh.matrix.copy(portal.matrix); this.maskMesh.matrixWorldNeedsUpdate = true; r.render(this.maskScene, cam);
      this.pass(this.depthClr, this.rt);
      const vc = this.vcam; vc.matrix.copy(portal.vm); vc.matrixWorld.copy(portal.vm); vc.matrixWorldInverse.copy(portal.vm).invert(); vc.projectionMatrix.copy(cam.projectionMatrix); oblique(vc, portal.clip); vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert(); vc.matrixWorldAutoUpdate = false;
      const vis = portal.hide ? portal.hide.visible : false; if (portal.hide) portal.hide.visible = false;
      G.uPlayer.value.setFromMatrixPosition(portal.vm); applyEnv(portal.dim.v, s1);
      st.setTest(true); st.setMask(0); st.setFunc(T.EqualStencilFunc, 1, 0xff); st.setOp(T.KeepStencilOp, T.KeepStencilOp, T.KeepStencilOp); st.setLocked(true);
      r.render(portal.dim.scene, vc); st.setLocked(false); st.setTest(false); if (portal.hide) portal.hide.visible = vis;
      this.membMesh.geometry = portal.geo; this.membMesh.matrix.copy(portal.matrix); this.membMesh.matrixWorldNeedsUpdate = true; this.membMat.uniforms.uK.value = portal.memb; this.membMat.uniforms.uOpen.value = portal.open; r.render(this.membScene, cam);
      applyEnv(dim.v, s0); G.uPlayer.value.copy(pos);
    }
    if (view.vm) { r.clearDepth(); r.render(view.vm.scene, view.vm.cam); }
    const C = this.comp.uniforms, F = this.fin.uniforms, v = dim.v;
    this.down.uniforms.tC.value = this.rt.textures[0]; this.down.uniforms.uPxl.value.set(1 / this.w, 1 / this.h); this.pass(this.down, this.b1);
    const bx = this.blur.uniforms; for (let i = 0; i < 2; i++) { bx.tC.value = this.b1.texture; bx.uPxl.value.set((1 + i * 1.3) / this.b1.width, 0); this.pass(this.blur, this.b2); bx.tC.value = this.b2.texture; bx.uPxl.value.set(0, (1 + i * 1.3) / this.b1.height); this.pass(this.blur, this.b1); }
    C.tC.value = this.rt.textures[0]; C.tG.value = this.rt.textures[1]; C.tB.value = this.b1.texture; C.uInk.value.copy(v.ink); C.uFog.value.copy(v.fog); C.uBloom.value = v.bloom; C.uLine.value = Math.max(1, (this.h / 1080) * 1.75) * v.line; this.pass(this.comp, this.rc);
    F.tC.value = this.rc.texture; F.uSat.value = v.sat; F.uCon.value = v.con; F.uVig.value = v.vig; F.uMono.value = v.mono; F.uTintA.value.copy(v.tA); F.uTintB.value.copy(v.tB); F.uFlash.value = this.fx.flash; F.uWarp.value = this.fx.warp; this.pass(this.fin, null);
  }
}
const _p = new T.Plane(), _q = new T.Vector4();
function oblique(cam, plane) { // Lengyel clip: near plane becomes the portal plane
  _p.copy(plane).applyMatrix4(cam.matrixWorldInverse); const c = new T.Vector4(_p.normal.x, _p.normal.y, _p.normal.z, _p.constant), m = cam.projectionMatrix.elements;
  if (c.w > -0.06) return; // camera basically on the plane
  _q.x = (Math.sign(c.x) + m[8]) / m[0]; _q.y = (Math.sign(c.y) + m[9]) / m[5]; _q.z = -1; _q.w = (1 + m[10]) / m[14]; c.multiplyScalar(2 / c.dot(_q)); m[2] = c.x; m[6] = c.y; m[10] = c.z + 1; m[14] = c.w;
}
export { T };
