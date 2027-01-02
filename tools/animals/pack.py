# Packs the baked animals for the game: one base64 text file with every mesh, rig and clip, one index, and webp images.
# usage: python3 pack.py <baked dir> <assets/animals dir> name[:variant,variant] ...
import sys,json,base64,os,numpy as np
from PIL import Image
src,dst=sys.argv[1:3]; os.makedirs(dst,exist_ok=True); blob=bytearray(); index={}
for a in sys.argv[3:]:
    n,_,v=a.partition(':'); n,_s,skin=n.partition('@'); m=json.load(open(f'{src}/{n}.json')); b=open(f'{src}/{n}.bin','rb').read()
    while len(blob)%16: blob.append(0)
    m['at']=len(blob); m['bytes']=len(b); blob+=b; keep=v.split(',') if _ else ['']; al={x['v']:x['alpha'] for x in m['variants']}; m['alpha']=int(any(al[k] for k in keep)); m['variants']=keep; small=m['tex']<512
    if skin: m['skin']=skin; index[n]=m; continue
    for k in keep:
        t=m['tex']; f=f"{n}{'_'+k if k else ''}"; c=np.fromfile(f'{src}/{f}_a.rgba',np.uint8).reshape(t,t,4); solid=not al[k]
        im=Image.fromarray(c[...,:3] if solid else c); im.save(f'{dst}/{f}_a.webp',quality=86,method=6,exact=True) if not solid else im.save(f'{dst}/{f}_a.webp',quality=86,method=6)
        if k==keep[0]: d=np.fromfile(f'{src}/{f}_d.rgba',np.uint8).reshape(t,t,4)[...,:3]; d=Image.fromarray(d); d=d if t<1024 else d.resize((t//2,t//2),Image.BOX) if n not in('jaguar','caiman','iguana') else d; d.save(f'{dst}/{f}_d.webp',quality=82,method=6)
    index[n]=m
json.dump(index,open(f'{dst}/animals.json','w'),separators=(',',':')); open(f'{dst}/animals.txt','w').write(base64.b64encode(blob).decode())
b=Image.open(f'{src}/butterflies.png'); b.save(f'{dst}/butterflies.webp',quality=90,method=6,exact=True); print(len(blob)//1024,'KB mesh')
