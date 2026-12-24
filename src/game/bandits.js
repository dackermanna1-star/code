// The living who come for what is left: people with guns who use cover, lean out to shoot, keep heads down for each other,
// run wide round the side, throw things, shout, bleed, bandage each other's work and leave their weapons where they fall
import {Player} from './player.js'
import {GUNS,ATT,newGun,GunModel} from './weapons.js'
import {rotL,angd} from '../engine/anim.js'
import {glb} from '../engine/assets.js'
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),pick=a=>a[(Math.random()*a.length)|0],cl=(x,a,b)=>x<a?a:x>b?b:x,hyp=Math.hypot,PI=Math.PI
const ss=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)}
export const ROLES={
 scav:{guns:['pistol','pistol','revolver','machine_pistol'],up:['smg','revolver','machine_pistol','ak'],hp:90,acc:1.12,range:[5,10],cash:45},
 rifle:{guns:['ar','ak','smg','ar'],up:['ar','ak'],hp:115,acc:.92,range:[7,13],cash:60},
 breacher:{guns:['shotgun','shotgun','dbl_barrel'],up:['shotgun','auto_shotgun'],hp:135,acc:1,range:[4,8],cash:70},
 marksman:{guns:['dmr'],hp:95,acc:.5,range:[11,17],cash:80},
 heavy:{guns:['lmg'],hp:180,vest:200,helm:1,acc:1.2,range:[7,13],cash:140,body:'raider_c'},
 blade:{guns:['machete','hatchet','bat'],hp:125,acc:1,range:[0,3],cash:45,blade:true}}
// what one round does to somebody with a jacket on; how many go in a burst
const STING={pistol:10.5,revolver:24,machine_pistol:5.8,smg:7,shotgun:4.2,dbl_barrel:4.1,auto_shotgun:3.4,ar:9.6,ak:11.6,dmr:32,lmg:7}
const BURST={pistol:[2,4],revolver:[1,2],machine_pistol:[6,11],smg:[4,8],shotgun:[1,2],dbl_barrel:[1,2],auto_shotgun:[2,4],ar:[3,6],ak:[3,5],dmr:[1,2],lmg:[12,24]}
const VOICE={raider_a:0,raider_b:1,raider_c:2,raider_d:3},LIMBS=b=>b>=14?.75:b>=7?.75:b===5?1.7:1
let N=0
export class Bandit extends Player{
  constructor(G,who,o){super(G,who);G.scene.remove(this.back.root);this.born(o)}
  reset(){} // the base class asks for this before there is anybody to reset
  sling(){this.backI=null}
  born(o){const G=this.G,R=ROLES[o.role],k=G.bandits.k;Object.assign(this,{npc:true,light:null,type:'bandit',role:o.role,R,v:VOICE[this.name]??0,id:900000+(++N),r:.28,rate:rnd(.95,1.06)});this.T={human:true,cash:R.cash+k*8,xp:20,r:.28,speed:[1,1]};this.zero(o.x,o.z);this.y=G.groundAt(o.x,o.z);this.hp=this.maxhp=R.hp*(1+.05*k);this.vest=R.vest||0;this.helm=R.helm||0;this.band=rnd()<.6?1:0;this.armor=0;this.perks={reload:1.25,spread:.55,recoil:.8,stamcost:.4};this.nades={frag:!R.blade&&rnd()<(k<2?.25:.6)?(k>4&&rnd()<.4?2:1):0,molotov:k>1&&rnd()<.4?1:0,c4:0};this.gp=rnd(4)
    const id=pick(R.up&&rnd()<(k-2)*.28?R.up:R.guns),g=newGun(id),A=g.att;if(!GUNS[id].melee){if(o.role==='marksman'){A.laser='laser';A.optic='scope'}else{if(rnd()<.35)A.optic=pick(['reddot','holo']);if(rnd()<.25&&GUNS[id].slots.includes('under'))A.under='grip';if(rnd()<.12&&GUNS[id].slots.includes('muzzle'))A.muzzle='suppressor';if(rnd()<.2&&GUNS[id].slots.includes('mag'))A.mag='ext_mag'}for(const s in A)if(!GUNS[id].slots.includes(s))delete A[s];g.reserve=Infinity}
    this.slots=R.blade?[null,null,g]:[g,null,newGun(pick(['bat','crowbar']))];this.slot=-1;this.equip(R.blade?2:0,true);if(this.cur.att.mag)this.cur.ammo=this.w.mag;const s=rnd(.82,1.1);G.crowd.tint(this.row,[s*rnd(.95,1.05),s,s*rnd(.93,1.05)],[s,s*rnd(.96,1.04),s],[1,1,1]);this.yaw=this.ys.x=this.cs.x=this.aimYaw=o.yaw||0;this.ay=this.aimYaw
    this.I={};Object.assign(this,{near_:1e9,nearT:0,ox_:0,oz_:0,gv:2,jam:0,st:'come',sT:0,alert:false,supp:0,eyeT:rnd(.2),sees:false,seenT:-9,track:0,bn:0,bp:0,tok:false,cov:null,path:null,pt:0,pi:0,covT:0,relT:rnd(7,13),wait:0,lean:0,ln:0,want_:0,sig:0,s1:rnd(9),s2:rnd(9),zt:null,ztT:rnd(.4),nadeW:rnd(5,12),duck:null,still:0,tap:0,blk:0,lineT:0,pain:0,tgt:{x:0,y:1.2,z:0},goal:o.goal||null,sq:o.sq||0,flank:0,far:0,kickT:0,cycles:0});this.sk.stand(this.P,this.x,this.y,this.z,this.yaw)}
  dmgMul(){return .8}
  sting(w){const k=this.G.bandits.k;return(STING[this.cur.id]||8)*(k<2?.8:k<3?.9:1+.048*(k-2))*(w.fire?1.1:1)}
  // ---------------------------------------------------------- hurt
  hurt(d,src,kb=0,kind='hit',tick=false){const Z=this.G.zombies;if(this.dead)return;const dx=src?this.x-src.x:0,dz=src?this.z-src.z:0,l=hyp(dx,dz)||1,J=this.sk.J,b=pick([2,3,3,7,8,11,12]);Z.damage(this,{dmg:d*1.6,bone:b,x:J[b*3]-dx/l*.12,y:J[b*3+1],z:J[b*3+2]-dz/l*.12,dx:dx/l,dy:0,dz:dz/l,kind:tick?'fire':'melee',knock:1,foe:true})}
  // the body's answer to a round, on the same springs that carry the recoil
  flinch(fw,sd,k,b){const S=this.S;S.torso.v=cl(S.torso.v+fw*k*7,-9,9);S.twist.v=cl(S.twist.v+(isA(b)?(b<10?-1:1)*1.3:sd)*k*7,-9,9);S.drop.v-=.6*k;S.pitch.v+=2.4*k;S.roll.v+=sd*k*3;S.leanS.v+=sd*k*1.6;S.leanF.v+=fw*k*1.1}
  onHit(h,dmg){this.supp=Math.min(2,this.supp+.55+dmg*.006);this.track=0;this.alert=true;this.hitT=this.G.time;if(this.med)this.undress();if(this.st==='come'||this.st==='seek')this.G.bandits.contact(this);if(this.st==='peek'&&dmg>12){this.bn=0;this.set(this.cov?'cover':'open')}const M=this.G.bandits;if(this.hp<this.maxhp*.38&&this.hp>0&&!this.backed&&!this.R.blade){this.backed=true;this.set('back');M.say(this,rnd()<.6?'medic':'back',.7)}}
  // what it says when hurt; screams are not kept waiting for a turn
  yell(k,vol=1){this.G.audio?.play(k+this.v,this.x,1.55,this.z,{vol,rate:this.rate})}
  fumble(){this.cancelReload();this.undress();Object.assign(this,{roll:0,vault:null,swing:0,quick:0,toss:0,raise:0,ln:0,lean:0,bn:0,tok:false,sig:0,path:null})}
  back_(){this.set(this.R.blade?'rush':this.cov?'move':'open');this.wait=rnd(.2,.5)}
  dies(h){const G=this.G;this.fumble();this.unroll();const head=h.bone===5||h.bone===4;if(!head||rnd()<.25)this.yell('b_death',1);G.bandits.fell(this,h);this.dropGun()}
  dropGun(){super.dropGun();const b=this.gunDrop,s=this.S;b.vx+=this.vx*.6;b.vz+=this.vz*.6;this.G.bandits.lay(this.gun,b,this.cur);this.gun=null}
  // ---------------------------------------------------------- senses
  eye(){return this.y+(this.cr>.5&&!this.vault?1.0:1.52)}
  // a clear line for a bullet, ignoring the car somebody is sitting in
  line(ax,ay,az,bx,by,bz){const dx=bx-ax,dy=by-ay,dz=bz-az,d=hyp(dx,dy,dz)||1,car=this.G.drive.car;return!this.G.phys.ray(ax,ay,az,dx/d,dy/d,dz/d,d-.15,b=>b.shot&&b.mat!=='glass'&&b.mat!=='plant'&&!(car&&b.ref===car))}
  set(s){this.near_=1e9;this.nearT=0;if(this.st===s)return;if(s!=='peek'&&s!=='open'&&s!=='rush')this.tok=false;this.st=s;this.sT=0;this.bn=0;this.ln=0;this.raise=0;if(s==='move'||s==='back'||s==='seek')this.path=null}
  // ---------------------------------------------------------- one frame
  think(dt){const G=this.G,v=G.view,I=this.I;this.visible=Math.abs(this.x-v.x)<v.rx+1.6&&this.z-v.z<v.rz+2.6&&v.z-this.z<v.rz+1.6;Object.assign(I,{mx:0,mz:0,sprint:false,aim:false,fire:false,firePressed:false,crouchHit:false,dodge:false,heal:false,reload:false,melee:false,nade:false,slot:null,nextW:0})
    if(this.state!=='getup')this.ai(dt,I);this.lean+=(this.ln-this.lean)*(1-Math.exp(-8*dt));this.update(dt,I);if(this.rag||this.dead)return
    // shoulder room
    const push=(o,R)=>{const dx=this.x-o.x,dz=this.z-o.z,q=dx*dx+dz*dz;if(q<R*R&&q>1e-6){const l=Math.sqrt(q),w=Math.min(.05,(R-l)*.5);this.x+=dx/l*w;this.z+=dz/l*w}};for(const o of G.zombies.list)if(o!==this&&!o.dead&&!o.rag&&Math.abs(o.x-this.x)<1&&Math.abs(o.z-this.z)<1)push(o,(o.r+.28)*1.05);if(!G.player.dead&&!G.player.car&&!G.player.vault)push(G.player,.58)}
  ai(dt,I){const G=this.G,M=G.bandits,p=G.player,R=this.R,K=M.know,w=this.w,pd=this.pd=hyp(p.x-this.x,p.z-this.z);this.sT+=dt;this.supp=Math.max(0,this.supp-dt*.5);this.wait-=dt;this.nadeW-=dt;this.pain-=dt
    // eyes: on the player, and on anything rotten that comes too close
    if((this.eyeT-=dt)<0){this.eyeT=rnd(.1,.18);const cy=p.y+(p.cr>.5?.8:1.25);this.sees=!p.dead&&pd<32&&this.line(this.x,this.eye(),this.z,p.x,cy,p.z);if(this.sees&&(this.alert||pd<(p.light?19:15))){K.x=p.x;K.z=p.z;K.t=G.time;this.seenT=G.time;if(!M.met&&(this.visible||pd<13))M.contact(this)}}
    if((this.ztT-=dt)<0){this.ztT=rnd(.25,.45);let b=null,bd=this.alert&&this.sees?16:42;for(const e of G.zombies.list){if(e.T.human||!G.zombies.up(e))continue;const q=(e.x-this.x)**2+(e.z-this.z)**2;if(q<bd&&this.line(this.x,1.4,this.z,e.x,1.1,e.z)){bd=q;b=e}}if(b&&!this.zt){this.alert=true;if(bd<14)M.say(this,'back',.9)}this.zt=b}
    const z=this.zt&&!this.zt.dead?this.zt:null,T=this.tgt;if(z){const J=z.sk.J;T.x=J[9];T.y=J[10]+.12;T.z=J[11]}else{const J=p.sk.J,k=this.sees&&!p.dead;T.x=k?(p.car?p.x:J[9]):K.x;T.z=k?(p.car?p.z:J[11]):K.z;T.y=k?(p.car?1.05:J[10]+.02):1.15}
    const on=z?true:this.sees&&!p.dead;this.on=on;this.track=on&&!this.sprint?this.track+dt:Math.max(0,this.track-dt*2)
    if(this.burn>0){this.ablaze(dt,I);this.point(dt);return}
    if(p.dead){this.crouch=false;this.alert=G.time-K.t<4;if(!this.cheer){this.cheer=1;G.after(rnd(1,3),()=>{if(!this.dead)M.say(this,'taunt',1)})}T.y=.4;this.point(dt);return}
    if(!this.duck)this.mind(dt,I,on,z,pd);else this.dodge(dt,I);this.point(dt)}
  // the gun comes round as fast as arms can swing it, and never holds quite still
  point(dt){const p=this.G.player,t=this.G.time,I=this.I,a=this.aim,mv=hyp(I.mx,I.mz);let tx=this.tgt.x,tz=this.tgt.z,ty=this.tgt.y;const looking=mv>.3&&(I.sprint||!this.alert||!this.on&&this.st!=='cover'&&this.st!=='peek');if(looking){tx=this.x+I.mx*6;tz=this.z+I.mz*6;ty=this.y+1.1}const d=Math.max(1.2,hyp(tx-this.x,tz-this.z)),want=Math.atan2(tx-this.x,tz-this.z),da=angd(this.ay,want);this.ay+=cl(da*(1-Math.exp(-9*dt)),-7*dt,7*dt);this.off=Math.abs(da)
    let e=.034*this.R.acc*this.G.bandits.soft*(1+2.4*Math.exp(-this.track/.55))*(1+.75*this.supp)*(1+this.G.bandits.ease)*(this.raise>.2?2.6:1)*(1+.25*hyp(this.vx,this.vz));if(!this.zt&&!looking){const c=Math.cos(want),s=Math.sin(want),cr=Math.abs(p.vx*c-p.vz*s);e*=.8+.24*cr+(p.roll>0?1.6:0);if(p.cr>.5&&cr<.5)e*=.9}if(looking)e*=.3
    const wx=e*(Math.sin(t*3.3+this.s1)+.55*Math.sin(t*8.1+this.s2)),wy=e*.5*(Math.sin(t*2.7+this.s2)+.5*Math.sin(t*6.9+this.s1)),A=this.ay+wx;a.x=this.x+Math.sin(A)*d;a.z=this.z+Math.cos(A)*d;a.y=ty+wy*d+(this.raise>.2?.25:0)}
  // ---------------------------------------------------------- feet
  // walk or run to a place round whatever is in between; returns how far is left
  go(dt,I,x,z,run){const G=this.G,M=G.bandits,b=this.touch;if(!this.path||hyp(x-this.gx,z-this.gz)>.7||(this.pt-=dt)<0){if(M.budget>0){M.budget--;this.path=G.phys.path(this.x,this.z,x,z)||[[x,z]];this.gx=x;this.gz=z;this.pt=rnd(2.2,3.4);this.pi=0}else if(!this.path)return 99}
    const P=this.path;let q=P[this.pi],d=hyp(q[0]-this.x,q[1]-this.z);while(this.pi<P.length-1&&d<.55){q=P[++this.pi];d=hyp(q[0]-this.x,q[1]-this.z)}let rest=0;for(let i=this.pi+1;i<P.length;i++)rest+=hyp(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);const last=this.pi===P.length-1;if(last){q=[x,z];d=hyp(x-this.x,z-this.z);if(d<.16)return 0}
    let mx=(q[0]-this.x)/d,mz=(q[1]-this.z)/d;const k=last?cl(d/.55,.35,1):1
    // round each other rather than through
    for(const o of M.list)if(o!==this&&!o.dead&&!o.rag){const ox=o.x-this.x,oz=o.z-this.z,l=hyp(ox,oz);if(l<1.3&&(ox*mx+oz*mz)>.3*l){const s=ox*mz-oz*mx>0?-1:1;mx+=mz*s*-.6*(1.3-l);mz+=mx*s*.6*(1.3-l)}}
    const l=hyp(mx,mz)||1;I.mx=mx/l*k;I.mz=mz/l*k;I.sprint=run&&d+rest>1.6;this.crouch=false;this.raise=0
    const v=Math.min(6,hyp(this.x-this.ox_,this.z-this.oz_)/dt);this.ox_=this.x;this.oz_=this.z;this.gv+=(v-this.gv)*Math.min(1,dt*9);this.still=this.gv<.4?this.still+dt:0;if(this.gv>1)this.jam=Math.max(0,this.jam-dt);this.kickT-=dt
    if(b&&b.ref&&(this.still>.12||b.nav)){const r=b.ref,into=(b.x-this.x)*mx+(b.z-this.z)*mz>-.5;if(into&&(r.type==='door'||r.type==='slide'||r.type==='garage')&&!r.open&&!r.gone){if(this.kickT<0){this.kickT=.7;if(r.boards>0||this.role==='breacher'||r.type==='slide'){G.breakable.hit(r,r.type==='garage'?160:90,this);this.S.drop.v-=1.4;this.S.torso.v+=2}else G.toggle(r)}}
      else if(into&&r.type==='window'){if(r.boards>0||!r.broken){if(this.kickT<0){this.kickT=.55;G.breakable.hit(r,55,this);this.S.torso.v+=2.5}}else if(this.kickT<0){this.kickT=1.2;this.tryVault(mx/l,mz/l)}}
      else if(this.still>.3&&this.kickT<0&&b.y1<1.12&&b.solid){this.kickT=1.4;this.tryVault(mx/l,mz/l)}}
    if(this.still>.7){this.still=0;this.pt=0;this.jam++;const s=rnd()<.5?1:-1;this.vx+=mz*s*2;this.vz-=mx*s*2}
    return d+rest}
  // ---------------------------------------------------------- trigger finger
  // starts a burst; the hand does the rest
  volley(dt,I,loose){const w=this.w,g=this.cur;if(w.melee||this.reloadT>0||this.med||this.sw>0||this.vault||this.roll>0)return false;if(g.ammo<=0){I.reload=true;this.bn=0;return false}
    if(this.bn<=0){if(this.bp>0){this.bp-=dt;return false}if(!loose&&(!this.on||this.off>.16||this.track<(this.role==='marksman'?.6:.2)))return false;const B=BURST[g.id]||[2,4];this.bn=Math.min(g.ammo,Math.round(rnd(...B)*(this.zt?1.3:1)));this.a0=g.ammo;this.tap=0;this.blk=0;this.bt=0}
    // not through a friend
    if((this.lineT-=dt)<0){this.lineT=.09;this.ff=false;const s=Math.sin(this.ay),c=Math.cos(this.ay),D=hyp(this.tgt.x-this.x,this.tgt.z-this.z);for(const o of this.G.bandits.list){if(o===this||o.dead)continue;const dx=o.x-this.x,dz=o.z-this.z,a=dx*s+dz*c;if(a>0&&a<D&&Math.abs(dx*c-dz*s)<.42+a*.03){this.ff=true;break}}}
    this.bt+=dt;if(this.ff){this.blk+=dt;if(this.blk>.5){this.bn=0;this.bp=.4;return true}return false}
    if(w.auto)I.fire=true;else if((this.tap-=dt)<0){I.firePressed=true;this.tap=(w.pump?.95:w.id==='revolver'?.72:w.id==='dmr'?.62:rnd(.24,.4))}
    if(this.a0-g.ammo>=this.bn||g.ammo<=0||this.bt>5){this.bn=0;this.bp=rnd(.2,.55)*(w.id==='lmg'?1.6:1);this.nb=(this.nb||0)+1;return true}return false}
  // ---------------------------------------------------------- what to do next
  mind(dt,I,on,z,pd){const G=this.G,M=G.bandits,p=G.player,K=M.know,R=this.R,w=this.w,c=this.cov,lost=G.time-K.t
    if(R.blade)return this.blade(dt,I,z,pd)
    // the dead do not wait for anybody to finish
    if(z){const d=hyp(z.x-this.x,z.z-this.z);if(d<1.5&&this.quick<=0&&this.off<.6&&this.reloadT<=0)I.melee=true;else if(d<5.2||!this.sees||this.st==='come'){this.crouch=false;this.volley(dt,I);if(d<3&&this.quick<=0){const a=Math.atan2(this.x-z.x,this.z-z.z);I.mx=Math.sin(a)*.8;I.mz=Math.cos(a)*.8}if(d<5.2||this.st==='come')return}}
    if(pd<1.35&&this.sees&&this.quick<=0&&this.reloadT>0&&this.off<.6){this.cancelReload();I.melee=true;return}
    switch(this.st){
    case'come':{ // on the way in: rifles low, eyes open
      if(M.met&&this.sT>.4+this.s1*.12){this.alert=true;M.settle(this,'come');return}this.alert=pd<20;const g=this.goal||[K.x,K.z];const r=this.go(dt,I,g[0],g[1],pd>19);if(r<3&&this.goal)this.goal=null;if(this.sees&&this.alert&&pd<18)M.contact(this);return}
    case'seek':{if(this.sees){M.settle(this,'move');return}this.alert=true;if(rnd()<dt*.12)M.say(this,'look',1,3);const r=this.go(dt,I,K.x+Math.sin(this.s1*7)*1.6,K.z+Math.cos(this.s1*7)*1.6,pd>13);if(r<1.2||this.sT>9){K.x=p.x;K.z=p.z;K.t=G.time-2;if(r<1.2&&pd<7){M.settle(this,rnd()<.6?'flank':'move');return}this.sT=0}if(this.reloadT<=0&&this.cur.ammo<w.mag*.5)I.reload=true;return}
    case'move':case'back':{if(!c){M.settle(this,this.st==='back'?'far':'move');return}const run=this.st==='back'||this.supp>.7||this.runs;const r=this.go(dt,I,c.x,c.z,run&&this.lim<.75);if(r<=.2||r<.55&&this.still>.25){this.set('cover');this.wait=rnd(.25,.75)+this.supp*.5;this.cycles=0;this.relT=rnd(4,8.5)*(this.role==='heavy'?1.6:1);this.runs=false;return}
      if(r<this.near_-.35){this.near_=r;this.nearT=0}else if(r<90)this.nearT+=dt;if(r>90&&this.sT>1.5||this.sT>10||this.jam>1.5||this.nearT>3){if(this.jam>1.5||this.nearT>3){M.bad.push([c.x,c.z]);if(M.bad.length>24)M.bad.shift();this.jam=0}this.cov=null;this.set('open');return}
      if(!I.sprint&&on&&r>1&&M.token(this)&&this.role!=='marksman')this.volley(dt,I);else if(this.reloadT<=0&&this.cur.ammo<w.mag*.3&&!I.sprint)I.reload=true;return}
    case'cover':{if(!c){this.set('open');return}const off=hyp(c.x-this.x,c.z-this.z);if(off>.3)this.go(dt,I,c.x,c.z,false);this.crouch=c.low||this.supp>.6||!!this.med||c.duck;this.alert=true;const busy=this.reloadT>0||!!this.med;
      if(!busy&&this.cur.ammo<w.mag*(this.supp>.4?.6:.4)){I.reload=true;if(rnd()<.55)M.say(this,'reload',.95);return}
      if(!busy&&this.band>0&&(this.hp<this.maxhp*.55||this.bleeding>1)&&pd>5&&!M.nurse()&&this.wait<.4){if(this.dress()){this.crouch=true;return}}
      if(busy){if(pd<2.6&&this.sees){this.undress();this.set('open')}return}
      // somebody has come round the side
      if(this.sees&&this.crouch&&c.low&&this.sT>.6){this.open=(this.open||0)+dt;if(this.open>.35){this.open=0;if(pd<6||rnd()<.5){this.set('open')}else M.settle(this,'move');return}}else this.open=0
      if(this.nadeW<0&&this.sT>.5&&M.lob(this,I,pd,lost))return
      // round the corner or over the top without looking
      if(this.blind>0){this.blind-=dt;this.raise=.46;this.track=0;this.volley(dt,I,true);if(this.blind<=0){this.raise=0;this.bn=0;this.wait=rnd(.7,1.4)}return}
      if(c.low&&this.supp>.75&&this.sT>.8&&rnd()<dt*.5&&!/dmr|shotgun|dbl_barrel/.test(w.id)&&M.token(this)){this.blind=rnd(.6,1.1);this.bp=0;return}
      if(c.hide&&this.wait<0&&!busy){if(M.token(this)&&this.supp<.6){this.set('open');this.covT=rnd(2.5,5);return}this.relT=Math.min(this.relT,rnd(.3,1.6));this.wait=2}this.relT-=dt;if(this.supp<.5&&(this.relT<0||lost>5)){if(lost>5){this.set('seek');M.say(this,'look',.8,3);if(rnd()<.6)M.sign(this,'go');return}const f=rnd();M.settle(this,this.role==='breacher'||f<.42?'push':f<.8?'flank':'move');return}
      if(!c.hide&&this.wait<0&&this.supp<(this.role==='heavy'?1.2:.8)&&M.token(this)){this.nb=0;this.bursts=1+(rnd(2.4)|0);this.bp=0;this.set('peek');this.track=0;if(this.role==='heavy')M.say(this,'supp',1);return}
      if(!this.tok&&rnd()<dt*.07)M.say(this,'taunt',1);return}
    case'peek':{if(!c){this.set('open');return}this.crouch=false;if(!c.low){const d=hyp(c.px-this.x,c.pz-this.z);this.ln=c.side;if(d>.14){I.mx=(c.px-this.x)/d*Math.min(.62,d*3);I.mz=(c.pz-this.z)/d*Math.min(.62,d*3)}}
      I.aim=true;const pin=!on&&lost<3.2&&this.track<=0&&!/dmr|shotgun|dbl_barrel/.test(w.id)&&this.off<.2;const done=(!c.low||this.cr<.12)&&this.volley(dt,I,pin);if(done&&this.nb>=this.bursts||this.supp>(this.role==='heavy'?1.7:1.05)||this.cur.ammo<=0||this.sT>7||!this.on&&this.sT>(pin?2.6:1.5)){const blind=!this.on&&this.nb<1;this.set('cover');this.wait=rnd(.4,1.15)*(1+this.supp*.6)*(this.role==='heavy'?.6:1);if(++this.cycles>2+(this.s2|0)%3||blind)this.relT=0}return}
    case'rush':{const near=pd<(w.pellets>1?4.2:5.5)&&this.sees;if(this.sT>8||this.hp<this.maxhp*.4){M.settle(this,'move');return}if(!near)this.go(dt,I,p.x,p.z,pd>7||!this.sees);else this.weave(I,pd,3);if(on&&!I.sprint)this.volley(dt,I);if(this.cur.ammo<=0&&this.reloadT<=0){I.reload=true;M.settle(this,'move')}return}
    default:{ // caught in the open: keep moving, keep shooting, find something to stand behind
      this.crouch=false;M.token(this);if((this.covT-=dt)<0){this.covT=1.4;M.settle(this,'move');if(this.st!=='open')return}if(!this.sees){if(lost>2)this.set('seek');else this.go(dt,I,K.x,K.z,false);return}
      if(this.reloadT>0||this.cur.ammo<=0){I.reload=this.cur.ammo<=0;const a=Math.atan2(this.x-p.x,this.z-p.z);I.mx=Math.sin(a)*.8;I.mz=Math.cos(a)*.8;return}this.weave(I,pd,(R.range[0]+R.range[1])/2);this.volley(dt,I)}}}
  // sideways, in and out, never the same step twice
  weave(I,pd,at){const p=this.G.player,t=this.G.time,s=Math.sin(t*.9+this.s1)+.6*Math.sin(t*1.9+this.s2)>0?1:-1,dx=(p.x-this.x)/pd,dz=(p.z-this.z)/pd,f=cl((pd-at)*.5,-.9,.9);I.mx=(dz*s*.75+dx*f)*.75;I.mz=(-dx*s*.75+dz*f)*.75;if(this.still>.4){this.s1+=2;this.still=0}this.still=hyp(this.vx,this.vz)<.3?this.still+1/60:0}
  // no gun, no sense of fear
  blade(dt,I,z,pd){const p=this.G.player,M=this.G.bandits,o=z||p,d=z?hyp(z.x-this.x,z.z-this.z):pd;this.crouch=false;if(this.st==='come'){if(M.met&&this.sT>.3){this.st='rush';this.alert=true;this.sT=0;M.say(this,'taunt',1)}else{this.go(dt,I,M.know.x,M.know.z,pd>19);return}}if(d<1.55&&this.swing<=0&&this.off<.5&&this.wait<0){I.firePressed=true;this.wait=rnd(.85,1.4)}if(d>1.15)this.go(dt,I,o.x,o.z,d>2.6&&this.stam>5);if(this.swing>0){I.sprint=false;I.mx*=.5;I.mz*=.5}}
  dodge(dt,I){const N=this.duck;N.t-=dt;if(N.t<=0||this.dead){this.duck=null;this.set(this.cov?'move':'open');return}const dx=this.x-N.x,dz=this.z-N.z,l=hyp(dx,dz)||1;if(l>5.2){this.crouch=true;return}this.crouch=false;I.mx=dx/l;I.mz=dz/l;I.sprint=true;if(!N.r&&N.t<N.T-.1){N.r=1;if(l<3.4&&this.roll<=0&&!this.vault){this.stam=Math.max(this.stam,40);I.dodge=true}}}
  // on fire: nothing else matters
  ablaze(dt,I){const t=this.G.time;this.fireT=(this.fireT||0)+dt;this.bn=0;this.crouch=false;if(this.pain<0){this.pain=rnd(.7,1.3);this.yell('b_pain',1.1)}const a=this.s1+Math.sin(t*1.7+this.s2)*1.4;I.mx=Math.sin(a);I.mz=Math.cos(a);I.sprint=true;if(this.fireT>1.6&&this.roll<=0){I.dodge=true;this.stam=100;if((this.rolls=(this.rolls||0)+1)>=2){this.G.after(.4,()=>{if(!this.dead){this.burn=0;this.smk=rnd(4,7);this.fireT=0;this.rolls=0;this.G.zombies.fl(this);this.set('open')}});this.fireT=.9}else this.fireT=.75}}
  // swing at whoever is in front, whichever side they are on
  sweep(w,saw){const G=this.G,p=G.player,fx=Math.sin(this.aimYaw),fz=Math.cos(this.aimYaw),in_=(x,z,r)=>{const dx=x-this.x,dz=z-this.z,d=hyp(dx,dz);return d<w.reach+r-.1&&Math.abs(angd(this.aimYaw,Math.atan2(dx,dz)))<w.arc*.55+.2&&!G.phys.ray(this.x,1.1,this.z,dx/d,0,dz/d,d-.1,b=>b.shot&&b.mat!=='glass')?d:0};let n=0;if(!p.dead&&!p.car&&in_(p.x,p.z,.27)){n++;if(p.roll<=.12){const J=p.sk.J,b=pick([3,3,7,8,11,2]);p.hurt((this.R.blade?w.cut?25:20:14)*(1+.04*G.bandits.k),this,w.cut?1:2.4,'hit',false,{bone:b,x:J[b*3]-fx*.1,y:J[b*3+1],z:J[b*3+2]-fz*.1});G.shake(.25)}}
    for(const e of G.zombies.list)if(!e.dead&&!e.T.human&&n<3&&in_(e.x,e.z,e.r)){n++;const J=e.sk.J,b=rnd()<.5?5:3;G.zombies.damage(e,{dmg:w.dmg*.9,bone:b,x:J[b*3],y:J[b*3+1],z:J[b*3+2],dx:fx,dy:.1,dz:fz,limb:w.limb,cut:w.cut,knock:w.knock,kind:'melee',foe:true})}if(n)G.audio?.play(w.sound||'hit_blunt',this.x+fx,1.2,this.z+fz,{vol:1});return n}
  // ---------------------------------------------------------- body language
  // out from behind a corner with the shoulders, not the feet
  leans(P){const l=this.lean;rotL(P,0,0,0,1,-l*.05);rotL(P,1,0,0,1,-l*.12);rotL(P,2,0,0,1,-l*.10);rotL(P,5,0,0,1,l*.14);P.r[0]+=l*.05}
  sign(k,T=1){if(this.reloadT>0||this.med||this.sig>0||this.toss>0)return;this.sigK=k;this.sig=this.sigD=T;this.ease(.12)}
  // the free hand: over here, that way, hold, or the radio on the shoulder
  signs(dt,g,F,C,J,fx,fz,lx,lz){this.sig-=dt;const k=1-this.sig/this.sigD,m=ss(0,.2,k)*ss(0,.24,1-k),S=[J[21],J[22],J[23]],D=(a,u,b)=>[lx*a+fx*b,u,lz*a+fz*b];let p,f,c;if(this.sigK==='radio'){p=[J[9]+lx*.10+fx*.17,J[10]+.13,J[11]+lz*.10+fz*.17];f=D(-.35,.85,.15);c=D(-.2,0,-1)}else if(this.sigK==='go'){const e=.5-.5*Math.cos(k*PI*4);p=[S[0]+lx*.16+fx*(-.02+.42*e),S[1]+.44-.26*e,S[2]+lz*.16+fz*(-.02+.42*e)];f=D(0,1-.9*e,.15+.9*e);c=D(-.3,-.5*e,1-.8*e)}else if(this.sigK==='stop'){p=[S[0]+lx*.20+fx*.16,S[1]+.30,S[2]+lz*.20+fz*.16];f=D(0,1,.1);c=D(-.2,0,1)}else{p=[S[0]+lx*.05+fx*.56,S[1]+.03,S[2]+lz*.05+fz*.56];f=D(-.05,.03,1);c=D(-.1,-1,0)}const mx=(a,b)=>{const l=hyp(...a)||1;return a.map((x,i)=>x/l+(b[i]-x/l)*m)};return[g.map((x,i)=>x+(p[i]-x)*m),mx(F,f),mx(C,c)]}
}
const isA=b=>b>=7&&b<=9||b>=11&&b<=13
// ---------------------------------------------------------------- all of them together: who talks, who shoots, who goes where, what is left lying about
export class Bandits{
  constructor(G){this.G=G;this.list=[];this.drops=[];this.know={x:0,z:0,t:-9};this.k=1;this.vT=0;this.met=false;this.nadeT=0;this.budget=2;this.last={};this.ease=this.sore=0;this.php=100}
  get alive(){let n=0;for(const b of this.list)if(!b.dead)n++;return n}
  reset(){const G=this.G;for(const b of this.list)this.scrub(b);this.list.length=0;for(const d of this.drops)this.clear(d);this.drops.length=0;this.met=false;this.know.t=-9;this.k=1}
  scrub(b){b.unroll();if(b.gun){this.G.scene.remove(b.gun.root);b.gun=null}}
  // everything a raid needs that has not been seen yet, fetched while nobody is looking
  preload(){for(const id of new Set(Object.values(ROLES).flatMap(r=>[...r.guns,...r.up||[]]).concat(['bat','crowbar'])))glb('guns/'+GUNS[id].model).catch(()=>{});for(const a of['laser','scope','reddot','holo','grip','suppressor','ext_mag'])glb('attach/'+a).catch(()=>{})}
  begin(k){this.k=k;this.soft=k<2?1.32:k<3?1.15:Math.max(.74,1.06-.045*(k-3));this.pressT=0;this.weakT=0;this.ease=this.sore=0;this.met=false;this.metT=0;this.know.t=-9;const p=this.G.player;this.know.x=p.x;this.know.z=p.z;this.nadeT=this.G.time+4;this.camp=[p.x,p.z,0];this.bad=[]}
  spawn(role,x,z,o={}){const G=this.G,R=ROLES[role];if(!G.crowd.free.length)G.zombies.recycle();const who=o.who||R.body||pick(['raider_a','raider_b','raider_d',...(this.k>1?['raider_c']:[])].filter(n=>n!==this.lw));if(!G.chars[who])return null;this.lw=who;const p=G.player,b=new Bandit(G,who,{role,x,z,yaw:Math.atan2(p.x-x,p.z-z),...o});if(who==='raider_c'&&!R.vest){b.vest=70;b.helm=1}this.list.push(b);G.zombies.list.push(b);return b}
  // ---------------------------------------------------------- talk
  // one voice at a time, with a breath in between; b_<kind>, take by speaker
  say(b,kind,p=1,gap=1.5){const G=this.G;if(b.dead||rnd()>p||G.time<this.vT||G.time<(this.last[kind]||0)||G.time<(b.vT||0)||hyp(b.x-G.player.x,b.z-G.player.z)>24)return false;const two=/spot|go|look|taunt/.test(kind)&&rnd()<.5?4:0;const s=G.audio?.play('b_'+kind,b.x,1.6,b.z,{take:b.v+two,vol:1.15,rate:b.rate});this.vT=G.time+rnd(gap,gap+1.3);b.vT=G.time+rnd(3,6);this.last[kind]=G.time+rnd(3.5,7);return true}
  sign(b,k){b.sign(k,k==='go'?1.2:k==='radio'?1.9:1)}
  // first eyes on the player: everybody knows from now on
  contact(b){const G=this.G,p=G.player;if(this.met)return;this.met=true;this.metT=G.time;this.know.x=p.x;this.know.z=p.z;this.know.t=G.time;this.vT=0;this.last={};this.say(b,'spot',1,1.2);this.sign(b,'point');G.audio?.setMusic('combat')}
  nurse(){return this.list.some(b=>!b.dead&&b.med)}
  // only so many shoot at once; the others move, reload and wait for their turn
  token(b){if(b.tok)return true;let n=0;for(const o of this.list)if(o.tok&&!o.dead)n++;const mx=2+(this.k>2?1:0)+(this.k>3?1:0)+(this.k>5?1:0);if(n<mx||b.pd<5||b.role==='heavy'){b.tok=true;return true}return false}
  // ---------------------------------------------------------- ground
  // somewhere to stand with something solid in front, and a way to shoot from it
  settle(b,mode){const G=this.G;if(b.R.blade){b.set('rush');return}if(b.role==='breacher'&&mode==='push'&&b.pd<13&&b.hp>b.maxhp*.6&&rnd()<.6){b.set('rush');this.say(b,'go',.8);return}
    if(this.budget<=0){if(b.st==='open'||b.st==='come')b.covT=.05;else if(b.st!=='move'&&b.st!=='back')b.relT=.05;return}this.budget-=2;const c=this.cover(b,mode)||this.cover(b,mode,true);if(!c){b.cov=null;b.set('open');b.covT=rnd(1.2,2.4);return}const was=b.cov;b.cov=c;b.runs=mode!=='move'||hyp(c.x-b.x,c.z-b.z)>4.5;b.st='';b.set(mode==='far'?'back':'move');const d=hyp(c.x-b.x,c.z-b.z)
    if(was&&d>3&&(mode==='push'||mode==='flank')){const o=this.list.find(o=>o!==b&&!o.dead&&!o.rag&&(o.st==='cover'||o.st==='peek')&&hyp(o.x-b.x,o.z-b.z)<14);if(o&&rnd()<.6){if(this.say(b,'cover',.8)){o.wait=0;o.supp*=.3;if(o.role==='heavy'||rnd()<.5)G.after(.9,()=>this.say(o,'supp',1,.2))}else this.sign(o,'go')}else{this.say(b,'go',.8);this.sign(o||b,'go')}}}
  cover(b,mode,wide){const G=this.G,P=G.phys,K=this.know,v=G.view,px=K.x,pz=K.z,pl=G.player,py=pl.y+1.38,R=b.R;let[lo,hi]=R.range;const pd=hyp(b.x-px,b.z-pz);if(mode==='far'){lo=Math.max(lo,pd+1);hi=lo+8}else if(mode==='push'){hi=Math.max(lo+1.5,Math.min(hi,pd-1.5))}const mid=(lo+hi)/2,C=[];let a=Math.atan2(b.x-px,b.z-pz);if(mode==='flank'||mode==='come')a+=(b.flank||(b.flank=rnd()<.5?1:-1))*(mode==='flank'?rnd(.6,1.2):rnd(.1,.6));const r=mode==='far'?Math.min(lo+2,19):cl(pd,lo,hi),sx=px+Math.sin(a)*r,sz=pz+Math.cos(a)*r
    P.near(sx,sz,wide?14:8.5,o=>{if(!o.solid||!o.shot||o.low||o.y0>.35||o.y1<.74||o.mat==='glass'||o.mat==='plant'||Math.max(o.hx,o.hz)<.27||/door|slide|garage|fence|sentry/.test(o.ref?.type||'')||/cycle|chair|ladder|stretcher|drum|lamp/.test(o.ref?.name||''))return;const hx=o.hx,hz=o.hz;for(const[nu,nw]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=nu*o.c+nw*o.s,nz=-nu*o.s+nw*o.c,half=nu?hz:hx,out=(nu?hx:hz)+.40;const L=half>.9?[-half+.28,0,half-.28]:half>.45?[-half+.1,half-.1]:[0];for(const t of L){const u=nu?nu*out:t,w=nu?t:nw*out,x=o.x+u*o.c+w*o.s,z=o.z-u*o.s+w*o.c,dx=px-x,dz=pz-z,d=hyp(dx,dz);if(nx*dx+nz*dz>-.35*d||d<lo*.7||d>hi+7)continue;let s=Math.abs(d-cl(d,lo,hi))*1.1+Math.abs(d-mid)*.18+hyp(x-b.x,z-b.z)*(mode==='far'?.25:.32)+rnd(1.6);const ox=Math.abs(x-v.x)-v.rx+1.2,oz=Math.abs(z-v.z)-v.rz+1;if(ox>0)s+=ox*2;if(oz>0)s+=oz*2;for(const f of G.fires)if(Math.abs(f.x-x)<1.7&&Math.abs(f.z-z)<1.7&&!(f.fy>.6))s+=12;let full=this.bad.some(q=>hyp(q[0]-x,q[1]-z)<.55);if(full)continue;for(const q of this.list){if(q===b||q.dead)continue;const e=q.cov||q,g=hyp(e.x-x,e.z-z);if(g<1.35||e!==q&&e.o===o&&Math.max(hx,hz)<1){full=true;break}if(g<1.9)s+=9;else if(g<3.2)s+=1.5;const A=Math.abs(angd(Math.atan2(x-px,z-pz),Math.atan2(e.x-px,e.z-pz)));s-=Math.min(.8,A)*.7}if(full)continue;if(b.cov&&hyp(b.cov.x-x,b.cov.z-z)<1.2)s+=mode==='move'?1:6;C.push([s,x,z,o,nx,nz,nu,nw,t,half,d])}}})
    C.sort((x,y)=>x[0]-y[0]);let n=0,hid=null;for(const[,x,z,o,nx,nz,nu,nw,t,half,d]of C){if(++n>(wide?26:14))break;const c=P.cell(x,z);if(c<0||P.block[c]&&P.free(x,z,1)<0)continue;const q={x,z};P.circle(q,.27,{y:0});if(hyp(q.x-x,q.z-z)>.2)continue;const y=G.groundAt(x,z);if(y>1.6||b.line(px,py,pz,q.x,y+.72,q.z))continue;const top=o.y1-y;if(top<1.32&&b.line(q.x,y+1.45,q.z,px,pl.y+1.05,pz))return{x:q.x,z:q.z,low:true,o};if(b.line(px,py,pz,q.x,y+1.4,q.z))continue
      // step out past whichever end is nearer
      const tx=nu?o.s:o.c,tz=nu?o.c:-o.s;for(const sg of t>0?[1,-1]:[-1,1]){const go=half-sg*t+.42;if(go>1.35)continue;const e={x:q.x+tx*sg*go,z:q.z+tz*sg*go};const e0={...e};P.circle(e,.27,{y:0});if(hyp(e.x-e0.x,e.z-e0.z)>.14||!b.line(e.x,y+1.42,e.z,px,pl.y+1.05,pz))continue;const f=Math.atan2(px-q.x,pz-q.z),side=(e.x-q.x)*Math.cos(f)-(e.z-q.z)*Math.sin(f)>0?1:-1;return{x:q.x,z:q.z,px:e.x,pz:e.z,low:false,duck:top<1.75,side,o}}if(wide&&!hid&&hyp(q.x-px,q.z-pz)<hi+3)hid={x:q.x,z:q.z,low:false,duck:false,hide:true,side:1,o}}
    return hid}
  // ---------------------------------------------------------- things thrown
  lob(b,I,pd,lost){const G=this.G,K=this.know,p=G.player,T=b.tgt,d=hyp(K.x-b.x,K.z-b.z),k=b.nades.frag>0?'frag':b.nades.molotov>0?'molotov':null;if(!k||G.time<this.nadeT||d<5.5||d>14.5||lost>6||b.off>.25||b.reloadT>0||this.camp[2]<2.2&&rnd()>.008)return false;for(const o of this.list)if(o!==b&&!o.dead&&hyp(o.x-K.x,o.z-K.z)<5)return false;if(b.toss>0||G.phys.ray(b.x,1.9,b.z,(K.x-b.x)/d,.32,(K.z-b.z)/d,2.6,o=>o.shot&&o.y1>1.7)){b.nadeW=2;return false}
    b.crouch=false;if(!b.wind){b.wind=.42;b.S.torso.v-=2.5}b.wind-=G.dt;if(b.wind>0)return true;b.wind=0;b.nade=k;{const m=lost<.5?.55:0;b.aim.x=K.x+p.vx*m+rnd(-.7,.7);b.aim.z=K.z+p.vz*m+rnd(-.7,.7)}b.aimYaw=Math.atan2(b.aim.x-b.x,b.aim.z-b.z);b.throwNade();this.nadeT=G.time+rnd(6.5,12)/(1+.08*this.k);b.nadeW=rnd(8,16);b.wait=rnd(.8,1.6);this.vT=0;this.last.nade=0;b.vT=0;this.say(b,'nade',1);return true}
  // a round close by
  crack(x,y,z,dx,dz,len){const h=hyp(dx,dz)||1;dx/=h;dz/=h;for(const b of this.list){if(b.dead||b.rag)continue;const ex=b.x-x,ez=b.z-z,a=ex*dx+ez*dz;if(a<0||a>len+1.1)continue;const q=Math.abs(ex*dz-ez*dx);if(q<1.15){b.supp=Math.min(1.8,b.supp+(1.25-q)*.24);b.alert=true;if(!this.met)this.contact(b)}}}
  // ---------------------------------------------------------- what they leave
  fell(b,h){const G=this.G,near=this.list.filter(o=>!o.dead&&o!==b&&!o.rag&&hyp(o.x-b.x,o.z-b.z)<9);for(const o of near)o.supp=Math.min(1.4,o.supp+.35);if(near.length)G.after(rnd(.5,1),()=>{const o=pick(near);if(!o.dead)this.say(o,rnd()<.4?'medic':'back',.7)});b.tok=false}
  lay(g,b,inst){const id=inst.id;const L=this.drops;L.push({g,b,inst:{...inst,att:{...inst.att}},t:0});while(L.length>8)this.clear(L.shift())}
  clear(d){this.G.scene.remove(d.g.root);const i=this.G.fx.deb.b.indexOf(d.b);if(i>=0)this.G.fx.deb.b.splice(i,1)}
  // offers for the hand of whoever is standing over them
  offer(c,D){for(const d of this.drops)if(d.t>.5)c(D(d.b.x,d.b.z)+.1,{t:'gun',o:d,s:'Take '+GUNS[d.inst.id].name})}
  take(d){const G=this.G,p=G.player,i=this.drops.indexOf(d),W=GUNS[d.inst.id];if(i<0)return;this.drops.splice(i,1);const s=W.melee?2:p.slots[1]?(p.slot<2?p.slot:0):1,old=p.slots[s],g=d.inst;this.clear(d);if(!W.melee){const mag=g.att.mag==='ext_mag'?Math.round(W.mag*1.6):W.mag;g.ammo=Math.min(mag,Math.max(g.ammo,1));g.reserve=W.reserve===Infinity?Infinity:Math.round(W.mag*rnd(1.6,3))}p.slots[s]=g;p.slot=-1;p.equip(s);G.audio?.play('pickup_ammo',p.x,1,p.z);G.hud?.toast('',W.name,1);if(old&&old.id!=='bat')this.down(old,p.x+Math.cos(p.yaw)*.5,p.z-Math.sin(p.yaw)*.5)}
  // put something down by hand
  down(inst,x,z){const G=this.G,g=new GunModel(G.scene),y=G.groundAt(x,z)+.8;g.load(inst);const a=rnd(6),b=G.fx.deb.add({x,y,z,q:[0,Math.sin(a/2),0,Math.cos(a/2)],vx:rnd(-.5,.5),vy:.4,vz:rnd(-.5,.5),wx:rnd(-2,2),wy:rnd(-1,1),wz:2,hx:.03,hy:.07,hz:.3,m:3,placed:true,move:b=>{const m=g.root.matrix;MQ(m,b);g.root.matrixWorldNeedsUpdate=true}});g.root.visible=true;this.lay(g,b,inst)}
  // ---------------------------------------------------------- one frame
  update(dt){const G=this.G,p=G.player;this.budget=2;for(const d of this.drops){d.t+=dt;if(d.t>.5&&!p.dead&&!p.car&&Math.abs(d.b.x-p.x)<.9&&Math.abs(d.b.z-p.z)<.9&&d.inst.ammo>0&&!GUNS[d.inst.id].melee){const g=p.slots.find(s=>s&&s.id===d.inst.id&&s.reserve!==Infinity);if(g){const mx=GUNS[g.id].reserve*p.perk('reserve',1),n=Math.min(Math.round(GUNS[g.id].mag*rnd(1,2)),mx-g.reserve);if(n>0){g.reserve+=n;d.inst.ammo=0;G.audio?.play('pickup_ammo',p.x,1,p.z);G.hud?.toast('','+'+Math.round(n)+' rounds',1);d.gone=true}}}}
    if(this.drops.some(d=>d.gone)){for(const d of this.drops)if(d.gone)this.clear(d);this.drops=this.drops.filter(d=>!d.gone)}if(!this.list.length)return;for(let i=this.list.length-1;i>=0;i--)if(this.list[i].dead)this.list.splice(i,1)
    // has the player dug in
    const c=this.camp;if(c){if(hyp(p.x-c[0],p.z-c[1])>2.6){c[0]=p.x;c[1]=p.z;c[2]=0}else c[2]+=dt}if(G.time-this.know.t>7&&this.met){this.know.t=G.time-3;this.know.x=p.x;this.know.z=p.z}
    // the first second is startled, and nobody keeps hitting a man who is already being knocked about by three others
    this.sore=Math.max(0,this.sore-dt*.8)+Math.max(0,this.php-p.hp)/38;this.php=p.hp;this.ease=Math.min(2.2,this.sore)+(this.met?.9*Math.exp(-(G.time-this.metT)/1.1):0)
    // hands full, flat on the ground or nearly finished: somebody comes for the player while the rest open up
    if(this.met&&!p.dead&&!p.car&&(p.rag||p.med||p.reloadT>.3||p.hp<p.maxhp*.33)){this.weakT+=dt;if(this.weakT>.4&&G.time>this.pressT){const L=this.list.filter(b=>!b.dead&&!b.rag&&!b.med&&!b.R.blade&&b.reloadT<=0&&b.pd<17&&b.supp<1);if(L.length){this.pressT=G.time+rnd(5,9)*(this.k<2?1.5:1);for(const b of L)if(b.st==='cover'){b.wait=Math.min(b.wait,rnd(.05,.35));b.supp*=.5}
      const F=L.filter(b=>b.role!=='marksman'&&b.role!=='heavy'&&b.hp>b.maxhp*.45&&/cover|peek|move|open/.test(b.st)).sort((a,b)=>a.pd-b.pd).slice(0,this.k>3?2:1);for(const b of F){if(b.pd<10&&(b.role==='breacher'||rnd()<.35+.05*this.k))b.set('rush');else this.settle(b,'push')}if(F.length){this.say(F[0],'go',1);this.sign(L.find(b=>b!==F[0])||F[0],'go')}}}}else this.weakT=0
    // something round and heavy has just landed among them
    for(const g of G.proj){if(g.kind!=='frag'||g.seen&&g.seen<G.time-.0||g.t>1.5||g.foe&&g.t>1.1)continue;let any=null;for(const b of this.list)if(!b.rag&&!b.duck&&hyp(b.x-g.x,b.z-g.z)<4){b.duck={x:g.x,z:g.z,t:g.t+.35,T:g.t+.35};b.undress();b.cancelReload();b.tok=false;any=b}if(any){g.seen=G.time;this.vT=0;this.last.look=0;any.vT=0;this.say(any,'look',1,.6)}}
    // anybody left behind, or stuck where nobody can see
    for(const b of this.list){const d=hyp(b.x-p.x,b.z-p.z);b.far=d>27&&!b.visible||b.st==='come'&&!b.visible&&b.gv<.3?b.far+dt:0;if(b.far>7){b.far=0;const s=G.waves.spot();if(s&&!b.rag){b.x=s[0];b.z=s[1];b.path=null;b.feet.release()}}}}
}
import * as THREE from 'three'
const _p=new THREE.Vector3(),_q=new THREE.Quaternion(),_s=new THREE.Vector3(1,1,1),MQ=(m,b)=>m.compose(_p.set(b.x,b.y,b.z),_q.set(...b.q),_s)
