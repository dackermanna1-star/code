// node process_chars.mjs <raw_dir> <out_dir> [names...]  – atlas + zombification + LODs + compact binary (.chr)
import fs from 'fs'; import path from 'path'; import {createRequire} from 'module'; import {pathToFileURL} from 'url'
const NM=process.env.NM; const req=createRequire(NM+'/x.js'); const sharp=req('sharp')
const {MeshoptSimplifier:MS}=await import(pathToFileURL(req.resolve('meshoptimizer')).href); await MS.ready
const [,,RAW,OUT,...names]=process.argv; fs.mkdirSync(OUT,{recursive:true})
const TILE={skin:[0,0,.5,.5],top:[.5,0,.5,.5],legs:[0,.5,.5,.5],shoes:[.5,.5,.25,.25],hair:[.75,.5,.25,.25],eyes:[.5,.75,.125,.25],teeth:[.625,.75,.125,.25],extra:[.75,.75,.25,.25]}
const KIND=Object.keys(TILE)
// ---- noise
const H=(x,y,z,s)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,2147483647)^Math.imul(s,1274126177);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967295}
const sm=t=>t*t*(3-2*t), mix=(a,b,t)=>a+(b-a)*t, cl=(x,a=0,b=1)=>x<a?a:x>b?b:x, ss=(a,b,x)=>sm(cl((x-a)/(b-a)))
const vn=(x,y,z,s=0)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),u=sm(x-X),v=sm(y-Y),w=sm(z-Z);const c=(i,j,k)=>H(X+i,Y+j,Z+k,s)
 return mix(mix(mix(c(0,0,0),c(1,0,0),u),mix(c(0,1,0),c(1,1,0),u),v),mix(mix(c(0,0,1),c(1,0,1),u),mix(c(0,1,1),c(1,1,1),u),v),w)}
const fbm=(x,y,z,s=0,o=4)=>{let a=.5,r=0,n=0;for(let i=0;i<o;i++){r+=a*vn(x,y,z,s+i*7);n+=a;a*=.5;x*=2.03;y*=2.03;z*=2.03}return r/n}
const LOOK={ // skin tint, top/legs target luminance (null = keep texture)
 dad:{skin:[.60,.66,.52],top:.34,legs:.20},mom:{skin:[.66,.62,.60],top:.30,legs:.22},teen:{skin:[.42,.42,.36],top:.26,legs:.24},grandpa:{skin:[.68,.68,.58],top:.22,legs:.24},
 office:{skin:[.63,.62,.54],top:.42,legs:.14},jogger:{skin:[.62,.60,.62],top:.32,legs:.16},mechanic:{skin:[.40,.37,.34],top:null},nightgown:{skin:[.72,.74,.72],top:.55},
 suit:{skin:[.60,.60,.54],top:.10},bloater:{skin:[.57,.58,.47],top:.45,legs:.16},brute:{skin:[.46,.42,.42],legs:.16},spitter:{skin:[.50,.55,.42],legs:.16},
 raider_a:{top:.17,legs:.21,under:[.055,.055,.06]},raider_b:{legs:.20,skin:.30,under:0},raider_c:{top:.17,legs:.17,under:[.05,.052,.042],dye:{top:[1.02,1.0,.80]}},raider_d:{top:.20,legs:.19,under:[.05,.062,.05],dye:{top:[.86,1.02,.84]}}}
const AS={player_m:2048,player_f:2048}
const J2T={upperarm_l:['lowerarm_l',[1,0,0]],lowerarm_l:['hand_l',[1,0,0]],hand_l:['*',[1,0,0]],upperarm_r:['lowerarm_r',[-1,0,0]],lowerarm_r:['hand_r',[-1,0,0]],hand_r:['*',[-1,0,0]],thigh_l:['calf_l',[0,-1,0]],calf_l:['foot_l',[0,-1,0]],thigh_r:['calf_r',[0,-1,0]],calf_r:['foot_r',[0,-1,0]]}
const nrmz=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)}
const qFrom=(a,b)=>{a=nrmz(a);b=nrmz(b);const d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2];const c=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];return nrmz([...c,1+d])}
async function img(p,s,alpha=true){const r=await sharp(p).resize(s[0],s[1],{fit:'fill',kernel:'lanczos3'}).ensureAlpha().raw().toBuffer();return r}
async function run(name){
 const j=JSON.parse(fs.readFileSync(path.join(RAW,name+'.json'))); const rd=(k,T)=>{const b=fs.readFileSync(path.join(RAW,name+'.'+k+'.raw'));return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))}
 const P=rd('P',Float32Array),N=rd('N',Float32Array),U=rd('U',Float32Array),W=rd('W',Float32Array),I=rd('I',Uint32Array),K=rd('K',Uint8Array)
 const nv=P.length/3, zombie=!/^(player|raider)/.test(name), look=LOOK[name]||{}, seed=[...name].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7)
 const Sz=AS[name]||j.size||1024,tileOf=p=>p.tile||TILE[p.kind], Z2=1024
 // --- remap uv to atlas
 const UV=new Float32Array(nv*2); const partKind=j.parts.map(p=>p.kind)
 for(let i=0;i<nv;i++){const t=tileOf(j.parts[K[i]]),pad=2/1024;let u=cl(U[i*2]),v=1-cl(U[i*2+1]);UV[i*2]=t[0]+pad+u*(t[2]-2*pad);UV[i*2+1]=t[1]+pad+v*(t[3]-2*pad)}
 // --- raster bind position / normal into atlas
 const PM=new Float32Array(Sz*Sz*3),NMp=new Float32Array(Sz*Sz*3),MK=new Uint8Array(Sz*Sz),HB=new Float32Array(Sz*Sz)
 const hand=[9,13],fore=[8,12]
 for(let t=0;t<I.length;t+=3){const a=I[t],b=I[t+1],c=I[t+2],k=K[a]+1
  const ax=UV[a*2]*Sz,ay=UV[a*2+1]*Sz,bx=UV[b*2]*Sz,by=UV[b*2+1]*Sz,cx=UV[c*2]*Sz,cy=UV[c*2+1]*Sz,ar=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);if(Math.abs(ar)<1e-9)continue
  const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx)-1)),x1=Math.min(Sz-1,Math.ceil(Math.max(ax,bx,cx)+1)),y0=Math.max(0,Math.floor(Math.min(ay,by,cy)-1)),y1=Math.min(Sz-1,Math.ceil(Math.max(ay,by,cy)+1))
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const px=x+.5,py=y+.5;let w1=((px-ax)*(cy-ay)-(cx-ax)*(py-ay))/ar,w2=((bx-ax)*(py-ay)-(px-ax)*(by-ay))/ar,w0=1-w1-w2;const e=-.02-1.2/Math.sqrt(Math.abs(ar));if(w0<e||w1<e||w2<e)continue
   const inside=w0>=0&&w1>=0&&w2>=0,o=y*Sz+x;if(MK[o]&&!inside)continue;MK[o]=k
   for(let q=0;q<3;q++){PM[o*3+q]=P[a*3+q]*w0+P[b*3+q]*w1+P[c*3+q]*w2;NMp[o*3+q]=N[a*3+q]*w0+N[b*3+q]*w1+N[c*3+q]*w2}
   let h=0;for(const[v,w]of[[a,w0],[b,w1],[c,w2]])h+=w*(W[v*20+9]+W[v*20+13]+.45*(W[v*20+8]+W[v*20+12]));HB[o]=h}}
 // --- landmarks
 let ex=0,ey=0,ez=0,en=0;for(let i=0;i<nv;i++)if(partKind[K[i]]=='eyes'){ex+=P[i*3];ey+=P[i*3+1];ez+=P[i*3+2];en++}ex/=en;ey/=en;ez/=en
 let eL=[0,0,0],eR=[0,0,0],nl=0,nr=0;for(let i=0;i<nv;i++)if(partKind[K[i]]=='eyes'){const e=P[i*3]>0?eL:eR;for(let q=0;q<3;q++)e[q]+=P[i*3+q];P[i*3]>0?nl++:nr++}eL=eL.map(x=>x/nl);eR=eR.map(x=>x/nr)
 const mouth=[0,ey-.068,ez+.02]
 // --- compose
 const col=Buffer.alloc(Sz*Sz*4),aux=Buffer.alloc(Z2*Z2*3,128)
 const stains=[];for(let i=0;i<4;i++){const r=k=>H(i,k,3,seed);stains.push([(r(1)-.5)*.34,ey-.25-r(2)*.75,(r(3)>.3?1:-1)*.12,.05+r(4)*.11])}
 const hgt=new Float32Array(Z2*Z2),rgh=new Float32Array(Z2*Z2).fill(.8),nx=new Float32Array(Z2*Z2),ny=new Float32Array(Z2*Z2)
 for(let pi=0;pi<j.parts.length;pi++){const p=j.parts[pi],t=tileOf(p),w=Math.round(t[2]*Sz),h=Math.round(t[3]*Sz),X0=Math.round(t[0]*Sz),Y0=Math.round(t[1]*Sz)
  const src=p.tex?await img(p.tex,[w,h]):p.flat?Buffer.from(Array.from({length:w*h},()=>[...p.flat,255]).flat()):Buffer.alloc(w*h*4,180); let ml=0,mc=0
  for(let i=0;i<w*h;i++)if(src[i*4+3]>128){ml+=(src[i*4]*.3+src[i*4+1]*.59+src[i*4+2]*.11)/255;mc++}ml/=mc||1
  const tgt=typeof look[p.kind]=='number'?look[p.kind]:0,lin=tgt?Math.pow(tgt/Math.max(ml,.02),1):1
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const s=(y*w+x)*4,o=(Y0+y)*Sz+X0+x;let r=src[s]/255,g=src[s+1]/255,b=src[s+2]/255,a=src[s+3];const has=MK[o]==pi+1
   let L=r*.3+g*.59+b*.11,rough=p.kind=='skin'?.55:p.kind=='hair'?.6:p.kind=='shoes'?.5:p.kind=='eyes'?.12:.88
   let px=PM[o*3],py=PM[o*3+1],pz=PM[o*3+2],nz=NMp[o*3+2],blood=0
   if(tgt){const k=lin,sat=.55;const l2=Math.pow(L*k,.92);const D=look.dye?.[p.kind];if(D){r=l2*D[0];g=l2*D[1];b=l2*D[2]}else{r=mix(l2,r*k,sat);g=mix(l2,g*k,sat);b=mix(l2,b*k,sat)}}
   if(zombie&&has){
    if(p.kind=='skin'){const T=look.skin||[.6,.64,.5];const l=.18+L*.95;r=mix(r,l*T[0]*1.15,.72);g=mix(g,l*T[1]*1.15,.72);b=mix(b,l*T[2]*1.15,.72)
     const m=ss(.5,.72,fbm(px*13,py*13,pz*13,seed));r=mix(r,.30,m*.5);g=mix(g,.19,m*.5);b=mix(b,.25,m*.5)
     const v=1-Math.abs(2*fbm(px*17,py*13,pz*17,seed+40,3)-1),ve=ss(.93,.99,v);r*=1-ve*.45;g*=1-ve*.32;b*=1-ve*.22
     const rot=ss(.655,.70,fbm(px*7,py*7,pz*7,seed+80));if(rot>0){const f=.6+.8*vn(px*90,py*90,pz*90,5);r=mix(r,.30*f,rot);g=mix(g,.055*f,rot);b=mix(b,.045*f,rot);rough=mix(rough,.3,rot)}
     for(const e of[eL,eR]){const d=Math.hypot(px-e[0],(py-e[1])*1.15,(pz-e[2])*.8);const k=1-ss(.014,.036,d);r*=1-k*.72;g*=1-k*.80;b*=1-k*.74}
     if(name=='spitter'||name=='bloater'){const bl=ss(.56,.62,fbm(px*21,py*21,pz*21,seed+120,3));r=mix(r,.40,bl*.5);g=mix(g,.41,bl*.5);b=mix(b,.19,bl*.5);rough=mix(rough,.3,bl)}
    }else if(p.kind=='eyes'){const l=mix(L,.8,.6);r=l*.95;g=l*.93;b=l*.78}
    else if(p.kind=='teeth'){r*=.72;g*=.58;b*=.38}
    else if(p.kind=='hair'){r*=.8;g*=.76;b*=.72}
    else{const d=fbm(px*5,py*5,pz*5,seed+20),lo=ss(.55,.05,py)*.5;const k=cl(.75*ss(.42,.75,d)+lo*.8);r=mix(r,r*.45+.05,k);g=mix(g,g*.42+.038,k);b=mix(b,b*.38+.022,k)}
    // blood, in bind space
    const n1=fbm(px*24,py*24,pz*24,seed+9),front=ss(-.1,.3,nz)
    if(p.kind!='eyes'){const dm=Math.hypot((px-mouth[0])*.9,(py-mouth[1]),(pz-mouth[2])*.55);blood=Math.max(blood,(1-ss(.022,.062,dm+(n1-.5)*.05))*front)
     const below=mouth[1]-py;if(below>-.01){const wd=.04+below*.13,ax=Math.abs(px+ (vn(py*6,1,1,seed)-.5)*.05);const str=vn(px*85,py*5,2,seed+3)*.7+n1*.5;const len=ss(.75+.25*Math.sin(seed),.05,below);blood=Math.max(blood,front*ss(wd*1.3,wd*.3,ax)*ss(.62-.36*len,.80-.36*len,str))}
     blood=Math.max(blood,ss(.42,.60,HB[o]*.62+n1*.45-(1-HB[o])*.25))
     for(const q of stains){const d=Math.hypot(px-q[0],(py-q[1])*.75,(pz-q[2])*.6);const dr=py<q[1]?vn(px*70,py*4,3,seed)*.06:0;blood=Math.max(blood,1-ss(q[3]*.55,q[3],d+(n1-.5)*.12-dr))}
     blood=Math.max(blood,ss(.79,.83,vn(px*60,py*60,pz*60,seed+55))*ss(.45,.6,fbm(px*4,py*4,pz*4,seed+56)))}
    if(p.kind=='hair')blood*=.5
    if(blood>0){const f=.55+.75*n1;const dry=ss(.3,.8,fbm(px*9,py*9,pz*9,seed+70));const R=mix(.34,.20,dry)*f,G=mix(.022,.045,dry)*f,B=mix(.018,.030,dry)*f;const k=blood*.93;r=mix(r,R,k);g=mix(g,G,k);b=mix(b,B,k);rough=mix(rough,mix(.22,.6,dry),k)}
   }else if(!zombie&&has){ // the living: grime and a little blood spatter
    if(look.under!==undefined&&p.kind=='skin'){const nk=j.rest.neck_01[0][1],pv=j.rest.pelvis[0][1],c=py<pv?[.045,.045,.05]:look.under,k=c?(py<pv?1:ss(nk-.004,nk-.012,py)*(1-ss(.5,.9,HB[o]))):0;if(k>0){r=mix(r,c[0],k);g=mix(g,c[1],k);b=mix(b,c[2],k);rough=mix(rough,.9,k)}} // an undershirt and long johns, where the outer clothes gape{ // the survivor: grime and a little blood spatter
    const d=fbm(px*6,py*6,pz*6,seed+20),lo=ss(.45,.05,py)*.5;const k=p.kind=='skin'||p.kind=='eyes'?.18*ss(.5,.75,d):cl(.45*ss(.45,.75,d)+lo*.7);r=mix(r,r*.5+.05,k);g=mix(g,g*.47+.038,k);b=mix(b,b*.42+.024,k)
    const sp=p.kind=='skin'?0:.7*ss(.86,.9,vn(px*55,py*55,pz*55,seed+55))*ss(.5,.62,fbm(px*4,py*4,pz*4,seed+56));if(p.kind!='eyes'){r=mix(r,.2,sp);g=mix(g,.02,sp);b=mix(b,.02,sp);rough=mix(rough,.35,sp)}}
   if(name=='player_m'&&p.kind=='hair'){r*=.34;g*=.27;b*=.21}
   const q=o*4;col[q]=cl(r)*255;col[q+1]=cl(g)*255;col[q+2]=cl(b)*255;col[q+3]=(p.kind=='hair'||p.kind=='top'||p.kind=='legs')?a:255
   const zx=Math.floor((X0+x)*Z2/Sz),zy=Math.floor((Y0+y)*Z2/Sz),zo=zy*Z2+zx;hgt[zo]=cl(r)*.3+cl(g)*.59+cl(b)*.11;rgh[zo]=rough}
  // normals: authored map if there is one, else derived from luminance
  const w2=Math.round(t[2]*Z2),h2=Math.round(t[3]*Z2),X2=Math.round(t[0]*Z2),Y2=Math.round(t[1]*Z2)
  const nb=p.nrm?await img(p.nrm,[w2,h2]):null;let grey=false;if(nb){let d=0;for(let i=0;i<w2*h2;i+=97)d+=Math.abs(nb[i*4]-nb[i*4+2]);grey=d/(w2*h2/97)<12}
  const st=p.kind=='skin'?1.6:p.kind=='eyes'?0:p.kind=='hair'?1.2:2.4
  for(let y=0;y<h2;y++)for(let x=0;x<w2;x++){const o=(Y2+y)*Z2+X2+x;const at=(xx,yy)=>hgt[(Y2+cl(yy,0,h2-1))*Z2+X2+cl(xx,0,w2-1)]
   let dx=(at(x-1,y)-at(x+1,y))*st*.5,dy=(at(x,y-1)-at(x,y+1))*st*.5
   if(nb){const i=(y*w2+x)*4;if(grey){const g=(xx,yy)=>nb[(cl(yy,0,h2-1)*w2+cl(xx,0,w2-1))*4]/255;dx=(g(x-1,y)-g(x+1,y))*2+dx*.4;dy=(g(x,y-1)-g(x,y+1))*2+dy*.4}else{dx=(nb[i]/127.5-1)+dx*.4;dy=-(nb[i+1]/127.5-1)+dy*.4}}
   nx[o]=cl(dx,-.9,.9);ny[o]=cl(-dy,-.9,.9)}}
 // grow islands outward so mip levels never pull in background colour
 {let mk=new Uint8Array(MK);for(let it=0;it<14;it++){const nk=new Uint8Array(mk);for(let y=0;y<Sz;y++)for(let x=0;x<Sz;x++){const o=y*Sz+x;if(mk[o])continue;let r=0,g=0,b=0,a=0,n=0,k=0;for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=Sz||Y>=Sz)continue;const q=Y*Sz+X;if(!mk[q])continue;r+=col[q*4];g+=col[q*4+1];b+=col[q*4+2];a+=col[q*4+3];n++;k=mk[q]}if(n){col[o*4]=r/n;col[o*4+1]=g/n;col[o*4+2]=b/n;col[o*4+3]=a/n;nk[o]=k}}mk=nk}}
 for(let i=0;i<Z2*Z2;i++){aux[i*3]=nx[i]*127+128;aux[i*3+1]=ny[i]*127+128;aux[i*3+2]=rgh[i]*255}
 await sharp(col,{raw:{width:Sz,height:Sz,channels:4}}).webp({quality:zombie?80:84,alphaQuality:70}).toFile(path.join(OUT,name+'_c.webp'))
 await sharp(aux,{raw:{width:Z2,height:Z2,channels:3}}).webp({quality:82}).toFile(path.join(OUT,name+'_n.webp'))
 // --- LODs
 const BUD=zombie?[{skin:2300,eyes:64,teeth:120,hair:700,top:1200,legs:850,shoes:460,extra:300},{skin:620,eyes:24,teeth:24,hair:220,top:380,legs:260,shoes:120,extra:80}]:[{skin:3000,eyes:172,hair:1400,top:2600,legs:1300,shoes:900,extra:700},{skin:700,eyes:24,hair:300,top:500,legs:300,shoes:140,extra:90}]
 const lods=BUD.map((B,li)=>{const out=[];j.parts.forEach((p,pi)=>{const id=[];for(let t=0;t<I.length;t+=3)if(K[I[t]]==pi)id.push(I[t],I[t+1],I[t+2]);const src=new Uint32Array(id),tg=Math.min((p.bud?p.bud[li]:B[p.kind])*3,src.length)
   // extra budget on the head: weight attributes with UV + a head flag
   const at=new Float32Array(nv*3);for(let i=0;i<nv;i++){at[i*3]=UV[i*2];at[i*3+1]=UV[i*2+1];at[i*3+2]=W[i*20+5]}
   let r=MS.simplifyWithAttributes(src,P,3,at,3,[.4,.4,.2],null,tg,1,['Prune'])[0]
   if(r.length>tg*1.35){try{r=MS.simplifyWithAttributes(src,P,3,at,3,[.2,.2,.1],null,tg,1,['Prune','Permissive'])[0]}catch(e){}}
   if(r.length>tg*1.6)r=MS.simplifySloppy(src,P,3,null,tg,1)[0]
   for(const x of r)out.push(x)});return out})
 // compact verts: LOD1 verts first so shadows/corpses touch a tight range
 const map=new Int32Array(nv).fill(-1),ord=[];for(const l of[lods[1],lods[0]])for(const i of l)if(map[i]<0){map[i]=ord.length;ord.push(i)}
 const n=ord.length;if(n>65535)throw'too many verts'
 const S=16000,pos=new Int16Array(n*4),nor=new Int8Array(n*4),uv=new Uint16Array(n*2),si=new Uint8Array(n*4),sw=new Uint8Array(n*4)
 ord.forEach((i,k)=>{for(let q=0;q<3;q++){pos[k*4+q]=Math.round((P[i*3+q]-(q==1?1:0))*S);nor[k*4+q]=Math.round(cl(N[i*3+q],-1,1)*127)}uv[k*2]=Math.round(UV[i*2]*65535);uv[k*2+1]=Math.round(UV[i*2+1]*65535)
  const w=[...W.subarray(i*20,i*20+20)].map((v,b)=>[v,b]).sort((a,b)=>b[0]-a[0]).slice(0,4);const s=w.reduce((a,b)=>a+b[0],0)||1;let q8=w.map(x=>Math.round(x[0]/s*255));q8[0]+=255-q8.reduce((a,b)=>a+b,0);w.forEach((x,q)=>{si[k*4+q]=x[1];sw[k*4+q]=q8[q]});pos[k*4+3]=KIND.indexOf(partKind[K[i]])})
 const idx=lods.map(l=>new Uint16Array(l.map(i=>map[i])))
 const joints=j.bones.map(b=>j.rest[b][0]),align=j.bones.map(b=>{const t=J2T[b];if(!t)return[0,0,0,1];const s=j.rest[b][0],e=t[0]=='*'?null:j.rest[t[0]][0];const d=e?[e[0]-s[0],e[1]-s[1],e[2]-s[2]]:(()=>{const f=j.rest[b=='hand_l'?'lowerarm_l':'lowerarm_r'][0];const tl=j.rest[b][1];return[tl[0]-s[0],tl[1]-s[1],tl[2]-s[2]]})();return qFrom(d,t[1])})
 const bufs=[pos,nor,uv,si,sw,...idx].map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength));let off=0;const views=bufs.map(b=>{const v=[off,b.length];off+=b.length+(4-b.length%4)%4;return v})
 let top=0;for(let i=0;i<nv;i++)top=Math.max(top,P[i*3+1])
 const head=Buffer.from(JSON.stringify({n,scale:S,yoff:1,views,tris:idx.map(i=>i.length/3),joints,align,toe:[j.rest.toe_l[0],j.rest.toe_r[0]],height:top,eye:[ex,ey,ez],zombie}));const pl=(4-(head.length+4)%4)%4
 const lenb=Buffer.alloc(4);lenb.writeUInt32LE(head.length+pl);const body=Buffer.alloc(off);bufs.forEach((b,i)=>b.copy(body,views[i][0]))
 fs.writeFileSync(path.join(OUT,name+'.chr'),Buffer.concat([lenb,head,Buffer.alloc(pl,32),body]))
 console.log(name,'v',n,'tris',idx.map(i=>i.length/3),'h',top.toFixed(2),'kb',['.chr','_c.webp','_n.webp'].map(e=>fs.statSync(path.join(OUT,name+e)).size>>10).join('/'))}
await Promise.all([]);for(const n of names)await run(n)
