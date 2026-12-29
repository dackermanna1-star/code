"""Repaint engine: uses the vanilla sheet purely as a UV / silhouette guide and paints it anew.

1. contours are re-drawn at 2x by colour-affinity voting (curves instead of stair-steps)
2. pixel noise is dissolved into smooth form inside each material, never across material edges
3. form is relit from the upper left, posterised back into clean clusters
4. colour is regraded (violet shadows, gold lights) and an optional material ramp is applied
5. material detail - fur, weave, grain, brushed metal, scales - is drawn on top
"""
import io, os, zipfile
from functools import lru_cache
import numpy as np
from PIL import Image
from core import *

_zip = {}
def _z():
    pid = os.getpid()                 # one handle per worker: forked processes must not share a file offset
    if pid not in _zip: _zip[pid] = zipfile.ZipFile(os.environ['MC_JAR'])
    return _zip[pid]
def vanilla(name):
    return np.asarray(Image.open(io.BytesIO(_z().read(f'assets/minecraft/textures/{name}.png'))).convert('RGBA'), float)
@lru_cache(None)
def vanilla_names():
    p = 'assets/minecraft/textures/'
    return [n[len(p):-4] for n in _z().namelist() if n.startswith(p) and n.endswith('.png')]

def _pad(a, r=1):
    return np.pad(a, [(r, r), (r, r)] + [(0, 0)] * (a.ndim - 2), mode='edge')

def recontour(img, sigma=.09):
    """2x upscale where each sub-pixel is won by the colour its neighbourhood agrees on."""
    h, w = img.shape[:2]; L = lab(img[..., :3]); al = img[..., 3]
    F = np.concatenate([L, (al[..., None] / 255) * 2.0], -1); F[al == 0, :3] = 0
    P = _pad(F); I = _pad(img)
    out = np.zeros((h * 2, w * 2, 4))
    for sy, oy in ((-1, 0), (1, 1)):
        for sx, ox in ((-1, 0), (1, 1)):
            c = P[1:-1, 1:-1]; hh = P[1:-1, 1 + sx:w + 1 + sx]; vv = P[1 + sy:h + 1 + sy, 1:-1]; dd = P[1 + sy:h + 1 + sy, 1 + sx:w + 1 + sx]
            oh, ov = P[1:-1, 1 - sx:w + 1 - sx], P[1 - sy:h + 1 - sy, 1:-1]
            C = np.stack([c, hh, vv, dd]); W_ = np.array([.44, .245, .245, .07])
            sim = np.exp(-((C[:, None] - C[None]) ** 2).sum(-1) / sigma ** 2)
            sc = (sim * W_[None, :, None, None]).sum(1); sc[3] = 0
            # protect 1px features: a pixel continuing straight on in both opposite directions keeps its corner
            keep = (np.exp(-((c - oh) ** 2).sum(-1) / sigma ** 2) < .3) & (np.exp(-((c - ov) ** 2).sum(-1) / sigma ** 2) < .3)
            sc[0] += np.where(keep, .12, 0)
            k = sc.argmax(0)
            src = np.stack([I[1:-1, 1:-1], I[1:-1, 1 + sx:w + 1 + sx], I[1 + sy:h + 1 + sy, 1:-1], I[1 + sy:h + 1 + sy, 1 + sx:w + 1 + sx]])
            out[oy::2, ox::2] = np.take_along_axis(src, k[None, ..., None], 0)[0]
    return out

def melt(L, a, sigma=.075, r=2, it=1):
    """Bilateral smoothing in OKLab, confined to opaque texels."""
    for _ in range(it):
        P = _pad(L, r); A = _pad(a.astype(float), r); h, w = L.shape[:2]; acc = np.zeros_like(L); tot = np.zeros(L.shape[:2])
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                q_ = P[r + dy:r + dy + h, r + dx:r + dx + w]; g = np.exp(-(dx * dx + dy * dy) / (r * .9) ** 2)
                d = q_ - L; W_ = g * np.exp(-(d[..., 0] ** 2 * .8 + (d[..., 1:] ** 2).sum(-1) * 6) / sigma ** 2) * A[r + dy:r + dy + h, r + dx:r + dx + w]
                acc += q_ * W_[..., None]; tot += W_
        L = np.where(tot[..., None] > 0, acc / np.maximum(tot, 1e-9)[..., None], L)
    return L

def grade(L, sat=1.06, con=1.06, sh=.30, hl=.28, piv=.58, lift=0.):
    """House colour grade in OKLab."""
    L = L.copy(); l = L[..., 0]; l2 = piv + (l - piv) * con + lift
    s = np.clip((piv - l) / piv, 0, 1); h = np.clip((l - piv) / (1 - piv), 0, 1)
    C = np.hypot(L[..., 1], L[..., 2]); gl = np.exp(-C / .10)            # tint neutrals more than saturated hues
    L[..., 1:] = L[..., 1:] * (sat * np.clip(.55 + l / .62 * .5, .6, 1.02))[..., None] + (SHADOW_AB * sh * (s * (1 - s * .4))[..., None] + LIGHT_AB * hl * (h * (1 - h * .55))[..., None]) * (.35 + .65 * gl[..., None])
    L[..., 0] = np.clip(l2, .02, .995); return L

def posterise(L, a, step=.034):
    v = L[..., 0] / step; k = np.round(v).astype(int)
    A = np.pad(a, 1); full = a & A[:-2, 1:-1] & A[2:, 1:-1] & A[1:-1, :-2] & A[1:-1, 2:]
    k = clean(k, 1, wrap=False, mask=full)
    o = L.copy(); o[..., 0] = k * step; return o

# material fields -> -1..1, drawn in texture pixels
@lru_cache(None)
def matfield(kind, h, w, key='m'):
    n = 128; g = rng('mat', kind, key); f = np.zeros((n, n))
    def dash(num, ln, vert=True, val=(-1, 1), slant=0.):
        for _ in range(num):
            x, y = g.integers(0, n, 2); v = val[g.integers(len(val))]
            for i in range(int(g.integers(*ln))):
                X, Y = (x + int(i * slant), y + i) if vert else (x + i, y + int(i * slant)); f[Y % n, X % n] = v
    if kind == 'fur': dash(1500, (2, 5), True, (-1, 1), .3)
    elif kind == 'shortfur': dash(1000, (2, 4), True, (-1, 1), .4)
    elif kind == 'wool':
        V = Vor(poisson(170, key), n, warp=(0, 0)); f = np.where(V.edge < .012, -1, np.where((V.dx + V.dy < -.028), 1, 0)).astype(float)
    elif kind == 'feather':
        y, x = np.mgrid[0:n, 0:n]; r = y // 4; xx = (x + (r % 2) * 3) % 6; yy = y % 4; f = np.where((yy == 3) & (xx > 0) & (xx < 5), -1, np.where((yy == 0) & (xx > 1) & (xx < 4), 1, 0)).astype(float) * (g.random((n // 4, n // 6 + 1))[r, x // 6] < .55)
    elif kind == 'scale':
        y, x = np.mgrid[0:n, 0:n]; r = y // 4; xx = (x + (r % 2) * 2) % 4; yy = y % 4; f = np.where((yy == 3) | ((xx == 3) & (yy > 0)), -1, np.where((yy == 0) & (xx == 0), 1, 0)).astype(float)
    elif kind == 'cloth':
        y, x = np.mgrid[0:n, 0:n]; f = np.where(((x // 1 + y) % 4 == 0) & (y % 2 == 0), 1, np.where(((x + y) % 4 == 2) & (y % 2 == 1), -1, 0)).astype(float) * (blur(g.random((n, n)), 3) > .5)
    elif kind == 'wood': dash(900, (4, 11), False, (-1, -1, 1))
    elif kind == 'woodv': dash(900, (4, 11), True, (-1, -1, 1))
    elif kind == 'metal': dash(260, (3, 8), False, (1, -1)); 
    elif kind == 'leather': 
        V = Vor(poisson(420, key), n); f = np.where(V.edge < .010, -1, 0).astype(float) * (blur(g.random((n, n)), 3) > .49)
    elif kind == 'skin': 
        b = fbm(10, 10, 2, (key, 'sk'), n); f = np.where(b > .30, 1, np.where(b < -.30, -1, 0)).astype(float)
    elif kind == 'rot':
        b = fbm(12, 12, 3, (key, 'rt'), n); f = np.where(b > .28, 1, np.where(b < -.22, -1, 0)).astype(float)
    elif kind == 'stone':
        b = fbm(9, 14, 3, (key, 'st'), n); f = np.where(b > .24, 1, np.where(b < -.24, -1, 0)).astype(float)
    elif kind == 'bone': dash(420, (2, 6), True, (-1, 1))
    elif kind == 'slime':
        V = Vor(poisson(60, key), n); f = np.where(V.d1 < .018, 1, np.where((V.d1 < .028), -1, 0)).astype(float)
    return np.tile(f, (-(-h // n), -(-w // n)))[:h, :w]

def pick(L, hue=None, c=None, l=None):
    """Mask by OKLab hue range (deg), chroma range and lightness range."""
    C = np.hypot(L[..., 1], L[..., 2]); H = np.degrees(np.arctan2(L[..., 2], L[..., 1])) % 360; m = np.ones(L.shape[:2], bool)
    if hue: m &= (H >= hue[0]) & (H <= hue[1]) if hue[0] <= hue[1] else (H >= hue[0]) | (H <= hue[1])
    if c: m &= (C >= c[0]) & (C <= c[1])
    if l: m &= (L[..., 0] >= l[0]) & (L[..., 0] <= l[1])
    return m

def to_ramp(L, m, rmp, lo=None, hi=None, soft=.0):
    """Re-express the lightness order of masked pixels as steps of a house ramp."""
    if not m.any(): return L
    l = L[..., 0]; lo = np.quantile(l[m], .02) if lo is None else lo; hi = np.quantile(l[m], .98) if hi is None else hi
    t = np.clip((l - lo) / max(.04, hi - lo), 0, .999); R_ = lab(np.asarray(rmp)); o = L.copy(); o[m] = R_[(t * len(R_)).astype(int)][m] * (1 - soft) + L[m] * soft; return o

def repaint(name, mat=None, amt=.028, vol=.0, sat=1.06, con=1.06, sigma=.075, step=.034, ramps=(), upscale=True, src=None, tint=None, melt_it=1, keep=None, lift=0., rimlight=0., post=None):
    """ramps: list of (pick-kwargs | callable(L)->mask, ramp[, lo, hi]); keep: callable(L)->mask left ungraded."""
    im = vanilla(name) if src is None else src
    big = recontour(im) if upscale else im.copy()
    a = big[..., 3] > 0; L0 = lab(big[..., :3]); L = L0
    if sigma: L = melt(L, a, sigma, 2, melt_it)
    if vol:                                              # inflate the silhouette and light it
        d = np.pad(a.astype(float), 6); H = sum(blur(d, r, False) for r in (1., 2., 3.5)); s = slope(H, False)[6:-6, 6:-6]
        L[..., 0] += np.clip(s * vol, -.16, .16) * a
    L = posterise(L, a, step)
    for r in ramps:
        m = (r[0](L0) if callable(r[0]) else pick(L0, **r[0])) & a; L = to_ramp(L, m, r[1], *r[2:4])
    G = grade(L, sat, con, lift=lift)
    if ramps:
        for r in ramps: m = (r[0](L0) if callable(r[0]) else pick(L0, **r[0])) & a; G[m] = L[m]
    L = G
    if mat:
        f = matfield(mat, *L.shape[:2], key=name.split('/')[1] if '/' in name else name)
        # no detail on hard contours or on eyes / very dark or very bright accents
        gx = np.abs(np.diff(L[..., 0], axis=1, prepend=L[:, :1, 0])) + np.abs(np.diff(L[..., 0], axis=0, prepend=L[:1, :, 0]))
        L[..., 0] = np.clip(L[..., 0] + np.where(gx < .09, f * amt, 0) * a, .02, .99)
    if keep is not None: m = keep(L0) & a; L[m] = L0[m]
    out = np.zeros(big.shape); out[..., :3] = unlab(L); out[..., 3] = big[..., 3]
    if rimlight: out = rim(out, rimlight, rimlight * .5)
    if post: out = post(out)
    return out
