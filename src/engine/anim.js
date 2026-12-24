// Skeleton maths: clip sampling, blending, forward kinematics, two-bone IK. Everything works on flat Float32Arrays.
export const BONES=['pelvis','spine_01','spine_02','spine_03','neck_01','head','clavicle_l','upperarm_l','lowerarm_l','hand_l','clavicle_r','upperarm_r','lowerarm_r','hand_r','thigh_l','calf_l','foot_l','thigh_r','calf_r','foot_r']
export const B=Object.fromEntries(BONES.map((b,i)=>[b,i]))
export const PARENT=[-1,0,1,2,3,4,3,6,7,8,3,10,11,12,0,14,15,0,17,18]
export const KIDS=PARENT.map((_,i)=>PARENT.flatMap((p,j)=>p===i?[j]:[]))
export const subtree=b=>{let m=1<<b;for(const k of KIDS[b])m|=subtree(k);return m}
export const UPPER=[1,2,3,4,5,6,7,8,9,10,11,12,13]
const NB=20
export class Pose{constructor(){this.q=new Float32Array(NB*4);this.r=new Float32Array(3)}}
const wrap=(t,d)=>{t%=d;return t<0?t+d:t}
export function sample(c,t,loop,P){const d=c.data,n=c.frames;let f=loop?wrap(t*c.fps,n):Math.min(n-1.001,Math.max(0,t*c.fps));const i=f|0,j=loop?(i+1)%n:Math.min(n-1,i+1),u=f-i,a=c.off+i*83,b=c.off+j*83,q=P.q
  for(let k=0;k<NB;k++){const o=k*4,A=a+o,B_=b+o;let x0=d[A],y0=d[A+1],z0=d[A+2],w0=d[A+3],x1=d[B_],y1=d[B_+1],z1=d[B_+2],w1=d[B_+3];const s=x0*x1+y0*y1+z0*z1+w0*w1<0?-u:u,v=1-u;let x=x0*v+x1*s,y=y0*v+y1*s,z=z0*v+z1*s,w=w0*v+w1*s;const l=1/Math.sqrt(x*x+y*y+z*z+w*w);q[o]=x*l;q[o+1]=y*l;q[o+2]=z*l;q[o+3]=w*l}
  for(let k=0;k<3;k++)P.r[k]=(d[a+80+k]*(1-u)+d[b+80+k]*u)/16000;return P}
// blend A toward Q by w for the listed bones (all when omitted)
export function blend(A,Q,w,bones){const a=A.q,b=Q.q;if(w<=0)return A;const go=k=>{const o=k*4;let s=a[o]*b[o]+a[o+1]*b[o+1]+a[o+2]*b[o+2]+a[o+3]*b[o+3]<0?-w:w,v=1-w;let x=a[o]*v+b[o]*s,y=a[o+1]*v+b[o+1]*s,z=a[o+2]*v+b[o+2]*s,W=a[o+3]*v+b[o+3]*s;const l=1/Math.sqrt(x*x+y*y+z*z+W*W);a[o]=x*l;a[o+1]=y*l;a[o+2]=z*l;a[o+3]=W*l}
  if(bones)for(const k of bones)go(k);else{for(let k=0;k<NB;k++)go(k);for(let k=0;k<3;k++)A.r[k]+=(Q.r[k]-A.r[k])*w}return A}
// multiply bone k's local rotation by an axis-angle in parent space (pre) – used for flinches, aiming, recoil
export function rotL(P,k,ax,ay,az,ang){const s=Math.sin(ang/2),w=Math.cos(ang/2),x=ax*s,y=ay*s,z=az*s,q=P.q,o=k*4,X=q[o],Y=q[o+1],Z=q[o+2],W=q[o+3];q[o]=w*X+x*W+y*Z-z*Y;q[o+1]=w*Y-x*Z+y*W+z*X;q[o+2]=w*Z+x*Y-y*X+z*W;q[o+3]=w*W-x*X-y*Y-z*Z}
export class Skel{ // world-space result: joint positions J, world rotations R, skin matrices M (3 rows of 4 per bone)
  constructor(ch){this.ch=ch;this.J=new Float32Array(NB*3);this.R=new Float32Array(NB*4);this.M=new Float32Array(NB*12);if(!ch.off){ // bind offsets in the canonical frame of the parent
      ch.off=new Float32Array(NB*3);for(let i=1;i<NB;i++){const p=PARENT[i],a=ch.joints[i],b=ch.joints[p],v=qrot(ch.align[p],a[0]-b[0],a[1]-b[1],a[2]-b[2]);ch.off.set(v,i*3)}
      ch.len=PARENT.map((p,i)=>p<0?0:Math.hypot(ch.off[i*3],ch.off[i*3+1],ch.off[i*3+2]))}}
  // standing straight, so that a body hit in the very frame it appears has somewhere to be hit
  stand(P,x,y,z,yaw){P.q.fill(0);for(let i=0;i<NB;i++)P.q[i*4+3]=1;P.r[0]=P.r[2]=0;P.r[1]=1;return this.fk(P,x,y,z,yaw)}
  fk(P,x,y,z,yaw,hipScale=1){const {J,R,ch}=this,O=ch.off,q=P.q,h=ch.hip*hipScale,s=Math.sin(yaw/2),c=Math.cos(yaw/2),sy=Math.sin(yaw),cy=Math.cos(yaw)
    const rx=P.r[0]*h,rz=P.r[2]*h;J[0]=x+rx*cy+rz*sy;J[1]=y+P.r[1]*h;J[2]=z-rx*sy+rz*cy
    R[0]=c*q[0]+s*q[2];R[1]=c*q[1]+s*q[3];R[2]=c*q[2]-s*q[0];R[3]=c*q[3]-s*q[1]
    for(let i=1;i<NB;i++)this.child(i,q);return this}
  child(i,q){const {J,R}=this,O=this.ch.off,p=PARENT[i]*4,o=i*4,j=i*3,P=PARENT[i]*3,x=R[p],y=R[p+1],z=R[p+2],w=R[p+3],a=O[j],b=O[j+1],c=O[j+2],tx=2*(y*c-z*b),ty=2*(z*a-x*c),tz=2*(x*b-y*a);J[j]=J[P]+a+w*tx+y*tz-z*ty;J[j+1]=J[P+1]+b+w*ty+z*tx-x*tz;J[j+2]=J[P+2]+c+w*tz+x*ty-y*tx
    if(q){const X=q[o],Y=q[o+1],Z=q[o+2],W=q[o+3];R[o]=w*X+x*W+y*Z-z*Y;R[o+1]=w*Y-x*Z+y*W+z*X;R[o+2]=w*Z+x*Y-y*X+z*W;R[o+3]=w*W-x*X-y*Y-z*Z}}
  setR(i,q){this.R[i*4]=q[0];this.R[i*4+1]=q[1];this.R[i*4+2]=q[2];this.R[i*4+3]=q[3]}
  // skin matrices; bones in `gone` collapse onto the joint where they were cut so the wound closes itself
  skin(gone=0){const {J,R,M,ch}=this,A=ch.align,Bd=ch.joints;for(let i=0;i<NB;i++){const m=i*12,o=i*4;if(gone>>>i&1){let r=i;while(PARENT[r]>=0&&(gone>>>PARENT[r]&1))r=PARENT[r];let j=r*3;if(PARENT[r]<0||(gone&1)){j=this.cut*3}M.fill(0,m,m+12);M[m+3]=J[j];M[m+7]=J[j+1];M[m+11]=J[j+2];continue}
      const a=A[i],x1=R[o],y1=R[o+1],z1=R[o+2],w1=R[o+3],x=w1*a[0]+x1*a[3]+y1*a[2]-z1*a[1],y=w1*a[1]-x1*a[2]+y1*a[3]+z1*a[0],z=w1*a[2]+x1*a[1]-y1*a[0]+z1*a[3],w=w1*a[3]-x1*a[0]-y1*a[1]-z1*a[2],b=Bd[i],j=i*3
      const a00=1-2*(y*y+z*z),a01=2*(x*y-z*w),a02=2*(x*z+y*w),a10=2*(x*y+z*w),a11=1-2*(x*x+z*z),a12=2*(y*z-x*w),a20=2*(x*z-y*w),a21=2*(y*z+x*w),a22=1-2*(x*x+y*y)
      M[m]=a00;M[m+1]=a01;M[m+2]=a02;M[m+3]=J[j]-a00*b[0]-a01*b[1]-a02*b[2];M[m+4]=a10;M[m+5]=a11;M[m+6]=a12;M[m+7]=J[j+1]-a10*b[0]-a11*b[1]-a12*b[2];M[m+8]=a20;M[m+9]=a21;M[m+10]=a22;M[m+11]=J[j+2]-a20*b[0]-a21*b[1]-a22*b[2]}return M}
  // remember last frame, so a body that goes limp keeps the motion it had
  keep(dt){if(!this.Jp){this.Jp=new Float32Array(NB*3);this.Rp=new Float32Array(NB*4)}this.Jp.set(this.J);this.Rp.set(this.R);this.kdt=dt}
  // two-bone leg: u = thigh bone, target ankle position; `turn` swings the foot and half the knee around the vertical
  leg(u,tx,ty,tz,turn=0){const l=u+1,f=u+2,{J,R,ch}=this,s=u*3,L1=ch.len[l],L2=ch.len[f],hx=J[s],hy=J[s+1],hz=J[s+2],kx=J[l*3]-hx,ky=J[l*3+1]-hy,kz=J[l*3+2]-hz,cx=J[f*3]-J[l*3],cy=J[f*3+1]-J[l*3+1],cz=J[f*3+2]-J[l*3+2];let dx=tx-hx,dy=ty-hy,dz=tz-hz,d=Math.hypot(dx,dy,dz)||1e-4;dx/=d;dy/=d;dz/=d;d=Math.min(d,(L1+L2)*.998);d=Math.max(d,Math.abs(L1-L2)+.05)
    const T=this.R,fw=qrot([T[u*4],T[u*4+1],T[u*4+2],T[u*4+3]],0,0,1);let px=kx/L1+fw[0]*.12,py=ky/L1+fw[1]*.12,pz=kz/L1+fw[2]*.12;if(turn){const c=Math.cos(turn*.5),q=Math.sin(turn*.5),a=px;px=a*c+pz*q;pz=-a*q+pz*c}let k=px*dx+py*dy+pz*dz;px-=dx*k;py-=dy*k;pz-=dz*k;let n=Math.hypot(px,py,pz);if(n<1e-4){px=fw[0];py=fw[1];pz=fw[2];n=1}px/=n;py/=n;pz/=n
    const a=(L1*L1-L2*L2+d*d)/(2*d),b=Math.sqrt(Math.max(0,L1*L1-a*a)),ex=dx*a+px*b,ey=dy*a+py*b,ez=dz*a+pz*b,gx=dx*d-ex,gy=dy*d-ey,gz=dz*d-ez;J[l*3]=hx+ex;J[l*3+1]=hy+ey;J[l*3+2]=hz+ez;J[f*3]=hx+dx*d;J[f*3+1]=hy+dy*d;J[f*3+2]=hz+dz*d
    const Q=i=>[R[i*4],R[i*4+1],R[i*4+2],R[i*4+3]],yw=t=>[0,Math.sin(t/2),0,Math.cos(t/2)];this.setR(u,swing(Q(u),kx/L1,ky/L1,kz/L1,ex/L1,ey/L1,ez/L1));this.setR(l,swing(Q(l),cx/L2,cy/L2,cz/L2,gx/L2,gy/L2,gz/L2));if(turn)this.setR(f,qmul(yw(turn),Q(f)))}
  // side 1 = left (+X), -1 = right. target wrist position, pole = where the elbow points, hq = world rotation of the hand
  arm(side,tx,ty,tz,px,py,pz,hq){const u=side>0?7:11,l=u+1,h=u+2,{J,ch}=this,s=u*3;let L1=ch.len[l],L2=ch.len[h],sx=J[s],sy=J[s+1],sz=J[s+2],dx=tx-sx,dy=ty-sy,dz=tz-sz,d=Math.hypot(dx,dy,dz)||1e-4;const mx=(L1+L2)*.995;dx/=d;dy/=d;dz/=d;if(d>mx)d=mx;const mn=Math.abs(L1-L2)+.03;if(d<mn)d=mn
    let k=px*dx+py*dy+pz*dz;px-=dx*k;py-=dy*k;pz-=dz*k;let n=Math.hypot(px,py,pz);if(n<1e-4){px=0;py=-1;pz=0;n=1}px/=n;py/=n;pz/=n
    const a=(L1*L1-L2*L2+d*d)/(2*d),b=Math.sqrt(Math.max(0,L1*L1-a*a)),ex=dx*a+px*b,ey=dy*a+py*b,ez=dz*a+pz*b
    J[l*3]=sx+ex;J[l*3+1]=sy+ey;J[l*3+2]=sz+ez;J[h*3]=sx+dx*d;J[h*3+1]=sy+dy*d;J[h*3+2]=sz+dz*d
    const f=(i,vx,vy,vz)=>{const L=side/Math.hypot(vx,vy,vz);vx*=L;vy*=L;vz*=L;let zx=-px,zy=-py,zz=-pz;const c=zx*vx+zy*vy+zz*vz;zx-=vx*c;zy-=vy*c;zz-=vz*c;const m=Math.hypot(zx,zy,zz)||1;zx/=m;zy/=m;zz/=m;this.setR(i,mat2q(vx,vy,vz,zy*vz-zz*vy,zz*vx-zx*vz,zx*vy-zy*vx,zx,zy,zz))}
    f(u,ex,ey,ez);f(l,dx*d-ex,dy*d-ey,dz*d-ez);if(hq)this.setR(h,hq);else this.setR(h,[...this.R.subarray(l*4,l*4+4)])}
}
// ---------------------------------------------------------------- motion helpers
export const angd=(a,b)=>{let d=(b-a)%6.2831853;if(d>Math.PI)d-=6.2831853;if(d<-Math.PI)d+=6.2831853;return d}
// damped spring toward a target; w = stiffness in rad/s, z = damping (1 settles without overshoot)
export class Spring{constructor(w=20,z=.6){this.w=w;this.z=z;this.x=0;this.v=0}
  step(dt,to=0){let n=Math.max(1,Math.ceil(dt*this.w*1.6));const h=dt/n;while(n--){this.v+=(this.w*this.w*(to-this.x)-2*this.z*this.w*this.v)*h;this.x+=this.v*h}return this.x}
  zero(){this.x=this.v=0}}
// yaw spring that takes the short way round
export class YawSpring extends Spring{step(dt,to){const t=this.x+angd(this.x,to);super.step(dt,t);this.x=angd(0,this.x);return this.x}}
// hides a jump: capture the last value when something switches, fade the difference out
export class Ease{constructor(n,T=.18){this.off=new Float32Array(n);this.last=new Float32Array(n);this.t=0;this.T=T;this.has=false}
  start(T=.18){if(this.has){this.go=true;this.T=T}}
  apply(v,dt){const n=this.off.length;if(this.go){this.go=false;let s=1;if(n===4){let d=0;for(let i=0;i<4;i++)d+=this.last[i]*v[i];s=d<0?-1:1}for(let i=0;i<n;i++)this.off[i]=this.last[i]*s-v[i];this.t=this.T}
    if(this.t>0){this.t-=dt;let k=Math.max(0,this.t/this.T);k=k*k*(3-2*k);for(let i=0;i<n;i++)v[i]+=this.off[i]*k;if(n===4){const l=1/Math.hypot(v[0],v[1],v[2],v[3]);for(let i=0;i<4;i++)v[i]*=l}}
    for(let i=0;i<n;i++)this.last[i]=v[i];this.has=true;return v}}
// Where each foot carries weight in a looping clip. Phase 0 is the middle of a left step, .5 the middle of a right one,
// so clips of any length can be mixed without the legs crossing.
export function gait(c,ch){if(c.gait)return c.gait;const n=c.frames,sk=new Skel(ch),P=new Pose(),sp=c.speed||.01,dx=c.vx/sp,dz=c.vz/sp,f=[[],[]],h=[[],[]];for(let i=0;i<n;i++){sample(c,i/c.fps,true,P);sk.fk(P,0,0,0,0);const J=sk.J;for(const[k,a]of[[0,48],[1,57]]){f[k].push(((J[a]-J[0])*dx+(J[a+2]-J[2])*dz)/ch.hip);h[k].push(J[a+1])}}
  const runs=k=>{const m=Math.min(...h[k]),on=f[k].map((_,i)=>h[k][i]<m+.05&&(f[k][(i+1)%n]-f[k][(i-1+n)%n])*c.fps/2<-sp*.35);let s=0;while(s<n&&on[s])s++;if(s===n)return[0];const out=[];let a=-1;for(let q=0;q<=n;q++){const i=(s+q)%n;if(on[i]&&q<n){if(a<0)a=q}else if(a>=0){if(q-a>2)out.push((s+(a+q-1)/2)%n);a=-1}}return out.sort((x,y)=>x-y)}
  const L=runs(0),R=runs(1);let key=[];if(L.length!==R.length||!L.length)key=[[0,0],[n/2,.5]];else{const l0=L[0];L.forEach((t,i)=>{key.push([t,i]);const r=R.map(x=>x<=t?x+n:x).sort((a,b)=>a-b)[0];key.push([r>=l0+n?r-n:r,i+.5])});key.sort((a,b)=>a[0]-b[0]);const base=key[0][1];key=key.map(([t],i)=>[t,base%1+i*.5])}
  const cyc=key.length/2;key.push([key[0][0]+n,key[0][1]+cyc]);return c.gait={key,cyc,stride:sp*c.dur/cyc}}
// clip time for a phase
export function atPhase(c,p){const{key,cyc}=c.gait,a=key[0][1];p=a+(((p-a)%cyc)+cyc)%cyc;let i=0;while(i<key.length-2&&p>=key[i+1][1])i++;const[t0,p0]=key[i],[t1,p1]=key[i+1];return(t0+(t1-t0)*(p-p0)/(p1-p0))/c.fps}
export function phaseAt(c,t){const{key,cyc}=c.gait,n=c.frames,a=key[0][0];t=a+((t*c.fps-a)%n+n)%n;let i=0;while(i<key.length-2&&t>=key[i+1][0])i++;const[t0,p0]=key[i],[t1,p1]=key[i+1];return(p0+(p1-p0)*(t-t0)/(t1-t0))%cyc}
// Keeps feet where they were put down. Walking: a planted foot is pinned until the clip lifts it. Standing: feet stay
// put while the body turns or settles, and take a real step when they have been left behind.
export class Feet{
  constructor(){this.f=[0,1].map(()=>({on:false,x:0,z:0,a:0,ox:0,oz:0,oa:0,g:0,st:-1,sx:0,sz:0,sa:0,lift:0}));this.drop=0}
  release(){for(const f of this.f){f.on=false;f.ox=f.oz=f.oa=0;f.st=-1}}
  solve(sk,dt,x,y,z,yaw,v,ground,low,o={}){const J=sk.J,F=this.f,idle=v<(o.idle??.22);let need=0;const gh=[0,0];
    for(let i=0;i<2;i++){const f=F[i],a=(i?19:16)*3;if(o.skip>>>i&1){f.on=false;f.ox=f.oz=f.oa=0;continue}const g=ground(J[a],J[a+2])-y;f.g+=(cl_(g,-.4,.4)-f.g)*Math.min(1,16*dt);gh[i]=f.g;if(f.g<need)need=f.g}
    this.drop+=(need-this.drop)*Math.min(1,14*dt);if(this.drop<-.004)for(let i=1;i<60;i+=3)J[i]+=this.drop
    for(let i=0;i<2;i++){if(o.skip>>>i&1)continue;const f=F[i],u=i?17:14,a=(u+2)*3,ax=J[a],ay=J[a+1]-this.drop,az=J[a+2];let tx=ax,tz=az,ta=yaw,up=0;const h=ay-y
      if(idle){if(!f.on&&f.st<0){f.on=true;f.x=ax+f.ox;f.z=az+f.oz;f.a=yaw+f.oa;f.ox=f.oz=f.oa=0}
        const ex=ax-f.x,ez=az-f.z,e=Math.hypot(ex,ez),da=Math.abs(angd(f.a,yaw)),q=F[1-i];if(f.st<0&&(e>.1||da>.55)&&(q.st<0||q.st>.7)&&!(q.st<0&&this.pri(sk,i,yaw)>e+da*.2+.02)){f.st=0;f.sx=f.x;f.sz=f.z;f.sa=f.a;f.lift=Math.min(.13,.045+e*.16+da*.03)}
        if(f.st>=0){f.st+=dt/(o.step||.24);const k=Math.min(1,f.st),s=k*k*(3-2*k);tx=f.sx+(ax-f.sx)*s;tz=f.sz+(az-f.sz)*s;ta=f.sa+angd(f.sa,yaw)*s;up=Math.sin(k*Math.PI)*f.lift;f.x=tx;f.z=tz;f.a=ta;if(k>=1){f.st=-1;f.on=true;if(this.onStep)this.onStep(i,tx,tz)}}else{tx=f.x;tz=f.z;ta=f.a}}
      else{if(f.st>=0){f.st=-1;f.on=false;f.ox=f.x-ax;f.oz=f.z-az;f.oa=angd(yaw,f.a)}
        const stance=h<low;if(stance&&!f.on){f.on=true;f.x=ax+f.ox;f.z=az+f.oz;f.a=yaw+f.oa}
        if(f.on){const ex=f.x-ax,ez=f.z-az,m=.1+Math.min(.12,v*.04);if(!stance||ex*ex+ez*ez>m*m||Math.abs(angd(yaw,f.a))>.8){f.on=false;f.ox=ex;f.oz=ez;f.oa=angd(yaw,f.a)}}
        if(f.on){tx=f.x;tz=f.z;ta=f.a;f.ox=f.x-ax;f.oz=f.z-az;f.oa=angd(yaw,f.a)}else{const k=Math.exp(-13*dt);f.ox*=k;f.oz*=k;f.oa*=k;tx=ax+f.ox;tz=az+f.oz;ta=yaw+f.oa}}
      sk.leg(u,tx,ay+gh[i]+up,tz,angd(yaw,ta))}}
  pri(sk,i,yaw){const f=this.f[1-i],a=((1-i)?19:16)*3;return Math.hypot(sk.J[a]-f.x,sk.J[a+2]-f.z)+Math.abs(angd(f.a,yaw))*.2}
}
const cl_=(x,a,b)=>x<a?a:x>b?b:x
export function qrot(q,x,y,z){const tx=2*(q[1]*z-q[2]*y),ty=2*(q[2]*x-q[0]*z),tz=2*(q[0]*y-q[1]*x);return[x+q[3]*tx+q[1]*tz-q[2]*ty,y+q[3]*ty+q[2]*tx-q[0]*tz,z+q[3]*tz+q[0]*ty-q[1]*tx]}
export const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]
export const qaxis=(x,y,z,a)=>{const s=Math.sin(a/2);return[x*s,y*s,z*s,Math.cos(a/2)]}
// columns X,Y,Z -> quaternion
export function mat2q(xx,xy,xz,yx,yy,yz,zx,zy,zz){const t=xx+yy+zz;let x,y,z,w,s;if(t>0){s=Math.sqrt(t+1)*2;w=s/4;x=(yz-zy)/s;y=(zx-xz)/s;z=(xy-yx)/s}else if(xx>yy&&xx>zz){s=Math.sqrt(1+xx-yy-zz)*2;w=(yz-zy)/s;x=s/4;y=(yx+xy)/s;z=(zx+xz)/s}else if(yy>zz){s=Math.sqrt(1+yy-xx-zz)*2;w=(zx-xz)/s;x=(yx+xy)/s;y=s/4;z=(zy+yz)/s}else{s=Math.sqrt(1+zz-xx-yy)*2;w=(xy-yx)/s;x=(zx+xz)/s;y=(zy+yz)/s;z=s/4}return[x,y,z,w]}
// shortest rotation taking a to b (unit vectors), applied on top of q
export function swing(q,ax,ay,az,bx,by,bz){let x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,w=1+ax*bx+ay*by+az*bz;if(w<1e-4){x=0;y=az;z=-ay;w=0;if(Math.abs(y)+Math.abs(z)<1e-3){x=az;y=0;z=-ax}}const l=1/Math.hypot(x,y,z,w);return qmul([x*l,y*l,z*l,w*l],q)}
