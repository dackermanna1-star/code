import { LAYER } from './textures.js';
// All runtime GLSL. Every lit surface shares the same lighting core: cached sun shadow, up to eight
// wall-aware local lights, a dynamic irradiance volume, screen-space reflections and settled dust.
export const FRAME = `
layout(std140) uniform Frame{mat4 uVP,uV,uIVP,uPVP,uSVP,uDVP;vec4 uCam,uSun,uSunC,uSkyZ,uSkyH,uSkyG,uRes,uGO,uGS,uGN,uFlP,uFlD,uMisc;vec4 uLP[8];vec4 uLC[8];};
const float NEAR=.04,FAR=420.;
float lin(float d){return NEAR*FAR/(FAR-d*(FAR-NEAR));}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
export const SKY = `
uniform sampler2D uGrunge;
vec3 skyCol(vec3 d,bool disc){float y=max(d.y,0.);vec3 c=mix(uSkyH.rgb,uSkyZ.rgb,pow(y,.42));float s=max(dot(d,uSun.xyz),0.);
 vec2 q=d.xz/(d.y+.16);float cl=textureLod(uGrunge,q*.035+uCam.w*.0006,1.).r*.62+textureLod(uGrunge,q*.11-uCam.w*.001,1.).r*.38;cl=smoothstep(.40,.72,cl)*smoothstep(.01,.22,d.y);
 vec3 lit=mix(uSkyH.rgb*1.05+uSunC.rgb*.05*(1.+2.5*pow(s,6.)),uSkyZ.rgb*.8,.25);c=mix(c,lit,cl*.72);c+=uSunC.rgb*(.045*pow(s,18.)+.10*pow(s,220.))*(1.-.7*cl);
 if(disc){c+=uSunC.rgb*40.*smoothstep(.99985,.99993,s)*(1.-cl)*step(.5,uSun.w);if(uGN.w>.5){vec3 g=floor(d*260.);float h=fract(sin(dot(g,vec3(12.9898,78.233,37.719)))*43758.5453);c+=vec3(.5,.55,.7)*step(.9985,h)*(1.-cl)*fract(h*991.)*.6;}}
 return mix(uSkyG.rgb,c,smoothstep(-.06,.01,d.y));}
`;
export const LIGHT = `
#ifndef FC_
#define FC_ gl_FragCoord
#endif
uniform sampler3D uGI0,uGI1,uVis,uSmoke;uniform usampler3D uCells;uniform sampler2DShadow uShadow,uShadowDyn;uniform sampler2D uPrev,uPrevDepth,uWet;
bool gridUV(vec3 P,vec3 N,out vec3 w){vec3 g=(P+N*.07-uGO.xyz)*uGS.xyz;if(g.y>-.4)g.y=max(g.y,.5001);if(any(lessThan(g,vec3(.5)))||any(greaterThan(g,uGN.xyz-.5)))return false;
 ivec3 c=ivec3(g);uint f=texelFetch(uCells,c,0).r;vec3 r=g-vec3(c);
 if((f&1u)!=0u)r.x=max(r.x,.5);if((f&2u)!=0u)r.x=min(r.x,.5);if((f&4u)!=0u)r.y=max(r.y,.5);if((f&8u)!=0u)r.y=min(r.y,.5);if((f&16u)!=0u)r.z=max(r.z,.5);if((f&32u)!=0u)r.z=min(r.z,.5);
 w=(vec3(c)+r)/uGN.xyz;return true;}
float sunShadow(vec3 P,vec3 N){if(uSun.w<.5)return 0.;float nl=dot(N,uSun.xyz);if(nl<=0.)return 0.;vec3 q=P+N*(.025+.05*(1.-nl));vec4 c=uSVP*vec4(q,1);vec3 s=c.xyz*.5+.5;if(any(lessThan(s,vec3(0)))||any(greaterThan(s,vec3(1))))return 1.;
 float a=ign(FC_.xy+uMisc.y*5.3)*6.2832,ca=cos(a),sa=sin(a);mat2 R=mat2(ca,sa,-sa,ca);float r=uMisc.w;float v=0.;
 const vec2 K[6]=vec2[6](vec2(.10,.28),vec2(-.52,.18),vec2(.48,-.46),vec2(-.18,-.66),vec2(.80,.30),vec2(-.42,.84));
 for(int i=0;i<6;i++)v+=texture(uShadow,vec3(s.xy+R*K[i]*r*2.,s.z-.0006));v/=6.;
 vec4 d=uDVP*vec4(q,1);vec3 t=d.xyz*.5+.5;if(all(greaterThan(t,vec3(.01)))&&all(lessThan(t,vec3(.99)))){float w=0.;for(int i=0;i<4;i++)w+=texture(uShadowDyn,vec3(t.xy+R*K[i]*.0024,t.z-.001));v=min(v,w*.25);}
 return v;}
vec3 giAt(vec3 w,vec3 n){vec3 e=textureLod(uGI0,w,0.).rgb;vec3 d=textureLod(uGI1,w,0.).xyz;return e*max(.12,1.+dot(d,n));}
vec3 skyAmb(vec3 n){return mix(uSkyG.rgb,mix(uSkyH.rgb,uSkyZ.rgb,.5)*.9,n.y*.5+.5);}
float D_(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.14159*d*d);}
float V_(float nl,float nv,float a){float k=a*.5+.01;return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k));}
struct Mat{vec3 alb;float rough;float metal;vec3 n;float ao;vec3 em;float gloss;};
vec3 brdf(Mat m,vec3 V,vec3 L,vec3 F0){vec3 H=normalize(V+L);float nl=max(dot(m.n,L),0.),nv=max(dot(m.n,V),.02),nh=max(dot(m.n,H),0.),vh=max(dot(V,H),0.);float a=max(m.rough*m.rough,.004);
 vec3 F=F0+(1.-F0)*exp2(-8.66*vh);return (m.alb*(1.-m.metal)*(1.-F)*.3183+F*min(D_(nh,a)*V_(nl,nv,a),40.))*nl;}
vec3 reflectSS(vec3 P,vec3 R,float rough,out float hit){hit=0.;float j=mix(.5,ign(FC_.xy+uMisc.y*3.7),clamp(rough*7.,0.,1.));float t=.06,dt=.10;vec2 uv;
 for(int i=0;i<15;i++){float tt=t+dt*j;vec3 q=P+R*tt;vec4 c=uPVP*vec4(q,1);if(c.w<.05)return vec3(0);uv=c.xy/c.w*.5+.5;if(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1))))return vec3(0);
  float zb=lin(textureLod(uPrevDepth,uv,0.).r),zr=c.w,dz=zr-zb;if(dz>0.&&dz<dt*1.1+.08){vec2 e=smoothstep(vec2(0),vec2(.09),uv)*smoothstep(vec2(0),vec2(.09),1.-uv);hit=e.x*e.y*(1.-smoothstep(.25,.5,rough));return min(textureLod(uPrev,uv,0.).rgb,vec3(24));}t+=dt;dt*=1.28;}
 return vec3(0);}
vec3 shade(Mat m,vec3 P,vec3 Ng){
 vec3 V=normalize(uCam.xyz-P);vec3 w;bool in_=gridUV(P,Ng,w);float up=clamp(Ng.y,0.,1.);
 if(in_){float st=textureLod(uSmoke,w,0.).a;float k=clamp(st*(.25+1.1*up)*(.55+.9*texture(uGrunge,P.xz*.7+P.y).r),0.,.92);m.alb=mix(m.alb,vec3(.46,.44,.41),k);m.rough=mix(m.rough,.97,k);m.metal*=1.-k;m.n=normalize(mix(m.n,Ng,k*.5));m.gloss*=1.-k;}
 if(in_&&up>.6){float lv=floor((P.y+.12)/2.8)+1.,h=P.y-(lv-1.)*2.8;vec2 q=P.xz*4.;if(h<.16&&q.x>.5&&q.y>.5&&q.x<87.5&&q.y<43.5){float d=textureLod(uWet,vec2(q.x/88.,(lv*44.+q.y)/308.),0.).r;if(d>.004){float g=texture(uGrunge,P.xz*.55).r*.6+texture(uGrunge,P.xz*2.3).r*.4;d*=1.-smoothstep(.02,.16,h)*.7;
  float wt=smoothstep(.06,.26,d-(g-.5)*.30),pl=smoothstep(.34,.52,d-(g-.5)*.34)*mix(1.,.4,smoothstep(.72,.92,m.rough));vec2 rp=texture(uGrunge,P.xz*1.9+uCam.w*.045).rg-texture(uGrunge,P.xz*2.1-uCam.w*.038).rg;m.alb*=1.-.48*wt;m.rough=mix(mix(m.rough,min(m.rough,.30),wt),.035,pl);m.metal*=1.-pl;m.n=normalize(mix(m.n,Ng,pl*.97)+vec3(rp.x,0.,rp.y)*.05*pl);m.gloss=max(m.gloss,max(pl,wt*.35));}}}
 vec3 F0=mix(vec3(.04),m.alb,m.metal);vec3 c=m.em;float nv=max(dot(m.n,V),.02);
 float sh=sunShadow(P,Ng);if(sh>0.)c+=brdf(m,V,uSun.xyz,F0)*uSunC.rgb*sh*3.1416*.32;
 vec4 v0=vec4(1),v1=vec4(1);if(in_){vec3 q=w;q.z*=.5;v0=textureLod(uVis,q,0.);q.z+=.5;v1=textureLod(uVis,q,0.);}
 for(int i=0;i<8;i++){vec4 lc=uLC[i];if(lc.w<=0.)continue;vec3 l=uLP[i].xyz-P;float d2=dot(l,l),R=uLP[i].w;if(d2>R*R)continue;float vis=i<4?v0[i]:v1[i-4];if(vis<.01)continue;float q=d2/(R*R);float at=(1.-q*q);at*=at;at/=(d2+.05);l*=inversesqrt(d2);
  float wrap=max(dot(m.n,l),0.);c+=brdf(m,V,l,F0)*lc.rgb*at*vis*vis*3.1416;}
 if(uFlP.w>0.){vec3 l=uFlP.xyz-P;float d2=dot(l,l);vec3 L=l*inversesqrt(d2);float ct=dot(-L,uFlD.xyz);float cone=smoothstep(uFlD.w,uFlD.w+.13,ct)*(.35+.65*smoothstep(.93,.985,ct))*(.9+.1*cos(acos(min(ct,1.))*70.));c+=brdf(m,V,L,F0)*vec3(1.,.93,.80)*uFlP.w*cone/(d2+.25)*(.06+.94*smoothstep(.25,1.3,d2))*3.1416;}
 vec3 R=reflect(-V,m.n);vec3 amb,spc;if(in_){amb=giAt(w,m.n);spc=giAt(w,mix(R,m.n,m.rough*.6));}else{amb=skyAmb(m.n);spc=mix(skyAmb(R),amb,m.rough);}
 if(m.gloss>.01&&uMisc.z>.5){float h;vec3 r=reflectSS(P+Ng*.01,R,m.rough,h);spc=mix(spc,r,h*m.gloss);}
 vec3 Fr=F0+(max(vec3(1.-m.rough),F0)-F0)*pow(1.-nv,5.);vec2 ab=vec2(1.04,-.04)*(.35+.65*(1.-m.rough))+vec2(.0,.02);
 c+=m.ao*(amb*m.alb*(1.-m.metal)*(1.-Fr)+spc*(Fr*ab.x+.0));
 return any(isnan(c))?vec3(.02):min(c,vec3(400.));}
`;
const MATS = `
uniform sampler2DArray uAlb,uNrm;uniform sampler2D uMats;
const int F_WP=1,F_SPLIT=2,F_GLOSS=4,F_LACE=8,F_CLOTH=16,F_GRAIN=32,F_UNIQ=64,F_EMIT=128,F_ATLAS=256,F_BOARDS=512;
struct Tx{vec3 alb;float rough,metal;vec2 nxy;float h;int fl;};
Tx fetchMat(int id,vec2 uv,vec2 dx,vec2 dy,float hgt){vec4 a=texelFetch(uMats,ivec2(0,id),0),b=texelFetch(uMats,ivec2(1,id),0),c=texelFetch(uMats,ivec2(2,id),0),d=texelFetch(uMats,ivec2(3,id),0);Tx t;t.fl=int(b.w);float L=a.x;vec3 tint=b.rgb;float rm=a.z;
 if((t.fl&F_SPLIT)!=0&&hgt>d.w+(textureGrad(uGrunge,uv*.35,dx*.35,dy*.35).r-.5)*.012){L=0.;tint=c.rgb;rm=1.;}
 vec2 s=uv*a.y;dx*=a.y;dy*=a.y;vec4 A=textureGrad(uAlb,vec3(s,L),dx,dy),N=textureGrad(uNrm,vec3(s,L),dx,dy);
 if((t.fl&F_WP)!=0){t.alb=mix(b.rgb,c.rgb,A.r);t.alb=mix(t.alb,d.rgb,A.g);t.alb=mix(t.alb,mix(c.rgb,d.rgb,.5),A.b*.7);vec4 g=textureGrad(uGrunge,uv*.31,dx*.3,dy*.3);t.alb*=.80+.34*g.r;t.alb=mix(t.alb,t.alb*vec3(.80,.70,.52),smoothstep(.48,.72,g.a)*.8);}
 else t.alb=A.rgb*mix(vec3(1),tint,N.a);
 if((t.fl&F_SPLIT)!=0){float e=abs(hgt-d.w);t.alb*=mix(.45,1.,smoothstep(.006,.011,e));}
 t.rough=clamp(N.b*rm,.03,1.);t.metal=a.w*N.a;t.nxy=(N.xy*2.-1.)*c.w;t.h=A.a;return t;}
`;
// ---- destructible wall / slab surfaces ------------------------------------------------------------
export const PANEL_VS = `${FRAME}
layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;
uniform mat4 uM;uniform vec4 uAtl;uniform vec2 uOff;uniform float uT;
out vec3 vW;out vec3 vL;flat out vec3 vLN;flat out vec3 vN,vTg,vBt;flat out int vKind;out vec2 vAt,vQ;
void main(){vQ=aP.xy;vec4 w=uM*vec4(aP,1);vW=w.xyz;vL=vec3(aP.xy+uOff,aP.z);vec3 n=normalize(aN.xyz);vLN=n;vec3 a=abs(n),t,b;if(a.z>=a.x&&a.z>=a.y){t=vec3(1,0,0);b=vec3(0,1,0);}else if(a.x>=a.y){t=vec3(0,0,1);b=vec3(0,1,0);}else{t=vec3(1,0,0);b=vec3(0,0,1);}
 mat3 R=mat3(uM);vN=R*n;vTg=R*t;vBt=R*b;vKind=int(aN.w*127.+.5);vec2 o=(a.z>.5?n.z>0.:aP.z>0.)?uAtl.xy:uAtl.zw;vAt=(o+aP.xy*16.)/2048.;gl_Position=uVP*w;}`;
export const PANEL_FS = `${FRAME}${SKY}${LIGHT}${MATS}
in vec3 vW;in vec3 vL;flat in vec3 vLN;flat in vec3 vN,vTg,vBt;flat in int vKind;in vec2 vAt,vQ;
uniform sampler2D uDamage;uniform ivec4 uIds;uniform vec2 uCore,uBare;
layout(location=0) out vec4 o;
vec3 bump(vec3 P,vec3 N,float h){vec3 x=dFdx(P),y=dFdy(P),r1=cross(y,N),r2=cross(N,x);float d=dot(x,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*N-g+N*1e-12);}
void main(){vec3 a=abs(vLN);vec2 uv=a.z>.5?vL.xy:a.x>a.y?vec2(vL.z,vL.y):vec2(vL.x,vL.z);vec2 dx=dFdx(uv),dy=dFdy(uv);bool sideA=vLN.z>0.;
 vec4 D=texture(uDamage,vAt);vec4 g1=texture(uGrunge,uv*.83),g2=texture(uGrunge,uv*3.7+.3);float nz=g1.r*.62+g2.r*.38;float loss=D.r+(nz-.5)*5.2*D.r*(1.-D.r);
 float ck=1.-smoothstep(D.g*.055,D.g*.12+.012,g1.g);ck*=step(.02,D.g)*smoothstep(.0,.25,D.g);float ck2=1.-smoothstep(.0,.03+D.g*.06,texture(uGrunge,uv*2.1+.17).g);ck=max(ck,ck2*smoothstep(.35,.8,D.g));
 Mat m;m.em=vec3(0);m.ao=1.;m.gloss=0.;vec3 N=vN;Tx t;float bh=0.;bool core=false;bool bare=sideA?uBare.x>.5:uBare.y>.5;float cs=texelFetch(uMats,ivec2(0,uIds.z),0).y;bool lk=uCore.x>0.&&a.z>.5;vec2 ck_=lk?uCore/cs:vec2(1);vec2 cuv=lk?vQ*ck_:uv,cdx=dx*ck_,cdy=dy*ck_;

 if(vKind==0&&bare){t=fetchMat(uIds.z,cuv,cdx,cdy,0.);}
 else if(vKind==0||vKind==4){int id=vKind==4?uIds.w:(sideA?uIds.x:uIds.y);bool gone=loss>.60;
#ifdef CUT
  if(gone&&vKind==0)discard;
#endif
  if(gone){core=true;}else{t=fetchMat(id,uv,dx,dy,vL.y);float chip=smoothstep(.335,.36,loss);
   if(chip>0.){vec3 pl=(vec3(.66,.63,.57)*(.72+.42*g2.r))*(.86+.2*g1.b);if((t.fl&F_BOARDS)!=0)pl=vec3(.19,.115,.062)*(.55+.9*g2.r);t.alb=mix(t.alb,pl,chip);t.rough=mix(t.rough,.95,chip);t.nxy*=1.-.7*chip;t.fl=chip>.5?0:t.fl;}
   float rim=smoothstep(.30,.335,loss)*(1.-chip);if((t.fl&F_BOARDS)==0)t.alb=mix(t.alb,vec3(.78,.75,.69),rim*.7);bh=-.0016*chip-.006*smoothstep(.55,.60,loss);}
 }else core=true;
 if(core){if(vKind<=1||vKind==4){t=fetchMat(uIds.z,cuv,cdx,cdy,0.);m.ao=a.z>.5?mix(.42,1.,smoothstep(.60,.80,loss)):1.;t.alb=mix(t.alb,vec3(.55,.52,.47)*(.7+.5*g2.r),smoothstep(.46,.62,g1.r)*.55);}
  else if(vKind==2){t=fetchMat(uIds.z+1,uv,dx,dy,0.);if(uCore.x>0.){vec2 c=vQ*uCore*vec2(8,16);float h=fract(sin(dot(floor(c+.01),vec2(12.99,78.23)))*43758.5);t.alb*=.72+.5*h;}m.ao=.85;}
  else if(vKind==3){t=fetchMat(uCore.x>0.?0:uIds.z+1,uv,dx,dy,0.);if(uCore.x>0.)t.alb*=vec3(.62,.59,.54);m.ao=.55;}
  else{t=fetchMat(uIds.z+1,uv,dx,dy,0.);t.alb=mix(vec3(.16,.075,.035),vec3(.30,.15,.07),g2.r);t.rough=.8;t.metal=.3;t.nxy*=.3;}}
 m.alb=t.alb;m.rough=t.rough;m.metal=t.metal;
 float fine=ck*(1.-.5*float(vKind>=2));m.alb*=1.-.80*fine;bh-=.004*fine;m.ao*=1.-.4*fine;
 N=normalize(vN+vTg*t.nxy.x+vBt*t.nxy.y);if(abs(bh)>1e-5||D.r>.01||D.g>.01)N=bump(vW,N,bh);
 float gm=D.a*(.45+1.1*g1.a);m.alb=mix(m.alb,m.alb*vec3(.42,.36,.27)+vec3(.012,.010,.006),clamp(gm,0.,.9));m.rough=mix(m.rough,.9,clamp(gm*.7,0.,1.));
 float so=clamp(D.b*1.25-(1.-D.b)*(g1.r*.55+g2.r*.25)+.12*D.b,0.,1.);m.alb=mix(m.alb,vec3(.011,.010,.0095)*(.7+.8*g2.r),so*.97);m.rough=mix(m.rough,.93,so);
 m.n=N;if((t.fl&F_GLOSS)!=0&&vKind==0)m.gloss=(1.-so)*(1.-smoothstep(.2,.34,loss))*(1.-clamp(gm,0.,1.));
 o=vec4(shade(m,vW,vN),1);}`;
// ---- instanced parts (furniture, fixtures, debris pieces) ------------------------------------------
export const INST_FETCH = `
uniform sampler2D uInst;
vec4 IT(int i,int k){int n=i*8+k;return texelFetch(uInst,ivec2(n&1023,n>>10),0);}
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec3 up3(float f){uint u=uint(f);return vec3(u&255u,(u>>8)&255u,(u>>16)&255u)/255.;}
`;
const INST_BODY = `
#if defined(HEX)
 int vi=gl_VertexID%36,fc=vi/6;const int Q[6]=int[6](0,1,2,0,2,3);int k=Q[vi%6];
 // corner order: bit0=x, bit1=y, bit2=z
 const int C[24]=int[24](0,2,3,1, 4,5,7,6, 0,4,6,2, 1,3,7,5, 0,1,5,4, 2,6,7,3);
 vec4 ja=IT(id,5),jb=IT(id,6);vec3 q[4];for(int i=0;i<4;i++){int c=C[fc*4+i];vec3 s=vec3(c&1,(c>>1)&1,(c>>2)&1)*2.-1.;vec3 j=up3(c<4?ja[c]:jb[c-4])*4.-2.;j=mix(j,vec3(0),lessThan(abs(j),vec3(.012)));q[i]=(s+j)*hf;}
 vec3 p=q[k];vec3 n=cross(q[1]-q[0],q[2]-q[0])+cross(q[2]-q[0],q[3]-q[0]);float nl=length(n);n=nl>1e-12?n/nl:vec3(0,1,0);int face=fc;
#elif defined(BOX)
 float bv=min(d0.w,min(hf.x,min(hf.y,hf.z))*.92);vec3 p=aP.xyz*(hf-bv)+aN*bv;vec3 n=aN;
#else
 vec3 p=aP.xyz*hf;vec3 n=normalize(aN/max(hf,vec3(1e-4)));
#endif
`;
export const INST_VS = `${FRAME}${INST_FETCH}
#ifndef HEX
layout(location=0) in vec4 aP;layout(location=1) in vec3 aN;
#endif
layout(location=2) in uint aI;
out vec3 vW,vN,vLp,vLn;flat out vec4 vTint,vPrm;flat out vec3 vHf;flat out ivec3 vId;
#ifdef HEX
flat out vec4 vFin;
#endif
void main(){int id=int(aI);vec4 d0=IT(id,0),d1=IT(id,1),d2=IT(id,2);vec3 hf=d2.xyz;${INST_BODY}
 vTint=IT(id,3);vPrm=IT(id,4);vHf=hf;int ax=hf.x>=hf.y&&hf.x>=hf.z?0:hf.y>=hf.z?1:2;vId=ivec3(int(d2.w),ax,id);
#ifdef HEX
 vec4 d7=IT(id,7);vFin=vec4(face==0?up3(d7.x):face==1?up3(d7.y):vec3(0),(face==0&&d7.x>0.)||(face==1&&d7.y>0.)?1.:0.);if(d7.z>0.&&(face<2?2:face<4?0:1)!=int(d7.w)){vId.x=int(d7.z)-1;vTint.rgb=vec3(1);}
#endif
 vLp=p;vLn=n;vN=qr(d1,n);vW=qr(d1,p)+d0.xyz;gl_Position=uVP*vec4(vW,1);}`;
export const INST_FS = `${FRAME}${SKY}${LIGHT}${MATS}
in vec3 vW,vN,vLp,vLn;flat in vec4 vTint,vPrm;flat in vec3 vHf;flat in ivec3 vId;
#ifdef HEX
flat in vec4 vFin;
#endif
uniform sampler2D uDecals;
layout(location=0) out vec4 o;
void main(){vec3 Ng=normalize(vN);if(!gl_FrontFacing)Ng=-Ng;vec3 ln=vLn,a=abs(ln),X=dFdx(vLp),Y=dFdy(vLp);int id=vId.x,ax=vId.y;int fl=int(texelFetch(uMats,ivec2(1,id),0).w);
 vec2 uv,dx,dy;ivec2 k;if(a.x>=a.y&&a.x>=a.z)k=ivec2(2,1);else if(a.y>=a.z)k=ivec2(0,2);else k=ivec2(0,1);if((fl&F_GRAIN)!=0&&k.y==ax)k=k.yx;uv=vec2(vLp[k.x],vLp[k.y]);dx=vec2(X[k.x],X[k.y]);dy=vec2(Y[k.x],Y[k.y]);
 if((fl&F_UNIQ)!=0){vec2 h=vec2(vHf[k.x],vHf[k.y])*2.;uv=uv/h+.5;dx/=h;dy/=h;}else uv+=vPrm.x*vec2(7.13,3.71);
 Tx t=fetchMat(id,uv,dx,dy,0.);
#ifdef CUT
 if((fl&F_LACE)!=0&&t.h<.42)discard;
#endif
 if((fl&F_ATLAS)!=0){float n=floor(vPrm.x*16.);if(ln.z<-.5||ln.x>.5)uv.x=1.-uv.x;uv.y=1.-uv.y;vec2 q=(clamp(uv,.01,.99)+vec2(mod(n,4.),floor(n/4.)))*.125;t.alb=textureGrad(uDecals,q,dx*.125,dy*.125).rgb;}
 Mat m;m.alb=t.alb*vTint.rgb;m.rough=t.rough;m.metal=t.metal;m.ao=1.;m.em=vec3(0);if((fl&F_ATLAS)!=0)m.em=t.alb*vPrm.y;m.gloss=(fl&F_GLOSS)!=0?1.:0.;
 // tangent frame from derivatives: works for every primitive
 vec3 wx=dFdx(vW),wy=dFdy(vW);float dt=dx.x*dy.y-dx.y*dy.x;vec3 T=(wx*dy.y-wy*dx.y)*sign(dt),B=(wy*dx.x-wx*dy.x)*sign(dt);float l=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-14));T*=l;B*=l;
#ifdef HEX
 if(vFin.w>.5){vec4 g=texture(uGrunge,uv*1.7);float c=smoothstep(.40,.46,g.r);m.alb=mix(m.alb,vFin.rgb*vFin.rgb*(.8+.3*g.b),c);t.nxy*=1.-.7*c;m.rough=mix(m.rough,.8,c);}
#endif
 float burn=vTint.w;if(burn>.003){vec2 u2=vec2(vLp[k.x],vLp[k.y]);vec4 g=textureGrad(uGrunge,u2*1.3+vPrm.x,dx*1.3,dy*1.3);float b=clamp(burn*2.3-g.r*1.15-.05,0.,1.);vec4 ch=texture(uAlb,vec3(u2*2.3,${LAYER.char}.));m.alb=mix(m.alb,ch.rgb,smoothstep(0.,.35,b));m.alb*=1.-.55*smoothstep(0.,.3,burn)*(1.-b);m.rough=mix(m.rough,.9,b);m.metal*=1.-b;m.gloss*=1.-b;
  float hot=vPrm.z;if(hot>0.){float e=smoothstep(.0,.10,b)*(1.-smoothstep(.12,.45,b));float em=1.-smoothstep(.10,.32,ch.a);float fk=.75+.5*texture(uGrunge,u2*.6+uCam.w*.05).r;m.em+=vec3(6.,1.5,.16)*(e*.9+em*b*.55)*hot*fk;}}
 if((fl&F_EMIT)!=0)m.em+=vTint.rgb*vPrm.y;
 vec3 N=normalize(Ng+T*t.nxy.x+B*t.nxy.y);if((fl&F_CLOTH)!=0){vec3 w;vec3 V=normalize(uCam.xyz-vW);m.em+=m.alb*.35*(gridUV(vW,-Ng,w)?giAt(w,-Ng):skyAmb(-Ng));float s=sunShadow(vW,-Ng);m.em+=m.alb*uSunC.rgb*s*max(0.,dot(-Ng,uSun.xyz))*.22;m.em+=m.alb*.12*pow(1.-max(dot(Ng,V),0.),3.);}
 m.n=N;o=vec4(shade(m,vW,Ng),1);}`;
// ---- small debris ("bits"): one instanced chipped cube, own compact attribute stream ----------------
export const BIT_VS = `${FRAME}
layout(location=2) in vec4 bP;layout(location=3) in vec4 bQ;layout(location=4) in vec4 bC;
out vec3 vW;flat out vec3 vN,vC;flat out vec2 vR;
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
float h(float n){return fract(sin(n)*43758.5453);}
void main(){int vi=gl_VertexID%36,fc=vi/6;const int Q[6]=int[6](0,1,2,0,2,3);const int C[24]=int[24](0,2,3,1, 4,5,7,6, 0,4,6,2, 1,3,7,5, 0,1,5,4, 2,6,7,3);
 int kd=int(bC.w*255.+.5),shp=kd&7;float sd=bP.w*917.+float(gl_InstanceID&63);vec3 hf=shp==0?vec3(1.,.72,.85):shp==1?vec3(1.3,.16,1.):shp==2?vec3(2.6,.20,.26):shp==3?vec3(1.2,.06,.9):vec3(1.,.4,.5);hf*=bP.w;
 vec3 q[4];for(int i=0;i<4;i++){int c=C[fc*4+i];vec3 s=vec3(c&1,(c>>1)&1,(c>>2)&1)*2.-1.;float f=sd+float(c)*7.7;vec3 j=vec3(h(f),h(f+1.3),h(f+2.9))*(shp==3?vec3(1.1,0.,1.1):vec3(.95,.5,.8));q[i]=s*(1.-j*.62)*hf;}
 vec3 n=cross(q[1]-q[0],q[2]-q[0])+cross(q[2]-q[0],q[3]-q[0]);n=dot(n,n)>1e-18?normalize(n):vec3(0,1,0);vec4 r=normalize(bQ);vN=qr(r,n);vW=qr(r,q[Q[vi%6]])+bP.xyz;vC=bC.rgb*bC.rgb*(.75+.5*h(sd));vR=vec2(shp==3?.08:.92,shp==3?1.:0.);gl_Position=uVP*vec4(vW,1);}`;
export const BIT_FS = `${FRAME}${SKY}${LIGHT}
in vec3 vW;flat in vec3 vN,vC;flat in vec2 vR;layout(location=0) out vec4 o;
void main(){Mat m;vec3 n=normalize(vN);float g=texture(uGrunge,vW.xy*5.+vW.z*3.).r;m.alb=vC*(.7+.6*g);m.rough=vR.x;m.metal=0.;m.n=normalize(n+(g-.5)*.5*(1.-vR.y));m.ao=.9;m.em=vec3(0);m.gloss=0.;if(vR.y>.5){m.alb*=.25;m.ao=1.6;}o=vec4(shade(m,vW,n),1);}`;
// ---- decals: posters, notices, graffiti ------------------------------------------------------------
export const DECAL_VS = `${FRAME}
layout(location=0) in vec3 aP;layout(location=1) in vec4 aUV;layout(location=2) in vec4 aN;layout(location=3) in vec4 aT;out vec3 vW;out vec2 vU,vA;flat out vec3 vN;flat out vec4 vT;
void main(){vW=aP;vU=aUV.xy;vA=aUV.zw;vN=aN.xyz;vT=aT;gl_Position=uVP*vec4(aP,1);gl_Position.z-=.00012*gl_Position.w;}`;
export const DECAL_FS = `${FRAME}${SKY}${LIGHT}
in vec3 vW;in vec2 vU,vA;flat in vec3 vN;flat in vec4 vT;uniform sampler2D uDecals,uDamage;layout(location=0) out vec4 o;
void main(){vec4 t=texture(uDecals,vU);vec4 D=texture(uDamage,vA);vec2 q=vW.xy*.9+vW.z*.9;float n=texture(uGrunge,q).r*.62+texture(uGrunge,q*3.7).r*.38;float loss=D.r+(n-.5)*5.2*D.r*(1.-D.r);if(loss>.5||t.a<.02)discard;
 float so=clamp(D.b*1.4-(1.-D.b)*n*.6,0.,1.);Mat m;m.alb=mix(t.rgb*vT.rgb,vec3(.012),so);m.rough=vT.w;m.metal=0.;m.n=vN;m.ao=1.;m.em=vec3(0);m.gloss=0.;o=vec4(shade(m,vW,vN),t.a);}`;
// ---- glass -----------------------------------------------------------------------------------------
export const GLASS_FS = `${FRAME}${SKY}${LIGHT}
in vec3 vW,vN,vLp,vLn;flat in vec4 vTint,vPrm;flat in vec3 vHf;flat in ivec3 vId;
#ifdef HEX
flat in vec4 vFin;
#endif
layout(location=0) out vec4 o;
void main(){vec3 N=normalize(vN);vec3 V=normalize(uCam.xyz-vW);if(dot(N,V)<0.)N=-N;vec3 R=reflect(-V,N);float f=.04+.96*pow(1.-max(dot(N,V),0.),5.);vec3 w;vec3 r=gridUV(vW,N,w)?giAt(w,R)*1.1:skyCol(R,false);
 if(uMisc.z>.5&&vTint.w<.5){float h;vec3 s=reflectSS(vW+N*.02,R,.05,h);r=mix(r,s,h);}vec2 q=abs(vLn.z)>.5?vLp.xy:vLp.yz;vec4 g=texture(uGrunge,q*.9+vPrm.x*3.);float dirt=smoothstep(.42,.85,g.a*.6+g.r*.4)*.30+.035;float rim=abs(vLn.z)<.5?1.:0.;
 vec3 lit=(gridUV(vW,N,w)?giAt(w,N):skyAmb(N))+(gridUV(vW,-N,w)?giAt(w,-N):skyAmb(-N))*.6;float s=sunShadow(vW,N)+sunShadow(vW,-N);lit+=uSunC.rgb*.10*s;
 float spec=pow(max(dot(R,uSun.xyz),0.),900.)*step(.5,uSun.w)*(sunShadow(vW,N));float ck=0.;if(vPrm.w>0.){float c=texture(uGrunge,q*1.1+vPrm.x).g;ck=(1.-smoothstep(.0,.05,c))*vPrm.w;}
 float a=clamp(f+dirt+rim*.5+ck*.7,0.,1.);vec3 c=r*f+lit*(vec3(.55,.53,.47)*dirt+vec3(.35,.5,.45)*rim*.5+vec3(.8)*ck*.7)+uSunC.rgb*spec*6.;o=vec4(c,a);}`;
// ---- depth only ------------------------------------------------------------------------------------
export const SH_PANEL_VS = `layout(location=0) in vec3 aP;uniform mat4 uM,uS;void main(){gl_Position=uS*uM*vec4(aP,1);}`;
export const SH_INST_VS = `${INST_FETCH}
#ifndef HEX
layout(location=0) in vec4 aP;layout(location=1) in vec3 aN;
#endif
layout(location=2) in uint aI;uniform mat4 uS;void main(){int id=int(aI);vec4 d0=IT(id,0),d1=IT(id,1),d2=IT(id,2);vec3 hf=d2.xyz;${INST_BODY}gl_Position=uS*vec4(qr(d1,p)+d0.xyz,1);}`;
export const NULL_FS = `void main(){}`;
// ---- sky & distant city ----------------------------------------------------------------------------
export const SKY_VS = `${FRAME}out vec3 vD;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vec4 w=uIVP*vec4(p,1,1);vD=w.xyz/w.w-uCam.xyz;gl_Position=vec4(p,1.,1);}`;
export const SKY_FS = `${FRAME}${SKY}in vec3 vD;layout(location=0) out vec4 o;void main(){o=vec4(skyCol(normalize(vD),true),1);}`;
export const CITY_VS = `${FRAME}layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;out vec3 vW;flat out vec3 vN;flat out vec4 vC;out float vH;void main(){vW=aP;vN=aN;vC=aC;gl_Position=uVP*vec4(aP,1);}`;
export const CITY_FS = `${FRAME}${SKY}in vec3 vW;flat in vec3 vN;flat in vec4 vC;layout(location=0) out vec4 o;
void main(){vec3 c=vC.rgb;float e=0.;vec3 em=vec3(0);if(abs(vN.y)<.5){float u=abs(vN.x)>.5?vW.z:vW.x;vec2 q=vec2(u/3.1,(vW.y+1.)/2.8);vec2 f=fract(q);ivec2 i=ivec2(floor(q));float h=fract(sin(dot(vec2(i)+vC.w*17.,vec2(12.99,78.23)))*43758.5);float w=step(.24,f.x)*step(f.x,.72)*step(.34,f.y)*step(f.y,.84);float mull=step(.03,abs(f.x-.48));float seam=step(.018,f.x)*step(.02,f.y);c*=mix(.72,1.,seam)*(.85+.3*texture(uGrunge,q*.13).r);
  float bal=step(.62,fract(h*7.3))*step(f.y,.30)*step(.12,f.x)*step(f.x,.84);c=mix(c,vec3(.34,.38,.36)*(.6+.8*h),bal);vec3 glc=mix(vec3(.03,.04,.05),uSkyH.rgb*.35,.4+.3*h);c=mix(c,mix(vec3(.6),glc,mull),w);if(uGN.w>.5&&w*mull>.5&&fract(h*31.7)>.52){vec3 tc=mix(vec3(1.,.62,.26),vec3(.85,.9,1.),step(.82,fract(h*57.)));em=tc*(.35+.9*fract(h*13.))*1.5;}}
 vec3 col=c*(skyAmbC(vN)+uSunC.rgb*.32*max(dot(vN,uSun.xyz),0.)*step(.5,uSun.w))+em;float d=length(vW-uCam.xyz);col=mix(col,uSkyH.rgb*.9,1.-exp(-d*.0042));o=vec4(col,1);}`.replace('void main()', 'vec3 skyAmbC(vec3 n){return mix(uSkyG.rgb,mix(uSkyH.rgb,uSkyZ.rgb,.5)*.9,n.y*.5+.5);}\nvoid main()');
// ---- post ------------------------------------------------------------------------------------------
export const AO_FS = `${FRAME}in vec2 vUV;uniform sampler2D uDepth;layout(location=0) out vec4 o;
vec3 pos(vec2 u){float d=textureLod(uDepth,u,0.).r;vec4 p=uIVP*vec4(vec3(u,d)*2.-1.,1);return p.xyz/p.w;}
void main(){float d=textureLod(uDepth,vUV,0.).r;if(d>.9999){o=vec4(1);return;}vec3 P=pos(vUV);float z=lin(d);vec2 px=uRes.zw*2.;vec3 a=pos(vUV+vec2(px.x,0))-P,b=P-pos(vUV-vec2(px.x,0)),c=pos(vUV+vec2(0,px.y))-P,e=P-pos(vUV-vec2(0,px.y));vec3 X=dot(a,a)<dot(b,b)?a:b,Y=dot(c,c)<dot(e,e)?c:e;vec3 N=normalize(cross(X,Y));if(dot(N,uCam.xyz-P)<0.)N=-N;
 float R=.55;float rp=clamp(R*.9/z,.006,.22);float n=ign(gl_FragCoord.xy+5.588*mod(uMisc.y,8.))*6.2832;float s=0.,s2=0.;
 for(int i=0;i<10;i++){float f=(float(i)+.5)/10.;float an=n+float(i)*2.39996;vec2 q=vUV+vec2(cos(an),sin(an)*uRes.x*uRes.w)*rp*f;vec3 v=pos(q)-P;float l2=dot(v,v);float h=max(0.,dot(v,N)-.012-.002*z)/(l2+.012);s+=h*max(0.,1.-l2/(R*R));}
 o=vec4(clamp(1.-s*.155,0.,1.),z*.02,0,1);}`;
export const AOBLUR_FS = `in vec2 vUV;uniform sampler2D uTex;uniform vec2 uDir;layout(location=0) out vec4 o;void main(){vec4 c=texture(uTex,vUV);float s=c.x,w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec4 t=texture(uTex,vUV+uDir*float(i));float k=max(0.,1.-abs(t.y-c.y)*(18./(c.y+.02)))*(1.-abs(float(i))*.2);s+=t.x*k;w+=k;}o=vec4(s/w,c.y,0,1);}`;
export const VBLUR_FS = `in vec2 vUV;uniform sampler2D uTex;uniform vec2 uPx;layout(location=0) out vec4 o;void main(){o=.25*(texture(uTex,vUV+uPx*vec2(.5,1.2))+texture(uTex,vUV+uPx*vec2(-1.2,.5))+texture(uTex,vUV+uPx*vec2(-.5,-1.2))+texture(uTex,vUV+uPx*vec2(1.2,-.5)));}`;
export const LAYER_FS = `in vec2 vUV;uniform sampler2D uTex;layout(location=0) out vec4 o;void main(){o=texture(uTex,vUV);}`;
/** Ray-marched smoke / dust / light shafts at half resolution. */
export const VOL_FS = `${FRAME}${SKY}${LIGHT}
in vec2 vUV;uniform sampler2D uDepth;uniform sampler3D uNoise3;layout(location=0) out vec4 o;
vec2 box(vec3 ro,vec3 rd,vec3 a,vec3 b){vec3 i=1./rd,t0=(a-ro)*i,t1=(b-ro)*i,mn=min(t0,t1),mx=max(t0,t1);return vec2(max(max(mn.x,mn.y),max(mn.z,0.)),min(mx.x,min(mx.y,mx.z)));}
void main(){float d=textureLod(uDepth,vUV,0.).r;vec4 p=uIVP*vec4(vec3(vUV,d)*2.-1.,1);p/=p.w;vec3 rd=p.xyz-uCam.xyz;float L=length(rd);rd/=L;vec3 hi=uGO.xyz+uGN.xyz/uGS.xyz;vec2 b=box(uCam.xyz,rd,uGO.xyz+.3,hi-.3);float t1=min(min(L,b.y),26.);o=vec4(0,0,0,1);if(b.x>=t1)return;
 const int N=STEPS;float j=ign(gl_FragCoord.xy+uMisc.y*7.13);vec3 acc=vec3(0);float T=1.;float span=t1-b.x;float ph=dot(rd,uSun.xyz);float hg=.0796*(1.-.49)/pow(1.49-1.4*ph*.999,1.5)*6.+.35;float prev=0.;
 for(int i=0;i<N;i++){float f=(float(i)+j)/float(N);f=f*f*.55+f*.45;float t=b.x+span*f,dt=max((t-prev),.02);prev=t;vec3 P=uCam.xyz+rd*t;vec3 w=(P-uGO.xyz)*uGS.xyz/uGN.xyz;vec4 s=textureLod(uSmoke,w,0.);float n=textureLod(uNoise3,P*.42+vec3(0,-uCam.w*.16,uCam.w*.03),0.).r,n2=textureLod(uNoise3,P*1.35+vec3(uCam.w*.05,-uCam.w*.28,0),0.).g;float k=clamp((n*.62+n2*.38-.30)*2.5,0.,1.6);
  float sm=s.r*s.r*7.5*mix(k,1.,smoothstep(.5,1.,s.r)*.5),du=s.g*s.g*4.2*mix(k,1.,.35);float base=P.x>0.&&P.z>0.&&P.x<22.&&P.z<11.&&P.y<14.?.0055:0.;float sg=sm+du+base;if(sg<1e-4)continue;
  vec3 al=(vec3(.17,.165,.16)*sm+vec3(.70,.66,.60)*du+vec3(.9)*base)/sg;vec3 Li;ivec3 c=ivec3(w*uGN.xyz);vec3 li=textureLod(uGI0,w,0.).rgb;vec3 sc=vec3(0);if(uSun.w>.5){vec4 q=uSVP*vec4(P,1);vec3 z=q.xyz*.5+.5;float v=textureLod(uShadow,vec3(z.xy,z.z-.0006),0.);sc=uSunC.rgb*v*hg*.32;}
  vec3 lp=vec3(0);vec3 vq=w;vq.z*=.5;vec4 v0=textureLod(uVis,vq,0.);for(int q=0;q<4;q++){if(uLC[q].w<=0.)continue;vec3 l=uLP[q].xyz-P;float d2=dot(l,l),R=uLP[q].w;if(d2<R*R)lp+=uLC[q].rgb*v0[q]*(1.-d2/(R*R))/(d2+.35)*.25;}
  if(uFlP.w>0.){vec3 l=P-uFlP.xyz;float d2=dot(l,l);float ct=dot(l*inversesqrt(d2),uFlD.xyz);lp+=vec3(1.,.93,.8)*uFlP.w*smoothstep(uFlD.w,uFlD.w+.15,ct)/(d2+.5)*.12;}
  Li=(li*1.0+sc+lp)*al;float a=1.-exp(-sg*dt);acc+=T*a*Li;T*=1.-a;if(T<.01)break;}
 o=vec4(acc,T);}`;
export const COMP_FS = `${FRAME}in vec2 vUV;uniform sampler2D uTex,uAO,uVol,uDepth;layout(location=0) out vec4 o;
void main(){vec3 c=texture(uTex,vUV).rgb;float z=lin(textureLod(uDepth,vUV,0.).r);vec2 hp=uRes.zw*2.;vec2 q=vUV/hp-.5;vec2 b=(floor(q)+.5)*hp,f=fract(q);float wa=0.,ao=0.;vec4 vo=vec4(0);
 for(int i=0;i<4;i++){vec2 s=vec2(i&1,i>>1);vec2 u=b+s*hp;vec2 g=mix(1.-f,f,s);vec2 a=textureLod(uAO,u,0.).xy;float w=(g.x*g.y+.001)/(.02+abs(a.y*50.-min(z,50.))/z);ao+=a.x*w;vo+=textureLod(uVol,u,0.)*w;wa+=w;}ao/=wa;vo/=wa;
 float lum=dot(c,vec3(.3,.6,.1));ao=mix(ao,1.,clamp(lum*.10,0.,.55));c*=mix(vec3(ao),vec3(1),c/(c+2.)*.35);o=vec4(c*vo.a+vo.rgb,1);}`;
export const DOWN_FS = `in vec2 vUV;uniform sampler2D uTex;uniform vec2 uPx;uniform float uFirst;layout(location=0) out vec4 o;void main(){vec3 s=vec3(0);vec2 p=uPx;vec3 a=texture(uTex,vUV).rgb*4.;s+=a;s+=texture(uTex,vUV+p*vec2(1,1)).rgb+texture(uTex,vUV+p*vec2(-1,1)).rgb+texture(uTex,vUV+p*vec2(1,-1)).rgb+texture(uTex,vUV+p*vec2(-1,-1)).rgb;s*=.125;if(uFirst>.5)s=min(s,vec3(60));o=vec4(s,1);}`;
export const UP_FS = `in vec2 vUV;uniform sampler2D uTex,uTex2;uniform vec2 uPx;uniform float uMixK;layout(location=0) out vec4 o;void main(){vec2 p=uPx;vec3 s=texture(uTex,vUV+vec2(-2.*p.x,0)).rgb+texture(uTex,vUV+vec2(2.*p.x,0)).rgb+texture(uTex,vUV+vec2(0,2.*p.y)).rgb+texture(uTex,vUV-vec2(0,2.*p.y)).rgb+2.*(texture(uTex,vUV+p).rgb+texture(uTex,vUV-p).rgb+texture(uTex,vUV+vec2(p.x,-p.y)).rgb+texture(uTex,vUV+vec2(-p.x,p.y)).rgb);o=vec4(mix(texture(uTex2,vUV).rgb,s/12.,uMixK),1);}`;
export const EXPO_FS = `uniform sampler2D uTex,uTex2;uniform float uDt,uSnap;layout(location=0) out vec4 o;void main(){float s=0.,w=0.;for(int y=0;y<6;y++)for(int x=0;x<8;x++){vec2 u=(vec2(x,y)+.5)/vec2(8,6);float k=1.5-length(u-.5);vec3 c=textureLod(uTex,u,0.).rgb;s+=log(.002+dot(c,vec3(.25,.65,.1)))*k;w+=k;}float t=exp(s/w);float p=texelFetch(uTex2,ivec2(0),0).r;float e=clamp(.215/pow(t,.82),.13,5.6);o=vec4(uSnap>.5?e:mix(p,e,1.-exp(-uDt*(e<p?3.2:1.1))),0,0,1);}`;
export const FINAL_FS = `${FRAME}in vec2 vUV;uniform sampler2D uTex,uBloom,uExpo,uDistort;uniform vec4 uFx;uniform vec3 uTone;layout(location=0) out vec4 o;
vec3 agx(vec3 v){const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);v=A*v;v=clamp(log2(max(v,1e-10)),-12.47393,4.026069);v=(v+12.47393)/16.5;vec3 x2=v*v,x4=x2*x2;v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
 float l=dot(v,vec3(.2126,.7152,.0722));v=pow(max(v,0.),vec3(1.22));v=l+(v-l)*1.18;const mat3 B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);v=B*v;return clamp(v,0.,1.);}
vec3 smp(vec2 u){return texture(uTex,u).rgb;}
void main(){vec2 u=vUV;vec4 ds=texture(uDistort,u);u+=ds.xy*ds.z*.02*uFx.w;vec2 c=u-.5;float r2=dot(c,c);vec3 h;if(uFx.y>.001){vec2 k=c*r2*.012*(1.+uFx.y*6.);h=vec3(smp(u+k).r,smp(u).g,smp(u-k).b);}else h=smp(u);
 // light sharpen to recover detail lost by the dynamic resolution scaler
 vec2 p=uRes.zw;vec3 bl=(smp(u+vec2(p.x,0))+smp(u-vec2(p.x,0))+smp(u+vec2(0,p.y))+smp(u-vec2(0,p.y)))*.25;vec3 dh=h-bl;h=max(h+dh*.35/(1.+abs(dh)*4.),0.);
 vec3 b=texture(uBloom,u).rgb;h=mix(h,b,.055)+b*.012;float e=texelFetch(uExpo,ivec2(0),0).r*uTone.x;h*=e;h*=1.-r2*.62;h=agx(h*1.35);h=mix(h,h*h*(3.-2.*h),.22);float l=dot(h,vec3(.3,.6,.1));h=mix(vec3(l),h,uTone.y);h*=mix(vec3(.97,1.,1.045),vec3(1.03,1.,.955),smoothstep(.1,.8,l));
 h=mix(h,vec3(1,.98,.94),uFx.x);h+=(ign(gl_FragCoord.xy+uMisc.y*11.)-.5)*.022*(1.-l*.6);o=vec4(pow(max(h,0.),vec3(1.)),1);}`;
// ---- particles -------------------------------------------------------------------------------------
export const PART_VS = `
#define FC_ vec4(0.)
${FRAME}${SKY}${LIGHT}
layout(location=2) in vec4 pP;layout(location=3) in vec4 pA;layout(location=4) in vec4 pC;
out vec2 vQ;flat out vec4 vC;flat out vec3 vF;flat out vec3 vL0,vLx,vLy;out float vZ;flat out vec3 vS;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;int ty=int(pA.w);vec3 R=vec3(uV[0].x,uV[1].x,uV[2].x),U=vec3(uV[0].y,uV[1].y,uV[2].y),F=vec3(uV[0].z,uV[1].z,uV[2].z);float s=pP.w;vec2 sz=vec2(s);float a=pA.x;
 if(ty==0){U=normalize(mix(U,vec3(0,1,0),.85));sz=vec2(s*.62,s*1.085);a*=.25;}
 if(ty==4||ty==8){vec3 v=vec3(pC.w,pA.x,pA.y);float l=length(v);vec3 d=v/max(l,1e-4);vec3 sd=normalize(cross(d,F)+1e-5);R=sd;U=d;sz=vec2(s,s+l*(ty==8?.022:.014));a=0.;}
 float ca=cos(a),sa=sin(a);vec2 r=vec2(q.x*ca-q.y*sa,q.x*sa+q.y*ca);if(ty==0||ty==4||ty==8)r=q;vec3 P=pP.xyz+R*r.x*sz.x+U*r.y*sz.y;if(ty==0)P+=U*sz.y*.72;
 vQ=q*.5+.5;vC=pC;vF=vec3(pA.y,pA.z,float(ty));vec4 c=uVP*vec4(P,1);vZ=c.w;vS=vec3(ca,sa,s);gl_Position=c;
 vL0=vLx=vLy=vec3(0);if(ty>=1&&ty<=3||ty==8){vec3 w;vec3 Rr=R*ca+U*sa,Ur=-R*sa+U*ca;vec3 e=vec3(.5),d=vec3(0);if(gridUV(pP.xyz,vec3(0),w)){e=textureLod(uGI0,w,0.).rgb;d=textureLod(uGI1,w,0.).xyz;}else{e=skyAmb(vec3(0,.6,0));d=vec3(0,.5,0);}
  vL0=e;vLx=e*dot(d,Rr);vLy=e*dot(d,Ur);vec3 sc=vec3(0);if(uSun.w>.5){vec4 z=uSVP*vec4(pP.xyz,1);vec3 t=z.xyz*.5+.5;float v=textureLod(uShadow,vec3(t.xy,t.z-.001),0.);sc=uSunC.rgb*v*.30;vL0+=sc*.55;vLx+=sc*dot(uSun.xyz,Rr);vLy+=sc*dot(uSun.xyz,Ur);}
  for(int i=0;i<8;i++){if(uLC[i].w<=0.)continue;vec3 l=uLP[i].xyz-pP.xyz;float d2=dot(l,l),Rd=uLP[i].w;if(d2>Rd*Rd)continue;vec3 k=uLC[i].rgb*(1.-d2/(Rd*Rd))/(d2+.3);l*=inversesqrt(d2+1e-4);vL0+=k*.5;vLx+=k*dot(l,Rr)*.8;vLy+=k*dot(l,Ur)*.8;}
  if(uFlP.w>0.){vec3 l=pP.xyz-uFlP.xyz;float d2=dot(l,l);float ct=dot(l*inversesqrt(d2),uFlD.xyz);vL0+=vec3(1.,.93,.8)*uFlP.w*smoothstep(uFlD.w,uFlD.w+.15,ct)/(d2+.5)*.6;}}}`;
export const PART_FS = `${FRAME}
in vec2 vQ;flat in vec4 vC;flat in vec3 vF;flat in vec3 vL0,vLx,vLy;in float vZ;flat in vec3 vS;uniform sampler2D uFire,uBlast,uPuff,uDepth;layout(location=0) out vec4 o;
vec4 fb(sampler2D t,float fr){float n=floor(fr),k=fr-n;vec2 q=clamp(vQ,.004,.996);float a=mod(n,64.),b=mod(n+1.,64.);if(vF.z>.5){a=min(n,63.);b=min(n+1.,63.);}vec2 A=vec2(mod(a,8.),7.-floor(a/8.)),B=vec2(mod(b,8.),7.-floor(b/8.));return mix(texture(t,(A+q)/8.),texture(t,(B+q)/8.),k);}
vec3 bbody(float t){vec3 c=vec3(1.,.27,.045)*pow(t,1.6)*3.2;c+=vec3(1.,.62,.18)*pow(t,4.)*9.;c+=vec3(1.,.85,.55)*pow(t,9.)*9.;return c;}
void main(){int ty=int(vF.z);vec2 su=gl_FragCoord.xy*uRes.zw*PSCALE;float zs=lin(textureLod(uDepth,su,0.).r);float soft=clamp((zs-vZ)/(ty==4||ty==8?.02:min(vS.z*.6,.45)),0.,1.)*smoothstep(.08,.45,vZ);if(soft<=0.)discard;
 if(ty==0){vec4 t=fb(uFire,vF.x);float a=t.a*vC.a*soft;vec3 c=bbody(clamp(t.r*1.08,0.,1.))*vC.rgb;o=vec4(c*a*2.1,a*.55);}
 else if(ty==8){vec2 q=vQ*2.-1.;float d=dot(q*vec2(1.2,1.),q*vec2(1.2,1.));float a=(1.-smoothstep(.25,1.,d))*soft*.26;float h=exp(-dot(q-vec2(-.3,.1),q-vec2(-.3,.1))*9.);o=vec4(vL0*vC.rgb*(a*.95+h*.30*soft),a);}
 else if(ty==4){vec2 q=vQ*2.-1.;float a=exp(-dot(q*vec2(1.4,1.),q*vec2(1.4,1.))*3.5)*soft;o=vec4(vC.rgb*a,0.);}
 else{vec4 t=ty==2?fb(uBlast,vF.x):fb(uPuff,vF.x);float a=t.a*soft*vC.a;if(a<.003)discard;float heat=0.;float fr=t.b;if(ty==2){heat=t.b*vF.y;fr=.5*(t.r+t.g);}float lf=clamp(fr*2.-t.r,0.,1.),dn=clamp(fr*1.6-t.g,0.,1.);
  vec3 L=vL0*(fr*.75+.20)+max(vLx,0.)*t.r+max(-vLx,0.)*lf+max(vLy,0.)*t.g+max(-vLy,0.)*dn;vec3 c=vC.rgb*L*1.12;if(ty==2)c+=bbody(clamp(heat*1.15,0.,1.))*2.6;o=vec4(c*a,a);}}`;
export const DIST_FS = `${FRAME}in vec2 vQ;flat in vec4 vC;flat in vec3 vF;in float vZ;flat in vec3 vS;uniform sampler2D uGrunge,uDepth;layout(location=0) out vec4 o;void main(){if(vF.z>.5)discard;vec2 su=gl_FragCoord.xy*uRes.zw*4.;float zs=lin(textureLod(uDepth,su,0.).r);if(zs<vZ)discard;vec2 q=vQ*2.-1.;float a=max(0.,1.-dot(q,q));vec2 n=texture(uGrunge,vQ*.35+vec2(vF.y,-uCam.w*.55)).rb-.45;o=vec4(n*a*vC.a*.5/max(vZ*.35,.5),a*vC.a,0);}`;
