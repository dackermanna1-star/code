// One night, twelve waves, then the sun comes up. Weather, spawns, events and what each wave throws at you.
import * as THREE from 'three'
import {U} from '../engine/shared.js'
import {TYPES} from './zombies.js'
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),cl=(x,a,b)=>x<a?a:x>b?b:x,pick=a=>a[(Math.random()*a.length)|0],PI=Math.PI
const E=(o)=>({dir:[-.36,.74,-.56],sun:[.62,.74,1],si:2.4,env:'night',ei:.42,fog:.018,sky:[.010,.016,.030],wet:.25,rain:0,ex:1.42,sat:1,wind:.8,storm:0,...o})
export const SKY={
 dusk:E({dir:[-.72,.42,-.32],sun:[1,.52,.30],si:2.5,env:'dusk',ei:.55,fog:.012,sky:[.060,.040,.050],wet:.12,ex:1.12,sat:1.04}),
 last:E({dir:[-.8,.36,-.3],sun:[.86,.42,.40],si:1.35,env:'dusk',ei:.32,fog:.016,sky:[.030,.024,.045],ex:1.3,wet:.2}),
 night:E({}),
 fog:E({si:1.3,fog:.062,sky:[.022,.030,.044],ei:.5,wet:.45,ex:1.45,sat:.9,wind:.4}),
 rain:E({si:1.15,fog:.028,sky:[.014,.020,.032],ei:.48,wet:1,rain:.7,wind:1.5,sat:.94}),
 storm:E({si:.9,fog:.034,sky:[.013,.019,.032],ei:.45,wet:1,rain:1,wind:2.6,storm:1,sat:.9}),
 clear:E({si:2.2,fog:.014,wet:.9,ei:.45,wind:.7}),
 dawn:E({dir:[.70,.44,-.42],sun:[1,.66,.44],si:2.6,env:'dusk',ei:.6,fog:.034,sky:[.075,.058,.060],wet:.7,ex:1.1,sat:1.05,wind:.5})}
const PLAN=[null,
 {sky:'dusk',t:'Wave 1',s:'Trick or treat hours are over.',mix:{walker:1}},
 {sky:'last',t:'Wave 2',s:'Last light.',mix:{walker:.85,rusher:.15}},
 {sky:'night',t:'Wave 3',s:'Something out there is running.',mix:{walker:.66,rusher:.2,runner:.14},ev:'drop'},
 {sky:'night',t:'Wave 4',s:'Grid demand is critical. Expect outages.',mix:{walker:.55,rusher:.25,runner:.1,spitter:.1},ev:'blackout'},
 {sky:'fog',t:'Wave 5',s:'Visibility under fifty feet.',mix:{walker:.6,rusher:.28,runner:.06,screamer:.06},boss:1,ev:'gasmain'},
 {sky:'night',t:'Wave 6',s:'They still have their costumes on.',mix:{pumpkin:.34,walker:.36,rusher:.2,runner:.1},ev:'drop'},
 {sky:'rain',t:'Wave 7',s:'Stay clear of the big ones. They burst.',mix:{walker:.45,rusher:.25,runner:.14,bloater:.1,spitter:.06}},
 {sky:'storm',t:'Wave 8',s:'Severe thunderstorm warning until 4 a.m.',mix:{walker:.36,rusher:.3,runner:.16,bloater:.07,screamer:.05,spitter:.06},ev:'blackout'},
 {sky:'storm',t:'Wave 9',s:'All units have withdrawn.',mix:{rusher:.45,runner:.3,walker:.15,spitter:.1},ev:'drop'},
 {sky:'clear',t:'Wave 10',s:'Two of them. God help you.',mix:{walker:.4,rusher:.3,runner:.12,bloater:.08,screamer:.05,spitter:.05},boss:2},
 {sky:'fog',t:'Wave 11',s:'The whole county is walking.',mix:{walker:.45,rusher:.28,runner:.12,pumpkin:.08,screamer:.07},ev:'drop'},
 {sky:'dawn',t:'Wave 12',s:'Hold until sunrise.',mix:{rusher:.4,runner:.22,walker:.18,bloater:.08,spitter:.06,screamer:.06},boss:3}]
// who comes, the first time somebody hears the shooting and every time after that
const RAID=[null,['scav','scav','rifle'],['scav','rifle','breacher','scav','blade'],['rifle','scav','breacher','marksman','rifle','blade'],['heavy','rifle','scav','breacher','rifle','marksman','blade'],['rifle','heavy','breacher','rifle','marksman','breacher','rifle','scav']]
export class Waves{
  constructor(G){this.G=G;this.env=structuredClone(SKY.dusk);this.tgt=SKY.dusk;this.n=0;this.fighting=false;this.mods={};this.sunC=new THREE.Color();this.apply(0,true)}
  start(){this.raid=null;this.raids=0;this.due=false;this.n=0;this.mods={};this.queue=[];this.left=0;this.fighting=false;this.state='rest';this.t=7;this.first=true;this.over_=false;this.won=false;this.setSky('dusk',true);this.nextInfo()}
  setSky(k,now){this.skyName=k;this.tgt=SKY[k];if(now){this.env=structuredClone(this.tgt);this.apply(0,true)}}
  plan(n){const T=this.G.map.text;if(PLAN[n])return T.waves?.[n]?{...PLAN[n],s:T.waves[n]}:PLAN[n];const k=['night','fog','storm','rain','clear','last'][n%6];return{sky:k,t:'Wave '+n,s:pick(T.late),mix:{walker:.25,rusher:.32,runner:.2,bloater:.07,spitter:.06,screamer:.05,pumpkin:.05},boss:n%5===0?2+((n-10)/5|0):n%2?1:0,ev:['drop','gasmain','blackout',null][n%4]}}
  nextInfo(){this.next=this.plan(this.n+1)}
  begin(){const G=this.G;this.n++;const p=this.cur=this.plan(this.n);this.fighting=true;this.state='fight';this.setSky(p.sky);const n=this.n;let total=Math.round((9+n*5.2+Math.max(0,n-6)*2.2)*(G.cfg.crowd||1));this.queue=[];const keys=Object.keys(p.mix),sum=keys.reduce((a,k)=>a+p.mix[k],0);for(let i=0;i<total;i++){let r=rnd(sum),t=keys[0];for(const k of keys){r-=p.mix[k];if(r<=0){t=k;break}}this.queue.push(t)}
    for(let i=0;i<(p.boss||0);i++)this.queue.splice(Math.round(this.queue.length*(.35+.55*i/(p.boss))),0,'brute');this.total=this.left=this.queue.length;this.hpk=1+.10*(n-1)+Math.max(0,n-12)*.12;this.mods.dmg=1+.035*(n-1);this.mods.speed=1+Math.min(.18,.012*(n-1));this.cap=Math.min(G.cfg.maxZ||56,Math.round(13+n*4.2));this.sp=1.2;this.evT=rnd(9,18);this.evDone=false;this.last=0;this.stuck=0;for(const h of G.town.houses)for(const l of h.loot)if(l.done&&n-l.done>=1)l.done=0
    G.hud?.wave(p.t,p.s,n);G.audio?.ui('wave_start',{vol:.8});G.audio?.setMusic('combat')}
  // ------------------------------------------------------------ per frame
  update(dt){const G=this.G,p=G.player;this.weather(dt);if(this.over_)return
    if(this.state==='rest'){if(!G.holdTimer)this.t-=dt;G.hud?.rest(this.t,this.next,this.first,this.due);if(this.t<=0||G.input?.skip&&this.t<900){this.first=false;if(this.due)this.storm();else this.begin()}}
    else if(this.state==='raid')this.raidStep(dt)
    else if(this.state==='fight'){this.sp-=dt;const Z=G.zombies,al=Z.alive;if(this.queue.length&&this.sp<=0&&al<this.cap){const burst=rnd()<.25+this.n*.02?2+(rnd(2+this.n*.35)|0):1;const at=this.spot();if(at){for(let i=0;i<burst&&this.queue.length&&Z.alive<this.cap;i++){const t=this.queue.shift();Z.spawn(t,at[0]+rnd(-.9,.9)*(i?1:0),at[1]+rnd(-.9,.9)*(i?1:0),{hpk:TYPES[t].boss?1+.16*(this.n-5):this.hpk});if(TYPES[t].boss){G.hud?.toast('BRUTE','Aim for the head. Keep moving.');G.audio?.play('z_brute',at[0],2,at[1],{vol:2,far:true});G.shake(.4)}}}this.sp=at?Math.max(.16,1.5-this.n*.13)*rnd(.6,1.4)*burst*.8:.15}
      this.left=this.queue.length+al;if(!this.evDone&&this.cur.ev&&(this.evT-=dt)<0){this.evDone=true;this.event(this.cur.ev)}
      if(this.left<=4&&!this.queue.length){this.last+=dt;if(this.last>8)for(const e of Z.list)if(!e.dead&&!e.hurry&&e.legs<1){e.hurry=1;e.speed=Math.max(e.speed,2.6);if(!e.T.heavy&&!e.T.sprint)e.walk=pick(['z_run1','z_run3'])}}
      // anybody lost or stuck far away gets moved back into the fight
      this.stuck-=dt;if(this.stuck<0){this.stuck=2.5;for(const e of Z.list)if(!e.dead&&!e.rag&&e.state!=='climb'&&!e.T.boss){const d=Math.hypot(e.x-p.x,e.z-p.z);e.far=d>34||e.mv<.06&&e.atk<=0&&d>4&&!e.visible?(e.far||0)+1:0;if(e.far>4&&!this.onScreen(e.x,e.z)){const s=this.spot();if(s){e.x=s[0];e.z=s[1];e.far=0;e.lx=undefined}}}}
      if(!this.left&&!p.dead)this.clear()}
    this.crateStep(dt)}
  clear(){const G=this.G,p=G.player,b=Math.round((90+this.n*55)*p.perk('bonus',1));this.fighting=false;this.state='rest';this.t=G.cfg.rest||28;this.due=this.n%2===0&&this.n!==12&&!!G.chars.raider_a;if(this.due)G.after(3,()=>G.bandits.preload());G.gain(b);if(!p.dead&&p.band<4)G.bandage(1);this.nextInfo();G.hud?.cleared(this.n,b);G.audio?.ui('wave_end',{vol:.8});G.audio?.setMusic('tension');if(G.blackout&&rnd()<.0)G.setPower(true);this.setSky(this.next.sky);if(this.n===12){this.won=true;G.after(2.2,()=>G.onWin?.())}else G.after(1.6,()=>G.onCleared?.(this.n))}
  // ------------------------------------------------------------ the living
  storm(){const G=this.G,B=G.bandits,k=++this.raids,T=G.map.text.raids||['They heard the shooting. They want what you have.'];this.due=false;this.state='raid';this.fighting=true;let Q=[...(RAID[k]||[...RAID[5],...['rifle','breacher','heavy','rifle'].slice(0,Math.min(4,k-5))])];const c=G.cfg.crowd||1;if(c<.8&&Q.length>4)Q.splice(1,1);const S=[];while(Q.length){const m=Q.length<=4?Q.length:Q.length===5?3:Q.length<=6?3:4;S.push(Q.splice(0,m))}this.raid={k,S,t:0,next:0,on:[],stray:rnd(14,20),a:rnd(PI*2)};this.queue=[];this.total=this.left=S.reduce((n,s)=>n+s.length,0);this.cap=Math.min(G.cfg.maxZ||56,30);B.begin(k);G.hud?.wave('Raiders',T[(k-1)%T.length],this.n);G.audio?.play('radio_static',G.player.x+3,1.5,G.player.z-3,{vol:.5});this.hpk=1+.10*(this.n-1);this.mods.speed=1}
  // a vehicle stops somewhere out of sight, doors, boots, and then they come
  squad(S,r){const G=this.G,A=G.audio,p=G.player;let b=null,bs=-1e9;r.a+=PI*rnd(.55,1.15);for(let i=0;i<9;i++){const s=this.spot();if(!s)continue;const d=Math.hypot(s[0]-p.x,s[1]-p.z),a=Math.atan2(s[0]-p.x,s[1]-p.z),q=Math.cos(a-r.a)*9-Math.abs(d-24)*.6;if(q>bs){bs=q;b=s}}if(!b)return false;const[x,z]=b,H=G.zombies,o={vol:1.15,far:true};if(r.k<2||rnd()<.75){A?.play(rnd()<.5?'tyre_squeal':'tyre_chirp',x,1,z,{vol:.8,far:true});for(const[t,s]of[[.9,'truck_door_open'],[1.15,'car_door_open'],[1.75,'truck_door_close'],[2.05,'car_door_close']])G.after(t,()=>A?.play(s,x,1.2,z,o))}G.after(rnd(1.1,1.6),()=>A?.play('b_radio',x,1.6,z,{vol:.9,far:true}));r.wait=(r.wait||0)+S.length
    S.forEach((role,i)=>G.after(1.7+i*.45,()=>{r.wait--;if(this.raid!==r)return;const P=G.phys,c=P.free(x+rnd(-1.4,1.4),z+rnd(-1.4,1.4),5);let X=x,Z=z;if(c>=0){const w=P.spotOf(c);X=w[0];Z=w[1]}if(this.onScreen(X,Z,.4)){const s=this.spot();if(s)[X,Z]=s}const e=G.bandits.spawn(role,X,Z,{sq:r.n});if(e&&i===0&&rnd()<.7)G.after(.8,()=>e.sign?.('go',1.2))}));r.n=(r.n||0)+1;return true}
  raidStep(dt){const G=this.G,B=G.bandits,r=this.raid,al=B.alive;r.t+=dt;if(r.S.length&&(r.next-=dt)<0&&!r.wait&&(r.t<2||al<=2||al+r.S[0].length<=(G.cfg.crowd<.8?5:7)&&r.t>9)){if(this.squad(r.S[0],r)){r.S.shift();r.next=rnd(7,12)}else r.next=.3}this.left=al+(r.wait||0)+r.S.reduce((n,s)=>n+s.length,0)
    // the last ones do not sit it out behind a wall
    if(al&&al<=2&&!r.S.length&&!r.wait&&B.met){if((r.q=(r.q||0)+dt)>20){r.q=0;B.know.x=G.player.x;B.know.z=G.player.z;B.know.t=G.time;for(const b of B.list)if(!b.dead&&!b.rag&&!b.med&&b.state!=='getup'&&!b.R.blade)B.settle(b,'push')}}else r.q=0
    // gunfire carries: a few of the dead turn up to see
    if(this.n>=4&&B.met&&(r.stray-=dt)<0){r.stray=rnd(8,14);let n=0;for(const e of G.zombies.list)if(!e.dead&&!e.npc)n++;if(n<1+(this.n>>2)){const s=this.spot();if(s)G.zombies.spawn(rnd()<.7?'walker':'rusher',s[0],s[1],{hpk:this.hpk*.8})}}
    if(!this.left&&!G.player.dead){const b=Math.round((160+r.k*90)*G.player.perk('bonus',1));this.raid=null;this.fighting=false;this.state='rest';this.t=Math.max(18,(G.cfg.rest||28)-6);G.gain(b);if(G.player.band<4)G.bandage(1);this.nextInfo();G.hud?.cleared(0,b);G.audio?.ui('wave_end',{vol:.8});G.audio?.setMusic('tension')}}
  killed(e){if(e.T.boss)this.G.hud?.toast('BRUTE DOWN','+$'+e.T.cash)}
  onScream(e){let n=0;for(let i=0;i<3+(this.n>>2)&&this.G.zombies.alive<this.cap+8;i++){const s=this.spot();if(s){this.G.zombies.spawn(rnd()<.5?'runner':'rusher',s[0],s[1],{hpk:this.hpk*.8});n++}}if(n)this.G.hud?.toast('','She called them.')}
  over(){this.over_=true;this.G.audio?.setMusic('menu')}
  onScreen(x,z,m=1.5){const v=this.G.view;return Math.abs(x-v.x)<v.rx+m&&z-v.z<v.rz+m&&v.z-z<v.rz+m+1.5}
  // somewhere out of sight with a walkable route to the player
  spot(){const G=this.G,P=G.phys,p=G.player,D=P.dist,W=G.map.spawn;let best=null,bs=1e9;for(let i=0;i<46;i++){const a=rnd(PI*2),r=rnd(13,31),x=p.x+Math.cos(a)*r*1.15,z=p.z+Math.sin(a)*r;if(x<W[0]||x>W[2]||z<W[1]||z>W[3]||this.onScreen(x,z,1.2))continue;const c=P.cell(x,z);if(c<0||P.block[c]||!(D[c]<120))continue;const s=G.town.surfAt(x,z);if(s>=3&&s<=5||s===7)continue;const q=D[c]+rnd(30);if(q<bs){bs=q;best=[x,z]}if(best&&i>14)break}return best}
  // ------------------------------------------------------------ events
  event(k){const G=this.G;if(k==='blackout'&&!G.blackout){this.flicker=true;G.audio?.play('electric_spark',G.player.x,6,G.player.z-6,{vol:.8});G.after(1.3,()=>{this.flicker=false;G.setPower(false);G.hud?.toast('POWER OUT',''+G.map.text.power+'')})}
    else if(k==='gasmain')G.destroy.gasMain();else if(k==='drop')this.drop()}
  drop(){const G=this.G,P=G.town.props,p=G.player;if(!P.types.airdrop?.parts)return;let x,z,c;for(let i=0;i<60;i++){[x,z]=G.map.drop(p,rnd);c=G.phys.cell(x,z);if(c>=0&&!G.phys.block[c]&&G.phys.dist[c]<90&&Math.hypot(x-p.x,z-p.z)>8&&G.town.surfAt(x,z)<3)break}
    if(G.crate)this.closeCrate();const h=P.types.airdrop.h[0]||P.add('airdrop',x,40,z,rnd(6),{phys:false});h.vis=true;G.crate={x,z,y:34,h,rot:rnd(6),t:55};G.audio?.loop('heli','helicopter',x,20,z,{vol:.9,far:true});G.after(9,()=>G.audio?.stopLoop('heli',3));G.hud?.toast('SUPPLY DROP','Follow the red smoke');G.crate.l=G.gfx.lf.add({x:x+.9,y:.7,z:z+.5,r:1,g:.12,b:.05,i:0,range:13,dyn:true})}
  crateStep(dt){const G=this.G,c=G.crate;if(!c)return;if(c.y>.12){c.y=Math.max(G.groundAt(c.x,c.z),c.y-dt*(c.y>6?9:4.6));if(c.y<=.13){G.shake(.6,c.x,c.z);G.audio?.play('body_fall',c.x,0,c.z,{vol:1.6,rate:.5});G.fx.puff(c.x,.1,c.z,0,1,0,[.35,.32,.28],14,2);c.col=G.phys.add({x:c.x,z:c.z,hx:.75,hz:.6,rot:c.rot,y0:0,y1:1.1,mat:'wood'})}}else c.t-=dt
    const sw=c.y>.2?Math.sin(G.time*1.6)*.05:0,a=c.rot/2;G.town.props.place(c.h,c.x,c.y,c.z,[sw,Math.sin(a),0,Math.cos(a)]);G.town.force=true;c.l.i=17+7*Math.sin(G.time*23)*Math.sin(G.time*17);const fx=c.x+.9,fz=c.z+.5;if(rnd()<dt*20)G.fx.add(fx,.15,fz,U.uWind.value.x*.6+rnd(-.2,.2),rnd(1.2,2),rnd(-.2,.2),{size:.12,grow:.75,life:2.8,tile:1+(rnd()<.5?1:0),lit:1.5,col:[.85,.12,.08],a:.42,fade:2,spin:rnd(-.6,.6)});if(rnd()<dt*40)G.fx.add(fx,.12,fz,rnd(-1,1),rnd(1,3),rnd(-1,1),{size:.012,stretch:.03,life:.4,grav:8,tile:4,col:[9,2,.8]})
    if(c.t<0)this.closeCrate()}
  closeCrate(){const G=this.G,c=G.crate;if(!c)return;c.h.vis=false;G.phys.remove(c.col);G.gfx.lf.remove(c.l);G.crate=null;G.town.force=true}
  openCrate(){const G=this.G,c=G.crate,p=G.player;if(!c)return;G.audio?.play('wood_break',c.x,.6,c.z);G.plankBurst(c.x,.8,c.z,6,c.rot);this.closeCrate();G.gain(150+this.n*25);G.refill(1);p.nades.frag=Math.min(6,p.nades.frag+2);p.nades.molotov=Math.min(6,p.nades.molotov+1);p.nades.c4=Math.min(6,p.nades.c4+2);p.armor=p.maxArmor;p.band=6;p.sentries=(p.sentries||0)+1;G.audio?.play('pickup_power',p.x,1,p.z);G.hud?.toast('RESUPPLIED','Ammo, armor, grenades and a sentry gun')}
  // ------------------------------------------------------------ weather
  weather(dt){const e=this.env,t=this.tgt,k=1-Math.exp(-dt*.42);for(const q of['si','ei','fog','wet','rain','ex','sat','wind'])e[q]+=(t[q]-e[q])*k;for(const q of['dir','sun','sky'])for(let i=0;i<3;i++)e[q][i]+=(t[q][i]-e[q][i])*k;if(e.env!==t.env){this.sw=(this.sw||0)+dt;if(this.sw>1.2){e.env=t.env;this.sw=0;this.swapped=true}}this.envMul=cl(this.sw?1-this.sw/1.2:Math.min(1,(this.envMul??1)+dt*.7),0,1)
    const G=this.G;U.uLightning.value*=Math.exp(-dt*7);if(t.storm||e.rain>.6){this.lt=(this.lt||6)-dt;if(this.lt<0){this.lt=t.storm?rnd(5,16):rnd(18,40);const d=rnd(.15,2.4),s=cl(1.3-d*.35,.4,1);const f=v=>()=>{U.uLightning.value=v*s};f(1)();G.after(.09,f(.25));G.after(.15,f(.9));G.after(.34,f(.4));G.after(d,()=>{G.audio?.play('thunder',G.cam.x+rnd(-20,20),20,G.cam.z-16,{vol:1.3*s,far:true,rate:rnd(.85,1.1)});if(s>.85)G.shake(.12)})}}
    this.amb=(this.amb||8)-dt;if(this.amb<0){this.amb=rnd(7,20);const a=rnd(PI*2),x=G.cam.x+Math.cos(a)*18,z=G.cam.z+Math.sin(a)*18;const L=this.n<3?['dog_bark_far','siren_far','gunfire_far','owl','crow','windchime','scream_far']:['scream_far','gunfire_far','owl','creak','dog_bark_far','explosion_far','scream_far','windchime'];G.audio?.play(pick(L),x,3,z,{vol:.8,far:true})}
    if(this.state==='rest'&&!this.over_){this.rad=(this.rad||4)-dt;if(this.rad<0){this.rad=60;{const L=this.G.map.text.radio;G.hud?.radio(L[this.n%L.length])};G.audio?.ui('eas_tone',{vol:.35})}}
    this.apply(dt)}
  apply(dt){const g=this.G.gfx,e=this.env,L=U.uLightning.value;g.sun.color.setRGB(e.sun[0],e.sun[1],e.sun[2]);this.inn=(this.inn||0)+((this.G.insideHouse&&!this.G.freeCam?1:0)-(this.inn||0))*Math.min(1,dt*3);g.sun.intensity=e.si*(1-.6*this.inn)+L*7;const n=Math.hypot(...e.dir);for(let i=0;i<3;i++)e.dir[i]/=n;g.scene.environment=this.G.envs[e.env];g.scene.environmentIntensity=e.ei*(this.envMul??1)*(this.G.blackout?.9:1)+L*1.2;g.fogDensity=e.fog;U.uSkyCol.value.setRGB(...e.sky);U.uWet.value=e.wet;U.uRain.value=e.rain;g.exposure=e.ex*(this.G.cfg.bright||1);g.sat=e.sat*(this.G.player?.dead?.35:1);const w=1+.5*Math.sin(g.t*.31)+.3*Math.sin(g.t*.83);U.uWind.value.set(.85,.4,e.wind*w)}
}
