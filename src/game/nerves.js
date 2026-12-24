// What a body tries to do with its muscles. A person who is hit does not simply go limp: the hips sway back over the
// feet, a leg shoots out to where the weight is heading, arms windmill, a hand goes to the wound, and when the step comes
// too late the arms reach for the ground. Everything here works through forces a body really has: legs that can only push
// against ground they are standing on, joints with a limited torque, and strength that drains away as it dies.
import {qrot,qmul,mat2q,angd} from '../engine/anim.js'
import {SEG,NS,PEL,ABD,CHE,HEA,UARM,FARM,THI,SHI,FOO,BOX,conj,crs,nrm} from './ragdoll.js'
const cl=(x,a,b)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)},rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),G=9.81
const qx=a=>[Math.sin(a/2),0,0,Math.cos(a/2)],qy=a=>[0,Math.sin(a/2),0,Math.cos(a/2)],qz=a=>[0,0,Math.sin(a/2),Math.cos(a/2)],ID=[0,0,0,1]
const eul=(x,y=0,z=0)=>qmul(qy(y),qmul(qx(x),qz(z)))
// muscle damping by segment
const KD=[0,14,14,8,13,13,13,13,10,10,12,10,10,12]
export class Nerves{
  // o.dead: seconds until the legs give out (0 = never), o.power 0..1, o.drunk: how badly the feet are placed
  constructor(r,o={}){this.r=r;r.nv=this;this.t=0;this.power=o.power??1;this.drunk=o.drunk??.6;this.die=o.die||null;this.awake=true;this.mode='stand';this.mt=0;this.push=true;this.leg=[1,1];this.arm=[1,1];this.shock=0;this.lean=[0,0];this.fold=0;this.spin=0;this.drift=[0,0];this.steps=0;this.load=-1;this.clutch=null;this.ok=0;this.fail=0;this.F=[{st:0,t:0,T:1,x0:0,z0:0,x:0,z:0,y0:0,hi:.1},{st:0,t:0,T:1,x0:0,z0:0,x:0,z:0,y0:0,hi:.1}]
    const ch=r.sk.ch;this.L1=ch.len[15];this.L2=ch.len[16];this.L=this.L1+this.L2;this.A1=ch.len[8];this.A2=ch.len[9];this.hip=[0,1].map(i=>{const b=i?17:14;return[ch.off[b*3]-r.C[0][0],ch.off[b*3+1]-r.C[0][1],ch.off[b*3+2]-r.C[0][2]]});this.sho=[0,1].map(i=>{const a=i?10:6,b=i?11:7;return[ch.off[a*3]+ch.off[b*3]-r.C[2][0],ch.off[a*3+1]+ch.off[b*3+1]-r.C[2][1],ch.off[a*3+2]+ch.off[b*3+2]-r.C[2][2]]})
    this.M=0;for(let i=0;i<NS;i++)if(r.on[i])this.M+=1/r.im[i];this.c=[0,0,0];this.v=[0,0,0];this.xi=[0,0];this.qT=[ID,ID,ID];this.upK=1;this.seed=rnd(100);this.nx=0;this.fear=0;this.ready=null;this.mt2=0;this.sp=0;this.wild=0;this.gt=[null,null];const f=qrot(r.q(0),0,0,1);this.yaw=Math.atan2(f[0],f[2]);this.com();this.gy=this.ground();this.lost()
    // the feet start where the animation had them: whichever is lower carries the weight
    const y=[0,1].map(i=>r.on[FOO[i]]?r.P[FOO[i]*3+1]:9);for(let i=0;i<2;i++){const g=this.r.env.ground(r.P[FOO[i]*3],r.P[FOO[i]*3+2]);if(r.on[FOO[i]]&&y[i]-g<r.ah+.03||y[i]<=y[1-i])r.ct[FOO[i]]=r.t;else this.swing(i,.16)}}
  lost(){const r=this.r;for(let i=0;i<2;i++){if(!r.on[FOO[i]]||!r.on[SHI[i]]||!r.on[THI[i]])this.leg[i]=0;if(!r.on[FARM[i]]||!r.on[UARM[i]])this.arm[i]=0}if(!r.on[0]||!r.on[2]||!r.on[1]||!r.on[3]&&this.power){this.power=0;this.sleep()}}
  sleep(T=.3){this.awake=false;this.push=false;const r=this.r;for(const j of r.jt)j.k=j.m=j.d=0;if(T>0&&this.st>.04)r.tone(Math.min(.3,.35*this.st+.05),T);this.mode='limp'}
  ground(){return this.r.env.ground(this.c[0],this.c[2])}
  com(){const{P,V,im,on}=this.r,c=this.c,v=this.v;let x=0,y=0,z=0,a=0,b=0,d=0;for(let i=0;i<NS;i++){if(!on[i])continue;const m=1/im[i],n=i*3;x+=P[n]*m;y+=P[n+1]*m;z+=P[n+2]*m;a+=V[n]*m;b+=V[n+1]*m;d+=V[n+2]*m}const k=1/this.M;c[0]=x*k;c[1]=y*k;c[2]=z*k;v[0]=a*k;v[1]=b*k;v[2]=d*k}
  // ------------------------------------------------------------ things that happen to the body
  // a blow: knocks the wind out for a moment, may take a leg away, brings a hand to the wound
  shot(seg,x,y,z,dx,dz,J){const r=this.r,k=cl(J/45,.1,1.6);this.shock=Math.min(1,this.shock+k*.75);this.lean[0]+=dx*k*.28;this.lean[1]+=dz*k*.28;if(seg===ABD||seg===PEL)this.fold=Math.min(1,this.fold+.35+k*.5);if(seg>=0&&seg<8&&x!==undefined){const a=((x-r.P[6])*-dz+(z-r.P[8])*dx);this.spin+=cl(a*(seg>3?7:9),-1.3,1.3)*Math.min(1.4,k*1.5)}for(let i=0;i<2;i++){if(seg===THI[i]||seg===SHI[i]||seg===FOO[i])this.leg[i]=Math.min(this.leg[i],seg===THI[i]?.12:.05);if(seg===UARM[i]||seg===FARM[i])this.arm[i]=Math.min(this.arm[i],.1)}
    if(seg>=0&&(seg<4&&rnd()<.75||seg>7&&rnd()<.4)){const q=conj(r.q(seg)),n=seg*3,l=qrot(q,x-r.P[n],y-r.P[n+1],z-r.P[n+2]);const s=qrot(conj(r.q(2)),x-r.P[6],0,z-r.P[8])[0];let a=s>0?0:1;if(Math.abs(s)<.08)a=rnd()<.5?0:1;if(this.arm[a]<.4)a=1-a;this.clutch={seg,l,a,t:rnd(1.2,3.2),both:seg<3&&rnd()<.35}}}
  // concussion: nothing answers for a moment
  stun(t){this.shock=1;this.out=Math.max(this.out||0,t)}
  // legs, trunk and arms fail one after the other
  dying(a,b,c){this.die={t:this.t,legs:a,trunk:b,arms:c};this.wk=rnd()<.8?1:-1}
  // ------------------------------------------------------------ one frame of decisions
  plan(dt){const r=this.r,{P,V,on}=r;this.t+=dt;this.mt+=dt;this.com();const c=this.c,v=this.v,g=this.gy=this.ground();const f=qrot(r.q(0),0,0,1),up=qrot(r.q(0),0,1,0),ut=qrot(r.q(2),0,1,0),ft=qrot(r.q(2),0,0,1);this.up=ut[1];if(up[1]>.5)this.yaw+=angd(this.yaw,Math.atan2(f[0],f[2]))*Math.min(1,4*dt)
    this.shock=Math.max(0,this.shock-dt*2.6);if(this.out>0)this.out-=dt;const e4=Math.exp(-2.6*dt);this.lean[0]*=e4;this.lean[1]*=e4;this.fold*=Math.exp(-1.15*dt);this.yaw+=this.spin*4.2*dt;this.spin*=Math.exp(-4.2*dt);for(let i=0;i<2;i++){if(this.leg[i]>0&&this.leg[i]<1)this.leg[i]=Math.min(1,this.leg[i]+dt*(this.leg[i]<.4?.32:.9));if(this.arm[i]>0&&this.arm[i]<1)this.arm[i]=Math.min(1,this.arm[i]+dt*.5)}
    // strength left in each part
    let sl=this.power,st=this.power,sa=this.power;if(this.die){const a=this.t-this.die.t,d=this.die;sl*=1-ss(d.legs*.45,d.legs,a);st*=1-ss(d.trunk*.5,d.trunk,a);sa*=1-ss(d.arms*.5,d.arms,a);if(a>Math.max(d.arms,d.trunk)){this.sleep();return}}const w=this.out>0?.06:1-.55*this.shock;this.sl=sl*w;this.st=st*w;this.sa=sa*(this.out>0?.15:1-.3*this.shock)
    for(const j of r.jt){j.k=j.m=0;j.d=0}
    const foot=[0,1].map(i=>on[FOO[i]]&&r.t-r.ct[FOO[i]]<.035);this.foot=foot;const body=Math.max(r.ct[0],r.ct[1],r.ct[2],r.ct[3]),knees=Math.max(r.ct[SHI[0]],r.ct[SHI[1]]),any=Math.max(body,knees,...r.ct);const ph=P[1]-g,sp=this.sp=Math.hypot(v[0],v[2]);this.ph=ph
    const to=m=>{if(this.mode!==m){this.mode=m;this.mt=0;this.gt[0]=this.gt[1]=null}}
    const m=this.mode;this.push=true
    if(m==='stand'){const w=Math.sqrt(G/Math.max(.35,c[1]-g));this.w=w;this.xi[0]=c[0]+v[0]/w;this.xi[1]=c[2]+v[2]/w;this.balance(dt,foot,sp)
      const back=ut[0]*f[0]+ut[2]*f[2]<0,bad=up[1]<.5||ut[1]<(back?.62:.4)||ph<this.L*(back&&sp>.9?.62:.5)||this.gap>this.L*1.05&&this.up<.8||this.leg[0]+this.leg[1]<.05;this.fail=bad?this.fail+dt:Math.max(0,this.fail-dt*2);if(this.fail>.05||this.die&&knees>r.t-.04&&ut[1]>.6&&sl<.7*this.power){if(sl<.75*this.power&&ut[1]>.72&&sp<1.3&&st>.3)to('kneel');else if(this.fail>.05)to('fall')}else if(!foot[0]&&!foot[1]&&r.t-any>.16&&(ph>this.L*1.12||Math.abs(v[1])>1.6))to('air')}
    else if(m==='kneel'){if(ut[1]<.6||st<.42*this.power||this.mt>2.2||sp>1.6)to('fall')}
    else if(m==='air'){if(r.t-any<.03||this.mt>2.5){if(up[1]>.8&&ut[1]>.7&&(foot[0]||foot[1])&&sp<3.2&&ph>this.L*.6){to('stand');this.F[0].st=this.F[1].st=0}else to('fall')}}
    else if(m==='fall'){if(r.t-body<.05&&Math.hypot(...v)<1.1&&this.mt>.12)to('down');else if(r.t-any>.2&&v[1]>-2&&ph>this.L*.95&&this.mt>.25)to('air')}
    else if(m==='down'){if(r.t-any>.25)to('fall')}
    const M=this.mode;if(M==='stand')this.standing(dt,foot,sp);else if(M==='kneel')this.kneeling(dt);else if(M==='air')this.airborne(dt);else if(M==='fall')this.falling(dt,sp);else this.grounded(dt)
    // sway: muscles are never perfectly still
    if(M!=='down'){const a=this.t*2.1+this.seed;this.head(M==='fall'||M==='air'?null:this.yaw+.22*Math.sin(a*.7),M==='stand'||M==='kneel'?.12*Math.sin(a)+.25*this.shock:0)}}
  // ------------------------------------------------------------ balance: where is the weight heading, and is there a foot under it?
  side(i){const s=i?-1:1;return[Math.cos(this.yaw)*s,-Math.sin(this.yaw)*s]}
  swing(i,T){const r=this.r,n=FOO[i]*3,F=this.F[i];F.st=1;F.t=0;F.T=T;F.x0=F.x=r.P[n];F.z0=F.z=r.P[n+2];F.y0=r.P[n+1];F.hi=.06;F.set=false;F.nx=rnd(-1,1);F.nz=rnd(-1,1)}
  aim(i,rest){ // where foot i has to land so that the weight comes to rest over it
    const r=this.r,F=this.F[i],o=FOO[1-i]*3,x=this.xi,w=this.w;let px=r.P[o],pz=r.P[o+2];if(this.leg[1-i]<=0||!this.foot[1-i]&&!this.F[1-i].st&&this.r.t-r.ct[FOO[1-i]]>.2){px=this.c[0]-this.v[0]*.05;pz=this.c[2]-this.v[2]*.05}let dx=x[0]-px,dz=x[1]-pz;const l=Math.hypot(dx,dz)||1e-3,lim=Math.min(l,.11)/l,cx=px+dx*lim*.7,cz=pz+dz*lim*.7,g=Math.exp(w*Math.min(rest,.36));let tx=cx+(x[0]-cx)*g,tz=cz+(x[1]-cz)*g;const s=this.side(i),b=.085*r.s*(r.k>1?1.3:1),sp=Math.hypot(this.v[0],this.v[2]);tx+=s[0]*b;tz+=s[1]*b;if(sp>.15){tx+=this.v[0]/sp*.05;tz+=this.v[2]/sp*.05}
    if(this.die&&this.wk>0){const k=.16*Math.min(1,(this.t-this.die.t)/this.die.legs*1.4);tx-=Math.sin(this.yaw)*k;tz-=Math.cos(this.yaw)*k}const N=.085*this.drunk;tx+=F.nx*N;tz+=F.nz*N
    // do not cross the other leg: slide past it instead
    const ex=tx-px,ez=tz-pz,e=ex*s[0]+ez*s[1],mn=.13*r.s;if(e<mn){tx+=s[0]*(mn-e);tz+=s[1]*(mn-e)}
    // no further than the leg reaches from where the hips will be
    const hx=this.c[0]+this.v[0]*rest+s[0]*.1,hz=this.c[2]+this.v[2]*rest+s[1]*.1,qx_=tx-hx,qz_=tz-hz,q=Math.hypot(qx_,qz_),R=this.L*.72;if(q>R){tx=hx+qx_*R/q;tz=hz+qz_*R/q}F.want=q;return[tx,tz]}
  balance(dt,foot,sp){const r=this.r,F=this.F,P=r.P,x=this.xi;const st=[0,1].map(i=>F[i].st===0&&foot[i]);
    // distance from the point the weight is heading for to the feet that are down
    const n0=FOO[0]*3,n1=FOO[1]*3;let nx,nz;if(st[0]&&st[1]){const ax=P[n0],az=P[n0+2],bx=P[n1]-ax,bz=P[n1+2]-az,bb=bx*bx+bz*bz||1e-6,t=cl(((x[0]-ax)*bx+(x[1]-az)*bz)/bb,0,1);nx=ax+bx*t;nz=az+bz*t;this.lam=1-t;this.wide=Math.sqrt(bb)}else if(st[0]||st[1]){const n=st[0]?n0:n1;nx=P[n];nz=P[n+2];this.lam=st[0]?1:0}else{nx=this.c[0];nz=this.c[2]}
    const d=this.gap=Math.hypot(x[0]-nx,x[1]-nz),busy=F[0].st||F[1].st;
    for(let i=0;i<2;i++){const f=F[i];if(!f.st)continue;f.t+=dt;const rest=Math.max(0,f.T-f.t),a=this.aim(i,rest),k=f.set?Math.min(1,14*dt):1;if(f.t<f.T*.8||!f.set){f.x+=(a[0]-f.x)*k;f.z+=(a[1]-f.z)*k;f.set=true;const l=Math.hypot(f.x-f.x0,f.z-f.z0);f.hi=(.035+.13*Math.min(1,l/.6))*r.s*(1-.45*this.drunk*Math.abs(f.nx))}
      if(f.t>f.T*.6&&foot[i]||f.t>f.T*1.45){f.st=0;this.steps++;this.last=i;if(this.onStep)this.onStep(i,P[FOO[i]*3],P[FOO[i]*3+2],sp)}}
    // step when the weight has left the feet, or to undo a bad stance
    const late=busy&&!(F[0].st&&F[1].st)&&sp>1.5&&(i=>F[i].t>F[i].T*.85&&P[FOO[i]*3+1]-this.gy<r.ah+.02)(F[0].st?0:1);if((!busy||late)&&this.t>.03){let wide=st[0]&&st[1]&&this.wide>.5*this.L&&sp<.8&&d<.12;
      // feet too far apart: put the weight on one before the other can come in
      if(wide){if(this.load<0)this.lt=0;this.lt+=dt;if(this.load<0)this.load=this.leg[0]<.5?1:this.leg[1]<.5?0:this.lam>.5?0:1;const n=FOO[this.load]*3;if(Math.hypot(x[0]-P[n],x[1]-P[n+2])<.12*r.s||this.lt>.4){this.swing(1-this.load,.26);this.load=-1}wide=false;if(this.load<0)return}else this.load=-1;
      const thr=(sp>.5?.05:.085)*r.s;if(d>thr||!st[0]&&!st[1]&&this.ph<this.L*1.08||!(st[0]||F[0].st)&&this.leg[0]>0||!(st[1]||F[1].st)&&this.leg[1]>0){let best=-1,bc=1e9;for(let i=0;i<2;i++){if(F[i].st||this.leg[i]<=.03)continue;const s=this.side(i),n=FOO[i]*3,ux=x[0]-nx,uz=x[1]-nz,l=Math.hypot(ux,uz)||1;
          // the foot that is furthest behind, that carries the least, and does not have to cross over
          let cst=(P[n]*ux+P[n+2]*uz)/l-(this.c[0]*ux+this.c[2]*uz)/l;cst-=.42*(ux*s[0]+uz*s[1])/l;cst+=.35*(st[i]?(i?1-this.lam:this.lam):-.6);cst+=.8*(1-this.leg[1-i]);if(this.last===i)cst+=.16;if(!st[i])cst-=.5;if(cst<bc){bc=cst;best=i}}
        if(best>=0)this.swing(best,cl(.36-.34*d-.03*sp,.17,.36)*Math.sqrt(this.L/.88)*(1+.25*this.shock))}}
    // steady again?
    const calm=!F[0].st&&!F[1].st&&st[0]&&st[1]&&d<.1&&sp<.45&&this.up>.9&&this.shock<.15;this.ok=calm?this.ok+dt:0}
  // forces that act through the legs and trunk, once per sub-step
  force(h){const r=this.r,{P,V,W,im,ii,on}=r,m=this.mode;if(m==='air'||m==='down'||m==='limp')return;this.com();const c=this.c,v=this.v,F=this.F;
    if(m==='stand'||m==='fall'&&this.mt<.35){const k0=m==='fall'?.35:1,g=this.gy,z=Math.max(.3,c[1]-g),w=Math.sqrt(G/z),x=c[0]+v[0]/w,y=c[2]+v[2]/w;let l0=this.F[0].st||!this.foot[0]?0:1,l1=this.F[1].st||!this.foot[1]?0:1;const n0=FOO[0]*3,n1=FOO[1]*3;if(l0&&l1){const ax=P[n0],az=P[n0+2],bx=P[n1]-ax,bz=P[n1+2]-az,bb=bx*bx+bz*bz||1e-6;let t=((x-ax)*bx+(y-az)*bz)/bb;t=this.load<0?cl(t+(t-.5)*.5,0,1):cl(t+1.4*(t-this.load),0,1);l0=1-t;l1=t}
      if(l0+l1>0){const wz=13,Fy=Math.max(0,this.M*(G+wz*wz*(this.hs-(P[1]-g))-1.5*wz*V[1]));for(let i=0;i<2;i++){const l=i?l1:l0;if(l<=0)continue;const n=i?n1:n0,f=Math.min(l*Fy,1.6*this.M*G*this.sl*this.leg[i]*k0);
          // the pressure under the sole can only move as far as the sole reaches
          const s=Math.sin(this.yaw),q=Math.cos(this.yaw);let ex=x+.45*(x-P[n])+this.drift[0]-P[n],ez=y+.45*(y-P[n+2])+this.drift[1]-P[n+2];let a=ex*s+ez*q,b=ex*q-ez*s;a=cl(a,-.085,.12)*r.s;b=cl(b,-.045,.045)*r.s;if(m==='fall')a=b=0;const px=P[n]+a*s+b*q,pz=P[n+2]+a*q-b*s;let tx=(c[0]-px)/z,tz=(c[2]-pz)/z;const t=Math.hypot(tx,tz);if(t>.8){tx*=.8/t;tz*=.8/t}const I=f*h,u=.55*Math.min(1,this.st*1.3),e=1-u;V[0]+=I*tx*im[0]*e;V[1]+=I*im[0];V[2]+=I*tz*im[0]*e;V[6]+=I*tx*im[2]*u;V[8]+=I*tz*im[2]*u;V[n]-=I*tx*im[FOO[i]];V[n+1]-=I*im[FOO[i]];V[n+2]-=I*tz*im[FOO[i]]}}
      // swinging leg: thrown at the spot, the hips feel the reaction
      if(m==='stand')for(let i=0;i<2;i++){const f=F[i];if(!f.st||this.leg[i]<=0)continue;const b=FOO[i],n=b*3,s=cl(f.t/f.T,0,1),e=s*s*(3-2*s),de=6*s*(1-s)/f.T,gx=f.x0+(f.x-f.x0)*e,gz=f.z0+(f.z-f.z0)*e,gr=this.gy+r.ah-.03*r.s,gy=gr+(f.y0-gr)*(1-e)+Math.sin(s*Math.PI)*f.hi-(s>=1?.05:0),kp=2600*r.mk,kd=150*r.mk,mx=420*r.mk*this.sl*(.35+.65*this.leg[i]);let ax=kp*(gx-P[n])+kd*((f.x-f.x0)*de-V[n]),ay=kp*(gy-P[n+1])-kd*V[n+1]+30*r.mk,az=kp*(gz-P[n+2])+kd*((f.z-f.z0)*de-V[n+2]);const l=Math.hypot(ax,ay,az);if(l>mx){ax*=mx/l;ay*=mx/l;az*=mx/l}const j=h/(1+kd*h*im[b]*.25);V[n]+=ax*j*im[b];V[n+1]+=ay*j*im[b];V[n+2]+=az*j*im[b];V[0]-=ax*j*im[0];V[1]-=ay*j*im[0];V[2]-=az*j*im[0]}}
    // giving way at the knees tips the hips forward over the toes
    if(m==='stand'&&this.die&&this.wk>0&&this.sl<.62*this.power&&(this.foot[0]||this.foot[1])){const a=2.6*(1-this.sl/(.62*this.power))*h*this.M;V[0]+=Math.sin(this.yaw)*a*im[0]*.6;V[2]+=Math.cos(this.yaw)*a*im[0]*.6;V[6]+=Math.sin(this.yaw)*a*im[2]*.4;V[8]+=Math.cos(this.yaw)*a*im[2]*.4}
    // the trunk rights itself against the standing leg
    const hold=m==='stand'?(this.foot[0]||this.foot[1]?1:.2):m==='kneel'?.8:0;if(hold)for(let i=0;i<3;i++){if(!on[i])continue;const k=this.st*hold*r.mk*r.s;this.turn(i,this.qT[i],h,i===2?520*k:420*k,i===2?46*k:40*k,i===2?200*k:180*k)}}
  // torque on one segment toward a world orientation
  turn(i,q,h,kp,kd,mx){const r=this.r,Q=r.Q,W=r.W,o=i*4,n=i*3;const a=-Q[o],b=-Q[o+1],c=-Q[o+2],d=Q[o+3];let x=q[3]*a+q[0]*d+q[1]*c-q[2]*b,y=q[3]*b-q[0]*c+q[1]*d+q[2]*a,z=q[3]*c+q[0]*b-q[1]*a+q[2]*d,w=q[3]*d-q[0]*a-q[1]*b-q[2]*c;const s=w<0?-2:2;x=x*s*kp;y=y*s*kp;z=z*s*kp;const l=Math.sqrt(x*x+y*y+z*z);if(l>mx){x*=mx/l;y*=mx/l;z*=mx/l}const I=r.ii[i],e=1/(1+kd*h*I);W[n]=(W[n]+x*h*I)*e;W[n+1]=(W[n+1]+y*h*I)*e;W[n+2]=(W[n+2]+z*h*I)*e}
  // ------------------------------------------------------------ muscles
  // pull joint of segment b toward a rotation relative to its parent, k = share of full strength
  set(b,q,k,m=k){const j=this.r.jb[b];if(!j||k<=0)return;j.tq=[-q[0],-q[1],-q[2],q[3]];j.k=j.KP*k;j.m=j.MT*m;j.d=KD[b]*Math.min(1,k*1.5)}
  head(yaw,nod){const r=this.r;if(!r.on[3]||!r.on[2])return;const k=this.st;if(yaw===null)return;const q=qmul(conj(r.q(2)),qmul(qy(yaw),qx(nod)));this.set(3,q,.8*k)}
  // two-bone leg: thigh and shin rotations that put the ankle at x,y,z with the knee toward the pole
  legTo(i,x,y,z,k,toe=0,foot=.6){const r=this.r,q0=r.q(0),h=qrot(q0,...this.hip[i]),H=[r.P[0]+h[0],r.P[1]+h[1],r.P[2]+h[2]];const s=this.side(i),pole=[Math.sin(this.yaw)+s[0]*.18,.05,Math.cos(this.yaw)+s[1]*.18],R=bend(H,[x,y,z],this.L1,this.L2,pole);const qa=mat2q(...R.x1,-R.u[0],-R.u[1],-R.u[2],...R.z1),qb=mat2q(...R.x1,-R.l[0],-R.l[1],-R.l[2],...R.z2);this.set(THI[i],qmul(conj(q0),qa),k);this.set(SHI[i],qmul(conj(qa),qb),k);const w=qmul(qy(this.yaw+(i?-.12:.12)),qx(toe));this.set(FOO[i],qmul(conj(r.q(SHI[i])),w),foot*Math.min(1,k*2))}
  legPose(i,hip,out,knee,k){this.set(THI[i],eul(-hip,0,(i?-1:1)*out),k);this.set(SHI[i],qx(knee),k);this.set(FOO[i],qx(.35),k*.4)}
  // hand to a world point
  hand(i,x,y,z,pole,k){if(this.arm[i]<=0)return;const r=this.r,q2=r.q(2),h=qrot(q2,...this.sho[i]),S=[r.P[6]+h[0],r.P[7]+h[1],r.P[8]+h[2]];
    // hands travel, they do not jump
    const g=this.gt[i];if(g){const e=this.ge;g[0]+=(x-S[0]-g[0])*e;g[1]+=(y-S[1]-g[1])*e;g[2]+=(z-S[2]-g[2])*e;x=S[0]+g[0];y=S[1]+g[1];z=S[2]+g[2]}else{const w=qrot(r.q(FARM[i]),(i?-1:1)*this.A2*.38,0,0),n=FARM[i]*3;this.gt[i]=[r.P[n]+w[0]-S[0],r.P[n+1]+w[1]-S[1],r.P[n+2]+w[2]-S[2]]}
    const R=bend(S,[x,y,z],this.A1,this.A2*1.12,pole),n=i?-1:1,f=(v,p)=>{const X=[v[0]*n,v[1]*n,v[2]*n],Z=[-p[0],-p[1],-p[2]],Y=crs(Z,X);return mat2q(...X,...Y,...Z)},qa=f(R.u,R.p1),qb=f(R.l,R.p2);k*=this.arm[i];this.set(UARM[i],qmul(conj(q2),qa),k);this.set(FARM[i],qmul(conj(qa),qb),k)}
  // is there something solid ahead to lean on?
  prop(ux,uz){let bt=.95*this.A1+this.A2+.12,best=null;const P=this.r.P,x=P[6],y=P[7],z=P[8];for(const b of BOX){if(b.y1<y-.45||b.y0>y||b.hx+b.hz<.12)continue;const dx=x-b.x,dz=z-b.z,ou=dx*b.c-dz*b.s,ov=dx*b.s+dz*b.c,du=ux*b.c-uz*b.s,dv=ux*b.s+uz*b.c;let t0=-1e9,t1=1e9;for(const[o,d,q]of[[ou,du,b.hx],[ov,dv,b.hz]]){if(Math.abs(d)<1e-6){if(Math.abs(o)>q){t0=1e9}continue}let a=(-q-o)/d,e=(q-o)/d;if(a>e)[a,e]=[e,a];if(a>t0)t0=a;if(e<t1)t1=e}if(t0>0&&t0<t1&&t0<bt){bt=t0;best=b}}return best&&{t:bt,y:Math.min(best.y1-.03,y+.02),x:x+ux*bt,z:z+uz*bt}}
  wound(k){const C=this.clutch,r=this.r;if(!C||C.t<=0)return 0;const q=qrot(r.q(C.seg),...C.l),n=C.seg*3,x=r.P[n]+q[0],y=r.P[n+1]+q[1],z=r.P[n+2]+q[2];const o=[Math.sin(this.yaw),0,Math.cos(this.yaw)];for(let i=0;i<2;i++)if(i===C.a||C.both){const s=this.side(i);this.hand(i,x+o[0]*.05,y-(i===C.a?0:.05),z+o[2]*.05,[s[0]*.8-o[0]*.3,-.55,s[1]*.8-o[2]*.3],k)}return C.both?3:1<<C.a}
  // ------------------------------------------------------------ what each state does with the limbs
  standing(dt,foot,sp){const r=this.r,F=this.F,x=this.xi,c=this.c,v=this.v,t=this.t,P=r.P;if(this.clutch)this.clutch.t-=dt;this.ge=1-Math.exp(-13*dt);
    // hips: as high as the legs allow, sinking with exhaustion, shock and speed
    const low=.05+.05*Math.min(1,sp/2)+.10*this.shock+.13*(1-Math.min(this.sl/.9,1));let far=9;for(let i=0;i<2;i++)if(foot[i]&&!F[i].st)far=Math.min(far,Math.hypot(P[FOO[i]*3]-P[0],P[FOO[i]*3+2]-P[2]));const L=this.L*.985;this.hs=r.ah+Math.min(this.L*(1-low),far<L?Math.sqrt(L*L-far*far):this.L*.5)+.012
    // trunk: gives with the blow, then leans back against the fall
    const s=Math.sin(this.yaw),q=Math.cos(this.yaw),ux=x[0]-P[0],uz=x[1]-P[2];let lx=this.lean[0]+cl(ux*.35,-.22,.22)+.03*Math.sin(t*1.9+this.seed),lz=this.lean[1]+cl(uz*.35,-.22,.22)+.03*Math.sin(t*2.3+this.seed*2);const fw=cl(lx*s+lz*q,-.55,.34)+.05+.2*(1-this.st)+.62*this.fold,sd=cl(lx*q-lz*s,-.5,.5),y=qy(this.yaw);this.qT[0]=qmul(y,qmul(qx(fw*.35+.12*this.fold),qz(-sd*.35)));this.qT[1]=qmul(y,qmul(qx(fw*.7),qz(-sd*.7)));this.qT[2]=qmul(y,qmul(qx(fw),qz(-sd)))
    if(this.die){const w=1-Math.min(1,this.sl/(.8*this.power));this.drift[0]=-s*.13*w*this.wk;this.drift[1]=-q*.13*w*this.wk}
    this.set(1,qx(fw*.3),.25*this.st);this.set(2,qx(fw*.3),.25*this.st)
    for(let i=0;i<2;i++){if(this.leg[i]<=0)continue;const n=FOO[i]*3,f=F[i],a=qrot(r.q(FOO[i]),-r.C[FOO[i]][0],-r.C[FOO[i]][1],-r.C[FOO[i]][2]);if(f.st){const u=cl((f.t+dt)/f.T,0,1),e=u*u*(3-2*u);this.legTo(i,f.x0+(f.x-f.x0)*e+a[0],this.gy+r.ah+Math.sin(u*Math.PI)*f.hi,f.z0+(f.z-f.z0)*e+a[2],.55*this.sl*this.leg[i],-.18*Math.sin(u*Math.PI))}else if(this.die&&this.wk>0&&this.sl<.62*this.power){this.set(THI[i],eul(-.12,0,(i?-1:1)*.06),.3);this.set(SHI[i],qx(1.75),.26);this.set(FOO[i],qx(.8),.35)}else this.legTo(i,P[n]+a[0],P[n+1]+a[1],P[n+2]+a[2],.3*this.sl*this.leg[i],0,.5)}
    // arms: brace, clutch, windmill, or hang
    const e=Math.hypot(x[0]-c[0],x[1]-c[2]),d=this.gap,dx=v[0]/(sp||1),dz=v[2]/(sp||1);this.wild+=(Math.max(this.fear,cl((d-.10)*3.2+sp*.28-.12,0,1))-this.wild)*Math.min(1,(d>.1?9:3)*dt);let used=0;const p=sp>.55?this.prop(dx,dz):null;if(p)for(let i=0;i<2;i++){const o=this.side(i);this.hand(i,p.x+o[0]*.17+dx*.04,p.y,p.z+o[1]*.17+dz*.04,[o[0]*.7,-.7,o[1]*.7],.85*this.sa);used=3}
    if(used!==3)used|=this.wound(.62*this.sa);this.wm=(this.wm||0)+dt*(5+7*this.wild);for(let i=0;i<2;i++){if(used>>i&1)continue;const o=this.side(i),k=this.wild,g=this.wm+(i?2.2:0),A=this.A1+this.A2;
      // windmill: circles beside the body, thrown away from the fall
      const f1=.10+.05*Math.sin(t*2+i),bx=s*f1+o[0]*.17,bz=q*f1+o[1]*.17,by=-.86*A+.02*Math.sin(t*3+i);const wx=o[0]*(.62+.12*Math.cos(g))*A-dx*.42*A*Math.cos(g*.5)**2+s*.30*A*Math.sin(g),wz=o[1]*(.62+.12*Math.cos(g))*A-dz*.42*A*Math.cos(g*.5)**2+q*.30*A*Math.sin(g),wy=A*(.02+.42*Math.cos(g));const S=qrot(r.q(2),...this.sho[i]);this.hand(i,P[6]+S[0]+bx+(wx-bx)*k,P[7]+S[1]+by+(wy-by)*k,P[8]+S[2]+bz+(wz-bz)*k,[o[0]*.5-s*.8,-.4,o[1]*.5-q*.8],(.28+.5*k)*this.sa)}}
  kneeling(dt){const r=this.r,t=this.t;if(this.clutch)this.clutch.t-=dt*.5;this.ge=1-Math.exp(-7*dt);const fw=.12+.55*(1-this.st)+.05*Math.sin(t*2.4),sd=.10*Math.sin(t*1.5+this.seed)+this.lean[0]*.2,y=qy(this.yaw);this.qT[0]=qmul(y,qx(fw*.2));this.qT[1]=qmul(y,qx(fw*.6));this.qT[2]=qmul(y,qmul(qx(fw),qz(sd)));const u=this.wound(.5*this.sa);for(let i=0;i<2;i++){this.set(THI[i],eul(-.02,0,(i?-1:1)*.1),.42*this.st);this.set(SHI[i],qx(1.6),.34*this.st);this.set(FOO[i],qx(.8),.2);if(!(u>>i&1)){const o=this.side(i),S=qrot(r.q(2),...this.sho[i]),s=Math.sin(this.yaw),q=Math.cos(this.yaw);this.hand(i,r.P[6]+S[0]+o[0]*.12+s*.16,r.P[7]+S[1]-.5,r.P[8]+S[2]+o[1]*.12+q*.16,[o[0],-.4,o[1]],.16*this.sa)}}}
  airborne(dt){const t=this.t*9+this.seed,k=this.sa,r=this.r;this.ge=1-Math.exp(-11*dt);this.set(1,qx(.12*Math.sin(t*.5)),.3*this.st);this.set(2,qmul(qx(-.1),qy(.2*Math.sin(t*.45))),.3*this.st);this.set(3,qx(.15),.4*this.st);for(let i=0;i<2;i++){const p=t+i*2.4;this.legPose(i,.55+.5*Math.sin(p*.8),.12,.75+.5*Math.cos(p*.8),.24*this.sl);if(this.arm[i]>0){const n=i?-1:1;this.set(UARM[i],qmul(qz(n*(-.1+.7*Math.sin(p))),qy(-n*(.3+.6*Math.cos(p*.9)))),.34*k*this.arm[i]);this.set(FARM[i],qy(-n*(.5+.4*Math.sin(p*1.1))),.34*k*this.arm[i])}}}
  // the step came too late: turn the fall into something survivable
  falling(dt,sp){const r=this.r,{P,V}=r,v=this.v;this.ge=1-Math.exp(-16*dt);const u=qrot(r.q(2),0,1,0),q=conj(r.q(0));let dx=u[0]*1.2+v[0]*.5,dz=u[2]*1.2+v[2]*.5;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;const f=qrot(r.q(2),0,0,1),y=Math.atan2(f[0],f[2]),fr=dx*Math.sin(y)+dz*Math.cos(y),sd=dx*Math.cos(y)-dz*Math.sin(y),face=f[1];
    // falling on the face or on the back? once lying it is the chest that tells
    const F=cl(fr*(1-Math.abs(face))-face*1.2,-1,1),b=F<0?-F:0,a=F>0?F:0,k=this.st;this.set(1,qmul(qx(.3*b-.08*a),qz(-.12*sd)),.5*k);this.set(2,qmul(qx(.34*b-.12*a),qz(-.14*sd)),.5*k);this.set(3,qmul(qx(.62*b-.45*a),qz(.3*sd)),.9*k)
    for(let i=0;i<2;i++){const o=i?-1:1;this.legPose(i,.75*b+.22*a+(o*sd>0?.15:.35),.10,.95*b+.45*a+.25,.34*Math.max(this.sl,.4*k))
      if(this.arm[i]<=0)continue;const S=qrot(r.q(2),...this.sho[i]),sx=P[6]+S[0],sy=P[7]+S[1],sz=P[8]+S[2],g=this.r.env.ground(sx+dx*.3,sz+dz*.3)+.04,A=(this.A1+this.A2)*.97,h=Math.max(.02,sy-g);const wx=Math.cos(y)*o,wz=-Math.sin(y)*o;
      // where the hand will meet the ground: ahead of the shoulder, a little to the side
      const re=Math.min(.42,Math.sqrt(Math.max(0,A*A-h*h))+.12);let tx=dx*re+wx*.16,ty=-h,tz=dz*re+wz*.16;const m=Math.hypot(tx,ty,tz);if(m>A){tx*=A/m;ty*=A/m;tz*=A/m}const near=o*sd,far=near<-.55?.4:1;this.hand(i,sx+tx,sy+ty,sz+tz,[wx*.9-dx*.3,.35*a-.3*b,wz*.9-dz*.3],(.95*far)*this.sa)}}
  // on the ground: curl up, push, writhe, and then either get ready to stand or stop
  grounded(dt){const r=this.r,k=this.power,t=this.t;this.push=false;this.ge=1-Math.exp(-6*dt);if(this.ready){for(let b=1;b<NS;b++)if(r.jb[b])this.set(b,this.ready[b],Math.min(1,this.mt2/.35)*(b>9?.4:.7)*k);this.mt2+=dt;return}
    this.nx-=dt;if(this.nx<0){this.nx=rnd(.35,1.1);const live=this.st;const a=rnd(0,.95),b=rnd(0,.95);this.wr=[rnd(-.15,.5),rnd(-.35,.35),a,a*rnd(1.6,2.2)+.1,b,b*rnd(1.6,2.2)+.1,rnd(-.3,.4),rnd(-.5,.5),rnd(.12,.42)*live,rnd()]}
    const w=this.wr;if(!w)return;const a=w[8];if(this.clutch)this.clutch.t-=dt*.35;const u=this.wound(.4*this.sa);this.set(1,qmul(qx(w[0]*.6),qy(w[1]*.5)),a*.9);this.set(2,qmul(qx(w[0]*.7),qy(w[1]*.6)),a*.9);this.set(3,qmul(qx(w[6]),qy(w[7])),a);this.legPose(0,w[2],.08,w[3],a*.55*this.leg[0]);this.legPose(1,w[4],.08,w[5],a*.55*this.leg[1]);for(let i=0;i<2;i++)if(!(u>>i&1)&&this.arm[i]>0){const n=i?-1:1;this.set(UARM[i],qmul(qz(-n*(.5+w[6])),qy(-n*(.3+w[7]*.8))),a*.8*this.arm[i]);this.set(FARM[i],qy(-n*(.5+w[9])),a*.8*this.arm[i])}}
}
// two bones from a to b with the middle joint toward the pole: directions of both, and the frame they bend in
function bend(a,b,L1,L2,p){let d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d)||1e-4;d=d.map(x=>x/l);l=cl(l,Math.abs(L1-L2)+.04,(L1+L2)*.997);const k=p[0]*d[0]+p[1]*d[1]+p[2]*d[2];let q=[p[0]-d[0]*k,p[1]-d[1]*k,p[2]-d[2]*k];if(Math.hypot(...q)<1e-3)q=Math.abs(d[1])<.9?[0,1,0]:[1,0,0];q=nrm(q);const e=(L1*L1-L2*L2+l*l)/(2*l),h=Math.sqrt(Math.max(0,L1*L1-e*e)),u=nrm([d[0]*e+q[0]*h,d[1]*e+q[1]*h,d[2]*e+q[2]*h]),w=nrm([d[0]*(l-e)-q[0]*h,d[1]*(l-e)-q[1]*h,d[2]*(l-e)-q[2]*h]);const perp=v=>{const c=q[0]*v[0]+q[1]*v[1]+q[2]*v[2];return nrm([q[0]-v[0]*c,q[1]-v[1]*c,q[2]-v[2]*c])};const p1=perp(u),p2=perp(w),x1=nrm(crs(p1,u));return{u,l:w,p1,p2,x1,z1:p1,z2:p2}}
