#!/usr/bin/env python3
"""Stage 2 - fuse every building source into one table.

footprint (current)  + 3D-model roof parts (2014) + lidar roof fit + PLUTO + LPC + OSM + orthophoto colour
 -> data/work/bk.npz : flat arrays  building -> parts (roof polygons) -> vertices/edges.

Edge classes (what the wall leaving each vertex faces):
  0 hidden party wall  1 party wall exposed above a lower neighbour  2 secondary street side
  3 yard / rear        4 narrow alley (<3 m)   5 setback inside the building   6 primary street front
"""
import sys, time, pickle, multiprocessing as mp
import numpy as np, numba as nb, shapely
from rasterio.features import rasterize
from rasterio.transform import from_origin
from common import *
from dem import B4
X0,Y0,X1,Y1 = B4; W,H = X1-X0, Y1-Y0
T0=time.time()
def log(*a): print(f'[{time.time()-T0:5.0f}s]', *a, flush=True)

def raster_mask(gs, name):
    """1 m uint8 mask, row 0 = south"""
    f=WORK/f'mask_{name}.npy'
    if f.exists(): return np.load(f, mmap_mode='r')
    m=rasterize([(g,1) for g in gs if not g.is_empty], out_shape=(H,W), transform=from_origin(X0,Y1,1,1), dtype='uint8')[::-1]
    np.save(f, m); return np.load(f, mmap_mode='r')

@nb.njit(cache=True)
def inside(px, py, a, b, x, y):
    c=False; j=b-1
    for i in range(a,b):
        if (py[i]>y)!=(py[j]>y) and x<(px[j]-px[i])*(y-py[i])/(py[j]-py[i])+px[i]: c=not c
        j=i
    return c
@nb.njit(cache=True, parallel=True)
def roofscan(px, py, ro, obb, dsm, ortho):
    """per roof ring: best roof model + median orthophoto colour.
    out: type(0 flat 1 gable-along-long 2 gable-along-short 3 hip), ridge z, slope, n, rmse flat, rmse best, r,g,b"""
    n=len(ro)-1; out=np.zeros((n,10),np.float32)
    for k in nb.prange(n):
        a,b=ro[k],ro[k+1]; cx,cy,ux,uy,L,V=obb[k]
        x0=int(np.floor(px[a:b].min()-X0)); x1=int(np.ceil(px[a:b].max()-X0)); y0=int(np.floor(py[a:b].min()-Y0)); y1=int(np.ceil(py[a:b].max()-Y0))
        x0=max(x0,0); y0=max(y0,0); x1=min(x1,dsm.shape[1]); y1=min(y1,dsm.shape[0])
        st=max(1,int(np.sqrt(max(1,(x1-x0)*(y1-y0))/2500.))); cap=((x1-x0)//st+1)*((y1-y0)//st+1)
        if cap<=0: continue
        U=np.empty(cap,np.float32); Q=np.empty(cap,np.float32); Z=np.empty(cap,np.float32); C=np.empty((cap,3),np.float32); m=0; c=0
        for j in range(y0,y1,st):
            for i in range(x0,x1,st):
                x=X0+i+.5; y=Y0+j+.5
                if not inside(px,py,a,b,x,y): continue
                dx=x-cx; dy=y-cy; u=dx*ux+dy*uy; v=-dx*uy+dy*ux
                C[c,0]=ortho[j,i,0]; C[c,1]=ortho[j,i,1]; C[c,2]=ortho[j,i,2]; c+=1
                d=dsm[j,i]
                if d>0 and abs(u)<L/2-.7 and abs(v)<V/2-.7: U[m]=abs(u); Q[m]=abs(v); Z[m]=d*.01-20; m+=1
        if c: 
            for q in range(3): out[k,7+q]=np.median(C[:c,q])
        out[k,3]=m
        if m<12: continue
        med=np.median(Z[:m]); best=1e9; flat=0.
        for t in range(4):
            r=np.zeros(m,np.float32)
            if t==1: r[:]=Q[:m]
            elif t==2: r[:]=U[:m]
            elif t==3:
                for q in range(m): r[q]=max(Q[q],U[q]-(L-V)/2)
            keep=np.abs(Z[:m]-med)<4.; s=0.; h=med; e=9.
            for it in range(4):
                w=keep.sum()
                if w<8: break
                mr=0.;mz=0.
                for q in range(m):
                    if keep[q]: mr+=r[q]; mz+=Z[q]
                mr/=w; mz/=w; srr=0.;srz=0.
                for q in range(m):
                    if keep[q]: srr+=(r[q]-mr)**2; srz+=(r[q]-mr)*(Z[q]-mz)
                s=-srz/srr if t and srr>1e-6 else 0.; h=mz+s*mr; e=0.; w2=0
                lim=max(.5,2.2*e) if it else 1.6
                for q in range(m):
                    if keep[q]: e+=(Z[q]-(h-s*r[q]))**2; w2+=1
                e=np.sqrt(e/max(w2,1))
                for q in range(m): keep[q]=abs(Z[q]-(h-s*r[q]))<max(.45,2.*e)
            frac=keep.sum()/m; score=e+(1-frac)*1.2
            if t==0: flat=score; best=score; out[k,0]=0; out[k,1]=h
            elif .22<s<2.2 and score<best*.93 and score<flat*.62: best=score; out[k,0]=t; out[k,1]=h; out[k,2]=s
        out[k,4]=flat; out[k,5]=best; out[k,6]=med
    return out

def assemble():
    """choose roof parts for every Brooklyn building"""
    g,b=geoms('buildings'); isbk=np.array([s.startswith('3') for s in b['base_bbl']])
    hr=num(b['height_roof'],0)*FT; ge=num(b['ground_elevation'],0)*FT; fc=np.array([int(float(x or 0)) for x in b['feature_code']]); yr=num(b['construction_year'],0)
    doitt=np.array([int(float(x or 0)) for x in b['doitt_id']]); bins=np.array([int(float(x or 0)) for x in b['bin']])
    bbl=np.array([int(float(x or 0)) for x in b['mappluto_bbl']]); bb2=np.array([int(float(x or 0)) for x in b['base_bbl']]); bbl=np.where(bbl>0,bbl,bb2)
    area=shapely.area(g); ok=isbk&(area>4)&~shapely.is_empty(g); I=np.nonzero(ok)[0]
    look={}
    for d in('DA18','DA19','DA20'):
        q=np.load(WORK/f'gml_{d}.npz'); q={k:q[k] for k in q.files}
        for k,(a,c) in enumerate(zip(q['doitt'].tolist(),q['bin'].tolist())): look[a]=(q,k); look.setdefault(-c,(q,k))
    B=dict(src=[],bin=[],bbl=[],fc=[],yr=[],gz=[],h=[],gml=[]); po=[0]; ro=[0]; V=[]; pb=[]; used=0
    for n,i in enumerate(I):
        poly=g[i].geoms[0]; rings=None; q=look.get(int(doitt[i])) or look.get(-int(bins[i])); ztop=ge[i]+max(hr[i],2.3)
        if q:
            D,k=q; r0,r1=D['bo'][k],D['bo'][k+1]; a=0.; rr=[]
            for r in range(r0,r1):
                v=D['xyz'][D['ro'][r]:D['ro'][r+1]].astype(float); x,y=v[:,0]-v[0,0],v[:,1]-v[0,1]; s=.5*np.sum(x*np.roll(y,-1)-np.roll(x,-1)*y)
                if abs(s)<1.5: continue
                rr.append((abs(s),v if s>0 else v[::-1])); a+=abs(s)
            if rr:
                zm=max(rr,key=lambda t:t[0])[1][:,2].max()
                if .8<a/area[i]<1.35 and (yr[i]<2014 or abs(zm-ztop)<1.5) and abs(zm-ztop)<max(3,.3*hr[i]): rings=[v for _,v in rr]; used+=1
        if rings is None:
            c=np.asarray(poly.exterior.coords)[:-1]; x,y=c[:,0],c[:,1]
            if np.sum(x*np.roll(y,-1)-np.roll(x,-1)*y)<0: c=c[::-1]
            rings=[np.c_[c,np.full(len(c),ztop)]]
        for v in rings:
            d=np.abs(v-np.roll(v,1,0))[:,:2].sum(1)>.02; v=v[d]
            if len(v)<3: continue
            V.append(v); ro.append(ro[-1]+len(v)); pb.append(n)
        po.append(len(ro)-1)
        for k,x in zip(B,(i,bins[i],bbl[i],fc[i],yr[i],ge[i],hr[i],q is not None)): B[k].append(x)
    log('assembled',len(I),'buildings;',used,'with surveyed roof parts;',len(ro)-1,'parts')
    return {k:np.array(v) for k,v in B.items()},np.array(po),np.array(ro),np.concatenate(V),np.array(pb), g
def obbs(polys):
    r=shapely.get_coordinates(shapely.minimum_rotated_rectangle(polys)); n=len(polys)
    if len(r)!=5*n: 
        o=[]
        for p in polys:
            c=np.array(p.minimum_rotated_rectangle.exterior.coords) if p.minimum_rotated_rectangle.geom_type=='Polygon' else np.zeros((5,2)); o.append(c)
        r=np.concatenate(o)
    r=r.reshape(n,5,2); e1=r[:,1]-r[:,0]; e2=r[:,2]-r[:,1]; l1=np.hypot(*e1.T); l2=np.hypot(*e2.T); s=(l1>=l2)
    u=np.where(s[:,None],e1,e2); L=np.maximum(l1,l2); u/=np.maximum(L,1e-9)[:,None]; c=(r[:,0]+r[:,2])/2
    return np.c_[c,u,L,np.minimum(l1,l2)]

# ---- pitched roofs: cut the ring along the ridge/hip lines and lift it onto its planes
def halfplane(P, nx, ny, d):
    """keep nx*x+ny*y<=d of polygon P (n,2)"""
    o=[]; s=P@np.array([nx,ny])-d
    for i in range(len(P)):
        j=(i+1)%len(P)
        if s[i]<=0: o.append(P[i])
        if (s[i]<0)!=(s[j]<0) and s[i]!=0 and s[j]!=0: t=s[i]/(s[i]-s[j]); o.append(P[i]+t*(P[j]-P[i]))
    return np.array(o) if len(o)>2 else None
def pitch(v, ob, typ, ridge, slope):
    cx,cy,ux,uy,L,V=ob; R=np.array([[ux,uy],[-uy,ux]]); p=(v[:,:2]-[cx,cy])@R.T; out=[]
    if typ==1: cuts=[([(0,-1,0)],lambda q:q[:,1]),([(0,1,0)],lambda q:-q[:,1])]
    elif typ==2: cuts=[([(-1,0,0)],lambda q:q[:,0]),([(1,0,0)],lambda q:-q[:,0])]
    else:
        k=(L-V)/2; s=np.sqrt(.5)
        # long sides: |v| >= |u|-k ; short ends: u-k >= |v|
        cuts=[([(0,-1,0),(s,-s,k*s),(-s,-s,k*s)],lambda q:q[:,1]),([(0,1,0),(s,s,k*s),(-s,s,k*s)],lambda q:-q[:,1]),
              ([(-s,s,-k*s),(-s,-s,-k*s)],lambda q:q[:,0]-k),([(s,s,-k*s),(s,-s,-k*s)],lambda q:-q[:,0]-k)]
    for hp,f in cuts:
        q=p
        for a in hp:
            q=halfplane(q,*a) 
            if q is None: break
        if q is None: continue
        z=ridge-slope*f(q); w=q@R+[cx,cy]; w=np.c_[w,z]; w=w[np.abs(w-np.roll(w,1,0))[:,:2].sum(1)>.02]
        if len(w)>2: 
            x,y=w[:,0]-w[0,0],w[:,1]-w[0,1]
            if abs(np.sum(x*np.roll(y,-1)-np.roll(x,-1)*y))>.6: out.append(w)
    return out

_G={}
def classify(se):
    """sample walls of parts [s,e) against every other roof + street rasters"""
    s,e=se; G=_G; ro,V,pb,ztop,gz,tree=[G[k] for k in('ro','V','pb','ztop','gz','tree')]; street,bld=G['street'],G['bld']
    a,b=ro[s],ro[e]; part=np.repeat(np.arange(s,e),np.diff(ro[s:e+1])); nxt=np.arange(a,b)+1; ends=ro[s+1:e+1]-1; nxt[ends-a]=ro[s:e]
    P,Q=V[a:b],V[nxt]; d=Q[:,:2]-P[:,:2]; L=np.hypot(*d.T); n=np.clip(np.ceil(L/1.2),1,200).astype(int)
    ei=np.repeat(np.arange(b-a),n); off=np.concatenate([[0],np.cumsum(n)]); t=(np.arange(off[-1])-off[ei]+.5)/n[ei]
    un=np.c_[d[:,1],-d[:,0]]/np.maximum(L,1e-9)[:,None]; mid=P[ei,:2]+d[ei]*t[:,None]; zt=P[ei,2]+(Q[ei,2]-P[ei,2])*t; pt=mid+un[ei]*.35
    si,pi=tree.query(shapely.points(pt),predicate='within'); m=pi!=part[ei[si]]; si,pi=si[m],pi[m]
    hn=np.full(len(ei),-99.); np.maximum.at(hn,si,ztop[pi]); 
    same=np.zeros(len(ei),bool); top=ztop[pi]>=hn[si]-1e-6; same[si[top]]=pb[pi[top]]==pb[part[ei[si[top]]]]
    g=gz[pb[part[ei]]]; c=np.full(len(ei),3,np.uint8); zb=np.full(len(ei),-99.,np.float32)
    hid=hn>=zt-.35; low=~hid&(hn>g+.8); c[hid]=0; c[low]=np.where(same[low],5,1); zb[low]=hn[low]
    ex=np.nonzero(~hid&~low)[0]; blocked=np.zeros(len(ex),bool); st=np.zeros(len(ex),np.uint8)
    for r in (1.2,2.2,3.2,4.5,6,7.5,9,11,13,15,17):
        q=pt[ex]+un[ei[ex]]*r; i=(q[:,0]-X0).astype(int); j=(q[:,1]-Y0).astype(int); ok=(i>=0)&(j>=0)&(i<W)&(j<H); i=i*ok; j=j*ok
        hb=(bld[j,i]>0)&ok; hs=(street[j,i]>0)&ok
        st[(st==0)&~blocked&hs]=2
        if r<3.5: st[(st==0)&~blocked&hb]=4
        blocked|=hb
    c[ex]=np.where(st>0,st,3)
    # runs
    out=[]
    E=ei; ch=np.ones(len(E),bool); ch[1:]=(E[1:]!=E[:-1])|(c[1:]!=c[:-1])|(np.abs(zb[1:]-zb[:-1])>.8); rs=np.nonzero(ch)[0]; re=np.append(rs[1:],len(E))
    return s,e,E[rs]+a,(rs-off[E[rs]])/n[E[rs]],c[rs],np.array([zb[x] for x in rs],np.float32),(re-rs)*(L/n)[E[rs]]

def main():
    B,po,ro,V,pb,g_all=assemble(); nB=len(B['bin'])
    polys=shapely.polygons([shapely.linearrings(V[ro[i]:ro[i+1],:2]) for i in range(len(ro)-1)]); parea=shapely.area(polys)
    dsm=np.load(WORK/'dsm1.npy',mmap_mode='r'); ortho=np.load(WORK/'ortho1.npy',mmap_mode='r'); ob=obbs(polys); log('obb')
    rs=roofscan(V[:,0].copy(),V[:,1].copy(),ro,ob.astype(np.float64),dsm,ortho); log('roof scan: types',np.bincount(rs[:,0].astype(int)))
    zmax=np.maximum.reduceat(V[:,2],ro[:-1]); zmin=np.minimum.reduceat(V[:,2],ro[:-1]); flat=(zmax-zmin)<.15
    # main part of each building
    mainp=np.zeros(nB,int)
    for i in range(nB): mainp[i]=po[i]+np.argmax(parea[po[i]:po[i+1]])
    oldmain=mainp.copy(); area=np.add.reduceat(parea,po[:-1]); h=zmax[mainp]-B['gz']
    # pitched roof candidates: flat-modelled main part, house-sized, lidar says ridge
    fits=rs[mainp]; typ=fits[:,0].astype(int); drop=fits[:,2]*np.where(typ==2,ob[mainp,4],ob[mainp,5])/2
    fill=parea[mainp]/np.maximum(ob[mainp,4]*ob[mainp,5],1)
    good=(typ>0)&flat[mainp]&(parea[mainp]<480)&(parea[mainp]>16)&(drop>.9)&(drop<7.5)&(fits[:,3]>15)&(h<16)&(fill>.6)&(np.abs(fits[:,6]-zmax[mainp])<4.5)&(fits[:,5]<.75)
    log('pitched roofs from lidar',good.sum())
    # rebuild part list with pitched planes
    nV=[];nro=[0];npb=[];npo=[0];src=[];rk=np.zeros(nB,np.uint8)
    for i in range(nB):
        for p in range(po[i],po[i+1]):
            v=V[ro[p]:ro[p+1]]
            if good[i] and p==mainp[i]:
                _,ridge,slope=rs[p,:3]; ridge=float(ridge); q=pitch(v,ob[p],typ[i],ridge,float(slope))
                eave=ridge-drop[i]
                if q and eave-B['gz'][i]>1.8:
                    rk[i]=typ[i]
                    for w in q: nV.append(w);nro.append(nro[-1]+len(w));npb.append(i);src.append(p)
                    continue
            nV.append(v);nro.append(nro[-1]+len(v));npb.append(i);src.append(p)
        npo.append(len(nro)-1)
    V=np.concatenate(nV); ro=np.array(nro); pb=np.array(npb); po=np.array(npo); src=np.array(src); ismain=np.isin(src,mainp); mainp=np.array([po[i]+np.argmax(ismain[po[i]:po[i+1]]) for i in range(nB)]); log('parts',len(ro)-1,'verts',len(V))
    rgb=rs[src,7:10].astype(np.uint8); polys=shapely.polygons([shapely.linearrings(V[ro[i]:ro[i+1],:2]) for i in range(len(ro)-1)])
    ztop=np.maximum.reduceat(V[:,2],ro[:-1]); zlow=np.minimum.reduceat(V[:,2],ro[:-1])
    sw,_=geoms('sidewalk'); rb,_=geoms('roadbed'); log('street polys'); street=raster_mask(np.concatenate([sw,rb]),'street')
    fps=shapely.make_valid(g_all[shapely.area(g_all)>4]); c=shapely.bounds(fps); fps=fps[(c[:,0]<X1)&(c[:,2]>X0)&(c[:,1]<Y1)&(c[:,3]>Y0)]; bld=raster_mask(fps,'bld'); log('rasters')
    pitched=(ztop-zlow)>.15; nz=np.where(pitched&(rk[pb]>0),zlow,ztop)      # neighbours compare against the eave
    _G.update(ro=ro,V=V,pb=pb,ztop=nz,gz=B['gz'],tree=shapely.STRtree(polys),street=street,bld=bld)
    step=6000; jobs=[(s,min(s+step,len(ro)-1)) for s in range(0,len(ro)-1,step)]
    with mp.Pool(4) as p: res=p.map(classify,jobs,1)
    log('edges classified')
    E=np.concatenate([r[2] for r in res]);T=np.concatenate([r[3] for r in res]);C=np.concatenate([r[4] for r in res]);Zb=np.concatenate([r[5] for r in res]);Ln=np.concatenate([r[6] for r in res])
    # drop slivers: a run shorter than 0.7 m takes the class of the previous run on that edge
    keep=np.ones(len(E),bool); keep[1:]=~((E[1:]==E[:-1])&(Ln[1:]<.7)); E,T,C,Zb=E[keep],T[keep],C[keep],Zb[keep]
    part=np.searchsorted(ro,E,'right')-1; nx=E+1; w=nx==ro[part+1]; nx=np.where(w,ro[part],nx); T[np.concatenate([[True],E[1:]!=E[:-1]])]=0
    VV=V[E]+(V[nx]-V[E])*T[:,None]; ro2=np.concatenate([[0],np.cumsum(np.bincount(part,minlength=len(ro)-1))])
    log('verts after split',len(VV))
    np.savez(WORK/'bk_stage1.npz',V=VV,cls=C,zb=Zb,ro=ro2,po=po,pb=pb,rgb=rgb,rk=rk,mainp=mainp,ismain=ismain,fit=fits,obb=ob[[int(m) for m in oldmain]],area=area,ptype=pitched,**{'b_'+k:v for k,v in B.items()})
    print('class length km',{int(c):round(float(np.sum(Ln[keep][C==c]))/1000) for c in range(7)})
if __name__=='__main__': main()
