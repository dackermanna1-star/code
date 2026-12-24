"""Post-process model textures: bleed leaf colour into transparent texels, and size maps to the object they cover.
fix_textures.py <models dir>"""
import sys, os, json, struct, glob, math
import numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
D = sys.argv[1] if len(sys.argv) > 1 else 'assets/models'
def bleed(p):
    im = Image.open(p)
    if im.mode != 'RGBA': return
    a = np.asarray(im).astype('f4'); A = a[..., 3:] / 255; h, w = A.shape[:2]
    if A.min() > .5: return
    W = np.clip((A - .35) / .5, 0, 1); lv = [(a[..., :3] * W, W)]
    while min(lv[-1][0].shape[:2]) > 2:
        c, k = lv[-1]; H, Q = c.shape[0] // 2 * 2, c.shape[1] // 2 * 2; f = lambda x: x[:H, :Q].reshape(H // 2, 2, Q // 2, 2, -1).mean((1, 3)); lv.append((f(c), f(k)))
    out = lv[-1][0] / np.maximum(lv[-1][1], 1e-5)
    for c, k in lv[-2::-1]:
        up = np.stack([np.asarray(Image.fromarray(out[..., i].astype('f4')).resize((c.shape[1], c.shape[0]), 2)) for i in range(3)], -1); m = np.clip(k * 1.0, 0, 1); own = c / np.maximum(k, 1e-5); out = own * m + up * (1 - m)
    out = np.where(A > .6, a[..., :3], out); Image.fromarray(np.concatenate([out, a[..., 3:]], -1).clip(0, 255).astype('u1'), 'RGBA').save(p, quality=90, method=5, exact=True, alpha_quality=95); return os.path.basename(p)
def fit(job):
    p, mx = job; im = Image.open(p)
    if max(im.size) <= mx: return 0
    k = mx / max(im.size); q = im.resize((max(4, round(im.width * k)), max(4, round(im.height * k))), Image.LANCZOS); b = os.path.getsize(p); q.save(p, quality=90, **(dict(method=5, exact=True) if p.endswith('webp') else dict(subsampling=0))); return b - os.path.getsize(p)
if __name__ == '__main__':
    jobs, op = [], []
    for f in sorted(glob.glob(D + '/*.bin')):
        if '_lod' in f: continue
        b = open(f, 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; H = json.loads(b[8:8 + n]); mx = max(math.dist([min(p['mn'][k] for p in v['prims']) for k in range(3)], [max(p['mx'][k] for p in v['prims']) for k in range(3)]) for v in H['variants']); mats = H['mats'].values() if isinstance(H['mats'], dict) else H['mats']
        for m in mats:
            if not m.get('tex'): continue
            c, nn = f"{D}/{m['tex']}_c.webp", f"{D}/{m['tex']}_n.jpg"; lim = 512 if mx < .55 else 1024
            if m.get('op') == 1: op.append(c); lim = 1024
            if os.path.exists(c): jobs.append((c, lim))
            if os.path.exists(nn): jobs.append((nn, 512 if mx < 1.4 else 1024))
    with ProcessPoolExecutor(2) as ex: r = [x for x in ex.map(bleed, sorted(set(op))) if x]; print('bled', len(r)); s = list(ex.map(fit, sorted(set(jobs)))); print('resized', sum(1 for x in s if x), 'saved MB', sum(s) / 1e6)
