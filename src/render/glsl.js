// Shared GLSL. One uber surface shader covers products, fixtures and architecture.
export const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DArray;
#define PI 3.14159265
const vec3 VMIN=vec3(-48.,0.,-36.); const vec3 VEXT=vec3(96.,10.4,72.);
vec3 volUV(vec3 p){ vec3 q=(p-VMIN)/VEXT; return q.xzy; }
float hash12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec3 blackbody(float t){ // t in 0..1.4 -> dark red .. orange .. yellow white, linear HDR
  return vec3(1.,.31,.055)*vec3(t*1.2)*smoothstep(0.,.35,t) + vec3(.55,.52,.16)*pow(max(t-.46,0.),1.5)*2.3 + vec3(.25,.45,.9)*pow(max(t-.95,0.),2.)*2.; }
`;
export const LIGHTING = /* glsl */ `
uniform sampler3D uGI,uVisA,uVisB,uSmoke,uNoise; uniform sampler2D uShadow; uniform vec4 uShBox; uniform vec4 uFL[8]; uniform vec3 uFC[8]; uniform int uNFL; uniform float uLamp,uTime,uEmerg; uniform vec3 uCam; uniform float uWetAll;
uniform vec4 uSpot; // flashlight: view direction, on
uniform vec4 uTorch; uniform vec3 uTorchC; // hand-held flame light: xyz,radius
const vec3 WHITE=vec3(1.0,.965,.90);
float overhead(vec3 P,vec3 N){ // soft shadow from the luminous ceiling: top-down height map, wide jittered kernel
  vec2 uv=(P.xz-uShBox.xy)/uShBox.zw; if(any(lessThan(uv,vec2(.01)))||any(greaterThan(uv,vec2(.99)))) return 1.;
  float a=ign(gl_FragCoord.xy)*6.283; float ca=cos(a),sa=sin(a); float o=0.; float y=P.y+.012+(1.-abs(N.y))*.03; vec2 off=N.xz*.05;
  for(int i=0;i<8;i++){ float r=sqrt((float(i)+.5)/8.)*.42; float t=float(i)*2.3999; vec2 d=vec2(cos(t),sin(t))*r; d=vec2(d.x*ca-d.y*sa,d.x*sa+d.y*ca)+off; float h=(1.-texture(uShadow,uv+d/uShBox.zw).r)*10.4; float dh=h-y; o+=smoothstep(.0,.06,dh)*smoothstep(r*5.+2.2,r*1.0,dh)*step(r*.55,dh+.25); }
  return 1.-o/8.*.66; }
float ggx(float nh,float a){ float d=nh*nh*(a*a-1.)+1.; return a*a/(PI*d*d); }
vec3 lampSpec(vec3 P,vec3 R,float rough){ // analytic reflection of the 6 m high-bay grid
  if(R.y<.03) return vec3(0.); float t=(8.25-P.y)/R.y; if(t<0.||t>70.) return vec3(0.); vec2 q=P.xz+R.xz*t; vec2 e=smoothstep(vec2(48.,36.),vec2(47.,35.),abs(q)); vec2 c=(fract((q-vec2(0.,0.))/6.)-.5)*6.; vec2 e2=normalize(R.xz+1e-4); vec2 k=vec2(dot(c,e2),dot(c,vec2(-e2.y,e2.x))); float s=.27+rough*rough*t*.62, sl=s/clamp(R.y*1.25,.22,1.); float g=exp(-k.x*k.x/(sl*sl)-k.y*k.y/(s*s))*min(1.,.075/(s*sl))+.0045; return WHITE*g*20.*e.x*e.y*smoothstep(70.,25.,t); }
struct Surf{ vec3 P,N,V,alb; float rough,metal,ao,wrap; };
vec3 lit(Surf s){
  vec4 gi=texture(uGI,volUV(s.P+s.N*.46)); float E=max(gi.x+dot(s.N,gi.yzw),gi.x*.12); float sh=1.;
  #ifndef CHEAP
  sh=overhead(s.P,s.N); E*=mix(sh,1.,clamp(-s.N.y,0.,1.)*.8+.1*(1.-abs(s.N.y)));
  #endif
  vec3 F0=mix(vec3(.04),s.alb,s.metal), dif=s.alb*(1.-s.metal); float nv=max(dot(s.N,s.V),.02); vec3 F=F0+(max(vec3(1.-s.rough),F0)-F0)*pow(clamp(1.-nv,0.,1.),5.);
  vec3 col=dif*E*WHITE*s.ao; vec3 R=reflect(-s.V,s.N); float occ=clamp(gi.x*2.2,0.,1.)*s.ao;
  #ifndef CHEAP
  float occR=clamp(texture(uGI,volUV(s.P+R*1.1)).x*2.4,0.,1.); col+=F*(lampSpec(s.P,R,s.rough)*uLamp*occR*mix(.25,1.,sh)+vec3(.55)*gi.x*(.4+.6*max(R.y,0.)));
  #else
  col+=F*gi.x*.6;
  #endif
  vec3 vp=volUV(s.P+s.N*.42); vec4 va=texture(uVisA,vp), vb=texture(uVisB,vp);
  for(int i=0;i<8;i++){ if(i>=uNFL) break; vec3 L=uFL[i].xyz-s.P; float d2=dot(L,L), r=uFL[i].w; float v=i<4?va[i]:vb[i-4]; float at=1./(d2+r*r*.55+.25); L*=inversesqrt(d2+1e-4); float nl=dot(s.N,L); float w=.30+.25*clamp(r*r/(d2+.1),0.,1.); float dl=max((nl+w)/(1.+w),0.); vec3 c=uFC[i]*at; col+=dif*c*(dl*v+.035);
    #ifndef CHEAP
    vec3 H=normalize(L+s.V); float a=clamp(s.rough*s.rough+r*.35*inversesqrt(d2+1.),.02,1.); col+=F*c*ggx(max(dot(s.N,H),0.),a)*max(nl,0.)*v*.30;
    #endif
  }
  { vec3 L=uTorch.xyz-s.P; float d2=dot(L,L); L*=inversesqrt(d2+1e-4); col+=dif*uTorchC/(d2+.06)*max(dot(s.N,L)*.8+.2,0.); }
  if(uSpot.w>.0){ vec3 L=uCam-s.P; float d2=dot(L,L); L*=inversesqrt(d2+1e-4); float c=dot(-L,uSpot.xyz); float b=smoothstep(.80,.985,c)+.35*smoothstep(.955,.99,c); col+=(dif*max(dot(s.N,L),0.)+F*.10)*vec3(1.,.97,.9)*b*uSpot.w*7./(d2+5.)*exp(-texture(uSmoke,volUV(s.P)).r*2.); }
  col+=dif*uEmerg*vec3(.017,.009,.0075)*(.4+.6*max(s.N.y,0.));
  return col; }
vec4 airAt(vec3 p){ return texture(uSmoke,volUV(p)); }
`;
export const ITEM_VERT = /* glsl */ `
in vec3 position,normal,bev,col; in vec2 uv; in vec4 mr,iA,iQ,iD,iS;
uniform mat4 viewMatrix,projectionMatrix; uniform float uMirror,uTime,uBev;
out vec3 vP,vN,vL,vCol; out vec4 vMR,vS; out vec3 vUV; flat out float vSeed;
vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
void main(){
  vec3 h=iD.xyz; vec3 p=position*h+bev*uBev; float d=iS.w; vec3 n=normalize(normal/max(h,vec3(1e-4)));
  if(d>.001){ vec3 s=sign(position)*step(.5,abs(position)); float k=h31(s*7.+iD.w*91.); float k2=h31(s.zxy*5.+iD.w*47.); float m=min(h.x,min(h.y,h.z)); // heat warps corners, tops sag in
    p+=(vec3(k,k2,fract(k*7.3))-.5)*d*m*.75; p.xz*=1.-d*.16*step(0.,position.y); p.y-=d*h.y*.22*step(0.,position.y)*(1.-dot(position.xz,position.xz)*.25); }
  vec3 w=qr(iQ,p)+iA.xyz; vN=qr(iQ,n); vP=w; vL=p; vCol=col*col; vMR=mr; vS=iS; vSeed=iD.w;
  float L=iA.w; float cell=floor(L/256.); L-=cell*256.; vec2 q=uv; if(mr.w>.5){ if(cell>.5){ float c=cell-1.; vec2 g=vec2(4.); if(uvCell(L)){ g=vec2(2.,4.); q=(q+vec2(mod(c,2.),floor(c/2.)))/g; } else q=(q+vec2(mod(c,4.),floor(c/4.)))/g; } else { float c=floor(iD.w*4.); q=(q+vec2(mod(c,2.),floor(c/2.)))*.5; } }
  #ifdef BANNER
  if(iD.w>.5) q.y+=.5;
  #endif
  vUV=vec3(q,L); w.y*=uMirror; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); if(h.x<=0.) gl_Position=vec4(2.,2.,2.,1.); }
`;
export const ITEM_FRAG = /* glsl */ `
in vec3 vP,vN,vL,vCol; in vec4 vMR,vS; in vec3 vUV; flat in float vSeed; layout(location=0) out vec4 oC;
uniform sampler2DArray uTex; uniform float uScreens;
void main(){
  vec4 t=texture(uTex,vUV); vec3 alb=t.rgb*(t.rgb*(t.rgb*.305306+.682171)+.012523)*vCol; vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 V=normalize(uCam-vP); float dist=length(uCam-vP);
  float rough=vMR.x, metal=vMR.y, em=vMR.z; float ch=vS.x, glow=vS.y, wet=vS.z; vec3 emis=vec3(0.);
  #ifndef CHEAP
  // subtle tonal variance per unit + print/board micro relief
  alb*=.93+.14*fract(vSeed*7.31); vec3 nz=texture(uNoise,vL*2.3+vSeed*3.).xyz; float fade=smoothstep(9.,1.5,dist); if(metal<.5&&em<.01){ N=normalize(N+(nz-.5)*(rough<.35?.34:.10)*fade); rough=clamp(rough+(nz.x-.5)*.18*fade,.06,1.); }
  #endif
  float ao=1.;
  if(em>.0){ float lamp=step(.5,em); if(em>.8) emis=WHITE*13.*uLamp; else if(em>.5) emis=WHITE*1.5*uLamp*alb; else emis=alb*(em>.47?16.:em*em*22.)*uScreens*(ch>.2?0.:1.); }
  vec4 air=airAt(vP+N*.35); float soot=air.b;
  // charring: noise-thresholded front that browns, blackens, then ashes, with ember seams at the edge
  if(ch>.004){ vec3 q=vL*5.+vSeed*17.; float nr=smoothstep(10.,3.,dist); float sm=texture(uNoise,q*.30).a; float n=sm*.72+texture(uNoise,q*.33).r*.16+mix(.5,texture(uNoise,q*1.31).g,nr)*.12; float f=ch*1.45-n; float brown=smoothstep(-.30,-.02,f), black=smoothstep(-.06,.10,f), ash=smoothstep(.62,.98,f);
    alb=mix(alb,alb*vec3(.34,.17,.075)+vec3(.012,.005,.001),brown*.92); float grain=texture(uNoise,q*2.9).b; alb=mix(alb,vec3(.012,.0105,.010)*(.6+grain),black); alb=mix(alb,vec3(.20,.195,.19)*(.45+.75*grain),ash*(1.-glow*.7)*.85); rough=mix(rough,.96,black); metal*=1.-black;
    float seam=smoothstep(.035,.0,abs(f-.03)); float cn=texture(uNoise,q*.62+vec3(0,uTime*.006,0)).a; float patchy=smoothstep(.42,.66,texture(uNoise,q*.13+3.).r); float crack=smoothstep(.030,.0,abs(cn-.5))*black*patchy; float pulse=.55+.45*sin(uTime*2.3+n*24.+vSeed*40.); emis+=blackbody(.18+.34*glow)*((seam*1.3+crack*pulse)*nr+black*patchy*mix(.06,.05,nr))*glow*glow*3.2; }
  else if(glow>.01&&metal>.05){ emis+=blackbody(glow*.85)*glow*glow*2.6; }
  if(metal>.05&&glow>.02) emis+=blackbody(glow*.8)*glow*glow*1.8;
  float dep=soot*(.72+.28*N.y)*(.65+.7*texture(uNoise,vP*.21).r); alb*=mix(1.,.09,clamp(dep,0.,1.)); rough=mix(rough,.92,dep*.8); metal*=1.-dep*.8; emis*=1.-clamp(dep,0.,1.)*step(.8,em)*.8;
  float w=max(wet,uWetAll*step(.2,N.y)); alb*=1.-.36*w; rough=mix(rough,.13,w*.8);
  if(wet>.55&&ch<.02){ alb=mix(alb,vec3(.86,.87,.85),smoothstep(.55,.95,wet)*smoothstep(.35,.6,texture(uNoise,vL*1.7+vSeed).g+N.y*.25)); }
  Surf s=Surf(vP,N,V,alb,rough,metal,ao,0.); vec3 c=lit(s)+emis; oC=vec4(min(c,vec3(60.)),1.); }
`;
export const FLOOR_FRAG = /* glsl */ `
in vec3 vP; layout(location=0) out vec4 oC; uniform sampler2D uRefl,uConc,uScorch; uniform vec2 uRes; uniform float uHasRefl;
void main(){
  vec3 V=normalize(uCam-vP); float dist=length(uCam-vP); vec4 a=texture(uConc,vP.xz*.115), b=texture(uConc,vP.zx*.031+.37); vec3 base=mix(vec3(.125,.131,.135),vec3(.225,.23,.232),a.r*.5+b.r*.5); base*=.86+.28*texture(uNoise,vec3(vP.xz*.018,.3)).r;
  base=mix(base,base*vec3(1.12,1.03,.9),smoothstep(.55,.8,b.g)*.5); // sealer staining
  vec2 j=abs(fract(vP.xz/vec2(6.,6.)+.0)-.5)*6.; float jl=min(3.-j.x,3.-j.y); float jw=fwidth(vP.x)+fwidth(vP.z); float joint=1.-smoothstep(.004,.010+jw*.6,jl); base*=1.-.45*joint*clamp(.012/(jw+.003),0.,1.);
  float scuff=smoothstep(.62,.74,a.g)*.10; base*=1.-scuff; float rough=.17+.11*b.b+.06*a.b+.12*scuff+joint*.4; vec4 sc=texture(uScorch,(vP.xz-VMIN.xz)/VEXT.xz); vec4 air=airAt(vP+vec3(0,.3,0));
  float n1=texture(uNoise,vP*.9).r*.6+texture(uNoise,vP*3.1).g*.4; float burn=smoothstep(.10,.95,sc.r*1.45-n1*.75+.12); float soot=clamp(air.b*.9+sc.r*.45,0.,1.); base*=mix(1.,.16,soot); base=mix(base,vec3(.012),burn*.93); base=mix(base,vec3(.32),smoothstep(.75,1.,sc.g*1.3-n1*.4)*.6); // ash / powder
  rough=mix(rough,.95,max(burn,soot*.8)); float wet=max(uWetAll,sc.b); float pud=wet*smoothstep(.35,.62,texture(uConc,vP.xz*.043+.11).r+wet*.32); base*=1.-.38*wet; rough=mix(rough,.035,pud);
  vec3 N=normalize(vec3((a.g-.5)*.02,1.,(a.b-.5)*.02)); if(pud>.01){ N=normalize(N+vec3(sin(vP.x*31.+uTime*7.)+sin(vP.z*23.-uTime*6.),0.,cos(vP.z*29.+uTime*6.5))*.006*uWetAll*pud); }
  vec4 gi=texture(uGI,volUV(vec3(vP.x,.38,vP.z))); float E=max(gi.x+gi.z,0.); float sh=overhead(vP,vec3(0,1,0)); vec3 col=base*E*sh*WHITE;
  float nv=max(dot(N,V),.02); float F=.055+.90*pow(clamp(1.-nv,0.,1.),4.2)*(1.-rough*.55); F*=1.-burn*.9; F=mix(F,.05+.9*pow(clamp(1.-nv,0.,1.),5.),pud); vec3 R=reflect(-V,N); vec3 rf;
  if(uHasRefl>.5){ vec2 uv=gl_FragCoord.xy/uRes; float lod=clamp(log2(1.+rough*26.),0.,4.6); float js=(ign(gl_FragCoord.xy)-.5); vec2 px=vec2(1.)/vec2(textureSize(uRefl,0)); vec2 du=N.xz*vec2(.55,.55); vec4 q=vec4(0.); float sp=exp2(lod)*1.1; for(int i=0;i<4;i++){ float o=(float(i)-1.5+js*.6)*sp; vec4 k=textureLod(uRefl,uv+du+vec2(o*.22*((i&1)==0?1.:-1.),o*1.15)*px,lod); q+=vec4(min(k.rgb,vec3(6.)),k.a); } q*=.25; rf=q.rgb+(1.-clamp(q.a,0.,1.))*(lampSpec(vP,R,rough)*2.4+vec3(.34,.335,.32))*uLamp*(1.-air.b*.7); }
  else rf=lampSpec(vP,R,rough)*uLamp+vec3(.4)*gi.x;
  float gloss=1.-smoothstep(.45,.95,rough); col+=rf*F*mix(.35,1.7,gloss)*mix(.75,1.,sh);
  vec3 vp=volUV(vP+vec3(0,.4,0)); vec4 va=texture(uVisA,vp), vb=texture(uVisB,vp);
  for(int i=0;i<8;i++){ if(i>=uNFL) break; vec3 L=uFL[i].xyz-vP; float d2=dot(L,L), r=uFL[i].w; float v=i<4?va[i]:vb[i-4]; float at=1./(d2+r*r*.55+.25); L*=inversesqrt(d2+1e-4); vec3 c=uFC[i]*at; col+=base*c*(max(L.y*.8+.2,0.)*v+.03); vec3 H=normalize(L+V); float al=clamp(rough*rough+r*.30*inversesqrt(d2+1.),.03,1.); col+=c*F*ggx(max(dot(N,H),0.),al)*v*.35; }
  { vec3 L=uTorch.xyz-vP; float d2=dot(L,L); col+=base*uTorchC/(d2+.06)*max(L.y*inversesqrt(d2+1e-4),0.); }
  if(uSpot.w>.0){ vec3 L=uCam-vP; float d2=dot(L,L); L*=inversesqrt(d2+1e-4); float c=dot(-L,uSpot.xyz); col+=base*(max(L.y,0.)+.05)*vec3(1.,.97,.9)*(smoothstep(.80,.985,c)+.35*smoothstep(.955,.99,c))*uSpot.w*7./(d2+5.); }
  float gl=smoothstep(.55,1.,sc.a)*burn; col+=blackbody(.30*sc.a)*gl*smoothstep(.06,.0,abs(texture(uNoise,vP*1.1+vec3(0,uTime*.02,0)).b-.5))*smoothstep(12.,4.,dist)*1.2; col+=base*uEmerg*vec3(.017,.009,.0075); oC=vec4(min(col,vec3(60.)),1.); }
`;
// --- volume passes: one horizontal slice of a 3D target at a time ----------------------------------------------------
export const VOL_VERT = /* glsl */ `precision highp float; in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
export const GI_FRAG = /* glsl */ `
in vec2 vUv; layout(location=0) out vec4 oC; uniform sampler3D uOcc,uPrev,uSmoke; uniform float uSlice,uLamp; const vec3 CELL=vec3(.75,.65,.75);
void main(){ vec3 P=vec3(-48.+vUv.x*96.,(uSlice+.5)*.65,-36.+vUv.y*72.); vec4 acc=vec4(0.); const int N=44; vec2 self=texture(uOcc,volUV(P)).rg;
  for(int i=0;i<N;i++){ float y=1.-2.*(float(i)+.5)/float(N); float r=sqrt(1.-y*y), a=float(i)*2.39996; vec3 w=vec3(cos(a)*r,y,sin(a)*r); float T=1.,L=0.,st=.62,t=.52;
    for(int k=0;k<17;k++){ vec3 q=P+w*t; if(q.y>8.6){ L+=T*uLamp*1.55*pow(max(w.y,.0),.55)*step(abs(q.x),48.)*step(abs(q.z),36.); T=0.; break; } if(q.y<0.){ vec4 g=texture(uPrev,volUV(vec3(q.x,.33,q.z))); L+=T*.30*max(g.x+g.z,0.); T=0.; break; } if(abs(q.x)>48.||abs(q.z)>36.){ L+=T*.55*texture(uPrev,volUV(clamp(q,vec3(-47.5,.3,-35.5),vec3(47.5,10.,35.5)))).x; T=0.; break; }
      vec3 u=volUV(q); vec2 o=texture(uOcc,u).rg; vec4 sm=texture(uSmoke,u); float ab=clamp(o.r*1.25*st/.62*smoothstep(.0,.9,t),0.,1.); float sa=1.-exp(-(sm.r*5.5+sm.a*1.6)*st); L+=T*(o.g*1.5*st+ab*.46*texture(uPrev,volUV(q-w*.55)).x*1.25+sm.a*sa*.4*texture(uPrev,u).x); T*=(1.-ab)*(1.-sa); if(T<.02) break; t+=st; st*=1.10; }
    acc+=vec4(L,L*w*2.); }
  oC=acc/float(N); if(P.y>8.2){ oC.x+=.34*uLamp*exp(-(texture(uSmoke,volUV(P)).r)*4.); oC.z-=.20*uLamp; } }`;
export const VIS_FRAG = /* glsl */ `
in vec2 vUv; layout(location=0) out vec4 oC; uniform sampler3D uOcc,uSmoke; uniform float uSlice; uniform vec4 uFL[8]; uniform int uBase,uNFL;
void main(){ vec3 P=vec3(-48.+vUv.x*96.,(uSlice+.5)*.65,-36.+vUv.y*72.); vec4 o=vec4(0.); for(int i=0;i<4;i++){ int k=i+uBase; if(k>=uNFL) break; vec3 L=uFL[k].xyz-P; float d=length(L); if(d>46.) continue; vec3 w=L/d; float T=1.; float end=max(d-uFL[k].w*.8-.7,0.); float st=max(end/15.,.42); for(float t=st*.9;t<end;t+=st){ vec3 u=volUV(P+w*t); T*=1.-clamp(texture(uOcc,u).r*st*1.15,0.,1.); vec4 sm=texture(uSmoke,u); T*=exp(-(sm.r*1.5+sm.a*.4)*st); if(T<.02) break; } o[i]=T; } oC=o; }`;
export const SCAT_FRAG = /* glsl */ `
in vec2 vUv; layout(location=0) out vec4 oC; uniform sampler3D uGI,uVisA,uVisB,uSmoke; uniform float uSlice; uniform vec4 uFL[8]; uniform vec3 uFC[8]; uniform int uNFL;
void main(){ vec3 P=vec3(-48.+vUv.x*96.,(uSlice+.5)*.65,-36.+vUv.y*72.); vec3 u=vec3(vUv,(uSlice+.5)/16.); vec3 c=vec3(1.,.965,.9)*texture(uGI,u).x*.95; vec4 a=texture(uVisA,u),b=texture(uVisB,u); for(int i=0;i<8;i++){ if(i>=uNFL) break; vec3 L=uFL[i].xyz-P; float v=i<4?a[i]:b[i-4]; c+=uFC[i]*(v+.05)/(dot(L,L)+uFL[i].w*uFL[i].w+.6)*.55; } float h=texture(uSmoke,u).g; c+=vec3(1.,.30,.06)*h*h*.5; oC=vec4(c,1.); }`;
// --- full screen passes ------------------------------------------------------------------------------------------------
export const AO_FRAG = /* glsl */ `
in vec2 vUv; layout(location=0) out vec4 oC; uniform sampler2D uDepth; uniform vec4 uProj; uniform vec2 uPx; // proj: 1/P00,1/P11,near,far
float lz(vec2 u){ float d=textureLod(uDepth,u,0.).r; return uProj.z*uProj.w/(uProj.w-d*(uProj.w-uProj.z)); } vec3 vp(vec2 u){ float z=lz(u); return vec3((u*2.-1.)*uProj.xy*z,-z); }
void main(){ vec3 P=vp(vUv); float z=-P.z; if(z>60.){ oC=vec4(1.,z,0,1); return; } vec3 dx=vp(vUv+vec2(uPx.x,0.))-P, dx2=P-vp(vUv-vec2(uPx.x,0.)); vec3 dy=vp(vUv+vec2(0.,uPx.y))-P, dy2=P-vp(vUv-vec2(0.,uPx.y)); dx=abs(dx.z)<abs(dx2.z)?dx:dx2; dy=abs(dy.z)<abs(dy2.z)?dy:dy2; vec3 N=normalize(cross(dx,dy)+vec3(0.,0.,1e-6));
  float a=ign(gl_FragCoord.xy)*6.283, o=0.; float R=.42; float rs=clamp(R/(z*uProj.y*2.),3.*uPx.y,.16); for(int i=0;i<10;i++){ float t=(float(i)+.5)/10.; float an=a+float(i)*2.3999; vec2 u=vUv+vec2(cos(an)*uPx.x/uPx.y,sin(an))*rs*t; vec3 d=vp(u)-P; float l2=dot(d,d); float c=dot(d,N)*inversesqrt(l2+1e-5); o+=max(c-.10-.004*z,0.)*smoothstep(R*R*2.2,0.,l2); } oC=vec4(clamp(1.-o/10.*2.7,0.,1.),z,0.,1.); }`;
export const BLUR_FRAG = /* glsl */ `in vec2 vUv; layout(location=0) out vec4 oC; uniform sampler2D uSrc; uniform vec2 uPx; void main(){ vec2 c=texture(uSrc,vUv).rg; float s=c.r*.2,w=.2; for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ vec2 q=texture(uSrc,vUv+(vec2(x,y)-.5)*uPx).rg; float k=exp(-abs(q.g-c.g)*6./(.3+c.g*.12)); s+=q.r*k; w+=k; } oC=vec4(s/w,c.g,0.,1.); }`;
export const SMOKE_FRAG = /* glsl */ `
in vec2 vUv; layout(location=0) out vec4 oC; layout(location=1) out vec4 oH; uniform sampler2D uDepth; uniform sampler3D uSmoke,uScat,uNoise; uniform mat4 uInvVP; uniform vec3 uCam; uniform float uTime,uActive; uniform vec4 uProj; uniform int uSteps;
void main(){ float d=textureLod(uDepth,vUv,0.).r; vec4 h=uInvVP*vec4(vUv*2.-1.,d*2.-1.,1.); vec3 W=h.xyz/h.w; vec3 dir=W-uCam; float len=min(length(dir),95.); dir=normalize(dir); oC=vec4(0.,0.,0.,1.); oH=vec4(0.,0.,0.,1.); if(uActive<.5) return;
  float T=1.,heat=0.; vec3 L=vec3(0.); int N=uSteps; float j=ign(gl_FragCoord.xy); float prev=0.; for(int i=0;i<N;i++){ float f=(float(i)+j)/float(N); float t=len*f*(.35+.65*f); float dt=max(t-prev,.02); prev=t; vec3 p=uCam+dir*t; vec4 s=texture(uSmoke,volUV(p)); if(s.r+s.a+s.g<.004) continue; vec3 q=p*vec3(.16,.2,.16)-vec3(uTime*.012,uTime*.085,0.); float n=texture(uNoise,q).r*.65+texture(uNoise,q*3.1+.4).g*.35; float det=smoothstep(.22,.72,n+s.r*.35+s.a*.2);
      float ds=s.r*mix(.35,1.75,det), dw=s.a*mix(.4,1.5,det); float k=(ds*2.9+dw*1.25); float a=1.-exp(-k*dt); vec3 al=mix(vec3(.17,.155,.145),vec3(.93),dw/(ds+dw+1e-4)); L+=T*a*al*texture(uScat,volUV(p)).rgb; T*=1.-a; heat+=s.g*s.g*dt*exp(-t*.02); if(T<.015){ T=0.; break; } }
  oC=vec4(L,T); oH=vec4(min(heat*.55,1.),0.,0.,1.); }`;
export const COMBINE_FRAG = /* glsl */ `
in vec2 vUv; layout(location=0) out vec4 oC; uniform sampler2D uCol,uDepth,uAO,uFx,uHeat; uniform sampler3D uNoise; uniform vec2 uFxPx; uniform vec4 uProj; uniform float uTime,uAOon;
float lz(float d){ return uProj.z*uProj.w/(uProj.w-d*(uProj.w-uProj.z)); }
void main(){ float h=texture(uHeat,vUv).r; vec2 uv=vUv; if(h>.004){ vec3 q=vec3(vUv*vec2(9.,5.)-vec2(0.,uTime*.55),uTime*.16); vec2 n=texture(uNoise,q).rg-.5; n+=(texture(uNoise,q*2.7).gb-.5)*.6; uv+=n*h*.0135; }
  vec3 c=texture(uCol,uv).rgb; float d=lz(textureLod(uDepth,uv,0.).r); if(uAOon>.5){ float ao=texture(uAO,uv).r; float l=dot(c,vec3(.3,.6,.1)); c*=mix(ao,1.,smoothstep(1.2,5.,l)); }
  // depth-aware upsample of the half-res fire/smoke layer
  vec2 b=uv/uFxPx-.5; vec2 f=fract(b); vec2 o=(floor(b)+.5)*uFxPx; vec4 s=vec4(0.); float w=0.; for(int i=0;i<4;i++){ vec2 k=vec2(i&1,i>>1); vec2 q=o+k*uFxPx; float z=lz(textureLod(uDepth,q,0.).r); float bw=mix(1.-f.x,f.x,k.x)*mix(1.-f.y,f.y,k.y)+.002; bw*=1./(.05+abs(z-d)/(d*.08+.05)); s+=texture(uFx,q)*bw; w+=bw; } s/=w; oC=vec4(c*s.a+s.rgb,1.); }`;
export const DOWN_FRAG = /* glsl */ `in vec2 vUv; layout(location=0) out vec4 oC; uniform sampler2D uSrc; uniform vec2 uPx; uniform float uFirst; vec3 s(vec2 o){ vec3 c=min(texture(uSrc,vUv+o*uPx).rgb,vec3(40.)); if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,2.4,l); c/=1.+l*.035; } return c; } void main(){ vec3 c=s(vec2(0.))*.25; c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125; c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625; oC=vec4(c,1.); }`;
export const UP_FRAG = /* glsl */ `in vec2 vUv; layout(location=0) out vec4 oC; uniform sampler2D uSrc; uniform vec2 uPx; uniform float uK; void main(){ vec3 c=texture(uSrc,vUv).rgb*4.; c+=(texture(uSrc,vUv+vec2(uPx.x,0)).rgb+texture(uSrc,vUv-vec2(uPx.x,0)).rgb+texture(uSrc,vUv+vec2(0,uPx.y)).rgb+texture(uSrc,vUv-vec2(0,uPx.y)).rgb)*2.; c+=texture(uSrc,vUv+uPx).rgb+texture(uSrc,vUv-uPx).rgb+texture(uSrc,vUv+vec2(uPx.x,-uPx.y)).rgb+texture(uSrc,vUv+vec2(-uPx.x,uPx.y)).rgb; oC=vec4(c/16.*uK,1.); }`;
export const FINAL_FRAG = /* glsl */ `
in vec2 vUv; layout(location=0) out vec4 oC; uniform sampler2D uCol,uBloom; uniform vec2 uPx; uniform float uExp,uTime,uFade,uHurt,uFxaa;
vec3 tm(vec3 x){ // per-channel film shoulder: true packaging colour in the mids, natural orange->yellow->white roll-off in flames
  x*=uExp; float l=dot(x,vec3(.25,.6,.15)); x=mix(vec3(l),x,1.06); x=max(x,0.); return 1.-exp(-x*(1.+.18*x)/(1.+.10*x)); }
vec3 src(vec2 u){ return tm(texture(uCol,u).rgb+texture(uBloom,u).rgb*.040); } float lu(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
void main(){ vec3 c=src(vUv); vec3 n=src(vUv+vec2(0,uPx.y)),s=src(vUv-vec2(0,uPx.y)),e=src(vUv+vec2(uPx.x,0)),w=src(vUv-vec2(uPx.x,0)); float ln=lu(n),ls=lu(s),le=lu(e),lw=lu(w),lc=lu(c); float mn=min(lc,min(min(ln,ls),min(le,lw))),mx=max(lc,max(max(ln,ls),max(le,lw)));
  if(uFxaa>.5&&mx-mn>.06){ vec2 g=vec2(-(ln-ls),(le-lw)); g=normalize(g+1e-5)*.75; c=mix(c,(src(vUv+g*uPx)+src(vUv-g*uPx))*.5,.7); } else { float k=.20*(1.-smoothstep(.0,.6,mx-mn)); c+=clamp((lc*4.-ln-ls-le-lw)*k*.5,-.03,.03)*(c+.05)/(lc+.05); }
  c=pow(max(c,0.),vec3(1./2.2)); vec2 q=vUv-.5; c*=1.-dot(q,q)*.42; c=mix(c,c*c*(3.-2.*c),.34); c+=(hash12(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.018; c=mix(c,vec3(.30,.05,.015)*(.25+lu(c)),uHurt*.6*smoothstep(.2,.66,dot(q,q)*1.25+uHurt*uHurt*.16)); oC=vec4(c*uFade,1.); }`;
