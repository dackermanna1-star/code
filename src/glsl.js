// GLSL shared by every material.  World space is metres, +x east, -z north, y up.
export const HEAD = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
precision highp sampler2DArray; precision highp sampler2DShadow;
#define PI 3.14159265
uniform mat4 uVP;            // rotation-only view * projection; geometry is camera-relative
uniform vec3 uCam; uniform float uLogC, uTime, uFrame;
uniform sampler2D tNoise;    // 256^2 tileable fbm, four independent channels
float sat(float x){ return clamp(x,0.,1.); } vec3 sat(vec3 x){ return clamp(x,0.,1.); }
float hash1(float n){ return fract(sin(n)*43758.5453); }
float hash2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 hash22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec3 hash32(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))+.61803399*mod(uFrame,64.)); } // golden-ratio sequence per pixel
vec4 logDepth(vec4 c){ c.z=(2.*log2(max(1e-6,c.w+1.))*uLogC-1.)*c.w; return c; }
float unlog(float d){ return exp2(d/uLogC)-1.; }
#ifdef ORTHO
vec4 project(vec3 wp){ return uVP*vec4(wp-uCam,1.); }   // shadow maps
#else
vec4 project(vec3 wp){ return logDepth(uVP*vec4(wp-uCam,1.)); }
#endif
vec3 rotQ(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
vec3 blackbody(float T){ // rough chromaticity, T in kK, unit-ish luminance
  vec3 c=vec3(1., sat(.39*log(max(T,.4)*10.)-.632), T<1.9?0.:sat(.543*log(T*10.-10.)-1.186)); return c*c; }
`;

// Event model on the GPU: everything destroyed by the impact is a pure function of (position, uT).
export const EVENT = /* glsl */`
uniform float uT;            // seconds since impact (negative before)
uniform float uTb, uD;       // blast arrival at the start point, impact distance [m]
uniform vec3 uImp;           // ground zero
uniform float uBurn;         // thermal damage 0..1 from the fireball's radiation
uniform float uHeat;         // current radiant heating
uniform vec4 uHits[12];      // local ejecta strikes: x, z, radius, age
uniform int uHitN;
float arrival(vec2 p){ return uTb*pow(length(p-uImp.xz)/uD,2.5); }
float blastAge(vec2 p){ return uT-arrival(p); }
vec2 blastDir(vec2 p){ return normalize(p-uImp.xz); }
// rolling ground wave ahead of the air blast (surface-wave speed ~3.6 km/s)
float groundWave(vec2 p){ if(uT<0.) return 0.; float d=length(p-uImp.xz), s=uT*uD/(uTb*.30)-d; if(s<-900.) return 0.;
  float env=smoothstep(-900.,300.,s)*exp(-max(s-300.,0.)/7000.); return env*2.6*sin(s*.0098)+env*.7*sin(s*.031+1.3); }
float hitDepth(vec2 p, out float scorch){ float h=0.; scorch=0.;
  for(int i=0;i<uHitN;i++){ vec4 q=uHits[i]; if(q.w<0.) continue; float r=length(p-q.xy)/q.z; if(r>3.5) continue; float g=sat(q.w*3.);
    float a=atan(p.y-q.y,p.x-q.x); float j=1.+.13*sin(a*5.+q.x)+.08*sin(a*11.+q.y);
    r*=j; h+=g*q.z*(r<1.?mix(-.42,.17,r*r):.17*exp(-(r-1.)*3.2)); scorch=max(scorch,g*(1.-smoothstep(1.1,3.2,r))); } return h; }
`;

export const TERRAIN_FN = /* glsl */`
uniform sampler2D tH0,tH1,tH2,tN0,tN1,tN2,tM0,tM1,tM2;
uniform float uCraterR, uCraterG;   // crater radius [m], growth 0..1
vec4 cubicW(float f){ vec4 n=vec4(1.,2.,3.,4.)-f, s=n*n*n; float x=s.x, y=s.y-4.*s.x, z=s.z-4.*s.y+6.*s.x; return vec4(x,y,z,6.-x-y-z)/6.; }
float hCubic(sampler2D t, vec2 uv, float N){ uv=uv*N-.5; vec2 f=fract(uv); uv-=f; vec4 xc=cubicW(f.x), yc=cubicW(f.y);
  vec4 c=uv.xxyy+vec2(-.5,1.5).xyxy, s=vec4(xc.xz+xc.yw,yc.xz+yc.yw), o=(c+vec4(xc.yw,yc.yw)/s)/N; float sx=s.x/(s.x+s.y), sy=s.z/(s.z+s.w);
  return mix(mix(textureLod(t,o.yw,0.).r,textureLod(t,o.xw,0.).r,sx),mix(textureLod(t,o.yz,0.).r,textureLod(t,o.xz,0.).r,sx),sy); }
vec3 mapW(vec2 p){ float m=max(abs(p.x),abs(p.y)); float a=1.-smoothstep(1750.,2030.,m), b=1.-smoothstep(13000.,16000.,m); return vec3(a,(1.-a)*b,(1.-a)*(1.-b)); }
float baseH(vec2 p){ vec3 w=mapW(p); float h=0.;
  if(w.x>0.) h+=w.x*hCubic(tH0,p/4096.+.5,2048.); if(w.y>0.) h+=w.y*hCubic(tH1,p/32768.+.5,1024.); if(w.z>0.) h+=w.z*hCubic(tH2,p/262144.+.5,1024.); return h; }
vec4 baseM(vec2 p){ vec3 w=mapW(p); vec4 m=vec4(0.); if(w.x>0.) m+=w.x*texture(tM0,p/4096.+.5); if(w.y>0.) m+=w.y*texture(tM1,p/32768.+.5); if(w.z>0.) m+=w.z*texture(tM2,p/262144.+.5); return m; }
vec4 baseMlod(vec2 p){ vec3 w=mapW(p); vec4 m=vec4(0.); if(w.x>0.) m+=w.x*textureLod(tM0,p/4096.+.5,0.); if(w.y>0.) m+=w.y*textureLod(tM1,p/32768.+.5,0.); if(w.z>0.) m+=w.z*textureLod(tM2,p/262144.+.5,0.); return m; }
vec3 baseN(vec2 p){ vec3 w=mapW(p); vec2 g=vec2(0.); if(w.x>0.) g+=w.x*(texture(tN0,p/4096.+.5).xy*8.-4.); if(w.y>0.) g+=w.y*(texture(tN1,p/32768.+.5).xy*8.-4.); if(w.z>0.) g+=w.z*(texture(tN2,p/262144.+.5).xy*8.-4.); return normalize(vec3(-g.x,1.,-g.y)); }
// transient crater: excavated bowl, uplifted rim, both fading out before they reach the player's surroundings
float craterH(vec2 p, float h, out float melt){ melt=0.; if(uCraterG<=0.) return h; vec2 q=p-uImp.xz; float r=length(q)/(uCraterR*uCraterG); if(r>4.) return h;
  float a=atan(q.y,q.x), nz=textureLod(tNoise,vec2(a*1.5915,r*.21),0.).r-.5, n2=textureLod(tNoise,q/9000.,0.).g-.5; r*=1.+nz*.16;
  float rim=2300.*uCraterG*(1.+nz*1.3+n2*.8), away=smoothstep(5000.,17000.,length(p));
  float d=r<1.?mix(-3400.*uCraterG,rim,r*r*r*(r*(6.*r-15.)+10.)):rim*pow(r,-3.2); d+=n2*900.*uCraterG*smoothstep(.5,1.,r)*(1.-smoothstep(1.,2.6,r));
  melt=away*(1.-smoothstep(.75,1.5,r+nz*.7)); return mix(h, (r<1.?mix(0.,h,r*r):h)+d, away*(1.-smoothstep(3.,4.,r))); }
float groundH(vec2 p){ float m,s; float h=baseH(p); if(uHitN>0) h+=hitDepth(p,s); return h+groundWave(p); }
`;

export const LIGHT = /* glsl */`
uniform vec3 uSunDir,uSunCol,uImpDir,uImpCol,uAmbS,uAmbG;
uniform sampler2DShadow tShadow; uniform mat4 uSM[3]; uniform vec4 uSC[3]; uniform vec2 uShFor; uniform float uShOn; uniform vec3 uHitDir,uHitCol; // flash of the strikes near the viewer
uniform sampler2D tSky; uniform vec4 uAsh;   // rgb: smoke/ash in-scatter, w: extinction per metre
uniform vec3 uDay;                            // how much of the clear-sky light is left
uniform float uFire;                          // flickering ambient from burning surroundings
vec3 ambient(vec3 n){ return mix(uAmbG,uAmbS,n.y*.5+.5)+uFire*vec3(1.,.32,.07)*(.6-.4*n.y); }
vec2 skyUV(vec3 d){ float az=atan(d.x,-d.z)/(2.*PI)+.5; float e=asin(clamp(d.y,-1.,1.))/(PI*.5); return vec2(az,.5+.5*sign(e)*sqrt(abs(e))); }
vec3 skyLut(vec3 d){ return textureLod(tSky,skyUV(d),0.).rgb*uDay; }
float shadowAt(vec3 wp, vec3 n, int taps, vec2 frag){ if(uShOn<.01) return 1.;
  float d=length(wp-uCam); int c=d<uSC[0].w?0:d<uSC[1].w?1:2; float nz=ign(frag); if(c<2 && d>uSC[c].w*(.86+.14*nz)) c++; if(d>uSC[2].w) return 1.;
  vec3 q=(uSM[c]*vec4(wp+n*uSC[c].x-uCam,1.)).xyz; vec2 lim=vec2(float(c)/3.,float(c+1)/3.); float r=uSC[c].y, s=0., a=nz*6.2832;
  for(int i=0;i<taps;i++){ float fi=float(i), rr=sqrt((fi+.5)/float(taps))*r, th=fi*2.39996+a; vec2 o=vec2(cos(th)/3.,sin(th))*rr; vec2 u=q.xy+o; u.x=clamp(u.x,lim.x+.0006,lim.y-.0006); s+=texture(tShadow,vec3(u,q.z)); }
  s/=float(taps); if(c==2) s=mix(s,1.,smoothstep(.8,1.,d/uSC[2].w)); return mix(1.,s,uShOn); }
vec3 oneLight(vec3 L, vec3 E, vec3 n, vec3 V, vec3 alb, float rough, float spec, float wrap, vec3 trans){
  float nl=dot(n,L); float d=max(0.,(nl+wrap)/(1.+wrap)); vec3 c=alb*d;
  if(spec>0.&&nl>0.){ vec3 H=normalize(L+V); float nh=max(0.,dot(n,H)), a=rough*rough, a2=a*a, q=nh*nh*(a2-1.)+1.; float D=a2/(q*q)*.25/max(.25,rough+.5); float f=.04+.96*pow(1.-max(0.,dot(V,H)),5.); c+=min(D,24.)*f*spec*nl; }
  c+=trans*(max(0.,-nl)*.55+.12+.75*pow(max(0.,dot(-V,L)),5.)); return c*E; }
vec3 lit(vec3 n, vec3 V, vec3 alb, float rough, float spec, float ao, float wrap, vec3 trans, float sh, float sunVis){
  vec3 c=alb*ambient(n)*ao;
  c+=oneLight(uSunDir,uSunCol*sunVis*mix(1.,sh,uShFor.x),n,V,alb,rough,spec,wrap,trans)*mix(.55,1.,ao);
  if(uHitCol.x>.002) c+=oneLight(uHitDir,uHitCol,n,V,alb,rough,spec,wrap,trans)*ao;
  if(uImpCol.x+uImpCol.y>.001) c+=oneLight(uImpDir,uImpCol*mix(1.,sh,uShFor.y),n,V,alb,rough,spec,wrap,trans)*mix(.55,1.,ao);
  return c; }
// aerial perspective: exponential Rayleigh + Mie + event smoke, inscatter looked up from the sky model
uniform sampler2D tVolRT; uniform vec2 uResI;
vec4 volAt(vec2 frag){ vec2 u=frag/uResI, t=.70/vec2(textureSize(tVolRT,0)); return .25*(texture(tVolRT,u+t)+texture(tVolRT,u-t)+texture(tVolRT,u+vec2(t.x,-t.y))+texture(tVolRT,u+vec2(-t.x,t.y))); }
vec3 fog(vec3 col, vec3 wp){ vec3 r=wp-uCam; float d=length(r); vec3 v=r/d; float y0=max(uCam.y+120.,0.), k=v.y*d; 
  float oR=d*exp(-y0/8000.)*(abs(k)<1.?1.:(1.-exp(-k/8000.))/(k/8000.)), oM=d*exp(-y0/1300.)*(abs(k)<1.?1.:(1.-exp(-k/1300.))/(k/1300.));
  vec3 od=vec3(5.8e-6,13.5e-6,33.1e-6)*oR*1.55+vec3(1.9e-5)*oM; vec3 T=exp(-od);
  vec3 h=normalize(vec3(v.x,max(v.y,.0)+.06,v.z)); vec3 L=skyLut(h)*vec3(.92,.98,1.04); float mu=max(0.,dot(v,uImpDir)); L+=uImpCol*(.012+.05*pow(mu,6.));
  col=col*T+L*(1.-T); if(uT>0.&&d>300.){ float a2=blastAge(wp.xz); if(a2>0.){ vec4 s=volAt(gl_FragCoord.xy); col=mix(col,s.rgb/max(1.-s.a,.05),smoothstep(0.,.30,a2)*(1.-s.a)*(1.-smoothstep(-.3,.1,blastAge(uCam.xz)))); } } // the surge swallows what it has reached
  float a=1.-exp(-uAsh.w*d*exp(-max(v.y*d,0.)/2400.)); return mix(col,uAsh.rgb,a); }
`;

export const WIND = /* glsl */`
uniform vec2 uWind;   // ambient wind vector [m/s]
vec3 windAt(vec2 p){ // xy: horizontal sway vector, z: gust 0..1
  vec4 a=textureLod(tNoise,p/260.-uWind*uTime/260.*1.4,0.), b=textureLod(tNoise,p/61.-uWind*uTime/61.*1.1,0.); float g=sat(a.r*1.7-.35)*.75+b.g*.35; return vec3(uWind*(g*.24+.03)+(b.rb-.5)*.35,g); }
`;
