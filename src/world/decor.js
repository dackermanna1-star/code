// Set dressing: what everybody was doing the night it happened
import * as THREE from 'three'
import {Geo,mul,hex} from './geo.js'
import {U} from '../engine/shared.js'
import {patch} from '../engine/materials.js'
const PI=Math.PI
export function decor(G,M,props,R){
  const{lf,phys}=this,H=this.houses,P=(n,x,z,r=0,o={})=>props.add(n,x,o.y??this.groundY(x,z),z,r,o)
  // ---- utility poles carrying the street lights, wires strung between
  const poles=[-62,-39.5,-15.5,6.5].map(x=>[x,-5.75]);const wood=[.55,.47,.4],dark=[.1,.1,.11]
  this.poles=[];for(const[i,[x,z]]of poles.entries()){M.cyl(x,z,0,9.4,.17,.12,'bark',wood,10);for(const y of[8.9,8.2])M.box(x-.06,y,z-1.1,x+.06,y+.12,z+1.1,'deck',wood);for(const y of[9.02,8.32])for(const q of[-.95,-.45,.45,.95])M.cyl(x,z+q,y,y+.16,.04,.03,'trim',[.35,.4,.38],6)
    M.cyl(x,z,6.1,6.55,.045,.04,'trim',dark,6,false,x,z+2.3);M.box(x-.13,6.47,z+2.1,x+.13,6.62,z+2.75,'trim',[.3,.31,.32]);M.quad([x-.1,6.465,z+2.15],[x+.1,6.465,z+2.15],[x+.1,6.465,z+2.7],[x-.1,6.465,z+2.7],'trim',i===2?[.1,.1,.1]:[14,8,3.4]);
    if(i===1||i===3){M.cyl(x+.42,z+.1,7,8.0,.24,.24,'trim',[.28,.3,.3],10);M.box(x+.05,7.3,z,x+.25,7.7,z+.2,'trim',dark)}
    phys.add({x,z,hx:.16,hz:.16,y1:9,mat:'wood',thin:.6});lf.box(x,z,.15,.15,0,7);const l=lf.add({x,y:6.3,z:z+2.45,r:1,g:.54,b:.21,i:80,range:19,kind:'street',name:'pole'+i});this.lamps.push(l);this.poles.push({x,z,y:7.6,l})}
  {const L=new THREE.CylinderGeometry(.018,.018,1,4,1,true),mat=patch(new THREE.MeshStandardMaterial({color:0x050506,roughness:.6}),{tall:true,nowet:true,key:'wire',fragSurface:'gSpec=.04;'});const segs=[];const all=[[-86,-5.75],...poles,[30,-19]];for(let i=0;i<all.length-1;i++)for(const[o,y]of[[-.95,9.15],[.95,9.15],[-.45,8.45],[.45,8.45]]){const a=all[i],b=all[i+1],n=10;let p=null;for(let k=0;k<=n;k++){const t=k/n,q=[a[0]+(b[0]-a[0])*t,y-4*1.1*t*(1-t),a[1]+(b[1]-a[1])*t+o];if(p)segs.push([p,q]);p=q}}
    const im=new THREE.InstancedMesh(L,mat,segs.length),m=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),d=new THREE.Vector3(),s=new THREE.Vector3(1,1,1),v=new THREE.Vector3();segs.forEach(([a,b],i)=>{d.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);s.y=d.length();q.setFromUnitVectors(up,d.normalize());im.setMatrixAt(i,m.compose(v.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),q,s))});im.frustumCulled=false;this.scene.add(im)}
  const metalLamp=(x,z,dx,dz)=>{M.cyl(x,z,0,6.2,.09,.055,'trim',[.16,.17,.18],8);M.cyl(x,z,6.1,6.35,.05,.04,'trim',[.16,.17,.18],6,false,x+dx,z+dz);M.box(x+dx-.2,6.28,z+dz-.2,x+dx+.2,6.42,z+dz+.2,'trim',[.2,.2,.21]);M.quad([x+dx-.16,6.275,z+dz-.16],[x+dx+.16,6.275,z+dz-.16],[x+dx+.16,6.275,z+dz+.16],[x+dx-.16,6.275,z+dz+.16],'trim',[14,8,3.4]);phys.add({x,z,hx:.09,hz:.09,y1:6,mat:'metal'});this.lamps.push(lf.add({x:x+dx,y:6.2,z:z+dz,r:1,g:.54,b:.21,i:72,range:18,kind:'street'}))}
  metalLamp(28.5,-12.6,.9,1.5);metalLamp(47.6,8.3,-1.4,-1)
  // ---- every house: bins, mailbox, shrubs, AC, meter
  for(const h of H){const W=(x,z)=>h.W(h.mx(x),z),f=h.plan.front[0],d=h.hz;let p;const put=(n,x,z,r=0,o)=>{p=W(x,z);return P(n,p[0],p[1],h.rot+r,o)}
    const curb=h.id===8?12.9:Math.abs(h.z)-6.05;put('mailbox',f-1.6,curb,0);const dr=h.plan.drive?h.plan.drive[0]:f+3;put('wheelie_bin',dr-3.2,curb-.2-(h.id%2)*3,R(-.3,.3));if(h.id%2)put('trash_can',dr-3.9,curb-.4,R(3),{rz:h.id===5?1.45:0})
    put('ac_unit',-h.hx-.8,-d+2);put('power_box',h.hx+.13,h.plan.w>14?-3.4:-2,PI/2,{y:1,phys:false});for(let i=0;i<7;i++){const x=-h.hx+.7+i*1.55;if(Math.abs(x-f)<1.3||(h.plan.drive&&Math.abs(x-dr)<3))continue;if(h.plan.porch&&x>h.plan.porch[0]-.6&&x<h.plan.porch[2]+.6)continue;put(R.pick(['shrub_a','shrub_b','shrub_c']),x,d+.75,R(6),{scale:R(.75,1.05),phys:false})}
    // pumpkins + candles on the porch
    const pz=(h.plan.porch?h.plan.porch[3]:d)-.45;for(const[x,s]of[[f-1.05,1],[f+1.1,.8]]){const j=put(R()<.5?'jack_o_lantern_a':'jack_o_lantern_b',x,pz,R(-.4,.4),{y:.15,scale:s,hp:12});if(j){const l=lf.add({x:j.x,y:.75,z:j.z,r:1,g:.42,b:.08,i:.75,range:3.2,dyn:true,kind:'candle'});j.light=l;(this.candles=this.candles||[]).push(l)}}
    if(h.id%3!==1)put('pumpkin',f-1.5,pz+.75,R(3),{y:.12,phys:false})}
  // ---- 0: the west end – county police tried to hold the road
  P('barrier',-61.5,-2.8,PI/2+.06);P('barrier',-61.2,-.2,PI/2-.1);P('barrier',-61.7,2.6,PI/2+.04);P('road_block',-58.4,-3.4,PI/2+.3);P('road_block',-58.2,3.6,PI/2-.2);P('crowd_barrier',-59.6,6.9,.1);P('crowd_barrier',-59.7,-7.2,.05);P('crowd_barrier',-57.3,.8,1.2);for(const[x,z,rz]of[[-55.4,-3,0],[-54.8,-1.1,1.5],[-55.2,1.2,0],[-54.6,3.4,0],[-52.2,-2.2,1.5]])P('traffic_cone',x,z,R(6),{rz,phys:false})
  P('mil_crate',-60.3,8.9,.2);P('mil_crate_b',-58.6,9.4,-.3);P('mil_crate',-60.1,8.8,.5,{y:this.groundY(-60.1,8.8)+(props.info.mil_crate?.height||.6),phys:false});P('generator',-57.2,8.6,.4);P('stretcher',-53.4,8.9,1.2);P('body_bag',-51.9,8.8,1.3,{solid:false});P('body_bag',-50.9,9.1,1.5,{solid:false});P('body_bag',-49.9,8.9,1.4,{solid:false});P('ammo_box',-59.4,7.4,.3,{phys:false})
  { // work light on a mast
    const x=-56.4,z=7.2;for(const a of[0,2.1,4.2])M.cyl(x,z,1.1,0,.025,.025,'trim',[.55,.42,.1],5,true,x+Math.cos(a)*.7,z+Math.sin(a)*.7);M.cyl(x,z,1,3.1,.03,.03,'trim',[.55,.42,.1],6);M.box(x-.55,3,z-.12,x+.55,3.35,z+.05,'trim',[.12,.12,.13]);M.quad([x+.5,3.03,z-.13],[x-.5,3.03,z-.13],[x-.5,3.32,z-.13],[x+.5,3.32,z-.13],'trim',[20,21,24]);phys.add({x,z,hx:.3,hz:.3,y1:3,mat:'metal',shot:false});lf.add({x:x,y:3.3,z:z-1.2,r:.85,g:.93,b:1,i:22,range:17,kind:'gen'})}
  // ---- 1: family leaving in a hurry
  for(const[n,x,z,r,o]of[['cardboard_box',-24.6,-10.6,.3],['cardboard_box',-23.9,-9.9,1],['cardboard_box',-24.4,-10.5,.8,{y:.62,phys:false}],['football',-29,-10,.3],['tricycle',-30.6,-9.8,.8],['trash_bag',-22,-6.6,.3],['trash_bag',-21.4,-6.9,2]])P(n,x,z,r,o)
  // ---- graveyard lawn (house 1 & 6)
  for(const[x,z,n]of[[-32.6,-11.2,'a'],[-31.2,-11.9,'b'],[-32,-10,'b'],[-33.6,-12.2,'a'],[-5,11.4,'a'],[-6.4,10.7,'b'],[-7.6,11.6,'a'],[-5.7,9.6,'b']])P('gravestone_'+n,x,z,R(-.2,.2)+(z>0?PI:0),{hp:50});P('skeleton_prop',-31.9,-10.9,.2,{phys:false});P('skeleton_prop',-6,10.2,PI,{phys:false})
  // ---- yards
  const Y=[['trampoline',-21,-31],['swing_set',-51,-31,.2],['bbq',-7,-26.6,.3],['picnic_table',-4,-30,.2],['lawn_chair',-6.4,-31.4,1.2],['lawn_chair',-1.6,-31.2,-1.1],['doghouse',19.5,-32,.4],['wheelbarrow',24,-29.4,1.1],['shrub_a',29,-29],['fire_pit',6.6,-30.5],['lawn_chair',5.2,-31.3,.8],['lawn_chair',8,-31.2,-.7],['lawn_chair',6.7,-28.9,PI],
    ['swing_set',-24,31,PI+.1],['bicycle',-20.7,12.2,.7,{rz:1.35,phys:false,y:.35}],['wheelbarrow',-31.8,29,2],['lawn_mower',-47,28,.6],['doghouse',-55,27,1.9],['bbq',-1,27,PI],['patio_set',2.4,28.4,.3],['hoop',10.6,8.3,PI],['tyre',13.4,13.4],['tyre',13.3,13.5,1,{y:.35,phys:false}],['jerrycan',12.6,14.2,.4],['propane',-2.6,27.2,0],['propane',-7.9,-26.9,0],['propane',44.8,24.4,0],['utility_box',30.6,15.7,.1],['hydrant',-29.4,-5.5,0],['hydrant',25.6,6.9,0],['gnome',22.4,-14,.2],['gnome',-47,12.4,PI],['mailbox_blue',-37.2,5.7,PI],['bench',31,-15.4,-.3]]
  for(const a of Y)P(...a)
  // ---- NE playground
  P('playset',48.5,-29,.35);P('swing_set',57.5,-31,.1);P('bench',44,-23.6,PI);P('bench',52,-22.7,PI);P('tricycle',45.6,-26.6,1.4,{rz:1.3,y:.25,phys:false});P('football',53,-27)
  // ---- SE lot: the block party
  for(const[x,z,r]of[[43,24,.1],[48,24.6,-.08],[43.4,29.6,.05],[48.4,30,.12]])P('picnic_table',x,z,r);P('bbq',53,22.6,-1.2);P('bbq',53.2,24.4,-1.5);P('boombox',43,24,.6,{y:.12+(props.info.picnic_table?.height||.75),phys:false});for(const[x,z]of[[45.5,21.4],[51,28],[41,27],[45.8,27.2],[50.8,32]])P(R()<.5?'jack_o_lantern_a':'pumpkin',x,z,R(6),{phys:false,scale:1.2});for(let i=0;i<7;i++)P('trash_bag',R(54,56.5),R(27,31),R(6),{phys:i<2,solid:i<2})
  {const pts=[[39.5,20],[46,20.6],[53,20],[54,27],[53,33.6],[46,34],[39.5,33.4],[39.2,27]];const bulbs=[];for(const[x,z]of pts){M.cyl(x,z,0,3.3,.04,.035,'trim',[.3,.27,.22],6);phys.add({x,z,hx:.05,hz:.05,y1:3,mat:'wood',shot:false})}
    const run=(a,b)=>{for(let i=0;i<=12;i++){const t=i/12;bulbs.push([a[0]+(b[0]-a[0])*t,3.25-3*t*(1-t)*.9,a[1]+(b[1]-a[1])*t])}};for(let i=0;i<8;i++)run(pts[i],pts[(i+1)%8]);run(pts[1],pts[5]);run(pts[7],pts[3])
    const im=new THREE.InstancedMesh(new THREE.SphereGeometry(.045,6,5),new THREE.MeshBasicMaterial({color:new THREE.Color(9,5,1.9)}),bulbs.length),m=new THREE.Matrix4();bulbs.forEach((b,i)=>im.setMatrixAt(i,m.makeTranslation(...b)));im.frustumCulled=false;this.scene.add(im);this.bulbs=im;for(const[x,z]of[[42.5,23],[50,23],[42.5,31],[50,31]])lf.add({x,y:3,z,r:1,g:.62,b:.28,i:6,range:10,kind:'party'})}
  // ---- S backyard pool (house 7)
  {const x0=17,z0=28.6,x1=27,z1=33.8,c=[.6,.59,.56];const cop=(a,b,q,d)=>{G.box(a,0,b,q,.17,d,'sidewalk',c);this._rect(a,b,q,d,2)};cop(x0-1.6,z0-1.4,x1+1.6,z0);cop(x0-1.6,z1,x1+1.6,z1+1);cop(x0-1.6,z0,x0,z1);cop(x1,z0,x1+1.6,z1);this._rect(x0,z0,x1,z1,7)
    G.box(x0-.02,-.4,z0-.05,x1+.02,.17,z0,'bathtile',[.7,.9,.95],{f:'pz'});G.box(x0-.05,-.4,z0,x0,.17,z1,'bathtile',[.7,.9,.95],{f:'px'});G.box(x1,-.4,z0,x1+.05,.17,z1,'bathtile',[.7,.9,.95],{f:'nx'})
    phys.add({x:(x0+x1)/2,z:(z0+z1)/2,hx:(x1-x0)/2,hz:(z1-z0)/2,y1:.6,mat:'water',shot:false});const m=new THREE.MeshStandardMaterial({color:0x04181c,roughness:.03,envMapIntensity:1.3});patch(m,{key:'pool',nowet:true,fragSurface:/*glsl*/`{vec2 p=vWP.xz;float t=uTime*.5;vec2 a=p*1.1+vec2(sin(p.y*1.3+t),cos(p.x*1.1-t))*.35;float n1=texture2D(uNoise,a*.12+t*.012).r,n2=texture2D(uNoise,a*.17-t*.017).g;float c=pow(1.-abs(n1-n2)*1.9,9.);float dx=n1-n2;normal=normalize(normal+(viewMatrix*vec4(dx*.22,0.,(n2-n1)*.2,0.)).xyz);
      float e=smoothstep(0.,2.4,min(min(p.x-${x0.toFixed(1)},${x1.toFixed(1)}-p.x),min(p.y-${z0.toFixed(1)},${z1.toFixed(1)}-p.y)));float red=texture2D(uPaint,wuv(p)).r;vec3 w=mix(vec3(.03,.52,.60),vec3(.008,.23,.34),e);w=mix(w,vec3(.35,.02,.02),red*.8);totalEmissiveRadiance+=w*(.55+1.5*c)*uPool;}`,fragHead:'uniform float uPool;',uniforms:{uPool:this.uPool={value:1}}})
    const w=new THREE.Mesh(new THREE.PlaneGeometry(x1-x0,z1-z0).rotateX(-PI/2),m);w.position.set((x0+x1)/2,.03,(z0+z1)/2);w.receiveShadow=true;this.scene.add(w);lf.add({x:(x0+x1)/2-2.5,y:1.5,z:(z0+z1)/2,r:.12,g:.75,b:.85,i:5.5,range:9,kind:'pool'});lf.add({x:(x0+x1)/2+2.5,y:1.5,z:(z0+z1)/2,r:.12,g:.75,b:.85,i:5.5,range:9,kind:'pool'})
    // hole in the lawn for the water: dark basin just under it
    this.poolRect=[x0,z0,x1,z1];P('lawn_chair',18.4,27,PI);P('lawn_chair',20.6,27.1,PI-.2);P('lawn_chair',25.6,26.8,PI+.2,{rz:0});P('patio_set',30.6,30,.2)}
  // ---- 3: picket fence
  {const z=-9.1,xs=[[14.6,18.9],[21.1,27]];for(const[a,b]of xs){for(let x=a;x<b;x+=.15)M.box(x,.1,z-.012,x+.085,.98+.03*Math.sin(x*3),z+.012,'trim',[.72,.71,.68]);for(const y of[.35,.75])M.box(a,y,z-.05,b,y+.07,z-.012,'trim',[.66,.65,.62]);phys.add({x:(a+b)/2,z,hx:(b-a)/2,hz:.06,y1:.95,mat:'wood',shot:false,thin:.03})}}
  // ---- backyard sheds
  for(const[x,z,c,r]of[[-57.6,-36,0x7a4a3c,0],[-10.6,35.8,0x5d6f5e,0],[29.6,-36.6,0x80786a,0],[-34.8,36.4,0x4a5b6b,0]]){const w=1.5,d=1.25,C=hex(c),t=[.6,.58,.54];M.box(x-w,.05,z-d,x+w,2.1,z+d,'siding',C,{f:'px nx pz nz'});M.box(x-.6,.1,z+d,x+.6,1.95,z+d+.04,'deck',[1,.95,.9]);for(const s of[-1,1])M.quad(s>0?[x-w-.2,1.98,z+d+.25]:[x+w+.2,1.98,z-d-.25],s>0?[x+w+.2,1.98,z+d+.25]:[x-w-.2,1.98,z-d-.25],s>0?[x+w+.2,2.85,z]:[x-w-.2,2.85,z],s>0?[x-w-.2,2.85,z]:[x+w+.2,2.85,z],'shingles',[.42,.4,.38]);for(const s of[-1,1])M.tri(s>0?[x+w,2.1,z+d]:[x-w,2.1,z-d],s>0?[x+w,2.1,z-d]:[x-w,2.1,z+d],[x+s*w,2.8,z],'siding',C,[0,0,1.5,0,.7,-.5]);phys.add({x,z,hx:w,hz:d,y1:2.6,mat:'wood',thin:.3});lf.box(x,z,w,d,0,2.6)}
  // ---- things the game spawns later
  for(const[n,k]of[['ammo_box',30],['medkit',30],['cash',30],['boombox',12],['jack_o_lantern_a',40],['airdrop',1]])props.reserve(n,k)
  {const h=H[2],b=h.W(h.mx(7.2),-.35);this.bench={x:b[0],z:b[1]};lf.add({x:b[0],y:2.2,z:b[1]+.6,r:1,g:.86,b:.6,i:5,range:6,kind:'room',house:2})}
  P('utility_box',-10.6,-7.9,.05);this.breakers=[{x:30.6,z:15.7},{x:-10.6,z:-7.9}]
}
