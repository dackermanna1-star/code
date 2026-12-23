// Uber material factory. One shading model for architecture (lightmapped), instanced props, stocked products, skinned characters and loose meshes.
import * as THREE from 'three';
import { NOISE, FRAME, PROBE, LIGHTS, SHADE, DERIV_TBN } from './glsl.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  M4 = () => new THREE.Matrix4();
const u = v => ({ value: v });
export const U = {
  // uniforms shared by reference between every material
  uVP: u(M4()),
  uPVP: u(M4()),
  uIV: u(M4()),
  uPV: u(M4()),
  uPP: u(M4()),
  uTime: u(0),
  uFrame: u(0),
  uRes: u(new THREE.Vector2(1, 1)),
  uNF: u(new THREE.Vector2(0.08, 90)),
  tSHR: u(null),
  tSHG: u(null),
  tSHB: u(null),
  tRoom: u(null),
  uP0: u(V3()),
  uPC: u(V3(1, 1, 1)),
  uPN: u(V3(1, 1, 1)),
  tLM: u(null),
  uSunDir: u(V3(0, 1, 0)),
  uSunCol: u(V3()),
  uSunM: u(M4()),
  tSun: u(null),
  tSunDyn: u(null),
  uSunDyn: u(0),
  uFlPos: u(V3()),
  uFlDir: u(V3(0, 0, -1)),
  uFlCol: u(V3()),
  uFlM: u(M4()),
  tFl: u(null),
  uFlOn: u(0),
  uPt: u(Array.from({ length: 6 }, () => new THREE.Vector4())),
  uPtC: u(Array.from({ length: 6 }, () => V3())),
  uPtN: u(0),
  tEnv: u(null),
  tAO: u(null),
  tPrev: u(null),
  tPrevZ: u(null),
  uAOn: u(0),
  uEnvOn: u(0),
  uSSR: u(0),
  uOcc: u(Array.from({ length: 20 }, () => new THREE.Vector4())),
  uOccN: u(0),
  tBones: u(null),
  tNoise: u(null),
  tBlood: u(null),
  uSnow: u(new THREE.Vector4(-2, 0, -4.6, 3.4)),
};
const VERT = /* glsl */ `
precision highp float; precision highp int; ${FRAME}
#ifdef PROD
uniform float uAtlas;
#endif
uniform vec4 uUB; uniform float uWind;
#ifdef ARCH
in vec2 luv; in float aRoom;
#endif
#ifdef INST
in vec4 iPos, iQuat, iTint;
#endif
#ifdef PROD
in vec4 iA, iB, iC;
#endif
#ifdef SKIN
in vec4 skinIndex, skinWeight; uniform sampler2D tBones; uniform float uRow, uRoom; uniform vec3 uTint;
mat4x3 bone(float i, float r){ int x=int(i+.5)*3, y=int(r); vec4 a=texelFetch(tBones,ivec2(x,y),0), b=texelFetch(tBones,ivec2(x+1,y),0), c=texelFetch(tBones,ivec2(x+2,y),0); return mat4x3(a.x,b.x,c.x,a.y,b.y,c.y,a.z,b.z,c.z,a.w,b.w,c.w); }
#endif
#ifdef DYN
uniform mat4 uPM; uniform float uRoom; uniform vec3 uTint;
#endif
out vec3 vW, vN; out vec2 vUv; out vec4 vCur, vPre; flat out int vRoom; flat out vec3 vTint; out vec3 vB;
#ifdef ARCH
out vec2 vLuv;
#endif
vec3 qr(vec4 q, vec3 v){ vec3 t=2.*cross(q.xyz,v); return v+q.w*t+cross(q.xyz,t); }
void main(){ vec3 p=position, n=normal; vec2 t=uUB.xy+uv*uUB.zw; vec3 w, wp; vTint=vec3(1.); vB=p; vRoom=0;
#ifdef ARCH
  w=p; wp=p; vLuv=luv; vRoom=int(aRoom+.5);
#endif
#ifdef INST
  w=qr(iQuat,p*iPos.w)+iPos.xyz; n=qr(iQuat,n); vTint=iTint.rgb; vRoom=int(iTint.a+.5); wp=w;
#endif
#ifdef PROD
  float c=cos(iA.w), s=sin(iA.w); vec3 q=p*iB.xyz; w=vec3(q.x*c+q.z*s,q.y,-q.x*s+q.z*c)+iA.xyz; n/=iB.xyz; n=normalize(vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c)); if(uAtlas>0.) t=(vec2(mod(iB.w,8.),floor(iB.w/8.))+.01+clamp(t,0.,1.)*.98)/8.; else t+=vec2(iA.x*3.,iA.z*5.); vTint=iC.rgb*(255./70.); vRoom=int(iC.a*255.+.5); wp=w;
#endif
#ifdef SKIN
  w=vec3(0.); wp=vec3(0.); vec3 nn=vec3(0.); for(int i=0;i<4;i++){ float k=skinWeight[i]; if(k<=0.) continue; mat4x3 a=bone(skinIndex[i],uRow), b=bone(skinIndex[i],uRow+1.); w+=k*(a*vec4(p,1.)); wp+=k*(b*vec4(p,1.)); nn+=k*(mat3(a)*n); } n=nn; vRoom=int(uRoom); vTint=uTint;
#endif
#ifdef DYN
  w=(modelMatrix*vec4(p,1.)).xyz; wp=(uPM*vec4(p,1.)).xyz; n=mat3(modelMatrix)*n; vRoom=int(uRoom); vTint=uTint;
#endif
  if(uWind>0.){ float a=sin(uTime*1.3+w.x*1.7+w.z*2.1)*.006*uWind*min(1.,length(p.xz)); w.y+=a; }
  vW=w; vN=n; vUv=t; vCur=uVP*vec4(w,1.); vPre=uPVP*vec4(wp,1.);
#ifdef SHADOWPASS
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
#else
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
#endif
}`;
const FRAG = /* glsl */ `
precision highp float; precision highp int; ${FRAME} ${NOISE} ${PROBE} ${LIGHTS} ${SHADE} ${DERIV_TBN}
in vec3 vW, vN; in vec2 vUv; in vec4 vCur, vPre; flat in int vRoom; flat in vec3 vTint; in vec3 vB;
#ifdef ARCH
in vec2 vLuv; uniform sampler2D tLM; uniform vec4 uSnow;
#endif
uniform sampler2D tC, tN, tNoise, tBlood; uniform vec3 uC, uEm; uniform float uR, uM, uNS, uFade;
#ifdef SKIN
uniform vec4 uWd[10]; uniform int uWn; uniform float uBloody, uWet;
#endif
layout(location=0) out vec4 oC; layout(location=1) out vec4 oV;
void main(){ vec3 alb=uC; float rough=uR, metal=uM; vec3 ng=normalize(vN); vec3 em=uEm;
#ifdef DOUBLE
  if(!gl_FrontFacing) ng=-ng;
#endif
#ifdef TEX
  vec4 c=texture(tC,vUv);
#ifdef CUT
  float cov=c.a; cov=(cov-.45)/max(fwidth(cov),.0001)+.5; if(cov<ign(gl_FragCoord.xy+uFrame*5.588)) discard; alb*=c.rgb;
#else
#ifdef EMTEX
  alb*=c.rgb; em*=c.rgb*c.rgb*1.2;
#else
  alb*=c.rgb; metal=c.a<.497?1.:0.; rough=clamp((metal>.5?c.a*2.:(1.-c.a)*2.)*uR,.045,1.);
#endif
#endif
#endif
  alb=min(alb*vTint,vec3(.92)); vec3 n=ng;
#ifdef NRM
  vec4 nt=texture(tN,vUv); n=bumpN(ng,vW,vUv,(nt.ra*2.-1.)*uNS);
#endif
  float ao=1.;
#ifdef ARCH
  { vec3 an=abs(ng); vec2 q=an.y>.6?vW.xz:(an.x>an.z?vW.zy:vW.xy); vec4 a=texture(tNoise,q*.071), b=texture(tNoise,q*.31+.37); float g=a.r*.65+b.g*.35; alb*=mix(ng.y<-.6?.84:.66,1.10,smoothstep(.28,.70,g)); if(an.y<.4){ float st=texture(tNoise,vec2(q.x*.35,q.y*.018)).b; alb*=mix(1.,.74,smoothstep(.55,.8,st)*.8); } rough=clamp(rough*mix(1.25,.82,smoothstep(.3,.7,b.r*.5+a.b*.5)),.05,1.);
#ifdef SSR_ON
    if(ng.y>.8){ float d=length((vW.xz-uSnow.xz)*vec2(.8,1.))-uSnow.w; float wet=smoothstep(2.8,-.6,d+(a.g-.5)*7.); wet=max(wet,smoothstep(.70,.78,a.b*.6+b.b*.4)*.6); alb*=1.-.42*wet; rough=mix(rough,.07,wet*.92); n=normalize(mix(n,ng,wet*.85)); }
#endif
  }
#endif
#ifdef SKIN
  { float bl=0., fr=0.; vec3 q=vB; float n1=vn3(q*38.), n2=vn3(q*110.); for(int i=0;i<uWn;i++){ vec3 d=q-uWd[i].xyz; float r=abs(uWd[i].w), l=length(d); float k=l/r+(n1-.5)*.9; if(uWd[i].w>0.) fr=max(fr,1.-smoothstep(.30,.42,k)); bl=max(bl,(1.-smoothstep(.5,2.0,k+(n2-.5)*.6))); float dr=smoothstep(0.,-.02,d.y)*smoothstep(-r*7.,0.,d.y)*(1.-smoothstep(r*.4,r*1.3,length(d.xz)+(vn3(vec3(q.x*60.,q.y*6.,q.z*60.))-.5)*r*1.6)); bl=max(bl,dr); }
    bl=max(bl,uBloody*smoothstep(1.02-uBloody*.75,1.12-uBloody*.6,n1*.55+n2*.45+.25)); vec3 bc=mix(vec3(.17,.008,.006),vec3(.06,.006,.004),n2); alb=mix(alb,bc,bl*.94); rough=mix(rough,mix(.42,.16,uWet),bl*.85); alb=mix(alb,vec3(.11,.012,.01)*(.4+n2),fr); rough=mix(rough,.14,fr); if(fr>.01){ float e=.004; vec3 gr=vec3(vn3((q+vec3(e,0,0))*110.)-n2,vn3((q+vec3(0,e,0))*110.)-n2,vn3((q+vec3(0,0,e))*110.)-n2); n=normalize(n-gr*fr*1.4); } }
#endif
  vec4 r_,g_,b_; probeSH(vW+ng*.30,vRoom,r_,g_,b_); vec3 amb=shEval(r_,g_,b_,n)+vec3(.0009,.0011,.0014);
#ifdef SKIN
  float rim=1.-abs(dot(n,normalize(cameraPosition-vW))); amb=amb*.92+shAvg(r_,g_,b_)*(.22+.7*rim*rim*rim); // skin and cloth pass light around the body
#endif
#ifdef DYN
  amb=amb*.95+shAvg(r_,g_,b_)*.12;
#endif
#ifdef INST
  amb=amb*.95+shAvg(r_,g_,b_)*.10;
#endif
#ifdef ARCH
  if(vLuv.x<.9999){ vec3 e0=shEval(r_,g_,b_,ng); vec3 lm=texture(tLM,vLuv).rgb; amb=lm*clamp((lum(amb)+.001)/(lum(e0)+.001),.35,2.); }
#endif
  vec2 puv=vPre.xy/vPre.w*.5+.5, cuv=vCur.xy/vCur.w*.5+.5; float ok=vPre.w>0.&&all(greaterThan(puv,vec2(0.)))&&all(lessThan(puv,vec2(1.)))?1.:0.;
  Surf s; s.p=vW; s.n=n; s.ng=ng; s.alb=alb; s.rough=max(rough,.045); s.metal=metal; s.room=vRoom; s.ao=ao; s.em=em; s.ssrW=smoothstep(.9,.98,ng.y);
#ifdef SKIN
  s.wrap=.22;
#else
#ifdef CUT
  s.wrap=.35;
#else
  s.wrap=0.;
#endif
#endif
  vec3 col=shade(s,amb,gl_FragCoord.xy,puv,ok); oC=vec4(min(col,vec3(60.)),1.); oV=vec4(cuv-puv,0.,1.); }`;
const DFRAG = /* glsl */ `precision highp float; ${NOISE} in vec2 vUv; uniform sampler2D tC;
void main(){
#ifdef CUT
  if(texture(tC,vUv).a<.4) discard;
#endif
}`;
const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
white.needsUpdate = true;
const flatN = new THREE.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1);
flatN.needsUpdate = true;
// o: {kind, tex, nrm, cut, em, emtex, color, rough, metal, ssr, double, wind, atlas, ns}
export function makeMaterial(o) {
  const defines = { [o.kind]: 1 };
  if (o.tex) defines.TEX = 1;
  if (o.nrm) defines.NRM = 1;
  if (o.cut) {
    defines.CUT = 1;
    defines.DOUBLE = 1;
  }
  if (o.double) defines.DOUBLE = 1;
  if (o.emtex) defines.EMTEX = 1;
  if (o.ssr) defines.SSR_ON = 1;
  const uniforms = {
    ...U,
    tC: u(o.tex || white),
    tN: u(o.nrm || flatN),
    uC: u(new THREE.Vector3(...(o.color || [1, 1, 1]))),
    uEm: u(V3()),
    uR: u(o.rough ?? 1),
    uM: u(o.metal || 0),
    uNS: u(o.ns ?? 1),
    uFade: u(1),
    uUB: u(new THREE.Vector4(0, 0, 1, 1)),
    uWind: u(o.wind || 0),
  };
  if (o.kind === 'PROD') uniforms.uAtlas = u(o.atlas ? 1 : 0);
  if (o.kind === 'SKIN')
    Object.assign(uniforms, {
      uRow: u(0),
      uRoom: u(0),
      uTint: u(V3(1, 1, 1)),
      uWd: u(Array.from({ length: 10 }, () => new THREE.Vector4())),
      uWn: u(0),
      uBloody: u(0),
      uWet: u(1),
    });
  if (o.kind === 'DYN') Object.assign(uniforms, { uPM: u(M4()), uRoom: u(0), uTint: u(V3(1, 1, 1)) });
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: VERT,
    fragmentShader: FRAG,
    defines,
    uniforms,
    side: o.cut || o.double ? THREE.DoubleSide : THREE.FrontSide,
  });
  m.uniformsNeedUpdate = true;
  m.userData = { o };
  return m;
}
export function depthMaterial(m) {
  const o = m.userData.o;
  const defines = { [o.kind]: 1, SHADOWPASS: 1 };
  if (o.cut) defines.CUT = 1;
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: VERT,
    fragmentShader: DFRAG,
    defines,
    uniforms: m.uniforms,
    side: THREE.DoubleSide,
    colorWrite: false,
  });
}
export { white, flatN, u as uni };
