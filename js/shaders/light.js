// Screen-space passes: occlusion, volumetric light, deferred lighting, and the composite that adds water and air.
import { HEAD } from './common.js';
/** Scene lights, shadow maps and the canopy map. */
export const LIGHTS = /* glsl */`
uniform sampler2D tDepth,uShN,uShF,uShL,uCanT; uniform mat4 uIVP,uVPj,uMN,uMF,uML; uniform vec3 uSunDir,uSunCol,uSkyCol,uHorCol,uCanCol,uBounce; uniform vec4 uCov,uShTex; // texel near, texel far, 1/width near, 1/width far
#define SHR 240.
uniform vec4 uLPos,uLDir,uLCol;          // w: type 0 none 1 flashlight 2 torch | cos spill | range
uniform vec4 uFog;                       // density, ground mist, mist height, anisotropy
vec3 wpos(vec2 uv,float d){ vec4 p=uIVP*vec4(vec3(uv,d)*2.-1.,1.); return p.xyz/p.w; }
// leaf area above a point, from a top-down map of the crowns
vec2 canopy(vec2 xz){ return texture(uCanT,(xz-uCov.xy)*uCov.z+.5).rg; }
float skyVis(vec3 p,vec2 c){ float h=c.y/max(c.x,1e-3)*60.; return exp(-c.x*16.*smoothstep(h+6.,h-7.,p.y)*.5); }
float shTap(sampler2D t,vec3 s){ return step(s.z,texture(t,s.xy).r); }
float sunShadow(vec3 p,vec3 n,float j){
 vec4 a=uMN*vec4(p+n*.035,1.); vec3 s=a.xyz*.5+.5; bool near=all(lessThan(abs(s.xy-.5),vec2(.48))); float tx=uShTex.x,soft=uShTex.z; if(!near){ a=uMF*vec4(p+n*.14,1.); s=a.xyz*.5+.5; if(any(greaterThan(abs(s.xy-.5),vec2(.495)))) return 1.; tx=uShTex.y; soft=uShTex.w; }
 s.z-=near?.00022:.0007; float an=j*6.2832; vec2 r0=vec2(cos(an),sin(an)); mat2 R=mat2(r0.x,r0.y,-r0.y,r0.x);
 // blocker distance sets the penumbra: crisp under a fern, a soft sun-disc image from 25 m of canopy
 float zb=0.,nb=0.; for(int i=0;i<5;i++){ vec2 o=R*(sqrt((float(i)+.5)/5.)*vec2(cos(float(i)*2.4),sin(float(i)*2.4)))*soft*.16; float z=near?texture(uShN,s.xy+o).r:texture(uShF,s.xy+o).r; if(z<s.z){ zb+=z; nb+=1.; } }
 if(nb<.5) return 1.; float pr=clamp((s.z-zb/nb)*SHR*.0047*soft,tx*1.1,.17*soft); float v=0.; for(int i=0;i<8;i++){ float fi=float(i)+.5; vec2 o=R*(sqrt(fi/8.)*vec2(cos(fi*2.4),sin(fi*2.4)))*pr; v+=near?shTap(uShN,vec3(s.xy+o,s.z)):shTap(uShF,vec3(s.xy+o,s.z)); }
 return v/8.; }
float lampShadow(vec3 p,vec3 n,float j){ vec3 L=uLPos.xyz-p; float d=length(L); vec4 a=uML*vec4(p+n*(.008+.006*d)+L/d*.012,1.); if(a.w<=0.) return 1.; vec3 s=a.xyz/a.w*.5+.5; if(any(greaterThan(abs(s.xy-.5),vec2(.497)))) return uLPos.w>1.5?1.:0.;
 s.z-=.00004+.0002/max(a.w,.2); float an=j*6.2832,pr=(uLPos.w>1.5?.0030:.0011)*(1.+1.4/max(a.w,.5)); float v=0.; for(int i=0;i<6;i++){ float fi=float(i)+.5,t=fi*2.4+an; v+=shTap(uShL,vec3(s.xy+sqrt(fi/6.)*vec2(cos(t),sin(t))*pr,s.z)); } return v/6.; }
/** Beam profile of a reflector torch: hot spot, smooth corona, faint spill and slight rings. */
float beam(vec3 dir){ float c=dot(dir,uLDir.xyz); if(c<=0.) return 0.; float a=acos(min(c,1.)); float hot=exp(-a*a*230.),cor=exp(-a*a*26.)*.20,sp=smoothstep(.74,.60,a)*.024; float ring=1.+.10*sin(a*95.)*smoothstep(.05,.16,a)*smoothstep(.5,.25,a); return (hot+cor+sp)*ring*smoothstep(.76,.70,a); }
vec3 lamp(vec3 p,out vec3 L){ L=uLPos.xyz-p; float d2=max(dot(L,L),.03); L*=inversesqrt(d2); if(uLPos.w<.5) return vec3(0.); return uLCol.rgb*(uLPos.w<1.5?beam(-L):1.)/d2; }
`;
export const BRDF = /* glsl */`
float ggx(float nl,float nv,float nh,float lh,float ro,float f0){ float a=ro*ro,a2=a*a,d=nh*nh*(a2-1.)+1.; float k=a*.5+.03; float v=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); float f=f0+(1.-f0)*pow(1.-lh,5.); return a2/(PI*d*d+1e-7)*v*f; }
/** Diffuse + transmitted + specular for one light. Leaves pass yellow-green light straight through. */
vec3 shade(vec3 alb,float tr,vec3 n,vec3 v,vec3 l,float ro,float film){ float nl=dot(n,l),nv=abs(dot(n,v))+1e-3; vec3 h=normalize(v+l); float nh=sat(dot(n,h)),lh=sat(dot(l,h)); float f=sat(nl);
 vec3 c=alb*f*(1.-.25*tr); float b=sat(-nl); float fw=pow(sat(dot(-v,l)),4.); if(tr>.01){ vec3 t=alb*vec3(1.35,1.12,.42)*1.25; c+=tr*t*(b*.85+.25*sat(.35-abs(nl))+fw*.55*sat(.3+b)); }
 c+=f*min(ggx(f,nv,nh,lh,max(ro,.05),.04),24.); if(film>.05) c+=film*.55*f*min(ggx(f,nv,nh,lh,.13,.03),24.); return c; }
`;
export const SKY = /* glsl */`
uniform vec3 uSkyZen,uSkyHor,uDiscCol,uDiscDir; uniform vec2 uCloud; uniform float uStars,uFlash; uniform vec3 uFlashDir;
vec3 sky(vec3 d,bool disc){ float u=max(d.y,.0); vec3 c=mix(uSkyHor,uSkyZen,pow(u,.55)); float m=dot(d,uDiscDir); c+=uDiscCol*(pow(sat(m),350.)*.010+pow(sat(m),24.)*.0022);
 vec2 q=d.xz/(u+.16)*1.1+uWind.xy*uTime*.004; float n=vn(q*1.3)*.5+vn(q*2.9+3.)*.27+vn(q*6.3+8.)*.15+vn(q*13.)*.08; float cl=smoothstep(1.-uCloud.x,1.-uCloud.x*.55+.12,n); vec3 cc=mix(uSkyHor*1.35+uDiscCol*.002,uSkyHor*.42,uCloud.y*(.55+.6*n)); c=mix(c,cc,cl*.96); c+=uFlash*vec3(.75,.82,1.)*(.25+1.4*n*n)*(.35+pow(sat(dot(d,uFlashDir)),3.)*2.);
 if(disc){ c+=uDiscCol*smoothstep(.99985,.99993,m)*(1.-cl); if(uStars>0.){ vec3 s=d*190.; vec3 i=floor(s); float h=h12(i.xy+i.z*31.7); if(h>.9965) c+=uStars*(1.-cl)*smoothstep(.5,.1,length(fract(s)-.5))*(h-.9965)*280.*vec3(.9,.95,1.1); } } return c; }
`;
export const AO_FS = /* glsl */`${HEAD} uniform sampler2D tDepth,tG1; uniform mat4 uIVP; uniform vec2 uProj; in vec2 vUv; out vec4 o;
vec3 wp(vec2 uv){ float d=texture(tDepth,uv).r; vec4 p=uIVP*vec4(vec3(uv,d)*2.-1.,1.); return p.xyz/p.w; }
void main(){ float d=texture(tDepth,vUv).r; if(d>=1.){ o=vec4(1.); return; } vec3 p=wp(vUv),n=octD(texture(tG1,vUv).xy); float z=distance(p,uCam),j=dith(gl_FragCoord.xy); float R=min(.9,.25+z*.09); vec2 rs=R*uProj/z*.5; float s=0.; const int N=8; for(int i=0;i<N;i++){ float a=(float(i)+j)/float(N),t=a*6.2832*3.+j*6.2832; vec2 u=vUv+vec2(cos(t),sin(t))*rs*(a*a*.92+.05); vec3 q=wp(u)-p; float q2=dot(q,q),vn_=dot(q,n)-.012-.002*z; s+=max(0.,vn_)/(q2+.02*R)*smoothstep(R*R,0.,q2)*R; } o=vec4(pow(sat(1.-s*.62/float(N)*2.2),1.35),0.,0.,1.); }`;
export const VOL_FS = (steps) => /* glsl */`${HEAD}${LIGHTS} in vec2 vUv; out vec4 o; uniform sampler2D tG1;
float hg(float c,float g){ float k=1.+g*g-2.*g*c; return (1.-g*g)/(4.*PI*k*sqrt(k)); }
void main(){ float dz=texture(tDepth,vUv).r; vec3 p=wpos(vUv,min(dz,.99999)),r=p-uCam; float D=length(r); r/=D; if(r.y<-.001){ float w=-uCam.y/r.y; if(w>0.) D=min(D,w); } float far=min(D,62.),j=dith(gl_FragCoord.xy); vec3 L=vec3(0.); float T=1.; float ps=hg(dot(r,uSunDir),uFog.w)*.75+.02,t0=0.;
 const int N=${steps}; for(int i=0;i<N;i++){ float a=(float(i)+1.)/float(N); float t1=far*a*a,dt=t1-t0; float t=mix(t0,t1,j); t0=t1; vec3 q=uCam+r*t; float nz=vn3(q*vec3(.22,.38,.22)+vec3(uWind.x*uWindT*.25,-uTime*.03,uWind.y*uWindT*.25)); float de=uFog.x*(.55+.9*nz)+uFog.y*exp(-max(q.y+.1,0.)/uFog.z)*nz*nz*2.; 
  vec2 c=canopy(q.xz); float sv=skyVis(q,c); vec3 S=(uSkyCol*vec3(.92,1.,.86)*sv*.55+uCanCol*(.5+.5*sv)*.9)*.30;
  if(uSunCol.g>1e-7){ vec4 m=uMF*vec4(q,1.); vec3 s=m.xyz*.5+.5; float v=all(lessThan(abs(s.xy-.5),vec2(.495)))?shTap(uShF,s-vec3(0.,0.,.0008)):1.; S+=uSunCol*v*ps*4.5; }
  if(uLPos.w>.5&&t<26.){ vec3 l; vec3 e=lamp(q,l); if(e.g>1e-7){ vec4 m=uML*vec4(q,1.); vec3 s=m.xyz/m.w*.5+.5; float v=m.w>0.&&all(lessThan(abs(s.xy-.5),vec2(.497)))?shTap(uShL,s-vec3(0.,0.,.00005)):step(1.5,uLPos.w); S+=e*v*(uLPos.w>1.5?.055:(hg(dot(r,-l),.6)*.13+.002)*smoothstep(.3,5.,distance(q,uLPos.xyz))/(1.+2.2*uRain)); } }
  float k=exp(-de*dt); L+=S*T*(1.-k); T*=k; }
 if(D>62.){ float k=exp(-uFog.x*min(D-62.,dz>=1.?25.:200.)); float sv=exp(-canopy(uCam.xz+r.xz*55.).x*8.); L+=(uSkyCol*sv*.35+uCanCol)*.24*T*(1.-k); T*=k; }
 o=vec4(L,T); }`;
/** Dither in the fog is uniform over any 4x4 block, so a small depth-aware box removes it before upsampling. */
export const VBLUR_FS = /* glsl */`precision highp float; uniform sampler2D tVol,tDepth; uniform vec2 uVolR; in vec2 vUv; out vec4 o; float lin(float d){ return 18.2/(260.-d*259.93); }
void main(){ float z=lin(texture(tDepth,vUv).r); vec4 s=vec4(0.); float W=0.; for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ vec2 u=vUv+vec2(i,j)*uVolR; float d=lin(texture(tDepth,u).r),w=(abs(i)==2?.5:1.)*(abs(j)==2?.5:1.)/(1.+abs(min(d,62.)-min(z,62.))*9./(1.+min(z,62.)*.35)); s+=texture(tVol,u)*w; W+=w; } o=s/W; }`;
export const LIGHT_FS = /* glsl */`${HEAD}${LIGHTS}${BRDF}${SKY} uniform sampler2D tG0,tG1,tG2,tAO; uniform vec2 uAOr; in vec2 vUv; out vec4 o;
void main(){ float d=texture(tDepth,vUv).r; vec3 p=wpos(vUv,d),v=normalize(uCam-p); if(d>=1.){ vec3 r=-v,c=sky(r,true); float az=atan(r.z,r.x),e=r.y+.10*(vn(vec2(az*9.,r.y*14.))-.5)+.07*(vn(vec2(az*31.,r.y*40.))-.5); float wall=1.-smoothstep(.20,.50,e); if(wall>0.) c=mix(c,(uCanCol*.30+uSkyCol*.012+uSunCol*.0006)*mix(.35,1.5,vn(vec2(az*60.,r.y*70.))*vn(vec2(az*22.,r.y*19.)+5.)*1.6),wall); o=vec4(c,0.); return; }
 vec4 a=texture(tG0,vUv),b=texture(tG1,vUv),c=texture(tG2,vUv); vec3 alb=a.rgb*a.rgb,n=octD(b.xy); float tr=a.a,ro=b.z,film=c.g,j=dith(gl_FragCoord.xy),z=distance(p,uCam);
 float ao=texture(tAO,vUv).r*.5+.125*(texture(tAO,vUv+uAOr*vec2(1.5,.5)).r+texture(tAO,vUv+uAOr*vec2(-.5,1.5)).r+texture(tAO,vUv+uAOr*vec2(-1.5,-.5)).r+texture(tAO,vUv+uAOr*vec2(.5,-1.5)).r); float oc=ao*c.r;
 vec2 cn=canopy(p.xz); float sv=skyVis(p,cn); vec3 C=vec3(0.);
 // diffuse light of the forest: patches of sky, green glow of lit crowns, warm bounce off the litter
 float up=.5+.5*n.y; vec3 E=uSkyCol*sv*(.3+.7*up)+uCanCol*(.35+.65*sqrt(sv))*(.45+.55*up)+uBounce*(1.-up)*(.3+.7*sv); vec3 E2=uSkyCol*sv*(1.-.7*up)+uCanCol*(1.-.55*up)*(.35+.65*sqrt(sv)); C+=alb*E*oc; C+=tr*alb*vec3(1.25,1.1,.4)*E2*mix(1.,oc,.6)*.85;
 float f=.04+.96*pow(1.-sat(dot(n,v)),5.)*(1.-ro*.8); vec3 rd=reflect(-v,n); float ru=sat(rd.y*.7+.35); vec3 Er=uSkyCol*sv*ru*1.0+uCanCol*.7*(.4+.6*ru); C+=Er*(f*(1.-ro*.72)+film*.06*pow(1.-sat(dot(n,v)),3.))*oc*(b.a>.3?0.:1.);
 if(uSunCol.g>1e-7){ vec3 sn=dot(n,uSunDir)<0.?-n:n; float s=sunShadow(p,sn,j); if(s>0.) C+=uSunCol*s*shade(alb,tr,n,v,uSunDir,ro,film)*mix(1.,c.r,.35); }
 if(uLPos.w>.5){ vec3 l; vec3 e=lamp(p,l); if(max(e.r,e.g)>1e-6){ vec3 sn=dot(n,l)<0.?-n:n; float s=lampShadow(p,sn,j); C+=e*s*shade(alb,tr,n,v,l,ro,film)*mix(1.,c.r,.5); } C+=uLCol.rgb*alb*oc*(uLPos.w>1.5?.010:.0016)/(1.+.25*z*z)*(.6+.4*up); }
 o=vec4(C,b.a>.3?1.:0.); }`;

export const COMP_FS = /* glsl */`${HEAD}${LIGHTS}${BRDF}${SKY} uniform sampler2D tLit,tVol,tG1; uniform vec2 uVolR; uniform vec4 uWade[6]; in vec2 vUv; out vec4 o; uniform sampler2D tFlow;
// march the lit frame for a mirror ray; xyz colour, w hit
vec4 ssr(vec3 p,vec3 r,float j,float mx){ vec4 a=uVPj*vec4(p,1.); float t=.05,st=mx/18.; vec2 last=vUv; for(int i=0;i<18;i++){ t+=st*(.25+float(i)*.105)*(i==0?.3+j:1.); vec3 q=p+r*t; vec4 s=uVPj*vec4(q,1.); if(s.w<.05) break; vec3 u=s.xyz/s.w*.5+.5; if(any(greaterThan(abs(u.xy-.5),vec2(.5)))) break; float z=texture(tDepth,u.xy).r; if(z<u.z&&z<1.){ vec3 w=wpos(u.xy,z); float dz=length(q-uCam)-length(w-uCam); if(dz<.35+t*.28){ vec2 e=smoothstep(vec2(.5),vec2(.38),abs(u.xy-.5)); return vec4(min(texture(tLit,u.xy).rgb,vec3(60.)),e.x*e.y); } } last=u.xy; } return vec4(0.); }
float lin(float d){ return 18.2/(260.-d*259.93); }
vec3 envR(vec3 p,vec3 r){ vec2 c=canopy(p.xz+r.xz/max(r.y,.2)*14.); float sv=exp(-c.x*16.*.62); return sky(normalize(vec3(r.x,abs(r.y)+.02,r.z)),false)*sv+uCanCol*.42*(1.-sv); }
void main(){ float d=texture(tDepth,vUv).r,j=dith(gl_FragCoord.xy); vec3 p=wpos(vUv,d),r=normalize(p-uCam); vec4 lit=texture(tLit,vUv); vec3 C=lit.rgb; float tw=r.y<-1e-4?-uCam.y/r.y:1e9,D=distance(p,uCam);
 if(tw<D&&tw<160.){ // ------------------------------------------------ tea-coloured creek, surface at y=0
  vec3 w=uCam+r*tw; float dep=max(0.,-p.y); vec2 fl=texture(tFlow,(w.xz-uCov.xy)*uCov.z+.5).xy*2.-1.; float sp=.34; float fa=smoothstep(40.,6.,tw); vec2 g=vec2(0.);
  float ph=uTime*.45; for(int k=0;k<2;k++){ float f=fract(ph+.5*float(k)),wt=1.-abs(f*2.-1.); vec2 q=w.xz-fl*(f-.5)*sp*2.2+float(k)*5.3; const float e=.05; vec2 s=vec2(2.3,2.3); float h0=vn(q*s)+.5*vn(q*5.1)+.22*vn(q*12.),hx=vn((q+vec2(e,0))*s)+.5*vn((q+vec2(e,0))*5.1)+.22*vn((q+vec2(e,0))*12.),hy=vn((q+vec2(0,e))*s)+.5*vn((q+vec2(0,e))*5.1)+.22*vn((q+vec2(0,e))*12.); g+=wt*vec2(hx-h0,hy-h0)/e*.011; }
  if(uRain>.01&&tw<26.) g+=ripples(w.xz,sat(uRain*1.4))*.32*(1.-tw/26.); for(int i=0;i<6;i++){ vec4 s=uWade[i]; float a=uTime-s.z; if(s.w<=0.||a>3.5) continue; vec2 q=w.xz-s.xy; float L=length(q)+1e-3,x=(L-a*.75)*16.; g+=q/L*sin(x)*exp(-x*x*.03)*s.w*exp(-a*1.3)*.32; }
  g*=mix(.45,1.,fa); vec3 n=normalize(vec3(-g.x,1.,-g.y)); vec2 off=vec2(g.x*uVPj[0][0]+g.y*.3,g.y)*min(.16,dep*.3)*(1.5/(1.+tw*.25)); vec2 ruv=clamp(vUv+off,.002,.998); float d2=texture(tDepth,ruv).r; vec3 p2=wpos(ruv,d2); if(p2.y>.01){ ruv=vUv; p2=p; } vec3 bed=texture(tLit,ruv).rgb; float path=min(distance(p2,w),9.)+max(0.,-p2.y);
  vec3 ex=exp(-path*vec3(.55,1.25,2.9)); vec2 cn=canopy(w.xz); float sv=skyVis(w,cn); vec3 amb=uSkyCol*sv+uCanCol*.5; vec3 l,e=vec3(0.); float ls=0.; if(uLPos.w>.5){ e=lamp(w,l); ls=lampShadow(w,vec3(0,1,0),j); } float ss=uSunCol.g>1e-7?sunShadow(w,vec3(0,1,0),j):0.;
  vec3 wc=bed*ex+(amb*.55+uSunCol*ss*.5*sat(uSunDir.y)+e*ls*.35)*vec3(.030,.017,.006)*(1.-ex.g); float nv=sat(dot(n,-r)),F=.02+.98*pow(1.-nv,5.); vec3 rr=reflect(r,n); rr.y=abs(rr.y); vec4 h=ssr(w+vec3(0,.01,0),rr,j,26.); vec3 rc=mix(envR(w,rr),h.rgb,h.w);
  C=mix(wc,rc,F); if(ss>0.) C+=uSunCol*ss*sat(dot(n,uSunDir))*min(ggx(sat(dot(n,uSunDir)),nv+.01,sat(dot(n,normalize(uSunDir-r))),sat(dot(uSunDir,normalize(uSunDir-r))),.09,.02),40.); if(ls>0.) C+=e*ls*sat(dot(n,l))*min(ggx(sat(dot(n,l)),nv+.01,sat(dot(n,normalize(l-r))),sat(dot(l,normalize(l-r))),.08,.02),60.);
  float shore=smoothstep(.10,.0,dep); C=mix(C,lit.rgb*.72,shore*.75); D=tw; }
 else if(lit.a>.5){ vec3 n=octD(texture(tG1,vUv).xy); float nv=sat(dot(n,-r)),F=.02+.98*pow(1.-nv,5.); vec3 rr=reflect(r,n); rr.y=abs(rr.y); vec4 h=ssr(p+vec3(0,.01,0),rr,j,12.); C+=mix(envR(p,rr),h.rgb,h.w)*F; }
 // air: depth-aware upsample of the volumetrics
 vec4 V=vec4(0.); float W=0.; vec2 q=vUv/uVolR-.5,i0=floor(q),f=q-i0; float zs=lin(d); for(int i=0;i<4;i++){ vec2 o2=vec2(i&1,i>>1); vec2 u=(i0+o2+.5)*uVolR; float zd=lin(texture(tDepth,u).r); float wt=mix(1.-f.x,f.x,o2.x)*mix(1.-f.y,f.y,o2.y)*(1./(.04+abs(zd-zs)/(1.+zs)))+1e-4; V+=texture(tVol,u)*wt; W+=wt; } V/=W;
 o=vec4(max(C*V.a+V.rgb,0.),1.); }`;
