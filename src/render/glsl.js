// Shared GLSL. Units: lightmaps, probes and direct lights are all stored as irradiance / PI, so diffuse = albedo * light.
export const NOISE = /* glsl */ `
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;
export const FRAME = /* glsl */ `
uniform mat4 uVP; uniform mat4 uPVP; uniform float uTime; uniform vec2 uRes; uniform float uFrame;
`;
export const PROBE = /* glsl */ `
precision highp sampler3D; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform sampler3D tSHR, tSHG, tSHB; uniform sampler2D tRoom; uniform vec3 uP0, uPC, uPN;
vec3 probeCoord(vec3 p, int room){ vec3 lo=texelFetch(tRoom,ivec2(room,0),0).xyz, hi=texelFetch(tRoom,ivec2(room,1),0).xyz; if(p.y>4.59&&p.y<5.67) p.y=p.y<5.15?4.59:5.67; vec3 c=(p-uP0)/uPC; c=clamp(c,lo,hi); return ((c+.5)/uPN).xzy; } // stored as x, z, y
void probeSH(vec3 p, int room, out vec4 r, out vec4 g, out vec4 b){ vec3 c=probeCoord(p,room); r=texture(tSHR,c); g=texture(tSHG,c); b=texture(tSHB,c); }
// Two-band SH irradiance with a non-linear fit: a linear one clips to black on the side facing away from the light.
float shOne(vec4 c, vec3 n){ float r0=max(c.x,1e-6), l=length(c.yzw)*.5, k=min(l/r0,.98); vec3 d=c.yzw/max(l*2.,1e-6); float q=.5+.5*dot(d,n), p=1.+2.*k, a=(1.-k)/(1.+k); return r0*(a+(1.-a)*(p+1.)*pow(q,p)); }
vec3 shEval(vec4 r, vec4 g, vec4 b, vec3 n){ return vec3(shOne(r,n),shOne(g,n),shOne(b,n)); }
vec3 shAvg(vec4 r, vec4 g, vec4 b){ return max(vec3(r.x,g.x,b.x),vec3(0.)); }
`;
export const LIGHTS = /* glsl */ `
uniform vec3 uSunDir, uSunCol; uniform mat4 uSunM; uniform sampler2DShadow tSun, tSunDyn; uniform float uSunDyn;
uniform vec3 uFlPos, uFlDir, uFlCol; uniform mat4 uFlM; uniform sampler2DShadow tFl; uniform float uFlOn;
uniform vec4 uPt[6]; uniform vec3 uPtC[6]; uniform int uPtN;
float sunShadow(vec3 p, vec3 n, float j){ vec4 q=uSunM*vec4(p+n*.035,1.); vec3 c=q.xyz*.5+.5; if(any(lessThan(c.xy,vec2(.002)))||any(greaterThan(c.xy,vec2(.998)))) return 0.; c.z-=.0006; float a=j*6.2832,s=0.; vec2 r=vec2(cos(a),sin(a))*(1.3/2048.); s+=texture(tSun,vec3(c.xy+r,c.z)); s+=texture(tSun,vec3(c.xy-r,c.z)); r=vec2(-r.y,r.x)*1.9; s+=texture(tSun,vec3(c.xy+r,c.z)); s+=texture(tSun,vec3(c.xy-r,c.z)); s*=.25; if(uSunDyn>0.&&s>0.){ float d=texture(tSunDyn,vec3(c.xy+r*.4,c.z))+texture(tSunDyn,vec3(c.xy-r*.4,c.z)); s*=d*.5; } return s; }
float flCone(vec3 d, float dist){ float c=dot(d,uFlDir); float ang=acos(clamp(c,-1.,1.)); float hot=exp(-ang*ang*90.), body=smoothstep(.44,.20,ang), rim=smoothstep(.62,.36,ang)*.10, ring=1.+.16*exp(-pow((ang-.235)*26.,2.))-.10*exp(-pow((ang-.15)*24.,2.)); return (hot*1.7+body*.80*ring+rim*1.6)/(dist*dist*.86+.45); }
float flShadow(vec3 p, vec3 n, float j, float dist){ vec4 q=uFlM*vec4(p+n*(.008+.0035*dist),1.); if(q.w<=0.) return 0.; vec3 c=q.xyz/q.w*.5+.5; if(any(lessThan(c.xy,vec2(0.)))||any(greaterThan(c.xy,vec2(1.)))) return 1.; c.z-=.00025; float a=j*6.2832,s=0.; vec2 r=vec2(cos(a),sin(a))*(1.6/1024.); s+=texture(tFl,vec3(c.xy+r,c.z)); s+=texture(tFl,vec3(c.xy-r,c.z)); r=vec2(-r.y,r.x)*1.7; s+=texture(tFl,vec3(c.xy+r,c.z)); s+=texture(tFl,vec3(c.xy-r,c.z)); return s*.25; }
`;
export const SHADE = /* glsl */ `
uniform sampler2DArray tEnv; uniform sampler2D tAO, tPrev, tPrevZ; uniform float uAOn, uEnvOn, uSSR; uniform vec4 uOcc[20]; uniform int uOccN; uniform mat4 uIV; uniform vec2 uNF; uniform mat4 uPV, uPP;
vec2 octE(vec3 d){ d/=abs(d.x)+abs(d.y)+abs(d.z); vec2 o=d.y>=0.?d.xz:(1.-abs(d.zx))*vec2(d.x>=0.?1.:-1.,d.z>=0.?1.:-1.); return o*.5+.5; }
vec3 envTap(vec3 p, vec3 r, int room, float rough, out vec3 avg){ vec3 lo=texelFetch(tRoom,ivec2(room,2),0).xyz, hi=texelFetch(tRoom,ivec2(room,3),0).xyz; vec4 ce=texelFetch(tRoom,ivec2(room,4),0); vec3 inv=1./(r+vec3(1e-5)); vec3 t=max((lo-p)*inv,(hi-p)*inv); float d=min(t.x,min(t.y,t.z)); vec3 q=p+r*max(d,.3)-ce.xyz; float lod=rough*5.2; vec2 uv=octE(normalize(q)); float m=.5/(128./exp2(floor(lod))); uv=clamp(uv,m,1.-m); avg=textureLod(tEnv,vec3(.5,.5,ce.w),7.).rgb; return textureLod(tEnv,vec3(uv,ce.w),lod).rgb; }
vec2 envBRDF(float r, float nv){ vec4 c0=vec4(-1.,-.0275,-.572,.022), c1=vec4(1.,.0425,1.04,-.04); vec4 q=r*c0+c1; float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y; return vec2(-1.04,1.04)*a+q.zw; }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
vec3 direct(vec3 n, vec3 v, vec3 l, vec3 dif, vec3 f0, float rough, float wrap){ float nl=dot(n,l), nw=clamp((nl+wrap)/(1.+wrap),0.,1.); if(nw<=0.) return vec3(0.); float c=clamp(nl,0.,1.); vec3 h=normalize(v+l); float nh=clamp(dot(n,h),0.,1.), nv=clamp(dot(n,v),.02,1.), vh=clamp(dot(v,h),0.,1.), a=rough*rough, a2=a*a, d=nh*nh*(a2-1.)+1.; float D=a2/(3.14159*d*d), k=(rough+1.)*(rough+1.)*.125, G=.25/((nv*(1.-k)+k)*(c*(1.-k)+k)); vec3 F=f0+(1.-f0)*pow(1.-vh,5.); return dif*nw+min(F*(D*G*3.14159),vec3(24.))*c; }
float charOcc(vec3 p, vec3 n){ float o=1.; for(int i=0;i<uOccN;i++){ vec3 d=uOcc[i].xyz-p; float l2=dot(d,d), r=uOcc[i].w; if(l2>r*r*36.) continue; float l=sqrt(l2); o*=1.-clamp(dot(n,d/l)*.6+.4,0.,1.)*clamp(r*r/l2,0.,1.)*.85*smoothstep(6.*r,3.*r,l); } return o; }
vec4 ssr(vec3 p, vec3 r, float j, float rough){ // screen-space reflection against the previous frame
  vec3 o=(uPV*vec4(p,1.)).xyz, d=mat3(uPV)*r; float len=min(9.,d.z>0.?(-uNF.x*1.2-o.z)/d.z*.98:9.); if(len<=.05) return vec4(0.); float t=.06+j*.10, dt=.10; float pt=0.; for(int i=0;i<22;i++){ vec3 q=o+d*t; if(t>len) break; vec4 c=uPP*vec4(q,1.); vec2 uv=c.xy/c.w*.5+.5; if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))) break; float z=texture(tPrevZ,uv).r; float dz=-q.z-z; if(dz>0.&&dz<.12+dt*1.6){ float a=pt,b=t; for(int k=0;k<4;k++){ float m=(a+b)*.5; vec3 s=o+d*m; vec4 e=uPP*vec4(s,1.); vec2 u2=e.xy/e.w*.5+.5; if(-s.z>texture(tPrevZ,u2).r) b=m; else a=m; } vec3 s=o+d*b; vec4 e=uPP*vec4(s,1.); uv=e.xy/e.w*.5+.5; vec2 f=smoothstep(vec2(0.),vec2(.08),uv)*smoothstep(vec2(1.),vec2(.92),uv); float w=f.x*f.y*smoothstep(9.,4.,b)*smoothstep(.62,.25,rough); return vec4(min(textureLod(tPrev,uv,rough*4.).rgb,vec3(12.)),w); } pt=t; t+=dt; dt*=1.24; } return vec4(0.); }
struct Surf{ vec3 p,n,ng,alb; float rough,metal; int room; float ao; float wrap; vec3 em; float ssrW; };
vec3 shade(Surf s, vec3 amb, vec2 frag, vec2 puv, float prevOK){
  vec3 v=normalize(cameraPosition-s.p); float j=fract(ign(frag)+uFrame*.61803399); float nv=clamp(dot(s.n,v),.02,1.); vec3 f0=mix(vec3(.04),s.alb,s.metal), dif=s.alb*(1.-s.metal); float ao=s.ao; if(uAOn>0.&&prevOK>0.) ao*=mix(1.,texture(tAO,puv).r,uAOn); ao*=charOcc(s.p,s.ng);
  vec3 c=dif*amb*ao; float so=clamp(pow(nv+ao,exp2(-16.*s.rough-1.))-1.+ao,0.,1.);
  if(uEnvOn>0.){ vec3 r=reflect(-v,s.n); r=normalize(mix(r,s.n,s.rough*s.rough*.6)); vec3 avg; vec3 e=envTap(s.p,r,s.room,s.rough,avg); float k=clamp((lum(amb)+.0004)/(lum(avg)+.0004),0.,2.5); e*=mix(1.,k,.75);
#ifdef SSR_ON
    if(uSSR>0.&&s.rough<.6&&s.ssrW>0.){ vec3 rj=normalize(r+(vec3(h13(vec3(frag,uFrame)),h13(vec3(frag.yx,uFrame+7.)),h13(vec3(frag,uFrame+13.)))-.5)*s.rough*s.rough*.55); vec4 q=ssr(s.p+s.ng*.02,rj,j,s.rough); e=mix(e,q.rgb,q.a*s.ssrW); }
#endif
    vec2 b=envBRDF(s.rough,nv); c+=e*(f0*b.x+b.y)*so; }
  if(uSunCol.x+uSunCol.y>0.&&dot(s.ng,uSunDir)>-.2&&texelFetch(tRoom,ivec2(s.room,0),0).w>0.){ float sh=sunShadow(s.p,s.ng,j); if(sh>0.) c+=direct(s.n,v,uSunDir,dif,f0,s.rough,s.wrap)*uSunCol*sh; }
  if(uFlOn>0.){ vec3 l=uFlPos-s.p; float d=length(l); if(d<34.){ l/=d; float q=flCone(-l,d); if(q>1e-5&&dot(s.ng,l)>-.3) c+=direct(s.n,v,l,dif,f0,max(s.rough,.12),s.wrap)*uFlCol*(q*flShadow(s.p,s.ng,j,d)); } }
  for(int i=0;i<uPtN;i++){ vec3 l=uPt[i].xyz-s.p; float d2=dot(l,l), r=uPt[i].w; if(d2>r*r) continue; float d=sqrt(d2), f=1.-d2/(r*r); c+=direct(s.n,v,l/d,dif,f0,max(s.rough,.15),s.wrap)*uPtC[i]*(f*f/(d2+.06)); }
  return c+s.em; }
`;
export const DERIV_TBN = /* glsl */ `
vec3 bumpN(vec3 N, vec3 p, vec2 uv, vec2 nxy){ vec3 dp1=dFdx(p), dp2=dFdy(p); vec2 d1=dFdx(uv), d2=dFdy(uv); vec3 a=cross(dp2,N), b=cross(N,dp1); vec3 T=a*d1.x+b*d2.x, B=a*d1.y+b*d2.y; float m=max(dot(T,T),dot(B,B)); if(m<1e-20) return N; float i=inversesqrt(m); float z=sqrt(max(0.,1.-dot(nxy,nxy))); return normalize(T*i*nxy.x-B*i*nxy.y+N*z); }
`;
