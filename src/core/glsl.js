// Shared GLSL library + the global uniform block every material in the game references by identity.
import * as THREE from 'three';
export const NP = 14;                      // reflection probes
export const NL = 10;                      // unshadowed outdoor lights
export const ATLAS = { base: 256, cols: 4, rows: 4, cw: 384, ch: 256 };
const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }), v4 = (x = 0, y = 0, z = 0, w = 0) => ({ value: new THREE.Vector4(x, y, z, w) }), f = (x = 0) => ({ value: x }), t = () => ({ value: null });
export const G = {
  uTime: f(), uSunDir: v3(0, 1, 0), uSunCol: v3(10, 10, 10), uSH: { value: Array.from({ length: 9 }, () => new THREE.Vector3()) }, uFlash: v3(),
  uSkyView: t(), uFog: v4(1 / 22000, 1 / 900, 0, 0) /* density, height falloff, local fog density, local fog top */, uFogTint: v3(1, 1, 1),
  uVolA: t(), uVolB: t(), uRoomTex: t(), uVolMin: v3(), uVolInv: v3(1, 1, 1), uVolDim: v3(1, 1, 1),
  uAtlas: t(), uPrMin: { value: Array.from({ length: NP }, () => new THREE.Vector4()) }, uPrMax: { value: Array.from({ length: NP }, () => new THREE.Vector4()) }, uPrPos: { value: Array.from({ length: NP }, () => new THREE.Vector4()) },
  uWet: f(), uRain: f(), uRainMap: t(), uSea: v4(-1e4, 0, 0, 0) /* level, wave amp, storminess, active */, uSeaCol: v3(.010, .055, .065), uPoolCam: v4(), /* on, level, -, - */
  uCaustic: t(), uNoise: t(), uWaveN: t(), uCloudSh: v4(0, 0, 0, 0), uWind: v4(1, 0, .4, 0) /* dir.xz, strength, phase */, uCurl: f(0),
  uLights: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -999, 0, 0)) }, uLightC: { value: Array.from({ length: NL }, () => new THREE.Vector4()) },
  uExposureHint: f(1), uDry: f(1), uUnder: f(0), uDust: f(1),
};
export const HASH = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
export const SKYMAP = /* glsl */`
#define TAUX 6.28318530718
// lat-long with extra resolution at the horizon; used by sky-view LUT and cloud panorama
vec2 skyUV(vec3 d){float e=asin(clamp(d.y,-1.,1.));return vec2(atan(d.x,d.z)/TAUX+.5,.5+.5*sign(e)*sqrt(abs(e)/1.5707963));}
vec3 skyDir(vec2 uv){float v=uv.y*2.-1.,e=sign(v)*v*v*1.5707963,a=(uv.x-.5)*TAUX,c=cos(e);return vec3(sin(a)*c,sin(e),cos(a)*c);}
vec3 skyLut(sampler2D s,vec3 d){vec2 u=skyUV(d);return textureLod(s,vec2(u.x,clamp(u.y,.003,.997)),0.).rgb;}
vec2 octE(vec3 n){n/=(abs(n.x)+abs(n.y)+abs(n.z));vec2 o=n.y>=0.?n.xz:(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.);return o*.5+.5;}
vec3 octD(vec2 u){u=u*2.-1.;vec3 n=vec3(u.x,1.-abs(u.x)-abs(u.y),u.y);if(n.y<0.)n.xz=(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.);return normalize(n);}
`;
export const DRYBOX = /* glsl */`
// interior air pockets: the ocean may stand against the glass but never fills these
float boxSeg(vec3 ro,vec3 rd,vec3 a,vec3 b,float t0,float t1){vec3 i=1./(rd+vec3(1e-6)),p=(a-ro)*i,q=(b-ro)*i,m=min(p,q),M=max(p,q);return max(0.,min(min(M.x,min(M.y,M.z)),t1)-max(max(m.x,max(m.y,m.z)),t0));}
float drySeg(vec3 ro,vec3 rd,float t0,float t1){return boxSeg(ro,rd,vec3(-22.05,-.4,-9.05),vec3(22.05,9.,7.05),t0,t1)+boxSeg(ro,rd,vec3(-8.05,-.4,-11.05),vec3(8.05,9.,-9.05),t0,t1)+boxSeg(ro,rd,vec3(22.05,-3.,-7.05),vec3(36.05,3.9,7.05),t0,t1)+boxSeg(ro,rd,vec3(-34.05,-.4,-9.05),vec3(-22.05,3.9,-.95),t0,t1);}
bool isDry(vec3 p){return (abs(p.x)<22.05&&p.z>-9.05&&p.z<7.05)||(abs(p.x)<8.05&&p.z>-11.05&&p.z<0.)||(p.x>22.&&p.x<36.05&&abs(p.z)<7.05&&p.y<3.9)||(p.x<-22.&&p.x>-34.05&&p.z>-9.05&&p.z<-.95&&p.y<3.9);}
`;
export const ATMOS_U = /* glsl */`
uniform float uTime;uniform vec3 uSunDir,uSunCol,uFogTint,uFlash,uSeaCol;uniform vec4 uFog,uSea,uPoolCam;uniform sampler2D uSkyView;
`;
export const ATMOS = /* glsl */`
float waterPath(vec3 ro,vec3 rd,float L){
  if(uPoolCam.x>.5){float t=rd.y>1e-4?(uPoolCam.y-ro.y)/rd.y:1e5;return min(L,t);}
  float lv=uSea.x;if(uSea.w<.5||(ro.y>lv&&ro.y+rd.y*L>lv))return 0.;
  float t=(lv-ro.y)/(abs(rd.y)<1e-5?1e-5:rd.y),a=0.,b=L;if(ro.y>lv)a=t;else if(rd.y>0.)b=min(L,t);
  return max(0.,b-a-drySeg(ro,rd,a,b));}
vec3 waterFog(vec3 c,vec3 ro,vec3 rd,float L){float w=waterPath(ro,rd,L);if(w<=0.)return c;bool pool=uPoolCam.x>.5;
  float lv=pool?uPoolCam.y:uSea.x;vec3 k=pool?vec3(.20,.045,.030):vec3(.155,.052,.044);
  float dep=max(0.,lv-(ro.y+rd.y*min(L,60.)*.5));vec3 T=exp(-w*k);
  float sun=max(uSunDir.y,.02);vec3 li=(uSunCol*sun*.55+vec3(.9,1.,1.1)*dot(uFogTint,vec3(.33))*.4)*exp(-dep*k*.9);
  float ph=.55+1.3*pow(max(0.,dot(rd,uSunDir)*.5+.5),6.);vec3 S=(pool?vec3(.05,.20,.24):uSeaCol)*li*ph*(pool?.5:1.);
  return c*T+S*(1.-T);}
vec3 airFog(vec3 c,vec3 ro,vec3 rd,float L){
  float k=uFog.y,h0=max(ro.y,0.),dh=rd.y*L*k;float I=L*exp(-h0*k)*(abs(dh)>1e-4?(1.-exp(-dh))/dh:1.);
  vec3 tau=I*uFog.x*vec3(.72,.92,1.28);
  float lf=0.;if(uFog.z>0.){float a=uFog.w;lf=uFog.z*L*exp(-max(0.,h0)/a)*(abs(rd.y*L/a)>1e-3?(1.-exp(-rd.y*L/a))/(rd.y*L/a):1.);}
  vec3 T=exp(-tau-lf);vec3 hd=normalize(vec3(rd.x,max(rd.y,.012)*.6+.01,rd.z));vec3 S=skyLut(uSkyView,hd)*uFogTint;S=mix(S,vec3(1.04,1.,.95)*dot(S,vec3(.25,.6,.15)),max(1.-exp(-lf*1.6),smoothstep(1.5,5.,uFog.x*17000.)*.55)); /* droplets scatter every colour alike */ S+=uFlash*.25;
  return c*T+S*(1.-T);}
vec3 applyAtmos(vec3 c,vec3 p){vec3 ro=cameraPosition,d=p-ro;float L=length(d);d/=max(L,1e-4);
  float w=waterPath(ro,d,L);if(w>0.)return waterFog(c,ro,d,L);return airFog(c,ro,d,L);}
`;
export const LIB_U = ATMOS_U + /* glsl */`
#define NP ${NP}
#define NL ${NL}
uniform vec3 uSH[9];uniform sampler3D uVolA,uVolB;uniform sampler3D uRoomTex;uniform vec3 uVolMin,uVolInv,uVolDim;
uniform sampler2D uAtlas,uRainMap,uCaustic,uNoise,uWaveN;uniform vec4 uPrMin[NP],uPrMax[NP],uPrPos[NP],uCloudSh,uWind,uLights[NL],uLightC[NL];uniform float uWet,uRain,uDust;
`;
export const LIB = HASH + SKYMAP + DRYBOX + ATMOS + /* glsl */`
vec3 shIrr(vec3 n){vec3 r=uSH[0]*.886227+uSH[1]*1.023328*n.y+uSH[2]*1.023328*n.z+uSH[3]*1.023328*n.x+uSH[4]*.858086*n.x*n.y+uSH[5]*.858086*n.y*n.z+uSH[6]*(.743125*n.z*n.z-.247708)+uSH[7]*.858086*n.x*n.z+uSH[8]*.429043*(n.x*n.x-n.y*n.y);return max(r,vec3(0.))+uFlash*(.55+.45*n.y);}
// lattice points inside a floor slab (s to s+.5) mix the room below with whatever is above, so nothing is looked up there
float slabY(float y,float s){return y<s-.25||y>s+.75?y:y<s?s-.25:y>s+.5?s+.75:mix(s-.25,s+.75,(y-s)*2.);}
vec4 gi(vec3 p,vec3 n){ // rgb irradiance, a = how much open sky this point sees
  vec3 pq=p+n*.26;pq.y=slabY(slabY(pq.y,3.5),7.5);vec3 q=(pq-uVolMin)*uVolInv,m=min(q,1.-q)*uVolDim;m.y=(1.-q.y)*uVolDim.y; /* the floor lies on the lower face: no fade there */float w=clamp(min(m.x,min(m.y,m.z))*.5,0.,1.);vec3 o=shIrr(n);if(w<=0.)return vec4(o,1.);
  {vec3 c=q*uVolDim;ivec3 ic=clamp(ivec3(c),ivec3(0),ivec3(uVolDim)-1);int wl=int(texelFetch(uRoomTex,ic,0).g*255.+.5);if(wl>0){vec3 f=c-vec3(ic)-.5;if((wl&1)!=0)f.x=min(f.x,0.);if((wl&2)!=0)f.x=max(f.x,0.);if((wl&4)!=0)f.z=min(f.z,0.);if((wl&8)!=0)f.z=max(f.z,0.);q=(vec3(ic)+.5+f)/uVolDim;}}
  vec4 a=texture(uVolA,q);vec3 b=texture(uVolB,q).xyz*4.-2.;float bl=length(b)+1e-4,m1=min(bl*.5,.98),aa=(1.-m1)/(1.+m1);vec3 g=a.rgb*(aa+(1.-aa)*(2.+2.*m1)*pow(clamp(.5+.5*dot(b,n)/bl,0.,1.),1.+2.*m1))+uFlash*a.a*.5;return vec4(mix(o,g,w),mix(1.,a.a,w));}
int roomAt(vec3 p){vec3 q=(p-uVolMin)*uVolInv;if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return -1;return int(texelFetch(uRoomTex,ivec3(q*uVolDim),0).r*255.+.5)-1;}
vec3 atlasLvl(int i,vec2 o,int l){float s=l==0?256.:l==1?128.:l==2?64.:32.;vec2 c=vec2(float(i%${ATLAS.cols}),float(i/${ATLAS.cols}))*vec2(${ATLAS.cw}.,${ATLAS.ch}.)+(l==0?vec2(0.):vec2(256.,l==1?0.:l==2?128.:192.));
  return textureLod(uAtlas,(c+clamp(o*s,vec2(1.),vec2(s-1.)))/vec2(${ATLAS.cw * ATLAS.cols}.,${ATLAS.ch * ATLAS.rows}.),0.).rgb;}
vec3 atlas(int i,vec3 d,float r){vec2 o=octE(d);float l=clamp(sqrt(r)*3.6-.55,0.,3.);int a=int(l);vec3 x=atlasLvl(i,o,a);float fr=l-float(a);return fr>.01?mix(x,atlasLvl(i,o,min(a+1,3)),fr):x;}
vec3 skyRefl(vec3 r,float ro){return atlas(0,r,ro)+uFlash*(.3+.7*max(r.y,0.));}
vec3 specEnv(vec3 p,vec3 r,float ro,float sky,vec3 irr){ // parallax corrected room probe, else sky
  vec3 nn=normalize(r+normalize(cameraPosition-p)+1e-5); /* step off the surface: floors and walls lie on lattice faces */
  int i=roomAt(p+nn*.14+vec3(ign(gl_FragCoord.xy)-.5,0.,ign(gl_FragCoord.yx+7.)-.5)*.6*smoothstep(.12,.5,ro));
  if(i>=1&&uPrPos[i].w>.5){vec3 a=(uPrMin[i].xyz-p)/r,b=(uPrMax[i].xyz-p)/r,m=max(a,b);float t=max(0.,min(m.x,min(m.y,m.z)));vec3 d=p+r*t-uPrPos[i].xyz;return atlas(i,normalize(mix(d,r,ro*ro*.6)),ro);}
  float up=smoothstep(-.12,.10,r.y);return mix(irr*.30,skyRefl(r,ro),mix(up,1.,ro*.2)*mix(1.,smoothstep(.0,.65,sky),.9));}
float rainOpen(vec3 p){vec2 u=(p.xz-vec2(-64.))/128.;if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))))return 1.;return smoothstep(-.12,.10,p.y+.05-(texture(uRainMap,u).r*20.-6.));}
vec3 rippleN(vec2 p,float k){ // rings from individual rain drops
  vec2 g=vec2(0.);for(int L=0;L<2;L++){vec2 q=p*(L==0?5.5:8.3)+float(L)*17.3,c=floor(q);vec2 h=h22(c+floor(uTime*1.4+h12(c+3.1))*7.7);float t=fract(uTime*1.4+h12(c+3.1));vec2 d=fract(q)-.2-.6*h;float r=length(d),e=r-t*.55;float w=sin(e*42.)*exp(-e*e*260.)*(1.-t)*step(h12(c+t*0.+.5),k);g+=d/max(r,.02)*w;}return vec3(g*.55,0.);}
float caust(vec3 p,float dep){vec2 q=p.xz+uSunDir.xz/max(uSunDir.y,.25)*dep;vec2 a=q*.23+vec2(uTime*.021,uTime*.013),b=q*.19-vec2(uTime*.017,-uTime*.023)+.37;float c=min(texture(uCaustic,a).r,texture(uCaustic,b).r);float f=smoothstep(0.,.8,dep)*exp(-dep*.05);return mix(1.,.45+3.4*c*c*2.2,f);}
float cloudShadow(vec3 p){if(uCloudSh.w<=0.)return 1.;vec2 q=(p.xz+uSunDir.xz/max(uSunDir.y,.12)*(900.-p.y))*.00033+uCloudSh.xy;float n=texture(uNoise,q).r*.62+texture(uNoise,q*2.7+.3).g*.38;return 1.-uCloudSh.w*smoothstep(uCloudSh.z,uCloudSh.z+.16,n);}
`;
const CURL = /* glsl */`uniform float uCurl;vec3 curlW(vec3 w){vec2 d=w.xz-cameraPosition.xz;float r=max(0.,length(d)-160.);w.y+=uCurl*r*r;return w;}`;
export const VERT_LIB = CURL;
export function bindGlobals(sh, extra) { for (const k in G) sh.uniforms[k] = G[k]; if (extra) Object.assign(sh.uniforms, extra); }
export const FSQ_V = `out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
