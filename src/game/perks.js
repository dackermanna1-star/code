// Pick one after every wave
const mul=(k,v)=>p=>p.perks[k]=(p.perks[k]??1)*v,add=(k,v)=>p=>p.perks[k]=(p.perks[k]??0)+v,all=(...f)=>p=>f.forEach(g=>g(p))
// icons are 100x100 stroke paths, drawn like road-sign pictograms
export const PERKS=[
 ['headhunter','Headhunter','+30% headshot damage',3,mul('headshot',1.3),'M50 14a26 26 0 0 0-14 48v14h28V62a26 26 0 0 0-14-48M42 42h1M58 42h1'],
 ['hollow','Hits harder','+12% weapon damage',5,mul('dmg',1.12),'M38 88V44c0-16 12-30 12-30s12 14 12 30v44zM38 70h24'],
 ['hands','Fast hands','20% faster reloads',3,mul('reload',.8),'M20 50a30 30 0 1 1 9 21M20 78V52h26'],
 ['trigger','Itchy trigger','+10% fire rate',3,mul('rate',1.1),'M14 34h30M14 50h44M14 66h30M66 30l20 20-20 20'],
 ['steady','Steady hands','−25% recoil, −20% spread',2,all(mul('recoil',.75),mul('spread',.8)),'M50 12v20M50 68v20M12 50h20M68 50h20M50 49v2'],
 ['through','Through and through','Bullets punch through 60% more',2,mul('pen',1.6),'M10 50h72M66 34l16 16-16 16M34 22v18M34 60v18'],
 ['lucky','Lucky magazine','15% of shots cost no ammunition',2,add('free',.15),'M50 50c-20-30-34 0 0 0c20 30 34 0 0 0c30-20 0-34 0 0c-30 20 0 34 0 0'],
 ['thick','Thick skin','Take 15% less damage',3,mul('resist',.85),'M50 12l32 12v24c0 22-32 40-32 40S18 70 18 48V24z'],
 ['tough','Corn-fed','+25 maximum health, and heal it now',3,p=>{p.maxhp+=25;p.hp+=25},'M50 84S16 62 16 38a18 18 0 0 1 34-9 18 18 0 0 1 34 9c0 24-34 46-34 46'],
 ['walk','Walk it off','Health recovers further on its own',2,add('regen',25),'M10 54h20l8-24 14 44 10-28 6 8h22'],
 ['vamp','Second helping','+2 health for every kill',2,add('vamp',2),'M50 22v56M22 50h56'],
 ['second','Not tonight','Once this night, get back up',1,add('second',1),'M20 80h60M50 68V20M32 38l18-18 18 18'],
 ['thorns','Hedge fund','Anything that hits you gets hurt',2,add('thorns',60),'M50 86V30M50 44l-22-16M50 44l22-16M50 66l-22-16M50 66l22-16'],
 ['track','Track star','+8% speed, sprint lasts longer',3,all(mul('speed',1.08),mul('stamcost',.75)),'M58 16h1M34 38l16-8 12 14 16 2M50 32l-8 24 16 12v20M42 56L30 76H16'],
 ['drill','Drill team','Reload while sprinting',1,all(add('runreload',1),mul('reload',.92)),'M36 18h28v52H36zM36 34h28M36 50h28M24 86h52'],
 ['cornered','Cornered','+35% damage below 35 health',2,add('adrenaline',.35),'M54 10L26 56h22l-6 34 32-50H52z'],
 ['batting','Batting practice','+40% melee damage, faster swings',3,all(mul('melee',1.4),mul('meleespeed',.86)),'M20 82l12-12M30 72L74 20c6-6 14 2 8 8L36 78z'],
 ['red','Red harvest','Melee hits restore 3 health',2,add('lifesteal',3),'M50 12S24 46 24 62a26 26 0 0 0 52 0C76 46 50 12 50 12'],
 ['fourth','Fourth of July','+35% explosive damage, wider blasts',2,all(mul('blast',1.35),mul('blastR',1.18)),'M50 12v18M50 70v18M12 50h18M70 50h18M24 24l12 12M64 64l12 12M76 24L64 36M36 64L24 76'],
 ['firebug','Firebug','Fire hurts them 60% more',2,add('fire',.6),'M50 88c-20 0-28-14-28-28 0-18 18-24 20-48 16 8 18 22 18 30 4-2 6-8 6-12 8 8 12 18 12 30 0 14-8 28-28 28'],
 ['chain','Chain reaction','12% of kills explode',2,add('chain',.12),'M30 50h40M22 36h14a14 14 0 0 1 0 28H22a14 14 0 0 1 0-28M64 36h14a14 14 0 0 1 0 28H64a14 14 0 0 1 0-28'],
 ['streak','Hot streak','Kill streaks last longer',2,add('combo',1.4),'M50 16a34 34 0 1 0 1 0M50 32v20l14 10'],
 ['treat','Trick or treat','+20% cash',3,mul('cash',1.2),'M66 32c-4-8-32-10-32 5s34 8 34 24-32 16-36 4M50 14v72'],
 ['scav','Scavenger','More pickups, from further away',2,all(mul('luck',1.5),add('magnet',1.4)),'M22 20v30a28 28 0 0 0 56 0V20M22 34h16M62 34h16M38 20v30a12 12 0 0 0 24 0V20'],
 ['deep','Deep pockets','+50% reserve ammunition',2,all(mul('reserve',1.5),p=>p.G.refill(.5)),'M18 40h64v44H18zM34 40V26a16 16 0 0 1 32 0v14M18 58h64'],
 ['handy','Handyman','Board twice as fast, boards hold longer',1,all(mul('build',.5),mul('board',1.9)),'M22 84l32-34M44 30l26 26 14-14-26-26c-10-6-18 0-14 14'],
].map(([id,name,text,max,fn,icon])=>({id,name,text,max,fn,icon}))
export function offer(p,n){const have=p.perkN||(p.perkN={}),a=PERKS.filter(k=>(have[k.id]||0)<k.max),o=[];while(o.length<n&&a.length)o.push(a.splice((Math.random()*a.length)|0,1)[0]);return o}
export function take(p,k){(p.perkN||(p.perkN={}))[k.id]=(p.perkN[k.id]||0)+1;k.fn(p)}
export const MERITS=[
 ['cash','Rainy day fund','Start every night with $400',40],
 ['vest','Riot vest','Start with full armor',60],
 ['hp','Good genes','+20 maximum health',80],
 ['shotgun','Granddad’s closet','Start with the Ranchhand 12',120],
 ['sentry','Homeowners association','Start with a sentry gun',140],
 ['nades','Party supplies','Start with two more of each throwable',70],
 ['fourth','Keen eye','Choose from four perks after a wave',180],
 ['reroll','Second thoughts','Reroll the perks once per wave',110],
].map(([id,name,text,cost])=>({id,name,text,cost}))
