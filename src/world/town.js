// "Maple Hollow Court" – one dead-end street, nine houses, Halloween night
import * as THREE from 'three'
import {Geo,LAY,hex,mul,rng} from './geo.js'
import {Phys} from './physics.js'
import {Props,Pool} from './props.js'
import {buildHouse} from './houses.js'
import {buildTrees,leafAtlas,Lawn} from './foliage.js'
import {worldMaterial,patch} from '../engine/materials.js'
import {U,WORLD} from '../engine/shared.js'
import {texture} from '../engine/assets.js'
const HW=4.6,BX=36,BR=11.5,PI=Math.PI
export const SURF={grass:0,road:1,concrete:2,wood:3,carpet:4,tile:5,leaves:6,water:7,metal:8}
const SG=4,SW=WORLD.w*SG,SD=WORLD.d*SG

export const HOUSES=[
 {id:0,plan:'ranch',x:-50,z:-19,rot:0,siding:0x9aa6ad,shutter:0x2f3a44,roof:0x6f6a66,lit:['garage'],seed:3,garageOpen:true},
 {id:1,plan:'colonial',x:-26,z:-18.8,rot:0,siding:0xc9c3b4,shutter:0x26302a,roof:0x5a5654,lit:['living','foyer'],seed:5},
 {id:2,plan:'ranch',x:-2,z:-19,rot:0,mirror:false,brick:true,shutter:0x3a2a24,roof:0x75695f,lit:true,seed:8,garageOpen:true,home:true},
 {id:3,plan:'bungalow',x:21,z:-20.6,rot:0,siding:0x8b8f6a,shutter:0x4a2a20,roof:0x66605c,lit:['kitchen'],seed:11},
 {id:4,plan:'ranch',x:-50,z:19,rot:PI,mirror:true,siding:0xb09a78,shutter:0x4c3b2c,roof:0x6a625c,lit:['kid'],seed:14},
 {id:5,plan:'bungalow',x:-26,z:19.6,rot:PI,siding:0x7f95a3,shutter:0x23303c,roof:0x5e5a5a,lit:['living'],seed:17,porchOff:true},
 {id:6,plan:'ranch',x:-2,z:19,rot:PI,siding:0xbdb7a6,shutter:0x5a2f2a,roof:0x756c66,lit:['kitchen','bed'],seed:21},
 {id:7,plan:'ranch',x:21,z:19,rot:PI,mirror:false,brick:true,shutter:0x2b2f33,roof:0x605a56,lit:['living','laundry'],seed:24,garageOpen:true},
 {id:8,plan:'colonial',x:59.6,z:0,rot:-PI/2,siding:0x93a08e,shutter:0x3b2320,roof:0x5b5552,lit:['family','kitchen'],seed:27}]

export class Town{
  constructor(gfx,crowd){this.gfx=gfx;this.scene=gfx.scene;this.lf=gfx.lf;this.phys=new Phys();this.phys.rough=(block,cost)=>{if(!this.rubOn)return;for(let j=0,k=0;j<208;j++)for(let i=0;i<280;i++,k++){if(block[k])continue;const c=((j*2+17)*SW)+i*2+9,r=this.rub[c];if(r>.22)cost[k]=Math.max(cost[k],Math.min(12,(r*11)|0))}};this.windows=[];this.doors=[];this.houses=[];this.fires=[];this.beacons=[];this.surf=new Uint8Array(SW*SD);this.fences=[];this.geos={};this.lamps=[];this.SW=SW;this.SD=SD;this.rub=new Float32Array(SW*SD);this.fill=new Float32Array(SW*SD);this.rd=null;this.plates=[null];this.roofMap=new Uint16Array(SW*SD);this.ceilMap=new Uint16Array(SW*SD)}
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
  onRoad(x,z){return(Math.abs(z)<HW&&x<BX)||(x-BX)*(x-BX)+z*z<BR*BR}
  groundY(x,z){const s=this.surfAt(x,z);return s===1?0:s===3||s===4||s===5?.15:s===7?-.5:.12}
  // how far the ground has been blown away at a point, and where it lies now
  digAt(x,z){const u=(x-WORLD.x0)*SG-.5,v=(z-WORLD.z0)*SG-.5,i=u|0,j=v|0;if(i<0||j<0||i>=SW-1||j>=SD-1)return 0;const k=j*SW+i,r=this.dig,a=r[k],b=r[k+1],c=r[k+SW],d=r[k+SW+1];if(!a&&!b&&!c&&!d)return 0;const f=u-i,g=v-j;return(a+(b-a)*f)*(1-g)+(c+(d-c)*f)*g}
  baseY(x,z){return this.digOn?this.groundY(x,z)-this.digAt(x,z):this.groundY(x,z)}
  _rect(x0,z0,x1,z1,v){for(let j=Math.max(0,((z0-WORLD.z0)*SG)|0);j<=Math.min(SD-1,((z1-WORLD.z0)*SG)|0);j++)for(let i=Math.max(0,((x0-WORLD.x0)*SG)|0);i<=Math.min(SW-1,((x1-WORLD.x0)*SG)|0);i++)this.surf[j*SW+i]=v}
  outline(d){const h=HW+d,r=BR+d,t=PI-Math.asin(h/r),p=[],xe=BX+r*Math.cos(t),ns=70;for(let i=0;i<ns;i++)p.push([-78+(xe+78)*i/ns,h]);const n=44;for(let i=0;i<=n;i++){const a=t-(2*t)*i/n;p.push([BX+r*Math.cos(a),r*Math.sin(a)])}const m=[];for(let i=0;i<ns;i++)m.push([-78+(xe+78)*i/ns,-h]);return[...p,...m.reverse()]}
  strip(g,d0,d1,y,lay,col,o={}){const a=this.outline(d0),b=this.outline(d1),n=Math.min(a.length,b.length),R=rng(9);for(let i=0;i<n-1;i++){const k=o.vary?R(.86,1.08):1,p=a[i],q=b[i],p1=a[i+1],q1=b[i+1];const T=2;const uv=[p[0]/T,p[1]/T,p1[0]/T,p1[1]/T,q1[0]/T,q1[1]/T,q[0]/T,q[1]/T];const e=o.gap||0;const L=(u,v,t)=>[u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t];const P1=e?L(p,p1,1-e):p1,Q1=e?L(q,q1,1-e):q1;g.quad([p[0],y,p[1]],[q[0],y,q[1]],[Q1[0],y,Q1[1]],[P1[0],y,P1[1]],lay,mul(col,k),[uv[0],uv[1],uv[6],uv[7],uv[4],uv[5],uv[2],uv[3]]);if(e)g.quad([P1[0],y-.012,P1[1]],[Q1[0],y-.012,Q1[1]],[q1[0],y-.012,q1[1]],[p1[0],y-.012,p1[1]],lay,mul(col,.18))}}
  async build(alb,nrm,tick){
    const{scene,lf,phys}=this;const props=this.props=new Props(scene,phys);await props.meta();const glass=this.glass={list:[],add(w){this.list.push(w)}};const R=this.rand=rng(42)
    this.mGround=worldMaterial(alb,nrm,{ground:true});this.mHouse=worldMaterial(alb,nrm,{house:true,tall:true});this.mMisc=worldMaterial(alb,nrm,{tall:true});this.mPlain=worldMaterial(alb,nrm,{})
    const G=new Geo(),M=this.misc=new Geo(),conc=[.62,.61,.58]
    this._rect(-80,-HW,BX-9,HW,1);for(let a=-BR;a<=BR;a+=.2)this._rect(BX-Math.sqrt(BR*BR-a*a),a,BX+Math.sqrt(BR*BR-a*a),a+.05,1)
    // ---- ground
    G.poly(this.outline(0),0,'road',[.92,.92,.95])
    const o=this.outline(.06)/*well under the curb, or a hairline of nothing shows behind it*/;G.poly([[-78,-60],[78,-60],[78,60],[-78,60],...o],.12,'grass',[.62,.66,.52],[[[17,28.6],[27,28.6],[27,33.8],[17,33.8]]])
    this.strip(G,-.42,0,.006,'sidewalk',mul(conc,.8),{vary:1});this.strip(G,0,.17,.135,'sidewalk',conc,{vary:1})
    {const a=this.outline(0);for(let i=0;i<a.length-1;i++){const p=a[i],q=a[i+1];G.quad([p[0],0,p[1]],[p[0],.135,p[1]],[q[0],.135,q[1]],[q[0],0,q[1]],'sidewalk',mul(conc,.75))}}
    this.strip(G,1.9,3.35,.131,'sidewalk',conc,{vary:1,gap:.018})
    for(let x=-76;x<BX;x+=.25)for(const s of[-1,1])this._rect(x,s>0?HW+1.9:-HW-3.35,x+.25,s>0?HW+3.35:-HW-1.9,2);for(let a=0;a<6.283;a+=.012){const r0=BR+1.9;for(let r=r0;r<BR+3.4;r+=.2){const x=BX+Math.cos(a)*r,z=Math.sin(a)*r;if(x<BX-9&&Math.abs(z)<HW+1.9)continue;if(!this.onRoad(x,z))this._rect(x,z,x+.1,z+.1,2)}}
    // tar patches, manholes, stop bar
    for(let i=0;i<16;i++){const x=R(-60,30),z=R(-3.6,3.6),w=R(.5,2.4),h=R(.4,1.2);G.box(x-w,0,z-h/2,x+w,.004,z+h/2,'asphalt',mul([1,1,1],R(.5,.8)),{f:'py'})}
    G.quad([-57.2,.005,-.2],[-56.7,.005,-.2],[-56.7,.005,-4.2],[-57.2,.005,-4.2],'trim',[.8,.8,.78]);for(const[x,z]of[[-33,.6],[2,-1],[36,3]])props.add('manhole',x,.002,z,0,{solid:false})
    // ---- houses
    for(const d of HOUSES)this.houses.push(buildHouse(this,d))
    for(const h of this.houses){const P=h.plan;for(const r of P.rooms){const[a,b,c,d]=r.r,p=h.W(h.mx(a),b),q=h.W(h.mx(c),d);this._rect(Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.max(p[0],q[0]),Math.max(p[1],q[1]),r.f==='carpet'?4:r.f==='woodfloor'?3:r.f==='drive'?2:5)}
      const slab=(x0,z0,x1,z1,y,lay,col)=>{const p=h.W(x0,z0),q=h.W(x1,z1);const a=Math.min(p[0],q[0]),b=Math.min(p[1],q[1]),c=Math.max(p[0],q[0]),d=Math.max(p[1],q[1]);G.box(a,0,b,c,y,d,lay,col);this._rect(a,b,c,d,2)}
      const roadZ=h.id===8?13.7:Math.abs(h.z)-HW-.1;if(P.drive){const gz=P.rooms.find(r=>r.n==='garage').r[3];const x=h.mx(P.drive[0]),w=P.drive[1]/2;const n=4;for(let i=0;i<n;i++){const a=gz+.09+(roadZ-gz-.09)*i/n,b=gz+.09+(roadZ-gz-.09)*(i+1)/n;for(const s of[-1,1])slab(x+(s<0?-w:.012),a+.012,x+(s<0?-.012:w),b-.012,.1365,'drive',mul([1,1,1],R(.72,.98)))}slab(x-w,gz,x+w,roadZ-.05,.128,'drive',[.12,.12,.12])}
      if(P.porch){const[a,b,c,d]=P.porch,p=h.W(h.mx(a),b),q=h.W(h.mx(c),d);this._rect(Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.max(p[0],q[0]),Math.max(p[1],q[1]),3)
        const f=h.mx(P.front[0]),z1=(h.id===8?9.7:h.id===3?P.d/2+4.6:Math.abs(h.z)-HW-3.3);for(let z=d+.03;z<z1;z+=.95)slab(f-.6,z,f+.6,Math.min(z1,z+.92),.134,'sidewalk',mul(conc,R(.85,1.1)))}}
    this.decor(G,M,props,R)
    // ---- fences
    const fx=[[-63,-40,69,-40],[-63,40,69,40],[69,-40,69,-9.5],[69,9.5,69,40],[-63,-40,-63,-9],[-63,9,-63,40],[-38,-40,-38,-24.5,6.5],[-14,-40,-14,-24.2,8],[10.6,-40,10.6,-24.5,5],[33,-40,33,-25.5,7],[-38,24.5,-38,40,7],[-14.6,24.5,-14.6,40,5],[9.8,24.5,9.8,40,8],[33.4,24.5,33.4,40,6],[-41.4,-24,-34.8,-24,1],[41,-40,41,-18,14]];const gapEvery=[9,8,6,5,5,4];let bi=0
    for(const f of fx){const[x0,z0,x1,z1,gp]=f,L=Math.hypot(x1-x0,z1-z0),n=Math.round(L/2.4),rot=Math.atan2(-(z1-z0),x1-x0);for(let i=0;i<n;i++){const t=(i+.5)/n,x=x0+(x1-x0)*t,z=z0+(z1-z0)*t;if(gp!==undefined?(Math.abs(t*L-gp)<1.25):(i+bi*3)%gapEvery[bi%6]===2)continue;this.fences.push({type:'fence',x,z,rot,w:L/n/2.4,hp:70,lean:R(-.03,.03)})}bi++}
    // ---- trees
    this.leafT=await leafAtlas();const T=this.trees=buildTrees(this.mMisc,this.leafT);const spots=[];const tr=(x,z,k,s=1)=>{spots.push({x,z,k,s,r:R(6.283)});phys.add({x,z,hx:.24*s,hz:.24*s,y0:0,y1:3,mat:'wood',thin:.6,plant:true});lf.box(x,z,.14,.14,0,2.4)}
    ;[[-55,-6,0],[-44,-6.1,1],[-20,-6,2],[-9,-6.1,0],[13,-6,1],[-46,6.1,3],[-33,6.2,3],[-8,6.1,3],[17,6.2,3],[-60,-33,1],[-44,-34,0],[-32,-31,2],[-18,-36,1],[4,-33,0],[15,-36,2],[28,-34,1],[-57,31,0],[-41,36,2],[-31,33,1],[-17.5,28.5,0],[3,34,1],[13,36,2],[42,12.8,2],[51,21,1],[62,20,0],[62,-20,1],[51,-14.5,0],[29.7,-15,2],[34,34,3],[63,35,1]].forEach(a=>tr(...a,R(.85,1.15)))
    for(let i=0;i<120;i++){const s=i%4;let x,z;if(s===0){x=R(-72,72);z=-R(42,54)}else if(s===1){x=R(-72,72);z=R(42,54)}else if(s===2){x=R(70.5,76);z=R(-44,44)}else{x=-R(66,75);z=R(8,44)*(R()<.5?-1:1)}spots.push({x,z,k:[4,3,1,4,0][i%5],s:R(.85,1.3),r:R(6.283)})}
    this.spots=spots;for(const k in T){const n=spots.filter(s=>s.k==k).length,t=T[k];for(const p of['trunk','leaves'])if(t[p]){const im=new THREE.InstancedMesh(t[p].geometry,t[p].material,n||1);im.frustumCulled=false;im.castShadow=true;im.receiveShadow=true;im.matrixAutoUpdate=false;if(t[p].depth)im.customDepthMaterial=t[p].depth;im.count=0;scene.add(im);t[p].im=im}}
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
    for(const t of this.spots)if(t.k!==3)for(let i=0;i<4;i++)blob(t.x+R(-2,2),t.z+R(-1.5,2.5),R(2,4.4)*t.s,'255,0,0',R(.3,.7));for(let i=0;i<90;i++)blob(R(-70,70),R(-50,50),R(1,3.5),'255,0,0',R(.1,.35));for(const h of this.houses){for(let i=0;i<14;i++){const e=R(-1,1),s=R.pick([-1,1]),p=R()<.5?h.W(e*h.hx,s*(h.hz+.5)):h.W(s*(h.hx+.5),e*h.hz);blob(p[0],p[1],R(.6,1.6),'255,0,0',R(.2,.5))}}
    for(const f of this.fences)if(R()<.5)blob(f.x,f.z+.3,R(.8,1.8),'255,0,0',R(.2,.5))
    // desire paths
    c.lineCap='round';const path=(pts,w,a)=>{for(let k=0;k<3;k++){c.strokeStyle=`rgba(0,255,0,${a/3})`;c.lineWidth=w*S*(1-k*.25);c.beginPath();pts.forEach((p,i)=>i?c.quadraticCurveTo(X((p[0]+pts[i-1][0])/2+.6),Z((p[1]+pts[i-1][1])/2),X(p[0]),Z(p[1])):c.moveTo(X(p[0]),Z(p[1])));c.stroke()}};for(const p of[[[-38,-9],[-38,-26],[-36,-39]],[[-14,-9],[-14,-22],[-13,-38]],[[9,-9],[10,-24],[12,-37]],[[-38,9],[-38,26],[-40,38]],[[-14,9],[-15,25],[-12,38]],[[9.5,9],[9.5,25],[6,38]],[[33,-16],[36,-27],[48,-30]],[[33,15],[36,27],[46,30]],[[-60,-30],[-30,-32],[0,-30],[30,-33]],[[-60,31],[-30,30],[0,31]]])path(p,1.5,.7);for(let i=0;i<40;i++)blob(R(-62,66),R(-40,40),R(.8,2.4),'0,255,0',R(.15,.5));blob(47,-28,6,'0,255,0',.8);blob(46,28,5,'0,255,0',.55)
    // gutters and low spots collect water (alpha is awkward in canvas; use blue and swizzle)
    c.fillStyle='rgba(0,0,255,.55)';for(const s of[-1,1])c.fillRect(0,Z(s*4.1)-S*.5,X(26),S);c.strokeStyle='rgba(0,0,255,.5)';c.lineWidth=S;c.beginPath();c.arc(X(BX),Z(0),(BR-.5)*S,0,6.3);c.stroke();for(let i=0;i<26;i++)blob(R(-60,46),R(-4,4),R(1,2.6),'0,0,255',R(.3,.9))
    const d=c.getImageData(0,0,W,H).data;for(let i=0;i<d.length;i+=4){d[i+3]=d[i+2];d[i+2]=0}this.maskD=d;this.maskW=W;this.maskH=H;const t=new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)),W,H);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;U.uMask.value=t}
  maskAt(x,z){const i=Math.max(0,Math.min(this.maskW-1,((x-WORLD.x0)*8)|0)),j=Math.max(0,Math.min(this.maskH-1,((z-WORLD.z0)*8)|0)),k=(j*this.maskW+i)*4,d=this.maskD;const s=this.surfAt(x,z);return[d[k]/255*(s===1?.35:s===2?.5:1),d[k+1]/255,0,s===3||s===4||s===5||s===7]}
  _glass(){const P=[],N=[],UV=[],C=[],H=[],I=[];let k=0;for(const w of this.glass.list){const c=Math.cos(w.rot),s=Math.sin(w.rot),h=w.w/2;w.v=k;const lit=w.upper?w.lit:true;for(const sd of[1,-1]){for(const[x,y]of sd>0?[[-h,w.y0],[h,w.y0],[h,w.y1],[-h,w.y1]]:[[h,w.y0],[-h,w.y0],[-h,w.y1],[h,w.y1]]){P.push(w.x+x*c+s*.012*sd,y,w.z-x*s+c*.012*sd);N.push(s*sd,0,c*sd);UV.push((x+h),y-w.y0);const out=w.upper||w.ext;C.push(lit&&out?1:0,w.upper?1:0,Math.abs(Math.sin(w.x*7+w.z*3)))
          H.push(w.house)}I.push(k,k+1,k+2,k,k+2,k+3);k+=4}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setAttribute('aHouse',new THREE.Float32BufferAttribute(H,1));g.setIndex(I);this.uLit={value:new Float32Array(10).fill(1)}
    const m=new THREE.MeshStandardMaterial({color:0x07090b,roughness:.07,metalness:0,envMapIntensity:1.6});patch(m,{house:true,tall:true,nowet:true,key:'glass',uniforms:{uLit:this.uLit},vertHead:'attribute vec3 color;varying vec3 vC;varying vec2 vG;',vertMain:'vC=color;vG=uv;',fragHead:'varying vec3 vC;varying vec2 vG;uniform float uLit[10];',
      fragSurface:/*glsl*/`{float e=vC.x*uLit[int(vHouse+.5)];float cur=.55+.45*sin(vG.x*31.+sin(vG.x*9.)*2.);float bl=step(.5,vC.z);float pat=mix(cur*(.55+.45*smoothstep(0.,1.1,vG.y)),.35+.65*step(.35,fract(vG.y*14.)),bl);totalEmissiveRadiance+=mix(vec3(1.,.58,.24),vec3(1.,.72,.42),fract(vC.z*7.))*e*pat*1.5;roughnessFactor+=texture2D(uNoise,vG*.7).r*.12;}`})
    const me=this.glassM=new THREE.Mesh(g,m);this.glass0=g.attributes.position.array.slice();me.frustumCulled=false;me.matrixAutoUpdate=false;this.scene.add(me)}
  breakGlass(w){if(w.broken)return false;w.broken=true;const a=this.glassM.geometry.attributes.position;for(let i=0;i<8;i++)a.setXYZ(w.v+i,0,-9,0);a.needsUpdate=true;if(w.col){w.col.shot=false;w.col.nav=w.boards?24:7}this.phys.navDirty=true;return true}
  mendGlass(w){if(!w.broken)return;w.broken=false;const a=this.glassM.geometry.attributes.position;a.array.set(this.glass0.subarray(w.v*3,(w.v+8)*3),w.v*3);a.needsUpdate=true;if(w.col){w.col.shot=true;w.col.nav=14}this.phys.navDirty=true}
  _doors(){const mk=f=>{const g=new Geo();f(g);const m=g.mesh(this.mHouse).geometry;m.deleteAttribute('aHouse');return m}
    const door=mk(g=>{g.box(0,.02,-.022,1,2.06,.022,'trim',[1,1,1],{f:'px nx py ny pz nz'});for(const s of[1,-1])for(const[y0,y1]of[[.18,.9],[1.02,1.92]]){const z=.023*s;for(const[a,b]of[[.12,.46],[.54,.88]])g.box(a,y0,Math.min(z,z*.6),b,y1,Math.max(z,z*.6)+.0,'garage',[.72,.72,.72],{f:'pz nz'})}g.box(.9,.96,-.07,.95,1.02,.07,'trim',[1.4,1.05,.5],{f:'px nx py ny pz nz'})})
    const gar=mk(g=>{for(let i=0;i<4;i++)for(let j=0;j<4;j++)g.box(-.5+i*.25,j*.55,-.03,-.5+(i+1)*.25-.0015,(j+1)*.55-.008,.03,'garage',[1,1,1],{f:'pz nz py ny'});for(const s of[-1,1]){}})
    const sli=mk(g=>{for(const x of[0,.46]){g.box(x,.02,-.02,x+.045,2.08,.02,'trim',[.8,.8,.8],{f:'px nx pz nz'});g.box(x+.45,.02,-.02,x+.495,2.08,.02,'trim',[.8,.8,.8],{f:'px nx pz nz'});g.box(x,2.02,-.02,x+.5,2.08,.02,'trim',[.8,.8,.8],{f:'py pz nz'});g.box(x,.02,-.02,x+.5,.09,.02,'trim',[.8,.8,.8],{f:'py pz nz'})}g.box(.045,.09,-.004,.955,2.02,.004,'trim',[.015,.02,.025],{f:'pz nz'})})
    const plank=mk(g=>g.box(-.5,-.075,-.02,.5,.075,.02,'deck',[1.1,.95,.75],{f:'px nx py ny pz nz'}))
    const add=(geo,n)=>{const p=new Pool(this.scene,geo,this.mHouse,n);const a=new THREE.InstancedBufferAttribute(new Float32Array(n).fill(9),1);p.im.geometry.setAttribute('aHouse',a);p.im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3).fill(1),3);return p}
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
    const post=(x,z,h=2.6)=>{this.misc2=this.misc2||new Geo();this.misc2.cyl(x,z,0,h,.035,.035,'trim',[.35,.36,.36],6);this.phys.add({x,z,hx:.05,hz:.05,y1:h,mat:'metal',shot:false})}
    const put=(m,x,y,z,w,h,ry)=>{const q=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);q.position.set(x,y,z);q.rotation.y=ry;q.castShadow=true;this.scene.add(q);return q}
    const face=(c,w)=>{c.translate(w/2,w/2);c.rotate(PI/4);const r=86;c.fillStyle='#111';c.beginPath();c.roundRect(-r,-r,2*r,2*r,14);c.fill();c.fillStyle='#f2b90f';c.beginPath();c.roundRect(-r+4,-r+4,2*r-8,2*r-8,12);c.fill();c.strokeStyle='#111';c.lineWidth=4;c.beginPath();c.roundRect(-r+11,-r+11,2*r-22,2*r-22,8);c.stroke();c.rotate(-PI/4);c.fillStyle='#111';c.textAlign='center';c.font='800 46px Overpass,Arial Narrow,sans-serif';c.fillText('NO',0,-8);c.fillText('OUTLET',0,38)},dead=mk(256,256,face),deadB=mk(256,256,face,1)
    const st=mk(512,96,(c,w,h)=>{c.fillStyle='#0d5c3a';c.fillRect(0,0,w,h);c.strokeStyle='#e8efe9';c.lineWidth=5;c.strokeRect(7,7,w-14,h-14);c.fillStyle='#eef4ef';c.textAlign='center';c.font='700 50px Overpass,Arial Narrow,sans-serif';c.fillText('Maple Hollow Ct',w/2,66)})
    // each sign has a printed face and a bare metal back (a: which way the face looks, as a turn from south)
    const sign=(m,b,x,y,z,w,h,a)=>{const s=Math.sin(a),c=Math.cos(a);put(m,x+s*.045,y,z+c*.045,w,h,a);put(b,x+s*.038,y,z+c*.038,w,h,a+PI)}
    // the warning looks up the street at whoever drives in, turned a little to the kerb; the name reads from both sides of its own street
    post(-52.5,-5.6);sign(dead,deadB,-52.5,2.35,-5.6,1.35,1.35,-1.05);post(-56,5.7,3);sign(st,st,-56,2.85,5.7,1.9,.36,PI)
    const m=this.misc2.mesh(this.mMisc);this.scene.add(m)}
  update(dt,cx,cz,rx,rz,cuts){ // visibility window
    let dd=false;for(const d of this.doors){const g=d.open?1:0;if(Math.abs(d.t-g)>.001&&!d.gone){d.t+=Math.sign(g-d.t)*Math.min(Math.abs(g-d.t),dt*(d.type==='garage'?.7:3.4));this.poseDoor(d);dd=true}}
    this.pDoor.flush();this.pGar.flush();this.pSlide.flush();this.pPlank.flush();this.pFence.flush()
    const ck=cuts.reduce((a,c,i)=>a+(c>.02?1<<i:0),0);if(Math.abs(cx-this.lx)+Math.abs(cz-this.lz)>1||ck!==this.lck||this.force){this.lx=cx;this.lz=cz;this.lck=ck;this.force=false;this.props.cull(cx,cz,rx+2,rz+2,cuts);this.lawn.cull(cx,cz,rx+1,rz+1)
      const m=new THREE.Matrix4(),q=new THREE.Quaternion(),v=new THREE.Vector3(),s=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);const cnt={};for(const t of this.spots){if(Math.abs(t.x-cx)>rx+7||t.z-cz>rz+8||cz-t.z>rz+5)continue;const T=this.trees[t.k];const n=cnt[t.k]=cnt[t.k]||0;m.compose(v.set(t.x,.08,t.z),q.setFromAxisAngle(up,t.r),s.setScalar(t.s));T.trunk.im.setMatrixAt(n,m);if(T.leaves)T.leaves.im.setMatrixAt(n,m);cnt[t.k]++}
      this.trees.forEach((T,k)=>{for(const p of[T.trunk,T.leaves])if(p){p.im.count=cnt[k]||0;p.im.visible=!!cnt[k];p.im.instanceMatrix.needsUpdate=true}})}}
}
import {decor} from './decor.js';Town.prototype.decor=decor
