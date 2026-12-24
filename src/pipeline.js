import * as THREE from '../vendor/three.module.min.js';
import { FULL_VS, SKY_LUT_FS, VOLUME_FS } from './sky.js';
import { NEARVOL_FS, COMPOSITE_FS } from './fx.js';

const F16 = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
const GL3 = { glslVersion: THREE.GLSL3 }, H = `precision highp float; precision highp sampler2D; in vec2 vUv; out vec4 o;\n`;

const TAA_FS = /* glsl */`${H}
uniform sampler2D tCur,tHist,tDepth; uniform mat4 uInvR,uPrevVPu; uniform vec3 uCamDelta; uniform vec2 uResI,uResO,uJit; uniform float uLogC,uReset,uAlpha;
vec3 toY(vec3 c){ c=c/(1.+max(c.r,max(c.g,c.b))); return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25))); }
vec3 toRGB(vec3 c){ float t=c.x-c.z; vec3 r=vec3(t+c.y,c.x+c.z,t-c.y); r=max(r,0.); return r/max(1.-max(r.r,max(r.g,r.b)),1.6e-5); }
vec3 hist(vec2 uv){ vec2 p=uv*uResO, c=floor(p-.5)+.5, f=p-c, w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w12=w1+w2, a=(c-1.)/uResO, b=(c+w2/w12)/uResO, d=(c+2.)/uResO;
  vec3 r=texture(tHist,vec2(b.x,a.y)).rgb*w12.x*w0.y+texture(tHist,vec2(a.x,b.y)).rgb*w0.x*w12.y+texture(tHist,b).rgb*w12.x*w12.y+texture(tHist,vec2(d.x,b.y)).rgb*w3.x*w12.y+texture(tHist,vec2(b.x,d.y)).rgb*w12.x*w3.y; float s=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y; return max(r/s,0.); }
void main(){ vec2 p=vUv*uResI+uJit; ivec2 c=ivec2(floor(p)), mx=ivec2(uResI)-1; vec3 m1=vec3(0.),m2=vec3(0.),s=vec3(0.),mn=vec3(1e9),mxx=vec3(-1e9); float ws=0., best=0., dmin=1.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 q=clamp(c+ivec2(x,y),ivec2(0),mx); vec3 k=toY(min(texelFetch(tCur,q,0).rgb,vec3(6e4))); vec2 d=vec2(q)+.5-p; float w=exp(-2.6*dot(d,d)); s+=k*w; ws+=w; best=max(best,w); m1+=k; m2+=k*k; mn=min(mn,k); mxx=max(mxx,k); dmin=min(dmin,texelFetch(tDepth,q,0).r); }
  vec3 cur=s/ws; m1/=9.; vec3 sg=sqrt(max(m2/9.-m1*m1,0.)); 
  vec4 r=uInvR*vec4(vUv*2.-1.,1.,1.); vec3 v=r.xyz/r.w; float w=exp2(dmin/uLogC)-1.; vec4 fc=uInvR*vec4(0.,0.,1.,1.); vec3 f=normalize(fc.xyz); vec3 rel=v*(w/dot(v,f)); vec4 pc=uPrevVPu*vec4(rel+(w>2e5?vec3(0.):uCamDelta),1.); vec2 pu=pc.xy/pc.w*.5+.5;
  float a=1.; vec3 h=cur; if(uReset<.5&&pc.w>0.&&all(greaterThan(pu,vec2(0.)))&&all(lessThan(pu,vec2(1.)))){ h=toY(hist(pu)); float vel=length((pu-vUv)*uResO); float g=mix(1.45,.95,clamp(vel/24.,0.,1.)); vec3 lo=max(m1-sg*g,mn), hi=min(m1+sg*g,mxx); vec3 cc=(lo+hi)*.5, e=(hi-lo)*.5+1e-5, d=h-cc, t=abs(d/e); float k=max(t.x,max(t.y,t.z)); if(k>1.) h=cc+d/k;
    a=uAlpha*mix(.35,1.35,best)*(1.+min(vel*.02,.6)); a=clamp(a+.12*clamp(k-1.5,0.,1.),.02,1.); }
  o=vec4(toRGB(mix(h,cur,a)),1.); }`;
const DOWN_FS = /* glsl */`${H} uniform sampler2D tA; uniform vec2 uTx; uniform float uFirst; vec3 g(vec2 d){ return min(textureLod(tA,vUv+d*uTx,0.).rgb,vec3(3e4)); } 
void main(){ vec3 e=g(vec2(0)), a=g(vec2(-1,-1)),b=g(vec2(1,-1)),c=g(vec2(-1,1)),d=g(vec2(1,1)); vec3 k=(g(vec2(-2,-2))+g(vec2(2,-2))+g(vec2(-2,2))+g(vec2(2,2)))*.03125+(g(vec2(0,-2))+g(vec2(-2,0))+g(vec2(2,0))+g(vec2(0,2)))*.0625+e*.125+(a+b+c+d)*.125; if(uFirst>.5) k/=1.+max(k.r,max(k.g,k.b))*.004; o=vec4(k,1.); }`;
const UP_FS = /* glsl */`${H} uniform sampler2D tA,tB; uniform vec2 uTx; uniform float uW; void main(){ vec3 s=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ float w=(x==0?2.:1.)*(y==0?2.:1.)/16.; s+=textureLod(tA,vUv+vec2(x,y)*uTx,0.).rgb*w; } o=vec4(texture(tB,vUv).rgb+s*uW,1.); }`;
const EXPO_FS = /* glsl */`${H} uniform sampler2D tA,tPrev; uniform float uDt,uReset; void main(){ float s=0.,w=0.; for(int y=0;y<9;y++) for(int x=0;x<12;x++){ vec2 u=(vec2(x,y)+.5)/vec2(12.,9.); vec2 c=(u-vec2(.5,.45))*vec2(1.,1.15); float k=exp(-dot(c,c)*3.2); float l=dot(textureLod(tA,u,0.).rgb,vec3(.2126,.7152,.0722)); s+=log2(max(l,1e-4))*k; w+=k; }
  float L=exp2(s/w); float p=texelFetch(tPrev,ivec2(0),0).r; if(uReset>.5||!(p>0.)) p=L; float t=L>p?.55:1.5; float a=exp2(mix(log2(L),log2(p),exp(-uDt/t))); o=vec4(a,L,0.,1.); }`;
const FINAL_FS = /* glsl */`${H} uniform sampler2D tA,tBloom,tExp; uniform vec2 uResO; uniform float uTime,uShock,uFade,uEV; uniform vec2 uDaze; 
vec3 aces(vec3 c){ c=vec3(dot(c,vec3(.59719,.35458,.04823)),dot(c,vec3(.076,.90834,.01566)),dot(c,vec3(.0284,.13383,.83777))); c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(vec3(dot(c,vec3(1.60475,-.53108,-.07367)),dot(c,vec3(-.10208,1.10813,-.00605)),dot(c,vec3(-.00327,-.07276,1.07602))),0.,1.); }
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 tm(vec3 c){ return c/(1.+dot(c,vec3(.33))); }
void main(){ vec2 t=1./uResO, c=vUv-.5; vec3 e=texture(tA,vUv).rgb; if(uShock>.01){ vec2 k=c*uShock*.012; e.r=texture(tA,vUv+k).r; e.b=texture(tA,vUv-k).b; }
  float L=texelFetch(tExp,ivec2(0),0).r; float ex=.190/max(L,.0016)*pow(clamp(L/.55,.01,6.),L<.55?.34:.22)*uEV; 
  vec3 n=texture(tA,vUv+vec2(0.,t.y)).rgb,s=texture(tA,vUv-vec2(0.,t.y)).rgb,w=texture(tA,vUv-vec2(t.x,0.)).rgb,r=texture(tA,vUv+vec2(t.x,0.)).rgb; vec3 a=tm(e*ex), bl=(tm(n*ex)+tm(s*ex)+tm(w*ex)+tm(r*ex))*.25; vec3 lo=min(a,min(tm(n*ex),min(tm(s*ex),min(tm(w*ex),tm(r*ex))))), hi=max(a,max(tm(n*ex),max(tm(s*ex),max(tm(w*ex),tm(r*ex))))); a=clamp(a+(a-bl)*.55,lo*.9,hi*1.06); a=a/max(1.-dot(a,vec3(.33)),.01);
  vec3 b=texture(tBloom,vUv).rgb*ex; float dz=uDaze.x, beat=pow(.5+.5*sin(uTime*6.9),6.);
  if(dz>.01){ vec2 k=vec2(sin(uTime*1.7)*.020+.010,cos(uTime*1.1)*.007)*dz; vec3 g=texture(tA,vUv+k).rgb*ex, g2=texture(tA,vUv-k*.7).rgb*ex; a=mix(a,mix(g,g2,.5),.62*min(1.,dz*1.3)); a=mix(a,b,.34*dz*smoothstep(.05,.55,length(c))+.10*dz); } // eyes that no longer agree
  vec3 col=mix(a,b,.045)+b*.012; col*=1.-dot(c,c)*(.42+dz*(1.5+.7*beat)); col=aces(col*1.05);
  float l=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(l),col,1.06-.42*dz); col=pow(col,vec3(1./2.2)); col+=(h(gl_FragCoord.xy+fract(uTime)*311.)-.5)*(.012+.010*(1.-l)); if(uDaze.y>.005){ float w=(1.-uDaze.y)*.62; float y=abs(c.y+.05*c.x*c.x*sign(c.y)); col*=smoothstep(w+.10,w-.06,y)*(1.-.35*uDaze.y); } o=vec4(col*uFade,1.); }`;

export class Frustum { // camera-relative, no far plane
  constructor() { this.p = new Float64Array(20); }
  set(m) { const e = m.elements, P = this.p; [[1, 0], [-1, 0], [1, 1], [-1, 1]].forEach(([s, r], i) => { const a = e[3] + s * e[r], b = e[7] + s * e[4 + r], c = e[11] + s * e[8 + r], d = e[15] + s * e[12 + r], l = Math.hypot(a, b, c); P[i * 4] = a / l; P[i * 4 + 1] = b / l; P[i * 4 + 2] = c / l; P[i * 4 + 3] = d / l; }); }
  sphereRel(x, y, z, r) { const P = this.p; for (let i = 0; i < 16; i += 4) if (P[i] * x + P[i + 1] * y + P[i + 2] * z + P[i + 3] < -r) return false; return true; }
}

export class Pipeline {
  constructor(renderer, shared, q, tVol) {
    this.r = renderer; this.S = shared; this.q = q; this.dyn = 1; this.frame = 0; this.reset = 2; this.cam = new THREE.Camera(); this.scene = new THREE.Scene();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.fsq = new THREE.Mesh(g); this.fsq.frustumCulled = false; this.scene.add(this.fsq);
    const V = v => ({ value: v }), pass = (fs, u, d = {}) => new THREE.RawShaderMaterial({ ...GL3, vertexShader: FULL_VS, fragmentShader: fs, uniforms: u, defines: d, depthTest: false, depthWrite: false });
    this.m = {
      lut: pass(SKY_LUT_FS, { uSunDir: shared.uSunDir }),
      vol: pass(VOLUME_FS, { ...shared, tHist: V(null), uRes: V(new THREE.Vector2()), uBlend: V(1) }, { CSTEPS: q.cloud, PSTEPS: q.plume }),
      near: pass(NEARVOL_FS, { ...shared, tHist: V(null), uBlend: V(1) }, { NSTEPS: q.dust }),
      comp: pass(COMPOSITE_FS, { ...shared, tScene: V(null), tNear: V(null), uResV: V(new THREE.Vector2()) }),
      taa: pass(TAA_FS, { tCur: V(null), tHist: V(null), tDepth: shared.tDepth, uInvR: shared.uInvR, uPrevVPu: V(new THREE.Matrix4()), uCamDelta: V(new THREE.Vector3()), uResI: shared.uResI, uResO: V(new THREE.Vector2()), uJit: V(new THREE.Vector2()), uLogC: shared.uLogC, uReset: V(1), uAlpha: V(.10) }),
      down: pass(DOWN_FS, { tA: V(null), uTx: V(new THREE.Vector2()), uFirst: V(0) }), up: pass(UP_FS, { tA: V(null), tB: V(null), uTx: V(new THREE.Vector2()), uW: V(1) }),
      expo: pass(EXPO_FS, { tA: V(null), tPrev: V(null), uDt: V(.016), uReset: V(1) }), final: pass(FINAL_FS, { tA: V(null), tBloom: V(null), tExp: V(null), uResO: V(new THREE.Vector2()), uTime: shared.uTime, uShock: V(0), uFade: V(0), uEV: V(1), uDaze: V(new THREE.Vector2()) }),
    };
    this.lut = new THREE.WebGLRenderTarget(256, 128, { ...F16, wrapS: THREE.RepeatWrapping }); shared.tSky.value = this.lut.texture; this.quad(this.m.lut, this.lut);
    this.exp = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { ...F16, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    // three cascades side by side in one depth atlas with hardware comparison
    const s = q.shadow, dt = new THREE.DepthTexture(s * 3, s, THREE.UnsignedIntType); dt.compareFunction = THREE.LessEqualCompare; dt.minFilter = dt.magFilter = THREE.LinearFilter; this.sh = new THREE.WebGLRenderTarget(s * 3, s, { depthTexture: dt, depthBuffer: true, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); shared.tShadow.value = dt;
    this.shadowU = { uVP: V(new THREE.Matrix4()), uLDir: V(new THREE.Vector3()) }; this.casc = [0, 1, 2].map(() => ({ m: new THREE.Matrix4(), cam: new THREE.Vector3(), age: 1e9, L: new THREE.Vector3() })); this.P = new THREE.Matrix4(); this.R = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.prevVP = new THREE.Matrix4(); this.prevCam = new THREE.Vector3(); this.fr = new Frustum();
  }
  dispose() { [this.main, this.comp, ...(this.vols || []), ...(this.nears || []), ...(this.hist || []), ...(this.bloom || []), ...(this.ups || []), ...this.exp, this.lut, this.sh].forEach(t => { t?.depthTexture?.dispose(); t?.dispose(); }); Object.values(this.m).forEach(m => m.dispose()); }
  quad(mat, rt) { this.fsq.material = mat; this.r.setRenderTarget(rt); this.r.render(this.scene, this.cam); }
  resize(w, h, dpr) { this.css = [w, h, dpr]; const o = Math.min(dpr, this.q.out), W = this.W = Math.max(2, Math.round(w * o)), Hh = this.H = Math.max(2, Math.round(h * o)); this.r.setPixelRatio(1); this.r.setSize(W, Hh, false); [this.hist, this.bloom, this.ups].forEach(a => a?.forEach(t => t.dispose()));
    this.hist = [0, 1].map(() => new THREE.WebGLRenderTarget(W, Hh, F16)); this.bloom = []; let a = W, b = Hh; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.bloom.push(new THREE.WebGLRenderTarget(a, b, F16)); } this.ups = this.bloom.slice(0, 5).map(t => new THREE.WebGLRenderTarget(t.width, t.height, F16)); this.internal(); }
  internal() { const [w, h] = this.css, k = this.q.scale * this.dyn, a = Math.max(2, Math.round(w * k)), b = Math.max(2, Math.round(h * k)); if (this.main && this.main.width === a && this.main.height === b) return; [this.main, this.comp, ...(this.vols || []), ...(this.nears || [])].forEach(t => { t?.depthTexture?.dispose(); t?.dispose(); });
    const d = new THREE.DepthTexture(a, b, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; this.main = new THREE.WebGLRenderTarget(a, b, { ...F16, depthBuffer: true, depthTexture: d }); this.comp = new THREE.WebGLRenderTarget(a, b, F16); const v = this.q.vol, x = Math.ceil(a / v), y = Math.ceil(b / v); this.vols = [0, 1].map(() => new THREE.WebGLRenderTarget(x, y, F16)); this.nears = [0, 1].map(() => new THREE.WebGLRenderTarget(x, y, F16));
    this.S.tDepth.value = d; this.S.uResI.value.set(a, b); this.volReset = 2; }
  // camera set-up: rotation-only matrices, everything downstream is camera-relative
  camera(cam, quat, fovY, aspect) { const S = this.S; this.camPos = cam; this.R.makeRotationFromQuaternion(quat.clone().invert()); const f = 1 / Math.tan(fovY / 2); this.P.set(f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, 0, 0, 0, 0, -1, 0); this.P.elements[10] = 1; // z is replaced by the logarithmic depth
    this.vp.multiplyMatrices(this.P, this.R); this.fr.set(this.vp); const n = this.frame % 16, hal = (i, b) => { let f = 1, r = 0; i++; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }; this.jx = hal(n, 2) - .5; this.jy = hal(n, 3) - .5;
    const j = S.uVP.value.copy(this.vp).elements, a = 2 * this.jx / this.main.width, b = 2 * this.jy / this.main.height; for (let c = 0; c < 4; c++) { j[c * 4] += a * j[c * 4 + 3]; j[c * 4 + 1] += b * j[c * 4 + 3]; }
    // inverse of the xy/w part: maps (ndc.xy,1,1) to a world direction
    const m = new THREE.Matrix4().makeRotationFromQuaternion(quat), k = new THREE.Matrix4().set(aspect / f, 0, 0, 0, 0, 1 / f, 0, 0, 0, 0, 0, -1, 0, 0, 0, 1); S.uInvR.value.multiplyMatrices(m, k); S.uCam.value.copy(cam); }
  shadowPlan(sim, moving) { const c = this.casc, f = this.frame, ev = sim.running && sim.t > -4; c.forEach(k => k.age++); const L = this.keyDir, far = i => c[i].cam.distanceTo(this.camPos) > sim.shR[i] * [.02, .04, .09][i], turned = i => c[i].L.distanceTo(L) > .006; sim.shDirty[0] = c[0].age >= 1; sim.shDirty[1] = c[1].age >= (ev ? 2 : 3) || turned(1); sim.shDirty[2] = c[2].age > 9999 || (c[2].age >= (ev ? 4 : 6) && f % 2 && (far(2) || turned(2) || ev || c[2].age > 240)); if (this.reset || c[2].cam.distanceTo(this.camPos) > sim.shR[2] * .3) sim.shDirty.fill(true); }
  shadows(sim, scenes) {
    const S = this.S, L = this.keyDir, n = this.q.shadow, r = this.r, U = this.shadowU, up = Math.abs(L.y) > .97 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), X = new THREE.Vector3().crossVectors(up, L).normalize(), Y = new THREE.Vector3().crossVectors(L, X), cp = this.camPos, main = S.uVP;
    r.setRenderTarget(this.sh); for (let i = 0; i < 3; i++) {
      const k = this.casc[i], w = sim.shR[i] * (i ? 1.03 : 1.06), rz = w + (i < 2 ? 70 : 420), tx = 2 * w / n; if (sim.shDirty[i]) {
        const a = cp.dot(X), b = cp.dot(Y), ox = Math.round(a / tx) * tx - a, oy = Math.round(b / tx) * tx - b; k.m.set(X.x / w, X.y / w, X.z / w, -ox / w, Y.x / w, Y.y / w, Y.z / w, -oy / w, -L.x / rz, -L.y / rz, -L.z / rz, 0, 0, 0, 0, 1); k.cam.copy(cp); k.L.copy(L); k.age = 0; k.w = w; k.rz = rz;
        U.uVP.value.copy(k.m); U.uLDir.value.copy(L); this.sh.viewport.set(i * n, 0, n, n); this.sh.scissor.set(i * n, 0, n, n); this.sh.scissorTest = true; r.setRenderTarget(this.sh); r.clear(true, true, false); r.render(scenes.shadow[i], this.cam);
      }
      const bias = [.03, .10, .55][i] / (2 * k.rz), M = S.uSM.value[i].makeTranslation(cp.x - k.cam.x, cp.y - k.cam.y, cp.z - k.cam.z).premultiply(k.m); M.premultiply(new THREE.Matrix4().set(.5 / 3, 0, 0, (i + .5) / 3, 0, .5, 0, .5, 0, 0, .5, .5 - bias, 0, 0, 0, 1)); S.uSC.value[i].set([.02, .06, .35][i], [.075, .17, .9][i] / (2 * k.w), 0, sim.shR[i]);
    }
    this.sh.scissorTest = false;
  }
  render(sim, scenes, dt, opt) {
    const S = this.S, r = this.r, M = this.m, f = this.frame, i0 = f & 1, i1 = 1 - i0, ev = sim.running && sim.t > -5; S.uFrame.value = f; const pr = S.uPrevR.value.copy(this.prevVP), vr = this.volReset > 0 || this.reset > 0; this.volN = vr ? 1 : (this.volN || 0) + 1;
    this.shadows(sim, scenes);
    // distant volumes
    M.vol.uniforms.tHist.value = this.vols[i1].texture; M.vol.uniforms.uBlend.value = Math.max(ev ? .15 : .08, 1 / this.volN); this.quad(M.vol, this.vols[i0]); S.tVolRT.value = this.vols[i0].texture;
    // main pass
    r.setRenderTarget(this.main); r.clear(true, true, false); r.render(scenes.main, this.cam); this.calls = r.info.render.calls; this.tris = r.info.render.triangles;
    // near volumes, composite, particles
    M.near.uniforms.tHist.value = this.nears[i1].texture; M.near.uniforms.uBlend.value = Math.max(ev ? .22 : .10, 1 / this.volN); this.quad(M.near, this.nears[i0]); const c = M.comp.uniforms; c.tScene.value = this.main.texture; c.tNear.value = this.nears[i0].texture; c.uResV.value.set(this.nears[0].width, this.nears[0].height); this.quad(M.comp, this.comp); r.setRenderTarget(this.comp); r.render(scenes.fx, this.cam);
    // temporal resolve to output resolution
    const t = M.taa.uniforms; t.tCur.value = this.comp.texture; t.tHist.value = this.hist[i1].texture; t.uPrevVPu.value.copy(this.prevVP); t.uCamDelta.value.copy(this.camPos).sub(this.prevCam); t.uResO.value.set(this.W, this.H); t.uJit.value.set(this.jx, this.jy); t.uReset.value = this.reset > 0 ? 1 : 0; t.uAlpha.value = opt.alpha ?? (ev ? .14 : .09); this.quad(M.taa, this.hist[i0]);
    // bloom and eye adaptation
    let src = this.hist[i0]; const d = M.down.uniforms; this.bloom.forEach((b, i) => { d.tA.value = src.texture; d.uTx.value.set(1 / src.width, 1 / src.height); d.uFirst.value = i ? 0 : 1; this.quad(M.down, b); src = b; }); const u = M.up.uniforms; let up = this.bloom[5]; for (let i = 4; i >= 0; i--) { u.tA.value = up.texture; u.tB.value = this.bloom[i].texture; u.uTx.value.set(1 / up.width, 1 / up.height); u.uW.value = 1.0; this.quad(M.up, this.ups[i]); up = this.ups[i]; }
    const e = M.expo.uniforms; e.tA.value = this.bloom[4].texture; e.tPrev.value = this.exp[i1].texture; e.uDt.value = Math.min(dt, .1); e.uReset.value = this.reset > 0 ? 1 : 0; this.quad(M.expo, this.exp[i0]);
    const z = M.final.uniforms; z.tA.value = this.hist[i0].texture; z.tBloom.value = up.texture; z.tExp.value = this.exp[i0].texture; z.uResO.value.set(this.W, this.H); z.uShock.value = opt.shock || 0; z.uDaze.value.set(opt.daze || 0, opt.lid || 0); z.uFade.value = opt.fade ?? 1; z.uEV.value = opt.ev ?? 1; this.quad(M.final, null);
    this.prevVP.copy(this.vp); this.prevCam.copy(this.camPos); this.frame++; if (this.reset) this.reset--; if (this.volReset) this.volReset--;
  }
}

// Holds the target frame time by moving internal resolution first; reacts fast to overload, slowly to headroom.
export class Governor {
  constructor(p) { this.p = p; this.ema = 16; this.hold = 0; this.good = 0; this.target = 16.7; this.on = true; this.penalty = 1; }
  frame(ms) { if (ms > 1500) return; this.ema += (Math.min(ms, 120) - this.ema) * (ms > 60 ? .3 : .08); this.hold -= ms; if (!this.on || this.hold > 0) return; const p = this.p; if (this.ema > this.target * 1.17 && p.dyn > .56) { p.dyn = Math.max(.56, p.dyn * (this.ema > this.target * 1.6 ? .82 : .92)); p.internal(); this.hold = 1200; this.good = 0; this.penalty = Math.min(8, this.penalty * 1.6); } else if (this.ema < this.target * 1.05 && p.dyn < 1) { this.good += ms; if (this.good > 5000 * this.penalty) { p.dyn = Math.min(1, p.dyn * 1.06); p.internal(); this.hold = 1500; this.good = 0; } } else this.good = 0; }
}
