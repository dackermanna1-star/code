// 2.5D collision world, ray casts, navigation flow field and tumbling debris
export const X0=-70,Z0=-52,GW=140,GD=104        // playable grid in metres
const C=2,CW=GW/C,CH=GD/C
export const NS=.5,NW=GW/NS,ND=GD/NS
const DX=[1,-1,0,0,1,1,-1,-1],DZ=[0,0,1,-1,1,-1,1,-1]
export class Phys{
  constructor(){this.cells=Array.from({length:CW*CH},()=>[]);this.boxes=[];this.stamp=0;this.block=new Uint8Array(NW*ND);this.cost=new Uint8Array(NW*ND);this.dist=new Float32Array(NW*ND).fill(1e9);this.work=new Float32Array(NW*ND);this.busy=false;this.navDirty=true}
  // b: x,z centre; hx,hz half size; rot; y0,y1; mat (wood metal concrete glass flesh plant); solid blocks people, shot blocks bullets, cost>0 = passable for the dead (door/window)
  add(b){b={rot:0,y0:0,y1:2.7,mat:'wood',solid:true,shot:true,nav:0,on:true,...b};b.c=Math.cos(b.rot);b.s=Math.sin(b.rot);b.R=Math.hypot(b.hx,b.hz);this.boxes.push(b);this._ins(b);this.navDirty=true;return b}
  _ins(b){const ex=Math.abs(b.hx*b.c)+Math.abs(b.hz*b.s),ez=Math.abs(b.hx*b.s)+Math.abs(b.hz*b.c);b.cs=[];for(let j=((b.z-ez-Z0)/C)|0;j<=((b.z+ez-Z0)/C)|0;j++)for(let i=((b.x-ex-X0)/C)|0;i<=((b.x+ex-X0)/C)|0;i++)if(i>=0&&j>=0&&i<CW&&j<CH){this.cells[j*CW+i].push(b);b.cs.push(j*CW+i)}}
  move(b,x,z,rot){for(const c of b.cs){const a=this.cells[c],i=a.indexOf(b);if(i>=0)a.splice(i,1)}b.x=x;b.z=z;if(rot!==undefined){b.rot=rot;b.c=Math.cos(rot);b.s=Math.sin(rot)}this._ins(b);this.navDirty=true}
  remove(b){if(!b||!b.on)return;b.on=false;for(const c of b.cs){const a=this.cells[c],i=a.indexOf(b);if(i>=0)a.splice(i,1)}this.navDirty=true}
  near(x,z,r,f){const s=++this.stamp;for(let j=((z-r-Z0)/C)|0;j<=((z+r-Z0)/C)|0;j++)for(let i=((x-r-X0)/C)|0;i<=((x+r-X0)/C)|0;i++){if(i<0||j<0||i>=CW||j>=CH)continue;const a=this.cells[j*CW+i];for(let k=a.length-1;k>=0;k--){const b=a[k];if(b.st!==s){b.st=s;f(b)}}}}
  // push a circle out of everything solid; o.y foot height, o.climb = max step, o.pass(b) skip predicate
  circle(p,r,o={}){let hit=null;for(let it=0;it<3;it++){let any=false;this.near(p.x,p.z,r+.1,b=>{if(!b.solid||b.y1<(o.y||0)+(o.climb??.3)||b.y0>(o.y||0)+1.6||(o.pass&&o.pass(b)))return;const dx=p.x-b.x,dz=p.z-b.z,u=dx*b.c-dz*b.s,w=dx*b.s+dz*b.c;let cu=Math.max(-b.hx,Math.min(b.hx,u)),cw=Math.max(-b.hz,Math.min(b.hz,w)),du=u-cu,dw=w-cw,d=Math.hypot(du,dw);if(d>=r)return;let nu,nw,pen;if(d>1e-5){nu=du/d;nw=dw/d;pen=r-d}else{const a=b.hx-Math.abs(u),c=b.hz-Math.abs(w);if(a<c){nu=Math.sign(u)||1;nw=0;pen=a+r}else{nu=0;nw=Math.sign(w)||1;pen=c+r}}p.x+=(nu*b.c+nw*b.s)*pen;p.z+=(-nu*b.s+nw*b.c)*pen;any=true;hit=b});if(!any)break}return hit}
  // nearest collider along a ray: returns {t,b,nx,ny,nz} ; f(b) filters
  ray(ox,oy,oz,dx,dy,dz,max,f){let best=null,bt=max;const s=++this.stamp;const test=b=>{if(b.st===s)return;b.st=s;if(f?!f(b):!b.shot)return;const px=ox-b.x,pz=oz-b.z,u=px*b.c-pz*b.s,w=px*b.s+pz*b.c,du=dx*b.c-dz*b.s,dw=dx*b.s+dz*b.c;let t0=0,t1=bt,ax=-1,sg=0;for(let k=0;k<3;k++){const o=k==0?u:k==1?oy:w,d=k==0?du:k==1?dy:dw,lo=k==0?-b.hx:k==1?b.y0:-b.hz,hi=k==0?b.hx:k==1?b.y1:b.hz;if(Math.abs(d)<1e-7){if(o<lo||o>hi)return;continue}let a=(lo-o)/d,c=(hi-o)/d,g=-1;if(a>c){const q=a;a=c;c=q;g=1}if(a>t0){t0=a;ax=k;sg=g}if(c<t1)t1=c;if(t0>t1)return}if(ax<0)return;if(t0<bt){bt=t0;best={t:t0,b,nx:ax==0?sg*b.c:ax==2?sg*b.s:0,ny:ax==1?sg:0,nz:ax==0?-sg*b.s:ax==2?sg*b.c:0}}}
    let i=Math.floor((ox-X0)/C),j=Math.floor((oz-Z0)/C);const si=dx>0?1:-1,sj=dz>0?1:-1,tx=Math.abs(C/dx),tz=Math.abs(C/dz);let mx=dx?((i+(dx>0?1:0))*C+X0-ox)/dx:1e9,mz=dz?((j+(dz>0?1:0))*C+Z0-oz)/dz:1e9,t=0;while(t<bt){if(i>=0&&j>=0&&i<CW&&j<CH)for(const b of this.cells[j*CW+i])test(b);if(mx<mz){t=mx;mx+=tx;i+=si}else{t=mz;mz+=tz;j+=sj}if(t>max)break}return best}
  clear(ax,ay,az,bx,by,bz){const dx=bx-ax,dy=by-ay,dz=bz-az,d=Math.hypot(dx,dy,dz)||1;return!this.ray(ax,ay,az,dx/d,dy/d,dz/d,d,b=>b.shot&&b.mat!=='glass'&&b.mat!=='plant')}
  // ---- navigation
  buildNav(){const{block,cost}=this;block.fill(0);cost.fill(0);const r=.27;for(const b of this.boxes){if(!b.on||(!b.solid&&!b.nav)||(b.y1<.45&&!b.nav))continue;const ex=Math.abs(b.hx*b.c)+Math.abs(b.hz*b.s)+r,ez=Math.abs(b.hx*b.s)+Math.abs(b.hz*b.c)+r;const i0=Math.max(0,((b.x-ex-X0)/NS)|0),i1=Math.min(NW-1,((b.x+ex-X0)/NS)|0),j0=Math.max(0,((b.z-ez-Z0)/NS)|0),j1=Math.min(ND-1,((b.z+ez-Z0)/NS)|0);for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const dx=(i+.5)*NS+X0-b.x,dz=(j+.5)*NS+Z0-b.z,u=Math.abs(dx*b.c-dz*b.s),w=Math.abs(dx*b.s+dz*b.c);const k=j*NW+i;if(b.nav){if(u<=b.hx+.02&&w<=b.hz+.3)cost[k]=Math.max(cost[k],b.nav)}else if(u<b.hx+r&&w<b.hz+r)block[k]=1}}
    for(let k=0;k<block.length;k++)if(cost[k])block[k]=0;this.navDirty=false}
  cell(x,z){const i=((x-X0)/NS)|0,j=((z-Z0)/NS)|0;return i<0||j<0||i>=NW||j>=ND?-1:j*NW+i}
  // Dial's algorithm from the target outward. Distances in half-metres.
  flow(tx,tz,limit=170){if(this.navDirty)this.buildNav();const{work:dist,block}=this;dist.fill(1e9);let s=this.cell(tx,tz);if(s<0)return;if(block[s]){let bd=1e9,bs=s;const si=s%NW,sj=(s/NW)|0;for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){const a=si+i,b=sj+j;if(a<0||b<0||a>=NW||b>=ND)continue;const k=b*NW+a;if(!block[k]&&i*i+j*j<bd){bd=i*i+j*j;bs=k}}s=bs}
    const Q=this.q||(this.q=Array.from({length:1024},()=>[]));for(const a of Q)a.length=0;dist[s]=0;Q[0].push(s);this.fd=0;this.flim=limit*4;this.busy=true}
  // advance the flood for at most `ms`; swaps in the finished field when done so the crowd never sees a half-built one
  flowStep(ms){if(!this.busy)return true;const{work:dist,block,cost,q:Q}=this,R=4,t0=performance.now();for(let d=this.fd;d<this.flim;d++){const a=Q[d&1023];for(let n=0;n<a.length;n++){const k=a[n],dk=dist[k];if(dk*R<d-.51)continue;const i=k%NW,j=(k/NW)|0;for(let q=0;q<8;q++){const u=DX[q],v=DZ[q],I=i+u,J=j+v;if(I<0||J<0||I>=NW||J>=ND)continue;const m=J*NW+I;if(block[m])continue;if(u&&v&&(block[j*NW+I]||block[J*NW+i]))continue;const nd=dk+(u&&v?1.41:1)+cost[m];if(nd<dist[m]-.01){dist[m]=nd;const slot=(nd*R+.5)|0;if(slot-d<1023)Q[slot&1023].push(m)}}}a.length=0;if((d&7)===7&&performance.now()-t0>ms){this.fd=d+1;return false}}
    this.busy=false;const w=this.work;this.work=this.dist;this.dist=w;return true}
  // direction downhill for something at x,z -> [dx,dz,distance]
  steer(x,z,out){const{dist,block}=this;const fx=(x-X0)/NS-.5,fz=(z-Z0)/NS-.5,i=Math.round(fx),j=Math.round(fz);if(i<1||j<1||i>=NW-1||j>=ND-1){out[0]=0;out[1]=0;out[2]=1e9;return out}const k=j*NW+i,d0=dist[k];let bx=0,bz=0,bd=1e9;for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){if(!u&&!v)continue;const m=k+v*NW+u;if(block[m]||dist[m]>=1e8)continue;if(u&&v&&(block[k+u]||block[k+v*NW]))continue;const a=dist[m]+Math.hypot(i+u-fx,j+v-fz)*.6;if(a<bd){bd=a;bx=i+u-fx;bz=j+v-fz}}
    if(bd>=1e8){out[0]=out[1]=0;out[2]=1e9;return out}
    // look two cells further for smoother paths
    const l=Math.hypot(bx,bz)||1;out[0]=bx/l;out[1]=bz/l;out[2]=d0;return out}
}
// ---------------------------------------------------------------- tumbling debris (casings, planks, gibs, bins)
// Corner-contact rigid boxes with impulses against the ground and cylinder pushes against walls. Sleeps when still.
export class Debris{
  constructor(phys,groundY){this.ph=phys;this.gy=groundY;this.b=[]}
  add(o){const b={x:0,y:1,z:0,vx:0,vy:0,vz:0,q:[0,0,0,1],wx:0,wy:0,wz:0,hx:.05,hy:.05,hz:.05,m:1,e:.35,mu:.6,sleep:0,life:1e9,awake:true,n:0,...o};b.r=Math.min(.45,Math.hypot(b.hx,b.hz)*.8);b.I=b.m*(b.hx*b.hx+b.hy*b.hy+b.hz*b.hz)*.75+1e-6;this.b.push(b);return b}
  wake(b,vx,vy,vz,spin=6){b.awake=true;b.sleep=0;b.vx+=vx;b.vy+=vy;b.vz+=vz;b.wx+=(Math.random()-.5)*spin;b.wy+=(Math.random()-.5)*spin;b.wz+=(Math.random()-.5)*spin}
  step(dt){const h=dt;for(let n=this.b.length-1;n>=0;n--){const b=this.b[n];if(!b.awake){continue}b.life-=h;if(b.life<=0){b.end&&b.end(b);this.b.splice(n,1);continue}
      b.vy-=9.8*h;b.x+=b.vx*h;b.y+=b.vy*h;b.z+=b.vz*h;const q=b.q,hx=b.wx*h*.5,hy=b.wy*h*.5,hz=b.wz*h*.5,x=q[0],y=q[1],z=q[2],w=q[3];q[0]+=hx*w+hy*z-hz*y;q[1]+=hy*w+hz*x-hx*z;q[2]+=hz*w+hx*y-hy*x;q[3]-=hx*x+hy*y+hz*z;const l=1/Math.hypot(q[0],q[1],q[2],q[3]);for(let i=0;i<4;i++)q[i]*=l
      const X=q[0],Y=q[1],Z=q[2],W=q[3],m=[1-2*(Y*Y+Z*Z),2*(X*Y-Z*W),2*(X*Z+Y*W),2*(X*Y+Z*W),1-2*(X*X+Z*Z),2*(Y*Z-X*W),2*(X*Z-Y*W),2*(Y*Z+X*W),1-2*(X*X+Y*Y)];const g=this.gy(b.x,b.z);let touch=false
      if(b.y-Math.hypot(b.hx,b.hy,b.hz)<g){let deep=0;const vyb=b.vy;for(let c=0;c<8;c++){const a=c&1?b.hx:-b.hx,d=c&2?b.hy:-b.hy,e=c&4?b.hz:-b.hz,rx=m[0]*a+m[1]*d+m[2]*e,ry=m[3]*a+m[4]*d+m[5]*e,rz=m[6]*a+m[7]*d+m[8]*e,py=b.y+ry-g;if(py<0){touch=true;deep=Math.max(deep,-py);const vx=b.vx+b.wy*rz-b.wz*ry,vy=b.vy+b.wz*rx-b.wx*rz,vz=b.vz+b.wx*ry-b.wy*rx;if(vy<0){const k=1/(1/b.m+(rx*rx+rz*rz)/b.I);const j=-vy*(1+(vy<-1?b.e:0))*k*.55;const vt=Math.hypot(vx,vz)||1;const f=Math.min(b.mu*j,vt*k*.4);const jx=-vx/vt*f,jz=-vz/vt*f;b.vx+=jx/b.m;b.vy+=j/b.m;b.vz+=jz/b.m;b.wx+=(ry*jz-rz*j)/b.I;b.wy+=(rz*jx-rx*jz)/b.I;b.wz+=(rx*j-ry*jx)/b.I}}}b.y+=deep*.7;if(touch&&vyb<-1.2&&b.hit)b.hit(b,-vyb)}
      if(b.vx*b.vx+b.vz*b.vz>.04&&b.y<g+2.4&&b.wall!==false){const ox=b.x,oz=b.z;const p={x:b.x,z:b.z};const hb=this.ph.circle(p,b.r,{y:b.y-.1,climb:.05,pass:q=>q===b.own});if(hb){const nx=p.x-ox,nz=p.z-oz,L=Math.hypot(nx,nz)||1,vn=(b.vx*nx+b.vz*nz)/L;b.x=p.x;b.z=p.z;if(vn<0){b.vx-=nx/L*vn*1.35;b.vz-=nz/L*vn*1.35;b.wy+=(Math.random()-.5)*3}}}
      const d=touch?Math.exp(-2.2*h):Math.exp(-.15*h);b.wx*=d;b.wy*=d;b.wz*=d;if(touch){const f=Math.exp(-1.2*h);b.vx*=f;b.vz*=f}
      if(touch&&b.vx*b.vx+b.vy*b.vy+b.vz*b.vz<.05&&b.wx*b.wx+b.wy*b.wy+b.wz*b.wz<.5){b.sleep+=h;if(b.sleep>.35){b.awake=false;b.rest&&b.rest(b)}}else b.sleep=0}}
}
