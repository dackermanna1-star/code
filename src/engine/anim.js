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
  // side 1 = left (+X), -1 = right. target wrist position, pole = where the elbow points, hq = world rotation of the hand
  arm(side,tx,ty,tz,px,py,pz,hq){const u=side>0?7:11,l=u+1,h=u+2,{J,ch}=this,s=u*3;let L1=ch.len[l],L2=ch.len[h],sx=J[s],sy=J[s+1],sz=J[s+2],dx=tx-sx,dy=ty-sy,dz=tz-sz,d=Math.hypot(dx,dy,dz)||1e-4;const mx=(L1+L2)*.995;dx/=d;dy/=d;dz/=d;if(d>mx)d=mx;const mn=Math.abs(L1-L2)+.03;if(d<mn)d=mn
    let k=px*dx+py*dy+pz*dz;px-=dx*k;py-=dy*k;pz-=dz*k;let n=Math.hypot(px,py,pz);if(n<1e-4){px=0;py=-1;pz=0;n=1}px/=n;py/=n;pz/=n
    const a=(L1*L1-L2*L2+d*d)/(2*d),b=Math.sqrt(Math.max(0,L1*L1-a*a)),ex=dx*a+px*b,ey=dy*a+py*b,ez=dz*a+pz*b
    J[l*3]=sx+ex;J[l*3+1]=sy+ey;J[l*3+2]=sz+ez;J[h*3]=sx+dx*d;J[h*3+1]=sy+dy*d;J[h*3+2]=sz+dz*d
    const f=(i,vx,vy,vz)=>{const L=side/Math.hypot(vx,vy,vz);vx*=L;vy*=L;vz*=L;let zx=-px,zy=-py,zz=-pz;const c=zx*vx+zy*vy+zz*vz;zx-=vx*c;zy-=vy*c;zz-=vz*c;const m=Math.hypot(zx,zy,zz)||1;zx/=m;zy/=m;zz/=m;this.setR(i,mat2q(vx,vy,vz,zy*vz-zz*vy,zz*vx-zx*vz,zx*vy-zy*vx,zx,zy,zz))}
    f(u,ex,ey,ez);f(l,dx*d-ex,dy*d-ey,dz*d-ez);if(hq)this.setR(h,hq);else this.setR(h,[...this.R.subarray(l*4,l*4+4)])}
}
export function qrot(q,x,y,z){const tx=2*(q[1]*z-q[2]*y),ty=2*(q[2]*x-q[0]*z),tz=2*(q[0]*y-q[1]*x);return[x+q[3]*tx+q[1]*tz-q[2]*ty,y+q[3]*ty+q[2]*tx-q[0]*tz,z+q[3]*tz+q[0]*ty-q[1]*tx]}
export const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]
export const qaxis=(x,y,z,a)=>{const s=Math.sin(a/2);return[x*s,y*s,z*s,Math.cos(a/2)]}
// columns X,Y,Z -> quaternion
export function mat2q(xx,xy,xz,yx,yy,yz,zx,zy,zz){const t=xx+yy+zz;let x,y,z,w,s;if(t>0){s=Math.sqrt(t+1)*2;w=s/4;x=(yz-zy)/s;y=(zx-xz)/s;z=(xy-yx)/s}else if(xx>yy&&xx>zz){s=Math.sqrt(1+xx-yy-zz)*2;w=(yz-zy)/s;x=s/4;y=(yx+xy)/s;z=(zx+xz)/s}else if(yy>zz){s=Math.sqrt(1+yy-xx-zz)*2;w=(zx-xz)/s;x=(yx+xy)/s;y=s/4;z=(zy+yz)/s}else{s=Math.sqrt(1+zz-xx-yy)*2;w=(xy-yx)/s;x=(zx+xz)/s;y=(zy+yz)/s;z=s/4}return[x,y,z,w]}
// shortest rotation taking a to b (unit vectors), applied on top of q
export function swing(q,ax,ay,az,bx,by,bz){let x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,w=1+ax*bx+ay*by+az*bz;if(w<1e-4){x=0;y=az;z=-ay;w=0;if(Math.abs(y)+Math.abs(z)<1e-3){x=az;y=0;z=-ax}}const l=1/Math.hypot(x,y,z,w);return qmul([x*l,y*l,z*l,w*l],q)}
