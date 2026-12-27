#!/usr/bin/env python3
"""Stage 4b - refine the surveyed ground: pavement runs up to shopfronts, and streets OSM records as sett keep their Belgian block."""
import pickle, numpy as np, shapely, multiprocessing as mp, time
from common import *; from ground import X0,Y0,TILE, enc, polys, pg, ROAD, WALK, YARD, log
SETT=18; G={}
def dec(p,ox,oy):
    xy=p['xy'].astype(float)/100+[ox,oy]; o=q=0; R=[]
    for c,n in zip(p['c'],p['nr']):
        rs=[]
        for _ in range(n): rs.append(xy[o:o+p['rl'][q]]); o+=int(p['rl'][q]); q+=1
        R.append((int(c),pg(shapely.make_valid(shapely.Polygon(rs[0],rs[1:])))))
    return R
def job(t):
    ox,oy=X0+t[0]*TILE,Y0+t[1]*TILE; box=shapely.box(ox,oy,ox+TILE,oy+TILE); out=[]; a=b=0.
    s=G['ST'].query(box.buffer(5),predicate='intersects'); w=G['CT'].query(box,predicate='intersects')
    if not len(s) and not len(w): return t,None,0,0
    P=dec(G['gr'][t]['poly'],ox,oy); st=None
    if len(s):
        wk=[p for c,p in P if c==WALK]
        if wk: st=shapely.intersection(shapely.union_all(shapely.buffer(G['S'][s],5,quad_segs=2)),shapely.union_all(wk).buffer(6.5,quad_segs=2),grid_size=.01); st=pg(st)
    co=pg(shapely.union_all(G["C"][w],grid_size=.01)) if len(w) else None
    for c,p in P:
        m,k=(st,WALK) if c==YARD and st is not None else (co,SETT) if c==ROAD and co is not None else (None,0)
        if m is None or not p.intersects(m): out.append((c,p)); continue
        A=polys(pg(shapely.intersection(p,m,grid_size=.01))); out+=[(k,x) for x in A]; out+=[(c,x) for x in polys(pg(shapely.difference(p,m,grid_size=.01)))]
        if k==WALK: a+=sum(x.area for x in A)
        else: b+=sum(x.area for x in A)
    return t,enc(out,ox,oy),a,b
if __name__=='__main__':
    gr=pickle.load(open(WORK/'ground_base.pkl','rb')); G['gr']=gr
    z=np.load(WORK/'bk_stage2.npz'); V,ro,po,fl=z['V'][:,:2],z['ro'],z['po'],z['flag']; B=np.nonzero(fl&1)[0]; S=[]
    for b in B:
        for p in range(po[b],po[b+1]):
            v=V[ro[p]:ro[p+1]]
            if len(v)>2: S.append(shapely.Polygon(v))
    G['S']=np.array(S); G['ST']=shapely.STRtree(G['S']); log('storefront parts',len(S))
    C=[]; W_={'residential':7,'tertiary':9,'secondary':10,'unclassified':7,'service':4,'living_street':7,'primary':10}
    for w in pickle.load(open(WORK/'osm.pkl','rb'))['ways']:
        t=w[-1]
        if t.get('surface') in('sett','cobblestone','unhewn_cobblestone') and t.get('highway') in W_: c=np.array(w[1]); C.append(shapely.LineString(np.column_stack(ll2xy(c[:,0],c[:,1]))).buffer(W_[t['highway']],cap_style='flat'))
    G['C']=np.array(C); G['CT']=shapely.STRtree(G['C']); log('sett streets',len(C)); a=b=0
    with mp.Pool(4) as p:
        for t,e,x,y in p.imap_unordered(job,list(gr),32):
            a+=x; b+=y
            if e is not None: gr[t]['poly']=e
    # lidar saw the masonry towers, not the roadway passing through them: use the fitted bridge profile instead
    import json; n=0
    for name,br in json.load(open(OUT/'landmarks.json'))['bridges'].items():
        A=np.array(br['a'][:2]); C_=np.array(br['c'][:2]); L=br['L']; u=(C_-A)/L; s0,z0=np.array(br['s']),np.array(br['z'])
        for t,r in gr.items():
            if 'deck' not in r: continue
            x=X0+t[0]*TILE+np.arange(65)*4; y=Y0+t[1]*TILE+np.arange(65)*4; X,Y=np.meshgrid(x,y); q=(X-A[0])*u[0]+(Y-A[1])*u[1]; d=np.abs((X-A[0])*u[1]-(Y-A[1])*u[0]); m=(d<30)&(q>s0[0])&(q<s0[-1])
            if m.any(): f=np.clip(np.minimum(q-s0[0],s0[-1]-q)/40,0,1); p=np.interp(q,s0,z0); r['deck'][m]=(r['deck']*(1-f)+p*f)[m]; n+=1
    log('bridge decks regraded on',n,'tiles')
    dem=np.load(WORK/'dem4.npy'); dem=np.maximum(np.where(np.isnan(dem),-1.5,dem),-2.5)
    for t,r in gr.items(): r['terrain']=dem[t[1]*64:t[1]*64+65,t[0]*64:t[0]*64+65].astype(np.float32)
    pickle.dump(gr,open(WORK/'ground.pkl','wb')); log(f'paved to shopfronts {a/1e6:.2f} km2, Belgian block {b/1e6:.3f} km2')
