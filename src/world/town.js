// The place itself: ground, buildings, glass, doors, fences and trees. What stands where comes from a map (maple.js, brooklyn.js)
import * as THREE from 'three'
import {Geo,LAY,hex,mul,rng} from './geo.js'
import {Phys} from './physics.js'
import {Props,Pool} from './props.js'
import {buildHouse} from './houses.js'
import {buildTrees,leafAtlas,Lawn} from './foliage.js'
import {worldMaterial,patch} from '../engine/materials.js'
import {U,WORLD,NOH} from '../engine/shared.js'
import {texture} from '../engine/assets.js'
const PI=Math.PI
export const SURF={grass:0,road:1,concrete:2,wood:3,carpet:4,tile:5,leaves:6,water:7,metal:8}
const SG=4,SW=WORLD.w*SG,SD=WORLD.d*SG

export class Town{
  constructor(gfx,map){this.map=map;this.gfx=gfx;this.scene=gfx.scene;this.lf=gfx.lf;this.phys=new Phys();this.phys.rough=(block,cost)=>{if(!this.rubOn)return;for(let j=0,k=0;j<208;j++)for(let i=0;i<280;i++,k++){if(block[k])continue;const c=((j*2+17)*SW)+i*2+9,r=this.rub[c];if(r>.22)cost[k]=Math.max(cost[k],Math.min(12,(r*11)|0))}};this.windows=[];this.doors=[];this.houses=[];this.fires=[];this.beacons=[];this.surf=new Uint8Array(SW*SD);this.fences=[];this.geos={};this.lamps=[];this.SW=SW;this.SD=SD;this.rub=new Float32Array(SW*SD);this.fill=new Float32Array(SW*SD);this.rd=null;this.plates=[null];this.roofMap=new Uint16Array(SW*SD);this.ceilMap=new Uint16Array(SW*SD)}
  cellAt(x,z){const i=((x-WORLD.x0)*SG)|0,j=((z-WORLD.z0)*SG)|0;return i<0||j<0||i>=SW||j>=SD?0:j*SW+i}
  // rubble lying at a point, smoothed between cells
  rubAt(x,z){const u=(x-WORLD.x0)*SG-.5,v=(z-WORLD.z0)*SG-.5,i=u|0,j=v|0;if(i<0||j<0||i>=SW-1||j>=SD-1)return 0;const k=j*SW+i,r=this.rub,a=r[k],b=r[k+1],c=r[k+SW],d=r[k+SW+1];if(!a&&!b&&!c&&!d)return 0;const f=u-i,g=v-j;return(a+(b-a)*f)*(1-g)+(c+(d-c)*f)*g}
  // a piece has come to rest: raise the rubble by casting down through its box
  addRub(b,k=1){const[X,Y,Z,W]=b.q,m=[1-2*(Y*Y+Z*Z),2*(X*Y-Z*W),2*(X*Z+Y*W),2*(X*Y+Z*W),1-2*(X*X+Z*Z),2*(Y*Z-X*W),2*(X*Z-Y*W),2*(Y*Z+X*W),1-2*(X*X+Y*Y)],H=[b.hx,b.hy,b.hz],ex=Math.abs(m[0])*b.hx+Math.abs(m[1])*b.hy+Math.abs(m[2])*b.hz,ez=Math.abs(m[6])*b.hx+Math.abs(m[7])*b.hy+Math.abs(m[8])*b.hz;for(let j=Math.floor((b.z-ez-WORLD.z0)*SG);j<=(b.z+ez-WORLD.z0)*SG;j++)for(let i=Math.floor((b.x-ex-WORLD.x0)*SG);i<=(b.x+ex-WORLD.x0)*SG;i++){if(i<1||j<1||i>=SW-1||j>=SD-1)continue;const px=(i+.5)/SG+WORLD.x0-b.x,pz=(j+.5)/SG+WORLD.z0-b.z;let t0=-1e9,t1=1e9;for(let a=0;a<3;a++){const o=m[a]*px+m[3+a]*3+m[6+a]*pz,d=-m[3+a];if(Math.abs(d)<1e-5){if(Math.abs(o)>H[a]){t1=-1;break}continue}let p=(-H[a]-o)/d,q=(H[a]-o)/d;if(p>q){const r=p;p=q;q=r}if(p>t0)t0=p;if(q<t1)t1=q}if(t0>t1)continue;const c=j*SW+i,y=(b.y+3-t0-this.baseY(px+b.x,pz+b.z))*k;if(y>this.rub[c])this.rub[c]=Math.min(1.1,y)}this.rubOn=true;this.phys.navDirty=true}
  // loose fill: a low heap added on top of what is there. a<0 digs
  heap(x,z,r,a){for(let j=Math.floor((z-r-WORLD.z0)*SG);j<=(z+r-WORLD.z0)*SG;j++)for(let i=Math.floor((x-r-WORLD.x0)*SG);i<=(x+r-WORLD.x0)*SG;i++){if(i<1||j<1||i>=SW-1||j>=SD-1)continue;const d=Math.hypot((i+.5)/SG+WORLD.x0-x,(j+.5)/SG+WORLD.z0-z)/r;if(d>=1)continue;const c=j*SW+i,k=1-d*d;if(a<0){this.rub[c]*=1+a*k;this.fill[c]*=1+a*k}else{const f=this.fill[c]=Math.min(.62,this.fill[c]+a*k*(1-this.fill[c]*1.5));if(f>this.rub[c])this.rub[c]=f}}{const q=this.rd||(this.rd=[1e9,1e9,-1e9,-1e9]),u=(x-WORLD.x0)*SG,v=(z-WORLD.z0)*SG,e=r*SG+2;q[0]=Math.min(q[0],u-e);q[1]=Math.min(q[1],v-e);q[2]=Math.max(q[2],u+e);q[3]=Math.max(q[3],v+e)}this.rubOn=true;this.phys.navDirty=true}
  // what something at height y above x,z would land on: rubble, a ceiling, or a roof. plate is set when it is a plate
  landAt(x,z,y){this.plate=null;if(y>2.35){const k=this.cellAt(x,z);for(let q=0;q<2;q++){const id=q?this.ceilMap[k]:this.roofMap[k];if(!id)continue;const n=this.plates[id];if(n.st===2)continue;const h=n.w[1]+(n.th-(x-n.w[0])*n.wz[0]-(z-n.w[2])*n.wz[2])/n.wz[1];if(y>h){this.plate=n;return h}}}return this.baseY(x,z)+this.rubAt(x,z)}
  geo(id){return this.geos[id]||(this.geos[id]=new Geo(id))}
  surfAt(x,z){const i=((x-WORLD.x0)*SG)|0,j=((z-WORLD.z0)*SG)|0;return i<0||j<0||i>=SW||j>=SD?0:this.surf[j*SW+i]}
  groundY(x,z){const s=this.surfAt(x,z);return s===1?0:s===3||s===4||s===5?.15:s===7?-.5:.12}
  // how far the ground has been blown away at a point, and where it lies now
  digAt(x,z){const u=(x-WORLD.x0)*SG-.5,v=(z-WORLD.z0)*SG-.5,i=u|0,j=v|0;if(i<0||j<0||i>=SW-1||j>=SD-1)return 0;const k=j*SW+i,r=this.dig,a=r[k],b=r[k+1],c=r[k+SW],d=r[k+SW+1];if(!a&&!b&&!c&&!d)return 0;const f=u-i,g=v-j;return(a+(b-a)*f)*(1-g)+(c+(d-c)*f)*g}
  baseY(x,z){return this.digOn?this.groundY(x,z)-this.digAt(x,z):this.groundY(x,z)}
  _rect(x0,z0,x1,z1,v){for(let j=Math.max(0,((z0-WORLD.z0)*SG)|0);j<=Math.min(SD-1,((z1-WORLD.z0)*SG)|0);j++)for(let i=Math.max(0,((x0-WORLD.x0)*SG)|0);i<=Math.min(SW-1,((x1-WORLD.x0)*SG)|0);i++)this.surf[j*SW+i]=v}
  async build(alb,nrm,tick){
    const{scene,lf,phys,map}=this;const props=this.props=new Props(scene,phys);await props.meta();const glass=this.glass={list:[],add(w){this.list.push(w)}};const R=this.rand=rng(42)
    this.mGround=worldMaterial(alb,nrm,{ground:true});this.mHouse=worldMaterial(alb,nrm,{house:true,tall:true});this.mMisc=worldMaterial(alb,nrm,{tall:true});this.mPlain=worldMaterial(alb,nrm,{})
    const G=new Geo(),M=this.misc=new Geo(),conc=[.62,.61,.58]
    map.ground.call(this,G,M,props,R)
    for(const d of map.houses)this.houses.push((map.house||buildHouse)(this,d))
    // ---- floors into the surface raster, then whatever the map lays around its houses
    for(const h of this.houses){const P=h.plan;for(const r of P.rooms){const[a,b,c,d]=r.r,p=h.W(h.mx(a),b),q=h.W(h.mx(c),d);this._rect(Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.max(p[0],q[0]),Math.max(p[1],q[1]),r.f==='carpet'?4:r.f==='woodfloor'?3:r.f==='drive'?2:5)}
      map.lot?.call(this,h,G,M,props,R)}
    map.decor.call(this,G,M,props,R)
    // ---- fences
    let bi=0;for(const f of map.fences||[]){const[x0,z0,x1,z1,gp]=f,L=Math.hypot(x1-x0,z1-z0),n=Math.round(L/2.4),rot=Math.atan2(-(z1-z0),x1-x0);for(let i=0;i<n;i++){const t=(i+.5)/n,x=x0+(x1-x0)*t,z=z0+(z1-z0)*t;if(gp!==undefined?(Math.abs(t*L-gp)<1.25):(i+bi*3)%[9,8,6,5,5,4][bi%6]===2)continue;this.fences.push({type:'fence',x,z,rot,w:L/n/2.4,hp:70,lean:R(-.03,.03)})}bi++}
    // ---- trees
    this.leafT=await leafAtlas();const T=this.trees=buildTrees(this.mMisc,this.leafT);const spots=[];const tr=(x,z,k,s=1)=>{spots.push({x,z,k,s,r:R(6.283)});phys.add({x,z,hx:.24*s,hz:.24*s,y0:0,y1:3,mat:'wood',thin:.6,plant:true});lf.box(x,z,.14,.14,0,2.4)}
    map.trees?.call(this,tr,spots,R);this.spots=spots;for(const k in T){const n=spots.filter(s=>s.k==k).length,t=T[k];for(const p of['trunk','leaves'])if(t[p]){const im=new THREE.InstancedMesh(t[p].geometry,t[p].material,n||1);im.frustumCulled=false;im.castShadow=true;im.receiveShadow=true;im.matrixAutoUpdate=false;if(t[p].depth)im.customDepthMaterial=t[p].depth;im.count=0;scene.add(im);t[p].im=im}}
    // ---- mask map: litter, wear, puddle bias
    this._mask(R)
    // ---- assemble
    const gm=G.mesh(this.mGround,{cast:false});gm.renderOrder=-3;scene.add(gm);this.gfx.scars.attach(this,scene,alb);scene.add(M.mesh(this.mMisc));for(const k in this.geos){const m=this.geos[k].mesh(this.mHouse);m.frustumCulled=true;this.houses[k].st.mesh=m;scene.add(m)}
    this._glass();this._doors();this._fences();await this._signs()
    this.lawn=new Lawn(scene,(x,z)=>this.surfAt(x,z)===0,(x,z)=>this.maskAt(x,z),await texture('tex/leaf_maple.webp'));this.lawn.build((x,z)=>this.groundY(x,z))
    await props.load(tick);if(props.missing.size)console.log('#missing props',[...props.missing].join(' '))
    this.lx=1e9
  }
  _mask(R){const S=8,W=WORLD.w*S,H=WORLD.d*S,cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d',{willReadFrequently:true});c.fillStyle='#000';c.fillRect(0,0,W,H);c.globalCompositeOperation='lighter';const X=x=>(x-WORLD.x0)*S,Z=z=>(z-WORLD.z0)*S;const blob=(x,z,r,col,a)=>{const g=c.createRadialGradient(X(x),Z(z),0,X(x),Z(z),r*S);g.addColorStop(0,`rgba(${col},${a})`);g.addColorStop(1,`rgba(${col},0)`);c.fillStyle=g;c.fillRect(X(x-r),Z(z-r),r*2*S,r*2*S)}
    // desire paths
    c.lineCap='round';const path=(pts,w,a)=>{for(let k=0;k<3;k++){c.strokeStyle=`rgba(0,255,0,${a/3})`;c.lineWidth=w*S*(1-k*.25);c.beginPath();pts.forEach((p,i)=>i?c.quadraticCurveTo(X((p[0]+pts[i-1][0])/2+.6),Z((p[1]+pts[i-1][1])/2),X(p[0]),Z(p[1])):c.moveTo(X(p[0]),Z(p[1])));c.stroke()}}
    this.map.mask.call(this,{c,S,X,Z,blob,path,R})
    const d=c.getImageData(0,0,W,H).data;for(let i=0;i<d.length;i+=4){d[i+3]=d[i+2];d[i+2]=0}this.maskD=d;this.maskW=W;this.maskH=H;const t=new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)),W,H);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;U.uMask.value=t}
  maskAt(x,z){const i=Math.max(0,Math.min(this.maskW-1,((x-WORLD.x0)*8)|0)),j=Math.max(0,Math.min(this.maskH-1,((z-WORLD.z0)*8)|0)),k=(j*this.maskW+i)*4,d=this.maskD;const s=this.surfAt(x,z);return[d[k]/255*(s===1?.35:s===2?.5:1),d[k+1]/255,0,s===3||s===4||s===5||s===7]}
  _glass(){const P=[],N=[],UV=[],C=[],H=[],I=[];let k=0;for(const w of this.glass.list){const c=Math.cos(w.rot),s=Math.sin(w.rot),h=w.w/2;w.v=k;const lit=w.upper?w.lit:true;for(const sd of[1,-1]){for(const[x,y]of sd>0?[[-h,w.y0],[h,w.y0],[h,w.y1],[-h,w.y1]]:[[h,w.y0],[-h,w.y0],[-h,w.y1],[h,w.y1]]){P.push(w.x+x*c+s*.012*sd,y,w.z-x*s+c*.012*sd);N.push(s*sd,0,c*sd);UV.push((x+h),y-w.y0);const out=w.upper||w.ext;C.push(lit&&out?1:0,w.upper?1:0,Math.abs(Math.sin(w.x*7+w.z*3)))
          H.push(w.house)}I.push(k,k+1,k+2,k,k+2,k+3);k+=4}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setAttribute('aHouse',new THREE.Float32BufferAttribute(H,1));g.setIndex(I);this.uLit={value:new Float32Array(32).fill(1)}
    const m=new THREE.MeshStandardMaterial({color:0x07090b,roughness:.07,metalness:0,envMapIntensity:1.6});patch(m,{house:true,tall:true,nowet:true,key:'glass',uniforms:{uLit:this.uLit},vertHead:'attribute vec3 color;varying vec3 vC;varying vec2 vG;',vertMain:'vC=color;vG=uv;',fragHead:'varying vec3 vC;varying vec2 vG;uniform float uLit[32];',
      fragSurface:/*glsl*/`{float e=vC.x*uLit[int(vHouse+.5)];float cur=.55+.45*sin(vG.x*31.+sin(vG.x*9.)*2.);float bl=step(.5,vC.z);float pat=mix(cur*(.55+.45*smoothstep(0.,1.1,vG.y)),.35+.65*step(.35,fract(vG.y*14.)),bl);totalEmissiveRadiance+=mix(vec3(1.,.58,.24),vec3(1.,.72,.42),fract(vC.z*7.))*e*pat*1.5;roughnessFactor+=texture2D(uNoise,vG*.7).r*.12;}`})
    const me=this.glassM=new THREE.Mesh(g,m);this.glass0=g.attributes.position.array.slice();me.frustumCulled=false;me.matrixAutoUpdate=false;this.scene.add(me)}
  breakGlass(w){if(w.broken)return false;w.broken=true;const a=this.glassM.geometry.attributes.position;for(let i=0;i<8;i++)a.setXYZ(w.v+i,0,-9,0);a.needsUpdate=true;if(w.col){w.col.shot=false;w.col.nav=w.boards?24:7}this.phys.navDirty=true;return true}
  mendGlass(w){if(!w.broken)return;w.broken=false;const a=this.glassM.geometry.attributes.position;a.array.set(this.glass0.subarray(w.v*3,(w.v+8)*3),w.v*3);a.needsUpdate=true;if(w.col){w.col.shot=true;w.col.nav=14}this.phys.navDirty=true}
  _doors(){const mk=f=>{const g=new Geo();f(g);const m=g.mesh(this.mHouse).geometry;m.deleteAttribute('aHouse');return m}
    const door=mk(g=>{g.box(0,.02,-.022,1,2.06,.022,'trim',[1,1,1],{f:'px nx py ny pz nz'});for(const s of[1,-1])for(const[y0,y1]of[[.18,.9],[1.02,1.92]]){const z=.023*s;for(const[a,b]of[[.12,.46],[.54,.88]])g.box(a,y0,Math.min(z,z*.6),b,y1,Math.max(z,z*.6)+.0,'garage',[.72,.72,.72],{f:'pz nz'})}g.box(.9,.96,-.07,.95,1.02,.07,'trim',[1.4,1.05,.5],{f:'px nx py ny pz nz'})})
    const gar=mk(g=>{for(let i=0;i<4;i++)for(let j=0;j<4;j++)g.box(-.5+i*.25,j*.55,-.03,-.5+(i+1)*.25-.0015,(j+1)*.55-.008,.03,'garage',[1,1,1],{f:'pz nz py ny'});for(const s of[-1,1]){}})
    const sli=mk(g=>{for(const x of[0,.46]){g.box(x,.02,-.02,x+.045,2.08,.02,'trim',[.8,.8,.8],{f:'px nx pz nz'});g.box(x+.45,.02,-.02,x+.495,2.08,.02,'trim',[.8,.8,.8],{f:'px nx pz nz'});g.box(x,2.02,-.02,x+.5,2.08,.02,'trim',[.8,.8,.8],{f:'py pz nz'});g.box(x,.02,-.02,x+.5,.09,.02,'trim',[.8,.8,.8],{f:'py pz nz'})}g.box(.045,.09,-.004,.955,2.02,.004,'trim',[.015,.02,.025],{f:'pz nz'})})
    const plank=mk(g=>g.box(-.5,-.075,-.02,.5,.075,.02,'deck',[1.1,.95,.75],{f:'px nx py ny pz nz'}))
    const add=(geo,n)=>{const p=new Pool(this.scene,geo,this.mHouse,n);const a=new THREE.InstancedBufferAttribute(new Float32Array(n).fill(NOH),1);p.im.geometry.setAttribute('aHouse',a);p.im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3).fill(1),3);return p}
    this.pDoor=add(door,60);this.pGar=add(gar,16);this.pSlide=add(sli,12);this.pPlank=add(plank,this.windows.length*5+this.doors.length*4);const cols=[0x5a1f1c,0x24384a,0x2d4030,0x6a4c2c,0x3a3a3c,0x7a2f22]
    let d=0,g=0,s=0;for(const q of this.doors){const pool=q.type==='garage'?this.pGar:q.type==='slide'?this.pSlide:this.pDoor;q.pool=pool;q.i=q.type==='garage'?g++:q.type==='slide'?s++:d++;pool.im.geometry.attributes.aHouse.array[q.i]=q.house;const c=q.type==='door'?(q.ext?hex(cols[q.house%6]):[.62,.58,.52]):[.75,.74,.70];pool.im.instanceColor.array.set(c,q.i*3);this.poseDoor(q)}
    let pi=0;for(const w of[...this.windows.filter(w=>w.ext),...this.doors.filter(q=>q.type==='door'&&q.ext||q.type==='slide')]){w.pi=pi;w.maxBoards=w.type==='window'?4:4;w.boards=0;for(let i=0;i<w.maxBoards;i++){this.pPlank.im.geometry.attributes.aHouse.array[pi+i]=w.house;this.pPlank.im.instanceColor.array.set([1,1,1].map(()=>.7+.4*Math.random()),(pi+i)*3)}pi+=w.maxBoards}this.pPlank.im.count=pi;for(let i=0;i<pi;i++)this.pPlank.hide(i)}
  poseDoor(d){if(d.gone){d.pool.hide(d.i);return}const c=Math.cos(d.rot),s=Math.sin(d.rot);if(d.type==='garage'){if(d.t>.97)d.pool.hide(d.i);else d.pool.set(d.i,d.x,.0+2.2*d.t,d.z,[0,Math.sin(d.rot/2),0,Math.cos(d.rot/2)],d.w,1-d.t*.97,1)}
    else{const mir=d.mir<0,a=d.rot+(mir?PI:0)+(d.type==='door'?d.t*1.75*d.swing:0),sl=d.type==='slide'?d.t*.48:0;d.pool.set(d.i,d.hx+(mir?-1:1)*c*sl*d.w,.1,d.hz-(mir?-1:1)*s*sl*d.w,[0,Math.sin(a/2),0,Math.cos(a/2)],d.w,.985,1)}}
  board(w,i,on){const id=w.pi+i;if(!on){this.pPlank.hide(id);return}const R=Math.sin(w.x*13.7+w.z*7.1+i*4.3),q=R*.09,y=(w.type==='window'?.98:.55)+i*(w.type==='window'?.3:.42)+(R*.5)*.05,h=w.rot/2,s=Math.sin(q/2),c=Math.cos(q/2);const off=.13;this.pPlank.set(id,w.x+Math.sin(w.rot)*off,y,w.z+Math.cos(w.rot)*off,[Math.sin(h)*0,Math.sin(h)*c,Math.cos(h)*s,Math.cos(h)*c],w.w+.34,1.1,1)}
  _fences(){const g=new Geo();for(let i=0;i<14;i++){const x=-1.2+i*.1714,k=.72+.28*Math.abs(Math.sin(i*5.3)),h=1.78+.04*Math.sin(i*9.1);g.box(x+.004,.03,-.012,x+.166,h,.012,'fence',[k,k,k*.97],{f:'px nx py pz nz',ox:i*.37})}for(const y of[.35,1.45])g.box(-1.2,y,-.055,1.2,y+.09,-.012,'fence',[.6,.58,.55],{f:'py ny nz',rotUV:true});g.box(-1.25,0,-.06,-1.15,1.9,.04,'fence',[.55,.53,.5],{f:'px nx py pz nz'})
    const geo=g.mesh(this.mPlain).geometry;const P=this.pFence=new Pool(this.scene,geo,this.mPlain,this.fences.length);this.fences.forEach((f,i)=>{f.i=i;f.hp0=f.hp;const a=f.rot/2,s=Math.sin(f.lean/2);P.set(i,f.x,.1,f.z,[Math.cos(a)*s,Math.sin(a),0,Math.cos(a)],f.w,1,1);f.col=this.phys.add({x:f.x,z:f.z,hx:1.2*f.w,hz:.06,rot:f.rot,y0:0,y1:1.85,mat:'wood',thin:.04,nav:26,ref:f});this.lf.box(f.x,f.z,1.2*f.w,.06,f.rot,1.8)})}
  mendFences(){for(const f of this.fences){if(f.hp0===undefined)continue;f.hp=f.hp0;if(!f.gone)continue;f.gone=false;const a=f.rot/2,s=Math.sin(f.lean/2);this.pFence.set(f.i,f.x,.1,f.z,[Math.cos(a)*s,Math.sin(a),0,Math.cos(a)],f.w,1,1);f.col=this.phys.add({...f.col,on:true,st:0});this.lf.box(f.x,f.z,1.2*f.w,.06,f.rot,1.8)}}
  async _signs(){const mk=(w,h,f,back=0,rough=.45)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');f(g,w,h);if(back){g.resetTransform();g.globalCompositeOperation='source-in';g.fillStyle='#7d8386';g.fillRect(0,0,w,h)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return patch(new THREE.MeshStandardMaterial({map:t,roughness:rough,alphaTest:.5,emissive:0xffffff,emissiveMap:t,emissiveIntensity:back?0:.05}),{key:'sign',tall:true})}
    try{await document.fonts.load('800 40px Overpass')}catch{}
    this.map.signs?.call(this,mk)}
  update(dt,cx,cz,rx,rz,cuts){ // visibility window
    let dd=false;for(const d of this.doors){const g=d.open?1:0;if(Math.abs(d.t-g)>.001&&!d.gone){d.t+=Math.sign(g-d.t)*Math.min(Math.abs(g-d.t),dt*(d.type==='garage'?.7:3.4));this.poseDoor(d);dd=true}}
    this.pDoor.flush();this.pGar.flush();this.pSlide.flush();this.pPlank.flush();this.pFence.flush()
    const ck=cuts.reduce((a,c,i)=>a+(c>.02?1<<i:0),0);if(Math.abs(cx-this.lx)+Math.abs(cz-this.lz)>1||ck!==this.lck||this.force){this.lx=cx;this.lz=cz;this.lck=ck;this.force=false;this.props.cull(cx,cz,rx+2,rz+2,cuts);this.lawn.cull(cx,cz,rx+1,rz+1)
      const m=new THREE.Matrix4(),q=new THREE.Quaternion(),v=new THREE.Vector3(),s=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);const cnt={};for(const t of this.spots){if(Math.abs(t.x-cx)>rx+7||t.z-cz>rz+8||cz-t.z>rz+5)continue;const T=this.trees[t.k];const n=cnt[t.k]=cnt[t.k]||0;m.compose(v.set(t.x,.08,t.z),q.setFromAxisAngle(up,t.r),s.setScalar(t.s));T.trunk.im.setMatrixAt(n,m);if(T.leaves)T.leaves.im.setMatrixAt(n,m);cnt[t.k]++}
      this.trees.forEach((T,k)=>{for(const p of[T.trunk,T.leaves])if(p){p.im.count=cnt[k]||0;p.im.visible=!!cnt[k];p.im.instanceMatrix.needsUpdate=true}})}}
}
