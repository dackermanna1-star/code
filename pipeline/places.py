#!/usr/bin/env python3
"""Fast-travel list: real corners found by intersecting the city's street centrelines -> web/data/places.json"""
import json, numpy as np, shapely; from common import *; from style import norm
g,d=geoms('centerline',['rw_type','full_street_name','boroughcode']); ok=~shapely.is_empty(g)&(np.array(d['boroughcode'])=='3'); g=g[ok]; nm=np.array([norm(s) for s in np.array(d['full_street_name'])[ok]],object)
L=[ # label, area, street stood on, cross street, metres along, side offset, facing degrees relative to the street direction
('Flatbush Av and Beverley Rd','Flatbush','FLATBUSH AVE','BEVERLEY RD',-24,-8,8),('Under the el, Brighton Beach Av','Brighton Beach','BRIGHTON BEACH AVE','BRIGHTON 4 ST',10,0,0),('Washington St and the Manhattan Bridge','DUMBO','WASHINGTON ST','WATER ST',-38,0,0),('Atlantic Av row houses','Boerum Hill','ATLANTIC AVE','HOYT ST',14,-6,20),
('Bedford Av and N 7 St','Williamsburg','BEDFORD AVE','N 7 ST',10,-7,8),('Greenpoint Av and Franklin St','Greenpoint','FRANKLIN ST','GREENPOINT AVE',10,-6,8),('Under the el, Myrtle and Knickerbocker','Bushwick','MYRTLE AVE','KNICKERBOCKER AVE',10,0,5),('Stuyvesant Heights brownstones','Bedford-Stuyvesant','DECATUR ST','LEWIS AVE',50,0,0),
('Willow St','Brooklyn Heights','WILLOW ST','PINEAPPLE ST',20,0,0),('Fulton Mall','Downtown Brooklyn','FULTON ST','HOYT ST',10,0,0),('7 Av and Carroll St','Park Slope','CARROLL ST','7 AVE',45,0,0),('Eastern Pkwy and Franklin Av','Crown Heights','FRANKLIN AVE','EASTERN PKWY',-60,-6,0),
('8 Av and 57 St','Sunset Park','8 AVE','57 ST',10,-7,5),('3 Av and 78 St','Bay Ridge','3 AVE','78 ST',10,-7,5),('Surf Av and Stillwell Av','Coney Island','SURF AVE','STILLWELL AVE',10,-10,0),('Van Brunt St','Red Hook','VAN BRUNT ST','COFFEY ST',10,-5,5),
('Court St and Carroll St','Carroll Gardens','CARROLL ST','COURT ST',45,0,0),('Vanderbilt Av','Prospect Heights','VANDERBILT AVE','ST MARKS AVE',10,-7,5),('S Portland Av','Fort Greene','S PORTLAND AVE','LAFAYETTE AVE',50,0,0),('New Lots Av','East New York','NEW LOTS AVE','VAN SICLEN AVE',10,-7,5),('Ditmas Park houses','Flatbush','E 18 ST','DORCHESTER RD',30,0,0),('Broadway under the J','Williamsburg','BROADWAY','MARCY AVE',30,0,0),('Bay Pkwy and 67 St, street detail test','Bensonhurst','BAY PKWY','67 ST',-22,-9,4)]
out=[]; names=set(nm)
for lab,area,a,b,s,o,h in L:
    A=[k for k in(norm(a),) if k in names] or [k for k in names if k.replace(' ','')==norm(a).replace(' ','')]; B=[k for k in(norm(b),) if k in names] or [k for k in names if k.replace(' ','')==norm(b).replace(' ','')]
    if not A or not B: print('no street',a,b,[k for k in names if k.split()[0]==norm(a).split()[0]][:8]); continue
    ga=shapely.line_merge(shapely.union_all(g[nm==A[0]])); gb=shapely.union_all(g[nm==B[0]]); x=shapely.intersection(ga,gb); x=x if not x.is_empty else shapely.ops.nearest_points(ga,gb)[0] if ga.distance(gb)<15 else None
    if x is None: print('no crossing',a,b,ga.distance(gb)); continue
    c=shapely.get_coordinates(x)[0]; ln=min(shapely.get_parts(ga),key=lambda q:q.distance(shapely.Point(c))); t=ln.project(shapely.Point(c)); e=np.array(ln.interpolate(min(ln.length,t+30)).coords[0])-np.array(ln.interpolate(max(0,t-30)).coords[0]); u=e/np.hypot(*e)
    if u[1]<0 and a!='WASHINGTON ST' or (a=='WASHINGTON ST' and u[1]<0): u=-u
    n=np.array([u[1],-u[0]]); p=c+u*s+n*o; out.append(dict(n=lab,a=area,x=round(float(p[0]),1),y=round(float(p[1]),1),yaw=round(float(np.degrees(np.arctan2(u[0],u[1]))+h),1),o=int(np.sign(o))))
json.dump(out,open(OUT/'places.json','w'),separators=(',',':')); print(len(out)); [print(p) for p in out]
