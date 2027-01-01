"""quick tonemapped look at EXR plates: view.py out.jpg a.exr b.exr ... [--ev x]"""
import sys, numpy as np, cv2, OpenEXR
def load(p):
    ch = OpenEXR.File(p, separate_channels=True).channels(); g = lambda s: next(ch[k].pixels for k in ch if k.endswith(s))
    rgb = np.stack([g('Combined.' + c) for c in 'RGB'], -1).astype(np.float32); z = next((ch[k].pixels for k in ch if 'Depth' in k), None); sw = next((ch[k].pixels for k in ch if 'sway' in k), None)
    return rgb, z, sw
def tone(x, ev=0):
    x = np.maximum(x, 0) * 2 ** ev; x = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); return np.clip(x, 0, 1) ** (1 / 2.2)
if __name__ == '__main__':
    a = sys.argv[1:]; ev = 0.
    if '--ev' in a: i = a.index('--ev'); ev = float(a[i + 1]); del a[i:i + 2]
    I = [tone(load(p)[0], ev) for p in a[1:]]; h = min(i.shape[0] for i in I); I = [cv2.resize(i, (int(i.shape[1] * h / i.shape[0]), h)) for i in I]
    n = 2 if len(I) > 1 else 1; rows = [np.hstack(I[k:k + n] + [np.zeros_like(I[0])] * (n - len(I[k:k + n]))) for k in range(0, len(I), n)]
    cv2.imwrite(a[0], (np.vstack(rows)[..., ::-1] * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90])
