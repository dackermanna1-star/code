import * as THREE from 'three';
import { U, patch } from '../shared';
import { RNG } from '../../core/math';

/** Slots of the per-car light level array. */
export const LT = { low: 0, park: 1, tail: 2, brake: 3, turnL: 4, turnR: 5, reverse: 6, police: 7, cabin: 8, screen: 9 } as const;
export interface CarUniforms {
  uPaint: { value: THREE.Color }; uPaint2: { value: THREE.Vector4 }; uPart: { value: THREE.Matrix4[] }; uLt: { value: Float32Array }; uBrk: { value: THREE.Vector4 }; uScr: { value: THREE.Vector4 }; uCar: { value: THREE.Vector4 }; uLiv: { value: THREE.Vector4 }; uDirt: { value: number }; uPane: { value: Float32Array }; uSeed: { value: number }; uPlateN: { value: number }; uCols: { value: THREE.Color[] }; [k: string]: THREE.IUniform;
}
export const LIVERY = { value: null as THREE.Texture | null };
export function newCarUniforms(): CarUniforms {
  return { uPaint: { value: new THREE.Color(0.5, 0.05, 0.05) }, uPaint2: { value: new THREE.Vector4(0.35, 0.4, 1, 0) }, uPart: { value: Array.from({ length: 14 }, () => new THREE.Matrix4()) }, uLt: { value: new Float32Array(10) }, uBrk: { value: new THREE.Vector4() }, uScr: { value: new THREE.Vector4() }, uCar: { value: new THREE.Vector4(2.3, 4.8, 1.4, 0.95) }, uLiv: { value: new THREE.Vector4() }, uDirt: { value: 0.25 }, uPane: { value: new Float32Array(7) }, uSeed: { value: 1 }, uPlateN: { value: 0 }, uCols: { value: [new THREE.Color(0x6a6e74), new THREE.Color(0xb01512), new THREE.Color(0x1c1d20)] } };
}

const FRAG_PARS = /* glsl */ `
uniform vec3 uPaint,uCols[3]; uniform vec4 uPaint2,uBrk,uScr,uCar,uLiv; uniform float uLt[10],uDirt,uSeed,uPlateN,uProbeK; uniform sampler2D uLivery; uniform samplerCube uProbe;
flat varying vec4 vInfo; varying vec3 vL,vLN; varying vec2 vUvC; varying float vDmg; float cC,cCR; vec3 cE; float cM,cR; vec3 cP;
#ifdef PARKED
varying vec3 vPaintI;
#endif
#ifdef WHEEL
varying vec4 vWh;
#endif
float n3(vec3 p){ return texture(uNoise,p.xy*.5+p.z*vec2(.37,.17)).r*.6+texture(uNoise,p.yz*.5+p.x*vec2(.21,.43)).g*.4; }
float copFlash(float side,float mod){ float t=uTime*1.35+uSeed; float ph=fract(t); float a=step(fract(ph*6.),.55)*step(ph,.5), b=step(fract(ph*6.),.55)*step(.5,ph); float sel=side>0.?a:b; float alt=step(.5,fract(t*2.+mod*.5)); return sel*(.55+.45*alt); }
`;
const ALBEDO = /* glsl */ `
{ int mt=int(vInfo.x+.5); cC=0.; cCR=.05; cE=vec3(0.); cM=0.; cR=.6; vec3 c=vec3(.02); float ao=vInfo.w; float sd=vL.x>0.?1.:-1.;
  float hB=sd>0.?uBrk.x:uBrk.y, tB=sd>0.?uBrk.z:uBrk.w; vec3 paint=uPaint;
  #ifdef PARKED
  paint=vPaintI;
  #endif
  float dist=length(cameraPosition-vWPos);
  if(mt==0||mt==28){
    c=paint; cM=uPaint2.x; cR=uPaint2.y; cC=uPaint2.z; cCR=.035;
    if(mt==28){ c=vec3(.82,.81,.78); cM=0.; cR=.45; cC=.3; if(vInfo.z<.5){ vec2 u=vec2(vL.x>0.?vUvC.x:vUvC.x,vUvC.y); vec4 L=texture2D(uLivery,vec2(u.x*.5+fract(uSeed*.5)*.0,.0039+u.y*.246)); c=mix(c,L.rgb,L.a); } float rust=smoothstep(.62,.8,n3(vL*.8+uSeed)); c=mix(c,vec3(.35,.2,.12),rust*.4); }
    else if(uLiv.x>.5&&abs(vLN.x)>.45&&vL.y<uCar.w+.06){ // livery, projected from the side
      float u=(uLiv.y-vL.z)/(uLiv.y-uLiv.z); u=sd>0.?u:1.-u; vec2 q=vec2(.25+u*.5,vL.y/(uCar.w+.06)); if(sd<0.) q.x=.25+u*.5; q.y=q.y*.25+(uLiv.x>1.5?.5:.75); vec4 L=q.x>0.&&q.x<1.?texture2D(uLivery,vec2(q.x,clamp(q.y,.0,1.))):vec4(0.); c=mix(c,L.rgb,L.a); cM*=1.-L.a; }
    else if(uLiv.x>.5&&uLiv.x<1.5&&vLN.y>.6&&vL.y>uCar.z-.22&&uLiv.w>.5) { c=vec3(.75); cM=0.; }
    if(dist<14.&&cM>.05){ float fl=texture(uNoise,vL.xz*9.+vL.y*7.).a; c*=1.+(fl-.5)*.5*smoothstep(14.,3.,dist)*cM*2.; }
    // road film along the sills, heavier on neglected cars
    float dirt=uDirt*(smoothstep(.75,.1,vL.y)*.9+.12)*(.5+n3(vL*1.7+uSeed)); dirt=clamp(dirt*(1.-uWet*.4),0.,.85); c=mix(c,vec3(.16,.135,.105),dirt*.75); cC*=1.-dirt*.8; cR=mix(cR,.8,dirt); cM*=1.-dirt;
    // damage: scuffed clearcoat, then primer, then bare steel in the folds
    float d=vDmg; float sc=0.; float side=abs(vLN.x); sc=max(sc,(sd>0.?uScr.z:uScr.w)*smoothstep(.35,.7,side)*smoothstep(1.1,.5,vL.y)); sc=max(sc,uScr.x*smoothstep(uCar.x-.75,uCar.x-.1,vL.z)); sc=max(sc,uScr.y*smoothstep(uCar.x-uCar.y+.7,uCar.x-uCar.y+.1,vL.z));
    float streak=texture(uNoise,vec2(vL.z*.22+uSeed,vL.y*3.1+vL.x*2.)).b*.6+texture(uNoise,vec2(vL.z*.7,vL.y*9.)).a*.4; float grit=n3(vL*5.+uSeed);
    float s1=clamp(smoothstep(.62-sc*.42,.72-sc*.38,streak)*step(.02,sc)+smoothstep(.12,.5,d*(.6+grit)),0.,1.);
    float s2=clamp(smoothstep(.74-sc*.4,.82-sc*.38,streak)*step(.12,sc)+smoothstep(.55,.8,d*(.45+grit*1.1)),0.,1.);
    cC*=1.-s1*.75; cR=mix(cR,.55,s1); c=mix(c,c*.45+vec3(.05),s1*.5); vec3 steel=mix(vec3(.33,.32,.31),vec3(.55,.55,.56),grit); c=mix(c,steel,s2); cM=mix(cM,.85,s2); cR=mix(cR,.42,s2); cC*=1.-s2; c*=1.-.3*smoothstep(.2,.9,d);
  }
  else if(mt==1){ c=vec3(.022); cR=.55; float d=clamp(uDirt*smoothstep(.8,.15,vL.y),0.,1.); c=mix(c,vec3(.12,.1,.08),d*.5); }
  else if(mt==2){ c=vec3(.75,.76,.78); cM=1.; cR=.09+vDmg*.4; }
  else if(mt==3){ c=vec3(.02); cR=.88;
    #ifdef WHEEL
    float th=vUvC.x; float tr=vUvC.y; if(tr>.28&&tr<.72){ float g=step(.8,abs(fract((tr-.28)*9.)*2.-1.))+step(.78,abs(fract(th*64.+abs(tr-.5)*6.)*2.-1.)); c*=1.-.6*clamp(g,0.,1.)*smoothstep(30.,8.,dist); c+=.012; } else { float l=step(.62,fract(th*3.))*step(.12,abs(tr-.5)-.3)*step(abs(tr-.5)-.3,.155)*step(.4,fract(th*42.)); c+=l*.03; }
    c=mix(c,vec3(.09,.075,.06),uDirt*.4*(1.-uWet*.6)); cR=mix(cR,.35,uWet*.6);
    #endif
  }
  else if(mt==4){ c=uCols[2]; cR=.5; float q=smoothstep(.0,.04,abs(fract(vL.x*9.)-.5)); c*=.75+.25*q; }
  else if(mt==5){ c=vec3(.28,.29,.31); cM=.85; cR=.2; cE=vec3(.9,.95,1.)*uLt[0]*.9*(1.-hB); c*=1.-hB*.7; }
  else if(mt==17){ c=vec3(.8); cM=.4; cR=.08; float r=length(vUvC-.5); cE=(vec3(1.,.95,.86)*uLt[0]*26.+vec3(.9,.95,1.)*uLt[1]*.7)*(1.-hB); if(hB>.5){ c=vec3(.05); cR=.8; } }
  else if(mt==18){ c=vec3(.7); cR=.2; cE=vec3(.92,.97,1.)*(uLt[1]*3.4+uLt[0]*5.)*(1.-hB); }
  else if(mt==6){ vec2 u=vUvC; float cell=.7+.3*smoothstep(.35,.5,abs(fract(u.x*14.)-.5)); float rim=smoothstep(.0,.14,u.y)*smoothstep(1.,.86,u.y); float bar=smoothstep(.34,.42,u.y)*smoothstep(.72,.64,u.y); c=vec3(.2,.006,.008)*cell; cR=.12; cC=1.; float on=(uLt[2]*(.16+.6*(1.-rim))+uLt[3]*(.7+1.7*bar))*cell; float tn=(sd>0.?uLt[4]:uLt[5]); cE=vec3(1.,.012,.008)*on*1.9; cE+=vec3(1.,.07,.01)*tn*3.*step(u.x,.45)*rim; cE*=1.-tB; if(tB>.5){ float g=step(.42,n3(vL*7.)); c=mix(vec3(.03),c,g); cC=g; cR=.6; } }
  else if(mt==7){ c=vec3(.45,.17,.02); cR=.25; cE=vec3(1.,.28,.01)*(sd>0.?uLt[4]:uLt[5])*4.*(1.-(vL.z>0.?hB:tB)); }
  else if(mt==8){ c=vec3(.6); cR=.2; cE=vec3(.95,.98,1.)*uLt[6]*6.*(1.-tB); }
  else if(mt==9){ c=vec3(.008)*ao; cR=1.; }
  else if(mt==10){ c=vec3(.32,.32,.33); cM=.75; cR=.45; }
  else if(mt==11){ c=vec3(.028,.027,.026)*(.7+.6*n3(vL*14.)); cR=1.; }
  else if(mt==12){ c=vec3(.03,.03,.032); cR=.62+.2*n3(vL*30.); }
  else if(mt==19){ float a=n3(vL*vec3(3.,60.,60.)+uSeed); if(vInfo.z>1.5){ vec2 w=vL.xy*90.; float k=step(.5,fract((floor(w.x)+floor(w.y))*.5)); c=vec3(.02)+.03*k; cR=.4; cC=1.; } else if(vInfo.z>.5){ float g=n3(vec3(vL.x*2.,vL.y*26.,vL.z*26.)); c=mix(vec3(.05,.02,.008),vec3(.24,.105,.035),smoothstep(.25,.7,g+.15*sin(vL.x*9.+g*8.))); cR=.35; cC=.9; } else { c=vec3(.42,.43,.45)*(.85+.3*a); cM=.9; cR=.36; } }
  else if(mt==13){ vec2 g=vL.xy*vec2(46.,46.); g.x+=step(.5,fract(g.y*.5))*.5; vec2 f=abs(fract(g)-.5); float h=smoothstep(.30,.36,max(f.x,f.y)); c=mix(vec3(.004),vec3(.05),h); cR=mix(1.,.35,h); }
  else if(mt==27){ float f=abs(fract(vL.y*(vInfo.z>2.5?9.:22.))-.5); float h=smoothstep(.2,.3,f); vec3 a=vInfo.z>2.5?vec3(.7):vec3(.45,.46,.48); c=mix(vInfo.z>2.5?vec3(.35):vec3(.005),a,h); cM=vInfo.z>2.5?.1:.9*h; cR=.25; }
  else if(mt==14){ vec4 L=texture2D(uLivery,vec2((mod(uPlateN,8.)+vUvC.x)*.125,.375+vUvC.y*.0625)); c=L.rgb; cR=.4; cE=L.rgb*uLt[2]*.25; }
  else if(mt==15||mt==16){ float md=floor(vL.x*8.+8.); float f=copFlash(mt==16?-1.:1.,md)*uLt[7]; vec3 k=mt==15?vec3(1.,.03,.02):vec3(.04,.16,1.); c=k*.12; cR=.12; cC=1.; cE=k*f*34.; }
  else if(mt==29){ c=vec3(.6); cM=.9; cR=.12; }
  else if(mt==20){ c=vec3(.42,.27,.2)*mix(.45,1.15,fract(uSeed*7.3)); cR=.55; }
  else if(mt==30){ c=mix(vec3(.02,.014,.01),vec3(.2,.13,.07),fract(uSeed*3.7)); cR=.8; }
  else if(mt==21){ c=vL.y>uCar.z-.14?vec3(.2,.195,.185):mix(vec3(.05,.055,.065),vec3(.12,.1,.085),fract(uSeed*5.1)); cR=.95; }
  else if(mt==22){ c=vec3(.05); cR=.2; if(vInfo.z>9.5){ vec2 u=vUvC; float row=step(.55,u.y); vec2 q=vec2(u.x*22.,(u.y-.62)*14.); float dg=step(.3,fract(q.x))*step(abs(u.y-.76),.1)*step(.18,u.x)*step(u.x,.78)*step(.38,texture(uNoise,floor(q)/64.+.3).r); float tick=step(.8,fract(u.x*20.))*step(abs(u.y-.3),.07); float nd=smoothstep(.012,.0,abs(u.x-.62))*step(abs(u.y-.32),.16); c=vec3(.03); cE=(vec3(1.,.55,.16)*(dg*row+tick*.6)+vec3(1.,.12,.05)*nd+vec3(.05,.022,.005))*uLt[9]*.8; } else if(vInfo.z>8.5){ vec2 u=vUvC; float g=step(.94,fract(u.x*6.))+step(.93,fract(u.y*4.)); float rd=smoothstep(.03,.0,abs(u.y-.5-.2*sin(u.x*5.+uTime*.2))); cE=(vec3(.02,.05,.08)+vec3(.05,.12,.18)*g*.4+vec3(.1,.6,.9)*rd)*uLt[9]; } else { c=vec3(.8,.65,.1); cE=vec3(1.,.8,.25)*2.2*max(uNight,.25); } }
  else if(mt==23){ c=uCols[1]; cR=.4; cC=.5; }
  else if(mt==24){ c=uCols[0]*1.15; cM=.7; cR=.3; cC=.5; float d=uDirt*.5*(.5+n3(vL*9.)); c=mix(c,vec3(.08,.07,.06),d); cR=mix(cR,.8,d); }
  else if(mt==25){ c=vec3(.4,.39,.38); cM=.9; cR=.3+.15*sin(length(vL.yz)*420.); }
  else if(mt==26){ c=vec3(.11,.11,.115)*(.6+.8*n3(vL*8.)); cM=.5; cR=.6; }
  #ifdef WHEEL
  if(vWh.x>.0&&(mt==24||mt==23)){ if(ign(gl_FragCoord.xy+vWh.y)<vWh.x*.82) discard; }
  if(mt==31){ if(ign(gl_FragCoord.xy+vWh.y+7.)>vWh.x*.8) discard; float r=length(vL.yz); c=uCols[0]*.42*(.8+.3*sin(r*90.)); cM=.7; cR=.5; }
  #endif
  if(!gl_FrontFacing&&(mt==0)){ c=vec3(.03)+paint*.12; cC=0.; cM=0.; cR=.9; cE=vec3(0.); }
  float wK=uWet*step(.3,vLN.y+.4); cR=mix(cR,min(cR,.12),wK*.4); if(uRain>.02&&(mt==0)&&dist<9.){ vec2 rp=(abs(vLN.y)>.5?vL.xz:vL.zy)*34.; vec2 id=floor(rp); vec2 h=h22(id); float b=smoothstep(.32,.0,length(fract(rp)-.3-.4*h))*step(.45,h.x); cCR=mix(cCR,.0,b); cC=max(cC,b); c*=1.-b*.25; }
  cP=c; diffuseColor.rgb=c*ao; }`;

export function carMaterial(u: CarUniforms, kind: 'body' | 'wheel' | 'parked' = 'body') {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 1, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, side: kind === 'body' ? THREE.DoubleSide : THREE.FrontSide }); m.forceSinglePass = true;
  m.defines = { ...m.defines, ...(kind === 'wheel' ? { WHEEL: 1 } : {}), ...(kind === 'parked' ? { PARKED: 1 } : {}) };
  const out = patch(m, {
    key: 'car-' + kind, uniforms: { ...u, uLivery: LIVERY },
    vertPars: `attribute vec4 aInfo; attribute vec2 aUv; ${kind === 'body' ? 'attribute float aDmg; uniform mat4 uPart[14];' : ''} flat varying vec4 vInfo; varying vec3 vL,vLN; varying vec2 vUvC; varying float vDmg;
      #ifdef PARKED
      attribute vec3 aPaint; varying vec3 vPaintI;
      #endif
      #ifdef WHEEL
      attribute vec4 aWheel; varying vec4 vWh;
      #endif`,
    vertNormal: kind === 'body' ? 'vLN=objectNormal; objectNormal=mat3(uPart[int(aInfo.y+.5)])*objectNormal;' : 'vLN=objectNormal;',
    vertMain: `vInfo=aInfo; vL=position; vUvC=aUv; vDmg=${kind === 'body' ? 'aDmg' : '0.'};
      ${kind === 'body' ? 'transformed=(uPart[int(aInfo.y+.5)]*vec4(transformed,1.)).xyz;' : ''}
      #ifdef PARKED
      vPaintI=aPaint;
      #endif
      #ifdef WHEEL
      vWh=aWheel;
      #endif`,
    fragPars: FRAG_PARS, albedo: ALBEDO, rough: 'roughnessFactor=clamp(cR,.03,1.);', metal: 'metalnessFactor=cM;', emissive: 'totalEmissiveRadiance=cE;',
    preLight: 'material.clearcoat=cC; material.clearcoatRoughness=max(cCR,.02);',
    spec: `if(uProbeK>.01){ vec3 Vw=normalize(vWPos-cameraPosition); vec3 Nw=normalize((vec4(normal,0.)*viewMatrix).xyz); vec3 Rw=reflect(Vw,Nw); float lodb=5.; vec3 p0=textureLod(uProbe,Rw,cCR*lodb*2.).rgb; clearcoatRadiance=mix(clearcoatRadiance,p0,uProbeK*.95); if(cR<.65) radiance=mix(radiance,textureLod(uProbe,Rw,clamp(cR*lodb*1.6,0.,5.)).rgb,uProbeK*.85); }`,
  });
  if (kind === 'body') { // cabins are thin shells: push their shadow lookup off the surface
    const f = out.onBeforeCompile; out.onBeforeCompile = (s, r) => { f.call(out, s, r); s.vertexShader = s.vertexShader.replace('#include <shadowmap_vertex>', `#ifdef USE_SHADOWMAP
      vec4 keepW=worldPosition; { float im=aInfo.x; if(abs(im-4.)<.5||abs(im-11.5)<1.||abs(im-19.)<.5||abs(im-21.)<.5||abs(im-13.)<.5) worldPosition.xyz+=normalize(mat3(modelMatrix)*objectNormal)*.09; }
      #endif
      #include <shadowmap_vertex>
      #ifdef USE_SHADOWMAP
      worldPosition=keepW;
      #endif`); };
  }
  return out;
}
/** Shadow pass must honour open doors and missing panels. */
export function carDepthMaterial(u: CarUniforms) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uPart = u.uPart; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aInfo; uniform mat4 uPart[14];').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=(uPart[int(aInfo.y+.5)]*vec4(transformed,1.)).xyz;'); }; m.customProgramCacheKey = () => 'cardepth'; return m;
}
export function glassMaterial(u: CarUniforms, parked = false) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.03, metalness: 0, transparent: true, side: THREE.DoubleSide, depthWrite: false, color: 0x050707, clearcoat: 0 }); m.forceSinglePass = true; if (parked) m.defines = { ...m.defines, PARKED: 1 };
  return patch(m, {
    key: 'carglass' + (parked ? 'p' : ''), noLamps: false, uniforms: { ...u },
    vertPars: `attribute vec4 aInfo; attribute vec2 aUv; ${parked ? '' : 'uniform mat4 uPart[14];'} flat varying vec4 vInfo; varying vec2 vUvC; varying vec3 vL;`, vertNormal: parked ? '' : 'objectNormal=mat3(uPart[int(aInfo.y+.5)])*objectNormal;', vertMain: `vInfo=aInfo; vUvC=aUv; vL=position; ${parked ? '' : 'transformed=(uPart[int(aInfo.y+.5)]*vec4(transformed,1.)).xyz;'}`,
    fragPars: `flat varying vec4 vInfo; varying vec2 vUvC; varying vec3 vL; uniform float uPane[7],uSeed,uProbeK; uniform vec4 uBrk; uniform samplerCube uProbe; float gA; float gCr; vec2 gDr; vec3 outRefl=vec3(0.);
      float crackle(vec2 p,float a,float s){ vec2 c=vec2(.35+.3*fract(s*7.1),.35+.3*fract(s*3.3)); float o=0.; for(int k=0;k<3;k++){ if(float(k)>a*3.) break; vec2 q=p-c-(k==0?vec2(0.):(vec2(fract(s*float(k)*5.7),fract(s*float(k)*9.1))-.5)*.8); float r=length(q), an=atan(q.y,q.x)/6.2832+.5; float N=11.+float(k)*4.; float j=texture(uNoise,vec2(r*.35,an*.0+s)).r; float seg=floor(an*N), af=abs(fract(an*N+(texture(uNoise,vec2(r*.6,seg*.137+s)).g-.5)*.8)-.5)*2.; float w=fwidth(p.x)*1.6+.0015; float ln=1.-smoothstep(0.,w*N*.5/max(r,.02)*.35+.012,1.-af); float reach=a*1.3*(.45+.8*fract(seg*.618+s)); ln*=smoothstep(reach,reach*.6,r); float rg=abs(fract(r*(9.+3.*j)+seg*.31)-.5)*2.; float ring=(1.-smoothstep(0.,w*26.+.03,1.-rg))*step(.45,fract(seg*.37+floor(r*9.)*.71+s))*smoothstep(a*.55,0.,r); o=max(o,max(ln,ring*.8)); o=max(o,smoothstep(.055*a+.01,.0,r)*.7); } return clamp(o,0.,1.); }`,
    albedo: `{ int id=int(vInfo.z+.5); float pv=uPane[id]; gCr=0.; bool lens=id==6; gA=lens?.05:id==0?.12:.46; if(lens){ float hB=vL.x>0.?uBrk.x:uBrk.y; if(hB>.5) discard; }
      else if(pv>0.){ float s=uSeed+float(id)*.37; if(pv<1.5) gCr=crackle(vUvC,pv,s); else { float web=0.; vec2 g=vUvC*vec2(26.,17.); vec2 ip=floor(g); float d1=9.,d2=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); float d=length(o+h22(ip+o+s)-fract(g)); if(d<d1){ d2=d1; d1=d; } else d2=min(d2,d); } web=1.-smoothstep(.02,.1,d2-d1); float ed=min(min(vUvC.x,1.-vUvC.x),min(vUvC.y,1.-vUvC.y)); float hole=texture(uNoise,vUvC*.23+s).r; if(id==0){ if(hole+ed*.5>.66) discard; gCr=max(web*.75,.3+.35*crackle(vUvC,1.,s)); } else { if(ed>.03+.07*texture(uNoise,vUvC*.9+s).g) discard; gCr=web*.6; } } }
      // black ceramic border
      if(!lens&&id<2){ float ed=min(min(vUvC.x,1.-vUvC.x)*1.6,min(vUvC.y,1.-vUvC.y)*.9); float fr=smoothstep(.035,.02,ed); gA=max(gA,fr); }
      gDr=vec2(0.); if(uRain>.02&&!lens){ vec2 rp=vUvC*(id==0?vec2(38.,15.):vec2(24.,16.)); for(int k=0;k<3;k++){ vec2 q=rp; q.y+=uTime*(id==0?-.35:.4)*(k==1?1.:.15); vec2 ip=floor(q), h=h22(ip+float(k)*9.); vec2 f=fract(q)-.3-.4*h; f.y*=.75; float r=(.1+.2*h.x)*step(1.-uRain*.75,h.y); if(r>.01){ float b=1.-smoothstep(r*.55,r,length(f)); gDr+=f/r*b*1.5; gA=max(gA,b*.16); } rp=rp*1.55+3.7; } }
      diffuseColor.rgb=mix(vec3(.004,.006,.006),vec3(.75,.8,.8),gCr); }`,
    rough: 'roughnessFactor=mix(.03,.5,gCr);', normal: 'normal=normalize(normal+vec3(gDr,0.)*.8);',
    spec: 'if(uProbeK>.01){ vec3 Rw=reflect(normalize(vWPos-cameraPosition),normalize((vec4(normal,0.)*viewMatrix).xyz)); outRefl=textureLod(uProbe,Rw,.3).rgb*uProbeK*(1.-gCr*.7); radiance*=1.-uProbeK; }',
    end: 'float fr_=.1+.9*pow(1.-abs(dot(normalize(vWPos-cameraPosition),normalize((vec4(normal,0.)*viewMatrix).xyz))),3.); float a_=max(gA,gCr*.85); a_=mix(a_,1.,fr_*.75); gl_FragColor.rgb+=outRefl*(fr_*.8); gl_FragColor.a=a_;',
  });
}

/** One atlas: police side (row 0), taxi side (row 1), plates (row 2), haulage livery (row 3). */
export function buildLivery() {
  const W = 2048, H = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d')!; c.clearRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'middle'; const F = (w: number, s: number) => `${w} ${s}px "Overpass Variable", Arial, sans-serif`;
  // police: white doors on black, u .25-.75 spans the doors
  c.fillStyle = '#e9ebec'; c.fillRect(512, 0, 1024, 256); c.fillStyle = '#10254a'; c.font = F(900, 118); c.fillText('POLICE', 960, 108); c.font = F(700, 30); c.fillText('CALDER CITY', 960, 34); c.fillStyle = '#b48a22'; c.fillRect(512, 178, 1024, 9); c.fillStyle = '#10254a'; c.fillRect(512, 190, 1024, 5); c.font = F(700, 26); c.fillText('EMERGENCY 911', 1350, 158); c.save(); c.translate(1400, 78); c.fillStyle = '#b48a22'; c.beginPath(); c.moveTo(0, -46); c.lineTo(40, -30); c.quadraticCurveTo(42, 22, 0, 48); c.quadraticCurveTo(-42, 22, -40, -30); c.closePath(); c.fill(); c.fillStyle = '#10254a'; c.beginPath(); c.arc(0, -2, 20, 0, 7); c.fill(); c.restore(); c.fillStyle = '#e9ebec'; c.font = F(800, 52); c.fillText('417', 1700, 60); c.fillText('417', 330, 70);
  // taxi
  for (let k = 0; k < 64; k++) for (let j = 0; j < 2; j++) { c.fillStyle = (k + j) % 2 ? '#111' : '#f4f0e0'; c.fillRect(k * 32, 256 + 70 + j * 16, 32, 16); } c.fillStyle = '#111'; c.font = F(900, 74); c.fillText('CITY CAB', 1024, 256 + 160); c.font = F(700, 26); c.fillText('555-0142', 1024, 256 + 212);
  // plates
  const g = new RNG(99), L = 'ABCDEFGHJKLMNPRSTVWXYZ'; for (let k = 0; k < 8; k++) { const x = k * 256, y = 512 + 64; const ex = k === 7; c.fillStyle = ex ? '#e8e8e2' : k % 3 === 1 ? '#f3efe0' : '#e6ebf0'; c.fillRect(x, y, 256, 64); c.fillStyle = '#1c3f75'; c.fillRect(x, y, 256, 11); c.fillStyle = '#fff'; c.font = F(700, 10); c.fillText(ex ? 'MUNICIPAL' : 'KEYSTATE', x + 128, y + 6); c.fillStyle = ex ? '#7a1010' : '#142a52'; c.font = F(800, 46); const s = ex ? 'MG 0417' : `${L[g.int(0, 21)]}${L[g.int(0, 21)]}${L[g.int(0, 21)]} ${g.int(1000, 9999)}`; c.fillText(s, x + 128, y + 40); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 3; c.strokeRect(x + 2, y + 2, 252, 60); }
  // haulage side, u 0-.5
  c.fillStyle = '#0f4a52'; c.fillRect(0, 768 + 190, 1024, 66); c.fillStyle = '#d2571c'; c.fillRect(0, 768 + 178, 1024, 12); c.fillStyle = '#0f4a52'; c.font = 'italic ' + F(900, 116); c.fillText('KEYSTONE FREIGHT', 512, 768 + 92); c.fillStyle = '#e9e5da'; c.font = F(700, 30); c.fillText('REGIONAL HAULAGE  •  CALDER CITY', 512, 768 + 224);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; LIVERY.value = t; return t;
}
void U;
