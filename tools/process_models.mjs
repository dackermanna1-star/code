// Simplify + quantise + compress scanned models into assets/models/<name>.bin (custom compact format, see src/core/models.js)
// usage: node tools/process_models.mjs <cache-dir> <dir containing node_modules/meshoptimizer>
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import {pathToFileURL,fileURLToPath} from 'node:url';
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'; import {execSync} from 'node:child_process';
const [C,NM]=isMainThread?process.argv.slice(2):workerData.args; const here=path.dirname(fileURLToPath(import.meta.url)); const OUT=path.join(here,'../assets/models');
const mul=(a,b)=>{const o=new Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o};
function trs(n){if(n.matrix)return n.matrix;const [x,y,z,w]=n.rotation||[0,0,0,1],[a,b,c]=n.scale||[1,1,1],[t,u,v]=n.translation||[0,0,0];
 return[(1-2*(y*y+z*z))*a,2*(x*y+z*w)*a,2*(x*z-y*w)*a,0,2*(x*y-z*w)*b,(1-2*(x*x+z*z))*b,2*(y*z+x*w)*b,0,2*(x*z+y*w)*c,2*(y*z-x*w)*c,(1-2*(x*x+y*y))*c,0,t,u,v,1]}
const hash=i=>{let h=(i*2654435761)>>>0;h^=h>>>15;h=Math.imul(h,2246822519);h^=h>>>13;return(h>>>0)/4294967296};
function components(idx,pos,n){ // union-find on welded positions
 const p=new Uint32Array(n);for(let i=0;i<n;i++)p[i]=i;const f=x=>{while(p[x]!==x){p[x]=p[p[x]];x=p[x]}return x};
 const map=new Map();for(let i=0;i<n;i++){const k=Math.round(pos[i*3]*2e4)+','+Math.round(pos[i*3+1]*2e4)+','+Math.round(pos[i*3+2]*2e4);const m=map.get(k);if(m===undefined)map.set(k,i);else p[f(i)]=f(m)}
 for(let i=0;i<idx.length;i+=3){const a=f(idx[i]);p[f(idx[i+1])]=a;p[f(idx[i+2])]=a}
 const r=new Uint32Array(n);for(let i=0;i<n;i++)r[i]=f(i);return r}
function compact(g){const n=g.pos.length/3,re=new Int32Array(n).fill(-1);let k=0;const idx=new Uint32Array(g.idx.length);for(let i=0;i<g.idx.length;i++){const v=g.idx[i];if(re[v]<0)re[v]=k++;idx[i]=re[v]}
 const pos=new Float32Array(k*3),nor=new Float32Array(k*3),uv=new Float32Array(k*2);for(let v=0;v<n;v++){const r=re[v];if(r<0)continue;for(let j=0;j<3;j++){pos[r*3+j]=g.pos[v*3+j];nor[r*3+j]=g.nor[v*3+j]}uv[r*2]=g.uv[v*2];uv[r*2+1]=g.uv[v*2+1]}return{pos,nor,uv,idx}}
function simplify(S,g,target,sloppy){target=Math.max(12,Math.floor(target/3)*3);if(g.idx.length<=target)return g;
 const n=g.pos.length/3,at=new Float32Array(n*5);for(let i=0;i<n;i++){at.set(g.nor.subarray(i*3,i*3+3),i*5);at[i*5+3]=g.uv[i*2];at[i*5+4]=g.uv[i*2+1]}
 let [r]=S.simplifyWithAttributes(g.idx,g.pos,3,at,5,[.35,.35,.35,.6,.6],null,target,.12,[]);
 if(r.length>target*1.25)[r]=S.simplify(g.idx,g.pos,3,target,.5,[]);
 if(sloppy&&r.length>target*1.4)[r]=S.simplifySloppy(g.idx,g.pos,3,null,target,.5);
 return compact({...g,idx:r})}
function thinLeaves(S,g,target){ // drop whole leaves, enlarge the survivors so the crown keeps its density
 let t=g.idx.length/3,n=g.pos.length/3,c=components(g.idx,g.pos,n),cnt=new Map();for(let i=0;i<g.idx.length;i+=3)cnt.set(c[g.idx[i]],(cnt.get(c[g.idx[i]])||0)+1);
 const nc=cnt.size,per=t/nc;if(per>10){const want=Math.max(target*2.2,nc*4);if(want<t){g=simplify(S,g,want*3);n=g.pos.length/3;c=components(g.idx,g.pos,n);t=g.idx.length/3}}
 const keep=Math.min(1,target/t);if(keep>=1)return g;const s=Math.min(2.6,Math.pow(1/keep,.46));
 const cen=new Map();for(let i=0;i<n;i++){let e=cen.get(c[i]);if(!e)cen.set(c[i],e=[0,0,0,0]);e[0]+=g.pos[i*3];e[1]+=g.pos[i*3+1];e[2]+=g.pos[i*3+2];e[3]++}
 const pos=new Float32Array(g.pos);for(let i=0;i<n;i++){const e=cen.get(c[i]);for(let j=0;j<3;j++)pos[i*3+j]=e[j]/e[3]+(g.pos[i*3+j]-e[j]/e[3])*s}
 const idx=[];for(let i=0;i<g.idx.length;i+=3)if(hash(c[g.idx[i]])<keep)idx.push(g.idx[i],g.idx[i+1],g.idx[i+2]);return compact({...g,pos,idx:new Uint32Array(idx)})}
function load(id){const d=`${C}/models/${id}`,g=JSON.parse(fs.readFileSync(`${d}/${id}.gltf`)),bufs=g.buffers.map(b=>{const f=fs.readFileSync(`${d}/${b.uri}`);return f.buffer.slice(f.byteOffset,f.byteOffset+f.length)});
 const T={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array},N={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
 const acc=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView],n=N[a.type],o=(v.byteOffset||0)+(a.byteOffset||0);if(v.byteStride&&v.byteStride!==n*T[a.componentType].BYTES_PER_ELEMENT){const out=new T[a.componentType](a.count*n),src=new DataView(bufs[v.buffer]);for(let k=0;k<a.count;k++)for(let j=0;j<n;j++)out[k*n+j]=src.getFloat32(o+k*v.byteStride+j*4,true);return out}return new T[a.componentType](bufs[v.buffer],o,a.count*n)};
 const world={};const walk=(i,m)=>{world[i]=mul(m,trs(g.nodes[i]));(g.nodes[i].children||[]).forEach(c=>walk(c,world[i]))};const roots=g.scenes[g.scene||0].nodes;roots.forEach(r=>walk(r,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]));
 const nodes=[];g.nodes.forEach((nd,i)=>{if(nd.mesh===undefined||!world[i])return;const m=world[i],prims=g.meshes[nd.mesh].primitives.map(p=>{
   const P=acc(p.attributes.POSITION),Q=p.attributes.NORMAL!==undefined?acc(p.attributes.NORMAL):new Float32Array(P.length),U=p.attributes.TEXCOORD_0!==undefined?acc(p.attributes.TEXCOORD_0):new Float32Array(P.length/3*2);
   const pos=new Float32Array(P.length),nor=new Float32Array(P.length);for(let k=0;k<P.length;k+=3)for(let r=0;r<3;r++){pos[k+r]=m[r]*P[k]+m[4+r]*P[k+1]+m[8+r]*P[k+2]+m[12+r];nor[k+r]=m[r]*Q[k]+m[4+r]*Q[k+1]+m[8+r]*Q[k+2]}
   for(let k=0;k<nor.length;k+=3){const l=Math.hypot(nor[k],nor[k+1],nor[k+2])||1;nor[k]/=l;nor[k+1]/=l;nor[k+2]/=l}
   return{mat:p.material||0,pos,nor,uv:new Float32Array(U),idx:new Uint32Array(acc(p.indices))}});nodes.push({name:nd.name||'n'+i,pivot:[m[12],m[13],m[14]],prims})});return nodes}
const delta16=(a,s)=>{const o=new Uint16Array(a.length);for(let i=0;i<a.length;i++)o[i]=i<s?a[i]:(a[i]-a[i-s])&65535;const b=new Uint8Array(o.length*2);for(let i=0;i<o.length;i++){b[i]=o[i]&255;b[i+o.length]=o[i]>>8}return b};
function encode(name,lods){const parts=[],head={lods:[]};let off=0;const put=b=>{parts.push(Buffer.from(b.buffer,b.byteOffset,b.byteLength));const o=off;off+=b.byteLength;return o};
 for(const nodes of lods)head.lods.push(nodes.map(n=>({name:n.name,pivot:n.pivot.map(x=>+x.toFixed(5)),prims:n.prims.map(p=>{
  const nv=p.pos.length/3,mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9],um=[1e9,1e9],ux=[-1e9,-1e9];for(let i=0;i<nv;i++){for(let j=0;j<3;j++){mn[j]=Math.min(mn[j],p.pos[i*3+j]);mx[j]=Math.max(mx[j],p.pos[i*3+j])}for(let j=0;j<2;j++){um[j]=Math.min(um[j],p.uv[i*2+j]);ux[j]=Math.max(ux[j],p.uv[i*2+j])}}
  const q=new Uint16Array(nv*3),u=new Uint16Array(nv*2),no=new Uint8Array(nv*2);for(let i=0;i<nv;i++){for(let j=0;j<3;j++)q[i*3+j]=Math.round((p.pos[i*3+j]-mn[j])/((mx[j]-mn[j])||1)*65535);for(let j=0;j<2;j++)u[i*2+j]=Math.round((p.uv[i*2+j]-um[j])/((ux[j]-um[j])||1)*65535);
   let[x,y,z]=p.nor.subarray(i*3,i*3+3),l=Math.abs(x)+Math.abs(y)+Math.abs(z)||1;x/=l;y/=l;if(z<0){const t=x;x=(1-Math.abs(y))*(t>=0?1:-1);y=(1-Math.abs(t))*(y>=0?1:-1)}no[i*2]=Math.round((x*.5+.5)*255);no[i*2+1]=Math.round((y*.5+.5)*255)}
  const big=nv>65535,ix=big?new Uint32Array(p.idx):new Uint16Array(p.idx);const r={m:p.mat,nv,ni:ix.length,big:big?1:0,mn:mn.map(x=>+x.toFixed(5)),mx:mx.map(x=>+x.toFixed(5)),um:um.map(x=>+x.toFixed(5)),ux:ux.map(x=>+x.toFixed(5))};
  r.p=put(delta16(q,3));r.u=put(delta16(u,2));r.o=put(no);r.i=big?put(new Uint8Array(ix.buffer)):put(delta16(ix,1));return r})})));
 const h=Buffer.from(JSON.stringify(head)),len=Buffer.alloc(4);len.writeUInt32LE(h.length);const z=zlib.deflateRawSync(Buffer.concat([len,h,...parts]),{level:9});fs.writeFileSync(`${OUT}/${name}.bin`,z);return z.length}
async function run(id,target,kind,mats){const M=await import(pathToFileURL(path.join(NM,'node_modules/meshoptimizer/index.js')));const S=M.MeshoptSimplifier,E=M.MeshoptEncoder;await S.ready;await E.ready;S.useExperimentalFeatures=true;
 const src=load(id),leaf=m=>kind==='plant'&&(mats[m].alpha);const cnt=(ns,f)=>ns.reduce((s,n)=>s+n.prims.reduce((q,p)=>q+(f(p)?p.idx.length/3:0),0),0);
 const mk=T=>{const L=cnt(src,p=>leaf(p.mat)),W=cnt(src,p=>!leaf(p.mat));let lt=L&&W?Math.min(L,T*(L>W*3?.72:.6)):L?T:0;let wt=Math.min(W,T-lt);const kl=lt/L,kw=wt/W;
  return src.map(n=>{const minLeaf=n.prims;return{...n,prims:minLeaf.map(p=>{const t=p.idx.length/3,g=compact(p);const r=leaf(p.mat)?thinLeaves(S,g,Math.max(30,t*kl)):simplify(S,g,Math.max(20,t*kw)*3,true);
   const[re,uq]=E.reorderMesh(new Uint32Array(r.idx),true,true);const o={mat:p.mat,pos:new Float32Array(uq*3),nor:new Float32Array(uq*3),uv:new Float32Array(uq*2),idx:null};const nv=r.pos.length/3;for(let v=0;v<nv;v++){const k=re[v];if(k===0xffffffff||k>=uq)continue;o.pos.set(r.pos.subarray(v*3,v*3+3),k*3);o.nor.set(r.nor.subarray(v*3,v*3+3),k*3);o.uv.set(r.uv.subarray(v*2,v*2+2),k*2)}
   const ii=new Uint32Array(r.idx);const[re2]=[re];o.idx=ii.map(v=>re2[v]);return o}).filter(p=>p.idx.length)}})};
 const lods=[mk(target)];if(kind!=='prop')lods.push(mk(target*.26));const b=encode(id,lods);return`${id} ${Math.round(cnt(src,()=>1))} -> ${lods.map(l=>Math.round(cnt(l,()=>1))).join(' / ')}  ${(b/1024).toFixed(0)}KB`}
if(isMainThread){fs.mkdirSync(OUT,{recursive:true});const L=JSON.parse(execSync(`python3 -c "import sys,json;sys.path.insert(0,'${here}');from asset_list import *;print(json.dumps([[k,v[0],t] for t,d in(('prop',PROPS),('rock',ROCKS),('plant',PLANTS)) for k,v in d.items()]))"`));
 const mats=JSON.parse(fs.readFileSync(`${C}/materials.json`)).models;const only=process.argv[4];const Q=L.filter(l=>!only||only.split(',').includes(l[0])).sort((a,b)=>fs.statSync(`${C}/models/${b[0]}/${b[0]}.bin`).size-fs.statSync(`${C}/models/${a[0]}/${a[0]}.bin`).size);
 fs.writeFileSync(path.join(OUT,'../models.json'),JSON.stringify(mats));let k=0;await Promise.all([0,1,2,3].map(()=>new Promise(res=>{const w=new Worker(fileURLToPath(import.meta.url),{workerData:{args:[C,NM]},resourceLimits:{maxOldGenerationSizeMb:5000}});const nx=()=>{if(k>=Q.length){w.terminate();return res()}const q=Q[k++];w.postMessage([...q,mats[q[0]]])};w.on('message',m=>{console.log(m);nx()});w.on('error',e=>{console.error('ERR',e);res()});nx()})));
}else parentPort.on('message',async a=>{try{parentPort.postMessage(await run(...a))}catch(e){parentPort.postMessage('FAIL '+a[0]+' '+e.stack)}});
