// MeshStandardMaterial + the game's own lighting/surface layers:
//  light field (all lamps, fires, muzzle flashes), sky occlusion indoors, cut-away walls, blood/scorch paint, wetness + puddles + SSR
import * as THREE from 'three'
import {U,GLSL_WORLD,GLSL_STONES,GLSL_BEAM} from './shared.js'
// the one shadow-casting lamp is either the flashlight or, with a falloff above 2, a car's headlights: 2+height of the lamps, +2 more if only one still works
{const C=THREE.ShaderChunk,k='lights_pars_begin',a='light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );';if(!C[k].includes(a))console.warn('spot chunk');else C[k]=C[k].replace('void getSpotLightInfo',GLSL_BEAM+'void getSpotLightInfo').replace(a,`if(spotLight.decay>2.){float one=step(3.9,spotLight.decay),h=spotLight.decay-2.-one*2.;vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);float sl=-dot(spotLight.direction,up);vec3 f=-spotLight.direction-up*sl;float hl=length(f);f/=hl;vec3 p=vec3(dot(-lVector,cross(up,f)),dot(-lVector,up),dot(-lVector,f));light.color*=carBeam(p,(1.-one)*.6,sl/hl+.09)*(1.+11.*smoothstep(-h+.34,-h+.05,p.y))*getDistanceAttenuation(lightDistance,spotLight.distance,1.35);}else light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );`)}

const FRAG_HEAD=GLSL_WORLD+/*glsl*/`
varying vec3 vWP;
#ifdef G_HOUSE
uniform float uCut[32],uCutTop;varying float vHouse;
#endif
#ifdef G_LAYERS
uniform mediump sampler2DArray uAlb,uNrm;varying vec3 vLay;varying vec2 vTUv;
mat3 tframe(vec3 e,vec3 n,vec2 uv){vec3 q0=dFdx(e),q1=dFdy(e);vec2 s0=dFdx(uv),s1=dFdy(uv);vec3 q1p=cross(q1,n),q0p=cross(n,q0);vec3 T=q1p*s0.x+q0p*s1.x,B=q1p*s0.y+q0p*s1.y;float d=max(dot(T,T),dot(B,B));float s=d==0.?0.:inversesqrt(d);return mat3(T*s,B*s,n);}
#endif
#ifdef G_CROWD
flat varying ivec2 vRow;varying vec3 vBP;varying float vSev;flat varying float vKind;uniform highp sampler2D uBones;
#endif
#ifdef G_SSR
uniform sampler2D uPrevC;uniform highp sampler2D uPrevD;uniform mat4 uPrevVP;
#endif
#ifdef G_PAINT
uniform sampler2D uScar;
#endif
#ifdef G_SCAR
${GLSL_STONES}
#endif
#ifdef G_CAR
uniform float uOwn;
#endif
float gWet=0.,gPud=0.,gSpec=1.;
void occlusionCut(){
#ifdef G_HOUSE
  float c=uCut[int(vHouse+.5)];
  if(c>.001){vec2 d=vWP.xz-uPlayer.xz;float back=max(0.,dot(d,uCamF));float h=mix(uCutTop,min(2.72,uPlayer.y+1.02+back*.62),c);if(vWP.y>h)discard;}
#endif
#ifdef G_TALL
#ifdef G_CAR
  if(uOwn<.5)
#endif
  { // see-through hole around the player whenever something tall stands between them and the camera
    vec3 P=uPlayer+vec3(0,1.,0),r=P-uCam;float L=length(r);r/=L;float t=dot(vWP-uCam,r);
    if(t<L-1.2&&vWP.y>1.5){float dd=length(vWP-uCam-r*t);float a=smoothstep(1.5,3.4,dd);if(a<ign(gl_FragCoord.xy)*.98+.01)discard;}
  }
#endif
}
`
const LF_LIGHT=/*glsl*/`
{ vec3 wn=inverseTransformDirection(normal,viewMatrix);
  vec2 lu=wuv(vWP.xz+wn.xz*.32);vec4 a=texture2D(uLF0,lu),b=texture2D(uLF1,lu);
  if(b.w>1e-5){float iw=1./b.w;float hL=a.w*iw,d=b.z*iw;vec2 dh=b.xy*iw;float coh=clamp(length(dh),0.,1.);
    vec3 L=normalize(vec3(dh.x*d,hL-vWP.y,dh.y*d)+vec3(0,.02,0));
    float vis=1.-smoothstep(hL-.15,hL+.55,vWP.y);
    vec3 E=a.rgb*vis;
    vec3 Lv=normalize((viewMatrix*vec4(L,0.)).xyz);
    directLight.direction=Lv;directLight.color=E*(.35+.65*coh)*2.2;directLight.visible=true;
    RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
    float wrap=.5+.5*dot(wn,normalize(vec3(L.x,L.y+.6,L.z)));
    reflectedLight.indirectDiffuse+=E*wrap*(.42+.4*(1.-coh))*material.diffuseColor*RECIPROCAL_PI*1.6;
  }
  vec4 oc=texture2D(uOcc,wuv(vWP.xz+wn.xz*.4));float inside=oc.g*(1.-smoothstep(2.75,2.95,vWP.y));
  float k=mix(1.,uIndoor,inside);reflectedLight.indirectDiffuse*=1.;irrK=k;
}`
const SURFACE=/*glsl*/`
{ vec3 wnS=inverseTransformDirection(normal,viewMatrix);float up=smoothstep(.55,.9,wnS.y);
  #ifdef G_PAINT
  float grd=up*(1.-smoothstep(.55,.75,vWP.y));
  if(grd>0.){vec2 pu=wuv(vWP.xz);vec4 pt=texture2D(uPaint,pu);float n=texture2D(uNoise,vWP.xz*.9).r;
    #ifndef G_SCAR
    {float sa=texture2D(uScar,pu).a;diffuseColor.rgb*=1.-.82*smoothstep(.25,.85,sa+(n-.5)*.4)*grd;}
    #endif
    #ifdef G_SCAR
    {vec2 q=vWP.xz;vec4 sc=texture2D(uScar,pu);
     #ifdef G_HOUSE
     if(sc.r>.062&&vHouse<30.5&&vWP.y<.3)discard;
     #endif
     if(sc.g+sc.b+sc.a>.03){vec4 m1=texture2D(uNoise,q*1.9),m2=texture2D(uNoise,vec2(q.x*.36-q.y*.93,q.x*.93+q.y*.36)*.8+.3);sc=texture2D(uScar,wuv(q+(vec2(m1.b,m2.b)-.5)*.11));float hard=gL>1.5&&gL<4.5||gL>18.5&&gL<19.5?0.:1.;
      vec3 dc=mix(vec3(.128,.088,.055),gL<1.5?vec3(.215,.205,.188):vec3(.33,.315,.29),hard);
      // powder over everything near the hole, then crumbs and lumps, each with a shadow side
      float du=smoothstep(.02,.62,sc.g+(m1.r*.5+m2.r*.5-.5)*.34);diffuseColor.rgb=mix(diffuseColor.rgb,dc*(.55+.75*m2.b),du*mix(.86,.66,hard)*grd);vec2 tl=vec2(.5);float cv=du*.5;
      if(sc.g>.035){vec2 r1=vec2(q.x*.8+q.y*.6,q.y*.8-q.x*.6);vec3 B=stones(r1*11.+m1.rg),A=stones(q*4.6+m2.rg*.8);float g=sc.g;vec3 st=mix(vec3(.115,.077,.048),gL<1.5?vec3(.058,.056,.054):vec3(.17,.163,.15),hard);
        if(B.y<g*.72-.05){float e=smoothstep(.03,.17,B.x);diffuseColor.rgb=mix(diffuseColor.rgb*.5,mix(st,dc,.22)*(.55+.7*B.z),e*grd);tl=mix(tl,vec2(B.z,B.y/(g*.72)),e);cv=max(cv,e);}
        if(A.y<g*.55-.12){float e=smoothstep(.03,.11,A.x);diffuseColor.rgb=mix(diffuseColor.rgb*.32,st*(.6+.9*A.z),e*grd);tl=mix(tl,vec2(A.z,A.y/(g*.62)),e);cv=max(cv,e);}}
      float ck=smoothstep(.62,.84,sc.b+(m1.b-.5)*.30)*hard,lp=smoothstep(.40,.62,sc.b+(m1.b-.5)*.30)*(1.-ck)*hard;diffuseColor.rgb=mix(diffuseColor.rgb*(1.+.35*lp),vec3(.006),ck*.93*grd);
      float ch=smoothstep(.10,.62,sc.a+(m1.r*.5+m2.b*.5-.5)*.42*(1.-sc.a*.6))*grd;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.0092,.0080,.0073)*(.6+.9*m2.r),ch*.95);
      cv=max(cv,ch)*grd;roughnessFactor=mix(roughnessFactor,.96,cv);gHard*=1.-.6*cv;gSpec*=1.-.6*cv;normal=normalize(normal+(viewMatrix*vec4((tl.x-.5)*.8,0.,(tl.y-.5)*.8,0.)).xyz*grd);}}
    #endif
    if(pt.a>.02){vec4 q1=texture2D(uNoise,vec2(vWP.x*.8+vWP.z*.6,vWP.z*.8-vWP.x*.6)*.43),q2=texture2D(uNoise,vec2(vWP.x*.36-vWP.z*.93,vWP.x*.93+vWP.z*.36)*.29+.4);float g=q1.r*.6+q2.r*.4,cv=smoothstep(.62,.26,g-pt.a*.5+.16)*pt.a,gr=smoothstep(.60,.70,q1.b*.55+q2.b*.45+pt.a*.06)*pt.a;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.285,.26)*(.62+.6*q1.b),cv*grd*.78);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.39,.35)*(.5+q2.r),gr*grd*.8);roughnessFactor=mix(roughnessFactor,.96,max(cv,gr)*grd);}
    float sc=pt.b*grd;diffuseColor.rgb*=1.-.9*sc;roughnessFactor=mix(roughnessFactor,.95,sc*.7);
    // blood is a film that absorbs light: thin smears stain the ground dark red-brown, anything deep reads almost black
    if(pt.r>.012){vec4 n1=texture2D(uNoise,vWP.xz*1.7),n2=texture2D(uNoise,vWP.zx*.61+.37);vec2 wp=(vec2(n1.b,n2.b)-.5)*.10+(vec2(n1.r,n2.r)-.5)*.07;pt.r=texture2D(uPaint,wuv(vWP.xz+wp)).r;
    float nf=n1.b*.6+n2.b*.4,body=smoothstep(.20,.36,pt.r+(nf-.5)*.20),mist=smoothstep(.60,.70,n1.b*.55+n2.b*.45+pt.r*.42)*smoothstep(.02,.14,pt.r)*.8;float bl=max(body,mist)*grd;
    if(bl>.004){float fresh=1.-smoothstep(.0,.16,uNow-pt.g);float d=body*(.22+1.1*smoothstep(.28,.95,pt.r))*(.75+.5*n)+mist*.35;float thick=smoothstep(.35,1.05,d),rim=body*(1.-smoothstep(.30,.46,pt.r+(nf-.5)*.2));
      d+=rim*.22*(1.-fresh);vec3 tr=exp(-d*mix(vec3(2.6,4.4,4.9),vec3(2.5,6.4,7.2),fresh));vec3 deep=mix(vec3(.0105,.0036,.0026),vec3(.0125,.0011,.0009),fresh);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*tr+deep*(1.-tr.g),bl);
      roughnessFactor=mix(roughnessFactor,mix(.62,.17,fresh*thick),bl*.92);gSpec=mix(gSpec,.45,bl*thick);
      vec2 e=vec2(.03,0.);float gx=texture2D(uPaint,wuv(vWP.xz+e.xy)).r-texture2D(uPaint,wuv(vWP.xz-e.xy)).r,gz=texture2D(uPaint,wuv(vWP.xz+e.yx)).r-texture2D(uPaint,wuv(vWP.xz-e.yx)).r;
      vec3 bn=normalize(vec3(-gx*.9,1.,-gz*.9));normal=normalize(mix(normal,(viewMatrix*vec4(bn,0.)).xyz,bl*.85*thick));
    }}}
  #endif
  #ifndef G_NOWET
  float outd=1.-texture2D(uOcc,wuv(vWP.xz)).g*(1.-smoothstep(2.75,2.95,vWP.y));gWet=uWet*outd;
  if(gWet>.01){float w=gWet*(.35+.65*up);diffuseColor.rgb*=1.-.42*w*step(metalnessFactor,.5);roughnessFactor*=1.-.52*w*gHard;
    #ifdef G_SSR
    float pn=texture2D(uNoise,vWP.xz*.052).g*.62+texture2D(uNoise,vWP.xz*.21).r*.38;vec4 mk=texture2D(uMask,wuv(vWP.xz));
    gPud=smoothstep(.70-.13*gWet-.24*mk.a,.755-.12*gWet-.24*mk.a,pn)*up*smoothstep(.2,.6,gWet)*gHard;
    if(gPud>0.){float t=uTime*1.6;vec2 rp=vec2(0.);
      for(int i=0;i<2;i++){vec2 c=vWP.xz*(2.3+float(i)*1.7);vec2 id=floor(c),f=fract(c)-.5;float r0=fract(sin(dot(id+float(i)*17.,vec2(127.1,311.7)))*43758.5);float ph=fract(t*.55+r0);float rr=length(f);float ring=sin((rr-ph*.5)*52.)*smoothstep(.09,.0,abs(rr-ph*.5))*(1.-ph);rp+=normalize(f+1e-4)*ring*.16*uRain;}
      diffuseColor.rgb*=1.-.38*gPud;{float cl=texture2D(uNoise,vWP.xz*.011+uTime*.0011).g;totalEmissiveRadiance+=uSkyCol*(.35+1.9*smoothstep(.35,.8,cl))*gPud*.55;}roughnessFactor=mix(roughnessFactor,.045,gPud);vec3 pn3=normalize(vec3(rp.x,1.,rp.y));normal=normalize(mix(normal,(viewMatrix*vec4(pn3,0.)).xyz,gPud*.97));}
    #endif
  }
  #endif
}`
const SSR=/*glsl*/`
#ifdef G_SSR
if(gPud>.15&&uSSR>.5){vec3 wn=inverseTransformDirection(normal,viewMatrix),V=normalize(vWP-uCam),R=reflect(V,wn);float st=.35;vec3 p=vWP+R*.15;vec4 hit=vec4(0.);float jit=ign(gl_FragCoord.xy);p+=R*st*jit;
  for(int i=0;i<16;i++){p+=R*st;st*=1.22;vec4 c=uPrevVP*vec4(p,1.);vec2 s=c.xy/c.w*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)break;float z=c.z/c.w*.5+.5;float sd=texture2D(uPrevD,s).r;float dl=z-sd;if(dl>0.&&dl<.012){hit=vec4(min(texture2D(uPrevC,s).rgb,vec3(6.)),1.);vec2 ed=smoothstep(vec2(0.),vec2(.08),s)*smoothstep(vec2(0.),vec2(.08),1.-s);hit.a=ed.x*ed.y;break;}}
  float fr=.03+.97*pow(1.-max(0.,dot(-V,wn)),5.);outgoingLight+=hit.rgb*hit.a*min(1.,fr*3.2+.05)*gPud;}
#endif`

// opts: {layers,house,tall,paint,ssr,crowd,wind,wear,nowet,fragSurface,vertHead,vertMain}
export function patch(mat,o={}){
  const d=mat.defines=mat.defines||{}
  if(o.layers)d.G_LAYERS=1;if(o.house)d.G_HOUSE=1;if(o.tall)d.G_TALL=1;if(o.car)d.G_CAR=1;if(o.paint)d.G_PAINT=1;if(o.ssr)d.G_SSR=1;if(o.crowd)d.G_CROWD=1;if(o.nowet)d.G_NOWET=1;if(o.wind)d.G_WIND=1;if(o.scar)d.G_SCAR=1
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,U,o.uniforms||{})
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
varying vec3 vWP;uniform float uTime;uniform vec3 uWind;uniform vec4 uBend[12];
#ifdef G_HOUSE
attribute float aHouse;varying float vHouse;
#endif
#ifdef G_LAYERS
attribute float aLayer;varying vec3 vLay;varying vec2 vTUv;
#endif
${o.vertHead||''}`)
    .replace('#include <begin_vertex>',`#include <begin_vertex>
#ifdef G_HOUSE
vHouse=aHouse;
#endif
#ifdef G_LAYERS
vLay=vec3(aLayer,0.,0.);vTUv=uv;
#endif
${o.vertMain||''}`)
    .replace('#include <project_vertex>',`#include <project_vertex>
{vec4 w=vec4(transformed,1.);
#ifdef USE_BATCHING
w=batchingMatrix*w;
#endif
#ifdef USE_INSTANCING
w=instanceMatrix*w;
#endif
vWP=(modelMatrix*w).xyz;}`)
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uRain;float gHard=1.;'+FRAG_HEAD+(o.fragHead||''))
    .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nocclusionCut();')
    .replace('#include <map_fragment>',o.fragMap||'#include <map_fragment>')
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+(o.fragSurface||'')+SURFACE)
    .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.specularColor*=gSpec;')
    .replace('#include <lights_fragment_end>',`float irrK=1.;${LF_LIGHT}
#if defined( RE_IndirectDiffuse )
irradiance*=irrK;iblIrradiance*=irrK;
#endif
#if defined( RE_IndirectSpecular )
radiance*=irrK;
#endif
#include <lights_fragment_end>`)
    .replace('#include <opaque_fragment>',SSR+'\n'+(o.fragOut||'')+'\noutgoingLight=dot(outgoingLight,vec3(1.))<1e6?min(outgoingLight,vec3(30.)):vec3(0.);\n#include <opaque_fragment>')
    if(o.layers)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{vec3 nn=texture(uNrm,vec3(gUv*(gL<.5?.83:1.),max(gL,1.))).xyz;vec2 nxy=(nn.xy*2.-1.)*gNs;normal=normalize(tframe(-vViewPosition,normal,gUv)*vec3(nxy,sqrt(max(.05,1.-dot(nxy,nxy)))));if(!(dot(normal,normal)>.5))normal=nonPerturbedNormal;roughnessFactor=clamp(nn.z*gRk,.04,1.);}`)
    if(o.post)o.post(s)
  }
  mat.customProgramCacheKey=()=>JSON.stringify(d)+(o.key||'')
  return mat
}
U.uRain={value:0}

// the one material nearly all static world geometry uses: texture-array layers chosen per vertex, tinted per vertex
export function worldMaterial(alb,nrm,o={}){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,side:o.house?THREE.DoubleSide:THREE.FrontSide})
  return patch(m,{layers:true,paint:true,scar:!!(o.ground||o.house),ssr:!!o.ground,house:o.house,tall:o.tall,uniforms:{uAlb:{value:alb},uNrm:{value:nrm},uPower:U.uPower},key:(o.house?'H':'')+(o.ground?'G':'')+(o.tall?'T':'')+(o.sign?'S'+o.sign:'')+(o.goods?'W'+o.goods:''),
  // loose goods: the sheet has eight of everything side by side, and each piece takes the next. What is printed keeps its own colours
  vertMain:o.goods?`if(aLayer>${o.goods-.5}){vTUv.x+=float(gl_InstanceID&7)*.125;vColor.rgb=color.rgb*(.74+.26*fract(float(gl_InstanceID)*.618));}`:'',
  fragHead:`float gL;vec2 gUv;float gNs=1.,gRk=1.;${o.sign?'uniform float uPower;':''}`,
  fragMap:/*glsl*/`
  gL=floor(vLay.x+.5);gUv=vTUv;vec4 tx=texture(uAlb,vec3(gUv,gL));
  vec4 mac=texture2D(uNoise,vWP.xz*.031);
  ${o.ground?/*glsl*/`
  if(gL<1.5){ // road: second scale + cracks + oil
    vec3 t2=texture(uAlb,vec3(gUv*.37+.3,1.)).rgb;tx.rgb=mix(tx.rgb,mix(t2,texture(uAlb,vec3(gUv*.83,1.)).rgb,.5),.85);tx.rgb*=.78+.5*mac.g;float seal=smoothstep(.012,.0,abs(texture2D(uNoise,vWP.xz*.045).r-.5)*.25);tx.rgb*=1.-.55*seal;gHard=1.;gNs=.5;
  }else if(gL<4.5){ // lawn: worn patches and leaf litter from the mask map
    vec4 mk=texture2D(uMask,wuv(vWP.xz));vec3 g2=texture(uAlb,vec3(gUv*.31,2.)).rgb;tx.rgb=mix(tx.rgb,g2,.4)*(.62+.8*mac.r);
    float n=texture2D(uNoise,vWP.xz*.6).r;float wear=smoothstep(.35,.75,mk.g*1.1+(n-.5)*.7+(mac.b-.5)*.5);tx.rgb=mix(tx.rgb,texture(uAlb,vec3(gUv*.8,4.)).rgb*.8,wear);
    float lit=smoothstep(.25,.7,mk.r+(n-.5)*.6);tx.rgb=mix(tx.rgb,texture(uAlb,vec3(gUv*.7,3.)).rgb*1.15,lit);gHard=.12+.6*wear;gSpec=.16+.4*wear;gNs=.55;gRk=1.7-.6*wear;tx.rgb*=1.5;
  }else{tx.rgb*=.74+.52*mac.g;gHard=.8;}
  `:`tx.rgb*=.86+.28*mac.g;`}
  ${o.sign?`if(gL>${o.sign-.5}&&tx.a<.5)discard;`:''}
  ${o.house?`if(!gl_FrontFacing){tx.rgb=vec3(.012,.012,.014);gNs=0.;}`:''}
  diffuseColor*=vec4(tx.rgb,1.);`,
  fragSurface:o.sign?`if(gL>${o.sign-.5}){float gl=max(0.,vColor.r-1.);diffuseColor.rgb/=max(1.,vColor.r)*(1.+.9*smoothstep(1.1,2.2,gl));totalEmissiveRadiance+=tx.rgb*tx.rgb*gl*uPower;}`:'',
  fragOut:o.house?`if(!gl_FrontFacing)outgoingLight=vec3(.0035,.004,.005);`:''})
}
// props loaded from GLB files
export function propMaterial(src,o={}){const m=src.isMeshStandardMaterial?src:new THREE.MeshStandardMaterial();m.envMapIntensity=1;return patch(m,{tall:o.tall!==false,paint:false,...o})}
