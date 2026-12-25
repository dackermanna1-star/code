// Renderer + frame graph: shadow maps -> light field -> HDR scene (MSAA) -> AO -> volumetric fog -> bloom -> grade/upscale
import * as THREE from 'three'
import {U,WORLD,GLSL_WORLD,GLSL_BEAM} from './shared.js'
import {Scars} from './scars.js'
const V=/*glsl*/`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`
const tri=new THREE.BufferGeometry();tri.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));tri.setAttribute('uv',new THREE.BufferAttribute(new Float32Array([0,0,2,0,0,2]),2))
class Pass{constructor(frag,uniforms,o={}){this.mat=new THREE.ShaderMaterial({vertexShader:V,fragmentShader:frag,uniforms,depthTest:false,depthWrite:false,...o});this.scene=new THREE.Scene();const m=new THREE.Mesh(tri,this.mat);m.frustumCulled=false;this.scene.add(m);this.cam=new THREE.Camera();this.u=uniforms}
  draw(r,t){r.setRenderTarget(t);r.render(this.scene,this.cam)}}
const HF={type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,generateMipmaps:false}

// ------------------------------------------------------------------ light field
// Every lamp, fire, flash and explosion is a quad in a top-down map of the neighbourhood. Each texel ray-marches the
// occluder map (walls with window and door gaps, cars, fences, ceilings), so light spills out of windows and people read
// correct soft shadows. Cost does not depend on how many lights a pixel sees.
export class LightField{
  constructor(r,res=7){this.r=r;const w=this.w=WORLD.w*res|0,h=this.h=WORLD.d*res|0
    const o={...HF,count:2};this.stat=new THREE.WebGLRenderTarget(w,h,o);this.dyn=new THREE.WebGLRenderTarget(w,h,o)
    for(const t of[...this.stat.textures,...this.dyn.textures]){t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping}
    U.uLF0.value=this.dyn.textures[0];U.uLF1.value=this.dyn.textures[1]
    this.ow=WORLD.w*6;this.oh=WORLD.d*6;this.occ=new Uint8Array(this.ow*this.oh*4);this.occT=new THREE.DataTexture(this.occ,this.ow,this.oh);this.occT.magFilter=THREE.LinearFilter;this.occT.minFilter=THREE.LinearFilter;U.uOcc.value=this.occT
    this.lights=[];this.dirty=true;this.occDirty=true
    const g=this.g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3])
    this.max=192;this.a=new THREE.InstancedBufferAttribute(new Float32Array(this.max*4),4);this.b=new THREE.InstancedBufferAttribute(new Float32Array(this.max*4),4);this.a.setUsage(THREE.DynamicDrawUsage);this.b.setUsage(THREE.DynamicDrawUsage);g.setAttribute('aA',this.a);g.setAttribute('aB',this.b)
    const m=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,depthTest:false,depthWrite:false,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor,blendEquation:THREE.AddEquation,
      uniforms:{uOcc:U.uOcc,uWorld:U.uWorld},
      vertexShader:/*glsl*/`in vec4 aA,aB;uniform vec4 uWorld;out vec2 vP;flat out vec4 A,B;void main(){A=aA;B=aB;vP=aA.xz+position.xy*aA.w;gl_Position=vec4((vP-uWorld.xy)*uWorld.zw*2.-1.,0.,1.);}`,
      fragmentShader:/*glsl*/`precision highp float;in vec2 vP;flat in vec4 A,B;uniform sampler2D uOcc;uniform vec4 uWorld;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;
      float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){vec2 d=A.xz-vP;float r=length(d);if(r>A.w)discard;float hL=A.y;float H=hL-1.;float d2=r*r+H*H+.35;float win=1.-pow(min(1.,r/A.w),4.);win*=win;float f=win/d2;
        float cone=B.w;if(cone>0.)f*=smoothstep(cone*1.25,cone*.55,r/max(.2,hL-.3));
        if(f<1e-5)discard;float vis=1.;int N=A.w>20.?int(clamp(r*5.,22.,96.)):22;float j=ign(gl_FragCoord.xy);
        for(int i=0;i<96;i++){if(i>=N)break;float t=(float(i)+j)/float(N);float y=mix(1.,hL,t);vec2 p=vP+d*t;vec4 o=textureLod(uOcc,(p-uWorld.xy)*uWorld.zw,0.);
          float near=smoothstep(.0,.35,r*t)*smoothstep(.0,.45,r*(1.-t)+.12);
          float wall=smoothstep(-.12,.12,o.r*8.-y);float open=o.b*smoothstep(.75,.95,y)*(1.-smoothstep(2.05,2.2,y));wall*=1.-open;
          float ceil_=o.g*smoothstep(2.6,2.75,y);
          vis*=1.-.92*max(wall,ceil_)*near;if(vis<.02)break;}
        vec3 c=B.rgb*f*vis;float l=dot(c,vec3(.33));vec2 dn=r>1e-3?d/r:vec2(0.);o0=vec4(c,l*hL);o1=vec4(dn*l,l*r,l);}`})
    this.scene=new THREE.Scene();const q=new THREE.Mesh(g,m);q.frustumCulled=false;this.scene.add(q);this.cam=new THREE.Camera()
    this.copy=new Pass(`precision highp float;in vec2 vUv;uniform sampler2D a,b;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;void main(){o0=texture(a,vUv);o1=texture(b,vUv);}`,{a:{value:this.stat.textures[0]},b:{value:this.stat.textures[1]}},{glslVersion:THREE.GLSL3});this.copy.mat.vertexShader='out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
    this.temp=[]}
  add(o){const l={x:0,y:2,z:0,r:1,g:1,b:1,i:1,range:10,cone:0,on:true,dyn:false,...o};this.lights.push(l);this.dirty=true;return l}
  remove(l){const i=this.lights.indexOf(l);if(i>=0){this.lights.splice(i,1);this.dirty=true}}
  flash(x,y,z,r,g,b,i,range,life=.05){this.temp.push({x,y,z,r,g,b,i,range,cone:0,life,t:life})}
  // rasterise an oriented box into the occluder map. ch: 0 solid height, 1 ceiling, 2 opening
  box(x,z,hx,hz,rot,h,ch=0){const S=6,c=Math.cos(rot),s=Math.sin(rot),R=Math.hypot(hx,hz)+.2;const x0=Math.max(0,((x-R-WORLD.x0)*S)|0),x1=Math.min(this.ow-1,((x+R-WORLD.x0)*S)|0),z0=Math.max(0,((z-R-WORLD.z0)*S)|0),z1=Math.min(this.oh-1,((z+R-WORLD.z0)*S)|0)
    const v=ch==0?Math.min(255,h/8*255):h*255;for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){const dx=(i+.5)/S+WORLD.x0-x,dz=(j+.5)/S+WORLD.z0-z;const u=dx*c-dz*s,w=dx*s+dz*c;if(Math.abs(u)<=hx+.06&&Math.abs(w)<=hz+.06){const k=(j*this.ow+i)*4+ch;this.occ[k]=h<0?0:Math.max(this.occ[k],v)}}
    this.occDirty=true}
  fill(list,rt,clear){let n=0;for(const l of list){if(!l.on&&l.on!==undefined||n>=this.max)continue;const k=l.i*(l.t!==undefined?Math.min(1,l.t/l.life):1);if(k<=0)continue;this.a.setXYZW(n,l.x,l.y,l.z,l.range);this.b.setXYZW(n,l.r*k,l.g*k,l.b*k,l.cone||0);n++}
    this.g.instanceCount=n;this.a.needsUpdate=this.b.needsUpdate=true;const r=this.r;r.setRenderTarget(rt);if(clear){r.setClearColor(0,0);r.clear(true,false,false)}if(n)r.render(this.scene,this.cam)}
  update(dt,cx,cz){const r=this.r,ac=r.autoClear;r.autoClear=false;if(this.occDirty){this.occT.needsUpdate=true;this.occDirty=false;this.dirty=true}
    if(this.dirty){this.fill(this.lights.filter(l=>!l.dyn),this.stat,true);this.dirty=false}
    this.copy.draw(r,this.dyn);const near=l=>Math.abs(l.x-cx)<34+l.range&&Math.abs(l.z-cz)<30+l.range
    this.fill([...this.temp,...this.lights.filter(l=>l.dyn&&l.on&&near(l))],this.dyn,false)
    for(let i=this.temp.length-1;i>=0;i--)if((this.temp[i].t-=dt)<=0)this.temp.splice(i,1)
    r.autoClear=ac}
}

// ------------------------------------------------------------------ permanent ground paint: r blood, g time of spill, b scorch, a dust
export class GroundPaint{
  constructor(r,res=22){this.r=r;this.rt=new THREE.WebGLRenderTarget(WORLD.w*res|0,WORLD.d*res|0,{format:THREE.RGBAFormat,type:THREE.UnsignedByteType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false});U.uPaint.value=this.rt.texture
    const N=this.max=512,g=this.g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3])
    this.a=new THREE.InstancedBufferAttribute(new Float32Array(N*4),4);this.b=new THREE.InstancedBufferAttribute(new Float32Array(N*4),4);g.setAttribute('aA',this.a);g.setAttribute('aB',this.b)
    const m=this.m=new THREE.ShaderMaterial({uniforms:{uAtlas:{value:null},uWorld:U.uWorld,uNow:U.uNow},depthTest:false,depthWrite:false,transparent:true,blending:THREE.CustomBlending,blendEquation:THREE.MaxEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,
      vertexShader:/*glsl*/`attribute vec4 aA,aB;uniform vec4 uWorld;varying vec2 vU;varying float vI,vM;void main(){float c=cos(aA.w),s=sin(aA.w);vec2 q=position.xy*vec2(aA.z,aB.x);vec2 p=aA.xy+vec2(q.x*c+q.y*s,-q.x*s+q.y*c);float t=aB.y;vU=(vec2(mod(t,4.),floor(t/4.))+(position.xy*.5+.5)*.98+.01)/4.;vI=aB.z;vM=aB.w;gl_Position=vec4((p-uWorld.xy)*uWorld.zw*2.-1.,0.,1.);}`,
      fragmentShader:/*glsl*/`uniform sampler2D uAtlas;uniform float uNow;varying vec2 vU;varying float vI,vM;void main(){float a=texture2D(uAtlas,vU).r*vI;if(a<.02)discard;gl_FragColor=vM<.5?vec4(a,a>.1?uNow:0.,0.,0.):vM<1.5?vec4(0.,0.,a,0.):vec4(0.,0.,0.,a);}`})
    this.scene=new THREE.Scene();const q=new THREE.Mesh(g,m);q.frustumCulled=false;this.scene.add(q);this.cam=new THREE.Camera();this.n=0;this.cleared=false
    this.wq=[];this.wm=new THREE.ShaderMaterial({uniforms:{uWorld:U.uWorld,uB:{value:new THREE.Vector4()},uA:{value:0}},depthTest:false,depthWrite:false,blending:THREE.NoBlending,vertexShader:'uniform vec4 uWorld,uB;uniform float uA;void main(){float c=cos(uA),s=sin(uA);vec2 q=position.xy*uB.zw,p=uB.xy+vec2(q.x*c+q.y*s,-q.x*s+q.y*c);gl_Position=vec4((p-uWorld.xy)*uWorld.zw*2.-1.,0.,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(0.);}'});this.ws=new THREE.Scene();const w=new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.wm);w.frustumCulled=false;this.wm.side=THREE.DoubleSide;this.ws.add(w)}
  // a clean floor again, for a building that has been put back up
  wipe(x,z,hx,hz,rot){this.wq.push([x,z,hx,hz,rot])}
  splat(x,z,rx,rz,rot,tile,i=1,mode=0){if(this.n>=this.max)return;this.a.setXYZW(this.n,x,z,rx,rot);this.b.setXYZW(this.n,rz,tile,i,mode);this.n++}
  flush(){const r=this.r,ac=r.autoClear;r.autoClear=false;if(!this.cleared){r.setRenderTarget(this.rt);r.setClearColor(0,0);r.clear(true,false,false);this.cleared=true}
    if(this.wq.length){r.setRenderTarget(this.rt);for(const w of this.wq){this.wm.uniforms.uB.value.set(w[0],w[1],w[2],w[3]);this.wm.uniforms.uA.value=w[4];this.wm.uniformsNeedUpdate=true;r.render(this.ws,this.cam)}this.wq.length=0}
    if(this.n){this.g.instanceCount=this.n;this.a.needsUpdate=this.b.needsUpdate=true;r.setRenderTarget(this.rt);r.render(this.scene,this.cam);this.n=0}r.autoClear=ac}
}

const RECON=/*glsl*/`uniform mat4 uIP;vec3 vpos(vec2 uv,float d){vec4 p=uIP*vec4(vec3(uv,d)*2.-1.,1.);return p.xyz/p.w;}`
export class Gfx{
  constructor(canvas,q){
    const r=this.r=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false,depth:false,alpha:false});r.outputColorSpace=THREE.LinearSRGBColorSpace;r.toneMapping=THREE.NoToneMapping;r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap;r.info.autoReset=false
    this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(32,1,4,130)
    this.q=q;this.scale=q.scale||1;this.exposure=1;this.fogDensity=.02;this.hurt=0;this.flashW=0;this.fade=1;this.sat=1;this.t=0;this.frame=0;this.ca=0;this.dof=0
    this.lf=new LightField(r,q.lf||7);this.paint=new GroundPaint(r,q.paint||22);this.scars=new Scars(r,q.scar||16);this.pump=1;this.glare=0;this.flashC=new THREE.Color(.63,.665,.7);this.heats=[]
    this.sun=new THREE.DirectionalLight(0xffffff,1);this.sun.castShadow=true;this.sun.shadow.mapSize.setScalar(q.shadow||2048);const c=this.sun.shadow.camera;c.left=-27;c.right=27;c.top=27;c.bottom=-27;c.near=1;c.far=110;this.sun.shadow.bias=-.0006;this.sun.shadow.normalBias=.035;this.sun.shadow.radius=2.2;this.scene.add(this.sun,this.sun.target)
    const f=this.flash=new THREE.SpotLight(0xfff1dc,0,34,.46,.55,1.35);f.castShadow=true;f.shadow.mapSize.setScalar(q.spot||1024);f.shadow.camera.near=.35;f.shadow.camera.far=36;f.shadow.bias=-.0012;f.shadow.normalBias=.02;f.shadow.radius=2;this.scene.add(f,f.target)
    this.sunDir=new THREE.Vector3(.4,.8,.3).normalize();this._makePasses();this.resize()}
  _makePasses(){const u=(o)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,{value:v}]))
    this.pAO=new Pass(/*glsl*/`varying vec2 vUv;uniform highp sampler2D tD;uniform vec2 uPx;uniform float uPr,uF;${RECON}
      float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      // half-size pixels sit right between two rows of the depth picture; read and rebuild both from the middle of one, or rounding draws stripes across the floor
      vec2 mid(vec2 u){return(floor(u/uPx+.25)+.5)*uPx;}
      void main(){vec2 V=mid(vUv);float d=texture2D(tD,V).r;if(d>=1.){gl_FragColor=vec4(1.);return;}vec3 P=vpos(V,d);vec2 e=uPx;
        vec3 r=vpos(V+vec2(e.x,0.),texture2D(tD,V+vec2(e.x,0.)).r)-P,l=P-vpos(V-vec2(e.x,0.),texture2D(tD,V-vec2(e.x,0.)).r),t=vpos(V+vec2(0.,e.y),texture2D(tD,V+vec2(0.,e.y)).r)-P,b=P-vpos(V-vec2(0.,e.y),texture2D(tD,V-vec2(0.,e.y)).r);
        vec3 N=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));float a0=ign(gl_FragCoord.xy)*6.2831;float occ=0.;float rad=uPr/-P.z;
        for(int i=0;i<10;i++){float fi=(float(i)+.5)/10.;float a=a0+float(i)*2.39996;float rr=fi*fi*.85+.05;vec2 o=vec2(cos(a),sin(a))*rr*rad;o.y*=uF;vec2 s=mid(V+o);vec3 q=vpos(s,texture2D(tD,s).r)-P;float L=length(q);float h=dot(q,N)/max(L,1e-4);occ+=max(0.,h-.12)*smoothstep(1.35,.25,L);}
        gl_FragColor=vec4(clamp(1.-occ/10.*2.3,0.,1.),d,0.,1.);}`,u({tD:null,uPx:new THREE.Vector2(),uIP:new THREE.Matrix4(),uPr:1,uF:1}))
    this.pBlur=new Pass(/*glsl*/`varying vec2 vUv;uniform sampler2D tA;uniform vec2 uDir;uniform float uK;void main(){vec4 c=texture2D(tA,vUv);vec4 s=c;float w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec4 q=texture2D(tA,vUv+uDir*float(i));float k=exp(-float(i*i)*.16)*exp(-abs(q.y-c.y)*uK);s+=q*k;w+=k;}gl_FragColor=vec4((s/w).x,c.y,0.,1.);}`,u({tA:null,uDir:new THREE.Vector2(),uK:900}))
    this.pFog=new Pass(/*glsl*/`varying vec2 vUv;uniform highp sampler2D tD;${GLSL_WORLD}${GLSL_BEAM}uniform float uCar;uniform mat4 uIVP,uSpotM,uSunM;uniform highp sampler2D tSpot,tSun;uniform vec3 uSpotP,uSpotD,uSpotC,uSunC,uAmb;uniform float uDen,uF,uSpotCos,uSunS;uniform vec4 uVol[8],uVolD[8];uniform int uVolN;
      #include <packing>
      float n2(vec2 p){return texture2D(uNoise,p).r;}
      // sixteen even offsets in a 4x4 tile: exactly what the five-tap blur behind this can take out without leaving stripes
      float b2(vec2 a){a=floor(a);return fract(a.x*.5+a.y*a.y*.75);}float b4(vec2 a){return b2(a*.5)*.25+b2(a)+.03125;}
      float n3(vec3 p){float z=floor(p.y),f=p.y-z;f=f*f*(3.-2.*f);vec2 o=vec2(.37,.71);vec2 q=vec2(p.x*.8+p.z*.6,p.z*.8-p.x*.6);return mix(textureLod(uNoise,q+z*o,0.).g,textureLod(uNoise,q+(z+1.)*o,0.).g,f);}
      void main(){float d=texture2D(tD,vUv).r;vec4 q=uIVP*vec4(vec3(vUv,d)*2.-1.,1.);vec3 E=q.xyz/q.w,D=normalize(E-uCam);float top=7.5;float t1=length(E-uCam);if(D.y<-.01)t1=min(t1,(uCam.y+.8)/-D.y);float t0=clamp((top-uCam.y)/D.y,0.,t1);
        const int N=26;int M=14;// smoke and dust clouds: march the slab they fill, not just the ground haze
        float v0=1e9,v1=0.;for(int q=0;q<uVolN;q++){vec3 oc=uCam-uVol[q].xyz;float b=dot(oc,D),c=dot(oc,oc)-uVol[q].w*uVol[q].w,h=b*b-c;if(h>0.){h=sqrt(h);v0=min(v0,-b-h);v1=max(v1,-b+h);}}bool cl=v1>max(v0,0.);if(cl){t0=clamp(min(t0,v0),0.,t1);M=26;}
        float st=(t1-t0)/float(M);float j=fract(b4(gl_FragCoord.xy)+uF*.61803);vec3 L=vec3(0.),Em=vec3(0.);float T=1.;
        for(int i=0;i<N;i++){if(i>=M||T<.015)break;vec3 p=uCam+D*(t0+(float(i)+j)*st);float w=n2(p.xz*.022+uTime*vec2(.004,.0022))*n2(p.xz*.07-uTime*vec2(.009,-.006)+p.y*.05);float inn=texture2D(uOcc,wuv(p.xz)).g*(1.-smoothstep(2.6,2.9,p.y));
          float den=uDen*exp(-max(0.,p.y)*.36)*(.35+2.4*w)*mix(1.,.25,inn);float alb=1.;vec3 em=vec3(0.);
          float sh=1.;if(cl){float sm=0.,sa=0.,nn=-1.,lo=0.,hs=0.;for(int q=0;q<uVolN;q++){vec3 e=(p-uVol[q].xyz)/uVol[q].w;float r2=dot(e,e);if(r2>1.)continue;
              // a ball of burning gas: solid billows that swell with it and roll over, hot in the folds, sooty on the outside
              if(uVolD[q].z>.004){float rd=length(e.xz),W=uVolD[q].w;float sd=floor(W*.125);W-=sd*8.;vec3 s=vec3(e.x*.21,e.y*2.7-W*(1.5-2.*rd)+sd*3.,e.z*.21)+vec3(sd*.37,0.,sd*.23);float a0=clamp((n3(s)-.5)*2.3+.5,0.,1.),b0=min(1.,abs(n3(vec3(s.x*2.7+.4,s.y*2.3+5.,s.z*2.7))-.5)*4.6),nq=a0*.66+b0*.34;float k=smoothstep(0.,.10,nq-(-.12+1.10*r2))*uVolD[q].x;if(k>0.){float T_=clamp(uVolD[q].z*(1.30-1.15*r2+(.5-b0)*.95+(.5-a0)*.35),0.,1.7);float I=pow(T_,2.7)*7.;em+=vec3(1.,.09+.42*T_,.004+.15*T_*T_)*I*k;sm+=k;sa+=k*uVolD[q].y;hs+=k*(b0-.5);}continue;}
              // billows: one coarse and one fine octave of rising noise, eaten away toward the rim
              if(nn<0.){vec3 s=p-vec3(uTime*.10,uTime*.42,0.);lo=n3(vec3(s.x*.075,s.y*.42,s.z*.075));nn=lo*.62+n3(vec3(s.x*.24,s.y*1.1+3.,s.z*.24))*.38;}
              float k=smoothstep(0.,.30,nn-(.24+.50*r2))*(1.-r2*r2)*uVolD[q].x;sm+=k;sa+=k*uVolD[q].y;}
            if(sm>0.){vec3 s=p-vec3(uTime*.10-.5,uTime*.42-.9,-.35);float up=n3(vec3(s.x*.075,s.y*.42,s.z*.075));sh=clamp(.62+(lo-up)*2.6+(p.y-1.6)*.10,.16,1.5);if(nn<0.)sh=clamp(1.+hs/sm*2.2+(p.y-1.6)*.08,.35,1.5);sh=mix(1.,sh,sm/(sm+den));alb=(den+sa)/(den+sm);den+=sm;}}
          if(den<=0.)continue;
          vec2 lu=wuv(p.xz);vec4 a=texture2D(uLF0,lu),b=texture2D(uLF1,lu);vec3 S=uAmb*mix(1.,.1,inn);
          if(b.w>1e-5){float hL=a.w/b.w,dd=b.z/b.w;float v=1.-smoothstep(hL-.1,hL+.3,p.y);float hi=smoothstep(2.2,3.4,hL);v*=mix(1.,smoothstep(2.1,.7,dd/max(.25,hL-p.y)),hi);S+=a.rgb*v*mix(.8,.9+1.5*p.y/hL,hi);}
          if(uSpotC.r>0.){vec3 ld=p-uSpotP;float r=length(ld);ld/=r;float c=dot(ld,uSpotD);if(c>uSpotCos&&r<(uCar>0.?44.:30.)){vec4 sp=uSpotM*vec4(p,1.);sp.xyz/=sp.w;float sd=unpackRGBAToDepth(texture2D(tSpot,sp.xy));float lit=step(sp.z-.0015,sd);float g=.6;float ph=.16*(1.-g*g)/pow(1.+g*g-2.*g*dot(D,-ld)*-1.,1.5);if(uCar>0.){vec3 f=normalize(vec3(uSpotD.x,0.,uSpotD.z)),q=p-uSpotP;S+=uSpotC*lit*carBeam(vec3(dot(q,vec3(f.z,0.,-f.x)),q.y,dot(q,f)),uCar>3.?0.:.6,uSpotD.y/length(uSpotD.xz)+.09)*smoothstep(44.,20.,r)*2.6/(2.+r*.9)*(.35+ph);}else S+=uSpotC*lit*smoothstep(uSpotCos,mix(uSpotCos,1.,.55),c)/(1.+r*r*.55)*(.35+ph);}}
          if(uSunC.r+uSunC.b>0.){vec4 sp=uSunM*vec4(p,1.);float lit=1.;if(sp.x>0.&&sp.x<1.&&sp.y>0.&&sp.y<1.)lit=step(sp.z-.002,unpackRGBAToDepth(texture2D(tSun,sp.xy)));S+=uSunC*lit;}
          float a1=exp(-den*st);L+=S*alb*sh*T*(1.-a1);Em+=em/den*T*(1.-a1);T*=a1;}
        L/=1.+1.6*max(L.r,max(L.g,L.b));gl_FragColor=vec4(L+Em,T);}`,{...U,...u({tD:null,uIVP:new THREE.Matrix4(),uSpotM:new THREE.Matrix4(),uSunM:new THREE.Matrix4(),tSpot:null,tSun:null,uSpotP:new THREE.Vector3(),uSpotD:new THREE.Vector3(),uSpotC:new THREE.Color(),uSunC:new THREE.Color(),uAmb:new THREE.Color(),uDen:.02,uF:0,uCar:0,uSpotCos:.9,uVol:[...Array(8)].map(()=>new THREE.Vector4()),uVolD:[...Array(8)].map(()=>new THREE.Vector4()),uVolN:0})});this.vols=[]
    this.pFBlur=new Pass(/*glsl*/`varying vec2 vUv;uniform sampler2D tA;uniform highp sampler2D tD;uniform vec2 uDir;void main(){float d0=texture2D(tD,vUv).r;vec4 s=vec4(0.);float w=0.;for(int i=-2;i<=2;i++){vec2 o=vUv+uDir*float(i);float k=exp(-float(i*i)*.22)*exp(-abs(texture2D(tD,o).r-d0)*260.);s+=texture2D(tA,o)*k;w+=k;}gl_FragColor=s/w;}`,u({tA:null,tD:null,uDir:new THREE.Vector2()}))
    this.pMix=new Pass(/*glsl*/`varying vec2 vUv;uniform sampler2D tC,tF,tAO;uniform highp sampler2D tD;uniform vec2 uFp;uniform sampler2D tN;uniform vec4 uShk[3],uHt[6];uniform int uShN,uHtN;uniform mat4 uIVP,uVP;uniform float uT;
        // a pressure front bends the light like a lens; hot air over a fire makes it swim
        vec2 warp(vec2 u){vec2 o=vec2(0.);if(uShN>0){vec4 q=uIVP*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.);vec3 P=q.xyz/q.w;for(int i=0;i<3;i++){if(i>=uShN)break;vec4 S=uShk[i];vec2 dd=P.xz-S.xy;float r=length(dd)+1e-3,w=.35+S.z*.075,x=(r-S.z)/w;if(abs(x)>3.||S.z<0.)continue;vec4 c=uVP*vec4(P.x+dd.x/r,P.y,P.z+dd.y/r,1.);vec2 k=c.xy/c.w*.5+.5-u;o-=k*exp(-x*x)*(.35-x)*S.w*.42;}}
          for(int i=0;i<6;i++){if(i>=uHtN)break;vec2 e=(u-uHt[i].xy)/uHt[i].zw;float f=smoothstep(1.,.15,length(e));if(f>0.){vec2 n=texture2D(tN,vec2(u.x*3.1,u.y*1.7-uT*.42)).rb+texture2D(tN,vec2(u.x*7.3+.3,u.y*3.9-uT*.9)).br*.6-.8;o+=n*f*uHt[i].w*.055;}}return o;}
        void main(){vec2 vU=vUv;if(uShN+uHtN>0)vU=clamp(vUv+warp(vUv),vec2(.001),vec2(.999));vec3 c=texture2D(tC,vU).rgb;float d=texture2D(tD,vU).r;float ao=texture2D(tAO,vU).r;float l=dot(c,vec3(.33));c*=mix(ao,1.,smoothstep(.6,3.,l)*.7);
        vec4 f=vec4(0.);float w=0.;for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec2 o=vU+(vec2(x,y)-.5)*uFp;float k=.02+exp(-abs(texture2D(tD,o).r-d)*500.);f+=texture2D(tF,o)*k;w+=k;}f/=w;
        gl_FragColor=vec4(min(c*f.a+f.rgb,vec3(60.)),1.);}`,{uShk:U.uShk,tN:U.uNoise,...u({tC:null,tF:null,tAO:null,tD:null,uFp:new THREE.Vector2(),uHt:[...Array(6)].map(()=>new THREE.Vector4()),uShN:0,uHtN:0,uIVP:new THREE.Matrix4(),uVP:new THREE.Matrix4(),uT:0})})
    this.pDown=new Pass(/*glsl*/`varying vec2 vUv;uniform sampler2D tA;uniform vec2 uPx;uniform float uT,uMx;void main(){vec2 p=uPx;vec3 c=texture2D(tA,vUv).rgb*4.;c+=texture2D(tA,vUv+vec2(-p.x,-p.y)).rgb+texture2D(tA,vUv+vec2(p.x,-p.y)).rgb+texture2D(tA,vUv+vec2(-p.x,p.y)).rgb+texture2D(tA,vUv+p).rgb;c/=8.;if(uT>0.){float l=max(c.r,max(c.g,c.b));c*=max(0.,l-uT)/max(l,1e-4);c=min(c,vec3(uMx));}gl_FragColor=vec4(c,1.);}`,u({tA:null,uPx:new THREE.Vector2(),uT:0,uMx:14}))
    this.pUp=new Pass(/*glsl*/`varying vec2 vUv;uniform sampler2D tA,tB;uniform vec2 uPx;uniform float uK;void main(){vec2 p=uPx;vec3 c=texture2D(tA,vUv+vec2(-p.x*2.,0.)).rgb+texture2D(tA,vUv+vec2(p.x*2.,0.)).rgb+texture2D(tA,vUv+vec2(0.,p.y*2.)).rgb+texture2D(tA,vUv+vec2(0.,-p.y*2.)).rgb+2.*(texture2D(tA,vUv+vec2(-p.x,p.y)).rgb+texture2D(tA,vUv+p).rgb+texture2D(tA,vUv+vec2(p.x,-p.y)).rgb+texture2D(tA,vUv-p).rgb);gl_FragColor=vec4(texture2D(tB,vUv).rgb+c/12.*uK,1.);}`,u({tA:null,tB:null,uPx:new THREE.Vector2(),uK:1}))
    this.pOut=new Pass(/*glsl*/`varying vec2 vUv;uniform sampler2D tC,tB,tN;uniform vec2 uPx,uRes;uniform float uExp,uTime,uHurt,uLow,uFade,uSat,uCA,uWhite,uDof,uGrain;uniform vec3 uWhC;
      vec3 S(vec2 u){return texture2D(tC,u).rgb;}
      vec3 so(vec2 u){vec3 c=S(u);return c/(1.+c);}
      vec3 tm(vec3 c){ // filmic curve (ACES fit by Hable/Hill), a little toe lift for playability
        const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=A*c;vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.432951)+.238081;return clamp(B*(a/b),0.,1.);}
      vec3 enc(vec3 c){return mix(1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,c*12.92,vec3(lessThan(c,vec3(.0031308))));}
      void main(){vec2 u=vUv;vec2 cc=u-.5;float r2=dot(cc,cc);vec3 c=S(u);
        // contrast-adaptive sharpening, doubles as the upscaler's detail recovery
        vec3 n=S(u+vec2(0.,uPx.y)),s=S(u-vec2(0.,uPx.y)),e=S(u+vec2(uPx.x,0.)),w=S(u-vec2(uPx.x,0.));vec3 t0=c/(1.+c),tn=n/(1.+n),ts=s/(1.+s),te=e/(1.+e),tw=w/(1.+w);vec3 mn=min(t0,min(min(tn,ts),min(te,tw))),mx=max(t0,max(max(tn,ts),max(te,tw)));vec3 amp=sqrt(clamp(min(mn,1.-mx)/max(mx,vec3(1e-4)),0.,1.));vec3 k=-amp*.135;vec3 sh=clamp((t0+(tn+ts+te+tw)*k)/(1.+4.*k),0.,.985);
        // a pixel that stands alone among its four neighbours is the see-through dither, not detail: melt it into them
        vec3 lw=vec3(.3,.59,.11);float y0=dot(t0,lw),ya=dot(tn,lw),yb=dot(ts,lw),yc=dot(te,lw),yd=dot(tw,lw);float al=max(min(min(ya,yb),min(yc,yd))-y0,y0-max(max(ya,yb),max(yc,yd)));sh=mix(sh,(t0+(tn+ts+te+tw)*.25)*.5,smoothstep(.05,.12,al));c=sh/(1.-sh);
        // the lens splits only the soft part of the picture into colours: moving single pixels would turn everything dithered purple
        vec2 ca=cc*(uCA+uHurt*.6)*r2*.024,ch=uPx*.5,cg=uPx*1.5;if(dot(ca/uPx,ca/uPx)>.06){
          vec3 a0=so(u+ch)+so(u-ch)+so(u+vec2(cg.x,-ch.y))+so(u+vec2(-cg.x,ch.y)),a1=so(u-ca+ch)+so(u-ca-ch)+so(u-ca+vec2(cg.x,-ch.y))+so(u-ca+vec2(-cg.x,ch.y)),a2=so(u+ca+ch)+so(u+ca-ch)+so(u+ca+vec2(cg.x,-ch.y))+so(u+ca+vec2(-cg.x,ch.y));
          vec2 k=clamp(vec2(c.r/(1.+c.r)+(a1.r-a0.r)*.25,c.b/(1.+c.b)+(a2.b-a0.b)*.25),0.,.985);c.rb=k/(1.-k);}
        if(uDof>.001){vec3 q=vec3(0.);float ww=0.;float ro=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;for(int i=0;i<22;i++){float a=float(i)*2.39996+ro,rr=sqrt((float(i)+.5)/22.);vec2 o=vec2(cos(a),sin(a))*rr*uDof*vec2(uRes.y/uRes.x,1.);vec3 z=S(u+o);float g=1.+dot(z,vec3(.6));q+=z*g;ww+=g;}c=q/ww;}
        c+=texture2D(tB,u).rgb*.055;c*=uExp;c+=uWhite*uWhC;
        float vg=smoothstep(1.05,.18,length(cc*vec2(1.05,1.)));c*=mix(.42,1.,vg);
        float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uSat*(1.-.75*uLow));c*=mix(vec3(1.),vec3(1.16,.78,.74),uLow*.7);
        c=tm(c*1.35);
        l=dot(c,vec3(.3,.59,.11));vec3 shd=vec3(.94,1.01,1.075),hil=vec3(1.045,1.,.945);c*=mix(shd,hil,smoothstep(.05,.6,l));
        c=enc(c);float g=fract(sin(dot(floor(u*uRes)+fract(uTime)*vec2(61.,37.),vec2(12.9898,78.233)))*43758.5453)-.5;c+=g*uGrain*(1.-l*.7);
        float bl=smoothstep(.16,.62,length(cc*vec2(1.,.92))+(texture2D(tN,u*vec2(1.6,1.)).r-.5)*.28);c=mix(c,c*vec3(.42,.07,.06)+vec3(.018,.001,.001),bl*uHurt*.92);
        gl_FragColor=vec4(c*uFade,1.);}`,u({tC:null,tB:null,tN:null,uPx:new THREE.Vector2(),uRes:new THREE.Vector2(),uExp:1,uTime:0,uHurt:0,uLow:0,uFade:1,uSat:1,uCA:.35,uWhite:0,uWhC:this.flashC,uDof:0,uGrain:.035}))
  }
  resize(){const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,this.q.dpr||1.5);this.r.setPixelRatio(1);this.cw=Math.max(2,Math.round(w*dpr));this.ch=Math.max(2,Math.round(h*dpr));this.r.setSize(this.cw,this.ch,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this._targets()}
  setScale(s){s=Math.round(Math.max(.45,Math.min(1,s))*20)/20;if(s!==this.scale){this.scale=s;this._targets()}}
  _targets(){for(const t of[this.main,this.mix,this.ao,this.ao2,this.fog,this.fog2,...(this.bl||[])])if(t){t.depthTexture&&t.depthTexture.dispose();t.dispose()}
    const W=this.W=Math.max(8,this.cw*this.scale|0),H=this.H=Math.max(8,this.ch*this.scale|0)
    this.main=new THREE.WebGLRenderTarget(W,H,{...HF,depthBuffer:true,samples:this.q.msaa??4});this.main.depthTexture=new THREE.DepthTexture(W,H,THREE.UnsignedIntType)
    this.mix=new THREE.WebGLRenderTarget(W,H,HF);const a=(k,o={})=>new THREE.WebGLRenderTarget(Math.max(4,W/k|0),Math.max(4,H/k|0),{...HF,...o});this.ao=a(2);this.ao2=a(2);const fk=this.q.fog||2;this.fog=a(fk);this.fog2=a(fk)
    this.bl=[];for(let i=1;i<=6;i++)this.bl.push(a(2**i));this.bu=null;if(this._bu)this._bu.forEach(t=>t.dispose());this._bu=[];for(let i=1;i<=5;i++)this._bu.push(a(2**i))
    U.uPrevC.value=this.mix.texture;U.uPrevD.value=this.main.samples>0?this.main.depthTexture:white();this.hist=false}
  render(dt){const r=this.r,c=this.camera;this.t+=dt;this.frame++;r.info.reset();U.uTime.value=this.t
    c.updateMatrixWorld();U.uCam.value.setFromMatrixPosition(c.matrixWorld)
    this.paint.flush();this.scars.flush();this.lf.update(dt,this.at?this.at.x:U.uPlayer.value.x,this.at?this.at.z:U.uPlayer.value.z)
    U.uSSR.value=this.hist&&this.q.ssr!==false?1:0
    const s=this.sun.shadow;s.autoUpdate=false;s.needsUpdate=this.frame%(this.q.sunEvery||2)===0||this.frame<4
    this.flash.shadow.autoUpdate=this.flash.intensity>0
    r.setRenderTarget(this.main);r.setClearColor(0x010204,1);r.clear();r.render(this.scene,c)
    const D=this.main.depthTexture,ip=c.projectionMatrixInverse;let u=this.pAO.u
    if(this.q.ao!==false){u.tD.value=D;u.uPx.value.set(1/this.W,1/this.H);u.uIP.value.copy(ip);u.uPr.value=c.projectionMatrix.elements[0]*.5;u.uF.value=c.aspect;this.pAO.draw(r,this.ao)
      for(const[d,a,b]of[[[1/this.ao.width,0],this.ao,this.ao2],[[0,1/this.ao.height],this.ao2,this.ao]]){this.pBlur.u.tA.value=a.texture;this.pBlur.u.uDir.value.set(...d);this.pBlur.draw(r,b)}}
    u=this.pFog.u;u.tD.value=D;u.uIVP.value.multiplyMatrices(c.matrixWorld,ip);u.uDen.value=this.fogDensity;u.uF.value=this.q.still?0:this.frame%32;const f=this.flash;u.uSpotC.value.copy(f.color).multiplyScalar(f.intensity*.05*(f.shadow.map?1:0));if(f.shadow.map){u.tSpot.value=f.shadow.map.texture;u.uSpotM.value.copy(f.shadow.matrix)}u.uSpotP.value.setFromMatrixPosition(f.matrixWorld);u.uSpotD.value.setFromMatrixPosition(f.target.matrixWorld).sub(u.uSpotP.value).normalize();u.uSpotCos.value=Math.cos(f.angle);u.uCar.value=f.decay>2?f.decay-1:0
    if(this.sun.shadow.map){u.tSun.value=this.sun.shadow.map.texture;u.uSunM.value.copy(this.sun.shadow.matrix);u.uSunC.value.copy(this.sun.color).multiplyScalar(this.sun.intensity*.10)}else u.uSunC.value.setRGB(0,0,0)
    {let n=0;if(this.vols.length>8)this.vols.sort((a,b)=>b.d*b.r-a.d*a.r);for(const v of this.vols){if(n>=8)break;if(v.d<.01)continue;u.uVol.value[n].set(v.x,v.y,v.z,v.r);u.uVolD.value[n++].set(v.d,v.a,v.h||0,v.w||0)}u.uVolN.value=n}
    u.uAmb.value.copy(U.uSkyCol.value).multiplyScalar(1+U.uLightning.value*14)
    this.pFog.draw(r,this.fog);for(const[d,a,b]of[[[1/this.fog.width,0],this.fog,this.fog2],[[0,1/this.fog.height],this.fog2,this.fog]]){this.pFBlur.u.tA.value=a.texture;this.pFBlur.u.tD.value=D;this.pFBlur.u.uDir.value.set(...d);this.pFBlur.draw(r,b)}
    u=this.pMix.u;u.tC.value=this.main.texture;u.tF.value=this.fog.texture;u.tAO.value=this.q.ao===false?white():this.ao.texture;u.tD.value=D;u.uFp.value.set(1/this.fog.width,1/this.fog.height);u.uShN.value=this.shocks||0;u.uT.value=this.t%64;if(this.shocks){u.uIVP.value.multiplyMatrices(c.matrixWorld,ip);u.uVP.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)}{let n=0;for(const h of this.heats){if(n>=6)break;_h.set(h.x,h.y+h.r*.9,h.z).project(c);if(Math.abs(_h.x)>1.2||Math.abs(_h.y)>1.2)continue;const s=c.projectionMatrix.elements[5]/Math.max(1,_h.set(h.x,h.y,h.z).distanceTo(c.position))*.5;_h.set(h.x,h.y+h.r*.9,h.z).project(c);u.uHt.value[n++].set(_h.x*.5+.5,_h.y*.5+.5,h.r*.8*s/c.aspect,h.r*1.25*s)}u.uHtN.value=n}this.pMix.draw(r,this.mix)
    let src=this.mix;for(let i=0;i<6;i++){const t=this.bl[i];this.pDown.u.tA.value=src.texture;this.pDown.u.uPx.value.set(1/src.width,1/src.height);this.pDown.u.uT.value=i?0:.9/this.exposure;this.pDown.u.uMx.value=14+46*this.glare;this.pDown.draw(r,t);src=t}
    let up=this.bl[5];for(let i=4;i>=0;i--){const t=this._bu[i];this.pUp.u.tA.value=up.texture;this.pUp.u.tB.value=this.bl[i].texture;this.pUp.u.uPx.value.set(1/up.width,1/up.height);this.pUp.u.uK.value=1.05;this.pUp.draw(r,t);up=t}
    u=this.pOut.u;u.tC.value=this.mix.texture;u.tB.value=up.texture;u.tN.value=U.uNoise.value;u.uPx.value.set(1/this.W,1/this.H);u.uRes.value.set(this.cw,this.ch);u.uExp.value=this.exposure*this.pump;u.uTime.value=this.q.still?0:this.t;u.uHurt.value=this.hurt;u.uLow.value=this.low||0;u.uFade.value=this.fade;u.uSat.value=this.sat;u.uCA.value=.08+this.ca;u.uWhite.value=this.flashW;u.uDof.value=this.dof*.013;this.pOut.draw(r,null)
    U.uPrevVP.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);this.hist=true}
}
const _h=new THREE.Vector3();let _w;function white(){if(!_w){_w=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);_w.needsUpdate=true}return _w}
