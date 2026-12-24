"""usage: export.py <scene> : baked arrays + geometry -> assets/<scene>.bin/.json + lightmaps; also collects the texture list"""
import sys, os, importlib, json, numpy as np
sys.path.insert(0, os.path.dirname(__file__)); from geo import *; from materials import MATS; from PIL import Image
MOD=sys.argv[1]; mod=importlib.import_module(MOD); S=mod.S; CFG=getattr(mod,'BAKE',{}); AS=os.path.join(os.path.dirname(__file__),'..','assets'); os.makedirs(AS,exist_ok=True); D=dict(np.load(f'{RAW}/baked/{MOD}.npz'))
C=np.array([[1,0,0],[0,0,1],[0,-1,0.]]); LAY=['sky','sun','lamp']; VS=dict(sky=CFG.get('vs',{}).get('sky',1.5),sun=CFG.get('vs',{}).get('sun',2.0),lamp=CFG.get('vs',{}).get('lamp',3.0))
glassy=lambda m: S.modelmats[m]['glass'] if m.startswith('m:') else MATS[m]['k'] in('glass','decal','sheer')
import bakesplit
A,V,DY=bakesplit.split(S,glassy)
if A: bakesplit.packall(S,A,CFG,float(os.environ.get('LS','1')),apply=True,sizes={r:D[f'A_{r}_sky'].shape[0] if f'A_{r}_sky' in D else D[f'A_{r}_lamp'].shape[0] for r in A})
for key,ps in (('V',V),('D',DY)):
    o=0
    for p in ps: p.flags['lm']={l:D[f'{key}_{l}'][o:o+len(p.P)] for l in LAY if f'{key}_{l}' in D}; o+=len(p.P)
enc=lambda a,s: (np.clip(np.sqrt(np.maximum(a.astype('f8'),0)/s),0,1)*255+.5).astype('u1')
rooms={}
for r,i in S.rooms.items():
    if r.startswith('_'): continue
    b=i.get('box'); rooms[r]=dict(box=None if b is None else [b[0],b[4],-b[3],b[1],b[5],-b[2]])
for r in A:
    if r.startswith('_'): continue
    lm={}
    for l in LAY:
        k=f'A_{r}_{l}'
        if k not in D: continue
        a=D[k].astype('f8'); s=float(max(np.percentile(a,99.8)*1.25,.02)); Image.fromarray(enc(a,s)).save(f'{AS}/lm_{MOD}_{r}_{l}.webp',quality=90,method=5); lm[l]=[f'lm_{MOD}_{r}_{l}.webp',round(s,4)]
    rooms[r]['lm']=lm
buf=bytearray(); chunks=[]
def put(a):
    while len(buf)%4: buf.append(0)
    o=len(buf); buf.extend(a.tobytes()); return o
groups={}
for p in S.parts:
    if p.room.startswith('_'): continue
    split=p.flags.get('split'); groups.setdefault((p.room,-1 if p.node is None else p.node,p.mat,p.lm,bool(p.flags.get('shell')),split),[]).append(p)
for (room,node,mat,lm,shell,split),ps in groups.items():
    P=np.vstack([p.P for p in ps]); N=np.vstack([p.N for p in ps]); UV=np.vstack([p.UV for p in ps]); n=np.cumsum([0]+[len(p.P) for p in ps]); T=np.vstack([p.T+o for p,o in zip(ps,n)])
    if node>=0: nd=S.nodes[node]; P=(P-nd['pos'])@nd['rot']; N=N@nd['rot']
    if not mat.startswith('m:') and MATS[mat]['t'] and MATS[mat]['s']>0: UV=UV/MATS[mat]['s']
    cols=[np.round(P*20000).astype('i4'),np.round(N*400).astype('i4'),np.round(UV*4000).astype('i4')]
    if lm=='a': cols.append(np.round(np.vstack([p.U2 for p in ps])*65535).astype('i4'))
    else: L=[enc(np.vstack([p.flags['lm'][l] for p in ps]),VS[l]) if l in ps[0].flags['lm'] else np.zeros((len(P),3),'u1') for l in LAY]
    key=np.hstack(cols); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); o=np.argsort(ix); rk=np.empty_like(o); rk[o]=np.arange(len(o)); ix=ix[o]; T=rk[inv.ravel()][T]; T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
    P,N,UV=P[ix]@C.T,N[ix]@C.T,UV[ix]; UV=UV-np.floor(UV.min(0)); lo,hi=P.min(0),P.max(0); sc=np.maximum(hi-lo,1e-6)
    c=dict(r=room,n=node,m=mat,v=len(P),i=len(T)*3,lo=[round(float(x),5) for x in lo],sc=[round(float(x),5) for x in sc])
    q=np.zeros((len(P),4),'<u2'); q[:,:3]=np.round((P-lo)/sc*65535); c['p']=put(q); q=np.zeros((len(P),4),'<i2'); q[:,:3]=np.round(N*32767); c['nn']=put(q); c['uv']=put(UV.astype('<f4'))
    if shell: c['shell']=1
    if split: c['split']=split
    if lm=='a': c['u2']=put(np.round(np.clip(np.vstack([p.U2 for p in ps])[ix],0,1)*65535).astype('<u2'))
    else: q=np.zeros((len(P),12),'u1'); [q.__setitem__((slice(None),slice(k*4,k*4+3)),L[k][ix]) for k in range(3)]; c['lm']=put(q)
    c['ix']=put(T.astype('<u4' if len(P)>65535 else '<u2')); chunks.append(c)
def yq(R3): Q=C@R3@C.T; return [round(float(x),6) for x in Q.T.ravel()]
nodes=[dict(name=n['name'],room=n['room'],pos=[round(float(x),5) for x in C@n['pos']],rot=yq(n['rot']),ia=n['ia']) for n in S.nodes]
cols=[]
for c in S.cols:
    if c['room'].startswith('_'): continue
    pos,R3=c['c'],c['rot']
    if c['node'] is not None: nd=S.nodes[c['node']]; pos=(pos-nd['pos'])@nd['rot']; R3=nd['rot'].T@R3
    cols.append(dict(r=c['room'],n=-1 if c['node'] is None else c['node'],c=[round(float(x),4) for x in C@pos],h=[round(float(x),4) for x in (c['h'][0],c['h'][2],c['h'][1])],q=yq(R3),**({'t':c['tag']} if c['tag'] else {})))
# furniture collision: a light triangle soup per room, decimated through vertex clustering
soup={}
for p in S.parts:
    if p.flags.get('colmesh') and p.node is None:
        g=.03; k=np.round(p.P/g).astype('i8'); u,f,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); T=inv.ravel()[p.T]; T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]; T=np.unique(np.sort(T,1),axis=0); a=soup.setdefault(p.room,[[],[],0]); a[0].append(p.P[f]@C.T); a[1].append(T+a[2]); a[2]+=len(f)
tri=[]
for r,(P,T,_) in soup.items(): P=np.vstack(P).astype('<f4'); T=np.vstack(T).astype('<u4'); tri.append(dict(r=r,p=put(P),v=len(P),ix=put(T),i=len(T)*3))
marks={k:{**{a:(b if not isinstance(b,np.floating) else float(b)) for a,b in m.items() if a!='pos'},'pos':[round(float(x),4) for x in C@m['pos']]} for k,m in S.marks.items()}
opens=[dict(a=a,b=b,q=[[round(float(x),3) for x in C@np.array(p,'f8')] for p in q],d=d) for a,b,q,d in S.open]
used={c['m'] for c in chunks}; mats={}
for m in used: 
    if m.startswith('m:'): d=S.modelmats[m]; mats[m]=dict(model=1,size=round(S.modelsize[m],3),**{k:d[k] for k in('diff','nor','arm','em','color','rough','metal','alpha','ds','glass')},dir=os.path.basename(d['dir']))
    else: mats[m]=MATS[m]
json.dump(dict(name=MOD,vs=[VS[l] for l in LAY],rooms=rooms,chunks=chunks,nodes=nodes,cols=cols,tri=tri,marks=marks,opens=opens,mats=mats),open(f'{AS}/{MOD}.json','w'),separators=(',',':'),default=float); open(f'{AS}/{MOD}.bin','wb').write(buf)
print(MOD,'chunks',len(chunks),'verts',sum(c['v'] for c in chunks),'tris',sum(c['i'] for c in chunks)//3,'bin %.1f MB'%(len(buf)/1e6),'mats',len(mats))
