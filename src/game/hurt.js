// What being hurt does to a living body: wounds that soak into the clothes, a leg that will not take weight, a hand pressed to
// the ribs, being thrown off the feet and getting up again, and stopping somewhere safe to wrap a bandage. Shared by the player
// and by everybody else who still has a pulse
import * as THREE from 'three'
import {Pose,B,sample,blend,rotL,qrot,mat2q,angd} from '../engine/anim.js'
import {Ragdoll} from './ragdoll.js'
import {Nerves} from './nerves.js'
import {U} from '../engine/shared.js'
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),cl=(x,a,b)=>x<a?a:x>b?b:x,TAU=6.2831853
const ss=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)}
const norm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
export const isLeg=b=>b>=14,isArm=b=>b>=7&&b<=9||b>=11&&b<=13
export const PERSON={human:true,cash:0,xp:0,r:.27,speed:[1,1]}
const MAXB=6,KEEP={1:3,2:3,3:2},WRAP=3.6
let GAUZE=null
export const Hurt={
  // everything back to unhurt
  mend(){this.unroll();Object.assign(this,{T:this.T||PERSON,gone:0,legs:0,limb:{},hit:[0,0,0],hv:[0,0,0],hl:[null,null],state:'',visible:true,stag:0,down:0,wn:0,burn:0,ws:[],lim:0,limS:1,hsd:0,hsS:1,med:null,band:2,drip:0,wmT:0,grT:0,raise:0,fromRag:null,rag:null});const C=this.G.crowd;for(let i=0;i<8;i++)C.data.fill(0,(this.row*72+60+i)*4,(this.row*72+61+i)*4);C.dirty.add(this.row)},
  get bleeding(){let n=0;for(const w of this.ws)if(w.open>0)n++;return n},
  // a hole in the clothes, and the stain that will spread from it for as long as it stays open
  cut(b,x,y,z,deep=1,open=true){const v=this.G.zombies.toBind(this,b,x,y,z),L=this.ws;L.push({k:1,b,v,r:rnd(.020,.032)*(.8+.3*deep)});if(open)L.push({k:2,b,v,r:.045,max:rnd(.13,.18)*(.7+.45*deep),open:rnd(18,28)*deep});for(const k of[1,2])while(L.filter(w=>w.k===k).length>KEEP[k])L.splice(L.findIndex(w=>w.k===k),1);if(isLeg(b)&&open){this.lim=Math.min(1,this.lim+.4*deep);this.limS=b<17?1:-1}if(open)this.hsS=isArm(b)||isLeg(b)?this.hsS:v[0]>=0?1:-1;this.mark()},
  mark(){const C=this.G.crowd;for(let i=0;i<8;i++){const w=this.ws[i];if(w)C.wound(this.row,i,w.v[0],w.v[1],w.v[2],w.k,w.r);else C.data.fill(0,(this.row*72+60+i)*4,(this.row*72+61+i)*4)}},
  // open wounds: they spread, they drip, they cost something, and in the end they close by themselves
  bleed(dt){let n=0,gr=false;for(const w of this.ws){if(w.k!==2)continue;if(w.open>0){w.open-=dt;n++;w.r+=(w.max-w.r)*(1-Math.exp(-dt*.12));gr=true}}
    if(gr&&(this.wmT-=dt)<0){this.wmT=.3;this.mark()}if(n){const G=this.G;if(!G.god&&this.hp>12)this.hp=Math.max(12,this.hp-dt*.42*n);const v=Math.hypot(this.vx,this.vz);this.drip-=dt*(.5+v*.6)*n;if(this.drip<0){this.drip=rnd(.7,1.5);G.fx.splat(this.x+rnd(-.14,.14),this.z+rnd(-.14,.14),rnd(.035,.085),8,undefined,.85)}}
    this.lim=Math.max(0,this.lim-dt*.004)
    if(!this.npc&&this.hp<this.maxhp*.36&&!this.med&&(this.grT-=dt)<0){this.grT=rnd(5,10);this.G.audio?.play('p_groan',this.x,1.4,this.z,{vol:.42,rate:this.name==='player_f'?1.42:1})}},
  // ---------------------------------------------------------- how it shows
  // a bad leg is put down for as short a time as possible: the step hurries past it
  skew(){return this.limS*Math.sin(TAU*this.gp)*.44*this.lim/TAU},
  ail(P,dt,v){const L=this.lim,low=1-cl(this.hp/(this.maxhp*.45),0,1);
    if(L>.02){const s=this.limS,c=Math.cos(TAU*(this.gp+this.skew()))*s,m=ss(.12,.9,v)*L,bad=Math.max(0,c),good=Math.max(0,-c),t=s>0?14:17;P.r[1]-=.050*m*bad*bad+.012*L;rotL(P,0,0,0,1,s*.055*m*good);rotL(P,1,0,0,1,-s*.13*m*bad);rotL(P,2,0,0,1,-s*.06*m*bad);rotL(P,5,0,0,1,s*.10*m*bad);rotL(P,1,1,0,0,.10*m*bad+.05*m);
      // the knee stays stiff, the foot barely clears the ground
      const o=(t+1)*4,q=P.q,k=1-.52*m;q[o]*=k;q[o+1]*=k;q[o+2]*=k;q[o+3]=Math.sign(q[o+3]||1)*Math.sqrt(Math.max(0,1-q[o]*q[o]-q[o+1]*q[o+1]-q[o+2]*q[o+2]));rotL(P,t,0,0,1,s*.05*m*good);
      // standing still, the weight is on the other one
      const st=L*(1-ss(.1,.6,v));if(st>0){P.r[0]-=s*.045*st;rotL(P,0,0,0,1,-s*.045*st);rotL(P,1,0,0,1,s*.05*st)}}
    const H=this.hsd;if(H>.01||low>0){const q=Math.max(H*.8,low*.55),s=this.hsS;rotL(P,1,1,0,0,.13*q);rotL(P,2,1,0,0,.09*q);rotL(P,5,1,0,0,-.10*q);rotL(P,1,0,0,1,-s*.09*q);P.r[1]-=.018*q;const br=Math.sin(this.G.time*(3.1+1.6*low));rotL(P,3,1,0,0,.022*low*br);rotL(P,2,1,0,0,.012*low*br)}
    if(this.med){const g=this.med.b;rotL(P,1,1,0,0,.12*g);rotL(P,4,1,0,0,.22*g);rotL(P,5,1,0,0,.24*g);if(this.med.site==='leg'){rotL(P,1,1,0,0,.26*g);rotL(P,2,1,0,0,.24*g);rotL(P,0,1,0,0,.10*g)}}},
  // where the hands are when they are not on the gun: {R,L}{p centre of the palm, F fingers, C palm, e elbow} and how much of each
  hands(J,fx,fz,lx,lz,cx,cy,cz){const D=(a,u,b)=>[lx*a+fx*b,u,lz*a+fz*b],At=(o,a,u,b)=>[o[0]+lx*a+fx*b,o[1]+u,o[2]+lz*a+fz*b],hip=[J[0],J[1],J[2]],bel=[(J[0]+J[3]*2)/3,(J[1]+J[4]*2)/3+.02,(J[2]+J[5]*2)/3],M=this.med
    if(!M){const s=this.hsS,p=s>0?At(bel,.125,.0,.105):At(bel,-.075,.0,.155);return{ml:this.hsd,mr:0,L:{p,F:s>0?D(-.62,-.22,.55):D(-.97,-.12,.18),C:s>0?D(-.72,0,-.55):D(-.15,0,-1),e:D(.95,-.35,-.35)}}}
    const k=M.k,s=M.s,ch=[cx+fx*.27,cy-.17,cz+fz*.27];let L,R,sp=null
    // fetch it, tear it open, wind it round, pull it tight
    const pouch={p:At(hip,.215,.03,.06),F:D(-.1,-.93,.25),C:D(-1,-.1,-.1),e:D(.8,-.3,-.6)},tear=ss(.255,.285,k),Rt={p:At(ch,-.035-.13*tear,.02*tear,0),F:D(.45,.45,.75),C:D(.9,-.1,-.35),e:D(-.8,-.6,0)},Lt={p:At(ch,.035+.13*tear,.02*tear,0),F:D(-.45,.45,.75),C:D(-.9,-.1,-.35),e:D(.8,-.6,0)}
    const w=ss(.30,.37,k)*(1-ss(.93,1,k)),th=(k-.36)/.42*TAU*3,pull=ss(.82,.865,k)*(1-ss(.90,.96,k)),tie=ss(.78,.82,k);let W,H
    if(M.site==='arm'){ // the hurt arm is held across the chest and the other hand goes round it
      const F=D(-.80*s,.18,.40),pp=At([cx,cy,cz],s*-.045,-.255,.335),f=norm(F),mid=pp.map((x,i)=>x-f[i]*.20),u=norm(cross(f,[0,1,0])),v=cross(u,f),a=th*s,ra=.085,o=[0,1,2].map(i=>u[i]*Math.cos(a)+v[i]*Math.sin(a));H={p:pp,F,C:D(-.2*s,-.5,-.8),e:D(.7*s,-.75,-.1)};W={p:mid.map((x,i)=>x+o[i]*ra),F:[0,1,2].map(i=>-u[i]*Math.sin(a)+v[i]*Math.cos(a)),C:o.map(x=>-x),e:D(-.8*s,-.6,0)};if(tie>0){const g=s*(.09+.10*pull);W.p=mix(W.p,[mid[0]-lx*g+fx*.05,mid[1]+.06,mid[2]-lz*g+fz*.05],tie);W.F=mix(W.F,D(.7*s,.2,.5),tie);W.C=mix(W.C,D(.3*s,-.8,-.4),tie)}sp=mid}
    else if(M.site==='leg'){const T=s>0?14:17,a0=T*3,b0=a0+3,mid=[0,1,2].map(i=>J[a0+i]*.42+J[b0+i]*.58),f=norm([J[b0]-J[a0],J[b0+1]-J[a0+1],J[b0+2]-J[a0+2]]),u=norm(cross(f,[lx,0,lz])),v=cross(f,u),a=th,ra=.125,o=[0,1,2].map(i=>u[i]*Math.cos(a)+v[i]*Math.sin(a)*.9),fr=u[0]*fx+u[2]*fz>0?1:-1;W={p:mid.map((x,i)=>x+o[i]*ra),F:[0,1,2].map(i=>-u[i]*Math.sin(a)+v[i]*Math.cos(a)-f[i]*-.2),C:o.map(x=>-x),e:D(-s*.9,-.1,-.4)};H={p:mid.map((x,i)=>x+[lx*s*.10+fx*.06,.05,lz*s*.10+fz*.06][i]),F:D(-.2*s,-.8,.4),C:D(-.9*s,-.1,-.3),e:D(s*.9,.1,-.5)};if(tie>0){const c=mid.map((x,i)=>x+u[i]*fr*.12);W.p=mix(W.p,c.map((x,i)=>x+[lx*-s*(.05+.12*pull),.03,lz*-s*(.05+.12*pull)][i]),tie);H.p=mix(H.p,c.map((x,i)=>x+[lx*s*(.05+.12*pull),.03,lz*s*(.05+.12*pull)][i]),tie)}sp=mid}
    else{ // round the middle: the roll goes from hand to hand behind the back
      const a=th*.5,E=q=>At(bel,Math.sin(q)*.225,.0,Math.cos(q)*.17),ph=((a/TAU)%1)*TAU,go=q=>{const t=((q%TAU)+TAU)%TAU;return t<Math.PI?-1.95+3.0*(.5-.5*Math.cos(t)):1.05-3.0*(.5-.5*Math.cos(t-Math.PI))},qr=go(ph)-.35,ql=-go(ph+Math.PI*.9)+.35;const mk=(q,sd)=>({p:E(q),F:D(Math.cos(q)*-sd,-.05,-Math.sin(q)*-sd),C:D(-Math.sin(q),0,-Math.cos(q)),e:D(sd*.9,-.35,-.6)});R=mk(qr,-1);L=mk(ql,1);if(tie>0){R.p=mix(R.p,At(bel,.02-.07-.12*pull,.02,.175),tie);L.p=mix(L.p,At(bel,.02+.07+.12*pull,.02,.175),tie)}W=R;H=L;sp=bel}
    if(M.site!=='side'){if(s>0){L=H;R=W}else{L=W;R=H}}
    const jn=(a,b,t)=>({p:mix(a.p,b.p,t),F:mix(a.F,b.F,t),C:mix(a.C,b.C,t),e:mix(a.e,b.e,t)}),up=ss(.165,.245,k),L0=jn(pouch,Lt,up);const Lf=jn(L0,L,w),Rf=jn(Rt,R,w);M.roll=k>.27&&k<.86?(s>0||M.site==='side'?Rf:Lf).p:null;M.spot=sp;
    return{L:Lf,R:Rf,ml:ss(.02,.12,k)*(1-ss(.93,1,k)),mr:ss(.12,.22,k)*(1-ss(.88,.95,k)),mh:ss(0,.12,k)*(1-ss(.93,1,k))}},
  // the roll of gauze and the length of it between hand and wound
  gauze(on){const M=this.med;if(!on||!M?.roll){if(this.gzR)this.gzR.visible=false;return}if(!this.gzR){GAUZE=GAUZE||{m:new THREE.MeshStandardMaterial({color:0xb9b2a2,roughness:.95}),r:new THREE.CylinderGeometry(.026,.026,.055,12),s:new THREE.BoxGeometry(.05,.0025,1)};const g=this.gzR=new THREE.Group();g.add(new THREE.Mesh(GAUZE.r,GAUZE.m),new THREE.Mesh(GAUZE.s,GAUZE.m));for(const c of g.children){c.castShadow=true;c.frustumCulled=false}this.G.scene.add(g)}
    const g=this.gzR,[a,b]=g.children,p=M.roll,q=M.spot;g.visible=true;a.position.set(...p);a.rotation.set(0,this.yaw,Math.PI/2);const d=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]),n=Math.max(.01,d-.05),u=[(q[0]-p[0])/d,(q[1]-p[1])/d,(q[2]-p[2])/d];b.visible=M.k>.34;b.scale.set(1,1,n);b.position.set(p[0]+u[0]*n/2,p[1]+u[1]*n/2,p[2]+u[2]*n/2);b.lookAt(q[0],q[1],q[2])},
  unroll(){if(this.gzR){this.G.scene.remove(this.gzR);this.gzR=null}},
  // ---------------------------------------------------------- the bandage
  dress(){const G=this.G;if(this.med||this.rag||this.roll>0||this.vault||this.car||this.dead||this.state==='getup')return false;if(!(this.band>0)){if(!this.npc){G.hud?.toast('','No bandages left',1);G.audio?.ui('ui_deny',{vol:.6})}return false}if(this.hp>=this.maxhp-.5&&!this.bleeding&&this.lim<.15){if(!this.npc)G.hud?.toast('','Nothing to bandage',1);return false}
    const o=[...this.ws].reverse().filter(w=>w.k===2),w=o.find(w=>w.open>0)||(this.lim>.3?{b:this.limS>0?14:17}:null)||o.find(w=>!w.done)||{b:2},b=w.b,site=isArm(b)?'arm':isLeg(b)?'leg':'side';this.cancelReload();this.swing=0;this.quick=0;this.toss=0;this.med={k:0,T:WRAP/this.perk('patch',1),site,s:isArm(b)?(b<10?1:-1):isLeg(b)?(b<17?1:-1):1,b_:b,w,g:0,b:0,got:0,ev:0,cr:this.crouch};if(site==='leg')this.crouch=true;this.ease(.18);G.audio?.stopLoop?.('gun');return true},
  undress(){const M=this.med;if(!M)return;this.med=null;this.crouch=M.cr;this.ease(.22);this.hold(.2);this.gauze(false)},
  dressing(dt,I){const M=this.med,G=this.G;if(I&&(I.firePressed||I.melee||I.dodge||I.reload||I.nade||I.nextW||I.slot!=null||I.crouchHit)){this.undress();return}const was=M.k;M.k+=dt/M.T;const k=M.k,A=G.audio;M.b=ss(0,.14,k)*(1-ss(.9,1,k));M.g=ss(0,.12,k)*(1-ss(.93,1,k))
    const EV=[[.03,'kit',.45],[.12,'med_pouch',.8],[.262,'med_rip',.9],[.37,'med_wrap',.8],[.505,'med_wrap',.75],[.64,'med_wrap',.8],[.815,'med_tie',.95],[.93,'kit',.4]];for(const[t,s,v]of EV)if(was<t&&k>=t)A?.play(s,this.x,1.2,this.z,{vol:v});if(was<.38&&k>=.38&&!this.npc)A?.play('p_groan',this.x,1.4,this.z,{vol:.55,rate:this.name==='player_f'?1.42:1});if(was<.84&&k>=.84){this.S.torso.v+=1.2;if(!this.npc)A?.play('p_groan',this.x,1.4,this.z,{vol:.35,rate:this.name==='player_f'?1.5:1.08})}
    if(was<.40&&k>=.40){this.band--;G.hud?.weapon?.()}if(k>.40&&k<.84){const h=45*this.perk('heal',1)*(this.npc?.8:1)*Math.min(dt/M.T,k-.40)/.44;this.hp=Math.min(this.maxhp,this.hp+h)}
    if(was<.80&&k>=.80)this.wrap(M);if(k>=1){this.undress()}},
  // it stays on: the wound is closed, and there is something white round it for the rest of the night
  wrap(M){const ch=this.ch,j=ch.joints,b=M.b_,h=ch.height/1.75;let v,r;if(isArm(b)){const a=b===7||b===11?b:b<10?8:12;v=mix(j[a],j[a+1],.5);r=.078*h}else if(isLeg(b)){const a=b===14||b===17?b:b<17?15:18;v=mix(j[a],j[a+1],.55);r=(a===14||a===17?.128:.098)*h}else{const w=M.w.v||[0,j[1][1]+.05,0];v=[j[1][0],cl(w[1],j[1][1]-.06,j[3][1]),j[1][2]];r=.20*h}
    for(const w of this.ws)if(w.k===2){if(w===M.w||w.b===b){w.open=0;w.done=true}else w.open*=.35}this.ws=this.ws.filter(w=>w.k!==3||Math.hypot(w.v[0]-v[0],w.v[1]-v[1],w.v[2]-v[2])>.12);while(this.ws.filter(w=>w.k===3).length>=KEEP[3])this.ws.splice(this.ws.findIndex(w=>w.k===3),1);this.ws.unshift({k:3,b,v,r});if(isLeg(b)||this.lim<.5)this.lim*=.22;else this.lim*=.55;this.mark()},
  // ---------------------------------------------------------- off the feet
  // the gun stays in the hand, whatever the hand is doing
  carry(){const R=this.sk.R,J=this.sk.J,q=[R[52],R[53],R[54],R[55]],x=qrot(q,1,0,0),y=qrot(q,0,1,0),z=qrot(q,0,0,1),X=[-y[0],-y[1],-y[2]],Z=[-x[0],-x[1],-x[2]],m=this.gun.root,o=i=>J[39+i]+X[i]*.012+z[i]*.02+Z[i]*.075;m.visible=true;m.matrix.set(X[0],z[0],Z[0],o(0),X[1],z[1],Z[1],o(1),X[2],z[2],Z[2],o(2),0,0,0,1);m.matrixWorldNeedsUpdate=true;return Z},
  // hand the body to physics: it staggers, catches itself if it can, and goes down if it cannot
  floor(dx,dz,J,o={}){const Z=this.G.zombies;if(this.rag||this.car||this.dead||this.state==='getup')return false;this.cancelReload();this.undress();if(!this.npc)this.G.audio?.stopLoop('gun');Object.assign(this,{roll:0,vault:null,swing:0,quick:0,toss:0,visible:true,wantFire:false,buf:0});Z.stumble(this);const r=this.rag,n=r.nv;this.down=o.down??rnd(.1,.3);if(o.up)r.push(dx*o.up*.5,o.up,dz*o.up*.5);r.blow(o.bone??3,dx,o.lift??.06,dz,J,this.x-dx*.1,this.y+1.2,this.z-dz*.1);n?.shot(-1,0,0,0,dx,dz,J*.7);return true},
  // back on its own feet from exactly the pose physics left it in
  onFeet(){const f=this.fromRag;if(f){this.snap.q.set(f.q);this.snap.r.set(f.r)}this.fromRag=null;this.state='';this.ys.x=this.yaw;this.ys.v=0;this.cs.x=this.aimYaw;this.cs.v=0;this.avx=this.avz=0;this.ovx=this.vx;this.ovz=this.vz;this.feet.release();this.eG.has=this.eQ.has=this.eL.has=false;this.hold(.45);this.back_?.()},
  lies(dt){const G=this.G,r=this.rag;if(!r.done)r.step(Math.min(dt,.033));const M=r.pose(),m=r.main()*3;this.x=r.P[m];this.z=r.P[m+2];this.vx=r.V[m]*.5;this.vz=r.V[m+2]*.5;this.y=G.groundAt(this.x,this.z);{const b=G.map.bounds;this.x=cl(this.x,b[0],b[2]);this.z=cl(this.z,b[1],b[3])}G.crowd.setRow(this.row,M);G.crowd.draw(this.name,this.row,0);const Z=this.carry();if(this.backI&&this.back.key)this.back.root.visible=false;this.torch(Z);G.zombies.alive_(this,dt);U.uPlayer.value.set(this.x,this.y,this.z)},
  rises(dt,rate=1.55){const G=this.G,P=this.P,c=G.clips[this.gclip];this.t+=dt*rate;this.vx=this.vz=0;sample(c,this.t*1.35,false,P);if(this.fromRag){this.fr-=dt*2.6;if(this.fr>0)blend(P,this.fromRag,ss(0,1,this.fr));else this.fromRag=null}const sk=this.sk;sk.keep(dt);sk.fk(P,this.x,this.y,this.z,this.yaw);G.crowd.setRow(this.row,sk.skin(this.gone));if(this.visible!==false)G.crowd.draw(this.name,this.row,0);const Z=this.carry();if(!this.npc)this.torch(Z);if(this.t>this.gdur*(this.npc?.98:.9)){this.fromRag=new Pose();this.fromRag.q.set(P.q);this.fromRag.r.set(P.r);this.onFeet()}if(!this.npc)U.uPlayer.value.set(this.x,this.y,this.z)},
  // the lamp points wherever the gun does while nobody is holding it up
  torch(Z){if(this.npc)return;const L=this.G.gfx.flash,J=this.sk.J;L.position.set(J[39]+Z[0]*.3,Math.max(.2,J[40]+.1),J[41]+Z[2]*.3);L.target.position.set(J[39]+Z[0]*5,Math.max(.05,J[40]+Z[1]*5),J[41]+Z[2]*5);L.intensity=this.light?this.G.flashPower*.8:0}
}
export const mixin=C=>{for(const k of Object.getOwnPropertyNames(Hurt))Object.defineProperty(C.prototype,k,Object.getOwnPropertyDescriptor(Hurt,k))}
export {MAXB}
