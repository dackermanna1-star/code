// Arsenal, attachments, upgrades, and the in-hand weapon model
import * as THREE from 'three'
import {glb,json} from '../engine/assets.js'
import {propMaterial,patch} from '../engine/materials.js'
import {prop} from './moves.js'
const W=(id,name,cat,o)=>({id,name,cat,model:id,wave:1,auto:false,pellets:1,range:45,pen:1,knock:1,limb:1,move:1,noise:26,casing:'brass',rtype:'mag',flash:1,spread:3,aim:1,kick:1,hold:'two',blurb:'',slots:['muzzle','optic','under','laser','mag','stock','ammo'],...o})
export const GUNS=Object.fromEntries([
 W('pistol','Neighborhood Watch 9','Sidearms',{price:0,dmg:34,rpm:380,mag:15,reserve:Infinity,reload:1.35,spread:2.4,kick:.8,hold:'one',shot:'shot_pistol',slots:['muzzle','optic','laser','mag','ammo'],blurb:'Duty 9mm. Never runs dry, never lets you down.'}),
 W('revolver','Judge & Jury .44','Sidearms',{price:900,wave:2,dmg:128,rpm:150,mag:6,reserve:48,reload:2.3,rtype:'rev',spread:1.6,kick:2.2,pen:2.4,knock:1.6,limb:1.6,casing:null,hold:'one',shot:'shot_revolver',noise:32,slots:['optic','laser','ammo'],blurb:'Six arguments, all persuasive. Heads come off.'}),
 W('machine_pistol','Wasp MP','Sidearms',{price:1100,wave:3,dmg:24,rpm:950,auto:true,mag:24,reserve:216,reload:1.4,spread:5.2,kick:.75,hold:'one',shot:'shot_smg',slots:['muzzle','optic','laser','mag','ammo'],blurb:'Empties itself in a second and a half.'}),
 W('smg','Kestrel 45','SMGs',{price:1600,wave:2,dmg:31,rpm:740,auto:true,mag:32,reserve:256,reload:1.7,spread:3.6,kick:.6,move:1.04,shot:'shot_smg',blurb:'Light, flat, forgiving. Runs well on the move.'}),
 W('shotgun','Ranchhand 12','Shotguns',{price:1300,wave:1,dmg:23,pellets:9,rpm:74,mag:7,reserve:56,reload:.48,rtype:'shell',spread:7.5,range:22,knock:1.7,limb:1.9,kick:2.1,casing:'hull',shot:'shot_shotgun',pump:true,noise:34,slots:['muzzle','optic','under','laser','stock','ammo'],blurb:'Pump-action doorbell. Takes limbs at arm’s length.'}),
 W('dbl_barrel','Granddad’s Double','Shotguns',{price:1900,wave:3,dmg:34,pellets:11,rpm:260,mag:2,reserve:52,reload:1.75,rtype:'break',spread:9.5,range:18,knock:2.4,limb:2.5,kick:3,casing:'hull',shot:'shot_dbl',noise:36,slots:['stock','ammo'],blurb:'Both barrels will cut a man in half. That is not a figure of speech.'}),
 W('auto_shotgun','Thresher','Shotguns',{price:5200,wave:7,dmg:20,pellets:8,rpm:290,auto:true,mag:12,reserve:96,reload:2.3,spread:8.5,range:20,knock:1.3,limb:1.7,kick:1.6,casing:'hull',shot:'shot_shotgun',move:.93,noise:34,blurb:'Harvest season.'}),
 W('ar','Patriot 15','Rifles',{price:2800,wave:4,dmg:46,rpm:660,auto:true,mag:30,reserve:240,reload:1.9,spread:2.4,pen:1.8,kick:.85,shot:'shot_ar',casing:'brassL',blurb:'Every other garage on this street had one.'}),
 W('ak','Vostok 47','Rifles',{price:3200,wave:5,dmg:62,rpm:560,auto:true,mag:30,reserve:210,reload:2.1,spread:3.3,pen:2.2,kick:1.3,limb:1.3,shot:'shot_ak',casing:'brassL',blurb:'Kicks like it means it. Goes through two of them.'}),
 W('dmr','Longview DMR','Rifles',{price:3600,wave:5,dmg:125,rpm:240,mag:15,reserve:105,reload:2.1,spread:1.1,pen:3.2,kick:1.7,limb:1.4,shot:'shot_dmr',casing:'brassL',blurb:'One press, one problem solved, and the one behind it.'}),
 W('sniper','Widowmaker .50','Rifles',{price:6500,wave:8,dmg:520,rpm:42,mag:5,reserve:40,reload:2.8,spread:.4,pen:9,range:70,kick:4,knock:3,limb:4,move:.88,bolt:true,shot:'shot_sniper',casing:'brassL',noise:44,flash:1.8,slots:['muzzle','optic','laser','mag','stock','ammo'],blurb:'Line them up. All of them.'}),
 W('lmg','Block Captain 240','Heavy',{price:7200,wave:8,dmg:58,rpm:720,auto:true,mag:120,reserve:360,reload:4.2,rtype:'belt',spread:3.8,pen:2.4,kick:1,limb:1.3,move:.8,shot:'shot_lmg',casing:'brassL',noise:34,slots:['muzzle','optic','under','laser','ammo'],blurb:'A hundred and twenty reasons to stay off the lawn.'}),
 W('minigun','The Lawnmower','Heavy',{price:16000,wave:11,dmg:44,rpm:2100,auto:true,mag:400,reserve:800,reload:5.4,rtype:'belt',spin:.75,spread:5,pen:2,kick:.42,limb:1.4,move:.62,shot:'shot_minigun',casing:'brassL',noise:40,flash:1.3,slots:['laser','ammo'],blurb:'Cuts everything to the same height.'}),
 W('grenade_launcher','Block Party','Heavy',{price:6800,wave:7,dmg:330,rpm:95,mag:6,reserve:30,reload:.75,rtype:'shell',proj:'grenade',spread:1.5,kick:2,move:.92,casing:null,shot:'shot_gl',noise:20,slots:['optic','laser','stock'],blurb:'Everyone is invited.'}),
 W('flamethrower','Weed Burner','Heavy',{price:5600,wave:6,dmg:15,rpm:900,auto:true,mag:150,reserve:450,reload:3,rtype:'belt',proj:'flame',range:8,spread:7,kick:.05,move:.86,casing:null,shot:null,noise:14,flash:0,slots:[],blurb:'For the persistent kind.'}),
].map(w=>[w.id,w]))
const M=(id,name,o)=>({id,name,cat:'Melee',melee:true,model:id,wave:1,arc:1.25,reach:1.65,dur:.58,slots:[],hold:'melee',move:1.05,noise:4,blurb:'',limb:1,knock:1,cut:false,...o})
Object.assign(GUNS,Object.fromEntries([
 M('bat','Louisville Regret',{price:0,dmg:62,knock:2,sound:'hit_blunt',blurb:'Little League, 1998. Still has the grip tape.'}),
 M('crowbar','House Call',{price:350,dmg:78,knock:1.6,dur:.54,sound:'hit_blunt',blurb:'Opens doors and conversations. Breaches boards twice as fast.'}),
 M('hatchet','Kindling',{price:700,wave:2,dmg:96,dur:.5,limb:2.2,cut:true,sound:'hit_blade',blurb:'Quick, and it does not stop at the bone.'}),
 M('machete','Hedge Trimmer',{price:950,wave:3,dmg:104,dur:.46,arc:1.5,limb:2.4,cut:true,sound:'hit_blade',blurb:'Wide arc. Tidy borders.'}),
 M('sledge','Demo Day',{price:1800,wave:4,dmg:260,dur:.95,arc:1.6,reach:1.9,knock:4,limb:2,heavy:true,sound:'hit_blunt',blurb:'Open-concept living.'}),
 M('katana','Mall Ninja',{price:3900,wave:6,dmg:210,dur:.42,arc:1.9,reach:2,limb:5,cut:'waist',sound:'hit_blade',blurb:'He was right the whole time.'}),
 M('chainsaw','The Arborist',{price:4600,wave:6,dmg:46,dur:.1,arc:.9,reach:1.55,saw:true,limb:4,cut:true,move:.9,sound:'hit_flesh',noise:30,blurb:'Hold to argue with a tree.'}),
].map(w=>[w.id,w])))
export const ATT={
 suppressor:{slot:'muzzle',name:'Suppressor',price:650,model:'suppressor',text:'Hides the flash. The dead stop hearing you. −8% damage',mod:w=>{w.supp=true;w.noise*=.28;w.dmg*=.92;w.kick*=.88}},
 compensator:{slot:'muzzle',name:'Compensator',price:500,text:'−35% recoil',mod:w=>{w.kick*=.65}},
 reddot:{slot:'optic',name:'Red dot',price:400,model:'reddot',text:'−30% spread while aiming, faster to settle',mod:w=>{w.aim*=.7;w.ads=1.35}},
 holo:{slot:'optic',name:'Holo sight',price:700,model:'holo',wave:3,text:'−45% spread while aiming, +10% headshot damage',mod:w=>{w.aim*=.55;w.ads=1.2;w.head=(w.head||1)*1.1}},
 scope:{slot:'optic',name:'Scope',price:950,model:'scope',wave:4,text:'See further when you aim. −60% spread, +25% headshot damage',mod:w=>{w.aim*=.4;w.ads=.85;w.look=1.75;w.head=(w.head||1)*1.25}},
 grip:{slot:'under',name:'Foregrip',price:450,model:'grip',text:'−30% recoil, tighter from the hip',mod:w=>{w.kick*=.7;w.spread*=.88}},
 laser:{slot:'laser',name:'Laser',price:380,model:'laser',text:'−40% hip spread',mod:w=>{w.hip=.6;w.beam=true}},
 ext_mag:{slot:'mag',name:'Extended magazine',price:600,model:'ext_mag',text:'+60% rounds, slower reload',mod:w=>{w.mag=Math.round(w.mag*1.6);w.reload*=1.1;w.bigMag=true}},
 fast_mag:{slot:'mag',name:'Taped magazines',price:600,text:'−35% reload time',mod:w=>{w.reload*=.65}},
 stock:{slot:'stock',name:'Padded stock',price:420,text:'−25% recoil, −10% spread',mod:w=>{w.kick*=.75;w.spread*=.9;w.stk=true}},
 skeleton:{slot:'stock',name:'Skeleton stock',price:420,text:'+8% movement, faster swaps',mod:w=>{w.move*=1.08;w.quick=true}},
 hollow:{slot:'ammo',name:'Hollow points',price:800,wave:3,text:'+35% damage, half the penetration',mod:w=>{w.dmg*=1.35;w.pen*=.5;w.limb*=1.25}},
 ap:{slot:'ammo',name:'Armor piercing',price:900,wave:4,text:'Punches through three more bodies, cars and walls',mod:w=>{w.pen=w.pen*2+3}},
 incendiary:{slot:'ammo',name:'Incendiary',price:1500,wave:6,text:'Sets them alight',mod:w=>{w.fire=true;w.dmg*=.95}}}
export const SLOTN={muzzle:'Muzzle',optic:'Optic',under:'Underbarrel',laser:'Rail',mag:'Magazine',stock:'Stock',ammo:'Ammunition'}
export const TUNE=[{price:.45,min:700,dmg:1.3},{price:.8,min:1600,dmg:1.7},{price:1.4,min:3400,dmg:2.3}]
export const tunePrice=(id,l)=>Math.round(Math.max(TUNE[l].min,GUNS[id].price*TUNE[l].price)/50)*50
export function compute(inst){const w={...GUNS[inst.id]};w.head=w.head||1;if(inst.tune)w.dmg*=TUNE[inst.tune-1].dmg;for(const s in inst.att){const a=ATT[inst.att[s]];if(a)a.mod(w)}return w}
export function newGun(id){const g=GUNS[id];return{id,att:{},tune:0,ammo:g.mag||0,reserve:g.reserve===Infinity?Infinity:g.reserve||0,heat:0}}

// ------------------------------------------------------------ models
let INFO={},AINFO={}
export async function weaponMeta(){[INFO,AINFO]=await Promise.all([json('models/guns/guns.json').catch(()=>({})),json('models/attach/attach.json').catch(()=>({}))]);return INFO}
const prep=o=>o.traverse(m=>{if(m.isMesh&&!m.material.userData.p){m.material.userData.p=1;propMaterial(m.material,{tall:false,key:'gun',fragSurface:'diffuseColor.rgb*=1.25;'});}});
// put an attachment on its socket (sockets are metres in the weapon's own frame, barrel along +Z)
export function place(slot,a,s){const p=s[{muzzle:'muzzle',optic:'rail',under:'under',laser:'laser'}[slot]];if(!p)return;a.position.copy(p);if(slot==='laser'&&Math.abs(p.x)>.008)a.rotation.z=-Math.PI/2*Math.sign(p.x);a.userData.ok=true}
export const sockets=id=>{const i=INFO[id]||{},s={};for(const k of['muzzle','rail','under','laser'])if(i[k])s[k]=new THREE.Vector3(...i[k]);return s}
export class GunModel{ // one weapon with its attachments; .root is placed in world space every frame
  constructor(scene){this.root=new THREE.Group();this.root.matrixAutoUpdate=false;scene.add(this.root);this.cache={}}
  async load(inst){const key=inst.id+JSON.stringify(inst.att);this.want=key;const src=await glb('guns/'+GUNS[inst.id].model).catch(()=>null);const as=[];for(const s in inst.att){const a=ATT[inst.att[s]];if(a.model&&s!=='mag')as.push([s,await glb('attach/'+a.model).catch(()=>null)])}
    if(this.want!==key)return;this.root.clear();this.n={};this.s={};if(!src){const m=new THREE.Mesh(new THREE.BoxGeometry(.05,.07,.6),new THREE.MeshStandardMaterial({color:0x222222}));m.position.z=.2;this.root.add(m);this.muzzle=new THREE.Vector3(0,.05,.5);this.left=new THREE.Vector3(.02,.0,.28);this.key=key;return}
    prep(src);const g=src.clone(true),inf=INFO[inst.id]||{};this.root.add(g);g.traverse(o=>{const n=o.name.toLowerCase();if(['mag','slide','bolt','pump','barrels','cylinder'].includes(n)&&!this.n[n])this.n[n]={o,p:o.position.clone(),q:o.quaternion.clone(),s:o.scale.clone()}})
    for(const k of['muzzle','leftHand','rail','eject','under','laser','stockEnd'])if(inf[k])this.s[k.toLowerCase()]=new THREE.Vector3(...inf[k])
    this.muzzle=(this.s.muzzle||new THREE.Vector3(0,.05,.4)).clone();this.left=(this.s.lefthand||new THREE.Vector3(0,.02,.25)).clone();for(const[s,m]of as){if(!m)continue;prep(m);const a=m.clone(true);place(s,a,this.s);if(!a.userData.ok)continue;this.root.add(a);if(s==='muzzle')this.muzzle.z+=.175;if(s==='under')this.left.set(this.s.under.x,this.s.under.y-.06,this.s.under.z)}
    this.mg=null;this.pk=null;const mm=this.n.mag?.o.children[0];this.magc=mm?mm.position.clone():new THREE.Vector3(0,-.05,0);this.hinge=inst.id==='dbl_barrel';const w=compute(inst);if(w.bigMag&&this.n.mag){const e=this.n.mag;e.o.scale.y*=1.45;e.s=e.o.scale.clone();}
    this.key=key;this.root.traverse(o=>{if(o.isMesh)o.castShadow=true})}
  // a magazine in the hand: position and turn in the weapon's own frame; null puts it back in the gun
  mag(p,q,vis=true){this.mg=p?{p,q,vis}:null}
  // something else in the hand
  hold(kind,p,q){if(kind!==this.pk){if(this.po)this.root.remove(this.po);this.po=null;this.pk=kind;if(kind){this.po=(this.props=this.props||{})[kind]||(this.props[kind]=prop(kind));this.root.add(this.po)}}if(kind){this.po.position.set(p[0],p[1],p[2]);if(q)this.po.quaternion.set(q[0],q[1],q[2],q[3])}}
  // a: {slide 0..1, pump 0..1, mag (0 seated .. 1 out), spin, vis}
  anim(a){const n=this.n||{};if(n.slide)n.slide.o.position.copy(n.slide.p).z-=.034*a.slide;if(n.bolt)n.bolt.o.position.copy(n.bolt.p).z-=.06*Math.max(a.slide,a.bolt||0);if(n.pump)n.pump.o.position.copy(n.pump.p).z-=.075*a.pump;if(n.mag){const m=this.mg;if(m){n.mag.o.visible=m.vis;n.mag.o.position.set(m.p[0],m.p[1],m.p[2]);n.mag.o.quaternion.set(m.q[0],m.q[1],m.q[2],m.q[3])}else{n.mag.o.visible=true;n.mag.o.position.copy(n.mag.p);n.mag.o.quaternion.copy(n.mag.q)}}if(n.barrels)n.barrels.o.quaternion.copy(n.barrels.q).multiply(this.hinge?_q.setFromAxisAngle(_x,.75*(a.open||0)):_q.setFromAxisAngle(_z,a.spin||0));if(n.cylinder){const o=a.open||0;n.cylinder.o.position.copy(n.cylinder.p);n.cylinder.o.position.x+=.034*o;n.cylinder.o.position.y-=.013*o;n.cylinder.o.quaternion.copy(n.cylinder.q).multiply(_q.setFromAxisAngle(_z,a.cyl||0))}}
}
const _q=new THREE.Quaternion(),_z=new THREE.Vector3(0,0,1),_x=new THREE.Vector3(1,0,0)
