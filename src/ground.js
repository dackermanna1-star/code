import * as THREE from '../vendor/three.module.min.js';
import { HEAD, EVENT, TERRAIN_FN, LIGHT, WIND } from './glsl.js';
import { fetchBin } from './heightfield.js';

const rnd = (a, b, c = 0) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; h = Math.imul(h, 2654435769); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };

// Shared by everything rooted in the soil: placement, density and event response, evaluated on the GPU.
const ROOT = /* glsl */`
float charAt(vec2 p, vec4 n2, out float age){ age=blastAge(p); float hs=0.; if(uHitN>0) hitDepth(p,hs); return max(max(sat(uBurn*1.35-n2.b*.55-.1)*step(0.,uT),smoothstep(-.02,.3,age)),smoothstep(.2,.6,hs)); }
float flowerField(vec2 p){ float a=textureLod(tNoise,p/97.+vec2(.31,.77),0.).b, b=textureLod(tNoise,p/23.+.4,0.).a; return smoothstep(.555,.66,a*.72+b*.34+(textureLod(tNoise,p/7.3,0.).r-.5)*.10); }
`;

const BLADE_VS = /* glsl */`${HEAD}${EVENT}${TERRAIN_FN}${WIND}${ROOT}
in vec4 aB; in float aR; in vec4 iC;   // root jitter xy, height t, side | random | cell xz, size, lod
uniform vec4 uG;                       // radius, blade scale
out vec3 vW,vN; out vec4 vC;           // rgb tint, t
#define KILL { gl_Position=vec4(2.,2.,2.,1.); return; }
void main(){ vec2 ch=hash22(iC.xy*.173+3.1); vec2 p=iC.xy+fract(aB.xy+ch)*iC.z; float r1=fract(aR+ch.x), r2=fract(aR*7.137+ch.y), r3=fract(aR*3.71+ch.x*5.); float d=length(p-uCam.xz); float edge=1.-smoothstep(uG.x*.72,uG.x,d+r2*4.); if(edge<=0.) KILL
  vec4 m=baseMlod(p); vec4 n1=textureLod(tNoise,p/83.,0.), n2=textureLod(tNoise,p/11.,0.); float dens=smoothstep(.10,.65,m.g+(n2.r-.5)*.35)+.20*smoothstep(.45,.62,n1.g)*(1.-m.b*2.); if(r1>dens) KILL
  float age, ch0=charAt(p,n2,age); 
  float h=(.13+.17*n1.r+.12*n2.g)*(.62+.75*r2)*uG.y; h*=mix(1.,1.75,smoothstep(.60,.74,textureLod(tNoise,p/31.+.5,0.).a)); h*=mix(.55,1.,smoothstep(.2,.8,m.g)); h*=edge*(1.-.62*ch0*smoothstep(0.,.8,max(age,ch0*.6))); if(ch0>.5&&r3<.55*ch0) KILL
  float t=aB.z, a=r3*6.2832; vec2 f=vec2(cos(a),sin(a)), sd=vec2(-f.y,f.x); float lean=.22+.62*r1; vec3 w=windAt(p); vec2 bend=f*lean*h+w.xy*(.10+.35*w.z)*h*(.8+.5*sin(uTime*(3.+2.*r2)+r1*30.)); if(age>0.) bend+=blastDir(p)*h*(1.7*exp(-age*.25)+.9);
  float bl=length(bend); bend*=min(1.,h*1.05/max(bl,1e-4)); float up=sqrt(max(h*h-dot(bend,bend)*.8,h*h*.05));
  float wd=(.0046+.0050*r2)*uG.y*(1.+.7*iC.w); wd=max(wd,d*.00078*(1.+.25*iC.w)); wd*=(1.-t*t*.92); float gy=baseH(p); float sc; if(uHitN>0) gy+=hitDepth(p,sc); gy+=groundWave(p);
  vec2 q=p+bend*t*t+sd*wd*aB.w; vW=vec3(q.x,gy-.012+up*(t*1.25-.25*t*t),q.y); 
  vec3 gn=vec3(0.,1.,0.); vec3 fn=normalize(vec3(f.x*up,bl*.8*t+.15,f.y*up)); if(dot(fn,uCam-vW)<0.) fn=-fn; vN=normalize(gn*mix(.9,2.5,smoothstep(8.,40.,d))+fn*.75+vec3(sd.x,0.,sd.y)*aB.w*.5);
  vec3 c=mix(vec3(.066,.132,.018),vec3(.108,.190,.027),n1.r+.4*(r2-.5)); c=mix(c,vec3(.205,.205,.070),smoothstep(.86,1.,r3+n2.b*.25-.1)*.6+smoothstep(.55,.8,n1.b)*.18); c=mix(c,vec3(.030,.060,.012),(1.-smoothstep(.15,.6,m.g))*.7);
  c=mix(c,vec3(.10,.06,.02),smoothstep(.0,.35,ch0)); c=mix(c,vec3(.016,.014,.012),smoothstep(.25,.8,ch0)); vC=vec4(c*mix(.80,1.15,r1),t); gl_Position=project(vW); }`;
const BLADE_FS = /* glsl */`${HEAD}${EVENT}${LIGHT}
in vec3 vW,vN; in vec4 vC; out vec4 o;
void main(){ vec3 V=normalize(uCam-vW); vec3 N=normalize(vN); float t=vC.w; float sh=shadowAt(vW,vec3(0.,1.,0.),GTAPS,gl_FragCoord.xy); float ao=mix(.22,1.,smoothstep(0.,.75,t)); vec3 a=vC.rgb*mix(vec3(.62,.60,.55),vec3(1.16,1.12,1.0),t);
  vec3 c=lit(N,V,a,.42,.30*t,ao,.25,a*vec3(1.05,1.15,.4)*ao*.9,sh,1.); o=vec4(fog(c,vW),1.); }`;

// pale yellow composite flowers: thin stem + a head whose petals are drawn analytically
const FLOWER_VS = /* glsl */`${HEAD}${EVENT}${TERRAIN_FN}${WIND}${ROOT}
in vec4 aB; in float aR; in vec4 iC; uniform vec4 uG; out vec3 vW,vN; out vec3 vQ; flat out float vR;
#define KILL { gl_Position=vec4(2.,2.,2.,1.); return; }
void main(){ vec2 ch=hash22(iC.xy*.217+9.3); vec2 p=iC.xy+fract(aB.xy+ch)*iC.z; float r1=fract(aR+ch.x), r2=fract(aR*5.31+ch.y); float d=length(p-uCam.xz); if(d>uG.x) KILL
  float ff=flowerField(p)*smoothstep(.45,.8,baseMlod(p).g); if(r1>ff) KILL vec4 n2=textureLod(tNoise,p/11.,0.); float age,c0=charAt(p,n2,age); if(c0>.35+.3*r2) KILL
  float h=(.24+.20*r2)*uG.y, s=(.017+.011*r2)*uG.y; s=max(s,d*.00085); if(fract(r1*57.)<smoothstep(25.,150.,d)*.6) KILL vec3 w=windAt(p); float gy=baseH(p)+groundWave(p); vec3 top=vec3(p.x,gy+h,p.y); top.xz+=w.xy*(.09+.2*w.z)*h*(1.+.4*sin(uTime*3.+r1*30.))+(hash22(p)-.5)*.10;
  vec3 V=normalize(uCam-top); vec3 up=normalize(vec3((r1*13.-floor(r1*13.)-.5)*.9,1.,(r2-.5)*.9)+V*mix(.35,1.1,smoothstep(3.,30.,d))); vec3 X=normalize(cross(up,vec3(.3,.1,1.))), Y=cross(up,X); vR=r2; vN=up;
  vec2 q=vec2(aB.w,aB.z); if(uG.w>.5){ vec3 b=vec3(p.x,gy,p.y); vec3 sd=normalize(cross(vec3(0.,1.,0.),V)); vW=mix(b,top,q.y*.5+.5)+sd*q.x*max(.0016,d*.0005); vQ=vec3(0.,0.,1.); } else { vW=top+(X*q.x+Y*q.y)*s*1.25; vQ=vec3(q,0.); } gl_Position=project(vW); }`;
const FLOWER_FS = /* glsl */`${HEAD}${EVENT}${LIGHT}
in vec3 vW,vN,vQ; flat in float vR; out vec4 o; void main(){ vec3 V=normalize(uCam-vW); vec3 a; float ao=1.; if(vQ.z>.5) a=vec3(.05,.085,.018); else { float r=length(vQ.xy), th=atan(vQ.y,vQ.x); float n=8.+floor(vR*3.); float pt=abs(sin(th*n*.5+vR*9.)); float ed=.62+.34*pow(pt,.55); if(r>ed) discard; 
  a=mix(vec3(.78,.53,.085),vec3(.84,.67,.19),smoothstep(.2,.9,r))*(.72+.28*pt); a=mix(a,vec3(.50,.22,.025),1.-smoothstep(.20,.30,r)); ao=.6+.4*smoothstep(.1,.5,r); } float sh=shadowAt(vW,vec3(0.,1.,0.),2,gl_FragCoord.xy); o=vec4(fog(lit(normalize(vN),V,a,.7,.1,ao,.3,a*.35,sh,1.),vW),1.); }`;

const CARD_VS = /* glsl */`${HEAD}${EVENT}${TERRAIN_FN}${WIND}${ROOT}
in vec4 aB; in vec2 aQ; in float aR; in vec4 iC; uniform vec4 uG; uniform float uSz[16]; out vec3 vW,vN; out vec2 vUv; flat out vec3 vI;
#define KILL { gl_Position=vec4(2.,2.,2.,1.); return; }
void main(){ vec2 ch=hash22(iC.xy*.311+1.7); vec2 p=iC.xy+fract(aB.xy+ch)*iC.z; float r1=fract(aR+ch.x), r2=fract(aR*5.31+ch.y), r3=fract(aR*11.7+ch.x*3.); float d=length(p-uCam.xz); float edge=1.-smoothstep(uG.x*.75,uG.x,d); if(edge<=0.) KILL
  vec4 m=baseMlod(p), n1=textureLod(tNoise,p/83.,0.), n2=textureLod(tNoise,p/11.,0.), n3=textureLod(tNoise,p/37.+.2,0.); float k; float s=1.; float mead=smoothstep(.25,.7,m.g);
  #ifdef TURF
  if(r1>mead*(.55+.75*smoothstep(.32,.62,n2.b*.6+n3.g*.45))||r2<edge*-1.) KILL k=r3<.30?14.:r3<.58?15.:r3<.80?3.:r3<.92?2.:1.; s=(1.05+.75*n3.g)*mix(1.,1.35,smoothstep(.5,.62,n3.r*.7+n2.g*.35));
  #else
  if(r1<mead){ float tall=smoothstep(.50,.62,n3.r*.7+n2.g*.35); if(r2<tall*.95) { k=r3<.3?14.:r3<.48?2.:r3<.62?1.:r3<.8?3.:15.; s=1.9+1.2*n3.g; } else if(r2<.10+tall) { k=10.+floor(r3*1.99); s=1.5; } else KILL }
  else { float f=smoothstep(.40,.60,n3.b*.6+n2.r*.5); if(m.b>.3) KILL if(r2<f*.75){ k=r3<.55?5.:r3<.8?4.:r3<.9?6.:7.; s=k<5.5?1.15:2.9; } else if(r2<f*.75+.16){ k=12.+floor(r3*1.99); s=1.7; } else if(r2<.30+f*.5&&n1.g>.42){ k=r3<.5?15.:3.; s=1.7; } else KILL }
  #endif
  float age,c0=charAt(p,n2,age); float S=uSz[int(k)]*s*(.7+.6*r2)*edge*(1.-.65*c0); if(c0>.6&&r3<.6) KILL
  float a=r3*6.2832+aB.w*1.5708+.4*aB.w; vec3 X=vec3(cos(a),0.,sin(a)); float gy=baseH(p); float sc; if(uHitN>0) gy+=hitDepth(p,sc); gy+=groundWave(p); vec3 w=windAt(p); vec2 bd=w.xy*(.10+.25*w.z)*(1.+.3*sin(uTime*2.7+r1*40.)); if(age>0.) bd+=blastDir(p)*(1.2*exp(-age*.3)+.6);
  float t=aQ.y; vW=vec3(p.x,gy-.03*S,p.y)+X*(aQ.x-.5)*S+vec3(0.,t*S,0.); vW.xz+=bd*t*t*S; vW.y-=dot(bd,bd)*t*t*S*.3; vN=normalize(vec3(0.,1.,0.)+cross(X,vec3(0.,1.,0.))*(aQ.x-.5)*.0+X*(aQ.x-.5)*.9);
  vUv=(vec2(mod(k,4.),3.-floor(k/4.))+vec2(aQ.x,t)*.985+.0075)/4.; vI=vec3(c0,r2,k); gl_Position=project(vW); }`;
const CARD_FS = /* glsl */`${HEAD}${EVENT}${LIGHT}
uniform sampler2D tUC,tUN; in vec3 vW,vN; in vec2 vUv; flat in vec3 vI; out vec4 o;
void main(){ vec4 c=texture(tUC,vUv); vec2 dx=dFdx(vUv*2048.), dy=dFdy(vUv*2048.); float l=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); if(c.a*(1.+l*.35)<.42) discard; vec3 nm=texture(tUN,vUv).xyz; vec3 a=c.rgb*c.rgb; float k=vI.z; if(k<3.5||k>13.5) a*=vec3(1.05,1.62,.72)*mix(.42,1.12,smoothstep(.0,.65,fract(vUv.y*4.))); else if(k<8.) a*=vec3(.85,1.05,.8); else a*=1.1;
  a=mix(a,vec3(.015,.013,.011),smoothstep(.1,.7,vI.x)); a*=.8+.4*vI.y; float yy=fract(vUv.y*4.); vec3 V=normalize(uCam-vW); vec3 N=normalize(vN+vec3(nm.x-.5,nm.y-.3,0.)*.8); float sh=shadowAt(vW,vec3(0.,1.,0.),GTAPS,gl_FragCoord.xy); float ao=mix(.35,1.,smoothstep(0.,.45,yy))*mix(.6,1.,nm.z);
  o=vec4(fog(lit(N,V,a,.55,.25,ao,.25,a*vec3(1.1,1.25,.4)*ao*.8,sh,1.),vW),1.); }`;

const PROP_VS = /* glsl */`${HEAD}${EVENT}
in vec3 position; in vec4 aN; in vec2 uv; in vec4 iA,iB,iC;   // pos+scale | quaternion | layer, seed, kind, fade
out vec3 vW,vN,vL; out vec2 vUv; flat out vec4 vI;
void main(){ float s=iA.w; if(iC.z>.5) s*=iC.w; vec3 q=rotQ(iB,position*s); vW=iA.xyz+q; vW.y+=groundWave(iA.xz); vN=rotQ(iB,aN.xyz); vL=q; vUv=uv; vI=iC; gl_Position=project(vW); }`;
const PROP_FS = /* glsl */`${HEAD}${EVENT}${LIGHT}
uniform sampler2DArray tPC,tPN; in vec3 vW,vN,vL; in vec2 vUv; flat in vec4 vI; out vec4 o;
void main(){ vec4 c=texture(tPC,vec3(vUv,vI.x)); bool fern=vI.z>.5; if(fern&&c.a<.45) discard; vec3 nm=texture(tPN,vec3(vUv,vI.x)).xyz*2.-1.; vec3 a=c.rgb*c.rgb*(fern?vec3(1.15,1.35,.9):vec3(.92)); vec3 N=normalize(vN);
  vec3 dp1=dFdx(vW), dp2=dFdy(vW); vec2 d1=dFdx(vUv), d2=dFdy(vUv); vec3 p2=cross(dp2,N), p1=cross(N,dp1); vec3 T=p2*d1.x+p1*d2.x, B=p2*d1.y+p1*d2.y; float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); if(fern&&!gl_FrontFacing) N=-N; N=normalize(N*max(nm.z,.2)+(T*nm.x+B*nm.y)*iv); 
  float moss=fern?0.:smoothstep(.50,.78,N.y*.62+texture(tNoise,vW.xz*.31).r*.55)*step(vI.x,6.5); a=mix(a,vec3(.040,.058,.014)*(.6+.8*c.g),moss*.75); if(fern) N=normalize(N+vec3(0.,1.2,0.));
  vec3 emi=vec3(0.); float ch=max(sat(uBurn*1.3-.3)*step(0.,uT),smoothstep(-.05,.3,blastAge(vW.xz))); if(ch>0.){ a=mix(a,vec3(.022,.019,.017)*(.5+c.g*2.),ch*(fern?1.:vI.x<2.5?.72:.9)); if(vI.x>2.5) emi=vec3(1.,.2,.02)*smoothstep(.62,.8,texture(tNoise,vUv*3.+vI.y).r)*ch*2.*exp(-max(blastAge(vW.xz),0.)/90.); }
  vec3 V=normalize(uCam-vW); float sh=shadowAt(vW,normalize(vN),TAPS,gl_FragCoord.xy); float ao=smoothstep(-.10,.45,vL.y)*.65+.35; o=vec4(fog(lit(N,V,a,fern?.6:.8,.35,ao,fern?.2:0.,fern?a*vec3(1.2,1.3,.4):vec3(0.),sh,1.)+emi,vW),1.); }`;

function bladeGeo(count, seg, seed) {
  const vp = seg * 2 + 1, B = new Float32Array(count * vp * 4), R = new Float32Array(count * vp), I = []; let v = 0; const g = Math.ceil(Math.sqrt(count));
  for (let b = 0; b < count; b++) { const x = ((b % g) + rnd(b, seed, 1)) / g, z = (Math.floor(b / g) + rnd(b, seed, 2)) / g, r = rnd(b, seed, 3), v0 = v; for (let s = 0; s < seg; s++) for (const e of [-1, 1]) { B.set([x, z, s / seg, e], v * 4); R[v++] = r; } B.set([x, z, 1, 0], v * 4); R[v++] = r; for (let s = 0; s < seg - 1; s++) { const a = v0 + s * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const a = v0 + (seg - 1) * 2; I.push(a, a + 1, a + 2); }
  const G = new THREE.InstancedBufferGeometry(); G.setAttribute('aB', new THREE.BufferAttribute(B, 4)); G.setAttribute('aR', new THREE.BufferAttribute(R, 1)); G.setIndex(new THREE.BufferAttribute(v > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1)); return G;
}
function quadGeo(count, seed) { const B = [], R = [], I = []; for (let b = 0; b < count; b++) { const x = rnd(b, seed, 1), z = rnd(b, seed, 2), r = rnd(b, seed, 3), a = b * 4; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { B.push(x, z, j, i); R.push(r); } I.push(a, a + 1, a + 2, a, a + 2, a + 3); } const G = new THREE.InstancedBufferGeometry(); G.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(B), 4)); G.setAttribute('aR', new THREE.BufferAttribute(new Float32Array(R), 1)); G.setIndex(I); return G; }
function cardGeo(count, seed) { const B = [], Q = [], R = [], I = []; let v = 0; for (let b = 0; b < count; b++) { const x = rnd(b, seed, 1), z = rnd(b, seed, 2), r = rnd(b, seed, 3); for (let c = 0; c < 2; c++) { const a = v; for (const t of [0, .5, 1]) for (const u of [0, 1]) { B.push(x, z, 0, c); Q.push(u, t); R.push(r); v++; } for (const o of [0, 2]) I.push(a + o, a + o + 1, a + o + 2, a + o + 1, a + o + 3, a + o + 2); } } const G = new THREE.InstancedBufferGeometry(); G.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(B), 4)); G.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array(Q), 2)); G.setAttribute('aR', new THREE.BufferAttribute(new Float32Array(R), 1)); G.setIndex(I); return G; }

export class GroundCover {
  constructor(shared, q, hf, scene, under, noise) {
    this.hf = hf; this.noise = noise; const RM = (vs, fs, u, d = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...shared, ...u }, side: THREE.DoubleSide, defines: { GTAPS: Math.max(2, q.taps - 3), ...d } });
    const D = q.grass, bs = q.blade; this.layers = [];
    // [geometry, material, cell size, inner radius, outer radius, instance lod, max cells, test]
    const add = (geo, mat, cell, r0, r1, lod, order, test) => { const cap = Math.ceil(Math.PI * (r1 + cell * 1.5) ** 2 / cell ** 2 * .62) + 24, arr = new Float32Array(cap * 4), at = new THREE.InstancedBufferAttribute(arr, 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iC', at); geo.instanceCount = 0; const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m); this.layers.push({ geo, mat, cell, r0, r1, lod, at, arr, cap, test, tri: geo.index.count / 3 }); };
    const g = r => ({ uG: { value: new THREE.Vector4(r, bs, 0, 0) } }), any = (x, z, c) => this.rough(x, z, c) > .04;
    add(bladeGeo(Math.round(2350 * D), 3, 1), RM(BLADE_VS, BLADE_FS, g(17)), 3.5, 0, 15.5, 0, 50, any);
    add(bladeGeo(Math.round(1000 * D), 2, 2), RM(BLADE_VS, BLADE_FS, g(42)), 5, 11, 41, 1, 51, any);
    add(bladeGeo(Math.round(1150 * D), 1, 3), RM(BLADE_VS, BLADE_FS, g(110)), 10, 34, 108, 2.4, 52, any);
    const fl = (x, z, c) => this.flowers(x, z, c), fg = (r, stem) => ({ uG: { value: new THREE.Vector4(r, 1.15, 0, stem) } });
    add(quadGeo(Math.round(560 * Math.min(1, D + .2)), 5), RM(FLOWER_VS, FLOWER_FS, fg(150, 0)), 8, 0, 150, 0, 48, fl); add(quadGeo(Math.round(560 * Math.min(1, D + .2)), 5), RM(FLOWER_VS, FLOWER_FS, fg(16, 1)), 8, 0, 16, 0, 49, fl);
    const sz = under.meta.map(m => m.size); add(cardGeo(Math.round(84 * D), 9), RM(CARD_VS, CARD_FS, { ...g(24), uSz: { value: sz }, tUC: { value: under.c }, tUN: { value: under.n } }, { TURF: 1 }), 3.5, 0, 23, 0, 49, any);
    add(cardGeo(Math.round(20 * D), 7), RM(CARD_VS, CARD_FS, { ...g(62), uSz: { value: sz }, tUC: { value: under.c }, tUN: { value: under.n } }), 4, 0, 60, 0, 47, null);
  }
  rough(x, z, c) { let m = 0; for (const [a, b] of [[0, 0], [c, 0], [0, c], [c, c], [c / 2, c / 2]]) m = Math.max(m, this.hf.mask(x + a, z + b, 1)); return m + .06; }
  smp(u, v, c) { const n = this.noise.n, d = this.noise.data; u = (u - Math.floor(u)) * n - .5; v = (v - Math.floor(v)) * n - .5; const x = Math.floor(u), y = Math.floor(v), f = u - x, g = v - y, w = (a, b) => d[(((b + n) % n) * n + (a + n) % n) * 4 + c] / 255; return (w(x, y) * (1 - f) + w(x + 1, y) * f) * (1 - g) + (w(x, y + 1) * (1 - f) + w(x + 1, y + 1) * f) * g; }
  flowers(x, z, c) { for (const [a, b] of [[0, 0], [c, 0], [0, c], [c, c], [c / 2, c / 2]]) { const X = x + a, Z = z + b; if (this.hf.mask(X, Z, 1) > .4 && this.smp(X / 97 + .31, Z / 97 + .77, 2) * .72 + this.smp(X / 23 + .4, Z / 23 + .4, 3) * .34 > .53) return true; } return false; }
  update(cam, fr, high) { // refill visible cells; density itself is resolved per blade on the GPU
    let tris = 0; for (const L of this.layers) {
      const c = L.cell, R = L.r1 + c, x0 = Math.floor((cam.x - R) / c), x1 = Math.ceil((cam.x + R) / c), z0 = Math.floor((cam.z - R) / c), z1 = Math.ceil((cam.z + R) / c); let n = 0; L.cache ??= new Map(); if (L.cache.size > 6000) L.cache.clear();
      if (!high) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
        const cx = (x + .5) * c - cam.x, cz = (z + .5) * c - cam.z, d = Math.hypot(cx, cz); if (d > L.r1 + c * .7 || d < L.r0 - c * .7 || n >= L.cap) continue; const key = z * 65536 + x; let e = L.cache.get(key);
        if (e === undefined) { e = !L.test || L.test(x * c, z * c, c) ? this.hf.height((x + .5) * c, (z + .5) * c) : NaN; L.cache.set(key, e); } if (e !== e || !fr.sphereRel(cx, e - cam.y, cz, c * .75 + 1.2)) continue; const a = n++ * 4; L.arr[a] = x * c; L.arr[a + 1] = z * c; L.arr[a + 2] = c; L.arr[a + 3] = L.lod;
      }
      L.geo.instanceCount = n; if (n) { L.at.clearUpdateRanges(); L.at.addUpdateRange(0, n * 4); L.at.needsUpdate = true; } tris += n * L.tri;
    } this.tris = tris;
  }
}

export class Props {
  static async load(base, shared, q, hf, texs, scenes, onBytes) {
    const P = new Props(); P.hf = hf; P.q = q; const meta = await (await fetch(base + 'props.json')).json(), bin = (await fetchBin(base + 'props.bin', onBytes)).buffer;
    const mk = (fs, d, u, side) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PROP_VS, fragmentShader: fs, uniforms: { ...shared, ...u }, defines: d, side }), u = { tPC: { value: texs.c }, tPN: { value: texs.n } };
    const solid = mk(PROP_FS, { TAPS: q.taps }, u, THREE.FrontSide), leafy = mk(PROP_FS, { TAPS: Math.max(3, q.taps - 2) }, u, THREE.DoubleSide), sh = mk(`precision mediump float; out vec4 o; void main(){ o=vec4(1.); }`, { ORTHO: 1 }, scenes.shadowU, THREE.DoubleSide);
    P.kinds = {}; P.items = meta.map((m, i) => {
      const u16 = new Uint16Array(bin, m.off[0], m.nv * 3), pos = new Float32Array(m.nv * 3), uv16 = new Uint16Array(bin, m.off[1], m.nv * 2), uv = new Float32Array(m.nv * 2); for (let k = 0; k < pos.length; k++) { const a = k % 3; pos[k] = m.lo[a] + u16[k] / 65535 * (m.hi[a] - m.lo[a]); } for (let k = 0; k < uv.length; k++) uv[k] = uv16[k] / 65535 * m.uv;
      const base = { position: new THREE.BufferAttribute(pos, 3), uv: new THREE.BufferAttribute(uv, 2), aN: new THREE.BufferAttribute(new Int8Array(bin, m.off[2], m.nv * 4), 4, true) }, index = new THREE.BufferAttribute(new Uint16Array(bin, m.off[3], m.ni), 1), cap = m.kind === 'fern' ? 260 : 160;
      const pool = (scene, mat) => { const arr = new Float32Array(cap * 12), ib = new THREE.InstancedInterleavedBuffer(arr, 12).setUsage(THREE.DynamicDrawUsage), g = new THREE.InstancedBufferGeometry(); for (const k in base) g.setAttribute(k, base[k]); g.setIndex(index);['iA', 'iB', 'iC'].forEach((n, k) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, k * 4))); g.instanceCount = 0; const o = new THREE.Mesh(g, mat); o.frustumCulled = false; o.renderOrder = 20; scene.add(o); return { arr, ib, g, o, n: 0 }; };
      (P.kinds[m.kind] ??= []).push(i); return { ...m, cap, main: pool(scenes.main, m.kind === 'fern' ? leafy : solid), sh: m.kind === 'fern' ? null : [0, 1].map(c => pool(scenes.shadow[c], sh)) };
    });
    P.scatter(); return P;
  }
  scatter() {
    const hf = this.hf, C = 24, H = 960, n = H * 2 / C; this.C = C; this.H = H; this.nc = n; this.cells = Array.from({ length: n * n }, () => []);
    const put = (kind, x, z, s, yaw, sink, sd, tilt = 0) => { const ks = this.kinds[kind], id = ks[(rnd(sd, 3) * ks.length) | 0], e = 1, gx = (hf.height(x + e, z) - hf.height(x - e, z)) / 2, gz = (hf.height(x, z + e) - hf.height(x, z - e)) / 2, nx = -gx, nz = -gz, l = Math.hypot(nx, 1, nz); // align to slope: q = q(up->n) * q(yaw)
      let ax = nz / l, az = -nx / l, w = 1 + 1 / l; const q = Math.hypot(ax, az, w); ax /= q; az /= q; w /= q; const sy = Math.sin(yaw / 2), cy = Math.cos(yaw / 2); this.cells[Math.min(n - 1, ((z + H) / C) | 0) * n + Math.min(n - 1, ((x + H) / C) | 0)].push([x, hf.height(x, z) - sink, z, s, ax * cy - az * sy, w * sy, ax * sy + az * cy, w * cy, id, rnd(sd, 9), kind === 'fern' ? 1 : 0, kind]); };
    let sd = 1; const each = (g, f) => { const m = Math.floor(H * 2 / g); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { sd++; f(-H + (i + rnd(sd, 1)) * g, -H + (j + rnd(sd, 2)) * g, rnd(sd, 4), rnd(sd, 5), hf); } };
    const M = (x, z, c) => hf.mask(x, z, c);
    each(13, (x, z, a, b) => { const f = M(x, z, 0), r = M(x, z, 2); if (a < .20 * f + r * .9 + .008) put('rock', x, z, (.28 + 1.15 * b ** 3.2) * (r > .2 ? 1.7 : 1), b * 97, .06 + .18 * b, sd); });
    each(34, (x, z, a, b) => { if (a < .22 * M(x, z, 0) + M(x, z, 2)) put('boulder', x, z, .8 + 1.9 * b * b, b * 71, .25, sd); });
    each(21, (x, z, a, b) => { if (M(x, z, 0) > .75) { if (a < .30) put('log', x, z, 1.25 + 1.5 * b, b * 91, .04, sd); else if (a < .46) put('stump', x, z, .75 + .7 * b, b * 91, .06, sd); } });
    each(8, (x, z, a, b) => { if (M(x, z, 0) > .7 && a < .34) put('branch', x, z, 1 + 1.6 * b, b * 91, .015, sd); });
    each(3.4, (x, z, a, b) => { if (Math.abs(x) < 640 && Math.abs(z) < 640 && M(x, z, 0) > .55 && a < .20 + .34 * Math.max(0, Math.sin(x * .09 + Math.sin(z * .07) * 2) * Math.sin(z * .083))) put('fern', x, z, .9 + .95 * b, b * 91, .02, sd); });
  }
  update(cam, fr, sim) {
    for (const it of this.items) { it.main.n = 0; if (it.sh) it.sh[0].n = it.sh[1].n = 0; } const Rf = 34 * Math.min(1.3, this.q.lod0 / 24), R = 150, C = this.C, H = this.H, n = this.nc; let tris = 0;
    const lo = v => Math.max(0, Math.floor((v - R + H) / C)), hi = v => Math.min(n - 1, Math.floor((v + R + H) / C));
    const push = (it, P, e, fade) => { if (P.n >= it.cap) return; const a = P.arr, k = P.n++ * 12; a[k] = e[0]; a[k + 1] = e[1]; a[k + 2] = e[2]; a[k + 3] = e[3]; a[k + 4] = e[4]; a[k + 5] = e[5]; a[k + 6] = e[6]; a[k + 7] = e[7]; a[k + 8] = it.layer; a[k + 9] = e[9]; a[k + 10] = e[10]; a[k + 11] = fade; };
    for (let z = lo(cam.z); z <= hi(cam.z); z++) for (let x = lo(cam.x); x <= hi(cam.x); x++) for (const e of this.cells[z * n + x]) { const dx = e[0] - cam.x, dz = e[2] - cam.z, d = Math.hypot(dx, dz), it = this.items[e[8]], k = e[11]; if (k === 'fern') { if (d > Rf || (sim.t > 0 && sim.t - sim.arrival(e[0], e[2]) > .15)) continue; if (fr.sphereRel(dx, e[1] - cam.y, dz, 1.6)) push(it, it.main, e, Math.min(1, (Rf - d) / 7)); continue; }
      const big = k === 'log' ? 4 * e[3] : 2.2 * e[3]; if (d > (k === 'branch' ? 28 : 40 + 45 * big)) continue; if (fr.sphereRel(dx, e[1] - cam.y, dz, big)) push(it, it.main, e, 1); if (sim.shDirty[0] && d < sim.shR[0] + 6) push(it, it.sh[0], e, 1); if (sim.shDirty[1] && k !== 'branch' && d < sim.shR[1] + 6) push(it, it.sh[1], e, 1); }
    for (const it of this.items) for (const [i, P] of [it.main, ...(it.sh || [])].entries()) { if (i && !sim.shDirty[i - 1]) continue; P.g.instanceCount = P.n; P.o.visible = P.n > 0; if (P.n) { P.ib.clearUpdateRanges(); P.ib.addUpdateRange(0, P.n * 12); P.ib.needsUpdate = true; if (!i) tris += P.n * it.ni / 3; } } this.tris = tris;
  }
  collide(p) { const C = this.C, H = this.H, n = this.nc, x = Math.floor((p.x + H) / C), z = Math.floor((p.z + H) / C); for (let j = z - 1; j <= z + 1; j++) for (let i = x - 1; i <= x + 1; i++) { if (i < 0 || j < 0 || i >= n || j >= n) continue; for (const e of this.cells[j * n + i]) { if (e[11] !== 'rock' && e[11] !== 'boulder' && e[11] !== 'stump') continue; const r = e[3] * (e[11] === 'rock' ? .85 : .62); if (r < .45) continue; const dx = p.x - e[0], dz = p.z - e[2], d = Math.hypot(dx, dz), q = r + .2; if (d < q && d > 1e-4) { p.x = e[0] + dx * q / d; p.z = e[2] + dz * q / d; } } } }
}
