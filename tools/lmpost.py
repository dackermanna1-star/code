"""Denoise (OIDN, HDR ray-tracing filter: the lightmap filter leaves patches at this noise level), dilate and encode baked lightmaps.  lmpost.py <rawdir> <scene.pkl> <repo>/assets/lm
Encoding: v = (log2(E + 2^-8) + 8) / 12, twelve stops in 8 bits."""
import sys, os, pickle, ctypes, numpy as np
from PIL import Image; from scipy import ndimage as nd
raw, pk, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True); L = os.environ['OIDNLIB']
ctypes.CDLL(L + '/libtbb.so.12', ctypes.RTLD_GLOBAL); O = ctypes.CDLL(L + '/libOpenImageDenoise.so.1.4.3'); vp, cp, sz = ctypes.c_void_p, ctypes.c_char_p, ctypes.c_size_t
for n, a, r in (('oidnNewDevice', [ctypes.c_int], vp), ('oidnCommitDevice', [vp], None), ('oidnNewFilter', [vp, cp], vp), ('oidnSetSharedFilterImage', [vp, cp, vp, ctypes.c_int, sz, sz, sz, sz, sz], None), ('oidnSetFilter1b', [vp, cp, ctypes.c_bool], None), ('oidnCommitFilter', [vp], None), ('oidnExecuteFilter', [vp], None), ('oidnReleaseFilter', [vp], None), ('oidnGetDeviceError', [vp, ctypes.POINTER(cp)], ctypes.c_int)): f = getattr(O, n); f.argtypes, f.restype = a, r
dev = O.oidnNewDevice(0); O.oidnCommitDevice(dev)
def denoise(a):
    a = np.ascontiguousarray(np.nan_to_num(a.astype('f4'))); b = np.zeros_like(a); h, w = a.shape[:2]; f = O.oidnNewFilter(dev, b'RT'); O.oidnSetSharedFilterImage(f, b'color', a.ctypes.data, 3, w, h, 0, 0, 0); O.oidnSetSharedFilterImage(f, b'output', b.ctypes.data, 3, w, h, 0, 0, 0); O.oidnSetFilter1b(f, b'hdr', True); O.oidnCommitFilter(f); O.oidnExecuteFilter(f); e = cp(); c = O.oidnGetDeviceError(dev, ctypes.byref(e)); O.oidnReleaseFilter(f); assert c == 0, e.value; return np.maximum(b, 0)
def masks(D):
    """texels owned by each atlas page -> {page: owner id map}; per-chart denoising bleed is undone by re-dilation"""
    M = {}
    for g in [D['g']]:
        for i, (_, w, h, x, y, pg, rot) in enumerate(g.patches): m = M.setdefault(pg, np.zeros((2048, 2048), bool)); m[y:y + h, x:x + w] = True
    return M
def fill(a, m): i = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); return a[i[0], i[1]]
enc = lambda E: np.clip((np.log2(np.maximum(E, 0) + 2. ** -8) + 8) / 12, 0, 1)
def save(name, a, q=92, alpha=None):
    b = np.round(np.clip(a, 0, 1) * 255).astype('u1'); im = Image.fromarray(b) if alpha is None else Image.fromarray(np.dstack([b, np.round(np.clip(alpha, 0, 1) * 255).astype('u1')])); im.save(f'{out}/{name}.webp', quality=q, method=5, exact=True, alpha_quality=92); print(name, os.path.getsize(f'{out}/{name}.webp') // 1024, 'KB', flush=True)
def load(n): p = f'{raw}/{n}.npy'; return np.load(p).astype('f4') if os.path.exists(p) else None
only = set(sys.argv[4:]); D = pickle.load(open(pk, 'rb')); M = masks(D); cars = D['cars']
def despike(a): m = nd.uniform_filter(a.max(-1), 7); k = a.max(-1) / np.maximum(m * 12 + .05, 1e-6); return a / np.maximum(k, 1)[..., None]
def narrow(a, patches, pg):
    """beams, rails and mouldings are a few texels wide: average along their length first so the denoiser never sees a lone noisy strip"""
    a = a.copy()
    for _, w, h, x, y, q, rot in patches:
        if q != pg or min(w, h) > 11 or max(w, h) < 6: continue
        s = slice(y, y + h), slice(x, x + w); ax = 1 if w > h else 0; a[s] = nd.gaussian_filter1d(nd.gaussian_filter1d(a[s], min(8 if min(w, h) <= 7 else 6, max(w, h) / 5), axis=ax, mode='nearest'), .7, axis=1 - ax, mode='nearest')
    return a
def settle(a, patches, pg):
    """small car panels get few samples and keep blotches after denoising: soften each one inside its own bounds"""
    a = a.copy()
    for _, w, h, x, y, q, rot in patches:
        if q == pg and 8 <= min(w, h) <= 40: s = slice(y, y + h), slice(x, x + w); a[s] = nd.gaussian_filter(a[s], (min(3., min(w, h) / 5),) * 2 + (0,), mode='nearest')
    return a
def uncover(a, patches, pg):
    """texels sealed behind a sign or poster got no light at all; mirrored copies may have nothing hanging there, so continue the surrounding light across"""
    z = nd.binary_dilation(nd.uniform_filter((a.max(-1) > 0).astype('f4'), 5) < .05, iterations=3); a = a.copy()
    for _, w, h, x, y, q, rot in patches:
        if q != pg or min(w, h) < 6: continue
        s = slice(y, y + h), slice(x, x + w); m = z[s]
        if m.any() and m.mean() < .8: i = nd.distance_transform_edt(m, return_distances=False, return_indices=True); a[s] = np.where(m[..., None], nd.uniform_filter(a[s], (7, 7, 1))[i[0], i[1]], a[s])
    # Flushing columns: signs stand a hair off the steel, so a trickle of light gets in; judge against the rest of the strip instead
    for i in STEEL if patches is GP else ():
        _, w, h, x, y, q, rot = patches[i]
        if q != pg: continue
        s = slice(y, y + h), slice(x, x + w); ax = 0 if h > w else 1; v = nd.uniform_filter1d(a[s].max(-1).mean(1 - ax), 3); ref = nd.maximum_filter1d(nd.uniform_filter1d(v, 9), 41); m = nd.binary_dilation(v < .3 * ref, iterations=2)
        if m.any() and m.mean() < .6: j = nd.distance_transform_edt(m, return_distances=False, return_indices=True)[0]; t = np.moveaxis(a[s], ax, 0); t[m] = nd.uniform_filter1d(t, 9, axis=0)[j][m]
    return a
def clean(a, patches, pg):
    """denoise, but keep strips of four texels or fewer free of light bled in from their atlas neighbours"""
    n = narrow(uncover(despike(a), patches, pg), patches, pg); b = denoise(n)
    for _, w, h, x, y, q, rot in patches:
        if q == pg and min(w, h) <= 5: b[y:y + h, x:x + w] = n[y:y + h, x:x + w]
    return b
GP = D['g'].patches; STEEL = sorted({p['pid'] for p in D['g'].parts if p['mat'] == 'paint' and p['chunk'][0] == 'F' and np.ptp(p['P'][:, 1]) > 1.8 and abs(p['P'][:, 0].mean()) < 4.5})
for p in range(4):
    if only and f'p{p}' not in only: continue
    b = load(f'base_{p}'); m = M[p]
    b2 = load(f'base_{p}_s2'); b = b if b2 is None else b2                    # final pass, if there is one
    if b is None: print('missing base', p); b = np.full((2048, 2048, 3), .15, 'f4')
    save(f'base{p}', enc(fill(clean(b, GP, p), m)))
    d = [load(f'd{k}_{p}') for k in range(3)]
    if any(x is None for x in d): r = np.full((2048, 2048, 3), 1 / 3)
    else: d = np.stack([clean(x, GP, p) @ [.27, .67, .06] for x in d], -1) + 2e-4; r = fill(d / d.sum(-1, keepdims=True), m)
    save(f'dir{p}', r, 90); ax = []
    for k in ('trE', 'trL', 'flick'): x = load(f'{k}_{p}'); ax.append(np.zeros((2048, 2048)) if x is None else clean(x, GP, p) @ [.27, .67, .06])
    save(f'aux{p}', enc(fill(np.stack(ax, -1), m)), 90)
for i, (n, s) in enumerate((('A', 'local'), ('Bm', 'express'), ('Bc', 'express'), ('Bm', 'flush'), ('Bc', 'flush'))):
    if only and f'c{i}' not in only: continue
    m = np.zeros((1024, 1024), bool); [m.__setitem__((slice(y, y + h), slice(x, x + w)), True) for _, w, h, x, y, pg, rot in cars[n].patches]; a, b = load(f'car_{n}_{s}_st'), load(f'car_{n}_{s}_in')
    if a is None: a = np.full((1024, 1024, 3), .08, 'f4')
    if b is None: b = np.full((1024, 1024, 3), .25, 'f4')
    CP = cars[n].patches; a, b = (settle(clean(q, CP, CP[0][5]), CP, CP[0][5]) for q in (a, b)); t = a + b; save(f'car{i}', enc(fill(t, m)), 92, fill((a @ [.27, .67, .06]) / np.maximum(t @ [.27, .67, .06], 1e-5), m))
