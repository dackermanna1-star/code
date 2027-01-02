"""ctypes wrapper + camera-like image pipeline."""
import ctypes as C, numpy as np, os, sys, math, json, cv2, OpenEXR
from functools import lru_cache
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); import timeline as TL
SP = os.environ.get('CHRONOS_WORK', '/tmp/claude-0/s/776947858829/scratchpad'); L = C.CDLL(SP + '/kern.so'); cv2.setNumThreads(4)
F = C.c_float; fp = C.POINTER(F); FAR = 3e4
class Cam(C.Structure): _fields_ = [('p', F * 3), ('R', F * 9), ('fx', F), ('W', C.c_int), ('H', C.c_int)]
class Water(C.Structure): _fields_ = [(n, F * k if k > 1 else F) for n, k in (('zw', 1), ('amp', 1), ('scale', 1), ('rough', 1), ('flow', 2), ('absorb', 3), ('scat', 3), ('caust', 1), ('sund', 3), ('sunc', 3), ('fres', 1), ('foam', 1))]
class Fog(C.Structure): _fields_ = [(n, F * k if k > 1 else F) for n, k in (('dens', 1), ('h0', 1), ('hf', 1), ('bank', 1), ('bh0', 1), ('bhf', 1), ('bscale', 1), ('vel', 3), ('col', 3), ('sunc', 3), ('sund', 3), ('g', 1), ('maxd', 1), ('warpn', 1))]
class Part(C.Structure): _fields_ = [('n', C.c_int)] + [(n, F * k if k > 1 else F) for n, k in (('box', 1), ('size', 1), ('bright', 3), ('vel', 3), ('turb', 1), ('alpha', 1), ('glow', 1))]
def st(cls, **kw):
    o = cls()
    for k, v in kw.items(): setattr(o, k, type(getattr(o, k))(*v) if isinstance(v, (tuple, list, np.ndarray)) else v)
    return o
def mkcam(pos, R, fov, W=TL.W, H=TL.H): return st(Cam, p=[float(x) for x in pos], R=[float(x) for x in np.asarray(R).ravel()], fx=W / 2 / math.tan(fov / 2), W=W, H=H)
A = lambda a: a.ctypes.data_as(fp)
def sund(az, el): a, e = math.radians(az), math.radians(el); return (-math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))
def exr(path):
    ch = OpenEXR.File(path, separate_channels=True).channels(); g = lambda s: next((ch[k].pixels for k in ch if k.endswith(s)), None)
    rgb = np.ascontiguousarray(np.stack([g('Combined.' + c) for c in 'RGB'], -1).astype(np.float32)); a = g('Combined.A'); z = next((ch[k].pixels for k in ch if 'Depth' in k), None); s = next((ch[k].pixels for k in ch if 'sway' in k), None)
    f = lambda x: None if x is None else np.ascontiguousarray(x.astype(np.float32)); return rgb, f(a), f(z), f(s)

def wet_edges(c, dry, mask, so, W, H, specks=False):
    """plates are rendered without water, so a half-covered edge pixel still holds dry lake bed: swap that share for the water seen right beside it"""
    c, dry, m, so = c.reshape(H, W, 3), dry.reshape(H, W, 3), (mask.reshape(H, W) > .5).astype(np.float32), so.reshape(H, W); k, K = (7, 7), (61, 61); box = lambda a, q: cv2.boxFilter(a, -1, q, normalize=False)
    if specks:                                                                     # pinholes in the planting on the quay: no open water anywhere near them
        sea = box(cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((7, 7), np.uint8)), (41, 41)); st = cv2.morphologyEx(((m < .5) & (so <= .004)).astype(np.float32), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); wall = cv2.boxFilter(st, -1, (21, 161), normalize=False, anchor=(10, 160), borderType=cv2.BORDER_CONSTANT); wide = cv2.boxFilter(st, -1, (201, 161), normalize=False, anchor=(100, 160), borderType=cv2.BORDER_CONSTANT)     # stone between this gap and the open water above it: it is planting on the quay, not reeds in front of the river
        op = sea >= 20; rows = np.arange(H, dtype=np.float32)[:, None]; low = np.where(op & (m > .5), rows, -1).max(0, keepdims=True).astype(np.float32); low = cv2.dilate(low, np.ones((1, 201), np.uint8))                     # lowest river seen in the neighbouring columns
        hole = (m > .5) & (sea < 20) & ((wall > 60) | (wide > 1800) | (rows > low + 12)); c[hole] = dry[hole]; m[hole] = 0
    mo = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); K = (161, 81); n, N = box(m, k), box(mo, K); veg = so > .004; sol = (cv2.erode(1 - m, np.ones((3, 3), np.uint8)) > .5).astype(np.float32); ns = box(sol, (5, 5)); near = n > .5; ys, xs = np.where((m < .5) & (near | (veg & (N > 100))))
    if len(ys) < 50: return np.ascontiguousarray(c).reshape(-1)
    at = lambda a: a[ys, xs]; few = at(n) < 8; use = (few & (at(N) > 100))[:, None]; nn, NN = np.maximum(at(n), 1e-3)[:, None], np.maximum(at(N), 1e-3)[:, None]; cm, dm, co_, do_ = c * m[..., None], dry * m[..., None], c * mo[..., None], dry * mo[..., None]
    W_ = np.where(use, at(box(co_, K)) / NN, at(box(cm, k)) / nn); B_ = at(box(dm, k)) / nn; BB = np.where(at(N)[:, None] > 100, at(box(do_, K)) / NN, B_); B_ = np.where(use, BB, B_); S = at(dry); q = at(so); cov = np.where(q > .004, np.clip((q * 64 - np.floor(q * 64)) / .98, 0, 1), 1.)
    # solid edges: where does this pixel lie between body colour and bed colour
    F_ = at(box(dry * sol[..., None], (5, 5))) / np.maximum(at(ns), 1e-3)[:, None]; D = B_ - F_; share = np.clip(((S - F_) * D).sum(1) / ((D * D).sum(1) + 1e-5), 0, 1) * (at(ns) > .5) * (at(sol) < .5)
    # blades and far lily pads without a solid core: matte them against the bed, but only where bed and foliage differ clearly in tone
    v = (veg & (m < .5)).astype(np.float32); G = at(box(dry * v[..., None], K)) / np.maximum(at(box(v, K)), 1.)[:, None]; gate = np.clip((BB.sum(1) / (G.sum(1) + 1e-5) - 1.15) / .35, 0, 1); G = np.minimum(G, .35 * BB); a = np.clip(((S - G) / (BB - G + 1e-5)).min(1), 0, 1) * gate; g2 = np.minimum(G, .35 * B_); a2 = np.clip(((S - g2) / (B_ - g2 + 1e-5)).min(1), 0, 1) * gate * (at(n) >= 8); loc = a2 > a; a = np.maximum(a, a2); BB = np.where(loc[:, None], B_, BB)
    w = np.where(q > .004, np.maximum((1 - cov) * at(near), a), np.where(at(ns) > .5, share, a))[:, None]; B_ = np.where((w[:, 0] == a)[:, None], BB, B_); out = S + w * (W_ - B_); c[ys, xs] = np.maximum(out, np.minimum(S, W_) * .25); return np.ascontiguousarray(c).reshape(-1)
def edge_aa(x, z):
    """depth edges are decided per pixel; give them back the half-covered pixels a lens and sensor would record"""
    k = np.ones((3, 3), np.uint8); zz = np.minimum(z, 3e3).astype(np.float32); e = (cv2.dilate(zz, k) > cv2.erode(zz, k) * 1.10 + .03).astype(np.float32); e = cv2.GaussianBlur(e, (0, 0), .8)[..., None]; return x * (1 - .9 * e) + cv2.GaussianBlur(x, (0, 0), .75) * (.9 * e)
class Env:
    """time-continuous view of one destination, rebuilt at 24 fps from sparse path-traced plates"""
    def __init__(s, name, P, d=None):
        s.n, s.P, s.d = name, P, d or f'{SP}/renders/{name}'; T0 = json.load(open(f'{s.d}/times.json')); ok = sorted((t, i) for i, t in enumerate(T0) if os.path.exists(f'{s.d}/p{i:03d}.exr') and ('water' not in P or os.path.exists(f'{s.d}/m{i:03d}.exr'))); s.T = [t for t, _ in ok]; s.ix = [i for _, i in ok]; s.cache = {}
    def plate(s, k, pre='p'):
        key = pre + str(k)
        if key not in s.cache:
            if len(s.cache) > 9: del s.cache[next(iter(s.cache))]
            rgb, a, z, sw = exr(f'{s.d}/{pre}{s.ix[k]:03d}.exr'); pos, R, fov = TL.plate_cam(s.n, s.T[k])
            if sw is not None and sw.max() > .004:                                                  # coverage-aware depth: averaged 'sway' tells how much of the pixel a thin blade really fills
                k3 = np.ones((3, 3), np.uint8); mx = cv2.dilate(sw, k3); al = sw / np.maximum(mx, 1e-4); zn, zf = cv2.erode(z, k3), cv2.dilate(z, k3); thin = (mx > .004) & (zn < zf * .96); z2 = np.where(thin & (al > .42) & (z > zn * 1.03), zn, z); z2 = np.where(thin & (al < .20) & (z < zf * .97), zf, z2); z = np.ascontiguousarray(z2); sw = np.ascontiguousarray(np.where(thin & (al > .42), mx, np.where(thin & (al < .2), 0, sw))); sq = np.floor(np.clip(sw, 0, 3.9) * 64) / 64; cov = np.where(thin, np.clip(al, 0, 1), 1.).astype(np.float32); sw = np.ascontiguousarray(np.where(sw > .004, np.maximum(sq, 1 / 64) + cov * .98 / 64, 0).astype(np.float32))          # low bits carry the coverage, high bits the sway
            if pre == 'm': zw = s.P['water']['zw']; M = np.diag([1, 1, -1.]); pos = np.array([pos[0], pos[1], 2 * zw - pos[2]]); R = np.stack([M @ R[:, 0], -(M @ R[:, 1]), M @ R[:, 2]], 1)
            s.cache[key] = (rgb, z, sw, mkcam(pos, R, fov, rgb.shape[1], rgb.shape[0]))
        else: s.cache[key] = s.cache.pop(key)
        return s.cache[key]
    def _view(s, u, t, cam, pre):
        T = s.T; i = int(np.clip(np.searchsorted(T, u) - 1, 0, len(T) - 2)); f = float(np.clip((u - T[i]) / (T[i + 1] - T[i]), 0, 1)); f = f * f * (3 - 2 * f)
        use = [(i, 1 - f), (i + 1, f)] + [(j, .02) for j in (i - 1, i + 2) if 0 <= j < len(T) and abs(T[j] - u) < 4]; use = [(k, max(w, .004)) for k, w in use]
        N = cam.W * cam.H; B = []
        for k, w in use:
            rgb, z, sw, pc = s.plate(k, pre); c, zo, wo, so = np.empty(N * 3, np.float32), np.empty(N, np.float32), np.empty(N, np.float32), np.empty(N, np.float32)
            L.reproj(A(rgb), A(z), A(sw) if sw is not None else None, C.byref(pc), C.byref(cam), F(t), F(s.P.get('wind', 0)), A(c), A(zo), A(wo), A(so)); B.append((c, zo, wo, so, w))
        arr = lambda q: (fp * len(B))(*[A(b[q]) for b in B]); c, z, so = np.empty(N * 3, np.float32), np.empty(N, np.float32), np.empty(N, np.float32); W_ = np.array([b[4] for b in B], np.float32)
        L.blend(len(B), N, arr(0), arr(1), arr(2), arr(3), A(W_), A(c), A(z), A(so)); L.fill(A(c), A(z), cam.W, cam.H, 40); z[z < 0] = 1e9; s.so = so; return c, z
    def frame(s, u, t=None, cam=None, dyn=None, fx=True):
        """linear HDR rgb (H,W,3), depth (H,W), camera, water mask"""
        t = u + 20 if t is None else t; P = s.P; pos, R, fov = TL.cam(s.n, u); cam = cam or mkcam(pos, R, fov); W, H = cam.W, cam.H; c, z = s._view(u, t, cam, 'p'); mask = np.zeros(W * H, np.float32); sd = sund(*P['sun'])
        if dyn: dyn(s, c, z, cam, u, t, False)
        bedz = z
        if 'water' in P:
            w = P['water']; zw = w['zw']; M = np.diag([1, 1, -1.]); RR = np.array(cam.R[:]).reshape(3, 3); pm = np.array([cam.p[0], cam.p[1], 2 * zw - cam.p[2]]); Rm = np.stack([M @ RR[:, 0], -(M @ RR[:, 1]), M @ RR[:, 2]], 1); mc = st(Cam, p=list(map(float, pm)), R=[float(x) for x in Rm.ravel()], fx=cam.fx / 2, W=W // 2, H=H // 2)
            so = s.so; rc, rz = s._view(u, t, mc, 'm')
            if dyn: dyn(s, rc, rz, mc, u, t, True)
            rc = np.ascontiguousarray(rc.reshape(H // 2, W // 2, 3)[::-1]); rz = np.ascontiguousarray(rz.reshape(H // 2, W // 2)[::-1]); ws = st(Water, sund=sd, **{k: v for k, v in w.items()}); z2 = np.empty_like(z)
            dry = c.copy(); L.water(A(c), A(z), C.byref(cam), A(rc), A(rz), W // 2, H // 2, C.byref(ws), F(t), A(z2), A(mask)); z = z2; c = wet_edges(c, dry, mask, so, W, H, s.P.get('specks', False))
        if fx:
            for f in P.get('fog', []): fo = st(Fog, sund=sd, **f); L.fog(A(c), A(z), C.byref(cam), C.byref(fo), F(t), 4, int(u * 24) & 1023)
            if 'halo' in P: halo(c, z, cam, sd, P['halo'])
            if 'aureole' in P: aureole(c, z, cam, sd, *P['aureole'])
            if 'disc' in P: sundisc(c, z, cam, sd, *P['disc'])
            if 'part' in P:
                p1 = mkcam(*TL.cam(s.n, u - .5 / 24), W, H)
                for j, q in enumerate(P['part']): L.particles(A(c), A(z), C.byref(cam), C.byref(p1), C.byref(st(Part, **q)), F(t), F(.5 / 24), (F * 3)(*sd), 11 + j, F(6.), F(.006))
        return c.reshape(H, W, 3), z.reshape(H, W), cam, mask.reshape(H, W)
def dirs(cam):
    x = (np.arange(cam.W, dtype=np.float32) + .5 - cam.W / 2) / cam.fx; y = -(np.arange(cam.H, dtype=np.float32) + .5 - cam.H / 2) / cam.fx; R = np.array(cam.R[:], np.float32).reshape(3, 3); d = x[None, :, None] * R[:, 0] + y[:, None, None] * R[:, 1] - R[:, 2]; return d / np.linalg.norm(d, axis=-1, keepdims=True)
def aureole(c, z, cam, sd, k, col):
    """light scattered forwards by haze rises without a step towards the sun's disc"""
    W, H = cam.W, cam.H; R = np.array(cam.R[:]).reshape(3, 3); xx, yy = np.meshgrid((np.arange(W) + .5 - W / 2) / cam.fx, -(np.arange(H) + .5 - H / 2) / cam.fx); d = np.stack([xx, yy, -np.ones_like(xx)], -1) @ R.T; d /= np.linalg.norm(d, axis=-1, keepdims=True); a = np.degrees(np.arccos(np.clip(d @ np.array(sd), -1, 1)))
    far = 1 - np.exp(-np.minimum(z.reshape(H, W), 3e4) / 2600.); g = k * np.exp(-a / 9.) * .30 * far; i = np.maximum(np.exp(-a / 1.5) - math.exp(-5.1 / 1.5), 0) * far                 # the rendered sky levels off inside 5 degrees: carry its slope on to the disc
    c += (g[..., None] * np.array(col) + i[..., None] * np.array((40., 26.5, 17.)) * k).astype(np.float32).reshape(c.shape)
def halo(c, z, cam, sd, k):
    """22-degree ice-crystal halo with parhelia: diamond dust in the air between viewer and sky"""
    d = dirs(cam).reshape(-1, 3); a = np.degrees(np.arccos(np.clip(d @ np.array(sd, np.float32), -1, 1))); ring = np.where(a < 22, np.exp(-((a - 22) / .35) ** 2), np.exp(-(a - 22) / 2.2)); ring = np.where(a < 20.5, 0, ring); el = np.degrees(np.arcsin(d[:, 2])); sel = math.degrees(math.asin(sd[2])); dog = np.exp(-((el - sel) / 1.3) ** 2) * np.where(a > 21.6, np.exp(-(a - 21.6) / 2.6), np.exp(-((a - 21.6) / .5) ** 2)) * 2.6
    far = np.clip(z / 2500, 0, 1); I = k * (ring + dog) * far; hue = np.clip((a - 21.5) / 2.2, 0, 1)[:, None]; co = np.array([1.25, .95, .72]) * (1 - hue) + np.array([.85, 1., 1.12]) * hue; c += (I[:, None] * co).astype(np.float32).ravel()

def sundisc(c, z, cam, sd, rad, col, glow):
    """visible solar disc plus forward-scatter aureole (only where the sky is unobstructed)"""
    d = dirs(cam).reshape(-1, 3); a = np.degrees(np.arccos(np.clip(d @ np.array(sd, np.float32), -1, 1))); I = np.clip((rad - a) / .03 + .5, 0, 1) * (z > 2e4) + glow * (.10 * np.exp(-a / 1.1) + .016 * np.exp(-a / 7)) * np.clip(z / 1500, 0, 1); c += (I[:, None] * np.array(col, np.float32)).astype(np.float32).ravel()

# ------------------------------------------------------------ film
_AM = np.array([[.842479062253094, .0423282422610123, .0423756549057051], [.0784335999999992, .878468636469772, .0784336], [.0792237451477643, .0791661274605434, .879142973793104]], np.float32)
_AI = np.linalg.inv(_AM.astype(float)).astype(np.float32); _LUT = None
def agx(x, sat=1.12, contrast=1.08):
    """AgX-style film response (log encode, sigmoid, punchy look)"""
    global _LUT
    if _LUT is None:
        q = np.linspace(0, 1, 4096); _LUT = np.clip(15.5 * q ** 6 - 40.14 * q ** 5 + 31.96 * q ** 4 - 6.868 * q ** 3 + .4298 * q ** 2 + .1191 * q - .00232, 0, 1).astype(np.float32)
    s = x.shape; x = np.maximum(x.reshape(-1, 3), 1e-10) @ _AM; x = np.clip((np.log2(x) + 12.47393) / 16.5, 0, 1); x = _LUT[(x * 4095).astype(np.int32)]; l = (x @ np.array([.2126, .7152, .0722], np.float32))[:, None]; x = np.clip(x, 0, 1) ** contrast; x = l ** contrast + sat * (x - l ** contrast); return np.clip(x @ _AI, 0, 1).reshape(s)
def bloom(x, k=.06, warm=(1.06, 1., .93)):
    h = cv2.resize(x, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA); h = np.minimum(h, 40); b = sum(w * cv2.GaussianBlur(h, (0, 0), s) for w, s in ((.5, 3), (.3, 10), (.2, 34))); return x * (1 - k) + k * cv2.resize(b, (x.shape[1], x.shape[0]), interpolation=cv2.INTER_LINEAR) * np.array(warm, np.float32)
_gr = None
def finish(x, ev=0., wb=(1, 1, 1), fr=0, sat=1.12, contrast=1.08, grain=.022, vig=.16, blo=.06, ca=.0006):
    """exposure -> bloom -> film curve -> lens falloff -> lateral CA -> sensor grain -> 8 bit (kern.film)"""
    H, W = x.shape[:2]; x = np.ascontiguousarray(x, np.float32); g = (2 ** ev * np.array(wb, np.float32)).astype(np.float32); h = np.minimum(cv2.resize(x, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA) * g, 40); h8 = cv2.resize(h, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA); b = .5 * cv2.GaussianBlur(h, (0, 0), 3) + cv2.resize(.3 * cv2.GaussianBlur(h8, (0, 0), 2.5) + .2 * cv2.GaussianBlur(h8, (0, 0), 8.5), (h.shape[1], h.shape[0]), interpolation=cv2.INTER_LINEAR); b = np.ascontiguousarray(b, np.float32); o = np.empty((H, W, 3), np.uint8)
    L.film(A(x), A(b), b.shape[1], b.shape[0], W, H, F(blo), A(g), A(np.array((1.06, 1., .93), np.float32)), F(sat), F(contrast), F(vig), F(ca), F(grain), int(fr) & 0xffff, o.ctypes.data_as(C.POINTER(C.c_uint8))); return o
