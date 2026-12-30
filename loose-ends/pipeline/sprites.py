"""Turn generated pose drawings into puppet sprites: chroma key, despill, trim, upscale, build mouth/blink patches."""
import numpy as np, cv2, json, os, sys, glob
R = '/tmp/claude-0/s/580219458783/scratchpad'
def key_color(im):
    b = np.concatenate([im[:6].reshape(-1, 3), im[:, :6].reshape(-1, 3), im[:, -6:].reshape(-1, 3)]).astype(np.float32)
    return np.median(b, 0)
def key(im, kc=None, lo=22, hi=48, nokey=False):
    """ink-aware chroma key: strict match to the key colour, plus darker drop-shadow tones that are connected to the backdrop"""
    f = im.astype(np.float32); kc = key_color(im) if kc is None else kc
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32); kl = cv2.cvtColor(np.uint8([[kc]]), cv2.COLOR_BGR2LAB)[0, 0].astype(np.float32)
    d = np.sqrt((.35 * (lab[..., 0] - kl[0])) ** 2 + (lab[..., 1] - kl[1]) ** 2 + (lab[..., 2] - kl[2]) ** 2)
    a = np.clip((d - lo) / (hi - lo), 0, 1)
    s = f.sum(2) + 1; ks = kc.sum(); hue = np.abs(f / s[..., None] - kc / ks).sum(2)                    # same hue, any brightness
    sh = ((hue < .26) & (s > .16 * ks)).astype(np.uint8); sh = cv2.morphologyEx(sh, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) | (a < .3).astype(np.uint8)
    n, lb = cv2.connectedComponents(sh, connectivity=4); edge = set(np.unique(np.concatenate([lb[0], lb[-1], lb[:, 0], lb[:, -1]]))) - {0}
    bgm = np.isin(lb, list(edge)).astype(np.uint8); soft = cv2.GaussianBlur(cv2.dilate(bgm, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), .7)
    strict = np.clip((d - 12) / 14, 0, 1); hole = ((strict < .4) | ((hue < .10) & (s > .84 * ks))).astype(np.uint8); n2, l2, st2, _ = cv2.connectedComponentsWithStats(hole, connectivity=4)
    keep = np.isin(l2, [i for i in range(1, n2) if st2[i, 4] > 16]).astype(np.uint8); zone = cv2.dilate(bgm | keep, np.ones((5, 5), np.uint8)) > 0
    a = np.where(zone, a, 1.)                                                                        # greens inside the drawing stay
    shadow = bgm & (a > .3).astype(np.uint8); sd = cv2.dilate(shadow, np.ones((5, 5), np.uint8)) > 0
    ink = np.clip((.17 * ks - s) / (.08 * ks), 0, 1); a = np.where(sd, np.minimum(a, np.maximum(1 - soft, ink)), a)
    a = np.clip((a - .32) / .6, 0, 1)
    m = (a > .5).astype(np.uint8); n, lb, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    for i in range(1, n):
        if st[i, 4] < 60: a[lb == i] = 0
    inv = (a < .5).astype(np.uint8); n, lb, st, _ = cv2.connectedComponentsWithStats(inv, connectivity=4)
    for i in range(1, n):
        if st[i, 4] < 14: a[lb == i] = 1
    if nokey:                                                                                        # character owns no key-coloured parts: clear even the tiniest gaps
        g = np.clip((f[..., 1] - np.maximum(f[..., 0], f[..., 2]) - 85) / 40, 0, 1); a = np.minimum(a, 1 - g)
    out = f.copy(); e = (a < .999) | (cv2.dilate((a < .5).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)
    aa = np.maximum(a, .12)[..., None]; un = (f - (1 - aa) * kc) / aa; out[e] = np.clip(un, 0, 255)[e]
    if kc[1] > kc[0] and kc[1] > kc[2]: lim = np.maximum(out[..., 0], out[..., 2]) + 4; out[..., 1] = np.where(e, np.minimum(out[..., 1], lim), out[..., 1])
    else: lim = out[..., 1] + 12; [out.__setitem__((Ellipsis, c), np.where(e, np.minimum(out[..., c], np.maximum(lim, out[..., 2 - c] * .0 + lim)), out[..., c])) for c in (0, 2)]
    return np.dstack([out.clip(0, 255), a * 255]).round().astype(np.uint8)
_sr = None
def upscale(im, s=2):
    """line-art friendly super-resolution (Real-ESRGAN anime), falls back to lanczos"""
    global _sr
    import hashlib; ck=f'{R}/cache/sr/{hashlib.md5(im.tobytes()+str((im.shape,s)).encode()).hexdigest()}.png'
    if os.path.exists(ck): return cv2.imread(ck)
    if _sr is None:
        try:
            import sr; _sr = sr.up
        except Exception as e: print('sr fallback', e); _sr = lambda x, s: cv2.resize(x, None, fx=s, fy=s, interpolation=cv2.INTER_LANCZOS4)
    out=_sr(im, s); os.makedirs(f'{R}/cache/sr',exist_ok=True); cv2.imwrite(ck,out); return out
def bbox(a, pad=4):
    ys, xs = np.where(a > 20); return max(0, xs.min() - pad), max(0, ys.min() - pad), xs.max() + pad, ys.max() + pad
def patch_from(base, var, box, thr=9):
    """soft mask of what changed inside box between base and variant drawings (both BGR same size)"""
    x0, y0, x1, y1 = box; b = base[y0:y1, x0:x1].astype(np.int16); v = var[y0:y1, x0:x1]
    h, w = b.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]; r = ((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2
    ell = np.clip((1 - r) / .16, 0, 1).astype(np.float32)
    return np.dstack([v, (ell * 255).astype(np.uint8)])
