// Bodies on fire. Flames start where the fire touched and climb; skin sears, blisters and turns to cracked charcoal behind them
// (the look itself is in crowd.js, driven by three numbers and the spot it began). A body goes on burning after it has died,
// draws up its arms and knees as the muscles cook, then glows and smokes for the better part of a minute on a black patch of road.
//   burn  how fiercely it is alight right now, 0 when it is out       crisp  how far the fire has eaten its way, 0 to 1.6
//   glow  heat left in it: the embers in the cracks                   fuel   seconds a dead body still feeds its flames
import {U} from '../engine/shared.js'
import {SEG} from './ragdoll.js'
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),cl=(x,a,b)=>x<a?a:x>b?b:x
const ss=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)}
// bones that carry a flame: standing, and stretched out on the ground. width, height
const SEATS=[[0,.60,1.05],[3,.68,1.25],[15,.42,.72],[18,.42,.72],[5,.46,.95],[8,.42,.75],[12,.42,.75]]
export const REACH=2.2 // metres of body per unit of crisp; the shader uses the same number
export class Burning{
  constructor(Z){this.Z=Z;this.G=Z.G;this.L=[];this.src=[];this.near=null;this.tk=0;this.nf=0;this.ns=0}
  reset(){this.L.length=this.src.length=0;this.near=null;for(const k of['sear','pyre'])this.G.audio?.stopLoop?.(k)}
  // set a body alight from a point in the world: a pool under the feet, a jet from the front, a blast from one side
  light(e,x,z,y=.25,k=.12){if(e.off||e.burn>0&&e.burn>=k&&e.lit)return;const was=e.burn>0;e.burn=Math.max(e.burn||0,k);if(e.dead&&!e.fuel)e.fuel=this.stock(e);this.touch(e,x,z,y);if(!was){const J=e.sk.J;if(e.visible!==false)this.G.audio?.play('flame_ignite',J[0],J[1],J[2],{vol:.55,rate:rnd(.9,1.25)});if(!e.dead&&e.hv){e.hv[0]+=rnd(-9,9);e.hv[1]+=rnd(-9,9)}}}
  // remember where it began, in the pose the body was modelled in, so the front stays put on skin that moves
  touch(e,x,z,y){this.add(e);if(e.org)return;const J=e.sk.J,b0=y<.5?15:y<1.15?0:y<1.6?3:5;let b=b0;if(b===15&&Math.hypot(J[54]-x,J[56]-z)<Math.hypot(J[45]-x,J[47]-z))b=18;if(e.gone>>>b&1)b=e.gone&1?3:0;const i=b*3,dx=x-J[i],dz=z-J[i+2],l=Math.hypot(dx,dz)||1,k=Math.min(.14,l)/l;e.org=this.Z.toBind(e,b,J[i]+dx*k,J[i+1]-(b>14?.18:0),J[i+2]+dz*k);this.G.crowd.front(e.row,...e.org)}
  // heat without flames: the side of a body that faced an explosion
  scorch(e,x,y,z,k){if(e.off)return;if(!e.org)this.touch(e,x,z,Math.max(.9,y));else this.add(e);e.crisp=Math.max(e.crisp||0,.10+.34*k);e.glow=Math.max(e.glow||0,.35+.6*k);e.smk=Math.max(e.smk||0,rnd(5,9)+14*k);this.Z.fl(e)}
  stock(e){return(e.rel?rnd(3,5):e.limb1?rnd(4,7):rnd(8,14))*(e.T?.bloat?1.7:e.T?.heavy?1.6:1)}
  add(e){if(e.hot)return;e.hot=true;e.fs=rnd(9);e.ft=0;e.crisp=e.crisp||0;e.glow=e.glow||0;this.L.push(e)}
  update(dt){const G=this.G,L=this.L,v=G.view,wet=U.uRain.value,out=G.insideHouse?0:wet;this.src.length=0;this.near=null;let nd=1e9,nb=0,ns=0;this.tk-=dt;const tick=this.tk<0;if(tick){this.tk=.5;this.feed()}const crowd=this.nf>9,p=G.player
    for(let i=L.length-1;i>=0;i--){const e=L[i];if(e.off){L.splice(i,1);continue}const J=e.sk.J,m=e.rel?e.rel[0][0]*3:e.rag?SEG[e.rag.main()].b*3:0,x=J[m],y=J[m+1],z=J[m+2],d=Math.hypot(x-p.x,z-p.z);const see=Math.abs(x-v.x)<v.rx+1&&Math.abs(z-v.z)<v.rz+2,dead=e.dead||e.rel;e.ft+=dt
      if(e.burn>0){nb++;
        if(!dead)this.alive(e,dt,see);else{if(e.fuel===undefined)e.fuel=this.stock(e);e.fuel-=dt*(1+wet*.7)*(this.nf>16?2:1);e.burn=Math.min(1,e.burn+dt*1.5);if(e.fuel<3.2)e.burn=Math.min(e.burn,Math.max(0,e.fuel/3.2));e.crisp=Math.min(1.6,e.crisp+dt*.40*e.burn);if(e.fuel<=0){e.burn=0;e.smk=(e.rel?rnd(8,14):rnd(30,52))*(1-.45*wet)}
          this.lie(e,dt,x,z)}
        e.glow+=(Math.min(1,e.burn*1.3)-e.glow)*(1-Math.exp(-2.2*dt));if(e.burn>0)e.smk=Math.max(e.smk||0,4)
        if(see&&e.burn>0){this.flames(e,dt,dead,crowd);this.src.push({x,z,q:e.burn*(e.rel?.4:1),k:2})}if(d<nd){nd=d;this.near={x,y,z,k:e.burn,d}}}
      else{e.glow*=Math.exp(-dt*(e.dead||e.rel?.055+.13*wet:.35));e.smk=(e.smk||0)-dt*(e.dead||e.rel?1:2.5);if(e.smk>0){ns++;if(see)this.smoulder(e,dt,m,Math.min(1,e.smk*.09)*(this.ns>12?.5:1))}if(d<nd&&e.glow>.12){nd=d;this.near={x,y,z,k:e.glow*.5,d}}
        if(e.smk<=0&&(e.glow<.02||!dead)){if(!dead&&e.glow>.02)continue;e.glow=0;e.hot=false;this.show(e);L.splice(i,1);continue}}
      e.sh=(e.sh||0)-dt;if(e.sh<0){e.sh=e.burn>0?.10:.35;this.show(e)}}
    this.nf=nb;this.ns=ns;this.sound(dt)}
  show(e){if(e.rel)this.G.crowd.flags(e.row,e.glow,1,e.crisp,1);else this.Z.fl(e)}
  // still walking about in it
  alive(e,dt,see){const G=this.G,T=e.T,h=T.human;e.burn=Math.min(1,e.burn+dt*1.3);e.crisp=Math.min(1.25,e.crisp+dt*(h?.24:.44)*(.6+.4*(e.dry||1))*e.burn);e.bt=(e.bt??.12)-dt;if(!e.org)this.touch(e,e.x+rnd(-.3,.3),e.z+rnd(-.3,.3),.2)
    if(e.bt<0){e.bt=.25;const k=Math.min(1,e.crisp*1.25);this.Z.damage(e,{dmg:.25*(e.dry||(e.dry=rnd(.62,1.3)))*(h?17+20*k:30+52*k+(T.heavy?e.maxhp*.022:0))*(1+G.player.perk('fire',0)),bone:2,x:e.x,y:1,z:e.z,dx:0,dy:0,dz:0,kind:'fire'});if(e.dead){e.fuel=this.stock(e);return}
      // whoever it brushes against
      if(e.burn>.4)for(const o of this.Z.list)if(o!==e&&!o.dead&&o.burn<=0){const d=Math.hypot(o.x-e.x,o.z-e.z);if(d<.62+o.r&&rnd()<.24)this.light(o,e.x,e.z,rnd(.4,1.3))}
      if(rnd()<.05*e.burn&&(e.y||0)<1.2)G.ground.ignite(e.x,e.z,.4)}
    // legs that no longer do what they are told
    if(see&&!e.rag&&!e.npc&&!T.heavy&&e.legs<2&&!e.crawl&&e.state==='walk'&&e.atk<=0&&e.burn>.6&&rnd()<dt*(.30+.5*e.crisp)){this.Z.stumble(e);const r=e.rag,n=r?.nv,a=rnd(6.28),k=rnd(26,60);if(n){n.fear=.95;n.shot(-1,0,0,0,Math.sin(a),Math.cos(a),k)}r?.blow(3,Math.sin(a),.02,Math.cos(a),k,e.x,e.y+1.3,e.z)}
    e.scT=(e.scT??rnd(.2,.8))-dt;if(e.scT<0){e.scT=rnd(1.1,2.4);if(!h)G.audio?.play(rnd()<.35?'z_scream':'z_pain',e.x,1.5,e.z,{vol:.75,rate:(e.voiceRate||1)*rnd(1,1.15)})}}
  // on the ground: the patch under it goes black, muscles draw the limbs in
  lie(e,dt,x,z){const G=this.G,r=e.rag;if(r&&!e.limb1&&!r.cu&&e.burn>.35&&!(r.nv&&r.nv.awake)&&r.t>.5&&(!r.done||e.crisp<.9)&&this.nf<13){r.curl(rnd(2.8,4.4));if(r.done){const k=this.Z.corpses.findIndex(c=>c.e===e);if(k>=0){this.Z.wakeCorpse(this.Z.corpses[k],k);e.psd=false}}}
    if(e.rel||(!r||r.done||r.t-r.ct[0]<.1||r.t-r.ct[2]<.1)){e.lt=(e.lt||0)+dt;const q=e.rel||e.limb1?.4:1;if(!e.mk&&e.lt>.7){e.mk=1;this.mark(e,x,z,.66*q,.6);if((e.y||0)<1.2&&!e.rel)G.ground.ignite(x,z,.5)}else if(e.mk===1&&e.lt>4.2){e.mk=2;this.mark(e,x,z,1.0*q,.96)}}}
  mark(e,x,z,r,k){const G=this.G,J=e.sk.J;G.gfx.scars.mark(x,z,{char:[r*rnd(.95,1.2),k]});G.gfx.paint.splat(x,z,r*.8,r*.66,rnd(6),13,k,1);if(!e.rel&&!e.limb1&&!(e.gone>>>3&1)){const a=J[9],b=J[11];if(Math.hypot(a-x,b-z)>.22)G.gfx.scars.mark(a,b,{char:[r*.72,k]})}}
  // fire sits where the front has been and there is still something to burn
  flames(e,dt,dead,few){const F=this.G.fx,J=e.sk.J,t=this.G.time,B=e.ch?.joints||this.G.chars[e.name].joints,o=e.org||[0,0,0],R=e.crisp*REACH,vx=e.rag?0:(e.vx||0),vz=e.rag?0:(e.vz||0),wx=U.uWind.value.x*.10,busy=F.n>F.N*.7?.35:1;let n=0,top=null,ty=-1;const h0=e.y??0
    for(let i=0;i<SEATS.length;i++){const[b,w,h]=SEATS[i];if(e.gone>>>b&1||few&&i>3)continue;if(e.rel&&n)break;const dy=(B[b][1]-o[1])*(B[b][1]>o[1]?.55:1.5),q=R-Math.hypot(B[b][0]-o[0],dy,B[b][2]-o[2]);if(q<-.12&&e.burn<.99)continue;const k=ss(-.12,.35,q+e.burn*.1)*(dead?1:1-.35*ss(1.6,2.6,q))*e.burn;if(k<.05)continue;n++
      const I=b*3,x=J[I],y=J[I+1],z=J[I+2],lo=dead?ss(.75,.25,y-h0):0,s=e.rel?.62:1,fk=.80+.20*Math.sin(t*(8+i)+e.fs*7+i*2.1);F.fl.add(x,y-(dead?.10:.16)-h*.10*(1-lo),z,(w+.16*lo)*s,h*(.55+.45*k)*(1-.22*lo)*fk*s,e.fs+i*1.37,Math.min(.92,k),wx*h-vx*.10,-vz*.10);if(y>ty){ty=y;top=I}}
    if(!top&&top!==0)return;const x=J[top],y=J[top+1],z=J[top+2],w=U.uWind.value.x,s=e.rel?.5:1
    if(rnd()<dt*11*e.burn*s*busy){const b=SEATS[(Math.random()*SEATS.length)|0][0]*3;if(!(e.gone>>>(b/3)&1))F.fire(J[b],J[b+1]-.1,J[b+2],.62)}
    if(rnd()<dt*7*e.burn*s*busy)F.add(x+rnd(-.16,.16),y+rnd(0,.3),z+rnd(-.12,.12),w*.6+rnd(-.5,.5)-vx*.3,rnd(1.3,3.4),rnd(-.5,.5)-vz*.3,{size:rnd(.005,.011),stretch:.018,life:rnd(.6,1.9),tile:4,col:[8,2.6,.45],drag:.7,grav:-.6})
    // fat and cloth burn dirty
    e.sa=(e.sa||0)+dt*(few?3:7)*e.burn*s*busy;while(e.sa>1){e.sa--;const g=rnd(.014,.028);F.add(x+rnd(-.12,.12)-vx*.12,y+rnd(.45,.8)*s,z+rnd(-.1,.1)-vz*.12,w*.7+rnd(-.15,.15)-vx*.12,rnd(1.3,2.3),rnd(-.15,.15)-vz*.12,{size:rnd(.16,.27)*s,grow:rnd(.46,.80),life:rnd(2.2,4.2),drag:.30,tile:rnd()<.5?1:2,lit:.6,col:[g*1.08,g,g*.94],a:.62,spin:rnd(-.6,.6),fade:2})}
    // scraps of burning cloth fall off and may take the lawn with them
    if(!dead&&rnd()<dt*.9)F.add(x+rnd(-.2,.2),y-rnd(.1,.6),z+rnd(-.2,.2),rnd(-.5,.5)+vx*.4,rnd(.2,.8),rnd(-.5,.5)+vz*.4,{size:rnd(.05,.09),life:2,drag:1.1,grav:5,tile:7,col:[3.4,1.1,.16],a:.6,spin:rnd(-6,6),fade:0,cb:(a,b)=>{F.add(a,.05,b,0,.1,0,{size:.07,grow:.05,life:.5,tile:7,col:[2.4,.7,.1],a:.5,fade:1});if(rnd()<.35)this.G.ground.ignite(a,b,.3)}})}
  // out, but not cold: a thin thread that wavers as it goes up, and the odd crackle
  smoulder(e,dt,m,k){const F=this.G.fx,J=e.sk.J,t=this.G.time,w=U.uWind.value;e.sa=(e.sa||0)+dt*(1.2+4.2*k)*(e.rel?.6:1)*(F.n>F.N*.7?.3:1);while(e.sa>1){e.sa--;if(e.dot===undefined||rnd()<.05){const c=e.rel?[e.rel[0][0]]:[0,3,2,15,18,5,8].filter(b=>!(e.gone>>>b&1));e.dot=(c[(Math.random()*c.length)|0]??0)*3}const i=e.dot,g=rnd(.17,.26)*(1+.5*(1-k));F.add(J[i]+rnd(-.05,.05),J[i+1]+rnd(.02,.10),J[i+2]+rnd(-.05,.05),w.x*.30+.13*Math.sin(t*1.3+e.fs*5),rnd(.42,.78),w.y*.2+.09*Math.sin(t*1.7+e.fs*3),{size:rnd(.05,.09),grow:rnd(.16,.30),life:rnd(2.6,5),drag:.10,tile:rnd()<.6?1:14,lit:1,col:[g*1.02,g,g*.98],a:(.16+.34*k),spin:rnd(-.4,.4),fade:2})}
    if(e.glow>.2&&rnd()<dt*.5*e.glow){const i=e.dot??m;F.add(J[i]+rnd(-.1,.1),J[i+1]+.05,J[i+2]+rnd(-.1,.1),rnd(-.25,.25)+w.x*.3,rnd(.5,1.5),rnd(-.25,.25),{size:rnd(.004,.008),stretch:.012,life:rnd(.5,1.3),tile:4,col:[6,1.7,.25],drag:.7,grav:-.4})}}
  // bodies that lie where something else is burning
  feed(){const G=this.G,Z=this.Z,g=G.ground,v=G.view,C=Z.corpses;if(!g.act.length&&!G.fires.length||!C.length)return;for(let n=0;n<12;n++){const c=C[this.fi=((this.fi||0)+1)%C.length],e=c.e;if(!e||e.burn>0||(e.crisp||0)>.95||Math.abs(c.x-v.x)>v.rx+4||Math.abs(c.z-v.z)>v.rz+5)continue;const q=g.idx(c.x,c.z);let f=q>=0&&g.st[q]===1?1:0,x=c.x+rnd(-.3,.3),z=c.z+rnd(-.3,.3);if(!f)for(const o of G.fires)if(Math.hypot(o.x-c.x,o.z-c.z)<.9*o.s){f=1;x=o.x;z=o.z;break}if(f&&rnd()<.4)this.light(e,x,z,rnd(.2,1.4))}}
  sound(dt){const A=this.G.audio,n=this.near;if(!A)return;if(n&&n.d<16){A.loop('sear','sizzle',n.x,n.y,n.z,{vol:cl(.25+n.k*.75+this.nf*.04,0,1.25),rate:.92});if(rnd()<dt*(1.4*n.k+.3))A.play('char_pop',n.x+rnd(-.4,.4),n.y,n.z+rnd(-.4,.4),{vol:rnd(.35,.9)*(.4+.6*n.k),rate:rnd(.75,1.2)})}else A.stopLoop('sear',.6);if(n&&n.k>.3&&n.d<18)A.loop('pyre','fire_loop',n.x,n.y,n.z,{vol:cl(.35+this.nf*.07,0,.95),rate:1.12});else A.stopLoop('pyre',.8)}
}
