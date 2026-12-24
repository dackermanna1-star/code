import * as THREE from 'three'
import {Gfx} from './engine/gfx.js'
import {U} from './engine/shared.js'
import * as A from './engine/assets.js'
import {Crowd} from './engine/crowd.js'
import {Town} from './world/town.js'
import {Game} from './game/game.js'
import {Player} from './game/player.js'
import {weaponMeta,GUNS} from './game/weapons.js'
import {offer} from './game/perks.js'
import {MAPS} from './world/maps.js'
import {setLayers} from './world/geo.js'
import {Gear} from './game/gear.js'
import {Input} from './ui/input.js'
import {Hud,nextNade} from './ui/hud.js'
import {Menus} from './ui/menus.js'
import {Audio3D} from './audio/audio.js'
const Q={low:{dpr:1,msaa:0,ao:false,ssr:false,shadow:1024,spot:512,fog:3,scale:.8,min:.5,rows:1200,maxZ:40},medium:{dpr:1.1,msaa:2,ao:true,ssr:false,shadow:1536,spot:768,fog:3,scale:.85,min:.55,rows:1500,maxZ:50},high:{dpr:1.4,msaa:4,ao:true,ssr:true,shadow:2048,spot:1024,fog:2,scale:.8,min:.55,rows:1800,maxZ:58},ultra:{dpr:2,msaa:4,ao:true,ssr:true,shadow:3072,spot:1536,fog:2,scale:.85,min:.6,rows:2048,maxZ:70}}
const store={get(k,d){try{return{...d,...JSON.parse(localStorage.getItem(k)||'{}')}}catch{return{...d}}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}}
const params=new URLSearchParams(location.search)
class App{
  constructor(){this.cfg=store.get('nooutlet.cfg',{q:'high',vol:.9,music:.6,bright:1,shake:1,flash:1,fps:false,map:'maple'});this.cfg.flash??=1;if(params.get('map'))this.cfg.map=params.get('map');if(!MAPS[this.cfg.map])this.cfg.map='maple';if(!Q[this.cfg.q])this.cfg.q='high';if(params.get('q'))this.cfg.q=params.get('q');this.save=store.get('nooutlet.save',{who:'player_m',merits:0,own:[],best:0,kills:0});this.state='load';this.ft=[];this.dyn=1}
  saveCfg(){store.set('nooutlet.cfg',this.cfg)}
  saveGame(){store.set('nooutlet.save',this.save)}
  // what is the same on every map: skies, animation, bodies, weapons
  async boot(){const q=Q[this.cfg.q],canvas=document.getElementById('view');this.gfx=new Gfx(canvas,{...q,still:!!params.get('still')});const g=this.gfx;A.noiseTexture();g.paint.m.uniforms.uAtlas.value=A.bloodAtlas();this.audio=new Audio3D(this.cfg);this.input=new Input(canvas);this.input.enabled=false;this.menus=new Menus(this);this.menus.a.gfx=g;this.bar()
    const names=['player_m','player_f','dad','mom','teen','grandpa','office','jogger','mechanic','nightgown','suit','bloater','brute','spitter','raider_a','raider_b','raider_c','raider_d'],tick=this.tick1;const lays=this.layers(MAPS[this.cfg.map])
    const[envs,clips,,,...chs]=await Promise.all([A.environments(g.r,['night','dusk','overcast']).then(e=>(tick(),e)),A.clips(),weaponMeta(),A.json('models/cars/cars.json').then(c=>this.carInfo=c).catch(()=>this.carInfo={}),...names.map(c=>A.character(c).then(x=>(tick(),x)))])
    this.envs=envs;this.clips=clips;this.chars=Object.fromEntries(chs.map(c=>[c.name,c]));await lays;const crowd=this.crowd=new Crowd(g.scene,q.rows);for(const c of chs)crowd.add(c,{max:c.name.startsWith('player')?4:c.name==='brute'?12:c.name.startsWith('raider')?26:220,eye:c.name.startsWith('player')||c.name.startsWith('raider')?0:c.name==='brute'?1.6:.9})
    this.base=new Set(g.scene.children);await this.world(MAPS[this.cfg.map])
    this.input.onkey=(c)=>this.key(c);this.input.onblur=()=>{if(this.state==='play'&&!params.get('auto'))this.pause()};document.addEventListener('visibilitychange',()=>{if(document.hidden&&this.state==='play')this.pause()});addEventListener('resize',()=>g.resize())
    this.setQuality(this.cfg.q);this.toTitle();A.prefetch('audio').catch(()=>{});A.prefetch('guns').catch(()=>{});if(params.get('auto'))await window.autoplay?.(this);this.last=performance.now();if(!params.get('manual'))requestAnimationFrame(t=>this.loop(t))}
  // loading screen and its bar
  bar(total=68){const map=MAPS[this.cfg.map],bar=document.getElementById('lb'),lt=this.lt=document.getElementById('lt');let n=0;lt.textContent=map.loading;this.tick1=()=>{n++;bar.style.transform=`scaleX(${Math.min(1,n/total)})`};this.full=()=>{n=total;this.tick1()};const mb=v=>(v/1048576).toFixed(0),need=A.need(map);A.progress.on=v=>{if(this.state==='load')lt.textContent=v<need?`${map.loading}, ${mb(v)} of ${mb(need)} MB`:map.loading}}
  // the surface textures a map is made of
  async layers(map){const key=map.id;if(this.layKey===key)return;const base=await A.json('tex/layers.json'),names=map.layers?map.layers(base):base,tick=this.tick1;const[alb,nrm]=await Promise.all([A.textureArray(names,'_a',1024,true,tick),A.textureArray(names,'_n',512,false,tick)]);this.alb?.dispose();this.nrm?.dispose();this.alb=alb;this.nrm=nrm;this.layKey=key}
  // build a map and put the game in it. What stood there before goes first
  async world(map){const g=this.gfx,lt=this.lt,crowd=this.crowd,q=Q[this.cfg.q],old=this.leave();this.map=map;await this.layers(map);setLayers(map.layerNames,map.tiles);U.uCutTop.value=map.top||9;lt.textContent=map.waking||'Turning on the lights';await frame();const town=this.town=new Town(g,map);await town.build(this.alb,this.nrm,this.tick1)
    lt.textContent='Parking the cars';await frame();this.cfg.maxZ=q.maxZ;const G=this.G=new Game({gfx:g,town,map,crowd,chars:this.chars,clips:this.clips,envs:this.envs,cfg:this.cfg});g.exposure=1.3;await G.cars(map.cars(town),this.carInfo);this.tick1();G.bench=town.bench;G.breakers=town.breakers;G.gear=new Gear(G);G.input=this.input;G.audio=this.audio;this.audio.occl=(x,z,d)=>!G.phys.clear(this.audio.x,1.2,this.audio.z,x,1.2,z);const SN=['grass','asphalt','asphalt','wood','grass','wood','leaves','water','wood'];this.audio.surf=(x,z)=>{if(G.bloodAt(x,z))return'blood';const s=town.surfAt(x,z);if(s===0&&town.maskAt(x,z)[0]>.35)return'leaves';return SN[s]};if(this.hud)this.hud.G=G;else this.hud=new Hud(G);G.hud=this.hud
    G.player=new Player(G,this.save.who);lt.textContent='Waking the neighbors';await frame();map.bodies(G);G.phys.buildNav();G.zombies.rehearse();for(let i=0;i<240;i++){G.zombies.env.tick++;for(let k=G.zombies.list.length-1;k>=0;k--){const e=G.zombies.list[k];G.view.x=e.x;G.view.z=e.z;G.zombies.ragdoll(e,1/50);if(e.gonebye)G.zombies.list.splice(k,1)}G.fx.deb.step(1/50);if(i%60===0)await frame()}
    G.openShop=()=>this.shop();G.onCleared=()=>this.perks();G.onWin=()=>this.win();const od=G.onDeath.bind(G);G.onDeath=()=>{od();setTimeout(()=>{if(this.G===G)this.died()},3300)};this.started=false
    // draw everything once so no shader has to compile mid-fight
    lt.textContent='Warming up';this.warm();await frame();for(let i=0;i<3;i++){G.attract(.016);g.render(.016);await frame()}this.sweep(old);this.full()}
  // take the old map out of the scene. Its materials stay until the new ones have compiled, so their shaders are shared
  leave(){const G=this.G,g=this.gfx;if(!G)return null;this.audio.pause(true);G.resetWorld();const out=[];for(const c of[...g.scene.children])if(!this.base.has(c)){out.push(c);g.scene.remove(c)}g.lf.lights.length=0;g.lf.temp.length=0;g.lf.occ.fill(0);g.lf.occDirty=g.lf.dirty=true;g.paint.cleared=false;g.paint.n=0;g.paint.wq.length=0;g.heats.length=0;this.crowd.clear();const types=G.town.props.types;this.G=this.town=null;return{out,types}}
  sweep(old){if(!old)return;const now=this.town.props.types,tex=m=>{for(const k of['map','normalMap','roughnessMap','metalnessMap','emissiveMap','aoMap'])m[k]?.dispose()};for(const o of old.out)o.traverse(m=>{if(!m.isMesh)return;if(m.isInstancedMesh)m.dispose();if(!m.geometry.userData.shared)m.geometry.dispose();for(const t of[m.material].flat()){if(t.userData.shared)continue;if(t.map?.isCanvasTexture)t.map.dispose();t.dispose()}});for(const k in old.types)if(!now[k])for(const p of old.types[k].parts||[]){p.im.geometry.dispose();tex(p.im.material);p.im.material.dispose()}}
  async pickMap(id){if(this.state!=='title'||id===this.map.id||!MAPS[id])return;this.cfg.map=id;this.saveCfg();this.state='load';this.menus.loading();this.bar(16);await frame();await frame();try{await this.world(MAPS[id])}catch(e){console.error(e.stack||e);this.lt.textContent='Something failed to load. Reload the page to try again.';return}this.ft.length=0;this.toTitle()}
  warm(){const G=this.G,g=this.gfx;const sh=[];g.scene.traverse(o=>{if(!o.visible){sh.push(o);o.visible=true}});g.r.setRenderTarget(g.main);const fc=[];g.scene.traverse(o=>{if(o.isMesh&&o.frustumCulled){fc.push(o);o.frustumCulled=false}});try{g.r.compile(g.scene,g.camera);g.scars.warm(g.r);g.render(.016)}catch(e){console.warn(e)}for(const o of fc)o.frustumCulled=true;for(const o of sh)o.visible=false}
  setQuality(k){const q=Q[k],g=this.gfx;const{lf,...o}=q;Object.assign(g.q,o);this.cfg.maxZ=q.maxZ;for(const[l,s]of[[g.sun,q.shadow],[g.flash,q.spot]])if(l.shadow.mapSize.x!==s){l.shadow.mapSize.setScalar(s);l.shadow.map?.dispose();l.shadow.map=null}g.scale=q.scale;g.resize();this.ceil=1;this.ok=0;this.minS=q.min}
  // ------------------------------------------------------------ states
  toTitle(){for(const k in this.audio.loops||{})if(!/^(amb|mus)_/.test(k))this.audio.stopLoop(k,.4);this.state='title';this.inGame=false;this.input.enabled=false;document.body.classList.remove('play');this.hud.show(false);this.G.waves.setSky('last');this.gfx.dof=0;this.menus.title();this.audio.setMusic('menu');this.G.freeCam=true}
  showcase(){}
  async play(){const G=this.G,first=!this.audio.ctx;this.audio.init().then(()=>{this.audio.setMusic(this.state==='play'?'tension':'menu')});if(this.started){G.resetWorld()}this.started=true;G.begin(this.save.who);const p=G.player,o=this.save.own;p.perks={};p.perkN={};p.usedSecond=false;p.maxhp=100;p.sentries=0;p.lures=0;if(o.includes('cash'))p.cash+=400;if(o.includes('vest'))p.armor=100;if(o.includes('hp')){p.maxhp=120;p.hp=120}if(o.includes('sentry'))p.sentries=1;if(o.includes('nades')){p.nades.frag+=2;p.nades.molotov+=2;p.nades.c4+=2}if(o.includes('shotgun')){p.give('shotgun')}p.refresh();G.freeCam=false;this.inGame=true;this.hud.cs=p.cash;this.hud.set('wn','1');this.hud.show(true);this.resume();this.audio.setMusic('tension')}
  resume(){this.menus.clear();this.state='play';this.gfx.dof=0;this.input.enabled=true;this.input.hit.clear();this.input.b.fill(0);document.body.classList.add('play');document.activeElement?.blur?.()}
  hold(s){this.state=s;this.input.enabled=false;document.body.classList.remove('play');this.gfx.dof=s==='over'?.5:1;this.audio.pause(true)}
  pause(){if(this.state!=='play'||this.G.player.dead)return;this.hold('pause');this.menus.pause()}
  shop(){if(this.state!=='play'||this.G.player.dead)return;const G=this.G,near=Math.hypot(G.bench.x-G.player.x,G.bench.z-G.player.z)<2.4;if(G.waves.fighting&&!near){this.hud.toast('',G.map.text.bench);this.audio.ui('ui_deny');return}this.hold('shop');this.menus.shop()}
  perks(){if(this.state!=='play')return;const o=offer(this.G.player,this.save.own.includes('fourth')?4:3);if(!o.length)return;this.hold('perks');this.menus.perks(o)}
  bank(){const s=this.G.stats,w=this.G.waves.n,add=Math.round(w*w*.9+s.kills/9+s.head/14)-(this.banked||0);this.earned=Math.max(0,add);this.save.merits+=this.earned;this.save.best=Math.max(this.save.best,w);this.save.kills+=s.kills-(this.bk||0);this.saveGame()}
  died(){if(!this.inGame)return;this.bank();this.banked=0;this.bk=0;this.hold('over');this.menus.over('dead')}
  win(){this.bank();this.banked=(this.banked||0)+this.earned;this.bk=this.G.stats.kills;this.hold('over');this.menus.over('win')}
  key(c){if(this.menus.key(c))return;if(this.state==='play'){if(c==='Escape'||c==='KeyP')this.pause()}}
  // ------------------------------------------------------------ frame
  loop(t){requestAnimationFrame(t=>this.loop(t));if(this.state==='load'){this.last=t;return}const raw=(t-this.last)/1000;this.last=t;this.tick(Math.min(.05,Math.max(.001,raw)),raw)}
  tick(dt,raw=dt){const G=this.G,g=this.gfx;const c0=performance.now();if(this.state==='play'){const I=this.input.poll();G.mx=this.input.mx;G.my=this.input.my;G.inputPad=I.pad;const p=G.player;if(!p.dead&&!G.drive.body){if(I.light){p.light=!p.light;this.audio.ui('ui_click',{vol:.5})}if(I.swapNade){p.nade=nextNade(p);this.audio.ui('ui_click',{vol:.4})}if(I.detonate)G.destroy.detonate();if(I.deploy)G.gear.sentry();if(I.lure)G.gear.boombox();if(I.shop)this.shop()}if(this.state==='play'){G.update(dt,I);this.hud.update(dt,I)}}else if(this.state==='title'||this.state==='load'){G.attract(dt)}else if(this.state==='over'&&G.player.dead){G.update(dt*.6,{mx:0,mz:0,x:0,y:0})}
    const p=G.player,al=G.zombies.alive;this.audio.listen(G.freeCam?G.cam.x:p.x,G.freeCam?G.cam.z:p.z,!!G.insideHouse&&!G.freeCam,dt,{rain:G.waves.env.rain,wind:G.waves.env.wind,horde:this.state==='play'?Math.min(1,al/34):0,low:this.state==='play'?g.low:0,dead:p.dead&&this.inGame,cam:G.drive.k>.4?g.camera.matrixWorld.elements:null,menu:['pause','shop','perks'].includes(this.state)});const c1=performance.now();g.render(dt);this.menus.live();this.cpu=(this.cpu||0)*.95+(c1-c0)*.05;this.govern(raw)}
  // dynamic resolution: drop quickly when frames run long, climb back slowly
  govern(raw){if(raw>.25)return;const f=this.ft;f.push(raw);if(f.length>30)f.shift();const a=f.reduce((x,y)=>x+y,0)/f.length;this.avg=a;this.gt=(this.gt||0)+raw;if(this.gt>.5&&f.length===30){this.gt=0;const g=this.gfx;if(a>1/54){this.ok=0;if(g.scale>this.minS){this.ceil=Math.max(this.minS,g.scale-.05);g.setScale(g.scale-(a>1/42?.1:.05));f.length=0}}else if(a<1/57){this.ok++;if(this.ok>9&&g.scale<Math.min(1,this.ceil+.001)){this.ok=0;g.setScale(g.scale+.05);f.length=0}else if(this.ok>50){this.ceil=Math.min(1,this.ceil+.05);this.ok=0}}}
    const e=document.getElementById('fps');if(this.cfg.fps){e.hidden=false;if((this.fc=(this.fc||0)+1)%15===0)e.textContent=`${Math.round(1/a)} fps   ${(a*1000).toFixed(1)} ms   cpu ${this.cpu.toFixed(1)} ms   ${this.gfx.W}×${this.gfx.H}   ${this.gfx.r.info.render.calls} calls   ${(this.gfx.r.info.render.triangles/1000)|0}k tris   ${this.G.zombies.alive} alive   ${this.G.zombies.corpses.length} dead`}else if(!e.hidden)e.hidden=true}
}
const frame=()=>new Promise(r=>setTimeout(r,0))
const app=window.app=new App()
app.boot().catch(e=>{console.error(e.stack||e);const l=document.getElementById('lt');if(l)l.textContent=/webgl/i.test(String(e))?'This browser has no WebGL 2, which the game needs.':'Something failed to load. Reload the page to try again.'})
