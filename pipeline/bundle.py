#!/usr/bin/env python3
"""Stage 12 - gather the loose region files into the packs the client downloads.

  web/data/t/<I>_<J>.bin   2048 m of street-level tiles (up to 64, each deflated on its own)
  web/data/f/<I>_<J>.bin   8192 m of whole-city silhouettes (up to 16 regions)
  web/data/m/<I>_<J>.bin   8192 m of ground colour maps (up to 16 webp images)

Every pack: 'BKP1', u32 count, count x (i16 i, i16 j, u32 offset, u32 length), payloads."""
import struct, collections
from common import *
def put(d, packs):
    (OUT/d).mkdir(parents=True,exist_ok=True); [f.unlink() for f in (OUT/d).glob('*.bin')]; n=0
    for (I,J),v in packs.items():
        v.sort(key=lambda a:a[:2]); o=8+12*len(v); hd=b'BKP1'+struct.pack('<I',len(v))
        for i,j,b in v: hd+=struct.pack('<hhII',i,j,o,len(b)); o+=len(b)
        b=hd+b''.join(a[2] for a in v); (OUT/d/f'{I}_{J}.bin').write_bytes(b); n+=len(b)
    print(d,len(packs),'packs',f'{n/1e6:.1f} MB')
def loose(d,ext): return [(*map(int,f.stem.split('_')),f.read_bytes()) for f in sorted((TILES/d).glob('*.'+ext)) if f.stem!='index']
if __name__=='__main__':
    t=collections.defaultdict(list)
    for _,_,b in loose('r','bin'):
        n=struct.unpack_from('<I',b,4)[0]
        for q in range(n):
            i,j,o,l=struct.unpack_from('<HHII',b,8+12*q); t[i>>3,j>>3].append((i,j,b[o:o+l]))
    put('t',t)
    for d,s,e in(('f','far','bin'),('m','map','webp')):
        p=collections.defaultdict(list)
        for i,j,b in loose(s,e): p[i>>2,j>>2].append((i,j,b))
        put(d,p)
