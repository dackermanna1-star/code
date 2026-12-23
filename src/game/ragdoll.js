// 16-point Verlet ragdoll. Freezes when it settles; corpses pile up through a coarse height grid.
import {Skel,B,qrot,mat2q,swing,subtree,PARENT} from '../engine/anim.js'
import {WORLD} from '../engine/shared.js'
const J=[B.pelvis,B.spine_03,B.neck_01,-1,B.upperarm_l,B.lowerarm_l,B.hand_l,B.upperarm_r,B.lowerarm_r,B.hand_r,B.thigh_l,B.calf_l,B.foot_l,B.thigh_r,B.calf_r,B.foot_r]
const RAD=[.13,.15,.1,.11,.08,.06,.05,.08,.06,.05,.11,.08,.07,.11,.08,.07]
const W=[.35,.35,.6,.7,.8,1,1.3,.8,1,1.3,.6,.9,1.1,.6,.9,1.1]
const ST=[[0,1],[0,10],[0,13],[10,13],[1,2],[1,4],[1,7],[4,7],[2,4],[2,7],[4,10],[7,13],[4,13],[7,10],[1,10],[1,13],[2,3],[4,5],[5,6],[7,8],[8,9],[10,11],[11,12],[13,14],[14,15]]
const MIN=[[3,1,1],[3,4,.75],[3,7,.75],[5,10,.35],[8,13,.35],[6,4,.35],[9,7,.35],[12,10,.42],[15,13,.42],[11,14,.18],[12,15,.16],[11,1,.55],[14,1,.55],[6,0,.18],[9,0,.18],[5,1,.24],[8,1,.24]]
const BONE_OF=[0,3,4,5,7,8,9,11,12,13,14,15,16,17,18,19]
export class Pile{constructor(){this.w=WORLD.w*2;this.h=WORLD.d*2;this.a=new Float32Array(this.w*this.h)}
  at(x,z){const i=((x-WORLD.x0)*2)|0,j=((z-WORLD.z0)*2)|0;return i<0||j<0||i>=this.w||j>=this.h?0:this.a[j*this.w+i]}
  bump(x,z,v){const i=((x-WORLD.x0)*2)|0,j=((z-WORLD.z0)*2)|0;if(i<0||j<0||i>=this.w||j>=this.h)return;const k=j*this.w+i;this.a[k]=Math.min(.85,this.a[k]+v)}}
export class Ragdoll{
  constructor(sk,gone,env,scale=1){this.sk=sk;this.gone=gone;this.env=env;this.p=new Float32Array(48);this.o=new Float32Array(48);this.t=0;this.still=0;this.done=false;this.s=scale;const j=sk.J,p=this.p;for(let i=0;i<16;i++){if(i===3){const v=qrot([sk.R[20],sk.R[21],sk.R[22],sk.R[23]],0,.17*scale,.02);p[9]=j[15]+v[0];p[10]=j[16]+v[1];p[11]=j[17]+v[2]}else for(let k=0;k<3;k++)p[i*3+k]=j[J[i]*3+k]}
    this.o.set(p);this.on=BONE_OF.map(b=>!(gone>>>b&1));this.head=[...this.localHead()];this.st=ST.filter(([a,b])=>this.on[a]&&this.on[b]).map(([a,b])=>[a,b,this.d(a,b)]);const ref=(a,b)=>{let m=0;for(const[x,y]of[[a,b]])m=this.d(x,y);return m};const H=sk.ch.height*.55;this.mn=MIN.filter(([a,b])=>this.on[a]&&this.on[b]).map(([a,b,k])=>[a,b,a===3&&b===1?this.d(3,1)*.86:k*(a===3?.36*scale:H*.62)])
    // slack limits: once the fall is over, limbs open out to a randomly chosen reach so nobody freezes in a crouch
    const R=(a,b)=>a+Math.random()*(b-a);this.rx=[[10,11,12,.7,.98],[13,14,15,.7,.98],[4,5,6,.55,.96],[7,8,9,.55,.96],[1,0,11,.78,.99],[1,0,14,.78,.99],[0,1,3,.94,.99]].filter(([a,b,c])=>this.on[a]&&this.on[b]&&this.on[c]).map(([a,b,c,u,v])=>[a,c,(this.d(a,b)+this.d(b,c))*R(u,v)])
    // canonical directions of each limb bone, from the character's own proportions
    const O=sk.ch.off,n=(c)=>{const l=Math.hypot(O[c*3],O[c*3+1],O[c*3+2])||1;return[O[c*3]/l,O[c*3+1]/l,O[c*3+2]/l]};this.dir={7:n(8),8:n(9),11:n(12),12:n(13),14:n(15),15:n(16),17:n(18),18:n(19)}}
  localHead(){return[0,.17,.02]}
  d(a,b){const p=this.p;return Math.hypot(p[a*3]-p[b*3],p[a*3+1]-p[b*3+1],p[a*3+2]-p[b*3+2])}
  vel(vx,vy,vz,dt=1/60){for(let i=0;i<16;i++){this.o[i*3]=this.p[i*3]-vx*dt;this.o[i*3+1]=this.p[i*3+1]-vy*dt;this.o[i*3+2]=this.p[i*3+2]-vz*dt}}
  // per-point velocity from the previous animation frame keeps momentum when a body goes limp
  hit(bone,vx,vy,vz,dt=1/60){let i=BONE_OF.indexOf(bone);if(i<0)i=bone<=2?1:bone===6?4:bone===10?7:0;const add=(q,k)=>{if(!this.on[q])return;this.o[q*3]-=vx*dt*k;this.o[q*3+1]-=vy*dt*k;this.o[q*3+2]-=vz*dt*k};add(i,1);for(const[a,b]of ST)if(a===i)add(b,.45);else if(b===i)add(a,.45);this.wake()}
  blast(x,y,z,f,R,dt=1/60){const p=this.p;for(let i=0;i<16;i++){const dx=p[i*3]-x,dy=p[i*3+1]-y+.5,dz=p[i*3+2]-z,d=Math.hypot(dx,dy,dz)||.1,k=f*Math.max(0,1-d/R)/d*(.7+Math.random()*.6);this.o[i*3]-=dx*k*dt;this.o[i*3+1]-=(dy+.45*d)*k*dt;this.o[i*3+2]-=dz*k*dt}this.wake()}
  wake(){this.done=false;this.still=0;this.t=Math.min(this.t,1)}
  step(dt){const{p,o,env,st,mn,on}=this;this.t+=dt;const sub=2,h=dt/sub;let mv=0;for(let s=0;s<sub;s++){for(let i=0;i<48;i+=3){if(!on[i/3])continue;const vx=(p[i]-o[i])*.994,vy=(p[i+1]-o[i+1])*.994,vz=(p[i+2]-o[i+2])*.994;o[i]=p[i];o[i+1]=p[i+1];o[i+2]=p[i+2];const mx=.3;p[i]+=Math.max(-mx,Math.min(mx,vx));p[i+1]+=Math.max(-mx,Math.min(mx,vy))-9.8*h*h;p[i+2]+=Math.max(-mx,Math.min(mx,vz))}
      for(let it=0;it<5;it++){for(const[a,b,L]of st){const A=a*3,C=b*3,dx=p[C]-p[A],dy=p[C+1]-p[A+1],dz=p[C+2]-p[A+2],d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-4,w=W[a]+W[b],k=(d-L)/d/w,ka=k*W[a],kb=k*W[b];p[A]+=dx*ka;p[A+1]+=dy*ka;p[A+2]+=dz*ka;p[C]-=dx*kb;p[C+1]-=dy*kb;p[C+2]-=dz*kb}
        for(const[a,b,L]of mn){const A=a*3,C=b*3,dx=p[C]-p[A],dy=p[C+1]-p[A+1],dz=p[C+2]-p[A+2],d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-4;if(d<L){const k=(d-L)/d*.4;p[A]+=dx*k;p[A+1]+=dy*k;p[A+2]+=dz*k;p[C]-=dx*k;p[C+1]-=dy*k;p[C+2]-=dz*k}}
        if(this.t>.25){const kk=Math.min(.09,(this.t-.25)*.12);for(const[a,b,L]of this.rx){const A=a*3,C=b*3,dx=p[C]-p[A],dy=(p[C+1]-p[A+1]),dz=p[C+2]-p[A+2],d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-4;if(d<L){const k=(d-L)/d*kk;p[A]+=dx*k;p[A+1]+=dy*k*.3;p[A+2]+=dz*k;p[C]-=dx*k;p[C+1]-=dy*k*.3;p[C+2]-=dz*k}}}
        for(let i=0;i<16;i++){if(!on[i])continue;const k=i*3,g=env.ground(p[k],p[k+2])+env.pile.at(p[k],p[k+2])*.8+RAD[i]*this.s;if(p[k+1]<g){const imp=o[k+1]-p[k+1];p[k+1]=g;const f=.42;p[k]+=(o[k]-p[k])*f;p[k+2]+=(o[k+2]-p[k+2])*f;if(it===0&&s===0&&imp>.05&&this.onHit&&(i<2||i===3))this.onHit(p[k],p[k+2],imp/h)}}}
      if((env.tick+this.id)%2===0||s===0)for(let i=0;i<16;i++){if(!on[i])continue;const k=i*3;if(p[k+1]>2.4+g0(env,p,k))continue;const q={x:p[k],z:p[k+2]};if(env.phys.circle(q,RAD[i]*.8*this.s,{y:p[k+1]-.05,climb:.05})){p[k]=q.x;p[k+2]=q.z}}}
    for(let i=0;i<48;i++)mv=Math.max(mv,Math.abs(p[i]-o[i]));if(mv/h<.22)this.still+=dt;else this.still=0;if((this.still>.4&&this.t>1.4)||this.t>7){this.done=true;return true}return false}
  // points -> joint rotations -> skin matrices
  pose(){const{p,sk,dir,gone}=this,R=sk.R,Jt=sk.J,v=(a,b)=>[p[b*3]-p[a*3],p[b*3+1]-p[a*3+1],p[b*3+2]-p[a*3+2]],n=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];const basis=(y,x)=>{y=n(y);const z=n(cr(x,y));x=cr(y,z);return mat2q(...x,...y,...z)};const G=(b)=>gone>>>b&1
    const hasLow=!G(0),hasUp=!G(3);const lowX=hasLow?v(13,10):v(7,4),upX=hasUp?v(7,4):v(13,10);let q0=hasLow?basis(this.on[1]?v(0,1):[0,1,0],lowX):null,q3=hasUp?basis(this.on[2]?v(1,2):v(0,1),upX):null;if(!q0)q0=q3;if(!q3)q3=q0;const nl=t=>{const s=q0[0]*q3[0]+q0[1]*q3[1]+q0[2]*q3[2]+q0[3]*q3[3]<0?-t:t,a=q0.map((x,i)=>x*(1-t)+q3[i]*s),l=Math.hypot(...a);return a.map(x=>x/l)}
    sk.setR(0,q0);sk.setR(1,nl(.33));sk.setR(2,nl(.66));sk.setR(3,q3);if(hasLow){Jt[0]=p[0];Jt[1]=p[1];Jt[2]=p[2];for(let i=1;i<=3;i++)sk.child(i)}else{Jt[9]=p[3];Jt[10]=p[4];Jt[11]=p[5];const bk=(c)=>{const o=sk.ch.off,P=PARENT[c],w=qrot([...R.subarray(P*4,P*4+4)],o[c*3],o[c*3+1],o[c*3+2]);for(let k=0;k<3;k++)Jt[P*3+k]=Jt[c*3+k]-w[k]};bk(3);bk(2);bk(1)}
    const Rq=i=>[R[i*4],R[i*4+1],R[i*4+2],R[i*4+3]];const lim=(b,base,a,c)=>{const d=n(v(a,c)),q=Rq(base),e=qrot(q,...dir[b]);sk.setR(b,swing(q,e[0],e[1],e[2],d[0],d[1],d[2]))}
    if(hasUp){sk.child(4);if(this.on[3]&&this.on[2]){const d=n(v(2,3)),q=q3,e=qrot(q,0,.99,.12);const h=swing(q,...n(e),...d);sk.setR(4,h);sk.setR(5,h)}else{sk.setR(4,q3);sk.setR(5,q3)}sk.child(5);for(const[c,u,l,h,a,b,d]of[[6,7,8,9,4,5,6],[10,11,12,13,7,8,9]]){sk.setR(c,q3);sk.child(c);sk.child(u);if(this.on[a]&&this.on[b])lim(u,3,a,b);else sk.setR(u,q3);sk.child(l);if(this.on[b]&&this.on[d])lim(l,u,b,d);else sk.setR(l,Rq(u));sk.child(h);sk.setR(h,Rq(l))}}
    if(hasLow)for(const[u,l,f,a,b,d]of[[14,15,16,10,11,12],[17,18,19,13,14,15]]){sk.child(u);if(this.on[b])lim(u,0,a,b);else sk.setR(u,q0);sk.child(l);if(this.on[b]&&this.on[d])lim(l,u,b,d);else sk.setR(l,Rq(u));sk.child(f);sk.setR(f,Rq(l))}
    return sk.skin(gone)}
}
const g0=(env,p,k)=>env.ground(p[k],p[k+2])
export {subtree}
