// Bodies as real articulated figures: fourteen rigid segments with human masses, joints that only bend the way joints
// bend, muscles with a limited torque in every joint, friction, and contact with the ground, furniture, cars and other
// bodies. Solved with small sub-steps of extended position based dynamics, so heavy torsos drag light limbs and nothing
// stretches. The muscles do nothing by themselves: nerves.js decides what a body tries to do with them.
import {qrot,qmul,PARENT,subtree} from '../engine/anim.js'
// segment: main bone, other bones carried, mass kg, parent segment, the bone whose joint it hangs from
export const SEG=[
 {b:0,w:[0],m:11,par:-1},{b:1,w:[1,2],m:10.5,par:0,j:1},{b:3,w:[3,6,10],m:17.5,par:1,j:3},{b:5,w:[4,5],m:5.2,par:2,j:4},
 {b:7,w:[7],m:2.3,par:2,j:7},{b:8,w:[8,9],m:1.8,par:4,j:8},{b:11,w:[11],m:2.3,par:2,j:11},{b:12,w:[12,13],m:1.8,par:6,j:12},
 {b:14,w:[14],m:8.4,par:0,j:14},{b:15,w:[15],m:3.7,par:8,j:15},{b:16,w:[16],m:1.2,par:9,j:16},
 {b:17,w:[17],m:8.4,par:0,j:17},{b:18,w:[18],m:3.7,par:11,j:18},{b:19,w:[19],m:1.2,par:12,j:19}]
export const PEL=0,ABD=1,CHE=2,HEA=3,UARM=[4,6],FARM=[5,7],THI=[8,11],SHI=[9,12],FOO=[10,13]
export const NS=SEG.length,SEGOF=new Int8Array(20);SEG.forEach((s,i)=>s.w.forEach(b=>SEGOF[b]=i))
export const nrm=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],conj=q=>[-q[0],-q[1],-q[2],q[3]],ax=(x,y,z,a)=>{const s=Math.sin(a/2);return[x*s,y*s,z*s,Math.cos(a/2)]}
export const nl=(a,b,t)=>{const s=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]<0?-t:t,r=[a[0]*(1-t)+b[0]*s,a[1]*(1-t)+b[1]*s,a[2]*(1-t)+b[2]*s,a[3]*(1-t)+b[3]*s],l=Math.hypot(...r)||1;return r.map(x=>x/l)}
const INERT=[.085,.07,.14,.024,.018,.016,.018,.016,.16,.055,.013,.16,.055,.013]
// what a healthy muscle can do in each joint, by the segment it moves: stiffness Nm/rad, most torque Nm
// what is left when the muscles are gone: tendon and tissue. Weak around the resting angle (PK Nm/rad, never more than PM Nm),
// but it stiffens quickly over the last part of a joint's range (PS), so a dead limb is caught softly instead of hitting a stop
const PK=[0,46,52,7,5,2.6,5,2.6,13,5.5,9,13,5.5,9],PM=[0,17,19,5,4,2.2,4,2.2,11,5,6,11,5,6],PS=[0,170,170,34,26,45,26,45,75,110,60,75,110,60]
const KP=[0,520,460,70,75,55,75,55,460,360,130,460,360,130],MT=[0,190,170,26,62,46,62,46,200,180,95,200,180,95]
// Capsules of bodies at rest, so the next one lands on them rather than in them
export class Pile{
  constructor(){this.h=new Map();this.dyn=new Map();this.tick=-1}
  k(x,z){return((x+80)|0)*256+((z+60)|0)}
  put(m,c){const k=this.k((c[0]+c[3])/2,(c[2]+c[5])/2),a=m.get(k);a?a.push(c):m.set(k,[c]);return k}
  rest(r){r.cap=r.capsules();r.capK=r.cap.map(c=>this.put(this.h,c))}
  wake(r){if(!r.cap)return;r.cap.forEach((c,i)=>{const a=this.h.get(r.capK[i]);if(a){const n=a.indexOf(c);if(n>=0)a.splice(n,1)}});r.cap=null}
  near(x,z,r,own,out,max){const x0=(x-r+80)|0,x1=(x+r+80)|0,z0=(z-r+60)|0,z1=(z+r+60)|0;for(const m of[this.dyn,this.h])for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){const a=m.get(i*256+j);if(a)for(let n=a.length-1;n>=0;n--)if(a[n][7]!==own){out.push(a[n]);if(out.length>=max)return out}}return out}
}
export const BOX=[]
const CAP=[]
export class Ragdoll{
  constructor(sk,gone,env,scale=1,o={}){this.sk=sk;this.env=env;this.s=scale;this.gone=gone;this.t=0;this.still=0;this.done=false;this.id=o.id??((Math.random()*1e9)|0);const nm=sk.ch.n,k=this.k=nm==='brute'?1.4:nm==='bloater'?1.32:1,mk=nm==='brute'?3:nm==='bloater'?1.9:scale*scale;this.mk=mk;this.nv=null
    this.P=new Float64Array(NS*3);this.Q=new Float64Array(NS*4);this.V=new Float64Array(NS*3);this.W=new Float64Array(NS*3);this.pP=new Float64Array(NS*3);this.pQ=new Float64Array(NS*4);this.im=new Float64Array(NS);this.ii=new Float64Array(NS);this.on=SEG.map(s=>!(gone>>>s.b&1))
    // when each segment last pressed on something below it
    this.ct=new Float64Array(NS).fill(-9);this.gv=new Float64Array(4);this.gx=new Float64Array(4);this.gz=new Float64Array(4);this.gt=new Float64Array(4);this.bn=new Float64Array(NS);this.bnc=false;this.pr=new Uint8Array(NS);this.sq=0;this.fly=-1;this.sn=new Float64Array(NS*3).fill(9);this.snt=0;this.calm=0
    const O=sk.ch.off,off=b=>[O[b*3],O[b*3+1],O[b*3+2]],mul=(v,t)=>[v[0]*t,v[1]*t,v[2]*t],s=scale,ah=this.ah=sk.ch.joints[16][1]
    this.C=[[0,.02*s,0],[0,.065*s,.012],[0,off(4)[1]*.44,.015],[0,.07*s,.02],mul(off(8),.48),mul(off(9),.62),mul(off(12),.48),mul(off(13),.62),mul(off(15),.45),mul(off(16),.44),[0,-.03*s,.055*s],mul(off(18),.45),mul(off(19),.44),[0,-.03*s,.055*s]]
    const R=sk.R,J=sk.J;for(let i=0;i<NS;i++){const b=SEG[i].b,q=[R[b*4],R[b*4+1],R[b*4+2],R[b*4+3]],c=qrot(q,...this.C[i]);for(let n=0;n<4;n++)this.Q[i*4+n]=q[n];for(let n=0;n<3;n++)this.P[i*3+n]=J[b*3+n]+c[n];const m=SEG[i].m*mk;this.im[i]=1/m;this.ii[i]=1/(INERT[i]*mk*s*s*(k>1?1.3:1))}
    // contact points: segment, local position, radius
    const pts=[];const pt=(i,x,y,z,r,f)=>{if(this.on[i])pts.push([i,x-this.C[i][0],y-this.C[i][1],z-this.C[i][2],f?r:r*k*(k>1?1:s)])},no=off(4)[1];pt(0,.085*s,-.02,-.01,.1);pt(0,-.085*s,-.02,-.01,.1);pt(0,0,.06*s,.02,.1);pt(1,.055*s,.09*s,.02,.1);pt(1,-.055*s,.09*s,.02,.1);pt(2,.15*s,no*.78,-.01,.075);pt(2,-.15*s,no*.78,-.01,.075);pt(2,0,no*.25,.03,.112);pt(2,0,no*.66,.01,.115);pt(3,0,.085*s,.025,.108)
    for(const[u,l,a,b]of[[4,5,8,9],[6,7,12,13]]){let v=off(a);pt(u,...v,.046);v=off(b);pt(l,...mul(v,1),.038);pt(l,...mul(v,1.32),.032)}
    for(const[u,l,f,a,b]of[[8,9,10,15,16],[11,12,13,18,19]]){let v=off(a);pt(u,...mul(v,.5),.075);pt(l,0,-.01,.012,.058);v=off(b);pt(l,...mul(v,.5),.05);const r=.028*s,y=r-ah;pt(f,0,y,-.052*s,r,1);pt(f,.036*s,y,.115*s,r,1);pt(f,-.036*s,y,.115*s,r,1);pt(f,0,y+.004,.175*s,r*.86,1)}
    // a severed end needs something to rest on too
    for(let i=4;i<NS;i++)if(this.on[i]&&!this.on[SEG[i].par])pt(i,0,0,0,.05);this.pts=pts;this.gy=new Float64Array(64);this.wx=new Float64Array(64);this.wz=new Float64Array(64)
    // joints
    this.jt=[];this.jb=[];const qi=i=>[...this.Q.subarray(i*4,i*4+4)];const lim=(i,lo,hi,c,B,drag)=>{const S=SEG[i],a=S.par;if(!this.on[i]||!this.on[a])return;const qa=conj(qi(a)),qb=conj(qi(i)),w=S.j*3,jp=[J[w],J[w+1],J[w+2]],d=(q,n)=>qrot(q,jp[0]-this.P[n*3],jp[1]-this.P[n*3+1],jp[2]-this.P[n*3+2]),z=mk*s;const t={a,b:i,ra:d(qa,a),rb:d(qb,i),lo,hi,c:conj(c||[0,0,0,1]),B,drag,tq:conj(qmul(qa,qi(i))),k:0,m:0,KP:KP[i]*z,MT:MT[i]*z,pk:PK[i]*z,pm:PM[i]*z,ps:PS[i]*z,pq:null,sl:lo.map((a,n)=>a+Math.min(.34,(hi[n]-a)*.24)),sh:hi.map((a,n)=>a-Math.min(.55,(a-lo[n])*.24))};if(B)t.sl[0]=lo[0]+.03;this.jt.push(t);this.jb[i]=t}
    lim(1,[-.24,-.28,-.24],[.5,.28,.24],null,null,10);lim(2,[-.28,-.34,-.26],[.55,.34,.26],null,null,10);lim(3,[-.7,-.95,-.6],[.75,.95,.6],null,null,8)
    // shoulders are limited around a relaxed hanging arm, elbows and knees are hinges that never bend backwards
    for(const[u,l,n]of[[4,5,1],[6,7,-1]]){lim(u,[-1.5,-1.25,-1.55],[1.5,1.25,1.55],qmul(ax(1,0,0,-.35),ax(0,0,1,-1.0*n)),null,4.2);const d=nrm(off(SEG[l].b)),e=this.hinge(u,l,d,[0,-n,0]);lim(l,[0,-1.2,-.12],[2.3,1.2,.12],null,[e,d,crs(e,d)],3.4);this.rest(u,qmul(ax(1,0,0,-.2),ax(0,0,1,-1.15*n)));this.rest(l,ax(...e,.42))}
    for(const[u,l,f,n]of[[8,9,10,1],[11,12,13,-1]]){lim(u,[-1.85,-.65,n>0?-.35:-.75],[.42,.65,n>0?.75:.35],null,null,7);const d=nrm(off(SEG[l].b)),e=this.hinge(u,l,d,[1,0,0]);lim(l,[0,-.3,-.1],[2.3,.3,.1],null,[e,d,crs(e,d)],5);lim(f,[-.34,-.3,-.35],[.9,.3,.35],null,null,7);this.rest(u,ax(1,0,0,-.22));this.rest(l,ax(...e,.38));this.rest(f,ax(1,0,0,.42))}
    this.rest(1,ax(1,0,0,.09));this.rest(2,ax(1,0,0,.11));this.rest(3,ax(1,0,0,.12))
    this.sec={};for(const b of[2,4,6,10,9,13]){const q=conj(qi(SEGOF[b]));this.sec[b]=qmul(q,[R[b*4],R[b*4+1],R[b*4+2],R[b*4+3]])}}
  rest(i,q){const j=this.jb[i];if(j)j.pq=conj(q)}
  // elbow and knee axes come from the pose at the moment of death when it is clearly bent, so nothing snaps
  hinge(u,l,d,def){const q=i=>[...this.Q.subarray(i*4,i*4+4)];if(!this.on[u]||!this.on[l])return def;const r=qmul(conj(q(u)),q(l)),f=qrot(r,...d),c=crs(d,f),s=Math.hypot(...c);if(s<.3)return def;const e=nrm(c),k=e[0]*def[0]+e[1]*def[1]+e[2]*def[2];if(k<.2)return def;return e}
  at(i){return[this.P[i*3],this.P[i*3+1],this.P[i*3+2]]}
  q(i){const Q=this.Q,n=i*4;return[Q[n],Q[n+1],Q[n+2],Q[n+3]]}
  // the segment to follow: chest, or whatever is left of the body
  main(){return this.on[2]?2:this.on[0]?0:Math.max(0,this.on.indexOf(true))}
  // carry over what the body was doing: per-segment motion from the last two animation frames
  vel(vx,vy,vz,f=1){const sk=this.sk,V=this.V,W=this.W;let use=sk.Jp&&sk.kdt>0;for(let i=0;i<NS;i++){const b=SEG[i].b;V[i*3]=vx;V[i*3+1]=vy;V[i*3+2]=vz;if(use){const R=sk.R,O=sk.Rp,q0=[O[b*4],O[b*4+1],O[b*4+2],O[b*4+3]],q1=[R[b*4],R[b*4+1],R[b*4+2],R[b*4+3]];let d=qmul(q1,conj(q0));if(d[3]<0)d=d.map(x=>-x);const h=sk.kdt,c1=qrot(q1,...this.C[i]),c0=qrot(q0,...this.C[i]),J=sk.J,o=sk.Jp;const u=[0,1,2].map(n=>(J[b*3+n]+c1[n]-o[b*3+n]-c0[n]-(J[n]-o[n]))/h),l=Math.hypot(...u);if(l>9)continue;for(let n=0;n<3;n++){V[i*3+n]+=u[n]*f*.8;W[i*3+n]=Math.max(-12,Math.min(12,d[n]*2/h))*f*.8}}}}
  push(vx,vy,vz){for(let i=0;i<NS;i++){this.V[i*3]+=vx;this.V[i*3+1]+=vy;this.V[i*3+2]+=vz}this.wake()}
  // an impulse in newton seconds at a point of segment i; cap is the most speed that segment may pick up from it
  shove(i,jx,jy,jz,x,y,z,cap=7){const m=this.im[i];const l=Math.hypot(jx,jy,jz)*m,k=l>cap?cap/l:1;jx*=k;jy*=k;jz*=k;const V=this.V,W=this.W,n=i*3;V[n]+=jx*m;V[n+1]+=jy*m;V[n+2]+=jz*m;if(x!==undefined){let rx=x-this.P[n],ry=y-this.P[n+1],rz=z-this.P[n+2];const r=Math.hypot(rx,ry,rz);if(r>.25){rx*=.25/r;ry*=.25/r;rz*=.25/r}const q=this.ii[i]*.85;W[n]+=(ry*jz-rz*jy)*q;W[n+1]+=(rz*jx-rx*jz)*q;W[n+2]+=(rx*jy-ry*jx)*q}}
  // an impulse at a bone; v is what a fifteen-kilo part of the body would pick up from it
  hit(bone,vx,vy,vz,x,y,z){let i=SEGOF[bone]??2;if(!this.on[i])i=this.main();this.shove(i,vx*15*this.mk**.5,vy*15*this.mk**.5,vz*15*this.mk**.5,x,y,z);this.wake()}
  // a blow travels inward: what the struck part cannot take goes on through its joint into the next one. J in newton seconds
  blow(bone,dx,dy,dz,J,x,y,z){let i=SEGOF[bone]??2;if(!this.on[i])i=this.main();let M=0,A=0;for(let j=0;j<NS;j++){const m=1/this.im[j];A+=m;if(this.on[j])M+=m}J*=M/A;for(let n=0;n<5&&J>.5;n++){const t=Math.min(J*(i<3?.8:.6),(i>3?5.5:8)/this.im[i]);this.shove(i,dx*t,dy*t,dz*t,n?undefined:x,y,z,99);J-=t;const p=i===0?1:SEG[i].par;if(!this.on[p])break;i=p}this.wake()}
  blast(x,y,z,f,R){for(let i=0;i<NS;i++){if(!this.on[i])continue;const n=i*3,dx=this.P[n]-x,dy=this.P[n+1]-y+.55,dz=this.P[n+2]-z,d=Math.hypot(dx,dy,dz)||.1,q=Math.max(0,1-d/R);if(!q)continue;const k=f*q*(.75+Math.random()*.5)*(i>3?1.12:.9)/d/Math.sqrt(this.mk);this.V[n]+=dx*k;this.V[n+1]=Math.min(this.V[n+1]+(dy*.8+.25*d)*k,4.6);this.V[n+2]+=dz*k;for(let a=0;a<3;a++)this.W[n+a]+=(Math.random()-.5)*f*q*.9}if(this.nv)this.nv.stun(.5);this.wake();this.fly=this.t+.6}
  // a body does not lose all its tension at once: k is the share of strength still in the joints, holding the pose they are in, gone after T seconds
  tone(k,T,hold=0){this.tn={k,T,hold,t:0};for(const j of this.jt){j.k0=k*(j.b===3?.7:1);j.tq=this.rel(j)}}
  rel(j){return conj(qmul(conj(this.q(j.a)),this.q(j.b)))}
  // nerves firing after the end: n short jerks, somewhere between now and T seconds
  twitch(n,T=2.6,k=1){this.tw={n,k,T:T/n,t:.25+Math.random()*.5,on:0,j:null}}
  // heat shortens muscle: elbows, knees and fists draw up and stay that way, like a boxer who will not go down
  curl(T){const q=(x,y,z,a)=>ax(x,y,z,a),L=[],set=(b,t,k)=>{const j=this.jb[b];if(j)L.push([j,conj(t),k])};for(const[u,l,n]of[[4,5,1],[6,7,-1]]){const e=this.jb[l]?.B?.[0];set(u,qmul(q(0,1,0,-n*(.85+.5*Math.random())),q(0,0,1,-n*(.25+.4*Math.random()))),.30);if(e)set(l,q(...e,1.55+.55*Math.random()),.36)}for(const[t,s]of[[8,9],[11,12]]){const e=this.jb[s]?.B?.[0];set(t,q(1,0,0,-.35-.6*Math.random()),.17);if(e)set(s,q(...e,.7+.8*Math.random()),.17)}set(1,q(1,0,0,.12),.10);set(2,q(1,0,0,.16),.10);set(3,q(1,0,0,-.25),.2);this.cu={t:0,T,L};if(this.done||this.cap)this.wake()}
  // a blow to the brain can draw the forearms up and lock them there for a second or two, before they sink
  fence(T){const L=[];for(const[u,l,n]of[[4,5,1],[6,7,-1]]){if(Math.random()<.3)continue;const a=this.jb[u],b=this.jb[l],e=b?.B?.[0];if(!a||!e)continue;L.push([a,conj(qmul(ax(0,1,0,-n*(.5+.5*Math.random())),ax(0,0,1,-n*(.6+.4*Math.random())))),.16],[b,conj(ax(...e,1.1+.7*Math.random())),.22])}if(L.length)this.cu={t:0,T:.25,end:T,L}}
  relax(dt){const a=this.tn;if(a){a.t+=dt;const u=a.t<=a.hold?1:Math.max(0,1-(a.t-a.hold)/a.T),f=u*u;for(const j of this.jt){j.k=j.KP*j.k0*f;j.m=j.MT*j.k0*f*1.1;j.d=9*f*j.k0}if(u<=0){this.tn=null;for(const j of this.jt)j.k=j.m=j.d=0}}
    const w=this.tw;if(w&&!a){w.t-=dt;if(w.on>0){w.on-=dt;if(w.on<=0){for(const j of w.j)j.k=j.m=j.d=0;w.j=null;if(--w.n<=0)this.tw=null}}else if(w.t<=0){w.t=w.T*(.25+Math.random()*1.3);w.on=.05+Math.random()*.10;const L=this.jt.filter(j=>j.b>3),c=L[Math.random()*L.length|0];w.j=c?L.filter(j=>j===c||SEG[j.b].par===c.b||SEG[c.b].par===j.b):[];if(Math.random()<.25){const n=this.jb[3];if(n)w.j.push(n)}for(const j of w.j){const g=.35*w.k*(.5+Math.random());j.tq=qmul(ax((Math.random()-.5)*1.5,(Math.random()-.5)*.8,(Math.random()-.5)*1.2,1),this.rel(j));j.k=j.KP*g;j.m=j.MT*g;j.d=5}this.still=0}}}
  buckle(k=1){const d=qrot(this.q(0),0,0,1),a=Math.random()<.5?0:1;for(let i=0;i<2;i++)for(const n of[THI[i],SHI[i]])if(this.on[n]){const g=k*(i===a?1.5:.8)*(n===SHI[i]?.55:1);this.V[n*3]+=d[0]*g;this.V[n*3+2]+=d[2]*g}}
  // a limb standing up in the air, a body balanced on its seat or on its knees: that is not lying still
  poised(){const{P,on,ct,t}=this,g=this.gl||0;for(const i of[3,5,7,10,13])if(on[i]&&t-ct[i]>.25&&P[i*3+1]-g>.34*this.s)return true;return on[0]&&on[2]&&!(this.wc&&t-this.wc.t<.3)&&(P[7]-P[1]>.24||P[1]-P[7]>.2||Math.min(P[1],P[7])-g>.25*this.s&&t-ct[0]>.2&&t-ct[2]>.2)}
  // motion plus height, in joules
  energy(){const{P,V,W,im,ii,on}=this;let k=0,p=0;for(let i=0;i<NS;i++){if(!on[i])continue;const n=i*3;k+=(V[n]*V[n]+V[n+1]*V[n+1]+V[n+2]*V[n+2])/im[i]+(W[n]*W[n]+W[n+1]*W[n+1]+W[n+2]*W[n+2])/ii[i];p+=P[n+1]/im[i]}this.ke=k*.5;return this.ke+p*9.81}
  // nothing dead keeps its balance: whichever way it leans, it goes
  topple(h){const{P,V,Q}=this;if(this.wc&&this.t-this.wc.t<.2)return;const g=this.gl,p=P[1]-g,c=P[7]-g;let i,dx,dz,f=3.4;if(c-p>.2&&p<.48*this.s){i=6;dx=P[6]-P[0];dz=P[8]-P[2]}else if(p>.24*this.s&&p<.66*this.s&&c<.62*this.s){i=0;const x=Q[0],y=Q[1],z=Q[2],w=Q[3];dx=1-2*(y*y+z*z);dz=2*(x*z-y*w);const s=this.tip||(this.tip=Math.random()<.5?-1:1);dx*=s;dz*=s;f=c<.34*this.s?7.5:5.6}else return;const l=Math.hypot(dx,dz)||1e-3,a=f*h/l;V[i]+=dx*a;V[i+2]+=dz*a;if(i===6){V[9]+=dx*a;V[11]+=dz*a}else{V[3]+=dx*a;V[5]+=dz*a;V[6]+=dx*a*1.5;V[8]+=dz*a*1.5;V[9]+=dx*a*1.5;V[11]+=dz*a*1.5}}
  // arms hooked over a window head or caught in the wall with the whole body hanging from them: nothing is holding on, so they slip out (a body on its feet gets the time to fall first). 2: legs too, when nothing stands on them. 3: wedged in a wall for good, so it lets the whole body go
  hung(dt){const{P,ct,t,on,nv,s}=this,m=nv&&nv.awake?nv.mode:0;let h=on[0]&&on[2]&&t>.2&&m!=='stand'&&m!=='kneel'&&Math.min(P[1],P[7])-this.gl>.5*s&&this.V[1]>-1.2;if(h)for(let i=0;i<3;i++)if(t-ct[i]<.2)h=false
    let l=false;for(const i of[8,9,10,11,12,13])if(t-ct[i]<.2)l=true;if(h){const r=l?dt*.2:dt;this.hg=Math.min(.5,(this.hg||0)+r);if((this.hl=(this.hl||0)+r)>1.3)return 3}else if(this.hg>0)this.hg=this.hg>.16?Math.max(0,this.hg-dt):0;if(!(this.hg>.16)){this.hl=0;return 0}return l?1:2}
  wake(){this.done=false;this.still=0;this.calm=0;this.env.pile.wake(this);this.t=Math.min(this.t,1)}
  // lose segments mid-fall
  cut(gone){this.gone=gone;this.on=SEG.map(s=>!(gone>>>s.b&1));this.jt=this.jt.filter(j=>this.on[j.a]&&this.on[j.b]);this.jb=[];for(const j of this.jt)this.jb[j.b]=j;const keep=this.pts.map((p,i)=>[p,this.gy[i],this.wx[i],this.wz[i]]).filter(([p])=>this.on[p[0]]);this.pts=keep.map(a=>a[0]);keep.forEach((a,i)=>{this.gy[i]=a[1];this.wx[i]=a[2];this.wz[i]=a[3]});this.done=false;this.still=0;if(this.nv)this.nv.lost()}
  // hand velocities to the half that came away
  copy(r){this.P.set(r.P);this.Q.set(r.Q);this.V.set(r.V);this.W.set(r.W);this.t=r.t}
  capsules(){const o=[],P=this.P,Q=this.Q,k=this.k,s=this.s,add=(i,a,b,r)=>{if(!this.on[i])return;const q=[Q[i*4],Q[i*4+1],Q[i*4+2],Q[i*4+3]],u=qrot(q,...a),v=qrot(q,...b),n=i*3;o.push([P[n]+u[0],P[n+1]+u[1],P[n+2]+u[2],P[n]+v[0],P[n+1]+v[1],P[n+2]+v[2],r*k*s,this.id])};add(0,[.06,-.02,0],[-.06,-.02,0],.105);add(1,[0,-.03,.01],[0,.05,.01],.11);add(2,[0,-.08,0],[0,.12,0],.125);add(3,[0,0,0],[0,.03,0],.105);for(const i of THI){const c=this.C[i];add(i,[0,0,0],[c[0],c[1],c[2]],.07)}for(const i of SHI){const c=this.C[i];add(i,[-c[0]*.6,-c[1]*.6,0],[c[0],c[1],0],.05)}return o}
  step(dt){const env=this.env,{P,Q,V,W,pP,pQ,im,ii,on,jt,pts,gy,wx:WX,wz:WZ}=this;this.t+=dt;const mi=this.main()*3,cx=P[mi],cy=P[mi+1],cz=P[mi+2],vx=V[mi],vz=V[mi+2],hv=Math.hypot(vx,vz)
    // what is near this frame
    BOX.length=0;env.phys.near(cx+vx*dt,cz+vz*dt,1.25+hv*dt,b=>{if(b.solid&&b.y1>.12&&b.mat!=='water'){const q=b.ref;if(q&&q.type==='car'&&q.parts){for(const p of q.parts){const u=p.x-cx-vx*dt,v=p.z-cz-vz*dt,r=1.3+hv*dt+Math.hypot(p.hx,p.hz)+(p.mv?Math.abs(p.x-p.px)+Math.abs(p.z-p.pz):0);if(u*u+v*v<r*r)BOX.push(p)}}else BOX.push(b)}});CAP.length=0;if(cy<1.9+env.ground(cx,cz))env.pile.near(cx,cz,1.1,this.id,CAP,env.many>24?8:16);const np=pts.length;for(let i=0;i<np;i++){const n=pts[i][0]*3;gy[i]=env.ground(P[n]+V[n]*dt+WX[i],P[n+2]+V[n+2]*dt+WZ[i])}
    const nv=this.nv;if(nv)nv.plan(dt);if((this.tn||this.tw)&&!(nv&&nv.awake))this.relax(dt);const cu=this.cu;if(cu&&!(nv&&nv.awake)){cu.t+=dt;const u=Math.min(1,cu.t/cu.T*1.25),f=u*u*(3-2*u)*(cu.end&&cu.t>cu.end?Math.max(0,1-(cu.t-cu.end)/.6):1);if(cu.end&&f<=0&&cu.t>cu.end)this.cu=null;for(const[j,q,k]of cu.L){j.tq=q;j.k=j.KP*k*f;j.m=j.MT*k*f;j.d=5*f}}
    for(const j of jt)if(!(j.k>j.pk)&&j.pq){if(j.k<=0)j.d=0;j.k=j.pk;j.m=j.pm;j.tq=j.pq}
    const sub=Math.max(3,Math.min(8,Math.round(dt*(env.many>24&&!(nv&&nv.awake)?200:300)))),h=dt/sub,ih=1/h;let smash=null,sv=0
    let mvb=false;for(const o of BOX)if(o.mv){mvb=true;o.tx=o.x;o.tz=o.z;o.sx=(o.x-o.px)/sub;o.sz=(o.z-o.pz)/sub}
    this.gl=env.ground(P[0],P[2]);const slip=this.hung(dt),slack=!(nv&&nv.awake)||nv.die&&nv.sl<.15,fall=(!(nv&&nv.awake)||nv.die&&(nv.mode==='fall'&&nv.mt>.12||nv.mode==='down'))&&on[0]&&on[2]&&this.t>.25;
    // whatever a heap of joints and contacts does among itself, it cannot add energy to a body: only a muscle can, and a dying one very little
    const gov=!mvb&&!(nv&&nv.awake&&!nv.die),pw=(nv&&nv.awake?(nv.mode==='stand'?170:nv.mode==='kneel'?55:nv.gs>0?70:35):this.tw?26:cu?45:4)*this.mk;let E0=gov?this.energy():0;
    for(let s=0;s<sub;s++){if(fall)this.topple(h);if(mvb)for(const o of BOX)if(o.mv){o.x=o.px+o.sx*(s+1);o.z=o.pz+o.sz*(s+1);if(s===sub-1){o.x=o.tx;o.z=o.tz}}if(nv&&nv.push)nv.force(h);pP.set(P);pQ.set(Q);const ca=nv&&nv.awake?0:this.calm;for(let i=0;i<NS;i++){if(!on[i])continue;const n=i*3,q=i*4,cb=ca*(this.t-this.ct[i]<.12?1:.16),ld=1-(.05+22*cb)*h,wd=1-(.8+26*cb)*h;V[n]*=ld;V[n+1]=V[n+1]*ld-9.81*h;V[n+2]*=ld;P[n]+=V[n]*h;P[n+1]+=V[n+1]*h;P[n+2]+=V[n+2]*h;W[n]*=wd;W[n+1]*=wd;W[n+2]*=wd;rot(Q,q,W[n]*h,W[n+1]*h,W[n+2]*h)}
      // joints
      for(let j=0;j<jt.length;j++){const t=jt[j],a=t.a,b=t.b,A=a*3,B=b*3,qa=a*4,qb=b*4;let x=Q[qa],y=Q[qa+1],z=Q[qa+2],w=Q[qa+3];const ax_=x,ay=y,az=z,aw=w;let v=t.ra,tx=2*(y*v[2]-z*v[1]),ty=2*(z*v[0]-x*v[2]),tz=2*(x*v[1]-y*v[0]);const r1x=v[0]+w*tx+y*tz-z*ty,r1y=v[1]+w*ty+z*tx-x*tz,r1z=v[2]+w*tz+x*ty-y*tx;x=Q[qb];y=Q[qb+1];z=Q[qb+2];w=Q[qb+3];v=t.rb;tx=2*(y*v[2]-z*v[1]);ty=2*(z*v[0]-x*v[2]);tz=2*(x*v[1]-y*v[0]);const r2x=v[0]+w*tx+y*tz-z*ty,r2y=v[1]+w*ty+z*tx-x*tz,r2z=v[2]+w*tz+x*ty-y*tx
        // relative rotation, for limits and muscles
        let rx=aw*x-ax_*w-ay*z+az*y,ry=aw*y-ay*w-az*x+ax_*z,rz=aw*z-az*w-ax_*y+ay*x,rw=aw*w+ax_*x+ay*y+az*z;let c=t.c,ex=rw*c[0]+rx*c[3]+ry*c[2]-rz*c[1],ey=rw*c[1]-rx*c[2]+ry*c[3]+rz*c[0],ez=rw*c[2]+rx*c[1]-ry*c[0]+rz*c[3],ew=rw*c[3]-rx*c[0]-ry*c[1]-rz*c[2];if(ew<0){ex=-ex;ey=-ey;ez=-ez;ew=-ew}let sn=Math.sqrt(ex*ex+ey*ey+ez*ez),an=sn>1e-6?2*Math.atan2(sn,ew)/sn:2;ex*=an;ey*=an;ez*=an
        const lo=t.lo,hi=t.hi,sl=t.sl,sh=t.sh,hq=h*h*(ii[a]+ii[b]),sk=t.ps*hq,sf=sk/(1+sk);let fx=0,fy=0,fz=0,ox_=0,oy_=0,oz_=0;if(t.B){const[u,d,e]=t.B;if(ex*u[0]+ey*u[1]+ez*u[2]<-1.5){const f=1-6.28318/Math.sqrt(ex*ex+ey*ey+ez*ez);ex*=f;ey*=f;ez*=f}const p=ex*u[0]+ey*u[1]+ez*u[2],q=ex*d[0]+ey*d[1]+ez*d[2],o=ex*e[0]+ey*e[1]+ez*e[2],P1=p<lo[0]?p-lo[0]:p>hi[0]?p-hi[0]:0,Q1=q<lo[1]?q-lo[1]:q>hi[1]?q-hi[1]:0,O1=o<lo[2]?o-lo[2]:o>hi[2]?o-hi[2]:0;fx=u[0]*P1+d[0]*Q1+e[0]*O1;fy=u[1]*P1+d[1]*Q1+e[1]*O1;fz=u[2]*P1+d[2]*Q1+e[2]*O1;const p2=(p<sl[0]?p-sl[0]:p>sh[0]?p-sh[0]:0)*sf;ox_=u[0]*p2;oy_=u[1]*p2;oz_=u[2]*p2}else{ox_=(ex<sl[0]?ex-sl[0]:ex>sh[0]?ex-sh[0]:0)*sf;oy_=(ey<sl[1]?ey-sl[1]:ey>sh[1]?ey-sh[1]:0)*sf;oz_=(ez<sl[2]?ez-sl[2]:ez>sh[2]?ez-sh[2]:0)*sf;fx=ex<lo[0]?ex-lo[0]:ex>hi[0]?ex-hi[0]:0;fy=ey<lo[1]?ey-lo[1]:ey>hi[1]?ey-hi[1]:0;fz=ez<lo[2]?ez-lo[2]:ez>hi[2]?ez-hi[2]:0}
        const iA=ii[a],iB=ii[b];if(fx||fy||fz){const l=Math.sqrt(fx*fx+fy*fy+fz*fz),e=fx/l,f=fy/l,g=fz/l;x=ax_;y=ay;z=az;w=aw;tx=2*(y*g-z*f);ty=2*(z*e-x*g);tz=2*(x*f-y*e);t.lx=e+w*tx+y*tz-z*ty;t.ly=f+w*ty+z*tx-x*tz;t.lz=g+w*tz+x*ty-y*tx;t.lv=1
          // a joint driven into its stop takes the motion out there and then. Whatever it is already past the stop is eased back as a change of
          // place, not of speed: bodies that land folded stay folded instead of springing open
          const nw=Math.max(0,l-over(t,pQ)),out=Math.max(0,Math.min((l-nw-.015)*.3,.03));t.ov=l;const S=out/(iA+iB),qx=t.lx*S,qy=t.ly*S,qz=t.lz*S;ease(this,a,A,r1x,r1y,r1z,qx*iA,qy*iA,qz*iA);ease(this,b,B,r2x,r2y,r2z,-qx*iB,-qy*iB,-qz*iB);const u=nw/l;fx*=u;fy*=u;fz*=u}else{t.lv=0;t.ov=0}
        fx+=ox_;fy+=oy_;fz+=oz_
        // muscle: a spring toward the wanted angle that can never pull harder than t.m newton metres
        if(t.k>0){c=t.tq;ex=rw*c[0]+rx*c[3]+ry*c[2]-rz*c[1];ey=rw*c[1]-rx*c[2]+ry*c[3]+rz*c[0];ez=rw*c[2]+rx*c[1]-ry*c[0]+rz*c[3];ew=rw*c[3]-rx*c[0]-ry*c[1]-rz*c[2];const hh=h*h*(iA+iB),al=t.k*hh;let k=2*al/(1+al);const m=Math.sqrt(ex*ex+ey*ey+ez*ez)*k,mx=t.m*hh;if(m>mx)k*=mx/m;if(ew<0)k=-k;fx+=ex*k;fy+=ey*k;fz+=ez*k}
        if(fx||fy||fz){x=ax_;y=ay;z=az;w=aw;tx=2*(y*fz-z*fy);ty=2*(z*fx-x*fz);tz=2*(x*fy-y*fx);const gx=fx+w*tx+y*tz-z*ty,gy_=fy+w*ty+z*tx-x*tz,gz=fz+w*tz+x*ty-y*tx,k=1/(iA+iB),ka=iA*k,kb=-iB*k;rot(Q,qa,gx*ka,gy_*ka,gz*ka);rot(Q,qb,gx*kb,gy_*kb,gz*kb)}
        // keep the socket together
        let dx=P[B]+r2x-P[A]-r1x,dy=P[B+1]+r2y-P[A+1]-r1y,dz=P[B+2]+r2z-P[A+2]-r1z;const l=Math.sqrt(dx*dx+dy*dy+dz*dz);if(l>1e-7){dx/=l;dy/=l;dz/=l;const ux=r1y*dz-r1z*dy,uy=r1z*dx-r1x*dz,uz=r1x*dy-r1y*dx,sx=r2y*dz-r2z*dy,sy=r2z*dx-r2x*dz,sz=r2x*dy-r2y*dx,L=l/(im[a]+im[b]+iA*(ux*ux+uy*uy+uz*uz)+iB*(sx*sx+sy*sy+sz*sz)),ma=L*im[a],mb=L*im[b],na=L*iA,nb=-L*iB;P[A]+=dx*ma;P[A+1]+=dy*ma;P[A+2]+=dz*ma;P[B]-=dx*mb;P[B+1]-=dy*mb;P[B+2]-=dz*mb;rot(Q,qa,ux*na,uy*na,uz*na);rot(Q,qb,sx*nb,sy*nb,sz*nb)}}
      // contacts
      const t0=on[0]&&on[2];for(let i=0;i<np;i++){const p=pts[i],b=p[0],B=b*3,qb=b*4,rad=p[4];let x=Q[qb],y=Q[qb+1],z=Q[qb+2],w=Q[qb+3],tx=2*(y*p[3]-z*p[2]),ty=2*(z*p[1]-x*p[3]),tz=2*(x*p[2]-y*p[1]);const rx=p[1]+w*tx+y*tz-z*ty,ry=p[2]+w*ty+z*tx-x*tz,rz=p[3]+w*tz+x*ty-y*tx,wx=P[B]+rx,wy=P[B+1]+ry,wz=P[B+2]+rz;if(s===sub-1){WX[i]=rx;WZ[i]=rz}
        const g=gy[i]+rad,foot=b===10||b===13;if(wy<g){this.ct[b]=this.t;hitp(this,b,rx,ry,rz,0,1,0,g-wy,h,foot?(slack?.42:.95):slack&&(b===5||b===7)?.34:.74,b<4)}
        for(let n=slip&&(b>2&&(b<8||slip>1)||slip>2)?BOX.length:0;n<BOX.length;n++){const o=BOX[n];if(wy-rad>o.y1||wy+rad<o.y0)continue;const ddx=wx-o.x,ddz=wz-o.z,u=ddx*o.c-ddz*o.s,v=ddx*o.s+ddz*o.c;const cu=u<-o.hx?-o.hx:u>o.hx?o.hx:u,cv=v<-o.hz?-o.hz:v>o.hz?o.hz:v,ch=wy<o.y0?o.y0:wy>o.y1?o.y1:wy;let nu=u-cu,ny=wy-ch,nv=v-cv,d=nu*nu+ny*ny+nv*nv;if(d>=rad*rad)continue;let pen;if(d>1e-8){d=Math.sqrt(d);nu/=d;ny/=d;nv/=d;pen=rad-d}else{const a=o.hx-Math.abs(u),e=o.hz-Math.abs(v),t=o.y1-wy;nu=ny=nv=0;if(t<a&&t<e&&t<.3){ny=1;pen=t+rad}else if(a<e){nu=u<0?-1:1;pen=a+rad}else{nv=v<0?-1:1;pen=e+rad}}const nx=nu*o.c+nv*o.s,nz=-nu*o.s+nv*o.c;if(ny>.6)this.ct[b]=this.t;if(o.ref&&!smash){const q=-(V[B]*nx+V[B+2]*nz);if(q>2.6){smash=o.ref;sv=q}}if(b<4&&ny<.5&&ny>-.5){const q=-(V[B]*nx+V[B+2]*nz),w=this.wl||(this.wl={v:0});if(q>w.v&&q>.25||Math.abs(V[B+1])>.25&&w.v<=0){w.v=Math.max(q,.05);w.x=wx-nx*(rad-pen);w.y=wy;w.z=wz-nz*(rad-pen);w.nx=nx;w.nz=nz;w.b=o;w.s=b;w.vy=V[B+1]}const c=this.wc||(this.wc={});c.t=this.t;c.nx=nx;c.nz=nz}if(o.mv){MX=o.sx;MZ=o.sz;hitp(this,b,rx,ry,rz,nx,ny,nz,pen,h,.45,false);MX=MZ=0}else hitp(this,b,rx,ry,rz,nx,ny,nz,pen,h,slip?.06:.55,false)}
        for(let n=0;n<CAP.length;n++){const o=CAP[n],ux=o[3]-o[0],uy=o[4]-o[1],uz=o[5]-o[2],uu=ux*ux+uy*uy+uz*uz||1e-6;let t=((wx-o[0])*ux+(wy-o[1])*uy+(wz-o[2])*uz)/uu;t=t<0?0:t>1?1:t;let dx=wx-o[0]-ux*t,dy=wy-o[1]-uy*t,dz=wz-o[2]-uz*t,d=dx*dx+dy*dy+dz*dz;const R=rad+o[6]*.92;if(d>=R*R)continue;d=Math.sqrt(d)||1e-3;if(dy>.6*d)this.ct[b]=this.t;hitp(this,b,rx,ry,rz,dx/d,dy/d+.15,dz/d,(R-d)*(o.dyn?.5:1),h,.7,false)}
        // arms rest on the torso instead of passing through it
        if(t0&&b>3&&b<8){const ox=P[0],oy=P[1],oz=P[2],ux=P[6]-ox,uy=P[7]-oy,uz=P[8]-oz,uu=ux*ux+uy*uy+uz*uz||1e-6;let t=((wx-ox)*ux+(wy-oy)*uy+(wz-oz)*uz)/uu;t=t<-.3?-.3:t>1.25?1.25:t;let dx=wx-ox-ux*t,dy=wy-oy-uy*t,dz=wz-oz-uz*t,d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-3;const R=rad+.105*this.k*this.s;if(d<R)hitp(this,b,rx,ry,rz,dx/d,dy/d,dz/d,(R-d)*.5,h,.3,false)}}
      // legs push each other apart
      for(const[a,b,R0]of LEGS)if(on[a]&&on[b]){const A=a*3,B=b*3;let dx=P[B]-P[A],dy=P[B+1]-P[A+1],dz=P[B+2]-P[A+2],d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-3;const R=R0*this.k*this.s;if(d<R){const k=(R-d)/d*.25;P[A]-=dx*k;P[A+1]-=dy*k;P[A+2]-=dz*k;P[B]+=dx*k;P[B+1]+=dy*k;P[B+2]+=dz*k}}
      for(let i=0;i<NS;i++){if(!on[i])continue;const n=i*3,q=i*4;V[n]=(P[n]-pP[n])*ih;V[n+1]=(P[n+1]-pP[n+1])*ih;V[n+2]=(P[n+2]-pP[n+2])*ih;const x=Q[q],y=Q[q+1],z=Q[q+2],w=Q[q+3],a=-pQ[q],b=-pQ[q+1],c=-pQ[q+2],d=pQ[q+3];const dw=w*d-x*a-y*b-z*c,k=(dw<0?-2:2)*ih;W[n]=(w*a+x*d+y*c-z*b)*k;W[n+1]=(w*b-x*c+y*d+z*a)*k;W[n+2]=(w*c+x*b-y*a+z*d)*k;const wl=W[n]*W[n]+W[n+1]*W[n+1]+W[n+2]*W[n+2];if(wl>900){const f=30/Math.sqrt(wl);W[n]*=f;W[n+1]*=f;W[n+2]*=f}}
      // flesh and tendon drag in every joint, more when the muscle is working
      const live=nv&&nv.awake,pr=this.pr,wa=Math.exp(-(live?3:9)*h),va=Math.exp(-(live?.6:2.4)*h);
      // the energy of a landing goes into flesh and guts, all through the body, not back into speed: for a moment every joint is thick,
      // and nothing that has come down floats up again
      const lay=pr[0]||pr[1]||pr[2]||pr[3];if(this.im_>1.2)this.sq=Math.min(1,Math.max(this.sq,(this.im_-1)*.45));this.sq*=Math.exp(-9*h);if((lay||this.sq>.15)&&this.t>this.fly){const u=Math.exp(-(live?3:13)*h);for(let i=0;i<NS;i++)if(V[i*3+1]>0&&V[i*3+1]<2.6)V[i*3+1]*=u}
      for(let i=0;i<NS;i++)if(pr[i]){pr[i]=0;const n=i*3;W[n]*=wa;W[n+1]*=wa;W[n+2]*=wa;V[n]*=va;V[n+2]*=va;if(V[n+1]>0)V[n+1]*=va}
      const dg=(live?1:1.25)+this.sq*(live?2:7);for(let j=0;j<jt.length;j++){const t=jt[j],A=t.a*3,B=t.b*3,f=Math.min(.5,(t.drag*dg+(t.k>0?t.d:0))*h)/(ii[t.a]+ii[t.b]),fa=f*ii[t.a],fb=f*ii[t.b];for(let k=0;k<3;k++){const d=W[B+k]-W[A+k];W[A+k]+=d*fa;W[B+k]-=d*fb}
        // a joint at its stop does not spring back
        if(t.lv){const u=(W[A]-W[B])*t.lx+(W[A+1]-W[B+1])*t.ly+(W[A+2]-W[B+2])*t.lz-.6;if(u>0){const q=u/(ii[t.a]+ii[t.b]),qa=q*ii[t.a],qb=q*ii[t.b];W[A]-=t.lx*qa;W[A+1]-=t.ly*qa;W[A+2]-=t.lz*qa;W[B]+=t.lx*qb;W[B+1]+=t.ly*qb;W[B+2]+=t.lz*qb}}}
      if(this.bnc){for(let i=0;i<NS;i++){const v=this.bn[i];if(v>0){if(V[i*3+1]<v)V[i*3+1]=v;this.bn[i]=0}}this.bnc=false}
      if(gov){const E=this.energy(),x=E-E0-pw*h;E0=E;if(x>0&&this.ke>1e-4){const y=Math.min(x,this.ke),k=Math.sqrt((this.ke-y)/this.ke);E0-=y;for(let i=0;i<NS*3;i++){V[i]*=k;W[i]*=k}}}
      this.im_=0}
    // what came down, and how hard: trunk, head, knees, arms
    for(let g=0;g<4;g++){const v=this.gv[g];if(v>0){this.gv[g]=0;if(v>LAND[g]&&this.onLand&&(this.t>this.gt[g]||this.gt[g]>this.t+.3)){this.gt[g]=this.t+.22;this.onLand(g,this.gx[g],this.gz[g],v)}}}const wl=this.wl;if(wl&&wl.v>0){if(this.onWall)this.onWall(wl);wl.v=0}if(smash&&this.env.smash){this.env.smash(smash,sv);for(let i=0;i<NS*3;i++)V[i]*=.8}
    // a body somebody is still using does not go to sleep
    if(nv&&nv.awake){this.still=0;this.lt=0;this.calm=0;return false}if(cu&&cu.t<(cu.end?cu.end+.6:cu.T)){this.still=0;this.calm=0;return false}this.lt=(this.lt||0)+dt
    // at rest is where nothing has gone anywhere for a while; the last small tremor of a heap of limbs is then let run out
    if((this.snt+=dt)>.12){const sn=this.sn;let d=0;for(let i=0;i<NS;i++)if(on[i]){const n=i*3;d=Math.max(d,Math.abs(P[n]-sn[n])+Math.abs(P[n+1]-sn[n+1])+Math.abs(P[n+2]-sn[n+2]))}sn.set(P);this.snt=0;if(d<.022&&!(this.tw&&this.tw.on>0)&&(this.lt>4.5||!this.poised()))this.still+=.12;else if(d>.05)this.still=0}this.calm+=((this.still>.1?Math.min(1,this.still*1.6):0)-this.calm)*Math.min(1,dt*(this.still>.1?6:14))
    if((this.still>.7&&this.t>.9&&!this.tw)||this.lt>7){this.done=true;this.lt=0;V.fill(0);W.fill(0);return true}return false}
  // segments -> bones -> skin matrices
  pose(){const{sk,on,sec,gone,C,P}=this,J=sk.J,k=Math.min(1,this.t/.45),q=i=>this.q(i),at=(b,i,v)=>{const w=qrot(q(i),v[0],v[1],v[2]);J[b*3]=P[i*3]+w[0];J[b*3+1]=P[i*3+1]+w[1];J[b*3+2]=P[i*3+2]+w[2]},neg=v=>[-v[0],-v[1],-v[2]];const mix=(b,i,to)=>sk.setR(b,nl(qmul(q(i),sec[b]),to,k))
    const q0=on[0]?q(0):on[1]?q(1):on[2]?q(2):[0,0,0,1],q1=on[1]?q(1):q0,q3=on[2]?q(2):q1;if(on[0]){at(0,0,neg(C[0]));sk.setR(0,q0);if(!on[1])sk.child(1)}if(on[1]){at(1,1,neg(C[1]));sk.setR(1,q1);sk.child(2);mix(2,1,nl(q1,q3,.5))}else sk.setR(1,q0)
    if(on[2]){at(3,2,neg(C[2]));sk.setR(3,q3);if(!on[1]){const O=sk.ch.off,w=qrot(q3,O[9],O[10],O[11]);for(let n=0;n<3;n++)J[3+n]=J[6+n]=J[9+n]-w[n];sk.setR(1,q3);sk.setR(2,q3)}sk.child(4);sk.child(6);sk.child(10);const cl=(b,u,n)=>{const a=on[u]?qrot(conj(q3),...qrot(q(u),n,0,0)):[n,0,0],el=Math.max(-.12,Math.min(.4,a[1]*.4)),fw=Math.max(-.2,Math.min(.35,a[2]*.35));mix(b,2,qmul(q3,qmul(ax(0,1,0,-fw*n),ax(0,0,1,el*n))))};cl(6,4,1);cl(10,6,-1)}
    if(on[3]){const h=q(3);if(!on[2]){const w=qrot(h,...neg(C[3]));for(let n=0;n<3;n++)J[15+n]=P[9+n]+w[n];J[12]=J[15];J[13]=J[16]-.08;J[14]=J[17]}mix(4,3,nl(q3,h,.5));if(on[2])sk.child(5);sk.setR(5,h)}
    for(const[u,l,a,b,c]of ARMS){if(on[u]){at(a,u,neg(C[u]));sk.setR(a,q(u))}else if(on[2])sk.child(a);if(!on[l]&&on[u])sk.child(b);if(on[l]){const w=q(l);at(b,l,neg(C[l]));sk.setR(b,w);sk.child(c);mix(c,l,qmul(w,ax(0,0,1,c===9?-.35:.35)))}}
    for(const L of LIMBS)for(let i=0;i<3;i++){const s=L[i],b=SEG[s].b;if(on[s]){at(b,s,neg(C[s]));sk.setR(b,q(s))}else if(i?on[L[i-1]]:on[0])sk.child(b)}
    return sk.skin(gone)}
}
// segments by how they land
const PART=[0,0,0,1,3,3,3,3,2,2,4,2,2,4],LAND=[.9,.9,.9,1.3]
const LEGS=[[8,11,.135],[9,12,.1],[10,13,.085]],ARMS=[[4,5,7,8,9],[6,7,11,12,13]],LIMBS=[[8,9,10],[11,12,13]]
// how far a joint is past its stop, radians
function over(t,Q){const a=t.a*4,b=t.b*4,X=-Q[a],Y=-Q[a+1],Z=-Q[a+2],w0=Q[a+3],x=Q[b],y=Q[b+1],z=Q[b+2],w=Q[b+3],rx=w0*x+X*w+Y*z-Z*y,ry=w0*y+Y*w+Z*x-X*z,rz=w0*z+Z*w+X*y-Y*x,rw=w0*w-X*x-Y*y-Z*z,c=t.c;let ex=rw*c[0]+rx*c[3]+ry*c[2]-rz*c[1],ey=rw*c[1]-rx*c[2]+ry*c[3]+rz*c[0],ez=rw*c[2]+rx*c[1]-ry*c[0]+rz*c[3],ew=rw*c[3]-rx*c[0]-ry*c[1]-rz*c[2];const s=Math.sqrt(ex*ex+ey*ey+ez*ez),k=s>1e-6?2*Math.atan2(s,ew<0?-ew:ew)/s*(ew<0?-1:1):2;ex*=k;ey*=k;ez*=k;const lo=t.lo,hi=t.hi;let p=ex,q=ey,o=ez;if(t.B){const[u,d,e]=t.B;if(ex*u[0]+ey*u[1]+ez*u[2]<-1.5){const f=1-6.28318/Math.hypot(ex,ey,ez);ex*=f;ey*=f;ez*=f}p=ex*u[0]+ey*u[1]+ez*u[2];q=ex*d[0]+ey*d[1]+ez*d[2];o=ex*e[0]+ey*e[1]+ez*e[2]}p=p<lo[0]?p-lo[0]:p>hi[0]?p-hi[0]:0;q=q<lo[1]?q-lo[1]:q>hi[1]?q-hi[1]:0;o=o<lo[2]?o-lo[2]:o>hi[2]?o-hi[2]:0;return Math.sqrt(p*p+q*q+o*o)}
// turn a segment about one of its joints without giving it any speed
function ease(R,i,n,rx,ry,rz,x,y,z){const{P,pP,Q,pQ}=R,a=-(y*rz-z*ry),b=-(z*rx-x*rz),c=-(x*ry-y*rx);P[n]+=a;P[n+1]+=b;P[n+2]+=c;pP[n]+=a;pP[n+1]+=b;pP[n+2]+=c;rot(Q,i*4,x,y,z);rot(pQ,i*4,x,y,z)}
export function rot(Q,i,x,y,z){const a=Q[i],b=Q[i+1],c=Q[i+2],d=Q[i+3];x*=.5;y*=.5;z*=.5;const e=a+x*d+y*c-z*b,f=b-x*c+y*d+z*a,g=c+x*b-y*a+z*d,w=d-x*a-y*b-z*c,l=1/Math.sqrt(e*e+f*f+g*g+w*w);Q[i]=e*l;Q[i+1]=f*l;Q[i+2]=g*l;Q[i+3]=w*l}
// push one contact point out along n with Coulomb friction against what it touched
// what is touched may be moving itself (a car): this far in one sub-step
let MX=0,MZ=0
function hitp(R,b,rx,ry,rz,nx,ny,nz,pen,h,mu,big){const{P,Q,pP,pQ,im,ii}=R,B=b*3,q=b*4,ux=ry*nz-rz*ny,uy=rz*nx-rx*nz,uz=rx*ny-ry*nx,mb=im[b],ib=ii[b];
  // how far this point travelled during the sub-step
  let x=-Q[q],y=-Q[q+1],z=-Q[q+2],w=Q[q+3];let tx=2*(y*rz-z*ry),ty=2*(z*rx-x*rz),tz=2*(x*ry-y*rx);const lx=rx+w*tx+y*tz-z*ty,ly=ry+w*ty+z*tx-x*tz,lz=rz+w*tz+x*ty-y*tx;x=pQ[q];y=pQ[q+1];z=pQ[q+2];w=pQ[q+3];tx=2*(y*lz-z*ly);ty=2*(z*lx-x*lz);tz=2*(x*ly-y*lx);let dx=P[B]+rx-pP[B]-(lx+w*tx+y*tz-z*ty),dy=P[B+1]+ry-pP[B+1]-(ly+w*ty+z*tx-x*tz),dz=P[B+2]+rz-pP[B+2]-(lz+w*tz+x*ty-y*tx);dx-=MX;dz-=MZ;const dn=dx*nx+dy*ny+dz*nz;if(dn<0&&ny>.7){const v=-dn/h;if(big&&v>R.im_){R.im_=v}const g=PART[b];if(g<4&&v>R.gv[g]){R.gv[g]=v;R.gx[g]=P[B]+rx;R.gz[g]=P[B+2]+rz}if(v>2.6&&b===3){const e=.14*(v-1.6);if(e>R.bn[b]){R.bn[b]=Math.min(.45,e);R.bnc=true}}}
  // stop what was moving in; whatever is still inside after that is eased out without gaining any speed
  if(ny>.5&&(b!==10&&b!==13||!R.nv||!R.nv.awake))R.pr[b]=1;
  const lim=(dn<0?-dn:0)+.0004;let left=0;if(pen>lim){left=Math.min(pen-lim,.004);pen=lim}const L=pen/(mb+ib*(ux*ux+uy*uy+uz*uz)),m=L*mb,i=L*ib;P[B]+=nx*(m+left);P[B+1]+=ny*(m+left);P[B+2]+=nz*(m+left);if(left){pP[B]+=nx*left;pP[B+1]+=ny*left;pP[B+2]+=nz*left}rot(Q,q,ux*i,uy*i,uz*i)
  dx-=nx*dn;dy-=ny*dn;dz-=nz*dn;const t=Math.sqrt(dx*dx+dy*dy+dz*dz);if(t>1e-7){dx/=t;dy/=t;dz/=t;const vx=ry*dz-rz*dy,vy=rz*dx-rx*dz,vz=rx*dy-ry*dx,wt=mb+ib*(vx*vx+vy*vy+vz*vz);let l=t/wt;const mx=mu*L;if(l>mx)l=mx;const k=l*mb,j=-l*ib;P[B]-=dx*k;P[B+1]-=dy*k;P[B+2]-=dz*k;rot(Q,q,vx*j,vy*j,vz*j)}}
export {subtree}
