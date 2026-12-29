"""Draw pack.png and zip a built pack:  python3 package.py PACK_DIR OUT.zip"""
import json, os, sys, zipfile
import numpy as np
from PIL import Image

def icon(root):
    """An isometric grass block, drawn from the pack's own textures."""
    T = root + '/assets/minecraft/textures/block/'; L = lambda n: np.asarray(Image.open(T + n + '.png').convert('RGBA')).astype(float)
    tint = np.array([132, 190, 92]) / 235.; top = L('grass_block_top')[..., :3] * tint; side = L('dirt')[..., :3].copy(); ov = L('grass_block_side_overlay'); m = ov[..., 3:] / 255; side = side * (1 - m) + ov[..., :3] * tint * m
    n = 256; im = np.zeros((n, n, 4)); y, x = np.mgrid[0:n, 0:n].astype(float); x = (x - n / 2) / 112; y = (y - 18) / 112          # half-width units
    u = (y / .5 + x) / 2; v = (y / .5 - x) / 2; h = 1.0
    for a, b, tex, k in ((u, v, top, 1.12), (x + 1, (y - 1 - .5 * x) / h, side, .86), (x, (y - 1 + .5 * x) / h, side, .66)):
        ok = (a >= 0) & (a < 1) & (b >= 0) & (b < 1); im[ok, :3] = np.clip(tex[(b[ok] * 32).astype(int), (a[ok] * 32).astype(int)] * k, 0, 255); im[ok, 3] = 255
    Image.fromarray(im.astype(np.uint8), 'RGBA').save(root + '/pack.png', optimize=True)

if __name__ == '__main__':
    root, out = sys.argv[1:3]; icon(root); os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:          # pack.mcmeta sits at the top level, as the game expects
        for d, ds, fs in os.walk(root):
            ds.sort()
            for f in sorted(fs): p = os.path.join(d, f); i = zipfile.ZipInfo(os.path.relpath(p, root).replace(os.sep, '/'), (2026, 1, 1, 0, 0, 0)); i.compress_type = zipfile.ZIP_DEFLATED; i.external_attr = 0o644 << 16; z.writestr(i, open(p, 'rb').read())
    print(out, round(os.path.getsize(out) / 1e6, 2), 'MB')
