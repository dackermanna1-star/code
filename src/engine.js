// Renderer core: HDR target, recursive stencil portals (doors into other worlds and mirrors share one code path), film-like post chain.
import * as THREE from 'three';
import { COMMON } from './shaders.js';
const V = THREE.Vector3, M4 = THREE.Matrix4;
const _v = new V(), _v4 = new THREE.Vector4(), _q4 = new THREE.Vector4(), _pl = new THREE.Plane(), _m = new M4(), _vp = new M4();

export function quadFrame(pos, rotY = 0, tiltX = 0) { // +z faces the viewer
  return new M4().compose(new V(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, rotY, 0, 'YXZ')), new V(1, 1, 1));
}
const R180 = new M4().makeRotationY(Math.PI), FLIPZ = new M4().makeScale(1, 1, -1);

export class Portal {
  /** src/dst: {world, frame, room}; w,h opening. reflect=true makes a mirror (dst defaults to src). */
  constructor(o) {
    Object.assign(this, { w: 1, h: 2, open: () => 1, enter: true, thick: .3, maxDist: 40, level: 2, lat: 0, shape: 'rect' }, o);
    const D = this.dst || (this.dst = this.src);
    this.M = new M4().multiplyMatrices(D.frame, this.reflect ? FLIPZ : R180).multiply(this.src.frame.clone().invert());
    this.Mi = this.M.clone().invert(); this.flip = this.M.determinant() < 0;
    this.srcInv = this.src.frame.clone().invert();
    this.n = new V(0, 0, 1).transformDirection(this.src.frame); this.p = new V().setFromMatrixPosition(this.src.frame);
    const g = this.shape === 'disc' ? new THREE.CylinderGeometry(this.w / 2, this.w / 2, this.thick, 40).rotateX(Math.PI / 2).scale(1, this.h / this.w, 1).translate(0, 0, -this.thick / 2) : new THREE.BoxGeometry(this.w, this.h, this.thick).translate(0, this.h / 2, -this.thick / 2);
    this.box = new THREE.Mesh(g, null); this.box.matrixAutoUpdate = false; this.box.matrix.copy(this.src.frame); this.box.frustumCulled = false;
    this.box.updateMatrixWorld(true);
    const hw = this.w / 2, y0 = this.shape === 'disc' ? -this.h / 2 : 0, y1 = this.shape === 'disc' ? this.h / 2 : this.h;
    this.corners = [[-hw, y0], [hw, y0], [hw, y1], [-hw, y1]].map(c => new V(c[0], c[1], 0).applyMatrix4(this.src.frame));
    // plane in destination space used for clipping: keep what lies beyond the opening
    this.dn = this.n.clone().negate().transformDirection(this.M); this.dp = this.p.clone().applyMatrix4(this.M);
  }
  side(p) { return _v.copy(p).sub(this.p).dot(this.n); }
  local(p, out) { return out.copy(p).applyMatrix4(this.srcInv); }
}

const FSQ = new THREE.BufferGeometry(); FSQ.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const fsCam = new THREE.Camera();
const fsVert = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,FSZ,1.);}';
export const fsMat = (frag, uniforms = {}, o = {}) => new THREE.ShaderMaterial({ vertexShader: fsVert.replace('FSZ', o.z ?? '0.'), fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o.m });

export class Engine {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, depth: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: location.hash.includes('shot') });
    r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.sortObjects = true; r.info.autoReset = false;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.setPixelRatio(1);
    this.gl = r.getContext(); const gl = this.gl;
    // winding flips when a view is seen through an odd number of mirrors
    this._ff = gl.frontFace.bind(gl); this._lastFF = gl.CCW; this.mirrored = false;
    gl.frontFace = m => { this._lastFF = m; this._ff(this.mirrored ? (m === gl.CW ? gl.CCW : gl.CW) : m); };
    this.cam = new THREE.PerspectiveCamera(68, 1, .05, 6000);
    this.pool = []; this.portals = []; this.scale = 1; this.samples = 4; this.stats = { portals: 0 };
    const S = (o) => new THREE.MeshBasicMaterial({ colorWrite: false, fog: false, side: THREE.DoubleSide, ...o });
    const st = { stencilWrite: true, stencilFuncMask: 255, stencilWriteMask: 255 };
    this.mMark = S({ ...st, depthTest: false, depthWrite: false, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
    this.mDepth = S({ ...st, depthTest: true, depthWrite: true, stencilFunc: THREE.EqualStencilFunc });
    this.mUnmark = S({ ...st, depthTest: false, depthWrite: false, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.DecrementStencilOp });
    this.mFar = fsMat('void main(){gl_FragColor=vec4(0.);}', {}, { z: '1.', m: { colorWrite: false, depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth, ...st, stencilFunc: THREE.EqualStencilFunc } });
    this.boxScene = new THREE.Scene(); this.boxScene.matrixWorldAutoUpdate = false; this.fsScene = new THREE.Scene(); this.fsq = new THREE.Mesh(FSQ, this.mFar); this.fsq.frustumCulled = false; this.fsScene.add(this.fsq);
    this.post = new Post(this);
  }
  resize(w, h, dpr) {
    this.css = [w, h]; this.dpr = dpr; const W = Math.round(w * dpr), H = Math.round(h * dpr);
    this.r.setSize(W, H, false); this.r.domElement.style.width = w + 'px'; this.r.domElement.style.height = h + 'px';
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.setScale(this.scale);
  }
  setScale(s) {
    this.scale = s; const [w, h] = this.css, W = Math.max(64, Math.round(w * this.dpr * s)), H = Math.max(64, Math.round(h * this.dpr * s));
    if (this.rt && this.rt.width === W && this.rt.height === H && this.rt.samples === this.samples) return;
    this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(W, H, { samples: this.samples, type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: true, generateMipmaps: false });
    this.post.resize(W, H);
  }
  _cam(level) { return this.pool[level] || (this.pool[level] = Object.assign(new THREE.PerspectiveCamera(), { matrixAutoUpdate: false, matrixWorldAutoUpdate: false })); }
  _setMirror(f) { if (f !== this.mirrored) { this.mirrored = f; this.gl.frontFace(this._lastFF); } }
  _drawBox(p, mat, cam, ref) { mat.stencilRef = ref; if (mat === this.mMark) mat.stencilFuncMask = 255; p.box.material = mat; this.boxScene.children.length = 0; this.boxScene.children.push(p.box); this.r.render(this.boxScene, cam); }
  _ndc(p, cam) { // conservative screen rectangle of a portal
    _vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); let x0 = 1, y0 = 1, x1 = -1, y1 = -1;
    for (const c of p.corners) { _v4.set(c.x, c.y, c.z, 1).applyMatrix4(_vp); if (_v4.w < .06) return [-1, -1, 1, 1]; const x = _v4.x / _v4.w, y = _v4.y / _v4.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return [Math.max(x0, -1), Math.max(y0, -1), Math.min(x1, 1), Math.min(y1, 1)];
  }
  _scissor(rc) {
    const W = this.rt.width, H = this.rt.height, x = Math.floor((rc[0] * .5 + .5) * W) - 1, y = Math.floor((rc[1] * .5 + .5) * H) - 1;
    this.rt.scissor.set(Math.max(0, x), Math.max(0, y), Math.ceil((rc[2] - rc[0]) * .5 * W) + 3, Math.ceil((rc[3] - rc[1]) * .5 * H) + 3); this.rt.scissorTest = !(rc[0] <= -1 && rc[1] <= -1 && rc[2] >= 1 && rc[3] >= 1); this.r.setRenderTarget(this.rt);
  }
  /** draw `world` from cam at stencil level; rc = visible NDC rectangle */
  view(world, cam, level, room, rc, via) {
    const r = this.r, sb = r.state.buffers.stencil, gl = this.gl; world.prepareView(cam, room, rc, level); const flip = cam.matrixWorld.determinant() < 0, eye = new V().setFromMatrixPosition(cam.matrixWorld);
    const list = [];
    if (level < 3) for (const p of world.portals) {
      if (p === via || level >= p.level || p.off) continue; if (!world.roomVisible(p.src.room)) continue; const o = p.open(); if (o <= .004) continue;
      const s = p.side(eye); if (s < -.02 || s > p.maxDist) continue; const q = this._ndc(p, cam); const R = [Math.max(q[0], rc[0]), Math.max(q[1], rc[1]), Math.min(q[2], rc[2]), Math.min(q[3], rc[3])];
      if (R[2] - R[0] < .004 || R[3] - R[1] < .004) continue; list.push({ p, R, s, a: (R[2] - R[0]) * (R[3] - R[1]) });
    }
    list.sort((a, b) => b.a - a.a); const max = level === 0 ? this.maxPortals ?? 3 : 1; if (list.length > max) list.length = max;
    world.livePortals = level === 0 ? list.map(l => l.p) : world.livePortals; this._setMirror(flip);
    for (const { p, R } of list) {
      this.stats.portals++; this._scissor(R); this.mMark.stencilRef = level; // mark: EQUAL level -> level+1 (replace writes ref, so go through increment)
      this.mMark.stencilZPass = THREE.IncrementStencilOp; this._drawOnce(p, cam, level);
      const c = this._cam(level + 1); c.matrixWorld.multiplyMatrices(p.M, cam.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.near = cam.near; c.far = cam.far; c.projectionMatrix.copy(this.baseProj); this._oblique(c, p, eye); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      p.before?.(p, level); this.view(p.dst.world, c, level + 1, p.dst.room, R, p.reflect ? p : p.twin); p.after?.(p, level);
      world.prepareView(cam, room, rc, level); this._setMirror(flip); this._scissor(R);
      this.mFar.stencilRef = level + 1; this.fsq.material = this.mFar; r.render(this.fsScene, fsCam);
      this._drawBox(p, this.mDepth, cam, level + 1); this._drawBox(p, this.mUnmark, cam, level + 1);
    }
    this._scissor(rc); world.beforeDraw?.(cam, level);
    if (level > 0) { sb.setTest(true); sb.setFunc(gl.EQUAL, level, 255); sb.setOp(gl.KEEP, gl.KEEP, gl.KEEP); sb.setMask(0); sb.setLocked(true); }
    r.render(world.scene, cam); sb.setLocked(false); if (level > 0) { sb.setTest(false); sb.setMask(255); }
  }
  _drawOnce(p, cam, level) { // front faces + the far side of the box, each pixel incremented at most once because of the EQUAL test
    this._drawBox(p, this.mMark, cam, level);
  }
  _oblique(c, p, eye) {
    if (p.side(eye) < .12 || p.noClip) return; // hugging the plane: the regular near plane is safer
    _pl.setFromNormalAndCoplanarPoint(p.dn, _v.copy(p.dp).addScaledVector(p.dn, -.012)).applyMatrix4(c.matrixWorldInverse); const e = c.projectionMatrix.elements;
    _q4.set((Math.sign(_pl.normal.x) + e[8]) / e[0], (Math.sign(_pl.normal.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); _v4.set(_pl.normal.x, _pl.normal.y, _pl.normal.z, _pl.constant); _v4.multiplyScalar(2 / _v4.dot(_q4)); e[2] = _v4.x; e[6] = _v4.y; e[10] = _v4.z + 1; e[14] = _v4.w;
  }
  frame(world, room, dt, fx) {
    const r = this.r; r.info.reset(); this.stats.portals = 0; this.baseProj = this.cam.projectionMatrix.clone();
    this.rt.scissorTest = false; r.setRenderTarget(this.rt); r.setClearColor(0, 1); r.clear(true, true, true);
    this.view(world, this.cam, 0, room, [-1, -1, 1, 1], null); this._setMirror(false); this.rt.scissorTest = false; r.setRenderTarget(null);
    this.stats.calls = r.info.render.calls; this.stats.tris = r.info.render.triangles; this.post.run(dt, fx);
  }
  blit(mat, rt) { this.fsq.material = mat; this.r.setRenderTarget(rt); this.r.render(this.fsScene, fsCam); }
}

/** two-way opening. a,b: {world, frame, room}; both frames face into their own room */
export function link(a, b, o = {}) {
  const p = new Portal({ src: a, dst: b, ...o }), q = new Portal({ src: b, dst: a, ...o, ...(o.back || {}) }); p.twin = q; q.twin = p; a.world.portals.push(p); if (!o.oneWay) b.world.portals.push(q); return [p, q];
}
class Post {
  constructor(e) {
    this.e = e; const T = { value: null }; this.bl = [];
    this.down = fsMat(`uniform sampler2D t;uniform vec2 px;uniform float first;varying vec2 vUv;vec3 s(vec2 o){vec3 c=texture2D(t,vUv+o*px).rgb;return first>.5?min(c,vec3(60.)):c;}
void main(){vec3 a=s(vec2(-1,-1)),b=s(vec2(1,-1)),c=s(vec2(-1,1)),d=s(vec2(1,1)),m=s(vec2(0));vec3 r=(a+b+c+d)*.125+m*.5;if(first>.5){float l=max(r.r,max(r.g,r.b));r*=1./(1.+l*.02);}gl_FragColor=vec4(r,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = fsMat(`uniform sampler2D t;uniform vec2 px;uniform float k;varying vec2 vUv;vec3 s(vec2 o){return texture2D(t,vUv+o*px).rgb;}
void main(){vec3 r=s(vec2(0))*.25+(s(vec2(1,0))+s(vec2(-1,0))+s(vec2(0,1))+s(vec2(0,-1)))*.125+(s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)))*.0625;gl_FragColor=vec4(r*k,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { m: { blending: THREE.AdditiveBlending, transparent: true } });
    this.adapt = fsMat(`uniform sampler2D t,p;uniform vec4 a;varying vec2 vUv;void main(){float s=0.,w=0.;for(int y=0;y<7;y++)for(int x=0;x<11;x++){vec2 u=(vec2(x,y)+.5)/vec2(11.,7.);vec3 c=min(texture2D(t,u).rgb,vec3(6.));float k=1.-.55*length(u-.5);s+=log(max(dot(c,vec3(.2126,.7152,.0722)),2e-3))*k;w+=k;}
float l=exp(s/w);float tgt=clamp(a.y/pow(l,a.w),a.z*.25,a.z*4.);float o=texture2D(p,vec2(.5)).r;gl_FragColor=vec4(o<=0.?tgt:mix(o,tgt,a.x));}`, { t: { value: null }, p: { value: null }, a: { value: new THREE.Vector4(1, .2, 1, .75) } });
    const o = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }; this.ex = [new THREE.WebGLRenderTarget(1, 1, o), new THREE.WebGLRenderTarget(1, 1, o)]; this.first = true;
    this.fin = fsMat(`${COMMON}
uniform sampler2D t,b,x;uniform vec2 px;uniform float time,expo,flipX,under,fade,grain,sharp;uniform vec3 fadeC;varying vec2 vUv;
vec3 agx(vec3 v){ // AgX with a restrained photographic look
 const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
 v=m*v;v=clamp(log2(max(v,1e-10)),-12.47393,4.026069);v=(v+12.47393)/16.5;vec3 q=v*v,z=q*q;v=15.5*z*q-40.14*z*v+31.96*z-6.868*q*v+.4298*q+.1191*v-.00232;
 float l=dot(v,vec3(.2126,.7152,.0722));v=pow(max(v,0.),vec3(1.07));v=l+(v-l)*1.12;
 const mat3 n=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return max(n*v,0.);}
void main(){vec2 u=vUv;if(flipX<0.)u.x=1.-u.x;vec2 c=u-.5;
 if(under>0.){u+=under*vec2(sin(u.y*13.+time*1.1),cos(u.x*11.+time*.9))*.0011;}
 float r2=dot(c,c);vec2 ca=c*r2*.0032;vec3 col=vec3(texture2D(t,u-ca).r,texture2D(t,u).g,texture2D(t,u+ca).b);
 if(sharp>0.){vec3 n=texture2D(t,u+vec2(px.x,0)).rgb+texture2D(t,u-vec2(px.x,0)).rgb+texture2D(t,u+vec2(0,px.y)).rgb+texture2D(t,u-vec2(0,px.y)).rgb;float lc=lum(col),ln=lum(n)*.25;float k=clamp((lc-ln)/(max(lc,ln)+.02),-.22,.22);col*=1.+k*sharp;}
 vec3 bl=texture2D(b,u).rgb;col=mix(col,bl,.055);float e=texture2D(x,vec2(.5)).r*expo;col*=e;col*=1.-r2*.42;
 col=agx(col);float g=hash(gl_FragCoord.xy+fract(time)*vec2(91.7,37.3))-.5;col+=g*grain*(1.-lum(col)*.6);
 col=mix(col,fadeC,fade);gl_FragColor=vec4(col+(hash(gl_FragCoord.yx*1.3+time)-.5)/255.,1.);}`,
      { t: { value: null }, b: { value: null }, x: { value: null }, px: { value: new THREE.Vector2() }, time: { value: 0 }, expo: { value: 1 }, flipX: { value: 1 }, under: { value: 0 }, fade: { value: 0 }, fadeC: { value: new THREE.Color(0, 0, 0) }, grain: { value: .022 }, sharp: { value: .45 } });
  }
  resize(W, H) {
    this.bl.forEach(b => b.dispose()); this.bl = []; let w = W, h = H;
    for (let i = 0; i < 6; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.bl.push(new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false })); }
  }
  run(dt, fx) {
    const e = this.e, src = e.rt.texture, B = this.bl; let t = src, tw = e.rt.width, th = e.rt.height;
    B.forEach((b, i) => { const u = this.down.uniforms; u.t.value = t; u.px.value.set(1 / tw, 1 / th); u.first.value = i ? 0 : 1; e.blit(this.down, b); t = b.texture; tw = b.width; th = b.height; });
    const a = this.adapt.uniforms, [p, q] = this.ex; a.t.value = B[4].texture; a.p.value = p.texture; a.a.value.set(this.first || fx.snap ? 1 : 1 - Math.exp(-dt * 1.6), fx.key ?? .16, fx.base ?? 1, fx.power ?? .72); if (this.first) { e.r.setRenderTarget(p); e.r.setClearColor(0, 0); e.r.clear(); this.first = false; } e.blit(this.adapt, q); this.ex.reverse();
    for (let i = B.length - 1; i > 0; i--) { const u = this.up.uniforms; u.t.value = B[i].texture; u.px.value.set(1 / B[i].width, 1 / B[i].height); u.k.value = .82; e.blit(this.up, B[i - 1]); }
    const f = this.fin.uniforms; f.t.value = src; f.b.value = B[0].texture; f.x.value = q.texture; f.px.value.set(1 / e.rt.width, 1 / e.rt.height); f.time.value = fx.time % 61; f.expo.value = fx.expo ?? 1; f.under.value = fx.under || 0; f.fade.value = fx.fade || 0; f.grain.value = fx.grain ?? .02; e.blit(this.fin, null);
  }
}
