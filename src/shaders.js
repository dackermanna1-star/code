// All GLSL for the flat cartoon look: solid fills, one hard shadow tone, even ink outlines.
export const COMMON = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
`;

// Vertex animation, driven by the per-vertex aAnim attribute: (type + phase, amount, pivotY, pivotZ)
export const ANIM = /* glsl */`
in vec4 aCol; in vec4 aMat; in vec4 aAnim;
#ifdef USE_INSTANCING
in vec4 aInst; in vec3 aTint;
#endif
uniform float uTime; uniform vec3 uPlayer;
void animate(inout vec3 p, inout vec3 n, mat4 mw, vec4 inst){
  int ty=int(aAnim.x); float ph=fract(aAnim.x)*6.2831853, amp=aAnim.y, py=aAnim.z, pz=aAnim.w;
  float wk=inst.x, act=inst.y;
  if(ty==0) return;
  if(ty==1){ vec3 o=(mw*vec4(p,1.)).xyz; float k=max(p.y-py,0.); float w=sin(uTime*1.4+o.x*.31+o.z*.23+ph); p.x+=w*amp*k; p.z+=cos(uTime*1.1+o.x*.2+ph)*amp*k*.7; }
  else if(ty==2){ float w=sin(uTime*4.+ph+p.y*2.5+inst.x); p.xz*=1.+amp*w; p.y+=amp*.6*cos(uTime*4.+ph+inst.x)*(p.y-py); }
  else if(ty==3){ p+=n*amp*(.5+.5*sin(uTime*1.7+ph+dot(p,vec3(.31,.47,.29)))); }
  else if(ty==4){ float a=uTime*1.1; p.y+=amp*(sin(p.x*.35+a)+sin(p.z*.47+a*1.3)+.5*sin((p.x+p.z)*.9+a*1.7)); }
  else if(ty==5){ float a=sin(wk+ph)*amp*act; float c=cos(a),s=sin(a); vec2 q=p.yz-vec2(py,pz); p.yz=vec2(py,pz)+vec2(c*q.x-s*q.y,s*q.x+c*q.y); n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z); }
  else if(ty==6){ float a=uTime*amp+ph; float c=cos(a),s=sin(a); p.xz=vec2(c*p.x-s*p.z,s*p.x+c*p.z); n.xz=vec2(c*n.x-s*n.z,s*n.x+c*n.z); }
  else if(ty==7){ vec3 o=mw[3].xyz; vec3 f=normalize(uPlayer-o+vec3(1e-4)); mat3 r=mat3(mw); float sc=length(r[0]); f=normalize(transpose(r/sc)*f); vec3 rt=normalize(cross(vec3(0,1,0),f)); vec3 u=cross(f,rt); mat3 b=mat3(rt,u,f); p=b*p; n=b*n; }
  else if(ty==8){ p.y+=amp*sin(uTime*1.3+ph+inst.x); }
  else if(ty==9){ float a=sin(wk*2.+ph)*amp; if(p.x<0.) a=-a; float c=cos(a),s=sin(a); vec2 q=p.xy-vec2(sign(p.x)*pz,py); p.xy=vec2(sign(p.x)*pz,py)+vec2(c*q.x-s*q.y,s*q.x+c*q.y); }
  else if(ty==10){ float k=p.z-pz; p.x+=sin(uTime*3.+ph+k*2.2+inst.x)*amp*k; }
  else if(ty==11){ p.y+=abs(sin(wk+ph))*amp*act; }
  else if(ty==12){ float a=sin(uTime*2.1+ph+inst.x)*amp; float c=cos(a),s=sin(a); vec2 q=p.xy-vec2(pz,py); p.xy=vec2(pz,py)+vec2(c*q.x-s*q.y,s*q.x+c*q.y); }
}
`;

export const INK_V = /* glsl */`
${ANIM}
out vec3 vW,vN,vP,vO,vC; flat out vec4 vM; out float vD;
#ifdef MAP
out vec2 vUv;
#endif
void main(){
  vec3 p=position, n=normal; vec4 inst=vec4(0.,0.,0.,0.); mat4 mw=modelMatrix; vC=aCol.rgb;
  #ifdef USE_INSTANCING
  mw=modelMatrix*instanceMatrix; inst=aInst; vC=mix(aCol.rgb,aCol.rgb*aTint,aCol.a);
  #endif
  vP=p; vO=n;
  animate(p,n,mw,inst);
  vec4 w=mw*vec4(p,1.); vW=w.xyz; vN=mat3(mw)*n;
  #ifdef MAP
  vUv=uv;
  #endif
  vM=aMat;
  #ifdef USE_INSTANCING
  vM.x=mod(vM.x+floor(fract(float(gl_InstanceID)*.618034)*255.),254.)+1.;
  vM.z=max(vM.z,inst.w);
  #endif
  vec4 v=viewMatrix*w; vD=-v.z; gl_Position=projectionMatrix*v;
}`;

const LIGHT = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform vec3 uSunDir,uSunCol,uAmbS,uAmbG,uFogCol,uFogCol2; uniform vec4 uFog;
uniform vec4 uPl[10]; uniform vec3 uPlc[10]; uniform int uPlN;
uniform sampler2DShadow uShadow; uniform mat4 uShadowM; uniform float uShadowOn,uHt,uTime;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
${COMMON}
float shadowAt(vec3 w, vec3 N){
  if(uShadowOn<.5) return 1.;
  vec4 s=uShadowM*vec4(w+N*.07,1.); vec3 c=s.xyz*.5+.5;
  if(c.x<.01||c.y<.01||c.x>.99||c.y>.99||c.z>1.) return 1.;
  float e=1./2048.; c.z-=.0006;
  float r=texture(uShadow,c+vec3(e,e*.3,0))+texture(uShadow,c+vec3(-e*.3,e,0))+texture(uShadow,c+vec3(-e,-e*.3,0))+texture(uShadow,c+vec3(e*.3,-e,0));
  float edge=smoothstep(.5,.42,max(abs(c.x-.5),abs(c.y-.5)));
  return mix(1.,r*.25,edge);
}
float fogAmt(vec3 w){ float d=max(length(w-cameraPosition)-uFog.w,0.); float f=1.-exp(-pow(d*uFog.x,1.35)); if(uFog.z>0.) f=max(f,(1.-exp(-d*.06))*clamp((uFog.y-w.y)/uFog.z,0.,1.)); return clamp(f,0.,1.); }
vec2 oct(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); return n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); }
vec3 shade(vec3 base, vec3 N, vec3 W, float gl, float em){
  vec3 V=normalize(cameraPosition-W);
  float nl=dot(N,uSunDir), sh=shadowAt(W,N);
  float L=min(nl*1.15,sh*1.3-.12);
  float b1=smoothstep(-.018,.018,L-.12);
  float b2=0.;
  vec3 amb=mix(uAmbG,uAmbS,.3+.5*smoothstep(-.5,-.4,N.y)+.2*smoothstep(.55,.65,N.y));
  vec3 li=amb+uSunCol*(b1+b2);
  for(int i=0;i<10;i++){ if(i>=uPlN) break; vec3 d=uPl[i].xyz-W; float r=uPl[i].w, d2=dot(d,d); if(d2>r*r) continue; float ds=sqrt(d2); float at=1.-ds/r; at*=at; float a=at*(.3+.7*max(dot(N,d/ds),0.)); float q5=a*4.; a=(floor(q5)+smoothstep(.46,.54,fract(q5)))/4.; li+=uPlc[i]*a; }
  vec3 c=base*li;
  float fr=1.-max(dot(N,V),0.); fr*=fr*fr;
  
  if(gl>0.){ vec3 H=normalize(uSunDir+V); float sp=pow(max(dot(N,H),0.),mix(10.,160.,gl)); c+=smoothstep(.45,.6,sp)*gl*.65*(.3+.7*sh); vec3 H2=normalize(vec3(-.35,.8,.3)+V); sp=pow(max(dot(N,H2),0.),mix(14.,200.,gl)); c+=smoothstep(.5,.62,sp)*gl*.35; }
  vec3 hi=max(c-.72,0.); c=min(c,.72)+hi/(1.+hi*2.1); return mix(c,base*1.1,clamp(em,0.,1.));
}
`;

export const PATTERNS = /* glsl */`
float dash(vec2 q,float ang,float dens,float len){ vec2 c=floor(q),f=fract(q)-.5; float h=h21(c); if(h>dens) return 0.; f-=(h22(c+7.)-.5)*.45; float a=ang+(h21(c+3.)-.5)*.7; f=mat2(cos(a),-sin(a),sin(a),cos(a))*f; float l=len*(.35+.65*h21(c+5.)); float d=length(vec2(max(abs(f.x)-l,0.),f.y)); return 1.-smoothstep(.014,.034,d); }
float ln(float x,float w,float aa){ return 1.-smoothstep(w,w+aa,abs(x)); }
vec3 voro(vec2 p){ vec2 n=floor(p),f=fract(p); float a=9.,b=9.,id=0.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j); vec2 o=h22(n+g)*.86+.07; float d=length(g+o-f); if(d<a){b=a;a=d;id=h21(n+g+.5);} else if(d<b) b=d; } return vec3(a,b,id); }
void pattern(int pt,float ps,inout vec3 c,inout float gl,inout float em,vec3 P,vec3 O){
  if(pt==0) return;
  vec3 a=abs(O); vec2 q; if(a.y>.62) q=P.xz; else if(a.x>a.z) q=P.zy; else q=P.xy;
  q*=ps; float aa=clamp(length(vec2(dFdx(vD),dFdy(vD)))*0.+vD*.0022*ps,.002,.6); float fade=smoothstep(.55,.12,aa); vec3 dk=c*.42+vec3(.01,.0,.05);
  if(pt==1){ float g=vn(vec2(q.x*.6,q.y*14.)); float g2=vn(vec2(q.x*.35+9.,q.y*5.)); c*=1.-.1*step(.55,g2)*fade; c=mix(c,dk,.75*fade*dash(q*vec2(1.6,6.),0.,.3,.42)); c*=1.+(g-.5)*.1*fade; }
  else if(pt==2){ vec2 b=q*vec2(2.2,5.2); b.x+=.5*mod(floor(b.y),2.); vec2 id=floor(b),f=fract(b); float e=min(min(f.x,1.-f.x)/2.4,min(f.y,1.-f.y)); float h=h21(id); c*=.86+.26*h; c=mix(c*1.35+.08,c,smoothstep(.05,.05+aa*4.+.03,e)*fade+(1.-fade)); }
  else if(pt==3){ c=mix(c,dk,.8*fade*max(dash(q*1.5,1.2,.24,.16),dash(q*1.1+20.,.3,.12,.2))); c*=.97+.06*vn(q*.7); }
  else if(pt==4){ vec2 b=q*vec2(2.6,3.2); b.x+=.5*mod(floor(b.y),2.); vec2 id=floor(b),f=fract(b); float h=h21(id); c*=.84+.28*h; float d=length((f-vec2(.5,.95))*vec2(1.,.95)); c=mix(c,dk,fade*.8*(1.-smoothstep(.03,.08+aa*2.,abs(d-.62)))*step(f.y,.75)); }
  else if(pt==5){ float s=fract(q.y*1.); c=mix(c,vec3(1.)-(1.-c)*.25,smoothstep(.5-aa,.5+aa,s)*(1.-smoothstep(1.-aa*2.,1.,s))); }
  else if(pt==6){ vec2 f=fract(q); float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)); c*=.95+.09*h21(floor(q)); c=mix(c,dk,fade*.7*(1.-smoothstep(.02,.03+aa*2.,e))); }
  else if(pt==7){ vec2 f=floor(q); float k=mod(f.x+f.y,2.); c=mix(c,c*.32+vec3(.02,.01,.05),k*fade+(1.-fade)*.5); }
  else if(pt==8){ vec2 w=q*.6+vec2(uTime*.12,uTime*.07); w+=.35*vec2(vn(w*2.+uTime*.3),vn(w*2.-uTime*.25)); vec3 v=voro(w); float e=v.y-v.x; c=mix(c*1.45+.1,c,smoothstep(.02,.12+aa,e)); c*=.94+.12*vn(q*.2-uTime*.1); gl=max(gl,.6); }
  else if(pt==9){ float m=fbm(q*1.6); float v=abs(m-.47); c=mix(c,vec3(1.,.86,.8),.55*(1.-smoothstep(.012,.05,v))*fade); c*=.86+.3*vn(q*1.1+4.); gl=max(gl,.45); }
  else if(pt==10){ float d=max(dash(q*vec2(3.2,2.2),1.45,.45,.3),dash(q*vec2(2.1,1.6)+31.,1.75,.3,.3)); c=mix(c,dk*1.2,.62*d*fade); c*=.9+.2*vn(q*.35); }
  else if(pt==11){ vec2 id=floor(q),f=fract(q); float h=h21(id); float w=step(.2,f.x)*step(f.x,.8)*step(.25,f.y)*step(f.y,.8); float on=step(.42,h)*step(.03,fract(h*91.+floor(uTime*.3+h*9.)*.137)); vec3 lc=mix(vec3(1.,.86,.45),mix(vec3(.4,1.,.95),vec3(1.,.4,.75),step(.5,fract(h*17.))),step(.72,fract(h*7.))); if(a.y<.6){ c=mix(c,mix(c*.5,lc,on),w); em=max(em,w*on*.85);} }
  else if(pt==12){ float s=q.x*.8+q.y; float f=fract(s*.42); float k=step(.42,f)*step(f,.56)+step(.62,f)*step(f,.66); c=mix(c,c*.45+.55,.42*k); gl=max(gl,.5); }
  else if(pt==13){ vec2 b=q*vec2(4.,5.); float r=mod(floor(b.x),2.); vec2 f=fract(b)-.5; f.y+=(r>.5?1.:-1.)*f.x*.9; float d=abs(fract(f.y+.5)-.5); c*=1.06-.42*smoothstep(.3,.5,d)*fade; c=mix(c,dk,.5*fade*(1.-smoothstep(.02,.09,.5-abs(fract(b.x)-.5)))); c*=.94+.12*h21(floor(b*vec2(.5,1.))); }
  else if(pt==14){ float y=P.y*ps+vn(P.xz*ps*.25)*1.2; float f=fract(y); float h=h11(floor(y)); c*=.8+.4*h; c=mix(c,dk,.6*fade*(1.-smoothstep(.03,.07+aa,min(f,1.-f)))); c=mix(c,dk,.5*fade*dash(q*vec2(.7,2.),0.,.25,.4)); }
  else if(pt==15){ vec2 s=gl_FragCoord.xy/uHt*.22; vec2 id=floor(s),f=fract(s)-.5; float h=h21(id); float st=step(.86,h)*(1.-smoothstep(.05,.22*h,length(f))); c+=st*(.5+.5*sin(uTime*2.+h*60.)); em=max(em,.8); }
  else if(pt==16){ vec2 b=q; b.x+=.5*mod(floor(b.y),2.); vec2 f=fract(b)-.5; float d=length(f); c=mix(c,vec3(1.)-(1.-c)*.18,1.-smoothstep(.24,.25+aa,d)); }
  else if(pt==17){ float g=sin((q.x*.55+q.y)*19.+vn(q*1.7)*5.+floor(uTime*3.)*1.7); float g2=vn(q*7.+floor(uTime*3.)); c=mix(vec3(.985,.975,.95),c,smoothstep(-.75,-.1,g+g2*.9-.25)*.92); }
  else if(pt==18){ vec3 v=voro(q); float e=v.y-v.x; c*=.88+.22*v.z; c=mix(c,dk,.85*fade*(1.-smoothstep(.02,.055+aa,e))); }
  else if(pt==19){ vec3 v=voro(q+vn(q*1.4)*.5); float e=v.y-v.x; float pu=.75+.25*sin(uTime*1.6+v.z*9.); float k=1.-smoothstep(.04,.16,e); vec3 hot=mix(vec3(1.,.36,.08),vec3(1.,.93,.4),1.-smoothstep(.0,.07,e)); c=mix(c*(.75+.3*v.z),hot,k*pu); em=max(em,k*pu); }
  else if(pt==20){ float r=fract(q.y*3.); float id=floor(q.y*3.); float w=.35+.6*h11(id+3.); float x=fract(q.x*.5+h11(id)*.0); float t=step(.42,r)*step(r,.58)*step(.08,x)*step(x,.08+.84*w)*step(.12,vn(vec2(q.x*9.,id))); c=mix(c,vec3(.2,.2,.42),.7*t*fade); }
  else if(pt==21){ vec3 v=voro(q); c*=.72+.5*v.z; c=mix(c,dk,.5*fade*(1.-smoothstep(.02,.07,v.y-v.x))); }
  else if(pt==22){ float t=floor(uTime*2.); vec2 b=floor(q*2.); float h=h21(b+floor(h21(b)*3.+t*.34)); vec2 f=fract(q*2.); if(h>.93) { c=mod(floor(f.x*4.)+floor(f.y*4.),2.)>.5?vec3(1.,0.,.9):vec3(.05); em=1.; } else if(h>.86){ c=c.gbr; } else if(h<.05){ c=vec3(.1,1.,.6); em=.8; } }
  else if(pt==23){ float s=sin(q.x*6.2832*2.); c*=.86+.2*s*fade; c=mix(c,dk,.35*fade*smoothstep(-.8,-1.,s)); }
  else if(pt==24){ vec2 f=abs(fract(q*4.)-.5); float w=mod(floor(q.x*4.)+floor(q.y*4.),2.); c*=.93+.12*mix(smoothstep(.0,.5,f.x),smoothstep(.0,.5,f.y),w)*fade; }
  else if(pt==25){ float r=length(P.xz)*ps; float f=fract(r*2.+vn(P.xz*ps*2.)*.6); c=mix(c,dk,.55*fade*(1.-smoothstep(.04,.12,min(f,1.-f)))); }
  else if(pt==26){ vec3 v=voro(q*1.5+vec2(0.,-uTime*.15)); float r=v.x; c=mix(c,vec3(1.),.6*(1.-smoothstep(.03,.06,abs(r-.32*(.4+v.z))))); }
  else if(pt==27){ float m=fbm(q*.8+3.); c=mix(c,c*vec3(.78,.62,.5),smoothstep(.5,.56,m)*.8); c=mix(c,dk,.6*fade*dash(q*1.3,.8,.2,.2)); }
  else if(pt==28){ vec2 f=q*.5; f=fract(vec2(f.x+f.y,f.x-f.y)); float d=min(min(f.x,1.-f.x),min(f.y,1.-f.y)); c*=1.-.32*(1.-smoothstep(.0,.16,d)); }
  else if(pt==29){ float s=fract(q.x*.5+.5*sin(q.y*1.3)); c=mix(c,vec3(1.)-(1.-c)*.3,smoothstep(.5-aa,.5+aa,s)); }
}
`;

export const INK_F = /* glsl */`
in vec3 vW,vN,vP,vO,vC; flat in vec4 vM; in float vD;
${LIGHT}
${PATTERNS}
#ifdef MAP
in vec2 vUv; uniform sampler2D map;
#endif
void main(){
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
  vec3 c=vC; float gl=vM.w/255., em=vM.z/255.; int pk=int(vM.y+.5); float ps=exp2(float(pk/32)-3.);
  pattern(pk%32,ps,c,gl,em,vP,normalize(vO));
  #ifdef MAP
  vec4 t=texture(map,vUv); c=mix(c,t.rgb,t.a);
  #endif
  vec3 s=shade(c,N,vW,gl,em);
  float f=fogAmt(vW);
  s=mix(s,mix(uFogCol,uFogCol2,clamp((vW.y-cameraPosition.y)*.02+.15,0.,1.)),f);
  o0=vec4(s,em*(1.-f)); o1=vec4(oct(N),vM.x/255.,vD);
}`;

// blended things: glass, light cones, holograms. Writes nothing to the ink buffer.
export const GLOW_F = /* glsl */`
in vec3 vW,vN,vP,vO,vC; flat in vec4 vM; in float vD; uniform float uMode;
${LIGHT}
void main(){
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 V=normalize(cameraPosition-vW);
  float fr=1.-abs(dot(N,V)); float a=vM.z/255.; vec3 c=vC; int pt=int(vM.y+.5)%32;
  if(uMode<.5){ a*=.35+.65*fr*fr; vec3 H=normalize(vec3(-.35,.8,.3)+V); c+=smoothstep(.93,.96,dot(N,H))*.8; a=max(a,smoothstep(.93,.96,dot(N,H))*.8); }
  else { if(pt==1) a*=pow(1.-fr,1.5); if(pt==2) a*=.6+.4*step(.5,fract(vW.y*14.-uTime*2.)); if(pt==3) a*=vn(vP.xz*1.5+uTime)*vn(vP.xy*2.-uTime)*2.; if(pt==4) a*=smoothstep(1.,.0,fr)*(.75+.25*sin(uTime*7.+vW.x)); }
  float f=fogAmt(vW); a*=1.-f;
  o0=vec4(c,clamp(a,0.,1.)); o1=vec4(0.);
}`;

export const DEPTH_V = /* glsl */`
${ANIM}
void main(){ vec3 p=position,n=normal; mat4 mw=modelMatrix; vec4 inst=vec4(0.);
  #ifdef USE_INSTANCING
  mw=modelMatrix*instanceMatrix; inst=aInst;
  #endif
  animate(p,n,mw,inst); gl_Position=projectionMatrix*viewMatrix*mw*vec4(p,1.); }`;
export const DEPTH_F = `precision highp float; layout(location=0) out vec4 o; void main(){o=vec4(1.);}`;

export const SKY_V = /* glsl */`out vec3 vDir; void main(){ vDir=position; vec4 v=viewMatrix*vec4(position+cameraPosition,1.); gl_Position=projectionMatrix*v; }`;
export const SKY_F = /* glsl */`
precision highp float; in vec3 vDir; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
uniform vec3 uTop,uMid,uBot,uSunDir,uSunC,uCloudC,uCloudS; uniform vec4 uSk; // sunSize, cloud amt, stars, feature
uniform vec4 uPlan[4]; uniform vec4 uPlanC[4]; uniform float uTime,uHt; 
${COMMON}
void main(){
  vec3 d=normalize(vDir); float y=d.y; float dt=.5;
  float g=y*1.6; g=mix(g,floor(g*5.+.5)/5.,.7);
  vec3 c=g>0.?mix(uMid,uTop,smoothstep(0.,1.,g)):mix(uMid,uBot,smoothstep(0.,-.6,g));
  float em=0.; int ft=int(uSk.w+.5); float sd=dot(d,uSunDir); float az=atan(d.x,d.z);
  if(uSk.z>0.){ vec2 q=vec2(az*14.,y*26.); if(abs(y)>.75) q=d.xz*22.; vec2 id=floor(q),f=fract(q)-.5-(h22(id)-.5)*.6; float h=h21(id+3.); float r=.03+.1*h11(h*91.); float s=step(1.-uSk.z*.45,h)*(1.-smoothstep(r*.5,r,min(length(f),(abs(f.x)+.015)*(abs(f.y)+.015)*90.*r+abs(f.x)*.3+abs(f.y)*.3))); s*=.65+.35*sin(uTime*1.5+h*80.); c=mix(c,vec3(1.,.97,.88),s); em=max(em,s*.5); }
  if(ft==1){ float a1=fbm(vec2(az*2.5+uTime*.03,y*1.2)); float b=smoothstep(.12,0.,abs(y-.25-a1*.4))*(.6+.4*sin(az*40.+a1*20.)); c+=uSunC*b*.55; em=max(em,b*.3); }
  if(ft==2){ vec3 t=normalize(cross(uSunDir,vec3(.01,1,.02))),b=cross(uSunDir,t); float an=atan(dot(d,t),dot(d,b)); float r=smoothstep(-.12,.12,sin(an*14.+uTime*.05)); c=mix(c,mix(c,uSunC,.32),r*smoothstep(-.2,.9,sd)); }
  if(ft==3){ vec3 t=normalize(cross(uSunDir,vec3(.01,1,.02))),b=cross(uSunDir,t); float r=acos(clamp(sd,-1.,1.)); float an=atan(dot(d,t),dot(d,b)); float s=sin(an*3.+log(r+.05)*7.-uTime*.25)+vn(vec2(an*2.,r*8.))*.6; c=mix(c,uSunC,smoothstep(.1,.35,s)*smoothstep(1.5,.2,r)*.75); em=max(em,smoothstep(.2,.0,r)); }
  if(ft==4){ vec2 q=y>0.?d.xz/(y+.08):d.xz/(y-.08); vec2 f=abs(fract(q*1.6)-.5); float l=1.-smoothstep(.0,.03+.02/abs(y+.05),.5-max(f.x,f.y)); c=mix(c,uSunC,l*.7*smoothstep(.02,.3,abs(y))); em=max(em,l*.4*smoothstep(.02,.3,abs(y))); }
  if(ft==5){ float s=sin((az*9.+y*22.)*3.+vn(d.xy*9.+floor(uTime*3.))*4.); c=mix(vec3(.985,.975,.95),c,smoothstep(-.4,.2,s)*smoothstep(-.02,.28,y+vn(vec2(az*4.,1.))*.12)); }
  if(ft==6){ float m=fbm(d.xz/(abs(y)+.3)*2.+uTime*.03); c=mix(c,uSunC,smoothstep(.02,.0,abs(m-.5))*.7); c*=.85+.3*m; }
  if(ft==7){ vec2 q=d.xz/(abs(y)+.12)*1.4; q+=.4*vec2(vn(q+uTime*.2),vn(q-uTime*.2)); float m=vn(q*3.); c=mix(c,uSunC,smoothstep(.62,.68,m)*smoothstep(0.,.2,y)*.6); }
  for(int i=0;i<4;i++){ if(uPlan[i].w<=0.) continue; vec3 pd=normalize(uPlan[i].xyz); float r=uPlan[i].w; float k=dot(d,pd); if(k<.2) continue; vec3 t=normalize(cross(vec3(.1,1,0),pd)),b=cross(pd,t); vec2 q=vec2(dot(d,t),dot(d,b))/r; float l=length(q); vec3 pc=uPlanC[i].rgb;
    if(uPlanC[i].a>.5){ vec2 e=mat2(.94,-.34,.34,.94)*q; float rl=length(e*vec2(1.,3.6)); float rg=step(1.35,rl)*step(rl,2.1)*step(.07,abs(rl-1.72)); if(rg>.5&&(l>1.||e.y<0.)) { c=mix(pc,vec3(1.),.45); em=max(em,.1); } }
    if(l<1.){ vec3 n=vec3(q,sqrt(1.-l*l)); float bn=vn(vec2(q.x*1.5,q.y*6.+vn(q*3.)*1.5)); vec3 s=pc*(.82+.35*step(.5,bn)); float li=dot(n,normalize(vec3(-.6,.5,.6))); s=mix(s*.45+uMid*.15,s,smoothstep(-.1,.1,(li-.1)*5.)); c=mix(s,c,smoothstep(.985,1.,l)*0.); if(l>.965) c*=.35; } }
  if(uSk.x>0.){ float r=acos(clamp(sd,-1.,1.)); float s=1.-smoothstep(uSk.x,uSk.x+.004,r); float hl=.6*step(r,uSk.x*1.7)+.5*step(r,uSk.x*2.6); c=mix(c,uSunC,hl*.35); c=mix(c,uSunC,s); em=max(em,s*.55); }
  if(uSk.y>0.&&y>-.02){ vec2 q=d.xz/(y+.22)*1.15+vec2(uTime*.006,0.); float m=fbm(q*1.3)+.12*vn(q*6.); float th=1.-uSk.y*.62; float k=smoothstep(th,th+.015,m)*smoothstep(-.02,.1,y); float sh=smoothstep(th+.05,th+.07,fbm(q*1.3+vec2(.06,-.12))+.12*vn(q*6.)); c=mix(c,mix(uCloudS,uCloudC,sh),k*.95); }
  o0=vec4(c,em); o1=vec4(0.,0.,0.,900.);
}`;

export const PART_V = /* glsl */`
in vec4 aSeed; uniform float uTime,uPx; uniform vec4 uPa; uniform vec3 uVel,uBox,uC1,uC2; out vec4 vS; out float vA; out vec3 vCo;
void main(){ vec3 p=(aSeed.xyz)*uBox+uVel*uTime*(.7+.6*aSeed.w); p.x+=sin(uTime*.7+aSeed.w*40.)*uPa.z; p.z+=cos(uTime*.6+aSeed.x*40.)*uPa.z;
  p=mod(p-cameraPosition+uBox*.5,uBox)-uBox*.5; float e=max(max(abs(p.x)/uBox.x,abs(p.y)/uBox.y),abs(p.z)/uBox.z)*2.; vec4 v=viewMatrix*vec4(p+cameraPosition,1.); gl_Position=projectionMatrix*v;
  gl_PointSize=min(uPa.x*(.5+aSeed.w)*uPx/max(-v.z,.3),160.); vA=smoothstep(1.,.75,e)*smoothstep(.4,1.4,-v.z); vS=vec4(aSeed.w,uTime,uPa.y,fract(aSeed.x*7.)); vCo=mix(uC1,uC2,fract(aSeed.y*13.)); }`;
export const PART_F = /* glsl */`
precision highp float; in vec4 vS; in float vA; in vec3 vCo; uniform float uGl; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ vec2 q=gl_PointCoord-.5; float a=0.; int k=int(vS.z+.5); vec3 c=vCo;
  if(k==0) a=smoothstep(.5,.3,length(q)); 
  else if(k==1) a=smoothstep(.035,.015,abs(q.x+q.y*.06))*smoothstep(.5,.3,abs(q.y));
  else if(k==2){ float l=length(q); a=smoothstep(.5,.47,l)*smoothstep(.36,.4,l); a=max(a,smoothstep(.09,.05,length(q+vec2(.14,.14)))); }
  else if(k==3){ float t=vS.y*(1.+vS.x)+vS.w*30.; q=mat2(cos(t),-sin(t),sin(t),cos(t))*q; q.x/=.35+.65*abs(sin(t*1.3)); float m=max(abs(q.x),abs(q.y)*1.3); a=step(m,.33); if(m>.27) c*=.35; }
  else if(k==4){ q=abs(q); float s=max(0.,1.-(q.x*q.y*220.+length(q)*2.)); a=smoothstep(0.,.35,s)*(.6+.4*sin(vS.y*4.+vS.w*50.)); }
  else if(k==5){ float t=vS.y*.8+vS.w*30.; q=mat2(cos(t),-sin(t),sin(t),cos(t))*q; float l=length(q*vec2(1.,2.1)); a=step(l,.45); if(l>.38||abs(q.y)<.012) c*=.45; }
  if(a*vA<.02) discard; o0=vec4(c*(1.+uGl*.3),a*vA); o1=vec4(0.); }`;

export const FS_V = `out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;

export const MEMBRANE_F = /* glsl */`
precision highp float; in vec2 vUv; in vec3 vL; uniform float uTime,uK,uOpen,uHt; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; ${COMMON}
void main(){ vec2 q=vL.xy/vec2(1.05,1.4); float r=length(q), an=atan(q.y,q.x);
  // citrus cross-section: ten wedges of pulp, pith walls, juice glow at the rind
  float sw=an+uTime*.22+.5*sin(r*4.-uTime*1.1)*.35; float wd=abs(fract(sw*10./6.2832)-.5)*2.; float wall=smoothstep(.86,.97,wd+(.12/(r+.12))*.35);
  float pulp=vn(vec2(sw*18.,r*7.-uTime*.7)); vec3 c=mix(vec3(1.,.36,.12),vec3(1.,.72,.2),pulp); c=mix(c,vec3(1.,.25,.5),smoothstep(.5,.0,r)*.7); c=mix(c,vec3(1.,.95,.82),wall);
  float edge=smoothstep(.74,1.02,r); float a=mix(.0,1.,uK); a=max(a,edge*.8); a=max(a,wall*.22*(.3+.7*uK)*step(.1,r)); a=max(a,smoothstep(.22,.0,r)*.0+.06);
  float core=smoothstep(1.,.9,uOpen); a=max(a,core); 
  o0=vec4(c*1.05,clamp(a,0.,1.)); o1=vec4(0.); }`;
export const MEMBRANE_V = `out vec2 vUv; out vec3 vL; void main(){ vUv=uv; vL=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

export const COMPOSITE_F = /* glsl */`
precision highp float; in vec2 vUv; layout(location=0) out vec4 o;
uniform sampler2D tC,tG,tB; uniform vec2 uRes; uniform float uTime,uLine,uAO,uBloom,uHt; uniform vec3 uInk; uniform vec4 uFog; uniform vec3 uFogCol;
${COMMON}
void main(){
  vec2 px=1./uRes; float bt=floor(uTime*6.); vec2 sc=gl_FragCoord.xy/uRes.y*1080.;
  vec2 jt=(vec2(vn(sc/34.+bt*3.7),vn(sc/34.+71.+bt*2.3))-.5)*.35*uLine*px;
  vec4 col=texture(tC,vUv); vec4 g0=texture(tG,vUv);
  vec2 u=(floor((vUv+jt)*uRes)+.5)*px; // whole texels, sampled evenly on both sides, or slopes read as edges
  vec4 c=texture(tG,u);
  float lw=uLine*1.02*mix(1.2,.6,smoothstep(3.,34.,min(c.w,g0.w)));
  vec2 d=px*max(1.,floor(lw*.62+.5));
  vec4 a=texture(tG,u+d), b=texture(tG,u-d), e=texture(tG,u+vec2(d.x,-d.y)), f=texture(tG,u+vec2(-d.x,d.y));
  float md=min(min(a.w,b.w),min(min(e.w,f.w),c.w));
  float ic=1./max(c.w,.01); float de=(abs(1./max(a.w,.01)+1./max(b.w,.01)-2.*ic)+abs(1./max(e.w,.01)+1./max(f.w,.01)-2.*ic))*md; float ed=smoothstep(.05,.1,de);
  float id=step(.0018,abs(a.z-b.z))+step(.0018,abs(e.z-f.z)); 
  float nd=length(a.xy-b.xy)+length(e.xy-f.xy); float en=smoothstep(.75,1.15,nd)*.85*smoothstep(32.,8.,md);
  float ink=clamp(max(max(ed,id),en),0.,1.);
  float fd=max(md-uFog.w,0.); float fa=1.-exp(-pow(fd*uFog.x,1.35));
  ink*=(1.-fa*.92)*mix(1.,.3,smoothstep(14.,120.,md))*clamp(.45+lw*.43,0.,1.);
  // hatched contact shade
  float ao=0.; if(uAO>.5&&g0.w<80.&&g0.w>0.){ float r=.55/g0.w*uRes.y*.9; r=clamp(r,3.,90.); float s0=.37; for(int i=0;i<5;i++){ float t=(float(i)+s0)*.6283; float rr=r*(.3+.7*fract(float(i)*.618+s0*.5)); vec2 o2=vec2(cos(t),sin(t))*rr*px; float z1=texture(tG,vUv+o2).w,z2=texture(tG,vUv-o2).w; float dd=(.5*(1./max(z1,.01)+1./max(z2,.01))*g0.w-1.)*g0.w; ao+=smoothstep(.012,.11,dd)*smoothstep(1.1,.4,dd); } ao=clamp(ao/5.*1.5-.1,0.,1.);
    ao=smoothstep(.12,.75,ao)*.8*(1.-fa); }
  vec3 k=col.rgb; k=mix(k,k*k*.55+uInk*.12,ao*.5*(1.-col.a));
  vec3 inkc=mix(uInk,k*.2,.25); k=mix(k,inkc,ink*(1.-col.a*.55));
  k+=texture(tB,vUv).rgb*uBloom;
  o=vec4(k,1.);
}`;

export const FINAL_F = /* glsl */`
precision highp float; in vec2 vUv; layout(location=0) out vec4 o; uniform sampler2D tC; uniform vec2 uRes; uniform float uTime,uSat,uCon,uVig,uMono,uFlash,uWarp,uFx; uniform vec3 uTintA,uTintB,uFlashC;
${COMMON}
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 fxaa(vec2 uv){ vec2 p=1./uRes; vec3 m=texture(tC,uv).rgb; if(uFx<.5) return m; float a=lum(texture(tC,uv+p*vec2(-1,-1)).rgb),b=lum(texture(tC,uv+p*vec2(1,-1)).rgb),c=lum(texture(tC,uv+p*vec2(-1,1)).rgb),d=lum(texture(tC,uv+p*vec2(1,1)).rgb),e=lum(m);
  float mn=min(e,min(min(a,b),min(c,d))),mx=max(e,max(max(a,b),max(c,d))); if(mx-mn<.04) return m; vec2 dir=vec2(-((a+b)-(c+d)),((a+c)-(b+d))); float rd=max((a+b+c+d)*.03125,.0078); float r=1./(min(abs(dir.x),abs(dir.y))+rd); dir=clamp(dir*r,-8.,8.)*p;
  vec3 A=.5*(texture(tC,uv+dir*(1./3.-.5)).rgb+texture(tC,uv+dir*(2./3.-.5)).rgb); vec3 B=A*.5+.25*(texture(tC,uv-dir*.5).rgb+texture(tC,uv+dir*.5).rgb); float l=lum(B); return (l<mn||l>mx)?A:B; }
void main(){ vec2 uv=vUv; vec2 q=uv-.5; float r2=dot(q,q);
  if(uWarp>0.){ float an=atan(q.y,q.x); float r=length(q); uv=.5+q*(1.-uWarp*.35*(1.-r))+vec2(cos(an*10.+uTime*9.),sin(an*10.-uTime*8.))*uWarp*.012; }
  vec3 c=fxaa(uv); vec2 off=q*uWarp*.03; c.r=mix(c.r,texture(tC,uv+off).r,.65); c.b=mix(c.b,texture(tC,uv-off).b,.65);
  float l=lum(c); c=mix(vec3(l),c,uSat); c=(c-.5)*uCon+.5; float rk=smoothstep(.2,.34,c.r-max(c.g,c.b)); c=mix(c,mix(mix(uTintA,uTintB,smoothstep(0.,1.,l)),c,rk),uMono);
  c*=1.-uVig*smoothstep(.12,.62,r2); c=mix(c,uFlashC,uFlash); o=vec4(c,1.); }`;
export const DOWN_F = `precision highp float; in vec2 vUv; layout(location=0) out vec4 o; uniform sampler2D tC; uniform vec2 uPxl; void main(){ vec3 s=vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec4 t=texture(tC,vUv+vec2(x,y)*uPxl*1.4); s+=t.rgb*t.a; } o=vec4(s/9.,1.); }`;
export const BLUR_F = `precision highp float; in vec2 vUv; layout(location=0) out vec4 o; uniform sampler2D tC; uniform vec2 uPxl; void main(){ vec3 s=texture(tC,vUv).rgb*.227; s+=(texture(tC,vUv+uPxl*1.385).rgb+texture(tC,vUv-uPxl*1.385).rgb)*.316; s+=(texture(tC,vUv+uPxl*3.23).rgb+texture(tC,vUv-uPxl*3.23).rgb)*.07; o=vec4(s,1.); }`;
