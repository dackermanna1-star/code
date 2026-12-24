// Trees, lawn tufts, fallen leaves
import * as THREE from 'three'
import {Geo,rng} from './geo.js'
import {patch} from '../engine/materials.js'
import {U} from '../engine/shared.js'
import {texture} from '../engine/assets.js'

export async function leafAtlas(){ // 2x2 clusters of a few dozen real maple/oak leaves
  const [m,o]=await Promise.all([texture('tex/leaf_maple.webp',{mips:false}),texture('tex/leaf_oak.webp',{mips:false})]);const N=1024,cv=document.createElement('canvas');cv.width=cv.height=N;const c=cv.getContext('2d'),R=rng(5)
  for(let k=0;k<4;k++){const im=k<3?m.image:o.image,g=k<3?3:4,s=im.width/g,cx=(k%2+.5)*N/2,cy=((k>>1)+.5)*N/2;c.save();c.beginPath();c.rect(cx-N/4+3,cy-N/4+3,N/2-6,N/2-6);c.clip();
    c.strokeStyle='#3a2b1c';c.lineWidth=5;for(let i=0;i<5;i++){const a=R(6.283);c.beginPath();c.moveTo(cx,cy);c.quadraticCurveTo(cx+Math.cos(a)*80,cy+Math.sin(a)*80,cx+Math.cos(a+.4)*190,cy+Math.sin(a+.4)*190);c.stroke()}
    for(let i=0;i<120;i++){const a=R(6.283),d=Math.pow(R(),.6)*205,z=R(38,74);c.save();c.translate(cx+Math.cos(a)*d,cy+Math.sin(a)*d);c.rotate(R(6.283));c.scale(1,R(.45,1));c.filter=`brightness(${R(.45,1.05)})`;c.drawImage(im,(R(g)|0)*s,(R(g)|0)*s,s,s,-z/2,-z/2,z,z);c.restore()}c.restore()}
  const t=new THREE.CanvasTexture(cv);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;return t}

function tree(seed,H,leafy){const g=new Geo(),R=rng(seed),L=[];const bark=[.62,.56,.52];
  const grow=(p,d,len,r,lv)=>{const seg=lv===0?5:lv===1?3:2;let q=p.slice(),v=d.slice(),rr=r;for(let i=0;i<seg;i++){const l=len/seg,t=[q[0]+v[0]*l,q[1]+v[1]*l,q[2]+v[2]*l],r1=rr*(lv===0?.86:.72);g.cyl(q[0],q[2],q[1],t[1],rr,r1,'bark',bark,lv===0?8:lv===1?5:3,false,t[0],t[2]);
      if(lv<3){const nb=lv===0?(i<1?0:3):lv===1?2:1;for(let b=0;b<nb;b++){const a=R(6.283),tilt=lv===0?R(.75,1.15):R(.5,.95);const ax=Math.cos(a),az=Math.sin(a);let e=[v[0]*Math.cos(tilt)+ax*Math.sin(tilt),v[1]*Math.cos(tilt)+(lv?R(-.1,.35):.15),v[2]*Math.cos(tilt)+az*Math.sin(tilt)];const m=Math.hypot(...e);e=e.map(x=>x/m);grow(t,e,len*(lv===0?R(.5,.72):R(.45,.65)),r1*(lv===0?.48:.6),lv+1)}}
      q=t;rr=r1;v=[v[0]+R(-.16,.16),v[1]+(lv?.08:0),v[2]+R(-.16,.16)];const m=Math.hypot(...v);v=v.map(x=>x/m)}
    if(lv>=2)L.push(q)};
  for(let i=0;i<5;i++){const a=i*1.2566+R(.4);g.cyl(Math.cos(a)*.55,Math.sin(a)*.55,-.05,.5,.05,H*.018,'bark',bark,4,false,0,0)}
  grow([0,0,0],[0,1,0],H,H*.034,0)
  const P=[],N=[],UV=[],C=[],I=[];let k=0;const top=H*1.05;if(leafy)for(const q of L){for(let c=0;c<leafy;c++){const s=R(.55,1.05),o=[q[0]+R(-.55,.55),q[1]+R(-.35,.4),q[2]+R(-.55,.55)];const a=R(6.283),b=R(.15,1.1),u=[Math.cos(a),0,Math.sin(a)],w=[-Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)],t=R(4)|0,tu=(t%2)/2,tv=(t>>1)/2,sh=R(.55,1.1)*(.55+.5*Math.min(1,o[1]/top)),hue=R();const n=[o[0]*.35,1.1,o[2]*.35],nl=Math.hypot(...n);for(const[x,y,U_,V_]of[[-1,-1,0,1],[1,-1,1,1],[1,1,1,0],[-1,1,0,0]]){P.push(o[0]+(u[0]*x+w[0]*y)*s*.62,o[1]+(u[1]*x+w[1]*y)*s*.62,o[2]+(u[2]*x+w[2]*y)*s*.62);N.push(...n.map(z=>z/nl));UV.push(tu+U_*.5,tv+V_*.5);C.push(sh*(hue<.4?1:.95),sh*(hue<.4?.62:.88),sh*.8)}I.push(k,k+1,k+2,k,k+2,k+3);k+=4}}
  let lg=null;if(k){lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(P,3));lg.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));lg.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));lg.setAttribute('color',new THREE.Float32BufferAttribute(C,3));lg.setIndex(I)}
  return{geo:g,leaves:lg}}
const WIND_U='uniform vec4 uShk[3];',WIND=/*glsl*/`{vec4 wp=vec4(transformed,1.);
#ifdef USE_INSTANCING
wp=instanceMatrix*wp;
#endif
float a=uTime*1.3+wp.x*.35+wp.z*.27;float h=max(0.,wp.y-2.)*.012*uWind.z;transformed.x+=(sin(a)+.5*sin(a*2.3+wp.y*2.))*h*2.2;transformed.z+=cos(a*.8+wp.y)*h*1.6;transformed.y+=sin(a*3.1+wp.x*5.)*.02*uWind.z;for(int i=0;i<3;i++){vec2 d=wp.xz-uShk[i].xy;float r=length(d)+1e-3,x=(uShk[i].z-r)/(1.6+uShk[i].z*.12);if(uShk[i].z>0.&&x>-.5&&x<4.){float f=min(1.6,uShk[i].w)*smoothstep(-.5,.1,x)*exp(-max(x,0.)*.8)*(1.+.4*sin(x*9.));transformed.xz+=d/r*f*min(.5,max(0.,wp.y-1.)*.11);}}}`
export function buildTrees(matWorld,atlas){const lm=new THREE.MeshStandardMaterial({map:atlas,vertexColors:true,alphaTest:.42,side:THREE.DoubleSide,roughness:.75});patch(lm,{tall:true,wind:true,nowet:true,key:'leaf',vertHead:WIND_U,vertMain:WIND});const dm=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:atlas,alphaTest:.45,side:THREE.DoubleSide})
  return[[1,6.6,2],[2,7.6,2],[3,5.6,3],[4,7.2,0],[5,8.6,1]].map(([s,h,l])=>{const t=tree(s*17,h,l);return{trunk:{geometry:t.geo.mesh(matWorld).geometry,material:matWorld},leaves:t.leaves&&{geometry:t.leaves,material:lm,depth:dm},h}})}

// lawn tufts + fallen leaves in 8 m chunks, drawn only around the camera
export class Lawn{
  constructor(scene,isLawn,mask,atlasTex){this.scene=scene;this.chunks=new Map();this.isLawn=isLawn;this.mask=mask
    const R=rng(3),P=[],N=[],T=[],I=[];let k=0;for(let b=0;b<8;b++){const a=R(6.283),r=R(.0,.09),x=Math.cos(a)*r,z=Math.sin(a)*r,h=R(.05,.115),w=R(.006,.011),f=R(6.283),l=R(.015,.06),c=Math.cos(f)*w,s=Math.sin(f)*w,d=R(6.283);P.push(x-c,0,z-s,x+c,0,z+s,x+Math.cos(d)*l+c*.35,h,z+Math.sin(d)*l+s*.35,x+Math.cos(d)*l-c*.35,h*.94,z+Math.sin(d)*l-s*.35);for(let i=0;i<4;i++)N.push(Math.cos(d)*.3,.95,Math.sin(d)*.3);T.push(0,0,1,1);I.push(k,k+1,k+2,k,k+2,k+3);k+=4}
    const g=this.tuft=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('aT',new THREE.Float32BufferAttribute(T,1));g.setIndex(I)
    const m=this.mat=new THREE.MeshStandardMaterial({roughness:.8,side:THREE.DoubleSide});patch(m,{nowet:true,key:'tuft',vertHead:'attribute vec4 aI;attribute float aT;varying float vT;varying vec2 vRoot;varying float vS;uniform sampler2D uPaint,uScar;uniform vec4 uWorld,uShk[3];',
      vertMain:/*glsl*/`{float an=aI.w*6.283;float c=cos(an),s=sin(an);float sc=aI.z;vec4 pt=texture2D(uPaint,(aI.xy-uWorld.xy)*uWorld.zw);sc*=1.-.55*smoothstep(.2,.7,pt.r)-.8*pt.b;{vec4 sr=texture2D(uScar,(aI.xy-uWorld.xy)*uWorld.zw);sc*=(1.-.86*smoothstep(.12,.6,sr.a))*(1.-.7*smoothstep(.1,.5,sr.g))*step(sr.r,.02);}vec3 q=vec3(transformed.x*c+transformed.z*s,transformed.y*sc,-transformed.x*s+transformed.z*c);
        float w=sin(uTime*1.7+aI.x*.6+aI.y*.4)+.5*sin(uTime*3.7+aI.x*2.1);q.xz+=uWind.xy*w*aT*.016*uWind.z;for(int i=0;i<3;i++){vec2 d=aI.xy-uShk[i].xy;float r=length(d)+1e-3,x=(uShk[i].z-r)/(1.+uShk[i].z*.12);if(uShk[i].z>0.&&x>-.4&&x<3.){float f=min(1.4,uShk[i].w)*smoothstep(-.4,.1,x)*exp(-max(x,0.)*1.1);q.xz+=d/r*f*aT*.10;q.y*=1.-.72*min(1.,f)*aT;}}for(int i=0;i<12;i++){vec2 d=aI.xy-uBend[i].xz;float l=dot(d,d);if(l<.2){float f=(1.-l*5.);q.xz+=normalize(d+1e-3)*f*aT*.07;q.y*=1.-.7*f*aT;}}
        transformed=vec3(aI.x+q.x,.118+q.y,aI.y+q.z);vT=aT;vRoot=aI.xy;vS=fract(aI.w*7.7);}`,
      fragHead:'varying float vT;varying vec2 vRoot;varying float vS;',fragMap:/*glsl*/`{vec4 mk=texture2D(uMask,wuv(vRoot));vec3 a=mix(vec3(.016,.030,.0075),vec3(.034,.050,.013),vS);a=mix(a,vec3(.105,.082,.036),clamp(mk.g*.9+step(.86,vS)*.7,0.,1.));gSpec=.3;diffuseColor.rgb=a*(.8+1.7*vT);float b=smoothstep(.12,.5,texture2D(uPaint,wuv(vRoot)).r);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.003,.002),b*.9);}`})
    // leaves lying on the ground
    const lp=[],ln=[],lu=[],li=[];const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,1,1,0,1,1,.25,-1,-1,.1,-1],3));q.setAttribute('normal',new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0],3));q.setAttribute('uv',new THREE.Float32BufferAttribute([0,1,1,1,1,0,0,0],2));q.setIndex([0,1,2,0,2,3]);this.leaf=q
    const lm=this.lmat=new THREE.MeshStandardMaterial({map:atlasTex,alphaTest:.45,side:THREE.DoubleSide,roughness:.7});patch(lm,{key:'fleaf',vertHead:'attribute vec4 aI;attribute float aY;varying float vS;uniform sampler2D uScar;uniform vec4 uWorld;',vertMain:/*glsl*/`{float an=aI.w*6.283,c=cos(an),s=sin(an);vec4 sr=texture2D(uScar,(aI.xy-uWorld.xy)*uWorld.zw);vec3 q=transformed*aI.z*step(sr.r,.02)*step(sr.a+sr.g*.6,.45);transformed=vec3(aI.x+q.x*c+q.z*s,aY+q.y,aI.y-q.x*s+q.z*c);vS=fract(aI.w*13.7);float i=floor(vS*9.);vMapUv=(vec2(mod(i,3.),floor(i/3.))+uv)/3.;}`,fragHead:'varying float vS;',fragSurface:'diffuseColor.rgb*=mix(vec3(.9,.42,.24),vec3(.75,.6,.4),fract(vS*5.3))*(.55+.5*fract(vS*17.));'})
    this.lgy=null}
  build(groundY,density=13){this.gy=groundY;const R=rng(77),S=8;for(let cx=-72;cx<72;cx+=S)for(let cz=-52;cz<52;cz+=S){const A=[],B=[];const n=S*S*density;for(let i=0;i<n;i++){const x=cx+R(S),z=cz+R(S);const l=this.isLawn(x,z);if(!l)continue;const w=this.mask(x,z);if(w[1]>.55&&R()<w[1])continue;A.push(x,z,R(.65,1.25)*(1-w[1]*.4),R())}
      const nl=S*S*2.6;for(let i=0;i<nl;i++){const x=cx+R(S),z=cz+R(S),w=this.mask(x,z);if(R()>w[0]*1.25+.05)continue;if(w[3])continue;B.push(x,z,R(.045,.085),R())}
      if(!A.length&&!B.length)continue;const mk=(base,data,mat,y)=>{if(!data.length)return null;const g=new THREE.InstancedBufferGeometry();g.index=base.index;for(const k in base.attributes)g.setAttribute(k,base.attributes[k]);g.setAttribute('aI',new THREE.InstancedBufferAttribute(new Float32Array(data),4));g.instanceCount=data.length/4;const m=new THREE.Mesh(g,mat);m.frustumCulled=false;m.receiveShadow=true;m.matrixAutoUpdate=false;m.visible=false;this.scene.add(m);return m}
      const c={x:cx+S/2,z:cz+S/2,g:mk(this.tuft,A,this.mat),l:mk(this.leaf,B,this.lmat)};if(c.l){const a=c.l.geometry.attributes.aI.array;const ys=new Float32Array(a.length/4);for(let i=0;i<ys.length;i++)ys[i]=groundY(a[i*4],a[i*4+1])+.012+R(.02);c.l.geometry.setAttribute('aY',new THREE.InstancedBufferAttribute(ys,1))}this.chunks.set(cx+','+cz,c)}
    }
  cull(x,z,rx,rz){for(const c of this.chunks.values()){const v=Math.abs(c.x-x)<rx+4&&Math.abs(c.z-z)<rz+4;if(c.g)c.g.visible=v;if(c.l)c.l.visible=v}}
}
