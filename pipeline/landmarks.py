#!/usr/bin/env python3
"""Landmark anchors taken from OSM + lidar -> web/data/landmarks.json
Suspension bridge towers (position, size, height), deck centrelines with lidar heights, Coney Island rides."""
import pickle, json, re, numpy as np, shapely; from common import *; from dem import B4
X0,Y0,X1,Y1=B4; d=pickle.load(open(WORK/'osm.pkl','rb')); b=pickle.load(open(WORK/'osm_bldg.pkl','rb')); deck=np.load(WORK/'deck2.npy',mmap_mode='r'); dsm=np.load(WORK/'dsm1.npy',mmap_mode='r'); dem=np.load(WORK/'dem4.npy',mmap_mode='r')
def xy(c): p=np.array(c,float); x,y=ll2xy(p[:,0],p[:,1]); return np.c_[x,y]
def obb(p):
    r=shapely.get_coordinates(shapely.minimum_rotated_rectangle(shapely.multipoints(p)))[:4]; e=r[1]-r[0],r[2]-r[1]; l=[np.hypot(*v) for v in e]; k=int(l[1]>l[0]); u=e[k]/l[k]; return [*np.round(r.mean(0),2).tolist(),round(float(np.arctan2(u[1],u[0])),4),round(float(l[k]),2),round(float(l[1-k]),2)]
out=dict(pylons=[],bridges={},rides={})
for i,c,t in b:
    if t.get('bridge:support')=='pylon':
        p=xy(c); o=obb(p)
        if -9700<o[0]<3000 and -8000<o[1]<8600: out['pylons'].append(o+[float(re.sub(r'[^0-9.]','',t.get('height','0')) or 0)])
    if t.get('name') in("Soldiers' and Sailors' Arch",'Parachute Jump','Statue of Liberty','Williamsburgh Savings Bank Tower','Empire State Building','One World Trade Center','Chrysler Building','The Refinery at Domino'): out['rides'][t['name']]=obb(xy(c))+[t.get('height','')]
for lo,la,t in d['nodes']:
    if t.get('name')=='Wonder Wheel': out['rides']['Wonder Wheel']=xy([(lo,la)])[0].round(1).tolist()
for i,c,t in d['ways']:
    n=t.get('name','')
    if n=='Coney Island Cyclone' and t.get('roller_coaster')=='track' or n=='The Thunderbolt': out['rides'].setdefault('coaster',[]).append([n,xy(c).round(1).ravel().tolist()])
    if t.get('man_made')=='bridge' and n in('Brooklyn Bridge','Manhattan Bridge','Williamsburg Bridge','Verrazzano–Narrows Bridge'): out['bridges'][n]=xy(c).round(1).ravel().tolist()
def H(p):
    """deck height at points: lidar deck field, median over a small window"""
    r=[]
    for x,y in p:
        i,j=int((x-X0)/2),int((y-Y0)/2); w=np.asarray(deck[max(0,j-4):j+5,max(0,i-4):i+5]); r.append(float(np.nanmedian(w)) if np.isfinite(w).any() else np.nan)
    return np.array(r)
P=[p for p in out['pylons']]; print(len(P)); [print(p) for p in P]
json.dump(out,open(WORK/'lm_raw.json','w'))
for n in out['bridges']: p=np.array(out['bridges'][n]).reshape(-1,2); print(n,len(p),obb(p))
print({k:v for k,v in out['rides'].items() if k!='coaster'}, [ (a,len(b)) for a,b in out['rides'].get('coaster',[])])
for a,c in((( -4324,4816),(-4700,5180)),((-3908,4928),(-4150,5400)),((-2217,5780),(-2670,5962)),((-8050,-5785),(-9246,-6291))):
    a,c=np.array(a),np.array(c); print(a,H([a+(c-a)*t for t in np.linspace(-.6,1.2,10)]).round(1))
# ---- published anchors: deck height sampled along each suspension bridge axis
def line(a,c,ext0,ext1,n):
    a,c=np.array(a[:2]),np.array(c[:2]); L=np.hypot(*(c-a)); u=(c-a)/L; s=np.linspace(-ext0,L+ext1,n); p=a+u*s[:,None]; z=[]
    nrm=np.array([-u[1],u[0]])
    for q in p:
        w=np.concatenate([H([q+nrm*o]) for o in(-9,-5,0,5,9)]); z.append(float(np.nanpercentile(w,40)) if np.isfinite(w).any() else np.nan)
    z=np.array(z); ok=np.isfinite(z)&(np.abs(s)>18)&(np.abs(s-L)>18)
    for _ in range(4): k=np.polyfit(s[ok]/L,z[ok],4); e=np.abs(np.polyval(k,s/L)-z); ok&=e<max(1.2,2*np.median(e[ok]))
    z=np.polyval(k,s/L); return dict(a=[round(float(v),2) for v in a],c=[round(float(v),2) for v in c],L=round(float(L),1),s=np.round(s,1).tolist(),z=np.round(z,2).tolist())
Y=lambda h,x: sorted([p for p in P if p[5]==h],key=lambda p:-p[0])
B={}
for n,h,e0,e1 in(('Brooklyn Bridge',82.9,285,285),('Manhattan Bridge',102,221,221),('Williamsburg Bridge',94,182,182),('Verrazzano-Narrows Bridge',211,370,370)):
    a,c=Y(h,0)[:2]; r=line(a,c,e0,e1,41); r['t']=[a,c]; B[n]=r; print(n,r['L'],'deck',min(r['z']),max(r['z']))
json.dump(dict(bridges=B,rides=out['rides']),open(OUT/'landmarks.json','w'),separators=(',',':'))
