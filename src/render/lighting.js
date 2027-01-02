// Light transport shared by every surface shader.
import { GI } from '../world/gi.js';
import { SKY_LOOK } from './frame.js';
import { RECT } from '../world/layout.js';
const f = x => { const s = String(x); return /[.e]/.test(s) ? s : s + '.'; };
const TX = GI.nx * GI.sx, TY = GI.outY * GI.sy, TZ = GI.nz * GI.sz;
export const SHADOWS = `
vec2 disk(int i,int n,float r){ float a=2.39996*float(i)+r*TAU,q=sqrt((float(i)+.5)/float(n)); return vec2(cos(a),sin(a))*q; }
float cascTap(int c,vec3 q,float rad,float j,int n){ float s=0.; vec2 o=cascI[c].yz; for(int i=0;i<n;i++){ vec2 u=clamp(q.xy+disk(i,n,j)*rad,.0015,.9985); s+=texture(shadow,vec3((u+o)*.5,q.z)); } return s/float(n); }
float keyShadow(vec3 P,vec3 G,float nl,float j){
  for(int c=0;c<3;c++){ float tx=cascI[c].x; vec3 Q=P+G*tx*(1.2+1.6*(1.-nl)); vec3 q=(casc[c]*vec4(Q,1.)).xyz; vec3 a=abs(q-.5); float m=c==2?.497:.49-.05*j; if(max(a.x,a.y)<m&&a.z<.5){ q.z-=(.012+tx*.35)/cascI[c].w; return cascTap(c,q,max(1.3,.022/tx)/1536.,j,c==0?5:c==1?4:3); } }
  vec3 q=(casc[3]*vec4(P+G*cascI[3].x*2.,1.)).xyz; if(all(lessThan(abs(q-.5),vec3(.497)))){ q.z-=6./cascI[3].w; return cascTap(3,q,1.5/1536.,j,3);} return 1.; }
float cloudDen(vec2 km){ float n=texture(noiseT,km*.055+cloudOff.xy).a,c=1.-cloud.x; return smoothstep(c,c+.34,n+(cloud.x-.5)*.1); }
float cloudShade(vec3 P){ vec2 p=P.xz*.001+sunDir.xz/max(sunDir.y,.06)*(cloud.w-P.y*.001); return mix(1.,exp(-cloudDen(p)*cloud.y*3.2),cloud.z); }
const vec2 FT[6]=vec2[6](vec2(.5,0.),vec2(.75,0.),vec2(.5,.33333333),vec2(.75,.33333333),vec2(0.,.66666667),vec2(.25,.66666667));
float torchShadow(vec3 d,float j){ vec3 a=abs(d); int f; vec2 u; float m; if(a.x>a.y&&a.x>a.z){ m=a.x; f=d.x>0.?0:1; u=vec2(d.x>0.?d.z:-d.z,d.y); } else if(a.z>a.y){ m=a.z; f=d.z>0.?2:3; u=vec2(d.z>0.?-d.x:d.x,d.y); } else { m=a.y; f=d.y>0.?4:5; u=vec2(d.y>0.?d.x:-d.x,d.z); }
  const float n=.05,F=20.; m*=.985; m-=.02; float z=(F+n)/(F-n)*.5+.5-F*n/(F-n)/m; u=u/max(a.x,max(a.y,a.z))*.5+.5; float s=0.,r=.006+.012/(1.+m); for(int i=0;i<4;i++){ vec2 q=clamp(u+disk(i,4,j)*r,.003,.997); s+=texture(lshadow,vec3(FT[f]+q*vec2(.25,.33333333),z)); } return s*.25; }
float beam(float c){ float a=acos(clamp(c,-1.,1.))/atan(fCol.w); float hot=exp(-a*a*14.),core=.42*exp(-a*a*3.2),sp=.1*smoothstep(1.,.82,a); return (hot+core*smoothstep(1.,.5,a)+sp)*(1.+.05*sin(a*26.)*smoothstep(.95,.3,a)); }
vec3 flashAt(vec3 P,out vec3 L,float j,bool sh){ vec3 d=fPos.xyz-P; float q=dot(d,d); L=d/sqrt(q); if(fPos.w<.5)return vec3(0); float c=dot(-L,fDir.xyz); if(c<cos(atan(fCol.w)))return vec3(0); float v=1.; if(sh){ vec4 h=fMat*vec4(P,1.); vec3 s=h.xyz/h.w; s.z-=.0006/h.w*6.; v=0.; for(int i=0;i<4;i++)v+=texture(lshadow,vec3(clamp(s.xy+disk(i,4,j)*.0024,.001,.999)*vec2(.5,.66666667),s.z)); v*=.25; } return fCol.rgb*beam(c)*v/(q+.02); }
vec3 torchAt(vec3 P,out vec3 L,float j,bool sh){ vec3 d=tPos.xyz-P; float q=dot(d,d); L=d/sqrt(q); if(tPos.w<.5||q>400.)return vec3(0); float w=1.-q/400.; float v=sh?torchShadow(-d,j):1.; return tCol.rgb*v*w*w/(q+.03); }
`;
export const LIGHT = `
uniform sampler3D giSky,giSun; uniform sampler2DShadow shadow,lshadow; uniform sampler2D skyLUT,cloudMap,cloudOld,roomMap,rainMap,noiseT;
${SKY_LOOK}${SHADOWS}
float roomB=0.; // 0 inside .. 1 outdoors, along the doorway
int roomAt(vec3 Q,float j){ roomB=0.; ivec2 c=ivec2(floor((Q.xz-vec2(${f(RECT.x0)},${f(RECT.z0)}))*4.)); ivec2 z=textureSize(roomMap,0); if(any(lessThan(c,ivec2(0)))||any(greaterThanEqual(c,z)))return -1; int id=int(texelFetch(roomMap,c,0).r*255.+.5); if(id==0)return -1;
  if(id==255){ float r=length(Q.xz); return Q.y<8.1&&r<4.3-Q.y*.1212?${GI.towerRoom}:-1; } id-=1; vec4 a=rooms[id*2],b=rooms[id*2+1]; if(b.w<.5)return -1; vec2 d=Q.xz-a.xz; float co=cos(a.w),si=sin(a.w),lx=d.x*co+d.y*si,lz=-d.x*si+d.y*co; float y=Q.y-a.y,k=length(vec2(lx,lz/(.5+2.*fract(b.y))))/b.w; bool dr=lx>0.&&abs(lz)<.64; if(k>(dr?1.+.35/b.w:1.02))return -1; if(dr)roomB=smoothstep(b.w-.45,b.w+.3,lx); k=min(k,1.); float t=floor(b.z*.1),h=b.z-t*10.; h+=t<.5?floor(b.y)*.01*sqrt(max(0.,1.-k*k))-.08:t<1.5?.3:1.75*(1.-k)+.1; return y<h?id:-1; }
vec3 giUV(vec3 Q,int id){ vec3 g; if(id<0){ g=(Q-vec3(${f(GI.x0)},${f(GI.y0)},${f(GI.z0)}))/vec3(${f(GI.sx)},${f(GI.sy)},${f(GI.sz)}); g=clamp(g,vec3(1.),vec3(${f(GI.nx - 1)},${f(GI.outY - 1)},${f(GI.nz - 1)})); }
  else { vec4 a=rooms[id*2],b=rooms[id*2+1]; vec3 d=Q-a.xyz; float c=cos(a.w),s=sin(a.w); d=vec3(d.x*c+d.z*s,d.y,-d.x*s+d.z*c); vec3 h=id==${GI.towerRoom}?vec3(3.9,4.55,.8):vec3(b.x,b.y,b.x); if(id!=${GI.towerRoom})d.y-=b.x*.30645; g=clamp((d/h*.5+.5)*vec3(12.,8.,12.),vec3(1.),vec3(11.,7.,11.))+vec3(float((id%12)*12),${f(GI.outY)},float((id/12)*12)); }
  return g/vec3(${f(GI.nx)},${f(GI.ny)},${f(GI.nz)}); }
vec3 cube(vec3 d){ vec3 q=d*d; return q.x*(d.x>0.?sky[0].rgb:sky[1].rgb)+q.z*(d.z>0.?sky[2].rgb:sky[3].rgb)+q.y*sky[4].rgb; }
float gV; vec3 gD; float gL;
vec3 ambient(vec3 P,vec3 N,int id){ vec3 u=giUV(P+N*(id<0?.75:.28),id); vec4 a=texture(giSky,u); float L=a.x*a.x; vec3 D=(a.yzw*2.-1.)*L; gL=L; gD=D; gV=max(L+2.*dot(D,N),L*.25); vec3 b=normalize(D+N*L*.6+vec3(0,1e-4,0)); b.y=abs(b.y); vec3 r=gV*cube(normalize(b));
  float k=sunGI.w,i=floor(k),q=k-i; vec4 s0=texture(giSun,vec3(u.xy,(u.z+i)/${f(GI.K)})),s1=texture(giSun,vec3(u.xy,(u.z+min(i+1.,${f(GI.K - 1)}))/${f(GI.K)})); float l0=s0.x*s0.x,l1=s1.x*s1.x; float s=mix(max(l0+2.*l0*dot(s0.yzw*2.-1.,N),l0*.25),max(l1+2.*l1*dot(s1.yzw*2.-1.,N),l1*.25),q)*${f(GI.sunScale)}; return r+s*sunGI.rgb*vec3(1.04,1.,.9); }
struct Surf{ vec3 P,N,G,alb,tr; float rough,spec,cav,wet; };
vec3 ggx(vec3 N,vec3 V,vec3 L,float r,float f0){ vec3 H=normalize(V+L); float a=r*r,a2=a*a,nh=sat(dot(N,H)),nv=max(dot(N,V),.04),nl=max(dot(N,L),0.),vh=sat(dot(V,H)); float d=a2/max(PI*pow(nh*nh*(a2-1.)+1.,2.),1e-5),g=.5/mix(2.*nl*nv,nl+nv,a); float F=f0+(1.-f0)*pow(1.-vh,5.); return vec3(min(d*g*F*nl,40.)); }
vec3 lit(Surf s,vec3 V,vec3 L,float amt){ float nl=dot(s.N,L),gl=dot(s.G,L); float soft=smoothstep(-.02,.12,gl); float nv=max(dot(s.N,V),.05); float rs=max(nl,0.)*soft; float lv=dot(L,V),t=mix(1.,max(max(nl,0.),nv),step(0.,lv-nl*nv)); float s2=.3*(1.-s.wet*.6); float on=max(nl,0.)*(1.-.5*s2/(s2+.33)+.45*s2/(s2+.09)*(lv-nl*nv)/t*.6); vec3 c=s.alb/PI*max(on,0.)*soft+s.tr/PI*max(-nl,0.)*.9; if(s.spec>0.)c+=ggx(s.N,V,L,s.rough,s.spec)*soft*amt; return c; }
void shade(Surf s,float j,out vec3 D,out vec3 I){
  vec3 V=normalize(cam.xyz-s.P); vec3 L=sunDir.xyz; D=vec3(0); float gl=dot(s.G,L);
  if(sunCol.w>0.&&(gl>-.02||s.tr.x>0.)){ float h=keyShadow(s.P,gl<0.?-s.G:s.G,abs(gl),j); if(h>0.){ h*=cloudShade(s.P); D+=sunCol.rgb*h*lit(s,V,L,1.)*mix(1.,s.cav,.35); } }
  vec3 e=flashAt(s.P,L,j,true); if(e.x>0.)D+=e*lit(s,V,L,1.); e=torchAt(s.P,L,j,true); if(e.x>0.)D+=e*lit(s,V,L,1.);
  int id=roomAt(s.P+s.N*.22,j); float rb=roomB; vec3 A=ambient(s.P,s.N,id); if(rb>.01&&id>=0){ float gl0=gL; vec3 gd0=gD; vec3 A1=ambient(s.P,s.N,-1); A=mix(A,A1,rb); gL=mix(gl0,gL,rb); gD=mix(gd0,gD,rb); }
  if(vplN.w>.5){ vec3 d=vpl.xyz-s.P; float q=dot(d,d); d/=sqrt(q); A+=vplC.rgb*(sat(dot(s.N,d)*.8+.2))*max(dot(vplN.xyz,-d),0.)/(q+vpl.w); }
  if(tPos.w>.5){ vec3 d=tPos.xyz-s.P; float q=dot(d,d); if(id>=0&&float(id)==tAmb.w)A+=tAmb.rgb; else A+=tCol.rgb*.035/(q+2.)*(s.N.y*.3+.7)*(id<0?1.:.1); }
  I=s.alb*A*s.cav; if(s.tr.x>0.)I+=s.tr*A*.35;
  if(s.wet>.02){ vec3 R=reflect(-V,s.N); float F=.03+.97*pow(1.-max(dot(s.N,V),0.),5.)*(1.-s.rough*.8); float v=sat((gL+2.*dot(gD,R))*1.3); I+=skyFull(R,2.+s.rough*4.)*F*v*s.wet; } }
float sheltered(vec3 P,vec3 N){ vec2 u=(P.xz+N.xz*.16-rainM.xy)/rainM.z*.5+.5; if(any(greaterThan(abs(u-.5),vec2(.495))))return 1.; float h=rainM.w-texture(rainMap,u).r*26.; return smoothstep(-.28,-.05,P.y-h); }
`;
// raised noise for weathering, wetness response, ripples from falling drops
export const SURFACE = `
uniform sampler2DArray texA,texN;
const float SZ[18]=float[18](1.,2.,1.3333333,2.,2.2,2.,3.2,2.1,2.6,1.25,3.6,1.3333333,1.,1.,1.,1.1,1.5,1.);
struct Tx{ vec3 a; vec2 n; float h; };
Tx txg(int l,vec2 uv,vec2 dx,vec2 dy){ float k=1./SZ[l]; vec3 c=vec3(uv*k,float(l)); dx*=k*jit.z; dy*=k*jit.z; vec3 a=textureGrad(texA,c,dx,dy).rgb,n=textureGrad(texN,c,dx,dy).rgb; return Tx(a,vec2(n.x*2.-1.,1.-n.y*2.),n.z); }
Tx mixT(Tx a,Tx b,float t){ return Tx(mix(a.a,b.a,t),mix(a.n,b.n,t),mix(a.h,b.h,t)); }
float hb(float ha,float hb_,float t,float k){ float a=ha+(1.-t),b=hb_+t,m=max(a,b)-k; a=max(a-m,0.); b=max(b-m,0.); return b/(a+b); }
vec3 bump(vec3 N,vec3 T,vec3 B,vec2 n,float k){ T=normalize(T-N*dot(N,T)); B=normalize(B-N*dot(N,B)); return normalize(N*sqrt(max(1.-dot(n,n)*.9,.05))+(T*n.x+B*n.y)*k); }
void wetten(inout Surf s,float w,float por){ float k=sat(w); s.alb*=mix(vec3(1),vec3(.43,.42,.415)+vec3(.3)*(1.-por),k); s.rough=mix(s.rough,.34,k*.85); s.spec=mix(s.spec,.032,k); s.wet=k*k*.6; }
vec2 ripple(vec2 p,float t,float amt){ vec2 r=vec2(0); for(int l=0;l<2;l++){ vec2 q=p*(l==0?5.5:8.3)+float(l)*17.3,c=floor(q),f=fract(q); float h=h12(c+float(l)*3.1),tt=t*(1.1+h*.5)+h*7.,k=fract(tt); vec2 o=h22(c+floor(tt)*1.7)*.56+.22; if(h12(c+floor(tt)*2.3)>amt)continue; vec2 d=f-o; float D=length(d)+1e-4,R=k*.42,w=(D-R)*34.; r+=d/D*sin(clamp(w,-PI*1.5,PI*1.5))*exp(-abs(w)*.55)*(1.-k)*(1.-k)*smoothstep(0.,.06,k); } return r*.55; }
`;
