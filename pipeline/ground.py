#!/usr/bin/env python3
"""Stage 4 - the ground.  Every 256 m tile becomes an exact partition into surface classes
(city planimetrics, 2022 survey) draped on lidar terrain, plus raised decks (bridges, highways,
elevated rail, boardwalk) whose heights are read from the lidar surface.   -> data/work/ground.pkl"""
import sys, time, json, pickle, multiprocessing as mp
import numpy as np, shapely
from scipy import ndimage as ndi
from common import *
from dem import B4
X0,Y0,X1,Y1=B4; T0=time.time()
def log(*a): print(f'[{time.time()-T0:5.0f}s]',*a,flush=True)
ROAD,WALK,YARD,PARK,CEM,BEACH,LOT,POND,POOL,COURT,FIELD,TRACK,MARSH,VACANT,BALLAST,PIER,MEDIAN,PLAZA=range(18)
D_ROAD,D_PED,D_RAIL,D_BOARD=32,33,34,35
G={}
def simp(g,t): g=shapely.simplify(g,t); return g[~shapely.is_empty(g)]
def prep():
    L={}
    g,_=geoms('roadbed'); L['road']=simp(shapely.make_valid(g),.12)
    g,_=geoms('sidewalk'); L['walk']=simp(shapely.make_valid(g),.12); log('road/walk')
    g,d=geoms('hydro'); fc=np.array(d['feat_code']); g=shapely.make_valid(g)
    L['pond']=simp(g[np.isin(fc,['2600','2610'])],.3); L['sea']=simp(g[np.isin(fc,['2620','2630','2660'])],.3); L['marsh']=simp(g[fc=='2640'],.5); L['beach']=simp(g[fc=='2650'],.4)
    g,d=geoms('hydrostruct'); fc=np.array(d['feat_code']); L['pier']=simp(shapely.make_valid(g[np.isin(fc,['2800','2810'])]),.2)
    g,_=geoms('pools'); L['pool']=simp(g,.1)
    g,d=geoms('parks'); fc=np.array(d['feat_code']); lu=np.array(d['landuse']); g=shapely.make_valid(g)
    L['court']=simp(g[np.isin(fc,['4910','4970'])],.1); L['field']=simp(g[np.isin(fc,['4900','4920','4930'])],.2); L['track']=simp(g[fc=='4960'],.2)
    L['park']=simp(g[(fc=='4980')&~np.isin(lu,['Triangle/Plaza','Parkway','Mall'])|(fc=='4940')|(fc=='4985')],.3); L['plaza']=simp(g[(fc=='4980')&np.isin(lu,['Triangle/Plaza','Mall'])],.2)
    g,d=geoms('openspace'); fc=np.array(d['feature_co']); g=shapely.make_valid(g); L['cem']=simp(g[fc=='2500'],.4); L['rec']=simp(g[fc=='2510'],.3); L['vac']=simp(g[fc=='2520'],.3)
    g,_=geoms('parkinglot'); L['lot']=simp(shapely.make_valid(g),.15)
    g,d=geoms('median'); sc=np.array(d['sub_code']); L['median']=simp(shapely.make_valid(g[np.isin(sc,['360020','360080','360050','360030','360040'])]),.08)
    g,d=geoms('railline'); fc=np.array(d['feat_code']); L['ballast']=shapely.buffer(simp(g[np.isin(fc,['2400','2440','2420'])],.1),2.3,quad_segs=1,cap_style='flat')
    g,_=geoms('boro'); L['land']=shapely.make_valid(g); log('layers')
    # decks
    g,d=geoms('transport'); fc=np.array(d['feat_code']); g=shapely.make_valid(g); 
    L['d_road']=simp(g[np.isin(fc,['2300','2350'])],.12); L['d_ped']=simp(g[fc=='2330'],.1); L['d_rail']=simp(g[np.isin(fc,['2320','2340'])],.12)
    b,_=geoms('boardwalk'); L['d_board']=simp(shapely.make_valid(b),.12)
    st,d2=geoms('railstruct'); L['d_sta']=simp(st[np.isin(np.array(d2['feat_code']),['2140'])],.12)
    return L
def deck_raster(L):
    """2 m deck-height field: windowed low-percentile of lidar inside the deck outlines, then smoothed and extended"""
    from rasterio.features import rasterize; from rasterio.transform import from_origin
    H,W=(Y1-Y0)//2,(X1-X0)//2; dsm=np.load(WORK/'dsm1.npy',mmap_mode='r')
    d=np.stack([dsm[0::2,0::2],dsm[1::2,0::2],dsm[0::2,1::2],dsm[1::2,1::2]]).astype(np.float32); d[d==0]=np.nan; import warnings; warnings.simplefilter('ignore'); d=np.nanmin(d,0)*.01-20
    out=np.full((H,W),np.nan,np.float32); tf=from_origin(X0,Y1,2,2)
    for names,rad,pct in((['d_board'],3,40),(['d_ped'],2,50),(['d_road'],4,45),(['d_rail'],3,50)):
        g=np.concatenate([L[n] for n in names]); m=rasterize([(x,1) for x in shapely.buffer(g,-.8) if not x.is_empty],out_shape=(H,W),transform=tf,dtype='uint8')[::-1]>0
        full=rasterize([(x,1) for x in g],out_shape=(H,W),transform=tf,dtype='uint8')[::-1]>0
        lab,n=ndi.label(ndi.binary_dilation(full,iterations=6))
        for i,s in enumerate(ndi.find_objects(lab)):
            mm=m[s]&(lab[s]==i+1)&~np.isnan(d[s]); 
            if mm.sum()<4: mm=full[s]&(lab[s]==i+1)&~np.isnan(d[s])
            if not mm.any(): continue
            z=np.where(mm,d[s],0).astype(np.float32); med=np.full(z.shape,np.nan,np.float32); jj,ii=np.nonzero(mm)
            P=np.pad(np.where(mm,d[s],np.nan),rad,constant_values=np.nan)
            for a in range(0,len(jj),200000):
                J,I=jj[a:a+200000],ii[a:a+200000]; k=np.arange(2*rad+1); w=P[J[:,None,None]+k[None,:,None],I[:,None,None]+k[None,None,:]].reshape(len(J),-1); med[J,I]=np.nanpercentile(w,pct,axis=1)
            for sig in(3,2):
                w=ndi.gaussian_filter(mm.astype(np.float32),sig); med=np.where(mm,ndi.gaussian_filter(np.where(mm,med,0),sig)/np.maximum(w,1e-6),np.nan)
            idx=ndi.distance_transform_edt(~mm,return_distances=False,return_indices=True); ext=med[idx[0],idx[1]]; near=ndi.binary_dilation(full[s]&(lab[s]==i+1),iterations=5)
            o=out[s]; take=near&(np.isnan(o)|full[s]&(lab[s]==i+1)); o[take]=ext[take]
    np.save(WORK/'deck2.npy',out); log('deck raster',np.isfinite(out).mean()); return out
def pg(g):
    """keep only the areal part of an overlay result"""
    if g is None or g.is_empty or g.geom_type in('Polygon','MultiPolygon'): return g
    a=[x for x in shapely.get_parts(shapely.get_parts(np.atleast_1d(g))) if x.geom_type=='Polygon']
    return shapely.multipolygons(a) if a else shapely.Polygon()
def polys(g):
    o=[]
    for x in np.atleast_1d(shapely.get_parts(shapely.get_parts(np.atleast_1d(g)))):
        if x.geom_type=='Polygon' and x.area>.12: o.append(x)
    return o
def enc(ps,ox,oy):
    """[(class,poly)] -> arrays in cm relative to tile corner"""
    c,nr,rl,xy=[],[],[],[]
    for k,p in ps:
        rs=[p.exterior,*[r for r in p.interiors if abs(shapely.Polygon(r).area)>.15]]
        R=[]
        for i,r in enumerate(rs):
            a=np.round((shapely.get_coordinates(r)[:-1]-[ox,oy])*100).astype(int); a=a[np.any(a!=np.roll(a,1,0),1)]
            if len(a)>2: R.append(a)
            elif i==0: break
        if not R: continue
        c.append(k); nr.append(len(R)); rl+=[len(a) for a in R]; xy+=R
    return dict(c=np.array(c,np.uint8),nr=np.array(nr,np.uint16),rl=np.array(rl,np.uint16),xy=np.clip(np.concatenate(xy),-32000,32000).astype(np.int16) if xy else np.zeros((0,2),np.int16))
def tile(t):
    i,j=t; ox,oy=X0+i*TILE,Y0+j*TILE; box=shapely.box(ox,oy,ox+TILE,oy+TILE); L,TR=G['L'],G['T']; gs=.01
    def get(n,buf=0):
        ix=TR[n].query(box,predicate='intersects')
        if not len(ix): return None
        g=shapely.intersection(L[n][ix],box.buffer(max(buf,.5))); g=[pg(x) for x in g]; g=[x for x in g if not x.is_empty]; g=pg(shapely.union_all(g,grid_size=gs)) if g else None
        if g is None: return None
        if buf: g=g.buffer(buf,quad_segs=1,join_style='mitre')
        g=pg(shapely.intersection(g,box,grid_size=gs)); return None if g.is_empty else g
    land=get('land'); pier=get('pier'); pieces=[]
    sea=get('sea'); base=box if sea is None else pg(shapely.difference(box,sea,grid_size=gs))
    if land is not None or pier is not None:
        l=shapely.union_all([x for x in(land,pier) if x is not None],grid_size=gs); base=shapely.intersection(base,l,grid_size=gs) if sea is None else shapely.union_all([shapely.intersection(base,l,grid_size=gs)]+([pier] if pier is not None else []),grid_size=gs)
    else: base=None
    base=pg(base)
    if base is None or base.is_empty:
        if i>=0 and not any(shapely.STRtree(L[k]).query(box,predicate='intersects').size for k in('d_road',)): return None
        base=shapely.box(ox,oy,ox+.02,oy+.02)   # open water under a bridge
    rest=base
    def cut(g,k):
        nonlocal rest
        if g is None or rest.is_empty: return
        a=pg(shapely.intersection(rest,g,grid_size=gs))
        if a.is_empty: return
        rest=pg(shapely.difference(rest,g,grid_size=gs))
        for p in polys(a): pieces.append((k,p))
    road=get('road'); med=get('median')
    if road is not None and med is not None: road=pg(shapely.difference(road,med,grid_size=gs))
    pond=get('pond'); cut(pond,POND); cut(road,ROAD); cut(med,MEDIAN); cut(get('walk',.35),WALK)
    for n,k,b in(('pool',POOL,0),('court',COURT,0),('track',TRACK,0),('field',FIELD,0),('lot',LOT,0),('ballast',BALLAST,.05),('beach',BEACH,0),('plaza',PLAZA,0),('cem',CEM,0),('park',PARK,0),('rec',PARK,0),('marsh',MARSH,0),('vac',VACANT,0),('pier',PIER,0)): cut(get(n,b),k)
    if not rest.is_empty:
        for p in polys(rest): pieces.append((YARD,p))
    shore=shapely.boundary(base); inner=shapely.difference(shore,shapely.buffer(shapely.boundary(box),.05)); sl=[]
    for ln in shapely.get_parts(shapely.line_merge(inner) if inner.geom_type=='MultiLineString' else inner):
        if ln.geom_type=='LineString' and ln.length>1: sl.append(np.round((shapely.get_coordinates(ln.simplify(.2))-[ox,oy])*100).astype(np.int16))
    dem=G['dem'][j*64:j*64+65,i*64:i*64+65]; out=dict(terrain=dem.astype(np.float32),poly=enc(pieces,ox,oy),shore=sl,landarea=base.area)
    dk=G['deck'][j*128:j*128+129,i*128:i*128+129]
    if np.isfinite(dk).any():
        ps=[]; zz=np.load
        for n,k in(('d_road',D_ROAD),('d_ped',D_PED),('d_rail',D_RAIL),('d_board',D_BOARD)):
            g=get(n)
            if g is not None: ps+=[(k,p) for p in polys(g)]
        if ps:
            q=np.full((65,65),np.nan,np.float32); s=dk[::2,::2]; q[:s.shape[0],:s.shape[1]]=s
            if np.isfinite(q).any():
                if np.isnan(q).any(): ix=ndi.distance_transform_edt(np.isnan(q),return_distances=False,return_indices=True); q=q[ix[0],ix[1]]
                out['deck']=q; out['dpoly']=enc(ps,ox,oy)
    return t,out
def main():
    L=prep(); G['L']=L; G['T']={k:shapely.STRtree(v) for k,v in L.items()}; log('trees')
    dem=np.load(WORK/'dem4.npy'); nan=np.isnan(dem); dem[nan]=-1.5; G['dem']=np.maximum(dem,-2.5)
    G['deck']=np.load(WORK/'deck2.npy') if (WORK/'deck2.npy').exists() and 'fresh' not in sys.argv else deck_raster(L)
    bk=[g for g,n in zip(*(lambda r:(r[0],r[1]['boroname']))(geoms('boro',['boroname']))) if n=='Brooklyn'][0]; shapely.prepare(bk)
    piers=L['pier']; nx,ny=int((X1-X0)//TILE),int((Y1-Y0)//TILE); near=bk.buffer(60).simplify(5); shapely.prepare(near)
    ts=[(i,j) for j in range(ny) for i in range(nx) if near.intersects(shapely.box(X0+i*TILE,Y0+j*TILE,X0+(i+1)*TILE,Y0+(j+1)*TILE))]; br=json.load(open(WORK/'lm_raw.json')); mb=[p for p in br['pylons'] if p[5]==102]; ax=np.array([p[:2] for p in mb]); cor=[shapely.LineString([ax[0]+(ax[0]-ax[1])*.9,ax[1]+(ax[1]-ax[0])*.9]).buffer(25)]+[shapely.make_valid(shapely.Polygon(np.array(v).reshape(-1,2))).buffer(12) for v in br['bridges'].values()]; cor=shapely.union_all(cor); shapely.prepare(cor)
    seen=set(ts); ex=[(i,j) for j in range(ny) for i in range(nx) if (i,j) not in seen and cor.intersects(shapely.box(X0+i*TILE,Y0+j*TILE,X0+(i+1)*TILE,Y0+(j+1)*TILE))]; old={}
    if 'bridges' in sys.argv: old=pickle.load(open(WORK/'ground_base.pkl','rb')); ts=ex
    else: ts=ts+ex
    log(len(ts),'tiles')
    with mp.Pool(4) as p: R=[r for r in p.imap_unordered(tile,ts,24) if r]
    R={**old,**dict(R)}; pickle.dump(R,open(WORK/'ground_base.pkl','wb')); log('tiles with land',len(R),'polys',sum(len(r['poly']['c']) for r in R.values()),'verts',sum(len(r['poly']['xy']) for r in R.values()),'decks',sum('deck' in r for r in R.values()))
    a=np.zeros(64); 
    for r in R.values():
        p=r['poly']; o=0; q=0
        for c,n in zip(p['c'],p['nr']):
            for h in range(n):
                v=p['xy'][o:o+p['rl'][q]].astype(float)/100; o+=p['rl'][q]; q+=1; s=.5*abs(np.sum(v[:,0]*np.roll(v[:,1],-1)-np.roll(v[:,0],-1)*v[:,1])); a[c]+=s if h==0 else -s
    print('km2 by class',{n:round(a[i]/1e6,2) for i,n in enumerate('road walk yard park cemetery beach lot pond pool court field track marsh vacant ballast pier median plaza'.split())},'total',round(a.sum()/1e6,1))
if __name__=='__main__': main()
