import * as THREE from 'three'
import {GUNS} from '../game/weapons.js'
const $=i=>document.getElementById(i),cl=(x,a,b)=>x<a?a:x>b?b:x,_v=new THREE.Vector3()
const BN={rage:'Sugar rush',rapid:'Itchy finger',infinite:'Full bucket',cash:'Double cash',speed:'Quick feet'}
// what H switches to: frags, charges, molotovs, skipping what has run out
export const nextNade=p=>{const L=['frag','c4','molotov'],i=L.indexOf(p.nade);return[1,2,3].map(k=>L[(i+k)%3]).find(k=>p.nades[k]>0)||L[(i+1)%3]}
export class Hud{
  constructor(G){this.G=G;this.pops=[];this.arr=[];this.dirs=[];const m=$('marks');for(let i=0;i<14;i++){const d=document.createElement('div');d.className='pop';d.hidden=true;m.append(d);this.pops.push({d,t:0})}for(let i=0;i<8;i++){const d=document.createElement('div');d.className='arr';d.hidden=true;m.append(d);this.arr.push(d)}for(let i=0;i<4;i++){const d=document.createElement('div');d.className='dir';d.hidden=true;m.append(d);this.dirs.push({d,t:0})}this.c={};this.cr=[...$('cross').querySelectorAll('i')];this.hm=$('cross').querySelector('s');this.hmT=0}
  show(v){$('hud').hidden=!v}
  set(id,v){if(this.c[id]!==v){this.c[id]=v;$(id).textContent=v}}
  bar(id,v){v=Math.round(cl(v,0,1)*200)/200;if(this.c[id]!==v){this.c[id]=v;$(id).style.transform=`scaleX(${v})`}}
  weapon(){const p=this.G.player,g=p?.cur,w=p?.w;if(!g||!w)return;this.set('gname',GUNS[g.id].name+(g.tune?' +'+g.tune:''))
    this.set('am',w.melee?'':String(g.ammo));this.set('ar',w.melee?'':g.reserve===Infinity?'∞':String(g.reserve));$('am').className=!w.melee&&g.ammo<=w.mag*.25?'low':'';const k=[];{const N={frag:'Frag',molotov:'Molotov',c4:'Charge'},o=nextNade(p);if(p.nades[o]>0&&o!==p.nade)k.push(`<span class="nx"><kbd>H</kbd>${N[o]} ${p.nades[o]}</span>`);k.push(`<span><kbd>G</kbd>${N[p.nade]} ${p.nades[p.nade]}</span>`)}{const n=this.G.destroy.charges.length;if(n)k.push(`<span><kbd>F</kbd>Detonate ${n}</span>`)}if(p.sentries)k.push(`<span><kbd>X</kbd>Sentry ${p.sentries}</span>`);if(p.lures)k.push(`<span><kbd>Z</kbd>Boombox ${p.lures}</span>`);const h=k.join('');if(this.c.kit!==h){this.c.kit=h;$('kit').innerHTML=h}}
  cash(){this.cashT=this.G.player.cash}
  hurt(a){const d=this.dirs.reduce((x,y)=>x.t<y.t?x:y);if(a===null)return;d.t=1.1;d.d.hidden=false;d.d.style.transform=`rotate(${Math.PI-a}rad)`}
  toast(t,s,small){const b=$('toasts'),d=document.createElement('div');if(t){const x=document.createElement('b');x.textContent=t;d.append(x)}if(s){const x=document.createElement('span');x.textContent=s;d.append(x)}b.append(d);while(b.children.length>3)b.firstChild.remove();setTimeout(()=>d.classList.add('out'),t?3000:1300);setTimeout(()=>d.remove(),t?3500:1700)}
  marker(k){this.hmT=k===2?.3:.13;this.hm.className=k===2?'kill':'';this.hm.style.opacity=1}
  combo(n,t){this.cn=n;if(n>1){$('combo').style.transform='scale(1.25)';requestAnimationFrame(()=>$('combo').style.transform='')}this.set('combo',n>2?`${n} kill streak`:'')}
  kill(e,c,head){const p=this.pops.reduce((a,b)=>a.t<b.t?a:b);p.t=.95;p.x=e.x;p.y=1.9;p.z=e.z;p.d.textContent='+$'+c;p.d.className='pop'+(head?' h':'');p.d.hidden=false}
  center(t,s,d=3.4){$('ct').textContent=t;$('cs').textContent=s;$('center').classList.add('on');clearTimeout(this.ctm);this.ctm=setTimeout(()=>$('center').classList.remove('on'),d*1000)}
  wave(t,s,n){this.set('wn',String(n));this.center(t,s);this.rs=null}
  rest(t,next,first){const s=Math.max(0,Math.ceil(t));if(s!==this.rs){this.rs=s;this.set('wl',first?'They are coming':'Next wave in '+s);this.set('wr',first?`First wave in ${s} s`:'Enter to start now, B for the workbench')}}
  cleared(n,b){this.center('Wave '+n+' cleared','+$'+b+' bonus',2.6)}
  radio(t){const r=$('radio');r.textContent=t;r.classList.add('on');setTimeout(()=>r.classList.remove('on'),6500)}
  prompt(b,h){const e=$('prompt');if(!b){if(!e.hidden)e.hidden=true;return}e.hidden=false;this.set('pt',b.s);this.set('pk',this.G.inputPad?'A':'E');this.bar('pb',h);}
  dead(){}
  proj(x,y,z){_v.set(x,y,z).project(this.G.gfx.camera);return[(_v.x*.5+.5)*innerWidth,(.5-_v.y*.5)*innerHeight]}
  update(dt,I){const G=this.G,p=G.player,W=innerWidth,H=innerHeight;this.cs=(this.cs??p.cash)+(p.cash-(this.cs??p.cash))*Math.min(1,dt*9);if(Math.abs(this.cs-p.cash)<1)this.cs=p.cash;this.set('cv','$'+Math.round(this.cs).toLocaleString('en-US'));this.set('hpn',String(Math.max(0,Math.ceil(p.hp))));this.bar('hpb',p.hp/p.maxhp);this.bar('arb',p.armor/p.maxArmor);this.bar('stb',p.stam/100);this.weapon()
    if(p.reloadT>0&&!p.w.melee)this.set('am',p.w.rtype==='shell'?String(p.cur.ammo):'··');const bf=Object.keys(p.buffs).map(k=>`${BN[k]} ${Math.ceil(p.buffs[k])}`).join('   ');this.set('buffs',bf)
    if(G.waves.fighting){this.set('wl',G.waves.left+(G.waves.left===1?' left':' left'));this.set('wr',G.blackout?'Power is out':'')}
    // crosshair: gap shows real spread at the aim distance
    const c=$('cross');c.hidden=I.pad&&false;let x=this.G.mx,y=this.G.my;if(I.pad){[x,y]=this.proj(p.aim.x,p.aim.y,p.aim.z)}c.style.transform=`translate(${x}px,${y}px)`;const w=p.w,mel=w.melee;let g=9;if(!mel){const sp=(w.spread*(p.aiming>.5?w.aim*.42:(w.hip||1))+p.bloom*2.4)*(p.crouch?.72:1)*(p.sprint?1.6:1);const d=Math.max(3,Math.hypot(p.aim.x-p.x,p.aim.z-p.z));g=5+Math.tan(sp*Math.PI/180)*d*H/(2*Math.tan(G.gfx.camera.fov*Math.PI/360)*25*G.cam.zoom)}this.g=(this.g||g)+(g-(this.g||g))*Math.min(1,dt*20);g=Math.min(90,this.g);const R=[[0,-g,0],[0,g,0],[-g,0,1.5708],[g,0,1.5708]];this.cr.forEach((e,i)=>e.style.transform=`translate(${R[i][0]}px,${R[i][1]}px) rotate(${R[i][2]}rad)`);c.className=G.hover?'hot':'';if(this.hmT>0){this.hmT-=dt;if(this.hmT<=0)this.hm.style.opacity=0}
    for(const q of this.pops)if(q.t>0){q.t-=dt;if(q.t<=0){q.d.hidden=true;continue}const[X,Y]=this.proj(q.x,q.y+(1-q.t)*.9,q.z);q.d.style.transform=`translate(${X}px,${Y}px)`;q.d.style.opacity=Math.min(1,q.t*2.4)}
    for(const d of this.dirs)if(d.t>0){d.t-=dt;d.d.style.opacity=cl(d.t,0,1);if(d.t<=0)d.d.hidden=true}
    // edge arrows: last few dead, supply drop, breaker, workbench between waves
    const T=[];if(G.waves.fighting&&!G.waves.queue.length&&G.waves.left<=6)for(const e of G.zombies.list)if(!e.dead)T.push([e.x,1,e.z,'#ff4b38']);if(G.waves.fighting)for(const e of G.zombies.list)if(!e.dead&&e.T.boss&&T.length<6)T.push([e.x,1.5,e.z,'#ff4b38']);if(G.crate)T.push([G.crate.x,.6,G.crate.z,'#f3f5ef']);if(G.blackout&&G.breakers)for(const b of G.breakers)T.push([b.x,1,b.z,'#f4b81a']);this.arr.forEach((d,i)=>{const t=T[i];if(!t){if(!d.hidden)d.hidden=true;return}let[X,Y]=this.proj(t[0],t[1],t[2]);const m=46,on=X>m&&X<W-m&&Y>m&&Y<H-m;if(on){d.hidden=t[3]==='#ff4b38';d.style.transform=`translate(${X}px,${Y-58}px) rotate(180deg)`}else{d.hidden=false;const a=Math.atan2(t[0]-G.cam.x,-(t[2]-G.cam.z));const dx=Math.sin(a),dy=-Math.cos(a),k=Math.min((W/2-m)/Math.abs(dx||1e-6),(H/2-m)/Math.abs(dy||1e-6));d.style.transform=`translate(${W/2+dx*k}px,${H/2+dy*k}px) rotate(${a}rad)`}d.style.setProperty('--c',t[3])})}
}
