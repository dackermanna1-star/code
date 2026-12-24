// "Maple Hollow Court": one dead-end street, nine houses, Halloween night
import * as THREE from 'three'
import {Geo,mul,rng} from './geo.js'
import {U} from '../engine/shared.js'
import {decor} from './decor.js'
import {carList,bodies} from '../game/stage.js'
const HW=4.6,BX=36,BR=11.5,PI=Math.PI,conc=[.62,.61,.58]
const HOUSES=[
 {id:0,plan:'ranch',x:-50,z:-19,rot:0,siding:0x9aa6ad,shutter:0x2f3a44,roof:0x6f6a66,lit:['garage'],seed:3,garageOpen:true},
 {id:1,plan:'colonial',x:-26,z:-18.8,rot:0,siding:0xc9c3b4,shutter:0x26302a,roof:0x5a5654,lit:['living','foyer'],seed:5},
 {id:2,plan:'ranch',x:-2,z:-19,rot:0,mirror:false,brick:true,shutter:0x3a2a24,roof:0x75695f,lit:true,seed:8,garageOpen:true,home:true},
 {id:3,plan:'bungalow',x:21,z:-20.6,rot:0,siding:0x8b8f6a,shutter:0x4a2a20,roof:0x66605c,lit:['kitchen'],seed:11},
 {id:4,plan:'ranch',x:-50,z:19,rot:PI,mirror:true,siding:0xb09a78,shutter:0x4c3b2c,roof:0x6a625c,lit:['kid'],seed:14},
 {id:5,plan:'bungalow',x:-26,z:19.6,rot:PI,siding:0x7f95a3,shutter:0x23303c,roof:0x5e5a5a,lit:['living'],seed:17,porchOff:true},
 {id:6,plan:'ranch',x:-2,z:19,rot:PI,siding:0xbdb7a6,shutter:0x5a2f2a,roof:0x756c66,lit:['kitchen','bed'],seed:21},
 {id:7,plan:'ranch',x:21,z:19,rot:PI,mirror:false,brick:true,shutter:0x2b2f33,roof:0x605a56,lit:['living','laundry'],seed:24,garageOpen:true},
 {id:8,plan:'colonial',x:59.6,z:0,rot:-PI/2,siding:0x93a08e,shutter:0x3b2320,roof:0x5b5552,lit:['family','kitchen'],seed:27}]

const onRoad=(x,z)=>(Math.abs(z)<HW&&x<BX)||(x-BX)*(x-BX)+z*z<BR*BR
const outline=d=>{const h=HW+d,r=BR+d,t=PI-Math.asin(h/r),p=[],xe=BX+r*Math.cos(t),ns=70;for(let i=0;i<ns;i++)p.push([-78+(xe+78)*i/ns,h]);const n=44;for(let i=0;i<=n;i++){const a=t-(2*t)*i/n;p.push([BX+r*Math.cos(a),r*Math.sin(a)])}const m=[];for(let i=0;i<ns;i++)m.push([-78+(xe+78)*i/ns,-h]);return[...p,...m.reverse()]}
const strip=(g,d0,d1,y,lay,col,o={})=>{const a=outline(d0),b=outline(d1),n=Math.min(a.length,b.length),R=rng(9);for(let i=0;i<n-1;i++){const k=o.vary?R(.86,1.08):1,p=a[i],q=b[i],p1=a[i+1],q1=b[i+1];const T=2;const uv=[p[0]/T,p[1]/T,p1[0]/T,p1[1]/T,q1[0]/T,q1[1]/T,q[0]/T,q[1]/T];const e=o.gap||0;const L=(u,v,t)=>[u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t];const P1=e?L(p,p1,1-e):p1,Q1=e?L(q,q1,1-e):q1;g.quad([p[0],y,p[1]],[q[0],y,q[1]],[Q1[0],y,Q1[1]],[P1[0],y,P1[1]],lay,mul(col,k),[uv[0],uv[1],uv[6],uv[7],uv[4],uv[5],uv[2],uv[3]]);if(e)g.quad([P1[0],y-.012,P1[1]],[Q1[0],y-.012,Q1[1]],[q1[0],y-.012,q1[1]],[p1[0],y-.012,p1[1]],lay,mul(col,.18))}}
// the methods below run with the town as `this`
const rn=(a,b)=>a+Math.random()*(b-a)
export const maple={id:'maple',name:'Maple Hollow',blurb:'Maple Hollow Court is a dead end. So is everyone walking up it. Hold out until sunrise.',loading:'Loading the neighborhood',waking:'Turning on the porch lights',houses:HOUSES,cars:carList,bodies,
  text:{raids:['They heard the shooting. They want what you have.','Same truck. More of them.','Somebody told them about the garage.','They brought the big gun this time.','This street is the last one worth taking.'],bench:'The workbench is in your garage during a wave',power:'Reset a breaker box to bring the street back',gas:'That house up the street is about to go',win:'Twelve waves. The street is quiet for the first time since Friday.',over:['The street keeps you.','Nobody was coming.','You almost had a system.','Somebody will find the garage you held.'],
    late:['Nobody is coming.','You could still walk away. You could not.','There are more of them than there are houses.','The street belongs to them now.'],waves:{2:'Last light. They are coming up the street.',9:'All units have withdrawn from Maple Hollow.'},
    radio:['This is an emergency alert for Marlow County. Remain indoors. Lock all doors.','Do not approach anyone who appears injured.','If you are sheltering on a dead-end street, relocate. If you cannot relocate, prepare.','They are drawn to sound. Keep vehicles off and televisions low.','Aid drops will continue while aircraft are available.','A single shot to the head. Do not waste ammunition on the body.','Boarded windows hold for roughly thirty seconds. Use them.','Curfew remains in effect. Halloween gatherings are cancelled.']},
  attract:t=>[-20+Math.sin(t)*34,-1.5+Math.sin(t*2.3)*4],drop:p=>[Math.max(-50,Math.min(44,p.x+rn(-20,20))),Math.random()<.6?rn(-3.4,3.4):rn(-34,34)],
  start:{x:3.6,z:-12.6},bounds:[-64.5,-43,67.5,43],spawn:[-66,-47,68,47],
  ground(G,M,props,R){
    this._rect(-80,-HW,BX-9,HW,1);for(let a=-BR;a<=BR;a+=.2)this._rect(BX-Math.sqrt(BR*BR-a*a),a,BX+Math.sqrt(BR*BR-a*a),a+.05,1)
    // ---- ground
    G.poly(outline(0),0,'road',[.92,.92,.95])
    const o=outline(.06)/*well under the curb, or a hairline of nothing shows behind it*/;G.poly([[-78,-60],[78,-60],[78,60],[-78,60],...o],.12,'grass',[.62,.66,.52],[[[17,28.6],[27,28.6],[27,33.8],[17,33.8]]])
    strip(G,-.42,0,.006,'sidewalk',mul(conc,.8),{vary:1});strip(G,0,.17,.135,'sidewalk',conc,{vary:1})
    {const a=outline(0);for(let i=0;i<a.length-1;i++){const p=a[i],q=a[i+1];G.quad([p[0],0,p[1]],[p[0],.135,p[1]],[q[0],.135,q[1]],[q[0],0,q[1]],'sidewalk',mul(conc,.75))}}
    strip(G,1.9,3.35,.131,'sidewalk',conc,{vary:1,gap:.018})
    for(let x=-76;x<BX;x+=.25)for(const s of[-1,1])this._rect(x,s>0?HW+1.9:-HW-3.35,x+.25,s>0?HW+3.35:-HW-1.9,2);for(let a=0;a<6.283;a+=.012){const r0=BR+1.9;for(let r=r0;r<BR+3.4;r+=.2){const x=BX+Math.cos(a)*r,z=Math.sin(a)*r;if(x<BX-9&&Math.abs(z)<HW+1.9)continue;if(!onRoad(x,z))this._rect(x,z,x+.1,z+.1,2)}}
    // tar patches, manholes, stop bar
    for(let i=0;i<16;i++){const x=R(-60,30),z=R(-3.6,3.6),w=R(.5,2.4),h=R(.4,1.2);G.box(x-w,0,z-h/2,x+w,.004,z+h/2,'asphalt',mul([1,1,1],R(.5,.8)),{f:'py'})}
    G.quad([-57.2,.005,-.2],[-56.7,.005,-.2],[-56.7,.005,-4.2],[-57.2,.005,-4.2],'trim',[.8,.8,.78]);for(const[x,z]of[[-33,.6],[2,-1],[36,3]])props.add('manhole',x,.002,z,0,{solid:false})
  },
  lot(h,G,M,props,R){const P=h.plan
      const slab=(x0,z0,x1,z1,y,lay,col)=>{const p=h.W(x0,z0),q=h.W(x1,z1);const a=Math.min(p[0],q[0]),b=Math.min(p[1],q[1]),c=Math.max(p[0],q[0]),d=Math.max(p[1],q[1]);G.box(a,0,b,c,y,d,lay,col);this._rect(a,b,c,d,2)}
      const roadZ=h.id===8?13.7:Math.abs(h.z)-HW-.1;if(P.drive){const gz=P.rooms.find(r=>r.n==='garage').r[3];const x=h.mx(P.drive[0]),w=P.drive[1]/2;const n=4;for(let i=0;i<n;i++){const a=gz+.09+(roadZ-gz-.09)*i/n,b=gz+.09+(roadZ-gz-.09)*(i+1)/n;for(const s of[-1,1])slab(x+(s<0?-w:.012),a+.012,x+(s<0?-.012:w),b-.012,.1365,'drive',mul([1,1,1],R(.72,.98)))}slab(x-w,gz,x+w,roadZ-.05,.128,'drive',[.12,.12,.12])}
      if(P.porch){const[a,b,c,d]=P.porch,p=h.W(h.mx(a),b),q=h.W(h.mx(c),d);this._rect(Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.max(p[0],q[0]),Math.max(p[1],q[1]),3)
        const f=h.mx(P.front[0]),z1=(h.id===8?9.7:h.id===3?P.d/2+4.6:Math.abs(h.z)-HW-3.3);for(let z=d+.03;z<z1;z+=.95)slab(f-.6,z,f+.6,Math.min(z1,z+.92),.134,'sidewalk',mul(conc,R(.85,1.1)))}
  },
  decor,
  // x0,z0,x1,z1 and, where neighbours cut through, how far along the gap is
  fences:[[-63,-40,69,-40],[-63,40,69,40],[69,-40,69,-9.5],[69,9.5,69,40],[-63,-40,-63,-9],[-63,9,-63,40],[-38,-40,-38,-24.5,6.5],[-14,-40,-14,-24.2,8],[10.6,-40,10.6,-24.5,5],[33,-40,33,-25.5,7],[-38,24.5,-38,40,7],[-14.6,24.5,-14.6,40,5],[9.8,24.5,9.8,40,8],[33.4,24.5,33.4,40,6],[-41.4,-24,-34.8,-24,1],[41,-40,41,-18,14],[14.6,-9.1,18.9,-9.1,-9,'picket'],[21.1,-9.1,27,-9.1,-9,'picket']],
  trees(tr,spots,R){
    ;[[-55,-6,0],[-44,-6.1,1],[-20,-6,2],[-9,-6.1,0],[13,-6,1],[-46,6.1,3],[-33,6.2,3],[-8,6.1,3],[17,6.2,3],[-60,-33,1],[-44,-34,0],[-32,-31,2],[-18,-36,1],[4,-33,0],[15,-36,2],[28,-34,1],[-57,31,0],[-41,36,2],[-31,33,1],[-17.5,28.5,0],[3,34,1],[13,36,2],[42,12.8,2],[51,21,1],[62,20,0],[62,-20,1],[51,-14.5,0],[29.7,-15,2],[34,34,3],[63,35,1]].forEach(a=>tr(...a,R(.85,1.15)))
    for(let i=0;i<120;i++){const s=i%4;let x,z;if(s===0){x=R(-72,72);z=-R(42,54)}else if(s===1){x=R(-72,72);z=R(42,54)}else if(s===2){x=R(70.5,76);z=R(-44,44)}else{x=-R(66,75);z=R(8,44)*(R()<.5?-1:1)}spots.push({x,z,k:[4,3,1,4,0][i%5],s:R(.85,1.3),r:R(6.283)})}
  },
  mask({c,S,X,Z,blob,path,R}){
    for(const t of this.spots)if(t.k!==3)for(let i=0;i<4;i++)blob(t.x+R(-2,2),t.z+R(-1.5,2.5),R(2,4.4)*t.s,'255,0,0',R(.3,.7));for(let i=0;i<90;i++)blob(R(-70,70),R(-50,50),R(1,3.5),'255,0,0',R(.1,.35));for(const h of this.houses){for(let i=0;i<14;i++){const e=R(-1,1),s=R.pick([-1,1]),p=R()<.5?h.W(e*h.hx,s*(h.hz+.5)):h.W(s*(h.hx+.5),e*h.hz);blob(p[0],p[1],R(.6,1.6),'255,0,0',R(.2,.5))}}
    for(const f of this.fences)if(!f.look&&R()<.5)blob(f.x,f.z+.3,R(.8,1.8),'255,0,0',R(.2,.5))
    for(const p of[[[-38,-9],[-38,-26],[-36,-39]],[[-14,-9],[-14,-22],[-13,-38]],[[9,-9],[10,-24],[12,-37]],[[-38,9],[-38,26],[-40,38]],[[-14,9],[-15,25],[-12,38]],[[9.5,9],[9.5,25],[6,38]],[[33,-16],[36,-27],[48,-30]],[[33,15],[36,27],[46,30]],[[-60,-30],[-30,-32],[0,-30],[30,-33]],[[-60,31],[-30,30],[0,31]]])path(p,1.5,.7);for(let i=0;i<40;i++)blob(R(-62,66),R(-40,40),R(.8,2.4),'0,255,0',R(.15,.5));blob(47,-28,6,'0,255,0',.8);blob(46,28,5,'0,255,0',.55)
    // gutters and low spots collect water (alpha is awkward in canvas; use blue and swizzle)
    c.fillStyle='rgba(0,0,255,.55)';for(const s of[-1,1])c.fillRect(0,Z(s*4.1)-S*.5,X(26),S);c.strokeStyle='rgba(0,0,255,.5)';c.lineWidth=S;c.beginPath();c.arc(X(BX),Z(0),(BR-.5)*S,0,6.3);c.stroke();for(let i=0;i<26;i++)blob(R(-60,46),R(-4,4),R(1,2.6),'0,0,255',R(.3,.9))
  },
  signs(mk){
    const post=(x,z,h=2.6)=>{this.misc2=this.misc2||new Geo();this.misc2.cyl(x,z,0,h,.035,.035,'trim',[.35,.36,.36],6);this.phys.add({x,z,hx:.05,hz:.05,y1:h,mat:'metal',shot:false})}
    const put=(m,x,y,z,w,h,ry)=>{const q=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);q.position.set(x,y,z);q.rotation.y=ry;q.castShadow=true;this.scene.add(q);return q}
    const face=(c,w)=>{c.translate(w/2,w/2);c.rotate(PI/4);const r=86;c.fillStyle='#111';c.beginPath();c.roundRect(-r,-r,2*r,2*r,14);c.fill();c.fillStyle='#f2b90f';c.beginPath();c.roundRect(-r+4,-r+4,2*r-8,2*r-8,12);c.fill();c.strokeStyle='#111';c.lineWidth=4;c.beginPath();c.roundRect(-r+11,-r+11,2*r-22,2*r-22,8);c.stroke();c.rotate(-PI/4);c.fillStyle='#111';c.textAlign='center';c.font='800 46px Overpass,Arial Narrow,sans-serif';c.fillText('NO',0,-8);c.fillText('OUTLET',0,38)},dead=mk(256,256,face),deadB=mk(256,256,face,1)
    const st=mk(512,96,(c,w,h)=>{c.fillStyle='#0d5c3a';c.fillRect(0,0,w,h);c.strokeStyle='#e8efe9';c.lineWidth=5;c.strokeRect(7,7,w-14,h-14);c.fillStyle='#eef4ef';c.textAlign='center';c.font='700 50px Overpass,Arial Narrow,sans-serif';c.fillText('Maple Hollow Ct',w/2,66)})
    // each sign has a printed face and a bare metal back (a: which way the face looks, as a turn from south)
    const sign=(m,b,x,y,z,w,h,a)=>{const s=Math.sin(a),c=Math.cos(a);put(m,x+s*.045,y,z+c*.045,w,h,a);put(b,x+s*.038,y,z+c*.038,w,h,a+PI)}
    // the warning looks up the street at whoever drives in, turned a little to the kerb; the name reads from both sides of its own street
    post(-52.5,-5.6);sign(dead,deadB,-52.5,2.35,-5.6,1.35,1.35,-1.05);post(-56,5.7,3);sign(st,st,-56,2.85,5.7,1.9,.36,PI)
    const m=this.misc2.mesh(this.mMisc);this.scene.add(m)}
}
