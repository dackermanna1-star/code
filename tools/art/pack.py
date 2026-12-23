"""Render every art piece in parallel, pack into 2048px array pages. Usage: pack.py OUT_DIR [only-prefix preview.png]"""
import sys, os, json, time, importlib
sys.path.insert(0, os.path.dirname(__file__))
from multiprocessing import Pool
from concurrent.futures import ThreadPoolExecutor
from kit import *
MODS = ('boards','posters','papers','marks')
SHRINK = dict(flake=.7,stain=.6,leak=.6,puddle=.6,grime=.5,crack=.75,glass=.75,path=.6,prints=.7)
def reg():
    A = {}
    for m in MODS:
        try: A.update(importlib.import_module(m).ART)
        except ModuleNotFoundError as e:
            if e.name != m: raise
    return A
def one(n):
    t = time.time(); a = reg()[n](); k = SHRINK.get(n.rstrip('0123456789')); a = a if not k else cv2.resize(a,None,fx=k,fy=k,interpolation=cv2.INTER_AREA); return n, (np.clip(a,0,1)*255+.5).astype(np.uint8), time.time()-t
if __name__ == '__main__':
    out = sys.argv[1]; names = sorted(reg())
    if len(sys.argv) > 2: names = [n for n in names if any(n.startswith(p) for p in sys.argv[2].split(','))]
    cv2.setNumThreads(1)
    with Pool(4) as p: R = p.map(one, names, chunksize=1)
    if len(sys.argv) > 2:
        S = 460; T = []
        for n,a,_ in R:
            a = a.astype(np.float32); k = min(S/a.shape[1], 330/a.shape[0]); a = cv2.resize(a,None,fx=k,fy=k,interpolation=cv2.INTER_AREA); al = a[...,3:]/255; bg = np.array([150,160,150]); c = np.full((350,S+6,3),40,np.uint8); c[18:18+a.shape[0],:a.shape[1]] = a[...,:3]*al+bg*(1-al); cv2.putText(c,n,(4,13),0,.45,(255,255,0),1); T.append(c)
        while len(T)%4: T.append(np.zeros_like(T[0]))
        cv2.imwrite(sys.argv[3], np.vstack([np.hstack(T[i:i+4]) for i in range(0,len(T),4)])[...,::-1]); print('slowest', sorted(((round(t,1),n) for n,_,t in R))[-4:]); sys.exit()
    P, pad = 2048, 6; pages = []; reg_ = {}   # skyline packer
    def place(w,h):
        for pi,(sky,pg) in enumerate(pages):
            best = None
            for i,(x,y,_) in enumerate(sky):
                if x+w > P: break
                yy, rem, j = y, w, i
                while rem > 0: yy = max(yy,sky[j][1]); rem -= sky[j][2]; j += 1
                if yy+h <= P and (best is None or (yy+h,x) < best[:2]): best = (yy+h,x,yy)
            if best:
                _,x,yy = best; ns = []
                for sx,sy,sw in sky:
                    if sx+sw <= x or sx >= x+w: ns.append((sx,sy,sw)); continue
                    if sx < x: ns.append((sx,sy,x-sx))
                    if sx+sw > x+w: ns.append((x+w,sy,sx+sw-x-w))
                ns.append((x,yy+h,w)); ns.sort(); pages[pi][0][:] = ns; return pi,x,yy
        pages.append(([(0,0,P)], np.zeros((P,P,4),np.uint8))); return place(w,h)
    for n,a,_ in sorted(R, key=lambda r:(-r[1].shape[0],-r[1].shape[1])):
        h,w = a.shape[:2]; pi,x,y = place(w+pad*2,h+pad*2); b = cv2.copyMakeBorder(a,pad,pad,pad,pad,cv2.BORDER_REPLICATE)
        if a[...,3].min() < 250: b = cv2.copyMakeBorder(a,pad,pad,pad,pad,cv2.BORDER_CONSTANT,value=(0,0,0,0)); 
        pages[pi][1][y:y+h+pad*2,x:x+w+pad*2] = b; f = a.astype(np.float32)/255; lin = f[...,:3]**2.2; al = f[...,3]
        reg_[n] = dict(p=pi, uv=[(x+pad)/P,(y+pad)/P,(x+pad+w)/P,(y+pad+h)/P], px=[w,h], avg=[float((lin[...,k]*al).sum()/max(al.sum(),1)) for k in range(3)], cov=float(al.mean()), alpha=bool(al.min()<.98))
    for f in os.listdir(out):
        if f.startswith('art') and f.endswith('.webp'): os.remove(f'{out}/{f}')
    enc = lambda i: cv2.imwrite(f'{out}/art{i:02d}.webp', np.dstack([pages[i][1][...,2::-1],np.maximum(pages[i][1][...,3],2)]), [cv2.IMWRITE_WEBP_QUALITY,82])
    with ThreadPoolExecutor(4) as ex: list(ex.map(enc, range(len(pages))))
    json.dump(dict(pages=len(pages), art=reg_), open(f'{out}/art.json','w')); print(len(names),'pieces',len(pages),'pages', sum(os.path.getsize(f'{out}/art{i:02d}.webp') for i in range(len(pages)))/1e6,'MB')
