// The frame graph. three.js supplies the scene graph, GL state and uploads; everything visible is
// computed by our own passes.
import * as THREE from 'three';
import { Pass, target, setTex, colorOnly, V } from './pass.js';
import * as S from './shaders.js';
import { shared, whiteTex } from './surface.js';
import { halton, clamp } from '../core/math.js';
import { assets } from '../core/assets.js';
import { GI } from './gi.js';
import { Shadows } from './shadows.js';

const REPACK = /* glsl */ `out vec4 o; in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uGridN; uniform float uWhat;
float q(vec2 c) { vec2 s = vec2(textureSize(uSrc, 0)) / uGridN; vec2 p = clamp(vUv * s, vec2(0.5), s - 0.5); return textureLod(uSrc, (p + c * s) / (s * uGridN), 0.0).g; }
uniform sampler2D uCol;
void main() { if (uWhat < 0.5) o = vec4(q(vec2(0.0, 1.0)), q(vec2(1.0, 1.0)), q(vec2(0.0, 0.0)), q(vec2(1.0, 0.0)));
  else if (uWhat < 1.5) o = vec4(q(vec2(0.0, 1.0)), q(vec2(1.0, 1.0)), q(vec2(2.0, 1.0)), q(vec2(0.0, 0.0)));
  else o = vec4(textureLod(uCol, vUv, 0.0).rgb, q(vec2(uWhat < 2.5 ? 1.0 : 2.0, 0.0))); }`;

export const PRESETS = {
  low: { out: 1.3e6, scale: 0.62, gi: 128, rays: 80 }, medium: { out: 1.8e6, scale: 0.68, gi: 192, rays: 96 }, high: { out: 2.3e6, scale: 0.72, gi: 256, rays: 112 }, ultra: { out: 3.7e6, scale: 0.85, gi: 384, rays: 128 },
};
const STEPS = [1, 0.87, 0.77, 0.68, 0.6, 0.52];

export class Renderer {
  constructor(canvas, opt = {}) {
    const g = this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep });
    g.autoClear = false; g.outputColorSpace = THREE.LinearSRGBColorSpace; g.toneMapping = THREE.NoToneMapping; g.setPixelRatio(1); g.info.autoReset = false; g.sortObjects = true; g.shadowMap.enabled = false;
    const ctx = g.getContext(); ctx.getExtension('EXT_color_buffer_float'); ctx.getExtension('EXT_color_buffer_half_float'); ctx.getExtension('OES_texture_float_linear');
    this.maxAniso = Math.min(8, g.capabilities.getMaxAnisotropy());
    this.scene = new THREE.Scene(); this.view = new THREE.Scene(); this.decals = new THREE.Scene(); this.fx = new THREE.Scene(); this.water = new THREE.Scene();
    for (const s of [this.scene, this.view, this.decals, this.fx, this.water]) s.matrixAutoUpdate = false;
    this.camera = new THREE.PerspectiveCamera(75, 1.6, 0.012, 160); this.frame = 0; this.time = 0; this.preset = PRESETS.high; this.dyn = 1; this.debug = 0; this.cut = true;
    this.fxState = { damage: 0, low: 0, glitch: 0, blind: 0, scope: 0, sat: 1, black: 0, night: 0, under: 0, wet: 0 }; this.lens = 0.055;
    this.flash = { on: 0, pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), color: [1, 0.95, 0.86], power: 55, cos: Math.cos(0.5) };
    this.vm = { fov: 58, depth: 0.35 };
    this.makePasses(); this.setupRepack(); this.shadows = new Shadows(this);
  }
  setupRepack() {
    const p = this.pRepack = new Pass('repack', REPACK, { uSrc: V(), uGridN: V(new THREE.Vector2(2, 2)), uWhat: V(0), uCol: V() });
    const wrap = (img) => { const t = new THREE.Texture(img); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    const draw = (w, h, aniso) => { const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, stencilBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: Math.min(aniso, this.maxAniso) }); p.render(this.gl, rt); return rt.texture; };
    assets.repack2 = (a, n, aniso, mask, div = 1) => { const ta = wrap(a), tn = wrap(n); p.u.uSrc.value = tn; p.u.uCol.value = ta; p.u.uGridN.value.set(3, 2); p.u.uWhat.value = 1; const N = draw(Math.max(8, n.width / 3 / div), Math.max(8, n.height / 2 / div), aniso); p.u.uWhat.value = mask ? 3 : 2; const A = draw(Math.max(8, a.width / div), Math.max(8, a.height / div), aniso); this.gl.setRenderTarget(null); ta.dispose(); tn.dispose(); p.u.uCol.value = null; p.u.uSrc.value = null; return { a: A, n: N }; };
    assets.repack = (img, aniso) => {
      const t = wrap(img); p.u.uGridN.value.set(2, 2); p.u.uWhat.value = 0;
      const w = img.width / 2, h = img.height / 2, rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, stencilBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: Math.min(aniso, this.maxAniso) });
      p.u.uSrc.value = t; p.render(this.gl, rt); this.gl.setRenderTarget(null); t.dispose(); return rt.texture;
    };
  }
  makePasses() {
    const v4 = () => V(new THREE.Vector4()), v3 = () => V(new THREE.Vector3()), m4 = () => V(new THREE.Matrix4());
    const c = this.camU = { uCam: v3(), uRay0: v3(), uRayX: v3(), uRayY: v3(), uFwd: v3(), uProj: v4(), uRes: v4() };
    const G = this.gU = { uG0: V(), uG1: V(), uG2: V(), uDepth: V(), uVel: V() }, H = this.hU = { uHz: V(), uAO: V(), uLit: V(), uRefl: V(), uFogT: V(), uLV: V() };
    this.shU = { uShA: V(), uShB: V(), uShN: v4() }; this.flU = { uFlSh: V(), uFlVP: m4(), uFlP: v4(), uFlD: v4(), uFlC: v4() }; this.lvU = { uLVn: v4(), uLVh: V(2.7) }; this.uVPj = m4(); this.uOut = v4(); this.uExpo = V();
    this.uFog = v4(); this.uFogC = v4(); this.uFan = V([new THREE.Vector4(), new THREE.Vector4()]); this.fan = null; this.uFog.value.set(0.012, 0, 40, 0.35); this.uFogC.value.set(1, 0.95, 0.85, 0);
    this.pHz = new Pass('hz', S.HZ, { ...c, uDepth: G.uDepth });
    this.pAO = new Pass('ao', S.AO, { ...c, uHz: H.uHz, uG1: G.uG1, uRight: v3(), uUp: v3(), uAoP: V(new THREE.Vector4(0.75, 1, 1.35, 0)) });
    this.pAOb = new Pass('ao-blur', S.AO_BLUR, { ...c, uAOr: V(), uHz: H.uHz });
    this.pReflT = new Pass('refl-t', S.REFL_T, { ...c, uCur: V(), uHist: V(), uVel: G.uVel });
    this.pTaa = new Pass('taa', S.TAA, { uCur: V(), uHist: V(), uVel: G.uVel, uDepth: G.uDepth, uRes: c.uRes, uOut: this.uOut, uJit: v4() });
    this.pDown = new Pass('down', S.DOWN, { uSrc: V(), uFirst: V(0) });
    this.pUp = new Pass('up', S.UP, { uSrc: V(), uK: V(1) }, { blend: { blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation } });
    this.pExpo = new Pass('expo', S.EXPO, { uSrc: V(), uPrev: V(), uE: v4() });
    this.pComp = new Pass('composite', S.COMPOSITE, { ...c, ...G, ...H });
    this.pPost = new Pass('post', S.POST, { uSrc: V(), uBloom: V(), uExpo: this.uExpo, uOut: this.uOut, uFx: v4(), uFx2: v4(), uFx3: v4(), uGrade: V(new THREE.Vector4(1, 1, 1, 1)), uTime: V(0), uLens: V(this.lens), uCamK: V(1) });
    this.expoA = target(1, 1, { type: 'float', filter: 'nearest' }); this.expoB = target(1, 1, { type: 'float', filter: 'nearest' }); this.expoRange = [0.35, 4];
  }
  // a new level: voxels, lamps and probes are created by the world and handed over
  setLevel({ level, vox, lights, gi, fog }) {
    const c = this.camU, G = this.gU, H = this.hU; this.level = level; this.vox = vox; this.lights = lights; this.gi = gi; const lu = gi.lightU, vu = gi.voxU, pu = gi.uniforms; shared.uLightC.value = lights.texC; shared.uRoomH.value = level.H;
    for (const p of [this.pLight, this.pRefl, this.pFog, this.pLV]) p && p.mat.dispose();
    const noMap = { ...lu }; delete noMap.uLampMap;
    this.pLight = new Pass('light', S.LIGHT, { ...c, ...G, uHz: H.uHz, uAO: H.uAO, ...pu, ...noMap, ...this.shU, ...this.flU, uDebug: V(0) }, { defines: { GLOSS: 1 } });
    this.pRefl = new Pass('refl', S.REFL, { ...c, ...G, ...H, ...vu, ...pu, ...lu, ...this.lvU, uVPj: this.uVPj });
    this.pFog = new Pass('fog', S.FOG, { ...c, uHz: H.uHz, uLV: H.uLV, ...noMap, ...this.lvU, ...this.flU, uFog: this.uFog, uFogC: this.uFogC, uFan: this.uFan, uLightT: V(lights.texT), uLightC: V(lights.texC), uPolar: V(lights.texP) });
    const cell = 0.6, nx = Math.ceil(level.W / cell), nz = Math.ceil(level.D / cell), ny = clamp(Math.round(level.H / 0.55), 4, 12);
    this.lvU.uLVn.value.set(nx, ny, nz, cell); this.lvU.uLVh.value = level.H; this.lvA && this.lvA.dispose(); this.lvB && this.lvB.dispose(); this.lvA = target(nx * ny, nz); this.lvB = target(nx * ny, nz); for (const t of [this.lvA, this.lvB]) this.clearRT(t);
    this.pLV = new Pass('lv', S.LV, { ...pu, ...noMap, ...this.lvU, uProjF: V(0), uPrevLV: V() });
    if (fog) { this.uFog.value.set(...fog.p); this.uFogC.value.set(...fog.c); this.fog0 = fog.p[0]; }
    this.cut = true;
  }
  clearRT(t, a = 0) { this.gl.setRenderTarget(t); this.gl.setClearColor(0x000000, a); this.gl.clear(true, false, false); }
  // css size in, device pixels out; the picture is reconstructed at most at preset.out pixels
  resize(w, h, dpr = 1) { this.css = [w, h, dpr]; this.alloc(); }
  setPreset(name) { this.presetName = name; this.preset = PRESETS[name] || PRESETS.high; this.alloc(); }
  alloc() {
    if (!this.css) return; const [w, h, dpr] = this.css; let k = dpr; const px = w * h * dpr * dpr; if (px > this.preset.out) k = dpr * Math.sqrt(this.preset.out / px); const ow = Math.max(64, Math.round(w * k)), oh = Math.max(64, Math.round(h * k)); const s = this.preset.scale * this.dyn, iw = Math.max(32, Math.round((ow * s) / 2) * 2), ih = Math.max(32, Math.round((oh * s) / 2) * 2);
    if (ow !== this.ow || oh !== this.oh) {
      this.ow = ow; this.oh = oh; this.gl.setSize(ow, oh, false); this.uOut.value.set(ow, oh, 1 / ow, 1 / oh); for (const t of [this.hA, this.hB, ...(this.mips || [])]) t && t.dispose(); this.hA = target(ow, oh); this.hB = target(ow, oh); this.mips = []; let a = ow, b = oh; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(target(a, b)); } this.cut = true;
    }
    if (iw !== this.iw || ih !== this.ih) {
      this.iw = iw; this.ih = ih; const hw = iw >> 1, hh = ih >> 1; for (const t of [this.gb, this.hz, this.aoA, this.aoB, this.lit, this.hdr, this.rfA, this.rfB, this.rfC, this.fogT]) t && t.dispose();
      const d = new THREE.DepthTexture(iw, ih, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter;
      this.gb = new THREE.WebGLRenderTarget(iw, ih, { count: 4, depthBuffer: true, stencilBuffer: false, depthTexture: d }); setTex(this.gb.textures[0], { type: 'byte', filter: 'nearest' }); setTex(this.gb.textures[1], { type: 'UNSIGNED_INT_2_10_10_10_REV', filter: 'nearest', internal: 'RGB10_A2' }); setTex(this.gb.textures[2], { type: 'byte', filter: 'nearest' }); setTex(this.gb.textures[3], { format: 'rg', filter: 'nearest' });
      this.hz = target(hw, hh, { type: 'float', format: 'r', filter: 'nearest' }); this.aoA = target(hw, hh, { type: 'byte', format: 'r' }); this.aoB = target(hw, hh, { type: 'byte', format: 'r' }); this.lit = target(iw, ih);
      this.hdr = new THREE.WebGLRenderTarget(iw, ih, { depthBuffer: true, stencilBuffer: false, depthTexture: d }); setTex(this.hdr.texture); this.hdrC && this.hdrC.freeFb(); this.hdrC = colorOnly(this.gl, this.hdr); this.rfC = target(hw, hh); this.rfA = target(hw, hh); this.rfB = target(hw, hh); this.clearRT(this.rfA); this.clearRT(this.rfB); this.fogT = target(hw, hh);
      const G = this.gU, H = this.hU; G.uG0.value = this.gb.textures[0]; G.uG1.value = this.gb.textures[1]; G.uG2.value = this.gb.textures[2]; G.uVel.value = this.gb.textures[3]; G.uDepth.value = d; H.uHz.value = this.hz.texture; H.uAO.value = this.aoB.texture; H.uLit.value = this.lit.texture; H.uRefl.value = this.rfA.texture; H.uFogT.value = this.fogT.texture; this.camU.uRes.value.set(iw, ih, 1 / iw, 1 / ih);
    }
  }
  setupCamera() {
    const c = this.camera, u = this.camU; c.aspect = this.ow / this.oh; c.updateProjectionMatrix(); c.updateMatrixWorld(true); const P = c.projectionMatrix, e = P.elements; const p00 = e[0], p11 = e[5];
    const n = 8 + ((1 / (this.preset.scale * this.dyn)) ** 2 > 1.7 ? 8 : 0), k = (this.frame % n) + 1, jx = halton(k, 2) - 0.5, jy = halton(k, 3) - 0.5, nx = (2 * jx) / this.iw, ny = (2 * jy) / this.ih; this.jit = [jx, jy];
    this.vpPrev = this.vpPrev || new THREE.Matrix4(); this.viewPrev = this.viewPrev || new THREE.Matrix4(); const VP = this.vpCur || (this.vpCur = new THREE.Matrix4()); VP.multiplyMatrices(P, c.matrixWorldInverse); if (this.cut) { this.vpPrev.copy(VP); this.viewPrev.copy(c.matrixWorldInverse); }
    shared.uCurVP.value.copy(VP); shared.uPrevVP.value.copy(this.vpPrev); shared.uPrevView.value.copy(this.viewPrev); shared.uProjNJ.value.copy(P); shared.uTime.value = this.time; const tw = Math.tan((c.fov * Math.PI) / 360), tv = Math.tan((this.vm.fov * Math.PI) / 360); shared.uVm.value.set(tw / tv, tw / tv, this.vm.depth, 0);
    e[8] = -nx; e[9] = -ny; c.projectionMatrixInverse.copy(P).invert(); this.uVPj.value.multiplyMatrices(P, c.matrixWorldInverse);
    const m = c.matrixWorld.elements, R = this.right = new THREE.Vector3(m[0], m[1], m[2]), U = this.up = new THREE.Vector3(m[4], m[5], m[6]), F = this.fwd = new THREE.Vector3(-m[8], -m[9], -m[10]); u.uCam.value.setFromMatrixPosition(c.matrixWorld); u.uFwd.value.copy(F);
    u.uRay0.value.copy(F).addScaledVector(R, (-1 - nx) / p00).addScaledVector(U, (-1 - ny) / p11); u.uRayX.value.copy(R).multiplyScalar(2 / p00); u.uRayY.value.copy(U).multiplyScalar(2 / p11); u.uProj.value.set(c.near, c.far, this.frame % 1024, this.time); this.p11 = p11;
  }
  render(dt) {
    const g = this.gl, c = this.camera; if (!this.gb || !this.level) return; g.info.reset(); this.frame++; this.time += dt; this.setupCamera(); const cp = this.camU.uCam.value;
    this.vox.flush(g); this.lights.flushDyn(g);
    // probes first: they only need the voxels and the lamps
    if (!this.freezeGI) this.gi.update(g, this.gi.boost > 0 ? 0.86 : 0.965, cp.x, cp.z); if (this.gi.boost > 0) this.gi.boost -= dt;
    this.pLV.u.uPrevLV.value = this.lvA.texture; this.pLV.u.uProjF.value = this.frame % 64; this.pLV.render(g, this.lvB); [this.lvA, this.lvB] = [this.lvB, this.lvA]; this.hU.uLV.value = this.lvA.texture;
    this.shadows.update(c, this.flash);
    // geometry
    g.setRenderTarget(this.gb); g.setClearColor(0x000000, 0); g.clear(true, true, false); g.render(this.scene, c); if (this.view.children.length) g.render(this.view, c); if (this.decals.children.length) g.render(this.decals, c);
    this.pHz.render(g, this.hz);
    const ao = this.pAO.u; ao.uRight.value.copy(this.right); ao.uUp.value.copy(this.up); ao.uAoP.value.y = (this.p11 * this.ih) / 4; this.pAO.render(g, this.aoA); this.pAOb.u.uAOr.value = this.aoA.texture; this.pAOb.render(g, this.aoB);
    this.pLight.u.uDebug.value = this.debug; this.pLight.render(g, this.lit);
    if (this.debug) { this.clearRT(this.rfA); this.clearRT(this.fogT, 1); }
    else {
      this.pRefl.render(g, this.rfC); const t = this.pReflT.u; t.uCur.value = this.rfC.texture; t.uHist.value = this.rfB.texture; this.pReflT.render(g, this.rfA); this.hU.uRefl.value = this.rfA.texture; [this.rfA, this.rfB] = [this.rfB, this.rfA];
      if (this.fog0) this.uFog.value.x = this.fog0 * (this.fogK || 1); { const f = this.fan, u = this.uFan.value; if (f) { u[0].set(f.x, f.y, f.z, f.a); u[1].set(f.nx, f.nz, f.r, f.lamp + 1); } else u[1].w = 0; } this.pFog.render(g, this.fogT);
    }
    this.pComp.render(g, this.hdrC); if (this.water.children.length) { g.setRenderTarget(this.hdr); g.render(this.water, c); } if (this.fx.children.length) { g.setRenderTarget(this.hdr); g.render(this.fx, c); }
    // reconstruct, expose, develop
    const ex = this.uExpo.value ? 1 : 1, ta = this.pTaa.u; ta.uCur.value = this.hdr.texture; ta.uHist.value = this.hB.texture; ta.uJit.value.set(this.jit[0], this.jit[1], this.cut ? 1 : 0, ex); this.pTaa.render(g, this.hA); [this.hA, this.hB] = [this.hB, this.hA]; const img = this.hB;
    const d = this.pDown; let src = img; for (let i = 0; i < 6; i++) { d.u.uSrc.value = src.texture; d.u.uFirst.value = i === 0 ? 1 : 0; d.render(g, this.mips[i]); src = this.mips[i]; }
    const E = this.pExpo.u; E.uSrc.value = this.mips[4].texture; E.uPrev.value = this.expoB.texture; E.uE.value.set(dt, this.expoRange[0], this.expoRange[1], this.cut ? 1 : 0); this.pExpo.render(g, this.expoA); [this.expoA, this.expoB] = [this.expoB, this.expoA]; this.uExpo.value = this.expoB.texture;
    const u = this.pUp.u; for (let i = 5; i > 0; i--) { u.uSrc.value = this.mips[i].texture; u.uK.value = 0.62; this.pUp.render(g, this.mips[i - 1]); }
    const p = this.pPost.u, f = this.fxState; p.uSrc.value = img.texture; p.uBloom.value = this.mips[0].texture; p.uFx.value.set(f.damage, f.low, f.glitch, f.blind); p.uFx2.value.set(f.scope, f.sat, f.black, f.night); p.uFx3.value.set(f.under, f.wet, 0, 0); p.uTime.value = this.time % 1000; p.uLens.value = this.lens * (this.camK ?? 1); p.uCamK.value = this.camK ?? 1; this.pPost.render(g, null);
    this.vpPrev.copy(this.vpCur); this.viewPrev.copy(c.matrixWorldInverse); this.cut = false;
  }
  // frame-time governor: walks the internal resolution along fixed steps. Steps down when frames are missed; steps up on trial, and after a failed trial waits twice as long
  govern(ms) {
    if (this.lock || ms > 250) return; const i = STEPS.indexOf(this.dyn), T = this.target || 16.7; this.avg = this.avg === undefined ? ms : this.avg + (ms - this.avg) * 0.05; this.govT = (this.govT || 0) + ms / 1000; const slow = this.avg > T * 1.13; if (this.trial > 0) { this.trial -= ms / 1000; if (this.trial <= 0) this.wait = 12; }
    if (slow && this.govT > 1 && i < STEPS.length - 1) { if (this.trial > 0) { this.wait = Math.min(240, (this.wait || 12) * 2); this.trial = 0; } this.dyn = STEPS[i + 1]; this.alloc(); this.govT = 0; this.avg = T; } else if (!slow && i > 0 && this.govT > (this.wait || 12)) { this.dyn = STEPS[i - 1]; this.alloc(); this.govT = 0; this.trial = 5; }
  }
}
export { whiteTex };
