"""Shot library. Every shot is a pure function (t, d, **params) -> float image (display-referred)."""
from engine import *
from engine import _tone, _over
from events import electron_count, electron_times
import json
P = '/opt/work/pre/'
@functools.lru_cache(None)
def pre(n): return np.load(P + n + '.npy', mmap_mode='r')
def fnoise(t, seed=0, f=1.): return .5 * math.sin(t * 1.7 * f + seed) + .3 * math.sin(t * 2.93 * f + seed * 2.1) + .2 * math.sin(t * 5.1 * f + seed * 3.7)
def drift(t, a=.004, seed=0): return (a * fnoise(t, seed, .32), a * .7 * fnoise(t, seed + 9, .27))
@njit(cache=True)
def h2(a, b, c):
    h = (a * 374761393 + b * 668265263 + c * 1274126177 + 1013) & 0xFFFFFFFF; h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF; return ((h ^ (h >> 16)) & 0xFFFFFF) / 16777216.

# ============================================================ relit photographs
def motes(im, t, n=46, seed=1, k=.05, box=(0, 0, W, H), col=(1, .9, .75)):
    r = np.random.default_rng(seed); L = Layer(W // 2, H // 2)
    for i in range(n):
        x0, y0, s, sp, ph = r.uniform(box[0], box[2]), r.uniform(box[1], box[3]), r.uniform(.5, 1.7), r.uniform(3, 11), r.uniform(0, 6.28)
        x = x0 + 26 * math.sin(t * .13 * sp / 5 + ph) + 14 * math.sin(t * .31 + ph * 2); y = (y0 - t * sp * .6 - box[1]) % (box[3] - box[1]) + box[1]; a = .5 + .5 * math.sin(t * .7 + ph * 3)
        L.circle(x / 2, y / 2, s, col, a * k * 2.2, blur=s * .8)
    return _over(im, cv2.resize(L.a, (W, H), interpolation=cv2.INTER_LINEAR), 1.)

def still(t, d, name, light=None, push=0., pan=(0, 0), z0=1.08, dz=0., off=(0, 0), ev=0., bloom=.1, mote=0, lf=None, seed=0, sway=.003, tint=None, off1=None, mbox=None):
    """push/pan in metres over the shot. light may be a dict or (via lf) a function of time returning one."""
    k = t / d; e = k + .06 * math.sin(2 * math.pi * k) * -1; sx, sy = drift(t, sway, seed); l = lf(t, d) if lf else light; o = off if off1 is None else (mix(off[0], off1[0], e), mix(off[1], off1[1], e))
    S = Still(name); q = S.limit(math.hypot(*pan), push); Z = S.zm; R = lambda p: Z / max(Z - p, .2 * Z)
    G = clamp(R(push) / R(q * push), .93, 1.11); zo = (z0 + dz * e) * (1 + (G - 1) * e)      # what parallax cannot carry, a slow zoom and a slide do
    room = .8 * (min(z0, z0 * G) - 1) * W / 2; sl = [clamp(c * S.f * S.fit / Z * (1 - q) * .5, -room, room) * 2 * (e - .5) for c in pan]; o = (o[0] + sl[0], o[1] + sl[1] * .5); p = push * e
    j = min(1., 3.2 / max(sway * S.gap[0], 1e-6)); sx, sy = sx * j, sy * j
    im = S.frame(l, (pan[0] * q * (e - .5) + sx, pan[1] * q * (e - .5) + sy, p * q), zo, o, ev, bloom, tint=tint)
    if mote: im = motes(im, t, 40, seed + 3, mote, mbox or (0, 0, W, H))
    return im

def multi(t, d, names, pos, z0=1.05, light=None, lf=None, ev=0., k0=0., k1=1., bloom=.1):
    """A long dolly through several stills along the camera axis. pos = camera distance travelled at each still."""
    k = mix(k0, k1, .5 - .5 * math.cos(math.pi * (t / d)) if False else t / d + -.05 * math.sin(2 * math.pi * t / d)); p = mix(pos[0], pos[-1], k); i = max(j for j in range(len(pos)) if pos[j] <= p + 1e-9); l = lf(t, d) if lf else light; sx, sy = drift(t, .005)
    A, za, va = Still(names[i]).frame(l, (sx, sy, p - pos[i]), z0, aux=True)
    if i + 1 < len(pos):      # the next still takes over wherever it can see the same surface, or something the last one could not
        f = (p - pos[i]) / (pos[i + 1] - pos[i]); B, zb, vb = Still(names[i + 1]).frame(l, (sx, sy, p - pos[i + 1]), z0, aux=True)
        hide = va & (za < zb * .965); bad = ~va | (za > zb * 1.035); w = np.where(vb & ~hide, np.where(bad, 1., ss(.10, .55, f)), 0.).astype(np.float32)
        w = cv2.GaussianBlur(cv2.erode(w, np.ones((3, 3), np.uint8)), (0, 0), 1.4)[..., None]; A = A * (1 - w) + B * w
    return _tone(glow(A, bloom) if bloom else A, 2.0 ** ev, np.empty_like(A))

def smoke(im, t, x, y, h=520, a=.10, w=1., seed=0, col=(.86, .86, .90)):
    L = Layer(W // 2, H // 2)
    for s in range(7):
        pts = []; ph = s * 1.7 + seed
        for i in range(70):
            u = i / 69; z = u * h; v = t * 1.15 - u * 3.4; amp = (3 + 74 * u ** 1.55) * w
            q = x + amp * (.55 * math.sin(v * 1.9 + ph * .25) + .33 * math.sin(v * 3.3 + ph * .55 + 1) + .2 * math.sin(v * 6.1 + ph)) + (s - 3) * (1 + 13 * u) * w * .55; pts.append((q / 2, (y - z) / 2))
        for j in range(0, 68, 4): u = j / 68; L.poly(pts[j:j + 5], col, a * (1 - u) ** 1.25 * min(1, u * 9 + .35) * (.55 + .45 * math.sin(ph * 3 + t * .8 + u * 5)), 1.1 + 6.5 * u, blur=.7 + 3.6 * u)
    return _over(im, cv2.resize(L.a, (W, H), interpolation=cv2.INTER_LINEAR), 1.)

# ============================================================ the facade
@functools.lru_cache(None)
def facade_cells():
    d = np.load(f'{EXR}/windows_atlas.npz'); C = {}; d = despeckle({'g_' + g: d['g_' + g].astype(np.float32) for g in ('ext', 'in')})
    for g in ('ext', 'in'):
        a = cv2.resize(d['g_' + g].astype(np.float32), (6 * 576, 4 * 640), interpolation=cv2.INTER_AREA)
        if g == 'ext':
            low = cv2.GaussianBlur(cv2.resize(a, (108, 80), interpolation=cv2.INTER_AREA), (0, 0), 26, borderType=cv2.BORDER_REFLECT); low = cv2.resize(low, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_CUBIC); a = a / low * low.mean((0, 1))
        c = np.stack([a[r * 640:(r + 1) * 640, q * 576:(q + 1) * 576] for r in range(4) for q in range(6)]); m = [c]
        while m[-1].shape[1] > 5: m.append(np.stack([cv2.resize(x, (max(1, x.shape[1] // 2), max(1, x.shape[0] // 2)), interpolation=cv2.INTER_AREA) for x in m[-1]]))
        C[g] = [np.ascontiguousarray(x) for x in m]
    return C

@njit(cache=True, fastmath=True)
def _facade(out, E0, I0, E1, I1, lk, cx, cy, sx, sy, t, frac, same, dim, e, spread, home, nb):
    H_, W_, _ = out.shape; n, h0, w0, _ = E0.shape; _, h1, w1, _ = E1.shape
    for y in range(H_):
        v = (y - H_ * .5) / sy + cy; j = int(math.floor(v)); fv = v - j
        for x in range(W_):
            u = (x - W_ * .5) / sx + cx; i = int(math.floor(u)); fu = u - i
            k = int(h2(i, j, 5) * n)
            if i == 0 and j == 0: k = home
            r = h2(i, j, 11); t0 = h2(i, j, 21); a = 0.
            if r < frac: a = (t - t0 * spread) * 1.6; a = 0. if a < 0 else 1. if a > 1 else a
            if i == 0 and j == 0: a = same[0]
            if i == 1 and j == 0: a = same[1]; k = nb
            m = 1.
            if dim > 0 and not (k == home and h2(i, j, 31) < .5) and not (i == 0 and j == 0): m = 1 - dim
            elif dim > 0: a = a + (1 - a) * dim
            a *= .75 + .5 * h2(i, j, 41); q = m * .55 + .45 if dim > 0 else 1.
            for c in range(3):
                s = 0.
                for lv in range(2):
                    E, I, hh, ww, wt = (E0, I0, h0, w0, 1 - lk) if lv == 0 else (E1, I1, h1, w1, lk)
                    if wt <= 0: continue
                    px = fu * ww - .5; py = fv * hh - .5; px = 0. if px < 0 else px; py = 0. if py < 0 else py; ix = int(px); iy = int(py); ix = min(ix, ww - 1); iy = min(iy, hh - 1); jx = min(ix + 1, ww - 1); jy = min(iy + 1, hh - 1); gx = px - ix; gy = py - iy; gx = min(gx, 1.); gy = min(gy, 1.)
                    A = (E[k, iy, ix, c] * (1 - gx) + E[k, iy, jx, c] * gx) * (1 - gy) + (E[k, jy, ix, c] * (1 - gx) + E[k, jy, jx, c] * gx) * gy
                    B = (I[k, iy, ix, c] * (1 - gx) + I[k, iy, jx, c] * gx) * (1 - gy) + (I[k, jy, ix, c] * (1 - gx) + I[k, jy, jx, c] * gx) * gy
                    s += wt * (A * e * q + B * a * m)
                out[y, x, c] = s
def facade(cx, cy, cell, t=99., frac=.62, same=(1., 0.), dim=0., e=1., spread=8., ev=1.0, home=14, nb=12, bloom=.16, raw=False):
    """cell = width of one window bay in output pixels."""
    C = facade_cells(); L = len(C['in']); lv = clamp(math.log2(576. / max(cell, 1e-3)), 0, L - 1.001); i = int(lv); f = lv - i; out = np.empty((H, W, 3), np.float32)
    _facade(out, C['ext'][i], C['in'][i], C['ext'][i + 1], C['in'][i + 1], f, cx + .5, cy + .5, cell, cell * 2.9 / 2.6, t, frac, np.array(same, np.float64), dim, e, spread, home, nb)
    if bloom: out = glow(out, bloom, .35)
    return out if raw else tone(out, ev)

# ============================================================ cold open
def haze_layer(t, dens, seed=0):
    a = field(1024, 3.4, 40 + seed); b = field(1024, 2.6, 44 + seed); w = W // 2; h = H // 2
    q = .62 * tile(a, t * 15, t * 4, .55, w, h) + .38 * tile(b, -t * 9 + 300, t * 13, 1.1, w, h); q2 = tile(b, t * 26, 70 - t * 7, .8, w, h); q = q * .8 + q2 * .2
    return cv2.resize(np.clip((q - (.62 - dens * .62)) * 3.0, 0, 1), (W, H), interpolation=cv2.INTER_CUBIC)

def bombsight(t, d, x=1500, y=1500, vx=26, vy=-9, dens=lambda t, d: .8, scale=1.05, rot=.12, ret=1., hole=None, ev=1.0, plane=None):
    c = pre('city'); 
    if not hasattr(bombsight, 'c'): bombsight.c = np.asarray(c, np.float32)
    im = cv2.warpAffine(bombsight.c, np.float32([[math.cos(rot) * scale, -math.sin(rot) * scale, x + vx * t - W / 2 * scale], [math.sin(rot) * scale, math.cos(rot) * scale, y + vy * t - H / 2 * scale]]), (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REFLECT)
    im = cv2.GaussianBlur(im, (0, 0), .9); D = dens(t, d); hz = haze_layer(t, D); hv = clamp(D * 1.15) * .55 + hz * .45 * clamp(D * 3); hv = np.clip(hv + hz * .35, 0, 1)
    if hole is not None:
        yy, xx = np.ogrid[0:H, 0:W]; r = np.sqrt((xx - W / 2 - 40) ** 2 * .8 + (yy - H / 2) ** 2) + (hz - .5) * 260; k = hole(t, d); hv = hv * (1 - k * np.clip(1.25 - r / (430 * max(k, .05)), 0, 1).astype(np.float32))
    lum = .50 + .16 * hz; im = (im * 1.12 * (1 - hv) + lum * hv * .92) * ev; rgb = np.stack([im * .985, im * 1.0, im * .985], -1).astype(np.float32)
    L = Layer(); a = .62 * ret; k = (.03, .03, .035)
    if ret:
        L.line(W / 2, 0, W / 2, H, k, a, 1.3); L.line(0, H / 2, W, H / 2, k, a, 1.3); L.circle(W / 2, H / 2, 210, k, a * .8, 1.2)
        for i in range(-9, 10):
            if i: L.line(W / 2 + i * 70, H / 2 - 7, W / 2 + i * 70, H / 2 + 7, k, a, 1.2)
        rgb = L.over(rgb)
    yy, xx = np.ogrid[0:H, 0:W]; rr = np.sqrt((xx - W / 2) ** 2 + (yy - H / 2) ** 2); v = np.clip((760 - rr) / 110, 0, 1) if ret else np.ones((1, 1)); v = v * v * (3 - 2 * v); return rgb * (v[..., None].astype(np.float32) if ret else 1.) + (0 if not ret else .012 * (1 - v[..., None])).astype(np.float32) if ret else rgb

# map
Z0 = 11
def ll(lat, lon):
    _, x0, y0, _, _ = np.load('/opt/assets/geo/kyushu_meta.npy'); n = 2 ** Z0; return ((lon + 180) / 360 * n - x0) * 256, ((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n - y0) * 256
KOK, NAG = (33.883, 130.883), (32.774, 129.863)
def map_h(cx, cy, s, rot, tilt):
    """Homography from map pixels to screen, pinhole camera tilted by `tilt` radians."""
    f = 1900.; c, q = math.cos(rot), math.sin(rot); R = np.array([[c, -q, 0], [q, c, 0], [0, 0, 1.]]); T = np.array([[1, 0, 0], [0, math.cos(tilt), -math.sin(tilt)], [0, math.sin(tilt), math.cos(tilt)]]); M = T @ R; D = f / s
    Hm = np.array([[M[0, 0], M[0, 1], 0], [M[1, 0], M[1, 1], 0], [-M[2, 0], -M[2, 1], D]]); return np.array([[f, 0, W / 2], [0, f, H / 2], [0, 0, 1.]]) @ Hm @ np.array([[1, 0, -cx], [0, 1, -cy], [0, 0, 1.]])
def pj(Hm, x, y): v = Hm @ np.array([x, y, 1.]); return v[0] / v[2], v[1] / v[2]
@functools.lru_cache(None)
def flight():
    k, n = ll(*KOK), ll(*NAG); pts = []
    s = ll(31.75, 131.75); a = np.linspace(0, 1, 90)
    for u in a: pts.append((mix(s[0], k[0], u) + 60 * math.sin(u * 3.1), mix(s[1], k[1], u)))
    for lap in range(3):   # three runs over the aiming point, each a long racetrack turn
        rx, ry = 92 + 10 * lap, 50 + 7 * lap; ang = (2.75, -1.45, .25)[lap]
        for u in np.linspace(0, 1, 110)[1:]:
            th = 2 * math.pi * u; x, y = rx * (1 - math.cos(th)), -ry * math.sin(th); c, q = math.cos(ang), math.sin(ang); pts.append((k[0] + (x * c - y * q), k[1] + (x * q + y * c)))
    e = pts[-1]
    for u in np.linspace(0, 1, 130)[1:]: pts.append((mix(e[0], n[0], u) + 55 * math.sin(u * math.pi), mix(e[1], n[1], u) + 26 * math.sin(u * math.pi)))
    return np.array(pts)
def kmap(t, d, prog=lambda t, d: t / d, cam0=(0, 0, .62, .10, .55), cam1=(0, 0, .80, .02, .75), focus=None, labels=lambda t, d: (1, 0), path=1., glowp=1., dimv=1.):
    M = pre('kyushu')
    if not hasattr(kmap, 'm'): kmap.m = np.asarray(M, np.float32); kmap.m2 = cv2.resize(kmap.m, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)
    k = t / d; e = k - .10 * math.sin(2 * math.pi * k) / 1.6; f = focus or ((KOK, NAG),) ; a = ll(*cam0[:2]) if cam0[0] else ll(33.3, 130.55); b = ll(*cam1[:2]) if cam1[0] else ll(33.3, 130.4)
    Hm = map_h(mix(a[0], b[0], e), mix(a[1], b[1], e), mix(cam0[2], cam1[2], e), mix(cam0[3], cam1[3], e), mix(cam0[4], cam1[4], e)); sc = mix(cam0[2], cam1[2], e)
    if sc < .72: im = cv2.warpPerspective(kmap.m2, Hm @ np.diag([2., 2., 1.]), (W, H), flags=cv2.INTER_LINEAR, borderValue=(.017, .017, .018))
    else: im = cv2.warpPerspective(kmap.m, Hm, (W, H), flags=cv2.INTER_LINEAR, borderValue=(.017, .017, .018))
    im = im * 1.25 * dimv; g = np.linspace(.50, 1.06, H, dtype=np.float32)[:, None, None]; im = im * g; L = Layer(); p = prog(t, d); F = flight(); n = int(p * (len(F) - 1)); dw = lambda z: Hm[2, 0] * z[0] + Hm[2, 1] * z[1] + Hm[2, 2]; w0 = next((i for i in range(len(F)) if dw(F[i]) > 260), 0); q = [pj(Hm, *z) for z in F[w0:max(n + 1, w0 + 1)]]; F = F[w0:]; n0 = n; n = max(0, n - w0)
    if path and n > 1:
        L.poly(q, WARMC, .30 * path, 5, blur=4); m = max(0, n - 100); L.poly(q[:m + 1] if m > 1 else q[:2], INK, .36 * path, 1.5)
        for j in range(m, n, 4): L.poly(q[j:j + 5], INK, path * mix(.36, .95, (j - m) / max(1, n - m)), 1.7)
        fr = p * (len(flight()) - 1) - n0; hx, hy = q[-1]
        if n + 1 < len(F): x2, y2 = pj(Hm, *F[n + 1]); hx, hy = mix(hx, x2, fr), mix(hy, y2, fr)
        L.circle(hx, hy, 9, WARMC, .5 * path, blur=6); L.circle(hx, hy, 3.4, (1, .95, .88), path)
    for (pt, nm, al, sd) in ((KOK, 'KOKURA', labels(t, d)[0], 1), (NAG, 'NAGASAKI', labels(t, d)[1], -1)):
        x, y = pj(Hm, *ll(*pt)); L.circle(x, y, 4.2, INK, al); L.circle(x, y, 13, INK, al * .55, 1.2); L.text(nm, x + (-24 if sd > 0 else 30), y + (46 if sd > 0 else 38), 21, 'Hanken-400', INK, al * .95, .22, 'r' if sd > 0 else 'l')
    return L.over(im)

def white(t, d, hold=2.0):
    im = black(); v = mix(.93, .0, ss(hold, d, t) ** .8); im[:] = (v * 1.0, v * .992, v * .97); L = Layer(); a = ss(1.1, 2.6, t) * (1 - ss(d - 2.0, d - .4, t)); k = (.10, .10, .10) if v > .45 else INK
    L.text('11:02', W / 2, H / 2 + 16, 44, 'Jost-300', tuple(mix(c, i, ss(hold + 1.2, hold + 3.2, t)) for c, i in zip((.10, .10, .10), INK)), a, .16); return L.over(im)

def title(t, d, a='THE NEAREST YOU', im=None):
    im = black() if im is None else im; L = Layer(); k = ss(.6, 3.2, t) * (1 - ss(d - 1.8, d - .2, t)); L.text(a, W / 2, H / 2 + 20, 60, 'Jost-300', INK, k, .34 + .05 * t / d, reveal=lin(.4, 3.6, t)); return L.over(im)
def chapter(t, d, num, name):
    L = Layer(); k = inout(t, d, 1.4, 1.2); L.text(num, W / 2, H / 2 - 50, 25, 'Hanken-300', INK, k * .66, .30); L.text(name, W / 2, H / 2 + 22, 54, 'EBGaramond-400', INK, k, .012 + .006 * t / d); return L.over(black())

def marks_intro(t, d, at, mv=1e9, rings=0.):
    """at = times at which each mark is drawn; mv = time at which they travel down to the corner."""
    L = Layer(); out = 1 - ss(d - 1.4, d - .2, t); k = sss(mv, mv + 2.4, t); r = mix(50, 10, k)
    for i, (a, kd, n) in enumerate(zip(at, (2, 1, 0), ('MEASURED', 'PROPOSED', 'IMAGINED'))):
        x = mix(W / 2 + (i - 1) * 330, 104 + i * 38, k); y = mix(H / 2 - 24, H - 92, k); L.arc(x, y, r, 0, 360, INK, .16 * ss(rings, rings + 1.6, t) * (1 - ss(a + 1, a + 2, t)) * out, 1.2)
        mark(L, kd, x, y, r, ss(a, a + .5, t) * out, lin(a, a + 1.6, t), mix(2.0, 1.5, k)); L.text(n, x, H / 2 + 92, 22, 'Hanken-400', INK, ss(a + .7, a + 1.8, t) * .8 * out * (1 - ss(mv - .2, mv + .8, t)), .26)
    return L.over(black())

# ============================================================ I. a direction
def pr3(p, yaw, pitch, dist, f=1500., c=(W / 2, H / 2)):
    p = np.asarray(p, float); cy, sy, cp, sp = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch); x = p[..., 0] * cy - p[..., 1] * sy; y = p[..., 0] * sy + p[..., 1] * cy; z = p[..., 2]; d = y * cp - z * sp + dist; v = z * cp + y * sp; return np.stack([c[0] + f * x / d, c[1] - f * v / d], -1), d
def axis_line(t, d):
    """one line drawn, then nothing else: a dimension is a direction"""
    L = Layer(); k = sss(.2, 2.6, t); o = 1 - ss(d - .7, d, t); L.line(W / 2 - 420 * k, H / 2, W / 2 + 420 * k, H / 2, INK, .9 * o, 1.8)
    if k > .5: a = ss(1.8, 2.8, t) * o; L.poly([(W / 2 + 420 * k - 13, H / 2 - 9), (W / 2 + 420 * k, H / 2), (W / 2 + 420 * k - 13, H / 2 + 9)], INK, a * .9, 1.8)
    return L.over(black())
def meeting(t, d, at):
    """How far along, how far across, how many floors up, and when."""
    yaw = .62 + .10 * t / d; pit = .46; D = 21.5; C = (W / 2 + 20, H / 2 + 130); L = Layer(); out = 1 - ss(d - .8, d - .05, t)
    def ln(a, b, al, w=1.2, col=INK, bl=0): q, _ = pr3([a, b], yaw, pit, D, 1500, C); L.line(*q[0], *q[1], col, al * out, w, bl)
    g = ss(0, 1.6, t)
    for i in range(-6, 7): ln((-6, i, 0), (6, i, 0), .09 * g, 1); ln((i, -6, 0), (i, 6, 0), .09 * g, 1)
    O = np.array([-5, -4, 0]); A, B, Z = 6.0, 3.0, 3.6; bx = (0, 2.4, -2.0, .4)
    for f in range(0, 7):   # the building, floor by floor
        z = f * .9; a = .34 * g * ss(.3 + f * .12, 1.3 + f * .12, t); c = [(bx[0], bx[2], z), (bx[1], bx[2], z), (bx[1], bx[3], z), (bx[0], bx[3], z)]
        for i in range(4):
            ln(c[i], c[(i + 1) % 4], a * (1 if f in (0, 6) else .55), 1.1)
            if f < 6: ln(c[i], (c[i][0], c[i][1], z + .9), a, 1.1)
    ka, kb, kz, kt = (sss(x, x + 1.5, t) for x in at); T_ = O + [A, 0, 0]; 
    ln(O, O + [A * ka, 0, 0], .95 * min(1, ka * 5), 2.3, WARMC); ln(T_, T_ + [0, B * kb, 0], .95 * min(1, kb * 5), 2.3, WARMC); ln(T_ + [0, B, 0], T_ + [0, B, Z * kz], .95 * min(1, kz * 5), 2.3, WARMC)
    pos = O + [A * ka, B * kb, Z * kz]; q, _ = pr3([pos], yaw, pit, D, 1500, C); r = 4.5 + 1.5 * math.sin(t * 2.2) * kt; L.circle(*q[0], 14 + 10 * kt, WARMC, .30 * out * g, blur=9); L.circle(*q[0], r, (1, .94, .85), out * g)
    for (p, s, k, dx, dy) in ((O + [A / 2, 0, 0], '212 m', ka, 0, 44), (T_ + [0, B / 2, 0], '9 m', kb, 34, -14), (T_ + [0, B, Z / 2], '4th floor', kz, 74, 0)): q, _ = pr3([p], yaw, pit, D, 1500, C); L.text(s, q[0][0] + dx, q[0][1] + dy, 25, 'Jost-300', INK, ss(.5, 1, k) * .92 * out, .05)
    q, _ = pr3([pos], yaw, pit, D, 1500, C); L.text('19:40', q[0][0] + 26, q[0][1] - 26, 34, 'Jost-300', INK, kt * out, .08, 'l'); return L.over(black())
def curled(t, d, z0=1., z1=11.):
    """A plane that turns out to have a small circle standing at every point."""
    k = sss(d * .18, d * .92, t); zoom = z0 * (z1 / z0) ** k; L = Layer(); a = inout(t, d, 1.6, 1.); yaw = .5 + .18 * t / d; pit = .62 - .16 * k; D = 26.; f = 1500 * zoom; cx, cy = W / 2, H / 2 + 60
    n = int(np.clip(44 / zoom * 1.7 + 4, 6, 40)); u = np.arange(-n, n + 1)
    for i in u:
        p, dd = pr3([(i, -n, 0), (i, n, 0)], yaw, pit, D, f, (cx, cy)); L.line(*p[0], *p[1], INK, .30 * a, 1.0); p, dd = pr3([(-n, i, 0), (n, i, 0)], yaw, pit, D, f, (cx, cy)); L.line(*p[0], *p[1], INK, .30 * a, 1.0)
    th = np.linspace(0, 2 * math.pi, 49); R = .17; al = ss(.12, .5, k)
    if al > 0:
        for i in u:
            for j in u:
                c, _ = pr3([(i, j, 0)], yaw, pit, D, f, (cx, cy))
                if not (-60 < c[0][0] < W + 60 and -160 < c[0][1] < H + 160): continue
                ring = np.stack([i + R * np.sin(th) * .82, j + R * np.sin(th) * -.57, R - R * np.cos(th)], -1); p, _ = pr3(ring, yaw, pit, D, f, (cx, cy)); near = math.exp(-((c[0][0] - cx) ** 2 + (c[0][1] - cy) ** 2) / 620 ** 2); L.poly(p, WARMC, a * al * (.22 + .72 * near), 1.0 + .9 * k)
                if zoom > 4: b = pr3([(i + R * math.sin(t * 1.5 + i) * .82, j - R * math.sin(t * 1.5 + i) * .57, R - R * math.cos(t * 1.5 + i))], yaw, pit, D, f, (cx, cy))[0][0]; L.circle(*b, 3.4, (1, .94, .85), a * al * near * ss(4, 7, zoom))
    return L.over(black())

@functools.lru_cache(None)
def hudf_plane():
    im = cv2.imread('/opt/assets/space/hudf.jpg')[1200:4400, 700:5500, ::-1].astype(np.float32) / 255; im = cv2.resize(im, (2400, 1600), interpolation=cv2.INTER_AREA); im = np.clip(im - .045, 0, 1) * 1.25; yy, xx = np.mgrid[-1:1:1600j, -1:1:2400j]; m = np.clip((1 - np.abs(xx)) * 5, 0, 1) * np.clip((1 - np.abs(yy)) * 5, 0, 1); return (im * m[..., None]).astype(np.float32), m.astype(np.float32)
def sheets(t, d, second=lambda t, d: 0.):
    im = black(); src, m = hudf_plane(); yaw = .32 + .16 * t / d; pit = .36 - .05 * t / d; k = second(t, d); out = inout(t, d, 1.5, 1.); L = Layer()
    for idx, z, a in ((1, -2.0, k), (0, .75 * k, 1.)):
        if a <= 0: continue
        for sgn in (1,):
            c = [(-6, 4, z), (6, 4, z), (6, -4, z), (-6, -4, z)]; q, _ = pr3(c, yaw, pit, 17.5, 1650, (W / 2, H / 2 - 20)); M = cv2.getPerspectiveTransform(np.float32([[0, 0], [2400, 0], [2400, 1600], [0, 1600]]), np.float32(q)); s = src if idx == 0 else src[:, ::-1]
            w = cv2.warpPerspective(np.ascontiguousarray(s), M, (W, H), flags=cv2.INTER_AREA); mm = cv2.warpPerspective(m, M, (W, H), flags=cv2.INTER_LINEAR); im = im * (1 - .72 * mm[..., None] * a) + (w * 1.15 + mm[..., None] * np.array([.030, .036, .046], np.float32)) * a
            L.poly(q, INK, .34 * a * out, 1.1, close=True)
    return L.over(im * out)
def gap(t, d):
    """Edge-on: two plates, the space between them, and a human hair for scale (0.052 mm against about 0.075 mm)."""
    L = Layer(); a = inout(t, d, 1.2, .8); cy = H / 2 - 10; g = 208.; z = 1 + .04 * t / d; g *= z
    for s in (-1, 1): y0 = cy + s * g / 2; L.c.drawRect(skia.Rect.MakeLTRB(0, min(y0, y0 + s * 900), W, max(y0, y0 + s * 900)), L.paint((.105, .108, .115), a)); L.line(0, y0, W, y0, INK, .8 * a, 1.5)
    x = W / 2 - 330; k = ss(.6, 1.6, t); L.line(x, cy - g / 2 + 5, x, cy + g / 2 - 5, INK, .8 * a * k, 1.3)
    for s in (-1, 1): L.line(x - 8, cy + s * (g / 2 - 5), x + 8, cy + s * (g / 2 - 5), INK, .8 * a * k, 1.3)
    L.text('0.052 mm', x + 28, cy + 10, 30, 'Jost-300', INK, a * k, .05, 'l'); k = ss(1.8, 3.2, t); hx = W / 2 + 330; R = g * .075 / .052 / 2; L.circle(hx, cy, R, (.02, .02, .022), .9 * k * a); L.circle(hx, cy, R, WARMC, .95 * k * a, 1.6); L.circle(hx, cy, R * .22, WARMC, .35 * k * a, 1.0); L.text('a human hair', hx, cy + R + 46, 24, 'Jost-300', WARMC, k * a * .95, .06); return L.over(black())

@functools.lru_cache(None)
def pages():
    A = ("In the evening she left the lamp on in the hall, as she always did, and went up. The house was quiet. Somebody had moved the chair. She stood for a while at the window and looked at the street, where nothing was happening, and it seemed to her that it had been happening for a long time. ",
         "In the evening he left the lamp on in the hall, though nobody was coming, and sat down. The house was quiet. Nobody had moved the chair. He stayed for a while by the window and looked at the street, where a car went past, and it seemed to him that he had been waiting for a long time. "); O = []
    for s in A:
        L = Layer(1500, 1000); f = skia.Font(tf('EBGaramond-400'), 38); words = (s * 6).split(); x, y, line = 90, 110, ''
        for w in words:
            if f.measureText(line + w) > 1320: L.c.drawString(line, x, y, f, L.paint((.93, .90, .84), .95)); y += 56; line = ''
            line += w + ' '
            if y > 940: break
        O.append(L.a.astype(np.float32) / 255)
    return O
def two_pages(t, d):
    """Two pages of print brought face to face until there is nothing between them."""
    k = sss(.5, d * .72, t); im = black(); a = inout(t, d, 1., 1.); sep = mix(2.7, .035, k); yaw = .25 + .06 * t / d; pit = mix(.20, .055, k); L = Layer()
    for i, z in ((1, -sep / 2), (0, sep / 2)):
        c = [(-6, 4, z), (6, 4, z), (6, -4, z), (-6, -4, z)]; q, _ = pr3(c, yaw, pit, 16.5, 1750, (W / 2, H / 2 + 20)); M = cv2.getPerspectiveTransform(np.float32([[0, 0], [1500, 0], [1500, 1000], [0, 1000]]), np.float32(q)); w = cv2.warpPerspective(pages()[i], M, (W, H), flags=cv2.INTER_AREA); L.poly(q, (.93, .90, .84), .10, 1, close=True, fill=True); L.poly(q, (.93, .90, .84), .55, 1.2, close=True); im = L.over(im); L = Layer(); im = im * (1 - w[..., 3:] * .9) + w[..., :3] * .9
    return im * a

def ghost_room(t, d, a='room0', b='room2', amt=lambda t, d: .3, push=.35, light=None):
    l = light or dict(lamp=1., next=.8, night=1.); k = amt(t, d); A = still(t, d, a, l, push=push, ev=.3)
    return A * (1 - k) + still(t, d, b, l, push=push, ev=.3) * k if k > 0 else A

# ============================================================ II. a distance
@functools.lru_cache(None)
def gals():
    G = pre_gal(); r = np.random.default_rng(3); n = len(G); return G, np.stack([r.uniform(-1, 1, n) * 1.9, r.uniform(-1, 1, n) * 1.2, r.uniform(0, 1, n)], 1), r.uniform(0, 1, n)
@functools.lru_cache(None)
def pre_gal(): return [g.astype(np.float32) for g in np.load(P + 'gal.npy', allow_pickle=True)]
def space(t, d, speed=.012, t0=0., gain=1.0, rep=2, sway=.03):
    """Flight through galaxies cut from the Hubble Ultra Deep Field."""
    G, Q, S = gals(); im = black(.0045); z0 = (t + t0) * speed; cx = sway * math.sin((t + t0) * .05); n = len(G)
    for r in range(rep):
        for i in range(n):
            z = (Q[i, 2] + r * .5 - z0) % 1.0; dz = .05 + z * 1.55; x = Q[i, 0] * (1 if r == 0 else -1); y = Q[i, 1] * (1 if r == 0 else -1); sx = W / 2 + (x - cx) * 620 / dz; sy = H / 2 + y * 620 / dz; g = G[i if r == 0 else (i * 7 + 13) % n]; s = g.shape[0] * .17 / dz
            if s < 1.6 or sx < -s or sx > W + s or sy < -s or sy > H + s: continue
            a = min(1., (1 - z) * 5) * min(1., z * 9) * gain
            if a <= .01: continue
            s = min(int(s), 460); s += s % 2; p = cv2.resize(g, (s, s), interpolation=cv2.INTER_AREA if s < g.shape[0] else cv2.INTER_LINEAR); x0, y0 = int(sx) - s // 2, int(sy) - s // 2; a0, b0 = max(0, -x0), max(0, -y0); a1, b1 = min(s, W - x0), min(s, H - y0)
            if a1 > a0 and b1 > b0: im[y0 + b0:y0 + b1, x0 + a0:x0 + a1] += p[b0:b1, a0:a1] * a
    im = np.clip(im, 0, 3); im = im * 1.25 / (1 + im * .35); return glow(im, .05, .5)
def triangle(t, d, im):
    L = Layer(); k = sss(.4, 3.2, t); o = 1 - ss(d - 1.2, d - .1, t); P3 = [(W / 2 - 520, H / 2 + 250), (W / 2 + 560, H / 2 + 170), (W / 2 - 60, H / 2 - 310)]; q = [np.array(p) for p in P3 + [P3[0]]]
    for i in range(3):
        kk = clamp(k * 3 - i)
        if kk > 0: e = q[i] + (q[i + 1] - q[i]) * kk; L.line(*q[i], *e, INK, .85 * o, 1.6)
    ang = []
    for i in range(3): a, b, c = q[i], q[(i + 1) % 3], q[(i + 2) % 3]; u, v = b - a, c - a; ang.append(math.degrees(math.acos(u @ v / np.linalg.norm(u) / np.linalg.norm(v))))
    ang = [round(ang[0], 1), round(ang[1], 1)]; ang.append(round(180 - sum(ang), 1)); m = ss(3.0, 4.4, t) * o
    for i, (dx, dy) in enumerate(((-24, 48), (24, 48), (0, -30))): L.text(f'{ang[i]:.1f}°', P3[i][0] + dx, P3[i][1] + dy, 25, 'Jost-300', INK, m, .04)
    L.text('= 180.0°', W / 2 - 10, H / 2 + 52, 34, 'Jost-300', INK, ss(4.4, 5.8, t) * o, .06); return L.over(im)

@njit(cache=True, fastmath=True)
def _tiles(out, cx, cy, s, n_shown, hl, order, warm):
    H_, W_, _ = out.shape; ss_ = 2 if s > 14 else 3
    for y in range(H_):
        for x in range(W_):
            acc = 0.; wa = 0.
            for a in range(ss_):
                for b in range(ss_):
                    u = (x + (a + .5) / ss_ - W_ * .5) / s + cx; v = (y + (b + .5) / ss_ - H_ * .5) / s + cy; i = int(math.floor(u)); j = int(math.floor(v)); fu = u - i; fv = v - j
                    if i >= 0 and i < 32 and j >= 0 and j < 16: k = j * 32 + i; p = order[k]; vis = 1. if k < n_shown else 0.
                    else: p = int(h2(i, j, 3) * 512); r = max(-i, i - 31, -j, j - 15, 0); vis = 1. if n_shown > 512 + r * 60 else 0.
                    if vis == 0: continue
                    if fu < .14 or fu > .86 or fv < .14 or fv > .86: continue
                    q = int((fu - .14) / .24); w = int((fv - .14) / .24); q = min(q, 2); w = min(w, 2); g = ((fu - .14) / .24 - q, (fv - .14) / .24 - w)
                    on = (p >> (w * 3 + q)) & 1; e = 1. if (g[0] > .08 and g[0] < .92 and g[1] > .08 and g[1] < .92) else 0.; L = e * (.80 if on else .10); m = hl if p == order[8 * 32 + 16] else 0.; acc += L * (1 - .72 * hl * (1 if m == 0 else 0)); wa += m * L
            acc /= ss_ * ss_; wa /= ss_ * ss_
            for c in range(3): out[y, x, c] = acc * (1 - wa) * .92 + wa * warm[c] * 1.1
def tiles(t, d, hl_at=.72):
    """Every possible arrangement of nine squares: all 512 of them. Then the pattern has to repeat."""
    k = t / d; n = 512 * ss(.02, .46, k) ** 1.6 if k < .47 else 512 + (k - .47) * 34000; s = 52 * (.34) ** sss(.36, .98, k); o = np.empty((H, W, 3), np.float32); r = np.random.default_rng(6).permutation(512).astype(np.int64); _tiles(o, 16., 8., s, n, ss(hl_at, hl_at + .10, k), r, np.array(WARMC)); return o * inout(t, d, .8, .8)

def bignum(t, d, at):
    L = Layer(); a, b, c, m = (ss(x, x + .8, t) for x in at); o = 1 - ss(d - 1.2, d - .1, t); z = 1 + .035 * t / d; x, y = W / 2 - 190 * z, H / 2 + 70
    L.text('10', x, y, 200 * z, 'Jost-200', INK, a * o); L.text('10', x + 178 * z, y - 104 * z, 108 * z, 'Jost-200', INK, b * o); L.text('28', x + 276 * z, y - 166 * z, 62 * z, 'Jost-300', INK, c * o); L.text('metres', x + 372 * z, y, 50 * z, 'Jost-300', INK, m * o * .9, .06, 'l'); return L.over(black())
@functools.lru_cache(None)
def zeros():
    cw, ch, n = 32, 56, 2048; L = Layer(cw * 32, ch * 32); f = skia.Font(tf('PlexMono-300'), 46); p = L.paint((1, 1, 1), 1)
    for j in range(32):
        for i in range(32): L.c.drawString('0', i * cw + 2, j * ch + 44, f, p)
    a = L.a[..., 0].astype(np.float32) / 255; m = [a]
    while m[-1].shape[0] > 28: m.append(cv2.resize(m[-1], None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA))
    return m
def digits(t, d):
    """1 followed by zeros. It starts as a line of type and ends as grey dust."""
    k = clamp(t / (d - .8)); z = .62 * (46 ** (sss(.10, 1.0, k))); M = zeros(); lv = clamp(math.log2(max(z, 1)), 0, len(M) - 1.001); i = int(lv); f = lv - i; ox, oy = -170 * z ** .25, -470 * z ** .35 if z < 60 else 0; x0, y0 = W / 2 - 700, H / 2 - 40 * 1; out = 0
    for l, w in ((i, 1 - f), (i + 1, f)):
        if w <= 0: continue
        s = z / 2 ** l; im = M[l]; A = np.float32([[s, 0, -ox * 0 - 200 * z / 2 ** l * mix(1, .0, ss(.1, .75, k))], [0, s, -(H / 2 - 20) * z / 2 ** l * mix(1, .0, ss(.1, .75, k))]]); out = out + w * cv2.warpAffine(im, A, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_WRAP)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx * z - 200 * z * mix(1, .0, ss(.1, .75, k)); v = yy * z - (H / 2 - 20) * z * mix(1, .0, ss(.1, .75, k)); ro = np.floor(v / 56); co = u / 32; n = np.exp(np.clip(k, 0, 1) * 17.0) * 3; idx = co + ro * 200; vis = ((u >= 0) & (v >= 0) & ((ro < 1) & (co < n) | (ro >= 1) & (ro * 60 + co * .3 < n))).astype(np.float32)
    if z > 3: vis = cv2.GaussianBlur(vis, (0, 0), .8)
    one = ((ro == 0) & (co >= 0) & (co < 1)); g = mix(.86, 1.35, ss(.5, 1, k)); im = out * vis * g; L = Layer()
    if z < 6: im = np.where(one, 0, im); L.text('1', 200 * mix(1, .0, ss(.1, .75, k)) + 2 / z, (H / 2 - 20) * mix(1, .0, ss(.1, .75, k)) + 44 / z, 46 / z, 'PlexMono-300', INK, .9, align='l')
    a = inout(t, d, .5, 1.6); return L.over((im[..., None] * np.array(INK, np.float32)).astype(np.float32)) * a

def _eased(name, l, x, z, zmax, zo, ev, **k):
    """A sideways move of up to 12 cm: as much parallax as the still can bear, the rest as a plain slide and zoom."""
    S = Still(name); q = S.limit(.24, zmax); return S.frame(l, (x * q, 0, z * q), zo * S.zm / (S.zm - z * (1 - q)), (x * (1 - q) * S.f * S.fit / S.zm, 0), ev=ev, **k)
def rooms(t, d, at, names=('room1', 'room2', 'room3', 'room4'), light=None):
    """The camera passes through the walls between nearly identical rooms."""
    k = sum(sss(x - .9, x + .9, t) for x in at[1:]); i = min(int(k), len(names) - 1); f = k - i; gw = 150; tot = W + gw; l = light or dict(lamp=1., next=.75, night=1., day=.10); im = black(); sh = int(round(f * tot))
    if sh < W: A = _eased(names[i], l, .10 * f + .02 * math.sin(t * .2), .02 * t, .02 * d, 1.07, .35); im[:, :W - sh] = A[:, sh:]
    if f > 0 and i + 1 < len(names):
        x = tot - sh
        if x < W: B = _eased(names[i + 1], l, -.10 * (1 - f) + .02 * math.sin(t * .2), .02 * t, .02 * d, 1.07, .35); im[:, max(x, 0):] = B[:, :W - x]
        e0, e1 = max(0, W - sh), min(W, tot - sh); im[:, e0:e1] = .012
    return im * inout(t, d, .8, .6)
@functools.lru_cache(None)
def one_window(k=14):
    C = facade_cells(); return C['ext'][0][k], C['in'][0][k]
def two_windows(t, d, on=lambda t: 1., ring=99., gone=lambda t: 1., only=False):
    """Two lit windows carried apart faster than light can cross between them."""
    u = t / d; sep = 520 * (1 + 3.6 * u ** 1.7) if not only else 0; s = .62 / (1 + 2.6 * u ** 1.25) if not only else .30 / (1 + 2.0 * u); im = black(.004); E_, I_ = one_window(); L = Layer()
    for sg, a in ((-1, gone(t)), (1, on(t))) if not only else ((0, gone(t)),):
        w, h = int(576 * s), int(640 * s); x, y = W / 2 + sg * sep / 2, H / 2; src = E_ * .5 + I_ * a; M = np.float32([[1 / s, 0, 288 - x / s], [0, 1 / s, 320 - y / s]]); g = tone(np.ascontiguousarray(src), .8); yy, xx = np.mgrid[-1:1:640j, -1:1:576j]; m = (np.clip((.74 - np.abs(xx)) * 9, 0, 1) * np.clip((.80 - np.abs(yy)) * 9, 0, 1))[..., None].astype(np.float32); q = g * m
        while s < .5 and q.shape[0] * s < q.shape[0] * .5: q = cv2.resize(q, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA); s *= 2; M = np.float32([[1 / s, 0, q.shape[1] / 2 - x / s], [0, 1 / s, q.shape[0] / 2 - y / s]]); 
        im += cv2.warpAffine(q, M, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderValue=0); s = .62 / (1 + 2.6 * u ** 1.25) if not only else .30 / (1 + 2.0 * u)
        if a > .05: L.circle(x, y, 150 * s + 14, (1, .70, .40), .10 * a, blur=60 * s + 12)
    if t > ring:
        for j in range(3):
            q = (t - ring) - j * 1.5
            if q > 0: r = 60 + 96 * q; L.arc(W / 2 - sep / 2, H / 2, r, -62, 124, WARMC, .34 * math.exp(-q * .20) * (1 - ss(d - 2, d, t)), 1.3)
    return L.over(im)

# ============================================================ III. a branch
def electrons(t, d, f):
    """Real statistics: positions are drawn one at a time from the two-slit probability."""
    E_ = pre('electrons'); n = min(electron_count(t, f), len(E_)); w, h = 1500, 660; x0, y0 = (W - w) // 2, (H - h) // 2; P_ = E_[:n]; im = np.zeros((H, W), np.float32)
    if n: px = np.clip((P_[:, 0] * .5 + .5) * w + x0, 2, W - 3).astype(int); py = np.clip((P_[:, 1] * .5 + .5) * h + y0, 2, H - 3).astype(int); im = np.bincount(py * W + px, minlength=W * H).reshape(H, W).astype(np.float32)
    big = mix(3.0, 1.15, ss(20, 4000, n)); a = cv2.GaussianBlur(im, (0, 0), big) * (2 * math.pi * big * big) * mix(1., .55, ss(200, 20000, n)); a = a / (1 + a * .42); o = a[..., None] * np.array([.80, .90, 1.0], np.float32); L = Layer(); g = ss(0, 1.2, t) * (1 - ss(d - .9, d, t))
    for (a0, b0, a1, b1) in ((x0, y0, x0 + w, y0), (x0, y0 + h, x0 + w, y0 + h), (x0, y0, x0, y0 + h), (x0 + w, y0, x0 + w, y0 + h)): L.line(a0, b0, a1, b1, INK, .13, 1)
    if n: 
        age = t - electron_times(f, max(n, 3))[n - 1]
        if n <= 40: L.circle(float(px[-1]), float(py[-1]), 5 + 34 * age, (.8, .9, 1), .6 * math.exp(-age * 3), 1.3)
    L.text(f'{n:,}'.replace(',', ' '), x0 + w, y0 + h + 42, 22, 'Hanken-300', INK, .62, .10, 'r'); return L.over(o) * g
@njit(cache=True, fastmath=True)
def _waves(o, t, x0, s, lam, on):
    H_, W_ = o.shape; k = 2 * math.pi / lam
    for y in range(H_):
        for x in range(W_):
            yy = y - H_ * .5
            if x < x0: o[y, x] = .5 + .5 * math.cos(k * (x - x0) - t); o[y, x] *= .34
            else:
                dx = x - x0 + .01; r1 = math.sqrt(dx * dx + (yy - s) ** 2); r2 = math.sqrt(dx * dx + (yy + s) ** 2); a1 = 1 / math.sqrt(1 + r1 * .016); a2 = 1 / math.sqrt(1 + r2 * .016); re = a1 * math.cos(k * r1 - t) + on * a2 * math.cos(k * r2 - t); v = re * re * .9; o[y, x] = v
def waves(t, d):
    o = np.empty((H // 2, W // 2), np.float32); _waves(o, t * 3.4, 270., 46., 21., 1.); o = cv2.resize(o, (W, H), interpolation=cv2.INTER_CUBIC); x = np.linspace(0, 1, W, dtype=np.float32); o = o * np.clip(x * 5, 0, 1) * np.clip((1 - x) * 3.2, 0, 1); y = np.abs(np.linspace(-1, 1, H, dtype=np.float32)); o = o * np.clip((1 - y) * 2.6, 0, 1)[:, None]; im = o[..., None] * np.array([.50, .60, .70], np.float32) * .95; L = Layer(); c = (.03, .032, .036); X = 540
    for a, b in ((0, H / 2 - 92 - 13), (H / 2 - 92 + 13, H / 2 + 92 - 13), (H / 2 + 92 + 13, H)): L.c.drawRect(skia.Rect.MakeLTRB(X - 5, a, X + 5, b), L.paint((.72, .71, .68), .75))
    return L.over(im) * inout(t, d, .9, .8)
@functools.lru_cache(None)
def sodium():
    g = np.mgrid[-13:14, -13:14, -13:14].reshape(3, -1).T.astype(float); b = np.concatenate([g, g + .5]); r = np.linalg.norm(b, axis=1); b = b[np.argsort(r)][:7100]; return b / 11.9
def cluster(t, d, split=lambda t, d: 0., gone=lambda t, d: 0., txt=None):
    """Seven thousand sodium atoms, in two places."""
    B = sodium(); a = t * .16 + .4; c, s = math.cos(a), math.sin(a); X = B[:, 0] * c + B[:, 2] * s; Z = -B[:, 0] * s + B[:, 2] * c; Y = B[:, 1] * .966 - Z * .259; Z = Z * .966 + B[:, 1] * .259; ordr = np.argsort(Z); k = split(t, d); g = gone(t, d); im = black(); R = 232; o = inout(t, d, 1.2, .5); wt = np.full((H, W, 1), 1e-6, np.float32)
    for sg in ((-1, 1) if k > 0 else (0,)):
        L = Layer(); cx = W / 2 + sg * 330 * k; al = mix(1, .62, clamp(k * 4)); vis = al * (1 - g if sg == 1 else mix(1, 1 / .62, g))
        if vis <= .004: continue
        for i in ordr:
            z = Z[i]
            if z < -.35: continue
            q = .05 + .95 * clamp(.10 + .92 * (z * .62 - X[i] * .50 - Y[i] * .60)) ** 1.15; L.circle(cx + X[i] * R, H / 2 - 30 + Y[i] * R, 9.4 * (1 + z * .06), (.62 * q + .03, .68 * q + .03, .74 * q + .035), 1.); L.circle(cx + X[i] * R - 2.6, H / 2 - 32.6 + Y[i] * R, 3.2, (.95, .97, 1), .26 * q)
        A = L.a.astype(np.float32) / 255; im = im + A[..., :3] * vis; wt = wt + A[..., 3:] * vis
    im = im / np.maximum(wt, 1); L = Layer()      # where the two overlap they share one light, so nothing jumps when they part
    if txt: q = txt(t, d); L.text('sodium, > 7 000 atoms', W / 2, H / 2 + 318, 28, 'Jost-300', INK, q, .06); L.text('Pedalino et al., Nature, 2026', W / 2, H / 2 + 358, 22, 'Hanken-300', INK, q * .6, .06)
    return L.over(im) * o
def empty_ring(t, d):
    L = Layer(); a = inout(t, d, .6, 1.0); r = 236; n = 90
    for i in range(n): L.arc(W / 2 + 330, H / 2 - 30, r, i * 360 / n + t * 1.5, 360 / n * .42, INK, .34 * a, 1.2)
    return L.over(black())
def name_card(t, d, a, b, im=None):
    L = Layer(); k = inout(t, d, 1.0, 1.0); L.text(a, W / 2, H / 2 + 6, 46, 'Jost-300', INK, k, .22, reveal=lin(.1, 2., t)); L.text(b, W / 2, H / 2 + 58, 23, 'Hanken-300', INK, k * ss(.9, 2., t) * .65, .14); return L.over(black() if im is None else im)
def quote(t, d, lines, src, size=50, at=None, hl=()):
    L = Layer(); n = len(lines); y = H / 2 - (n - 1) * size * .74 - 12; o = 1 - ss(d - 1.2, d - .1, t)
    for i, s in enumerate(lines): a = at[i] if at else .4 + i * 1.3; L.text(s, W / 2, y, size, 'EBGaramond-400i', INK, o * .97, .004, reveal=lin(a, a + 2.2, t)); y += size * 1.48
    L.text(src, W / 2, y + 32, 22, 'Hanken-300', INK, o * ss(2., 3.4, t) * .60, .08); return L.over(black())

def fork(t, d, at=2., gap1=170., near=0., names=None, na=1., ticks=False, spread=1., one=False, x_now=lambda t, d: .28 + .6 * t / d, a2=1.):
    """One line; then, from a particular day, two."""
    L = Layer(); o = inout(t, d, 1., .9); xn = 80 + (W - 160) * clamp(x_now(t, d)); xf = 80 + (W - 160) * at; cy = H / 2; n = 260
    def yy(x, s): u = max(0., (x - xf) / (W - 80 - xf)) if xf < W - 80 else 0.; return cy + s * (gap1 * (u ** 1.8) * spread + (near if x > xf else 0))
    xs = np.linspace(60, xn, n); L.poly([(x, cy) for x in xs if x <= xf] or [(60, cy)], INK, .85 * o, 1.9)
    if xn > xf:
        z = [x for x in xs if x >= xf]
        if len(z) > 1:
            for s, c, a in ((-1, INK, 1.), (1, WARMC, a2)): L.poly([(xf, cy)] + [(x, yy(x, s)) for x in z], c, .9 * o * a, 1.9)
        for s, c, a in ((-1, INK, 1.), (1, WARMC, a2)): L.circle(xn, yy(xn, s), 11, c, .35 * o * a, blur=7); L.circle(xn, yy(xn, s), 4.6, (1, .97, .92), o * a)
        if names: L.text(names[0], xn - 6, yy(xn, -1) - 26, 24, 'EBGaramond-400i', INK, o * .8 * na, 0, 'r'); L.text(names[1], xn - 6, yy(xn, 1) + 42, 24, 'EBGaramond-400i', WARMC, o * .9 * na, 0, 'r')
    else: L.circle(xn, cy, 11, INK, .35 * o, blur=7); L.circle(xn, cy, 4.6, (1, .97, .92), o)
    if ticks:
        for i in range(0, 60):
            x = 100 + i * 46
            if x < xn - 8: L.line(x, cy - 5, x, cy + 5, INK, .28 * o * (1 - ss(xf - 60, xf, x)), 1)
    return L.over(black())

@functools.lru_cache(None)
def tree(depth=9, seed=5):
    r = np.random.default_rng(seed); S = []
    def go(x, y, dy, lv, t0, b):
        ln = 235 * (.86 ** lv) * r.uniform(.8, 1.2); y1 = y + dy; S.append((x, y, x + ln, y1, t0, ln / 235, lv, b))
        if lv < depth:
            sp = 205 * (.60 ** lv) * r.uniform(.75, 1.25); go(x + ln, y1, -sp, lv + 1, t0 + ln / 235, b and r.random() < .5); go(x + ln, y1, sp, lv + 1, t0 + ln / 235, b and S[-1] is not None and not any(q[7] and q[6] == lv + 1 for q in S))
    go(120, H / 2, 0, 0, 0., True); return S
def branches(t, d, rate=.62, t0=0., k0=1.0, one=True, fall=1.):
    L = Layer(); o = inout(t, d, 1.2, 1.2) * fall; T_ = (t + t0) * rate; z = 1.02 - .06 * t / d; cx, cy = W * .46, H / 2; L.c.save(); L.c.translate(cx, cy); L.c.scale(z, z); L.c.translate(-cx, -cy)
    for (x0, y0, x1, y1, s, ln, lv, b) in tree():
        k = clamp((T_ - s) / ln)
        if k <= 0: continue
        n = max(3, int(16 - lv)); p = []
        for i in range(n + 1): u = i / n * k; w = u * u * (3 - 2 * u); p.append((x0 + (x1 - x0) * u, y0 + (y1 - y0) * w))
        on = b and one; L.poly(p, WARMC if on else INK, o * (.95 if on else max(.13, .62 * .82 ** lv)), 2.0 if on else max(.8, 1.7 * .90 ** lv))
        if 0 < k < 1 and lv < 6: L.circle(*p[-1], 2.6, INK, o * .9)
    L.c.restore(); return L.over(black())

def weather(t, d, days=21.):
    A = (pre('weather0'), pre('weather1')); f = clamp(t / d) * (len(A[0]) - 1); i = int(f); fr = f - i; j = min(i + 1, len(A[0]) - 1); s = 740; im = black(); L = Layer(); o = inout(t, d, 1.2, .9); y0 = (H - s) // 2 - 10
    for r in (0, 1):
        q = A[r][i].astype(np.float32) * (1 - fr) + A[r][j].astype(np.float32) * fr; q = cv2.resize(q / 255, (s, s), interpolation=cv2.INTER_CUBIC); e = q - cv2.GaussianBlur(np.roll(q, (4, 4), (0, 1)), (0, 0), 2.4); c = np.clip((q - .40) * 2.6, 0, 1); c = c * c * (3 - 2 * c); v = .055 + c * .66 + e * 1.5 * c; g = np.stack([v * .97, v * .995, v * 1.02 + .012], -1); x0 = W // 2 - s - 24 if r == 0 else W // 2 + 24; im[y0:y0 + s, x0:x0 + s] = np.clip(g, 0, 1)
    k = ss(.8, 1.8, t) * (1 - ss(5.0, 6.5, t)); X, Y = W // 2 + 24 + s * .37, y0 + s * .52; L.circle(X, Y, 15, WARMC, k, 1.6); L.circle(X, Y, 2.2, WARMC, k); L.text(f'DAY {1 + int(clamp(t / d) * (days - .01))}', W / 2, y0 + s + 46, 21, 'Hanken-400', INK, .75, .24); return L.over(im) * o

# ============================================================ IV. the stranger
def lifelines(t, d, meet=.55):
    """Many lives, seen as lines. Two of them pass within a hair of one another, once."""
    r = np.random.default_rng(12); L = Layer(); o = inout(t, d, 1.4, 1.2); k = t / d; xs = np.linspace(-40, W + 40, 120); xe = mix(-40, W + 260, ss(-.25, .95, k) if False else clamp(k * 1.25))
    for i in range(64):
        y0 = r.uniform(-80, H + 80); a = [(r.normal(0, 90), r.uniform(.6, 2.4), r.uniform(0, 6.28)) for _ in range(3)]; p = [(x, y0 + sum(A * math.sin(x / W * f * 3.1 + q) for A, f, q in a)) for x in xs if x < xe]
        if len(p) > 1: L.poly(p, INK, .11 * o, 1.0)
    X = W * meet
    def ya(x): u = (x - X) / W; return H / 2 - 3.2 - 330 * ((u * u + .0016) ** .625 - .0016 ** .625) * (1 - .06 * math.tanh(u * 6)) - 22 * math.sin((x - X) / 170) * (1 - math.exp(-(u * 7) ** 2))
    def yb(x): u = (x - X) / W; return H / 2 + 3.2 + 300 * ((u * u + .0016) ** .6 - .0016 ** .6) * (1 + .06 * math.tanh(u * 6)) + 26 * math.sin((x - X) / 210) * (1 - math.exp(-(u * 7) ** 2))
    for f, c in ((ya, INK), (yb, WARMC)):
        p = [(x, f(x)) for x in np.linspace(-40, min(xe, W + 40), 220)]; L.poly(p, c, .92 * o, 2.0)
        if xe < W + 30: L.circle(*p[-1], 10, c, .4 * o, blur=6); L.circle(*p[-1], 4.2, (1, .97, .92), o)
    return L.over(black())
@functools.lru_cache(None)
def train_tex():
    """Carriages seen from outside: warm fogged windows, seats, and in one of them the soft shape of someone."""
    n = 26; cw = 330; w = n * cw; r = np.random.default_rng(7); L = Layer(w, 560); L.c.drawRect(skia.Rect.MakeLTRB(0, 60, w, 500), L.paint((.030, .034, .042), 1)); L.line(0, 78, w, 78, (.30, .36, .44), .5, 2); L.line(0, 400, w, 400, (.16, .19, .23), .8, 3); L.line(0, 482, w, 482, (.12, .14, .17), .8, 5); I = Layer(w, 560); M = Layer(w, 560); dk = (.12, .065, .035)
    for i in range(n):
        x = i * cw + 36
        if i % 7 == 6: L.c.drawRect(skia.Rect.MakeLTRB(x + 90, 60, x + 150, 500), L.paint((0, 0, 0), 1)); continue
        g = r.uniform(.60, 1.0); M.c.drawRoundRect(skia.Rect.MakeLTRB(x, 130, x + 258, 318), 16, 16, M.paint((1, 1, 1), 1)); I.c.drawRect(skia.Rect.MakeLTRB(x - 20, 110, x + 278, 340), I.paint((.92 * g, .62 * g, .33 * g), 1)); I.c.drawRect(skia.Rect.MakeLTRB(x - 20, 110, x + 278, 150), I.paint((1, .84, .60), .75 * g)); I.c.drawRect(skia.Rect.MakeLTRB(x - 20, 262, x + 278, 340), I.paint((.30, .17, .09), .55))
        for sx in (-6, 206): I.c.drawRoundRect(skia.Rect.MakeLTRB(x + sx, 214, x + sx + 58, 350), 14, 14, I.paint(dk, .95))
        if i in (3, 8, 12, 17, 23):   # leaning towards the glass, cut off by the frame
            px = x + (84 if i != 12 else 118); I.c.save(); I.c.translate(px, 0); I.c.rotate(7 if i % 2 else -6, 0, 300); I.c.drawOval(skia.Rect.MakeLTRB(-19, 204, 21, 256), I.paint(dk, .96)); p = skia.Path(); p.moveTo(-10, 246); p.cubicTo(-12, 272, -62, 268, -66, 350); p.lineTo(60, 350); p.cubicTo(54, 278, 14, 274, 12, 246); p.close(); I.c.drawPath(p, I.paint(dk, .96)); I.c.restore()
    im = L.a[..., :3].astype(np.float32) / 255; q = cv2.GaussianBlur(I.a[..., :3].astype(np.float32) / 255, (0, 0), 8.5); fog = cv2.resize(field(1024, 2.6, 71)[:140, :1024], (w, 560), interpolation=cv2.INTER_CUBIC)[..., None]; q = q * (.78 + .36 * fog); m = cv2.GaussianBlur(M.a[..., :1].astype(np.float32) / 255, (0, 0), 1.1)[..., None]
    return im * (1 - m) + q * m
def train(t, d):
    """A lit train passing in the dark. For a moment one window is nearly still."""
    T_ = train_tex(); c = d * .5; x_c = 12 * 330 + 36 + 129; u = t - c; v0, vm = 1900., 95.; w = .95; pos = x_c + vm * u + (v0 - vm) * (math.copysign(max(0, abs(u) - w), u) + math.copysign(min(abs(u), w) ** 3 / (3 * w * w), u)); sp = vm + (v0 - vm) * min(1, (abs(u) / w)) ** 2; b = max(1, int(sp / FPS * .55 * 1.35)); im = np.zeros((560, W, 3), np.float32); s = 1.35; x0 = pos - W / 2 / s
    idx = np.float32([[1 / s, 0, x0], [0, 1 / s, 0]]); im = cv2.warpAffine(T_, idx, (W, int(560 * s)), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderValue=0)
    if b > 1: im = cv2.blur(im, (b, 1))
    o = black(.006); y = 118; h = im.shape[0]; h = min(h, H - y); o[y:y + h] += cv2.GaussianBlur(im[:h], (0, 0), 1.5); yr = y + int(500 * s); rf = im[:int(500 * s)][::-1]; n = min(H - yr, rf.shape[0])
    if n > 0: q = cv2.GaussianBlur(rf[:n], (0, 0), sigmaX=9, sigmaY=26) * np.linspace(.34, .04, n, dtype=np.float32)[:, None, None]; o[yr:yr + n] = o[yr:yr + n] * .35 + q
    return glow(o, .13, .45) * inout(t, d, .7, .9)

def closing(t, d, hold, free, shut):
    """Swings to within a hand's width, is held there, and is let go. Times are when each happens."""
    from render_door import ANG
    a = 58 - 43 * ss(-.8, hold, t) - .8 * math.sin(math.pi * lin(hold, free, t)); a = a - a * lin(free, shut, t) ** 1.7 if t > free else a; f = float(np.interp(-a, [-x for x in ANG], range(len(ANG)))); i = int(f); k = f - i; A = _door(i)
    return A if k < .02 or i + 1 >= len(ANG) else A * (1 - k) + _door(i + 1) * k
@functools.lru_cache(4)
def _door(i): d = np.load(f'{EXR}/door/{i:03d}.npz'); im = (d['g_next'].astype(np.float32) + d['g_night'].astype(np.float32) * 1.1); return tone(glow(cv2.resize(im, (W, H), interpolation=cv2.INTER_CUBIC), .12), .55)

def under_door(t, d, steps, push=.25, ev=.65):
    """Light under a closed door, and someone crossing it."""
    im = Still('door_light'); a = drift(t, .003); q = im.limit(0, push); p = push * t / d; zo = 1.06 * im.zm / (im.zm - p * (1 - q)); fr = im.frame(dict(night=1.), (a[0], a[1], p * q), zo, ev=ev, raw=True); nx = im.frame(dict(next=1.), (a[0], a[1], p * q), zo, raw=True); xs = np.arange(W, dtype=np.float32); m = np.ones(W, np.float32)
    for (t0, x0, x1, dur) in steps:   # each entry: a pair of feet moving from x0 to x1
        u = (t - t0) / dur
        if 0 < u < 1:
            for ft in (0, 1): st_ = (u * 5 + ft * .5); q = math.floor(st_) + ss(.45, 1., st_ - math.floor(st_)); x = mix(x0, x1, q / 5.); m *= 1 - .93 * np.exp(-((xs - x) / 26.) ** 4)
    return tone(fr + nx * m[None, :, None], ev)

def headlights(t0, dur, warm=1.):
    def f(t, d):
        u = (t - t0) / dur; return dict(lamp=1. * (1 + .02 * fnoise(t * 7)), night=1., win=.8, h0=.75 * math.exp(-((u - .15) / .17) ** 2), h1=1.0 * math.exp(-((u - .5) / .17) ** 2), h2=1.2 * math.exp(-((u - .85) / .16) ** 2))
    return f

# ============================================================ V. Everett, and the end
def field_out(t, d):
    """A field of small lights, and a plume."""
    n, m = 150, 84; yy, xx = np.mgrid[0:m, 0:n]; r = np.random.default_rng(1); x = (xx + .5) / n * W + r.normal(0, 3.4, xx.shape); y = (yy + .5) / m * H + r.normal(0, 3.4, xx.shape); u = (x - W * .24) * .966 + (y - H * .60) * -.259; v = (x - W * .24) * .259 + (y - H * .60) * .966; w = 34 + .20 * np.maximum(u, 0) ** .98; D = np.where(u > -46, np.abs(v) / w, 9) + (np.maximum(u, 0) / 520); at = 1.2 + np.maximum(u, 0) / 235 + r.exponential(.9, xx.shape) * (1 + D); off = np.clip((t - at) / 1.3, 0, 1) * (D < 3.0 + r.normal(0, .35, xx.shape)); a = (.42 + .30 * r.random(xx.shape)) * (1 - .93 * off); im = np.zeros((H, W), np.float32); px, py = np.clip(x, 1, W - 2), np.clip(y, 1, H - 2); ix, iy = px.astype(int), py.astype(int); im[iy, ix] = a; im = cv2.GaussianBlur(im, (0, 0), 1.75) * 19; return (im[..., None] * np.array([1, .84, .62], np.float32)) * inout(t, d, 1.2, .9)
def parallel(t, d):
    """Two lines that run beside each other and never touch."""
    L = Layer(); o = inout(t, d, 1.2, 2.0); k = sss(0, 1, clamp(t / 4.2)); g = 13
    L.line(60, H / 2 - g, 60 + (W - 120) * k, H / 2 - g, INK, .85 * o, 1.8); L.line(60, H / 2 + g, 60 + (W - 120) * k, H / 2 + g, WARMC, .9 * o, 1.8); return L.over(black())
def end_marks(t, d, at, full):
    """The three marks again, one per answer; then the only one that has ever been filled in."""
    L = Layer(); fd = 1 - ss(full - .9, full + .6, t); T3 = ('a direction away', 'out past everything', 'an ordinary morning')
    for i, (a, k) in enumerate(zip(at, (0, 1, 1))): x = W / 2 + (i - 1) * 380; q = ss(a, a + .6, t) * fd; mark(L, k, x, H / 2 - 20, 40, q, lin(a, a + 1.3, t), 1.9); L.text(T3[i], x, H / 2 + 78, 29, 'EBGaramond-400i', INK, ss(a + .3, a + 1.4, t) * .8 * fd, .01)
    k = ss(full + .2, full + 1.6, t); out = 1 - ss(d - 1.2, d - .05, t); L.arc(W / 2, H / 2, 58, -90, 360 * lin(full, full + 2.2, t), INK, .95 * out * k, 2.0); L.circle(W / 2, H / 2, 58, INK, ss(full + 2.0, full + 4.2, t) * out); return L.over(black())
def credits(t, d, blocks):
    L = Layer(); 
    for (t0, t1, lines) in blocks:
        a = inout(t - t0, t1 - t0, .9, .9) if t0 < t < t1 else 0
        if a <= 0: continue
        y = H / 2 - (len(lines) - 1) * 21 + 6
        for s, f, z, al in lines: L.text(s, W / 2, y, z, f, INK, a * al, .03); y += 42
    return L.over(black())

def observer(t, d, look, here, there, sure):
    """An electron in two places. Then you look, and there are two of you, each certain."""
    L = Layer(); o = inout(t, d, 1.2, 1.); xf, xr = W * .44, W * .74; dy = 168; cy = H / 2; k0 = sss(.2, look, t); k1 = sss(look, look + 2.6, t); q = (t - sure) / 3.0; hi = .5 - .5 * math.cos(math.pi * 2 * clamp(q, 0, 1)); up = 1 - .84 * ss(sure, sure + .8, t) * (1 - ss(sure + 2.1, sure + 2.9, t)); dn = 1 - .84 * ss(sure + 2.1, sure + 2.9, t) * (1 - ss(sure + 4.6, sure + 5.6, t))
    L.poly([(150, cy), (150 + (xf - 150) * k0, cy)], INK, .9 * o, 2.0)
    for s_, c, a in ((-1, INK, up), (1, WARMC, dn)):
        if k1 > 0:
            p = [(xf + (xr - 70 - xf) * u, cy + s_ * dy * (u * u * (3 - 2 * u))) for u in np.linspace(0, k1, 60)]; L.poly(p, c, .9 * o * a, 2.0)
            if k1 < 1: L.circle(*p[-1], 4, (1, .97, .92), o)
        g = mix(.42 + .10 * math.sin(t * 2.6), 1., ss(look + 1.9, look + 3., t)); w = mix(13, 4, ss(look + 1.9, look + 3., t)); L.circle(xr, cy + s_ * dy, 9 + w, (.70, .82, 1.), g * .8 * o * a * ss(.4, 1.8, t), blur=w); L.circle(xr, cy + s_ * dy, 5.5, (.92, .96, 1.), ss(look + 1.6, look + 2.8, t) * o * a)
        e = here if s_ < 0 else there; L.text('here' if s_ < 0 else 'there', xr + 40, cy + s_ * dy + 9, 29, 'EBGaramond-400i', c, ss(e, e + 1., t) * o * a * .95, 0, 'l')
    return L.over(black())
def keyf(t, K):
    """Piecewise smooth interpolation through (time, value)."""
    if t <= K[0][0]: return K[0][1]
    for (a, x), (b, y) in zip(K, K[1:]):
        if t <= b: return mix(x, y, sss(a, b, t))
    return K[-1][1]
def cloudmap(t, d, c0, c1, dens, labels=lambda t, d: (0, 1)):
    """The island again, no flight path, and weather moving over it."""
    im = kmap(t, d, lambda t, d: 0., c0, c1, labels=labels, path=0.); D = dens(t, d); h = haze_layer(t * .6 + 40, D, 1)[..., None]; h = cv2.GaussianBlur(h, (0, 0), 3)[..., None]; return im * (1 - h * .9) + h * np.array([.60, .61, .62], np.float32)
def log_quote(im, k, k2):
    """The strike log, set in the haze."""
    if k <= 0: return im
    L = Layer(); L.text("\u201cat no time was the aiming point seen\u201d", W / 2, 196, 46, "EBGaramond-400i", (.02, .02, .025), k, 0); L.text("FLIGHT LOG, 9 AUGUST 1945", W / 2, 246, 18, "Hanken-500", (.03, .03, .035), k2, .18); return L.over(im)
