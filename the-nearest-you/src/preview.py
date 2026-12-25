"""Quick look at a light-group still: python preview.py name out.jpg day=1,lamp=.2 [exposure]"""
import sys, numpy as np, cv2
def tone(x, ev=0):
    x = np.maximum(x * 2 ** ev, 0); a = x * (x * 2.51 + .03) / (x * (x * 2.43 + .59) + .14); return np.clip(a, 0, 1) ** (1 / 2.2)
if __name__ == '__main__':
    d = np.load(f'/opt/work/exr/{sys.argv[1]}.npz'); w = dict((k, float(v)) for k, v in (p.split('=') for p in sys.argv[3].split(','))) if len(sys.argv) > 3 and sys.argv[3] else {}
    im = 0
    for k in d.files:
        if k.startswith('g_'): im = im + d[k].astype(np.float32) * w.get(k[2:], 0 if w else 1); print(k, float(d[k].astype(np.float32).mean()))
    cv2.imwrite(sys.argv[2], (tone(im, float(sys.argv[4]) if len(sys.argv) > 4 else 0)[..., ::-1] * 255).astype(np.uint8), [1, 92])
