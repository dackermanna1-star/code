#!/usr/bin/env python3
"""Stage 3b - remove isolated humps and pits from paved ground (stairwells, trailers, excavations caught in the 1 m elevation model).
Most candidates are real ramps and trenches, so a patch is only corrected where the city's independent ground spot elevations agree with the correction."""
import numpy as np, shapely, multiprocessing as mp, time, warnings
from scipy import ndimage as ndi
from common import *
T0=time.time(); R=5; G={}
def job(a):
    warnings.simplefilter('ignore'); J,I=G['jj'][a],G['ii'][a]; k=np.arange(2*R+1); P=G['P']
    w=P[J[:,None,None]+k[None,:,None],I[:,None,None]+k[None,None,:]].reshape(len(J),-1); z=P[J+R,I+R]; n=np.isfinite(w).sum(1); near=(np.abs(w-z[:,None])<.5).sum(1); m=np.nanmedian(w,1)
    return a,(n>20)&(np.abs(z-m)>.45)&(near<.30*n)
if __name__=='__main__':
    raw=WORK/'dem4_raw.npy'
    if not raw.exists(): np.save(raw,np.load(WORK/'dem4.npy'))
    d=np.load(raw); s=np.load(WORK/'mask_street.npy',mmap_mode='r'); H,W=d.shape; m=np.zeros(d.shape,bool); q=np.asarray(s[::4,::4])>0; m[:q.shape[0],:q.shape[1]]=q; m=m&np.isfinite(d)
    G['P']=np.pad(np.where(m,d,np.nan),R,constant_values=np.nan).astype(np.float32); G['jj'],G['ii']=np.nonzero(m); N=len(G['jj']); bad=np.zeros(N,bool)
    with mp.Pool(4) as p:
        for a,b in p.imap_unordered(job,[slice(x,min(N,x+60000)) for x in range(0,N,60000)]): bad[a]=b
    # compact pits and humps up to ~40 m across; long ones are real trenches and embankments and stay
    lo=np.where(m,d,-1e6).astype(np.float32); hi=np.where(m,d,1e6).astype(np.float32); K=11
    a=ndi.maximum_filter(lo,K); a[a<-1e5]=1e6; clo=ndi.minimum_filter(np.where(m,a,1e6),K); a=ndi.minimum_filter(hi,K); a[a>1e5]=-1e6; opn=ndi.maximum_filter(np.where(m,a,-1e6),K)
    D=m&((clo-d>.6)&(clo<1e5)|(d-opn>.6)&(opn>-1e5)); lab,n=ndi.label(D,structure=np.ones((3,3))); keep=np.zeros(n+1,bool)
    for k,sl in enumerate(ndi.find_objects(lab)):
        e=max(c.stop-c.start for c in sl); q=lab[sl]==k+1; keep[k+1]=e<=13 and q.sum()>=2
    D=keep[lab]
    B=np.zeros(d.shape,bool); B[G['jj'],G['ii']]=bad; print('compact pits and humps',keep.sum()); B|=D; B=ndi.binary_dilation(B)&np.isfinite(d); print(f'{N} paved nodes, {bad.sum()} anomalous, {B.sum()} refilled',f'{time.time()-T0:.0f}s',flush=True)
    g,e=geoms('elevation',['elevation','sub_code']); xy=shapely.get_coordinates(shapely.centroid(g)); z=num(e['elevation'])*.3048; u=(xy[:,0]+9728)/4; v=(xy[:,1]+13312)/4
    ok=(np.array(e['sub_code'])=='300000')&(u>1)&(v>1)&(u<W-2)&(v<H-2)&np.isfinite(z); u,v,z=u[ok],v[ok],z[ok]
    o=d.copy(); lab,n=ndi.label(B,structure=np.ones((3,3))); mx=0
    for k,sl in enumerate(ndi.find_objects(lab)):
        a=tuple(slice(max(0,c.start-9),c.stop+9) for c in sl); b=B[a]; good=m[a]&~b; q=np.where(good,d[a],0); w=good.astype(np.float64)
        if good.sum()<6: continue
        f=ndi.gaussian_filter(q.astype(np.float64),2.5)/np.maximum(ndi.gaussian_filter(w,2.5),1e-9); t=lab[a]==k+1; o[a][t]=f[t]
    S=lambda A:ndi.map_coordinates(np.nan_to_num(A),[v,u],order=1); before,after=np.abs(S(d)-z),np.abs(S(o)-z); lab2=ndi.grey_dilation(lab,size=(3,3)); k=lab2[np.round(v).astype(int),np.round(u).astype(int)]
    gain=np.bincount(k,before-after,n+1); cnt=np.bincount(k,minlength=n+1); worst=np.bincount(k,(before>.5)&(after<before*.6),n+1); yes=(cnt>0)&(gain>0)&(worst>0); yes[0]=False
    # no spot height nearby: ask the surveyed ground elevations of the buildings around the patch instead
    from scipy.spatial import cKDTree
    B2=np.load(WORK/'bk_stage2.npz'); T=cKDTree(B2['cen']); gz=B2['b_gz']; Q=[k for k in range(1,n+1) if cnt[k]==0]; c=np.array(ndi.center_of_mass(B,lab,Q)); dd,ii=T.query(np.c_[c[:,1]*4-9728,c[:,0]*4-13312],8,distance_upper_bound=45); ii[~np.isfinite(dd)]=0; gg=np.where(np.isfinite(dd),gz[ii],np.nan)
    warnings.simplefilter('ignore'); ref=np.nanmedian(gg,1); enough=np.isfinite(gg).sum(1)>=4; sp=np.nanpercentile(gg,80,axis=1)-np.nanpercentile(gg,20,axis=1); md=ndi.median(np.nan_to_num(d),lab,Q); mo=ndi.median(np.nan_to_num(o),lab,Q)
    by=enough&(sp<1.2)&(np.abs(md-ref)>.7)&(np.abs(mo-ref)<.4*np.abs(md-ref))&(np.abs(mo-ref)<.8); yes[np.array(Q)[by]]=True; print('confirmed by building ground elevations',by.sum(),'of',len(Q))
    F=yes[lab]; o=np.where(F,o,d); r=np.abs(S(o)-z); c=yes[k]; print(f'{n} candidate patches, {yes.sum()} confirmed by spot elevations; at those {c.sum()} spots median error {np.median(before[c]):.2f} -> {np.median(r[c]):.2f} m',f'{time.time()-T0:.0f}s'); 
    # foundations that were open pits when the lidar flew: recent buildings whose surveyed ground disagrees with the model but matches the neighbours
    dd,ii=T.query(B2['cen'],9,distance_upper_bound=60); ii[~np.isfinite(dd)]=0; gg=np.where(np.isfinite(dd),gz[ii],np.nan)[:,1:]; nb=np.nanmedian(gg,1); cx=(B2['cen'][:,0]+9728)/4; cy=(B2['cen'][:,1]+13312)/4; hd=ndi.map_coordinates(np.nan_to_num(o),[cy,cx],order=1)
    P=np.nonzero((B2['year']>=2011)&(np.abs(hd-gz)>.9)&(np.abs(hd-gz)<9)&(np.abs(gz-nb)<1.3)&(np.abs(hd-nb)>.8)&(np.isfinite(gg).sum(1)>=4))[0]; ST=cKDTree(np.c_[u*4-9728,v*4-13312]); e0=np.abs(S(o)-z); rad=np.sqrt(B2['area'][P])/2+9; P=np.array([b for b,rr in zip(P,rad) if not any(e0[i]<.6 and abs(z[i]-gz[b])>.6 for i in ST.query_ball_point(B2['cen'][b],rr))]); V=B2['V']; ro,po=B2['ro'],B2['po']; w=np.zeros(d.shape,np.float32); val=np.zeros(d.shape,np.float32)
    for b in P:
        pts=V[ro[po[b]]:ro[po[b+1]],:2]; q=shapely.convex_hull(shapely.multipoints(pts)).buffer(6); x0,y0,x1,y1=q.bounds; i0,i1,j0,j1=int((x0+9728)/4),int((x1+9728)/4)+2,int((y0+13312)/4),int((y1+13312)/4)+2; X,Y=np.meshgrid(np.arange(i0,i1)*4-9728,np.arange(j0,j1)*4-13312); k=np.clip(1.5-shapely.distance(q,shapely.points(X,Y))/6,0,1)
        a=(slice(j0,j1),slice(i0,i1)); t=k>w[a]; w[a][t]=k[t]; val[a][t]=gz[b]
    w*=np.clip((np.abs(o-val)-.45)/.35,0,1); bad=np.zeros(d.shape,bool); k=(e0<.5); bad[np.round(v[k]).astype(int),np.round(u[k]).astype(int)]=True; w[ndi.binary_dilation(bad,iterations=2)]=0; o=o*(1-w)+val*w; print('open foundations closed',len(P)); np.save(WORK/'dem4.npy',o.astype(np.float32)); r2=np.abs(S(o)-z); t=ndi.map_coordinates(w,[v,u],order=1)>.3; print(f'spot check there: {t.sum()} spots, median error {np.median(r[t]):.2f} -> {np.median(r2[t]):.2f} m')
