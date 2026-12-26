"""Frames between rendered frames, by following the movement from one to the next."""
from core import *
from act1 import _have
_dis = None
@functools.lru_cache(6)
def _raw(shot, n):
    q = cv2.imread(f"{WORK}/ren/{shot}/{n:05d}.png", cv2.IMREAD_UNCHANGED); im = np.ascontiguousarray(cv2.cvtColor(q, cv2.COLOR_BGRA2RGBA if q.shape[2] == 4 else cv2.COLOR_BGR2RGB) / np.float32(255)).astype(np.float32);
    if im.shape[2] == 4 and shot != "sink": im = im[..., :3].copy()
    return im if im.shape[0] == H else np.clip(cv2.resize(im, (W, H), interpolation=cv2.INTER_LANCZOS4), 0, 1)
@functools.lru_cache(3)
def _flow(shot, a, b):
    global _dis
    if _dis is None: _dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    g = [cv2.cvtColor((np.clip(cv2.resize(_raw(shot, n)[..., :3], (W // 2, H // 2), interpolation=cv2.INTER_AREA) ** .7, 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY) for n in (a, b)]; return tuple(cv2.resize(_dis.calc(p, q, None), (W, H)) * 2 for p, q in ((g[0], g[1]), (g[1], g[0])))
def inter(shot, f):
    fs = _have(shot); f = min(max(f, fs[0]), fs[-1]); a = max(q for q in fs if q <= f + 1e-6); later = [q for q in fs if q > a]
    if f - a < .02 or not later: return _raw(shot, a)
    b = later[0]; u = (f - a) / (b - a); fa, fb = _flow(shot, a, b); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); A = cv2.remap(_raw(shot, a), xx - u * fa[..., 0], yy - u * fa[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); B = cv2.remap(_raw(shot, b), xx - (1 - u) * fb[..., 0], yy - (1 - u) * fb[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); return A * (1 - u) + B * u
