// Surface programs. Every one ends in shade(): direct light to target 0, indirect to target 1.
import { COMMON } from './frame.js';
import { LIGHT, SURFACE } from './lighting.js';
import { RECT } from '../world/layout.js';
const f = x => { const s = String(x); return /[.e]/.test(s) ? s : s + '.'; };
const HX = `vec2(${f(RECT.x0)},${f(RECT.z0)})`;
const INST = `
uniform sampler2D inst; layout(location=7) in uint iid;
vec3 qrot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void fetchI(out vec4 a,out vec4 q,out vec4 s){ int i=int(iid); ivec2 c=ivec2((i%682)*3,i/682); a=texelFetch(inst,c,0); q=texelFetch(inst,c+ivec2(1,0),0); s=texelFetch(inst,c+ivec2(2,0),0); }
`;
const WIND = `
uniform sampler2D noiseT;
vec3 sway(vec3 p,float w,float stiff){ float g=textureLod(noiseT,p.xz*.021-wind.xy*wind.w*.018,0.).r; float s=wind.z*(.25+1.5*g*g); float ph=dot(p.xz,vec2(.7,.9)); float a=s*w*stiff; vec2 o=wind.xy*a*(.55+.45*sin(cam.w*1.7+ph))+vec2(-wind.y,wind.x)*a*.35*sin(cam.w*2.3+ph*1.7)+a*.22*vec2(sin(cam.w*6.1+p.x*5.),cos(cam.w*7.3+p.z*5.)); return vec3(o.x,-dot(o,o)*.35,o.y); }
`;
const OUT = `layout(location=0) out vec3 o0; layout(location=1) out vec3 o1; layout(location=2) out float o2;\n`;
const MVP = `uniform mat4 pv; uniform vec4 uMesh;\n`;                                 // pv = view-projection of the pass, uMesh = quantisation centre + scale
// --- mud: houses, tower core, enclosures, silos
export const MUD_VS = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 m; ${MVP}${INST}
out vec3 vL,vNL,vP,vN; out vec4 vM; flat out vec4 vS;
void main(){ vec4 a,q,s; fetchI(a,q,s); vec3 l=uMesh.xyz+p*uMesh.w; vL=l; vNL=n; vM=m; vP=a.xyz+qrot(q,l*s.xyz); vN=qrot(q,n); vS=vec4(a.w,q.y,q.w,s.x); gl_Position=pv*vec4(vP,1.); }`;
export const MUD_FS = `${COMMON}${LIGHT}${SURFACE}${OUT}
uniform vec4 uMap; in vec3 vL,vNL,vP,vN; in vec4 vM; flat in vec4 vS;
void main(){
  float j=ign(gl_FragCoord.xy); vec3 nl=normalize(vNL),N=normalize(vN),l=vL; float cy=1.-2.*vS.y*vS.y,sy=2.*vS.y*vS.z; vec3 dX=dFdx(l),dY=dFdy(l); vec3 T,B; vec2 uv,dx,dy; float wall=1.;
  bool flatS=abs(nl.y)+(j-.5)*.2>.66;
  if(uMap.x>.2&&uMap.x<.3&&vM.x>.5){ const vec2 U=vec2(-.93969,-.34202); vec2 W2=vec2(-U.y,U.x),lz=vec2(dot(l.xz,U),dot(l.xz,W2)),ax=vec2(dot(dX.xz,U),dot(dX.xz,W2)),ay=vec2(dot(dY.xz,U),dot(dY.xz,W2)),nn=abs(vec2(dot(nl.xz,U),dot(nl.xz,W2))); if(flatS){ uv=lz; dx=ax; dy=ay; T=vec3(U.x,0,U.y); B=vec3(W2.x,0,W2.y); wall=0.; } else if(nn.y>nn.x){ uv=vec2(lz.x,l.y); dx=vec2(ax.x,dX.y); dy=vec2(ay.x,dY.y); T=vec3(U.x,0,U.y); B=vec3(0,1,0); } else { uv=vec2(lz.y,l.y); dx=vec2(ax.y,dX.y); dy=vec2(ay.y,dY.y); T=vec3(W2.x,0,W2.y); B=vec3(0,1,0); } }
  else if(flatS){ uv=l.xz; dx=dX.xz; dy=dY.xz; T=vec3(1,0,0); B=vec3(0,0,1); wall=0.; }
  else if(uMap.x<.5&&abs(nl.z*l.x-nl.x*l.z)*inversesqrt(dot(l.xz,l.xz)+1e-4)+(j-.5)*.16>.74){ vec2 q=l.xz*inversesqrt(dot(l.xz,l.xz)+1e-4); uv=vec2(dot(l.xz,q),l.y); dx=vec2(dot(dX.xz,q),dX.y); dy=vec2(dot(dY.xz,q),dY.y); T=vec3(q.x,0,q.y); B=vec3(0,1,0); }   // door reveals face along the wall: map them by depth
  else if(uMap.x<.5){ float r2=dot(l.xz,l.xz)+1e-4,R=uMap.y; uv=vec2(atan(l.z,l.x)*R,l.y); dx=vec2((l.x*dX.z-l.z*dX.x)/r2*R,dX.y); dy=vec2((l.x*dY.z-l.z*dY.x)/r2*R,dY.y); float ir=inversesqrt(r2); T=vec3(-l.z*ir,0,l.x*ir); B=vec3(0,1,0); }
  else if(abs(nl.x)+(j-.5)*.2>abs(nl.z)){ uv=l.zy; dx=dX.zy; dy=dY.zy; T=vec3(0,0,1); B=vec3(0,1,0); } else { uv=l.xy; dx=dX.xy; dy=dY.xy; T=vec3(1,0,0); B=vec3(0,1,0); }
  float sd=vS.x*37.; vec2 nu=uv/16.+sd*vec2(.37,.11); vec4 n0=textureGrad(noiseT,nu,dx/16.,dy/16.),n1=textureGrad(noiseT,uv/4.+sd*.3,dx/4.,dy/4.);
  float ins=vM.x,trim=vM.y,flo=vM.z,soot=vM.w; float y=l.y; float houseK=uMap.z;
  // weathering: rain-cut base and crest, patches where the coat has fallen and bricks show
  float wear=(1.-ins)*(n0.r*1.1+.55*(1.-smoothstep(.05,.55,y))*wall+.25*(1.-wall)-.42+.35*(n1.g-.5)); wear=sat(wear*2.2);
  float brick=houseK*wall*smoothstep(.66,.74,n0.g*.55+n0.r*.5+.16*(1.-smoothstep(.0,.9,y))*(1.-ins)-.14*ins+(n1.r-.5)*.25)*(1.-trim);
  int a=flo>.5?3:0; Tx t=txg(a,uv,dx,dy); vec3 tint=vec3(1);
  if(wear>.02&&flo<.5){ Tx e=txg(1,uv,dx,dy); t=mixT(t,e,hb(t.h,e.h,wear,.18)); }
  float edge=0.;
  if(brick>.01){ Tx b=txg(2,uv,dx,dy); float k=hb(t.h*.6+.4,b.h*.55,brick,.1); edge=k*(1.-k)*4.; b.a*=vec3(1.03,1.,.95); t=mixT(t,b,k); }
  vec3 al=t.a; float hv=fract(vS.x*80.*.61803); al*=mix(vec3(.90,.87,.83),vec3(1.08,1.05,1.0),hv)*(.84+.32*n0.r)*(.93+.14*n1.g); 
  al=mix(al,vec3(.50,.445,.36)*(.78+.4*n1.g)*(.75+.5*t.h),trim*.78*smoothstep(.95,.35,wear+brick));
  float str=(1.-ins)*wall*smoothstep(.35,.9,textureGrad(noiseT,vec2(uv.x/5.+sd,uv.y/60.),dx/5.,dy/60.).g); al*=1.-.2*str; al*=1.-.3*edge; 
  al*=mix(1.,.78,(1.-ins)*wall*(1.-smoothstep(0.,.35,y+.15*(n1.r-.5)))); al=mix(al,vec3(.028,.025,.022)*(.7+.6*n1.g),soot*.9*(.75+.5*n1.r)*(.55+.45*t.h)); if(flo>.5)al*=.9+.2*n0.g;
  Surf s; s.P=vP; s.G=N; vec3 Tw=vec3(T.x*cy+T.z*sy,T.y,-T.x*sy+T.z*cy),Bw=vec3(B.x*cy+B.z*sy,B.y,-B.x*sy+B.z*cy); s.N=bump(N,Tw,Bw,t.n,flo>.5?.7:mix(1.05,.52,ins*(1.-brick*.6))); s.alb=al; s.tr=vec3(0); s.rough=.93; s.spec=.012; s.cav=mix(1.,smoothstep(0.,.75,t.h)*.6+.45,.75); s.wet=0.;
  if(wx.x>.01&&ins<.5){ float ex=sheltered(vP,N); float w=wx.x*ex*(wall>.5?smoothstep(1.35,.55,y/max(1.,2.*uMap.w)+.7*(1.-wx.x)+.4*(n1.r-.5))*.8+.25*str:1.); wetten(s,w,1.); }
  else if(wx.x>.01&&ins>.5&&flo>.5){ wetten(s,wx.x*.5*smoothstep(1.7,2.6,l.x+.5*(n1.r-.5)),1.); }
  vec3 D,I; shade(s,j,D,I); o0=D; o1=I; o2=0.; }`;
// --- undressed limestone blocks and field stones
export const STONE_VS = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; ${MVP}${INST}
out vec3 vL,vNL,vP,vN; flat out vec4 vS,vQ;
void main(){ vec4 a,q,s; fetchI(a,q,s); vec3 l=(uMesh.xyz+p*uMesh.w)*s.xyz; vL=l; vNL=n/s.xyz; vP=a.xyz+qrot(q,l); vN=qrot(q,normalize(vNL)); vS=vec4(a.w,s.w,max(s.x,s.z),s.y); vQ=q; gl_Position=pv*vec4(vP,1.); }`;
export const STONE_FS = `${COMMON}${LIGHT}${SURFACE}${OUT}
in vec3 vL,vNL,vP,vN; flat in vec4 vS,vQ; vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){ float j=ign(gl_FragCoord.xy); vec3 N=normalize(vN),a=abs(normalize(vNL)); a*=1.+(j-.5)*.3*vec3(1,-1,1); vec3 T,B; vec2 uv; vec3 r=h31(vS.x*917.+1.);
  if(a.z>a.x&&a.z>a.y){ uv=vL.xy; T=vec3(1,0,0); B=vec3(0,1,0); } else if(a.x>a.y){ uv=vL.zy; T=vec3(0,0,1); B=vec3(0,1,0); } else { uv=vL.xz; T=vec3(1,0,0); B=vec3(0,0,1); }
  float k=1.15; uv=uv*k+r.xy*9.; vec2 dx=dFdx(uv),dy=dFdy(uv); if(fwidth(a.x+a.y)>.5){ dx=vec2(.004); dy=dx; } int ly=r.z<.3?10:9; Tx t=txg(ly,ly==10?uv*2.2:uv,ly==10?dx*2.2:dx,ly==10?dy*2.2:dy);
  vec4 n0=texture(noiseT,vP.xz*.11+vP.y*vec2(.17,.09)); vec3 al=t.a*mix(vec3(.80,.77,.72),vec3(1.16,1.11,1.02),r.x)*(.86+.28*n0.g); al=mix(al,al*vec3(1.1,.97,.82),r.y*.7);
  float mudK=vS.y<.5||vS.y>2.5?smoothstep(.62,.25,t.h)*.55+.25*smoothstep(.4,.9,N.y):0.; al=mix(al,vec3(.33,.265,.195)*(.8+.4*n0.r),mudK*.8);
  if(vS.y>2.5)al*=mix(vec3(1),vec3(.25,.23,.22),.6*n0.r+.3);
  Surf s; s.P=vP; s.G=N; s.N=bump(N,qr(vQ,T),qr(vQ,B),t.n,1.); s.alb=al; s.tr=vec3(0); s.rough=.84; s.spec=.028; s.cav=.5+.5*smoothstep(.05,.7,t.h); s.wet=0.;
  float w=wx.x*(wx.x>.01?sheltered(vP,N):0.); if(vS.y>1.5&&vS.y<2.5)w=max(w,.9*smoothstep(.35,-.3,vL.y/vS.w+(n0.r-.5)*.6)); if(w>.01)wetten(s,w*(.75+.25*N.y),.45);
  vec3 D,I; shade(s,j,D,I); o0=D; o1=I; o2=0.; }`;
// --- furnishings, thatch, timber: uv + layer + tint per vertex, two-sided
export const PROP_VS = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=3) in float w; layout(location=4) in vec2 uv; layout(location=5) in vec4 c; ${MVP}${INST}
out vec3 vP,vN; out vec2 vU; out vec3 vC; flat out vec2 vS;
void main(){ vec4 a,q,s; fetchI(a,q,s); vec3 l=(uMesh.xyz+p*uMesh.w)*s.xyz; vP=a.xyz+qrot(q,l); vN=qrot(q,n); vU=uv*16.; vC=c.rgb*1.9921875; vS=vec2(c.a*255.,a.w); gl_Position=pv*vec4(vP,1.); }`;
export const PROP_FS = `${COMMON}${LIGHT}${SURFACE}${OUT}
in vec3 vP,vN; in vec2 vU; in vec3 vC; flat in vec2 vS;
void main(){ float j=ign(gl_FragCoord.xy); vec3 N=normalize(vN); if(!gl_FrontFacing)N=-N; int ly=int(vS.x+.5); vec2 dx=dFdx(vU),dy=dFdy(vU); vec3 dp=dFdx(vP),dq=dFdy(vP); vec3 r=h31(vS.y*523.+3.);
  Surf s; s.P=vP; s.G=N; s.N=N; s.tr=vec3(0); s.rough=.86; s.spec=.022; s.cav=1.; s.wet=0.; vec3 tint=mix(vec3(.85,.84,.82),vec3(1.12,1.09,1.04),r.x);
  if(ly<18){ Tx t=txg(ly,vU,dx,dy); float det=dx.x*dy.y-dx.y*dy.x; vec3 T=(dp*dy.y-dq*dx.y)*sign(det),B=(dq*dx.x-dp*dy.x)*sign(det); if(abs(det)>1e-12)s.N=bump(N,T,B,t.n,1.); s.alb=t.a*vC*tint; s.cav=.4+.6*smoothstep(.0,.6,t.h); if(ly==11){ float g=texture(noiseT,vP.xz*.35+vP.y*.2).g; s.alb*=.72+.6*g; s.alb=mix(s.alb,vec3(lum(s.alb))*vec3(.92,.9,.86),.35); s.tr=s.alb*.06; } }
  else { s.alb=vC*tint*.5; s.tr=s.alb*.25; }
  if(wx.x>.01){ float w=wx.x*sheltered(vP,N); if(w>.01)wetten(s,w*.9,.7); }
  vec3 D,I; shade(s,j,D,I); o0=D; o1=I; o2=0.; }`;
// --- grass, reeds, palm fronds: coloured blades with transmitted light
export const BLADE_VS = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=3) in float w; layout(location=4) in vec2 uv; layout(location=5) in vec4 c; ${MVP}${INST}${WIND}uniform vec4 uMap;
out vec3 vP,vN; out vec2 vU; out vec3 vC; flat out vec3 vS; out float vH;
void main(){ vec4 a,q,s; fetchI(a,q,s); vec3 l=(uMesh.xyz+p*uMesh.w)*s.xyz; vec3 o=qrot(q,l); vP=a.xyz+o; vP+=sway(vP,w*w,uMap.x*s.x); vN=qrot(q,n); vU=uv*16.; vC=c.rgb*1.9921875; vS=vec3(c.a*255.,a.w,dot(a.xyz,vec3(1))); vH=o.y; gl_Position=pv*vec4(vP,1.); }`;
export const BLADE_FS = `${COMMON}${LIGHT}${SURFACE}${OUT}
in vec3 vP,vN; in vec2 vU; in vec3 vC; flat in vec3 vS; in float vH; uniform vec4 uMap;
void main(){ float j=ign(gl_FragCoord.xy); vec3 N=normalize(vN); if(!gl_FrontFacing)N=-N; vec3 r=h31(vS.y*771.+5.); Surf s; s.P=vP; s.G=N; s.spec=.03; s.rough=.55; s.wet=0.; int ly=int(vS.x+.5);
  if(ly<18){ Tx t=txg(ly,vU,dFdx(vU),dFdy(vU)); s.alb=t.a*vC; s.N=N; s.tr=vec3(0); s.cav=.4+.6*t.h; s.rough=.9; s.spec=.01; }
  else { vec3 c=vC*mix(vec3(.82,.84,.78),vec3(1.16,1.1,.98),r.x); s.alb=c*.62; s.tr=c*vec3(.5,.52,.3); s.N=normalize(mix(N,vec3(0,1,0),uMap.y)); s.G=s.N; s.cav=mix(.35,1.,smoothstep(0.,uMap.z,vH)); }
  if(wx.x>.01)wetten(s,wx.x*.7,.3);
  vec3 D,I; shade(s,j,D,I); o0=D; o1=I; o2=0.; }`;
// --- ground cover conjured around the walker from the terrain maps (nothing stored, nothing streamed)
const COVER = `uniform mat4 pv; uniform sampler2D hmT,gm,roomMap; uniform vec4 uG,uMap;
float hT(vec2 c){ ivec2 z=textureSize(hmT,0)-1,i=ivec2(floor(c)); vec2 f=c-vec2(i); ivec2 o=ivec2(1,0); float a=texelFetch(hmT,clamp(i,ivec2(0),z),0).r,b=texelFetch(hmT,clamp(i+o.xy,ivec2(0),z),0).r,d=texelFetch(hmT,clamp(i+o.yx,ivec2(0),z),0).r,e=texelFetch(hmT,clamp(i+o.xx,ivec2(0),z),0).r; return f.x+f.y<1.?a+(b-a)*f.x+(d-a)*f.y:e+(d-e)*(1.-f.x)+(b-e)*(1.-f.y); }
bool spot(out vec2 P,out vec4 m,out vec2 r,out float y){ int N=int(uG.y); vec2 cell=uG.zw+vec2(gl_InstanceID%N,gl_InstanceID/N); P=(cell+h22(cell*1.31+7.))*uG.x; r=h22(cell*.917+131.); vec2 g=(P-${HX})*2.; m=textureLod(gm,(g+.5)/vec2(textureSize(gm,0)),0.); ivec2 rc=ivec2(floor((P-${HX})*4.)); if(any(lessThan(rc,ivec2(2)))||any(greaterThan(rc,textureSize(roomMap,0)-3)))return false; if(texelFetch(roomMap,rc,0).r>0.)return false; y=hT(g); return true; }\n`;
export const TUFT_VS = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=3) in float w; layout(location=5) in vec4 c; ${COMMON}${WIND.replace('uniform sampler2D noiseT;', 'uniform sampler2D noiseT;')}${COVER}
out vec3 vP,vN; out vec2 vU; out vec3 vC; flat out vec3 vS; out float vH;
void main(){ vec2 P,r; vec4 m; float y; gl_Position=vec4(2,2,2,1); vP=vN=vC=vec3(0); vU=vec2(0); vS=vec3(255.,0,0); vH=0.; if(!spot(P,m,r,y))return; float cl=textureLod(noiseT,P*.09,0.).g,veg=m.g*(1.15-.9*m.r)+.12*(1.-m.r),d=distance(P,cam.xz),R=uG.x*uG.y*.62; if(r.x>veg*veg*2.1*smoothstep(.28,.62,cl+veg*.35)+.012||d>R)return; if(m.b>.9)return;
  float s=(.55+.75*r.y)*(.6+.55*veg)*smoothstep(R,R*.62,d)*mix(1.,.55,m.r); float a=r.y*61.; mat2 M=mat2(cos(a),sin(a),-sin(a),cos(a)); vec3 o=p*vec3(1.1,1.,1.1)*s; o.xz=M*o.xz; vec3 W=vec3(P.x,y-.006,P.y); vP=W+o; vP+=sway(vP,w*w,.13*s); vN=vec3(M*n.xz,n.y).xzy; float g=sat(m.b*1.5+veg*.5-.16+(r.x-.3)*.3+(cl-.5)*.8); vC=c.rgb*mix(vec3(.86,.72,.44),vec3(.40,.50,.19),g)*(.8+.4*r.x); vS=vec3(255.,r.y,0); vH=o.y; gl_Position=pv*vec4(vP,1.); }`;
export const GRIT_VS = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; ${COMMON}${COVER}
out vec3 vL,vNL,vP,vN; flat out vec4 vS,vQ;
void main(){ vec2 P,r; vec4 m; float y; gl_Position=vec4(2,2,2,1); vL=vNL=vP=vN=vec3(0); vS=vQ=vec4(0); if(!spot(P,m,r,y))return; float d=distance(P,cam.xz),R=uG.x*uG.y*.62; float rk=m.a>.505?(m.a-.5)*2.:0.; if(r.x>.34+.5*rk+.25*m.b-.16*m.r||d>R)return; float s=(.006+.030*pow(r.y,5.)+.012*rk*r.y)*smoothstep(R,R*.6,d); vec2 h=h22(P*13.1); vec3 sz=s*vec3(1.,.45+.35*h.x,.62+.3*h.y); float a=h.y*50.,q=sin(a),k=cos(a); vec3 l=p*sz; vL=l*3.; vNL=n/sz*s; vP=vec3(P.x,y+sz.y*.22,P.y)+vec3(l.x*k+l.z*q,l.y,-l.x*q+l.z*k); vec3 e=normalize(vNL); vN=vec3(e.x*k+e.z*q,e.y,-e.x*q+e.z*k); vS=vec4(h.x,0,s,sz.y); vQ=vec4(0,sin(a*.5),0,cos(a*.5)); gl_Position=pv*vec4(vP,1.); }`;
// --- shrubs and trees from scans: alpha-tested leaves, bark
export const PLANT_VS = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=3) in float w; layout(location=4) in vec2 uv; layout(location=6) in float tone; ${MVP}${INST}${WIND}
out vec3 vP,vN; out vec2 vU; out float vT; flat out float vS;
void main(){ vec4 a,q,s; fetchI(a,q,s); vec3 l=(uMesh.xyz+p*uMesh.w)*s.xyz; vP=a.xyz+qrot(q,l); vP+=sway(vP,w,.16); vN=qrot(q,n); vU=uv; vT=tone; vS=a.w; gl_Position=pv*vec4(vP,1.); }`;
export const PLANT_FS = `${COMMON}${LIGHT}${SURFACE}${OUT}
#ifdef LEAF
uniform sampler2DArray leafT;
#endif
in vec3 vP,vN; in vec2 vU; in float vT; flat in float vS; uniform vec4 uMap;
void main(){ float j=ign(gl_FragCoord.xy); vec3 N=normalize(vN); if(!gl_FrontFacing)N=-N; vec3 r=h31(vS*431.+9.); Surf s; s.P=vP; s.G=N; s.N=N; s.tr=vec3(0); s.wet=0.;
#ifdef LEAF
  vec4 c=texture(leafT,vec3(vU,uMap.x)); vec2 q=vU*512.; float lod=max(0.,log2(max(length(dFdx(q)),length(dFdy(q))))); if(c.a*(1.+lod*.28)<.42+.12*(j-.5))discard; c.rgb*=mix(vec3(.86,.9,.8),vec3(1.14,1.08,1.),r.x); c.rgb=mix(c.rgb,vec3(lum(c.rgb))*vec3(1.08,1.,.78),uMap.y); s.alb=c.rgb*.9; s.tr=c.rgb*vec3(.55,.6,.3); s.rough=.6; s.spec=.03; s.cav=.25+.75*vT;
#else
  Tx t=txg(13,vU*uMap.y,dFdx(vU)*uMap.y,dFdy(vU)*uMap.y); s.alb=t.a*mix(.8,1.1,r.x); s.rough=.9; s.spec=.02; s.cav=.35+.65*vT*t.h;
#endif
  if(wx.x>.01)wetten(s,wx.x*.8,.4);
  vec3 D,I; shade(s,j,D,I); o0=D; o1=I; o2=0.; }`;
// --- ground near the town: height-mapped quadtree patches
export const TERRA_VS = `layout(location=0) in vec3 g; layout(location=7) in vec4 node; uniform mat4 pv; uniform sampler2D hmT; out vec3 vP; out vec2 vG;
float H(vec2 c){ ivec2 z=textureSize(hmT,0)-1; return texelFetch(hmT,clamp(ivec2(c),ivec2(0),z),0).r; }
void main(){ vec2 c=node.xy+g.xy*node.z; vec2 zz=vec2(textureSize(hmT,0)-1); c=min(c,zz); float h=H(c)-g.z*(.12+node.z*.25); vG=c; vP=vec3(${HX}.x+c.x*.5,h,${HX}.y+c.y*.5); gl_Position=pv*vec4(vP,1.); }`;
export const TERRA_FS = `${COMMON}${LIGHT}${SURFACE}${OUT}
uniform sampler2D gm,gnrm; in vec3 vP; in vec2 vG;
Tx nt(int l,vec2 uv,vec2 dx,vec2 dy,float v,float j){ float k=v*7.+j*.6,i=floor(k); vec2 o=h22(vec2(i,float(l)*3.7)); float c=cos(i*2.1),s=sin(i*2.1); mat2 R=mat2(c,s,-s,c); Tx t=txg(l,R*uv+o*9.,R*dx,R*dy); t.n=t.n*R; return t; }
void main(){ vec2 zz=vec2(textureSize(gm,0)); vec2 g=(vG+.5)/zz; 
  ivec2 rc=ivec2(floor((vP.xz-${HX})*4.)); if(texelFetch(roomMap,rc,0).r>.001)discard;
  float j=ign(gl_FragCoord.xy); vec4 m=texture(gm,g),q=texture(gnrm,g); vec2 uv=vP.xz,dx=dFdx(uv),dy=dFdy(uv); vec3 N=normalize(vec3(q.x*2.-1.,.5,q.y*2.-1.)*vec3(1.,1.,1.)); 
  vec4 n0=textureGrad(noiseT,uv/23.,dx/23.,dy/23.),n1=textureGrad(noiseT,uv/5.3,dx/5.3,dy/5.3),n2=textureGrad(noiseT,uv.yx/1.7,dx.yx/1.7,dy.yx/1.7);
  float path=m.r,veg=m.g,wetG=m.b,ash=sat((.498-m.a)*2.02),rock=sat((m.a-.505)*2.02); if(m.a>.5)ash=0.; else rock=0.; float var=n0.g*.6+n1.r*.4;
  Tx a=nt(path>.5+.35*(n1.g-.5)?4:(rock>.25?6:5),uv,dx,dy,var,j); 
  float kv=sat(veg*1.5+(n1.r-.5)*.9-.25)*(1.-path*.9); if(kv>.02){ Tx b=nt(8,uv,dx,dy,var,j); b.a*=mix(vec3(1.02,.98,.86),vec3(.66,.86,.52),sat(wetG*1.4+veg*.25-.1)); a=mixT(a,b,hb(a.h,b.h,kv,.25)); }
  float kr=rock>.02?sat(rock*1.5+(n1.g-.5)):sat((n1.g*n0.r-.34)*3.)*(1.-path*.5); if(kr>.02){ Tx b=nt(rock>.35?10:(wetG>.3?15:6),uv,dx,dy,var,j); if(rock<.35)b.a*=vec3(1.16,1.,.82); a=mixT(a,b,hb(a.h,b.h,kr,.2)); }
  float km=sat(wetG*1.9-.75+(n1.r-.5)*.5); if(km>.02){ Tx b=nt(7,uv,dx,dy,var,j); a=mixT(a,b,hb(a.h,b.h,km,.2)); }
  if(ash>.02){ Tx b=txg(16,uv,dx,dy); float k=sat(ash*1.6+(n2.r-.5)*.7); a=mixT(a,b,hb(a.h,b.h,k,.3)); }
  vec3 al=a.a*(.68+.56*n0.r)*(.82+.34*n1.g); al=mix(al,vec3(lum(al))*vec3(1.05,1.,.93),.22*smoothstep(.35,.7,n1.r)); al=mix(al,al*vec3(1.08,1.,.88),n0.b*.35); al*=1.-.25*path*smoothstep(.5,.9,n0.g)*.5;
  float pudO=0.; Surf s; s.P=vP; s.G=N; s.N=bump(N,vec3(1,0,0),vec3(0,0,1),a.n,1.15); s.alb=al; s.tr=vec3(0); s.rough=.95; s.spec=.01; s.cav=.45+.55*smoothstep(.02,.65,a.h); s.wet=0.;
  float sat0=sat(wetG*1.6-.55+(n1.g-.5)*.4); 
  if(wx.x>.005||sat0>.02){ float ex=wx.x>.005?sheltered(vP+vec3(0,.12,0),N):0.; float w=max(wx.x*ex,sat0); 
    float slope=1.-q.w; float mh=n1.r*.55+n2.r*.22+a.h*.16-(q.z-.5)*1.6+slope*2.6+.12*n0.g; float lev=wx.y*(.35+.45*path); float pud=smoothstep(.03,-.03,mh-lev-.02)*ex; 
    wetten(s,max(w,pud),.95-.3*rock); 
    if(w>.3&&wx.z>.05&&slope>.01){ vec2 fd=normalize(N.xz+1e-4); float fl=textureGrad(noiseT,vec2(dot(uv,vec2(-fd.y,fd.x))*.9,dot(uv,fd)*.12-wx.w*.1)*.8,dx*.5,dy*.5).g; float rv=smoothstep(.6,.72,fl)*smoothstep(.01,.06,slope)*wx.z*(.4+.6*path); s.rough=mix(s.rough,.12,rv); s.N=normalize(mix(s.N,N+vec3((n2.g-.5)*.25,0,(fl-.66)*1.2),rv*.8)); s.wet=max(s.wet,rv*.8); }
    if(pud>.01){ vec2 rp=wx.z>.02?ripple(uv,wx.w,wx.z*.9+.06)*smoothstep(22.,6.,length(cam.xyz-vP)):vec2(0); vec3 wn=normalize(vec3(rp.x*.5,1.,rp.y*.5)+vec3((n2.g-.5)*.012,0,(n2.r-.5)*.012)); s.N=normalize(mix(s.N,wn,pud)); s.G=mix(s.G,vec3(0,1,0),pud); s.rough=mix(s.rough,.045,pud); s.spec=mix(s.spec,.02,pud); s.alb*=mix(1.,.62,pud); s.cav=mix(s.cav,1.,pud); s.wet*=1.-pud; pudO=pud; } }
  vec3 D,I; shade(s,j,D,I); o0=D; o1=I; o2=pudO; }`;
// --- real relief out to 60 km
export const FAR_VS = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; uniform mat4 pv; out vec3 vP,vN; void main(){ vP=p; vN=n; gl_Position=pv*vec4(p,1.); }`;
export const FAR_FS = `${COMMON}${LIGHT}${SURFACE}${OUT}
in vec3 vP,vN;
void main(){ if(vP.x>${f(RECT.x0 + 1)}&&vP.x<${f(RECT.x1 - 1)}&&vP.z>${f(RECT.z0 + 1)}&&vP.z<${f(RECT.z1 - 1)})discard; float j=ign(gl_FragCoord.xy); vec3 N=normalize(vN); vec2 uv=vP.xz,dx=dFdx(uv),dy=dFdy(uv); float D0=length(uv); 
  vec4 n0=textureGrad(noiseT,uv/2300.,dx/2300.,dy/2300.),n1=textureGrad(noiseT,uv/260.,dx/260.,dy/260.),n2=textureGrad(noiseT,uv/37.,dx/37.,dy/37.); float st=1.-N.y; float cliff=smoothstep(.05,.24,st+(n1.g-.5)*.12);
  float near=smoothstep(900.,200.,D0); Tx t; if(near>.01)t=txg(n2.r>.5?5:6,uv,dx,dy); else t=Tx(vec3(.37,.295,.215),vec2(0),.5); 
  vec3 dust=vec3(.335,.265,.19),marl=vec3(.40,.335,.25),rockc=vec3(.30,.245,.185); float plain=smoothstep(.02,.0,st)*smoothstep(-90.,-20.,-abs(vP.y+40.)); vec3 al=mix(dust,marl,smoothstep(.35,.75,n0.g+.3*(n1.r-.5))); al=mix(al,al*vec3(.82,.86,.68),plain*smoothstep(.45,.7,n1.r)*.7); al=mix(al,t.a*1.02,near*.85);
  if(cliff>.01){ float h=vP.y+6.*(n1.g-.5)+2.*(n2.g-.5); float band=textureLod(noiseT,vec2(h*.021,.3+n0.r*.1),1.).g; float fine=textureLod(noiseT,vec2(h*.13,.7),clamp(log2(D0/700.),0.,6.)).g; vec2 su=vec2(dot(uv,normalize(vec2(-N.z,N.x)+1e-4)),vP.y); float crack=textureGrad(noiseT,su/90.,vec2(length(dx)/90.),vec2(length(dy)/90.)).g; vec3 c=rockc*(.62+.55*band+.2*fine)*(.62+.7*crack); al=mix(al,c,cliff); N=normalize(N+vec3((crack-.5)*.7,(band-.5)*.9+(fine-.5)*.4,(n2.g-.5)*.7)*cliff*.8); }
  { vec4 n3=textureGrad(noiseT,uv.yx/71.,dx.yx/71.,dy.yx/71.); float hill=smoothstep(.012,.10,st); vec2 ds=normalize(N.xz+1e-4); float gul=textureGrad(noiseT,vec2(dot(uv,vec2(-ds.y,ds.x))/170.,dot(uv,ds)/1400.),dx/170.,dy/170.).g; float rk=smoothstep(.42,.72,n3.g*.6+n2.r*.4+.25*(gul-.5)); al=mix(al,rockc*(.72+.6*n3.g),hill*rk*.8); al*=mix(1.,.62+.72*gul,hill); N=normalize(N+vec3(n3.r-.5+(gul-.5)*.8,0,n3.g-.5)*hill*.95*smoothstep(9000.,1500.,D0)); }
  float scr=smoothstep(.62,.8,n2.g+.25*(n1.r-.5))*(1.-cliff)*smoothstep(5000.,300.,D0); al*=mix(vec3(1),vec3(.50,.52,.40),scr*.75); al*=.86+.28*n1.r; N=normalize(N+vec3(n2.r-.5,0,n2.g-.5)*.35*(1.-cliff)*smoothstep(3000.,300.,D0)); if(vP.y<-171.)al=vec3(.03,.05,.055);
  Surf s; s.P=vP; s.G=normalize(vN); s.N=near>.01?bump(N,vec3(1,0,0),vec3(0,0,1),t.n,near):N; s.alb=al; s.tr=vec3(0); s.rough=.95; s.spec=0.; s.cav=.8+.2*t.h*near; s.wet=0.; if(wx.x>.01)wetten(s,wx.x*.8,.8); s.wet*=near;
  vec3 D,I; shade(s,j,D,I); o0=D; o1=I; o2=0.; }`;
// --- depth only (sun cascades, lamps, rain shelter map)
export const DEPTH_VS = k => `layout(location=0) in vec3 p; layout(location=4) in vec2 uv; layout(location=3) in float w; ${MVP}${INST} out vec2 vU;
void main(){ vec4 a,q,s; fetchI(a,q,s); vec3 l=(uMesh.xyz+p*uMesh.w)*s.xyz; vU=uv; gl_Position=pv*vec4(a.xyz+qrot(q,l),1.); }`;
export const DEPTH_FS = `
#ifdef LEAF
uniform sampler2DArray leafT; uniform vec4 uMap; in vec2 vU; void main(){ if(texture(leafT,vec3(vU,uMap.x)).a<.35)discard; }
#else
void main(){}
#endif
`;
export const TERRA_DVS = TERRA_VS.replace('out vec3 vP; out vec2 vG;', 'vec3 vP; vec2 vG;'), FAR_DVS = `layout(location=0) in vec3 p; uniform mat4 pv; void main(){ gl_Position=pv*vec4(p,1.); }`;
// --- sky behind everything
export const SKY_VS = `out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,1.,1.); }`;
export const SKY_FS = (ROWSKY) => `${COMMON}uniform sampler2D skyLUT,cloudMap,cloudOld,milky,noiseT; ${ROWSKY}${OUT}
in vec2 uv; uniform mat3 eq,icrs; uniform vec4 uSun,uSunC,uMoon,uMoonC,uMoonL; 
void main(){ vec3 d=normalize(wpos(uv,1.)-cam.xyz); vec4 c=clouds(d,0.); vec3 s=skyLum(d)+sky[4].w*(1.+.35*smoothstep(.35,.03,abs(d.y)))*vec3(.9,1.,.92);
  if(lutS.w>0.&&c.a>.01){ vec3 e=d*eq,i=e*icrs; vec2 m=vec2(.5-atan(i.y,i.x)/TAU,.5-asin(clamp(i.z,-1.,1.))/PI); vec2 mx=vec2(dFdx(m.x),dFdx(m.y)),my=vec2(dFdy(m.x),dFdy(m.y)); mx.x-=round(mx.x); my.x-=round(my.x); vec3 w=textureGrad(milky,m,mx,my).rgb; w*=w; s+=w*lutS.w*smoothstep(-.02,.25,d.y); }
  float cs=dot(d,uSun.xyz); float an=acos(min(cs,1.)); if(an<.0052&&d.y>-.02){ float mu=sqrt(max(0.,1.-an*an/2.2e-5)); s+=uSunC.rgb*(.4+.6*mu)*smoothstep(.0050,.0042,an); }
  float cm=dot(d,uMoon.xyz); if(cm>.99995&&uMoonC.x>0.){ vec3 u=normalize(cross(vec3(0,1,0),uMoon.xyz)),v=cross(uMoon.xyz,u); vec2 q=vec2(dot(d,u),dot(d,v))/.0046; float r2=dot(q,q); if(r2<1.){ vec3 n=u*q.x+v*q.y-uMoon.xyz*sqrt(1.-r2); float t=sat(dot(n,uMoonL.xyz)*6.); float mar=texture(noiseT,q*.16+.37).r; s+=uMoonC.rgb*(t*(.62+.6*smoothstep(.62,.38,mar))+.0012)*smoothstep(1.,.92,r2); } }
  o0=s*c.a+c.rgb; o1=vec3(0); o2=0.; }`;
