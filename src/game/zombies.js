// The dead: behaviour, animation, hit detection, wounds, dismemberment, corpses that stay where they fall
import {Skel,Pose,B,sample,blend,rotL,subtree,qrot,qmul,swing,UPPER,PARENT} from '../engine/anim.js'
import {Ragdoll,Pile} from './ragdoll.js'
import {SPR} from './fx.js'
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),pick=a=>a[(Math.random()*a.length)|0],cl=(x,a,b)=>x<a?a:x>b?b:x,TAU=6.28318
const angd=(a,b)=>{let d=(b-a)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d}
const SLOW=['z_walk1','z_walk2','z_walk3','z_dragL','z_dragR','z_limpL','z_limpR','z_drunk','z_stiff','z_frank','z_shamble','z_cmu','z_stumblewalk'],FAST=['z_run1','z_run3','z_run5','z_run2','z_run4']
export const TYPES={
 walker:{chars:['dad','mom','teen','grandpa','office','suit','mechanic','nightgown'],hp:100,speed:[.85,1.5],dmg:14,cash:10,r:.29,xp:10,voice:'z_idle'},
 rusher:{chars:['dad','teen','office','suit','mechanic','mom'],hp:95,speed:[2.2,3.1],fast:true,dmg:14,cash:14,r:.29,xp:14,voice:'z_idle'},
 runner:{chars:['jogger','teen'],hp:72,speed:[4.3,5.1],sprint:true,dmg:11,cash:18,r:.27,xp:18,voice:'z_runner'},
 screamer:{chars:['nightgown'],hp:120,speed:[1.7,2.2],fast:true,dmg:12,cash:35,r:.28,xp:35,voice:'z_idle',tintSkin:[1.25,1.25,1.3]},
 spitter:{chars:['spitter'],hp:130,speed:[1.3,1.7],dmg:12,cash:30,r:.29,xp:30,voice:'z_spit',ranged:true},
 bloater:{chars:['bloater'],hp:330,speed:[.8,1.05],dmg:22,cash:40,r:.4,xp:40,voice:'z_bloat',bloat:true},
 brute:{chars:['brute'],hp:1700,speed:[1.35,1.6],heavy:true,dmg:38,cash:250,r:.52,xp:250,voice:'z_brute',boss:true},
 pumpkin:{chars:['dad','teen','office','suit'],hp:150,speed:[1.8,2.6],fast:true,dmg:16,cash:90,r:.29,xp:50,voice:'z_idle',pumpkin:true}}
const RADB=[.17,.16,.16,.18,.08,.115,.09,.075,.06,.05,.09,.075,.06,.05,.105,.08,.07,.105,.08,.07]
const CAPS=[[0,3],[3,4],[7,8],[8,9],[11,12],[12,13],[14,15],[15,16],[17,18],[18,19]]
const LIMB={7:'arm',8:'arm',9:'arm',11:'arm',12:'arm',13:'arm',14:'leg',15:'leg',16:'leg',17:'leg',18:'leg',19:'leg'}
const TOPS=[[1,1,1],[.55,.62,.8],[.8,.5,.45],[.45,.6,.45],[1.1,.95,.6],[.5,.5,.55],[.7,.55,.75],[1.15,1.1,1.05]],LEGS=[[1,1,1],[.7,.75,.9],[1.1,1,.8],[.6,.6,.6],[.85,.7,.55]]
let ID=0
const P0=new Pose(),P1=new Pose(),P2=new Pose(),st=[0,0,0]
export class Zombies{
  constructor(G){this.G=G;this.list=[];this.corpses=[];this.pieces=[];this.pile=new Pile();this.env={ground:(x,z)=>G.groundAt(x,z),pile:this.pile,phys:G.phys,tick:0};this.hash=new Map();this.spits=[];this.acid=[];this.alert=0;this.voiceT=0}
  get alive(){let n=0;for(const z of this.list)if(!z.dead)n++;return n}
  spawn(type,x,z,o={}){const G=this.G,T=TYPES[type],name=o.char||pick(T.chars),ch=G.chars[name];let row=G.crowd.alloc();if(row<0){this.recycle();row=G.crowd.alloc();if(row<0)return null}
    const s=o.speed||rnd(...T.speed),e={id:++ID,type,T,name,ch,row,sk:new Skel(ch),x,z,y:G.groundAt(x,z),yaw:rnd(TAU),vx:0,vz:0,hp:T.hp*(o.hpk||1),speed:s,state:o.state||'walk',t:0,ph:rnd(10),gone:0,wn:0,blood:rnd(.12,.45),burn:0,limb:{},arm:0,legs:0,atk:0,cd:rnd(.5),hit:[0,0,0],stag:0,lean:rnd(-.12,.12),phase:rnd(9),scr:rnd(4,9),spit:rnd(1.5,4),dir:rnd(TAU),r:T.r,visible:true,P:new Pose(),rt:0,strafe:rnd(-1,1)}
    e.maxhp=e.hp;e.walk=T.heavy?'z_heavy':T.sprint?pick(['z_sprint1','z_sprint2','z_run4']):T.fast?pick(FAST):name==='grandpa'?pick(['z_old','z_limpL','z_shamble']):name==='bloater'?'z_heavy':pick(SLOW);if(T.heavy)e.run='z_heavyrun';e.idle=pick(['z_idle1','z_idle2'])
    const C=G.crowd;for(let i=0;i<8;i++)C.data.fill(0,(row*72+60+i)*4,(row*72+61+i)*4);const v=rnd(.8,1.1);C.tint(row,T.pumpkin?[.9,.45,.15]:pick(TOPS).map(a=>a*v),pick(LEGS).map(a=>a*v),(T.tintSkin||[1,1,1]).map(a=>a*rnd(.85,1.1)));this.fl(e);if(T.pumpkin){e.pump=G.town.props.types.jack_o_lantern_a?G.pumpkinHead(e):null;e.pumpHp=90*(o.hpk||1)}
    this.list.push(e);return e}
  fl(e){this.G.crowd.flags(e.row,0,Math.min(1,e.blood),e.burn,e.dead?1:0)}
  recycle(){const c=this.G.cam;let bi=-1;for(let i=0;i<this.corpses.length;i++){const q=this.corpses[i];if(Math.hypot(q.x-c.x,q.z-c.z)>24){bi=i;break}}if(bi<0)bi=0;const q=this.corpses.splice(bi,1)[0];if(q)this.G.crowd.release(q.row)}
  // ------------------------------------------------------------ update
  update(dt){const G=this.G,pl=G.player;this.env.tick++;this.alert=Math.max(0,this.alert-dt);const H=this.hash;H.clear();for(const e of this.list){if(e.dead||e.rag)continue;const k=((e.x+80)|0)*256+((e.z+60)|0);const a=H.get(k);a?a.push(e):H.set(k,[e])}
    for(let i=this.list.length-1;i>=0;i--){const e=this.list[i];if(e.burn>0&&!e.dead)this.burning(e,dt);if(e.rag){this.ragdoll(e,dt);if(e.gonebye)this.list.splice(i,1)}else this.think(e,dt)}
    for(let i=this.pieces.length-1;i>=0;i--){const p=this.pieces[i];if(!p.b.awake&&!p.fin){p.fin=true;this.pose(p)}}
    this.updateSpit(dt)
    this.voiceT-=dt;if(this.voiceT<0){this.voiceT=rnd(.25,.9);const c=[];for(const e of this.list)if(!e.dead&&!e.rag){const d=Math.hypot(e.x-pl.x,e.z-pl.z);if(d<26)c.push([d,e])}if(c.length){const[d,e]=pick(c);G.audio?.play(e.legs>=2?'z_crawl':e.T.voice,e.x,1.5,e.z,{vol:.8,rate:e.voiceRate||(e.voiceRate=rnd(.86,1.14))})}}
  }
  think(e,dt){const G=this.G,pl=G.player,T=e.T;e.t+=dt;e.cd-=dt;const px=pl.x-e.x,pz=pl.z-e.z,d=Math.hypot(px,pz)||1;for(let k=0;k<3;k++)e.hit[k]*=Math.exp(-7*dt);e.stag=Math.max(0,e.stag-dt);const crawl=e.legs>=2||e.crawl;const pa=!pl.dead
    let mx=0,mz=0,sp=e.speed*(crawl?.0:1);if(crawl)sp=Math.min(1.15,e.speed*.55)+.15;else if(e.legs===1)sp*=.5;if(this.alert>0&&!T.heavy)sp*=1.28;if(e.burn>0)sp*=1.15;if(G.waves?.mods?.speed)sp*=G.waves.mods.speed
    const lure=G.lure&&!T.boss&&Math.hypot(G.lure.x-e.x,G.lure.z-e.z)<G.lure.r?G.lure:null
    if(e.state==='climb'){this.climb(e,dt);this.animate(e,dt,0);return}
    if(e.state==='getup'){if(e.t>e.gdur){e.state='walk';e.t=0}this.animate(e,dt,0);return}
    if(e.state==='scream'){if(e.t>1.9){e.state='walk';e.t=0}this.animate(e,dt,0);return}
    if(e.state==='slam'){this.slam(e,dt);this.animate(e,dt,0);return}
    if(e.state==='idle'){ // not yet aware
      if(d<(pl.crouch?5:10)*(pl.light?1.25:1)||G.noise>0&&Math.hypot(G.noiseX-e.x,G.noiseZ-e.z)<G.noise||e.hp<e.maxhp){e.state='walk';e.t=0;G.audio?.play('z_alert',e.x,1.5,e.z,{vol:.9})}this.animate(e,dt,0);return}
    const reach=e.r+.62+(T.heavy?.75:0);let spd=0,want=0
    if(e.atk>0){e.atk-=dt;const dur=e.adur,tt=1-e.atk/dur;if(!e.struck&&tt>.46){e.struck=true;this.strike(e,d,px,pz)}spd=T.heavy?0:sp*.35;want=Math.atan2(px,pz);mx=px/d;mz=pz/d;if(e.atk<=0)e.bash=null}
    else if(e.stag>0){spd=0}
    else{
      if(lure){const lx=lure.x-e.x,lz=lure.z-e.z,l=Math.hypot(lx,lz)||1;if(l<1.2){spd=0;want=e.yaw+.4*Math.sin(e.ph)}else{mx=lx/l;mz=lz/l;spd=sp}}
      else if(!pa){const a=e.dir+Math.sin(G.time*.3+e.phase);mx=Math.sin(a);mz=Math.cos(a);spd=sp*.4}
      else{const clear=d<7&&!G.phys.ray(e.x,.7,e.z,px/d,0,pz/d,d,b=>b.solid);if(clear){mx=px/d;mz=pz/d;spd=sp}else{G.phys.steer(e.x,e.z,st);if(st[2]<1e8){mx=st[0];mz=st[1];spd=sp}else{mx=px/d;mz=pz/d;spd=sp*.6}}
        if(!clear||d>3){const w=Math.sin(G.time*.7+e.phase*3)*.28;const a=mx;mx=mx*Math.cos(w)-mz*Math.sin(w);mz=a*Math.sin(w)+mz*Math.cos(w)}}
      want=Math.atan2(mx,mz)
      if(pa&&e.cd<=0&&d<reach+(pl.vault?-.5:0)&&Math.abs(pl.y-e.y)<1.2&&!lure){this.attack(e)}
      if(pa&&T.heavy&&e.cd<=0&&d>4&&d<11&&rnd()<dt*.5){e.charge=2.2;G.audio?.play('z_brute',e.x,2,e.z,{vol:1.3})}
      if(e.charge>0){e.charge-=dt;spd=4.4;if(d<2.6&&e.cd<=0){e.charge=0;e.state='slam';e.t=0;e.struck=false}}
      if(T===TYPES.screamer&&d<15&&(e.scr-=dt)<0&&pa){e.scr=rnd(9,14);e.state='scream';e.t=0;this.alert=6;G.audio?.play('z_scream',e.x,1.6,e.z,{vol:1.5});G.shake(.25,e.x,e.z);G.waves?.onScream(e)}
      if(T.ranged&&pa&&d<12&&d>3&&(e.spit-=dt)<0){e.spit=rnd(3,5);if(G.phys.clear(e.x,1.5,e.z,pl.x,1.2,pl.z))this.spitAt(e,pl)}
      if(T.ranged&&d<5.5&&d>2)spd*=.2}
    // turn, separate, move
    const tr=(T.sprint?9:T.fast?6:3.4)*(e.stag>0?.1:1);if(spd>0||e.atk>0)e.yaw+=cl(angd(e.yaw,want),-tr*dt,tr*dt);const f=spd>0&&e.atk<=0?Math.max(.25,Math.cos(angd(e.yaw,want))):1;let tx=(e.atk>0?mx:Math.sin(e.yaw)*.6+mx*.4)*spd*f,tz=(e.atk>0?mz:Math.cos(e.yaw)*.6+mz*.4)*spd*f
    if(crawl){const pull=.35+1.3*Math.max(0,Math.sin(e.ph*2));tx*=pull;tz*=pull}
    const ac=1-Math.exp(-(T.sprint?7:5)*dt);e.vx+=(tx-e.vx)*ac;e.vz+=(tz-e.vz)*ac;const kx=(e.x+80)|0,kz=(e.z+60)|0;let sx=0,sz=0;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const a=this.hash.get((kx+i)*256+kz+j);if(a)for(const o of a){if(o===e)continue;const dx=e.x-o.x,dz=e.z-o.z,q=dx*dx+dz*dz,R=(e.r+o.r)*1.05;if(q<R*R&&q>1e-6){const l=Math.sqrt(q),w=(R-l)/l*(o.T.heavy?1:e.T.heavy?.12:.5);sx+=dx*w;sz+=dz*w}}}
    e.x+=e.vx*dt+cl(sx,-.05,.05);e.z+=e.vz*dt+cl(sz,-.05,.05);
    if(pa){const dx=e.x-pl.x,dz=e.z-pl.z,l=Math.hypot(dx,dz)||1,R=e.r+.27;if(l<R&&!pl.vault){e.x+=dx/l*(R-l);e.z+=dz/l*(R-l)}}
    e.y+=(G.groundAt(e.x,e.z)-e.y)*Math.min(1,12*dt);const ox=e.x,oz=e.z;const b=G.phys.circle(e,e.r*.92,{y:e.y,climb:T.heavy?.6:.35});if(b&&spd>0&&e.atk<=0&&pa&&!lure)this.blocked(e,b,mx,mz)
    e.px=e.lx===undefined?0:Math.hypot(e.x-e.lx,e.z-e.lz)/Math.max(dt,1e-3);e.lx=e.x;e.lz=e.z;e.mv=(e.mv||0)+((e.px>12?0:e.px)-(e.mv||0))*Math.min(1,10*dt);this.steps(e,dt)
    this.animate(e,dt,e.mv)}
  steps(e,dt){if(!e.visible)return;const s=Math.floor(e.ph*2/(e.cyc||1));if(s!==e.ls){e.ls=s;const G=this.G;if(e.mv>.3&&Math.random()<.4)G.audio?.step(e.x,e.z,.25+(e.T.heavy?.8:0),e);if(e.T.heavy&&e.mv>.3){G.shake(.12,e.x,e.z)}
      if(e.blood>.6||e.bleed>0){const w=Math.sin(e.yaw);G.fx.splat(e.x+rnd(-.1,.1),e.z+rnd(-.1,.1),rnd(.06,.16),8,undefined,.8)}
      // tracks through pools
      if(e.legs<2&&G.bloodAt(e.x,e.z))e.wet=8;if(e.wet>0){e.wet--;const sd=s%2?1:-1,c=Math.cos(e.yaw),q=Math.sin(e.yaw);G.gfx.paint.splat(e.x+c*sd*.11,e.z-q*sd*.11,.13,.13,e.yaw+Math.PI,12,.35+e.wet*.07,0)}}}
  blocked(e,b,mx,mz){const G=this.G,n=b.nav;if(!n)return;const r=b.ref;const nx=b.s||0,nz=b.c||0;const w=mx*nx+mz*nz;if(b.hx>b.hz&&Math.abs(w)<.35)return; // sliding along it
    if(r?.type==='window'&&r.broken&&!(r.boards>0)){if(e.legs<2){const s=Math.sign(w)||1;e.state='climb';e.t=0;e.cx=e.x;e.cz=e.z;const c=Math.cos(r.rot),q=Math.sin(r.rot);const u=cl((e.x-r.x)*c-(e.z-r.z)*q,-r.w/2+.35,r.w/2-.35);e.tx=r.x+u*c+q*.75*s;e.tz=r.z-u*q+c*.75*s;e.yaw=Math.atan2(q*s,c*s)}return}
    if(r&&e.cd<=0){e.bash=r;this.attack(e)}}
  climb(e,dt){const k=cl(e.t/1.35,0,1),s=k*k*(3-2*k);e.x=e.cx+(e.tx-e.cx)*s;e.z=e.cz+(e.tz-e.cz)*s;e.y=this.G.groundAt(e.x,e.z)+Math.sin(k*Math.PI)*.72;if(k>=1){e.state='walk';e.t=0;e.vx=e.vz=0;e.cd=.2;this.G.audio?.play('body_fall',e.x,.3,e.z,{vol:.4})}}
  attack(e){const T=e.T;e.adur=T.heavy?1.25:T.sprint?.62:rnd(.8,1);e.atk=e.adur;e.struck=false;e.cd=e.adur+rnd(.15,.55);e.arm=(e.gone>>>8&1)?1:(e.gone>>>12&1)?0:Math.random()<.5?0:1;this.G.audio?.play('z_attack',e.x,1.5,e.z,{vol:.9,rate:e.voiceRate||1})}
  strike(e,d,px,pz){const G=this.G,T=e.T,pl=G.player;if(e.bash){G.breakable.hit(e.bash,T.heavy?160:T.fast?20:14,e);return}
    const arms=(e.gone>>>8&1)+(e.gone>>>12&1);if(d<e.r+1.0+(T.heavy?.9:0)&&Math.cos(angd(e.yaw,Math.atan2(px,pz)))>.35)pl.hurt(T.dmg*(arms===2?.5:1)*(G.waves?.mods?.dmg||1),e)}
  slam(e,dt){const G=this.G;if(!e.struck&&e.t>.62){e.struck=true;const x=e.x+Math.sin(e.yaw)*1.3,z=e.z+Math.cos(e.yaw)*1.3;G.shake(1,x,z);G.fx.puff(x,.1,z,0,1,0,[.3,.28,.25],14,2.2);G.fx.add(x,.2,z,0,0,0,{size:.4,grow:14,life:.25,tile:SPR.ring,lit:1.4,col:[.7,.65,.6],a:.6,rot:0});G.audio?.play('body_fall',x,.2,z,{vol:1.6,rate:.6});const d=Math.hypot(G.player.x-x,G.player.z-z);if(d<2.7)G.player.hurt(e.T.dmg*(1.1-d*.2),e,8);for(const o of this.list)if(o!==e&&!o.dead&&!o.rag&&Math.hypot(o.x-x,o.z-z)<2.2)this.knock(o,(o.x-x)*3,3,(o.z-z)*3);G.blastProps(x,z,2.6,60)}if(e.t>1.35){e.state='walk';e.t=0;e.cd=rnd(.6,1.4)}}
  spitAt(e,p){const y=e.y+1.45,x=e.x+Math.sin(e.yaw)*.3,z=e.z+Math.cos(e.yaw)*.3,t=cl(Math.hypot(p.x-x,p.z-z)/9,.4,1.3);const tx=p.x+p.vx*t*.7,tz=p.z+p.vz*t*.7;this.spits.push({x,y,z,vx:(tx-x)/t,vz:(tz-z)/t,vy:(p.y+.4-y)/t+4.9*t});this.G.audio?.play('z_spit',x,y,z,{vol:1.1});e.hit[0]=-.5;e.atk=.5;e.adur=.5;e.struck=true}
  updateSpit(dt){const G=this.G,F=G.fx;for(let i=this.spits.length-1;i>=0;i--){const s=this.spits[i];s.vy-=9.8*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;for(let k=0;k<2;k++)F.add(s.x,s.y,s.z,s.vx*.3+rnd(-.5,.5),s.vy*.3,s.vz*.3+rnd(-.5,.5),{size:rnd(.05,.1),grow:-.1,life:.3,tile:SPR.mist,lit:1.6,col:[.42,.5,.05],a:.9});const p=G.player,hitp=Math.hypot(p.x-s.x,p.z-s.z)<.4&&Math.abs(s.y-p.y-1)<.9;if(hitp||s.y<G.groundAt(s.x,s.z)+.05||G.phys.ray(s.x-s.vx*dt,s.y,s.z-s.vz*dt,s.vx,0,s.vz,dt,b=>b.shot)){this.spits.splice(i,1);G.audio?.play('impact_flesh',s.x,s.y,s.z,{vol:1});for(let k=0;k<16;k++)F.add(s.x,Math.max(.1,s.y),s.z,rnd(-2.4,2.4),rnd(.5,3),rnd(-2.4,2.4),{size:.04,stretch:.03,life:.7,grav:9,tile:6,lit:1.8,col:[.45,.52,.05],a:.9});if(hitp)p.hurt(14,null,0,'acid');this.acid.push({x:s.x,z:s.z,t:6,r:1.15});G.gfx.paint.splat(s.x,s.z,1,1,rnd(6),13,.4,1)}}
    for(let i=this.acid.length-1;i>=0;i--){const a=this.acid[i];a.t-=dt;if(a.t<=0){this.acid.splice(i,1);continue}if(rnd()<dt*16){const q=rnd(TAU),r=Math.sqrt(rnd())*a.r;F.add(a.x+Math.cos(q)*r,.08+G.groundAt(a.x,a.z),a.z+Math.sin(q)*r,0,rnd(.2,.6),0,{size:.12,grow:.3,life:.9,tile:1,lit:1.5,col:[.36,.44,.06],a:.34,fade:2})}const p=G.player;if(Math.hypot(p.x-a.x,p.z-a.z)<a.r&&!p.vault)p.hurt(11*dt,null,0,'acid',true)}}
  // ------------------------------------------------------------ animation
  animate(e,dt,mv){const G=this.G,C=G.clips,P=e.P,hip=e.ch.hip,T=e.T;const v=G.view;e.visible=Math.abs(e.x-v.x)<v.rx+1.2&&e.z-v.z<v.rz+2.4&&v.z-e.z<v.rz+1.2;const crawl=e.legs>=2||e.crawl
    if(crawl){e.ph+=dt*(1.1+mv*1.5);e.cyc=1;if(!e.visible)return;this.crawlPose(e);return}
    let c=mv<.12?C[e.idle]:C[(e.charge>0||(T.heavy&&mv>2))&&e.run?e.run:e.legs===1?(e.leg1===14?'z_limpL':'z_limpR'):e.walk];if(e.state==='getup')c=C[e.gclip];const cs=Math.max(.2,c.speed*hip);if(e.cn!==c.name){e.pc=e.cn;e.cn=c.name;e.bl=e.pc?.22:0;e.pph=e.ph;e.ph=(e.ph/((C[e.pc]||c).dur)%1)*c.dur}
    e.cyc=c.dur/(c.cycles||1);e.ph+=dt*(e.state==='getup'?1.35:c.speed>.05?cl(mv/cs,.35,1.7):1);if(!e.visible)return
    sample(c,e.state==='getup'?e.t*1.35:e.ph,e.state!=='getup',P);if(e.bl>0){e.bl-=dt;const q=C[e.pc];if(q){sample(q,e.pph+=dt,true,P1);blend(P,P1,cl(e.bl/.22,0,1))}}
    if(e.fromRag){e.fr-=dt*3.2;if(e.fr>0)blend(P,e.fromRag,e.fr*e.fr*(3-2*e.fr));else e.fromRag=null}
    // flinch, lean, stagger, look at the player
    const h=e.hit;if(e.state!=='getup'){rotL(P,1,1,0,0,h[0]*.6);rotL(P,2,1,0,0,h[0]*.7);rotL(P,3,0,1,0,h[1]*.9);rotL(P,2,0,0,1,h[2]*.5);rotL(P,5,1,0,0,h[0]*.6)
      const a=cl(angd(e.yaw,Math.atan2(G.player.x-e.x,G.player.z-e.z)),-1.1,1.1);rotL(P,4,0,1,0,a*.35);rotL(P,5,0,1,0,a*.35);rotL(P,3,0,1,0,a*.12);if(e.legs===1)P.r[1]-=.04
      if(e.stag>0){const s=Math.sin(Math.min(1,e.stag*3)*1.57);rotL(P,1,1,0,0,-.35*s)}}
    let y=e.y;const cc=e.state==='climb'?Math.sin(cl(e.t/1.35,0,1)*Math.PI):0;if(cc>0){rotL(P,0,1,0,0,.95*cc);rotL(P,14,1,0,0,-1.2*cc*(.6+.4*Math.sin(e.t*7)));rotL(P,17,1,0,0,-1.2*cc*(.6-.4*Math.sin(e.t*7)));rotL(P,15,1,0,0,1*cc);rotL(P,18,1,0,0,1*cc)}
    if(e.state==='scream'){const s=Math.sin(cl(e.t/1.9,0,1)*Math.PI);rotL(P,2,1,0,0,-.35*s);rotL(P,3,1,0,0,-.3*s);rotL(P,4,1,0,0,-.35*s);rotL(P,7,0,0,1,-.5*s);rotL(P,11,0,0,1,.5*s)}
    if(e.state==='slam'){const k=cl(e.t/.6,0,1),s=e.t<.6?-.55*Math.sin(k*1.57):.75*Math.exp(-(e.t-.6)*2.2);rotL(P,1,1,0,0,s*.6);rotL(P,2,1,0,0,s*.6)}
    const sk=e.sk.fk(P,e.x,y,e.z,e.yaw);this.arms(e,sk);this.put(e,sk)}
  put(e,sk){const G=this.G;sk.skin(e.gone);G.crowd.setRow(e.row,sk.M);if(e.pump)G.posePumpkin(e);G.crowd.draw(e.name,e.row,0)}
  arms(e,sk){ // reaching and swiping: IK on top of the walk
    const pl=this.G.player,J=sk.J,fx=Math.sin(e.yaw),fz=Math.cos(e.yaw),rx=-fz,rz=fx;const d=Math.hypot(pl.x-e.x,pl.z-e.z);let w=e.state==='slam'?1:e.state==='walk'?cl((3.4-d)/2,0,.85):0;const at=e.atk>0&&e.state==='walk'?1-e.atk/e.adur:-1;if(at>=0)w=1;if(w<=.01||pl.dead&&at<0)return;const T=e.T,S=e.ch.height
    for(const s of[1,-1]){const u=s>0?7:11,h=u+2;if(e.gone>>>(u+1)&1||e.gone>>>u&1)continue;const lx=-rx*s,lz=-rz*s;let f=.52*S*.58,o=.12,y=J[u*3+1]-.12+.06*Math.sin(e.ph*3+s);if(e.state==='slam'){const k=e.t<.6?Math.sin(e.t/.6*1.57):0;f=e.t<.6?.05:.55;y=J[u*3+1]+(e.t<.6?.5*k:-.75);o=.02}
      else if(at>=0&&(T.heavy||(s>0?0:1)===e.arm||T.sprint)){const k=at<.46?at/.46:1-(at-.46)/.54;const sw=at<.46?Math.pow(k,1.6):k;f=(.12+.52*sw)*S*.6;o=at<.46?.45*(1-sw):-.32*(1-k)-.05;y=J[u*3+1]+(at<.46?.38*(1-sw):-.1-.45*(1-k))}
      const tx=J[u*3]+fx*f+lx*o,tz=J[u*3+2]+fz*f+lz*o,k=w,H=h*3;sk.arm(s,J[H]+(tx-J[H])*k,J[H+1]+(y-J[H+1])*k,J[H+2]+(tz-J[H+2])*k,lx*.7-fx*.2,-1,lz*.7-fz*.2)}}
  crawlPose(e){const P=P0,q=P.q;q.fill(0);for(let i=0;i<20;i++)q[i*4+3]=1;const s=Math.sin(e.ph*2),c=Math.cos(e.ph*2);P.r[0]=0;P.r[2]=0;P.r[1]=(.17+.02*c)/e.ch.hip;rotL(P,0,1,0,0,1.42);rotL(P,0,0,1,0,.14*s);rotL(P,1,0,1,0,-.0);rotL(P,2,1,0,0,-.18+e.hit[0]*.4);rotL(P,3,1,0,0,-.22);rotL(P,3,0,0,1,.16*s);rotL(P,4,1,0,0,-.45);rotL(P,5,1,0,0,-.4);rotL(P,14,0,0,1,.12+.06*s);rotL(P,17,0,0,1,-.12+.06*s);rotL(P,15,1,0,0,.1);rotL(P,18,1,0,0,.12);rotL(P,16,1,0,0,.9);rotL(P,19,1,0,0,.9)
    const sk=e.sk.fk(P,e.x,e.y,e.z,e.yaw),J=sk.J,fx=Math.sin(e.yaw),fz=Math.cos(e.yaw);const at=e.atk>0?Math.sin((1-e.atk/e.adur)*Math.PI):0;for(const d of[1,-1]){const u=d>0?7:11;if(e.gone>>>(u+1)&1||e.gone>>>u&1)continue;const k=Math.sin(e.ph*2+(d>0?0:Math.PI)),l=d>0?1:-1,f=.28+.24*k+at*.2;sk.arm(d,J[u*3]+fx*f+fz*l*.16,e.y+.05+Math.max(0,Math.cos(e.ph*2+(d>0?0:Math.PI)))*.12+at*.45,J[u*3+2]+fz*f-fx*l*.16,fz*l,.5,-fx*l)}
    this.put(e,sk);if(e.visible&&rnd()<.12&&e.mv>.1)this.G.fx.splat(e.x-fx*.3,e.z-fz*.3,rnd(.12,.24),9,Math.atan2(-fz,fx),.65,.14)}
  // ------------------------------------------------------------ hit testing: ray against bone capsules
  ray(ox,oy,oz,dx,dy,dz,max,skip){let best=null,bt=max;for(const e of this.list){if(e.dead||skip&&skip.has(e))continue;const cx=e.x-ox,cz=e.z-oz,h=Math.hypot(dx,dz)||1e-6,hx=dx/h,hz=dz/h,pr=cx*hx+cz*hz,pe=Math.abs(cx*hz-cz*hx),R=e.r+.75;if(pe>R||pr<-R||pr-R>bt*h)continue;const r=this.rayBody(e,ox,oy,oz,dx,dy,dz,bt);if(r){best=r;bt=r.t}}return best}
  rayBody(e,ox,oy,oz,dx,dy,dz,max){const J=e.sk.J,R=e.sk.R,g=e.gone,k=e.T.heavy?1.45:e.T.bloat?1.3:1;let bt=max,bb=-1;
    if(!(g>>>5&1)){const v=qrot([R[20],R[21],R[22],R[23]],0,.085*e.ch.height*.55,.02),cx=J[15]+v[0]-ox,cy=J[16]+v[1]-oy,cz=J[17]+v[2]-oz,b=cx*dx+cy*dy+cz*dz,q=cx*cx+cy*cy+cz*cz-b*b,r=.128*(k>1?1.15:1)+(e.pump?.09:0);if(b>0&&q<r*r){const t=b-Math.sqrt(r*r-q);if(t<bt){bt=t;bb=5}}}
    for(const[a,b]of CAPS){if(g>>>a&1||g>>>b&1&&a!==0)continue;const r=RADB[a]*k,A=a*3,D=b*3,ux=J[D]-J[A],uy=J[D+1]-J[A+1],uz=J[D+2]-J[A+2],wx=ox-J[A],wy=oy-J[A+1],wz=oz-J[A+2],uu=ux*ux+uy*uy+uz*uz||1e-6,ud=ux*dx+uy*dy+uz*dz,uw=ux*wx+uy*wy+uz*wz,dw=dx*wx+dy*wy+dz*wz,den=uu-ud*ud;let s=den>1e-6?(uw-ud*dw)/den:0;s=cl(s,0,1);const cx=J[A]+ux*s-ox,cy=J[A+1]+uy*s-oy,cz=J[A+2]+uz*s-oz,m=cx*dx+cy*dy+cz*dz;if(m<=0)continue;const q=cx*cx+cy*cy+cz*cz-m*m;if(q<r*r){const t=m-Math.sqrt(r*r-q);if(t<bt){bt=t;bb=a===0?(s<.35?0:s<.7?2:3):a===3?4:a}}}
    return bb<0?null:{t:bt,e,bone:bb,x:ox+dx*bt,y:oy+dy*bt,z:oz+dz*bt}}
  // world point -> bind pose of bone b
  toBind(e,b,x,y,z){const J=e.sk.J,R=e.sk.R,a=e.ch.align[b],q=qmul([R[b*4],R[b*4+1],R[b*4+2],R[b*4+3]],a),v=qrot([-q[0],-q[1],-q[2],q[3]],x-J[b*3],y-J[b*3+1],z-J[b*3+2]),j=e.ch.joints[b];return[v[0]+j[0],v[1]+j[1],v[2]+j[2]]}
  wound(e,b,x,y,z,rad){const v=this.toBind(e,b,x,y,z);this.G.crowd.wound(e.row,e.wn%8,v[0],v[1],v[2],1,rad);e.wn++}
  // h: {dmg,bone,x,y,z,dx,dy,dz,limb,knock,gib,kind,src}
  damage(e,h){const G=this.G,F=G.fx;if(e.dead&&!e.rag)return;const b=h.bone,T=e.T;let mul=b===5?(h.kind==='melee'?1.9:3.1):b===4?2:LIMB[b]?.6:1;
    if(e.pump&&b===5){e.pumpHp-=h.dmg;F.chips(F.gibs,h.x,h.y,h.z,h.dx,.4,h.dz,2,.5);G.audio?.play('impact_wood',h.x,h.y,h.z);if(e.pumpHp<=0)G.burstPumpkin(e,h);return 0}
    if(b===5&&h.kind!=='fire')mul*=G.player.perk('headshot',1);const dmg=h.dmg*mul;const was=e.hp;e.hp-=dmg;if(h.kind!=='fire'){e.blood=Math.min(1,e.blood+.05+dmg*.0012);this.fl(e);this.wound(e,b,h.x,h.y,h.z,h.rad||(b===5?.045:.05)*(1+(h.dmg>60?.6:0)));F.blood(h.x,h.y,h.z,h.dx,h.dy*.4,h.dz,cl(h.dmg/38,.35,2.2))}
    const beh=1.1;if(h.kind!=='fire'&&h.dmg>14){const w=G.phys.ray(h.x,h.y,h.z,h.dx,h.dy,h.dz,2.2,q=>q.shot);if(w)F.decal(h.x+h.dx*w.t,h.y+h.dy*w.t,h.z+h.dz*w.t,w.nx,w.ny,w.nz,rnd(.35,.7),4+(rnd(3)|0),0,w.b.house,.9)}
    // flinch in the direction of the bullet, relative to facing
    const fw=h.dx*Math.sin(e.yaw)+h.dz*Math.cos(e.yaw),sd=h.dx*Math.cos(e.yaw)-h.dz*Math.sin(e.yaw),k=cl(h.dmg*(h.knock||1)/40,.15,1.5)*(T.heavy?.25:1);e.hit[0]=cl(e.hit[0]+fw*k,-1.2,1.2);e.hit[1]=cl(e.hit[1]+(LIMB[b]==='arm'?(b<10?-1:1):sd)*k*.7,-1,1);e.hit[2]=cl(e.hit[2]-sd*k*.6,-1,1);if(!T.heavy){const s=1-cl(k*.45,0,.8);e.vx*=s;e.vz*=s}
    if(dmg>24*(T.heavy?14:1)&&e.atk>0&&!e.struck)e.atk=0;if(dmg>30&&!T.heavy&&rnd()<.5)e.stag=Math.max(e.stag,.28);if(e.state==='idle')e.state='walk'
    // limb damage
    const L=LIMB[b];let cut=0;if(L||b===5||b===4){const root=L?b:4;const a=e.limb[root]=(e.limb[root]||0)+h.dmg*(h.limb||1);const lim=(L==='arm'?62:L==='leg'?88:e.hp<=0?46:1e9)*(T.heavy?7:1);if(a>lim&&!(e.gone>>>root&1))cut=root}
    if(h.cut&&!T.heavy&&(e.hp<=0||L))cut=L?b:h.cut==='waist'?2:4
    if(cut)this.sever(e,cut,h)
    if(h.fire)e.burn=Math.max(e.burn,.12);if(e.hp<=0&&!e.dead){this.kill(e,h)}else if(e.hp>0){if(!T.heavy&&(h.knock||1)*h.dmg>95&&!e.rag&&e.legs<2)this.knock(e,h.dx*3.2,1.6,h.dz*3.2,b);else if(LIMB[b]==='leg'&&e.legs>=1&&!e.rag&&cut)this.knock(e,h.dx*1.4,.5,h.dz*1.4,b);if(rnd()<.3)G.audio?.play('z_pain',e.x,1.5,e.z,{vol:.8,rate:e.voiceRate||1})}
    return Math.min(was,dmg)}
  sever(e,b,h){const G=this.G,F=G.fx,m=subtree(b)&~e.gone;if(!m||e.gone&1)return;const waist=b<=2&&b>0;const J=e.sk.J;const x=J[b*3],y=J[b*3+1],z=J[b*3+2];const dx=h.dx||0,dz=h.dz||0;const smash=(b===4||b===5)&&(h.gib||h.dmg>70);
    if(!smash&&e.sk.R.length){const row=this.G.crowd.alloc();if(row>=0){G.crowd.data.copyWithin((row*72+60)*4,(e.row*72+60)*4,(e.row*72+72)*4);if(waist){ // the whole upper body comes away
          const o={id:++ID,type:e.type,T:e.T,name:e.name,ch:e.ch,row,sk:this.clone(e.sk),x,z,y:e.y,yaw:e.yaw,gone:~m&0xfffff|e.gone,dead:true,blood:1,burn:e.burn,wn:e.wn,visible:true,hp:0,half:true};o.rag=new Ragdoll(o.sk,o.gone,this.env,e.ch.height/1.75);o.rag.id=o.id;o.sk.cut=b;o.rag.vel(dx*2.5,2.6,dz*2.5);this.list.push(o)}
        else this.piece(e,b,m,row,dx,dz,h)}}
    e.gone|=m;if(b===4)e.gone|=subtree(5);if(b>=7&&b<=13)e.arms=(e.arms||0)+1;if(b>=14){e.legs++;e.leg1=b<17?14:17}e.blood=1;e.bleed=6;this.fl(e)
    F.blood(x,y,z,dx*.4,.5,dz*.4,2.4);F.gore(x,y,z,dx*.6,dz*.6,smash?11:4,smash?1.1:.7);G.audio?.play(smash?'gib':'dismember',x,y,z,{vol:1});if(smash)G.audio?.play('headshot',x,y,z,{vol:.9});e.spurt={b,t:rnd(2.5,5)};if(e.rag){const r=e.rag;const n=new Ragdoll(e.sk,e.gone,this.env,r.s);n.id=e.id;n.o.set(r.o);n.p.set(r.p);e.rag=n}
    if(e.legs>=2&&!e.dead)e.speed*=.8;if(b===4&&!e.dead){e.hp=0}}
  clone(s){const n=new Skel(s.ch);n.J.set(s.J);n.R.set(s.R);n.M.set(s.M);return n}
  // a severed arm, leg or head tumbles as one rigid piece
  piece(e,b,m,row,dx,dz,h){const G=this.G,sk=this.clone(e.sk),J=sk.J,R=sk.R;let cx=0,cy=0,cz=0,n=0,last=b;for(let i=0;i<20;i++)if(m>>>i&1){cx+=J[i*3];cy+=J[i*3+1];cz+=J[i*3+2];n++;last=i}cx/=n;cy/=n;cz/=n;let ax=J[last*3]-J[b*3],ay=J[last*3+1]-J[b*3+1],az=J[last*3+2]-J[b*3+2],L=Math.hypot(ax,ay,az);if(L<.05){ax=0;ay=1;az=0;L=1}else{ax/=L;ay/=L;az/=L}const q0=swing([0,0,0,1],0,0,1,ax,ay,az),iq=[-q0[0],-q0[1],-q0[2],q0[3]];const rel=[];for(let i=0;i<20;i++)if(m>>>i&1)rel.push([i,qrot(iq,J[i*3]-cx,J[i*3+1]-cy,J[i*3+2]-cz),qmul(iq,[R[i*4],R[i*4+1],R[i*4+2],R[i*4+3]])]);sk.cut=b;const head=b===4||b===5;const p={row,name:e.name,sk,rel,gone:~m&0xfffff,x:cx,z:cz}
    let hits=0;p.b=G.fx.deb.add({x:cx,y:cy,z:cz,q:q0,vx:dx*rnd(1,3.6)+rnd(-1,1),vy:rnd(1.6,4),vz:dz*rnd(1,3.6)+rnd(-1,1),wx:rnd(-9,9),wy:rnd(-9,9),wz:rnd(-9,9),hx:head?.1:.055,hy:head?.1:.05,hz:head?.12:Math.max(.1,L*.55),m:3,e:.15,mu:.8,placed:true,move:()=>this.pose(p),hit:(q,v)=>{if(hits++<4&&v>.8){G.fx.splat(q.x,q.z,rnd(.15,.36),4+(rnd(3)|0));G.audio?.play('impact_flesh',q.x,q.y,q.z,{vol:.5})}},rest:()=>{this.pose(p);G.fx.splat(p.x,p.z,.3,7,undefined,.85)}});this.pieces.push(p);this.pose(p)}
  pose(p){const b=p.b,sk=p.sk;p.x=b.x;p.z=b.z;for(const[i,o,r]of p.rel){const v=qrot(b.q,...o);sk.J[i*3]=b.x+v[0];sk.J[i*3+1]=b.y+v[1];sk.J[i*3+2]=b.z+v[2];sk.setR(i,qmul(b.q,r))}this.G.crowd.setRow(p.row,sk.skin(p.gone))}
  burning(e,dt){const G=this.G;e.burn=Math.min(1.4,e.burn+dt*.16);e.bt=(e.bt||0)-dt;const J=e.sk.J;if(e.visible){const i=pick([0,2,3,5,8,12,14,17])*3;if(rnd()<dt*26)G.fx.fire(J[i],J[i+1],J[i+2],.75)}if(e.bt<0){e.bt=.4;this.fl(e);this.damage(e,{dmg:11*(1+G.player.perk('fire',0)),bone:2,x:e.x,y:1,z:e.z,dx:0,dy:0,dz:0,kind:'fire'});if(!e.dead)for(const o of this.list)if(o!==e&&!o.dead&&o.burn<=0&&Math.hypot(o.x-e.x,o.z-e.z)<.75&&rnd()<.16)o.burn=.05}}
  knock(e,vx,vy,vz,bone){if(e.rag){e.rag.hit(bone??3,vx,vy,vz);return}if(e.legs>=2)return;e.rag=new Ragdoll(e.sk,e.gone,this.env,e.ch.height/1.75);e.rag.id=e.id;e.rag.vel(e.vx+vx*.8,vy,e.vz+vz*.8);if(bone!==undefined)e.rag.hit(bone,vx,vy,vz);e.down=rnd(.35,1.1);e.atk=0;e.state='walk';this.hookRag(e)}
  hookRag(e){let n=0;e.rag.onHit=(x,z,v)=>{if(n++<3&&v>1.4){this.G.audio?.play('body_fall',x,.2,z,{vol:cl(v/4,.3,1)});if(e.blood>.4)this.G.fx.splat(x,z,rnd(.2,.42),4+(rnd(3)|0),undefined,.9)}}}
  kill(e,h){const G=this.G;if(e.dead)return;e.dead=true;e.hp=0;const T=e.T;if(e.pump)G.burstPumpkin(e,h);if(T.bloat&&h.kind!=='silent'){this.burst(e,h);}
    if(!e.rag){e.rag=new Ragdoll(e.sk,e.gone,this.env,e.ch.height/1.75);e.rag.id=e.id;e.rag.vel(e.vx,0,e.vz)}this.hookRag(e);const k=cl(h.dmg*(h.knock||1)/45,.4,3.4)*(T.heavy?.5:1);e.rag.hit(h.bone,h.dx*k*2.2,(h.dy||0)*k+rnd(.2,.9),h.dz*k*2.2);e.rag.hit(3,h.dx*k,.3,h.dz*k);if(h.blast)e.rag.blast(h.blast.x,h.blast.y,h.blast.z,h.blast.f,h.blast.R)
    e.bleedT=0;if(e.state==='climb')e.y=G.groundAt(e.x,e.z);this.fl(e);if(h.bone!==5&&h.bone!==4||rnd()<.3)G.audio?.play('z_death',e.x,1.3,e.z,{vol:.8,rate:e.voiceRate||1});if(h.bone===5)G.audio?.play('headshot',h.x,h.y,h.z,{vol:.8});if(T.heavy){G.shake(.8,e.x,e.z);G.slowmo(.35,.9)}
    if(e.light){G.gfx.lf.remove(e.light)}G.onKill(e,h)}
  burst(e,h){const G=this.G;for(const b of[2,8,12,15,18])if(rnd()<.75)this.sever(e,b,{dx:rnd(-1,1),dy:0,dz:rnd(-1,1),dmg:20});G.fx.gore(e.x,1.1,e.z,0,0,26,1.5);for(let i=0;i<7;i++)G.fx.splat(e.x+rnd(-1.6,1.6),e.z+rnd(-1.6,1.6),rnd(.6,1.5),4+(rnd(3)|0));for(let i=0;i<18;i++)G.fx.add(e.x,1.1,e.z,rnd(-3,3),rnd(-.5,2.4),rnd(-3,3),{size:.3,grow:1.1,life:rnd(1.2,2.8),drag:2.2,tile:1+(i&1),lit:1.3,col:[.32,.30,.10],a:.42,fade:2});G.audio?.play('gib',e.x,1,e.z,{vol:1.4});G.audio?.play('z_bloat',e.x,1,e.z,{vol:1});G.shake(.5,e.x,e.z);const p=G.player,d=Math.hypot(p.x-e.x,p.z-e.z);if(d<3.4)p.hurt(34*(1-d/4.4),null,3,'gas');for(const o of this.list)if(!o.dead&&o!==e){const q=Math.hypot(o.x-e.x,o.z-e.z);if(q<3.2)this.damage(o,{dmg:120*(1-q/4),bone:2,x:o.x,y:1,z:o.z,dx:(o.x-e.x)/q,dy:0,dz:(o.z-e.z)/q,kind:'blast',knock:2})}}
  ragdoll(e,dt){const G=this.G,r=e.rag;const v=G.view;e.visible=Math.abs(r.p[0]-v.x)<v.rx+2&&Math.abs(r.p[2]-v.z)<v.rz+3;const fin=r.step(Math.min(dt,.033));if(e.spurt&&e.visible){const s=e.spurt;s.t-=dt;const j=e.sk.J,k=s.b*3;if(s.t>0&&rnd()<dt*38*Math.min(1,s.t*.5)*(.4+.6*Math.max(0,Math.sin(G.time*8)))){const p=PARENT[s.b]*3,dx=j[k]-j[p],dy=j[k+1]-j[p+1],dz=j[k+2]-j[p+2],l=Math.hypot(dx,dy,dz)||1;G.fx.add(j[k],j[k+1],j[k+2],dx/l*2.4+rnd(-.5,.5),dy/l*2+1,dz/l*2.4+rnd(-.5,.5),{size:rnd(.02,.04),stretch:.05,life:1,grav:9.8,tile:6,lit:1.7,col:[.24,.009,.006],fade:0,cb:(X,Z,a,b)=>G.fx.splat(X,Z,rnd(.1,.26),4+(rnd(3)|0),undefined,.9)})}}
    if(e.dead||e.visible||fin){const M=r.pose();e.x=r.p[r.on[0]?0:3];e.z=r.p[r.on[0]?2:5];G.crowd.setRow(e.row,M);if(e.pump)G.posePumpkin(e)}if(e.visible)G.crowd.draw(e.name,e.row,0)
    if(!e.dead){if(fin||r.t>1.6){e.down-=dt;if(e.down<=0){if(e.legs>=2){e.rag=null;e.state='walk';this.fromRag(e);return}this.getup(e)}}return}
    // bleed out into a spreading pool
    if(r.still>.1||r.t>1.2){e.bleedT+=dt;if(!e.pl){e.pl={r:.18,m:rnd(.45,.85)*(e.T.heavy?1.7:1),b:e.wn?3:1};}const q=e.pl;if(q.r<q.m){q.r+=dt*.16;q.k=(q.k||0)-dt;if(q.k<0){q.k=.3;const i=(e.gone>>>4&1||rnd()<.5&&r.on[3]?r.on[2]?2:1:r.on[1]?1:0)*3;if(!q.x){q.x=r.p[i]+rnd(-.1,.1);q.z=r.p[i+2]+rnd(-.1,.1);q.a=rnd(TAU)}G.gfx.paint.splat(q.x,q.z,q.r,q.r,q.a,7,1,0)}}}
    if(fin&&(!e.pl||e.pl.r>=e.pl.m||r.t>9)&&!(e.burn>0&&e.bleedT<5)){if(e.burn>0){e.burn=2;this.fl(e)}const c={x:e.x,z:e.z,row:e.row,name:e.name,rag:r,sk:e.sk,gone:e.gone,e};this.corpses.push(c);for(const i of[0,1,11,14])if(r.on[i])this.pile.bump(r.p[i*3],r.p[i*3+2],i<2?.09:.035);e.gonebye=true}}
  localize(e){ // world bone rotations -> local pose for blending out of a ragdoll
    const R=e.sk.R,P=new Pose();const y=e.yaw/2,iy=[0,-Math.sin(y),0,Math.cos(y)];for(let i=0;i<20;i++){const q=[R[i*4],R[i*4+1],R[i*4+2],R[i*4+3]];const p=PARENT[i];const l=p<0?qmul(iy,q):qmul([-R[p*4],-R[p*4+1],-R[p*4+2],R[p*4+3]],q);P.q.set(l,i*4)}const J=e.sk.J;P.r[0]=0;P.r[1]=(J[1]-e.y)/e.ch.hip;P.r[2]=0;return P}
  fromRag(e){const J=e.sk.J;e.y=this.G.groundAt(e.x,e.z);const dx=J[9]-J[0],dz=J[11]-J[2];e.yaw=Math.atan2(dx,dz);e.vx=e.vz=0}
  getup(e){const J=e.sk.J,R=e.sk.R;e.y=this.G.groundAt(e.x,e.z);const f=qrot([R[0],R[1],R[2],R[3]],0,0,1);const prone=f[1]<0;const dx=J[9]-J[0],dz=J[11]-J[2];const a=Math.atan2(dx,dz);e.yaw=prone?a:a+Math.PI;e.gclip=prone?'s_getupF':'s_getupB';e.fromRag=this.localize(e);e.fr=1;e.rag=null;e.state='getup';e.t=0;e.gdur=this.G.clips[e.gclip].dur/1.35-.1;e.vx=e.vz=0;e.lx=undefined;e.cn=null}
  // blast everything in a radius, corpses included
  explode(x,y,z,R,dmg,src){const G=this.G;for(const e of[...this.list]){if(e.rag&&e.dead){e.rag.blast(x,y,z,26,R*1.3);continue}const d=Math.hypot(e.x-x,e.z-z);if(d>R*1.25||e.dead)continue;if(d>1.2&&!G.phys.clear(x,Math.max(y,.8),z,e.x,1.1,e.z))continue;const k=Math.max(.12,1-d/(R*1.25)),dx=(e.x-x)/(d||1),dz=(e.z-z)/(d||1),dd=dmg*k;const h={dmg:dd,bone:2,x:e.x-dx*.15,y:1,z:e.z-dz*.15,dx,dy:.4,dz,kind:'blast',knock:2.4,gib:true,blast:{x,y,z,f:24*(.5+k),R:R*1.4},src};if(dd>e.hp*.8&&!e.T.heavy){const n=k>.7?4:k>.45?2:1;const c=[8,12,15,18,4,2,7,14];for(let i=0;i<n;i++)this.sever(e,pick(c),{dx,dz,dmg:30})}this.damage(e,h);if(!e.dead&&!e.T.heavy&&k>.3)this.knock(e,dx*7*k,4*k,dz*7*k)}
    for(let i=this.corpses.length-1;i>=0;i--){const c=this.corpses[i],d=Math.hypot(c.x-x,c.z-z);if(d<R){c.rag.blast(x,y,z,22,R*1.3);const e=c.e;e.gonebye=false;e.pl=e.pl||{r:1,m:1};if(d<R*.5&&rnd()<.6)this.sever(e,pick([8,12,15,18]),{dx:0,dz:0,dmg:10});this.list.push(e);this.corpses.splice(i,1)}}}
  draw(){const G=this.G,v=G.view,C=G.crowd;for(const c of this.corpses)if(Math.abs(c.x-v.x)<v.rx+1.5&&c.z-v.z<v.rz+2&&v.z-c.z<v.rz+1.5)C.draw(c.name,c.row,1);for(const p of this.pieces)if(Math.abs(p.x-v.x)<v.rx+1&&Math.abs(p.z-v.z)<v.rz+1.5)C.draw(p.name,p.row,1)}
  // place a body that has been lying there since before the game began
  dress(name,x,z,o={}){const G=this.G,e=this.spawn('walker',x,z,{char:name});if(!e)return;e.yaw=o.yaw??rnd(TAU);sample(G.clips.z_idle1,rnd(3),true,e.P);e.sk.fk(e.P,x,e.y,z,e.yaw);e.dead=true;e.hp=0;e.rag=new Ragdoll(e.sk,0,this.env,e.ch.height/1.75);e.rag.id=e.id;const a=rnd(TAU);e.rag.vel(Math.cos(a)*2,0,Math.sin(a)*2);e.bleedT=0;e.blood=rnd(.4,.9);e.wn=3;for(let i=0;i<2;i++)this.wound(e,pick([2,3,5,14]),x+rnd(-.12,.12),e.y+rnd(1,1.6),z+rnd(-.12,.12),rnd(.05,.12));if(o.cut)this.sever(e,o.cut,{dx:rnd(-1,1),dz:rnd(-1,1),dmg:20});this.fl(e);return e}
}
