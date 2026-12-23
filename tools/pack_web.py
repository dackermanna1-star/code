"""Second half of build.py: denoise the baked light, encode lightmap pages and write the runtime geometry file."""
import os, sys, json, gzip, math, numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
from scipy import ndimage
from geo import METAL, CUT, ART, EMIT, GLASS, TWO, GLOSS, DYN
sys.path.insert(0, os.environ.get('OIDN_DIR','')); 
try: import pyoidn as oidn
except Exception as e: oidn = None; print('no OIDN, using bilateral', e)
DR, NTAN = 1.5, 3.
def fill(img, ok):
    if ok.all() or not ok.any(): return img
    i = ndimage.distance_transform_edt(~ok, return_distances=False, return_indices=True); return img[i[0],i[1]]
def make_dn():
    d = oidn.Device(); d.commit()
    def run(img, hdr):
        h,w = img.shape[:2]; src = np.ascontiguousarray(img,np.float32); out = np.zeros_like(src); f = oidn.Filter(d, oidn.OIDN_FILTER_TYPE_RT_LIGHTMAP if hdr else oidn.OIDN_FILTER_TYPE_RT)
        f.set_image(oidn.OIDN_IMAGE_COLOR, src, oidn.OIDN_FORMAT_FLOAT3, w, h); f.set_image(oidn.OIDN_IMAGE_OUTPUT, out, oidn.OIDN_FORMAT_FLOAT3, w, h); f.commit(); f.execute(); return out
    return run
def lightmaps(g):
    LM,PG,PAD,NP,WORK,DATA = (g[k] for k in ('LM','PG','PAD','NP','WORK','DATA')); nR = sum(len(g['sc'].protos[i['p']].P) for i in g['sc'].inst); raw = np.fromfile(f'{WORK}/bake.out','f4').reshape(-1,8); vl,tx = raw[:nR],raw[nR:]; dn = make_dn() if oidn else None
    page = [np.zeros((PG,PG,3),np.uint8) for _ in range(NP)]; dpage = [np.full((PG,PG,3),128,np.uint8) for _ in range(NP)]; o = 0; dbg = {}
    for s in LM:
        n = s.W*s.H; r = tx[o:o+n].reshape(s.H,s.W,8); o += n; X,Y = np.meshgrid((np.arange(s.W)+.5)*s.w/s.W,(np.arange(s.H)+.5)*s.h/s.H); ok = np.zeros(X.shape,bool)
        for a,b,c,d in s.valid: ok |= (X>a-1e-4)&(X<c+1e-4)&(Y>b-1e-4)&(Y<d+1e-4)
        ok &= r[...,7] < .5; ok &= r[...,:3].sum(-1) > 0; r = fill(r,ok); E = np.maximum(r[...,:3],1e-5); L = E@[.2126,.7152,.0722]; T = s.u; D = r[...,4:7]; dd = np.stack([D@s.u,D@s.v],-1)/np.maximum(L,1e-5)[...,None]; dd = np.clip(dd/DR,-1,1)*.5+.5; fl = np.clip(r[...,3]/np.maximum(L,1e-5),0,1); aux = np.dstack([dd,fl])
        if dn: E = np.maximum(dn(E,True),1e-5); aux = np.clip(dn(aux,False),0,1)
        else: E = cv2.bilateralFilter(np.log(E).astype('f4'),7,.5,3); E = np.exp(E)
        E = fill(E,ok); aux = fill(aux,ok); lo,hi = np.percentile(E,.1),np.percentile(E,99.97)*1.02; lo = max(lo*.95,hi/3000,2e-5); hi = max(hi,lo*1.3); s.lo,s.rg = math.log2(lo),math.log2(hi/lo); q = np.clip(np.log2(E/lo)/s.rg,0,1)
        P = lambda a: np.pad(a,((PAD,PAD),(PAD,PAD),(0,0)),'edge'); y,x = s.py-PAD,s.px-PAD; q = P((q*255+.5).astype(np.uint8)); page[s.pg][y:y+q.shape[0],x:x+q.shape[1]] = q; a = P((aux*255+.5).astype(np.uint8)); dpage[s.pg][y:y+a.shape[0],x:x+a.shape[1]] = a; dbg.setdefault(s.cell,[]).append((float(L.mean()),s.w*s.h))
    print({k:round(sum(a*b for a,b in v)/sum(b for a,b in v),3) for k,v in dbg.items()}); P444 = [cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444]
    def enc(i): cv2.imwrite(f'{DATA}/light{i}.jpg',page[i][...,::-1],[cv2.IMWRITE_JPEG_QUALITY,90]+P444); d = cv2.resize(dpage[i],(PG//2,PG//2),interpolation=cv2.INTER_AREA); cv2.imwrite(f'{DATA}/dir{i}.jpg',d[...,::-1],[cv2.IMWRITE_JPEG_QUALITY,84]+P444)
    with ThreadPoolExecutor(4) as ex: list(ex.map(enc,range(NP)))
    return vl
def rgbe(c):
    m = np.maximum(c.max(1),1e-9); e = np.ceil(np.log2(m)); return np.concatenate([np.clip(c/np.exp2(e)[:,None]*255+.5,0,255),(np.clip(e+128,0,255))[:,None]],1).astype(np.uint8)
def i8(a): return np.clip(np.round(np.asarray(a)*127),-127,127).astype(np.int8)
class Bin:
    def __init__(s): s.b = []; s.n = 0; s.t = {}
    def add(s, k, a): a = np.ascontiguousarray(a); s.t[k] = [s.n,len(a.ravel()),{'f4':'f32','i2':'i16','u2':'u16','i1':'i8','u1':'u8','u4':'u32'}[a.dtype.str[1:]]]; d = a.tobytes(); d += b'\0'*(-len(d)%4); s.b.append(d); s.n += len(d)
def planes(a): return np.ascontiguousarray(a).T.copy()   # structure of arrays compresses better
def run(g):
    sc,L,LM,DATA,PG,CELL,pose = (g[k] for k in ('sc','L','LM','DATA','PG','CELL','pose')); vl = lightmaps(g); B = Bin(); meta = {}
    enc = lambda t: np.clip(np.asarray(t)**(1/2.2)*255+.5,0,255).astype(np.uint8)
    # -- architecture
    Vp,Vn,Vt,Vu,V2,Vc,Vs,I = [],[],[],[],[],[],[],[]; groups = []; n = 0; order = sorted(range(len(LM)),key=lambda i:CELL[LM[i].cell])
    for cell in CELL:
        for kind in ('base','over','decal'):
            st = sum(map(len,I))
            for s in LM:
                if s.cell != cell: continue
                it = [(p,uv,ix,c,fl&1,1.) for p,uv,ix,c,lift,alb,fl in s.G if (lift>0)==(kind=='over')] if kind!='decal' else [(p,uv,[(0,1,2),(0,2,3)],c,2,op) for p,uv,c,lift,op in s.D]
                for p,uv,ix,c,rot,op in it:
                    k = len(p); Vp.append(s.world(p)); Vn.append(np.tile([*s.n,op if kind=='decal' else (rot and 1.)],(k,1))); Vt.append(np.tile([*s.u,s.pg/127],(k,1))); Vu.append(uv); V2.append((np.array([s.px,s.py])+p*[s.W/s.w,s.H/s.h])/PG); Vc.append(np.tile([*(enc(c[:3])),c[3]],(k,1))); Vs.append(np.tile([s.lo,s.rg],(k,1))); I.append(np.array(ix).ravel()+n); n += k
            e = sum(map(len,I)); e>st and groups.append([cell,kind,st,e-st])
    B.add('aP',np.vstack(Vp).astype('f4')); B.add('aN',i8(np.vstack(Vn))); B.add('aT',i8(np.vstack(Vt))); B.add('aU',np.vstack(Vu).astype('f4')); B.add('a2',np.clip(np.vstack(V2)*65535+.5,0,65535).astype('u2')); B.add('aC',np.vstack(Vc).astype('u1')); B.add('aS',np.vstack(Vs).astype('f4')); B.add('aI',np.concatenate(I).astype('u4')); meta['arch'] = groups
    # -- prototypes, triangles ordered by draw group
    P_,N_,U_,C_,I_ = [],[],[],[],[]; pr = []; vo = io = 0
    for m in sc.protos:
        sz = float(np.abs(m.P).max())+1e-6; uc = np.round((m.U.min(0)+m.U.max(0))/2); us = float(np.abs(m.U-uc).max())+1e-6; f = m.F[m.I[:,0]]; k = np.where(f&GLASS,3,np.where(f&ART,np.where(f&CUT,2,1),np.where(f&(CUT|TWO),4,0))); od = np.argsort(k,kind='stable'); cnt = np.bincount(k,minlength=5).tolist(); w = (m.F&(METAL|EMIT|TWO|GLOSS|DYN|ART|GLASS|CUT)).astype('i2')
        P_.append(np.concatenate([np.round(m.P/sz*32767),w[:,None]],1).astype('i2')); N_.append(i8(m.N)); U_.append(np.round((m.U-uc)/us*32767).astype('i2')); C_.append(np.concatenate([enc(m.C[:,:3]),m.C[:,3:].astype('u1')],1)); I_.append(m.I[od].ravel().astype('u2')); pr.append([vo,len(m.P),io,m.I.size,round(sz,6),float(uc[0]),float(uc[1]),round(us,6),*[c*3 for c in cnt]]); vo += len(m.P); io += m.I.size
    B.add('pP',planes(np.vstack(P_))); B.add('pN',planes(np.vstack(N_))); B.add('pU',planes(np.vstack(U_))); B.add('pC',planes(np.vstack(C_))); B.add('pI',np.concatenate(I_)); meta['protos'] = pr
    # -- instances and their baked light
    ins = []; Lc,Ld = [],[]; o = 0; names = list(CELL)
    for i in sc.inst:
        m = sc.protos[i['p']]; k = len(m.P); r = vl[o:o+k].copy(); o += k; bad = (r[:,7]>.5)|(r[:,:3].sum(1)<=0)
        if bad.any() and not bad.all():
            for _ in range(12):
                a = m.I.ravel(); b = m.I[:,[1,2,0]].ravel(); src = np.concatenate([a,b]); dst = np.concatenate([b,a]); w = (~bad[src]).astype(float); W = np.bincount(dst,w,k); S = np.stack([np.bincount(dst,w*r[src,c],k) for c in range(7)],1); fix = bad&(W>0); r[fix,:7] = S[fix]/W[fix][:,None]; bad &= ~fix
                if not fix.any(): break
        R,t,s = pose(i); E = np.maximum(r[:,:3],1e-5); lu = E@[.2126,.7152,.0722]; N = m.N@R.T; D = r[:,4:7]/lu[:,None]; D = D/np.maximum((D*N).sum(1),.25)[:,None]; tan = D-N*(D*N).sum(1)[:,None]; tan[(m.F&TWO)>0] = 0; tan = tan@R if i['dyn'] is not None else tan; l = np.linalg.norm(tan,axis=1,keepdims=True); tan *= np.minimum(1,NTAN/(l+1e-9)); Lc.append(rgbe(E)); Ld.append(i8(np.concatenate([tan/NTAN,np.clip(r[:,3]/lu,0,1)[:,None]],1)))
        ins.append([i['p'],names.index(i['cell']),round(i['x'],4),round(i['y'],4),round(i['z'],4),round(i['ry'],2),round(i['s'],3),i['cl'],-1 if i['dyn'] is None else i['dyn']])
    B.add('lC',planes(np.vstack(Lc))); B.add('lD',planes(np.vstack(Ld))); meta['inst'] = ins
    PR = g['PROBES']; q = np.fromfile(f"{g['WORK']}/bake.out.probes",'f4').reshape(-1,3); B.add('pr',planes(rgbe(np.maximum(q,1e-6)))); meta['probes'] = [[round(float(v),3) for v in p] for _,p in PR]
    rd = lambda o: [rd(x) for x in o] if isinstance(o,(list,tuple)) else {k:rd(v) for k,v in o.items()} if isinstance(o,dict) else round(float(o),3) if isinstance(o,(float,np.floating)) else int(o) if isinstance(o,np.integer) else o
    meta.update(cells=rd(sc.cells),cellNames=names,lamps=rd(sc.lamps),wins=rd(sc.wins),doors=rd(sc.doors),portals=rd(sc.portals),col=rd(sc.col),items=rd(sc.items),sounds=rd(sc.sounds),floors=rd(sc.floors),ramps=rd(sc.ramps),pages=g['NP'],sec=B.t)
    j = json.dumps(meta,ensure_ascii=False,separators=(',',':')).encode(); j += b' '*(-len(j)%4); raw = np.array([0x31373034,len(j)],np.uint32).tobytes()+j+b''.join(B.b); z = gzip.compress(raw,9,mtime=0); open(f'{DATA}/school.bin','wb').write(z); print('school.bin %.1f MB raw %.1f MB'%(len(z)/1e6,len(raw)/1e6),{k:round(v[1]/1e6,2) for k,v in B.t.items()})
