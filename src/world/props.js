// GLB props, instanced per type and culled to the camera window every time it moves
import * as THREE from 'three'
import {glb,json} from '../engine/assets.js'
import {propMaterial} from '../engine/materials.js'
const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_v=new THREE.Vector3(),_s=new THREE.Vector3(),_e=new THREE.Euler()
// things you can walk through: only their posts and panels stop anybody
const LEGS={car_lift:[[-1.66,-2.2,.14,.14],[1.66,-2.2,.14,.14],[-1.66,2.2,.14,.14],[1.66,2.2,.14,.14]],bus_shelter:[[0,-.82,1.9,.05],[-1.88,-.1,.05,.7],[1.88,-.1,.05,.7]]}
export class Props{
  constructor(scene,phys){this.scene=scene;this.phys=phys;this.types={};this.info={};this.missing=new Set();this.all=[]}
  async meta(){this.info=await json('models/props/props.json').catch(()=>({}));}
  add(name,x,y,z,rot=0,o={}){const inf=this.info[name];if(!inf){this.missing.add(name);return null}const t=this.types[name]||(this.types[name]={name,inf,h:[],parts:null,cap:0});const s=o.scale||1;const h={name,t,x,y,z,rot,s,vis:true,house:o.house,indoor:o.indoor,upper:o.upper,roof:o.roof,m:new THREE.Matrix4(),r:Math.hypot(...inf.size)*.5*s,tint:o.tint,ry:o.rx||0};h.m.compose(_v.set(x,y,z),_q.setFromEuler(_e.set(o.rx||0,rot,o.rz||0,'YXZ')),_s.set(s,s,s));t.h.push(h);this.all.push(h);
    const solid=o.solid??inf.solid;if(solid&&o.phys!==false&&LEGS[name]){h.noCut=true;const c=Math.cos(rot),q=Math.sin(rot);for(const[a,b,hx,hz]of LEGS[name])this.phys.add({x:x+a*c+b*q,z:z-a*q+b*c,hx,hz,rot,y0:y,y1:y+inf.size[1],mat:inf.material||'metal',house:o.house})}
    else if(solid&&o.phys!==false){const f=inf.foot&&inf.size[1]>1.7?inf.foot:null,w=(f?f[0]:inf.size[0])*s/2,d=(f?f[1]:inf.size[2])*s/2;if(f&&(f[2]||f[3])){const c=Math.cos(rot),q=Math.sin(rot);x+=(f[2]*c+f[3]*q)*s;z+=(-f[2]*q+f[3]*c)*s}h.col=this.phys.add({x,z,hx:Math.max(.08,w*(o.shrink||.94)),hz:Math.max(.08,d*(o.shrink||.94)),rot,y0:y,y1:y+(inf.height||inf.size[1])*s,mat:inf.material||'wood',ref:h,house:o.house,thin:Math.min(.5,Math.min(w,d)*1.5)});h.hp=o.hp??(inf.breakable?inf.breakable===true?40:inf.breakable:0)}h.type='prop';return h}
  reserve(name,n){const inf=this.info[name];if(!inf){this.missing.add(name);return}const t=this.types[name]||(this.types[name]={name,inf,h:[],parts:null,cap:0});t.extra=(t.extra||0)+n}
  async load(tick){await Promise.all(Object.values(this.types).map(async t=>{const sc=await glb('props/'+t.name);t.parts=[];t.cap=t.h.length+(t.extra||0);sc.traverse(m=>{if(!m.isMesh)return;const mat=m.material;if(!mat.userData.p){mat.userData.p=1;propMaterial(mat,{tall:!t.h.every(h=>h.indoor)&&t.inf.size[1]>1.6,key:'prop'})}const im=new THREE.InstancedMesh(m.geometry,mat,Math.max(1,t.cap));im.castShadow=t.inf.size[1]>.12;im.receiveShadow=true;im.frustumCulled=false;im.count=0;im.matrixAutoUpdate=false;im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.scene.add(im);t.parts.push({im,l:m.matrixWorld.clone()})});tick&&tick()}))}
  // remember where everything stood, and put it back
  snap(){for(const h of this.all)h.o={x:h.x,y:h.y,z:h.z,m:h.m.clone(),vis:h.vis,upper:h.upper,roof:h.roof,hp:h.hp,col:h.col}}
  restore(deb){for(const h of this.all){const o=h.o;if(!o)continue;if(h.light?.out)h.light.out=false;h.lit=h.gas=false;h.hp=o.hp;h.upper=o.upper;h.roof=o.roof;if(h.vis===o.vis&&!h.body&&h.x===o.x&&h.y===o.y&&h.z===o.z&&h.col===o.col)continue;if(h.body){const i=deb.b.indexOf(h.body);if(i>=0)deb.b.splice(i,1);h.body=null}if(h.col!==o.col){this.phys.remove(h.col);h.col=o.col=o.col?this.phys.add({...o.col,on:true,st:0}):null}h.x=o.x;h.y=o.y;h.z=o.z;h.m.copy(o.m);h.vis=o.vis}}
  place(h,x,y,z,q){h.x=x;h.y=y;h.z=z;h.m.compose(_v.set(x,y,z),_q.set(q[0],q[1],q[2],q[3]),_s.set(h.s,h.s,h.s))}
  cull(cx,cz,rx,rz,cuts){for(const k in this.types){const t=this.types[k];if(!t.parts)continue;let n=0;for(const h of t.h){if(!h.vis||Math.abs(h.x-cx)>rx+h.r||h.z-cz>rz+h.r||cz-h.z>rz+h.r+2)continue;if(h.roof){if(cuts[h.house]>.4)continue}else if(h.indoor){const op=this.open?.(h.house);if(h.upper?!op||cuts[h.house]>.4:cuts[h.house]<.02&&!op)continue}if(n>=t.cap)break;for(const p of t.parts)p.im.setMatrixAt(n,_m.multiplyMatrices(h.m,p.l));n++}
      for(const p of t.parts){p.im.count=n;p.im.visible=n>0;if(n){p.im.instanceMatrix.clearUpdateRanges();p.im.instanceMatrix.addUpdateRange(0,n*16);p.im.instanceMatrix.needsUpdate=true}}}}
}
// generic pool of identical instanced meshes with per-slot matrices
export class Pool{
  constructor(scene,geo,mat,n,cast=true){const im=this.im=new THREE.InstancedMesh(geo,mat,n);im.frustumCulled=false;im.castShadow=cast;im.receiveShadow=true;im.matrixAutoUpdate=false;im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.n=n;this.next=0;im.count=0;scene.add(im)}
  set(i,x,y,z,q,sx=1,sy=sx,sz=sx){if(i>=this.im.count)this.im.count=i+1;this.im.setMatrixAt(i,_m.compose(_v.set(x,y,z),_q.set(q[0],q[1],q[2],q[3]),_s.set(sx,sy,sz)));this.dirty=true}
  hide(i){this.im.setMatrixAt(i,_m.makeScale(0,0,0));this.dirty=true}
  take(){const i=this.next;this.next=(this.next+1)%this.n;return i}
  flush(){if(this.dirty){this.im.instanceMatrix.needsUpdate=true;this.dirty=false}}
}
