import * as THREE from 'three';
import { U, patch } from './shared';

/**
 * Two "uber" materials draw almost the entire static city:
 *   worldMaterial  - walls, roofs, props. Facades are computed per pixel: inset windows with real parallax,
 *                    frames, sills, interior rooms, curtains, lit windows, dirt streaks. No facade textures, no tiling.
 *   groundMaterial - roads, pavements, lots. Lane paint, wear, cracks, patches, oil, puddles and wet reflections.
 */
const LAYER = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray uTexC, uTexN; uniform float uTile[32];
vec3 layC(vec2 p,float l){ return texture(uTexC,vec3(p/uTile[int(l+.5)],l)).rgb; }
vec3 layN(vec2 p,float l){ return texture(uTexN,vec3(p/uTile[int(l+.5)],l)).rgb; }
`;

/** Facade style table: 4 vec4 per style. See STYLE ids in CityPlan. */
//  a: bayW, floorH, winW, winH     b: sillY, reveal, frame, mullion mode (0 none 1 sash 2 grid 3 fixed tall)
//  c: wall layer, wall tint strength, trim (lintel/sill), pilaster width    d: glass metal, glass tint r,g,b
const STYLES: number[][] = [
  [2.7, 3.1, 1.05, 1.75, 0.75, 0.16, 0.07, 1, 0, 0.25, 1, 0, 0.0, 0.5, 0.55, 0.58], // brickOld
  [2.9, 3.2, 1.35, 1.7, 0.8, 0.18, 0.07, 1, 1, 0.25, 1, 0, 0.0, 0.5, 0.55, 0.58], // brickApt
  [3.0, 3.2, 1.7, 1.6, 0.85, 0.14, 0.06, 2, 3, 0.3, 1, 0, 0.0, 0.5, 0.55, 0.6], // brickTan
  [2.8, 3.3, 1.15, 2.0, 0.7, 0.24, 0.08, 1, 6, 0.55, 1, 0, 0.0, 0.5, 0.52, 0.55], // brownstone
  [2.7, 3.1, 1.1, 1.75, 0.75, 0.15, 0.07, 1, 4, 0.75, 1, 0, 0.0, 0.5, 0.55, 0.58], // paintedBrick
  [3.4, 3.3, 1.9, 1.7, 0.85, 0.2, 0.06, 2, 8, 0.7, 0, 0, 0.0, 0.5, 0.56, 0.6], // stucco
  [1.55, 3.7, 1.47, 3.0, 0.38, 0.05, 0.05, 0, 5, 0.6, 0, 0, 0.62, 0.42, 0.55, 0.62], // glassTower
  [1.55, 3.7, 1.45, 3.32, 0.2, 0.05, 0.045, 0, 5, 0.3, 0, 0, 0.72, 0.2, 0.24, 0.28], // glassDark
  [3.2, 3.6, 2.35, 2.2, 0.75, 0.55, 0.06, 3, 5, 0.5, 0, 0, 0.2, 0.4, 0.46, 0.5], // concreteGrid
  [3.1, 3.8, 1.55, 2.3, 0.8, 0.3, 0.08, 1, 5, 0.6, 1, 0.55, 0.05, 0.5, 0.54, 0.56], // limestone
  [1.6, 3.6, 1.53, 1.75, 0.95, 0.12, 0.05, 0, 5, 0.6, 0, 0, 0.45, 0.35, 0.42, 0.48], // ribbon
  [6.0, 4.4, 4.2, 1.5, 2.2, 0.12, 0.07, 2, 2, 0.3, 0, 0.5, 0.0, 0.45, 0.5, 0.5], // warehouse
  [7.0, 5.0, 2.4, 1.0, 3.2, 0.06, 0.05, 2, 17, 0.8, 0, 0, 0.0, 0.45, 0.5, 0.5], // metalShed
  [3.0, 2.9, 1.15, 1.45, 0.85, 0.08, 0.09, 1, 19, 0.85, 1, 0, 0.0, 0.5, 0.55, 0.58], // siding
  [2.9, 3.4, 1.2, 1.8, 0.8, 0.2, 0.07, 1, 0, 0.35, 1, 0, 0.0, 0.3, 0.32, 0.33], // abandoned
  [3.0, 3.0, 0.0, 0.0, 0.8, 0.1, 0.05, 0, 8, 0.7, 0, 0, 0.0, 0.5, 0.5, 0.5], // blank
];

const FACADE = /* glsl */ `
uniform vec4 uSty[${STYLES.length * 4}];
struct Surf { vec3 col; float rough; float metal; vec3 n; vec3 emis; float ao; };
// Interior mapping: a furnished box behind every window.
vec3 room(vec2 q, vec3 vd, vec2 size, float h, float lit, out float em){
  float depth=3.4+h*2.; vec3 ro=vec3(q,0.), rd=vec3(vd.xy,-vd.z);
  vec3 inv=1./(rd+vec3(1e-5)); vec3 lo=(vec3(0.,0.,-depth)-ro)*inv, hi=(vec3(size,0.)-ro)*inv; vec3 tm=max(lo,hi); tm.z=-depth/min(rd.z,-1e-3);
  float t=min(tm.x,min(tm.y,tm.z)); vec3 p=ro+rd*t; vec3 wall=mix(vec3(.62,.57,.5),mix(vec3(.45,.5,.55),vec3(.66,.6,.45),fract(h*7.)),fract(h*3.));
  vec3 c=wall; float fall=1.-clamp(-p.z/depth,0.,1.)*.45;
  if(t==tm.y){ c=rd.y>0.?vec3(.78):vec3(.26,.2,.16); }
  else if(t==tm.z){ // back wall: door, picture, shelf silhouettes
    vec2 b=p.xy/size; float k=fract(h*13.);
    if(k<.5){ if(abs(b.x-.25-.5*k)<.13&&b.y<.72) c*=.42; } else if(abs(b.x-.5)<.2&&abs(b.y-.62)<.12) c=mix(vec3(.2,.26,.34),vec3(.5,.3,.2),fract(h*31.));
    if(b.y<.3&&fract(b.x*2.+h*5.)>.35) c*=.5;
  }
  em=lit; return c*fall;
}
Surf facade(vec2 uv, vec4 M, vec3 tint, float store, vec3 vdT, float dist){
  int s=int(M.x-100.+.5)*4; vec4 A=uSty[s],B=uSty[s+1],C=uSty[s+2],D=uSty[s+3];
  float seed=M.y, W=M.z, H=M.w; Surf o; o.metal=0.; o.emis=vec3(0.); o.ao=1.;
  float gH=store>.5?4.2:.9;                                   // where the regular window grid starts
  float nb=max(1.,floor(W/A.x)), bw=W/nb, nf=max(1.,floor((H-gH-.6)/A.y)), fh=(H-gH-.6)/nf;
  vec2 g=vec2(uv.x/bw,(uv.y-gH)/fh); vec2 id=floor(g), f=(g-id)*vec2(bw,fh);
  vec2 wsz=min(A.zw,vec2(bw-.06,fh-.12)); if(A.z<.01) wsz=vec2(0.);
  bool grid=uv.y>gH&&id.y<nf&&uv.y<H-.6&&wsz.x>0.;
  float hs=h21(id+seed*91.7);
  // wall
  float layer=C.x; vec2 wuv=uv+vec2(seed*17.,seed*5.);
  float px=max(fwidth(uv.x),fwidth(uv.y));
  vec3 wc=layC(wuv,layer), wn=layN(wuv,layer);
  float big=textureLod(uNoise,uv*.021+seed,2.).r, mid=texture(uNoise,uv*.11+seed*3.).g;
  wc*=mix(vec3(1.),tint*1.7,C.y); wc*=.72+.5*big;
  o.col=wc; o.rough=clamp(wn.b*.75+.25,0.,1.); vec2 nxy=(wn.rg*2.-1.)*.9; o.n=vec3(nxy,1.);
  // soot under ledges and streaks below sills, damp at the base
  float streak=texture(uNoise,vec2(uv.x*.45,uv.y*.018+seed)).b;
  float under=grid?smoothstep(.0,.9,B.x-f.y)*step(abs(f.x-bw*.5),wsz.x*.5+.08)*step(f.y,B.x):0.;
  o.col*=1.-.42*under*smoothstep(.35,.8,streak); o.col*=1.-.4*smoothstep(1.6,0.,uv.y)*(.4+mid); o.col*=1.-.32*smoothstep(H-2.2,H,uv.y)*streak;
  // floor bands and pilasters
  if(C.w>0.){ float pd=abs(fract(uv.x/bw+.5)-.5)*bw; if(pd<C.w*.5){ o.col*=1.12; o.n.x+=clamp((pd-C.w*.42)*24.,0.,1.)*sign(fract(uv.x/bw+.5)-.5)*.8; } }
  if(grid){
    vec2 c0=vec2((bw-wsz.x)*.5,B.x), q=f-c0; float aa=px*1.2;
    // trim: sill + lintel
    if(C.z>.5){
      float sill=step(-.07,q.x)*step(q.x,wsz.x+.07)*step(-.13,q.y)*step(q.y,0.), lin=step(-.1,q.x)*step(q.x,wsz.x+.1)*step(wsz.y,q.y)*step(q.y,wsz.y+.22);
      if(sill+lin>0.){ vec3 lc=layC(uv,5.); o.col=lc*mix(vec3(.62,.6,.56),tint,.12)*(.8+.4*big); o.n=vec3(0.,sill>0.?.35:-.1,1.); o.rough=.85; }
    }
    if(q.x>0.&&q.x<wsz.x&&q.y>0.&&q.y<wsz.y){
      // step the ray back to the glass plane so reveals have true depth
      float dep=B.y*smoothstep(170.,60.,dist); vec2 qi=q-vdT.xy/max(vdT.z,.12)*dep;
      if(dep>.01&&(qi.x<0.||qi.x>wsz.x||qi.y<0.||qi.y>wsz.y)){
        o.col*=.55; o.ao=.6; o.n=vec3(qi.x<0.?.9:qi.x>wsz.x?-.9:0.,qi.y<0.?.9:qi.y>wsz.y?-.9:0.,.4);
        if(C.z>.5&&qi.y<0.) o.col=vec3(.5)*(.7+.4*big);
      } else {
        qi=clamp(qi,vec2(0.),wsz); vec2 w=qi/wsz; float fr=B.z; float mm=B.w;
        float e=min(min(qi.x,wsz.x-qi.x),min(qi.y,wsz.y-qi.y)); float bar=1.-smoothstep(fr-aa,fr+aa,e);
        if(mm>.5&&mm<1.5) bar=max(bar,1.-smoothstep(fr*.4,fr*.4+aa,abs(qi.y-wsz.y*.52)));
        if(mm>1.5&&mm<2.5){ vec2 k=abs(fract(w*vec2(3.,2.))-.5)*wsz/vec2(3.,2.); vec2 m=wsz/vec2(3.,2.)*.5-k; bar=max(bar,1.-smoothstep(fr*.35,fr*.35+aa,min(m.x,m.y))); }
        if(mm>2.5) bar=max(bar,1.-smoothstep(fr*.4,fr*.4+aa,abs(qi.x-wsz.x*.5)));
        bool aband=M.x>113.5&&M.x<114.5; float brk=aband?step(.45,hs):0.;
        if(aband&&hs>.72){ // boarded up
          o.col=layC(qi.yx+hs*9.,23.)*vec3(1.1,1.,.85); o.rough=.9; o.n=vec3(0.,0.,1.); bar=0.;
        } else {
          float isT=step(.4,D.x); // curtain-wall towers light whole floor plates
          float hl=mix(hs,h21(vec2(floor(id.x/6.),id.y)+seed*37.),isT*.8);
          float occ=mix(.36,.42,isT); float litOn=aband?0.:step(1.-occ,fract(hl*17.3+.13));
          float em; vec3 vd=normalize(vec3(-vdT.xy,vdT.z));
          float dl=smoothstep(140.,50.,dist); vec3 rm=dl>0.?room(qi,vd,wsz+vec2(.0,.25),hs,litOn,em):vec3(.4);
          if(dl<=0.) em=litOn; rm=mix(vec3(.42),rm,dl);
          float ct=fract(hs*41.); // blinds and curtains
          if(isT<.5&&!aband){ if(ct<.32){ float bl=step(w.y,1.-fract(hs*77.)*.9)<.5?1.:0.; if(bl>.5) rm=mix(rm,vec3(.74,.7,.62)*(.75+.25*step(.5,fract(qi.y*22.))),.85); } else if(ct<.6){ float cx=min(w.x,1.-w.x); if(cx<.2) rm=mix(rm,mix(vec3(.6,.52,.44),vec3(.4,.28,.26),fract(hs*9.))*(.7+.3*sin(qi.x*60.)),.9); } }
          vec3 warm=mix(vec3(1.,.66,.34),vec3(.8,.92,1.),max(isT*(.25+.6*fract(hl*7.)),step(.86,fract(hs*23.))));
          float bright=mix(.55,1.35,fract(hs*5.7));
          o.emis=rm*warm*em*uNight*bright*mix(1.1,.34+.5*fract(hl*3.3),isT);
          o.col=mix(rm*D.yzw*.22,D.yzw*D.yzw,D.x); o.metal=D.x; o.rough=.07+.05*hs;
          // slight waviness of old glass, and pane tilt that breaks up tower reflections
          vec2 tilt=(h22(id+seed*7.)-.5)*mix(.03,.012,isT); o.n=vec3(tilt+(texture(uNoise,uv*.09).rg-.5)*.03,1.);
          float gd=texture(uNoise,uv*.19+hs).r; o.rough+=smoothstep(.62,.9,gd)*.22;
          if(brk>.5){ vec2 bp=qi-wsz*vec2(.3+.4*hs,.4+.3*fract(hs*3.)); float an=atan(bp.y,bp.x), rr=length(bp)*(1.+.45*sin(an*5.+hs*20.)+.25*sin(an*11.)); if(rr<.5){ o.col=vec3(.012); o.rough=1.; o.metal=0.; o.n=vec3(0.,0.,1.); } else if(rr<.53){ o.col=vec3(.5); } }
          o.ao=1.-.35*smoothstep(.25,0.,wsz.y-qi.y);
        }
        vec3 fc=M.x>105.5&&M.x<107.5?vec3(.16,.17,.18):mix(vec3(.72,.71,.68),mix(vec3(.12,.15,.13),tint*.6,.5),step(.55,fract(seed*7.)));
        if(M.x>109.5&&M.x<110.5) fc=vec3(.13);
        if(aband) fc=vec3(.3,.27,.23);
        if(bar>0.){ o.col=mix(o.col,fc,bar); o.metal*=1.-bar; o.rough=mix(o.rough,.5,bar); o.emis*=1.-bar; o.n=mix(o.n,vec3(0.,0.,1.),bar); }
      }
    }
  }
  if(store>.5&&uv.y<gH&&uv.y>0.){ // street-level lobby / retail glazing
    float n=max(1.,floor(W/2.9)), pw=W/n; vec2 q=vec2(mod(uv.x,pw),uv.y); float k=floor(uv.x/pw), hk=h21(vec2(k,seed*53.)); vec2 sz=vec2(pw,3.35);
    if(uv.y<3.35&&uv.y>.32&&W>5.){
      float e=min(min(q.x,pw-q.x),min(q.y-.32,3.35-q.y)); float bar=1.-smoothstep(.05,.05+px*1.2,e); bar=max(bar,1.-smoothstep(.03,.03+px*1.2,abs(q.y-2.5)));
      float em; vec3 vd=normalize(vec3(-vdT.xy,vdT.z)); float shop=floor(uv.x/(pw*3.)); float hs2=h21(vec2(shop,seed*19.)); vec3 rm=room(vec2(mod(uv.x,pw*3.),uv.y),vd,vec2(pw*3.,3.6),hs2,1.,em);
      float open=step(.3,hs2); o.emis=rm*mix(vec3(1.,.78,.52),vec3(.9,.96,1.),step(.5,fract(hs2*9.)))*uNight*1.5*open; o.col=rm*.16; o.rough=.06; o.metal=.12; o.n=vec3((h22(vec2(k,seed))-.5)*.015,1.);
      o.col=mix(o.col,vec3(.09),bar); o.emis*=1.-bar; o.rough=mix(o.rough,.4,bar); o.ao=.85;
    } else if(uv.y>=3.35){ o.col=layC(uv,5.)*mix(vec3(.45),tint,.4); o.rough=.7; o.n=vec3(0.,uv.y>4.05?.5:0.,1.); }
  }
  return o;
}
`;

export function worldMaterial(instanced = false): THREE.MeshStandardMaterial {
  const flat = new Float32Array(STYLES.flat());
  const sty = Array.from({ length: STYLES.length * 4 }, (_, i) => new THREE.Vector4(flat[i * 4], flat[i * 4 + 1], flat[i * 4 + 2], flat[i * 4 + 3]));
  const m = new THREE.MeshStandardMaterial({ vertexColors: false, roughness: 1, metalness: 0 }); if (instanced) m.defines = { ...m.defines, W_INST: 1 };
  return patch(m, {
    key: instanced ? 'world-i' : 'world', uniforms: { uSty: { value: sty }, uSigns: SIGNS },
    vertPars: `attribute vec4 aMat; attribute vec4 aCol; attribute vec2 aUv; flat varying vec4 vMat; varying vec4 vCol; varying vec2 vUvM; varying vec3 vWN;
      #ifdef USE_INSTANCING
        attribute vec4 aInst; flat varying vec4 vInst;
      #endif`,
    vertMain: `vMat=aMat; vCol=aCol; vUvM=aUv; vec3 on_=normal;
      #ifdef USE_INSTANCING
        on_=mat3(instanceMatrix)*on_; vInst=aInst;
      #endif
      vWN=normalize(mat3(modelMatrix)*on_);`,
    fragPars: `${LAYER}${FACADE}
      #ifdef W_INST
        flat varying vec4 vInst;
      #endif
      uniform sampler2D uSigns; flat varying vec4 vMat; varying vec4 vCol; varying vec2 vUvM; varying vec3 vWN; Surf S_; vec3 Tt_,Bt_,Nw_;`,
    albedo: /* glsl */ `
      { Nw_=normalize(vWN); vec3 V=cameraPosition-vWPos; float dist=length(V); V/=dist;
        // tangent frame for axis-aligned geometry
        Tt_=abs(Nw_.y)>.9?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),Nw_)); Bt_=cross(Nw_,Tt_);
        vec3 tint=vCol.rgb*vCol.rgb;
        if(vMat.x>=199.5){ // sign / decal atlas
          vec4 sg=texture(uSigns,vUvM); S_.col=sg.rgb*(vMat.z>.5?1.:.8); if(vMat.w>.5&&sg.a<.35) discard; S_.rough=vMat.w>.5?.95:.45; S_.metal=0.; S_.n=vec3(0.,0.,1.); S_.ao=1.; S_.emis=sg.rgb*vMat.y*(uNight*.92+.08);
        } else if(vMat.x>=99.5){ S_=facade(vUvM,vMat,tint,vCol.a,vec3(dot(V,Tt_),dot(V,Bt_),dot(V,Nw_)),dist); }
        else {
          vec3 c=layC(vUvM,vMat.x), n=layN(vUvM,vMat.x); float gr=texture(uNoise,vWPos.xz*.07+vWPos.y*.05).r;
          S_.col=c*tint*1.7*(.78+.44*gr); S_.rough=clamp(n.b*vMat.y,.04,1.); S_.metal=vMat.z; S_.n=vec3((n.rg*2.-1.)*(vMat.z>.5?.4:.8),1.); S_.emis=S_.col*vMat.w*(vMat.w>0.?uNight:-1.); S_.ao=1.;
          if(vMat.w<0.) S_.emis=tint*-vMat.w; // always lit
          #ifdef W_INST
          if(vMat.w<-90.){ // traffic signal lens: 91 red, 92 amber, 93 green. aInst=(axis, -, phase offset, -)
            float t=mod(uTime+vInst.z+(vInst.x>.5?13.:0.),26.), st=t<10.?3.:t<12.6?2.:1.; bool on=abs(-vMat.w-90.-st)<.5; S_.emis=on?tint*7.:tint*.02; S_.col=tint*.15; }
          else S_.col*=.82+.36*vInst.y;
          S_.emis*=vInst.w;
          #endif
        }
        // rain darkens porous walls near the ground and on up-facing surfaces
        float wetK=uWet*(Nw_.y>.5?1.:.35); S_.col*=1.-.38*wetK*(1.-S_.metal)*smoothstep(.2,.6,S_.rough); S_.rough=mix(S_.rough,min(S_.rough,Nw_.y>.5?.16:.5),wetK*.8);
        diffuseColor.rgb=S_.col; }`,
    rough: 'roughnessFactor=S_.rough;', metal: 'metalnessFactor=S_.metal;',
    normal: 'normal=normalize((viewMatrix*vec4(normalize(Tt_*S_.n.x+Bt_*S_.n.y+Nw_*max(S_.n.z,.2)),0.)).xyz);',
    emissive: 'totalEmissiveRadiance=S_.emis;',
    spec: 'irradiance*=S_.ao; radiance*=mix(1.,S_.ao,.6);',
  });
}
export const SIGNS = { value: null as THREE.Texture | null };

/** Road / pavement surface. aRoad = (type, half-width, length, layer|flags); aUv = across, along. */
export function groundMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  return patch(m, {
    key: 'ground', ssr: true,
    vertPars: `attribute vec4 aRoad; attribute vec2 aUv; flat varying vec4 vRoad; varying vec2 vUvM; varying vec3 vWN;`,
    vertMain: `vRoad=aRoad; vUvM=aUv; vWN=normal;`,
    fragPars: `${LAYER}
      flat varying vec4 vRoad; varying vec2 vUvM; varying vec3 vWN; vec3 gC; float gR,gPud,gM; vec3 gN; float gWet=0.; uniform sampler2D uSpA,uSpB; uniform vec4 uSpR;
      float ln(float x,float c,float w){ float a=fwidth(x)*.8; return smoothstep(w*.5+a,w*.5-a,abs(x-c)); }
      float box(vec2 p,vec2 c,vec2 h){ vec2 a=fwidth(p)*.8+1e-4; vec2 d=smoothstep(h+a,h-a,abs(p-c)); return d.x*d.y; }
      float puddle(vec2 p,float gut){ if(uPuddle<.02) return 0.; float n=textureLod(uNoise,p/46.,0.).r*.65+textureLod(uNoise,p/13.,0.).g*.35+gut*.4; return smoothstep(0.,.12,n-(1.-uPuddle*.52)); }`,
    albedo: /* glsl */ `
      { float ty=vRoad.x, hw=vRoad.y, L=vRoad.z; vec2 p=vWPos.xz, uv=vUvM; float dist=length(cameraPosition-vWPos); gM=0.; float gut=0.; bool paved=true;
        float n1=texture(uNoise,p*.013).r, n2=texture(uNoise,p*.063).g, n3=texture(uNoise,p*.31).b, n4=texture(uNoise,p*1.7).a;
        if(ty<4.5){ // carriageway
          float crack=smoothstep(.52,.68,n1*.6+n2*.4);
          vec3 a=layC(p,10.), an=layN(p,10.), b=layC(p*.8+3.,9.), bn=layN(p*.8+3.,9.);
          if(ty>2.5&&ty<3.5){ a=layC(p,13.)*.8; an=layN(p,13.); crack*=.25; }
          gC=mix(a,b,crack); vec3 nn=mix(an,bn,crack);
          // utility-cut patches
          vec2 pc=floor(p/vec2(9.,7.)), pf=p-(pc+.5)*vec2(9.,7.); vec2 ph=h22(pc); if(ph.x>.8&&ty<2.5){ vec2 ps=vec2(.8+ph.y*2.2,.7+fract(ph.x*9.)*1.6), po=pf-(h22(pc+7.)-.5)*3.; float in_=box(po,vec2(0.),ps); float seam=in_-box(po,vec2(0.),ps-.05); gC=mix(gC,layC(p*1.2,11.)*(.8+ph.y*.5),in_); nn=mix(nn,layN(p*1.2,11.),in_); gC*=1.-.55*seam; }
          gC*=.62+.55*n1; gR=nn.b; gN=vec3((nn.rg*2.-1.)*.8,1.);
          float ax=abs(uv.x);
          if(ty<3.5){
            // tyre-polished wheel paths, oil line down the lane centre
            float lane=ty<.5?1.9:ty<1.5?(ax<3.75?2.:5.5):ty<2.5?(ax<6.85?5.:8.7):(ax<4.8?3.:6.6); float lx=abs(uv.x)-lane;
            float tracks=exp(-pow((abs(lx)-.78)/.24,2.)); gC*=1.-.16*tracks*(.4+n2); gR-=.1*tracks;
            float oil=exp(-lx*lx/.12)*smoothstep(.45,.8,texture(uNoise,vec2(uv.x*.2,uv.y*.03)).r); gC*=1.-.35*oil; gR-=.12*oil;
            float stain=smoothstep(.8,.9,texture(uNoise,p*.21+5.).r); gC*=1.-.5*stain; gR-=.25*stain;
            // rubber laid down approaching the junction
            float br=step(1.,L)*smoothstep(16.,5.,min(uv.y,L-uv.y))*tracks*smoothstep(.4,.7,n3); gC*=1.-.3*br;
          } else { float blot=smoothstep(.55,.8,n2); gC*=1.-.18*blot; }
          // paint
          float wear=smoothstep(.2,.62,n3*.55+n4*.45+.1), pw=0.; vec3 pc3=vec3(.78,.77,.73);
          float s=uv.y, e=L-uv.y; bool z=ty<2.5&&L>1.;
          float body=z?smoothstep(6.55,6.6,min(s,e)):1.;
          vec3 yel=vec3(.76,.5,.075); float yw=0.;
          if(ty<.5){ yw=(ln(uv.x,.14,.11)+ln(uv.x,-.14,.11))*body; pw=ln(ax,3.72,.1)*body*step(.35,fract(uv.y/6.2)*1.)*.75; }
          else if(ty<1.5){ yw=(ln(uv.x,.16,.11)+ln(uv.x,-.16,.11))*body; pw=ln(ax,3.75,.11)*step(.62,fract(uv.y/9.))*body+ln(ax,hw-.65,.1)*body; }
          else if(ty<2.5){ yw=ln(ax,3.1,.12)*body; pw=ln(ax,6.85,.11)*step(.62,fract(uv.y/9.))*body+ln(ax,hw-1.5,.1)*body; }
          else { yw=ln(ax,1.15,.14); pw=ln(ax,4.8,.13)*step(.7,fract(uv.y/12.))+ln(ax,8.45,.14); }
          if(z){
            float m=min(s,e); bool nearA=s<e; // crosswalk ladder + stop bar on the approach side
            if(vRoad.w>.5){ pw=max(pw,box(vec2(fract(uv.x/1.1)-.5,m-2.6),vec2(0.),vec2(.24,1.35))*step(ax,hw-.4)); }
            float ap=nearA?-1.:1.; // traffic toward s=0 runs on -x side of +s travel
            float on=step(.25,uv.x*ap)*step(ax,hw-(ty<.5?2.4:.6))*(ty>1.5&&ty<2.5?step(3.2,ax):1.); pw=max(pw,ln(m,5.3,.42)*on);
            // turn arrows on multi-lane approaches
            if(ty>.5&&uv.x*ap>0.){ float lx=ax-(ty<1.5?2.:5.), ly=m-13.; float sh=box(vec2(lx,ly),vec2(0.),vec2(.07,1.)); float hd=step(abs(lx),max(0.,(ly+1.75)*.42))*step(-1.75,ly)*step(ly,-.85); pw=max(pw,max(sh,hd)); }
          }
          yw=min(yw,1.); gC=mix(gC,yel*(.7+.3*n2),yw*wear*.92); gC=mix(gC,pc3*(.72+.28*n2),clamp(pw,0.,1.)*wear*.9); gR=mix(gR,.55,max(yw,pw)*wear);
          gut=ty<2.5?exp(-max(hw-ax,0.)/.45)*.55:0.; gC*=1.-.42*gut;
        } else if(ty<5.5){ // pavement slabs
          gC=layC(p,12.); vec3 nn=layN(p,12.); gC*=.66+.5*n1; gR=nn.b; gN=vec3((nn.rg*2.-1.)*.9,1.);
          float gum=smoothstep(.83,.86,texture(uNoise,p*1.13).r); gC*=1.-.45*gum; gC*=1.-.28*smoothstep(.5,.85,n2);
          if(vRoad.w>.5&&ln(uv.x,0.,.3)>.5) gC*=1.08;
        } else if(ty<6.5){ // lots, lawns, yards
          float l=vRoad.w; paved=l>9.5||l<8.5; gC=layC(p,l); vec3 nn=layN(p,l); if(l>13.5&&l<15.5){ paved=false; gC=mix(gC,layC(p*.37+.5,l==14.?15.:14.),smoothstep(.35,.75,n1*.5+n2*.5)*.75); }
          gC*=.62+.6*n1; gR=nn.b; gN=vec3((nn.rg*2.-1.),1.);
          if(hw>.5){ float bay=abs(fract(uv.x/2.8)-.5)*2.8; float ps=step(1.4-.055,bay)*step(abs(uv.y),5.2)+ln(uv.y,0.,.1); gC=mix(gC,vec3(.72),clamp(ps,0.,1.)*smoothstep(.25,.6,n3)*.85); }
        } else { gC=layC(vUvM,5.)*vec3(.62,.61,.58)*(.7+.5*n2); vec3 nn=layN(vUvM,5.); gR=nn.b; gN=vec3(nn.rg*2.-1.,1.); if(ty>7.5) gC=mix(gC,vec3(.62,.44,.06),.8*smoothstep(.2,.5,n3)); gut=.3; }
        // water: film darkens, puddles mirror
        gPud=paved?puddle(p,gut):puddle(p,0.)*.25; if(vRoad.x>2.5&&vRoad.x<3.5) gPud*=.55;
        float film=uWet*(paved?1.:.45); gC*=1.-.45*film*(1.-.0*gPud); gR=mix(gR,gR*.42+.02,film); gN.xy*=1.-.35*film;
        gC*=1.-.35*gPud; gR=mix(gR,.03,gPud); gN=mix(gN,vec3(0.,0.,1.),gPud*.97);
        if(uSpR.w>.5){ // crash aftermath: oil, coolant, fuel, glass grit, dirt
          vec2 su=(p-uSpR.xy)*uSpR.z, dx_=dFdx(su), dy_=dFdy(su), eg=min(su,1.-su); float rim=smoothstep(0.,.05,min(eg.x,eg.y));
          if(rim>0.){
            vec2 wob=(texture(uNoise,p*.83).rg-.5)*.05+(texture(uNoise,p*3.3).ba-.5)*.03; vec2 sw=su+wob*uSpR.z;
            float hy=textureLod(uSpA,su,0.).a*128.-24.;
            if(abs(hy-vWPos.y)<2.){
              vec4 F=textureGrad(uSpA,sw,dx_,dy_)*rim; vec2 G=textureGrad(uSpB,su,dx_,dy_).rg*rim; float grain=n4*.6+texture(uNoise,p*6.1).r*.4;
              // dry litter first, so liquid covers it
              float dirt=clamp(G.y*(.35+1.5*grain),0.,.85); gC=mix(gC,vec3(.092,.074,.054)*(.7+.7*n4),dirt); gR=mix(gR,.95,dirt*.8);
              float grit=clamp(G.x*1.1,0.,1.); if(grit>.01&&dist<40.){ vec2 gc=p*95.; float cs=h21(floor(gc)), near=smoothstep(40.,8.,dist); gC=mix(gC,vec3(.5,.56,.53),grit*.42*smoothstep(.35,.8,grain));
                if(cs>1.-.42*grit){ // crumbs: a random facet in each cell, catching the light as you move
                  vec2 rr=h22(floor(gc)+3.7), q=fract(gc)-.5-(rr-.5)*.45; float an=rr.x*6.3, sz=.12+.2*rr.y; q=mat2(cos(an),sin(an),-sin(an),cos(an))*q; float cr=near*smoothstep(sz+.1,sz-.02,max(abs(q.x)*(.8+rr.x*.7),abs(q.y)+q.x*.35));
                  vec3 Vd=normalize(cameraPosition-vWPos); float tw=fract(cs*913.+dot(Vd,vec3(9.,5.,11.))*2.3); gC=mix(gC,vec3(.42,.52,.48)*(tw>.86?2.9:.35+.7*rr.y),cr); gR=mix(gR,.1,cr); gN.xy+=(rr-.5)*1.2*cr; } }
              float o=F.r, c=F.g, t=F.b, tot=o+c+t;
              if(tot>.015){
                float soak=smoothstep(.03,.34,tot); gC*=1.-.38*soak; gR=mix(gR,gR*.72,soak); // wicked into the asphalt beyond the edge
                float j=(grain-.5)*.13, m=smoothstep(.25,.33,tot+j), th=smoothstep(.28,1.15,tot);
                float mo=smoothstep(.16,.42,o/(tot+1e-3)+(n3-.5)*.5+(n4-.5)*.25)*step(.02,o), mc=(1.-mo)*smoothstep(.1,.5,c/(tot-o+1e-3));
                vec3 thin=gC*.55, cool=gC*mix(vec3(.56,.72,.4),vec3(.24,.47,.13),th)+vec3(.004,.021,.0018)*(.25+.75*th), oil=mix(gC*vec3(.3,.2,.11),vec3(.0055,.0042,.003),clamp(th*2.2+.35,0.,1.));
                vec3 fl=mix(mix(thin,cool,mc),oil,mo); gC=mix(gC,fl,m);
                float sheen=(smoothstep(.02,.2,o)*(1.-smoothstep(.3,.6,o)))*max(uWet,smoothstep(.1,.5,t+c*.6)); if(sheen>.01){ float ph=n3*2.2+n2*3.+o*7.; gC+=sheen*(.5+.5*cos(6.283*(ph+vec3(0.,.33,.67))))*.055; } // rainbow film where oil meets water
                gR=mix(gR,mix(.17,.045,smoothstep(.0,.5,th)),m); gPud=max(gPud,m); gWet=m*(.45+.55*th)*(1.+.6*mo);
                vec3 mn=vec3(0.,0.,1.); if(dist<26.){ float e=1.3*uSpR.z*.05; float ax=dot(textureLod(uSpA,sw+vec2(e,0.),0.).rgb,vec3(1.))-tot, az=dot(textureLod(uSpA,sw+vec2(0.,e),0.).rgb,vec3(1.))-tot; mn.xy=vec2(-ax,az)*.85*smoothstep(26.,12.,dist)*smoothstep(.22,.7,tot)*(1.-smoothstep(.75,1.15,tot)); } // raised lip of the pool
                gN=mix(gN,mn+vec3(gN.xy*.12*(1.-th),0.),m);
              }
            }
          }
        }
        if(uRain>.01&&dist<34.){ // rain rings
          vec2 rp=p*2.6; float am=(gPud*.9+.08*film)*uRain*smoothstep(34.,12.,dist);
          for(int k=0;k<2;k++){ vec2 c=floor(rp), q=fract(rp)-.5; float h=h21(c+float(k)*17.), t=fract(uTime*(1.1+h*.5)+h*7.); vec2 o=(h22(c+3.)-.5)*.5; float r=length(q-o); gN.xy+=normalize(q-o+1e-4)*sin((r-t*.45)*48.)*smoothstep(.07,0.,abs(r-t*.45))*(1.-t)*am*.55; rp=rp*1.37+4.7; }
        }
        gR=clamp(gR,.03,1.); diffuseColor.rgb=gC; }`,
    rough: 'roughnessFactor=gR;',
    normal: `{ vec3 N=normalize(vWN), T=normalize(vec3(N.y,-N.x,0.)); if(abs(N.y)<.5) T=normalize(cross(vec3(0.,1.,0.),N)); vec3 B=cross(T,N); normal=normalize((viewMatrix*vec4(normalize(T*gN.x+B*gN.y*-1.+N*max(gN.z,.3)),0.)).xyz); }`,
    spec: /* glsl */ `
      if(uSSR>.5&&gR<.42){ vec3 Vw=normalize(vWPos-cameraPosition); vec3 Nw=normalize((vec4(normal,0.)*viewMatrix).xyz); Nw=normalize(mix(vec3(0.,1.,0.),Nw,.55)); vec3 Rw=reflect(Vw,Nw); if(Rw.y<.02) Rw=normalize(vec3(Rw.x,.02,Rw.z));
        if(gWet>.02) ssrStep=.15; vec4 sr=ssr(vWPos+vec3(0.,gWet>.02?.012:.03,0.),Rw,gR); float k=sr.a*smoothstep(.42,.2,gR); radiance=mix(radiance,sr.rgb,k); }
      radiance*=1.+1.3*gWet;`, // oils and glycol reflect more than water
  });
}
void U;
