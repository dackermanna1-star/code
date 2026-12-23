// Frame graph: shadows > world (MSAA, HDR) > volumetrics (low-res, temporal) > composite + effects
// + car exterior > cabin + wet glass > bloom, auto exposure, AgX, FXAA.
import { T, pass, blit, half } from './gl.js';
import { VolumeView } from './volumetrics.js';

const COMPOSITE = /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tScene, tDepth, tVol, tVolZ, tSky, tEnv; uniform mat4 uInvVP, uInvP; uniform vec3 uCam, uSun, uSunC; uniform float uHaze, uNight, uTime, uOver;
vec2 eq(vec3 d){ return vec2(atan(d.z,d.x)*.15915494+.5, acos(clamp(d.y,-1.,1.))*.31830989); }
float h1(vec3 p){ p = fract(p*vec3(443.897,441.423,437.195)); p += dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
void main(){ float z = texture(tDepth,vUv).r; vec4 f = uInvVP*vec4(vUv*2.-1.,1.,1.); vec3 rd = normalize(f.xyz/f.w-uCam); vec4 v = uInvP*vec4(vUv*2.-1.,z*2.-1.,1.); float d = z<1.? length(v.xyz/v.w) : 6e4;
  vec2 sz = vec2(textureSize(tVol,0)), p = vUv*sz-.5, fr = fract(p); ivec2 b = ivec2(floor(p)), mx = ivec2(sz)-1; vec4 V = vec4(0.); float W = 0.;
  for(int i=0;i<4;i++){ ivec2 q = clamp(b+ivec2(i&1,i>>1),ivec2(0),mx); float zz = texelFetch(tVolZ,q,0).y; vec2 w2 = mix(1.-fr,fr,vec2(float(i&1),float(i>>1))); float w = (w2.x*w2.y+.002)/(.02+abs(zz-d)/max(min(d,zz),1.)); V += texelFetch(tVol,q,0)*w; W += w; } V /= W;
  vec3 c; if(z<1.){ c = texture(tScene,vUv).rgb; float fa = 1.-exp(-d*uHaze*1.7); vec3 h = normalize(vec3(rd.x,max(rd.y,.03),rd.z)); vec3 fc = mix(textureLod(tEnv,eq(h),3.5).rgb, texture(tSky,eq(h)).rgb*V.a, .25); c = mix(c,fc,fa); }
  else { vec3 r = normalize(vec3(rd.x,max(rd.y,.008),rd.z)); c = textureLod(tSky,eq(r),0.).rgb; c = mix(c, vec3(.92,.98,1.)*dot(c,vec3(.3333))*.45, smoothstep(.02,.35,r.y)*uOver); float cs = dot(rd,uSun); if(uNight<.5){ float a = smoothstep(.99994,.99998,cs); c += uSunC*(a*320.+.9*pow(max(cs,0.),900.)); }
    else { vec3 q = floor(rd*260.); float s = h1(q); if(s>.9965){ vec3 fp = fract(rd*260.)-.5; c += vec3(.8,.9,1.)*.09*uNight*exp(-dot(fp,fp)*30.)*(.6+.4*sin(uTime*3.+s*900.))*smoothstep(.02,.3,rd.y); } c += vec3(.8,.88,1.)*.8*smoothstep(.99990,.99994,cs)*uNight; } }
  o = vec4(c*V.a+V.rgb, 1.); }`;
const DOWN = /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D t; uniform float uK; void main(){ vec2 e = 1./vec2(textureSize(t,0)); vec3 c = texture(t,vUv).rgb*4.; vec3 a = texture(t,vUv+e*vec2(-1,-1)).rgb, b = texture(t,vUv+e*vec2(1,-1)).rgb, d = texture(t,vUv+e*vec2(-1,1)).rgb, f = texture(t,vUv+e*vec2(1,1)).rgb;
  if(uK>.5){ a = min(a,vec3(40.)); b = min(b,vec3(40.)); d = min(d,vec3(40.)); f = min(f,vec3(40.)); c = min(c,vec3(160.)); } o = vec4((c+a+b+d+f)/8.,1.); if(any(isnan(o))) o = vec4(0.,0.,0.,1.); }`;
const UP = /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D t, tB; uniform float uR; void main(){ vec2 e = 1./vec2(textureSize(t,0)); vec3 s = vec3(0.); for(int i=0;i<8;i++){ float a = float(i)*.7853982; s += texture(t,vUv+vec2(cos(a),sin(a))*e*1.1).rgb; } s = s/8.*.75+texture(t,vUv).rgb*.25; o = vec4(mix(texture(tB,vUv).rgb, s, uR),1.); }`;
const EXPO = /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D t, tP; uniform float uDt, uInit; uniform vec2 uLim; void main(){ float s = 0., w = 0.; for(int x=0;x<9;x++)for(int y=0;y<7;y++){ vec2 u = (vec2(x,y)+.5)/vec2(9.,7.); vec3 c = texture(t,u).rgb; float l = dot(c,vec3(.2126,.7152,.0722)); float k = exp(-dot((u-vec2(.5,.62))*vec2(1.6,2.2),(u-vec2(.5,.62))*vec2(1.6,2.2))); s += log(max(l,1e-4))*k; w += k; } float L = exp(s/w); float e = clamp(.21*mix(.45,1.,smoothstep(-5.5,-2.6,log(L)))/L, uLim.x, uLim.y); float p = texelFetch(tP,ivec2(0),0).r; float sp = e<p? 2.6 : .8; o = vec4(uInit>.5? e : exp(mix(log(max(e,1e-4)), log(max(p,1e-4)), exp(-uDt*sp)))); }`;
const FINAL = /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tHdr, tBloom, tExp; uniform float uBloom, uTime, uFade, uSat; uniform vec3 uShakeBlur;
vec3 agxC(vec3 x){ vec3 a = x*x, b = a*a; return 15.5*b*a - 40.14*b*x + 31.96*b - 6.868*a*x + .4298*a + .1191*x - .00232; }
vec3 agx(vec3 c){ const mat3 I = mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104); const mat3 O = mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
  c = I*c; c = clamp(log2(max(c,1e-10)),-12.47393,4.026069); c = (c+12.47393)/16.5; c = agxC(c); c = pow(max(c,0.),vec3(1.34))*1.04; c = mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,uSat); return clamp(O*c,0.,1.); }
void main(){ vec3 c = texture(tHdr,vUv).rgb; c = mix(c,texture(tBloom,vUv).rgb,uBloom); float e = texelFetch(tExp,ivec2(0),0).r; vec2 q = vUv-.5; c *= e*(1.-dot(q,q)*.62); c = agx(c)*uFade; o = vec4(c, dot(c,vec3(.299,.587,.114))); }`;
const FXAA = /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D t; uniform float uTime, uGrain; 
float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 e = 1./vec2(textureSize(t,0)); vec4 M = texture(t,vUv); float n = texture(t,vUv+vec2(0,e.y)).a, s = texture(t,vUv-vec2(0,e.y)).a, w = texture(t,vUv-vec2(e.x,0)).a, a = texture(t,vUv+vec2(e.x,0)).a, m = M.a; float mn = min(m,min(min(n,s),min(w,a))), mx = max(m,max(max(n,s),max(w,a))); vec3 c = M.rgb;
  if(mx-mn>max(.045,mx*.13)){ float nw = texture(t,vUv+vec2(-e.x,e.y)).a, ne = texture(t,vUv+e).a, sw = texture(t,vUv-e).a, se = texture(t,vUv+vec2(e.x,-e.y)).a; vec2 d = vec2(-((nw+ne)-(sw+se)), (nw+sw)-(ne+se)); float r = max((nw+ne+sw+se)*.03125,.0078); d = clamp(d/(min(abs(d.x),abs(d.y))+r),-8.,8.)*e;
    vec3 A = .5*(texture(t,vUv+d*(1./3.-.5)).rgb+texture(t,vUv+d*(2./3.-.5)).rgb), B = A*.5+.25*(texture(t,vUv-d*.5).rgb+texture(t,vUv+d*.5).rgb); float l = dot(B,vec3(.299,.587,.114)); c = l<mn||l>mx? A : B; }
  else { vec3 k = (texture(t,vUv+vec2(0,e.y)).rgb+texture(t,vUv-vec2(0,e.y)).rgb+texture(t,vUv-vec2(e.x,0)).rgb+texture(t,vUv+vec2(e.x,0)).rgb)*.25; c = clamp(c+(c-k)*.28,0.,1.); }
  c += (h(gl_FragCoord.xy+fract(uTime)*917.)-.5)*uGrain*(.35+.65*(1.-m)); o = vec4(c,1.); }`;
const COPY = /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D t; void main(){ o = vec4(texture(t,vUv).rgb,1.); }`;

const V = x => ({ value: x });
class CompositeUniforms { constructor(U) { return { ...U, tScene: V(null), tDepth: V(null), tVol: V(null), tVolZ: V(null), uInvVP: V(new T.Matrix4()), uInvP: V(new T.Matrix4()), uCam: V(new T.Vector3()) }; } }

export class Pipeline {
  constructor(renderer, U, Q) {
    this.r = renderer; this.U = U; this.Q = Q; this.vol = new VolumeView(renderer, U, Q.steps); this.cu = new CompositeUniforms(U); this.mc = pass(COMPOSITE, this.cu);
    this.mu = new CompositeUniforms(U); this.mvol = new VolumeView(renderer, U, 40, false); this.mm = pass(COMPOSITE, this.mu);
    this.du = { t: V(null), uK: V(0) }; this.md = pass(DOWN, this.du); this.uu = { t: V(null), tB: V(null), uR: V(.62) }; this.mup = pass(UP, this.uu);
    this.eu = { t: V(null), tP: V(null), uDt: V(.016), uInit: V(1), uLim: V(new T.Vector2(.06, 9)) }; this.me = pass(EXPO, this.eu); this.ex = [0, 1].map(() => half(1, 1, { minFilter: T.NearestFilter, magFilter: T.NearestFilter })); this.ei = 0;
    this.fu = { tHdr: V(null), tBloom: V(null), tExp: V(null), uBloom: V(.075), uTime: U.uTime, uFade: V(0), uSat: V(1.22), uShakeBlur: V(new T.Vector3()) }; this.mf = pass(FINAL, this.fu); this.xu = { t: V(null), uTime: U.uTime, uGrain: V(.028) }; this.mx = pass(FXAA, this.xu); this.cpu = { t: V(null) }; this.mcp = pass(COPY, this.cpu);
    this.mir = [0, 1, 2].map(i => { const w = i ? 192 : 384, h = i ? 160 : 112; const a = half(w, h, { depthBuffer: true, samples: 0 }); a.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); return { a, b: half(w, h, { generateMipmaps: false }), cam: new T.PerspectiveCamera(i ? 34 : 17, w / h, .4, 9000), n: 0 }; }); this.mi = 0;
  }
  quality(Q) { this.Q = Q; this.vol.steps(Q.steps); this.W = 0; }
  size(w, h) {
    w = Math.max(16, w | 0); h = Math.max(16, h | 0); if (w === this.W && h === this.H) return; this.W = w; this.H = h; const s = this.Q.msaa; for (const k of ['A', 'B', 'C', 'L']) this[k]?.dispose(); this.bl?.forEach(b => b.forEach(t => t.dispose()));
    this.A = half(w, h, { depthBuffer: true, samples: s, stencilBuffer: false }); this.A.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); this.B = half(w, h, { depthBuffer: true, samples: s }); this.C = half(w, h, { depthBuffer: true, samples: s }); this.L = new T.WebGLRenderTarget(w, h, { type: T.UnsignedByteType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    this.bl = []; let a = w >> 1, b = h >> 1; for (let i = 0; i < 6 && a > 4 && b > 4; i++) { this.bl.push([half(a, b), half(a, b)]); a >>= 1; b >>= 1; } this.vol.size(w * this.Q.vol, h * this.Q.vol); this.U.uRes.value.set(w, h); this.U.tSceneDepth.value = this.A.depthTexture;
  }
  comp(m, u, cam, scene, depth, vol, target) { u.tScene.value = scene; u.tDepth.value = depth; u.tVol.value = vol[0]; u.tVolZ.value = vol[1]; u.uCam.value.setFromMatrixPosition(cam.matrixWorld); u.uInvP.value.copy(cam.projectionMatrixInverse); u.uInvVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); blit(this.r, m, target); }
  mirror(world, i) { // one small complete view of the storm behind you per frame
    const M = this.mir[i], r = this.r; M.cam.updateMatrixWorld(); M.cam.layers.set(0); r.setRenderTarget(M.a); r.clear(); const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.render(world, M.cam); r.shadowMap.autoUpdate = au;
    this.mvol.size(M.a.width * .5, M.a.height * .5); const v = this.mvol.render(M.cam, M.a.depthTexture); this.comp(this.mm, this.mu, M.cam, M.a.texture, M.a.depthTexture, v, M.b); M.n++;
  }
  render(f) { // f: {world, cam, fx, cabin, carCam, dt, inside}
    const r = this.r; r.autoClear = false; const { world, cam } = f; r.setRenderTarget(this.A); r.setClearColor(0, 0); r.clear(); r.render(world, cam);
    const vol = this.vol.render(cam, this.A.depthTexture); r.setRenderTarget(this.B); r.clear(true, true, false); this.comp(this.mc, this.cu, cam, this.A.texture, this.A.depthTexture, vol, this.B);
    r.setRenderTarget(this.B); if (f.fx) r.render(f.fx, cam); let out = this.B;
    if (f.inside) { this.U.tWorld.value = this.B.texture; r.setRenderTarget(this.C); r.clear(true, true, false); this.cpu.t.value = this.B.texture; blit(r, this.mcp, this.C); r.setRenderTarget(this.C); r.render(f.cabin, f.carCam); out = this.C; }
    let src = out.texture; this.bl.forEach((b, i) => { this.du.t.value = src; this.du.uK.value = i ? 0 : 1; blit(r, this.md, b[0]); src = b[0].texture; });
    this.eu.t.value = this.bl[Math.min(4, this.bl.length - 1)][0].texture; this.eu.tP.value = this.ex[this.ei].texture; this.eu.uDt.value = f.dt; this.ei = 1 - this.ei; blit(r, this.me, this.ex[this.ei]); this.eu.uInit.value = f.cut ? 1 : 0;
    for (let i = this.bl.length - 2; i >= 0; i--) { this.uu.t.value = src; this.uu.tB.value = this.bl[i][0].texture; blit(r, this.mup, this.bl[i][1]); src = this.bl[i][1].texture; }
    this.fu.tHdr.value = out.texture; this.fu.tBloom.value = src; this.fu.tExp.value = this.ex[this.ei].texture; blit(r, this.mf, this.L); this.xu.t.value = this.L.texture; blit(r, this.mx, null);
  }
}
