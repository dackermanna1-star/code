// Materials. They only describe surfaces; all lighting happens once per pixel in the lighting pass.
//  g0 albedo (gamma 2) + translucency   g1 octahedral normal, roughness, mirror flag   g2 occlusion, wetness film, screen motion of animals (0,0 = part of the still forest)
import { HEAD } from './common.js';
export const OUT = /* glsl */`layout(location=0) out vec4 g0; layout(location=1) out vec4 g1; layout(location=2) out vec4 g2;
void put(vec3 alb,float tr,vec3 n,float ro,float mir,float ao,float film){ g0=vec4(sqrt(sat3(alb)),tr); g1=vec4(octE(n),ro,mir); g2=vec4(ao,film,0.,0.); }
vec3 bump(vec3 N,vec3 p,vec2 uv,vec2 t){ vec3 a=dFdx(p),b=dFdy(p); vec2 c=dFdx(uv),d=dFdy(uv); vec3 q=cross(b,N),r=cross(N,a); vec3 T=q*c.x+r*d.x,B=q*c.y+r*d.y; float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20)); return normalize(N*sqrt(max(.05,1.-dot(t,t)))+(T*t.x-B*t.y)*m); }
// rain beads: returns slope xy and coverage
vec3 beads(vec2 p,float amt){ vec2 c=floor(p),f=fract(p); vec2 h=h22(c); if(h.x>amt) return vec3(0.); vec2 d=f-(.3+.4*h22(c+7.)); float r=.1+.2*h.y,L=length(d); float m=smoothstep(r,r*.72,L); return vec3(d/r*m,m); }
`;
export const LEAF_FS = /* glsl */`${HEAD}${OUT}
uniform sampler2DArray uFA,uFD; uniform vec2 uFSize; in vec2 vUv; flat in float vL; in vec3 vN,vW,vD; flat in vec3 vF;
void main(){ float dz=dith(gl_FragCoord.xy); if(dz>=vF.y||dz<1.-vF.x||dz>(distance(vW,uCam)-.20)*3.6) discard;      // leaves against the face melt away like anything too close to focus
 vec3 N=normalize(vN),alb; float tr=.75,ro=.5,sd=vF.z; bool back=!gl_FrontFacing; if(back) N=-N;
 vec2 dx=dFdx(vUv)*uFSize,dy=dFdy(vUv)*uFSize; float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
 if(vL>50.){ alb=mix(vec3(.42,.022,.012),vec3(.62,.30,.03),smoothstep(.72,1.,abs(vUv.x*2.-1.))); alb=mix(alb,vec3(.12,.2,.03),smoothstep(.2,0.,vUv.y)*.6); tr=.3; ro=.32; }
 else { vec4 t=texture(uFA,vec3(vUv,vL)); float a=t.a*(1.+lod*.10); a=(a-.5)/max(fwidth(a),.06)+.5; if(a<.12+.76*dith(gl_FragCoord.xy+31.)) discard;
  vec3 d=texture(uFD,vec3(vUv,vL)).xyz; alb=t.rgb; ro=d.z; vec2 nt=d.xy*2.-1.; float dist=distance(vW,uCam); nt*=mix(1.15,.5,sat(dist/22.));
  bool dead=vL>8.5&&vL<9.5&&vUv.y>.5, stem=vL>14.5; if(dead) tr=.3; if(stem) tr=.06;
  float wet=uWet*(dead?.9:1.)*smoothstep(-.15,.45,back?-N.y:N.y);
  if(uWet>.02&&dist<7.&&!stem){ vec2 q=vUv*(vL>10.5&&vL<14.5?210.:72.); if(vL>9.5&&vL<10.5) q=vUv*vec2(150.,60.); float k=sat(1.-dist/7.)*uWet; vec3 b=beads(q,.5*uWet)+beads(q*2.1+3.7,.65*uWet); nt+=b.xy*k*1.1; ro=mix(ro,.05,sat(b.z)*k); alb*=1.+.25*sat(b.z)*k; }
  N=bump(N,vW,vUv,back?-nt*vec2(1.,1.):nt);
  if(back&&!dead){ alb=mix(alb,vec3(dot(alb,vec3(.33)))*vec3(.95,1.12,.72),.3)*1.18; ro=min(1.,ro+.22); }
  ro=mix(ro,max(.13,ro*.42),wet*.85); if(dead) alb*=mix(1.,.55,uWet);
  float v=h11(sd*91.7); if(!dead){ alb*=mix(vec3(.72,.78,.72),vec3(1.22,1.13,1.05),v); alb=mix(alb,alb*vec3(1.5,1.12,.6),smoothstep(.93,1.,h11(sd*17.3+vD.x*.01))*.7); } else alb*=mix(.55,1.2,v);
 }
 float ao=vD.y*mix(.62,1.,sat(vD.x*1.2)); put(alb,tr,N,ro,0.,ao,uWet*sat(N.y)); }`;
export const WOOD_FS = /* glsl */`${HEAD}${OUT}
uniform sampler2DArray uWA,uWD; uniform float uSide; in vec2 vUv; flat in float vL; in vec3 vN,vW,vD,vQ; flat in vec3 vF;
void main(){ float dz=dith(gl_FragCoord.xy); if(dz>=vF.y||dz<1.-vF.x) discard; float dist=distance(vW,uCam);
 vec3 N=normalize(vN); vec2 uq=vUv; 
 // big boles: project bark from the side so buttress planks keep their grain at true scale
 if(vL<4.5&&vF.y>=0.&&uSide>.5){ vec2 an=abs(N.xz); bool sx=an.x>an.y+(h12(floor(gl_FragCoord.xy))-.5)*.24; uq=vec2(sx?vQ.z:vQ.x,-vQ.y)*.62; }
 vec4 t=texture(uWA,vec3(uq,vL)); vec3 d=texture(uWD,vec3(uq,vL)).xyz; vec2 nt=(d.xy*2.-1.)*1.25; vec3 alb=t.rgb; float ro=d.z;
 alb*=mix(.72,1.25,h11(vF.z*57.1)); alb*=.8+.4*vn(vec2(atan(N.z,N.x)*2.,vW.y*.45)+vF.z*9.);
 float nz=vn(uq*vec2(3.,2.2)+vF.z*31.)*.5+vn(uq*9.)*.3+vn(uq*31.)*.2; float m=vD.x*.95+N.y*.5-.30; m=smoothstep(.36,.70,m+(nz-.5)*1.5+(.5-t.a)*.5);
 if(m>.01){ vec2 q=uq*2.3; vec4 a=texture(uWA,vec3(q,10.)); vec3 b=texture(uWD,vec3(q,10.)).xyz; m*=smoothstep(.0,.3,m+a.a-.45); alb=mix(alb,a.rgb*mix(vec3(.8,.85,.8),vec3(1.5,1.25,.7),nz),m); nt=mix(nt,(b.xy*2.-1.)*1.3,m); ro=mix(ro,.92,m); }
 // water creeping down the bark in rivulets
 float run=uWet*smoothstep(.42,.75,vn(vec2(uq.x*14.,uq.y*1.6-uTime*.05*uRain))+.28*uWet)*(1.-m*.8); float wet=uWet*.55+run*.45; alb*=mix(1.,.48,wet); ro=mix(ro,mix(.42,.14,run),wet*.85); nt*=1.-.35*run;
 N=bump(N,vW,uq,nt*mix(1.,.55,sat(dist/25.))); put(alb,.0,N,ro,0.,vD.y*mix(1.,.55+.45*t.a,.7),wet*.6); }`;

export const GROUND_VS = /* glsl */`${HEAD} in vec3 position,normal; in vec4 aSplat; uniform mat4 uVP; out vec3 vW,vN; out vec4 vS; void main(){ vW=position; vN=normal; vS=aSplat; gl_Position=uVP*vec4(position,1.); }`;
export const GROUND_FS = /* glsl */`${HEAD}${OUT}
uniform sampler2DArray uGA,uGD; uniform vec4 uSteps[24]; uniform float uPom; in vec3 vW,vN; in vec4 vS;      // mud, bank, hollow, gap
const float TS[5]=float[5](.47,.55,.43,.72,.36);
vec2 tuv(vec2 p,int i){ return (i==1?vec2(p.y,-p.x):i==3?vec2(p.x*.8+p.y*.6,p.y*.8-p.x*.6):p)*TS[i]+float(i)*.37; }
void main(){ vec2 p=vW.xz; float dist=distance(vW,uCam); vec3 V=normalize(uCam-vW);
 float n1=vn(p*.55),n2=vn(p*1.7+9.),n3=vn(p*.17+4.);
 float w0=.55+.5*n1,w1=.25+.9*smoothstep(.45,.8,n3)*n2,w2=.25+.5*(1.-n1),w3=0.,w4=.1+.9*smoothstep(.55,.85,vn(p*.31+21.))*(.4+vS.w);
 float mud=sat(vS.x*1.1+vS.y*.9); w0*=1.-.86*mud; w1*=1.-.9*mud; w4*=1.-.8*vS.x; w2=mix(w2,.75,mud); w3=mud*(.55+.75*n2)+smoothstep(.0,-.3,vW.y)*2.;
 float w[5]=float[5](w0,w1,w2,w3,w4); int a=0,b=1; float wa=-1.,wb=-1.; for(int i=0;i<5;i++){ if(w[i]>wa){ wb=wa;b=a; wa=w[i];a=i; } else if(w[i]>wb){ wb=w[i];b=i; } }
 float bl=sat(.5+(wb-wa)*1.3); vec2 ga=dFdx(p),gb=dFdy(p); vec2 q=p; float H=.5,sh=1.;
 float pk=uPom*smoothstep(7.,3.,dist);
 if(pk>.01){ float amp=.05*pk; int N=int(mix(14.,6.,sat(dist/7.))); vec2 st=V.xz/max(V.y,.25)*amp/float(N); float lay=1.,dl=1./float(N),ph=1.; q=p+V.xz/max(V.y,.25)*amp*.5; float pl=1.;
  for(int i=0;i<14;i++){ if(i>=N) break; float ha=textureGrad(uGA,vec3(tuv(q,a),a),ga*TS[a],gb*TS[a]).a,hb=textureGrad(uGA,vec3(tuv(q,b),b),ga*TS[b],gb*TS[b]).a; H=mix(ha,hb,bl); if(H>=lay){ float e=(H-lay)/max(H-lay+pl-ph,1e-3); q+=st*e; break; } pl=lay; ph=H; lay-=dl; q-=st; } }
 vec4 ta=textureGrad(uGA,vec3(tuv(q,a),a),ga*TS[a],gb*TS[a]),tb=textureGrad(uGA,vec3(tuv(q,b),b),ga*TS[b],gb*TS[b]); vec3 da=textureGrad(uGD,vec3(tuv(q,a),a),ga*TS[a],gb*TS[a]).xyz,db=textureGrad(uGD,vec3(tuv(q,b),b),ga*TS[b],gb*TS[b]).xyz;
 float k=smoothstep(-.12,.12,(tb.a+bl)-(ta.a+1.-bl)); vec3 alb=mix(ta.rgb,tb.rgb,k); vec3 dd=mix(da,db,k); H=mix(ta.a,tb.a,k); vec2 nt=dd.xy*2.-1.; int dom=k<.5?a:b; if(dom==1) nt=vec2(nt.y,-nt.x); else if(dom==3) nt=vec2(.8*nt.x+.6*nt.y,.8*nt.y-.6*nt.x); float ro=dd.z;
 alb*=.72+.55*vn(p*.09)+.18*n2-.1; alb*=mix(vec3(1.),vec3(.95,1.,.9),n1);
 // footprints pressed into mud and litter
 float fp=0.; vec2 fg=vec2(0.); if(dist<9.) for(int i=0;i<24;i++){ vec4 s=uSteps[i]; if(s.w<=0.) continue; vec2 r=q-s.xy; if(dot(r,r)>.05) continue; float c=cos(s.z),n=sin(s.z); r=vec2(c*r.x-n*r.y,n*r.x+c*r.y); float wd=.048+.012*sin(r.y*16.+1.); float e=length(vec2(r.x/wd,r.y/.145)); float m=smoothstep(1.12,.82,e); fp=max(fp,m*s.w); fg+=normalize(s.xy-q+1e-4)*smoothstep(.45,0.,abs(e-1.))*s.w; }
 fp*=.25+.75*vS.x; H-=fp*.4; alb*=1.-.3*fp; nt*=1.-.5*fp;
 float wet=sat(uWet*.9+vS.y*.9+vS.x*.35+fp*.4); alb*=mix(1.,.46,wet); ro=mix(ro,max(.16,ro*.42),wet*mix(.6,1.,vS.x));
 vec3 N=normalize(vN); N=normalize(vec3(N.x,N.y,N.z)+vec3(nt.x,0.,-nt.y)*mix(1.05,.45,sat(dist/18.))+vec3(-fg.x,0.,-fg.y)*.3);
 // standing water fills the lowest relief first, so puddles get real, ragged shorelines
 float lvl=uPuddle*1.25*smoothstep(.34,.82,vS.z+.3*vS.x+.12*(n2-.5))+.34*vS.x*smoothstep(.55,.85,vS.z); float pd=smoothstep(.0,.07,lvl-H*.62-.12)*step(.5,normalize(vN).y)*step(.05,vW.y); float mir=0.;
 if(pd>.01){ float dep=sat((lvl-H*.62-.12)*1.6); vec2 r=uRain>.01&&dist<16.?ripples(p,sat(uRain*1.3))*.27*sat(1.3-dist/16.):vec2(0.); N=normalize(mix(N,vec3(r.x,1.,r.y),pd)); alb=mix(alb,mix(alb*.55,vec3(.030,.021,.012),dep),pd)*(1.+2.4*pd*dot(r,vec2(.8,.6))); ro=mix(ro,.03,pd); mir=step(.5,pd); }
 put(alb,0.,N,ro,mir,mix(.45+.55*smoothstep(.05,.65,H),1.,pd),max(wet*.5,pd)); }`;
export const SHADOW_LEAF_FS = /* glsl */`${HEAD} uniform sampler2DArray uFA; in vec2 vUv; flat in float vL; out vec4 o; void main(){ if(vL<50.&&texture(uFA,vec3(vUv,vL)).a<.42) discard; o=vec4(1.); }`;
export const SHADOW_FS = `precision mediump float; out vec4 o; void main(){ o=vec4(1.); }`;
