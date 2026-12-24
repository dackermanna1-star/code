"""Light baking (Cycles CPU).
  bake.py lm  <spp> <scale> atlas:G,G ...   lightmaps per light group -> raw/build/bake/<atlas>_<G>.npy
  bake.py vol <spp> ext:G,.. int:G,..       ambient-cube probe grids  -> raw/build/bake/vol_<name>_<G>.npy
  bake.py refl <spp>                        reflection equirects      -> raw/build/bake/refl_<name>_<layer>.npy
  bake.py pack                              denoise + encode to web/assets/light/"""
import sys, os, json, math, time, ctypes, glob
import numpy as np
from texlib import BUILD, ROOT
from build import LMS
BD = f'{BUILD}/bake'; os.makedirs(BD, exist_ok=True); LD = f'{ROOT}/web/assets/light'; os.makedirs(LD, exist_ok=True)
VOL = dict(ext=dict(lo=(-72, -46, .2), hi=(72, 40, 8.2), n=(116, 70, 7), quad=1), int=dict(lo=(-8.75, 4.3, .25), hi=(9.75, 13.7, 2.85), n=(63, 33, 9), quad=0))
REFL = dict(fore=((-1.0, -3.6, 1.7), (-11, -21, 0, 14, 4, 4.3), dict(a='S', b='CFI')), shop=((-.7, 5.5, 1.6), (-8.8, 4.2, .15, 3.8, 9.4, 2.9), dict(a='IB', b='SCF')), street=((8, -17.5, 1.6), (-60, -24, 0, 60, -11, 9), dict(a='SCFI')), east=((14.5, 7, 1.6), (10, -10, 0, 28, 19, 9), dict(a='SCFI')), rear=((-4, 16.4, 1.6), (-18, 14, 0, 18, 20, 9), dict(a='SCFI')), west=((-13.6, 4, 1.6), (-18.5, -10, 0, -9, 18, 9), dict(a='SCFI')), hall=((.65, 11.4, 1.6), (0, 9.55, .15, 1.3, 13.8, 2.65), dict(a='BI')), office=((2.6, 11.3, 1.5), (1.42, 9.55, .15, 3.8, 13.8, 2.65), dict(a='B')), rest=((-1.0, 12.1, 1.5), (-2.1, 11.0, .15, -.1, 13.8, 2.65), dict(a='R')), bay=((6.8, 9.0, 1.7), (4.2, 4.2, .15, 9.8, 13.8, 3.45), dict(a='YS')))
def zmap(v, k): lo, hi = v['lo'][2], v['hi'][2]; w = k/(v['n'][2]-1); return lo+(hi-lo)*(w*w if v['quad'] else w)
def load(textured=False, movable=False):
    import blend; W = blend.World(textured); small = {'grit', 'litter', 'inlit', 'restlit', 'backlit', 'baylit', 'webs'}; Z = {k[0] for k, _, _ in W.D['bufs'] if k[0] != 'dyn'} | {i['zone'] for i in W.D['inst']}
    if not movable: Z -= small; W.D['items'] = [i for i in W.D['items'] if not i.get('phys')]
    keep = lambda n, d: movable or (d['kw'].get('kind') == 'door' and n in ('door_rest', 'door_bay', 'door_rear') or n[:3] in ('cab', 'dra', 'bas', 'noz', 'mw_') or d['kw'].get('kind') in ('beacon',))
    W.load(zones=Z, dyn=keep, inst=lambda i: movable or not i.get('dyn') or i['dyn'] in ('register', 'regdrawer', 'coffeemaker')); return W
def lm(spp, scale, jobs):
    import bpy; W = load(); s = W.s; s.cycles.samples = spp; b = s.render.bake; b.use_pass_direct = b.use_pass_indirect = True; b.use_pass_color = False; b.margin = 0; b.use_clear = True; b.target = 'IMAGE_TEXTURES'
    for j in jobs:
        at, gs = j.split(':'); sz = int(LMS[at]*scale); o = W.lm[at]; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; o.data.uv_layers['LM'].active_render = True; o.data.uv_layers.active = o.data.uv_layers['LM']
        for g in gs.split(','):
            t = time.time(); im = bpy.data.images.new('t', sz, sz, alpha=True, float_buffer=True); im.generated_color = (0, 0, 0, 0)
            for m in W.mats.values(): n = m.node_tree.nodes; n['BAKE'].image = im; n.active = n['BAKE']
            W.only(list(g)); bpy.ops.object.bake(type='DIFFUSE', use_clear=True, uv_layer='LM'); a = np.empty(sz*sz*4, np.float32); im.pixels.foreach_get(a); np.save(f'{BD}/{at}_{g}.npy', a.reshape(sz, sz, 4).astype(np.float16)); bpy.data.images.remove(im); print('BAKED', at, g, sz, spp, round(time.time()-t), 's', flush=True)
def vol(spp, jobs):
    import bpy; W = load(); s = W.s; s.cycles.samples = spp; b = s.render.bake; b.use_pass_direct = b.use_pass_indirect = True; b.use_pass_color = False; b.margin = 0; b.target = 'IMAGE_TEXTURES'
    from geom import FACE, frame
    for j in jobs:
        nm, gs = j.split(':'); v = VOL[nm]; nx, ny, nz = v['n']; G = np.array([(v['lo'][0]+(v['hi'][0]-v['lo'][0])*i/(nx-1), v['lo'][1]+(v['hi'][1]-v['lo'][1])*jj/(ny-1), zmap(v, k)) for k in range(nz) for jj in range(ny) for i in range(nx)]); n = len(G); D = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], float); w = math.ceil(math.sqrt(n*6)); h = math.ceil(n*6/w); q = .008
        P = np.zeros((n*6*4, 3)); T = np.zeros((n*12, 3), int); U = np.zeros((n*24, 2))
        for f, d in enumerate(D):
            F = frame(d); c = G+d*.012; base = f*n*4; e = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; ix = np.arange(n)+f*n; px, py = ix % w, ix//w
            for k, (a, b_) in enumerate(e): P[base+k*n:base+(k+1)*n] = c+F[:, 0]*a*q+F[:, 1]*b_*q; U[base+k*n:base+(k+1)*n] = np.stack([(px+.5+a*.5)/w, (py+.5+b_*.5)/h], 1)
            i = np.arange(n); T[f*n*2:(f*2+1)*n] = np.stack([base+i, base+n+i, base+2*n+i], 1); T[(f*2+1)*n:(f+1)*2*n] = np.stack([base+i, base+2*n+i, base+3*n+i], 1)
        o = W.obj('probes', W.mesh('probes', P, None, U, T, [W.mat('dead')], None, U)); [setattr(o, 'visible_'+k, False) for k in ('camera', 'diffuse', 'glossy', 'transmission', 'shadow', 'volume_scatter')]; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; o.data.uv_layers['LM'].active_render = True; o.data.uv_layers.active = o.data.uv_layers['LM']
        for g in gs.split(','):
            t = time.time(); im = bpy.data.images.new('t', w, h, alpha=True, float_buffer=True)
            for m in W.mats.values(): N = m.node_tree.nodes; N['BAKE'].image = im; N.active = N['BAKE']
            W.only(list(g)); bpy.ops.object.bake(type='DIFFUSE', use_clear=True, uv_layer='LM'); a = np.empty(w*h*4, np.float32); im.pixels.foreach_get(a); np.save(f'{BD}/vol_{nm}_{g}.npy', a.reshape(-1, 4)[:n*6, :3].reshape(6, nz, ny, nx, 3)); bpy.data.images.remove(im); print('VOL', nm, g, (w, h), round(time.time()-t), 's', flush=True)
        bpy.data.objects.remove(o)
def refl(spp, names):
    import bpy; W = load(True, True); s = W.s; s.cycles.samples = spp; s.cycles.use_denoising = True; cam = bpy.data.cameras.new('c'); co = W.obj('c', cam); s.camera = co; cam.type = 'PANO'
    cam.panorama_type = 'EQUIRECTANGULAR'; cam.clip_start = .02; cam.clip_end = 500; s.render.resolution_x, s.render.resolution_y = 512, 256; s.render.image_settings.file_format = 'OPEN_EXR'; co.rotation_euler = (math.pi/2, 0, 0)
    for n in names or REFL:
        p, box, ly = REFL[n]; co.location = p
        for k, g in ly.items():
            W.only(list(g)); f = f'{BD}/refl_{n}_{k}.exr'; s.render.filepath = f; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(f, check_existing=False); a = np.empty(512*256*4, np.float32); im.pixels.foreach_get(a); np.save(f[:-4]+'.npy', a.reshape(256, 512, 4)[::-1, :, :3]); print('REFL', n, k, flush=True)
class Oidn:
    def __init__(o):
        import bpy; d = os.path.dirname(bpy.__file__); d = d if os.path.exists(d+'/lib') else os.path.join(d, 'lib'); L = glob.glob('/usr/local/lib/python3*/site-packages/bpy/lib/libOpenImageDenoise.so.2')[0]; l = ctypes.CDLL(L, mode=ctypes.RTLD_GLOBAL); o.l = l; vp = ctypes.c_void_p; l.oidnNewDevice.restype = vp; l.oidnNewDevice.argtypes = [ctypes.c_int]; l.oidnCommitDevice.argtypes = [vp]; l.oidnNewFilter.restype = vp; l.oidnNewFilter.argtypes = [vp, ctypes.c_char_p]; sz = ctypes.c_size_t; l.oidnSetSharedFilterImage.argtypes = [vp, ctypes.c_char_p, vp, ctypes.c_int, sz, sz, sz, sz, sz]; l.oidnSetFilterBool.argtypes = [vp, ctypes.c_char_p, ctypes.c_bool]; l.oidnCommitFilter.argtypes = [vp]; l.oidnExecuteFilter.argtypes = [vp]; l.oidnGetDeviceError.argtypes = [vp, ctypes.POINTER(ctypes.c_char_p)]; l.oidnGetDeviceError.restype = ctypes.c_int; l.oidnReleaseFilter.argtypes = [vp]; o.d = l.oidnNewDevice(1); l.oidnCommitDevice(o.d)
    def __call__(o, a):
        l = o.l; a = np.ascontiguousarray(a, np.float32); r = np.zeros_like(a); h, w, _ = a.shape; f = l.oidnNewFilter(o.d, b'RT'); l.oidnSetSharedFilterImage(f, b'color', a.ctypes.data, 3, w, h, 0, 0, 0); l.oidnSetSharedFilterImage(f, b'output', r.ctypes.data, 3, w, h, 0, 0, 0); l.oidnSetFilterBool(f, b'hdr', True); l.oidnCommitFilter(f); l.oidnExecuteFilter(f); e = ctypes.c_char_p(); c = l.oidnGetDeviceError(o.d, ctypes.byref(e)); l.oidnReleaseFilter(f)
        if c: raise RuntimeError(e.value)
        return r
CS = 128
def prefilter(eq):
    """equirect (centre column = +Y north) -> strip of GGX-prefiltered cube faces, mips 128..4 stacked top to bottom (three.js axes)"""
    H, W, _ = eq.shape; pyr = [eq]
    while pyr[-1].shape[0] > 16: q = pyr[-1]; pyr.append((q[::2, ::2]+q[1::2, ::2]+q[::2, 1::2]+q[1::2, 1::2])/4)
    def look(d, lod):   # d in three axes
        q = pyr[min(int(lod), len(pyr)-1)]; h, w, _ = q.shape; u = (np.arctan2(d[..., 0], -d[..., 2])/(2*np.pi)+.5)*w-.5; v = np.arccos(np.clip(d[..., 1], -1, 1))/np.pi*h-.5; x0, y0 = np.floor(u).astype(int), np.floor(v).astype(int); fx, fy = (u-x0)[..., None], (v-y0)[..., None]; y1 = np.clip(y0+1, 0, h-1); y0 = np.clip(y0, 0, h-1); return (q[y0, x0 % w]*(1-fx)+q[y0, (x0+1) % w]*fx)*(1-fy)+(q[y1, x0 % w]*(1-fx)+q[y1, (x0+1) % w]*fx)*fy
    out = np.zeros((CS*2, CS*6, 3), np.float32); y = 0; s = CS; m = 0
    while s >= 4:
        t = (np.arange(s)+.5)/s*2-1; a, b = np.meshgrid(t, t); o = np.ones_like(a); F = [(o, -b, -a), (-o, -b, a), (a, o, b), (a, -o, -b), (a, -b, o), (-a, -b, -o)]; r = m/5; al = max(r*r, 1e-3)
        for f, d in enumerate(F):
            N = np.stack(d, -1); N /= np.linalg.norm(N, axis=2)[..., None]
            if m == 0: c = look(N, 0)
            else:
                ns = 192; i = np.arange(ns)+.5; u = i/ns; ph = i*2.39996323; ct = np.sqrt((1-u)/(1+(al*al-1)*u)); st_ = np.sqrt(1-ct*ct); up = np.where(np.abs(N[..., 1:2]) < .95, np.array([0., 1, 0]), np.array([1., 0, 0])); T = np.cross(up, N); T /= np.linalg.norm(T, axis=2)[..., None]; B = np.cross(N, T); acc = np.zeros(N.shape); wt = np.zeros(N.shape[:2]+(1,)); lod = max(0, math.log2(256/ (2.0*math.sqrt(ns)))*0+math.log2(1+al*9))
                for k in range(ns): Hh = T*(st_[k]*math.cos(ph[k]))+B*(st_[k]*math.sin(ph[k]))+N*ct[k]; vh = (N*Hh).sum(-1, keepdims=True); L_ = 2*vh*Hh-N; nl = np.clip((N*L_).sum(-1, keepdims=True), 0, None); acc += np.minimum(look(L_, lod), 24)*nl; wt += nl
                c = acc/np.maximum(wt, 1e-6)
            out[y:y+s, f*s:(f+1)*s] = c
        y += s; s //= 2; m += 1
    return out
def half(x): return x.astype('<f2')
HALF = {'ext': 'FI', 'gnear': 'FI', 'int': 'SCFR', 'hood': 'C', 'gfar': ''}
def pack():
    from PIL import Image; from scipy import ndimage as nd; dn = Oidn(); info = dict(lm={}, vol={}, refl={}); rs = np.random.default_rng(0)
    for f in sorted(glob.glob(f'{BD}/*.npy')):
        n = os.path.basename(f)[:-4]
        if n.startswith(('vol_', 'refl_')): continue
        at, g = n.split('_'); a = np.load(f).astype(np.float32); m = a[..., 3] > .5; ix = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); c = a[ix[0], ix[1], :3]; c = np.clip(np.nan_to_num(c), 0, 60); c = np.clip(dn(c), 0, None); c = c[ix[0], ix[1]]
        if g in HALF.get(at, '') and c.shape[0] > 1024: k = c.shape[0]//1024; mk = m.astype(np.float32); s = c.shape[0]//k; q = (c*mk[..., None]).reshape(s, k, s, k, 3).sum((1, 3)); w = mk.reshape(s, k, s, k).sum((1, 3)); mm = w > 0; q = q/np.maximum(w, 1)[..., None]; i2 = nd.distance_transform_edt(~mm, return_distances=False, return_indices=True); c = q[i2[0], i2[1]]
        lum = c[m] if c.shape[0] == m.shape[0] else c.reshape(-1, 3); hi = float(np.log2(max(np.percentile(lum, 99.97), 1e-3))+.1); lo = max(hi-12.5, -13.5); e = (np.log2(np.maximum(c, 2.0**lo))-lo)/(hi-lo); e = np.clip(e*255+rs.uniform(-.5, .5, e.shape)+.0, 0, 255); Image.fromarray(np.round(e).astype(np.uint8)[::-1]).save(f'{LD}/{n}.jpg', quality=91, subsampling=0); info['lm'].setdefault(at, {})[g] = [round(lo, 3), round(hi, 3)]; print(n, c.shape[0], 'range', round(lo, 2), round(hi, 2), 'mean', c[m].mean().round(4) if c.shape[0] == m.shape[0] else '', os.path.getsize(f'{LD}/{n}.jpg')//1024, 'KB', flush=True)
    blob = b''
    for nm, v in VOL.items():
        fs = {os.path.basename(f)[:-4].split('_')[2]: np.load(f) for f in sorted(glob.glob(f'{BD}/vol_{nm}_*.npy'))}
        if not fs: continue
        tot = sum(x.sum((0, 4)) for x in fs.values()); bad = tot < 2e-5; nx, ny, nz = v['n']; X = np.linspace(v['lo'][0], v['hi'][0], nx); Y = np.linspace(v['lo'][1], v['hi'][1], ny)
        if nm == 'ext': bad |= ((X > -9) & (X < 10) & (Y[:, None] > 4) & (Y[:, None] < 14))[None] & (np.array([zmap(v, k) for k in range(nz)]) < 3.7)[:, None, None]
        # a probe with one face darker than everything is usually half inside geometry: keep, but heal fully dead ones from neighbours
        ix = nd.distance_transform_edt(bad, sampling=(3 if nm == 'ext' else 1, 1, 1), return_distances=False, return_indices=True); off = len(blob); order = []
        for g, x in fs.items():
            x = x[:, ix[0], ix[1], ix[2]]; x = np.clip(x, 0, 40); 
            if nm == 'int': x = nd.gaussian_filter(x, (0, .35, .35, .35, 0))
            L0 = x.mean(0); lu = x@[.3, .55, .15]; d = np.stack([(lu[2*i]-lu[2*i+1])/(lu[2*i]+lu[2*i+1]+1e-6) for i in range(3)], -1)*.92; d3 = np.stack([d[..., 0], d[..., 2], -d[..., 1]], -1)
            # texture layout: width=x, height=blender z (three y), depth=blender y ; six half channels
            blob += half(np.concatenate([L0, d3], -1).transpose(1, 0, 2, 3)).tobytes(); order.append(g)
        info['vol'][nm] = dict(lo=v['lo'], hi=v['hi'], n=v['n'], quad=v['quad'], groups=order, off=off, bad=int(bad.sum())); print('vol', nm, order, 'bad', int(bad.sum()), 'of', bad.size)
    open(f'{LD}/vol.bin', 'wb').write(__import__('gzip').compress(blob, 7, mtime=0))
    for f in sorted(glob.glob(f'{BD}/refl_*.npy')):
        _, n, k = os.path.basename(f)[:-4].split('_'); st = prefilter(np.load(f)); lo, hi = -9.8, 5.2; e = np.clip((np.log2(np.maximum(st, 2.0**lo))-lo)/(hi-lo)*255, 0, 255); Image.fromarray(np.round(e).astype(np.uint8)).save(f'{LD}/refl_{n}_{k}.webp', quality=96, method=6); p, bx, ly = REFL[n]; info['refl'].setdefault(n, dict(p=[p[0], p[2], -p[1]], lo=[bx[0], bx[2], -bx[4]], hi=[bx[3], bx[5], -bx[1]], layers={}))['layers'][k] = ly[k]
    info['reflrange'] = [-9.8, 5.2]; json.dump(info, open(f'{LD}/light.json', 'w')); print('total light KB', sum(os.path.getsize(x) for x in glob.glob(LD+'/*'))//1024)
if __name__ == '__main__':
    c, a = sys.argv[1], sys.argv[2:]
    if c == 'lm': lm(int(a[0]), float(a[1]), a[2:])
    elif c == 'vol': vol(int(a[0]), a[1:])
    elif c == 'refl': refl(int(a[0]), a[1:])
    else: pack()
