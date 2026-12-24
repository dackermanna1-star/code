// How hands work a weapon. Every reload is a short piece of choreography: where the left hand goes, what the gun does
// meanwhile, how the rest of the body helps, and what makes a noise when. Times run from 0 to 1. Nothing here moves in
// straight lines between stops: hands swing through on curves and only come to rest where they touch something.
import * as THREE from 'three'
const cl=(x,a,b)=>x<a?a:x>b?b:x
// slope at b that never overshoots a, b, c
const slope=(a,b,c,ta,tb,tc)=>{const d0=(b-a)/(tb-ta||1),d1=(c-b)/(tc-tb||1);if(d0*d1<=0)return 0;const w0=2*(tc-tb)+(tb-ta),w1=(tc-tb)+2*(tb-ta);return(w0+w1)/(w0/d0+w1/d1)}
const cub=(p,q,m,n,h,u)=>{const v=u*u,w=v*u;return p*(2*w-3*v+1)+m*h*(w-2*v+u)+q*(3*v-2*w)+n*h*(w-v)}
const seg=(K,t)=>{let i=0;while(i<K.length-2&&t>=K[i+1][0])i++;return i}
// keys [t, v1, v2, ...] -> values at t
export function track(K,t,o){const i=seg(K,t),a=K[Math.max(0,i-1)],b=K[i],c=K[i+1],d=K[Math.min(K.length-1,i+2)],h=c[0]-b[0],u=cl((t-b[0])/h,0,1);for(let n=1;n<b.length;n++)o[n-1]=cub(b[n],c[n],i?slope(a[n],b[n],c[n],a[0],b[0],c[0]):0,c===d?0:slope(b[n],c[n],d[n],b[0],c[0],d[0]),h,u);return o}
// the hand's path: keys [t, space, x, y, z, grip, stop]; at() turns a key into a place in the world right now
export function path(K,t,at){const i=seg(K,t),b=K[i],c=K[i+1],h=c[0]-b[0],u=cl((t-b[0])/h,0,1),B=at(b),C=at(c),A=i&&!b[6]?at(K[i-1]):null,D=i<K.length-2&&!c[6]?at(K[i+2]):null,p=[0,1,2].map(n=>cub(B[n],C[n],A?slope(A[n],B[n],C[n],K[i-1][0],b[0],c[0]):0,D?slope(B[n],C[n],D[n],b[0],c[0],K[i+2][0]):0,h,u));return{p,a:b[5],b:c[5],u:u*u*(3-2*u)}}
// spaces: g = metres in the weapon's frame (+x left, +y up, +z along the barrel), b = body (+x left, +y up from the hips, +z ahead)
const BELT=[.215,.015,.05],Z6=[0,0,0,0,0,0]
// gun track: ahead, right, up, pitch, yaw, roll      body track: chest turn, chest lean, head down, head turn, hips aside, left shoulder down
export function plan(w,empty,gun){const n=gun.n||{},one=w.hold==='one',L0=gun.left||{x:0,y:0,z:.25},fore=one?[.03,-.025,0]:[L0.x,L0.y,L0.z];const mp=n.mag?n.mag.p:null,ms=gun.magc;let mg=mp?[mp.x+ms.x+(w.rtype==='belt'?.03:0),mp.y+ms.y-(one?.03:.045),mp.z+ms.z]:one?[0,-.06,.01]:[0,-.05,w.id==='auto_shotgun'?.17:.12];
  const F=(t,s=1)=>[t,'g',...fore,'fore',s],M=(t,x,y,z,s=0)=>[t,'g',mg[0]+x,mg[1]+y,mg[2]+z,'mag',s],Bt=(t,s=1)=>[t,'b',...BELT,'belt',s],b=n.bolt?[n.bolt.p.x+.0,n.bolt.p.y+.015,n.bolt.p.z]:[0,(gun.s?.rail?.y??.1)-.012,-.005],Bo=(t,x,y,z,s=0)=>[t,'g',b[0]+x,b[1]+y,b[2]+z,'bolt',s]
  if(w.rtype==='shell'){const gl=w.proj==='grenade',po=gl?[.045,.06,.02]:[0,-.03,.155],P=(t,x,y,z,s=0)=>[t,'g',po[0]+x,po[1]+y,po[2]+z,'port',s]
    return{type:'shell',base:gl?[-.03,-.02,.02,.10,.18,.30]:[-.055,-.015,.015,.20,.24,.92],G:[[0,0,0,0,0,0,0],[.42,0,0,-.012,-.05,.03,-.06],[.80,0,0,0,0,0,0],[.92,.022,0,.018,.045,-.03,.07],[1,0,0,0,0,0,0]],B:[[0,.02,.10,.34,.10,0,.05],[.42,.20,.14,.26,.22,.012,.16],[.84,.02,.10,.36,.08,0,.04],[1,.02,.10,.34,.10,0,.05]],
      L:[P(0,0,-.012,.03,1),P(.12,.06,-.07,-.02),Bt(.40),P(.68,.07,-.09,-.03),P(.82,.005,-.02,-.02,1),P(.93,0,-.005,.045,1),P(1,0,-.012,.03,1)],ev:[[.86,'snd','shell_insert'],[.86,'bump',.5,.4]],prop:[.40,.90,gl?'round':'shell'],first:F(0)}}
  if(w.rtype==='rev')return{type:'rev',G:[[0,...Z6],[.10,-.07,-.03,.02,.45,.18,.25],[.19,-.09,-.03,.06,1.02,.16,.35],[.225,-.09,-.03,.075,1.16,.14,.36],[.34,-.10,-.02,.00,-.32,.22,.40],[.56,-.10,-.02,.01,-.46,.20,.42],[.62,-.10,-.02,-.005,-.52,.20,.42],[.75,-.08,-.02,.035,.12,.10,.30],[.80,-.05,-.01,.03,.22,-.06,-.26],[1,...Z6]],
      B:[[0,...Z6],[.14,.04,.08,.36,.06,.0,.05],[.34,.12,.12,.34,.14,.012,.10],[.58,.03,.12,.42,.04,.0,.04],[.78,-.05,.04,.18,0,0,0],[1,...Z6]],
      L:[F(0),[.09,'g',.05,.045,.075,'mag',0],[.13,'g',.045,.055,.082,'mag',1],[.18,'g',.07,.075,.20,'palm',0],[.215,'g',.035,.068,.135,'palm',1],[.25,'g',.08,.03,.18,'palm',0],Bt(.38),[.50,'g',.045,.085,-.10,'port',0],[.585,'g',.034,.066,.02,'port',1],[.63,'g',.034,.066,.045,'port',1],[.68,'g',.09,.05,.0,'mag',0],[.73,'g',.075,.055,.085,'mag',0],[.77,'g',.022,.05,.085,'mag',1],[.84,'g',.05,.0,.05,'mag',0],F(1)],
      open:[[0,0],[.12,0],[.155,1],[.735,1],[.77,0],[1,0]],ev:[[.12,'snd','revolver_open'],[.215,'eject'],[.215,'bump',1.6,-.5],[.60,'snd','shell_insert'],[.60,'bump',-.8,.4],[.77,'snd','revolver_close'],[.77,'bump',1.2,1.4]],prop:[.38,.65,'loader']}
  if(w.rtype==='break')return{type:'break',G:[[0,...Z6],[.09,-.03,-.01,-.03,-.12,.12,.15],[.18,-.05,-.02,-.02,-.42,.22,.30],[.235,-.06,-.02,.02,-.18,.20,.34],[.40,-.05,-.02,-.01,-.34,.24,.32],[.60,-.05,-.02,-.02,-.44,.20,.28],[.70,-.05,-.02,-.05,-.50,.18,.24],[.77,-.05,-.01,.05,.18,.02,.05],[1,...Z6]],
      B:[[0,...Z6],[.16,.05,.10,.36,.08,0,.05],[.38,.20,.15,.28,.22,.015,.16],[.60,.04,.12,.42,.06,0,.05],[.76,-.08,-.04,.10,-.02,0,-.03],[1,...Z6]],
      L:[F(0),[.10,'g',.05,.0,.30,'mag',0],[.20,'g',.09,-.05,.24,'mag',0],Bt(.38),[.50,'g',.06,.12,.0,'port',0],[.585,'g',.0,.085,.06,'port',1],[.625,'g',.0,.05,.10,'port',1],[.69,'g',.06,-.03,.20,'mag',0],F(.75),F(1)],
      open:[[0,0],[.10,0],[.19,1],[.70,1],[.775,0],[1,0]],ev:[[.12,'snd','revolver_open',.8],[.20,'eject'],[.20,'bump',-1,-.4],[.605,'snd','shell_insert'],[.775,'snd','revolver_close',.8],[.775,'bump',3.2,2.2]],prop:[.38,.61,'shells']}
  if(w.rtype==='belt'){const c=[0,(gun.s?.rail?.y??.12)+.01,.10];return{type:'belt',G:[[0,...Z6],[.10,-.02,-.02,.05,.10,.12,.18],[.24,-.03,-.03,.08,.16,.18,.34],[.29,-.02,-.02,.03,.06,.14,.22],[.46,-.03,-.02,.02,.08,.18,.26],[.60,-.02,-.02,.03,.10,.14,.24],[.635,-.02,-.02,.075,.16,.12,.20],[.74,-.02,-.01,.04,.06,.06,.08],[.785,-.02,-.01,.005,-.04,.02,0],[.88,-.05,-.01,.03,.08,.0,-.12],[1,...Z6]],
      B:[[0,...Z6],[.12,-.04,.10,.36,-.02,0,-.02],[.26,.08,.16,.38,.10,.01,.10],[.45,.26,.20,.24,.28,.02,.20],[.62,.06,.16,.40,.08,.01,.10],[.76,-.06,.12,.36,-.03,0,-.03],[.88,-.10,.02,.16,-.04,0,-.05],[1,...Z6]],
      L:[F(0),[.08,'g',.10,c[1]+.05,.16,'bolt',0],[.105,'g',c[0]+.02,c[1],c[2],'bolt',1],[.145,'g',.06,c[1]+.14,.02,'bolt',0],M(.225,.03,0,0,1),M(.27,.12,-.06,.02),[.32,'b',.44,.02,.24,'mag',0],Bt(.45),M(.57,.12,-.10,.02),M(.61,.045,-.03,0),M(.64,.02,0,0,1),[.685,'g',.07,c[1]+.03,c[2],'bolt',0],[.72,'g',-.03,c[1]+.02,c[2]+.02,'bolt',0],[.752,'g',.02,c[1]+.13,c[2],'bolt',0],[.785,'g',.01,c[1],c[2],'bolt',1],Bo(.845,.02,.01,.02,1),Bo(.885,.02,.01,-.06,1),Bo(.92,.09,-.02,-.02),F(1)],
      m:[.225,.32,.45,.64],bolt:[.845,.885,.90],ev:[[.105,'snd','bolt_rifle',.8],[.23,'snd','mag_out',.8],[.24,'bump',-1,1],[.32,'toss'],[.635,'snd','belt_load'],[.64,'bump',1.8,-1],[.785,'snd','mag_in',.75],[.785,'bump',-1.6,.4],[.885,'snd','bolt_rifle'],[.90,'bump',1.4,1.2]],prop:n.mag?null:[.45,.64,'box']}}
  if(one&&w.id!=='machine_pistol'||!mp&&one)return{type:'pistol',G:[[0,...Z6],[.07,-.01,0,-.03,-.10,.0,.08],[.16,-.10,-.02,.055,.40,.06,.52],[.30,-.12,-.03,.05,.36,.16,.62],[.55,-.12,-.03,.045,.40,.14,.60],[.605,-.12,-.03,.09,.56,.12,.54],[.69,-.10,-.02,.05,.24,-.02,.02],...(empty?[[.77,-.11,-.02,.06,.12,-.06,-.34],[.83,-.13,-.02,.05,.16,-.05,-.30],[.87,-.05,-.01,.03,.02,0,-.05]]:[]),[1,...Z6]],
      B:[[0,...Z6],[.12,.05,.02,.24,.05,0,.04],[.30,.20,.05,.30,.18,.014,.14],[.56,.02,.06,.40,.02,0,.02],[.70,-.03,.0,.22,0,0,0],[1,...Z6]],
      L:[F(0),[.09,'g',.09,-.10,.0,'mag',0],Bt(.29),M(.46,.06,-.14,-.03),M(.55,.005,-.085,-.005),M(.60,0,.004,0,1),M(.635,0,0,0,1),...(empty?[[.70,'g',.075,.06,.02,'slide',0],[.755,'g',.004,.098,.035,'slide',1],[.815,'g',.004,.098,-.005,'slide',1],[.86,'g',.07,.07,-.06,'slide',0]]:[[.72,'g',.07,-.07,-.01,'mag',0]]),F(empty?.985:.88),F(1)],
      m:[0,.13,.29,.60],free:true,slide:empty?[.755,.815,.83]:null,ev:[[.125,'snd','mag_out',1.15],[.135,'toss'],[.60,'snd','mag_in_pistol'],[.60,'bump',2.6,-.6],...(empty?[[.80,'snd','slide_rack'],[.83,'bump',-1.8,1.6]]:[])]}
  const mpi=w.id==='machine_pistol',k=mpi?.6:1
  return{type:'mag',G:[[0,...Z6],[.07,-.005,-.005,-.035*k,-.08,.01,.06],[.145,-.05,-.02,.02,.24,.14,.46],[.185,-.05,-.02,.055,.40,.18,.62],[.25,-.055,-.025,.01,.26,.17,.50],[.40,-.06,-.03,.0,.24,.20,.48],[.58,-.05,-.02,.012,.34,.15,.54],[.625,-.05,-.02,.065,.46,.13,.48],[.70,-.045,-.015,.02,.22,.05,.12],...(empty?[[.785,-.05,-.01,.02,.10,-.02,-.30],[.845,-.085,-.01,.015,.14,-.02,-.26],[.88,-.02,-.005,.02,.0,0,-.10]]:[]),[1,...Z6]],
    B:[[0,...Z6],[.10,.03,.05,.28,.03,0,.03],[.19,.09,.06,.34,.09,.006,.09],[.38,.27,.10,.26,.24,.018,.20],[.60,.03,.08,.40,.03,0,.03],[.72,-.05,.0,.20,-.02,0,-.02],[.86,-.09,-.03,.08,-.03,0,-.04],[1,...Z6]],
    L:[F(0),M(.095,.05,-.05,.03),M(.135,.012,0,0,1),M(.19,.02,-.10,.0),[.268,'b',mpi?.31:.38,.03,.24,'mag',0],Bt(.395),M(.51,.09,-.15,-.05),M(.575,.012,-.075,.0),M(.62,0,.004,0,1),M(.65,0,0,0,1),...(empty?[Bo(.725,.10,-.02,.05),Bo(.785,.012,.012,.0,1),Bo(.845,.012,.012,-.075,1),Bo(.89,.10,-.03,-.02)]:[M(.72,.07,.0,.07)]),F(empty?.985:.88),F(1)],
    m:[.135,.268,.395,.62],bolt:empty?[.785,.845,.86]:null,ev:[[.145,'snd','mag_out'],[.15,'bump',1.2,-.6],[.268,'toss'],[.615,'snd','mag_in'],[.62,'bump',2.2,-1],...(empty?[[.84,'snd','bolt_rifle'],[.86,'bump',-1.6,2]]:[])],prop:n.mag?null:[.395,.62,'box']}}
// small things a hand can hold: a shell, a loader, a spare box
const mat=(c,m,r)=>new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:r})
let MT=null
export function prop(kind){MT=MT||{red:mat(0x8c1a12,0,.45),brass:mat(0xc79a4a,1,.3),dark:mat(0x17181a,.5,.5),green:mat(0x59633a,.2,.5)};const g=new THREE.Group(),cy=(r,h,m,x=0,z=0,s=10)=>{const a=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,s),m);a.rotation.x=Math.PI/2;a.position.set(x,0,z);a.castShadow=true;g.add(a)}
  if(kind==='shell'||kind==='shells')for(const x of kind==='shell'?[0]:[-.011,.011]){cy(.0098,.046,MT.red,x,.010);cy(.0102,.016,MT.brass,x,-.020)}
  else if(kind==='round'){cy(.019,.05,MT.brass,0,-.02);cy(.0185,.04,MT.green,0,.022)}
  else if(kind==='loader'){cy(.017,.022,MT.dark,0,-.02,12);for(let i=0;i<6;i++){const a=i*1.0472,m=new THREE.Mesh(new THREE.CylinderGeometry(.0052,.0052,.032,6),MT.brass);m.rotation.x=Math.PI/2;m.position.set(Math.cos(a)*.0115,Math.sin(a)*.0115,.006);g.add(m)}}
  else{const a=new THREE.Mesh(new THREE.BoxGeometry(.028,.15,.062),MT.dark);a.castShadow=true;g.add(a)}
  return g}
export {BELT}
