#!/usr/bin/env python3
"""Stage 7 - railways.  Track centrelines, elevated-structure cross sections, stations.
Heights come from the lidar deck field (elevated) or bare-earth terrain (cut / grade / embankment).
Per tile:  tracks [(kind, pts(x,y,z))], bents [(x,y,z,ang,left,right,gz,next?)], stations [(poly,z)]"""
import sys, time, pickle; from collections import defaultdict, Counter
import numpy as np, shapely
from scipy import ndimage as ndi
from common import *
from dem import B4
X0,Y0,X1,Y1=B4; T0=time.time()
def log(*a): print(f'[{time.time()-T0:5.0f}s]',*a,flush=True)
def main():
    deck=np.load(WORK/'deck2.npy'); dem=np.nan_to_num(np.load(WORK/'dem4.npy'),nan=-1.5)
    def dk(p): 
        i=((p[:,0]-X0)/2-.5); j=((p[:,1]-Y0)/2-.5); a=np.clip(np.round(j).astype(int),0,deck.shape[0]-1),np.clip(np.round(i).astype(int),0,deck.shape[1]-1); return deck[a]
    gd=lambda p: ndi.map_coordinates(dem,[(p[:,1]-Y0)/4,(p[:,0]-X0)/4],order=1,mode='nearest')
    g,d=geoms('railline'); fc=np.array(d['feat_code']); nm=np.array(d['name'])
    s,sd=geoms('transport'); sf=np.array(sd['feat_code']); st=shapely.make_valid(s[np.isin(sf,['2320','2340'])]); T=shapely.STRtree(st)
    tracks=defaultdict(list); bents=defaultdict(list); tl=lambda p:(int((p[0]-X0)//TILE),int((p[1]-Y0)//TILE)); km=Counter(); seen=[]
    lines=[]
    for i,geo in enumerate(g):
        if fc[i] in('2450','2465') or geo.is_empty: continue
        for ln in geo.geoms:
            if ln.length<4: continue
            n=max(2,int(round(ln.length/6))+1); p=np.array([ln.interpolate(t).coords[0] for t in np.linspace(0,ln.length,n)]); lines.append((fc[i],nm[i],p,ln))
    allp=np.concatenate([l[2] for l in lines]); on=np.zeros(len(allp),bool); q=T.query(shapely.points(allp),predicate='intersects'); on[q[0]]=True; z0=dk(allp); zg=gd(allp); o=0
    for f,n_,p,ln in lines:
        k=len(p); el=on[o:o+k]; z=np.where(el&np.isfinite(z0[o:o+k])&(z0[o:o+k]>zg[o:o+k]+1.2),z0[o:o+k],zg[o:o+k]+.12); el=el&(z>zg[o:o+k]+1.2); G=zg[o:o+k]; o+=k
        # rails cannot jump: median then smooth
        if k>4: z=ndi.gaussian_filter1d(ndi.median_filter(z,5,mode='nearest'),1.6,mode='nearest')
        km['elev' if el.mean()>.5 else 'grade']+=ln.length/1000
        cur=None
        for a in range(k-1):
            t=tl((p[a]+p[a+1])/2); kind=1 if el[a] and el[a+1] else 0
            if cur and cur[0]==t and cur[1]==kind: cur[2].append((*p[a+1],z[a+1]))
            else:
                if cur: tracks[cur[0]].append((cur[1],cur[2],n_))
                cur=(t,kind,[(*p[a],z[a]),(*p[a+1],z[a+1])])
        if cur: tracks[cur[0]].append((cur[1],cur[2],n_))
    log('track km',dict(km))
    # ---- bents: perpendicular sections of the structure outline, one per ~15 m, only along the left-most track
    trk=shapely.STRtree([l[3] for l in lines]); nb=0
    for f,n_,p,ln in lines:
        if f not in('2410','2430','2400','2420'): continue
        L=ln.length; q=np.arange(4,L-2,15.2) if L>19 else np.array([L/2]) if L>8 else []
        prev=None
        for s_ in q:
            c=np.array(ln.interpolate(s_).coords[0]); e=np.array(ln.interpolate(min(L,s_+1)).coords[0])-np.array(ln.interpolate(max(0,s_-1)).coords[0]); u=e/max(np.hypot(*e),1e-6); n=np.array([-u[1],u[0]])
            hit=T.query(shapely.Point(c),predicate='intersects')
            if not len(hit): prev=None; continue
            sec=shapely.intersection(shapely.union_all(st[hit]),shapely.LineString([c-n*22,c+n*22])); parts=[x for x in shapely.get_parts(sec) if x.geom_type=='LineString' and x.distance(shapely.Point(c))<.3]
            if not parts: prev=None; continue
            w=(shapely.get_coordinates(parts[0])-c)@n; l,r=w.max(),w.min()
            # another track further left inside the same section owns this bent
            other=trk.query(shapely.LineString([c+n*1.2,c+n*(l+.2)]),predicate='intersects') if l>1.4 else []
            if any(lines[x][3] is not ln for x in other): prev=None; continue
            z=dk(c[None])[0]; gz=gd(np.array([c+n*l*.9,c+n*r*.9])); 
            if not np.isfinite(z) or z-gz.min()<2.6: prev=None; continue
            if any(np.hypot(c[0]-a,c[1]-b)<7 for a,b in seen[-400:]): prev=None; continue
            seen.append((c[0],c[1])); t=tl(c); road=1 if f=='2430' else 0
            rec=[c[0],c[1],float(z),float(np.arctan2(u[1],u[0])),float(l),float(r),float(gz[0]),float(gz[1]),road,None]
            if prev is not None: prev[9]=(c[0],c[1],float(z),float(l),float(r),float(np.arctan2(u[1],u[0])))
            bents[t].append(rec); prev=rec; nb+=1
    log('bents',nb)
    g,d=geoms('railstruct'); f=np.array(d['feat_code']); sc=np.array(d['sub_code']); sta=defaultdict(list)
    from shapely import STRtree
    sn=load('stations'); sx,sy=ll2xy(num(sn['gtfs_longitude']),num(sn['gtfs_latitude'])); 
    for p,k,q in zip(shapely.make_valid(g),f,sc):
        if k not in('2140','2160'): continue
        for x in shapely.get_parts(p):
            if x.geom_type!='Polygon' or x.area<6: continue
            x=x.simplify(.15); c=np.array(x.representative_point().coords[0]); m=np.argmin(np.hypot(sx-c[0],sy-c[1])); near=np.hypot(sx[m]-c[0],sy[m]-c[1])<160
            xs=np.array(x.exterior.coords)[:-1]; z=np.nanmedian(dk(xs)) if np.isfinite(dk(xs)).any() else np.nan; gz=float(gd(c[None])[0])
            sta[tl(c)].append((k,q,xs,float(z) if np.isfinite(z) else gz,gz,sn['stop_name'][m] if near else '',sn['daytime_routes'][m] if near else ''))
    log('station parts',sum(map(len,sta.values()))); print(Counter((a[0],a[1]) for v in sta.values() for a in v))
    pickle.dump(dict(tracks=dict(tracks),bents=dict(bents),sta=dict(sta),stations=[(sn['stop_name'][i],sn['daytime_routes'][i],float(sx[i]),float(sy[i]),sn['structure'][i]) for i in range(len(sx)) if sn['borough'][i]=='Bk']),open(WORK/'rail.pkl','wb'))
if __name__=="__main__": main()
