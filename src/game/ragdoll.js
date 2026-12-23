// Ragdolls as real articulated bodies: eleven rigid segments with human masses, joints that only bend the way joints
// bend, muscle tone that drains out after death, friction, and contact with the ground, furniture, cars and other bodies.
// Solved with small sub-steps of extended position based dynamics, so heavy torsos drag light limbs and nothing stretches.
import {qrot,qmul,PARENT,subtree} from '../engine/anim.js'
// segment: main bone, other bones carried, mass kg, where it hinges on its parent
export const SEG=[
 {b:0,w:[0,1],m:13.5,par:-1},{b:3,w:[2,3,6,10],m:24,par:0,j:2},{b:5,w:[4,5],m:5.2,par:1,j:4},
 {b:7,w:[7],m:2.3,par:1,j:7},{b:8,w:[8,9],m:1.9,par:3,j:8},{b:11,w:[11],m:2.3,par:1,j:11},{b:12,w:[12,13],m:1.9,par:5,j:12},
 {b:14,w:[14],m:8.4,par:0,j:14},{b:15,w:[15,16],m:4.6,par:7,j:15},{b:17,w:[17],m:8.4,par:0,j:17},{b:18,w:[18,19],m:4.6,par:9,j:18}]
const NS=SEG.length,SEGOF=new Int8Array(20);SEG.forEach((s,i)=>s.w.forEach(b=>SEGOF[b]=i))
const nrm=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],conj=q=>[-q[0],-q[1],-q[2],q[3]],ax=(x,y,z,a)=>{const s=Math.sin(a/2);return[x*s,y*s,z*s,Math.cos(a/2)]}
const nl=(a,b,t)=>{const s=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]<0?-t:t,r=[a[0]*(1-t)+b[0]*s,a[1]*(1-t)+b[1]*s,a[2]*(1-t)+b[2]*s,a[3]*(1-t)+b[3]*s],l=Math.hypot(...r)||1;return r.map(x=>x/l)}
// Capsules of bodies at rest, so the next one lands on them rather than in them
export class Pile{
  constructor(){this.h=new Map();this.dyn=new Map();this.tick=-1}
  k(x,z){return((x+80)|0)*256+((z+60)|0)}
  put(m,c){const k=this.k((c[0]+c[3])/2,(c[2]+c[5])/2),a=m.get(k);a?a.push(c):m.set(k,[c]);return k}
  rest(r){r.cap=r.capsules();r.capK=r.cap.map(c=>this.put(this.h,c))}
  wake(r){if(!r.cap)return;r.cap.forEach((c,i)=>{const a=this.h.get(r.capK[i]);if(a){const n=a.indexOf(c);if(n>=0)a.splice(n,1)}});r.cap=null}
  near(x,z,r,own,out,max){const x0=(x-r+80)|0,x1=(x+r+80)|0,z0=(z-r+60)|0,z1=(z+r+60)|0;for(const m of[this.dyn,this.h])for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){const a=m.get(i*256+j);if(a)for(let n=a.length-1;n>=0;n--)if(a[n][7]!==own){out.push(a[n]);if(out.length>=max)return out}}return out}
}
const BOX=[],CAP=[]
export class Ragdoll{
  // tone: how long the muscles keep fighting (0 = lights out)
  constructor(sk,gone,env,scale=1,o={}){this.sk=sk;this.env=env;this.s=scale;this.gone=gone;this.t=0;this.still=0;this.done=false;this.id=o.id??((Math.random()*1e9)|0);const nm=sk.ch.n,k=this.k=nm==='brute'?1.4:nm==='bloater'?1.32:1,mk=nm==='brute'?3:nm==='bloater'?1.9:scale*scale;this.mk=mk
    this.P=new Float64Array(NS*3);this.Q=new Float64Array(NS*4);this.V=new Float64Array(NS*3);this.W=new Float64Array(NS*3);this.pP=new Float64Array(NS*3);this.pQ=new Float64Array(NS*4);this.im=new Float64Array(NS);this.ii=new Float64Array(NS);this.on=SEG.map(s=>!(gone>>>s.b&1))
    const O=sk.ch.off,off=b=>[O[b*3],O[b*3+1],O[b*3+2]],mul=(v,t)=>[v[0]*t,v[1]*t,v[2]*t],s=scale;this.toe=[0,O[16*3+1]-.055*s,.13*s]
    this.C=[[0,.03*s,0],[0,off(4)[1]*.42,.015],[0,.07*s,.02],mul(off(8),.48),mul(off(9),.62),mul(off(12),.48),mul(off(13),.62),mul(off(15),.45),mul(off(16),.5),mul(off(18),.45),mul(off(19),.5)]
    const inert=[.085,.13,.024,.018,.016,.018,.016,.16,.085,.16,.085];const R=sk.R,J=sk.J;for(let i=0;i<NS;i++){const b=SEG[i].b,q=[R[b*4],R[b*4+1],R[b*4+2],R[b*4+3]],c=qrot(q,...this.C[i]);for(let n=0;n<4;n++)this.Q[i*4+n]=q[n];for(let n=0;n<3;n++)this.P[i*3+n]=J[b*3+n]+c[n];const m=SEG[i].m*mk;this.im[i]=1/m;this.ii[i]=1/(inert[i]*mk*s*s*(k>1?1.3:1))}
    // contact points: segment, local position, radius
    const pts=[];const pt=(i,x,y,z,r)=>{if(this.on[i])pts.push([i,x-this.C[i][0],y-this.C[i][1],z-this.C[i][2],r*k*(k>1?1:s)])},no=off(4)[1];pt(0,.085*s,-.02,-.01,.1);pt(0,-.085*s,-.02,-.01,.1);pt(0,0,.1*s,.02,.1);pt(1,.15*s,no*.78,-.01,.075);pt(1,-.15*s,no*.78,-.01,.075);pt(1,.06*s,no*.25,.02,.105);pt(1,-.06*s,no*.25,.02,.105);pt(1,0,no*.62,.01,.115);pt(2,0,.085*s,.025,.108)
    for(const[u,l,a,b]of[[3,4,8,9],[5,6,12,13]]){let v=off(a);pt(u,...v,.048);v=off(b);pt(l,...mul(v,1),.04);pt(l,...mul(v,1.32),.034)}for(const[u,l,a,b]of[[7,8,15,16],[9,10,18,19]]){let v=off(a);pt(u,...mul(v,.5),.075);pt(u,...v,.06);v=off(b);pt(l,...mul(v,.5),.05);pt(l,...v,.045);pt(l,...this.toe,.03)}
    // a severed end needs something to rest on too
    for(let i=3;i<NS;i++)if(this.on[i]&&!this.on[SEG[i].par])pt(i,0,0,0,.05);this.pts=pts;this.gy=new Float64Array(pts.length)
    // joints
    this.jt=[];const qi=i=>[...this.Q.subarray(i*4,i*4+4)];const lim=(i,lo,hi,c,B,drag)=>{const S=SEG[i],a=S.par;if(!this.on[i]||!this.on[a])return;const qa=conj(qi(a)),qb=conj(qi(i)),w=S.j*3,jp=[J[w],J[w+1],J[w+2]],d=(q,n)=>qrot(q,jp[0]-this.P[n*3],jp[1]-this.P[n*3+1],jp[2]-this.P[n*3+2]);this.jt.push({a,b:i,ra:d(qa,a),rb:d(qb,i),lo,hi,c:conj(c||[0,0,0,1]),B,drag,tq:conj(qmul(qa,qi(i)))})}
    lim(1,[-.42,-.5,-.4],[.85,.5,.4],null,null,9);lim(2,[-.7,-.95,-.6],[.75,.95,.6],null,null,7)
    // shoulders are limited around a relaxed hanging arm, elbows and knees are hinges that never bend backwards
    for(const[u,l,n]of[[3,4,1],[5,6,-1]]){lim(u,[-1.5,-1.25,-1.55],[1.5,1.25,1.55],qmul(ax(1,0,0,-.35),ax(0,0,1,-1.0*n)),null,3.2);const d=nrm(off(SEG[l].b)),e=this.hinge(u,l,d,[0,-n,0]);lim(l,[0,-1.2,-.12],[2.45,1.2,.12],null,[e,d,crs(e,d)],2.6)}
    for(const[u,l,n]of[[7,8,1],[9,10,-1]]){lim(u,[-2.05,-.65,n>0?-.35:-.75],[.38,.65,n>0?.75:.35],null,null,4.6);const d=nrm(off(SEG[l].b)),e=this.hinge(u,l,d,[1,0,0]);lim(l,[0,-.3,-.1],[2.5,.3,.1],null,[e,d,crs(e,d)],3.2)}
    this.tone=o.tone??.35;this.tone0=this.tone||1;this.sec={};for(const b of[1,2,4,6,10,9,13,16,19]){const q=conj(qi(SEGOF[b]));this.sec[b]=qmul(q,[R[b*4],R[b*4+1],R[b*4+2],R[b*4+3]])}this.first=true}
  // elbow and knee axes come from the pose at the moment of death when it is clearly bent, so nothing snaps
  hinge(u,l,d,def){const q=i=>[...this.Q.subarray(i*4,i*4+4)];if(!this.on[u]||!this.on[l])return def;const r=qmul(conj(q(u)),q(l)),f=qrot(r,...d),c=crs(d,f),s=Math.hypot(...c);if(s<.3)return def;const e=nrm(c),k=e[0]*def[0]+e[1]*def[1]+e[2]*def[2];if(k<.2)return def;return e}
  at(i){return[this.P[i*3],this.P[i*3+1],this.P[i*3+2]]}
  main(){return this.on[1]?1:this.on[0]?0:this.on.indexOf(true)}
  // carry over what the body was doing: per-segment motion from the last two animation frames
  vel(vx,vy,vz,f=1){const sk=this.sk,V=this.V,W=this.W;let use=sk.Jp&&sk.kdt>0;for(let i=0;i<NS;i++){const b=SEG[i].b;V[i*3]=vx;V[i*3+1]=vy;V[i*3+2]=vz;if(use){const R=sk.R,O=sk.Rp,q0=[O[b*4],O[b*4+1],O[b*4+2],O[b*4+3]],q1=[R[b*4],R[b*4+1],R[b*4+2],R[b*4+3]];let d=qmul(q1,conj(q0));if(d[3]<0)d=d.map(x=>-x);const h=sk.kdt,c1=qrot(q1,...this.C[i]),c0=qrot(q0,...this.C[i]),J=sk.J,o=sk.Jp;const u=[0,1,2].map(n=>(J[b*3+n]+c1[n]-o[b*3+n]-c0[n]-(J[n]-o[n]))/h),l=Math.hypot(...u);if(l>9)continue;for(let n=0;n<3;n++){V[i*3+n]+=u[n]*f*.8;W[i*3+n]=Math.max(-12,Math.min(12,d[n]*2/h))*f*.8}}}}
  push(vx,vy,vz){for(let i=0;i<NS;i++){this.V[i*3]+=vx;this.V[i*3+1]+=vy;this.V[i*3+2]+=vz}this.wake()}
  shove(i,jx,jy,jz,x,y,z,cap=7){const m=this.im[i];const l=Math.hypot(jx,jy,jz)*m,k=l>cap?cap/l:1;jx*=k;jy*=k;jz*=k;const V=this.V,W=this.W,n=i*3;V[n]+=jx*m;V[n+1]+=jy*m;V[n+2]+=jz*m;if(x!==undefined){let rx=x-this.P[n],ry=y-this.P[n+1],rz=z-this.P[n+2];const r=Math.hypot(rx,ry,rz);if(r>.25){rx*=.25/r;ry*=.25/r;rz*=.25/r}const q=this.ii[i]*.55;W[n]+=(ry*jz-rz*jy)*q;W[n+1]+=(rz*jx-rx*jz)*q;W[n+2]+=(rx*jy-ry*jx)*q}}
  // an impulse at a bone; v is what a fifteen-kilo part of the body would pick up from it
  hit(bone,vx,vy,vz,x,y,z){let i=SEGOF[bone]??1;if(!this.on[i])i=this.main();this.shove(i,vx*15*this.mk**.5,vy*15*this.mk**.5,vz*15*this.mk**.5,x,y,z);this.wake()}
  blast(x,y,z,f,R){for(let i=0;i<NS;i++){if(!this.on[i])continue;const n=i*3,dx=this.P[n]-x,dy=this.P[n+1]-y+.55,dz=this.P[n+2]-z,d=Math.hypot(dx,dy,dz)||.1,q=Math.max(0,1-d/R);if(!q)continue;const k=f*q*(.75+Math.random()*.5)*(i>2?1.12:.9)/d/Math.sqrt(this.mk);this.V[n]+=dx*k;this.V[n+1]+=(dy+.3*d)*k;this.V[n+2]+=dz*k;for(let a=0;a<3;a++)this.W[n+a]+=(Math.random()-.5)*f*q*.9}this.tone=Math.min(this.tone,.08);this.wake()}
  buckle(k=1){const f=this.sk.R,q=[f[0],f[1],f[2],f[3]],d=qrot(q,0,0,1),a=Math.random()<.5?7:9;for(const i of[7,9])if(this.on[i]){const g=k*(i===a?1.5:.8);this.V[i*3]+=d[0]*g;this.V[i*3+2]+=d[2]*g;const s=qrot(q,1,0,0);this.W[i*3]-=s[0]*g*2.2;this.W[i*3+2]-=s[2]*g*2.2}}
  wake(){this.done=false;this.still=0;this.env.pile.wake(this);this.t=Math.min(this.t,1)}
  // lose segments mid-fall
  cut(gone){this.gone=gone;this.on=SEG.map(s=>!(gone>>>s.b&1));this.jt=this.jt.filter(j=>this.on[j.a]&&this.on[j.b]);const keep=this.pts.map((p,i)=>[p,this.gy[i]]).filter(([p])=>this.on[p[0]]);this.pts=keep.map(a=>a[0]);this.gy=Float64Array.from(keep.map(a=>a[1]));this.done=false;this.still=0}
  // hand velocities to the half that came away
  copy(r){this.P.set(r.P);this.Q.set(r.Q);this.V.set(r.V);this.W.set(r.W);this.t=r.t;this.tone=r.tone}
  capsules(){const o=[],P=this.P,Q=this.Q,k=this.k,s=this.s,add=(i,a,b,r)=>{if(!this.on[i])return;const q=[Q[i*4],Q[i*4+1],Q[i*4+2],Q[i*4+3]],u=qrot(q,...a),v=qrot(q,...b),n=i*3;o.push([P[n]+u[0],P[n+1]+u[1],P[n+2]+u[2],P[n]+v[0],P[n+1]+v[1],P[n+2]+v[2],r*k*s,this.id])};add(0,[.06,-.02,0],[-.06,-.02,0],.105);add(1,[0,-.1,0],[0,.12,0],.125);add(2,[0,0,0],[0,.03,0],.105);for(const i of[7,9]){const c=this.C[i];add(i,[0,0,0],[c[0],c[1],c[2]],.07)}for(const i of[8,10]){const c=this.C[i];add(i,[-c[0]*.6,-c[1]*.6,0],[c[0]*.8,c[1]*.8,0],.05)}return o}
  step(dt){const env=this.env,{P,Q,V,W,pP,pQ,im,ii,on,jt,pts,gy}=this;this.t+=dt;const mi=this.main()*3,cx=P[mi],cy=P[mi+1],cz=P[mi+2],vx=V[mi],vz=V[mi+2],hv=Math.hypot(vx,vz)
    // what is near this frame
    BOX.length=0;env.phys.near(cx+vx*dt,cz+vz*dt,1.25+hv*dt,b=>{if(b.solid&&b.y1>.12&&b.mat!=='water')BOX.push(b)});CAP.length=0;if(cy<1.7+env.ground(cx,cz))env.pile.near(cx,cz,1.1,this.id,CAP,14);const np=pts.length;for(let i=0;i<np;i++){const p=pts[i],n=p[0]*3;const x=P[n],z=P[n+2];gy[i]=env.ground(x+V[n]*dt+(this.wx?this.wx[i]:0),z+V[n+2]*dt+(this.wz?this.wz[i]:0))}if(!this.wx){this.wx=new Float64Array(40);this.wz=new Float64Array(40)}
    const sub=Math.max(3,Math.min(8,Math.round(dt*300))),h=dt/sub,ih=1/h;let imp=0,ix=0,iz=0,smash=null,sv=0;const tf=this.tone>0?Math.min(1,this.tone/this.tone0):0;this.tone-=dt
    for(let s=0;s<sub;s++){pP.set(P);pQ.set(Q);const ld=1-.06*h,wd=1-.9*h;for(let i=0;i<NS;i++){if(!on[i])continue;const n=i*3,q=i*4;V[n]*=ld;V[n+1]=V[n+1]*ld-9.81*h;V[n+2]*=ld;P[n]+=V[n]*h;P[n+1]+=V[n+1]*h;P[n+2]+=V[n+2]*h;W[n]*=wd;W[n+1]*=wd;W[n+2]*=wd;rot(Q,q,W[n]*h,W[n+1]*h,W[n+2]*h)}
      // joints
      for(let j=0;j<jt.length;j++){const t=jt[j],a=t.a,b=t.b,A=a*3,B=b*3,qa=a*4,qb=b*4;let x=Q[qa],y=Q[qa+1],z=Q[qa+2],w=Q[qa+3];const ax_=x,ay=y,az=z,aw=w;let v=t.ra,tx=2*(y*v[2]-z*v[1]),ty=2*(z*v[0]-x*v[2]),tz=2*(x*v[1]-y*v[0]);const r1x=v[0]+w*tx+y*tz-z*ty,r1y=v[1]+w*ty+z*tx-x*tz,r1z=v[2]+w*tz+x*ty-y*tx;x=Q[qb];y=Q[qb+1];z=Q[qb+2];w=Q[qb+3];v=t.rb;tx=2*(y*v[2]-z*v[1]);ty=2*(z*v[0]-x*v[2]);tz=2*(x*v[1]-y*v[0]);const r2x=v[0]+w*tx+y*tz-z*ty,r2y=v[1]+w*ty+z*tx-x*tz,r2z=v[2]+w*tz+x*ty-y*tx
        // relative rotation, for limits and tone
        let rx=aw*x-ax_*w-ay*z+az*y,ry=aw*y-ay*w-az*x+ax_*z,rz=aw*z-az*w-ax_*y+ay*x,rw=aw*w+ax_*x+ay*y+az*z;let c=t.c,ex=rw*c[0]+rx*c[3]+ry*c[2]-rz*c[1],ey=rw*c[1]-rx*c[2]+ry*c[3]+rz*c[0],ez=rw*c[2]+rx*c[1]-ry*c[0]+rz*c[3],ew=rw*c[3]-rx*c[0]-ry*c[1]-rz*c[2];if(ew<0){ex=-ex;ey=-ey;ez=-ez;ew=-ew}let sn=Math.sqrt(ex*ex+ey*ey+ez*ez),an=sn>1e-6?2*Math.atan2(sn,ew)/sn:2;ex*=an;ey*=an;ez*=an
        const lo=t.lo,hi=t.hi;let fx=0,fy=0,fz=0;if(t.B){const[u,d,e]=t.B;const p=ex*u[0]+ey*u[1]+ez*u[2],q=ex*d[0]+ey*d[1]+ez*d[2],o=ex*e[0]+ey*e[1]+ez*e[2],P1=p<lo[0]?p-lo[0]:p>hi[0]?p-hi[0]:0,Q1=q<lo[1]?q-lo[1]:q>hi[1]?q-hi[1]:0,O1=o<lo[2]?o-lo[2]:o>hi[2]?o-hi[2]:0;fx=u[0]*P1+d[0]*Q1+e[0]*O1;fy=u[1]*P1+d[1]*Q1+e[1]*O1;fz=u[2]*P1+d[2]*Q1+e[2]*O1}else{fx=ex<lo[0]?ex-lo[0]:ex>hi[0]?ex-hi[0]:0;fy=ey<lo[1]?ey-lo[1]:ey>hi[1]?ey-hi[1]:0;fz=ez<lo[2]?ez-lo[2]:ez>hi[2]?ez-hi[2]:0}
        const g0=this.t<.12?.12:.55;fx*=g0;fy*=g0;fz*=g0
        if(tf>0){c=t.tq;ex=rw*c[0]+rx*c[3]+ry*c[2]-rz*c[1];ey=rw*c[1]-rx*c[2]+ry*c[3]+rz*c[0];ez=rw*c[2]+rx*c[1]-ry*c[0]+rz*c[3];ew=rw*c[3]-rx*c[0]-ry*c[1]-rz*c[2];const k=2*(ew<0?-1:1)*.085*tf*tf;fx+=ex*k;fy+=ey*k;fz+=ez*k}
        const iA=ii[a],iB=ii[b];if(fx||fy||fz){x=ax_;y=ay;z=az;w=aw;tx=2*(y*fz-z*fy);ty=2*(z*fx-x*fz);tz=2*(x*fy-y*fx);const gx=fx+w*tx+y*tz-z*ty,gy_=fy+w*ty+z*tx-x*tz,gz=fz+w*tz+x*ty-y*tx,k=1/(iA+iB),ka=iA*k,kb=-iB*k;rot(Q,qa,gx*ka,gy_*ka,gz*ka);rot(Q,qb,gx*kb,gy_*kb,gz*kb)}
        // keep the socket together
        let dx=P[B]+r2x-P[A]-r1x,dy=P[B+1]+r2y-P[A+1]-r1y,dz=P[B+2]+r2z-P[A+2]-r1z;const l=Math.sqrt(dx*dx+dy*dy+dz*dz);if(l>1e-7){dx/=l;dy/=l;dz/=l;const ux=r1y*dz-r1z*dy,uy=r1z*dx-r1x*dz,uz=r1x*dy-r1y*dx,sx=r2y*dz-r2z*dy,sy=r2z*dx-r2x*dz,sz=r2x*dy-r2y*dx,L=l/(im[a]+im[b]+iA*(ux*ux+uy*uy+uz*uz)+iB*(sx*sx+sy*sy+sz*sz)),ma=L*im[a],mb=L*im[b],na=L*iA,nb=-L*iB;P[A]+=dx*ma;P[A+1]+=dy*ma;P[A+2]+=dz*ma;P[B]-=dx*mb;P[B+1]-=dy*mb;P[B+2]-=dz*mb;rot(Q,qa,ux*na,uy*na,uz*na);rot(Q,qb,sx*nb,sy*nb,sz*nb)}}
      // contacts
      const t0=on[0]&&on[1];for(let i=0;i<np;i++){const p=pts[i],b=p[0],B=b*3,qb=b*4,rad=p[4];let x=Q[qb],y=Q[qb+1],z=Q[qb+2],w=Q[qb+3],tx=2*(y*p[3]-z*p[2]),ty=2*(z*p[1]-x*p[3]),tz=2*(x*p[2]-y*p[1]);const rx=p[1]+w*tx+y*tz-z*ty,ry=p[2]+w*ty+z*tx-x*tz,rz=p[3]+w*tz+x*ty-y*tx,wx=P[B]+rx,wy=P[B+1]+ry,wz=P[B+2]+rz;if(s===sub-1){this.wx[i]=rx;this.wz[i]=rz}
        const g=gy[i]+rad;if(wy<g)hitp(this,b,rx,ry,rz,0,1,0,g-wy,h,.78,i<9)
        for(let n=0;n<BOX.length;n++){const o=BOX[n];if(wy-rad>o.y1||wy+rad<o.y0)continue;const ddx=wx-o.x,ddz=wz-o.z,u=ddx*o.c-ddz*o.s,v=ddx*o.s+ddz*o.c;const cu=u<-o.hx?-o.hx:u>o.hx?o.hx:u,cv=v<-o.hz?-o.hz:v>o.hz?o.hz:v,ch=wy<o.y0?o.y0:wy>o.y1?o.y1:wy;let nu=u-cu,ny=wy-ch,nv=v-cv,d=nu*nu+ny*ny+nv*nv;if(d>=rad*rad)continue;let pen;if(d>1e-8){d=Math.sqrt(d);nu/=d;ny/=d;nv/=d;pen=rad-d}else{const a=o.hx-Math.abs(u),e=o.hz-Math.abs(v),t=o.y1-wy;nu=ny=nv=0;if(t<a&&t<e&&t<.3){ny=1;pen=t+rad}else if(a<e){nu=u<0?-1:1;pen=a+rad}else{nv=v<0?-1:1;pen=e+rad}}const nx=nu*o.c+nv*o.s,nz=-nu*o.s+nv*o.c;if(o.ref&&!smash){const q=-(V[B]*nx+V[B+2]*nz);if(q>2.6){smash=o.ref;sv=q}}hitp(this,b,rx,ry,rz,nx,ny,nz,pen,h,.55,false)}
        for(let n=0;n<CAP.length;n++){const o=CAP[n],ux=o[3]-o[0],uy=o[4]-o[1],uz=o[5]-o[2],uu=ux*ux+uy*uy+uz*uz||1e-6;let t=((wx-o[0])*ux+(wy-o[1])*uy+(wz-o[2])*uz)/uu;t=t<0?0:t>1?1:t;let dx=wx-o[0]-ux*t,dy=wy-o[1]-uy*t,dz=wz-o[2]-uz*t,d=dx*dx+dy*dy+dz*dz;const R=rad+o[6]*.92;if(d>=R*R)continue;d=Math.sqrt(d)||1e-3;hitp(this,b,rx,ry,rz,dx/d,dy/d+.15,dz/d,(R-d)*(o.dyn?.5:1),h,.7,false)}
        // arms rest on the torso instead of passing through it
        if(t0&&b>2&&b<7){const ox=P[0],oy=P[1],oz=P[2],ux=P[3]-ox,uy=P[4]-oy,uz=P[5]-oz,uu=ux*ux+uy*uy+uz*uz||1e-6;let t=((wx-ox)*ux+(wy-oy)*uy+(wz-oz)*uz)/uu;t=t<-.3?-.3:t>1.25?1.25:t;let dx=wx-ox-ux*t,dy=wy-oy-uy*t,dz=wz-oz-uz*t,d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-3;const R=rad+.105*this.k*this.s;if(d<R)hitp(this,b,rx,ry,rz,dx/d,dy/d,dz/d,(R-d)*.5,h,.3,false)}}
      // legs push each other apart
      for(const[a,b]of LEGS)if(on[a]&&on[b]){const A=a*3,B=b*3;let dx=P[B]-P[A],dy=P[B+1]-P[A+1],dz=P[B+2]-P[A+2],d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-3;const R=(a===7?.135:.1)*this.k*this.s;if(d<R){const k=(R-d)/d*.25;P[A]-=dx*k;P[A+1]-=dy*k;P[A+2]-=dz*k;P[B]+=dx*k;P[B+1]+=dy*k;P[B+2]+=dz*k}}
      for(let i=0;i<NS;i++){if(!on[i])continue;const n=i*3,q=i*4;V[n]=(P[n]-pP[n])*ih;V[n+1]=(P[n+1]-pP[n+1])*ih;V[n+2]=(P[n+2]-pP[n+2])*ih;const x=Q[q],y=Q[q+1],z=Q[q+2],w=Q[q+3],a=-pQ[q],b=-pQ[q+1],c=-pQ[q+2],d=pQ[q+3];const dw=w*d-x*a-y*b-z*c,k=(dw<0?-2:2)*ih;W[n]=(w*a+x*d+y*c-z*b)*k;W[n+1]=(w*b-x*c+y*d+z*a)*k;W[n+2]=(w*c+x*b-y*a+z*d)*k;const wl=W[n]*W[n]+W[n+1]*W[n+1]+W[n+2]*W[n+2];if(wl>900){const f=30/Math.sqrt(wl);W[n]*=f;W[n+1]*=f;W[n+2]*=f}}
      // flesh and tendon drag in every joint
      const dg=this.t>.6?1.5:1;for(let j=0;j<jt.length;j++){const t=jt[j],A=t.a*3,B=t.b*3,f=Math.min(.5,t.drag*dg*h)/(ii[t.a]+ii[t.b]),fa=f*ii[t.a],fb=f*ii[t.b];for(let k=0;k<3;k++){const d=W[B+k]-W[A+k];W[A+k]+=d*fa;W[B+k]-=d*fb}}
      if(this.im_>imp){imp=this.im_;ix=this.ix;iz=this.iz}this.im_=0}
    if(imp>1.1&&this.onHit)this.onHit(ix,iz,imp);if(smash&&this.env.smash){this.env.smash(smash,sv);for(let i=0;i<NS*3;i++)V[i]*=.8}
    let mv=0;for(let i=0;i<NS;i++)if(on[i]){const n=i*3;mv=Math.max(mv,Math.abs(V[n])+Math.abs(V[n+1])+Math.abs(V[n+2]),(Math.abs(W[n])+Math.abs(W[n+1])+Math.abs(W[n+2]))*.16)}if(mv<(this.t>3?.5:.22))this.still+=dt;else this.still=Math.max(0,this.still-dt*2);if(this.t>.9&&this.still>.12&&mv<.5)for(let i=0;i<NS*3;i++){V[i]*=.9;W[i]*=.86}
    if((this.still>.45&&this.t>.9)||this.t>7.5){this.done=true;V.fill(0);W.fill(0);return true}return false}
  // segments -> bones -> skin matrices
  pose(){const{P,Q,sk,on,sec,gone,C}=this,R=sk.R,J=sk.J,k=Math.min(1,this.t/.45),q=i=>[Q[i*4],Q[i*4+1],Q[i*4+2],Q[i*4+3]],at=(b,i,v)=>{const w=qrot(q(i),v[0],v[1],v[2]);J[b*3]=P[i*3]+w[0];J[b*3+1]=P[i*3+1]+w[1];J[b*3+2]=P[i*3+2]+w[2]},neg=v=>[-v[0],-v[1],-v[2]];const mix=(b,i,to)=>sk.setR(b,nl(qmul(q(i),sec[b]),to,k))
    const q0=on[0]?q(0):on[1]?q(1):[0,0,0,1],q3=on[1]?q(1):q0;if(on[0]){at(0,0,neg(C[0]));sk.setR(0,q0);sk.child(1);mix(1,0,nl(q0,q3,.3))}if(on[1]){at(3,1,neg(C[1]));sk.setR(3,q3);if(on[0]){sk.child(2)}else{const O=sk.ch.off,w=qrot(q3,O[9],O[10],O[11]);for(let n=0;n<3;n++)J[3+n]=J[6+n]=J[9+n]-w[n];sk.setR(1,q3)}mix(2,1,nl(q0,q3,.68));sk.child(4);sk.child(6);sk.child(10);const cl=(b,u,n)=>{const a=on[u]?qrot(conj(q3),...qrot(q(u),n,0,0)):[n,0,0],el=Math.max(-.12,Math.min(.4,a[1]*.4)),fw=Math.max(-.2,Math.min(.35,a[2]*.35));mix(b,1,qmul(q3,qmul(ax(0,1,0,-fw*n),ax(0,0,1,el*n))))};cl(6,3,1);cl(10,5,-1)}
    if(on[2]){const h=q(2);if(!on[1]){const w=qrot(h,...neg(C[2]));for(let n=0;n<3;n++)J[15+n]=P[6+n]+w[n];J[12]=J[15];J[13]=J[16]-.08;J[14]=J[17]}mix(4,2,nl(q3,h,.5));if(on[1])sk.child(5);sk.setR(5,h)}
    for(const[u,l,a,b,c]of LIMBS){if(on[u]){at(a,u,neg(C[u]));sk.setR(a,q(u))}else if(on[u<7?1:0])sk.child(a);if(!on[l]&&on[u])sk.child(b);if(on[l]){const w=q(l);at(b,l,neg(C[l]));sk.setR(b,w);sk.child(c);const arm=a<14;mix(c,l,arm?qmul(w,ax(0,0,1,c===9?-.35:.35)):qmul(w,qmul(ax(0,1,0,c===16?.3:-.3),ax(1,0,0,.62))))}}
    return sk.skin(gone)}
}
const LEGS=[[7,9],[8,10]],LIMBS=[[3,4,7,8,9],[5,6,11,12,13],[7,8,14,15,16],[9,10,17,18,19]]
function rot(Q,i,x,y,z){const a=Q[i],b=Q[i+1],c=Q[i+2],d=Q[i+3];x*=.5;y*=.5;z*=.5;const e=a+x*d+y*c-z*b,f=b-x*c+y*d+z*a,g=c+x*b-y*a+z*d,w=d-x*a-y*b-z*c,l=1/Math.sqrt(e*e+f*f+g*g+w*w);Q[i]=e*l;Q[i+1]=f*l;Q[i+2]=g*l;Q[i+3]=w*l}
// push one contact point out along n with Coulomb friction against what it touched
function hitp(R,b,rx,ry,rz,nx,ny,nz,pen,h,mu,big){const{P,Q,pP,pQ,im,ii}=R,B=b*3,q=b*4,ux=ry*nz-rz*ny,uy=rz*nx-rx*nz,uz=rx*ny-ry*nx,mb=im[b],ib=ii[b];
  // how far this point travelled during the sub-step
  let x=-Q[q],y=-Q[q+1],z=-Q[q+2],w=Q[q+3];let tx=2*(y*rz-z*ry),ty=2*(z*rx-x*rz),tz=2*(x*ry-y*rx);const lx=rx+w*tx+y*tz-z*ty,ly=ry+w*ty+z*tx-x*tz,lz=rz+w*tz+x*ty-y*tx;x=pQ[q];y=pQ[q+1];z=pQ[q+2];w=pQ[q+3];tx=2*(y*lz-z*ly);ty=2*(z*lx-x*lz);tz=2*(x*ly-y*lx);let dx=P[B]+rx-pP[B]-(lx+w*tx+y*tz-z*ty),dy=P[B+1]+ry-pP[B+1]-(ly+w*ty+z*tx-x*tz),dz=P[B+2]+rz-pP[B+2]-(lz+w*tz+x*ty-y*tx);const dn=dx*nx+dy*ny+dz*nz;if(big&&dn<0){const v=-dn/h;if(v>R.im_){R.im_=v;R.ix=P[B]+rx;R.iz=P[B+2]+rz}}
  const lim=(dn<0?-dn:0)+.0045;if(pen>lim)pen=lim;const L=pen/(mb+ib*(ux*ux+uy*uy+uz*uz)),m=L*mb,i=L*ib;P[B]+=nx*m;P[B+1]+=ny*m;P[B+2]+=nz*m;rot(Q,q,ux*i,uy*i,uz*i)
  dx-=nx*dn;dy-=ny*dn;dz-=nz*dn;const t=Math.sqrt(dx*dx+dy*dy+dz*dz);if(t>1e-7){dx/=t;dy/=t;dz/=t;const vx=ry*dz-rz*dy,vy=rz*dx-rx*dz,vz=rx*dy-ry*dx,wt=mb+ib*(vx*vx+vy*vy+vz*vz);let l=t/wt;const mx=mu*L;if(l>mx)l=mx;const k=l*mb,j=-l*ib;P[B]-=dx*k;P[B+1]-=dy*k;P[B+2]-=dz*k;rot(Q,q,vx*j,vy*j,vz*j)}}
export {subtree}
