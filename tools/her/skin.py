"""Skin atlas (2048): head large, one hand for both, neckline + waist; freckles, brows, lashes' line, lip tint, scalp colour are laid down in 3D, so they follow the face."""
import numpy as np, cv2, glob, pickle
from body import *; from base import rest; from scipy.spatial import cKDTree
S_ = A + 'makehuman_system_assets/'; SRC = S_ + 'skins/young_caucasian_female/young_lightskinned_female_diffuse.png'; N = 2048
# src rect (px, y down) -> atlas rect
REG = dict(head=((1296, 356, 2044, 1762), (0, 0, 1012, 1902)), hand=((728, 1640, 1140, 2036), (1016, 0, 1776, 730)), body=((0, 0, 1330, 1240), (1016, 736, 2044, 1694)), ears=((10, 740, 318, 936), (1016, 1700, 1324, 1896)), mouth=((1540, 1756, 1904, 2040), (1330, 1700, 1614, 1922)), eye=((400, 1, 1023, 624), (1620, 1700, 1960, 2040)), lash=((0, 0, 512, 512), (1780, 0, 2044, 264)), iris=((590, 160, 860, 430), (1780, 270, 2044, 534)))
def pack(name, x, y): (a, b, c, d), (e, f, g, h) = REG[name]; return np.stack([(e + (x - a) / (c - a) * (g - e)) / N, (f + (y - b) / (d - b) * (h - f)) / N], -1)
def skin_uv(vt, cen):
    """MakeHuman uv (per corner) -> atlas uv; cen = uv centre of the face, decides the region"""
    x, y = vt[..., 0] * 2048, (1 - vt[..., 1]) * 2048; cx, cy = cen[0] * 2048, (1 - cen[1]) * 2048
    if cy > 1630 and 725 < cx < 1145: return pack('hand', x, y)
    if cy > 1630 and 1145 <= cx < 1580 and cy < 2047 and cx < 1565: return pack('hand', 728 + (1568 - x), y)          # the other hand is the mirror image
    if cx > 1530 and cy > 1750: return pack('mouth', x, y)
    if cx > 1290: return pack('head', x, y)
    if cx < 330 and 730 < cy < 940: return pack('ears', x, y)
    return pack('body', x, y)
def raster(uv, P, size=N):
    """uv (t,3,2) in px, P (t,3,k) -> image of P, mask"""
    im = np.zeros((size, size, P.shape[2]), np.float32); m = np.zeros((size, size), bool)
    for q, p in zip(uv, P):
        x0, y0 = np.floor(q.min(0) - .5).astype(int); x1, y1 = np.ceil(q.max(0) + .5).astype(int); x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, size - 1), min(y1, size - 1)
        if x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5); a, b, c = q; d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(d) < 1e-9: continue
        w1 = ((X - a[0]) * (c[1] - a[1]) - (Y - a[1]) * (c[0] - a[0])) / d; w2 = ((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0])) / d; w0 = 1 - w1 - w2; k = (w0 > -.02) & (w1 > -.02) & (w2 > -.02)
        im[y0:y1 + 1, x0:x1 + 1][k] = (w0[k, None] * p[0] + w1[k, None] * p[1] + w2[k, None] * p[2]); m[y0:y1 + 1, x0:x1 + 1] |= k
    return im, m
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def build():
    d = rest(); r, v = d['r'], d['v']; up = np.array([0, 0, d['dz']]); src = cv2.imread(SRC)[..., ::-1].astype(np.float32) / 255; out = np.zeros((N, N, 4), np.float32); rng = np.random.default_rng(24)
    skin = lin(src); lum = skin @ np.array([.3, .55, .15]); skin = np.clip((skin * .80 + lum[..., None] * .20) * np.array([1.10, 1.10, 1.17]), 0, .92); mean = np.array([.62, .42, .345])
    def put(im, name, a=None):
        (x0, y0, x1, y1), (e, f, g, h) = REG[name]; M = np.float32([[(x1 - x0) / (g - e), 0, x0 - .5 + .5 * (x1 - x0) / (g - e) - 0], [0, (y1 - y0) / (h - f), y0 - .5 + .5 * (y1 - y0) / (h - f)]]); q = cv2.warpAffine(im.astype(np.float32), M, (g - e, h - f), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE); out[f:h, e:g, :3] = np.clip(q[..., :3], 0, 1); out[f:h, e:g, 3] = .5 if a is None else a
        return q
    out[..., :3] = mean; out[..., 3] = .5
    body = cv2.GaussianBlur(skin, (0, 0), 60); low = cv2.GaussianBlur(skin, (0, 0), 2.); m = np.zeros(skin.shape[:2], np.float32); m[0:300] = 1; m[790:1010, 420:1130] = 1; m = cv2.GaussianBlur(m, (0, 0), 22)[..., None]; put(body * (1 - m) + skin * m, 'body')
    for n in ('head', 'hand', 'ears', 'mouth'): put(skin, n)
    e = cv2.imread(S_ + 'eyes/materials/green_eye.png', -1).astype(np.float32) / 255; el = lin(e[..., 2::-1]); Y, X = np.mgrid[:1024, :1024]
    for cx, cy in ((722, 303), (300, 718)):      # a natural grey-green iris with an amber ring, clean sclera
        R = np.hypot(X - cx, Y - cy) / 118; g = el @ np.array([.3, .6, .1]); th = np.arctan2(Y - cy, X - cx); amb = np.exp(-((R - .42) / .13) ** 2) * (.7 + .3 * np.sin(th * 23) * np.sin(th * 9 + 1)); c = g[..., None] * np.array([1.15, 1.45, 1.10]) * 1.5 + .006; c = c * (1 - .65 * amb[..., None]) + g[..., None] * np.array([3.3, 1.75, .55]) * .8 * amb[..., None]; c *= (1 - .75 * ss(.86, 1.0, R))[..., None]; w = ss(1.05, .97, R)[..., None] * ss(.27, .31, R)[..., None]; el = el * (1 - w) + c * w
        w = ss(.31, .27, R)[..., None]; el = el * (1 - w) + .0015 * w; w = ss(.97, 1.12, R)[..., None] * (np.hypot(X - cx, Y - cy) < 300)[..., None]; el = el * (1 - w) + (el * .6 + .4 * np.array([.70, .66, .63])) * np.array([1., 1.0, 1.02]) * w
    put(el, 'eye'); put(el, 'iris'); l = cv2.imread(S_ + 'eyelashes/eyelashes01/eyelashes01.png', -1).astype(np.float32) / 255; la = put(np.dstack([l[..., 3]] * 3), 'lash')[..., 0]; (e0, f0, g0, h0) = REG['lash'][1]; out[f0:h0, e0:g0, :3] = (.012, .007, .005); out[f0:h0, e0:g0, 3] = np.clip(la, 0, 1)
    # rest position of every texel
    ks = [k for k, g in enumerate(FG) if g == 'body' and (all(r[i, 2] > 1.28 for i in F[k]) and all(abs(r[i, 1]) < .30 for i in F[k]) or 725 < VT[FT[k]].mean(0)[0] * 2048 < 1145 and VT[FT[k]].mean(0)[1] * 2048 < 418)]; n = vnorm(r); T, U = [], []
    for k in ks: f, uv = F[k], skin_uv(VT[FT[k]], VT[FT[k]].mean(0)) * N; T += [(f[0], f[1], f[2]), (f[0], f[2], f[3])]; U += [uv[[0, 1, 2]], uv[[0, 2, 3]]]
    T, U = np.array(T), np.array(U); PN, mk = raster(U, np.concatenate([r[T], n[T]], 2)); P = PN[..., :3]; Nn = PN[..., 3:]; reg = np.zeros((N, N), np.uint8); reg[:1902, :1012] = 1; reg[:730, 1016:1776] = 2; reg[736:1694, 1016:] = 3; mk &= reg > 0; idx = np.argwhere(mk); pts = P[mk]; c = out[mk][:, :3].copy(); gl = np.full(len(c), .5, np.float32); rg = reg[mk]; tree = cKDTree(pts); nn = Nn[mk]
    head = rg == 1; z = pts[:, 2]; y = pts[:, 1]; x = pts[:, 0]
    # fair, rosy, less orange than the source
    hair = pickle.load(open('../hair.pkl', 'rb')); V, Fh, Uh, Nh, tone, layer, arc = hair['M']; hz = room(v)[:NB, 2].min(); hs = up + [0, 0, hz]; root = V[arc < .012] + hs
    # shaved scalp of the source -> skin, then ginger roots
    dr, _ = cKDTree(root).query(pts, distance_upper_bound=.05); dr = np.minimum(dr, .05); hm = head & (z > 1.50)
    fh = hm & (abs(y) < .03) & (z > 1.655) & (z < 1.675) & (x > .09); tgt = c[fh].mean(0) if fh.any() else mean; sc = ss(.030, .008, dr) * hm; behind = hm & (x < .055) & (z > 1.56); sc = np.maximum(sc, behind * 1.); c = c * (1 - sc[:, None]) + tgt * (1 + .06 * rng.normal(0, 1, (len(c), 1))) * sc[:, None]; rt = ss(.021, .006, dr) * hm; c = c * (1 - .72 * rt[:, None]) + np.array([.20, .062, .020]) * .72 * rt[:, None]
    # blush, warm ears and nose, shadowed lids
    for cx, s, a in (((.112, .036, 1.584), .017, .20), ((.112, -.036, 1.584), .017, .20), ((.142, 0, 1.580), .010, .16)): w = a * np.exp(-((pts - cx) ** 2).sum(1) / (2 * s * s)) * head; c = c * (1 - w[:, None] * np.array([.05, .42, .40]))
    ear = (.10 * head * ss(.064, .074, abs(y)) * np.exp(-((x - .012) / .022) ** 2 - ((z - 1.60) / .03) ** 2))[:, None]; c = c * (1 - ear * np.array([0., 1., 1.1]))
    # freckles: thick over nose and cheeks, sparse elsewhere, also chest and the back of the hands
    def dens(p): f = (p[:, 2] > 1.53); face = np.exp(-((p[:, 2] - 1.598) / .021) ** 2) * ss(.055, .095, p[:, 0]) * f; fo = .16 * ss(1.62, 1.64, p[:, 2]) * (p[:, 0] > .06); ch = .16 * (p[:, 2] < 1.45) * (p[:, 2] > 1.30); return face * .95 + fo + ch + .05
    okp = np.where((rg != 2) & (dr > .012) & ((x > .03) | (z < 1.48)))[0]; okh = np.where((rg == 2) & (nn[:, 2] > .2))[0]
    # texels are not equal areas: draw candidates by area
    def pick(ix, k, dn): q = rng.choice(ix, k); a = dn(pts[q]); return q[rng.random(k) < a]
    q = np.concatenate([pick(okp, 5200, dens), pick(okh, 420, lambda p: np.full(len(p), .5))]); dark = np.zeros(len(c), np.float32)
    for i in q:
        big = rng.random() < .16; s = rng.uniform(.00050, .00095) if not big else rng.uniform(.0010, .0016); a = rng.uniform(.18, .52) * (1.1 if big else .9); j = tree.query_ball_point(pts[i], s * 2.6); 
        if not j: continue
        j = np.array(j); dd = pts[j] - pts[i]; ax = rng.normal(0, 1, 3); ax /= np.linalg.norm(ax); dd = dd + ax * (dd @ ax)[:, None] * .45; w = a * np.exp(-(dd ** 2).sum(1) / (2 * s * s)); dark[j] = 1 - (1 - dark[j]) * (1 - w)
    c = c * (1 - dark[:, None]) + c * np.array([.68, .43, .30]) * dark[:, None]
    # lips from the shape targets that swell them
    li = np.zeros(len(V0))
    for t in ('mouth/mouth-upperlip-volume-incr', 'mouth/mouth-lowerlip-volume-incr'): q_ = np.linalg.norm(target(find(t)), axis=1); li = np.maximum(li, q_ / q_.max())
    lt = np.where(li > .02)[0]; lt = lt[lt < NB]; red = (skin[..., 0] - skin[..., 1]); 
    LP, lm = raster(U[(li[T] > 0).any(1)], li[T[(li[T] > 0).any(1)]][..., None]); lw = ss(.16, .42, LP[..., 0][mk]) * head * (x > .085); lipc = np.array([.47, .175, .155]); c = c * (1 - .62 * lw[:, None]) + (lipc * (.75 + .5 * (c @ np.array([.3, .5, .2]) / .45))[:, None]) * .62 * lw[:, None]; gl = np.where(lw > 0, gl + .32 * lw, gl)
    # lash line, mascara shade and a hint of warm shadow on the lids
    L = Fit(S_ + 'eyelashes/eyelashes01/eyelashes01.mhclo', v); lv = room(L.v) + up; tb = cKDTree(r[:NB]); dl, _ = tb.query(lv); lr = lv[dl < .0035]; dd, _ = cKDTree(lr).query(pts, distance_upper_bound=.02); dd = np.minimum(dd, .02); ec = 1.625; w = .55 * ss(.0030, .0006, dd) * head; c = c * (1 - w[:, None]) + np.array([.035, .018, .012]) * w[:, None]; w = .20 * ss(.012, .001, dd) * head * (z > ec); c = c * (1 - w[:, None] * np.array([.55, .85, .95]))
    im = out.copy(); im[mk, :3] = c; im[mk, 3] = gl; im[reg == 1, 3] = np.where(mk, im[..., 3], .5)[reg == 1]
    # brows: every hair of the strand model pressed onto the skin
    b = Fit(glob.glob(A + 'eyebrows01/**/mindfront_eyebrows_03.mhclo', recursive=True)[0], v); bv = room(b.v) + up; k3, j3 = tree.query(bv, k=4); w = 1 / (k3 + 1e-5); w /= w.sum(1, keepdims=True); buv = (idx[j3][..., ::-1] * w[..., None]).sum(1) + .5; Q = 4; x0, y0 = np.floor(buv.min(0) - 8).astype(int); x1, y1 = np.ceil(buv.max(0) + 8).astype(int); cov = np.zeros(((y1 - y0) * Q, (x1 - x0) * Q), np.float32)
    for f in b.f:
        p = (buv[f] - [x0, y0]) * Q
        if np.ptp(p, axis=0).max() < 60 * Q: cv2.fillConvexPoly(cov, np.round(p * 16).astype(np.int32), 1., cv2.LINE_AA, 4)
    cov = cv2.resize(cov, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA); soft = cv2.GaussianBlur(cov, (0, 0), 3.); a = np.clip(cov * .80 + soft * .30, 0, .92)[..., None]; im[y0:y1, x0:x1, :3] = im[y0:y1, x0:x1, :3] * (1 - a) + np.array([.135, .046, .016]) * a
    # bleed over island borders
    for n_ in ('head', 'hand', 'body'):
        e, f, g, h = REG[n_][1]; s_ = im[f:h, e:g, :3]; m_ = mk[f:h, e:g]
        if n_ == 'body': continue
        w = m_.astype(np.float32)[..., None]; B1, W1 = cv2.GaussianBlur(s_ * w, (0, 0), 6), cv2.GaussianBlur(w, (0, 0), 6)[..., None]; im[f:h, e:g, :3] = np.where(m_[..., None], s_, np.where(W1 > 1e-3, B1 / np.maximum(W1, 1e-3), c.mean(0)))
    return im, P, mk
if __name__ == '__main__':
    import time; t = time.time(); im, P, mk = build(); o = np.dstack([srgb(im[..., :3])[..., ::-1], im[..., 3]]); cv2.imwrite('../her_skin.png', np.round(np.clip(o, 0, 1) * 255).astype(np.uint8)); print('skin', round(time.time() - t, 1), mk.mean())
