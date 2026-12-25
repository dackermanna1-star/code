// How a car moves: tyres, springs, engine, gearbox, brakes, and what happens when it meets something
import {U} from '../engine/shared.js'
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),cl=(x,a,b)=>x<a?a:x>b?b:x,PI=Math.PI,ss=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)}
// mass kg, torque Nm, redline, final drive, grip, spring Hz, damping, centre of mass height, brake, sound set, pitch of it
const BASE={m:1650,T:395,red:4900,fd:3.42,gear:[2.74,1.57,1],mu:1,f:1.42,z:.34,cg:.54,steer:.60,snd:'v8',pit:1,start:0,fr:.55}
export const SPEC={police:{m:1790,T:470,red:5200,fd:3.55,mu:1.05,f:1.62,z:.44,start:0},sedan:{},coupe:{m:1640,T:500,red:5500,fd:3.73,mu:1.04,f:1.6,z:.42,cg:.49,pit:.95,start:1},pickup:{m:1860,T:450,fd:3.73,f:1.75,z:.36,cg:.66,mu:.95,fr:.58,pit:.92,start:2,truck:1},suv:{m:1720,fr:.58,awd:.45,T:370,fd:4.1,f:1.75,z:.36,cg:.74,mu:.95,snd:'i4',pit:.86,start:2,truck:1},wagon:{m:1830,T:385,f:1.36,fr:.52},van:{m:2080,T:385,fd:3.9,f:1.6,z:.38,cg:.80,mu:.92,snd:'i4',pit:.80,start:2,truck:1},ambulance:{m:3150,T:580,fd:4.1,f:1.6,z:.42,cg:.92,mu:.92,pit:.82,start:2,truck:1},taxi:{m:1740,T:335,fd:3.9,f:1.5,snd:'i4',pit:.84},wreck:{m:1300,mu:.62}}
//               grass road concrete wood carpet tile leaves water metal
const MU=[.56,1,.98,.72,.8,.62,.5,.42,.7],ROLL=[.075,.013,.014,.02,.04,.015,.085,.12,.015],G_=9.81
// share of peak torque over the rev range
const TQ=[.55,.80,.93,1,1,.97,.92,.84,.72,.55],tq=r=>{const x=cl(r,0,1)*9,i=Math.min(8,x|0);return TQ[i]+(TQ[i+1]-TQ[i])*(x-i)}
const RPM=9.5493
// tyre force against slip: climbs to a peak, then lets go
const tyre=s=>Math.sin(1.5*Math.atan(11*s))
export class Body{
  constructor(c){this.c=c;const S=this.S={...BASE,...(SPEC[c.n]||{})},D=c.D,s=c.size;const W=D?D.wheels:[[s[0]*.42,.31,s[2]*.29,.31],[s[0]*.42,.31,-s[2]*.27,.31]];this.W=W;this.zf=W[0][2];this.zr=W[1][2];this.L=this.zf-this.zr;this.cz=this.zr+S.fr*this.L;this.hx=s[0]/2*.95;this.hz=s[2]/2*.98
    const m=S.m;this.I=m*(s[2]*s[2]+s[0]*s[0])/12*1.05;this.Ip=m*s[2]*s[2]*.075;this.Ir=m*.30;this.w=[0,1,2,3].map(i=>{const f=i<2;return{lx:(i&1?-1:1)*W[f?0:1][0],lz:W[f?0:1][2]-this.cz,r:W[f?0:1][3],N0:m*G_*(f?S.fr:1-S.fr)/2,f,st:0,a:rnd(6),om:0,y:0,g:0,N:0,sl:0,sx:0,sy:0,surf:1,mu:S.mu,wet:0}});this.kf=PI*2*S.f;this.vx=this.vz=this.wy=this.h=this.vh=this.pitch=this.vp=this.roll=this.vr=0;this.rpm=0;this.gear=0;this.rat=0;this.shT=0;this.awake=false;this.sleepT=0;this.ax=this.az=0;this.th=0;this.settle()}
  reset(){this.vx=this.vz=this.wy=this.vh=this.vp=this.vr=0;this.rpm=0;this.gear=0;this.shT=0;this.awake=false;this.ax=this.az=0;for(const w of this.w){w.om=0;w.st=0;w.gone=false;w.flat=false;w.sl=0;w.wet=0}this.settle()}
  get sp(){return Math.hypot(this.vx,this.vz)}
  get u(){return this.vx*Math.sin(this.c.rot)+this.vz*Math.cos(this.c.rot)}
  // height of the road under one wheel, softened over the length of the tyre's footprint. Loose rubble spreads under a tonne and a half
  under(w,x,z,s,k){const T=this.c.G.town,X=x+w.lx*k+(w.lz+this.cz)*s,Z=z-w.lx*s+(w.lz+this.cz)*k;w.X=X;w.Z=Z;let g=0;for(const o of[-.13,0,.13]){const x=X+s*o,z=Z+k*o;g+=Math.max(-.25,T.baseY(x,z)+(T.rubOn?Math.min(.24,T.rubAt(x,z)*.55):0))}return g/3-this.c.y+(w.bump||0)}
  // sit still on whatever is underneath
  settle(){const c=this.c,s=Math.sin(c.rot),k=Math.cos(c.rot),w=this.w,g=w.map(w=>w.g=this.under(w,c.x,c.z,s,k));this.h=(g[0]+g[1]+g[2]+g[3])/4;this.pitch=-((g[0]+g[1])-(g[2]+g[3]))/2/this.L;this.roll=((g[0]+g[2])-(g[1]+g[3]))/2/(this.W[0][0]+this.W[1][0]);for(let i=0;i<4;i++)w[i].y=cl(g[i]-this.top(w[i]),-.14,.14)}
  top(w){return this.h+this.roll*w.lx-this.pitch*(w.lz+this.cz)}
  wake(){if(!this.awake){this.awake=true;this.sleepT=0;this.c.shadowBox(0);this.c.arm();this.c.moved=true}}
  // velocity of a point on the body, and a shove given to it there
  vel(x,z){const c=this.c,s=Math.sin(c.rot),k=Math.cos(c.rot),rx=x-c.x-s*this.cz,rz=z-c.z-k*this.cz;return[this.vx+this.wy*rz,this.vz-this.wy*rx,rx,rz]}
  push(jx,jz,rx,rz){this.vx+=jx/this.S.m;this.vz+=jz/this.S.m;this.wy+=(rz*jx-rx*jz)/this.I}
  // o: throttle 0..1, brake 0..1, hand 0..1, steer -1..1, dir 1/-1, on (engine turning over)
  step(dt,o){const c=this.c,G=c.G,S=this.S,n=Math.max(1,Math.ceil(dt*240-.01)),h=dt/n,w=this.w,m=S.m,wetK=1-.26*U.uWet.value;const s0=Math.sin(c.rot),k0=Math.cos(c.rot);let vx0=this.vx,vz0=this.vz
    for(const q of w){q.g0=this.under(q,c.x,c.z,s0,k0);q.surf=G.town.surfAt(q.X,q.Z);q.mu=MU[q.surf]*S.mu*wetK*(q.flat?.62:1)*(G.town.rubOn&&G.town.rubAt(q.X,q.Z)>.05?.75:1);q.g1=this.under(q,c.x+this.vx*dt,c.z+this.vz*dt,s0,k0);q.sx=q.sy=q.sl=0;q.bump=0}
    const kw=m/4*this.kf*this.kf,cw=2*S.z*this.kf*m/4;let hit=null
    for(let n1=0;n1<n;n1++){const T=(n1+1)/n,s=Math.sin(c.rot),k=Math.cos(c.rot),u=this.vx*s+this.vz*k,v=this.vx*k-this.vz*s
      // ---- springs and dampers: load on each wheel
      let F=0,Mp=0,Mr=0;for(const q of w){const lz=q.lz+this.cz,g=q.g0+(q.g1-q.g0)*T,vg=(q.g1-q.g0)/dt,x=g-this.top(q),vb=this.vh+this.vr*q.lx-this.vp*q.lz;let f=q.N0*(1)+kw*x+cw*cl(vg-vb,-3,3);if(x<-.15||q.gone)f=0;const x1=x-(q.gone?.16:.10);if(x1>0)f=Math.max(0,f)+Math.min(q.N0*15,kw*14*x1)*(vb<0?1:Math.max(.15,1-vb*3));if(f<0)f=0;q.N=Math.min(f,q.N0*5);F+=f;Mp-=f*q.lz;Mr+=f*q.lx;q.y=cl(x,-.13,.15)}
      // ---- engine through a torque converter into the back axle
      const br=o.brake,hb=o.hand,dir=o.dir,D=w[2],E=w[3],ad=S.awd||0,wr=(D.om+E.om)/2*(1-ad)+(w[0].om+w[1].om)/2*ad;let Tw=0
      if(o.on){const id=S.snd==='v8'?74:80,red=S.red/RPM,R=this.ratio(h,o,Math.abs(wr),red),we=Math.max(20,this.rpm/RPM),wt=wr*R*dir,sr=wt/we,cap=S.T*.80/(212*212)*we*we;let Ti,To;if(sr<1){const q=sr<.82?1:(1-sr)/.18;Ti=cap*q;To=Ti*(1+.95*Math.max(0,1-Math.max(0,sr)/.86))}else{Ti=-cap*Math.min(1.4,(sr-1)/.16)*.75;To=Ti}
        const cut=we>red*1.02?0:1,th=o.throttle*cut*(this.shT>0?.35:1)*(this.power??1);let Te=S.T*tq(we/red)*th-S.T*(.05+.13*we/red)*(1-th);if(we<id)Te+=(id-we)*S.T*.05;const we1=Math.max(30,we+(Te-Ti)/.24*h);this.rpm=we1*RPM;if(this.shT>0)To*=.4;Tw=To*R*dir*.90*(o.creep===false&&Math.abs(u)<1.4&&o.throttle<.02?0:1)}else this.rpm=c.engine===1?212+26*Math.sin(c.jit||0):Math.max(0,this.rpm-this.rpm*h*5-60*h)
      // ---- each tyre: slip along and across, one friction limit for both
      let Fx=0,Fz=0,M=0;const lock=(D.om-E.om)*(o.throttle>.4?240:60),b0=m*G_*S.mu*1.12
      for(let i=0;i<4;i++){const q=w[i],st=q.st,cs=Math.cos(st),sn=Math.sin(st),ul=u-this.wy*q.lx,vl=v+this.wy*q.lz,a=ul*cs+vl*sn,b=-ul*sn+vl*cs;if(q.gone){const f=-Math.min(1,Math.hypot(a,b))*q.N*.5/(Math.hypot(a,b)||1);Fz+=f*a;Fx+=f*b;continue}
        const mu=q.mu*q.N*(1.06-.06*Math.min(3,q.N/q.N0)),den=Math.max(Math.abs(a),3),I=1.35;let sx=(q.om*q.r-a)/den,sy=-b/den,sl=Math.hypot(sx,sy),ke=mu*(sl<.004?16.5:tyre(sl)/sl)/den,Fl=ke*(q.om*q.r-a);
        let T=q.f?Tw/2*ad:Tw/2*(1-ad)+(i===2?-lock:lock);let tb=br*b0*(q.f?.62:.38)*.5*q.r+(q.f?0:hb*2600);
        // a practised foot: eases off just as a wheel is about to lock, but not on the handbrake
        if(br>0&&hb<=0&&Math.abs(a)>2.5&&-sx*Math.sign(a)>.16)tb*=.35;const J=h/I,im=1+J*ke*q.r*q.r;let om=q.om+J*(T-Fl*q.r)/im;const dl=tb*J/im;om=Math.abs(om)<=dl?0:om-Math.sign(om)*dl;q.om=om;Fl=cl(ke*(om*q.r-a),-mu,mu);let Fs=-ke*b;const ft=Math.hypot(Fl,Fs);if(ft>mu){Fl*=mu/ft;Fs*=mu/ft}
        // rolling resistance, much more on soft ground
        Fl-=q.N*ROLL[q.surf]*(q.flat?4:1)*cl(a*10,-1,1);q.a+=om*h;if(sl>q.sl)q.sl=sl;q.sx=sx;q.sy=sy;q.va=a;q.vb=b;const fz=Fl*cs-Fs*sn,fx=Fl*sn+Fs*cs;Fz+=fz;Fx+=fx;M+=q.lz*fx-q.lx*fz}
      Fz-=.52*u*Math.abs(u);
      // ---- body: heave, pitch and roll on the springs; surge, slide and yaw on the road
      this.vh+=(F/m-G_)*h;this.h+=this.vh*h;const cgh=S.cg;this.vp+=(Mp-Fz*cgh*.80)/this.Ip*h;this.vr+=(Mr+Fx*cgh*.9)/this.Ir*h;this.vp*=1-.6*h;this.vr*=1-.6*h;this.pitch+=this.vp*h;if(Math.abs(this.pitch)>.42){this.pitch=cl(this.pitch,-.42,.42);if(this.vp*this.pitch>0)this.vp*=-.15}this.roll+=this.vr*h;if(Math.abs(this.roll)>.5){this.roll=cl(this.roll,-.5,.5);if(this.vr*this.roll>0)this.vr*=-.15}
      this.vx+=(Fz*s+Fx*k)/m*h;this.vz+=(Fz*k-Fx*s)/m*h;this.wy+=M/this.I*h;this.wy*=1-.12*h
      const gx=c.x+s*this.cz+this.vx*h,gz=c.z+k*this.cz+this.vz*h;c.rot+=this.wy*h;c.x=gx-Math.sin(c.rot)*this.cz;c.z=gz-Math.cos(c.rot)*this.cz
      if((n1&1)||n1===n-1)if(G.drive.collide(c,h*2))hit=true}
    const ka=1-Math.exp(-14*dt);this.ax+=((this.vx-vx0)/dt-this.ax)*ka;this.az+=((this.vz-vz0)/dt-this.az)*ka
    // asleep once nothing moves
    if(!o.drv){if(this.sp<.05&&Math.abs(this.wy)<.03&&Math.abs(this.vh)<.03&&Math.abs(this.vp)<.03){if((this.sleepT+=dt)>.5)this.rest()}else this.sleepT=0}}
  rest(){const c=this.c;this.awake=false;this.vx=this.vz=this.wy=this.ax=this.az=0;for(const w of this.w)w.om=0;c.G.phys.navDirty=true;c.shadowBox(1)}
  // automatic gearbox: shifts by revs and foot, kicks down, and slides from one ratio to the next
  ratio(h,o,wr,red){const S=this.S;if(o.dir<0){this.gear=-1;const t=2.3*S.fd;this.rat+=(t-this.rat)*Math.min(1,h*20);return this.rat}if(this.gear<1){this.gear=1;this.rat=S.gear[0]*S.fd}
    if(this.shT>0)this.shT-=h;else{const g=this.gear,r=wr*S.gear[g-1]*S.fd,th=o.pedal??o.throttle,up=red*(.40+.55*th*th),n=S.gear.length;if(g<n&&r>up){this.gear++;this.shT=.26;this.shift=1}else if(g>1){const r2=wr*S.gear[g-2]*S.fd;if(r2<red*(.27+.50*th*th)){this.gear--;this.shT=.20;this.shift=-1}}}
    const t=S.gear[this.gear-1]*S.fd;this.rat+=(t-this.rat)*Math.min(1,h*13);return this.rat}
}

// ---------------------------------------------------------------- the driver, everything a car runs into, and the noise it makes
import {Ride} from './ride.js'
import {Breach} from './breach.js'
const V8=[['eng_v8_idle',906],['eng_v8_low',1223],['eng_v8_a',2455],['eng_v8_b',3064],['eng_v8_c',3906],['eng_v8_d',4636]],I4=[['eng_i4_idle',826],['eng_i4_a',2578],['eng_i4_b',3738],['eng_i4_c',4414]]
const NB=[],PTS=[]
export class Drive extends Ride{
  constructor(G){super(G);this.k=0;this.in={throttle:0,brake:0,hand:0,steer:0,dir:1,on:false,drv:true};this.cam={yaw:0,d:6,ox:0,oy:0,cut:1,fov:50,rev:0};this.mowT=0;this.tk=new Map();this.eng=0;this.spk=0}
  get car(){return this._car||null}
  // ---- one frame of every car that is not asleep
  update(dt,I){const G=this.G;for(const c of G.carList||[]){const B=c.B,drv=c===this._car&&this.seated;if(drv)this.control(c,dt,I);if(B.awake||drv){B.wake();const x=c.x,z=c.z,r=c.rot;B.step(dt,drv?this.in:c.engine===2&&!c.dead?{throttle:0,brake:0,hand:1,steer:0,dir:1,on:true,creep:false}:{throttle:0,brake:0,hand:c.slack&&!c.dead?0:1,steer:0,dir:1,on:false});c.mvx=c.x-x;c.mvz=c.z-z;c.px=x;c.pz=z;c.prot=r;G.phys.slide(c.col,c.x,c.z,c.rot);c.place();if(B.sp>1.2)this.sweep(c,dt);this.marks(c,dt)}else c.mvx=c.mvz=0
      if(B.sp>.02||drv||c.engine===2){if(c.engine===2&&!drv&&!B.awake){B.rpm+=((B.S.snd==='v8'?700:760)-B.rpm)*Math.min(1,dt*4)}}
      c.u.uOwn.value=this.k>.3&&(drv||c===this.last)?1:0;this.panels(c,dt);this.partsAt(c);c.lampsStep(dt);if(c.vis||drv){this.shake_(c,dt);c.pose()}this.smoke(c,dt)}
    // cars that move, or have just been through a wall: these are what falling pieces can land on and be pushed by
    {const L=G.fx.deb.cars;L.length=0;if(G.destroy.active)for(const c of G.carList||[]){if(c.B.sp>.4)c.messT=G.time+(c.messT>G.time||c.B.sp>2?9:1);if(c.messT>G.time&&L.length<4&&Math.abs(c.x-G.view.x)<30)L.push(c)}if((this.plT=(this.plT||0)-dt)<0){this.plT=.05;for(const c of L)if(c.B.sp>.9)G.destroy.plough(c)}}
    this.ride(dt,I);this.sound(dt)}
  shake_(c,dt){const B=c.B;if(c.engine>=1&&!c.dead){const r=B.rpm/900,a=c.engine===1?.0035:.0011/Math.max(.8,r);c.jit=(c.jit||0)+dt*(c.engine===1?26:B.rpm*.05);B.vr+=Math.sin(c.jit)*a*(c.engine===1?6:3.4)*dt*60*.35}}
  partsAt(c){const s=Math.sin(c.rot),k=Math.cos(c.rot),mv=c.mvx||c.mvz;if(!mv&&c.ps===c.rot+c.x*3+c.z*7)return;c.ps=c.rot+c.x*3+c.z*7;if(c.col){c.col.px=c.px;c.col.pz=c.pz}for(const p of c.parts){if(p===c.col)continue;p.px=mv?c.px+p.oz*Math.sin(c.prot):p.x;p.pz=mv?c.pz+p.oz*Math.cos(c.prot):p.z;p.x=c.x+p.oz*s;p.z=c.z+p.oz*k;p.s=s;p.c=k;p.mv=!!mv;p.oy=c.B.h;p.y0_=p.y0}if(c.col)c.col.mv=!!mv}
  // ---- hands and feet: keys become pedals with some travel in them
  control(c,dt,I){const B=c.B,o=this.in,u=B.u,on=c.engine===2&&!c.dead,busy=this.phase!=='drive';let w=busy?0:I.gas??Math.max(0,-(I.mz||0)),s=busy?0:I.brk??Math.max(0,I.mz||0),x=busy?0:-(I.mx||0);const an=I.gas!==undefined;if(I.pad&&!busy){w=I.rt||0;s=I.lt||0}
    // the same pedal stops the car and then backs it up
    if(o.dir>0){if(s>.1&&w<.1&&u<.7){this.rvT=(this.rvT||0)+dt;if(this.rvT>.12&&on){o.dir=-1;B.gear=0;this.click('gear_lever',.45)}}else this.rvT=0}else if(w>.1&&u>-.7){o.dir=1;B.gear=0;this.click('gear_lever',.4)}
    let th=o.dir>0?w:s,bk=o.dir>0?s:w;if(!on)th=0;if(o.dir<0&&u>.8)bk=Math.max(bk,s);
    // the gearbox listens to the foot, not to the throttle the wheelspin control leaves of it
    o.pedal=(o.pedal||0)+cl(th-(o.pedal||0),-dt*9,dt*4.2)
    // enough wheelspin to feel, not enough to be stuck in it
    if(th>0&&!(I.space)){const q=B.w[2],r=B.w[3],sp=Math.max(q.sx*o.dir,r.sx*o.dir),lim=.11,g=cl(1-(sp-lim)*4,.34,1);this.tc=(this.tc??1)+cl(g-(this.tc??1),-dt*6,dt*3.2);th*=this.tc}else this.tc=1
    o.throttle+=cl(th-o.throttle,-dt*9,dt*(I.pad?12:4.2));o.brake+=cl(bk-o.brake,-dt*10,dt*(I.pad?14:6));o.hand+=((busy&&this.phase!=='stop'?1:I.space?1:0)-o.hand)*Math.min(1,dt*22);if(this.phase==='stop')o.brake=1;o.on=on;o.creep=false
    if(th<.02&&bk<.02&&Math.abs(u)<.9&&!I.space)o.brake=Math.max(o.brake,.35);if(I.space&&!this.hbk&&!busy)this.click('handbrake',.4);this.hbk=I.space
    // steering: quick at walking pace, small and slow at speed, and it turns into a slide by itself
    const v=B.sp,L=B.L,mx=B.S.steer,lim=Math.min(mx,Math.atan(L*G_*B.w[0].mu*1.10/Math.max(4,v*v))+.085),fwd=u>1;let want=x*lim;const beta=fwd&&v>3?Math.atan2(B.vx*Math.cos(c.rot)-B.vz*Math.sin(c.rot),Math.max(1,u)):0;want+=cl(beta,-.6,.6)*ss(.05,.22,Math.abs(beta))*.85;want=cl(want,-mx,mx);const st=B.w[0].st,rt=(Math.abs(want)<Math.abs(st)||want*st<0?3.4:2.3)*(I.pad?1.35:1)*(1.15-.5*ss(6,24,v));const ns=st+cl(want-st,-rt*dt,rt*dt);o.steer=x;const ak=ns*ns*Math.sign(ns)*.16;B.w[0].st=ns+(ns>0?ak:0);B.w[1].st=ns+(ns<0?ak:0);c.steerA=ns*5.6
    const O=c.on;O.brake=bk>.05&&(o.dir>0?u>.3||bk>.05:true)?1:0;if(o.dir<0&&s>.05&&u<.7)O.brake=0;O.rev=o.dir<0&&on?1:0
    // indicators: come on when a slow turn is held, go off when the wheel comes back
    if(Math.abs(ns)>lim*.55&&v<13&&v>.8)this.tnT=(this.tnT||0)+dt;else this.tnT=0;if(I.turn!==undefined&&I.turn!==null){O.turn=O.turn===I.turn?0:I.turn;this.tnA=false}else if(this.tnA&&Math.abs(ns)<.05){if((this.tnO=(this.tnO||0)+dt)>.35){O.turn=0;this.tnA=false}}else this.tnO=0
    if(B.shift){B.shift=0;if(v>2)B.vp+=-.02}if(I.light&&!busy){O.head=!O.head;this.click('blinker',.4)}if(I.siren&&c.beaZ!==undefined&&!busy){c.beacons();const w=!(O.siren&&c.wail);O.siren=c.wail=w;this.click('blinker',.4)}
    if(c.eFire>0)this.burn(c,dt)}
  click(k,v=.5){const p=this.G.player;this.G.audio?.play(k,p.x,1,p.z,{vol:v})}
  // doors swing on their hinges when left open, a sprung bonnet flaps in the wind
  panels(c,dt){const B=c.B;if(!c.D)return;const f=B.u;if(c.hoodL&&!c.off[8]){const wind=cl(f*f*.0022,0,1.1);c.hv=(c.hv||0)+((wind+c.hoodL-c.hoodA)*60-(c.hv||0)*7+rnd(-1,1)*Math.min(6,Math.abs(f)))*dt;c.hoodA=cl(c.hoodA+c.hv*dt,.02,1.35);if(c.hoodA>=1.3&&f>13&&rnd()<dt*2)c.shed(8,[B.vx*.6,5,B.vz*.6],[rnd(-6,6),0,rnd(-6,6)])}
    if(c.trunkL&&!c.off[9])c.trunkA+=(c.trunkL+cl(-f*.02,-.1,.3)-c.trunkA)*Math.min(1,dt*7);for(let i=0;i<2;i++){if(!c.dl?.[i]||c.off[5+i])continue;const side=i?-1:1,al=(B.ax*Math.sin(c.rot)+B.az*Math.cos(c.rot)),at=(B.ax*Math.cos(c.rot)-B.az*Math.sin(c.rot))*side;c.dv=c.dv||[0,0];{const a=c.door[i];c.dv[i]+=((-al*Math.sin(a)-at*Math.cos(a))*.9-f*Math.abs(f)*.012*Math.sin(a)-c.dv[i]*1.6)*dt}c.door[i]+=c.dv[i]*dt;if(c.door[i]>1.12){c.door[i]=1.12;c.dv[i]*=-.3}if(c.door[i]<0){c.door[i]=0;if(c.dv[i]<-.8&&c===this._car||c.dv[i]<-1.2){c.dl[i]=0;this.slam(c,i,cl(-c.dv[i]*.35,.4,1))}c.dv[i]=0}}
    if(c.bf&&!c.off[10]){c.bf[0]+=Math.sin(this.G.time*31)*Math.min(.01,Math.abs(f)*.0008);if(Math.abs(f)>4&&rnd()<dt*8){const p=c.at(c.bf[1]*-c.size[0]*.42,.12,c.size[2]*.48);this.G.fx.sparks(p[0],.05,p[2],-Math.sin(c.rot)*.6,.3,-Math.cos(c.rot)*.6,3,.7)}}}
  slam(c,i,v=1){const p=c.F(i?-c.size[0]/2:c.size[0]/2,1,.3);this.G.audio?.play(c.B.S.truck?'truck_door_close':'car_door_close',p[0],1,p[2],{vol:v});c.B.vr+=(i?-1:1)*-.10*v;c.B.vh-=.02;c.B.wake()}
  // ---------------------------------------------------------------- contact
  // separating axes of two boxes on the ground; n points from the box into the car
  sat(c,b,hx,hz,out){const s=Math.sin(c.rot),k=Math.cos(c.rot),dx=c.x-b.x,dz=c.z-b.z;let best=1e9,nx=0,nz=0;const R=Math.abs(k*b.c+s*b.s),Q=Math.abs(k*b.s-s*b.c);const ax=(ux,uz,ra,rb)=>{const d=dx*ux+dz*uz,o=ra+rb-Math.abs(d);if(o<=0)return false;if(o<best){best=o;const g=d<0?-1:1;nx=ux*g;nz=uz*g}return true}
    if(!ax(b.c,-b.s,b.hx,hx*R+hz*Q))return false;if(!ax(b.s,b.c,b.hz,hx*Q+hz*R))return false;if(!ax(k,-s,b.hx*R+b.hz*Q,hx))return false;if(!ax(s,k,b.hx*Q+b.hz*R,hz))return false
    let px=0,pz=0,n=0;for(let i=0;i<4;i++){const u=i&1?hx:-hx,v=i&2?hz:-hz,X=c.x+u*k+v*s,Z=c.z-u*s+v*k,e=X-b.x,f=Z-b.z;if(Math.abs(e*b.c-f*b.s)<=b.hx+.02&&Math.abs(e*b.s+f*b.c)<=b.hz+.02){px+=X;pz+=Z;n++}const u2=i&1?b.hx:-b.hx,v2=i&2?b.hz:-b.hz,X2=b.x+u2*b.c+v2*b.s,Z2=b.z-u2*b.s+v2*b.c,e2=X2-c.x,f2=Z2-c.z;if(Math.abs(e2*k-f2*s)<=hx+.02&&Math.abs(e2*s+f2*k)<=hz+.02){px+=X2;pz+=Z2;n++}}
    if(!n){let bd=1e9;for(let i=0;i<4;i++){const u=i&1?hx:-hx,v=i&2?hz:-hz,X=c.x+u*k+v*s,Z=c.z-u*s+v*k,d=X*nx+Z*nz;if(d<bd-.01){bd=d;px=X;pz=Z}}n=1}
    out.nx=nx;out.nz=nz;out.pen=best;out.x=px/n;out.z=pz/n;return true}
  collide(c,h){const G=this.G,B=c.B,r=Math.hypot(B.hx,B.hz)+.3;let any=false;NB.length=0;G.phys.near(c.x,c.z,r,b=>{if(b!==c.col&&b.solid&&b.on!==false&&b.y0<1.3&&b.mat!=='water')NB.push(b)});for(const b of NB){if(!b.on||b.y1-G.groundAt(b.x,b.z)<.26||b.ref?.type==='player')continue;if(!this.sat(c,b,B.hx,B.hz,C_))continue
      const o=b.ref?.type==='car'?b.ref:null;let p=B.vel(C_.x,C_.z),vx=p[0],vz=p[1],q=null;if(o){q=o.B.vel(C_.x,C_.z);vx-=q[0];vz-=q[1]}let vn=vx*C_.nx+vz*C_.nz
      if(!o&&vn<-.6){if(this.strike(c,b,-vn,C_))continue;
        // what held may already have taken the speed out of the car: never charge it twice
        p=B.vel(C_.x,C_.z);vx=p[0];vz=p[1];vn=vx*C_.nx+vz*C_.nz}
      any=true
      const e=-vn>5?.10:.18,rn=p[2]*C_.nz-p[3]*C_.nx;let im=1/B.S.m+rn*rn/B.I;if(o){o.B.wake();const r2=q[2]*C_.nz-q[3]*C_.nx;im+=1/o.B.S.m+r2*r2/o.B.I}
      if(vn<0){const j=-(1+e)*vn/im;B.push(C_.nx*j,C_.nz*j,p[2],p[3]);if(o)o.B.push(-C_.nx*j,-C_.nz*j,q[2],q[3]);const tx=-C_.nz,tz=C_.nx,vt=vx*tx+vz*tz,rt=p[2]*tz-p[3]*tx,it=1/B.S.m+rt*rt/B.I+(o?1/o.B.S.m:0),f=cl(-vt/it,-.38*j,.38*j);B.push(tx*f,tz*f,p[2],p[3]);if(o)o.B.push(-tx*f,-tz*f,q[2],q[3]);this.crash(c,C_,j/B.S.m,b,vt);if(o)this.crash(o,{x:C_.x,z:C_.z,nx:-C_.nx,nz:-C_.nz},j/o.B.S.m,c.col,vt,true);
        // the nose dives, the tail lifts
        const s=Math.sin(c.rot),k=Math.cos(c.rot);B.vp+=(C_.nx*s+C_.nz*k)*-j/B.S.m*.10;B.vr+=(C_.nx*k-C_.nz*s)*j/B.S.m*.09}
      const w=o?.5:1,pen=Math.max(0,C_.pen-.005)*(o?.7:.9);c.x+=C_.nx*pen*w;c.z+=C_.nz*pen*w;if(o){o.x-=C_.nx*pen*w;o.z-=C_.nz*pen*w}}
    return any}
  // things that give way. Returns true when nothing solid is left in front of the car
  strike(c,b,v,C){const G=this.G,B=c.B,r=b.ref,T=r?.type,A=G.audio,hx=-C.nx,hz=-C.nz,at={x:C.x,y:.6,z:C.z,dx:hx,dy:.12,dz:hz},slow=(dv)=>{const k=Math.max(0,1-dv/Math.max(.1,B.sp));B.vx*=k;B.vz*=k};if(!r)return false
    if(T==='fence'){if(v<1.6)return false;G.breakHit(r,999,null,at);slow(r.look==='link'?.9:r.look?.25:.45);this.bump(c,C,Math.min(3,v*.3),b);return true}
    if((T==='door'||T==='slide'||T==='garage')&&r.node&&!r.open&&v>2.5){for(let i=0;i<5&&r.boards>0;i++)G.breakHit(r,999,null,at);if(this.breach(c,b,r,v,C))return true}
    if(T==='door'||T==='slide'||T==='garage'){if(r.open)return true;if(v<2.5)return false;for(let i=0;i<5&&r.boards>0;i++)G.breakHit(r,999,null,at);G.breakHit(r,9999,null,at);slow(T==='garage'?1.3:.7);this.bump(c,C,Math.min(5,v*.45),b);return true}
    if(T==='window'||T==='wall'||T==='post'){if(v<1.9){if(T==='window'&&!r.broken&&v>1.4)G.breakHit(r,99,null,at);return false}return this.breach(c,b,r,v,C)}
    if(T==='sentry'){G.breakHit(r,999,null,at);return false}
    if(T==='prop'){if(!r.vis)return true;const inf=r.t.inf,m=inf.mass||30,n=r.name;if(/propane|jerrycan|generator|gas_pump/.test(n)){if(v>3){G.breakHit(r,v*14,null,at);slow(.6)}return!r.vis}
      if(inf.material==='plant'){G.destroy.shred(r,hx,hz);slow(.35);return true}
      if(v<1.1&&m>25)return false;const pole=/light|pole|sign|signal|hydrant|meter|mailbox|bus/.test(n)&&m>=60;if(m>900||/city_bus|barrier|concrete/.test(n)&&m>500)return false;if(pole&&v<5.5&&m>120)return false
      const f=m/(m+B.S.m),dv=v*f*1.1;if(inf.breakable&&v>3)G.breakHit(r,999,null,at);if(r.vis){const k=1-f*.5,up=cl(v*.16,.3,3.2);G.loosen(r,(B.vx*.9+hx*v*.25)*k,up*Math.min(1,40/m+.25),(B.vz*.9+hz*v*.25)*k);if(r.body){r.body.wx+=hz*v*.5;r.body.wz-=hx*v*.5}}slow(dv);this.bump(c,C,Math.min(6,dv*2.2+(m>40?v*.12:v*.04)),b);if(inf.material==='metal')A?.play(/trash|bin/.test(n)?'trash_can':'metal_clang',C.x,.6,C.z,{vol:cl(v*.1,.2,1)});return true}
    return false}
  bump(c,C,dv,b){this.crash(c,C,dv,b,0)}
  // what a knock does to the car: sound, sheet metal, glass, lamps, engine, and whoever sits in it
  crash(c,C,dv,b,vt=0,soft){const G=this.G,A=G.audio,F=G.fx,t=G.time,[lx,lz]=c.L(C.x,C.z),nl=[C.nx*Math.cos(c.rot)-C.nz*Math.sin(c.rot),C.nx*Math.sin(c.rot)+C.nz*Math.cos(c.rot)],ly=b?cl(((b.y0||0)+Math.min(b.y1,1.3))/2,.35,.8):.55
    const metal=b?.mat==='metal'||b?.mat==='concrete';if(dv<.5){if(Math.abs(vt)>1.5){c.scr=Math.max(c.scr||0,Math.min(1,Math.abs(vt)*.12));if(metal&&rnd()<.5)F.sparks(C.x,ly,C.z,C.nx,.4,C.nz,3,.7);c.dent(lx,ly,lz,nl[0],0,nl[1],.004,.4)}return}
    const q=(c.hitT||0)>t;if(!q||dv>(c.hitV||0)*1.4){c.hitT=t+.16;c.hitV=dv;const far=soft?.55:1;if(dv>4.2){A?.play('car_crash',C.x,.8,C.z,{vol:cl(.5+dv*.055,.5,1.35)*far,rate:rnd(.94,1.05)});if(dv>7)A?.play('car_crunch',C.x,.8,C.z,{vol:.8*far,rate:rnd(.85,1)})}else{A?.play('car_bump',C.x,.8,C.z,{vol:cl(dv*.24,.15,.95)*far,rate:rnd(.92,1.1)});if(dv>2.2)A?.play('car_crunch',C.x,.8,C.z,{vol:cl(dv*.14,.2,.6)*far,rate:rnd(1,1.2)})}G.makeNoise(C.x,C.z,cl(10+dv*4,12,45))}
    // metal
    if(dv>.7)c.dent(lx+nl[0]*-.05,ly,lz,nl[0],0,nl[1],cl((dv-.5)*.026,.006,.36),.42+Math.min(.75,dv*.055));if(c.dead)return;c.hp-=dv*dv*.95*(soft?.7:1);const z=c.size[2]/2,fr=lz>z*.72,rr=lz<-z*.72,side=lx>0?0:1;if(dv>1.6)F.puff(C.x,ly,C.z,C.nx,.3,C.nz,[.30,.28,.25],3+dv|0,.8);if(metal&&dv>1.8)F.sparks(C.x,ly,C.z,C.nx,.5,C.nz,Math.min(26,4+dv*2|0));
    if(dv>2.4&&(fr||rr)){for(const s of[0,1])if(Math.abs(lx)<.35||s===side){if(fr&&!c.br[s]&&rnd()<dv*.13){c.br[s]=1;this.lens(c,s,1)}if(rr&&!c.bt&&rnd()<dv*.08){c.bt=true;this.lens(c,s,-1)}}}
    const P=c.M.glass?.panes;if(P&&dv>3){for(const o of P){const d=Math.hypot(o.c[0]-lx,(o.c[1]-ly)*.7,o.c[2]-lz),k=(dv-2.2)*.10*cl(1.9-d*.62,0,1.25);if(k>.12)c.pane(o,k*rnd(.7,1.2))}}
    if(fr&&dv>4){if(!c.hoodL)c.hoodL=rnd(.03,.10)+dv*.012;c.hv=(c.hv||0)+dv*.35;if(dv>11&&rnd()<.5)c.shed(8,[c.B.vx*.5,4+rnd(3),c.B.vz*.5],[rnd(-7,7),rnd(-3,3),rnd(-7,7)])}if(rr&&dv>5&&c.D?.trunk&&!c.trunkL)c.trunkL=rnd(.15,.7);if(fr&&dv>3.6)this.fender(c,10,'bf',lx,dv);if(rr&&dv>3.6)this.fender(c,11,'bb',lx,dv)
    if(!fr&&!rr&&dv>6&&c.D){c.dl=c.dl||[0,0];if(!c.dl[side]&&!(c===this._car&&side===0)){c.dl[side]=1;c.dv=c.dv||[0,0];c.dv[side]=2}}
    if(fr&&c.hp<235)c.steam=true;if(c.hp<150)c.smoke=true;if(c.hp<=0){c.hp=1;if(!c.eDead){c.eDead=true;if(c===this._car){c.engine=0;A?.play('eng_stop',c.x,1,c.z,{vol:.8});G.hud?.toast('','The engine is gone',1)}if(rnd()<.55)c.eFire=c.eFire||rnd(8,12)}}
    if(c===this._car&&this.seated){const p=G.player;this.lurch=[(this.lurch?.[0]||0)+-nl[0]*dv*.05,(this.lurch?.[1]||0)+-nl[1]*dv*.05];G.shake(cl(dv*.075,.05,1),C.x,C.z);if(dv>2.5){G.jolt(C.x,C.z,cl(dv*.05,.1,.7));if(dv>5)G.bite(cl(dv*.006,.03,.075),.4)}if(dv>7)p.hurt((dv-6.4)*4.2,null,0,'crash')}}
  lens(c,s,z){const p=c.at((s?-1:1)*.55,.65,z*c.size[2]*.49),F=this.G.fx;this.G.audio?.play('impact_glass',...p,{vol:.7});for(let i=0;i<10;i++)F.add(...p,rnd(-1.6,1.6)+c.B.vx*.4,rnd(.3,2),rnd(-1.6,1.6)+c.B.vz*.4,{size:rnd(.012,.03),life:rnd(.4,.9),grav:9.8,tile:11,lit:3,col:z>0?[.8,.88,.9]:[.7,.05,.04],a:.8,spin:rnd(-9,9),fade:0})}
  fender(c,p,k,lx,dv){if(c.off[p])return;if(c[k]&&dv>4.5||dv>12){const B=c.B;c.shed(p,[B.vx*.7+rnd(-1,1),rnd(1.2,3),B.vz*.7+rnd(-1,1)],[rnd(-4,4),rnd(-4,4),rnd(-4,4)]);this.G.audio?.play('metal_clang',c.x,.4,c.z,{vol:.8,rate:.7})}else if(!c[k]){const s=lx>0?-1:1;c[k]=[s*rnd(.05,.12),s]}}
  // shots, fire, the dead beating on it
  hurt(c,d,h,src){const G=this.G;if(h&&!c.dead){const[lx,lz]=c.L(h.x,h.z);if(h.y>c.size[1]*.62){const o=c.paneNear(lx,h.y-c.B.h,lz,.55);if(o)c.pane(o,.42+d*.006)}else if(d>6){const n=[-(h.dx*Math.cos(c.rot)-h.dz*Math.sin(c.rot)),-(h.dx*Math.sin(c.rot)+h.dz*Math.cos(c.rot))];c.dent(lx,h.y,lz,-n[0],0,-n[1],Math.min(.05,.010+d*.00016),.11+Math.min(.2,d*.0008));if(h.y<.45&&c.D)for(let i=0;i<4;i++){const w=c.B.w[i];if(!w.flat&&Math.hypot(w.lx-lx,w.lz+c.B.cz-lz)<.42){w.flat=true;c.B.wake();G.audio?.play('impact_dirt',h.x,.3,h.z,{vol:.8,rate:.7});G.fx.puff(h.x,.3,h.z,-h.dx,.2,-h.dz,[.4,.4,.4],5,.7)}}
        if(Math.abs(lz)>c.size[2]*.42)for(const s of[0,1])if((s?-1:1)*lx>.3){if(lz>0&&!c.br[s]&&h.y>.45){c.br[s]=1;this.lens(c,s,1)}}}}}
  // a pressure wave: rocks the springs, shoves the whole car, puts the windows out
  blast(x,y,z,R,dmg){for(const c of this.G.carList||[]){const dx=c.x-x,dz=c.z-z,d=Math.hypot(dx,dz);if(d>R*1.7+2)continue;const k=cl(1.15-d/(R*1.7+2),0,1)*Math.min(1.6,dmg/360),q=c.L(x,z),l=d||1;for(const o of c.M.glass?.panes||[])if(rnd()<k*1.6)c.pane(o,k*2*rnd(.4,1.2),5);if(k<.06)continue;const B=c.B,m=1650/B.S.m;B.wake();const f=Math.min(5.6,k*k*3.6)*m;B.push(dx/l*f*B.S.m,dz/l*f*B.S.m,x-c.x>0?-.6*Math.sign(dz):.6*Math.sign(dz),0);B.vh=Math.min(5,B.vh+k*2.6*m);B.vr+=cl(-q[0],-1.6,1.6)*k*1.5*m;B.vp+=cl(q[1],-2,2)*k*.7*m;if(k>.35){const n=[cl(q[0],-c.size[0]/2,c.size[0]/2),cl(q[1],-c.size[2]/2,c.size[2]/2)];c.dent(n[0],.65,n[1],n[0]-q[0]||0,0,n[1]-q[1]||.01,k*.16,1.25)}}}
  burn(c,dt){}
  // steam, smoke and a fire under the bonnet
  smoke(c,dt){const G=this.G,F=G.fx,W=U.uWind.value.x;if(c.scr>0){c.scr-=dt*4}if(c.hot>0){c.hot-=dt;c.bu.value.y=Math.max(0,c.hot/c.h0)*(.85+.15*Math.sin(G.time*9+c.x))}
    if(c.alarm>0){c.alarm-=dt;if(c.alarm<=0){G.audio?.stopLoop('alarm');if(G.lure?.car===c)G.lure=null}}
    if(c.dead)return;if(c.eFire>0){c.eFire-=dt;const p=c.at(rnd(-.4,.4),(c.D?.hood[0]||.9)+.02,c.size[2]*.33+rnd(-.35,.35)),k=1-cl(c.eFire/9,0,1);if(c.vis){if(rnd()<dt*(10+30*k))F.fire(p[0],p[1],p[2],.5+k*.7);F.fl.add(p[0],p[1]-.05,p[2],.5+k,.5+1.2*k,c.x,.5+.5*k)}if(c.eFire<=0){G.hitCar(c,9999);return}if(c===this._car&&!c.warn){c.warn=true;G.hud?.toast('','The engine is on fire',1)}}
    if(!c.vis)return;const v=c.B;if(c.steam&&rnd()<dt*22){const p=c.at(rnd(-.45,.45),(c.D?.hood[0]||.9)-.02,c.size[2]*rnd(.30,.47));F.add(p[0],p[1],p[2],v.vx*.55+W*.4,rnd(.7,1.7),v.vz*.55,{size:.10,grow:rnd(.6,1.1),life:rnd(.9,1.9),drag:1.1,tile:rnd()<.5?1:14,lit:1.3,col:[.55,.56,.57],a:.20,fade:2,spin:rnd(-1,1)})}
    if(c.smoke&&rnd()<dt*16){const p=c.at(rnd(-.4,.4),(c.D?.hood[0]||1)+.02,c.size[2]*.33);F.add(p[0],p[1],p[2],v.vx*.5+W*.4,rnd(.8,1.7),v.vz*.5,{size:.15,grow:.8,life:2,tile:1,lit:.7,col:[.10,.10,.10],a:.34,fade:2})}
    // exhaust: thick while it is cold, a haze after
    if(c.engine===2||c.engine===1){const r=v.rpm||0,th=c===this._car?this.in.throttle:0;if(rnd()<dt*(7+22*th)){const p=c.at(-.42,.20,-c.size[2]*.49),s=Math.sin(c.rot),k=Math.cos(c.rot),cold=c.cold>0;if(cold)c.cold-=dt;F.add(p[0],p[1],p[2],v.vx*.6-s*rnd(.5,1.4),rnd(.05,.35),v.vz*.6-k*rnd(.5,1.4),{size:.05,grow:rnd(.35,.7),life:rnd(.6,1.5),drag:1.6,tile:14,lit:1.1,col:[.42,.42,.44],a:cold||th>.7?.20:.09,fade:2})}}}
  // ---------------------------------------------------------------- the dead in the road
  sweep(c,dt){const G=this.G,Z=G.zombies,B=c.B,hx=c.size[0]/2,hz=c.size[2]/2,v=B.sp,s=Math.sin(c.rot),k=Math.cos(c.rot),r=hz+1.2;
    for(const e of Z.list){const dx=e.x-c.x,dz=e.z-c.z;if(dx>r||dx<-r||dz>r||dz<-r||(e.carT||0)>G.time||e.dead||e.rag&&!(e.rag.nv&&e.rag.nv.mode==='stand'))continue;const lx=dx*k-dz*s,lz=dx*s+dz*k,cx=cl(lx,-hx,hx),cz=cl(lz,-hz,hz),d=Math.hypot(lx-cx,lz-cz);if(d>e.r+.10)continue;const px=c.x+cx*k+cz*s,pz=c.z-cx*s+cz*k,q=B.vel(px,pz);let nx=(lx-cx)/(d||1),nz=(lz-cz)/(d||1);if(d<.02){if(hz-Math.abs(lz)<hx-Math.abs(lx)||lz>hz*.5&&B.u>0){nx=0;nz=Math.sign(lz)||1}else{nx=Math.sign(lx)||1;nz=0}}const wx=nx*k+nz*s,wz=-nx*s+nz*k,vn=(q[0]-e.vx)*wx+(q[1]-e.vz)*wz;if(vn<1.9){if(vn>.5&&!e.T.heavy){e.vx+=wx*vn*.6;e.vz+=wz*vn*.6;e.stag=Math.max(e.stag,.2)}continue}this.run(c,e,vn,wx,wz,px,pz,lx,lz,q)}
    // small things lying about: kicked, crushed or shredded
    if((this.mowT-=dt)<0){this.mowT=.03;const P=G.town.props;for(const h of P.all){if(!h.vis||h.body||h.indoor&&!G.insideHouse)continue;const dx=h.x-c.x,dz=h.z-c.z;if(dx>r||dx<-r||dz>r||dz<-r||h.col||h.y>1.1)continue;const lx=Math.abs(dx*k-dz*s),lz=Math.abs(dx*s+dz*k);if(lx>hx||lz>hz+.1)continue;const inf=h.t.inf;if(inf.material==='plant'){if(inf.size[0]>.5)G.destroy.shred(h,B.vx/v,B.vz/v);continue}if((inf.mass||9)>90)continue;G.loosen(h,B.vx*rnd(.7,1.15)+rnd(-1,1),v*rnd(.08,.2),B.vz*rnd(.7,1.15)+rnd(-1,1));if(inf.breakable&&v>4)G.breakHit(h,99,null,{x:h.x,y:.4,z:h.z,dx:B.vx/v,dy:.2,dz:B.vz/v})}}
    // whoever lies under the wheels
    if(v>1)for(let i=0;i<4;i++){const w=B.w[i];if((w.rt||0)>G.time||w.gone)continue;const chk=(R,e,ci)=>{const P=R.P;for(let j=0;j<11;j++){if(!R.on[j])continue;const X=P[j*3]-w.X,Y=P[j*3+1]-G.groundAt(w.X,w.Z),Zz=P[j*3+2]-w.Z;if(Y>.42||Math.abs(X)>.34||Math.abs(Zz)>.34)continue;w.rt=G.time+.13;w.bump=.085+(j<4?.045:0);w.wet=10;const vv=Math.min(1,v/9);G.audio?.play('car_thump',w.X,.3,w.Z,{vol:.55+.4*vv,rate:rnd(.8,1)});if(j<4||rnd()<.5)G.audio?.play('bone_crack',w.X,.2,w.Z,{vol:.5});G.fx.splat(w.X,w.Z,rnd(.22,.44),4+(rnd(3)|0),undefined,.95);G.fx.blood(w.X,.16,w.Z,B.vx/v,.35,B.vz/v,.9);c.u.uGore.value.y=Math.min(1,c.u.uGore.value.y+.10);if(c===this._car)G.shake(.10);if(ci!==undefined){if(rnd()<.6)Z.wakeCorpse(R.c||e,ci).rag.shove(j,B.vx*1.1,5,B.vz*1.1)}else R.shove(j,B.vx*1.4,4,B.vz*1.4);if(ci===undefined&&e&&!e.dead)Z.damage(e,{dmg:130,bone:j<3?2:5,x:P[j*3],y:.3,z:P[j*3+2],dx:B.vx/v,dy:.1,dz:B.vz/v,kind:'car',knock:.3,limb:1.6});else if(e&&j>4&&rnd()<.35)Z.sever(e,[8,12,15,18][rnd(4)|0],{dx:B.vx/v,dz:B.vz/v,dmg:20});return true}return false}
      let hit=false;for(const e of Z.list)if(e.rag&&!e.half&&Math.abs(e.x-w.X)<1.3&&Math.abs(e.z-w.Z)<1.3&&chk(e.rag,e)){hit=true;break}if(!hit)for(let j=Z.corpses.length-1;j>=0;j--){const q=Z.corpses[j];if(Math.abs(q.x-w.X)<1.3&&Math.abs(q.z-w.Z)<1.3&&(q.rt||0)<G.time){q.rag.c=q;if(chk(q.rag,q.e,j)){q.rt=G.time+.5;break}}}}}
  // car against somebody standing: the bumper takes the legs, the bonnet takes the rest, and physics has it from there
  run(c,e,v,wx,wz,px,pz,lx,lz,q){const G=this.G,Z=G.zombies,B=c.B,T=e.T,hv=T.heavy;e.carT=G.time+.45;const m=hv?260:T.bloat?130:76,j=v*m*B.S.m/(m+B.S.m)*.92;B.push(-wx*j,-wz*j,(px-c.x)*.4,(pz-c.z)*.4);const A=G.audio,k=cl(v/11,.15,1);A?.play('car_thump',px,.8,pz,{vol:.45+.75*k,rate:rnd(.86,1.08)});if(v>5)A?.play('car_bump',px,.8,pz,{vol:.25+.5*k,rate:rnd(1.05,1.25)});if(v>6)A?.play('bone_crack',px,.8,pz,{vol:.8});
    const dmg=(v<4?v*6:v*v*1.55)*(hv?1.3:1),nose=Math.abs(lz)>c.size[2]*.46;if(hv&&v<7){Z.damage(e,{dmg:dmg*3,bone:2,x:e.x-wx*.2,y:1,z:e.z-wz*.2,dx:wx,dy:.1,dz:wz,kind:'car',knock:.6});e.vx+=wx*v*.6;e.vz+=wz*v*.6;e.stag=.6}
    else{if(!e.rag)Z.stumble(e);const R=e.rag;if(R){const V=R.V,h=c.D?c.D.hood[0]:.9;for(let i=0;i<11;i++){if(!R.on[i])continue;const y=R.P[i*3+1]-e.y,f=y<h*.75?1.02:y<h*1.15?.80:.46,a=V[i*3]*wx+V[i*3+2]*wz,d=v*f+(q[0]*wx+q[1]*wz-v)*f-a;if(d>0){V[i*3]+=wx*d;V[i*3+2]+=wz*d}V[i*3+1]+=nose&&y<h?v*.10:v*.02}R.wake()}
      const low=rnd()<.6?(rnd()<.5?14:17):2;Z.damage(e,{dmg,bone:low,x:e.x-wx*.15,y:low===2?1.05:.6,z:e.z-wz*.15,dx:wx,dy:.12,dz:wz,kind:'car',knock:.35,limb:v>9?1.5:.8,src:G.player});if(v>13&&rnd()<.5)Z.sever(e,[15,18,8,12][rnd(4)|0],{dx:wx,dz:wz,dmg:20});if(e.dead&&e.rag&&v>8&&e.rag.nv&&rnd()<.6)e.rag.nv.sleep?.(.2)
      if(nose&&v>7.5&&c.M.glass&&lz>0)G.after(.10+.9/v,()=>{if(!e.rag)return;const i=e.rag.main()*3,p=c.L(e.rag.P[i],e.rag.P[i+2]);if(e.rag.P[i+1]>.75&&Math.abs(p[0])<c.size[0]/2+.1&&p[1]>-c.size[2]*.15&&p[1]<c.size[2]*.4){const o=c.paneNear(p[0],1.1,p[1]-.25,1.4);if(o){c.pane(o,.2+v*.028);A?.play('impact_glass',e.x,1,e.z,{vol:.8});c.u.uGore.value.x=Math.min(1,c.u.uGore.value.x+.16);G.shake(.2)}}})}
    const g=c.u.uGore.value;if(nose&&lz>0)g.x=Math.min(1,g.x+.05+.10*k);else g.y=Math.min(1,g.y+.05);G.fx.blood(px,.9,pz,wx,.3,wz,.6+1.6*k);if(v>6)G.fx.blood(px,1.1,pz,-wx*.4,.7,-wz*.4,.9*k);if(v>4)this.crashLite(c,px,pz,-wx,-wz,v,hv);if(c===this._car&&this.seated)G.shake(.10+.22*k);G.makeNoise(px,pz,14)}
  crashLite(c,x,z,nx,nz,v,hv){const[lx,lz]=c.L(x,z),n=[nx*Math.cos(c.rot)-nz*Math.sin(c.rot),nx*Math.sin(c.rot)+nz*Math.cos(c.rot)];c.dent(lx,.62+rnd(.25),lz,n[0],-.1,n[1],Math.min(.07,.004*v*(hv?3:1)),.34+rnd(.12));c.hp-=v*(hv?5:.55);if(hv&&v>6)this.crash(c,{x,z,nx,nz},v*.22,null,0)}
  // the driver is out of their reach until the glass is gone
  grab(e){const G=this.G,c=this._car,p=G.player;if(!c)return;const[lx,lz]=c.L(e.x,e.z),d=e.T.heavy?60:14,A=G.audio;A?.play(e.T.heavy?'car_bump':'car_thump',e.x,1,e.z,{vol:e.T.heavy?1:.5,rate:rnd(.9,1.15)});c.B.wake();c.B.vr+=Math.sign(lx)*-.10*(e.T.heavy?3:1);if(e.T.heavy){c.dent(cl(lx,-c.size[0]/2,c.size[0]/2),.8,cl(lz,-c.size[2]/2,c.size[2]/2),-lx,0,-lz*.3,.10,.6);c.B.push((c.x-e.x)*900,(c.z-e.z)*900,0,0);G.shake(.4)}c.hp=Math.max(20,c.hp-d*.4)
    const o=c.paneNear(cl(lx,-c.size[0]/2,c.size[0]/2),c.size[1]*.8,cl(lz,-c.size[2]/2,c.size[2]/2),.75);if(o)c.pane(o,e.T.heavy?1:.26);else if(Math.hypot(e.x-p.x,e.z-p.z)<1.35){p.hurt(e.T.dmg*.8,e);A?.play('z_attack',e.x,1.3,e.z,{vol:.8})}}
  // ---------------------------------------------------------------- rubber, dirt and blood left on the road
  marks(c,dt){const G=this.G,B=c.B,F=G.fx,sp=G.gfx.paint.splat;let sq=0,bu=0,gr=0;if(c.vis===false)return;for(let i=0;i<4;i++){const w=B.w[i];if(w.gone||w.N<w.N0*.12)continue;const slip=Math.hypot(w.om*w.r-w.va,w.vb||0),hard=w.surf===1||w.surf===2,soft=w.surf===0||w.surf===6,k=cl((slip-1.3)/5,0,1)*Math.min(1.4,w.N/w.N0),v=Math.hypot(w.va,w.vb);if(hard){if(Math.abs(w.vb)>1.1)sq=Math.max(sq,cl((Math.abs(w.vb)-1)/5,0,1));if(Math.abs(w.om*w.r-w.va)>1.6)bu=Math.max(bu,cl((Math.abs(w.om*w.r-w.va)-1.4)/6,0,1))}else gr=Math.max(gr,cl(v/12,0,1)*.6+k*.6)
        // a streak every hand's width
        const dx=w.X-(w.mx??w.X),dz=w.Z-(w.mz??w.Z),l=Math.hypot(dx,dz);if(l>2||w.mx===undefined){w.mx=w.X;w.mz=w.Z}else if(l>.17){w.mx=w.X;w.mz=w.Z;const a=Math.atan2(-dz,dx),X=w.X-dx/2,Z=w.Z-dz/2;if(hard&&k>.06)sp(X,Z,l*.95+.06,.10,a,9,.22+.62*k,1);else if(soft&&v>.6)sp(X,Z,l*.95+.07,.115,a,9,Math.min(.62,.16+.05*v*.3+.5*k),1);if(w.wet>0){w.wet-=l*1.2;sp(X,Z,l*.95+.06,.095,a,9,cl(w.wet*.10,.1,.95),0)}else if(G.bloodAt(w.X,w.Z))w.wet=7}
        if(hard&&k>.22&&rnd()<dt*42*k)F.add(w.X+rnd(-.1,.1),.10+w.g0,w.Z+rnd(-.1,.1),B.vx*.25+rnd(-.5,.5),rnd(.2,.8),B.vz*.25+rnd(-.5,.5),{size:.14,grow:rnd(.9,1.7),life:rnd(.7,1.7),drag:1.8,tile:rnd()<.5?1:14,lit:1.15,col:[.50,.50,.51],a:.13+.20*k,fade:2,spin:rnd(-1,1)});
        if(soft&&(k>.15||v>5)&&rnd()<dt*(26*k+v*.9)){const d=w.om*w.r>w.va?-1:.3,s=Math.sin(c.rot),q=Math.cos(c.rot);F.grit(w.X,.08+w.g0,w.Z,s*d*.6,.55,q*d*.6,[.10,.075,.05],2+3*k|0,.7+k,1.6);if(rnd()<.35)F.add(w.X,.12+w.g0,w.Z,B.vx*.3,rnd(.2,.7),B.vz*.3,{size:.12,grow:1,life:rnd(.6,1.3),drag:2,tile:14,lit:.9,col:[.24,.20,.15],a:.14,fade:2});if(w.surf===6&&rnd()<.5)F.add(w.X,.1,w.Z,B.vx*.4+rnd(-1,1),rnd(.6,2),B.vz*.4+rnd(-1,1),{size:rnd(.03,.05),life:rnd(1.5,3),drag:1.5,grav:2,tile:10,lit:1,col:[.32,.15,.04],spin:rnd(-6,6),fade:3})}
        // standing water thrown up from the arches
        if(hard&&U.uWet.value>.35&&v>4&&rnd()<dt*v*1.7)F.add(w.X,.08+w.g0,w.Z,B.vx*.62+rnd(-.5,.5),rnd(.4,1.3),B.vz*.62+rnd(-.5,.5),{size:.07,grow:.8,life:rnd(.25,.6),drag:2.4,tile:14,lit:1.5,col:[.42,.45,.48],a:.12*U.uWet.value,fade:2})}
      const g=c.u.uGore.value;if(gr>.2)g.w=Math.min(.8,g.w+dt*.05*gr);if(c===this._car)this.tyr=[sq,bu,gr]}
  // ---------------------------------------------------------------- sound
  // what the dead hear of it: the same whether or not the speakers are on
  heard(dt){const G=this.G,c=this._car,B=c?.B;if(c&&this.seated&&c.engine===2){const r=Math.max(500,B.rpm),th=this.in.throttle;this.ld=(this.ld||0)+((th*(B.shT>0?.3:1))-(this.ld||0))*Math.min(1,dt*12);G.makeNoise(c.x,c.z,9+9*Math.min(1,r/B.S.red)+5*this.ld)}else this.ld=(this.ld||0)*Math.max(0,1-dt*12);if(c&&this.seated&&this.hornOn&&!c.dead)G.makeNoise(c.x,c.z,38)
    let sd=60;this.sir=null;for(const q of G.carList||[])if(q.on.siren&&q.bea&&!q.dead&&q.wail){const d=Math.hypot(q.x-G.player.x,q.z-G.player.z);if(d<sd){sd=d;this.sir=q}}if(this.sir)G.makeNoise(this.sir.x,this.sir.z,34)}
  sound(dt){const G=this.G,A=G.audio;this.heard(dt);if(!A?.ready)return;const c=this._car&&(this.seated||this._car.engine)?this._car:null;let run=null,rd=26;if(!c||!(c.engine===2))for(const q of G.carList||[])if(q.engine===2&&!q.dead){const d=Math.hypot(q.x-G.player.x,q.z-G.player.z);if(d<rd){rd=d;run=q}}const e=c&&c.engine===2?c:run;A.mb=this.seated&&c&&e===c?.62:1;
    if(e){const B=e.B,S=B.S,L=S.snd==='v8'?V8:I4,r=Math.max(500,B.rpm)*1;const ld=this.ld;let i=0;while(i<L.length-1&&r>L[i+1][1])i++;const j=Math.min(L.length-1,i+1),x=j===i?0:cl(Math.log(r/L[i][1])/Math.log(L[j][1]/L[i][1]),0,1);const vol=(.40+.34*Math.min(1,r/S.red)+.40*ld)*(e.eFire?1+rnd(-.2,.1):1),lp=900+r*.55+ld*6200;for(let n=0;n<L.length;n++){const w=n===i?Math.cos(x*PI/2):n===j?Math.sin(x*PI/2):0,id='eng'+n;if(w>.02)A.loop(id,L[n][0],e.x,.8,e.z,{vol:vol*w,rate:cl(r/L[n][1],.5,1.9)*S.pit,lp});else if(A.loops[id])A.stopLoop(id,.08)}for(let n=L.length;n<6;n++)if(A.loops['eng'+n])A.stopLoop('eng'+n,.08)}else for(let n=0;n<6;n++)if(A.loops['eng'+n])A.stopLoop('eng'+n,.25)
    const lo=(id,key,v,o)=>{if(v>.015&&c)A.loop(id,key,c.x,.4,c.z,{vol:v,...o});else if(A.loops[id])A.stopLoop(id,.14)};const v=c?c.B.sp:0,[sq,bu,gr]=this.tyr&&c?this.tyr:[0,0,0],hard=c&&c.B.w.some(w=>w.surf===1||w.surf===2);this.s1=(this.s1||0)+((sq*.85)-(this.s1||0))*Math.min(1,dt*14);this.s2=(this.s2||0)+((bu*.8)-(this.s2||0))*Math.min(1,dt*14);if(sq>.25&&(this.sq0||0)<.05)A.play('tyre_chirp',c.x,.3,c.z,{vol:.4+.4*sq,rate:rnd(.93,1.07)});this.sq0=sq
    lo('tsq','tyre_squeal',v>.8?this.s1:0,{rate:.84+.18*this.s1+cl(v*.006,0,.14)});lo('tbu','tyre_burn',this.s2,{rate:.86+.25*this.s2});lo('tgr','tyre_gravel',gr*cl(v/5,0,1)*.9,{rate:.75+cl(v*.022,0,.6)});lo('trl','tyre_roll',hard?cl(v/20,0,1)*.62:0,{rate:.62+cl(v*.025,0,.75)});lo('scr','car_scrape',c&&c.scr>0?c.scr*.8:0,{rate:.9})
    const hn=c&&this.seated&&this.hornOn&&!c.dead;lo('horn',c?.B.S.truck?'horn_b':'horn_a',hn?1:0,{});const sr=this.sir;if(sr)A.loop('siren','siren_wail',sr.x,2,sr.z,{vol:.75});else if(A.loops.siren)A.stopLoop('siren',.3)}
  silence(){const A=this.G.audio;if(A)A.mb=1;for(const k of['eng0','eng1','eng2','eng3','eng4','eng5','tsq','tbu','tgr','trl','scr','horn','siren'])if(A?.loops?.[k])A.stopLoop(k)}
}
const C_={}
Object.assign(Drive.prototype,Breach)
