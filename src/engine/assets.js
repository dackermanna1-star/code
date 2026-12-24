// Loading: characters (.chr), animation clips, texture arrays, GLB models, HDR environments
import * as THREE from 'three'
import {GLTFLoader} from '../../vendor/jsm/loaders/GLTFLoader.js'
import {MeshoptDecoder} from '../../vendor/jsm/libs/meshopt_decoder.module.js'
import {HDRLoader} from '../../vendor/jsm/loaders/HDRLoader.js'
import {U} from './shared.js'
import PACKS from '../packs.js'

export const BASE=new URL('../../assets/',import.meta.url).href
// A published copy ships its assets as a few JSON packs (tools/pack.py writes them and src/packs.js); a checkout reads loose files.
const packs=new Map();export const progress={got:0,on:null}
const group=g=>PACKS?Object.keys(PACKS.sizes).filter(k=>k.startsWith(g+'-')):[]
function pack(p){if(!packs.has(p))packs.set(p,(async()=>{const r=await fetch(BASE+'packs/'+p+'.json');if(!r.ok)throw new Error(p+' '+r.status);const out=new Uint8Array(PACKS.sizes[p]),rd=r.body.getReader();let o=0;for(;;){const{done,value}=await rd.read();if(done)break;out.set(value,o);o+=value.length;progress.got+=value.length;progress.on?.(progress.got)}if(o!==out.length)throw new Error(p+' incomplete');return JSON.parse(new TextDecoder().decode(out))})());return packs.get(p)}
export const prefetch=g=>Promise.all(group(g).map(pack))
// how much has to arrive before a map can open
export const need=map=>['core','props','cars',...(map.packs||[])].flatMap(group).reduce((n,k)=>n+PACKS.sizes[k],0)
const packed=async u=>(await pack(PACKS.files[u]))[u]
const has=u=>!!PACKS?.files[u]
const bytes=uri=>{const t=uri.slice(uri.indexOf(',')+1);if(Uint8Array.fromBase64)return Uint8Array.fromBase64(t).buffer;const s=atob(t),b=new Uint8Array(s.length);for(let i=0;i<b.length;i++)b[i]=s.charCodeAt(i);return b.buffer}
async function loose(u){const r=await fetch(BASE+u);if(!r.ok)throw new Error(u+' '+r.status);return r.arrayBuffer()}
export const buf=async u=>has(u)?bytes(await packed(u)):loose(u)
export const json=async u=>has(u)?packed(u):JSON.parse(new TextDecoder().decode(await loose(u)))
const bmp=(b,type='image/webp')=>createImageBitmap(new Blob([b],{type}),{premultiplyAlpha:'none',colorSpaceConversion:'none'})
const bitmap=async u=>bmp(await buf(u))
const gltf=new GLTFLoader();gltf.setMeshoptDecoder(MeshoptDecoder)
// decode embedded images directly instead of through blob: URLs, which a strict content policy may block
const WR={33071:THREE.ClampToEdgeWrapping,33648:THREE.MirroredRepeatWrapping}
gltf.register(P=>({name:'EXT_texture_webp',beforeRoot(){const u=P.json.buffers?.[0]?.uri;if(u?.startsWith('data:'))P.cache.add('buffer:0',Promise.resolve(bytes(u)))},loadTexture(i){const t=P.json.textures[i],im=P.json.images[t.extensions?.EXT_texture_webp?.source??t.source],s=P.json.samplers?.[t.sampler]||{};if(!im||im.bufferView===undefined&&!im.uri?.startsWith('data:'))return null
  return(im.uri?Promise.resolve(bytes(im.uri)):P.getDependency('bufferView',im.bufferView)).then(b=>bmp(b,im.mimeType)).then(b=>{const x=new THREE.Texture(b);x.flipY=false;x.wrapS=WR[s.wrapS]||THREE.RepeatWrapping;x.wrapT=WR[s.wrapT]||THREE.RepeatWrapping;x.minFilter=THREE.LinearMipmapLinearFilter;x.magFilter=THREE.LinearFilter;x.generateMipmaps=true;x.needsUpdate=true;P.associations.set(x,{textures:i});return x})}}))
export async function texture(u,{srgb=true,repeat=false,mips=true,aniso=4}={}){const b=await bitmap(u);const t=new THREE.Texture(b);t.flipY=false;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.generateMipmaps=mips;t.minFilter=mips?THREE.LinearMipmapLinearFilter:THREE.LinearFilter;t.anisotropy=aniso;if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.needsUpdate=true;return t}

export async function textureArray(names,suffix,size,srgb,tick){
  const data=new Uint8Array(size*size*4*names.length);const cv=new OffscreenCanvas(size,size),cx=cv.getContext('2d',{willReadFrequently:true})
  const bms=await Promise.all(names.map(n=>bitmap(`tex/${n}${suffix}.webp`).then(b=>{tick&&tick();return b})))
  bms.forEach((b,i)=>{cx.clearRect(0,0,size,size);cx.drawImage(b,0,0,size,size);data.set(cx.getImageData(0,0,size,size).data,size*size*4*i);b.close()})
  const t=new THREE.DataArrayTexture(data,size,size,names.length);t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=6;t.needsUpdate=true
  t.onUpdate=()=>{t.image.data=null;t.onUpdate=null};return t}

const KIND=['skin','top','legs','shoes','hair','eyes','teeth','extra']
export async function character(name){
  const [b,map,nrm]=await Promise.all([(has(`chars/${name}.chr`)?packed:buf)(`chars/${name}.chr`),texture(`chars/${name}_c.webp`),texture(`chars/${name}_n.webp`,{srgb:false})])
  let h=b,v=(i,T)=>T.from(b.data[i])
  if(b instanceof ArrayBuffer){const hl=new DataView(b).getUint32(0,true),o=4+hl;h=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,hl)));v=(i,T)=>new T(b,o+h.views[i][0],h.views[i][1]/T.BYTES_PER_ELEMENT)}
  const attrs={position:new THREE.BufferAttribute(v(0,Int16Array),4),normal:new THREE.BufferAttribute(v(1,Int8Array),4,true),uv:new THREE.BufferAttribute(v(2,Uint16Array),2,true),aSI:new THREE.BufferAttribute(v(3,Uint8Array),4),aSW:new THREE.BufferAttribute(v(4,Uint8Array),4,true)}
  attrs.aPK=attrs.position // same buffer, read as vec4: w is the part id
  const lods=[5,6].map(i=>new THREE.BufferAttribute(v(i,Uint16Array),1))
  return{name,...h,attrs,lods,map,nrm,hip:h.joints[0][1]}
}
export async function clips(){const [m,b]=await Promise.all([json('anim/clips.json'),(has('anim/clips.bin')?packed:buf)('anim/clips.bin')]);const d=new Int16Array(b);for(const k in m){m[k].name=k;m[k].data=d;m[k].dur=m[k].frames/m[k].fps;m[k].speed=Math.hypot(m[k].vx,m[k].vz)}return m}

const cache=new Map()
export function glb(path){if(!cache.has(path))cache.set(path,(has('models/'+path+'.glb')?packed:buf)('models/'+path+'.glb').then(b=>gltf.parseAsync(b,'')).then(g=>{g.scene.updateMatrixWorld(true);g.scene.traverse(m=>{if(m.isMesh){m.geometry.userData.shared=m.material.userData.shared=1;m.castShadow=true;m.receiveShadow=true;const t=m.material;for(const k of['map','normalMap','roughnessMap','metalnessMap'])if(t[k])t[k].anisotropy=2}});return g.scene}));return cache.get(path)}

const sky=async u=>{if(!has(u))return loose(u);const h=await packed(u),t=new TextEncoder().encode(h.head),b=new Uint8Array(t.length+h.rgbe.length);b.set(t);b.set(h.rgbe,t.length);return b.buffer}
export async function environments(renderer,names){const p=new THREE.PMREMGenerator(renderer);const out={};const L=new HDRLoader();await Promise.all(names.map(async n=>{const d=L.parse(await sky(`tex/${n}.hdr`)),t=new THREE.DataTexture(d.data,d.width,d.height,THREE.RGBAFormat,d.type);t.colorSpace=THREE.LinearSRGBColorSpace;t.minFilter=t.magFilter=THREE.LinearFilter;t.flipY=true;t.needsUpdate=true;t.mapping=THREE.EquirectangularReflectionMapping;out[n]={eq:t}}));
  for(const n of names){const rt=p.fromEquirectangular(out[n].eq);out[n]=rt.texture}p.dispose();return out}

// tileable value noise: r medium, g large blobs, b fine, a streaks
export function noiseTexture(){const N=256,d=new Uint8Array(N*N*4);let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647
  const lat=n=>{const a=new Float32Array(n*n).map(rnd);return(x,y)=>{x*=n;y*=n;const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),w=g*g*(3-2*g),A=(p,q)=>a[((q%n+n)%n)*n+((p%n+n)%n)];return(A(i,j)*(1-u)+A(i+1,j)*u)*(1-w)+(A(i,j+1)*(1-u)+A(i+1,j+1)*u)*w}}
  const f=(bs,am)=>{const l=bs.map(lat);return(x,y)=>{let v=0,t=0;l.forEach((q,i)=>{v+=q(x,y)*am[i];t+=am[i]});return v/t}}
  const c=[f([8,17,37,75],[1,.6,.4,.25]),f([4,8,16,33,64],[1,.6,.35,.2,.12]),f([32,64,128],[1,.7,.5]),f([16,64],[1,.5])]
  const raw=c.map(q=>{const a=new Float32Array(N*N);let lo=9,hi=-9;for(let y=0;y<N;y++)for(let x=0;x<N;x++){const v=q(x/N,y/N);a[y*N+x]=v;lo=Math.min(lo,v);hi=Math.max(hi,v)}for(let i=0;i<a.length;i++)a[i]=(a[i]-lo)/(hi-lo);return a})
  for(let i=0;i<N*N;i++)for(let k=0;k<4;k++)d[i*4+k]=raw[k][i]*255
  const t=new THREE.DataTexture(d,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;U.uNoise.value=t;U.noiseData=raw;return t}

// 4x4 atlas of blood shapes for the ground/wall paint, drawn once on a canvas
// 0-3 droplets fans, 4-6 round spatters, 7 pool, 8 drip dots, 9 smear, 10 boot L, 11 boot R, 12 bare foot, 13 scorch, 14 hand, 15 soft disc
export function bloodAtlas(){const T=256,cv=document.createElement('canvas');cv.width=cv.height=T*4;const c=cv.getContext('2d');c.fillStyle='#000';c.fillRect(0,0,T*4,T*4);let s=1234;const R=(a=1,b)=>{s=(s*16807)%2147483647;const r=s/2147483647;return b===undefined?r*a:a+r*(b-a)}
  const blob=(x,y,r,a=1,wob=.25)=>{c.beginPath();const n=14,ph=R(6.28),q=[...Array(n)].map(()=>1+R(-wob,wob));for(let i=0;i<=n*4;i++){const t=i/(n*4),k=t*n,j=Math.floor(k)%n,f=k-Math.floor(k),u=f*f*(3-2*f),rr=r*(q[j]*(1-u)+q[(j+1)%n]*u),an=t*6.283+ph;c.lineTo(x+Math.cos(an)*rr,y+Math.sin(an)*rr)}c.fillStyle=`rgba(255,255,255,${a})`;c.fill()}
  const drop=(x,y,an,l,w,a)=>{c.save();c.translate(x,y);c.rotate(an);c.beginPath();c.moveTo(-l,0);c.quadraticCurveTo(0,-w*.5,l*.3,-w);c.arc(l*.3,0,w,-1.57,1.57);c.quadraticCurveTo(0,w*.5,-l,0);c.fillStyle=`rgba(255,255,255,${a})`;c.fill();c.restore()}
  const cell=(i,f)=>{c.save();c.beginPath();c.rect(i%4*T,(i>>2)*T,T,T);c.clip();c.translate(i%4*T,(i>>2)*T);f();c.restore()}
  const haze=(x,y,rx,ry,a,rot=0)=>{c.save();c.translate(x,y);c.rotate(rot);c.scale(1,ry/rx);const g=c.createRadialGradient(0,0,0,0,0,rx);g.addColorStop(0,`rgba(255,255,255,${a})`);g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.beginPath();c.arc(0,0,rx,0,7);c.fill();c.restore()}
  // cast-off: a haze the ground shader turns into fine specks, long thin drops, a broken core
  for(let i=0;i<4;i++)cell(i,()=>{haze(96,128,92,52,.17);haze(150,128+R(-10,10),88,36,.11);const st=[...Array(5)].map(()=>R(-.42,.42));for(let k=0;k<95;k++){const t=Math.pow(R(),.8),an=st[k%5]+R(-.09,.09)*(1+t),d=16+t*222;const x=16+Math.cos(an)*d,y=128+Math.sin(an)*d*.95;if(x>248||y<8||y>248)continue;const w=(1-t)*3+R(.7,3);drop(x,y,an,w*(2+t*7),w,R(.35,1))}for(let k=0;k<9;k++)blob(R(22,92),128+R(-26,26),R(3,11),R(.5,1),.4)})
  for(let i=4;i<7;i++)cell(i,()=>{haze(128,128,104,104,.15);for(let k=0;k<7;k++)blob(128+R(-20,20),128+R(-20,20),R(9,25),R(.55,1),.4);for(let k=0;k<85;k++){const an=R(6.283),d=26+Math.pow(R(),1.5)*92,w=R(.8,4)*(1-d/170)+.7;drop(128+Math.cos(an)*d,128+Math.sin(an)*d,an,w*R(1,5),w,R(.35,1))}})
  cell(7,()=>{const lob=[...Array(6)].map((_,i)=>[i*1.047+R(-.4,.4),R(22,46),R(40,66)]);for(let r=1;r>.1;r-=.09){for(const[a,d,q]of lob){s=99+(a*50|0);blob(128+Math.cos(a)*d,128+Math.sin(a)*d,q*r,.10,.12)}s=99;blob(128,128,74*r,.13,.14)}})
  cell(8,()=>{haze(128,128,96,96,.10);for(let k=0;k<13;k++)blob(R(44,212),R(44,212),Math.pow(R(),2)*15+3,R(.5,1),.14)})
  cell(9,()=>{for(let k=0;k<26;k++){const y=R(70,186);c.strokeStyle=`rgba(255,255,255,${R(.08,.35)})`;c.lineWidth=R(3,16);c.beginPath();c.moveTo(R(8,50),y);c.bezierCurveTo(90,y+R(-10,10),160,y+R(-10,10),R(190,250),y+R(-8,8));c.stroke()}})
  const boot=m=>()=>{c.translate(128,128);c.scale(m,1);for(let y=-92;y<96;y+=11){const t=(y+92)/188;const w=t<.55?34*Math.sin(Math.min(1,(t+.14)*2)*1.57):t<.66?17:26*Math.cos((t-.8)*3.2);c.fillStyle=`rgba(255,255,255,${R(.45,.95)})`;c.fillRect(-w+(t<.5?4:0),y,w*2,7)}}
  cell(10,boot(1));cell(11,boot(-1))
  cell(12,()=>{c.fillStyle='rgba(255,255,255,.85)';c.beginPath();c.ellipse(128,92,34,40,0,0,7);c.ellipse(134,190,24,30,0,0,7);c.fill();c.beginPath();c.ellipse(144,140,17,46,.1,0,7);c.fill();for(let i=0;i<5;i++){c.beginPath();c.arc(96+i*17,42+Math.abs(i-1)*5,9-i*.9,0,7);c.fill()}})
  cell(13,()=>{for(let r=124;r>10;r-=5)blob(128,128,r,.07,.22);for(let k=0;k<60;k++){const an=R(6.283);c.strokeStyle=`rgba(255,255,255,${R(.1,.4)})`;c.lineWidth=R(1,5);c.beginPath();c.moveTo(128+Math.cos(an)*40,128+Math.sin(an)*40);const d=R(70,122);c.lineTo(128+Math.cos(an)*d,128+Math.sin(an)*d);c.stroke()}})
  cell(14,()=>{c.fillStyle='rgba(255,255,255,.9)';c.beginPath();c.ellipse(128,150,40,44,0,0,7);c.fill();for(let i=0;i<4;i++){c.save();c.translate(96+i*21,118);c.rotate((i-1.5)*.16);c.fillRect(-8,-72+Math.abs(i-1.3)*9,16,80);c.restore()}c.save();c.translate(84,160);c.rotate(-.9);c.fillRect(-9,-60,18,62);c.restore()})
  cell(15,()=>{const g=c.createRadialGradient(128,128,4,128,128,124);g.addColorStop(0,'#fff');g.addColorStop(.5,'rgba(255,255,255,.6)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,T,T)})
  const t=new THREE.CanvasTexture(cv);t.flipY=false;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;return t}
