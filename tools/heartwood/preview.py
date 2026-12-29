"""Tiled previews: preview.py out.png module[,module] tile scale cols name..."""
import sys, importlib, fnmatch
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from core import u8
import reg
mods, tile, sc, cols = sys.argv[2].split(','), int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
for m in mods: importlib.import_module(m)
def go(n):
    r = reg.REG[n]()
    return n, u8(r.frames[0] if isinstance(r, reg.Anim) else r)
if __name__ == '__main__':
    pats = sys.argv[6:]; names = []
    for p in pats:
        names += [n for n in reg.REG if fnmatch.fnmatch(n, p) and n not in names]
    if mods[-1] != 'all': names = [n for n in names if reg.SRC[n] in sys.argv[2].split(',')]
    with ProcessPoolExecutor(4) as ex: ims = list(ex.map(go, names))
    c = 32 * tile * sc; rows = -(-len(ims) // cols)
    sh = Image.new('RGB', (cols * (c + 6), rows * (c + 16)), (70, 74, 84)); d = ImageDraw.Draw(sh)
    for i, (n, a) in enumerate(ims):
        im = Image.fromarray(np.tile(a, (tile, tile, 1))); w = min(c, im.width * sc); im = im.resize((im.width * sc, im.height * sc), 0)
        x, y = i % cols * (c + 6) + 3, i // cols * (c + 16) + 2; sh.paste(im, (x, y), im); d.text((x, y + c + 1), n.split('/')[-1], fill='white')
    sh.save(sys.argv[1]); print(sh.size, len(ims))
