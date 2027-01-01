#!/usr/bin/env python3
"""Night sky for 8000 BC: HYG catalogue propagated with 3D space motions for ~10 000 yr and precessed with the
Vondrak et al. (2011) long-term model (erfa.ltp). Milky Way: NASA SVS Deep Star Maps 2020 (public domain), still in ICRS axes;
the matrix in sky.json rotates it to the equator and equinox of date."""
import sys,csv,json,numpy as np,erfa,OpenEXR
from PIL import Image
SRC,OUT=sys.argv[1],sys.argv[2]; EP=-7999.0
P=erfa.ltp(EP); eps=float(np.arccos(np.clip(np.dot(erfa.ltpecl(EP),erfa.ltpequ(EP)),-1,1)))
rows=[]
for r in csv.DictReader(open(f'{SRC}/hyg.csv')):
    m=float(r['mag'])
    if m>6.6 or r['proper']=='Sol': continue
    p=np.array([float(r[k]) for k in'xyz']);v=np.array([float(r['v'+k]) for k in'xyz']);d0=np.linalg.norm(p)
    q=p+v*(EP-2000) if d0<9e4 else p; d=np.linalg.norm(q); m+=5*np.log10(d/d0); u=P@(q/d); ci=float(r['ci'] or .6)
    if m<6.5: rows.append((u,m,ci,r['proper']))
rows.sort(key=lambda r:r[1]); print(len(rows),'stars; obliquity',np.degrees(eps)); 
for u,m,c,n in rows[:12]: print(n,round(m,2),'dec %.1f'%np.degrees(np.arcsin(u[2])))
pole=max((r for r in rows if r[1]<4.2),key=lambda r:r[0][2]);print('pole star-ish',pole[3],pole[1],np.degrees(np.arcsin(pole[0][2])))
a=np.array([[*u,m,c] for u,m,c,_ in rows],np.float32); q=np.zeros((len(a),5),np.int16); q[:,:3]=np.round(a[:,:3]*32767); q[:,3]=np.round(a[:,3]*1000); q[:,4]=np.round(a[:,4]*1000); q.tofile(f'{OUT}/stars.bin')
json.dump(dict(epoch=EP,obliquity=eps,icrsToDate=[float(x) for x in P.ravel()],count=len(a)),open(f'{OUT}/sky.json','w'))
with OpenEXR.File(f'{SRC}/mw.exr') as f:
    ch=f.channels(); k=list(ch); im=ch[k[0]].pixels if len(k)==1 else np.dstack([ch[c].pixels for c in'RGB'])
im=np.asarray(im,np.float32)[...,:3]; h,w=im.shape[:2]; im=im.reshape(h//2,2,w//2,2,3).mean((1,3)); print('mw',im.shape,im.max(),np.percentile(im,99))
im=np.clip(im/np.percentile(im,99.9),0,1)**(1/2.2); Image.fromarray((im*255).astype('uint8')).save(f'{OUT}/milkyway.jpg',quality=86)
