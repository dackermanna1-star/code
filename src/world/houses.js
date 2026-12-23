// Floor plans and the generator that turns them into walls, roofs, floors, openings and furniture positions.
// Local frame: x across the front, z toward the street (front = +z), metres.
import {hex,mul,rng} from './geo.js'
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
  furn:[['sofa_a',-1,.35,0],['coffee_table',-1,1.75,0],['tv',-1,4.3,Math.PI],['armchair_b',-2.9,2.6,1.2],['bookshelf',-3.35,.7,1.571],['floor_lamp',1.3,.15,0],['potted_plant',2.4,.1,0],['dining_table',-1.9,-2.4,0],['dining_chair',-2.7,-2.4,1.571],['dining_chair',-1.1,-2.4,-1.571],['dining_chair',-1.9,-3.25,0],['fridge',2.45,-4.55,0],['stove',1.7,-4.62,0],['kitchen_counter',.6,-4.65,0],
   ['bed_double',-6.6,3.7,Math.PI],['nightstand',-8.1,4.6,Math.PI],['dresser',-4.5,1.6,0],['bathtub',-7.6,-.7,1.571],['toilet',-5.4,-.85,0],['bed_single',-7.9,-3.9,0],['desk',-5.2,-4.55,0],['football',-5.4,-2.6,.4],['washer',3.4,-4.55,0],['washer',4.15,-4.55,0],['ladder',8.2,-2.4,-1.571],
   ['tool_chest',8.05,-.4,-1.571],['garage_shelf',8.2,2.2,-1.571],['toolbox',7.7,.9,.3],['jerrycan',3.3,-.5,.4],['cardboard_box',3.35,1.2,.2],['cardboard_box',3.4,1.9,-.3],['bicycle',3.35,3.4,.1]],
  loot:[[2.45,-4.2],[-5,1.9],[-5.2,-4.1],[7.7,-.3],[-3.1,.7]]},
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
   [1.2,0,1.2,4.7,0,[[1.6,.95,'door']]],[-6,0,1.8,0,0,[[3.2,1.6,'arch'],[7.15,.85,'door']]],[-.6,-4.7,-.6,0,0,[]],[1.8,-4.7,1.8,.5,0,[]],[1.2,.5,6,.5,0,[[1.6,.95,'door']]]],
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
  const wallCol=(x,z)=>{for(const r of P.rooms){const[a,b,c,d]=r.r;if(x>a&&x<c&&z>b&&z<d)return mul(S(r.w),1.15)}return null}
  // ---- walls
  for(const[x0,z0,x1,z1,ext,ops]of P.walls){
    const hor=z0===z1,len=hor?x1-x0:z1-z0,mid=hor?[(x0+x1)/2,z0]:[x0,(z0+z1)/2];
    const at=t=>hor?[x0+t,z0]:[x0,z0+t]
    const side=(t,s)=>{const[a,b]=at(t);return hor?wallCol(a,b+s*.4):wallCol(a+s*.4,b)}
    const seg=(t0,t1,y0,y1,top)=>{if(t1-t0<.01||y1-y0<.01)return;const tm=(t0+t1)/2,A=side(tm,1),B_=side(tm,-1);let a=at(t0),b=at(t1);let bx=hor?[a[0],a[1]-T2,b[0],a[1]+T2]:[a[0]-T2,a[1],a[0]+T2,b[1]];if(t0===0||t0<.02){if(hor)bx[0]-=ext?T2:0;else bx[1]-=ext?T2:0}if(Math.abs(t1-len)<.02){if(hor)bx[2]+=ext?T2:0;else bx[3]+=ext?T2:0}
      let[p,q,r,s]=bx,m=[A,B_];if(mir<0)[p,r]=[-r,-p];const fc=(c)=>c?{lay:'plaster',col:c}:{lay,col:sidC};const F=hor?{pz:fc(m[0]),nz:fc(m[1]),px:fc(null),nx:fc(null)}:mir>0?{px:fc(m[0]),nx:fc(m[1]),pz:fc(null),nz:fc(null)}:{nx:fc(m[0]),px:fc(m[1]),pz:fc(null),nz:fc(null)}
      if(!ext)for(const k in F)if(F[k].lay!=='plaster')F[k]={lay:'plaster',col:A||B_||[.5,.5,.5]}
      g.box(p,y0,q,r,y1,s,'plaster',[.5,.5,.5],{g:F,f:'px nx py ny pz nz'})}
    const col=(t0,t1,y0,y1,o={})=>{const[a,b]=at((t0+t1)/2),[wx,wz]=W(mx(a),b);const h=(t1-t0)/2;return phys.add({x:wx,z:wz,hx:hor?h:T2+.02,hz:hor?T2+.02:h,rot,y0,y1,mat:def.brick&&ext?'concrete':'wood',house:id,thin:.18,...o})}
    const occ=(t0,t1,y,ch=0)=>{const[a,b]=at((t0+t1)/2),[wx,wz]=W(mx(a),b);w.lf.box(wx,wz,hor?(t1-t0)/2:T2,hor?T2:(t1-t0)/2,rot,y,ch)}
    let cur=0;occ(0,len,2.7);const trimBox=(t0,t1,y0,y1,d=.03,c=trim)=>{const a=at(t0),b=at(t1);let bx=hor?[a[0],a[1]-T2-d,b[0],a[1]+T2+d]:[a[0]-T2-d,a[1],a[0]+T2+d,b[1]];let[p,q,r,s]=bx;if(mir<0)[p,r]=[-r,-p];g.box(p,y0,q,r,y1,s,'trim',c,{f:'px nx py ny pz nz'})}
    for(const[c,ww,ty]of[...ops].sort((a,b)=>a[0]-b[0])){const a=c-ww/2,b=c+ww/2;seg(cur,a,0,H1);col(cur,a,0,H1);cur=b;const[ox,oz]=at(c),[wx,wz]=W(mx(ox),oz);const wr=rot+(hor?0:Math.PI/2)
      if(ty==='win'){const y0=.85,y1=2.08;seg(a,b,0,y0);seg(a,b,y1,H1);col(a,b,0,y0);col(a,b,y1,H1);occ(a,b,1,2);trimBox(a-.09,a,y0-.09,y1+.09);trimBox(b,b+.09,y0-.09,y1+.09);trimBox(a-.09,b+.09,y1,y1+.09,.035);trimBox(a-.14,b+.14,y0-.09,y0,.07);if(ww>1.2)trimBox(c-.02,c+.02,y0,y1,-.05);trimBox(a,b,(y0+y1)/2-.018,(y0+y1)/2+.018,-.05)
        // shutters
        if(ext===1&&def.shutter&&Math.abs(z0-P.d/2)<.01&&ww<2.1){const sc=S(def.shutter),o=(q0,q1)=>{let[p,r]=[at(q0)[0],at(q1)[0]];if(mir<0)[p,r]=[-r,-p];g.box(p,y0-.05,z0+T2,r,y1+.05,z0+T2+.045,'garage',sc)};o(a-.5,a-.1);o(b+.1,b+.5)}
        const cb=col(a,b,y0,y1,{mat:'glass',nav:14,thin:.02,climb:true});const win={type:'window',house:id,x:wx,z:wz,rot:wr,w:ww,y0,y1,col:cb,broken:false,boards:0,hp:1,ext:ext===1};cb.ref=win;w.glass.add(win);house.windows.push(win);w.windows.push(win)}
      else if(ty==='arch'){seg(a,b,2.2,H1);col(a,b,2.2,H1);occ(a,b,-1);occ(a,b,1,2);trimBox(a-.08,a,FY,2.28);trimBox(b,b+.08,FY,2.28);trimBox(a-.08,b+.08,2.2,2.28,.035)}
      else if(ty==='garage'){seg(a,b,2.2,H1);col(a,b,2.2,H1);trimBox(a-.1,a,0,2.3);trimBox(b,b+.1,0,2.3);trimBox(a-.1,b+.1,2.2,2.32,.035);const open=def.garageOpen?1:0;const d={type:'garage',house:id,x:wx,z:wz,rot:wr,w:ww,open,t:open,hp:260};if(!open){d.col=col(a,b,0,2.2,{nav:40,mat:'metal',ref:d,thin:.05})}else{occ(a,b,-1)}w.doors.push(d);house.doors.push(d);d.occ=()=>occ(a,b,-1)}
      else{const sl=ty==='slide';seg(a,b,2.1,H1);col(a,b,2.1,H1);trimBox(a-.09,a,0,2.19);trimBox(b,b+.09,0,2.19);trimBox(a-.09,b+.09,2.1,2.19,.035)
        const hx=at(a),[qx,qz]=W(mx(hx[0]),hx[1]);const open=ext?0:R()<.7?1:0;const dr={type:sl?'slide':'door',house:id,ext:ext===1,x:wx,z:wz,hx:qx,hz:qz,rot:wr,w:ww,mir:hor?mir:1,open,t:open?1:0,hp:sl?20:90,locked:false,swing:R()<.5?1:-1,col0:()=>col(a,b,0,2.1,{nav:sl?10:16,mat:sl?'glass':'wood',thin:.05}),occC:()=>occ(a,b,2.7),occO:()=>{occ(a,b,-1);occ(a,b,1,2)}}
        if(sl){occ(a,b,-1);dr.occC=()=>{};dr.occO=()=>{}}if(!open){dr.col=dr.col0();dr.col.ref=dr;if(!sl)dr.occC()}else dr.occO();w.doors.push(dr);house.doors.push(dr)}
    }
    seg(cur,len,0,H1);col(cur,len,0,H1);
    // baseboards read well from above
    if(1){let c2=0;for(const[c,ww,ty]of[...ops].filter(o=>o[2]!=='win').sort((a,b)=>a[0]-b[0])){trimBox(c2,c-ww/2-.09,FY,FY+.1,.012,mul(trim,.8));c2=c+ww/2+.09}trimBox(c2,len,FY,FY+.1,.012,mul(trim,.8))}
  }
  // ---- upper storey shell
  const box2=(a,b,c,d,y0,y1,L,C)=>{if(mir<0)[a,c]=[-c,-a];g.box(a,y0,b,c,y1,d,L,C,{f:'px nx pz nz'})}
  if(floors>1){const[a,b,c,d]=P.roofs[0].r;box2(a-.1,b-.1,c+.1,d+.1,H1,H1+.26,'trim',trim);box2(a-T2,b-T2,c+T2,d+T2,H1+.2,upH+.1,lay==='brick'?'siding':lay,def.brick?S(0xb5ad9c):sid)
    const up=(xx,zz,n,ww)=>{const f=n;const y0=3.75,y1=4.98;let m=mx(xx);const q=f==='z'?1:-1;const zf=zz+q*T2;g.box(m-ww/2-.1,y0-.1,Math.min(zf,zf+q*.05),m+ww/2+.1,y1+.1,Math.max(zf,zf+q*.05),'trim',trim,{f:'px nx py pz nz'});const[wx,wz]=W(m,zf+q*.055);w.glass.add({x:wx,z:wz,rot:rot,w:ww,y0,y1,upper:true,house:id,lit:R()<.35&&def.lit})
      if(def.shutter&&q>0){const sc=S(def.shutter);for(const s of[-1,1])g.box(m+s*(ww/2+.32)-.2,y0-.06,zf,m+s*(ww/2+.32)+.2,y1+.06,zf+.05,'garage',sc)}};for(const u of[-7,-4.3,-.8,1.5])up(u,d,'z',1.1);for(const u of[-6.8,-3,.6])up(u,b,'n',1.2)}
  // ---- roofs
  for(const[ri,r]of P.roofs.entries()){let[a,b,c,d]=r.r;if(mir<0)[a,c]=[-c,-a];const o=.45,y=r.y,cx=(a+c)/2,cz=(b+d)/2,half=r.ax==='x'?(d-b)/2:(c-a)/2,hh=half*r.p,tc=mul(roofC,1),ey=y-o*r.p,th=.14
    const Rf=(p)=>r.ax==='x'?p:[p[2],p[1],p[0]];const u0=(r.ax==='x'?a:b)-o,u1=(r.ax==='x'?c:d)+o,v0=(r.ax==='x'?b:a)-o,v1=(r.ax==='x'?d:c)+o,vc=r.ax==='x'?cz:cx,yr=y+hh
    const Q=(p,q,s,t,L,C,uv)=>{const A=[p,q,s,t].map(Rf);if(r.ax==='x')g.quad(A[0],A[1],A[2],A[3],L,C,uv);else g.quad(A[1],A[0],A[3],A[2],L,C,uv&&[uv[2],uv[3],uv[0],uv[1],uv[6],uv[7],uv[4],uv[5]])}
    const sl=Math.hypot(half+o,hh+o*r.p)/2.4,ul=(u1-u0)/2.4
    Q([u0,ey+th,v1],[u1,ey+th,v1],[u1,yr+th,vc],[u0,yr+th,vc],'shingles',tc,[0,sl,ul,sl,ul,0,0,0]);Q([u1,ey+th,v0],[u0,ey+th,v0],[u0,yr+th,vc],[u1,yr+th,vc],'shingles',mul(tc,.94),[0,sl,ul,sl,ul,0,0,0])
    Q([u0,ey,v0],[u1,ey,v0],[u1,yr,vc],[u0,yr,vc],'trim',mul(trim,.4));Q([u1,ey,v1],[u0,ey,v1],[u0,yr,vc],[u1,yr,vc],'trim',mul(trim,.4))
    const fa=(z,s)=>s>0?Q([u0,ey-.06,z],[u1,ey-.06,z],[u1,ey+th,z],[u0,ey+th,z],'trim',trim):Q([u1,ey-.06,z],[u0,ey-.06,z],[u0,ey+th,z],[u1,ey+th,z],'trim',trim);fa(v1,1);fa(v0,-1)
    for(const[u,s]of[[u0,-1],[u1,1]])for(const[v,q]of[[v1,1],[v0,-1]]){const A=[u,ey-.06,v],B_=[u,yr-.06,vc],C=[u,yr+th,vc],D=[u,ey+th,v];s*q>0?Q(A,B_,C,D,'trim',trim):Q(B_,A,D,C,'trim',trim)}
    // gable triangles
    const g0=r.ax==='x'?a:b,g1=r.ax==='x'?c:d,w0=r.ax==='x'?b:a,w1=r.ax==='x'?d:c;for(const[u,s]of[[g0-T2,-1],[g1+T2,1]]){const p=[u,y-.05,w0],q=[u,y-.05,w1],t=[u,yr-.02,vc];const uv=[w0/1.6,0,w1/1.6,0,vc/1.6,-hh/1.6];const ord=(s>0)!==(r.ax!=='x');const A=(ord?[q,p,t]:[p,q,t]).map(Rf);const U_=ord?[uv[2],uv[3],uv[0],uv[1],uv[4],uv[5]]:uv;g.tri(A[0],A[1],A[2],'siding',def.brick?S(0xb5ad9c):sid,U_);
      const vb=[[u+s*.03,y+hh*.38,vc-.28],[u+s*.03,y+hh*.38,vc+.28],[u+s*.03,y+hh*.38+.5,vc+.28],[u+s*.03,y+hh*.38+.5,vc-.28]].map(Rf);ord?g.quad(vb[1],vb[0],vb[3],vb[2],'garage',mul(trim,.6)):g.quad(vb[0],vb[1],vb[2],vb[3],'garage',mul(trim,.6))}
    // ridge cap + vents
    {const m=r.ax==='x';const q=m?[u0,yr+th-.03,vc-.1,u1,yr+th+.05,vc+.1]:[vc-.1,yr+th-.03,u0,vc+.1,yr+th+.05,u1];g.box(...q,'shingles',mul(tc,.8))}
    if(ri===0){const vz=vc-half*.45,vy=yr+th-half*.45*r.p;for(const u of[u0+3,u1-4.2]){const[vx,,vvz]=Rf([u,0,vz]);g.cyl(vx,vvz,vy-.1,vy+.42,.07,.07,'trim',[.12,.12,.12],8)}const[bx,,bz]=Rf([cx+1.2,0,vz]);g.box(bx-.22,vy-.05,bz-.22,bx+.22,vy+.24,bz+.22,'trim',[.09,.09,.09])}}
  if(P.chimney){const[a,b]=P.chimney,m=mx(a),top=P.roofs[0].y+P.d/2*P.roofs[0].p+.75;g.box(m-.45,H1,b-.4,m+.45,top,b+.4,'brick',brick);g.box(m-.53,top,b-.48,m+.53,top+.12,b+.48,'sidewalk',[.5,.5,.5]);if(Math.abs(a)>P.w/2-.4)g.box(m-.45,0,b-.4,m+.45,H1,b+.4,'brick',brick)}
  // ---- stairs (scenery)
  if(P.stairs){let[a,b,c,d]=P.stairs;if(mir<0)[a,c]=[-c,-a];const n=12;for(let i=0;i<n;i++){const z=d-(d-b)*(i/n),z2=d-(d-b)*((i+1)/n),y=FY+.19*(i+1);g.box(a,FY,z2,c,y,z,'woodfloor',[.5,.42,.34],{g:{pz:{lay:'trim',col:trim}}})}const[wx,wz]=W((a+c)/2,(b+d)/2);phys.add({x:wx,z:wz,hx:Math.abs(c-a)/2,hz:(d-b)/2,rot,y0:0,y1:2.3,mat:'wood',house:id})}
  // ---- porch
  if(P.porch){let[a,b,c,d]=P.porch;if(mir<0)[a,c]=[-c,-a];g.box(a,0,b,c,FY,d,'deck',S(0xb0a294),{});for(const px of[a+.12,(a+c)/2,c-.12]){if(c-a<5&&px===(a+c)/2)continue;g.box(px-.07,FY,d-.2,px+.07,2.55,d-.06,'trim',trim);const[wx,wz]=W(px,d-.13);phys.add({x:wx,z:wz,hx:.08,hz:.08,rot,y0:0,y1:2.5,mat:'wood',thin:.14})}
    const o=.2,y1=2.62,y0=2.36;g.quad([a-o,y0+.1,d+o],[c+o,y0+.1,d+o],[c+o,y1+.42,b],[a-o,y1+.42,b],'shingles',mul(roofC,1));g.quad([a-o,y0,b],[c+o,y0,b],[c+o,y0,d+o],[a-o,y0,d+o],'trim',mul(trim,.5));g.quad([a-o,y0,d+o],[c+o,y0,d+o],[c+o,y0+.1,d+o],[a-o,y0+.1,d+o],'trim',trim);for(const[x,s]of[[a-o,-1],[c+o,1]]){const A=[x,y0,b],B_=[x,y0,d+o],C=[x,y0+.1,d+o],D=[x,y1+.42,b];s<0?g.quad(A,B_,C,D,'trim',trim):g.quad(B_,A,D,C,'trim',trim)}
    // railing
    const f=mx(P.front[0]);for(const[p,q]of[[a+.1,f-.75],[f+.75,c-.1]])if(q-p>.5){g.box(p,FY+.82,d-.17,q,FY+.89,d-.09,'trim',trim,{f:'px nx py ny pz nz'});for(let x=p+.1;x<q;x+=.16)g.box(x-.015,FY,d-.145,x+.015,FY+.83,d-.115,'trim',trim,{f:'px nx pz nz'});const[wx,wz]=W((p+q)/2,d-.13);phys.add({x:wx,z:wz,hx:(q-p)/2,hz:.06,rot,y0:0,y1:1.05,mat:'wood',shot:false})}
    const[lx,lz]=W(mx(P.front[0])+.8*mir,b+.35);house.porch=w.lf.add({x:lx,y:2.15,z:lz,r:1,g:.66,b:.34,i:def.porchOff?0:4.2,range:9,kind:'porch',house:id})
    g.box(mx(P.front[0])+.8*mir-.07,1.95,b+T2,mx(P.front[0])+.8*mir+.07,2.2,b+T2+.13,'trim',def.porchOff?[.3,.25,.2]:[6,3.6,1.7])}
  // foundation strip
  // ---- furniture
  for(const[n,x,z,r]of P.furn){const[wx,wz]=W(mx(x),z);w.props.add(n,wx,FY,wz,rot+(mir<0?-r:r),{house:id,indoor:true})}
  for(const[x,z]of P.loot){const[wx,wz]=W(mx(x),z);house.loot.push({x:wx,z:wz})}
  house.inside=(x,z,m=0)=>{const dx=x-X,dz=z-Z,u=(dx*co-dz*si)*mir,v=dx*si+dz*co;for(const r of P.rooms){const[a,b,c,d]=r.r;if(u>a-m&&u<c+m&&v>b-m&&v<d+m)return r}return null}
  return house
}
