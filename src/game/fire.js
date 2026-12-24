// Fire that lives on the ground. The street is cut into half-metre cells; each knows what it has to burn (dry leaves, grass,
// floorboards, carpet, rubble, spilled petrol). A burning cell heats its neighbours, more of it downwind, and they catch when they
// have had enough. Grass flares and dies, leaves carry it, petrol races, wood keeps going. What burnt stays black.
import {U,WORLD} from '../engine/shared.js'
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),C=2,W=WORLD.w*C,H=WORLD.d*C,MAX=170
const NB=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,.62],[1,-1,.62],[-1,1,.62],[-1,-1,.62]]
export class GroundFire{
  constructor(G){this.G=G;this.T=G.town;this.fuel=new Float32Array(W*H).fill(-1);this.need=new Float32Array(W*H);this.heat=new Float32Array(W*H);this.oil=new Float32Array(W*H);this.st=new Uint8Array(W*H);this.kind=new Uint8Array(W*H);this.act=[];this.tk=0;this.dk=0;this.L=[];this.near=null}
  idx(x,z){const i=((x-WORLD.x0)*C)|0,j=((z-WORLD.z0)*C)|0;return i<1||j<1||i>=W-1||j>=H-1?-1:j*W+i}
  look(c){const T=this.T,x=(c%W+.5)/C+WORLD.x0,z=((c/W|0)+.5)/C+WORLD.z0,s=T.surfAt(x,z),r=T.fill?.[(((z-WORLD.z0)*4)|0)*T.SW+(((x-WORLD.x0)*4)|0)]||0;let f=0,n=1.2,k=0;const q=rnd(.45,1.25)
    if(s===0&&!(T.digOn&&T.digAt(x,z)>.08)){const l=T.maskAt(x,z)[0];f=.8+rnd(.7)+l*4.5;n=q*(1.05-.62*l);k=l>.3?1:0}else if(s===3||s===8){f=rnd(6,11);n=q*1.1;k=2}else if(s===4){f=rnd(5,8);n=q*.8;k=2}
    if(r>.06){f=Math.max(f,rnd(5,12));n=q*1.05;k=2}this.fuel[c]=f;this.need[c]=n;this.kind[c]=k}
  spill(x,z,r,v=1){const n=Math.ceil(r*C),dx=rnd(-.5,.5),dz=rnd(-.5,.5);for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){const X=x+i/C,Z=z+j/C,d=Math.hypot(i,j)/C/r+rnd(-.22,.22)-(i*dx+j*dz)/C/r*.5;if(d>1)continue;const c=this.idx(X,Z);if(c<0||this.T.surfAt(X,Z)===7)continue;this.oil[c]=Math.max(this.oil[c],v*rnd(2.5,6.5)*(1.15-d*.7));if(this.st[c]===2)this.st[c]=0}}
  ignite(x,z,s=1){const c=this.idx(x,z);if(c>=0){this.light(c);if(s>.9)for(const[i,j]of NB)if(rnd()<.45)this.light(c+i+j*W)}}
  light(c){if(this.st[c]||this.act.length>=MAX)return false;if(this.fuel[c]<0)this.look(c);const o=this.oil[c],f=this.fuel[c]*(1-.55*U.uWet.value)+o;if(f<.35)return false;const x=(c%W+.5)/C+WORLD.x0+rnd(-.16,.16),z=((c/W|0)+.5)/C+WORLD.z0+rnd(-.16,.16),k=o>.3?3:this.kind[c];this.st[c]=1;this.oil[c]=0
    this.act.push({c,x,z,y:this.G.groundAt(x,z)+(this.T.rubOn&&k===2?.05:0),t:0,T:f,k,sd:rnd(9),w:[.62,.80,.95,1.05][k],h:[.40,.78,1.10,1.35][k]*rnd(.75,1.2),q:0});this.G.gfx.scars.mark(x,z,{temp:true,char:[rnd(.85,1.2),k?rnd(.80,.98):rnd(.62,.86)]});return true}
  update(dt){const G=this.G,A=this.act;this.near=null;if(!A.length){if(this.L.length||G.zombies.fire.src.length)this.lights(dt);return}
    const F=G.fx,v=G.view,wet=U.uWet.value,w=U.uWind.value,wx=w.x*.55,wz=(w.y||0)*.55,busy=F.n>F.N*.72?.35:1;this.tk+=dt;const step=this.tk>=.1;let nd=1e9
    for(let i=A.length-1;i>=0;i--){const a=A[i];a.t+=dt*(1+wet*1.4);const u=a.t/a.T;if(u>=1){this.st[a.c]=2;A.splice(i,1);if(rnd()<.35)F.add(a.x,a.y+.1,a.z,w.x*.5,rnd(.4,.9),0,{size:.16,grow:.42,life:rnd(1.6,3.2),drag:.4,tile:1,lit:.8,col:[.14,.135,.13],a:.24,spin:rnd(-.4,.4),fade:2});continue}
      const k=a.q=Math.min(1,a.t*4)*Math.min(1,(1-u)*2.6);
      if(step){const e=.1*k*[.62,.60,.34,2.1][a.k]*(1-.7*wet);for(const[dx,dz,m]of NB){const c=a.c+dx+dz*W;if(this.st[c]||c<0||c>=W*H)continue;if(this.fuel[c]<0)this.look(c);const o=this.oil[c];if(this.fuel[c]+o<.35)continue;this.heat[c]+=e*m*Math.max(.15,1+(dx*wx+dz*wz)*m)*(o>.3?7:1);if(this.heat[c]>this.need[c]*(1+1.8*wet)&&this.clear(a,c))this.light(c)}}
      const d=Math.hypot(a.x-G.player.x,a.z-G.player.z);if(d<nd){nd=d;this.near=a}
      if(Math.abs(a.x-v.x)>v.rx+1||Math.abs(a.z-v.z)>v.rz+2)continue;const fl=.78+.22*Math.sin(G.time*(9+a.sd)+a.sd*7);F.fl.add(a.x,a.y+.01,a.z,a.w*(.7+.3*k),a.h*(.45+.55*k)*fl,a.sd,k);if(a.k===3&&k>.5)F.fl.add(a.x+Math.sin(a.sd*9)*.22,a.y+.02,a.z-.12,a.w*.7,a.h*1.25*fl,a.sd+4.1,k*.9)
      if(rnd()<dt*[1.1,1.7,2.6,3.2][a.k]*k*busy)F.fire(a.x,a.y,a.z,[.38,.6,.85,1][a.k]);if(rnd()<dt*[.35,.6,.7,1.1][a.k]*k*busy){const b=[.13,.12,.06,.020][a.k];F.add(a.x+rnd(-.2,.2),a.y+a.h*.8,a.z,w.x*.7+rnd(-.2,.2),rnd(1.1,2.3),rnd(-.2,.2),{size:rnd(.18,.34),grow:rnd(.5,.95),life:rnd(1.8,3.6),drag:.3,tile:rnd()<.5?1:2,lit:.75,col:[b*1.04,b,b*.96],a:a.k===3?.5:.26,spin:rnd(-.5,.5),fade:2})}
      if(a.k<2&&rnd()<dt*.8)F.add(a.x,a.y+.1,a.z,w.x+rnd(-.6,.6),rnd(1,2.6),rnd(-.6,.6),{size:rnd(.012,.022),life:rnd(.6,1.6),drag:.8,grav:-.6,tile:10,col:[5,1.3,.15],spin:rnd(-8,8),fade:1})}
    if(step)this.tk=0;this.lights(dt);this.dk-=dt;if(this.dk<0){this.dk=.25;if(nd<.55)G.player.hurt(4,null,0,'fire',true);for(const e of G.zombies.list)if(!e.dead&&e.burn<=0&&(e.y||0)<1.2){const c=this.idx(e.x,e.z);if(c>=0&&this.st[c]===1)G.zombies.fire.light(e,e.x+rnd(-.3,.3),e.z+rnd(-.3,.3),.12)}}}
  // a wall stops it
  clear(a,c){const x=(c%W+.5)/C+WORLD.x0,z=((c/W|0)+.5)/C+WORLD.z0;return this.G.phys.clear(a.x,.35,a.z,x,.35,z)}
  // a handful of lights shared out over everything that burns
  lights(dt){const lf=this.G.gfx.lf,K=[];for(const S of[this.act,this.G.zombies.fire.src])for(const a of S){let b=null,bd=2.6;for(const k of K){const d=Math.hypot(k.x/k.n-a.x,k.z/k.n-a.z);if(d<bd){bd=d;b=k}}const q=a.q*[.45,.8,1.1,1.6][a.k]+.001;if(b){b.x+=a.x*q;b.z+=a.z*q;b.n+=q}else if(K.length<5)K.push({x:a.x*q,z:a.z*q,n:q})}
    for(const l of this.L)l.w=0;for(const k of K){const x=k.x/k.n,z=k.z/k.n;let b=null,bd=2.5;for(const l of this.L)if(!l.w){const d=Math.hypot(l.x-x,l.z-z);if(d<bd){bd=d;b=l}}if(!b&&this.L.length<7){b=lf.add({x,y:1.2,z,r:1,g:.42,b:.10,i:0,range:10,dyn:true,kind:'fire'});this.L.push(b)}if(b){const e=1-Math.exp(-dt*4);b.x+=(x-b.x)*e;b.z+=(z-b.z)*e;b.w=Math.min(17,5*Math.sqrt(k.n)+k.n*.35)}}
    const t=this.G.time;for(let i=this.L.length-1;i>=0;i--){const l=this.L[i];l.v=(l.v||0)+(l.w-(l.v||0))*(1-Math.exp(-dt*5));l.i=l.v*(.80+.20*Math.sin(t*13+l.x)*Math.sin(t*17.3+l.z));if(!l.w&&l.v<.15){lf.remove(l);this.L.splice(i,1)}}}
  reset(){for(const l of this.L)this.G.gfx.lf.remove(l);this.L.length=this.act.length=0;this.fuel.fill(-1);this.heat.fill(0);this.oil.fill(0);this.st.fill(0)}
}
