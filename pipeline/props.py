#!/usr/bin/env python3
"""Stage 6 - everything standing on the streets, and what is painted on them.   -> data/work/props.pkl
surveyed: street/park trees, hydrants, litter baskets, bike racks, benches, shelters, LinkNYC, meters, mailboxes,
          subway entrances, vent grates, crosswalks, signalised corners, street names, widths, lanes, rail
measured: tree heights and private/cemetery trees (lidar canopy maxima), rail and deck heights (lidar)
inferred: parked cars, lamp spacing, utility poles, lane striping (from lane counts and curb positions)"""
import sys, time, pickle, zlib, multiprocessing as mp
from collections import defaultdict, Counter
import numpy as np, shapely
from scipy import ndimage as ndi
from rasterio.features import rasterize
from rasterio.transform import from_origin
from common import *
from dem import B4
def simp(g,t): g=shapely.simplify(g,t); return g[~shapely.is_empty(g)]
X0,Y0,X1,Y1=B4; T0=time.time(); G={}
def log(*a): print(f'[{time.time()-T0:5.0f}s]',*a,flush=True)
# prop ids shared with web/js/props.js
P={k:i for i,k in enumerate('hydrant litter linknyc shelter bench bikerack mailbox meter busstop lamp lamp_double pole signal stopsign streetsign subway_stair subway_house subway_elev citibike picnic fountain flagpole bollard car newsbox grate parklamp basin manhole parksign alarm pit cone barrel dumpster'.split())}
# parking-sign faces: 0-3 street cleaning (Mon/Thu, Tue/Fri, other days, overnight), then no standing, no parking, bus stop, metered, pay-by-cell, truck loading, school, bus route panel
def skind(t):
    t=t.upper()
    if 'BROOM' in t: return 3 if 'MOON' in t else 0 if 'MONDAY THURSDAY' in t else 1 if 'TUESDAY FRIDAY' in t else 2
    for k,v in (('BUS STOP',6),('MTA BUS',11),('BUS ROUTE',11),('SCHOOL',10),('TRUCK',9),('COMMERCIAL',9),('PAY-BY-CELL',8),('METER',7),('HMP',7),('HOUR PARK',7),('HR PARK',7),('NO STANDING',4),('NO STOPPING',4),('NO PARKING',5)):
        if k in t: return v
    return -1
WIRED={'Canarsie','Flatlands','Marine Park-Mill Basin-Bergen Beach','Sheepshead Bay-Manhattan Beach-Gerritsen Beach','Gravesend (West)','Gravesend (South)','Gravesend (East)-Homecrest','Madison','Midwood','Mapleton-Midwood (West)','Borough Park','Kensington','East Flatbush-Erasmus','East Flatbush-Farragut','East Flatbush-Rugby','East Flatbush-Remsen Village','East New York (North)','East New York-New Lots','East New York-City Line','Cypress Hills','Bushwick (East)','Bushwick (West)','Dyker Heights','Bensonhurst','Bath Beach','Flatbush','Flatbush (West)-Ditmas Park-Parkville','Brownsville','Ocean Hill','Coney Island-Sea Gate','Greenpoint','Red Hook','Sunset Park (East)-Borough Park (West)','Windsor Terrace-South Slope'}
def ttype(s):
    s=s.lower()
    for k,v in (('platanus',0),('gleditsia',1),('styphno',1),('gymno',1),('koelr',1),('quercus',2),('zelkova',3),('ulmus',3),('celtis',3),('pyrus',4),('tilia',4),('carpinus',4),('ginkgo',5),('metaseq',6),('taxod',6),('juniper',6),('pinus',6),('picea',6),('thuja',6),('ilex',6),('cedrus',6),('prunus',7),('malus',7),('cercis',7),('cratae',7),('syringa',7),('amelan',7),('cornus',7),('acer',8),('liquid',8),('fraxinus',8)):
        if k in s: return v
    return 2
def pts(name,geom=None,cols=None,ll=None):
    if geom: g,d=geoms(name,cols,geom); c=np.array([[p.x,p.y] if not p.is_empty else [1e9,1e9] for p in g]); return c,d
    d=load(name,None if cols is None else set(cols)|set(ll)); x,y=ll2xy(num(d[ll[0]],0),num(d[ll[1]],0)); return np.c_[x,y],d
def prep():
    S={}
    g,d=geoms('trees',['genusspecies','dbh','tpcondition'],'location'); c=shapely.get_coordinates(g); S['tree']=np.c_[c,[ttype(s) for s in d['genusspecies']],num(d['dbh'],8),[s=='Dead' for s in d['tpcondition']]]
    O=pickle.load(open(WORK/'osm.pkl','rb')); nd=O['nodes']; 
    def osm(f): 
        a=[(lo,la) for lo,la,t in nd if f(t)]; x,y=ll2xy([p[0] for p in a],[p[1] for p in a]); return np.c_[x,y]
    one=[]                                # (type,x,y,rot|nan,var)
    def add(k,c,var=0,rot=np.nan): one.append(np.c_[np.full(len(c),P[k]),c,np.broadcast_to(rot,len(c)),np.broadcast_to(var,len(c))])
    add('hydrant',pts('hydrants','the_geom',['unitid'])[0]); c,d=pts('litter','point',['baskettype']); add('litter',c,[0 if 'Wire' in s else 1 if 'Better' in s else 2 for s in d['baskettype']])
    add('linknyc',pts('linknyc',ll=('longitude','latitude'))[0]); add('shelter',pts('busshelter','location1',['corner'])[0]); add('bikerack',pts('bikerack','the_geom',['racktype'])[0])
    add('bench',np.r_[pts('seating','the_geom',['asset_subtype'])[0],osm(lambda t:t.get('amenity')=='bench')]); add('mailbox',osm(lambda t:t.get('amenity')=='post_box'))
    md=load('meters'); lo=[k for k in md if 'long' in k][0]; la=[k for k in md if 'lat' in k][0]; x,y=ll2xy(num(md[lo],0),num(md[la],0)); add('meter',np.c_[x,y])
    add('busstop',osm(lambda t:t.get('highway')=='bus_stop')); add('citibike',osm(lambda t:t.get('amenity')=='bicycle_rental')); add('picnic',osm(lambda t:t.get('leisure')=='picnic_table')); add('fountain',osm(lambda t:t.get('amenity')=='drinking_water')); add('flagpole',osm(lambda t:t.get('man_made')=='flagpole')); add('bollard',osm(lambda t:t.get('barrier')=='bollard'))
    d=load('alarms'); add('alarm',np.c_[ll2xy(num(d['longitude'],0),num(d['latitude'],0))])
    d=load('parksigns'); xy=np.c_[(num(d['sign_x_coord'],1e9)-E0)*FT,(num(d['sign_y_coord'],1e9)-N0)*FT]; kd=np.array([skind(t) for t in d['sign_description']]); ok=(kd>=0)&(np.abs(xy)<20000).all(1); xy,kd=xy[ok],kd[ok]
    grp=defaultdict(list)                                    # several plates share one post
    for a,k in zip(np.round(xy/1.5).astype(int),range(len(xy))): grp[tuple(a)].append(k)
    ps=[]
    for g_ in grp.values():
        seen=[]; [seen.append(kd[k]) for k in g_ if kd[k] not in seen]; ps+=[(xy[g_[0]][0],xy[g_[0]][1],k|(n<<4)) for n,k in enumerate(sorted(seen)[:3])]
    ps=np.array(ps); S['psign']=ps; log('parking sign plates',len(ps),'on',len(grp),'posts')
    S['basin']=pts('basins','the_geom',['unitid'])[0]
    g,d=geoms('humps',['humps']); hm=[]
    for q,n in zip(g,num(d['humps'],0)):
        if q.is_empty or not n: continue
        l=shapely.line_merge(q); l=l if l.geom_type=='LineString' else max(l.geoms,key=lambda a:a.length); L_=l.length; n=int(min(n,6,max(1,L_//35)))
        for k in range(n): t=(k+.5)/n*L_; a,b=l.interpolate(t-1),l.interpolate(t+1); u=np.array([b.x-a.x,b.y-a.y]); hm.append((*np.array([a.x+b.x,a.y+b.y])/2,*(u/max(np.hypot(*u),1e-6))))
    S['hump']=np.array(hm); log('speed humps',len(hm))
    g,d=geoms('buslanes',['lane_type','lane_color','bltrafdir','direction','street']); BL=[]
    for q,ty,col,tr,di in zip(g,d['lane_type'],d['lane_color'],d['bltrafdir'],d['direction']):
        if q.is_empty: continue
        BL.append((q,('Offset','Curbside','Median').index(ty) if ty in('Offset','Curbside','Median') else 0,col=='Red',{'NB':(0,1),'SB':(0,-1),'EB':(1,0),'WB':(-1,0)}.get(di[:2],(0,0))))
    S['bl']=BL
    # sidewalk sheds with a permit still in force
    g,d=geoms('buildings',['bin']); at_={b:k for k,b in enumerate(d['bin'])}; e=load('sheds'); sh=set()
    for b,w,x in zip(e['bin'],e['work_type'],e['expired_date']):
        if w=='Sidewalk Shed' and x[:10]>='2026-12-01' and b in at_: sh.add(at_[b])
    S['shed']=[shapely.get_coordinates(max(shapely.get_parts(shapely.simplify(g[k],.4)),key=lambda a:a.area).exterior) for k in sorted(sh) if not g[k].is_empty]; log('buildings behind a sidewalk shed',len(S['shed']))
    S['one']=np.concatenate(one); S['osmlamp']=osm(lambda t:t.get('highway')=='street_lamp'); S['sig']=osm(lambda t:t.get('highway')=='traffic_signals' or t.get('crossing')=='traffic_signals'); S['stop']=osm(lambda t:t.get('highway')=='stop')
    xs=[(c,t) for i,c,t in O['ways'] if t.get('footway')=='crossing' and t.get('crossing:markings',t.get('crossing')) not in('no','unmarked')]; ln=[]
    for c,t in xs:
        x,y=ll2xy([p[0] for p in c],[p[1] for p in c]); ln.append(shapely.linestrings(np.c_[x,y]))
    S['xing']=np.array(ln,object); S['xkind']=np.array([1 if t.get('crossing:markings')=='lines' else 0 for c,t in xs]); log('osm furniture')
    # subway entrances & grates (surveyed outlines)
    g,d=geoms('railstruct'); fc=np.array(d['feat_code']); sc=np.array(d['sub_code']); r=shapely.oriented_envelope(g) if hasattr(shapely,'oriented_envelope') else shapely.minimum_rotated_rectangle(g)
    e=load('subwayent'); ex,ey=ll2xy(num(e['entrance_longitude']),num(e['entrance_latitude'])); et=shapely.STRtree(shapely.points(ex,ey)); ent=[]; gr=[]
    for p,f,q in zip(r,fc,sc):
        if p.is_empty or p.geom_type!='Polygon' or f not in('2485','2470','2480'): continue
        c=np.array(p.exterior.coords); a=c[1]-c[0]; b=c[2]-c[1]; la,lb=np.hypot(*a),np.hypot(*b); u=a if la>=lb else b; ang=np.arctan2(u[1],u[0]); m=c[:4].mean(0)
        if f=='2485':
            k=et.query_nearest(shapely.points(*m),max_distance=45); k=k[0] if len(k) else -1; ent.append((m[0],m[1],ang,max(la,lb),min(la,lb),k,q=='248510'))
        else: gr.append((m[0],m[1],ang,max(la,lb),min(la,lb)))
    S['ent']=ent; S['entd']=[(e['constituent_station_name'][i],e['daytime_routes'][i],e['entrance_type'][i]) for i in range(len(ex))]; S['entxy']=np.c_[ex,ey]; S['grate']=np.array(gr); log('entrances',len(ent),'grates',len(gr))
    # streets
    g,d=geoms('centerline',['rw_type','full_street_name','stname_label','trafdir','streetwidth','number_travel_lanes','number_park_lanes','bike_lane','from_level_code','to_level_code','status','boroughcode'])
    st=[]; nm={}
    bb=shapely.box(-8700,-11200,8000,9300)
    for i,geo in enumerate(g):
        if geo.is_empty or d['status'][i] not in('2','') and d['status'][i]!='2' or not geo.intersects(bb): continue
        rt=int(d['rw_type'][i] or 0); 
        if rt in(4,12,14,11): continue
        c=shapely.get_coordinates(geo.geoms[0].simplify(.15)); n=(d['stname_label'][i] or d['full_street_name'][i]).strip().upper(); lv=int(d['from_level_code'][i] or 13),int(d['to_level_code'][i] or 13)
        fl=lambda k:float(d[k][i] or 0)
        st.append(dict(c=c,name=nm.setdefault(n,len(nm)),rt=rt,dir={'TW':0,'FT':1,'TF':2,'NV':3}.get(d['trafdir'][i],3),w=fl('streetwidth')*.3048,tl=int(fl('number_travel_lanes')),pk=int(fl('number_park_lanes')) if d['number_park_lanes'][i] else 2,bike=int(fl('bike_lane')),lv=lv))
    S['st']=st; S['names']=list(nm); log(len(st),'street segments',len(nm),'names')
    node=defaultdict(list)
    for i,s in enumerate(st):
        if s['rt']!=1 or s['lv']!=(13,13): continue
        for e_,p in((0,s['c'][0]),(1,s['c'][-1])): node[(round(p[0]),round(p[1]))].append((i,e_))
    S['node']=node; return S
def tilejob(t):
    i,j=t; ox,oy=X0+i*TILE,Y0+j*TILE; S=G['S']; rng=np.random.default_rng(i*7919+j); PAD=24.; Q=4; N=int((TILE+2*PAD)*Q); box=shapely.box(ox-PAD,oy-PAD,ox+TILE+PAD,oy+TILE+PAD); tf=from_origin(ox-PAD,oy+TILE+PAD,1/Q,1/Q)
    def ras(k):
        ix=G['T'][k].query(box); g=G['L'][k][ix]; return rasterize([(x,1) for x in g if not x.is_empty],out_shape=(N,N),transform=tf,dtype='uint8')[::-1]>0 if len(g) else np.zeros((N,N),bool)
    road=ras('road')&~ras('median'); bld=ras('bld'); rail=ras('d_rail'); hw=ras('d_road')
    pg=G['gr'][t]['poly']; land=np.zeros((N,N),bool)
    if len(pg['c']):                                        # everything but open water
        ro_=np.r_[0,np.cumsum(pg['rl'].astype(int))]; o_=0; sh_=[]
        for c_,n_ in zip(pg['c'],pg['nr']):
            if c_!=7: rr=[pg['xy'][ro_[o_+z]:ro_[o_+z+1]]/100. for z in range(n_)]; rr=[r for r in rr if len(r)>=3]; rr and sh_.append(({'type':'Polygon','coordinates':[np.r_[r,r[:1]].tolist() for r in rr]},1))
            o_+=n_
        if sh_: land=rasterize(sh_,out_shape=(N,N),transform=from_origin(-PAD,TILE+PAD,1/Q,1/Q),dtype='uint8')[::-1]>0
        pd=int(PAD*Q); land[:pd]=land[pd]; land[-pd:]=land[-pd-1]; land[:,:pd]=land[:,pd:pd+1]; land[:,-pd:]=land[:,-pd-1:-pd]
    xg=[shapely.LineString(shapely.get_coordinates(S['xing'][k])[[0,-1]]).buffer(1.75,cap_style='flat') for k in G['xt'].query(box)]; xw=rasterize([(x,1) for x in xg if not x.is_empty],out_shape=(N,N),transform=tf,dtype='uint8')[::-1]>0 if xg else np.zeros((N,N),bool)
    bx_,by_=ox-PAD,oy-PAD
    def at(m,x,y):
        if type(x) in(float,int,np.float64):
            if x!=x: x=bx_
            a=int((y-by_)*Q); b=int((x-bx_)*Q); return m[0 if a<0 else N-1 if a>=N else a,0 if b<0 else N-1 if b>=N else b]
        with np.errstate(invalid='ignore'): return m[np.clip(((y-by_)*Q).astype(int),0,N-1),np.clip(((x-bx_)*Q).astype(int),0,N-1)]
    ins=lambda x,y:(x>=ox)&(x<ox+TILE)&(y>=oy)&(y<oy+TILE)
    pr=[]; mk=[]; signs=[]; wires=[]; ents=[]
    def put(k,x,y,rot=0.,var=0): pr.append((P[k],x-ox,y-oy,rot,var))
    # single surveyed objects, turned to face the nearest curb
    O=S['one'][G['oi'].get(t,[])]; cd,ci=ndi.distance_transform_edt(~road,return_indices=True); hyd=O[O[:,0]==P['hydrant'],1:3]; stops=O[(O[:,0]==P['busstop'])|(O[:,0]==P['shelter']),1:3]; cbk=O[O[:,0]==P['citibike'],1:3]
    for k,x,y,r,v in O:
        a,b=int((y-oy+PAD)*Q),int((x-ox+PAD)*Q); inroad=road[a,b]
        if inroad:                                             # nudge out of the carriageway
            G[('o',t)]=G.get(('o',t)) or ndi.distance_transform_edt(road,return_indices=True); d2,i2=G[('o',t)]; ny,nx=i2[0][a,b],i2[1][a,b]; dx,dy=nx-b,ny-a; l=np.hypot(dx,dy)
            if l>24 or l==0: continue
            x+=dx/Q+dx/l*.45; y+=dy/Q+dy/l*.45; ang=np.arctan2(-dy,-dx)
        else: dx,dy=ci[1][a,b]-b,ci[0][a,b]-a; ang=np.arctan2(dy,dx) if cd[a,b]>0 else 0.
        if at(bld,x,y): continue
        pr.append((int(k),x-ox,y-oy,ang,int(v)))
    # posts for parking signs: brought to the back of the nearest curb, facing the roadway
    ps=S['psign'][G['pi'].get(t,[])]; wd,wi=G.pop(('o',t),None) or ndi.distance_transform_edt(road,return_indices=True)
    def curbside(x,y,off,far):
        a,b=int((y-oy+PAD)*Q),int((x-ox+PAD)*Q)
        if road[a,b]: ny,nx=wi[0][a,b],wi[1][a,b]; l=wd[a,b]; s_=1
        else: ny,nx=ci[0][a,b],ci[1][a,b]; l=cd[a,b]; s_=-1
        if l==0 or l>far*Q: return None
        dx,dy=(nx-b)/l*s_,(ny-a)/l*s_; e=l*s_/Q+off; return x+dx*e,y+dy*e,np.arctan2(-dy,-dx)
    for x,y,v in ps:
        q=curbside(x,y,.5,7)
        if q and ins(q[0],q[1]) and not at(bld,q[0],q[1]) and not at(road,q[0],q[1]): put('parksign',*q,int(v))
    for x,y in S['basin'][G['bi'].get(t,[])]:
        q=curbside(x,y,.0,7)
        if q and ins(q[0],q[1]) and not at(xw,q[0]+np.cos(q[2])*.5,q[1]+np.sin(q[2])*.5): put('basin',*q)
    # trees
    T=S['tree'][G['ti'].get(t,[])]; dsm,dem=G['dsm'],G['dem']; tr=[]
    chm=G['chm'](ox,oy)
    for x,y,k,db,dead in T:
        if at(bld,x,y) or not at(land,x,y): continue
        if at(road,x,y):
            q=curbside(x,y,.8,3.)
            if not q: continue
            x,y=q[:2]
            if not ins(x,y) or at(bld,x,y): continue
        q=curbside(x,y,.0,3.4)
        if q and not at(road,x,y): put('pit',x,y,q[2])
        a,b=int(y-oy)+8,int(x-ox)+8; h=np.nanmax(chm[max(0,a-2):a+3,max(0,b-2):b+3]); hd=2.2+db*.62 if db<14 else 8+db*.36
        h=np.clip(h if 2.5<h<34 and .45*hd<h<2.2*hd else hd,2.5,32); r=np.clip(.17*h+.045*db+.5,.9,9.5); tr.append((x-ox,y-oy,9 if dead else k,h,r))
    B=np.array([(a[0],a[1]) for a in tr]) if tr else np.zeros((0,2)); nsurv=len(tr)
    # canopy maxima that no inventory covers: back yards, cemeteries, woods
    c=np.where(chm>3.6,chm,0); bm=G['bld1'](ox,oy); c[ndi.binary_dilation(bm,iterations=2)]=0; mx=ndi.maximum_filter(c,7); dens=ndi.uniform_filter((c>2.8).astype(np.float32),5); pk=(c==mx)&(c>0)&(c<30)&(dens>.42); aa,bb_=np.nonzero(pk)
    for a,b in zip(aa,bb_):
        x,y=b-8+.5,a-8+.5
        if not(0<=x<TILE and 0<=y<TILE): continue
        if at(road,x+ox,y+oy) or at(rail,x+ox,y+oy) or at(hw,x+ox,y+oy) or not at(land,x+ox,y+oy): continue
        if len(B) and np.min(np.hypot(B[:,0]-x,B[:,1]-y))<4.2: continue
        h=c[a,b]; tr.append((x,y,(2,8,0,2,3,6,8,4)[(a*31+b*17)%8] if h>7 else (7,4,6)[(a+b)%3],h,np.clip(.2*h+.7,1.2,7))); B=np.r_[B,[(x,y)]]
    # ---- streets
    st=[]; 
    for si in G['si'].get(t,[]): 
        s=S['st'][si]; c=s['c']; seg=np.hypot(*np.diff(c,axis=0).T); L=seg.sum()
        if L<2: continue
        cum=np.r_[0,np.cumsum(seg)]; 
        if ins(*c.mean(0)): st.append((si,))
        if s['rt']!=1 or s['lv']!=(13,13): continue
        def P_(q): 
            q=np.atleast_1d(q); k=np.clip(np.searchsorted(cum,q,'right')-1,0,len(seg)-1); u=(c[k+1]-c[k])/np.maximum(seg[k],1e-6)[:,None]; return c[k]+u*(q-cum[k])[:,None],u
        def curb(q,side):
            """distance from the centreline to the curb on one side"""
            p,u=P_(q); n=np.c_[u[:,1],-u[:,0]]*side; d=np.full(len(p),np.nan); 
            for r in np.arange(1.5,17,.25):
                w=p+n*r; m=np.isnan(d)&~at(road,w[:,0],w[:,1]); d[m]=r
                if not np.isnan(d).any(): break
            return d,p,u,n
        W=s['w'] or 9.
        q=np.arange(4,L-3,8.) if L>10 else np.array([L/2]); dR=curb(q,1)[0]; dL=curb(q,-1)[0]
        if np.isnan(dR).all() or np.isnan(dL).all(): continue
        mr,ml=np.nanmedian(dR),np.nanmedian(dL); mid=(mr-ml)/2; half=(mr+ml)/2       # true middle of the roadbed
        if half<2: continue
        e0=e1=0.
        for e_,p in((0,c[0]),(1,c[-1])):
            k=S['node'].get((round(p[0]),round(p[1])),[]); w=max([S['st'][a]['w'] or 9 for a,_ in k if a!=si and S['st'][a]['name']!=s['name']] or [0])
            v=w/2+4.2 if len(k)>2 else 1.
            if e_==0: e0=v
            else: e1=v
        a0,a1=e0,L-e1
        q=np.arange(0,L,.5); w_,u_=P_(q); w_=w_+np.c_[u_[:,1],-u_[:,0]]*mid; on=at(xw,w_[:,0],w_[:,1])         # nothing is painted or parked between a crosswalk and its junction
        if len(S['node'].get((round(c[0][0]),round(c[0][1])),[]))>2 and on[:44].any() and q[np.nonzero(on[:44])[0][-1]]<L*.45: a0=max(a0,q[np.nonzero(on[:44])[0][-1]]+1.3) if q[np.nonzero(on[:44])[0][-1]]>e0-3 else a0
        z_=np.nonzero(on[-44:])[0]
        if len(S['node'].get((round(c[-1][0]),round(c[-1][1])),[]))>2 and len(z_) and L-q[-44:][z_[0]]<L*.45: a1=min(a1,q[-44:][z_[0]]-1.3) if L-q[-44:][z_[0]]>e1-3 else a1
        # bus lanes published for this block
        bls=[]
        for k in G['blt'].query(shapely.Point(*P_(L/2)[0][0]),predicate='dwithin',distance=5.) if len(S['bl']) else []:
            q_,ty,red,dv=S['bl'][k]; um=P_(L/2)[1][0]; e=um@np.array(dv)
            if abs(e)<.15: e=1. if s['dir']!=2 else -1.
            bls.append((1 if e>0 else -1,ty,red))
        bls=sorted(set(bls))[:2]; noP={sg for sg,ty,_ in bls if ty==1}
        # parked cars against the real curb
        for side,pk in((1,s['pk']>=1),(-1,s['pk']>=2 or s['pk']==1 and False)):
            if not pk or half<3.3 or side in noP: continue
            q=np.arange(a0+4.2,a1-3.4,5.75); 
            if not len(q): continue
            q=q+rng.uniform(-.35,.35,len(q)); d,p,u,n=curb(q,side); ok=~np.isnan(d)&(d>2.6)&(rng.random(len(q))<(.9 if half<9 else .82)); z=p+n*(d-1.22)[:,None]; ok&=ins(z[:,0],z[:,1])
            for sg in(-1,1):
                for lat in(-.75,.75): w=z+u*sg*2.1+n*lat; ok&=at(road,w[:,0],w[:,1])
            for H,rad in((hyd,4.3),(stops,9.5),(cbk,7.5)):
                if len(H): ok&=np.min(np.hypot(z[:,0,None]-H[None,:,0],z[:,1,None]-H[None,:,1]),1)>rad
            back=(s['dir']==0 and side==-1) or s['dir']==2
            for k in np.nonzero(ok)[0]: put('car',z[k,0],z[k,1],np.arctan2(u[k,1],u[k,0])+(np.pi if back else 0)+rng.normal(0,.012),int(rng.integers(0,256)))
        # lamps / utility poles
        nta=G['wired'][si]; sp=36.; q=np.arange(max(a0,5)+3,a1-2,sp)
        if len(q):
            sides=[1,-1] if half>7.5 else [1 if (si&1) else -1]; prev=None
            for side in sides:
                qq=q+(sp/2 if side<0 and len(sides)>1 else 0); qq=qq[qq<a1]; 
                if not len(qq): continue
                d,p,u,n=curb(qq,side); z=p+n*(d+.55)[:,None]
                for k in range(len(qq)):
                    x,y=z[k]; nk=n[k]; w=nta and side==sides[0]; bad=lambda dk,x,y: np.isnan(dk) or not ins(x,y) or at(bld,x,y) or at(rail,x,y) or at(hw,x,y)
                    if bad(d[k],x,y):
                        # a lamp whose spot is taken stands a few metres further along, not nowhere
                        if w or np.isnan(d[k]) and not ins(*p[k]) or not np.isnan(d[k]) and not ins(x,y): prev=None; continue
                        q2=qq[k]+np.array([4,-4,8,-8,12,-12,16,-16.]); q2=q2[(q2>a0+3)&(q2<a1-2)]; hit=False
                        if len(q2):
                            d2,p2,u2,n2_=curb(q2,side); z2=p2+n2_*(d2+.55)[:,None]
                            for j in range(len(q2)):
                                if not bad(d2[j],*z2[j]): x,y=z2[j]; nk=n2_[j]; hit=True; break
                        if not hit: prev=None; continue
                    ang=np.arctan2(-nk[1],-nk[0])
                    if w:
                        put('pole',x,y,ang,k&1); 
                        if prev is not None: wires.append((*prev,x-ox,y-oy))
                        prev=(x-ox,y-oy)
                    else:
                        if len(S['osmlamp_t'].get(t,[])) and np.min(np.hypot(*(S['osmlamp_t'][t]-[x,y]).T))<14: continue
                        put('lamp',x,y,ang,0)
        # covers in the roadway: sewer manholes near the middle, smaller utility lids off to one side
        if ins(*P_(L/2)[0][0]) and L>18:
            for q0 in np.arange(a0+rng.uniform(3,14),a1-2,rng.uniform(26,44)):
                p,u=P_(q0); n=np.array([u[0][1],-u[0][0]]); z=p[0]+n*(mid+rng.normal(0,.5)); 
                if at(road,*z) and not at(xw,*z) and ins(*z): put('manhole',*z,rng.uniform(0,6.28),0)
                if rng.random()<.55:
                    z=p[0]+u[0]*rng.uniform(3,12)+n*(mid+half*rng.choice([-.55,.55])+rng.normal(0,.4))
                    if at(road,*z) and ins(*z): put('manhole',*z,rng.uniform(0,6.28),1+int(rng.integers(0,2)))
        # paint
        if L>14 and a1-a0>8:
            pl=lambda qa,qb,off:[(p1[0]-ox+nn[0]*off,p1[1]-oy+nn[1]*off,p2[0]-ox+n2[0]*off,p2[1]-oy+n2[1]*off) for p1,p2,nn,n2 in _pl(c,cum,qa,qb,mid)]
            own=ins(*(P_(L/2)[0][0])); tl=s['tl']; dr=s['dir']
            if own and dr!=3:
                busy=tl>=3 or half>5.6 or s['bike']>0
                if dr==0 and (tl>=4 or half>=5.6): 
                    for l in pl(a0,a1,0): mk.append((2,*l,3))
                per=max(1,(tl/2 if dr==0 else tl)); park=2.45 if s['pk'] else .4; use=half-park
                if busy and dr==0 and tl>=4:
                    lw=use/round(per)
                    for z in range(1,int(round(per))):
                        for sg in(1,-1):
                            for l in pl(a0,a1,sg*lw*z): mk.append((1,*l,1.2))
                elif busy and dr in(1,2) and tl>=2:
                    lw=2*use/tl
                    for z in range(1,tl):
                        for l in pl(a0,a1,-use+lw*z): mk.append((1,*l,1.2))
                if s['bike'] in(1,2) and half>4.6:
                    for sg in((1,-1) if dr==0 else (1,)):
                        o=use-.8
                        for l in pl(a0,a1,sg*o): mk.append((3 if s['bike']==1 else 6,*l,15))
                        for l in pl(a0,a1,sg*(o-.85)): mk.append((0,*l,1.2))
                        for l in pl(a0,a1,sg*(o+.85)): mk.append((0,*l,1.2))
                elif busy and s['pk']:
                    for sg in(1,-1):
                        for l in pl(a0,a1,sg*use): mk.append((0,*l,1.0))
                for sg,ty,red in bls:
                    o=half-1.75 if ty==1 else half-(2.45 if s['pk'] else 0)-1.75
                    if ty==2: o,sg=(1.9,sg) if dr==0 else (half-1.75,-sg)
                    if o<1.4 and dr==0: continue
                    if red:
                        for l in pl(a0,a1,sg*o): mk.append((14,*l,32))
                    for l in pl(a0,a1,sg*(o-1.65)): mk.append((0,*l,1.6))
                    um=P_(L/2)[1][0]
                    for q0 in np.arange(a0+14,a1-9,46.):
                        for l in pl(q0,q0+4.6,sg*o): mk.append((15,*(l if (sg>0)==(ty!=2 or dr==0) else (l[2],l[3],l[0],l[1])),28)); break
                # stop bars and lane arrows on the approach
                for e_,fw in((1,True),(0,False)):
                    if (e0 if e_==0 else e1)<2 or dr==(2 if fw else 1): continue
                    qs=a1-.4 if fw else a0+.4; p,u=P_(qs); u=u[0]*(1 if fw else -1); n=np.array([u[1],-u[0]]); m=mid*(1 if fw else -1); lo,hi=(0.15,half-.4) if dr==0 else (-half+.4,half-.4); p=p[0]
                    a_=p+n*(m+lo); b_=p+n*(m+hi); mk.append((4,a_[0]-ox,a_[1]-oy,b_[0]-ox,b_[1]-oy,4))
                    if busy and tl>=2 and L>45:
                        nl=max(1,int(round(per))); ww=(use if dr==0 else 2*use)/nl
                        for z in range(nl):
                            cc=p-u*7+n*(m+((0 if dr==0 else -use)+ww*(z+.5))); f=cc+u*3.2; mk.append((5,cc[0]-ox,cc[1]-oy,f[0]-ox,f[1]-oy,(8 if z==nl-1 and nl>1 else 9 if z==0 and nl>2 else 7)))
    # speed humps at their blocks, spaced evenly (the city lists how many per block, not where)
    for x,y,ux,uy in S['hump'][G['hi'].get(t,[])] if len(S['hump']) else []:
        n=np.array([uy,-ux]); r=np.arange(0,12,.2); e=[]
        for sg in(1,-1): w=np.array([x,y])+n*sg*r[:,None]; k=np.nonzero(~at(road,w[:,0],w[:,1]))[0]; e.append(r[k[0]] if len(k) else 0)
        if min(e)>1.5: a_=np.array([x,y])+n*(e[0]-.15); b_=np.array([x,y])-n*(e[1]-.15); mk.append((13,a_[0]-ox,a_[1]-oy,b_[0]-ox,b_[1]-oy,36))
    # sidewalk sheds along the street walls of buildings under permit
    sheds=[]
    for k in G['shi'].get(t,[]):
        c=S['shed'][k]; ar=np.sum(c[:-1,0]*c[1:,1]-c[1:,0]*c[:-1,1]); c=c if ar>0 else c[::-1]
        for a_,b_ in zip(c[:-1],c[1:]):
            l=np.hypot(*(b_-a_)); 
            if l<3.5: continue
            u=(b_-a_)/l; n=np.array([u[1],-u[0]]); m_=(a_+b_)/2; r=np.arange(.6,9,.25); w=m_+n*r[:,None]; hb=at(bld,w[:,0],w[:,1]); hr=at(road,w[:,0],w[:,1])
            if not hr.any() or hb[:np.argmax(hr)].any(): continue
            dp=min(3.4,r[np.argmax(hr)]-.75)
            if dp>1.6 and -PAD<m_[0]-ox<TILE+PAD and -PAD<m_[1]-oy<TILE+PAD and ins(*m_): sheds.append((a_[0]-ox,a_[1]-oy,b_[0]-ox,b_[1]-oy,dp)); 
    # crosswalks: surveyed lines clipped to the carriageway
    ix=G['xt'].query(shapely.box(ox,oy,ox+TILE,oy+TILE))
    for k in ix:
        ln=S['xing'][k]; c=shapely.get_coordinates(ln); a,b=c[0],c[-1]
        if not ins(*((a+b)/2)): continue
        L=np.hypot(*(b-a)); 
        if L<3: continue
        q=np.arange(0,L,.25); w=a+(b-a)/L*q[:,None]; r=at(road,w[:,0],w[:,1]); lab,n=ndi.label(r)
        for z in range(1,n+1):
            s_=np.nonzero(lab==z)[0]
            if len(s_)*.25<2.4: continue
            p1,p2=w[s_[0]],w[s_[-1]]; mk.append((10+int(S['xkind'][k]),p1[0]-ox,p1[1]-oy,p2[0]-ox,p2[1]-oy,32))
    # intersections
    for key in G['ni'].get(t,[]):
        inc=S['node'][key]; 
        if len(inc)<3: continue
        p0=np.array(key,float); sig=len(S['sig']) and G['sigt'].query_ball_point(p0,20); stp=G['stopt'].query_ball_point(p0,24); arms=[]
        for si,e_ in inc:
            s=S['st'][si]; c=s['c'] if e_==0 else s['c'][::-1]; L=np.hypot(*np.diff(c,axis=0).T).sum()
            q=c[1] if len(c)==2 or np.hypot(*(c[1]-c[0]))>6 else c[min(2,len(c)-1)]; u=(q-c[0])/max(np.hypot(*(q-c[0])),1e-6); inn=s['dir']==0 or (s['dir']==2)==(e_==0); arms.append((u,s['w'] or 9.,s['name'],inn and s['dir']!=3))
        def corner(u,n,wu,wn):
            """walk outward from the crossing until we are on the sidewalk"""
            for r in np.arange(0,7,.5):
                x,y=p0+u*(wu/2+.6+r)+n*(wn/2+.6+r)
                if not at(road,x,y): return (x,y) if not at(bld,x,y) else None
            return None
        for u,w,nmi,inn in arms:
            if not inn: continue
            tv=-u; n=np.array([tv[1],-tv[0]]); cross=max([a[1] for a in arms if abs(a[0]@u)<.7] or [9.]); 
            if sig:
                q=corner(tv,n,cross,w) 
                if q: put('signal',q[0],q[1],np.arctan2(-n[1],-n[0]),min(255,int(w*10)))
            elif stp:
                q=corner(-tv,n,cross,w)
                if q: put('stopsign',q[0],q[1],np.arctan2(-tv[1],-tv[0]))
        nms=[]; 
        for a in arms:
            if a[2] not in [z[0] for z in nms]: nms.append((a[2],np.arctan2(a[0][1],a[0][0]),a[1],a[0]))
        if len(nms)>=2:
            (na,aa_,wa,ua),(nb,ab,wb,ub)=nms[:2]
            for su,sv in((1,1),(-1,-1)) if sig else ((1,1),):
                q=corner(ua*su,ub*sv,wb,wa)
                if q: signs.append((q[0]-ox,q[1]-oy,na,aa_,nb,ab))
    # subway entrances and grates
    for x,y,a,l,w,k,up in S['ent']:
        if ins(x,y): nm=S['entd'][k] if k>=0 else ('','','Stair'); u=np.array([np.cos(a),np.sin(a)]); ents.append((x-ox,y-oy,a,l,w,nm[0],nm[1],2 if 'House' in nm[2] else 1 if 'Elev' in nm[2] else 0,bool(up)))
    if len(S['grate']):
        m=ins(S['grate'][:,0],S['grate'][:,1])
        for x,y,a,l,w in S['grate'][m]:
            u=np.array([np.cos(a),np.sin(a)])*l/2; mk.append((12,x-u[0]-ox,y-u[1]-oy,x+u[0]-ox,y+u[1]-oy,min(250,w*10)))
    # ---- tidy: nothing inside a wall, afloat, in the carriageway, or standing in something else
    DECK={P['bench'],P['litter'],P['fountain'],P['picnic'],P['flagpole'],P['lamp']}; FLAT={P['car'],P['basin'],P['manhole'],P['pit'],P['parksign'],P['cone'],P['barrel']}; st_=Counter()
    RAD={'shelter':1.5,'linknyc':.7,'signal':.5,'alarm':.35,'lamp':.4,'lamp_double':.4,'pole':.4,'hydrant':.45,'busstop':.3,'citibike':2.4,'mailbox':.5,'newsbox':.4,'litter':.45,'bikerack':.8,'bench':.9,'meter':.25,'stopsign':.25,'fountain':.6,'picnic':1.2,'flagpole':.4,'bollard':.2}; order={P[k]:n for n,k in enumerate(RAD)}
    keep=[]; occ=[(e[0],e[1],max(1.2,e[4]/2+.4)) for e in ents]; T_=np.array([(a[0],a[1]) for a in tr[:nsurv]]) if nsurv else np.zeros((0,2)); pn=[]
    clear=lambda x,y,r: all((x-a)**2+(y-b)**2>(r+c)**2 for a,b,c in occ)
    good=lambda x,y,dk: 0<=x<TILE and 0<=y<TILE and not at(road,x+ox,y+oy) and not at(bld,x+ox,y+oy) and (at(land,x+ox,y+oy) or dk)
    for q in sorted((q for q in pr if q[0] not in FLAT),key=lambda q:order.get(q[0],99)):
        k,x,y,r,v=q; nm=inv_[k]; rd=RAD.get(nm,.4); dk=k in DECK and at(G['L_board'](t,box,N,tf),x+ox,y+oy) if k in DECK else False
        if good(x,y,dk) and clear(x,y,rd): keep.append(q); occ.append((x,y,rd)); continue
        ok=False; tx,ty_=-np.sin(r),np.cos(r)
        for d_ in(.5,-.5,1,-1,1.5,-1.5,2.2,-2.2,3,-3,4,-4):
            for b_ in(0,.35,-.35):
                X,Y=x+tx*d_-np.cos(r)*b_,y+ty_*d_-np.sin(r)*b_
                if good(X,Y,dk) and clear(X,Y,rd): keep.append((k,X,Y,r,v)); occ.append((X,Y,rd)); ok=True; break
            if ok: break
        if not ok and nm in('signal','stopsign') and not at(road,x+ox,y+oy) and not at(bld,x+ox,y+oy): keep.append(q); occ.append((x,y,.2)); ok=True
        st_['moved' if ok else 'dropped:'+nm]+=1
    O_=np.array([(a,b,c) for a,b,c in occ]) if occ else np.zeros((0,3)); mv={}
    for q in (q for q in pr if q[0] in FLAT):
        k,x,y,r,v=q
        if k==P['parksign']:                                # plates that share a post move together
            key=(round(x,2),round(y,2)); 
            if key not in mv:
                mv[key]=None
                for d_ in(0,.6,-.6,1.2,-1.2,2,-2):
                    X,Y=x-np.sin(r)*d_,y+np.cos(r)*d_
                    if good(X,Y,False) and (not len(O_) or (np.hypot(O_[:,0]-X,O_[:,1]-Y)>O_[:,2]+.15).all()) and (not len(T_) or np.hypot(T_[:,0]-X,T_[:,1]-Y).min()>.55): mv[key]=(X,Y); break
            if mv[key]: keep.append((k,*mv[key],r,v)); st_['signs']+=1
            else: st_['dropped:parksign']+=1
            continue
        keep.append(q)
    # trees give way to fixed things and never share a trunk
    tr2=[]; seen=set()
    for n_,a_ in enumerate(tr):
        key=(int(a_[0]/.9),int(a_[1]/.9))
        if key in seen or n_<nsurv and len(O_) and (np.hypot(O_[:,0]-a_[0],O_[:,1]-a_[1])<O_[:,2]*.6+.15).any(): st_['dropped:tree']+=1; nsurv-=0; continue
        seen.add(key); tr2.append(a_)
    tr=tr2; nsurv=min(nsurv,len(tr))
    # paint stays on the carriageway
    mk2=[]
    for m_ in mk:
        k,xa,ya,xb,yb,w=m_
        if k in(10,11,12,13): mk2.append(m_); continue
        l=np.hypot(xb-xa,yb-ya); n_=max(2,int(l/.5)); z=np.linspace(0,1,n_); X,Y=xa+(xb-xa)*z,ya+(yb-ya)*z; o_=at(road,X+ox,Y+oy)&(~at(xw,X+ox,Y+oy) if k!=4 else True)
        if o_.all(): mk2.append(m_); continue
        if k in(5,15): st_['paint']+=1; continue
        lab,c_=ndi.label(o_); st_['paint']+=1
        for q in range(1,c_+1):
            e=np.nonzero(lab==q)[0]
            if z[e[-1]]*l-z[e[0]]*l>(1.6 if k==4 else 2.5): mk2.append((k,X[e[0]],Y[e[0]],X[e[-1]],Y[e[-1]],w))
    mk=mk2; pr=keep
    return t,dict(tidy=st_,sheds=sheds,props=pr,marks=mk,trees=tr,nsurv=nsurv,signs=signs,wires=wires,ents=ents,streets=[a[0] for a in st])
inv_={v:k for k,v in P.items()}
def board(t,box,N,tf):
    if G.get('_bt',(None,))[0]!=t: g=G['L']['d_board'][G['T']['d_board'].query(box)]; G['_bt']=(t,rasterize([(x,1) for x in g if not x.is_empty],out_shape=(N,N),transform=tf,dtype='uint8')[::-1]>0 if len(g) else np.zeros((N,N),bool))
    return G['_bt'][1]
def _pl(c,cum,qa,qb,mid):
    """sub-polyline between arc lengths with normals (right-hand)"""
    qs=np.r_[qa,[v for v in cum if qa+.5<v<qb-.5],qb]; seg=np.diff(cum); k=np.clip(np.searchsorted(cum,qs,'right')-1,0,len(seg)-1); u=(c[k+1]-c[k])/np.maximum(seg[k],1e-6)[:,None]; p=c[k]+u*(qs-cum[k])[:,None]; n=np.c_[u[:,1],-u[:,0]]; p=p+n*mid
    return [(p[a],p[a+1],n[a],n[a+1]) for a in range(len(p)-1)]
def bytile(c):
    d=defaultdict(list); 
    for k,(a,b) in enumerate(zip(np.floor((c[:,0]-X0)/TILE).astype(int),np.floor((c[:,1]-Y0)/TILE).astype(int))): d[(a,b)].append(k)
    return d
def main():
    from scipy.spatial import cKDTree
    S=prep(); G['S']=S; L={}
    g,_=geoms('roadbed'); L['road']=simp(shapely.make_valid(g),.1); g,d=geoms('median'); sc=np.array(d['sub_code']); L['median']=shapely.make_valid(g[np.isin(sc,['360020','360080','360050','360030','360040'])])
    g,d=geoms('transport'); fc=np.array(d['feat_code']); g=shapely.make_valid(g); L['d_road']=g[np.isin(fc,['2300','2350'])]; L['d_rail']=g[np.isin(fc,['2320','2340'])]
    g,_=geoms('boardwalk'); L['d_board']=shapely.make_valid(g); G['L_board']=board; G['gr']=pickle.load(open(WORK/'ground.pkl','rb'))
    g,_=geoms('buildings'); L['bld']=shapely.make_valid(g); G['L']=L; G['T']={k:shapely.STRtree(v) for k,v in L.items()}; log('polygon layers')
    G['pi']=bytile(S['psign'][:,:2]); G['bi']=bytile(S['basin']); G['hi']=bytile(S['hump'][:,:2]); G['shi']=defaultdict(list); G['blt']=shapely.STRtree([b[0] for b in S['bl']])
    for k,c in enumerate(S['shed']):
        for t_ in {(int((x-X0)//TILE),int((y-Y0)//TILE)) for x,y in c}: G['shi'][t_].append(k)
    G['oi']=bytile(S['one'][:,1:3]); G['ti']=bytile(S['tree'][:,:2]); ol=bytile(S['osmlamp']); S['osmlamp_t']={k:S['osmlamp'][v] for k,v in ol.items()}; add=np.c_[np.full(len(S['osmlamp']),P['lamp']),S['osmlamp'],np.full(len(S['osmlamp']),np.nan),np.zeros(len(S['osmlamp']))]; S['one']=np.r_[S['one'],add]; G['oi']=bytile(S['one'][:,1:3])
    si=defaultdict(list); mids=[]
    for k,s in enumerate(S['st']):
        a=s['c'].min(0)-10; b=s['c'].max(0)+10; mids.append(s['c'].mean(0))
        for i in range(int((a[0]-X0)//TILE),int((b[0]-X0)//TILE)+1):
            for j in range(int((a[1]-Y0)//TILE),int((b[1]-Y0)//TILE)+1): si[(i,j)].append(k)
    G['si']=si; ng,nd=geoms('nta'); q,m=shapely.STRtree(ng).query(shapely.points(np.array(mids)),predicate='within'); w=np.zeros(len(mids),bool); w[q]=[nd['ntaname'][x] in WIRED for x in m]
    w&=np.array([not(s['w']>13 or s['tl']>=4) for s in S['st']]); G['wired']=w
    G['ni']=defaultdict(list)
    for k in S['node']: G['ni'][(int((k[0]-X0)//TILE),int((k[1]-Y0)//TILE))].append(k)
    G['sigt']=cKDTree(S['sig']); G['stopt']=cKDTree(S['stop']); G['xt']=shapely.STRtree(S['xing'])
    dsm=np.load(WORK/'dsm1.npy',mmap_mode='r'); dem=np.load(WORK/'dem4.npy'); G['dsm'],G['dem']=dsm,dem; bm=np.load(WORK/'mask_bld.npy',mmap_mode='r'); H,W=dsm.shape
    def win(a,ox,oy): x,y=int(ox-X0),int(oy-Y0); n=int(TILE)+16; o=np.zeros((n,n),a.dtype); s=a[max(0,y-8):y-8+n,max(0,x-8):x-8+n]; o[max(0,8-y):max(0,8-y)+s.shape[0],max(0,8-x):max(0,8-x)+s.shape[1]]=s; return o
    def chm(ox,oy):
        z=win(dsm,ox,oy).astype(np.float32); n=z.shape[0]; yy,xx=np.mgrid[0:n,0:n]; g=ndi.map_coordinates(np.nan_to_num(dem,nan=0),[(oy-Y0-8+yy+.5)/4,(ox-X0-8+xx+.5)/4],order=1,mode='nearest'); return np.where(z>0,z*.01-20-g,0)
    G['chm']=chm; G['bld1']=lambda ox,oy:win(bm,ox,oy)>0
    ts=sorted(pickle.load(open(WORK/'ground.pkl','rb'))); 
    if 'test' in sys.argv: ts=[t for t in ts if 40<t[0]<46 and 50<t[1]<54]
    log(len(ts),'tiles')
    with mp.Pool(4) as p: R=dict(p.imap_unordered(tilejob,ts,12))
    pickle.dump(dict(tiles=R,st=S['st'],names=S['names']),open(WORK/('props_test.pkl' if 'test' in sys.argv else 'props.pkl'),'wb'))
    tc=Counter(); [tc.update(r['tidy']) for r in R.values()]; log('tidied',dict(tc.most_common())); log('shed runs',sum(len(r['sheds']) for r in R.values()))
    c=Counter(p[0] for r in R.values() for p in r['props']); inv={v:k for k,v in P.items()}; log({inv[k]:v for k,v in c.most_common()}); m=Counter(x[0] for r in R.values() for x in r['marks']); print('marks',dict(m)); print('trees',sum(len(r['trees']) for r in R.values()),'surveyed',sum(r['nsurv'] for r in R.values()),'signs',sum(len(r['signs']) for r in R.values()),'wires',sum(len(r['wires']) for r in R.values()),'entrances',sum(len(r['ents']) for r in R.values()))
if __name__=='__main__': main()
