"""Feather every flipbook cell so sprites never show their simulation box. Idempotent (keeps a .raw copy)."""
import numpy as np, OpenEXR, os, glob, shutil
WORK = os.environ.get('BN_WORK', '/tmp/claude-0/s/174764344655/scratchpad/work'); S = 256
y, x = np.mgrid[0:S, 0:S] / (S - 1) * 2 - 1; ss = lambda a: np.clip(a, 0, 1) ** 2 * (3 - 2 * np.clip(a, 0, 1))
for f in sorted(glob.glob(f'{WORK}/fx_*.exr')):
    raw = f + '.raw'
    if not os.path.exists(raw) or os.path.getmtime(f) > os.path.getmtime(raw) + 1 and not os.path.exists(f + '.ok'): shutil.copy2(f, raw)
    with OpenEXR.File(raw) as e: im = e.channels()['RGBA'].pixels.astype(np.float32)
    n = np.zeros((S, S)); g = np.random.default_rng(1).normal(size=(S // 16 + 1,) * 2); import cv2; n = cv2.resize(g, (S, S), interpolation=cv2.INTER_CUBIC) * .06
    k = 'air' in f; m = ss((1 - np.abs(x) + n) / .42) * ss((1 + y + n) / (.40)) * (ss((1 - y + n) / .30) if k else ss((1 - y) / .04)); im *= np.tile(m, (8, 8))[..., None]; im[..., 0] = np.minimum(im[..., 0], 30)
    with OpenEXR.File({'compression': OpenEXR.ZIP_COMPRESSION, 'type': OpenEXR.scanlineimage}, {'RGBA': im.astype(np.float16)}) as o: o.write(f)
    open(f + '.ok', 'w').close()
