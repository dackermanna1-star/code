import * as THREE from '../vendor/three.module.min.js';
import { HEAD, EVENT, LIGHT } from './glsl.js';

const FSQ = /* glsl */`in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,DEPTH,1.); }`;
export const FULL_VS = /* glsl */`precision highp float;\n#ifndef DEPTH\n#define DEPTH 0.\n#endif\n` + FSQ;

// ---------------------------------------------------------------- atmosphere (baked once: the sun does not move)
export const SKY_LUT_FS = /* glsl */`precision highp float; in vec2 vUv; out vec4 o; uniform vec3 uSunDir;
const float RG=6360e3, RT=6460e3; const vec3 BR=vec3(5.8e-6,13.5e-6,33.1e-6), BO=vec3(.65e-6,1.88e-6,.085e-6); const float BM=5.5e-6;
vec2 rs(vec3 o,vec3 d,float r){ float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c; if(h<0.) return vec2(1e9,-1e9); h=sqrt(h); return vec2(-b-h,-b+h); }
vec3 od(vec3 p,vec3 d){ float t=rs(p,d,RT).y; vec2 g=rs(p,d,RG); if(g.x>0.&&g.x<1e8) return vec3(1e3); vec3 s=vec3(0.); float dt=t/10.; for(int i=0;i<10;i++){ float h=length(p+d*(float(i)+.5)*dt)-RG; s+=vec3(exp(-h/8000.),exp(-h/1300.),max(0.,1.-abs(h-25e3)/15e3))*dt; } return s; }
void main(){ float az=(vUv.x-.5)*6.2831853, y=vUv.y*2.-1.; float el=sign(y)*y*y*1.5707963; vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el)); d.y=max(d.y,-.004); d=normalize(d);
  vec3 p=vec3(0.,RG+350.,0.); float t=rs(p,d,RT).y; vec3 S=vec3(0.),Sm=vec3(0.),Ms=vec3(0.); vec3 D=vec3(0.); const int N=40; float prev=0.;
  for(int i=0;i<N;i++){ float f=(float(i)+.5)/float(N); float tt=t*f*f, dt=t*2.*f/float(N); vec3 q=p+d*tt; float h=length(q)-RG; vec3 r=vec3(exp(-h/8000.),exp(-h/1300.),max(0.,1.-abs(h-25e3)/15e3))*dt; D+=r*.5; vec3 l=od(q,uSunDir);
    vec3 T=exp(-(BR*(D.x+l.x)+BM*1.1*(D.y+l.y)+BO*(D.z+l.z))); vec3 Tv=exp(-(BR*D.x+BM*1.1*D.y+BO*D.z)); S+=T*r.x; Sm+=T*r.y; Ms+=Tv*(BR*r.x+BM*r.y)*exp(-(BR*l.x+BO*l.z)*.35); D+=r*.5; }
  float mu=dot(d,uSunDir); float g=.78; float pr=.0596831*(1.+mu*mu), pm=.1193662*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
  vec3 c=(S*BR*pr+Sm*BM*pm+Ms*.030)*42.; o=vec4(c,1.); }`;

// ---------------------------------------------------------------- volumes seen against the sky: cumulus, plume, ejecta curtain
export const VOL = /* glsl */`
uniform sampler3D tVol; uniform vec4 uP1,uP2,uP3; uniform float uCloud, uCut;
float gPx, gD;   // pixel angle, distance of the current sample (same unit as the noise scale)
vec2 vn(vec3 p, float s, float o){ return textureLod(tVol,p/s+o,max(0.,log2(gD*gPx*64./s)-.3)).rg; }
float hg(float mu,float g){ return .0795775*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5); }
float frontR(float t){ return t<=0.?0.:uD*pow(t/uTb,.4); }
float cloudD(vec3 p, bool fine){ float h=(p.y-1500.)/1250.; if(h<0.||h>1.) return 0.; vec2 w=vec2(uTime*7.,uTime*2.);
  float cov=texture(tNoise,(p.xz+w)/31000.+vec2(.137,.605)).r*.75+texture(tNoise,(p.xz+w)/9300.+.31).g*.45; vec2 kd=normalize(uImp.xz); cov-=.34*uCut*smoothstep(.72,.96,dot(p.xz/(length(p.xz)+1.),kd))*smoothstep(1500.,6000.,length(p.xz)); cov=smoothstep(.555,.80,cov)*uCloud; if(cov<=0.) return 0.;
  float prof=smoothstep(0.,.09,h)*(1.-smoothstep(.25+.55*cov,.5+.5*cov,h)); float b=vn(vec3(p.xz+w,p.y*1.15),4700.,0.).r; float d=sat((b*prof-(1.-cov*.92))/(cov*.92+.02)); d=max(d,sat(cov*1.45-.62)*prof*sat(b*1.9-.35));
  if(fine&&d>0.){ float e=vn(vec3(p.xz+w*1.6,p.y),1150.,0.).g*.65+vn(p,390.,0.).g*.35; d=sat(d-(1.-e)*.34*(1.-d*.6)); }
  if(uT>0.){ float R=frontR(uT), r=length(p.xz-uImp.xz); d*=smoothstep(R-1500.,R+500.,r); }
  return d; }
// q: km from ground zero.  returns signed distance-ish field (negative inside), y: relative heat
vec2 plumeF(vec3 q, float t, bool fine){ float r=length(q.xz), y=q.y;
  float ball=length(vec3(q.x,(y-uP1.y)*uP3.z,q.z))-uP1.x;                                   // fireball that rises into the cap
  float cr=uP2.x*(1.+.9*exp(-max(y,0.)/5.)+.35*smoothstep(uP1.y*.5,uP1.y,y)); float col=max(r-cr,y-uP1.y);  // stem
  float k=4.; float a=min(ball,col); float e=max(k-abs(ball-col),0.)/k; a-=e*e*k*.25; float f=a;
  vec3 s=vec3(q.x,q.y-t*(.30+.25*exp(-r/20.)),q.z)+vec3(q.x,0.,q.z)/max(r,1.)*-t*.12; float n=vn(s,27.,0.).r-.5; float n2=vn(s,8.3,.3).r-.5; float amp=min(uP1.x*.42,7.);
  f-=n*amp*1.5+n2*amp*.55; if(fine) f-=(vn(s,2.7,0.).g-.5)*amp*.28;
  float heat=smoothstep(1.,-7.,f+n2*4.)*smoothstep(uP1.x*1.5,0.,abs(y-uP1.y))+.55*smoothstep(uP2.x*2.2,0.,r)*exp(-max(y,0.)/12.); return vec2(f,heat); }
// ground-hugging surge behind the shock: a gravity-current head several kilometres tall.  negative inside [km]
float surgeF(vec3 q, bool fine){ float r=length(q.xz), y=max(q.y,0.), h=uP1.z*(.28+.72*sat(1.-(uP1.w-r)/9.)); if(uP1.w<.5||r>uP1.w+4.||y>h+4.) return 9.;
  float f=max(r-uP1.w+.45*y*y/h,y-h); vec3 s=vec3(q.x,q.y-uT*.10,q.z)-vec3(q.x,0.,q.z)/max(r,1.)*uP1.w*.85; float g=smoothstep(0.,14.,uP1.w);
  f-=g*((vn(s,11.,0.).r-.5)*3.4+(vn(s,3.7,.4).r-.5)*1.5); if(fine) f-=g*((vn(s,1.3,0.).g-.5)*.62+(vn(s,.47,0.).g-.5)*.22); return f; }
float curtainD(vec3 q){ if(uP2.w<=0.) return 0.; float r=length(q.xz); float ys=(r-uP2.y)-uP2.z; float s=abs(q.y-ys)*.7071; float az=atan(q.z,q.x); float th=1.0+.10*max(q.y,0.);
  float st=texture(tNoise,vec2(az*2.2,.13+q.y*.0012)).r*.6+texture(tNoise,vec2(az*7.96,.57+q.y*.004)).g*.45; float top=uP2.y*.5+uP3.w*(.55+.9*st); return smoothstep(th*1.6,0.,s)*smoothstep(top,top*.35,q.y)*step(-1.,q.y)*smoothstep(.28,.8,st)*uP2.w; }
`;
export const VOLUME_FS = /* glsl */`${HEAD}${EVENT}${LIGHT}${VOL}
in vec2 vUv; out vec4 o; uniform mat4 uInvR, uPrevR; uniform sampler2D tHist; uniform vec2 uRes; uniform float uBlend; uniform vec3 uGlow;
void main(){ vec4 h4=uInvR*vec4(vUv*2.-1.,1.,1.); vec3 d=normalize(h4.xyz); gPx=length(dFdy(d)); float jit=ign(gl_FragCoord.xy); vec3 L=vec3(0.); float T=1.;
  vec3 key=uSunCol, kd=uSunDir; float muS=dot(d,uSunDir), muI=dot(d,uImpDir);
  // --- plume first (it is behind the local clouds)
  if(uT>0.&&d.y>-.03){ vec3 c0=(uCam-uImp)/1000.; float y0=c0.y; float R=max(max(uP1.y+uP1.x*1.25,uP1.w+4.),uP2.y+uP3.w+uP2.z)+3.; float b=dot(c0,d), c=dot(c0,c0)-R*R, h=b*b-c;
    if(h>0.){ h=sqrt(h); float t0=max(0.,-b-h), t1=-b+h; float yTop=max(uP1.y+uP1.x*1.4,uP3.w+4.); if(d.y>.001) t1=min(t1,(yTop-y0)/d.y); 
      if(t1>t0){ float pw=1.+1.5*smoothstep(28.,0.,t0), pf=0., tt, dt; vec3 sunK=uSunCol; float wd=0., wa=1e-4, far=d.y<0.?(y0+.4)/max(-d.y,1e-4)+3.:1e9;
        for(int i=0;i<PSTEPS;i++){ float f1=pow((float(i)+1.)/float(PSTEPS),pw), tp=t0+(t1-t0)*pf; dt=(t1-t0)*(f1-pf); tt=tp+dt*jit; pf=f1; if(tt>far) continue; gD=tt; vec3 q=c0+d*tt; q.y+=dot(q.xz-c0.xz,q.xz-c0.xz)/(2.*6371.); 
          if(q.y>-1.5){ vec2 f=plumeF(q,uT,true); float den=smoothstep(.6,-2.2,f.x);
            if(den>.002){ float od=den*1.1; float a=1.-exp(-od*dt*.9); float occ=smoothstep(3.,-6.,plumeF(q+uSunDir*4.5,uT,false).x); vec3 alb=mix(vec3(.30,.255,.22),vec3(.15,.12,.10),sat(uT/45.)); 
              vec3 s=alb*(sunK*(.08+.92*(1.-occ))*.36+uAmbS*.75*(1.-.5*occ)+uGlow*.5*exp(-max(q.y,0.)/14.));
              float k=uP3.x*f.y*(.72+.55*(vn(q-9.*vec3(0.,uT*.06,0.),9.,0.).r)); float e=pow(max(k,0.),4.); s+=blackbody(max(k,.7))*e*.55*uP3.y; L+=T*s*a; wd+=T*a*tt; wa+=T*a; T*=1.-a; }
            float sf=surgeF(q,true); if(sf<.25){ float den2=smoothstep(.25,-.45,sf); float a=1.-exp(-den2*dt*2.6); float y=max(q.y,0.), occ=smoothstep(1.1,-1.5,surgeF(q+uSunDir*1.15,false)); vec3 s=vec3(.165,.137,.112)*(sunK*(.03+.97*(1.-occ))*.36+uAmbS*(.16+.62*sat(y/uP1.z))*(1.-.45*occ))+uGlow*.085*exp(-y/.8)*(.4+.6*occ); L+=T*s*a; wd+=T*a*tt; wa+=T*a; T*=1.-a; }
            float cd=curtainD(q); if(cd>.003){ float a=1.-exp(-cd*dt*.22); float hot=exp(-uT/11.)*exp(-max(q.y,0.)/18.); vec3 s=vec3(.16,.135,.115)*(sunK*.28+uAmbS*.8)+uGlow*.12*exp(-max(q.y,0.)/20.)+blackbody(1.5)*hot*5.; L+=T*s*a; wd+=T*a*tt; wa+=T*a; T*=1.-a; } }
          if(T<.02) break; }
        // air between here and the plume
        float dd=wd/wa; vec3 ex=exp(-vec3(5.8e-3,13.5e-3,33.1e-3)*dd*.5*exp(-max(d.y,0.)*2.)); L=L*ex+(1.-T)*skyLut(normalize(vec3(d.x,max(d.y,.03),d.z)))*(1.-ex)*max(0.,1.-uAsh.w*9000.); } } }
  // --- local cumulus
  if(d.y>.012&&uCloud>.01){ float t0=(1500.-uCam.y)/d.y, t1=(2750.-uCam.y)/d.y; if(uCam.y>1500.){ t0=0.; } t1=min(t1,t0+9000.); 
    if(t0<60000.&&t1>0.){ float dt=(t1-t0)/float(CSTEPS), tt=t0+dt*jit, Tc=1.; vec3 Lc=vec3(0.); float ph=mix(hg(muS,.62),hg(muS,-.18),.45)*1.0+.035, phI=hg(muI,.5)+.05;
      for(int i=0;i<CSTEPS;i++){ vec3 p=uCam+d*tt; gD=tt; float den=cloudD(p,true);
        if(den>.004){ float od=0.; float st=70.; for(int j=0;j<4;j++){ od+=cloudD(p+uSunDir*st*1.4,j<2)*st*1.4; st*=2.1; } float sig=.021; float a=1.-exp(-den*sig*dt); float hh=sat((p.y-1500.)/1250.);
          float be=exp(-od*sig)*.75+.30*exp(-od*sig*.22); vec3 s=uSunCol*be*ph*5.2*(1.-exp(-den*9.)*.45)+uAmbS*(.38+.62*hh)*.82+uImpCol*phI*(.5+.5*sat(1.-hh))*2.2; Lc+=Tc*s*a; Tc*=1.-a; if(Tc<.02) break; }
        tt+=dt; }
      float far=1.-exp(-t0/26000.); Lc=mix(Lc,skyLut(normalize(vec3(d.x,max(d.y,.05),d.z)))*(1.-Tc),far*.85); float fd=smoothstep(60000.,30000.,t0); Lc*=fd; Tc=mix(1.,Tc,fd); L=Lc+Tc*L; T*=Tc; } }
  vec4 cur=vec4(L,T);
  // temporal accumulation: these volumes are far away, so rotation-only reprojection is exact enough
  vec4 pc=uPrevR*vec4(d,1.); vec2 pu=pc.xy/pc.w*.5+.5; if(pc.w>0.&&all(greaterThan(pu,vec2(0.)))&&all(lessThan(pu,vec2(1.)))){ vec4 h=texture(tHist,pu); cur=mix(h,cur,uBlend); }
  o=max(cur,vec4(0.)); }`;

// sky dome + everything composited over it; reused by the asteroid so clouds pass in front of it
export const SKYCOMP = /* glsl */`
uniform float uAshSky,uRe; uniform vec3 uGlow,uAstDir; uniform float uAstGlow,uAstAng;
vec3 overSky(vec3 bg, vec2 frag){ vec4 v=volAt(frag); return bg*v.a+v.rgb; }
vec3 ashSky(vec3 d, vec3 bg){ if(uAshSky<=.001) return bg; float dip=sqrt(max(uCam.y,0.)*3.14e-7); float y=max(d.y+dip,.0)+.10; vec2 q=d.xz/y; vec2 w=vec2(uTime*.004,uTime*.0022); float n=texture(tNoise,q*.055+w).r*.55+texture(tNoise,q*.16-w*1.7).g*.30+texture(tNoise,q*.47+w*2.).b*.15;
  float mu=max(0.,dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(uImp.x-uCam.x,0.,uImp.z-uCam.z)))); vec3 c=uAsh.rgb*(.45+1.1*n); c+=uGlow*(.10+.9*pow(mu,5.))*exp(-max(d.y,0.)*4.5)*(.35+1.2*n);
  float hot=smoothstep(.46,.72,n+.10*sin(uTime*.35+n*18.)); c+=uRe*mix(vec3(.20,.058,.022),vec3(1.4,.50,.16),hot)*(.35+1.1*hot)*(.45+.55*smoothstep(-.05,.5,d.y)); return mix(bg,c,uAshSky*smoothstep(-.02,.06,d.y+dip*1.3+.05)); }
`;
export const DOME_FS = /* glsl */`${HEAD}${EVENT}${LIGHT}${SKYCOMP}
in vec2 vUv; out vec4 o; uniform mat4 uInvR; uniform float uSunVis;
void main(){ vec3 d=normalize((uInvR*vec4(vUv*2.-1.,1.,1.)).xyz); vec3 c=skyLut(d); float mu=dot(d,uSunDir);
  c+=uSunCol*uSunVis*(smoothstep(.999975,.999989,mu)*160.+.16*pow(max(mu,0.),900.)+.03*pow(max(mu,0.),60.));
  float a=acos(clamp(dot(d,uAstDir),-1.,1.)); if(uAstGlow>0.) c+=uImpCol*(.030*exp(-a*3.5)+.11*exp(-a*11.))*uAstGlow+vec3(1.,.5,.2)*uAstGlow*.0;
  c=overSky(c,gl_FragCoord.xy); c=ashSky(d,c); o=vec4(c,1.); }`;

// ---------------------------------------------------------------- asteroid
const AST_VS = /* glsl */`${HEAD}
in vec3 position,normal; uniform vec3 uAst; uniform float uAstR; uniform vec4 uAstQ; out vec3 vN,vL,vW;
void main(){ vL=position; vN=rotQ(uAstQ,normal); vW=uAst+rotQ(uAstQ,position)*uAstR; gl_Position=project(vW); }`;
const AST_FS = /* glsl */`${HEAD}${EVENT}${LIGHT}${SKYCOMP}
in vec3 vN,vL,vW; out vec4 o; uniform vec3 uAstV; uniform float uEntry,uAlt; uniform vec4 uAstQ; uniform sampler2DArray tGC,tGN;
float nz(vec3 p){ vec3 a=abs(normalize(vL)); a=a*a*a*a; a/=a.x+a.y+a.z; return texture(tNoise,p.zy).r*a.x+texture(tNoise,p.xz).g*a.y+texture(tNoise,p.xy).b*a.z; }
void main(){ vec3 n=normalize(vN); vec3 a=abs(normalize(vL)); a*=a*a; a/=a.x+a.y+a.z; vec3 q=vL*1.35;
  #define TRI(s,l,t) (texture(t,vec3(q.zy*s,l)).rgb*a.x+texture(t,vec3(q.xz*s,l)).rgb*a.y+texture(t,vec3(q.xy*s,l)).rgb*a.z)
  vec3 r1=TRI(.55,3.,tGC), r2=TRI(2.3,7.,tGC), n1=TRI(.55,3.,tGN)*2.-1., n2=TRI(2.3,7.,tGN)*2.-1.;
  float b=nz(vL*.45), b2=nz(vL*1.9+.3), b3=nz(vL*6.); vec3 up=normalize(cross(n,vec3(.31,.94,.12))), sd=cross(n,up); n=normalize(n+(up*(n1.x*.9+n2.x*.8)+sd*(n1.y*.9+n2.y*.8)));
  vec3 alb=mix(vec3(.040,.036,.033),vec3(.115,.10,.088),r1.r*r1.r*1.6)*(.55+.9*b)*(.6+.8*b2); vec3 V=normalize(uCam-vW);
  vec3 c=alb*(uSunCol*max(0.,dot(n,uSunDir))*2.1+vec3(.02));
  // entry heating: leading face first, then fractures opening across the body
  float lead=sat(dot(normalize(vN),uAstV)*.5+.5); float vein=abs(b2+b3*.28-.60); float H=uEntry*uEntry; float cr=smoothstep(.055*(.4+H),.0,vein)*smoothstep(.12,.9,H+lead*.55);
  float molten=smoothstep(1.36-H*.50,1.78-H*.30,lead+b*.60+b3*.35)*H; float T=mix(1.0,2.7,sat(molten*1.1+cr*.35)); c+=blackbody(T)*(molten*molten*20.+cr*24.*(.35+lead))*H*(.35+1.3*r2.g)+vec3(1.,.30,.06)*pow(1.-max(0.,dot(normalize(vN),V)),3.)*lead*H*16.;
  // the column of sunlit air in front of it: high up it reads like a daytime moon
  vec3 d=-V; float air=1.-exp(-uAlt/9000.)*.93; vec3 sky=skyLut(d); vec3 ex=exp(-vec3(.045,.10,.25)*air/max(d.y,.08)); c=c*ex+sky*mix(.08,1.,air)*(1.-.62*uEntry);
  c=overSky(c,gl_FragCoord.xy); c=ashSky(d,c); o=vec4(min(c,vec3(3e4)),1.); }`;
const TRAIL_VS = /* glsl */`${HEAD}
in vec2 position; uniform vec3 uAst,uAstV; uniform float uAstR,uTrail; out vec2 vP; out float vS;
void main(){ float k=position.y; float s=k*k*uTrail-uAstR*1.9*(1.-k); vec3 c=uAst-uAstV*s; vec3 side=normalize(cross(uAstV,normalize(c-uCam))); float w=uAstR*(k<.02?1.6:1.75+1.25*sqrt(max(s,0.)/uAstR)*.55); vP=vec2(position.x,s/uAstR); vS=k; gl_Position=project(c+side*position.x*w); }`;
const TRAIL_FS = /* glsl */`${HEAD}
in vec2 vP; in float vS; out vec4 o; uniform float uEntry,uAstFade; 
void main(){ float s=vP.y, x=abs(vP.x); float n=texture(tNoise,vec2(vP.x*.21+.3,s*.045-uTime*.21)).r*.6+texture(tNoise,vec2(vP.x*.6,s*.13-uTime*.47)).g*.4; float edge=1.-smoothstep(.12+.35*n,.35+.6*n,x+max(0.,-s*.16));
  float core=exp(-x*x*(6.+1.*s)); float H=uEntry; float hot=exp(-max(s,0.)/ (5.+9.*H)); vec3 c=blackbody(1.3+3.4*hot*core)*(core*hot*85.+edge*hot*13.*n)*H*H; float smoke=edge*smoothstep(1.5,8.,s)*(1.-vS)*smoothstep(.15,.6,H)*.85; vec3 sm=mix(vec3(1.9,1.15,.72),vec3(3.2,3.3,3.5),smoothstep(6.,26.,s))*(.5+.8*n);
  c*=smoothstep(1.,.45,vS); float head=smoothstep(-.5,.7,s); o=vec4((c*head+sm*smoke)*uAstFade,smoke*uAstFade); }`;
const HALO_VS = /* glsl */`${HEAD}
in vec2 position; uniform vec3 uAst,uAstV; uniform float uAstR; out vec2 vP; void main(){ vP=position; vec3 c=uAst+uAstV*uAstR*.35; vec3 f=normalize(c-uCam), r=normalize(cross(f,vec3(0.,1.,0.))), u=cross(r,f); gl_Position=project(c+f*uAstR*1.3+(r*position.x+u*position.y)*uAstR*7.5); }`;
const HALO_FS = /* glsl */`${HEAD}
in vec2 vP; out vec4 o; uniform float uEntry,uAstFade; void main(){ float r=length(vP)*7.5; float g=exp(-max(r-.95,0.)*1.5)*7.5+exp(-r*.75)*1.8; g*=1.-smoothstep(.75,1.,length(vP)); vec3 c=mix(vec3(1.,.36,.10),vec3(1.,.78,.55),uEntry*.8)*g*uEntry*uEntry*2.4*smoothstep(.45,.95,r); o=vec4(c*uAstFade,0.); }`;

function asteroidGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 58), p = g.attributes.position, seen = new Map(), idx = [], P = [];
  for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`; let j = seen.get(k); if (j === undefined) { j = P.length / 3; seen.set(k, j); P.push(p.getX(i), p.getY(i), p.getZ(i)); } idx.push(j); }
  let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const h3 = (x, y, z, k) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ Math.imul(k, 974634777); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 * 2 - 1; };
  const vn = (x, y, z, k) => { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - a), v = f(y - b), w = f(z - c), l = (p, q, t) => p + (q - p) * t; return l(l(l(h3(a, b, c, k), h3(a + 1, b, c, k), u), l(h3(a, b + 1, c, k), h3(a + 1, b + 1, c, k), u), v), l(l(h3(a, b, c + 1, k), h3(a + 1, b, c + 1, k), u), l(h3(a, b + 1, c + 1, k), h3(a + 1, b + 1, c + 1, k), u), v), w); };
  const cr = []; for (let i = 0; i < 90; i++) { const z = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - z * z); cr.push([r * Math.cos(a), z, r * Math.sin(a), .045 + .42 * rnd() ** 4.2]); }
  const pos = new Float32Array(P.length);
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2]; let d = 1, a = .17, f = 1.15; for (let o = 0; o < 7; o++) { const v = vn(x * f + 7, y * f + 3, z * f + 11, o); d += a * (o < 2 ? v : (Math.abs(v) * -1.7 + .45)); a *= .5; f *= 2.03; }
    // big planar facets, as if shed by collisions
    for (const [nx, ny, nz, l] of [[.62, .5, .6, .93], [-.74, .2, .64, .9], [.1, -.8, .59, .92], [.3, .75, -.59, .94]]) { const t = x * nx + y * ny + z * nz; if (t * d > l) d = l / t + (d - l / t) * .25; }
    for (const [cx, cy, cz, R] of cr) { const dt = x * cx + y * cy + z * cz; if (dt < .8) continue; const q = Math.acos(Math.min(1, dt)) / R; if (q < 1.7) d += R * (q < 1 ? -.23 * (1 - q * q) + .055 * q * q : .055 * Math.exp(-(q - 1) * 5)); }
    pos[i] = x * d * 1.13; pos[i + 1] = y * d * .90; pos[i + 2] = z * d;
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(pos, 3)); o.setIndex(idx); o.computeVertexNormals(); return o;
}

export class Sky {
  constructor(shared) {
    const mk = (geo, vs, fs, opt, order) => { const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...shared }, ...opt })); m.frustumCulled = false; m.renderOrder = order; return m; };
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.dome = mk(tri, FULL_VS, DOME_FS, { defines: { DEPTH: '1.' }, depthWrite: false, depthFunc: THREE.LessEqualDepth }, 90);
    this.body = mk(asteroidGeometry(), AST_VS, AST_FS, {}, 80);
    const n = 48, pv = [], ix = []; for (let i = 0; i <= n; i++) for (const x of [-1, -.5, 0, .5, 1]) pv.push(x, i / n); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j; ix.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pv), 2)); tg.setIndex(ix);
    const pm = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, side: THREE.DoubleSide };
    this.trail = mk(tg, TRAIL_VS, TRAIL_FS, pm, 95);
    const qg = new THREE.BufferGeometry(); qg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); qg.setIndex([0, 1, 2, 0, 2, 3]);
    this.halo = mk(qg, HALO_VS, HALO_FS, pm, 94);
    this.meshes = [this.body, this.dome, this.halo, this.trail];
  }
  update(sim) { const v = sim.astVisible; this.body.visible = v && sim.t < .12; this.trail.visible = this.halo.visible = v && sim.entry > .01; }
}
