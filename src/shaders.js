// One compact PBR shader family for every surface in the simulation.
// Light = three baked layers (sky, sun bounce, lamps) + shadow-mapped sun + box-projected probe + light spilling from open portals.
export const COMMON = /*glsl*/`
#define PI 3.14159265
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float vnoise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vnoise(p);p=p*2.03+17.7;a*=.5;}return s;}
float caustic(vec2 p,float t){float c=1.;vec2 i=p;for(int n=0;n<4;n++){float q=t*(1.-3.5/float(n+1));i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x));c+=1./length(vec2(p.x/(sin(i.x+q)/.005),p.y/(cos(i.y+q)/.005)));}c=1.17-pow(c/4.,1.4);return pow(abs(c),8.);}
`;
// aerial perspective / water absorption; each world supplies its own media function
export const MEDIA = {
  none: `vec3 media(vec3 c,vec3 p){return c;}`,
  air: `uniform vec3 uFogCol,uFogSun;uniform vec4 uFog;
#ifndef SUN
uniform vec3 uSunDir;
#endif
vec3 media(vec3 c,vec3 p){vec3 d=p-cameraPosition;float L=length(d);d/=max(L,1e-4);float h=uFog.y;float k=exp(-max(cameraPosition.y-uFog.z,0.)*h);float dy=d.y*h;float od=uFog.x*k*(abs(dy)<1e-5?L:(1.-exp(-min(L*dy,60.)))/dy);
float f=1.-exp(-max(od,0.));vec3 fc=mix(uFogCol,uFogSun,pow(max(dot(d,uSunDir),0.),6.)*uFog.w);return mix(c,fc,clamp(f,0.,1.));}`,
  sea: `uniform vec3 uFogCol,uFogSun;uniform vec4 uFog;
#ifndef SUN
uniform vec3 uSunDir;
#endif
vec3 media(vec3 c,vec3 p){vec3 d=p-cameraPosition;float L=length(d);d/=max(L,1e-4);vec3 k=vec3(.115,.042,.026)*uFog.x;vec3 T=exp(-k*L);float up=clamp(d.y*.5+.5,0.,1.);
vec3 deep=mix(uFogCol*.25,uFogCol,pow(up,1.5));deep+=uFogSun*pow(max(dot(d,uSunDir),0.),5.)*.6;deep*=mix(.55,1.,clamp((cameraPosition.y+d.y*20.+6.)/30.,0.,1.));return c*T+deep*(1.-exp(-vec3(.052,.045,.042)*uFog.x*L));}`,
};
export const VERT = /*glsl*/`
varying vec3 vW,vNw;varying vec2 vUv;
#ifdef LM_A
attribute vec2 uv1;varying vec2 vUv1;
#endif
#ifdef LM_V
attribute vec4 aSky,aSun,aLamp;uniform vec3 uVS;varying vec3 vSky,vSunB,vLamp;
#endif
#ifdef USE_INSTANCING
varying vec3 vInst;
#endif
#ifdef SHELL
varying float vShell;uniform float uShell;
#endif
uniform float uT;
VERT_PARS
void main(){
 vec3 P=position;vec3 Nn=normal;vUv=uv;
#ifdef LM_A
 vUv1=uv1;
#endif
#ifdef LM_V
 vSky=aSky.rgb*aSky.rgb*uVS.x;vSunB=aSun.rgb*aSun.rgb*uVS.y;vLamp=aLamp.rgb*aLamp.rgb*uVS.z;
#endif
 mat4 M=modelMatrix;
#ifdef USE_INSTANCING
 M=M*instanceMatrix;vInst=vec3(instanceMatrix[3].xyz);
#endif
 VERT_LOCAL
 vec4 w=M*vec4(P,1.);vec3 n=mat3(M)*Nn;
#ifdef SHELL
 vShell=float(gl_InstanceID+1)/uShell;
#endif
 VERT_WORLD
 vW=w.xyz;vNw=normalize(n);gl_Position=projectionMatrix*viewMatrix*w;
 VERT_CLIP
}`;
export const FRAG = /*glsl*/`
COMMON_
varying vec3 vW,vNw;varying vec2 vUv;
uniform vec3 uTint,uEmis;uniform vec4 uPar;  // rough mul, metal mul, normal, opacity
uniform vec3 uSkyC,uSunC,uLampC;uniform float uT,uMoved,uCap,uProbeI,uWet,uEmK;
#ifdef OMNI
uniform vec4 uOp[2];uniform vec3 uOc[2];   // table lamps etc: pos+radius, colour
#endif
#ifdef MAP
uniform sampler2D tMap;
#endif
#ifdef NMAP
uniform sampler2D tNor;
#endif
#ifdef SMUDGE
uniform sampler2D tSm;uniform float uSm;
#endif
#ifdef LM_A
uniform sampler2D lSky,lSun,lLamp;uniform vec3 uLS;varying vec2 vUv1;
#endif
#ifdef LM_V
varying vec3 vSky,vSunB,vLamp;
#endif
#ifdef USE_INSTANCING
varying vec3 vInst;
#endif
#ifdef SHELL
varying float vShell;
#endif
#ifdef PROBE
uniform samplerCube tEnv;uniform vec3 uBoxA,uBoxB,uBoxC;uniform float uMaxLod;
vec3 envS(vec3 R,float rough){
 float m=rough*(2.-rough); // three's PMREM: lod is perceptually spaced
 return textureLod(tEnv,R,m*uMaxLod).rgb;}
vec3 boxR(vec3 R){vec3 a=(uBoxA-vW)/R,b=(uBoxB-vW)/R;vec3 m=max(a,b);float d=max(min(min(m.x,m.y),m.z),.0);return normalize(mix(R,vW+R*d-uBoxC,step(.001,d)));}
#endif
#ifdef SUN
uniform highp sampler2DShadow tSh;uniform mat4 uShM;uniform vec3 uSunDir,uSunI;uniform float uShT;
float shadow(vec3 n){vec4 c=uShM*vec4(vW+n*.022,1.);c.xyz/=c.w;if(any(lessThan(c.xyz,vec3(0.)))||any(greaterThan(c.xyz,vec3(1.))))return SHOUT;c.z-=.00035;
 float r=hash(gl_FragCoord.xy)*6.283,s=0.;vec2 q=vec2(cos(r),sin(r))*uShT*1.35;
 s+=texture(tSh,vec3(c.xy+q,c.z));s+=texture(tSh,vec3(c.xy-q,c.z));q=vec2(-q.y,q.x);s+=texture(tSh,vec3(c.xy+q,c.z));s+=texture(tSh,vec3(c.xy-q,c.z));return s*.25;}
#endif
#ifdef SPILL
uniform vec4 uPp[3],uPn[3];uniform vec3 uPc[3];   // portal light: pos+halfwidth, normal+halfheight, colour
#endif
MEDIA_
FRAG_PARS
float D_G(float a,float h){float a2=a*a;float d=h*h*(a2-1.)+1.;return a2/(PI*d*d+1e-7);}
void main(){
 vec3 toC=cameraPosition-vW;float dist=length(toC);vec3 V=toC/dist;vec3 Ng=normalize(vNw);
#ifdef DOUBLE
 if(!gl_FrontFacing)Ng=-Ng;
#endif
 vec2 uv=vUv;vec4 base=vec4(uTint,1.);vec3 N=Ng;float rough=uPar.x,metal=uPar.y,ao=1.;
 FRAG_UV
#ifdef MAP
 vec4 tx=texture2D(tMap,uv);base*=tx;
#ifdef CUT
 if(tx.a<CUT)discard;
#endif
#endif
#ifdef NMAP
 vec4 nt=texture2D(tNor,uv);vec2 nx=(nt.xy*2.-1.)*uPar.z;rough*=nt.z;metal*=nt.w;
 {vec3 q0=dFdx(vW),q1=dFdy(vW);vec2 s0=dFdx(uv),s1=dFdy(uv);vec3 a=cross(q1,Ng),b=cross(Ng,q0);vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y;float k=max(dot(T,T),dot(B,B));k=k<1e-20?0.:inversesqrt(k);
 N=normalize(T*k*nx.x+B*k*nx.y+Ng*sqrt(max(1.-dot(nx,nx),.05)));}
#endif
#ifdef SMUDGE
 {float s=texture2D(tSm,vW.xz*.83+vW.yy*vec2(.71,.9)).z;rough=clamp(rough+s*uSm*.55,0.,1.);
 #ifdef DUST
 float du=smoothstep(.75,1.,Ng.y)*uSm*.10*(.5+.5*vnoise(vW.xz*31.));base.rgb=mix(base.rgb,vec3(.55,.52,.47),du);rough=mix(rough,.9,du*2.);
 #endif
 }
#endif
#ifdef MICRO
 {float s=vnoise(vW.xy*240.+vW.z*190.);rough*=.88+.24*s;}
#endif
 FRAG_SURF
 rough=clamp(rough,.035,1.);
 float nv=clamp(dot(N,V),.02,1.);
 vec3 E=vec3(0.);
#ifdef LM_A
 {vec3 a=texture2D(lSky,vUv1).rgb,b=texture2D(lSun,vUv1).rgb,c=texture2D(lLamp,vUv1).rgb;E=a*a*uLS.x*uSkyC+b*b*uLS.y*uSunC+c*c*uLS.z*uLampC;}
#endif
#ifdef LM_V
 E=vSky*uSkyC+vSunB*uSunC+vLamp*uLampC;
#endif
 float occ=1.;vec3 spec=vec3(0.);vec3 R=reflect(-V,N);
#ifdef PROBE
 if(uCap<.5){vec3 eG=envS(Ng,1.);vec3 eN=envS(N,1.);
 #if defined(LM_A)||defined(LM_V)
  E=mix(E,eN*.9,uMoved);float rt=lum(eN)/max(lum(eG),1e-4);E*=mix(1.,clamp(rt,.45,1.9),.75);occ=clamp(lum(E)/max(lum(eG),1e-4)*1.25,0.,1.15);
 #else
  E+=eN;
 #endif
  vec3 Rr=normalize(mix(R,N,rough*rough*rough*rough));spec=envS(boxR(Rr),rough)*uProbeI;occ=mix(occ,1.,.12);}
#endif
 FRAG_LIGHT
 vec3 dif=base.rgb*(1.-metal),f0=mix(vec3(F0),base.rgb,metal);
 vec4 r_=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a4=min(r_.x*r_.x,exp2(-9.28*nv))*r_.x+r_.y;vec2 AB=vec2(-1.04,1.04)*a4+r_.zw;
 vec3 col=dif*E*ao;vec3 sp=spec*occ*ao*(f0*AB.x+AB.y);
#ifdef SUN
 {float nl=dot(N,uSunDir);float g=dot(Ng,uSunDir);
 #ifdef THIN
  float bk=max(-nl,0.)*THIN;nl=max(nl,0.);if(uSunI.x>0.){float s=shadow(g>0.?Ng:-Ng);col+=base.rgb*(nl+bk*vec3(1.05,1.1,.55)*THINC)*s*uSunI/PI;
 #else
  if(nl>0.&&g>-.05&&uSunI.x>0.){float s=shadow(Ng);
  col+=dif*nl*s*uSunI/PI;
 #endif
  vec3 Hh=normalize(V+uSunDir);float nh=max(dot(N,Hh),0.),vh=max(dot(V,Hh),0.);float a=max(rough*rough,.004);float k=(rough+1.)*(rough+1.)*.125;float G=1./((nv*(1.-k)+k)*(max(nl,.0)*(1.-k)+k)*4.);sp+=min(D_G(a,nh),220.)*G*(f0+(1.-f0)*pow(1.-vh,5.))*max(nl,0.)*s*uSunI;}
 }
#endif
#ifdef SPILL
 for(int i=0;i<3;i++){if(uPp[i].w>0.){vec3 d=uPp[i].xyz-vW;vec3 pn=uPn[i].xyz;float z=dot(-d,pn);if(z>-.05){float A=uPp[i].w*uPn[i].w*4.;float l2=dot(d,d)+A*.32;vec3 L=d*inversesqrt(l2);float f=max(dot(-L,pn),0.)*A/(l2+A*.2);f+=.05*A/(l2+A);vec3 pc=uPc[i];
  col+=dif*pc*f*max(dot(N,L)*.75+.25,0.);sp+=pc*f*(f0*AB.x+AB.y)*pow(max(dot(R,L),0.),mix(60.,2.,rough))*2.;}}}
#endif
#ifdef OMNI
 for(int i=0;i<2;i++){if(uOp[i].w>0.){vec3 d=uOp[i].xyz-vW;float l2=dot(d,d);vec3 L=d*inversesqrt(l2+1e-5);float f=1./(l2+uOp[i].w*uOp[i].w);col+=dif*uOc[i]*f*max(dot(N,L)*.8+.2,0.);vec3 Hh=normalize(L+V);float a=max(rough*rough,.02);sp+=uOc[i]*f*min(D_G(a,max(dot(N,Hh),0.)),12.)*.08*(f0*AB.x+AB.y);}}
#endif
#ifdef CLOTH
 {float fz=pow(1.-nv,CLOTH);col+=(base.rgb*.6+.12)*E*fz*.55;}
#endif
 float alpha=1.;
#ifdef GLASS
 {float F=.04+.96*pow(1.-nv,5.);alpha=uPar.w;
 #ifdef RIM
  float e=pow(1.-nv,1.6);
  #ifdef PROBE
  vec3 rr=refract(-V,N,.75);col=mix(col*.25,envS(normalize(rr),.12)*uTint*.9,uCap<.5?1.:0.);
  #endif
  alpha=mix(alpha,.82,e);
 #endif
 col=col*alpha+sp*(F/.05)*.9;alpha=clamp(alpha+F*.6,0.,1.);sp=vec3(0.);}
#else
 alpha=uPar.w*base.a;
#endif
 col+=sp+uEmis*uEmK;
 FRAG_OUT
 #ifdef GLASS
 gl_FragColor=vec4(media(col,vW),alpha);
 #else
 #ifdef BLEND
 gl_FragColor=vec4(media(col,vW)*alpha,alpha);
 #else
 gl_FragColor=vec4(media(col,vW),1.);
 #endif
 #endif
}`;
export function build(src, parts = {}) {
  for (const k of ['VERT_PARS','VERT_LOCAL','VERT_WORLD','VERT_CLIP','FRAG_PARS','FRAG_UV','FRAG_SURF','FRAG_LIGHT','FRAG_OUT']) src = src.replace(new RegExp('\\b' + k + '\\b', 'g'), () => parts[k] || '');
  return src.replace('COMMON_', () => COMMON).replace('MEDIA_', () => MEDIA[parts.media || 'none']);
}
