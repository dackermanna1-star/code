"""after the downloads: unpack web fonts to .ttf and isolate the city lights from the night-side Earth image"""
import glob, os, re, cv2, numpy as np
from fontTools.ttLib import TTFont
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
for p in glob.glob(f'{R}/fonts/npm/*/package/files/*-latin-*-normal.woff2'):
    m = re.match(r'(.+)-latin-(\d+)-normal', os.path.basename(p))
    if m: f = TTFont(p); f.flavor = None; f.save(f'{R}/fonts/{m[1]}-{m[2]}.ttf')
n = cv2.imread(f'{R}/npm/package/example/img/earth-night.jpg').astype(np.float32) / 255
l = np.clip(n[..., 2] - .30 * n[..., 0] - .10, 0, 1) * 1.6
l = l + .55 * cv2.GaussianBlur(l, (0, 0), 1.6) + .5 * cv2.GaussianBlur(l, (0, 0), 6)
cv2.imwrite(f'{R}/cache/lights.png', (np.clip(l, 0, 1) * 255).astype(np.uint8))
