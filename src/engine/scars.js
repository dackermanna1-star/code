// Permanent ground damage. Every blast is drawn once into a map of the whole neighbourhood (r depth, g thrown-out material,
// b cracks, a char) that the ground shader reads for good, so a thousand marks cost the same as one. Craters are also real
// geometry: a dished skin seen through the hole in the road, and a height raster that feet, bodies and debris follow.
import * as THREE from 'three'
import {U,WORLD,GLSL_STONES,STONE_BAKE} from './shared.js'
import {patch} from './materials.js'
const DM=.8,SG=4,SW=WORLD.w*SG,SD=WORLD.d*SG,WOB=[[2,.10,1],[3,.08,1.7],[5,.06,2.3],[9,.045,3.1],[14,.03,.7]],RINGS=[.16,.32,.48,.62,.74,.84,.91,.955,1,1.05],SEG=30,VN=1+RINGS.length*SEG,TN=SEG*(2*RINGS.length-1),MAX=170
const wob=(t,s)=>{let v=1;for(const[k,a,b]of WOB)v+=a*Math.sin(k*t+b*s);return v}
const GW=`float wob(float t,float s){return 1.${WOB.map(([k,a,b])=>`+${a.toFixed(3)}*sin(${k.toFixed(1)}*t+${b.toFixed(2)}*s)`).join('')};}`
export class Scars{
  constructor(r,res=16){this.r=r;this.rt=new THREE.WebGLRenderTarget(WORLD.w*res|0,WORLD.d*res|0,{format:THREE.RGBAFormat,type:THREE.UnsignedByteType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false});U.uScar.value=this.rt.texture
    {const t=new THREE.WebGLRenderTarget(1024,1024,{format:THREE.RGBAFormat,type:THREE.UnsignedByteType,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true,anisotropy:4,depthBuffer:false}),sc=new THREE.Scene(),m=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:STONE_BAKE,depthTest:false,depthWrite:false}));m.frustumCulled=false;sc.add(m);r.setRenderTarget(t);r.render(sc,new THREE.Camera());r.setRenderTarget(null);m.geometry.dispose();m.material.dispose();U.uStone.value=t.texture}
    this.q=[];this.all=[];this.list=[];const N=this.max=64,g=this.g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);this.A=['aA','aB','aC'].map(k=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(N*4),4);g.setAttribute(k,a);return a})
    // aA x,z,half size,seed | aB crater radius,depth,hard surface,crack reach | aC char radius,char,throw reach,throw
    const m=new THREE.ShaderMaterial({uniforms:{uNoise:U.uNoise,uWorld:U.uWorld},depthTest:false,depthWrite:false,transparent:true,blending:THREE.CustomBlending,blendEquation:THREE.MaxEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,
      vertexShader:/*glsl*/`attribute vec4 aA,aB,aC;uniform vec4 uWorld;varying vec2 vP;varying vec4 vA,vB,vC;void main(){vA=aA;vB=aB;vC=aC;vP=position.xy*aA.z;gl_Position=vec4((aA.xy+vP-uWorld.xy)*uWorld.zw*2.-1.,0.,1.);}`,
      fragmentShader:/*glsl*/`uniform sampler2D uNoise;varying vec2 vP;varying vec4 vA,vB,vC;${GW}
      float h1(float x){return fract(sin(x*91.345+vA.w*7.13)*4375.85);}
      void main(){float r=length(vP),th=atan(vP.y,vP.x),s=vA.w;vec2 dir=vP/max(r,1e-3),w=vA.xy+vP;float edge=smoothstep(vA.z,vA.z*.82,r);if(edge<=0.)discard;
        float ra=texture2D(uNoise,dir*.42+s*.137).r,rb=texture2D(uNoise,dir*1.1+s*.31).r,n=texture2D(uNoise,w*.37).r,n2=texture2D(uNoise,w*1.3+.4).b;float rc=vB.x,rr=rc>0.?r/(rc*wob(th,s)):9.;
        float d=rr<1.?max(vB.z*.085,vB.y*(1.-pow(rr/.96,2.2)))*(.88+.24*n):0.;
        // thrown out in rays, thick at the lip, thinning to nothing
        float a=max(0.,r-rc*.9)/max(.05,vC.z-rc*.9),ej=vC.w*pow(clamp(1.-a/(.42+.95*ra),0.,1.),1.5)*(.62+.6*n2);ej*=smoothstep(.0,.12,r/max(.01,vC.z));
        // soot: solid in the middle, then streaks along the way the blast went
        float cr=max(.05,vC.x),core=1.-smoothstep(cr*.34,cr*(.52+.40*ra),r+(n2-.5)*cr*.22),rk=texture2D(uNoise,normalize(vP+(vec2(n,texture2D(uNoise,w.yx*.29).b)-.5)*(.25+r*.45))*1.1+s*.31).r,st=smoothstep(.50,.74,rk*.62+ra*.38)*smoothstep(.22,.62,n2*.6+n*.4)*pow(clamp(1.-r/(cr*(1.1+.9*ra)),0.,1.),.8);float ch=vC.y*max(core*(.80+.3*n),st*.92);
        // cracks: the ground gives way along lines out from the hole, then round it
        float ck=0.;if(vB.z>.1&&vB.w>0.){for(int i=0;i<13;i++){float f=float(i);float q=(f+.15+.7*h1(f))/13.*6.2832-3.14159;float L=vB.w*(.35+.75*h1(f+30.));if(r>L)continue;float da=th-q-.16*sin(r*2.3+f*4.)-(texture2D(uNoise,vec2(r*.23+f*.13,s)).r-.5)*.5;da=atan(sin(da),cos(da));float l=abs(da)*r;ck=max(ck,(1.-l/.13)*smoothstep(L,L*.6,r));}
          for(int i=0;i<3;i++){float f=float(i),R=rc*(1.45+.62*f)+(texture2D(uNoise,dir*.23+f*.3+s).r-.5)*rc*.8;float on=step(.40+.14*f,texture2D(uNoise,dir*.31+f*.41+s*.7).r);ck=max(ck,(1.-abs(r-R)/.12)*on);}ck*=vB.z;}
        gl_FragColor=vec4(d/${DM.toFixed(1)},max(0.,ej)*edge,max(0.,ck)*edge,clamp(ch,0.,1.)*edge);}`})
    this.scene=new THREE.Scene();const q=new THREE.Mesh(g,m);q.frustumCulled=false;this.scene.add(q);this.cam=new THREE.Camera();this.clear=true}
  // needs the town for what the ground is made of and how high it lies
  attach(T,scene,alb){this.T=T;T.dig=new Float32Array(SW*SD);T.digOn=false;const n=MAX*VN,A=(k,a,s,norm)=>{const b=new THREE.BufferAttribute(a,s,norm);b.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,b);return b},g=this.cg=new THREE.BufferGeometry();this.P=A('position',new Float32Array(n*3),3);this.N=A('normal',new Int8Array(n*4),4,true);this.K=A('aK',new Float32Array(n*4),4);this.D=A('aD',new Float32Array(n*2),2)
    const I=new Uint32Array(MAX*TN*3);let k=0;for(let c=0;c<MAX;c++){const o=c*VN;for(let i=0;i<SEG;i++){const j=(i+1)%SEG;I[k++]=o;I[k++]=o+1+j;I[k++]=o+1+i;for(let q=0;q<RINGS.length-1;q++){const a=o+1+q*SEG+i,b=o+1+q*SEG+j,e=a+SEG,f=b+SEG;I[k++]=a;I[k++]=b;I[k++]=f;I[k++]=a;I[k++]=f;I[k++]=e}}}g.setIndex(new THREE.BufferAttribute(I,1));g.setDrawRange(0,0);g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e4)
    const m=new THREE.MeshStandardMaterial({roughness:.95});patch(m,{paint:true,key:'crater',uniforms:{uAl2:{value:alb}},
      vertHead:'attribute vec4 aK;attribute vec2 aD;varying vec4 vK;varying vec2 vD;',vertMain:'vK=aK;vD=aD;',
      fragHead:GLSL_STONES+'uniform mediump sampler2DArray uAl2;varying vec4 vK;varying vec2 vD;vec4 cS;',
      // the skin is drawn over the ground, so keep only what the eye reaches through the opening
      fragMap:/*glsl*/`{vec3 d=uCam-vWP;vec2 o=vWP.xz+d.xz*((vD.y-vWP.y)/d.y);vec2 j=(vec2(texture2D(uNoise,o*1.9).b,texture2D(uNoise,o.yx*1.7+.3).b)-.5)*.09;if(texture2D(uScar,wuv(o+j)).r<.062)discard;cS=texture2D(uScar,wuv(vWP.xz));}`,
      fragSurface:/*glsl*/`{vec2 q=vWP.xz;vec2 r1=vec2(q.x*.8+q.y*.6,q.y*.8-q.x*.6),r2=vec2(q.x*.36-q.y*.93,q.x*.93+q.y*.36);vec4 w=texture2D(uNoise,q*.31),w2=texture2D(uNoise,r2*1.3);vec2 wb=(w.rg-.5)*.5;float dp=vD.x+(w2.b-.5)*.05+(w.b-.5)*.04;
        vec3 A=stones(r1*4.6+wb),B=stones(r2*10.+wb),C=stones(r1*24.);
        vec3 dirt=texture(uAl2,vec3(q*.62,19.)).rgb,sub=mix(vec3(.112,.074,.046),vec3(.205,.137,.080),smoothstep(.10,.42,dp))*(.55+1.1*dirt.g/.35*.5);
        vec3 top=vec3(.050,.036,.024)*(.6+.9*w2.r);vec3 turf=mix(top,sub,smoothstep(.07,.17,dp));
        vec3 gravel=mix(vec3(.17,.155,.135),vec3(.31,.295,.265),B.z)*mix(.35,1.,smoothstep(.02,.14,B.x));vec3 bed=mix(gravel,sub,smoothstep(.17,.30,dp+(w.g-.5)*.14));
        vec3 tar=mix(vec3(.030),vec3(.17,.165,.155),step(.62,C.z)*smoothstep(.04,.12,C.x)),con=mix(vec3(.36,.345,.315),vec3(.47,.455,.42),C.z)*(.75+.4*w2.r);float cut=smoothstep(.105,.085,dp);
        vec3 hard=mix(bed,mix(tar,con,vK.y),cut);vec3 wood=mix(vec3(.42,.29,.17)*(.45+.8*texture2D(uNoise,vec2(q.x*2.8,q.y*.25)).g),sub*.55,smoothstep(.05,.11,dp));
        vec3 c=turf*(1.-min(1.,vK.x+vK.z))+hard*vK.x+wood*vK.z;vec2 tl=vec2(C.y,C.z)*.6+.2;
        if(B.y<.55){float e=smoothstep(.03,.12,B.x);c=mix(c*.45,c*(.75+.8*B.z),e);tl=mix(tl,vec2(B.z,B.y/.55),e);}
        if(A.y<.36&&dp>.1){float e=smoothstep(.04,.12,A.x);c=mix(c*.35,mix(c,mix(turf,hard,vK.x),.4)*(.7+.9*A.z),e);tl=mix(tl,vec2(A.z,A.y*2.7),e);}
        // burnt over, with ash lying in the bottom and embers that take a while to go out
        float so=cS.a*smoothstep(.80,.48,w.r*.45+w2.b*.55);c=mix(c,vec3(.0105,.0092,.0085),so*.74);c*=mix(1.,.50,smoothstep(.02,.20,dp));float ash=smoothstep(.52,.72,w2.r*.6+w.b*.4)*smoothstep(.04,.2,dp);c=mix(c,vec3(.20,.19,.175)*(.5+.8*w2.b),ash*.26);
        diffuseColor.rgb=c;roughnessFactor=.95;metalnessFactor=0.;normal=normalize(normal+(viewMatrix*vec4((tl.x-.5)*.9,0.,(tl.y-.5)*.9,0.)).xyz);gHard=.45;
        float ag=uTime-vK.w;if(ag<26.){float pl=.75+.25*sin(uTime*2.1+B.z*40.);float gl=.42*smoothstep(.74,1.02,A.z*.55+B.z*.45+.22*exp(-ag*.6)+(w.r-.5)*.7)*exp(-ag*.3)*cS.a*mix(.10,1.,smoothstep(.12,.02,B.x))*(.35+.65*smoothstep(.30,.0,C.x))*smoothstep(.03,.14,dp)*pl;totalEmissiveRadiance+=vec3(2.6,.42,.030)*gl*(.35+1.5*gl);}
        // rain gathers where the ground is lowest
        float wt=smoothstep(.55,.85,uWet)*smoothstep(.16,.23,vD.x)*step(vK.z,.5);if(wt>0.){diffuseColor.rgb*=1.-.72*wt;roughnessFactor=mix(roughnessFactor,.06,wt);normal=normalize(mix(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz,wt*.95));totalEmissiveRadiance+=uSkyCol*.8*wt;}}`})
    m.depthFunc=THREE.AlwaysDepth;const me=this.mesh=new THREE.Mesh(g,m);me.frustumCulled=false;me.receiveShadow=true;me.matrixAutoUpdate=false;me.visible=false;me.renderOrder=-2;scene.add(me)}
  depth(c,x,z){const dx=x-c.x,dz=z-c.z,r=Math.hypot(dx,dz);if(r>c.r*1.45)return 0;const rr=r/(c.r*wob(Math.atan2(dz,dx),c.s));return rr<1?Math.max(c.hard*.085,c.D*(1-Math.pow(rr/.96,2.2))):0}
  // o: r crater radius, D depth, hard, crack, char [radius,strength], ej [reach,strength]
  mark(x,z,o){const s=o.s??Math.random()*40,cr=o.r||0,ch=o.char||[0,0],ej=o.ej||[0,0],e={x,z,s,r:cr,D:o.D||0,hard:o.hard||0,ck:o.crack||0,ch,ej,h:Math.max(cr*1.5,ch[0]*2,ej[0]*1.15,(o.crack||0)*1.05,.2)};this.q.push(e);if(!o.temp){this.all.push(e);if(this.all.length>900)this.all.shift()}if(cr>0)this.crater(e);return e}
  crater(e){const T=this.T;if(!T)return;let c=null;for(const k of this.list)if(Math.hypot(k.x-e.x,k.z-e.z)<k.r*.5&&k.r>e.r*.6){c=k;break}
    if(c){ // the same hole again: wider and deeper, up to a point
      c.r=Math.min(Math.max(c.r,2.4),Math.sqrt(c.r*c.r+e.r*e.r*.35));c.D=Math.min(.62,c.D+e.D*.3);c.t=U.uTime.value;Object.assign(e,{x:c.x,z:c.z,s:c.s,r:c.r,D:c.D})}
    else{c={x:e.x,z:e.z,r:e.r,D:e.D,hard:e.hard,s:e.s,t:e.old?-1e3:U.uTime.value};if(this.list.length>=MAX){let bi=0,bd=-1;this.list.forEach((k,i)=>{const d=Math.hypot(k.x-U.uPlayer.value.x,k.z-U.uPlayer.value.z);if(d>bd){bd=d;bi=i}});c.i=this.list[bi].i;this.list[bi]=c}else{c.i=this.list.length;this.list.push(c)}}
    T.digOn=true;for(let j=Math.max(1,((c.z-c.r*1.4-WORLD.z0)*SG)|0);j<=Math.min(SD-2,((c.z+c.r*1.4-WORLD.z0)*SG)|0);j++)for(let i=Math.max(1,((c.x-c.r*1.4-WORLD.x0)*SG)|0);i<=Math.min(SW-2,((c.x+c.r*1.4-WORLD.x0)*SG)|0);i++){const d=this.depth(c,(i+.5)/SG+WORLD.x0,(j+.5)/SG+WORLD.z0),k=j*SW+i;if(d>T.dig[k])T.dig[k]=d}
    for(const k of this.list)if(k===c||Math.hypot(k.x-c.x,k.z-c.z)<(k.r+c.r)*1.3)this.build(k)}
  build(c){const T=this.T,near=this.list.filter(k=>Math.hypot(k.x-c.x,k.z-c.z)<(k.r+c.r)*1.35),dep=(x,z)=>{let d=0;for(const k of near){const v=this.depth(k,x,z);if(v>d)d=v}return d},o=c.i*VN,P=this.P.array,N=this.N.array,K=this.K.array,D=this.D.array;let v=o;const put=(x,z)=>{const s=T.surfAt(x,z),g=T.groundY(x,z),d=dep(x,z),h=.07,nx=(dep(x+h,z)-dep(x-h,z))/(2*h),nz=(dep(x,z+h)-dep(x,z-h))/(2*h),l=127/Math.hypot(nx,1,nz);P[v*3]=x;P[v*3+1]=g-d;P[v*3+2]=z;N[v*4]=nx*l;N[v*4+1]=l;N[v*4+2]=nz*l;K[v*4]=s===1||s===2?1:0;K[v*4+1]=s===2?1:0;K[v*4+2]=s===3||s===5||s===8?1:0;K[v*4+3]=c.t;D[v*2]=d;D[v*2+1]=g;v++}
    put(c.x,c.z);for(const f of RINGS)for(let i=0;i<SEG;i++){const a=i/SEG*6.28319,r=c.r*wob(a,c.s)*f;put(c.x+Math.cos(a)*r,c.z+Math.sin(a)*r)}
    for(const[a,k]of[[this.P,3],[this.N,4],[this.K,4],[this.D,2]]){a.addUpdateRange(o*k,VN*k);a.needsUpdate=true;this.up=true}this.cg.setDrawRange(0,this.list.length*TN*3);this.mesh.visible=true}
  // houses stand again on a new night; what was done to the street stays
  reset(){const T=this.T,keep=s=>s!==3&&s!==4&&s!==5&&s!==8;const L=this.all.filter(e=>keep(T.surfAt(e.x,e.z)));this.all.length=0;this.list.length=0;T.dig.fill(0);T.digOn=false;this.cg.setDrawRange(0,0);this.mesh.visible=false;this.q.length=0;this.clear=true;for(const e of L){this.q.push(e);this.all.push(e);if(e.r>0){e.old=true;this.crater(e)}}}
  warm(r){r.setRenderTarget(this.rt);r.compile(this.scene,this.cam);r.setRenderTarget(null)}
  flush(){const r=this.r,ac=r.autoClear;if(!this.clear&&!this.q.length)return;r.autoClear=false;r.setRenderTarget(this.rt);if(this.clear){r.setClearColor(0,0);r.clear(true,false,false);this.clear=false}
    while(this.q.length){const L=this.q.splice(0,this.max);L.forEach((e,i)=>{this.A[0].setXYZW(i,e.x,e.z,e.h,e.s);this.A[1].setXYZW(i,e.r,e.D,e.hard,e.ck);this.A[2].setXYZW(i,e.ch[0],e.ch[1],e.ej[0],e.ej[1])});for(const a of this.A)a.needsUpdate=true;this.g.instanceCount=L.length;r.setRenderTarget(this.rt);r.render(this.scene,this.cam)}r.autoClear=ac}
}
