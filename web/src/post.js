// HDR frame: MSAA scene -> airlight around lamps (humid night) -> bloom -> eye adaptation -> film response, grain, vignette.
import * as T from '../vendor/three.module.js';
import { U } from './shading.js';
const VS = `precision highp float; in vec3 position; out vec2 v; void main(){ v = position.xy*.5+.5; gl_Position = vec4(position.xy, 0., 1.); }`;
const H = `precision highp float; precision highp sampler2D; in vec2 v; out vec4 o; float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }\n`;
export const NLAMP = 14;
export class Post {
  constructor(r, q) {
    this.r = r; this.q = q; this.cam = new T.Camera(); this.tri = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))); this.tri.frustumCulled = false;
    const mk = (fs, u, D = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: H + fs, uniforms: u, defines: D, depthTest: false, depthWrite: false });
    this.uL = { value: [...Array(NLAMP)].map(() => new T.Vector4()) }; this.uLC = { value: [...Array(NLAMP)].map(() => new T.Vector4()) };
    this.mFog = mk(`uniform sampler2D t; uniform mat4 uIV; uniform vec3 uC; uniform vec4 uL[${NLAMP}], uLC[${NLAMP}]; uniform float uK; uniform float uT;
void main(){ float z = texture(t, v).a; if (z <= 0.) z = 400.; vec4 q = uIV*vec4(v*2.-1., 1., 1.); vec3 d = q.xyz/q.w-uC; float cz = length(d); d /= cz; float D = min(z*1.06, 160.); vec3 c = vec3(0.);
  for (int i=0;i<${NLAMP};i++){ float w = uLC[i].a; if (w <= 0.) continue; vec3 L = uL[i].xyz-uC; float b = dot(L, d), h2 = max(dot(L, L)-b*b, uL[i].w*uL[i].w), h = sqrt(h2); float s = (atan((D-b)/h)+atan(b/h))/h; vec3 m = uC+d*clamp(b, 0., D); float dn = uL[i].y-m.y; float cone = mix(1., smoothstep(-.4, 1.2, dn/(length(uL[i].xyz-m)+.3)), step(1.5, w)); c += uLC[i].rgb*max(s, 0.)*cone; }
  o = vec4(c*uK, log2(max(z, .05))); }`, { t: { value: null }, uIV: { value: new T.Matrix4() }, uC: { value: new T.Vector3() }, uL: this.uL, uLC: this.uLC, uK: { value: .0030 }, uT: U.uTime });
    this.mDown = mk(`uniform sampler2D t; uniform vec2 p; uniform float k; vec3 S(vec2 d){ return min(texture(t, v+d*p).rgb, vec3(60.)); }
void main(){ vec3 a = S(vec2(-1,-1)), b = S(vec2(1,-1)), c = S(vec2(-1,1)), d = S(vec2(1,1)), e = S(vec2(0)); vec3 f = (S(vec2(-2,-2))+S(vec2(2,-2))+S(vec2(-2,2))+S(vec2(2,2)))*.03125, g = (S(vec2(0,-2))+S(vec2(0,2))+S(vec2(-2,0))+S(vec2(2,0)))*.0625;
  if (k > .5) { float wa = 1./(1.+lum(a)), wb = 1./(1.+lum(b)), wc = 1./(1.+lum(c)), wd = 1./(1.+lum(d)); o = vec4((a*wa+b*wb+c*wc+d*wd)/(wa+wb+wc+wd), 1.); } else o = vec4((a+b+c+d)*.125+e*.125+f+g, 1.); }`, { t: { value: null }, p: { value: new T.Vector2() }, k: { value: 0 } });
    this.mUp = mk(`uniform sampler2D t, u; uniform vec2 p; uniform float w; void main(){ vec3 s = texture(u, v).rgb*4.; for (int x=-1;x<=1;x++) for (int y=-1;y<=1;y++) if (x!=0||y!=0) s += texture(u, v+vec2(x,y)*p).rgb*(x==0||y==0?2.:1.); o = vec4(mix(texture(t, v).rgb, s/16., w), 1.); }`, { t: { value: null }, u: { value: null }, p: { value: new T.Vector2() }, w: { value: .6 } });
    this.mLum = mk(`uniform sampler2D t, h; uniform float dt; uniform vec2 rg; void main(){ float s = 0., w = 0.; for (int i=0;i<8;i++) for (int j=0;j<6;j++){ vec2 p = (vec2(i,j)+.5)/vec2(8.,6.); float k = exp(-dot((p-vec2(.5,.46))*vec2(1.6,1.9), (p-vec2(.5,.46))*vec2(1.6,1.9))*2.); s += log2(max(lum(texture(t, p).rgb), .0006))*k; w += k; } float L = clamp(s/w, rg.x, rg.y); float q = texture(h, vec2(.5)).r; if (!(q > -30. && q < 30.)) q = L; float sp = L > q ? 2.2 : .8; o = vec4(mix(q, L, 1.-exp(-dt*sp)), 0., 0., 1.); }`, { t: { value: null }, h: { value: null }, dt: { value: 1 }, rg: { value: new T.Vector2(-7.1, .4) } });
    this.mOut = mk(`uniform sampler2D t, b, f, h; uniform vec2 uR; uniform float uT, uE, uFade, uSharp;
vec3 air(float z){ vec2 s = vec2(textureSize(f, 0)), p = v*s-.5, i = floor(p), w = p-i; float lz = log2(max(z <= 0. ? 400. : z, .05)); vec4 a = vec4(0.); for (int k=0;k<4;k++){ vec2 q = vec2(k&1, k>>1); vec4 c = texelFetch(f, ivec2(clamp(i+q, vec2(0.), s-1.)), 0); vec2 b = mix(1.-w, w, q); a += vec4(c.rgb, 1.)*(b.x*b.y+.002)/(.02+abs(c.a-lz)); } return a.rgb/a.a; }
float n(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 agx(vec3 c){ const mat3 a = mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104); c = a*c; c = clamp((log2(max(c, 1e-10))+12.47393)/16.5, 0., 1.); vec3 x2 = c*c, x4 = x2*x2; c = 15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232; float l = dot(c, vec3(.2126,.7152,.0722)); c = l+1.10*(c-l); c = pow(max(c, 0.), vec3(1.30)); const mat3 i = mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); return clamp(i*c, 0., 1.); }
void main(){ vec2 px = 1./uR; vec3 c = texture(t, v).rgb; if (uSharp > 0.) { vec3 s = (texture(t, v+vec2(px.x,0)).rgb+texture(t, v-vec2(px.x,0)).rgb+texture(t, v+vec2(0,px.y)).rgb+texture(t, v-vec2(0,px.y)).rgb)*.25; vec3 k = c/(1.+c), q = s/(1.+s); k = clamp(k+(k-q)*uSharp, 0., .995); c = k/(1.-k); }
  c += air(texture(t, v).a); c = mix(c, texture(b, v).rgb, .055); float ev = texture(h, vec2(.5)).r; float ex = exp2(-ev*.62-1.18+uE); vec2 q = v-.5; c *= ex*(1.-dot(q, q)*.62); c = agx(c); 
  float g = n(gl_FragCoord.xy+fract(uT*7.13)*vec2(113.,71.))+n(gl_FragCoord.yx*1.13+fract(uT*3.7)*91.)-1.; float l = lum(c); c += g*(.009+.013*(1.-l)); o = vec4(c*uFade, 1.); }`, { t: { value: null }, b: { value: null }, f: { value: null }, h: { value: null }, uR: { value: new T.Vector2() }, uT: U.uTime, uE: { value: 0 }, uFade: { value: 1 }, uSharp: { value: .35 } });
    const L = () => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); this.lA = L(); this.lB = L();
  }
  size(w, h) {
    if (this.w === w && this.h === h) return; this.w = w; this.h = h; this.main?.dispose(); this.fog?.dispose(); this.mips?.forEach(m => m.dispose()); const o = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false };
    this.main = new T.WebGLRenderTarget(w, h, { ...o, samples: this.q.msaa, depthBuffer: true, stencilBuffer: false }); this.fog = new T.WebGLRenderTarget(Math.max(1, w >> 1), Math.max(1, h >> 1), { ...o, depthBuffer: false }); this.mips = []; let a = w >> 1, b = h >> 1; for (let i = 0; i < 6 && b > 4; i++) { this.mips.push(new T.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); a >>= 1; b >>= 1; }
  }
  pass(m, rt) { this.tri.material = m; this.r.setRenderTarget(rt); this.r.render(this.tri, this.cam); }
  render(cam, dt) {
    const r = this.r, m = this.mips, f = this.mFog.uniforms; f.t.value = this.main.texture; f.uIV.value.copy(cam.projectionMatrixInverse).premultiply(cam.matrixWorld); f.uC.value.setFromMatrixPosition(cam.matrixWorld); this.pass(this.mFog, this.fog);
    let s = this.main.texture, sw = this.w, sh = this.h; for (let i = 0; i < m.length; i++) { const u = this.mDown.uniforms; u.t.value = s; u.p.value.set(1 / sw, 1 / sh); u.k.value = i === 0 ? 1 : 0; this.pass(this.mDown, m[i]); s = m[i].texture; sw = m[i].width; sh = m[i].height; }
    const l = this.mLum.uniforms; l.t.value = m[Math.min(3, m.length - 1)].texture; l.h.value = this.lA.texture; l.dt.value = dt; this.pass(this.mLum, this.lB); [this.lA, this.lB] = [this.lB, this.lA];
    if (!this.up) this.up = []; let last = m[m.length - 1]; for (let i = m.length - 2; i >= 0; i--) { let t = this.up[i]; if (!t || t.width !== m[i].width || t.height !== m[i].height) { t?.dispose(); t = this.up[i] = new T.WebGLRenderTarget(m[i].width, m[i].height, { type: T.HalfFloatType, depthBuffer: false }); } const u = this.mUp.uniforms; u.t.value = m[i].texture; u.u.value = last.texture; u.p.value.set(1 / last.width, 1 / last.height); u.w.value = .58; this.pass(this.mUp, t); last = t; }
    const o = this.mOut.uniforms; o.t.value = this.main.texture; o.b.value = last.texture; o.f.value = this.fog.texture; o.h.value = this.lA.texture; o.uR.value.set(this.w, this.h); this.pass(this.mOut, null);
  }
}
