// Floor plans and the generator that turns them into walls, roofs, floors, openings and furniture positions.
// Local frame: x across the front, z toward the street (front = +z), metres.
import {hex,mul,rng} from './geo.js'
import {Struct,ROOF,CEIL,GABLE,POST,BRICK,RAIL} from './structure.js'
const H1=2.72
export const PLANS={
 ranch:{w:17,d:10,rooms:[
   {n:'garage',r:[2.9,-1,8.5,5],f:'drive',w:0x8f8d86,light:[5.7,2.2]},{n:'living',r:[-3.6,-.4,2.9,5],f:'woodfloor',w:0x9c8f78,light:[-.6,2.4]},{n:'kitchen',r:[-3.6,-5,2.9,-.4],f:'checker',w:0x8d9484,light:[-.4,-2.8]},
   {n:'laundry',r:[2.9,-5,8.5,-1],f:'bathtile',w:0x8a93a0,light:[5.6,-3]},{n:'bed',r:[-8.5,1.2,-3.6,5],f:'carpet',w:0x7f8ba0,light:[-6,3.1]},{n:'bath',r:[-8.5,-1.2,-3.6,1.2],f:'bathtile',w:0x86a09c,light:[-6,0]},{n:'kid',r:[-8.5,-5,-3.6,-1.2],f:'carpet',w:0xa08d86,light:[-6,-3.2]}],
  walls:[ // x0,z0,x1,z1,exterior,[at,width,type]
   [-8.5,5,8.5,5,1,[[2.3,1.9,'win'],[7.2,2.7,'win'],[10.35,1,'door'],[14.2,4.7,'garage']]],[-8.5,-5,8.5,-5,1,[[2.4,1.5,'win'],[6.6,1.9,'slide'],[10.2,1.4,'win'],[14.2,1.2,'win']]],[-8.5,-5,-8.5,5,1,[[2,1.4,'win'],[8.1,1.3,'win']]],[8.5,-5,8.5,5,1,[[2,1.1,'win'],[7.4,1,'win']]],
   [-3.6,-5,-3.6,5,0,[[2.6,.95,'door'],[5.7,.85,'door'],[7.1,.95,'door']]],[-8.5,1.2,-3.6,1.2,0,[]],[-8.5,-1.2,-3.6,-1.2,0,[]],[-3.6,-.4,2.9,-.4,0,[[4.2,2.2,'arch']]],[2.9,-5,2.9,5,0,[[2.6,.95,'door'],[5.4,.95,'door']]],[2.9,-1,8.5,-1,0,[[1.4,.95,'door']]]],
  roofs:[{r:[-8.5,-5,8.5,5],y:2.75,ax:'x',p:.46},{r:[2.9,-1,8.5,5.35],y:2.75,ax:'z',p:.52}],porch:[-.7,5,3.1,6.6],floors:1,chimney:[-2.9,-1.6],
  front:[1.85,5],drive:[5.7,4.7],
  furn:[['sofa_a',-1,.35,0],['coffee_table',-1,1.75,0],['tv',-1,4.3,Math.PI],['armchair_b',1.2,2.7,-1.9],['bookshelf',-3.35,3.85,1.571],['floor_lamp',1.3,.15,0],['potted_plant',2.4,.1,0],['dining_table',-1.9,-2.4,0],['dining_chair',-2.7,-2.4,1.571],['dining_chair',-1.1,-2.4,-1.571],['dining_chair',-1.9,-3.25,0],['fridge',2.45,-4.55,0],['stove',1.7,-4.62,0],['kitchen_counter',.6,-4.65,0],
   ['bed_double',-6.6,3.7,Math.PI],['nightstand',-8.1,4.6,Math.PI],['dresser',-4.5,1.6,0],['bathtub',-7.6,-.7,1.571],['toilet',-5.4,-.85,0],['bed_single',-7.9,-3.9,0],['desk',-5.2,-4.55,0],['football',-5.4,-2.6,.4],['washer',3.4,-4.55,0],['washer',4.15,-4.55,0],['ladder',8.2,-2.4,-1.571],
   ['tool_chest',8.05,-.4,-1.571],['garage_shelf',8.2,2.2,-1.571],['toolbox',7.7,.9,.3],['jerrycan',3.3,-.5,.4],['cardboard_box',3.35,1.2,.2],['cardboard_box',3.4,1.9,-.3],['bicycle',3.35,3.4,.1]],
  loot:[[2.45,-4.2],[-5,1.9],[-5.2,-4.1],[7.7,-.3],[-3,3.85]]},
 colonial:{w:17,d:9.5,rooms:[
   {n:'living',r:[-8.5,-.5,-2.5,4.75],f:'carpet',w:0x8f8a72,light:[-5.5,2.2]},{n:'foyer',r:[-2.5,-.5,2.5,4.75],f:'woodfloor',w:0xa09a86,light:[0,2.6]},{n:'family',r:[-8.5,-4.75,-2.5,-.5],f:'woodfloor',w:0x74806c,light:[-5.6,-2.6]},{n:'kitchen',r:[-2.5,-4.75,2.5,-.5],f:'checker',w:0xa08f68,light:[0,-2.6]},{n:'garage',r:[2.5,-2.4,8.5,3.6],f:'drive',w:0x86857f,light:[5.5,.8]}],
  walls:[[-8.5,4.75,2.5,4.75,1,[[1.7,1.3,'win'],[4.2,1.3,'win'],[7.7,1,'door'],[10,.9,'win']]],[-8.5,-4.75,2.5,-4.75,1,[[2.6,1.9,'slide'],[7.2,1.5,'win'],[9.6,1.1,'win']]],[-8.5,-4.75,-8.5,4.75,1,[[1.9,1.3,'win'],[7,1.3,'win']]],[2.5,-4.75,2.5,4.75,2,[[3.4,.95,'door']]],
   [2.5,3.6,8.5,3.6,1,[[3,4.7,'garage']]],[2.5,-2.4,8.5,-2.4,1,[[3.2,1.2,'win']]],[8.5,-2.4,8.5,3.6,1,[[3,1,'win']]],
   [-2.5,-4.75,-2.5,4.75,0,[[2.4,1.3,'arch'],[7.3,1.5,'arch']]],[-8.5,-.5,-2.5,-.5,0,[[4.4,.95,'door']]],[-2.5,-.5,2.5,-.5,0,[[1.6,1.1,'arch']]]],
  roofs:[{r:[-8.5,-4.75,2.5,4.75],y:5.45,ax:'x',p:.5},{r:[2.5,-2.4,8.5,3.6],y:2.75,ax:'z',p:.5}],porch:[-3.1,4.75,.9,6.5],floors:2,chimney:[-8.75,-2],stairs:[1.2,-.4,2.4,3.6],
  front:[-.8,4.75],drive:[5.5,4.7],
  furn:[['sofa_b',-5.6,.3,0],['coffee_table',-5.6,1.7,0],['tv',-5.6,4.1,Math.PI],['armchair_b',-7.8,2.2,1.571],['bookshelf',-8.25,3.6,1.571],['floor_lamp',-3,.1,0],['potted_plant',-2.1,.1,0],['nightstand',-2.15,3.9,1.571],['dining_table',-5.6,-2.6,0],['dining_chair',-6.5,-2.6,1.571],['dining_chair',-4.7,-2.6,-1.571],['dining_chair',-5.6,-3.5,0],['dining_chair',-5.6,-1.7,Math.PI],['dresser',-8.2,-1.4,1.571],
   ['fridge',2.05,-4.3,0],['stove',1.3,-4.35,0],['kitchen_counter',0,-4.4,0],['stool',-.6,-2.5,0],['stool',.2,-2.4,0],['tool_chest',3,-1.9,0],['garage_shelf',8.2,-.6,-1.571],['trash_can',3.1,2.8,0],['lawn_mower',7.6,2.5,.4],['jerrycan',7.8,-1.9,0],['cardboard_box',4.2,-1.9,.2],['cardboard_box',4.75,-1.95,-.2]],
  loot:[[2,-3.9],[-7.8,-1.4],[-2.2,3.6],[3,-1.5],[-7.9,3.6]]},
 bungalow:{w:12,d:9.4,rooms:[{n:'living',r:[-6,0,1.2,4.7],f:'woodfloor',w:0xa0806a,light:[-2.4,2.4]},{n:'bed',r:[1.2,.5,6,4.7],f:'carpet',w:0x8a7f98,light:[3.6,2.6]},{n:'kitchen',r:[-6,-4.7,-.6,0],f:'checker',w:0x98a088,light:[-3.2,-2.4]},{n:'bath',r:[-.6,-4.7,1.8,0],f:'bathtile',w:0x8fa3a6,light:[.6,-2.6]},{n:'kid',r:[1.8,-4.7,6,.5],f:'carpet',w:0x8b9a7c,light:[3.9,-2.2]}],
  walls:[[-6,4.7,6,4.7,1,[[1.9,2,'win'],[5,1,'door'],[9.6,1.8,'win']]],[-6,-4.7,6,-4.7,1,[[1.7,1.4,'win'],[4.1,1,'door'],[10,1.6,'win']]],[-6,-4.7,-6,4.7,1,[[2.2,1.3,'win'],[7,1.4,'win']]],[6,-4.7,6,4.7,1,[[2.6,1.3,'win'],[7.4,1.3,'win']]],
   [1.2,0,1.2,4.7,0,[[1.6,.95,'door']]],[-6,0,1.8,0,0,[[3.2,1.6,'arch'],[6.2,.85,'door']]],[-.6,-4.7,-.6,0,0,[]],[1.8,-4.7,1.8,.5,0,[]],[1.2,.5,6,.5,0,[[1.6,.95,'door']]]],
  roofs:[{r:[-6,-4.7,6,4.7],y:2.75,ax:'x',p:.62}],porch:[-6,4.7,1.2,6.9],floors:1,chimney:[-6.2,1.8],front:[-1,4.7],drive:null,
  furn:[['sofa_a',-3.3,.45,0],['coffee_table',-3.3,1.8,0],['tv',-3.3,4.25,Math.PI],['armchair_b',-5.3,2.2,1.571],['bookshelf',.85,3.9,-1.571],['bed_double',4.6,3.4,Math.PI],['nightstand',2.9,4.4,Math.PI],['dresser',5.7,1.4,-1.571],['dining_table',-4.4,-1.5,1.571],['dining_chair',-4.4,-2.6,0],['dining_chair',-4.4,-.5,Math.PI],['fridge',-1,-4.25,0],['stove',-5.6,-3.4,1.571],['kitchen_counter',-3.3,-4.35,0],['bathtub',1,-4.1,0],['toilet',-.2,-1.5,1.571],['bed_single',5.3,-3.6,0],['desk',2.6,-4.3,0],['football',3.4,-1.4,.3]],
  loot:[[-1,-3.8],[5.3,1.4],[2.6,-3.8],[.5,3.9]]}
}
const S=(k)=>hex(k)
export function buildHouse(w,def){ // w: town context {geo,phys,props,lf,glass,doors,rand}
  const P=PLANS[def.plan],{x:X,z:Z,rot=0,id}=def,R=rng(def.seed||id*31+5),g=w.geo(id).at(X,Z,rot),mir=def.mirror?-1:1,phys=w.phys,FY=.15
  const co=Math.cos(rot),si=Math.sin(rot),W=(x,z)=>[x*co+z*si+X,-x*si+z*co+Z],mx=x=>x*mir
  const sid=S(def.siding),trim=S(def.trim||0xb8b4a8),roofC=S(def.roof||0x6a6460),brick=S(0xb0a095),lay=def.brick?'brick':'siding',sidC=def.brick?brick:sid
  const house={id,def,plan:P,x:X,z:Z,rot,W,mx,cut:0,windows:[],doors:[],rooms:[],loot:[],lights:[],hx:P.w/2,hz:P.d/2,co,si}
  const T2=.09,floors=P.floors||1,upY=2.98,upH=5.42
  // ---- floors + foundation
  for(const r of P.rooms){let[a,b,c,d]=r.r;if(mir<0)[a,c]=[-c,-a];g.quad([a,FY,d],[c,FY,d],[c,FY,b],[a,FY,b],r.f,S(r.f==='carpet'?(def.carpet||0xbfb6a4):r.f==='woodfloor'?0xa89888:0xb8b4ac),r.f==='woodfloor'?null:uvw(a,b,c,d,r.f));w.lf.box(...W((a+c)/2,(b+d)/2),(c-a)/2,(d-b)/2,rot,1,1)
    const L=[mx(r.light[0]),r.light[1]];const[lx,lz]=W(...L);house.rooms.push({n:r.n,x0:a,z0:b,x1:c,z1:d,lx,lz});const on=def.lit&&(def.lit===true||def.lit.includes(r.n));const warm=r.n==='kitchen'||r.n==='garage'?[1,.86,.66]:[1,.68,.36];const li=w.lf.add({x:lx,y:2.35,z:lz,r:warm[0],g:warm[1],b:warm[2],i:on?r.n==='garage'?8:6.5:0,range:9,kind:'room',house:id});house.lights.push(li)}
  function uvw(a,b,c,d,f){const t={drive:3,checker:1.7,bathtile:1.3,carpet:1.2}[f]||2;return[a/t,d/t,c/t,d/t,c/t,b/t,a/t,b/t]}
  const wallCol=(x,z,up)=>{for(const r of P.rooms){if(up&&r.n==='garage')continue;const[a,b,c,d]=r.r;if(x>a&&x<c&&z>b&&z<d)return mul(S(r.w),1.15)}return null}
  // ---- walls. Everything standing is made of plates (structure.js), so any of it can be blown out
  const St=house.st=new Struct(w,g,house),skin={lay,col:sidC}
  const own=(n,f)=>St.own(n,f)
  const build=(list,base,H,skin,o={})=>{for(const[x0,z0,x1,z1,ext,ops]of list){
    const hor=z0===z1,len=hor?x1-x0:z1-z0,at=t=>hor?[x0+t,z0]:[x0,z0+t]
    const side=(t,s)=>{const[a,b]=at(t);return hor?wallCol(a,b+s*.4,base):wallCol(a+s*.4,b,base)}
    // plates break where another wall meets this one, so each room keeps its own paint
    const cuts=[];for(const[a,b,c,d]of list){const h2=b===d;if(h2===hor)continue;if(hor){if(Math.min(b,d)<=z0+.01&&Math.max(b,d)>=z0-.01)cuts.push(a-x0)}else if(Math.min(a,c)<=x0+.01&&Math.max(a,c)>=x0-.01)cuts.push(b-z0)}
    const wl=St.wall({hor,x0,z0,len,base,ext,skin,side,cuts})
    const seg=(t0,t1,y0,y1)=>St.seg(wl,t0,t1,y0,y1)
    const col=(t0,t1,y0,y1,o={})=>{const[a,b]=at((t0+t1)/2),[wx,wz]=W(mx(a),b);const h=(t1-t0)/2;return phys.add({x:wx,z:wz,hx:hor?h:T2+.02,hz:hor?T2+.02:h,rot,y0,y1,mat:def.brick&&ext?'concrete':'wood',house:id,thin:.18,...o})}
    const occ=base?()=>{}:(t0,t1,y,ch=0)=>{const[a,b]=at((t0+t1)/2),[wx,wz]=W(mx(a),b);w.lf.box(wx,wz,hor?(t1-t0)/2:T2,hor?T2:(t1-t0)/2,rot,y,ch)}
    let cur=0;occ(0,len,2.7);const trimBox=(t0,t1,y0,y1,d=.03,c=trim)=>{const a=at(t0),b=at(t1);let bx=hor?[a[0],a[1]-T2-d,b[0],a[1]+T2+d]:[a[0]-T2-d,a[1],a[0]+T2+d,b[1]];let[p,q,r,s]=bx;if(mir<0)[p,r]=[-r,-p];g.box(p,base+y0,q,r,base+y1,s,'trim',c,{f:'px nx py ny pz nz'})}
    const shutters=(a,b,y0,y1,side=1)=>{const sc=S(def.shutter);for(const[q0,q1]of[[a-.5,a-.1],[b+.1,b+.5]])St.att(wl,q0,q1,y0,y1,()=>{let[p,r]=[at(q0)[0],at(q1)[0]];if(mir<0)[p,r]=[-r,-p];g.box(p,base+y0-.05,z0+T2,r,base+y1+.05,z0+T2+.045,'garage',sc)})}
    const frame=(n,a,b,y0,y1,ww,c)=>own(n,()=>{trimBox(a-.09,a,y0-.09,y1+.09);trimBox(b,b+.09,y0-.09,y1+.09);trimBox(a-.09,b+.09,y1,y1+.09,.035);trimBox(a-.14,b+.14,y0-.09,y0,.07);if(ww>1.2)trimBox(c-.02,c+.02,y0,y1,-.05);trimBox(a,b,(y0+y1)/2-.018,(y0+y1)/2+.018,-.05)})
    for(const[c,ww,ty]of[...ops].sort((a,b)=>a[0]-b[0])){const a=c-ww/2,b=c+ww/2;seg(cur,a,0,H);cur=b;const[ox,oz]=at(c),[wx,wz]=W(mx(ox),oz);const wr=rot+(hor?0:Math.PI/2)
      if(ty==='win'&&base){const y0=.77,y1=2,q=z0>0?1:-1;seg(a,b,0,y0);seg(a,b,y1,H);const[gx,gz]=W(mx(ox),z0+q*(T2+.02));const v={x:gx,z:gz,rot,w:ww,y0:base+y0,y1:base+y1,upper:true,house:id,type:'window',lit:R()<.35&&def.lit};w.glass.add(v);const n=St.open(wl,a,b,y0,y1,v);frame(n,a,b,y0,y1,ww,c);if(def.shutter&&q>0)shutters(a,b,y0,y1)}
      else if(ty==='win'){const y0=.85,y1=2.08;seg(a,b,0,y0);seg(a,b,y1,H);occ(a,b,1,2);
        const cb=col(a,b,y0,y1,{mat:'glass',nav:14,thin:.02,climb:true});const win={type:'window',house:id,x:wx,z:wz,rot:wr,w:ww,y0,y1,col:cb,broken:false,boards:0,hp:1,ext:ext===1};cb.ref=win;w.glass.add(win);house.windows.push(win);w.windows.push(win);win.node=St.open(wl,a,b,y0,y1,win);frame(win.node,a,b,y0,y1,ww,c);if(ext===1&&def.shutter&&Math.abs(z0-P.d/2)<.01&&ww<2.1)shutters(a,b,y0,y1)}
      else if(ty==='arch'){seg(a,b,2.2,H);occ(a,b,-1);occ(a,b,1,2);const n=St.open(wl,a,b,FY,2.2,{arch:true});own(n,()=>{trimBox(a-.08,a,FY,2.28);trimBox(b,b+.08,FY,2.28);trimBox(a-.08,b+.08,2.2,2.28,.035)})}
      else if(ty==='garage'){seg(a,b,2.2,H);const open=def.garageOpen?1:0;const d={type:'garage',house:id,x:wx,z:wz,rot:wr,w:ww,open,t:open,hp:260};d.node=St.open(wl,a,b,0,2.2,d);d.node.hp0=d.node.hp=130;own(d.node,()=>{trimBox(a-.1,a,0,2.3);trimBox(b,b+.1,0,2.3);trimBox(a-.1,b+.1,2.2,2.32,.035)});if(!open){d.col=col(a,b,0,2.2,{nav:40,mat:'metal',ref:d,thin:.05})}else{occ(a,b,-1)}w.doors.push(d);house.doors.push(d);d.occ=()=>occ(a,b,-1)}
      else{const sl=ty==='slide';seg(a,b,2.1,H)
        const hx=at(a),[qx,qz]=W(mx(hx[0]),hx[1]);const open=ext?0:R()<.7?1:0;const dr={type:sl?'slide':'door',house:id,ext:ext===1,x:wx,z:wz,hx:qx,hz:qz,rot:wr,w:ww,mir:hor?mir:1,open,t:open?1:0,hp:sl?20:90,locked:false,swing:R()<.5?1:-1,col0:()=>col(a,b,0,2.1,{nav:sl?10:16,mat:sl?'glass':'wood',thin:.05}),occC:()=>occ(a,b,2.7),occO:()=>{occ(a,b,-1);occ(a,b,1,2)}}
        dr.node=St.open(wl,a,b,0,2.1,dr);own(dr.node,()=>{trimBox(a-.09,a,0,2.19);trimBox(b,b+.09,0,2.19);trimBox(a-.09,b+.09,2.1,2.19,.035)})
        if(sl){occ(a,b,-1);dr.occC=()=>{};dr.occO=()=>{}}if(!open){dr.col=dr.col0();dr.col.ref=dr;if(!sl)dr.occC()}else dr.occO();w.doors.push(dr);house.doors.push(dr)}
    }
    seg(cur,len,0,H)
    // baseboards read well from above
    {const f=base?0:FY,base_=(a,b)=>{const n=Math.max(1,Math.round((b-a)/1.1));for(let i=0;i<n;i++){const p=a+(b-a)*i/n,q=a+(b-a)*(i+1)/n;if(q-p>.03)St.att(wl,p,q,f,f+.1,()=>trimBox(p,q,f,f+.1,.012,mul(trim,.8)))}};let c2=0;for(const[c,ww,ty]of[...ops].filter(o=>o[2]!=='win').sort((a,b)=>a[0]-b[0])){base_(c2,c-ww/2-.09);c2=c+ww/2+.09}base_(c2,len)}
  }}
  build(P.walls,0,H1,skin)
  // ---- ceilings: insulation and joists above a single storey, a bedroom floor above the ground floor of a tall one
  const plaster={lay:'plaster',col:[.62,.61,.58]},torn={lay:'trim',col:[.50,.42,.32]}
  for(const r of P.rooms){let[a,b,c,d]=r.r;if(mir<0)[a,c]=[-c,-a];const up=floors>1&&r.n!=='garage',th=up?.115:.05,top=up?2.98:2.83;St.sheet(CEIL,[a,top-th,d],[1,0,0],[0,0,-1],c-a,d-b,1.3,1.3,()=>({th,F:up?{lay:r.n==='living'?'carpet':'woodfloor',col:r.n==='living'?S(def.carpet||0xa89c8c):[.42,.34,.27]}:{lay:'carpet',col:[.40,.29,.27]},B:plaster,E:torn,hp:up?95:46,kg:up?42:16,flam:.8})).flat().forEach(n=>{if(up)return;own(n,()=>{for(const z of[-.42,.2]){const x0=n.c[0]+n.bx[0],x1=n.c[0]+n.bx[1];g.box(x0,2.83,n.c[2]+z-.022,x1,2.97,n.c[2]+z+.022,'deck',[.62,.50,.36],{f:'px nx py pz nz'})}})})}
  // ---- upper storey, with real rooms in it
  if(floors>1){const[a,b,c,d]=P.roofs[0].r,sk=lay==='brick'?{lay:'siding',col:S(0xb5ad9c)}:skin
    // belt course in pieces, each held by the plate beneath it
    for(const wl of St.walls)if(wl.ext&&(wl.hor?wl.z0===b||wl.z0===d:wl.x0===a||wl.x0===c))for(const q of wl.segs)for(const k of q.N){const n=k[k.length-1],h=wl.hor,e=T2+.02,x=h?[n.c[0]+n.bx[0],n.c[0]+n.bx[1]]:[n.c[0]-e,n.c[0]+e],z=h?[n.c[2]-e,n.c[2]+e]:[n.c[2]+n.bx[0],n.c[2]+n.bx[1]];own(n,()=>g.box(x[0],H1-.02,z[0],x[1],2.985,z[1],'trim',trim,{f:'px nx py pz nz'}))}
    const T=(a,b)=>[a,b,'win'];build([[a,d,c,d,1,[T(1.5,1.1),T(4.2,1.1),T(7.7,1.1),T(10,1.1)]],[a,b,c,b,1,[T(1.7,1.2),T(5.5,1.2),T(9.1,1.2)]],[a,b,a,d,1,[]],[c,b,c,d,1,[]],[-3.2,b,-3.2,d,0,[[2.5,.95,'door0'],[6.6,.95,'door0']]],[a,0,-3.2,0,0,[]]].map(l=>[...l.slice(0,5),l[5].map(o=>o[2]==='door0'?[o[0],o[1],'arch']:o)]),2.98,2.5,sk)}
  // ---- roofs
  const thr=.14;for(const[ri,r]of P.roofs.entries()){let[a,b,c,d]=r.r;if(mir<0)[a,c]=[-c,-a];const ax=r.ax==='x',o=.45,y=r.y,half=ax?(d-b)/2:(c-a)/2,hh=half*r.p,vc=ax?(b+d)/2:(a+c)/2,u0=(ax?a:b)-o,u1=(ax?c:d)+o,L=Math.hypot(1,r.p),cs=1/L,sn=r.p/L,SL=(half+o)*L,th=thr*cs/2,Rf=p=>ax?p:[p[2],p[1],p[0]],fascia=(n,q0,q1)=>own(n,()=>{const A=q0.map((_,i)=>Math.min(q0[i],q1[i])),B=q0.map((_,i)=>Math.max(q0[i],q1[i])),p=Rf(A),q=Rf(B);g.box(p[0],p[1],p[2],q[0],q[1],q[2],'trim',trim,{f:'px nx py ny pz nz'})}),top=[]
    for(const s of[1,-1]){const nrm=Rf([0,cs,sn*s]),ey=Rf([0,sn,-cs*s]),ex=[ey[1]*nrm[2]-ey[2]*nrm[1],ey[2]*nrm[0]-ey[0]*nrm[2],ey[0]*nrm[1]-ey[1]*nrm[0]],dir=ex[ax?0:2],o0=Rf([dir>0?u0:u1,y-o*r.p+thr/2,vc+s*(half+o)])
      const N=St.sheet(ROOF,o0,ex,ey,u1-u0,SL,1.32,1.28,()=>({th,F:{lay:'shingles',col:mul(roofC,s>0?1:.94)},B:{lay:'deck',col:[.34,.27,.20]},E:torn,hp:62,kg:24,flam:.75}));const U=v=>dir>0?u0+v:u1-v
      for(let i=0;i<N.length;i++){const n=N[i][0],e=n.c,uu=[U(n.u+n.p[0][0]),U(n.u+n.p[1][0])],v=vc+s*(half+o);fascia(n,[uu[0],y-o*r.p-.06,v-s*.004],[uu[1],y-o*r.p+thr+.012,v+s*.022]);top.push([uu,N[i][N[i].length-1]])}
      // rake boards follow the slope, one per plate at each end
      for(const[row,u,q]of[[N[0],U(0),-dir],[N[N.length-1],U(u1-u0),dir]])for(const n of row)own(n,()=>{const pt=k=>{const w=(n.v+k)*cs,v=vc+s*(half+o-w),yy=y-o*r.p+(n.v+k)*sn;return[v,yy]},[v0,y0]=pt(n.bx[2]),[v1,y1]=pt(n.bx[3]),x=u+q*.012,Q=[[x,y0-.06,v0],[x,y1-.06,v1],[x,y1+thr+.01,v1],[x,y0+thr+.01,v0]].map(Rf),e=(Q[1][ax?2:0]-Q[0][ax?2:0])*(ax?-1:1)*q>0;e?g.quad(Q[0],Q[1],Q[2],Q[3],'trim',trim):g.quad(Q[1],Q[0],Q[3],Q[2],'trim',trim)})
      if(ri===0&&s<0){for(const u of[u0+3,u1-4.2]){const vz=vc-half*.45,vy=y+hh+thr-half*.45*r.p,[vx,,vvz]=Rf([u,0,vz]);let bn=null,bd=1e9;for(const n of N.flat()){const dd=Math.hypot(n.c[0]-vx,n.c[2]-vvz);if(dd<bd){bd=dd;bn=n}}own(bn,()=>g.cyl(vx,vvz,vy-.1,vy+.42,.07,.07,'trim',[.12,.12,.12],8))}}}
    // ridge cap
    for(const[uu,n]of top.slice(0,top.length/2))own(n,()=>{const p=Rf([Math.min(...uu),y+hh+thr-.03,vc-.1]),q=Rf([Math.max(...uu),y+hh+thr+.05,vc+.1]);g.box(p[0],p[1],p[2],q[0],q[1],q[2],'shingles',mul(roofC,.8))})
    // gable ends
    const g0=ax?a:b,g1=ax?c:d,gs={lay:'siding',col:def.brick?S(0xb5ad9c):sid},M=2*Math.max(2,Math.round(half/1.05));for(const[u,s]of[[g0-T2+.03,-1],[g1+T2-.03,1]]){const ez=Rf([s,0,0]),ey=[0,1,0],ex=[ez[2],0,-ez[0]],dir=ex[ax?2:0],w0=-half,row=[];for(let i=0;i<M;i++){const x0=w0+2*half*i/M,x1=w0+2*half*(i+1)/M,h0=(half-Math.abs(x0))*r.p,h1=(half-Math.abs(x1))*r.p,pts=[[x0,0],[x1,0]];if(h1>.05)pts.push([x1,h1]);if(h0>.05)pts.push([x0,h0]);const cx=(x0+x1)/2,cy=Math.max(h0,h1)*.45,n=St.plate({k:GABLE,c:Rf([u,y-.04+cy,vc+cx*dir]),ex,ey,p:pts.map(p=>[p[0]-cx,p[1]-cy]),th:.03,F:gs,B:{lay:'deck',col:[.34,.27,.20]},E:torn,u:cx,v:cy,hp:52,kg:17,flam:.9});row.push(n);if(i===M/2-1)own(n,()=>{const vy=y+hh*.38,x=u+s*.036,A=[[x,vy,vc-.28],[x,vy,vc+.28],[x,vy+.5,vc+.28],[x,vy+.5,vc-.28]].map(Rf);s*(ax?-1:1)>0?g.quad(A[0],A[1],A[2],A[3],'garage',mul(trim,.6)):g.quad(A[1],A[0],A[3],A[2],'garage',mul(trim,.6))})}
      row.forEach((n,i)=>{n.nb=n.p.length===4?[null,row[i+1]||null,null,row[i-1]||null]:[null,null,null,null]})}}
  // ---- chimney: courses of brick, each standing on the one below
  if(P.chimney){const[a,b]=P.chimney,m=mx(a),top=P.roofs[0].y+P.d/2*P.roofs[0].p+.75,out=Math.abs(a)>P.w/2-.4,y0=out?0:2.9,n=Math.max(2,Math.round((top-y0)/.62)),bk={lay:'brick',col:brick};let prev=null;for(let i=0;i<n;i++){const h=(top-y0)/n,cy=y0+h*(i+.5),nd=St.plate({k:BRICK,c:[m,cy,b],ex:[1,0,0],ey:[0,1,0],p:[[-.45,-h/2],[.45,-h/2],[.45,h/2],[-.45,h/2]],th:.4,F:bk,B:bk,E:bk,vis:[null,bk,i===n-1?bk:null,bk],u:m,v:cy,hp:210,kg:1100,flam:0});if(prev){nd.nb[0]=prev;prev.nb[2]=nd}prev=nd}own(prev,()=>g.box(m-.53,top,b-.48,m+.53,top+.12,b+.48,'sidewalk',[.5,.5,.5]))
    if(out){const[wx,wz]=W(m,b);prev=null;for(const n of St.nodes)if(n.k===BRICK){n.col=phys.add({x:wx,z:wz,hx:.45,hz:.4,rot,y0:0,y1:2.7,mat:'concrete',house:id,ref:{type:'post',s:St,n}});break}}}
  // ---- stairs (scenery)
  if(P.stairs){let[a,b,c,d]=P.stairs;if(mir<0)[a,c]=[-c,-a];const n=12,[wx,wz]=W((a+c)/2,(b+d)/2),nd=St.plate({k:POST,solid:true,c:[(a+c)/2,1.1,(b+d)/2],ex:[1,0,0],ey:[0,1,0],p:[[(a-c)/2,-1],[(c-a)/2,-1],[(c-a)/2,1],[(a-c)/2,1]],th:(d-b)/2,F:null,B:null,E:{lay:'woodfloor',col:[.5,.42,.34]},hp:190,kg:60,flam:.8});own(nd,()=>{for(let i=0;i<n;i++){const z=d-(d-b)*(i/n),z2=d-(d-b)*((i+1)/n),y=FY+.19*(i+1);g.box(a,FY,z2,c,y,z,'woodfloor',[.5,.42,.34],{g:{pz:{lay:'trim',col:trim}}})}});nd.col=phys.add({x:wx,z:wz,hx:Math.abs(c-a)/2,hz:(d-b)/2,rot,y0:0,y1:2.3,mat:'wood',house:id,ref:{type:'post',s:St,n:nd}})}
  // ---- porch: deck, posts that carry its roof, railing
  if(P.porch){let[a,b,c,d]=P.porch;if(mir<0)[a,c]=[-c,-a];g.box(a,0,b,c,FY,d,'deck',S(0xb0a294),{});const tr={lay:'trim',col:trim};for(const px of[a+.12,(a+c)/2,c-.12]){if(c-a<5&&px===(a+c)/2)continue;const[wx,wz]=W(px,d-.13),n=St.plate({k:POST,c:[px,1.35,d-.13],ex:[1,0,0],ey:[0,1,0],p:[[-.07,-1.2],[.07,-1.2],[.07,1.2],[-.07,1.2]],th:.07,F:tr,B:tr,E:tr,vis:[null,tr,tr,tr],hp:40,kg:60,flam:.9});n.col=phys.add({x:wx,z:wz,hx:.08,hz:.08,rot,y0:0,y1:2.5,mat:'wood',thin:.14,ref:{type:'post',s:St,n}})}
    const o=.2,x0=a-o,x1=c+o,yb=3.04,yd=2.46,run=d+o-b,L=Math.hypot(run,yb-yd),sy=(yb-yd)/L,cy=run/L;St.sheet(ROOF,[x0,yd-.03,d+o],[1,0,0],[0,sy,-cy],x1-x0,L,1.4,1.3,(i,j,nu,nv)=>({porch:true,th:.035,F:{lay:'shingles',col:roofC},B:{lay:'trim',col:mul(trim,.5)},E:torn,vis:[j===0?tr:null,i===nu-1?tr:null,null,i===0?tr:null],hp:34,kg:16,flam:.9}))
    // railing
    const f=mx(P.front[0]);for(const[p,q]of[[a+.1,f-.75],[f+.75,c-.1]])if(q-p>.5){const n=St.plate({k:RAIL,c:[(p+q)/2,FY+.855,d-.13],ex:[1,0,0],ey:[0,1,0],p:[[(p-q)/2,-.035],[(q-p)/2,-.035],[(q-p)/2,.035],[(p-q)/2,.035]],th:.04,F:tr,B:tr,E:tr,vis:[tr,tr,tr,tr],hp:22,kg:60,flam:.9});own(n,()=>{for(let x=p+.1;x<q;x+=.16)g.box(x-.015,FY,d-.145,x+.015,FY+.83,d-.115,'trim',trim,{f:'px nx pz nz'})});const[wx,wz]=W((p+q)/2,d-.13);n.col=phys.add({x:wx,z:wz,hx:(q-p)/2,hz:.06,rot,y0:0,y1:1.05,mat:'wood',shot:false,ref:{type:'post',s:St,n}})}
    const[lx,lz]=W(mx(P.front[0])+.8*mir,b+.35);house.porch=w.lf.add({x:lx,y:2.15,z:lz,r:1,g:.66,b:.34,i:def.porchOff?0:4.2,range:9,kind:'porch',house:id})
    const fx=mx(P.front[0])+.8*mir;let ln=null;for(const wl of St.walls)if(wl.ext&&!wl.base&&wl.hor&&Math.abs(wl.z0-b)<.1)for(const q of wl.segs)for(const cc of q.N)for(const n of cc)if(Math.abs(n.c[0]-fx)<.45&&n.c[1]>1.8)ln=ln||n;own(ln,()=>g.box(fx-.07,1.95,b+T2,fx+.07,2.2,b+T2+.13,'trim',def.porchOff?[.3,.25,.2]:[6,3.6,1.7]));house.porchN=ln}
  St.finish()
  // ---- upstairs furniture, only drawn once something has opened the roof
  if(floors>1)for(const[n,x,z,r]of[['bed_double',-6.6,3.5,Math.PI],['nightstand',-8,4.3,Math.PI],['dresser',-3.7,2.9,-1.571],['bookshelf',-8.1,1,1.571],['bed_single',-7.6,-3.5,0],['desk',-5,-4.2,0],['dining_chair',-5,-3.4,Math.PI],['bathtub',1.6,-3.6,1.571],['toilet',-1.6,-4.2,0],['bed_double',.6,3.4,Math.PI],['armchair',-2.3,.9,.8],['floor_lamp',2,1.6,0]]){const[wx,wz]=W(mx(x),z);w.props.add(n,wx,2.98,wz,rot+(mir<0?-r:r),{house:id,indoor:true,upper:true,phys:false})}
  // ---- furniture
  for(const[n,x,z,r]of P.furn){const[wx,wz]=W(mx(x),z);w.props.add(n,wx,FY,wz,rot+(mir<0?-r:r),{house:id,indoor:true})}
  for(const[x,z]of P.loot){const[wx,wz]=W(mx(x),z);house.loot.push({x:wx,z:wz})}
  house.inside=(x,z,m=0)=>{const dx=x-X,dz=z-Z,u=(dx*co-dz*si)*mir,v=dx*si+dz*co;for(const r of P.rooms){const[a,b,c,d]=r.r;if(u>a-m&&u<c+m&&v>b-m&&v<d+m)return r}return null}
  return house
}
