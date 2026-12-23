"""Packs lightmap charts and writes the bake scene (prep), then turns the baked light into web assets (pack).
build.py prep|pack TEX_DIR MODELS.npz WORK_DIR DATA_DIR"""
import sys, json, math, gzip, struct, numpy as np
import geo; mode,TEX,MOD,WORK,DATA = sys.argv[1:6]; geo.init(TEX,MOD)
import school; from geo import *; sc = school.sc
PG, PAD = 2048, 4; LM = [s for s in sc.surfs]
def chart_layout():
    for s in LM: s.W,s.H = max(4,math.ceil(s.w*s.dens)),max(4,math.ceil(s.h*s.dens))
    pages = [[]]; order = sorted(LM,key=lambda s:(-s.H,-s.W)); sky = [np.zeros(PG,int)]
    for s in order:   # skyline, bottom-left
        w,h = s.W+2*PAD,s.H+2*PAD; best = None
        for p,k in enumerate(sky):
            xs = np.unique(np.concatenate([[0],np.nonzero(np.diff(k))[0]+1])); xs = xs[xs+w<=PG]
            for x in xs:
                y = k[x:x+w].max()
                if y+h <= PG and (best is None or (p,y,x) < best): best = (p,y,x)
            if best: break
        if not best: sky.append(np.zeros(PG,int)); best = (len(sky)-1,0,0)
        p,y,x = map(int,best); sky[p][x:x+w] = y+h; s.pg,s.px,s.py = p,x+PAD,y+PAD
    return len(sky)
NP = chart_layout()
def tri(I_): return np.array(I_,np.int32).reshape(-1,3)
def proto_aux(m):
    """Receiver points pulled slightly towards the adjacent faces, so vertices touching other surfaces still see out."""
    c = np.zeros_like(m.P); k = np.zeros(len(m.P)); g = m.P[m.I].mean(1); [np.add.at(c,m.I[:,j],g) for j in range(3)]; [np.add.at(k,m.I[:,j],1) for j in range(3)]; d = c/np.maximum(k,1)[:,None]-m.P; d[k==0] = 0; l = np.linalg.norm(d,axis=1,keepdims=True); return m.P+d*np.minimum(.012,.3*l)/(l+1e-9)
def pose(i):
    a = i['ry']; y = 0
    if i.get('dyn') is not None: a += sc.doors[i['dyn']]['a']
    a = math.radians(a); c,q = math.cos(a),math.sin(a); return np.array([[c,0,q],[0,1,0],[-q,0,c]]),np.array([i['x'],i['y'],i['z']]),i['s']
CELL = {c:i for i,c in enumerate(sc.cells)}
def roomof(p):
    for c,b in sc.cells.items():
        b = b['b']
        if c not in ('ext','doors') and b[0]-.1<=p[0]<=b[3]+.1 and b[1]-.1<=p[1]<=b[4]+.1 and b[2]-.1<=p[2]<=b[5]+.1: return c
    return 'doors'
PROBES = []   # reflection probes, grouped by cell
for c,nx,nz,ys in (('c1',9,1,(1.5,)),('c2',9,1,(1.6,)),('prim',2,1,(1.6,)),('cant',3,1,(1.6,)),('rus',2,1,(1.6,)),('chem',2,1,(1.7,)),('geo',2,1,(1.6,)),('inf',2,1,(1.7,)),('vest',2,1,(1.6,)),('ward',2,1,(1.9,)),('gym',2,1,(2.2,)),('stair',1,2,(1.5,3.2,5.2,6.9)),('wc',1,2,(1.6,))):
    b = sc.cells[c]['b']; sc.cells[c]['pr'] = [len(PROBES),nx*nz*len(ys)]
    for y in ys:
        for i in range(nx):
            for k in range(nz): PROBES.append((c,(b[0]+(b[3]-b[0])*(i+.5)/nx,b[1]+y,b[2]+(b[5]-b[2])*(k+.5)/nz)))
def prep():
    V,N,Q,F,C,T_,TA,TO,TK = [],[],[],[],[],[],[],[],[]; n = 0; aux = {}
    for i in sc.inst:
        m = sc.protos[i['p']]; aux.setdefault(i['p'],proto_aux(m)); R,t,k = pose(i); V.append(m.P*k@R.T+t); N.append(m.N@R.T); Q.append(aux[i['p']]*k@R.T+t); F.append(m.F); cell = i['cell'] if i['cell']!='doors' else 'doors'; C.append(np.full(len(m.P),CELL[cell])); f = m.F[m.I[:,0]]; T_.append(m.I+n); TA.append(np.where((f&EMIT)[:,None]>0,np.where(f[:,None]&ART,m.E[m.I].mean(1),[[3.0,3.0,2.7]]),m.A[m.I].mean(1))); TO.append(np.where(f&CUT,np.where(f&ART,.7,.62),1.)); TK.append(np.where(f&GLASS,-3,np.where(f&EMIT,-2,-1))|0); n += len(m.P)
    nR = n; ko = 0; charts = []; mask = []
    for ci,s in enumerate(LM):
        for p,uv,I_,c,lift,alb,fl in s.G:
            if lift: continue
            V.append(s.world(p)); T_.append(tri(I_)+n); TA.append(np.tile(alb,(len(I_),1))); TO.append(np.ones(len(I_))); TK.append(np.full(len(I_),ci)); n += len(p)
        X,Y = np.meshgrid((np.arange(s.W)+.5)*s.w/s.W,(np.arange(s.H)+.5)*s.h/s.H); ok = np.zeros(X.shape,bool); e = 1e-4
        for a,b,c,d in s.valid: ok |= (X>a-e)&(X<c+e)&(Y>b-e)&(Y<d+e)
        mask.append(ok.ravel()); charts.append((*s.o,*s.u,*s.v,*s.n,s.w,s.h,s.W,s.H,CELL[s.cell],int(s.ext),ko,0)); ko += s.W*s.H
    V = np.vstack(V); T_ = np.vstack(T_); lampk = {(.2,.2):1}
    W = [(*w['c'],*w['u'],*w['v'],*w['n'],CELL[w['cell']]) for w in sc.wins]; L_ = [(*l['c'],l['w'],l['d'],*l['e'],1 if l['w']==.2 else 0,l['fl'],CELL[l['cell']]) for l in sc.lamps]
    with open(f'{WORK}/bake.bin','wb') as f:
        f.write(np.array([0x5C4001,len(V),len(T_),nR,len(LM),ko,len(W),len(L_),len(CELL),CELL['ext']],np.int32).tobytes()); w = lambda a,t:f.write(np.ascontiguousarray(a,t).tobytes())
        w(V,'f4'); w(T_,'i4'); w(np.vstack(TA),'f4'); w(np.concatenate(TO),'f4'); w(np.concatenate(TK),'i4'); w(np.vstack(Q),'f4'); w(np.vstack(N),'f4'); w(np.concatenate(F),'i4'); w(np.concatenate(C),'i4'); w(np.array(charts),'f4'); w(np.concatenate(mask),'u1'); w(np.array(W),'f4'); w(np.array(L_),'f4'); w(np.array([len(PROBES)]),'i4'); w(np.array([(*p,CELL[c]) for c,p in PROBES]),'f4')
    print('pages',NP,'fill %.2f'%(sum((s.W+8)*(s.H+8) for s in LM)/(NP*PG*PG)),'texels',ko,'receivers',nR,'tris',len(T_))
if mode == 'prep': prep()
else: import pack_web; pack_web.run(globals())
