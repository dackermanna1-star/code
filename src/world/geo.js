// Growable mesh builder for everything that uses the shared texture-array material
import * as THREE from 'three'
export const LAY=Object.fromEntries('road asphalt grass leaflitter ground sidewalk drive woodfloor carpet checker bathtile plaster siding shingles brick deck fence trim garage dirt bark flesh'.split(' ').map((n,i)=>[n,i]))
export const TILE={road:4,asphalt:3,grass:2.6,leaflitter:2,ground:2.6,sidewalk:2,drive:3,woodfloor:2,carpet:1.2,checker:1.7,bathtile:1.3,plaster:2.6,siding:1.6,shingles:2.4,brick:1.5,deck:1.8,fence:1.15,trim:1.4,garage:1.2,dirt:2,bark:1.2,flesh:1}
// a map may bring its own materials: extra names that point at a slot of its texture list, with their own scale
const LAY0={...LAY},TILE0={...TILE}
export function setLayers(names={},tiles={}){for(const k in LAY)if(!(k in LAY0))delete LAY[k];Object.assign(LAY,LAY0,names);Object.assign(TILE,TILE0,tiles)}
export class Geo{
  constructor(house=0){this.p=[];this.n=[];this.u=[];this.c=[];this.l=[];this.h=[];this.i=[];this.house=house;this.tx=0;this.tz=0;this.ty=0;this.co=1;this.si=0;this.k=0}
  at(x,z,rot=0,y=0){this.tx=x;this.tz=z;this.ty=y;this.co=Math.cos(rot);this.si=Math.sin(rot);return this}
  v(x,y,z,nx,ny,nz,u,v,l,c){const{co,si}=this;this.p.push(x*co+z*si+this.tx,y+this.ty,-x*si+z*co+this.tz);this.n.push(nx*co+nz*si,ny,-nx*si+nz*co);this.u.push(u,v);this.c.push(c[0],c[1],c[2]);this.l.push(l);this.h.push(this.house);return this.k++}
  // four corners counter-clockwise seen from the front; uv given or planar from the edge lengths
  quad(a,b,c,d,lay,col,uv){const e=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],f=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];let n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];const L=Math.hypot(...n)||1;n=n.map(x=>x/L);const T=TILE[lay],l=LAY[lay];if(!uv){const w=Math.hypot(...e)/T,h=Math.hypot(...f)/T;uv=[0,0,w,0,w,h,0,h]}
    const q=[a,b,c,d].map((p,i)=>this.v(p[0],p[1],p[2],n[0],n[1],n[2],uv[i*2],uv[i*2+1],l,col));this.i.push(q[0],q[1],q[2],q[0],q[2],q[3]);return q[0]}
  tri(a,b,c,lay,col,uv=[0,0,1,0,.5,-1]){const e=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],f=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];let n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];const L=Math.hypot(...n)||1;n=n.map(x=>x/L);const l=LAY[lay],q=[a,b,c].map((p,i)=>this.v(p[0],p[1],p[2],n[0],n[1],n[2],uv[i*2],uv[i*2+1],l,col));this.i.push(...q)}
  // box with world-planar uvs. faces: string of px nx py ny pz nz to include (default all but bottom)
  box(x0,y0,z0,x1,y1,z1,lay,col,o={}){const T=o.tile||TILE[lay],f=o.f||'px nx py pz nz',g=o.g||{};const F=(k,a,b,c,d,ua,va,ub,vb)=>{if(!f.includes(k))return;const q=g[k]||{},L=q.lay||lay,t=q.lay?TILE[L]:T,C=q.col||col;const s=o.rotUV?[va/t,ua/t,va/t,ub/t,vb/t,ub/t,vb/t,ua/t]:[ua/t,va/t,ub/t,va/t,ub/t,vb/t,ua/t,vb/t];this.quad(a,b,c,d,L,C,s)}
    const ox=o.ox||0
    F('pz',[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],x0+ox,-y0,x1+ox,-y1);F('nz',[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],-x1+ox,-y0,-x0+ox,-y1)
    F('px',[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],-z1+ox,-y0,-z0+ox,-y1);F('nx',[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],z0+ox,-y0,z1+ox,-y1)
    F('py',[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],x0,z1,x1,z0);F('ny',[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],x0,z0,x1,z1)}
  cyl(x,z,y0,y1,r0,r1,lay,col,n=8,cap=true,x1=x,z1=z){const T=TILE[lay],l=LAY[lay],s=[];const L=Math.hypot(y1-y0,x1-x,z1-z);let d=[(x1-x)/L,(y1-y0)/L,(z1-z)/L],a=Math.abs(d[1])>.99?[1,0,0]:[0,1,0];let e=[d[1]*a[2]-d[2]*a[1],d[2]*a[0]-d[0]*a[2],d[0]*a[1]-d[1]*a[0]];const el=Math.hypot(...e);e=e.map(q=>q/el);const f=[d[1]*e[2]-d[2]*e[1],d[2]*e[0]-d[0]*e[2],d[0]*e[1]-d[1]*e[0]]
    for(let i=0;i<=n;i++){const t=i/n*6.28318,c=Math.cos(t),q=Math.sin(t),N=[e[0]*c+f[0]*q,e[1]*c+f[1]*q,e[2]*c+f[2]*q],u=i/n*Math.max(1,Math.round(6.283*Math.max(r0,r1)/T*2)/2);s.push([this.v(x+N[0]*r0,y0+N[1]*r0,z+N[2]*r0,...N,u,0,l,col),this.v(x1+N[0]*r1,y1+N[1]*r1,z1+N[2]*r1,...N,u,-L/T,l,col)])}
    for(let i=0;i<n;i++){const[A,B_]=s[i],[C,D]=s[i+1];this.i.push(A,B_,C,C,B_,D)}
    if(cap&&r1>.01){const c=this.v(x1,y1,z1,...d,0,0,l,col);const r=[];for(let i=0;i<=n;i++){const t=i/n*6.28318,cc=Math.cos(t),q=Math.sin(t);r.push(this.v(x1+(e[0]*cc+f[0]*q)*r1,y1+(e[1]*cc+f[1]*q)*r1,z1+(e[2]*cc+f[2]*q)*r1,...d,cc*r1/T,q*r1/T,l,col))}for(let i=0;i<n;i++)this.i.push(c,r[i+1],r[i])}}
  // flat polygon at height y, uv = world xz. pts [[x,z]..]
  poly(pts,y,lay,col,holes=[],uvr=0){const V=a=>a.map(p=>new THREE.Vector2(p[0],p[1]));const c=V(pts),h=holes.map(V);if(THREE.ShapeUtils.isClockWise(c))c.reverse();h.forEach(q=>{if(!THREE.ShapeUtils.isClockWise(q))q.reverse()});const t=THREE.ShapeUtils.triangulateShape(c,h),all=[...c,...h.flat()],T=TILE[lay],b=this.k,l=LAY[lay];for(const p of all)this.v(p.x,y,p.y,0,1,0,uvr?p.y/T:p.x/T,uvr?p.x/T:p.y/T,l,col);for(const[a,d,e]of t)this.i.push(b+a,b+e,b+d)}
  mesh(mat,o={}){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Int8BufferAttribute(this.n.map(x=>Math.round(x*127)),3,true));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setAttribute('aLayer',new THREE.Uint8BufferAttribute(this.l,1));g.setAttribute('aHouse',new THREE.Uint8BufferAttribute(this.h,1));g.setIndex(this.k>65535?new THREE.Uint32BufferAttribute(this.i,1):new THREE.Uint16BufferAttribute(this.i,1));g.computeBoundingSphere();const m=new THREE.Mesh(g,mat);m.castShadow=o.cast!==false;m.receiveShadow=true;m.matrixAutoUpdate=false;return m}
}
export const hex=h=>{const f=x=>{x/=255;return x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4)};return[f(h>>16&255),f(h>>8&255),f(h&255)]}
export const mul=(c,k)=>c.map(x=>x*k)
export function rng(seed){let s=seed*7919+13;const f=(a=1,b)=>{s=(s*48271)%2147483647;const r=s/2147483647;return b===undefined?r*a:a+r*(b-a)};f.pick=a=>a[f(a.length)|0];return f}
