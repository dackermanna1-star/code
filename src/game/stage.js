// Vehicles, bodies and blood that were already here when the player walks out of the garage
const PI=Math.PI,rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a)
export function carList(town){const H=town.houses,dw=(id,off,out,o)=>{const h=H[id],p=h.W(h.mx(h.plan.drive[0]),h.hz+off);return{x:p[0],z:p[1],rot:h.rot+(out?0:PI)+(o.j||0),...o}}
  return[
    {n:'police',x:-52.3,z:-1.5,rot:PI/2+.42,beacon:true,head:true},
    {n:'ambulance',x:-42.8,z:2.5,rot:PI/2-.12,beacon:true,head:true},
    {n:'sedan',x:-19.4,z:-3.0,rot:PI+.2,head:true,tint:[.20,.028,.022]},
    {n:'sedan',x:-30.4,z:-1.4,rot:1.15,tint:[.22,.26,.30]},
    {n:'wreck',x:17.4,z:1.5,rot:1.95,dead:true,fire:true},
    {n:'suv',x:-7.4,z:3.45,rot:-PI/2+.02,tint:[.05,.09,.14]},
    {n:'suv',x:33.4,z:-7.2,rot:.75,head:true,tint:[.30,.27,.21]},
    {n:'coupe',x:41.4,z:5.6,rot:-2.3,tint:[.45,.22,.02]},
    dw(1,4.4,true,{n:'wagon',head:true,tint:[.09,.13,.08],j:.03}),
    dw(4,4.3,false,{n:'pickup',tint:[.42,.12,.09],j:-.04}),
    dw(6,4.2,false,{n:'coupe',tint:[.03,.06,.16],j:.03}),
    dw(7,4.6,false,{n:'van',tint:[.42,.42,.40],j:-.02}),
    dw(0,4.6,true,{n:'sedan',tint:[.05,.08,.06],j:.05}),
  ]}
export function bodies(G){const Z=G.zombies,T=G.town,put=(n,x,z,o)=>Z.dress(n,x,z,o),sp=G.gfx.paint.splat
  for(const[n,x,z,o]of[['office',-55.8,-1.8,{}],['suit',-53.6,1.6,{cut:8}],['mechanic',-49.6,-2.9,{}],['mom',-46.8,4.6,{cut:15}],['jogger',-40.6,.2,{}],['dad',-27.7,-.2,{cut:2}],['teen',-21.8,-2.2,{}],['grandpa',-26.6,-9.6,{}],['dad',14.4,-.8,{cut:12}],['mom',19.8,3.4,{}],['teen',44.6,26.2,{}],['office',50.2,26.9,{cut:18}],['jogger',35,3.2,{}],['suit',8.8,-3.4,{}],['grandpa',-3.6,8.6,{}]])put(n,x,z,o)
  // drag marks, spatters, a hand print or two
  const trail=(x0,z0,x1,z1,w=.34)=>{const L=Math.hypot(x1-x0,z1-z0),a=Math.atan2(z1-z0,x1-x0);for(let d=0;d<L;d+=w*1.15){const t=d/L;sp(x0+(x1-x0)*t+rnd(-.06,.06),z0+(z1-z0)*t+rnd(-.06,.06),w,w*.62,a+rnd(-.12,.12),9,.85-.45*t,0)}}
  trail(-27.7,-.2,-24.8,2.9);trail(8.8,-3.4,5.6,-6.2);trail(-3.6,8.6,-1.8,12.9);trail(44.6,26.2,41.2,29.8);trail(-49.6,-2.9,-47.4,-5.9);trail(19.8,3.4,22.6,6.9,.3)
  for(let i=0;i<150;i++){const x=rnd(-60,46),z=rnd(-4.4,4.4);if(rnd()<.45)sp(x,z,rnd(.15,.6),undefined??rnd(.15,.6),rnd(6),4+(rnd(3)|0),rnd(.5,1),0)}
  for(const h of T.houses)if(h.id!==2&&rnd()<.8){const r=h.loot[0];for(let i=0;i<5;i++)sp(r.x+rnd(-1.4,1.4),r.z+rnd(-1.4,1.4),rnd(.2,.7),rnd(.2,.7),rnd(6),4+(rnd(4)|0),1,0)}
  for(let i=0;i<9;i++)sp(17.4+rnd(-2,2),1.5+rnd(-2,2),rnd(1,2.4),rnd(1,2.4),rnd(6),13,.8,1)}
