// Instanced skinned crowd. Every body – walking, dead or a severed arm – is one row of a float texture:
// texels 0-59 bone matrices, 60-67 wounds (bind-space xyz, type+radius), 68 flags (ember heat, blood, how far fire has got, dead),
// 69-71 tints with the spot the fire began in their last numbers.
import * as THREE from 'three'
import {U} from './shared.js'
import {patch} from './materials.js'
export const TW=72
const SK=/*glsl*/`
attribute vec4 aSI,aSW,aPK;attribute float aRow;uniform highp sampler2D uBones;
mat4 boneM(float b,int r){int c=int(b)*3;vec4 x=texelFetch(uBones,ivec2(c,r),0),y=texelFetch(uBones,ivec2(c+1,r),0),z=texelFetch(uBones,ivec2(c+2,r),0);return mat4(x.x,y.x,z.x,0.,x.y,y.y,z.y,0.,x.z,y.z,z.z,0.,x.w,y.w,z.w,1.);}
mat4 skinM(int r,out float sev){sev=0.;mat4 m=mat4(0.);for(int i=0;i<4;i++){float w=aSW[i];if(w>0.){mat4 b=boneM(aSI[i],r);m+=b*w;sev+=w*step(dot(b[0],b[0]),.01);}}return m;}
`
const FRAG=/*glsl*/`
  int R=vRow.x;vec4 fl=texelFetch(uBones,ivec2(68,R),0);int kd=int(vKind+.5);
  vec4 tx0=texture2D(map,vMapUv);if(kd==4&&tx0.a<.35)discard;{float mr=max(tx0.g,tx0.b),q=smoothstep(.84,.95,(tx0.r-mr)/max(tx0.r,1e-3))*smoothstep(.02,.08,tx0.r);tx0.rgb=mix(tx0.rgb,vec3(.10,.10,.09)*tx0.r+vec3(tx0.r*.10,0.,0.),q);}diffuseColor=vec4(tx0.rgb,1.);
  if(kd==1)diffuseColor.rgb*=texelFetch(uBones,ivec2(69,R),0).rgb;else if(kd==2)diffuseColor.rgb*=texelFetch(uBones,ivec2(70,R),0).rgb;else if(kd==0)diffuseColor.rgb*=texelFetch(uBones,ivec2(71,R),0).rgb;
  float gGore=0.,gWetB=0.,gHole=0.,gBan=0.,gSeep=0.,gSoak=0.;vec3 gBN=vec3(0.);
  float nz=texture2D(uNoise,vBP.xy*2.7+vBP.z*1.9).r,nf=texture2D(uNoise,vBP.zy*9.+vBP.x*7.).b;
  for(int i=0;i<8;i++){vec4 w=texelFetch(uBones,ivec2(60+i,R),0);if(w.w<=0.)break;float ty=floor(w.w);float rad=(w.w-ty);vec3 d=vBP-w.xyz;float l=length(d);
    // 2: blood soaking through cloth, 3: a bandage wound round an arm, a leg or the waist
    if(ty>1.5&&ty<2.5){float a=l+(nz-.5)*rad*.75+(nf-.5)*rad*.28,s=smoothstep(rad,rad*.55,a);float dr=w.y-vBP.y,hx=length(d.xz)+(nz-.5)*rad*.6;s=max(s,step(0.,dr)*smoothstep(rad*.55,rad*.2,hx)*smoothstep(rad*2.4,rad*.6,dr)*.85);gWetB=max(gWetB,s);gSoak=max(gSoak,s);gSeep=max(gSeep,smoothstep(.10,.02,l+(nz-.5)*.05));continue;}
    if(ty>2.5){bool arm=rad<.09;float hw=rad>.165?.070:arm?rad:.062,y=arm?l+(nz-.5)*.008:max(abs(d.y+(nz-.5)*.012),(length(d.xz)-rad*1.2)*2.);if(!arm&&rad<.165&&vBP.x*w.x<0.||rad>.165&&vBP.z-w.z<-.165)y=9.;float b=1.-smoothstep(hw-.004,hw+.002,y);gBan=max(gBan,b);continue;}
    float e=l+(nz-.5)*rad*.9+(nf-.5)*rad*.35;gGore=max(gGore,1.-smoothstep(rad*.62,rad*.8,e));float hl=1.-smoothstep(rad*.18,rad*.42,e);gHole=max(gHole,hl);gBN+=d/max(l,1e-3)*(1.-smoothstep(rad*.3,rad,e));
    float st=smoothstep(rad*2.1,rad*.8,l+(nz-.5)*rad*2.4);float dr=w.y-vBP.y;float hx=length(d.xz)+(texture2D(uNoise,vec2(vBP.x*6.+vBP.z*6.,vBP.y*.35)).b-.45)*rad*1.5;float run=step(0.,dr)*smoothstep(rad*.8,rad*.2,hx)*smoothstep(fl.y*.9+.06,0.,dr);gWetB=max(gWetB,max(st,run));}
  float drench=smoothstep(1.04-fl.y*.27,1.13-fl.y*.27,nz*.68+nf*.42+.12);gWetB=max(gWetB,drench*.9);
  gGore=max(gGore,smoothstep(.02,.12,vSev+(nz-.5)*.05));gGore*=1.-gBan;gWetB*=1.-gBan;gSoak*=1.-gBan;
  if(gBan>0.){float q=vBP.y*78.+vBP.x*17.+vBP.z*11.,ed=smoothstep(.0,.16,fract(q*.32))*smoothstep(1.,.80,fract(q*.32)),wv=.86+.14*sin(vBP.y*2300.)*sin((vBP.x+vBP.z)*2300.);vec3 gz=vec3(.46,.43,.37)*(.60+.40*ed)*wv*(.72+.5*nf);gz=mix(gz,vec3(.17,.017,.012),gSeep*smoothstep(.25,.62,nf+nz*.4)*.88);diffuseColor.rgb=mix(diffuseColor.rgb,gz,gBan);gBN+=vec3(0.,(ed-.6)*.5,0.)*gBan;}
  {float d=gWetB*(.55+.75*nf);vec3 tr=exp(-d*vec3(2.5,5.6,6.2));diffuseColor.rgb=diffuseColor.rgb*tr+(vec3(.0135,.0016,.0012)+vec3(.034,.0018,.0012)*gSoak*(.4+.9*nf))*(1.-tr.g);}
  vec3 meat=mix(vec3(.040,.0042,.0034),vec3(.105,.017,.012),smoothstep(.42,.85,nf));meat=mix(meat,vec3(.24,.17,.11),smoothstep(.84,.93,nf)*.55);meat=mix(meat,vec3(.007,.0009,.0008),gHole);
  diffuseColor.rgb=mix(diffuseColor.rgb,meat,gGore);
  // fire: q is how long ago, in metres, the front went past this spot. Seared, then blistered, then charcoal with cracks down to the red
  float gCh=0.,gCk=0.,gBl=0.,gAsh=0.,gEm=0.;if(fl.z>0.){vec3 fo=vec3(texelFetch(uBones,ivec2(69,R),0).w,texelFetch(uBones,ivec2(70,R),0).w,texelFetch(uBones,ivec2(71,R),0).w),fd=vBP-fo;fd.y*=fd.y>0.?.55:1.5;
    vec3 n2=texture2D(uNoise,vBP.xy*vec2(3.9,3.1)+vBP.z*2.3).rgb;float q=fl.z*2.2-length(fd)-(nz-.5)*.42-(nf-.5)*.16;
    if(kd==4&&q>.05+nf*.45)discard;
    float se=smoothstep(-.10,.16,q);gBl=smoothstep(.10,.42,q+(n2.r-.5)*.5)*(kd==0?1.:.75);gCh=smoothstep(.34,.95,q+(n2.g-.5)*.75+(kd==0?0.:.16));
    float c1=abs(n2.r-.5+(nf-.5)*.10),c2=abs(nz-.47+(n2.b-.5)*.12);gCk=max(1.-smoothstep(.010,.050,c1),(1.-smoothstep(.006,.034,c2))*.8);
    diffuseColor.rgb*=mix(vec3(1.),kd==0?vec3(.50,.30,.20):vec3(.34,.25,.18),se);
    vec3 raw=mix(vec3(.090,.014,.009),vec3(.21,.062,.034),smoothstep(.45,.85,nf));diffuseColor.rgb=mix(diffuseColor.rgb,kd==0?raw:raw*.45,gBl*(1.-gCh)*smoothstep(.36,.62,n2.b*.6+nf*.4)*.85);
    vec3 coal=vec3(.0062,.0057,.0056)*(.5+1.3*nf)+vec3(.012,.009,.0075)*smoothstep(.60,.85,n2.b);coal=mix(coal,vec3(.060,.0060,.0036),gCk*.75*smoothstep(.56,.72,n2.g*.6+nz*.4)*(kd==0?1.:.35));coal*=1.-gCk*.6;
    gAsh=smoothstep(.9,2.1,q)*smoothstep(.50,.74,n2.g*.6+nf*.4)*(1.-gCk);coal=mix(coal,vec3(.088,.085,.083)*(.6+.8*nf),gAsh*(.85-.55*fl.x));
    diffuseColor.rgb=mix(diffuseColor.rgb,coal,gCh);gGore*=1.-gCh*.85;gWetB*=1.-gCh;
    // what still glows: the edge that is being eaten, then only the cracks, brightest where the air gets at them
    float air=.55+.45*sin(uTime*2.3+n2.g*17.+vBP.y*4.)*sin(uTime*1.1+n2.b*11.);float pt=smoothstep(.50,.78,texture2D(uNoise,vBP.xy*1.3+vBP.z*.9+3.7).g*.7+nz*.3+fl.x*.10);gEm=fl.x*(smoothstep(-.02,.04,q)*smoothstep(.13,.05,q)*(.2+nf*.9)*.8+gCk*gCh*pt*air*.62+gCh*smoothstep(.74,.96,nf)*pt*fl.x*.34*air);}
`
export class Crowd{
  constructor(scene,rows=2048){this.scene=scene;this.rows=rows;this.data=new Float32Array(TW*rows*4);const t=this.tex=new THREE.DataTexture(this.data,TW,rows,THREE.RGBAFormat,THREE.FloatType);t.needsUpdate=true;this.uB={value:t};this.free=[];for(let i=rows-1;i>=0;i--)this.free.push(i);this.types={};this.dirty=new Set();this.full=true;this.tris=0;this.draws=0}
  alloc(){return this.free.pop()??-1}
  release(r){if(r>=0){this.data.fill(0,r*TW*4,(r+1)*TW*4);this.dirty.add(r);this.free.push(r)}}
  add(ch,{max=256,eye=.0}={}){
    const mk=(lod,shadowOnly)=>{const g=new THREE.InstancedBufferGeometry();for(const k in ch.attrs)g.setAttribute(k,ch.attrs[k]);g.setIndex(ch.lods[lod]);const a=new THREE.InstancedBufferAttribute(new Float32Array(max),1);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute('aRow',a);g.instanceCount=0;return g}
    const mat=new THREE.MeshStandardMaterial({map:ch.map,normalMap:ch.nrm,roughness:1,metalness:0,side:THREE.DoubleSide})
    const uni={uBones:this.uB,uEye:{value:eye}}
    const vMain=/*glsl*/`ivec2 rr=ivec2(int(aRow+.5),0);vRow=rr;vKind=aPK.w;vec3 bp=position.xyz/16000.+vec3(0.,1.,0.);vBP=bp;{float fz=texelFetch(uBones,ivec2(68,rr.x),0).z;if(fz>0.&&aPK.w<2.5){vec3 fo=vec3(texelFetch(uBones,ivec2(69,rr.x),0).w,texelFetch(uBones,ivec2(70,rr.x),0).w,texelFetch(uBones,ivec2(71,rr.x),0).w),fd=bp-fo;fd.y*=fd.y>0.?.55:1.5;float q=smoothstep(.2,1.3,fz*2.2-length(fd));bp-=normalize(normal.xyz)*q*(aPK.w>.5?.0105:.0050)*(.55+.45*sin(bp.y*47.+bp.x*61.)*sin(bp.z*53.+bp.y*19.));}}float sv;mat4 sm=skinM(rr.x,sv);vSev=sv;vec3 transformed=(sm*vec4(bp,1.)).xyz;`
    patch(mat,{crowd:true,uniforms:uni,key:'crowd',vertHead:SK+'flat varying ivec2 vRow;varying vec3 vBP;varying float vSev;flat varying float vKind;',
      vertMain:vMain,fragHead:'uniform float uEye;',fragMap:FRAG,
      fragSurface:/*glsl*/`vec3 nrT=texture2D(normalMap,vNormalMapUv).xyz;if(nrT.x+nrT.y<.3||nrT.z<.12)nrT=vec3(.5,.5,.8);roughnessFactor=max(.3,nrT.z);{vec2 nn=nrT.xy*2.-1.;vec3 q0=dFdx(vWP),q1=dFdy(vWP);normal=normalize(tbn*vec3(nn*1.15,sqrt(max(0.,1.-dot(nn,nn)))));}
        normal=normalize(normal+(viewMatrix*vec4(gBN*.55*gGore,0.)).xyz);roughnessFactor=mix(roughnessFactor,.50+.28*nf,gWetB*.7);roughnessFactor=mix(roughnessFactor,.27+.33*nf,gGore);if(fl.z>0.){roughnessFactor=mix(roughnessFactor,.40+.25*nf,gBl*(1.-gCh));roughnessFactor=mix(roughnessFactor,.88+.12*gAsh,gCh);
          vec3 sx=(viewMatrix*vec4(dFdx(vWP),0.)).xyz,sy=(viewMatrix*vec4(dFdy(vWP),0.)).xyz,r1=cross(sy,normal),r2=cross(normal,sx);float hh=(gBl*nf*.5-gCk*1.1)*gCh+gBl*(1.-gCh)*nf*.7,dt=dot(sx,r1);if(abs(dt)>1e-12)normal=normalize(abs(dt)*normal-sign(dt)*.0075*(dFdx(hh)*r1+dFdy(hh)*r2));}
        if(kd==5&&uEye>0.)totalEmissiveRadiance+=vec3(1.,.78,.45)*uEye*(1.-fl.w)*(1.-gCh);if(gEm>0.)totalEmissiveRadiance+=mix(vec3(1.15,.115,.010),vec3(3.2,.80,.10),clamp(gEm*1.3,0.,1.))*gEm;`,
      post:s=>{s.vertexShader=s.vertexShader.replace(/#include <beginnormal_vertex>/,`vec3 objectNormal;{float s0;mat4 m0=skinM(int(aRow+.5),s0);objectNormal=normalize((m0*vec4(normal.xyz,0.)).xyz+vec3(0.,1e-5,0.));}`).replace('#include <begin_vertex>','')
        s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>','').replace('#include <roughnessmap_fragment>','float roughnessFactor=roughness;')}})
    const dm=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});dm.onBeforeCompile=s=>{s.uniforms.uBones=this.uB;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+SK).replace('#include <begin_vertex>','float sv;vec3 transformed=(skinM(int(aRow+.5),sv)*vec4(position.xyz/16000.+vec3(0.,1.,0.),1.)).xyz;')};dm.customProgramCacheKey=()=>'crowdD'
    const ms=[0,1].map(l=>{const m=new THREE.Mesh(mk(l),mat);m.frustumCulled=false;m.castShadow=true;m.receiveShadow=true;m.customDepthMaterial=dm;m.matrixAutoUpdate=false;m.visible=false;this.scene.add(m);return m})
    return this.types[ch.name]={ch,mat,ms,max,uni,n:[0,0]}
  }
  setRow(r,M){this.data.set(M,r*TW*4);this.dirty.add(r)}
  wound(r,i,x,y,z,type,rad){this.data.set([x,y,z,type+Math.min(.95,rad)],(r*TW+60+i)*4);this.dirty.add(r)}
  flags(r,a,blood,burn,dead){this.data.set([a,blood,burn,dead],(r*TW+68)*4);this.dirty.add(r)}
  // where fire took hold, in the pose the body was modelled in
  front(r,x,y,z){const d=this.data,o=(r*TW+69)*4;d[o+3]=x;d[o+7]=y;d[o+11]=z;this.dirty.add(r)}
  tint(r,top,legs,skin){this.data.set([...top,0,...legs,0,...skin,0],(r*TW+69)*4);this.dirty.add(r)}
  clear(){this.data.fill(0);this.free=[];for(let i=this.rows-1;i>=0;i--){this.free.push(i);this.dirty.add(i)}}
  begin(){for(const k in this.types){const t=this.types[k];t.n[0]=t.n[1]=0}}
  draw(name,row,lod){const t=this.types[name];if(t.n[lod]>=t.max)return;t.ms[lod].geometry.attributes.aRow.array[t.n[lod]++]=row}
  end(renderer){this.tris=0;for(const k in this.types){const t=this.types[k];for(let l=0;l<2;l++){const m=t.ms[l],n=t.n[l];m.visible=n>0;m.geometry.instanceCount=n;if(n){const a=m.geometry.attributes.aRow;a.clearUpdateRanges();a.addUpdateRange(0,n);a.needsUpdate=true;this.tris+=n*t.ch.tris[l]}}}
    // upload only the rows that changed
    const gl=renderer.getContext(),p=renderer.properties.get(this.tex);if(!p.__webglTexture){renderer.initTexture(this.tex);this.dirty.clear();return}
    if(this.dirty.size){const rs=[...this.dirty].sort((a,b)=>a-b);this.dirty.clear();renderer.state.activeTexture(gl.TEXTURE0);renderer.state.bindTexture(gl.TEXTURE_2D,p.__webglTexture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,0);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,0)
      let i=0;while(i<rs.length){let j=i;while(j+1<rs.length&&rs[j+1]-rs[j]<=3)j++;const a=rs[i],n=rs[j]-a+1;gl.texSubImage2D(gl.TEXTURE_2D,0,0,a,TW,n,gl.RGBA,gl.FLOAT,this.data,a*TW*4);i=j+1}}}
}
