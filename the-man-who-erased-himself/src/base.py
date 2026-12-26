"""What every scene file starts from."""
from sets import *
from ink import *
import times as X
from times import P, E, Q, at
import cv2, os
FW = '/opt/m/work/'
def black(v=0): return np.full((H, W, 3), v, np.uint8)
class Lazy:
    """Sets and figures, built when first needed."""
    def __init__(s): s.d = {}
    def __call__(s, k, f): s.d[k] = s.d[k] if k in s.d else f(); return s.d[k]
    @property
    def st(s): return s('st', Stage)
    @property
    def town(s): return s('town', lambda: Town(s.st))
    @property
    def beach(s): return s('beach', lambda: Beach(s.st))
    @property
    def man(s): return s('man', lambda: Man(s.st))
    @property
    def free(s): return s('free', lambda: Man(s.st, 'free'))
    @property
    def door(s): return s('door', lambda: Doorway(s.st))
G = Lazy(); SHOTS = []
def shot(a, b, fi=0., fo=0.):
    """Register a shot from a to b (seconds). fi, fo: length of the dissolve or fade at either end."""
    def reg(f): SHOTS.append(dict(a=a, b=b, f=f, fi=fi, fo=fo, name=f.__name__)); return f
    return reg
def zoom(im, z, cx=.5, cy=.5, dx=0., dy=0.):
    """Crop in smoothly."""
    m = .5 / max(z, 1.); cx = clamp(cx, m, 1 - m); cy = clamp(cy, m, 1 - m)
    M = np.array([[z, 0, W * .5 - z * W * cx + dx], [0, z, H * .5 - z * H * cy + dy]], np.float32); return cv2.warpAffine(im, M, (W, H), flags=cv2.INTER_CUBIC if z > 1.02 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
def fade(im, k): return im if k >= 1 else (im.astype(np.float32) * clamp(k)).astype(np.uint8)
def lay(a, b, k): return a if k <= 0 else b if k >= 1 else cv2.addWeighted(a, 1 - k, b, k, 0)
def ease(a, b, t, A, B): k = sss(a, b, t); return np.asarray(A, float) * (1 - k) + np.asarray(B, float) * k
def path(keys, t):
    """Smooth movement through (time, values...) keys."""
    from scipy.interpolate import PchipInterpolator
    k = np.array([np.r_[q[0], np.ravel(q[1:])] for q in keys], float); return PchipInterpolator(k[:, 0], k[:, 1:])(min(max(t, k[0, 0]), k[-1, 0]))
def clk(h, m, s): v = int(h * 3600 + m * 60 + s); return f'{v // 3600 % 24:02d}:{v // 60 % 60:02d}:{v % 60:02d}'
def tag(im, s, t, d, on=.5):
    """What kind of picture this is, lower left."""
    k = Ink(); a = ss(on, on + .8, t) * (1 - ss(d - .9, d - .2, t)) * .75; k.circle(88, H - 69, 4.5, INK, a); k.text(s.upper(), 106, H - 62, 'sansm', 17, INK, a, tr=.16); return k.over(im, .4 * a)
VOID = dict(sun=(-.5, .8, .3), sunc=(0, 0, 0), amb=((.02, .022, .027), (.006, .006, .007)), fogc=(0, 0, 0))
def stamp(im, a, b, k_=1.):
    k = Ink(); k.text(a, 74, 84, 'mono', 32, (.95, .95, .95), .92 * k_); k.text(b, W - 74, 84, 'mono', 32, (.95, .95, .95), .92 * k_, 'r'); k.text('RECONSTRUCTION', W - 74, H - 62, 'sansm', 17, INK, .7 * k_, 'r', tr=.16); return k.over(im, .5)
def day(im, name, date, t, a=0., d=4.2, y0=0):
    """The day, large, over the first seconds of a part."""
    x = t - a; k = Ink(); q = ss(0, 1.1, x) * (1 - ss(d - 1., d, x))
    if q <= 0: return im
    im = (im.astype(np.float32) * (1 - .52 * q)).astype(np.uint8); w = width(name, 'sansl', 92, .42); k.text(name, W / 2 - w / 2 + .06 * 92 * (1 - x / d), H / 2 + 18 + y0, 'sansl', 92, INK, q, tr=.42 + .012 * x); k.text(date, W / 2, H / 2 + 86 + y0, 'sans', 28, (.85, .85, .83), q * ss(.5, 1.5, x), 'c', tr=.12); return k.over(im, .55 * q)
def proj(st, p):
    """Where a point of the scene falls on the screen, and how far away it is."""
    v = st.Pm @ st.V @ np.append(np.asarray(p, float), 1); return (v[0] / v[3] * .5 + .5) * W, (.5 - v[1] / v[3] * .5) * H, v[3]
def pin(k, st, p, text, sub='', a=1., lift=90, al='l', z=32, c=INK):
    """A label standing on a place."""
    x, y, w = proj(st, p)
    if a <= 0 or w < 0: return
    k.line([(x, y), (x, y - lift)], 1.6, c, a * .8); k.circle(x, y, 4, c, a); o = 14 if al == 'l' else -14; k.text(text, x + o, y - lift + 10, 'sansm', z, c, a, al, tr=.05); k.text(sub, x + o, y - lift + 44, 'mono', 25, (.8, .8, .78), a, al)
