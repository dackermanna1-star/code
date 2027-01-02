// The building itself: wallpaper, carpet, suspended ceiling, trims. One uber-shader with world-space ageing and damage.
import * as THREE from '../../vendor/three.module.js';
import { COMMON, LIGHTS } from './glsl.js';

const VERT = `precision highp float; precision highp int;
in vec3 position, normal; in vec2 aUv, aLm; in vec4 aMat, aWall; uniform mat4 modelViewMatrix, projectionMatrix; uniform vec3 uOrg;
out vec3 vP, vN; out vec2 vU, vL; flat out vec4 vM; out vec4 vW; invariant gl_Position;
void main(){ vP=position+uOrg; vN=normal; vU=aUv; vL=aLm; vM=aMat; vW=aWall; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

const FRAG = `
${COMMON}
in vec3 vP, vN; in vec2 vU, vL; flat in vec4 vM; in vec4 vW;
uniform sampler3D uDmg;
vec4 dmg(vec3 p){ return textureLod(uDmg,p/vec3(76.8,6.4,76.8),0.); }
// how much of the sheet is left: >0 hole
float holeField(vec3 p, float r){ vec2 q=abs(vN.y)>.5?p.xz:vec2(dot(p.xz,vec2(vN.z,-vN.x)),p.y); float n=texture(uNoise,q*.55).r+.5*texture(uNoise,q*1.9).g; return r-.56+(n-.75)*.34; }
#ifdef CEIL
ivec2 cellOf(vec2 p){ ivec2 c=ivec2(floor(p/.6)); return ivec2(c.x&511,c.y&511); }
#endif
#ifndef PREPASS
${LIGHTS}
uniform sampler2DArray uAlb, uNrm; uniform sampler2D uLm, uLd; uniform vec2 uFlick;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oN;
#else
out vec4 oC;
#endif
float h11(vec2 p){ p=fract(p*vec2(.1031,.1030)+.00113); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }

void main(){
  int kind=int(vM.y+.5); vec3 N=normalize(vN); float front=1.;
#ifdef CEIL
  vec2 tc=vP.xz/.6, tf=fract(tc); vec2 eg=min(tf,1.-tf)*.6; float bar=min(eg.x,eg.y); vec4 ts=texelFetch(uTile,cellOf(vP.xz),0); int st=int(ts.r*255.+.5);
  if(kind==2){ if(st==2) discard; if(st==1 && bar>.0125) discard; if(st>=3 && bar>.0125){} }
  vec4 dc=dmg(vP-vec3(0.,.02,0.)); if(kind==2 && dc.r>.75 && holeField(vP,dc.r)>.12) discard;
#endif
#ifdef HOLES
  vec4 dm=dmg(vP-N*vW.x); float hf=holeField(vP,dm.r); if(kind==3) hf+=.1;
  if(hf>0.) discard; if(!gl_FrontFacing){ N=-N; front=0.; }
#endif
#ifdef PREPASS
  oC=vec4(1.);
#else
  vec3 V=uCam-vP; float dist=length(V); V/=dist; float lod=dist;
  vec3 T=abs(N.y)>.5?vec3(1.,0.,0.):vec3(vN.z,0.,-vN.x),B=abs(N.y)>.5?vec3(0.,0.,1.):vec3(0.,1.,0.);
  float dec=vM.z, damp=vM.w; int lay=int(vM.x+.5); float near=1.-smoothstep(30.,37.,dist); vec4 ds=dmg(vP+N*.09)*near;
  vec4 nA=texture(uNoise,vP.xz*.021+vP.y*.013+vec2(vN.x,vN.z)*.37), nB=texture(uNoise,(abs(N.y)>.5?vP.xz:vU)*.17), nC=texture(uNoise,(abs(N.y)>.5?vP.xz:vU)*1.13);
  vec2 uv=vU; float sc=1./1.06; vec3 alb; vec4 nr; float rough, cav, met=0., emis=0.; vec2 g; float gy=0.; vec3 add=vec3(0.);
#ifdef CEIL
  if(kind==2){ // ---------------- suspended ceiling
    vec2 id=floor(tc); float rnd=h11(id),r2=h11(id+17.3); vec2 q=tf; if(rnd>.5) q=q.yx; if(r2>.5) q.x=1.-q.x; vec2 tu=(q+floor(vec2(rnd,r2)*2.))*.5; 
    vec4 a=textureGrad(uAlb,vec3(tu,lay),dFdx(tc)*.5,dFdy(tc)*.5); nr=textureGrad(uNrm,vec3(tu,lay),dFdx(tc)*.5,dFdy(tc)*.5); alb=pow(a.rgb,vec3(2.2)); rough=nr.z; cav=nr.w; g=(nr.xy-.5)*1.3;
    alb*=.9+.2*h11(id+5.); alb*=mix(vec3(1.),vec3(1.,.95,.8),clamp(dec*.8+(nA.r-.5)*1.5,0.,1.));
    // tile edges: reveal + shadow line; slight sag
    float e=.0125; float rv=smoothstep(e+.011,e,bar); vec2 sgn=vec2(tf.x<.5?-1.:1.,tf.y<.5?-1.:1.); vec2 ed=eg.x<eg.y?vec2(sgn.x,0.):vec2(0.,sgn.y); g+=ed*rv*.9; cav*=1.-.55*rv;
    // water rings
    float stn=dec*.75+damp*.55; float w=nB.r*.62+nA.g*.55+(r2-.5)*.3; float lim=1.02-stn*.5; float in1=smoothstep(lim,lim+.03,w),ring=in1*(1.-smoothstep(lim+.03,lim+.13,w)); alb=mix(alb,alb*vec3(.72,.56,.33),in1*.55); alb=mix(alb,alb*vec3(.45,.3,.15),ring*.8);
    alb*=1.-.35*smoothstep(.55,.8,nC.r)*dec;
    if(bar<e){ float m=smoothstep(e,e-.003,bar); alb=mix(alb,vec3(.66,.63,.52)*(1.-dec*.5*smoothstep(.4,.7,nC.g)),m); alb=mix(alb,vec3(.3,.16,.07),m*smoothstep(.72-.25*dec,.9-.2*dec,nC.g+.15*nB.g)*.8); rough=mix(rough,.42,m); cav=mix(cav,1.,m); g*=1.-m; }
  } else
#endif
  { float s=lay==12?1./2.4:lay==8?1./1.2:lay==6||lay==7?1.:lay>=13?1./.8:sc; if(lay==13) uv=uv.yx; vec2 tu=uv*s; vec4 a=texture(uAlb,vec3(tu,lay)); nr=texture(uNrm,vec3(tu,lay)); 
    alb=pow(a.rgb,vec3(2.2)); rough=nr.z; cav=nr.w; g=(nr.xy-.5)*2.; if(lay==13) g=g.yx;
    if(kind==0||kind==3){ // ---------------- walls
      float H=vW.y,y=vP.y,top=H-y; float strip=uv.x/.53,sid=floor(strip),sf=fract(strip),seam=min(sf,1.-sf)*.53;
      float tone=(h11(vec2(sid,3.))-.5)*.05; if(kind==0&&lay<5){ alb*=1.+tone*2.; float sm=smoothstep(.0035,.0008,seam); alb*=1.-.3*sm; cav*=1.-.3*sm; g.x+=(sf<.5?1.:-1.)*smoothstep(.006,.001,seam)*.35; }
      // overall fading: broad and slow, warmer where smoke and hands have been
      alb*=mix(vec3(1.03,1.02,1.),vec3(.9,.86,.72),smoothstep(.35,.75,nA.r*.7+nB.r*.3)*(.35+.65*dec)); alb*=.95+.12*nB.g;
      float grime=exp(-y*6.)*.5+exp(-y*1.6)*.16+exp(-top*5.)*.12; grime*=(.35+dec)*(.55+.9*nB.r); alb*=1.-clamp(grime,0.,.75)*vec3(.72,.8,.95);
      if(kind==0){
        float sx=texture(uNoise,vec2(uv.x*.9,.37+floor(y*.0))).r, run=texture(uNoise,vec2(uv.x*2.3,y*.11+sx)).r; float wet=clamp(dec*.7+damp*.6-.12,0.,1.);
        float col=smoothstep(.62-.22*wet,.82-.2*wet,texture(uNoise,vec2(uv.x*.23,.11)).r*.6+sx*.5); float len=mix(.35,1.6,sx)*wet*1.5; float dr=col*smoothstep(len+.3,len*.2,top+run*.5)*smoothstep(.25,.6,run+.15); alb*=mix(vec3(1.),vec3(.62,.47,.27),clamp(dr*wet*1.3,0.,.85)); 
        float tide=smoothstep(.03,.0,abs(y-(.16+.2*nA.g+.1*nB.r)*(.3+damp*1.6)))*damp; float below=step(y,(.16+.2*nA.g+.1*nB.r)*(.3+damp*1.6))*damp; alb*=1.-tide*vec3(.3,.42,.6)*.8; alb*=1.-below*vec3(.14,.2,.34);
        if(lay<5){ // peeling along seams and bubbles in the paste
          float pk=clamp(dec*1.15+damp*.45-.25,0.,1.); float pf=texture(uNoise,uv*.31+2.7).r+.35*(texture(uNoise,uv*1.3).g-.5)-seam*1.1*(1.-pk*.6)+.25*smoothstep(.5,.0,top)*pk; float th=.94-.38*pk; float pl=smoothstep(th,th+.012,pf); float lip=smoothstep(th-.05,th,pf)*(1.-pl);
          if(pk>.01){ vec3 gy2=pow(texture(uAlb,vec3(uv,11.)).rgb,vec3(2.2)); vec4 gn=texture(uNrm,vec3(uv,11.)); alb=mix(alb,gy2*vec3(.86,.76,.58),pl); g=mix(g,(gn.xy-.5)*2.,pl); rough=mix(rough,.96,pl); alb*=1.-.45*smoothstep(th+.05,th+.012,pf)*pl; alb*=1.+.18*lip; g+=vec2(dFdx(pf),dFdy(pf))*0.; cav*=1.-.3*pl*smoothstep(th+.04,th,pf); }
          float bub=smoothstep(.5,.75,nB.a)*pk; g+=(vec2(nC.r,nC.g)-.5)*bub*.8; }
      } else { alb*=1.-.25*dec*nC.r; float sc2=smoothstep(.6,.9,nC.g+.3*nB.b*dec); alb*=1.-.4*sc2; }
    } else if(kind==1){ // ---------------- floors
      bool soft=lay!=8; float soil=nA.r*.6+nB.r*.5; alb*=mix(1.06,.72,smoothstep(.42,.72,soil)*(.5+.7*dec)); alb*=mix(vec3(1.),vec3(.8,.72,.55),smoothstep(.62,.9,nA.b*.5+nC.r*.55)*.5); alb*=.93+.14*nC.g;
      if(soft){ float seam=abs(fract(vP.x/3.66)-.5)*3.66; alb*=1.-.22*smoothstep(.006,.001,1.83-seam); float fz=pow(1.-max(0.,dot(N,V)),3.); alb*=1.+.25*fz; g*=1.-.6*smoothstep(3.,14.,dist); }
      float w=clamp(damp*1.1-.25,0.,1.); float wet=smoothstep(.72-.3*w,.86-.3*w,nA.r*.55+nB.r*.55)*step(.01,w)*.85; wet=clamp(wet+smoothstep(.22,.5,ds.b+(nC.r-.5)*.25)*1.15,0.,1.);
      float pud=smoothstep(.62,.9,wet+ds.b*.4-.35*(a.a-.4)+(nB.r-.5)*.4)*(soft?.9:1.); alb*=mix(1.,soft?.42:.75,wet); alb*=mix(vec3(1.),vec3(.8,.86,.7),pud*.5); rough=mix(rough,soft?.5:.14,wet*.8); rough=mix(rough,.055,pud); g*=1.-.93*pud; cav=mix(cav,1.,pud*.8); gy=pud;
    } else { alb*=.5; }
  }
  // ---------------- damage: cracks, torn facing, exposed core, burning
  vec3 fx=vec3(0.);
  if(dot(ds,vec4(1.))>.004){ vec2 q=abs(N.y)>.5?vP.xz:vU; float hn=texture(uNoise,q*.55).r+.5*texture(uNoise,q*1.9).g; float s=ds.r+(hn-.75)*.34;
#ifdef HOLES
    s=max(s,hf+.56);
#endif
    float cr=smoothstep(.07,.0,abs(texture(uNoise,q*.42).r-.5+.12*(texture(uNoise,q*2.1).g-.5))*3.)*smoothstep(.06,.24,s)*(1.-smoothstep(.4,.46,s)); alb*=1.-.75*cr; cav*=1.-.5*cr;
    if(kind!=2){ float ex=smoothstep(.3,.325,s)*smoothstep(.02,.1,ds.r), core=smoothstep(.43,.455,s)*step(.05,ds.r); int un=kind==1?12:11; vec3 ga=pow(texture(uAlb,vec3(q,un)).rgb,vec3(2.2)); vec4 gn=texture(uNrm,vec3(q,un)); vec3 pap=kind==1?ga*.7:ga*vec3(.62,.5,.36); alb=mix(alb,pap,ex); alb=mix(alb,ga,core); g=mix(g,(gn.xy-.5)*3.,ex); rough=mix(rough,.95,ex); alb*=1.-.5*smoothstep(.345,.325,s)*ex; alb*=1.+.35*smoothstep(.27,.3,s)*(1.-ex)*smoothstep(.02,.1,ds.r); }
    float b=ds.g+(hn-.75)*.3*smoothstep(.0,.2,ds.g); float br=smoothstep(.03,.28,b),bl=smoothstep(.2,.55,b),ash=smoothstep(.72,.95,b+(nC.r-.5)*.5); alb=mix(alb,alb*vec3(.55,.34,.16),br); vec3 ch=vec3(.011,.0095,.0085)*(.6+1.3*nC.g)*(1.+2.*smoothstep(.5,.7,nC.a)); alb=mix(alb,ch,bl); alb=mix(alb,vec3(.16,.155,.15)*(.6+.8*nC.r),ash*.45); rough=mix(rough,.82,bl); float al=texture(uNoise,q*3.1).a; g+=(vec2(nC.a,al)-.5)*bl*1.6; cav*=1.-.4*bl*(1.-al);
    float ht=ds.a; if(ht>.01){ float pu=.55+.45*sin(uTime*3.+hn*19.+nC.r*9.); float ember=smoothstep(.5,.15,abs(b-.3)*2.)+.6*smoothstep(.62,.78,nC.a+.2*al)*bl; fx+=blackbody(clamp(ht*1.15*pu+.1,0.,1.1))*ember*ht*7.; }
  }
#ifdef HOLES
  if(front<.5){ vec3 ga=pow(texture(uAlb,vec3(vU,11.)).rgb,vec3(2.2)); alb=ga*vec3(.5,.41,.3); g=vec2(0.); rough=.95; } // back of the board, inside the cavity
  else { float rim=smoothstep(-.06,-.0,hf); alb=mix(alb,vec3(.62,.6,.54)*(.7+.6*nC.r),rim*(1.-smoothstep(.2,.5,ds.g))); cav*=1.-.25*rim; }
#endif
  float gk=(kind==1?.8:.75)*mix(1.,.55,smoothstep(4.,22.,dist)); vec3 n=normalize(N+(T*g.x+B*g.y)*gk);
  // ---------------- light
  vec4 lm=textureLod(uLm,vL,0.); vec4 ld=textureLod(uLd,vL,0.); vec3 E=lm.rgb+lm.a*uFlick.x*vec3(1.,.97,.74); vec3 L=normalize(ld.xyz*2.-1.+1e-4); float r=clamp((dot(n,L)+.35)/max(.3,dot(N,L)+.35),0.,1.7); E*=mix(1.,r,ld.w*.85);
#ifdef HOLES
  if(front<.5) E*=.22;
#endif
  float oc=dist<17.&&kind!=2&&kind!=4?overhead(vP,N):1.; oc=mix(oc,1.,smoothstep(12.,17.,dist)); E*=oc; if(kind==4) E*=.06;
  vec3 f0=vec3(.04), D=vec3(0.), S=vec3(0.); dynLights(vP,n,N,V,rough,f0,D,S);
  float nv=max(0.,dot(n,V)),F=.04+.96*pow(1.-nv,5.)*(1.-rough*.9)*(1.-rough*.4); vec3 sp=vec3(0.); if(rough<.62&&kind!=2&&dist<26.) sp+=lampSpec(vP,n,V,rough,vW.y)*F*oc; sp+=E*F*.5*(1.-rough*.6);
  vec3 c=alb*(E+D)*cav+sp+S*cav+fx; oC=vec4(c,1.); oN=vec4(n*.5+.5,rough);
#endif
}`;

export function surfaceMaterials(shared, per) {
  const mk = (defs, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, defines: defs, uniforms: { ...shared, ...per }, ...o });
  const set = (defs, side) => ({
    main: mk(defs, { side, depthFunc: THREE.EqualDepth, depthWrite: false }),
    pre: mk({ ...defs, PREPASS: 1 }, { side, colorWrite: false }),
  });
  return { solid: set({}, THREE.FrontSide), ceil: set({ CEIL: 1 }, THREE.FrontSide), holes: set({ HOLES: 1 }, THREE.DoubleSide) };
}
