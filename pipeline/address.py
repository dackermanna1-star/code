#!/usr/bin/env python3
"""Stage 9 - the address book -> web/data/addr.bin
  every official address point in Brooklyn (NYC AddressPoint), with the spot across the street from which its building is in view
  every street corner, from the centrelines
  named places (NYC CommonPlace, OpenStreetMap, parks) and the shops placed by style.py
Same column store as the tiles. Loaded by the game only when somebody opens the search."""
import re, pickle, numpy as np, shapely
from collections import defaultdict, Counter
from common import *
from pack import Col, X0, Y0, log
sq=lambda s:re.sub(r'\s+',' ',s.strip().upper())
KIND=['','Homes','School','Culture','Recreation','','Transport','Business','City building','Place of worship','Health','Fire or police','Water','Landmark','Park','Building']
Q=.36                                       # metres per step: 65535 steps cover the window
def look(P,ids,seg,by,walls):
    """for points P on streets ids: heading and distance from a clear spot on the sidewalk opposite (else the near one)"""
    n=len(P); C=[s['c'] for s in seg]; ln=np.array([shapely.LineString(c) for c in C]); w=np.array([s['w'] for s in seg]); S=np.full(n,-1)
    g=defaultdict(list)
    for q,k in enumerate(ids): g[k].append(q)
    pts=shapely.points(P)
    for k,qs in g.items():
        if k in by and k: L=np.array(by[k]); t=shapely.STRtree(ln[L]); a,b=t.query_nearest(pts[qs],max_distance=230,all_matches=False); S[np.array(qs)[a]]=L[b]
    r=np.nonzero(S<0)[0]; road=np.array([i for i,s in enumerate(seg) if s['rt'] in(1,2,3) or s['name']>=0]); t=shapely.STRtree(ln[road]); a,b=t.query_nearest(pts[r],all_matches=False); S[r[a]]=road[b]
    F=shapely.get_coordinates(shapely.line_interpolate_point(ln[S],shapely.line_locate_point(ln[S],pts))); d=P-F; l=np.hypot(d[:,0],d[:,1]); u=d/np.maximum(l,.01)[:,None]; l0=l<.6
    u[l0]=[0,1]; W=w[S]/2; far=F-u*(W+2.)[:,None]; nr=F+u*np.minimum(W+1.4,np.maximum(l-1.,0))[:,None]; bad=np.zeros(n,bool); a,_=walls.query(shapely.points(far),predicate='intersects'); bad[a]=True; bad|=(W>10.5); st=np.where(bad[:,None],nr,far); e=P-st; return np.hypot(e[:,0],e[:,1]),np.degrees(np.arctan2(e[:,0],e[:,1]))%360
def connected(P,r):
    """label points that lie within r of each other, chained"""
    from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    q=cKDTree(P).query_pairs(r,output_type='ndarray'); return connected_components(coo_matrix((np.ones(len(q)),(q[:,0],q[:,1])),shape=(len(P),)*2),directed=False)[1]
def put(c,k,P,D,H):
    c.put(k+'_x',(P[:,0]-X0)/Q,'u2',True); c.put(k+'_y',(P[:,1]-Y0)/Q,'u2',True); c.put(k+'_d',D*2,'u1'); c.put(k+'_a',np.round(H/360*256)%256,'u1')
def main():
    z=np.load(WORK/'bk_stage2.npz'); V,ro,po,pb,mainp=(z[k] for k in('V','ro','po','pb','mainp')); vp=np.repeat(np.arange(len(ro)-1),np.diff(ro)); foot=shapely.polygons(shapely.linearrings(V[:,:2],indices=vp)); walls=shapely.STRtree(foot); bi={int(b):q for q,b in enumerate(z['b_bin'])}; log('footprints',len(foot))
    pr=pickle.load(open(WORK/'props.pkl','rb')); seg=pr['st']; nm=[sq(n) for n in pr['names']]; by=defaultdict(list)
    for i,s in enumerate(seg):
        if s['name']>=0: by[nm[s['name']]].append(i)
    c=Col(); A=load('address'); n=len(A['bin']); g=proj(shapely.from_wkt(A['the_geom'])); P=shapely.get_coordinates(g); st=[sq(s) for s in A['full_street_name']]; ids=sorted(set(st)); si={s:i for i,s in enumerate(ids)}; sid=np.array([si[s] for s in st])
    num=np.zeros(n,int); end=np.zeros(n,int); suf=[]
    for i in range(n):
        m=re.match(r'^(\d+)(.*)$',A['house_number'][i]); num[i]=int(m[1]) if m else 0; t=(m[2] if m else A['house_number'][i])+(' ' if len(A['house_number_suffix'][i])>1 else '')+A['house_number_suffix'][i]; suf.append(t.strip()); e=re.match(r'^\d+$',A['house_number_range'][i]); end[i]=max(0,min(255,int(e[0])-num[i])) if e else 0
    un=[k for k,_ in Counter(suf).most_common()]; ui={k:i for i,k in enumerate(un)}; zp=sorted(set(A['zipcode'])); zi={k:i for i,k in enumerate(zp)}; D,H=look(P,st,seg,by,walls); log('addresses',n,'streets',len(ids),'without a centreline',sum(1 for s in ids if s not in by),'median distance %.1f m'%np.median(D),'suffixes',len(un))
    o=sorted(range(n),key=lambda i:(sid[i],num[i],suf[i])); o=np.array(o); c.text('s_t',ids); c.put('s_c',np.bincount(sid,minlength=len(ids)),'u2'); c.put('a_n',num[o],'u2',True); c.put('a_e',end[o],'u1'); c.put('a_q',[ui[suf[i]] for i in o],'u2',True); c.text('q_t',[k or ' ' for k in un]); c.put('a_z',[zi[A['zipcode'][i]] for i in o],'u1'); c.text('z_t',[k or ' ' for k in zp]); put(c,'a',P[o],D[o],H[o])
    # corners: endpoints shared by segments of different names
    J=defaultdict(set); XY={}; E=[]; nta,nd=geoms('nta'); bk=shapely.union_all([a for a,b in zip(nta,nd['boroname']) if b=='Brooklyn']).buffer(25); shapely.prepare(bk)
    for s in seg:
        if s['name']<0 or not nm[s['name']] or 'PATH' in nm[s['name']]: continue
        for p in(s['c'][0],s['c'][-1]): E.append((p[0],p[1],nm[s['name']]))
    e=np.array([t[:2] for t in E]); ok=shapely.contains_xy(bk,e[:,0],e[:,1])
    for g_,p,t in zip(connected(e[ok],9.),e[ok],[t[2] for t,v in zip(E,ok) if v]): J[g_].add(t); XY[g_]=p
    X=[]; sn=list(ids); 
    for k,v in J.items():
        v=sorted(v)
        for a in range(len(v)):
            for b in range(a+1,len(v)): X.append((v[a],v[b],*XY[k]))
    X=sorted(set((a,b,round(x),round(y)) for a,b,x,y in X)); xn=sorted({v for x in X for v in x[:2]}); xi={k:i for i,k in enumerate(xn)}; c.text('x_t',xn); c.put('x_a',[xi[x[0]] for x in X],'u2',True); c.put('x_b',[xi[x[1]] for x in X],'u2'); c.put('x_x',[(x[2]-X0)/Q for x in X],'u2'); c.put('x_y',[(x[3]-Y0)/Q for x in X],'u2'); log('corners',len(X))
    # places
    L=[]; B=load('commonplace'); g=proj(shapely.from_wkt(B['the_geom'])); XYp=shapely.get_coordinates(shapely.centroid(g))
    for i,t in enumerate(B['feature_name']):
        k=int(B['facility_type'][i] or 0)
        if k in(5,12) or not t or k==6 and re.search(r' (OV|OVER) ',t): continue
        L.append((title(t.upper()),k,*XYp[i]))
    for _,_,tg in pickle.load(open(WORK/'osm_bldg.pkl','rb')):
        b=tg.get('nycdoitt:bin','')
        if 'name' in tg and b.isdigit() and int(b) in bi: L.append((tg['name'][:60],15,*z['cen'][bi[int(b)]]))
    g,d=geoms('parks',['park_name']); g=np.array(g); cc=shapely.get_coordinates(shapely.point_on_surface(g)); ar=shapely.area(g); best={}
    for i,t in enumerate(d['park_name']):
        if t and (t not in best or ar[i]>ar[best[t]]): best[t]=i
    for t,i in best.items():
        if bk.contains(shapely.Point(cc[i])): L.append((title(t.upper()),14,*cc[i]))
    seen=set(); U=[]
    for t in L:
        k=(re.sub('[^a-z0-9]','',t[0].lower()),round(t[2]/150),round(t[3]/150))
        if len(t[0])>2 and k not in seen: seen.add(k); U.append(t)
    U.sort(key=lambda t:(t[0].lower(),t[2])); P=np.array([t[2:4] for t in U],float); D,H=look(P,['']*len(U),seg,by,walls); c.text('p_t',[t[0] for t in U]); c.put('p_k',[t[1] for t in U],'u1'); c.text('k_t',[k or ' ' for k in KIND]); put(c,'p',P,D,H); log('places',len(U))
    # shops, seen from the kerb in front of their own shopfront
    nx=np.arange(1,len(V)+1); e=ro[1:]-1; nx[e]=ro[:-1]; T=[]; 
    for b,v,t,nme,k in pickle.load(open(WORK/'stores.pkl','rb')):
        a,q=V[v,:2],V[nx[v],:2]; l=np.hypot(*(q-a)) or 1; u=(q-a)/l; p=a+u*np.clip(t,0,l); T.append((title(nme),p[0],p[1],np.degrees(np.arctan2(-u[1],u[0]))%360,vp[v],u[0],u[1]))
    # which way is out: outer rings may run either way round
    ccw=shapely.is_ccw(shapely.linearrings(V[:,:2],indices=vp)); R=[]
    for t in T: s=1 if ccw[t[4]] else -1; o_=np.array([t[6],-t[5]])*s; R.append((t[0],t[1],t[2],np.degrees(np.arctan2(-o_[0],-o_[1]))%360))
    R.sort(key=lambda t:(t[0].lower(),t[1])); P=np.array([t[1:3] for t in R]); H=np.array([t[3] for t in R]); D=np.full(len(R),7.); r=np.radians(H)
    for d in(7.,5.,3.):                    # step closer where something stands in the way
        a,_=walls.query(shapely.linestrings(np.stack([P-np.c_[np.sin(r),np.cos(r)]*d,P-np.c_[np.sin(r),np.cos(r)]*.6],1)),predicate='intersects'); m=np.zeros(len(P),bool); m[a]=True; D[m]=np.minimum(D[m],{7.:5.,5.:3.,3.:2.}[d])
    c.text('t_t',[t[0] for t in R]); put(c,'t',P,D,H); log('shops',len(R)); b=c.done(); (OUT/'addr.bin').write_bytes(b); log('addr.bin %.2f MB'%(len(b)/1e6))
    np.savez(WORK/'addr_bin.npz',bin=np.array([int(b or 0) for b in A['bin']]),num=num,sid=sid,ids=np.array(ids),zip=np.array(A['zipcode']),xy=shapely.get_coordinates(proj(shapely.from_wkt(A['the_geom']))))
if __name__=='__main__': main()
