"""Grow the used texels of each character atlas outwards so mip levels never blend a seam with the unused background.
usage: python3 -I tools/pad_seams.py <src dir with *_c.webp/_n.webp> <assets/chars>"""
import sys,json,struct,glob,os
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
from concurrent.futures import ProcessPoolExecutor
def job(a):
    f,src,out=a;b=open(f,'rb').read();hl=struct.unpack('<I',b[:4])[0];h=json.loads(b[4:4+hl]);o=4+hl;v=h['views']
    uv=np.frombuffer(b,np.uint16,v[2][1]//2,o+v[2][0]).reshape(-1,2)/65535.;ix=np.frombuffer(b,np.uint16,v[5][1]//2,o+v[5][0]).reshape(-1,3)
    n=os.path.basename(f)[:-4]
    for suf,er,q in(('_c',2,84),('_n',1,84)):
        im=Image.open(f'{src}/{n}{suf}.webp');W=im.width;m=Image.new('L',(W,W),0);d=ImageDraw.Draw(m);p=uv*W
        for t in ix:d.polygon([tuple(p[k]) for k in t],fill=255)
        M=np.asarray(m)>0;E=nd.binary_erosion(M,iterations=er)
        # islands too thin to survive erosion keep their own texels
        L,c=nd.label(M);keep=np.zeros(c+1,bool);keep[np.unique(L[E])]=True;E=E|(M&~keep[L])
        A=np.asarray(im.convert('RGBA')).copy();I=nd.distance_transform_edt(~E,return_distances=False,return_indices=True)
        B=A[I[0],I[1]];has=im.mode=='RGBA'
        if has:B[...,3]=A[...,3]
        Image.fromarray(B if has else B[...,:3]).save(f'{out}/{n}{suf}.webp',quality=q,method=4)
    return n,round(M.mean(),3)
if __name__=='__main__':
    src,out=sys.argv[1:3]
    with ProcessPoolExecutor(4) as e:
        for r in e.map(job,[(f,src,out) for f in sorted(glob.glob(out+'/*.chr'))]):print(*r,flush=True)
