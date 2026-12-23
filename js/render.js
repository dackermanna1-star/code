// Frame pipeline: planar floor reflection -> HDR forward pass (MSAA) -> bloom -> eye adaptation -> AgX grade.
import * as THREE from '../vendor/three.module.min.js';
import { NPROBE, OCTV, OCTF, DOWN, UP, ADAPT, FINAL } from './shaders.js';
const HF = THREE.HalfFloatType, V2 = (x = 0, y = 0) => new THREE.Vector2(x, y);

export class Pipeline {
  constructor(renderer, scene, U, opt) {
    Object.assign(this, { r: renderer, scene, U, opt }); this.fs = new THREE.Scene(); this.fc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.quad = new THREE.Mesh(tri); this.quad.frustumCulled = false; this.fs.add(this.quad);
    const sh = (f, u) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: OCTV, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false });
    this.mOct = sh(OCTF, { uCube: null, uR: 0, uS: 256 }); this.mDown = sh(DOWN, { uTex: null, uPx: V2(), uFirst: 0 }); this.mUp = sh(UP, { uTex: null, uLow: null, uPx: V2(), uK: .6 }); this.mAd = sh(ADAPT, { uTex: null, uPrev: null, uDt: 10 }); this.mFin = sh(FINAL, { uTex: null, uBl: null, uAd: null, uPx: V2(), uT: 0, uFade: 1, uExp: opt.exposure || 2.35, uSharp: .12, uGrain: .021, uBloom: .055, uDbg: 0 });
    this.ad = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: HF, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false })); this.vc = new THREE.PerspectiveCamera(); this.vc.layers.set(0); this.scale = opt.scale || 1; this.first = true;
  }
  pass(mat, rt) { this.quad.material = mat; this.r.setRenderTarget(rt); this.r.render(this.fs, this.fc); }
  resize(w, h, dpr) {
    this.css = [w, h, dpr]; const W = Math.max(320, Math.round(w * dpr * this.scale)), H = Math.max(180, Math.round(h * dpr * this.scale)); if (W === this.W && H === this.H) return; this.W = W; this.H = H; for (const t of [this.rt, this.rf, ...(this.bl || []), ...(this.bu || [])]) t?.dispose();
    this.rt = new THREE.WebGLRenderTarget(W, H, { type: HF, samples: this.opt.msaa ?? 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    const k = this.opt.reflect ?? .5, rw = 1 << Math.round(Math.log2(Math.max(256, W * k))), rh = Math.max(128, Math.round(H * k)); this.rf = new THREE.WebGLRenderTarget(rw, rh, { type: HF, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }); this.U.uPl.value.z = Math.min(6, Math.log2(rh) - 3);
    this.bl = []; this.bu = []; let a = W, b = H; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); const o = { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; this.bl.push(new THREE.WebGLRenderTarget(a, b, o)); if (i < 5) this.bu.push(new THREE.WebGLRenderTarget(a, b, o)); }
  }
  // ---- reflection probes, captured from the running scene
  async probes(list, prep, on) {
    const S = this.opt.probe || 256, cube = new THREE.WebGLCubeRenderTarget(S, { type: HF, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), at = new THREE.WebGLRenderTarget(1792, 1488, { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.atlas = at; const U = this.U, r = this.r;
    const cams = [[[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]]; const c = new THREE.PerspectiveCamera(90, 1, .06, 140); c.layers.set(0); c.matrixAutoUpdate = false; U.uLite.value = 1; U.uClipY.value = -99; r.autoClear = false;
    r.setRenderTarget(at); r.setClearColor(0, 0); r.clear();
    for (let i = 0; i < list.length; i++) {
      const p = list[i]; if (!p) continue; prep(p, i); const P = new THREE.Vector3(...p.pos); U.uEye.value.copy(P);
      for (let f = 0; f < 6; f++) { const z = new THREE.Vector3(...cams[f][0]).negate(), y = new THREE.Vector3(...cams[f][1]), x = new THREE.Vector3().crossVectors(y, z); c.matrixWorld.makeBasis(x, y, z).setPosition(P); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.matrixWorldAutoUpdate = false; cube.texture.generateMipmaps = f === 5; r.setRenderTarget(cube, f); r.clear(); r.render(this.scene, c); }
      const m = this.mOct.uniforms; m.uCube.value = cube.texture; at.scissorTest = true;
      for (let l = 0; l < 5; l++) { const s = 256 >> l, x = (i % 7) * 256, y = Math.floor(i / 7) * 496 + 512 - (512 >> l); at.viewport.set(x, y, s, s); at.scissor.set(x, y, s, s); m.uR.value = l === 0 ? .0 : l === 4 ? .9 : .9 * Math.pow(l / 4, 1.4); m.uS.value = s; this.pass(this.mOct, at); }
      on?.((i + 1) / list.length); await new Promise(q => setTimeout(q, 0));
    }
    at.scissorTest = false; at.viewport.set(0, 0, 1792, 1488); cube.dispose(); U.uLite.value = 0; U.uPA.value = at.texture;
  }
  reflection(cam, h, hide) {
    const U = this.U, v = this.vc, e = cam.matrixWorld.elements, p = new THREE.Vector3(e[12], 2 * h - e[13], e[14]), z = new THREE.Vector3(e[8], -e[9], e[10]), y = new THREE.Vector3(e[4], -e[5], e[6]), x = new THREE.Vector3().crossVectors(y, z).normalize();
    v.matrixAutoUpdate = false; v.matrixWorldAutoUpdate = false; v.matrixWorld.makeBasis(x, y, z).setPosition(p); v.matrixWorldInverse.copy(v.matrixWorld).invert(); v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    U.uTM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    U.uLite.value = 1; U.uClipY.value = h - .004; U.uRf.value = null; U.uPl.value.x = h; hide?.(true); this.r.setRenderTarget(this.rf); this.r.setClearColor(0, 1); this.r.clear(); this.r.render(this.scene, v); hide?.(false); U.uLite.value = 0; U.uClipY.value = -99; U.uRf.value = this.rf.texture;
  }
  render(cam, dt, t, fade = 1) {
    const r = this.r, U = this.U; U.uLite.value = 0; r.autoClear = false; r.setRenderTarget(this.rt); r.setClearColor(0, 1); r.clear(); r.render(this.scene, cam);
    let src = this.rt.texture, w = this.W, h = this.H; const D = this.mDown.uniforms; for (let i = 0; i < 6; i++) { D.uTex.value = src; D.uPx.value.set(1 / w, 1 / h); D.uFirst.value = i === 0 ? 1 : 0; this.pass(this.mDown, this.bl[i]); src = this.bl[i].texture; w = this.bl[i].width; h = this.bl[i].height; }
    const u = this.mUp.uniforms; let low = this.bl[5]; for (let i = 4; i >= 0; i--) { u.uTex.value = this.bl[i].texture; u.uLow.value = low.texture; u.uPx.value.set(1 / low.width, 1 / low.height); u.uK.value = .62; this.pass(this.mUp, this.bu[i]); low = this.bu[i]; }
    const a = this.mAd.uniforms; a.uTex.value = this.bl[4].texture; a.uPrev.value = this.ad[0].texture; a.uDt.value = this.first ? 10 : dt; this.first = false; this.pass(this.mAd, this.ad[1]); this.ad.reverse();
    const f = this.mFin.uniforms; f.uTex.value = this.rt.texture; f.uBl.value = this.bu[0].texture; f.uAd.value = this.ad[0].texture; f.uPx.value.set(1 / this.W, 1 / this.H); f.uT.value = t % 100; f.uFade.value = fade; f.uDbg.value = U.uDbg.value; this.pass(this.mFin, null);
  }
}

// Adaptive resolution. Judges 45-frame windows with hitches trimmed, so one stall costs nothing. If dropping resolution
// does not make frames faster (a browser capped at 30 fps to save power), it puts the sharpness back and leaves it alone.
export class Governor {
  constructor(min = .42) { this.min = min; this.reset(1); }
  reset(cap) { Object.assign(this, { hard: cap, cap, f: [], bad: 0, good: 0, calm: 0, wait: 60, from: null, hold: 0 }); }
  tick(ms, scale) {
    if (this.f.push(ms) < 45) return scale; const f = this.f.sort((a, b) => a - b), k = f.filter(x => x < 3 * f[22]), a = k.reduce((x, y) => x + y) / k.length; this.f = [];
    if (this.hold) { if (Math.abs(a - this.hold) < .12 * this.hold) return scale; this.hold = 0; this.from = null; }
    if (a > 19) {
      this.good = this.calm = 0; if (++this.bad < 2) return scale; this.from ??= { a, scale };
      if (scale < .62 * this.from.scale + 1e-6 || scale <= this.min) { if (a > .93 * this.from.a && scale < .8 * this.from.scale) { const s = this.from.scale; this.hold = a; this.cap = Math.max(this.cap, s); this.bad = 0; return s; } if (scale <= this.min) return scale; }
      const s = Math.max(this.min, scale * Math.min(.92, Math.max(.72, 17 / a))); this.cap = Math.min(this.cap, s * 1.12); this.wait = Math.min(960, this.wait * 1.5); return s;
    }
    this.bad = 0; this.from = null; if (a > 17.6) return scale;
    if (scale < this.cap * .98) { if (++this.good > 9) { this.good = 0; return Math.min(this.cap, scale * 1.08); } } else if (this.cap < this.hard && ++this.calm > this.wait) { this.calm = 0; this.cap = Math.min(this.hard, this.cap * 1.08); }
    return scale;
  }
}
