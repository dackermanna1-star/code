import * as THREE from 'three';
import { G, HASH, SKYMAP, ATMOS_U, DRYBOX, ATMOS } from '../core/glsl.js';
import { pass, run, rt } from '../core/passes.js';
import { buildTables, ATM, transmittance } from './atmosphere.js';
import { streamTex } from '../core/materials.js';
const TILE = /* glsl */`
vec3 h33(vec3 p,float P){p=mod(p,P);p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float wor(vec3 x,float P){x*=P;vec3 i=floor(x),f=fract(x);float d=1.;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int c=-1;c<2;c++){vec3 g=vec3(a,b,c),o=h33(i+g,P)+g-f;d=min(d,dot(o,o));}return 1.-sqrt(d);}
float gd(vec3 i,vec3 f,vec3 o,float P){vec3 g=h33(i+o,P)*2.-1.;return dot(g,f-o);}
float per(vec3 x,float P){x*=P;vec3 i=floor(x),f=fract(x),u=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(mix(gd(i,f,vec3(0,0,0),P),gd(i,f,vec3(1,0,0),P),u.x),mix(gd(i,f,vec3(0,1,0),P),gd(i,f,vec3(1,1,0),P),u.x),u.y),mix(mix(gd(i,f,vec3(0,0,1),P),gd(i,f,vec3(1,0,1),P),u.x),mix(gd(i,f,vec3(0,1,1),P),gd(i,f,vec3(1,1,1),P),u.x),u.y),u.z);}
`;
const CLOUDS = /* glsl */`
uniform sampler3D tN3,tD3;uniform sampler2D tNoise,tSky,tPrev;uniform float uFr,uAcc;uniform vec4 uC;uniform vec4 uC2;uniform vec3 uS1,uE1,uAmbT,uAmbB;uniform float uT;
// uC: coverage, density, base km, top km ; uC2: megastructure amount, cirrus, wind offset km xy
float remap(float v,float a,float b,float c,float d){return c+(v-a)/(b-a)*(d-c);}
// one cloud the size of a country: a stacked tower with a flaring crown, its surface pushed in and out by noise at three scales
float mega(vec3 p){vec2 q=p.xz-vec2(20.5,17.);float r=length(q),h=p.y;if(r>17.||h>13.)return 0.;float y=clamp((h-1.1)/11.2,0.,1.);float R=mix(6.4,4.6,smoothstep(0.,.45,y))+7.*pow(smoothstep(.62,.90,y),1.6)-9.*smoothstep(.93,1.,y);R+=.55*sin(h*1.9+1.)*(1.-y);
 vec3 n=texture(tN3,p*.045+.13).gba,m=texture(tN3,p*.13+.4).gba;R+=(n.x-.55)*5.2+(m.x-.5)*2.6+(m.y-.5)*1.1;float d=smoothstep(0.,1.15,R-r)*smoothstep(1.0,1.35,h+.25*(m.x-.5));return d;}
float dens(vec3 p,bool hi){float sg=smoothstep(.7,.95,uC.x),lo=uC.z+.62*sg*(texture(tNoise,(p.xz+uC2.zw)*.052).r*.7+texture(tNoise,(p.xz+uC2.zw)*.17+.3).g*.35-.2);float H=(p.y-lo)/(uC.w-lo);float M=uC2.x>.001?mega(p)*uC2.x:0.;if((H<0.||H>1.)&&M<=0.)return 0.;vec3 q=p+vec3(uC2.z,0.,uC2.w);
 float w=texture(tNoise,q.xz*.021).r*.65+texture(tNoise,q.xz*.057+.31).r*.35;float cov=clamp(uC.x*1.32-.16+(w-.5)*1.55,0.,1.);
 float prof=smoothstep(0.,.10,H)*smoothstep(1.,mix(.35,.75,cov),H);vec4 n=texture(tN3,q*vec3(.142,.18,.142)+vec3(0.,uT*.0006,0.));float f=n.g*.625+n.b*.25+n.a*.125;float b=remap(n.r,f-1.,1.,0.,1.);
 float d=max(0.,remap(b*prof,1.-cov,1.,0.,1.))*cov;if(M>0.)d=max(d,clamp(remap(M*(.62+.55*n.g),.34,1.,0.,1.),0.,1.)*.85);if(d<=0.)return 0.;
 if(hi){vec3 e=texture(tD3,q*1.05+n.g*.35).rgb;float x=e.r*.6+e.g*.27+e.b*.13;x=mix(x,1.-x,clamp(H*4.,0.,1.));d=max(0.,remap(d,x*.34,1.,0.,1.));}return d*uC.y;}
float hgp(float c,float g){float k=1.+g*g-2.*g*c;return (1.-g*g)/(12.566*k*sqrt(k));}
vec4 clouds(vec3 rd,float jit){vec3 ro=vec3(0.,6360.05,0.);float lo=uC2.x>.001?min(uC.z,1.0):uC.z,hiT=uC2.x>.001?max(uC.w,12.6):uC.w;
 float b=dot(ro,rd);float D0=b*b-dot(ro,ro)+(6360.+lo)*(6360.+lo),D1=b*b-dot(ro,ro)+(6360.+hiT)*(6360.+hiT);float t0=-b+sqrt(D0),t1=-b+sqrt(D1);if(rd.y<-.012||t0>85.)return vec4(0.,0.,0.,1.);t1=min(t1,min(t0+34.,110.));
 int N=uC2.x>.001?92:52;if(uC2.x>.001)t1=min(t1,t0+46.);float dt=(t1-t0)/float(N);float T=1.,dep=0.,wd=0.;vec3 L=vec3(0.);float c=dot(rd,uS1);float ph0=mix(hgp(c,.82),hgp(c,-.22),.38);
 float t=t0+dt*jit;for(int i=0;i<N;i++){vec3 wp=ro+rd*t;vec3 p=vec3(wp.x,length(wp)-6360.,wp.z);float d=dens(p,true);if(d>.001){
   float od=0.,s=.09;vec3 lp=p;for(int k=0;k<5;k++){lp+=uS1*s;od+=dens(lp,k<2)*s;s*=1.85;}od*=14.;float H=clamp((p.y-lo)/(hiT-lo),0.,1.);
   vec3 sc=vec3(0.);float a=1.,bb=1.,cc=1.;for(int o=0;o<3;o++){sc+=uE1*a*exp(-od*bb)*mix(hgp(c,.82*cc),hgp(c,-.22*cc),.38);a*=.55;bb*=.32;cc*=.55;}sc*=2.6*(1.-.6*exp(-d*26.));
   vec3 am=mix(uAmbB,uAmbT,.25+.75*sqrt(H))*(.35+.65*exp(-d*2.));am=mix(vec3(dot(am,vec3(.25,.65,.1))),am,.62);am*=mix(1.,.16+1.75*pow(texture(tNoise,(p.xz+uC2.zw)*.036+.21).r*.62+texture(tNoise,(p.xz+uC2.zw)*.11).g*.38,1.5),smoothstep(.7,.95,uC.x));vec3 S=sc+am*.92;float e=exp(-d*dt*17.);L+=T*(1.-e)*S;dep+=t*T*(1.-e);wd+=T*(1.-e);T*=e;if(T<.008){T=0.;break;}}
  t+=dt;}
 vec4 r=vec4(L,T);if(uC2.y>0.&&rd.y>.0){float tc=(9.2)/(rd.y+.035);vec2 q=rd.xz*tc+uC2.zw*1.6;q=mat2(.8,.6,-.6,.8)*q;float n=texture(tNoise,q*vec2(.011,.034)+texture(tNoise,q*.013).rg*.12).r,m=texture(tNoise,q*vec2(.041,.13)).g;float ci=smoothstep(.50,.92,n*.75+m*.35)*uC2.y*smoothstep(.02,.22,rd.y);vec3 cc=uE1*(.055+.35*hgp(c,.6))+uAmbT*.55;r.rgb+=T*ci*cc*.75;r.a*=1.-ci*.6;}
 if(wd>0.){float dd=dep/wd;float f=exp(-dd/52.);vec3 sk=skyLut(tSky,normalize(vec3(rd.x,max(rd.y,.015),rd.z)));r.rgb=mix(sk*(1.-T),r.rgb,f);}
 float hz=smoothstep(-.012,.02,rd.y);r=mix(vec4(0.,0.,0.,1.),r,hz);return r;}
`;
export const NB = 6;
const BODIES = /* glsl */`
#define NB ${NB}
uniform sampler2D tMoon,tStars,tNoise2;uniform vec4 uB[NB],uBt[NB];uniform vec3 uBL,uBsun;uniform float uStar,uDisc;uniform mat3 uStarM;
// uB: direction + sin(angular radius); uBt: type(1 moon,2 gas giant,3 ringed,4 rust), brightness, spin, ring tilt
vec4 bodies(vec3 d,out float occ){vec3 c=vec3(0.);occ=0.;for(int i=0;i<NB;i++){float ty=uBt[i].x;if(ty<.5||uBt[i].y<=.001)continue;vec3 q=uB[i].xyz;float r=uB[i].w,b=dot(d,q);if(b<.2)continue;vec3 X=normalize(cross(vec3(0.,1.,0.),q)),Y=cross(q,X);float tl=uBt[i].w;vec3 A=normalize(Y*cos(tl)+X*sin(tl));
  float D=b*b-1.+r*r;vec4 ring=vec4(0.);if(ty>2.5&&ty<3.5){vec3 N=normalize(A+q*.32);float t=dot(q,N)/dot(d,N);vec3 h=d*t-q;float rr=length(h)/r;if(t>0.&&rr>1.28&&rr<2.35){float g=textureLod(tNoise2,vec2(rr*.9,.37),2.).r*.7+textureLod(tNoise2,vec2(rr*2.6,.61),2.).g*.4;float al=smoothstep(1.28,1.40,rr)*smoothstep(2.35,2.22,rr)*(1.-.8*smoothstep(.05,.02,abs(rr-1.96)))*(.30+.70*smoothstep(.30,.72,g));float bh=dot(h,uBL);float sh=(bh<0.&&length(h-uBL*bh)<r)?.12:1.;ring=vec4(vec3(.82,.72,.58)*(.35+.5*g)*sh,al);if(D>0.&&t>b-sqrt(D))ring.a=0.;}}
  if(D>0.){float t=b-sqrt(D);vec3 n=(d*t-q)/r;float e=smoothstep(0.,.035,sqrt(D)/r);float nl=dot(n,uBL);vec3 Z=normalize(cross(X,A)),X2=cross(A,Z);vec3 l=vec3(dot(n,X2),dot(n,A),dot(n,Z));float lon=atan(l.x,-l.z)/6.28318+.5+uBt[i].z,lat=asin(clamp(l.y,-1.,1.))/3.14159+.5;vec3 al;
   if(ty<1.5){vec3 m=textureLod(tMoon,vec2(lon,1.-lat),0.).rgb;float hx=textureLod(tMoon,vec2(lon+.0022,1.-lat),1.).g-textureLod(tMoon,vec2(lon-.0022,1.-lat),1.).g,hy=textureLod(tMoon,vec2(lon,1.-lat-.0044),1.).g-textureLod(tMoon,vec2(lon,1.-lat+.0044),1.).g;nl+=(-hx*dot(uBL,X2)-hy*dot(uBL,A))*.75*(1.-smoothstep(0.,.7,nl));al=pow(m,vec3(1.9))*.86;nl=smoothstep(-.02,.22,nl)*(.62+.38*max(nl,0.));}
   else if(ty<3.5){float w=texture(tNoise2,vec2(lon*2.,lat*3.)).r*.05+texture(tNoise2,vec2(lon*5.,lat*9.)).g*.018;float ba=texture(tNoise2,vec2(.13,(lat+w)*1.7)).r*.65+texture(tNoise2,vec2(.53+lon*.06,(lat+w)*6.)).g*.35;al=ty<2.5?mix(vec3(.55,.33,.20),vec3(.86,.74,.58),smoothstep(.3,.7,ba)):mix(vec3(.50,.47,.38),vec3(.80,.74,.60),smoothstep(.3,.7,ba));al*=.62;nl=smoothstep(-.10,.72,nl)*1.5;}
   else{float k=texture(tNoise2,vec2(lon*3.,lat*2.)).r;al=mix(vec3(.30,.12,.07),vec3(.62,.34,.2),smoothstep(.3,.7,k))*(.7+.5*texture(tNoise2,vec2(lon*11.,lat*7.)).g)*.7;nl=smoothstep(-.05,.7,nl)*1.4;}
   vec3 col=al*nl*uBsun*uBt[i].y/3.14159;c=mix(c,col,e);occ=max(occ,e*min(1.,uBt[i].y));}
  c=mix(c,ring.rgb*uBsun*.15*uBt[i].y,ring.a);occ=max(occ,ring.a*.8*min(1.,uBt[i].y));}return vec4(c,occ);}
vec3 stars(vec3 d){vec3 q=uStarM*d;vec2 u=vec2(atan(q.x,q.z)/6.28318+.5,.5-asin(clamp(q.y,-1.,1.))/3.14159);vec3 s=pow(textureLod(tStars,u,0.).rgb,vec3(2.9))*2.2;float l=dot(s,vec3(.3,.6,.1));s=mix(vec3(.84,.95,1.16)*l*.6,s,smoothstep(.03,.5,l));return s*uStar;}
`;
const CORE = /* glsl */`
uniform sampler2D tCloudA,tCloudB;uniform float uMix,uDetail;uniform vec3 uGroundC;
vec4 cloudAt(vec3 d){float e=asin(clamp(d.y,0.,1.))/1.5707963;vec2 u=vec2(atan(d.x,d.z)/TAUX+.5,sqrt(e));vec4 a=textureLod(tCloudA,u,0.),b=textureLod(tCloudB,u,0.);return mix(a,b,uMix);}
vec3 skyBase(vec3 d,bool cl){vec3 dd=normalize(vec3(d.x,max(d.y,.0),d.z));vec3 L=skyLut(uSkyView,dd)*uFogTint;if(cl){vec4 c=cloudAt(dd);L=L*c.a+c.rgb*mix(vec3(1.),uFogTint,.5);}L+=uFlash*.5*(.4+.6*dd.y);if(d.y<0.)L=mix(L,uGroundC,smoothstep(0.,-.06,d.y));return L;}
`;
export class Sky {
  constructor(r, q) {
    this.r = r; const tb = buildTables(); this.sv = rt(256, 160, { wrapS: THREE.RepeatWrapping }); G.uSkyView.value = this.sv.texture; this.E0 = 13.2;
    const S = this.S = { uSunD: { value: new THREE.Vector3() }, uE: { value: new THREE.Vector3() }, uMoonD: { value: new THREE.Vector3(0, 1, 0) }, uEm: { value: new THREE.Vector3() }, tTrans: { value: tb.trans }, tMS: { value: tb.ms }, uNight: { value: new THREE.Vector3(.0009, .0014, .0028) } };
    this.mSky = pass(SKYMAP + ATM + `uniform vec3 uSunD,uE,uMoonD,uEm,uNight;void main(){vec3 d=skyDir(vUv);O=vec4(skyMarch(d,uSunD,uE,uMoonD,uEm,.2)+uNight*(.6+.8*(1.-abs(d.y))),1.);}`, S);
    // cloud noise volumes
    const mk3 = n => { const t = new THREE.WebGL3DRenderTarget(n, n, n, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false }); t.texture.minFilter = t.texture.magFilter = THREE.LinearFilter; t.texture.wrapS = t.texture.wrapT = t.texture.wrapR = THREE.RepeatWrapping; return t; };
    const N = q.noise3 || 96; this.n3 = mk3(N); this.d3 = mk3(32); const uz = { uZ: { value: 0 } };
    const m1 = pass(TILE + `uniform float uZ;void main(){vec3 p=vec3(vUv,uZ);float pf=0.,a=.5,s=0.;for(int i=0;i<4;i++){float f=4.*exp2(float(i));pf+=a*per(p,f);s+=a;a*=.5;}pf=clamp(pf/s*1.35+.5,0.,1.);float w1=wor(p,4.)*.625+wor(p,8.)*.25+wor(p,16.)*.125,w2=wor(p,8.)*.625+wor(p,16.)*.25+wor(p,24.)*.125,w3=wor(p,16.)*.7+wor(p,24.)*.3;float pw=clamp((pf-(w1-1.))/(2.-w1)*1.,0.,1.);pw=mix(pf,w1,.55)*1.12;O=vec4(clamp(pw,0.,1.),w1,w2,w3);}`, uz);
    const m2 = pass(TILE + `uniform float uZ;void main(){vec3 p=vec3(vUv,uZ);O=vec4(wor(p,3.),wor(p,6.),wor(p,10.),1.);}`, uz);
    for (let i = 0; i < N; i++) { uz.uZ.value = (i + .5) / N; run(r, m1, this.n3, i); } for (let i = 0; i < 32; i++) { uz.uZ.value = (i + .5) / 32; run(r, m2, this.d3, i); }
    this.CW = q.cloudW || 2048; this.CH = this.CW / 4; const co = { wrapS: THREE.RepeatWrapping }; this.cA = rt(this.CW, this.CH, co); this.cB = rt(this.CW, this.CH, co); this.cC = rt(this.CW, this.CH, co);
    for (const t of [this.cA, this.cB, this.cC]) { r.setRenderTarget(t); r.setClearColor(0, 1); r.clear(); } r.setRenderTarget(null);
    const C = this.C = { tN3: { value: this.n3.texture }, tD3: { value: this.d3.texture }, tNoise: G.uNoise, tSky: { value: this.sv.texture }, uC: { value: new THREE.Vector4(.4, 1, 1.5, 3.4) }, uC2: { value: new THREE.Vector4(0, .5, 0, 0) }, uS1: { value: new THREE.Vector3() }, uE1: { value: new THREE.Vector3() }, uAmbT: { value: new THREE.Vector3() }, uAmbB: { value: new THREE.Vector3() }, uT: { value: 0 }, tPrev: { value: null }, uFr: { value: 0 }, uAcc: { value: 1 } }; this.fr = 0;
    this.mCloud = pass(HASH + SKYMAP + CLOUDS + `void main(){float e=vUv.y*vUv.y*1.5707963,a=(vUv.x-.5)*TAUX;vec3 d=vec3(sin(a)*cos(e),sin(e),cos(a)*cos(e));vec4 c=clouds(d,fract(ign(gl_FragCoord.xy)+uFr));O=mix(texture(tPrev,vUv),c,uAcc);}`, C);
    this.tile = 0; this.TX = q.tx || 8; this.TY = 4; this.fade = 0;
    const B = this.B = { tMoon: { value: null }, tStars: { value: null }, tNoise2: G.uNoise, uB: { value: Array.from({ length: NB }, () => new THREE.Vector4()) }, uBt: { value: Array.from({ length: NB }, () => new THREE.Vector4()) }, uBL: { value: new THREE.Vector3() }, uBsun: { value: new THREE.Vector3(12, 12, 12) }, uStar: { value: 0 }, uDisc: { value: 1 }, uStarM: { value: new THREE.Matrix3() }, tCloudA: { value: this.cA.texture }, tCloudB: { value: this.cB.texture }, uMix: { value: 0 }, uDetail: { value: 1 }, uGroundC: { value: new THREE.Vector3(.2, .16, .1) }, uSunVis: { value: new THREE.Vector3() }, uSunD: S.uSunD };
    this.tM = streamTex('assets/tex/moon.webp', { mean: [.4, .4, .4], pri: 4, size: 2048 }); this.tS = streamTex('assets/tex/stars.webp', { mean: [0, 0, 0], pri: 1, size: 4096 }); B.tMoon.value = this.tM; B.tStars.value = this.tS;
    const gl = {}; for (const k of ['uTime', 'uSunDir', 'uSunCol', 'uFogTint', 'uFlash', 'uSeaCol', 'uFog', 'uSea', 'uPoolCam', 'uSkyView']) gl[k] = G[k];
    this.dome = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthWrite: false, depthTest: true, uniforms: { ...gl, ...B, ...{ uSeaL: G.uSea } }, vertexShader: `out vec3 vD;void main(){gl_Position=vec4(position.xy,1.,1.);vec3 v=vec3((position.xy+projectionMatrix[2].xy)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.);vD=(inverse(viewMatrix)*vec4(v,0.)).xyz;}`,
      fragmentShader: `precision highp float;in vec3 vD;out vec4 O;uniform vec3 uSunD,uSunVis;` + HASH + SKYMAP + ATMOS_U + DRYBOX + ATMOS + CORE + BODIES + `void main(){vec3 d=normalize(vD);vec3 dd=normalize(vec3(d.x,max(d.y,.0),d.z));vec3 L=skyLut(uSkyView,dd)*uFogTint;float occ;float up=smoothstep(-.004,.01,d.y);vec4 b=bodies(d,occ);vec3 ex=exp(-vec3(.05,.10,.22)/max(d.y+.035,.02)*.9);vec4 c=cloudAt(dd);
 vec2 w=(vec2(texture(tNoise2,dd.xz/(dd.y+.12)*1.3).g,texture(tNoise2,dd.zx/(dd.y+.12)*1.3+.4).g)-.5)*.010*uDetail;c=cloudAt(normalize(dd+vec3(w.x,w.y*.5,w.y)));
 vec3 st=stars(d)*(1.-occ);vec3 X=b.rgb*ex+st*ex;L*=1.-uDisc*occ*up;float cs=dot(d,uSunD);float a=acos(clamp(cs,-1.,1.));float R=.0062;float disc=smoothstep(R,R*.90,a);float limb=sqrt(max(0.,1.-min(1.,a*a/(R*R))));X+=uSunVis*disc*(.45+.55*limb)*150.*(1.-occ);
 L=(L+X*up)*c.a+c.rgb*mix(vec3(1.),uFogTint,.5);L+=uFlash*.5*(.4+.6*dd.y)*(1.2-c.a);
 if(d.y<0.)L=mix(L,skyLut(uSkyView,normalize(vec3(d.x,.01,d.z)))*uFogTint*.92,smoothstep(0.,-.03,d.y));
 vec3 ro=cameraPosition;float wp=waterPath(ro,d,3000.);if(wp>0.)L=waterFog(L,ro,d,3000.);O=vec4(L,1.);}`})); this.dome.frustumCulled = false; this.dome.renderOrder = 900;
    this.mEnv = pass(HASH + SKYMAP + ATMOS_U + CORE + BODIES + `void main(){vec3 d=octD(vUv);float o;vec3 L=skyBase(d,true);if(d.y>0.)L+=bodies(d,o).rgb*.8;O=vec4(min(L,vec3(60.)),1.);}`, { ...gl, ...B });
    this.last = { t: 0 }; this.amb = { top: new THREE.Vector3(.4, .6, 1), hs: new THREE.Vector3(.5, .5, .5), ho: new THREE.Vector3(.5, .5, .5), gr: new THREE.Vector3(.3, .2, .1) };
  }
  sunAt(el, az, out) { const c = Math.cos(el); return out.set(Math.sin(az) * c, Math.sin(el), -Math.cos(az) * c); }
  // state: { sunDir, moonDir, moonE, cover, dens, base, top, mega, cirrus, wind, ambient tint }
  update(st) {
    const S = this.S, C = this.C; S.uSunD.value.copy(st.sunDir); S.uE.value.setScalar(this.E0 * (st.sunScale ?? 1)); S.uMoonD.value.copy(st.moonDir); S.uEm.value.set(.75, .88, 1.1).multiplyScalar(st.moonE);
    run(this.r, this.mSky, this.sv);
    C.uC.value.set(st.cover, st.dens, st.base, st.top); C.uC2.value.set(st.mega, st.cirrus, st.wx, st.wz); C.uT.value = st.t; const key = st.keyIsMoon ? st.moonDir : st.sunDir; C.uS1.value.copy(key); C.uE1.value.copy(st.cloudE); C.uAmbT.value.copy(this.amb.top).multiplyScalar(.95); C.uAmbB.value.copy(this.amb.gr).multiplyScalar(.8).addScaledVector(this.amb.ho, .25);
    this.B.uBL.value.copy(st.bodyLight); this.B.uStar.value = st.stars; this.B.uSunVis.value.copy(st.sunVis); this.B.uStarM.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.9, st.starRot, .35)));
    this.B.uGroundC.value.copy(st.ground);
  }
  clouds(all) { // amortised: one tile per call, then cross-fade to the finished panorama
    const n = this.TX * this.TY, C = this.C; C.tPrev.value = this.cB.texture; C.uAcc.value = all === true ? 1 : this.acc ?? .5; C.uFr.value = (this.fr * .618034) % 1; const step = () => { const i = this.tile % this.TX, j = Math.floor(this.tile / this.TX) % this.TY, w = this.CW / this.TX, h = this.CH / this.TY; this.cC.scissorTest = true; this.cC.scissor.set(i * w, j * h, w, h); run(this.r, this.mCloud, this.cC); this.cC.scissorTest = false; this.tile++; };
    if (all) { this.tile = 0; for (let i = 0; i < n; i++)step(); const a = this.cB; this.cB = this.cC; this.cC = this.cA; this.cA = a; this.bind(); this.B.uMix.value = 1; this.fade = 1; this.tile = 0; this.fr++; return; }
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + 1 / n); this.B.uMix.value = this.fade; }
    if (this.tile < n) step(); else if (this.fade >= 1) { const a = this.cA; this.cA = this.cB; this.cB = this.cC; this.cC = a; this.fade = 0; this.B.uMix.value = 0; this.bind(); this.tile = 0; this.fr++; }
  }
  bind() { this.B.tCloudA.value = this.cA.texture; this.B.tCloudB.value = this.cB.texture; }
}
