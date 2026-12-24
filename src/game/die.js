// How somebody dies. What the hit destroyed decides what stops working and in what order: a hit to the brain cuts every string at once,
// a hit to the belly folds a body over the wound, a runner's legs go and the rest arrives a moment later. Nothing here moves a limb;
// it only says when the legs, the trunk, the neck and the arms run out of strength and what the body still tries to do meanwhile.
import {SEGOF,SEG,ABD,PEL,CHE,HEA,THI,SHI,FOO,UARM,FARM} from './ragdoll.js'
const cl=(x,a,b)=>x<a?a:x>b?b:x
// legs, trunk, neck, arms: seconds until each has given out. kn: how long it may stay on its knees. gr: what it does on the ground
export function die(e,h,o){const{rnd}=o,r=e.rag,T=e.T||{},l=Math.hypot(h.dx,h.dz)||1,dx=h.dx/l,dz=h.dz/l,seg=SEGOF[h.bone]??2,J=h.J,head=seg===HEA,neck=h.bone===4,heavy=!!T.heavy,man=!!T.human,sp=Math.hypot(r.V[0],r.V[2]),fire=h.kind==='fire',quiet=fire||h.kind==='silent',big=J>125&&!heavy,leg=seg>7,arm=seg>3&&seg<8;let n=r.nv
  if(n&&n.ready)n.ready=null
  const mind=!h.blast?!head||neck||rnd()<.26:rnd()<.45;if(n&&n.awake&&!r.on[HEA])n.sleep(.05);if(!n&&mind&&o.awake)n=o.nerves({power:heavy?1:rnd(.86,1),drunk:rnd(.35,.7)});else if(n&&n.awake&&!mind)n.sleep(.06)
  if(!n||!n.awake){limp(e,h,o,J,dx,dz,head);return null}
  const u=rnd(),D=(legs,trunk,neck,arms,q={})=>Object.assign({legs,trunk,neck,arms},q);let d;const hands=man?.8:.4
  if(heavy)d=D(rnd(.9,1.5),rnd(2.2,2.9),1.6,3,{kn:rnd(.7,1.2),dip:.5,gr:'heave',how:'tree'})
  else if(fire)d=D(rnd(.7,1.5),rnd(1.3,2.1),1.2,rnd(2.2,3.4),{kn:rnd(.2,.8),dip:.4,gr:'curl',how:'burn'})
  else if(h.blast)d=D(.05,rnd(.5,1.1),.3,rnd(.6,1.5),{kn:0,gr:pick(rnd,['heave','reach','still','curl']),how:'blast'})
  else if(head&&!neck)d=u<.6?D(rnd(.10,.22),rnd(.16,.3),.02,.05,{kn:0,gr:'still',how:'brain'}):D(rnd(.35,.6),rnd(.45,.75),.02,.1,{kn:rnd(.1,.3),dip:.45,gr:'still',how:'walkon'})
  else if(neck)d=D(rnd(.35,.8),rnd(.7,1.3),.2,rnd(1.6,3),{kn:rnd(.3,.9),dip:.5,clutch:1,gr:'curl',how:'throat'})
  else if(sp>2.1&&(rnd()<.8||leg))d=D(rnd(.03,.16),rnd(.22,.5),rnd(.2,.4),rnd()<.45?rnd(.45,.9):.12,{kn:0,gr:pick(rnd,['still','reach','scrape']),how:'dive'})
  else if(big)d=D(rnd(.05,.16),rnd(.18,.45),.1,rnd(.15,.8),{kn:0,gr:pick(rnd,['heave','still','scrape','still']),how:'blown'})
  else if(leg)d=D(rnd(.12,.35),rnd(.5,1),rnd(.5,.9),rnd(.9,1.9),{kn:rnd(.15,.5),gr:pick(rnd,['reach','curl','push']),how:'leg'})
  else if(seg===ABD||seg===PEL)d=u<.7?D(rnd(.2,.6),rnd(.8,1.4),rnd(.35,.6),rnd(1.5,2.8),{kn:rnd(.35,.95),dip:rnd(.3,.6),clutch:1,fold:1,gr:'curl',how:'gut'}):D(rnd(.1,.3),rnd(.3,.6),.25,.3,{kn:0,fold:.6,gr:pick(rnd,['curl','still']),how:'fold'})
  else if(arm)d=D(rnd(.22,.6),rnd(.45,1),.4,rnd(.5,1.3),{kn:rnd(0,.5),dip:.5,spin:1.6,gr:pick(rnd,['still','reach','curl']),how:'spin'})
  else d=u<.36?D(rnd(.08,.24),rnd(.2,.42),.16,.2,{kn:0,gr:pick(rnd,['still','still','heave']),how:'drop'}):u<.66?D(rnd(.14,.38),rnd(.65,1.25),rnd(.25,.45),.3,{kn:rnd(.3,.8),gr:pick(rnd,['still','reach','scrape']),how:'knees'}):u<.9?D(rnd(.38,.75),rnd(.7,1.15),.5,rnd(1,1.9),{kn:rnd(.1,.5),dip:rnd(.35,.6),reel:1,clutch:1,gr:pick(rnd,['heave','curl','push']),how:'reel'}):D(rnd(.2,.45),rnd(.5,.8),.3,rnd(.8,1.6),{kn:.2,spin:1.3,gr:pick(rnd,['reach','scrape']),how:'spin'})
  if(r.t>.4&&n.t>.4){d.legs*=.5;d.trunk=Math.max(d.trunk*.7,d.legs+.1)}
  // the knees go forward nearly always; now and then the weight is already behind them and it sits down
  // which way the weight goes once they do: mostly on over the toes, often off to a side, sometimes back onto the seat
  const fx=Math.sin(n.yaw),fz=Math.cos(n.yaw),into=-(dx*fx+dz*fz)*Math.min(1,J/60)-(r.V[0]*fx+r.V[2]*fz-.6)*.45,pb=d.how==='blown'?1:d.how==='gut'||d.how==='fold'?.10+.10*into:.16+.24*into,w=rnd(),sg=rnd()<.5?-1:1
  if(w<pb){d.wk=-1;d.ang=Math.PI+rnd(-.6,.6)}else{d.wk=1;d.ang=rnd()<(sp>2?.2:.5)?sg*rnd(.8,1.7):rnd(-.45,.45)}
  d.side=-Math.sin(d.ang)*1.5+rnd(-.35,.35);if(quiet&&!fire)d.gr='still'
  n.dying(d);if(fire)n.fear=.9
  if(!h.blast){const k=heavy?.6:1;n.shot(seg,h.x,h.y,h.z,dx,dz,J*k);n.spin*=d.spin||1;if(d.fold)n.fold=Math.max(n.fold,d.fold);if(!d.clutch&&rnd()>hands*.4)n.clutch=null;if(n.clutch&&d.clutch)n.clutch.t=d.arms+1;if(d.clutch&&!n.clutch&&rnd()<hands+.2)n.grab(seg,h.x,h.y,h.z,d.fold?.7:.25,d.arms+1)
    kick(r,h,J,dx,dz,n)}else if(rnd()<.5)n.fear=.6
  if(!quiet&&rnd()<.22)r.twitch(1+rnd(2)|0,rnd(1.2,2.4),rnd(.25,.5));return n}
const pick=(rnd,a)=>a[rnd(a.length)|0]
// what the bullet itself does: a sharp local jolt, not a shove. The part that was struck snaps away, the mass behind it hardly moves
function kick(r,h,J,dx,dz,n){const seg=SEGOF[h.bone]??2,big=J>125,k=big?.82:seg===HEA?.42:seg<3?.8:.7;r.blow(h.bone,h.dx,(h.dy||0)*.5+(big?.05:-.02),h.dz,J*k,h.x,h.y,h.z)}
// no mind left: the strings are cut
function limp(e,h,o,J,dx,dz,head){const{rnd}=o,r=e.rag,quiet=h.kind==='fire'||h.kind==='silent';if(h.blast)return r.tone(.06,.15);const u=rnd();
  // most fold up where they stand. Some lock solid for a moment and go over in one piece, arms drawn up, and slacken on the ground
  if(head&&u>.80&&J<150){r.tone(rnd(.45,.75),rnd(.25,.45),rnd(.10,.28));r.push(dx*rnd(.35,.7),0,dz*rnd(.35,.7));if(rnd()<.7)r.fence(rnd(.9,2.2))}
  else{r.tone(rnd(.05,.12),rnd(.1,.2));if(J<150)r.buckle(head?rnd(.7,1.2):.5);if(head&&rnd()<.3)r.twitch(2+rnd(3)|0,rnd(1,1.8),rnd(.35,.6))}
  kick(r,h,J,dx,dz)}
