import * as THREE from 'three';
import * as G from './glsl.js';
import { VOL, W, QUALITY } from '../config.js';
import { Governor } from './governor.js';
const U = (v) => ({ value: v });
export class Pipeline {
  constructor(canvas, q) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, depth: false, stencil: false, powerPreference: 'high-performance' });
    this.r.autoClear = false;
    this.r.info.autoReset = false;
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl = this.r.getContext();
    this.floatOK = !!this.gl.getExtension('EXT_color_buffer_float') || !!this.gl.getExtension('EXT_color_buffer_half_float');
    this.main = new THREE.Scene();
    this.shadow = new THREE.Scene();
    this.refl = new THREE.Scene();
    this.fxScene = new THREE.Scene();
    for (const s of [this.main, this.shadow, this.refl, this.fxScene]) {
      s.matrixWorldAutoUpdate = false;
    }
    this.cam = new THREE.PerspectiveCamera(72, 1, 0.06, 130);
    this.quad = new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)),
    );
    this.quad.geometry.boundingSphere = new THREE.Sphere();
    this.quad.frustumCulled = false;
    this.fs = new THREE.Scene();
    this.fs.add(this.quad);
    this.ocam = new THREE.Camera();
    this.entries = [];
    this.frame = 0;
    this.scale = 1;
    this.governor = new Governor();
    this.lampLevel = 1;
    this.exposure = 1.5;
    this.fade = 1;
    this.hurt = 0;
    this.shBox = new THREE.Vector4(0, 0, 44, 44);
    this.shadowDirty = true;
    this.smokeActive = 0;
    this.fires = 0;
    this.frustum = new THREE.Frustum();
    const v4 = () => Array.from({ length: 8 }, () => new THREE.Vector4(0, -50, 0, 1)),
      v3 = () => Array.from({ length: 8 }, () => new THREE.Vector3());
    const vol = (type, filter = THREE.LinearFilter) => {
      const t = new THREE.WebGL3DRenderTarget(VOL.nx, VOL.nz, VOL.ny, {
        type,
        format: THREE.RGBAFormat,
        minFilter: filter,
        magFilter: filter,
        depthBuffer: false,
      });
      t.texture.wrapS = t.texture.wrapT = t.texture.wrapR = THREE.ClampToEdgeWrapping;
      return t;
    };
    this.giA = vol(THREE.HalfFloatType);
    this.giB = vol(THREE.HalfFloatType);
    this.visA = vol(THREE.UnsignedByteType);
    this.visB = vol(THREE.UnsignedByteType);
    this.scat = vol(THREE.HalfFloatType);
    const N = VOL.nx * VOL.ny * VOL.nz;
    this.occData = new Uint8Array(N * 2);
    this.occ = new THREE.Data3DTexture(this.occData, VOL.nx, VOL.nz, VOL.ny);
    this.occ.format = THREE.RGFormat;
    this.smokeData = new Uint8Array(N * 4);
    this.smoke = new THREE.Data3DTexture(this.smokeData, VOL.nx, VOL.nz, VOL.ny);
    this.smoke.format = THREE.RGBAFormat;
    for (const t of [this.occ, this.smoke]) {
      t.type = THREE.UnsignedByteType;
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.unpackAlignment = 1;
      t.needsUpdate = true;
    }
    this.u = {
      viewMatrix: undefined,
      uGI: U(this.giA.texture),
      uVisA: U(this.visA.texture),
      uVisB: U(this.visB.texture),
      uSmoke: U(this.smoke),
      uScat: U(this.scat.texture),
      uOcc: U(this.occ),
      uNoise: U(null),
      uShadow: U(null),
      uShBox: U(this.shBox),
      uFL: U(v4()),
      uFC: U(v3()),
      uNFL: U(0),
      uLamp: U(1),
      uScreens: U(1),
      uTime: U(0),
      uEmerg: U(0),
      uCam: U(new THREE.Vector3()),
      uWetAll: U(0),
      uTorch: U(new THREE.Vector4(0, -9, 0, 1)),
      uTorchC: U(new THREE.Vector3()),
      uSpot: U(new THREE.Vector4(0, 0, -1, 0)),
      uTex: U(null),
      uBev: U(1),
      uConc: U(null),
      uScorch: U(null),
      uRefl: U(null),
      uRes: U(new THREE.Vector2()),
      uHasRefl: U(0),
      uProj: U(new THREE.Vector4()),
      uDepth: U(null),
      uInvVP: U(new THREE.Matrix4()),
      uActive: U(0),
      uSteps: U(24),
    };
    delete this.u.viewMatrix;
    this.mats = {};
    this.setQuality(q, true);
  }
  mat(vert, frag, defs = {}, extra = {}, o = {}) {
    const m = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: vert,
      fragmentShader: frag,
      defines: defs,
      uniforms: { ...this.u, uMirror: U(1), ...extra },
      ...o,
    });
    return m;
  }
  fsMat(frag, extra = {}, defs = {}) {
    return this.mat(G.VOL_VERT, G.COMMON + frag, defs, extra, { depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  }
  init(signsLayer) {
    const cell = `bool uvCell(float L){ return abs(L-${signsLayer}.)<.5; }\n`,
      iv = 'precision highp float;\n' + cell + G.ITEM_VERT,
      IF = G.COMMON + G.LIGHTING + G.ITEM_FRAG;
    const D = THREE.DoubleSide,
      F = THREE.FrontSide;
    const shv = iv
      .replace('uniform float uMirror', 'uniform vec4 uShBox; uniform float uMirror')
      .replace(
        /w\.y\*=uMirror;[\s\S]*?if\(h/,
        'vec2 q2=(w.xz-uShBox.xy)/uShBox.zw*2.-1.; gl_Position=vec4(q2,clamp((10.4-w.y)/10.4,0.,1.)*2.-1.,1.); if(h',
      );
    this.mats.item = this.mat(iv, IF, {}, {}, { side: F });
    this.mats.item2 = this.mat(iv, IF, {}, {}, { side: D });
    this.mats.banner = this.mat(iv, IF, { BANNER: 1 });
    this.mats.refl = this.mat(iv, IF, { CHEAP: 1 }, { uMirror: U(-1) }, { side: D });
    this.mats.reflBanner = this.mat(iv, IF, { CHEAP: 1, BANNER: 1 }, { uMirror: U(-1) }, { side: D });
    this.mats.shadow = this.mat(shv, 'precision mediump float; void main(){}', {}, {}, { side: D, colorWrite: false });
    this.mats.floor = this.mat(
      'precision highp float; in vec3 position; uniform mat4 viewMatrix,projectionMatrix; out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      G.COMMON + G.LIGHTING + G.FLOOR_FRAG,
    );
    const f = new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array([-48, 0, -36, -48, 0, 36, 48, 0, 36, -48, 0, -36, 48, 0, 36, 48, 0, -36]), 3),
      ),
      this.mats.floor,
    );
    f.frustumCulled = false;
    f.renderOrder = 900;
    this.floor = f;
    this.main.add(f);
    this.mats.gi = this.fsMat(G.GI_FRAG, { uSlice: U(0), uPrev: U(null) });
    this.mats.vis = this.fsMat(G.VIS_FRAG, { uSlice: U(0), uBase: U(0) });
    this.mats.scat = this.fsMat(G.SCAT_FRAG, { uSlice: U(0) });
    this.mats.ao = this.fsMat(G.AO_FRAG, { uPx: U(new THREE.Vector2()) });
    this.mats.blur = this.fsMat(G.BLUR_FRAG, { uSrc: U(null), uPx: U(new THREE.Vector2()) });
    this.mats.smoke = this.fsMat(G.SMOKE_FRAG);
    this.mats.combine = this.fsMat(G.COMBINE_FRAG, {
      uCol: U(null),
      uAO: U(null),
      uFx: U(null),
      uHeat: U(null),
      uFxPx: U(new THREE.Vector2()),
      uAOon: U(1),
    });
    this.mats.down = this.fsMat(G.DOWN_FRAG, { uSrc: U(null), uPx: U(new THREE.Vector2()), uFirst: U(0) });
    this.mats.up = this.fsMat(G.UP_FRAG, { uSrc: U(null), uPx: U(new THREE.Vector2()), uK: U(1) });
    this.mats.up.blending = THREE.CustomBlending;
    this.mats.up.blendSrc = THREE.OneFactor;
    this.mats.up.blendDst = THREE.OneFactor;
    this.mats.final = this.fsMat(G.FINAL_FRAG, {
      uCol: U(null),
      uBloom: U(null),
      uPx: U(new THREE.Vector2()),
      uExp: U(1),
      uFade: U(1),
      uHurt: U(0),
      uFxaa: U(1),
    });
  }
  // register an instanced mesh with twins for the shadow / reflection passes
  addItems(m, o = {}) {
    const mk = (scene, mat, g) => {
      const x = new THREE.Mesh(g, mat);
      x.matrixAutoUpdate = false;
      x.frustumCulled = false;
      scene.add(x);
      return x;
    };
    const a = m.arch.name,
      two = ['cart', 'tree', 'umbrella', 'upright', 'flatcart', 'shelf'].includes(a);
    const mat = a === 'banner' ? this.mats.banner : two ? this.mats.item2 : this.mats.item;
    const e = {
      m,
      o,
      main: mk(this.main, mat, m.near),
      refl: o.noRefl ? null : mk(this.refl, a === 'banner' ? this.mats.reflBanner : this.mats.refl, m.far),
      shadow: o.noShadow ? null : mk(this.shadow, this.mats.shadow, m.far),
    };
    this.entries.push(e);
    m.entry = e;
    return e;
  }
  setQuality(name, first) {
    this.qname = name;
    this.q = QUALITY[name];
    const sz = this.q.shadow;
    if (this.shRT) this.shRT.dispose();
    const dt = new THREE.DepthTexture(sz, sz, THREE.UnsignedIntType);
    dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.shRT = new THREE.WebGLRenderTarget(sz, sz, { depthTexture: dt, format: THREE.RedFormat, type: THREE.UnsignedByteType });
    this.u.uShadow.value = dt;
    this.u.uSteps.value = this.q.volSteps;
    this.shadowDirty = true;
    if (!first && this.cssW) this.resize(this.cssW, this.cssH, this.dpr);
  }
  resize(w, h, dpr) {
    this.cssW = w;
    this.cssH = h;
    this.dpr = dpr;
    const q = this.q;
    let px = w * h * dpr * dpr,
      k = Math.min(1, Math.sqrt(q.maxPx / px)) * this.scale;
    const W2 = Math.max(320, Math.round(w * dpr * k)),
      H2 = Math.max(180, Math.round(h * dpr * k));
    this.r.setPixelRatio(1);
    this.r.setSize(Math.round(w * Math.min(dpr, 2)), Math.round(h * Math.min(dpr, 2)), false);
    if (this.w === W2 && this.h === H2 && this.rq === q) return;
    this.w = W2;
    this.h = H2;
    this.rq = q;
    for (const t of this.rts || []) t.dispose();
    const HF = THREE.HalfFloatType;
    const rt = (a, b, o = {}) => {
      const t = new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: HF, depthBuffer: false, ...o });
      (this.rts = this.rts || []).push(t);
      return t;
    };
    this.rts = [];
    const d = new THREE.DepthTexture(W2, H2, THREE.UnsignedIntType);
    d.minFilter = d.magFilter = THREE.NearestFilter;
    this.scene = rt(W2, H2, { depthBuffer: true, depthTexture: d, samples: q.msaa });
    this.hdr = rt(W2, H2);
    const hw = Math.ceil(W2 / 2),
      hh = Math.ceil(H2 / 2);
    this.ao = rt(hw, hh, { type: HF, format: THREE.RGFormat });
    this.ao2 = rt(hw, hh, { format: THREE.RGFormat });
    this.fx = rt(hw, hh, { count: 2 });
    this.fx.textures[1].type = THREE.UnsignedByteType;
    this.bl = [];
    let a = hw,
      b = hh;
    for (let i = 0; i < 6 && a > 6; i++) {
      this.bl.push(rt(a, b));
      a >>= 1;
      b >>= 1;
    }
    this.rf = q.refl ? rt(W2 * q.refl, H2 * q.refl, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null;
    this.u.uDepth.value = d;
    this.u.uRes.value.set(W2, H2);
    this.u.uRefl.value = this.rf ? this.rf.texture : null;
    this.u.uHasRefl.value = this.rf ? 1 : 0;
    this.cam.aspect = w / h;
  }
  pass(mat, target, layer = 0) {
    this.quad.material = mat;
    this.r.setRenderTarget(target, layer);
    this.r.render(this.fs, this.ocam);
  }
  giSlices(n) {
    const m = this.mats.gi;
    for (let i = 0; i < n; i++) {
      const s = this.giS || 0;
      m.uniforms.uSlice.value = s;
      m.uniforms.uPrev.value = this.giA.texture;
      this.pass(m, this.giB, s);
      this.giS = s + 1;
      if (this.giS >= VOL.ny) {
        this.giS = 0;
        [this.giA, this.giB] = [this.giB, this.giA];
        this.u.uGI.value = this.giA.texture;
      }
    }
  }
  volumes() {
    const f = this.frame,
      u = this.u;
    if (!this.giHold) {
      const moving = this.giRush > 0;
      this.giSlices(moving ? 4 : 1);
      if (moving) this.giRush--;
    }
    const per = this.qname === 'low' ? 2 : 4;
    const active = u.uNFL.value > 0;
    for (let i = 0; i < per; i++) {
      const s = (f * per + i) % VOL.ny;
      if (active || this.visStale > 0) {
        this.mats.vis.uniforms.uSlice.value = s;
        this.mats.vis.uniforms.uBase.value = 0;
        this.pass(this.mats.vis, this.visA, s);
        if (u.uNFL.value > 4) {
          this.mats.vis.uniforms.uBase.value = 4;
          this.pass(this.mats.vis, this.visB, s);
        }
      }
      if (this.smokeActive) {
        this.mats.scat.uniforms.uSlice.value = s;
        this.pass(this.mats.scat, this.scat, s);
      }
    }
    this.visStale = active ? 8 : Math.max(0, (this.visStale || 0) - 1);
  }
  cull() {
    const c = this.cam,
      near = this.q.nearLod;
    const M = (this._m = this._m || new THREE.Matrix4()).multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(M);
    const s = new THREE.Sphere(),
      b = this.shBox;
    let n = 0;
    for (const e of this.entries) {
      const m = e.m,
        on = m.count > 0;
      const vis = on && this.frustum.intersectsSphere(m.sphere) && (!m.box.min || m.isLoose || e.o.always || this.frustum.intersectsBox(m.box));
      const d = m.isLoose || e.o.always ? 0 : m.box.distanceToPoint(c.position);
      e.main.visible = vis;
      if (vis) {
        e.main.geometry = d < near && !m.isLoose ? m.near : m.isLoose ? m.near : m.far;
        e.main.renderOrder = d;
        n++;
      }
      if (e.refl) {
        s.copy(m.sphere);
        s.center.y *= -1;
        e.refl.visible = on && d < 60 && this.frustum.intersectsSphere(s);
      }
      if (e.shadow)
        e.shadow.visible = on && (m.isLoose || (m.box.max.x > b.x && m.box.min.x < b.x + b.z && m.box.max.z > b.y && m.box.min.z < b.y + b.w));
    }
    this.visMeshes = n;
  }
  render(dt, time) {
    const r = this.r,
      c = this.cam,
      u = this.u;
    this.frame++;
    r.info.reset();
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    u.uTime.value = time;
    u.uCam.value.copy(c.position);
    u.uLamp.value = this.lampLevel;
    const P = c.projectionMatrix.elements;
    u.uProj.value.set(1 / P[0], 1 / P[5], c.near, c.far);
    u.uInvVP.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).invert();
    u.uActive.value = this.smokeActive ? 1 : 0;
    const f = c.getWorldDirection((this._d = this._d || new THREE.Vector3())),
      S = 44,
      tx = Math.round((c.position.x + f.x * 12) * 2) / 2 - S / 2,
      tz = Math.round((c.position.z + f.z * 12) * 2) / 2 - S / 2;
    if (Math.abs(tx - this.shBox.x) > 2 || Math.abs(tz - this.shBox.y) > 2) {
      this.shBox.set(tx, tz, S, S);
      this.shadowDirty = true;
    }
    this.cull();
    if (this.shadowDirty) {
      r.setRenderTarget(this.shRT);
      r.clear(true, true, false);
      r.render(this.shadow, c);
      this.shadowDirty = false;
    }
    this.volumes();
    if (this.rf && c.position.y < 14) {
      r.setRenderTarget(this.rf);
      r.setClearColor(0x000000, 0);
      r.clear(true, true, false);
      r.render(this.refl, c);
    }
    r.setRenderTarget(this.scene);
    r.setClearColor(0x0a0b0c, 1);
    r.clear(true, true, false);
    r.render(this.main, c);
    const A = this.mats.ao,
      hx = 1 / this.fx.width,
      hy = 1 / this.fx.height;
    if (this.q.ao) {
      A.uniforms.uPx.value.set(hx, hy);
      this.pass(A, this.ao);
      this.mats.blur.uniforms.uSrc.value = this.ao.texture;
      this.mats.blur.uniforms.uPx.value.set(hx, hy);
      this.pass(this.mats.blur, this.ao2);
    }
    this.pass(this.mats.smoke, this.fx);
    if (this.fxScene.children.some((x) => x.visible)) r.render(this.fxScene, c);
    const C = this.mats.combine.uniforms;
    C.uCol.value = this.scene.texture;
    C.uAO.value = this.ao2.texture;
    C.uAOon.value = this.q.ao ? 1 : 0;
    C.uFx.value = this.fx.textures[0];
    C.uHeat.value = this.fx.textures[1];
    C.uFxPx.value.set(hx, hy);
    this.pass(this.mats.combine, this.hdr);
    let src = this.hdr;
    const D = this.mats.down.uniforms;
    this.bl.forEach((t, i) => {
      D.uSrc.value = src.texture;
      D.uPx.value.set(1 / src.width, 1 / src.height);
      D.uFirst.value = i ? 0 : 1;
      this.pass(this.mats.down, t);
      src = t;
    });
    const Q = this.mats.up.uniforms;
    for (let i = this.bl.length - 1; i > 0; i--) {
      const t = this.bl[i];
      Q.uSrc.value = t.texture;
      Q.uPx.value.set(1 / t.width, 1 / t.height);
      Q.uK.value = 1;
      this.pass(this.mats.up, this.bl[i - 1]);
    }
    const Z = this.mats.final.uniforms;
    Z.uCol.value = this.hdr.texture;
    Z.uBloom.value = this.bl[0].texture;
    Z.uPx.value.set(1 / this.w, 1 / this.h);
    Z.uExp.value = this.exposure;
    Z.uFade.value = this.fade;
    Z.uHurt.value = this.hurt;
    Z.uFxaa.value = this.q.msaa ? 0 : 1;
    this.pass(this.mats.final, null);
  }
  // dynamic resolution keeps frame time under budget; tells the game when even the lowest scale is not enough
  adapt(ms) {
    if (this.locked) return null;
    const r = this.governor.push(ms);
    if (r === 'scale') {
      this.scale = this.governor.scale;
      this.resize(this.cssW, this.cssH, this.dpr);
    }
    return r;
  }
}
