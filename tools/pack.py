"""Pack raw solver output into one greyscale webp atlas.  usage: pack.py <dir with f0..f3.raw> <out.webp>
Layout: 3 columns (E, A, extra) x 4 rows (layers), each cell an 8x8 flipbook of 128x192 frames.
E is stored as sqrt(E/Emax) so dim outer flame survives 8 bits."""
import numpy as np, sys
from PIL import Image
FW, FH = 128, 192
def ss(a, b, x): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
rows = []
for m, (w, h) in enumerate([(96, 192), (144, 144), (128, 128), (112, 112)]):
    a = np.fromfile(f'{sys.argv[1]}/f{m}.raw', np.float32).reshape(-1, h, w, 3)
    if m < 3:                                   # crossfade the tail into the head => seamless loop
        k = np.linspace(0, 1, 18)[1:-1][:, None, None, None]
        b = a[:64].copy(); b[:16] = a[64:80] * (1 - k) + a[:16] * k; a = b
        a[..., 2] = 0
    y = np.linspace(0, 1, h)[None, :, None, None]; x = np.linspace(0, 1, w)[None, None, :, None]
    if m < 3:
        a = a * ss(0, .22 if m < 2 else .3, y) * ss(0, .10, x) * ss(1, .90, x)
        a[..., 0:1] *= ss(1.0, .93, y) * .85 + .15
        a[..., 1:2] *= ss(1.0, .90, y)
    else:
        r = np.sqrt(((x - .5) * 2) ** 2 + ((y - .5) * 2) ** 2); a = a * ss(1.0, .72, r)
    emax = 3.4 if m < 3 else 1.0
    e = np.sqrt(np.clip(a[..., 0] / emax, 0, 1)); al = np.clip(a[..., 1], 0, 1); ex = np.sqrt(np.clip(a[..., 2], 0, 1))
    row = []
    for ch in (e, al, ex):
        fr = [np.asarray(Image.fromarray((f * 255).astype('uint8')).resize((FW, FH), Image.LANCZOS)) for f in ch]
        row.append(np.concatenate([np.concatenate(fr[r * 8:r * 8 + 8], 1) for r in range(8)], 0))
    rows.append(np.concatenate(row, 1))
im = Image.fromarray(np.concatenate(rows, 0)); im.save(sys.argv[2], quality=72, method=4); print(im.size)
