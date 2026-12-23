"""Decimate the CC0 scanned props and append their textures to the prop array.
Usage: models.py RAW_DIR TEX_DIR OUT.npz"""
import sys, os, json, numpy as np, cv2, meshoptimizer as mo
from concurrent.futures import ThreadPoolExecutor
import ctypes as C
from meshoptimizer._loader import lib as _l
raw, tex, outp = sys.argv[1:4]
_f, _u, _z = C.POINTER(C.c_float), C.POINTER(C.c_uint), C.c_size_t   # the wheel ships without argtypes
_l.meshopt_simplifyWithAttributes.argtypes = [_u,_u,_z,_f,_z,_z,_f,_z,_f,_z,C.POINTER(C.c_ubyte),_z,C.c_float,C.c_uint,_f]
_l.meshopt_simplifyWithAttributes.restype = _z
M = json.load(open(f'{tex}/materials.json')); LA = M['layers']['prop']; del LA[24:]
CT = {5126:np.float32, 5123:np.uint16, 5125:np.uint32, 5121:np.uint8}; NC = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
SPEC = {  # name: (target tris per whole model, node filter)
 'television_02':(2000,None),'vintage_microscope':(4200,None),'chemistry_set':(9000,None),'plastic_broom':(2200,None),
 'potted_plant_02':(9000,None),'potted_plant_04':(3600,None),'pachira_aquatica_01':(11000,'_b'),'dirty_football':(1400,None),
 'cassette_player':(1800,None),'trashbag':(1800,None),'cardboard_box_01':(1000,None),'book_encyclopedia_set_01':(3600,None),
 'dustpan':(900,None),'painted_wooden_stool':(676,None),'stationery_supplies':(1500,None),'pot_enamel_01':(1800,None)}
def quat(q):
    x,y,z,w = q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def load(n):
    g = json.load(open(f'{raw}/{n}/{n}.gltf')); bufs = [open(f"{raw}/{n}/{b['uri']}",'rb').read() for b in g['buffers']]
    def acc(i):
        a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]; t = CT[a['componentType']]; c = NC[a['type']]; o = bv.get('byteOffset',0)+a.get('byteOffset',0); st = bv.get('byteStride')
        if st and st != c*np.dtype(t).itemsize:
            r = np.frombuffer(bufs[bv['buffer']], np.uint8, a['count']*st, o).reshape(-1,st)[:,:c*np.dtype(t).itemsize]; return r.copy().view(t).reshape(-1,c)
        return np.frombuffer(bufs[bv['buffer']], t, a['count']*c, o).reshape(-1,c)
    tgt, flt = SPEC[n]; parts = []
    total = sum(g['accessors'][p['indices']]['count']//3 for nd in g['nodes'] if 'mesh' in nd and (not flt or nd['name'].endswith(flt)) for p in g['meshes'][nd['mesh']]['primitives'])
    for nd in g['nodes']:
        if 'mesh' not in nd or (flt and not nd['name'].endswith(flt)): continue
        R = quat(nd.get('rotation',[0,0,0,1]))*np.array(nd.get('scale',[1,1,1])); T = np.array(nd.get('translation',[0,0,0]))
        for p in g['meshes'][nd['mesh']]['primitives']:
            P = acc(p['attributes']['POSITION'])@R.T+T; N = acc(p['attributes']['NORMAL'])@np.linalg.inv(R); N /= np.linalg.norm(N,axis=1,keepdims=True)+1e-9
            U = acc(p['attributes']['TEXCOORD_0']); I = acc(p['indices']).reshape(-1).astype(np.uint32); mat = g['materials'][p['material']]
            want = max(12, int(I.size//3*tgt/total)); P = P.astype(np.float32).copy(order='C'); 
            if I.size//3 > want*1.1:
                at = np.hstack([N*.4,U*1.5]).astype(np.float32).copy(order='C'); d = np.zeros_like(I)
                k = mo.simplify_with_attributes(d, I, P, at, np.ones(5,np.float32), target_index_count=want*3, target_error=1.0)
                if k > want*3*1.6 and mat.get('alphaMode') is None and 'leaves' not in mat['name']:
                    d2 = np.zeros_like(I); k2 = mo.simplify_sloppy(d2, I, P, target_index_count=want*3, target_error=1.0)
                    if k2 > 30: d, k = d2, k2
                elif k > want*3*1.3 and 'leaves' in mat['name']:  # drop random leaf cards, enlarge the rest
                    pass
                I = d[:k]
            u, inv = np.unique(I, return_inverse=True)
            parts.append((mat['name'], mat.get('alphaMode',''), P[u], N[u].astype(np.float32), U[u].astype(np.float32), inv.astype(np.uint32).reshape(-1), nd['name'], mat))
    return n, g, parts
def img(p):
    a = cv2.imread(p, cv2.IMREAD_UNCHANGED); a = np.dstack([a]*3) if a.ndim == 2 else a; a = (a//257).astype(np.uint8) if a.dtype == np.uint16 else a; return cv2.resize(a,(512,512),interpolation=cv2.INTER_AREA)
out = {}; done = {}
with ThreadPoolExecutor(4) as ex: res = list(ex.map(load, SPEC))
for n, g, parts in res:
    P = np.vstack([p[2] for p in parts]); lo, hi = P.min(0), P.max(0); c = np.array([(lo[0]+hi[0])/2, lo[1], (lo[2]+hi[2])/2]); arr = []
    for mn, am, p, nn, uv, idx, node, mat in parts:
        if mn not in done:
            pb = mat['pbrMetallicRoughness']; f = lambda t: f"{raw}/{n}/"+g['images'][g['textures'][t['index']]['source']]['uri']
            glass = 'glass' in mn or 'flap' in mn
            if glass: done[mn] = -1
            else:
                d = img(f(pb['baseColorTexture'])); a = d[...,3].astype(np.float32)/255 if d.shape[2] == 4 else None; d = d[...,:3].astype(np.float32)/255
                if a is None and (am or 'leaves' in mn or 'bristle' in mn):
                    for q in os.listdir(f'{raw}/{n}/textures'):
                        if 'alpha' in q: a = img(f'{raw}/{n}/textures/{q}').reshape(512,512,-1)[...,0].astype(np.float32)/255
                cut = a is not None and a.min() < .5
                nor = img(f(mat['normalTexture'])).astype(np.float32)/255 if 'normalTexture' in mat else np.full((512,512,3),(1,.5,.5),np.float32)
                arm = img(f(pb['metallicRoughnessTexture'])).astype(np.float32)/255 if 'metallicRoughnessTexture' in pb else np.full((512,512,3),(0,.5,1),np.float32)
                if cut:  # bleed colour outwards so mips do not darken edges
                    w = (a>.5).astype(np.float32); b = d*w[...,None]
                    acc = b.copy(); ww = w.copy()
                    for s in (2,6,20,60): 
                        bb = cv2.GaussianBlur(b,(0,0),s); wb = cv2.GaussianBlur(w,(0,0),s); m = (ww<.02)&(wb>1e-3); acc[m] = (bb/np.maximum(wb,1e-4)[...,None])[m]; ww[m] = 1
                    d = np.where(w[...,None]>.5, d, acc)
                i = len(LA); LA.append(mn); al = np.where(True, .03+.97*(a if cut else 0), 0).astype(np.float32); al = np.broadcast_to(al,(512,512))
                metal = float(np.mean(arm[...,0]))
                cv2.imwrite(f'{tex}/prop{i:02d}a.webp', (np.clip(np.dstack([d,al]),0,1)*255+.5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY,84])
                cv2.imwrite(f'{tex}/prop{i:02d}n.jpg', (np.clip(np.dstack([arm[...,1],nor[...,1],nor[...,2]]),0,1)*255+.5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY,86,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
                w = al if cut else np.ones((512,512)); done[mn] = i
                M['meta'][mn] = dict(kind='prop', layer=i, size=1., base=[float((d[...,k]**2.2*w).sum()/w.sum()) for k in (2,1,0)], tint=[0,0,0], cut=bool(cut), metal=metal)
        arr.append((mn, done[mn]))
        k = f'{n}/{len(arr)-1}'; out[k+'/p'] = p-c.astype(np.float32); out[k+'/n'] = nn; out[k+'/u'] = uv; out[k+'/i'] = idx; out[k+'/m'] = mn; out[k+'/node'] = node
    print(n, 'tris', sum(p[5].size//3 for p in parts), 'verts', sum(len(p[2]) for p in parts), 'size', np.round(hi-lo,2), sorted(set(arr)))
np.savez(outp, **out); json.dump(M, open(f'{tex}/materials.json','w')); print(len(LA), 'prop layers')
