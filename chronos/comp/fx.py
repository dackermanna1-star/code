"""Five passages through time.  Each keeps the viewer's head and watch in place while the world itself is replaced, in depth, around them.
All functions: (p 0..1, tau s, A, B, ctx) -> HDR rgb (display-exposed linear).  A/B: objects with rgb, z (distance-like depth), cam, wet; ctx: watch centre px, time, frame."""
from core import *
import glob
Wd, Hd = TL.W, TL.H; yy, xx = np.mgrid[0:Hd, 0:Wd].astype(np.float32)
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def noise(sx, sy, ox, oy, t, o=4): q = np.empty((Hd, Wd), np.float32); L.noise2(A(q), Wd, Hd, F(sx), F(sy), F(ox), F(oy), F(t), o); return q
def warp(x, dx, dy, disp=.0): o = np.empty_like(x); L.warp(A(np.ascontiguousarray(x, np.float32)), A(o), Wd, Hd, A(np.ascontiguousarray(dx, np.float32)), A(np.ascontiguousarray(dy, np.float32)), F(disp)); return o
def zoomblur(x, c, k, n=17):
    """radial motion streak toward c (k: fraction)"""
    if k < .004: return x
    h = cv2.resize(x, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA); s = np.zeros_like(h); cx, cy = c[0] / 2, c[1] / 2
    for i in range(n): f = 1 + k * i / (n - 1); s += cv2.warpAffine(h, np.array([[f, 0, cx * (1 - f)], [0, f, cy * (1 - f)]], np.float32), (h.shape[1], h.shape[0]), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    b = cv2.resize(s / n, (Wd, Hd)); w = min(1., k * 12); return x * (1 - w) + b * w
def vblur(x, k): k = int(k); return x if k < 2 else cv2.blur(x, (1, k | 1), borderType=cv2.BORDER_REFLECT)
def lum(x): return x @ np.array([.2126, .7152, .0722], np.float32)
def polar(c): dx, dy = xx - c[0], yy - c[1]; r = np.sqrt(dx * dx + dy * dy) + 1e-3; return dx / r, dy / r, r
def days(tau, f0, f1, T):
    """time-lapse daylight: accelerating day/night beat that fuses into twilight, as it would at thousands of days a second"""
    ph = 2 * math.pi * (f0 * tau + (f1 - f0) * tau * tau / 2 / T); a = float(sm(0, .7, tau)) * (1 - .55 * float(sm(.45 * T, .9 * T, tau))); fq = f0 + (f1 - f0) * tau / T; s = .5 + .5 * math.sin(ph) / (1 + (fq / 2.1) ** 4); k = 1 - a * (1 - s) * .80; warm = math.exp(-((s - .35) / .18) ** 2) * a; return np.array([k * (1 + .35 * warm), k * (1 + .02 * warm), k * (1 - .18 * warm) + .035 * a * (1 - s)], np.float32)
# ------------------------------------------------------------------ 1  the lens: space bends outward from the wrist, the far side is already Florida
def t_lens(p, tau, A_, B_, ctx):
    c = ctx['c']; ux, uy, r = polar(c); n = noise(.0032, .0032, 3, 7, tau * .5, 4) - .5; rho = 350 * float(sm(.03, .19, p)) + 1450 * float(sm(.16, .88, p)) ** 1.45 + 40 * math.sin(tau * 9) * (1 - p) * float(sm(.05, .15, p)); edge = r - rho - n * (70 + 120 * p); a = A_.rgb * days(tau, 1.2, 15, 5.); a = zoomblur(a, c, .10 * float(sm(0, .5, p)))
    w = 90 + 60 * p; bend = np.exp(-np.maximum(edge, 0) / (w * 2.2)) * (edge > 0); pre = 16 * math.exp(-tau * 1.1) * np.sin(r * .028 - tau * 17) * np.exp(-r / 900.) * float(sm(0, .08, p)); out = warp(a, -ux * (bend * (w * 1.9) + pre), -uy * (bend * (w * 1.9) + pre), .05)
    if rho > 2:
        q = np.clip(-edge / max(60., rho * .62), 0, 1); lens = (1 - q) ** 2.2 * max(0, 1 - p * .9) * min(rho, 520.) * .85; rb = np.minimum(np.where(ux > 0, Wd - 1 - xx, xx) / np.maximum(np.abs(ux), 1e-4), np.where(uy > 0, Hd - 1 - yy, yy) / np.maximum(np.abs(uy), 1e-4)) * .93 + .01; lens = rb * (1 - np.exp(-lens / rb)); b = warp(zoomblur(B_.rgb, c, .12 * (1 - float(sm(.5, .95, p)))), ux * lens, uy * lens, .07); m = sm(3., -9., edge)[..., None]; out = out * (1 - m) + b * m
    f2 = noise(.012, .012, 1, 2, tau * 1.6, 3); k = 1 - float(sm(.72, .95, p)); rim = np.exp(-(edge / 7.) ** 2) * 1.5 + np.exp(-np.abs(edge) / 42.) * .42 * (.3 + 1.4 * f2); ring = rim * k * float(sm(.07, .16, p)); col = np.array([.62, .88, 1.15], np.float32) * (1 - p) + np.array([1.25, .92, .55], np.float32) * p; return out + ring[..., None] * col * 1.5
# ------------------------------------------------------------------ 2  the shaft: 400 million years of rock falls upward past the viewer
_st = {}
LAY = [('brown_mud_02', (1, .95, .8), .45, .35), ('coral_mud_01', (1.25, 1.12, .92), .12, .9), ('cliff_side', (1.25, 1.15, 1.0), .5, 1.6), ('dry_riverbed_rock', (.92, .78, .62), .35, .8), ('red_sandstone_pavement', (1.15, .72, .5), 1., 1.2), ('dark_rock', (.45, .45, .5), .5, .45), ('rock_face_03', (1.15, .92, .74), .5, 1.7), ('dry_riverbed_rock', (1.0, .92, .8), .7, 1.0), ('dark_rock', (.35, .36, .40), .3, .30), ('rock_boulder_dry', (1.05, .85, .7), .5, 1.3), ('red_sandstone_pavement', (.95, .5, .35), 1.1, .9), ('rock_face_03', (.62, .66, .68), .4, 1.5)]
def strata():
    """360-degree scroll of bedded rock, 4096 px round x 8192 px deep (about 26 m), built from scanned CC0 surfaces"""
    if 'S' in _st: return _st['S']
    fn = f'{SP}/strata.npy'
    if os.path.exists(fn): _st['S'] = np.load(fn); return _st['S']
    W, H = 4096, 8192; r = np.random.default_rng(12); out = np.zeros((H, W, 3), np.float32); px = W / (2 * np.pi * 2.0); x = np.arange(W); und = sum(a * np.sin(2 * np.pi * k * x / W + ph) for k, a, ph in ((1, 40, .3), (2, 26, 1.7), (5, 9, 2.2), (11, 4, 4.), (23, 2, 1.))); Y = np.arange(H)[:, None] + und[None]; y = 0.; i = 0
    while y < H + 300:
        tid, tint, sat, th = LAY[i % len(LAY)]; h = th * px * r.uniform(.6, 1.4); T = cv2.imread(f'{SP}/assets/tex/{tid}/diff.jpg')[..., ::-1].astype(np.float32) / 255; T = T ** 2.2; T = cv2.resize(T, (1024, 1024), interpolation=cv2.INTER_AREA); dp = cv2.resize(cv2.imread(f'{SP}/assets/tex/{tid}/disp.jpg', 0).astype(np.float32) / 255, (1024, 1024), interpolation=cv2.INTER_AREA); g = np.clip(1 + (dp - np.roll(dp, 5, 0)) * 7, .25, 2.2)[..., None]; l = T.mean(-1, keepdims=True); T[..., 1] = np.minimum(T[..., 1], T[..., 0] * .93); T[..., 2] = np.minimum(T[..., 2], T[..., 1] * 1.05); T = (l + (T - l) * sat) * np.array(tint, np.float32) * g; T = T / (T.mean() + 1e-4) * (.06 + .16 * np.mean(tint) ** 2)
        r0, r1 = int(max(0, y - 190)), int(min(H, y + h + 190)); Yl = Y[r0:r1]; sub = out[r0:r1]; m = (Yl >= y) & (Yl < y + h); yy_, xx_ = np.where(m); oy = int(r.integers(0, 1024)); yl = Yl[yy_, xx_]; sub[yy_, xx_] = T[(yl.astype(int) + oy) % 1024, (xx_ + oy * 3) % 1024] * (1 + .16 * np.sin(yl / r.uniform(5, 14) + np.sin(xx_ * 2 * np.pi / W * 7) * 1.5))[:, None]; sub *= (1 - .65 * np.exp(-((Yl - y) / 5.) ** 2))[..., None]; y += h; i += 1
    _st['S'] = out.astype(np.float32); np.save(fn, _st['S']); return _st['S']
def t_shaft(p, tau, A_, B_, ctx):
    S_ = strata(); H, W = S_.shape[:2]; cam = ctx['cam']; d = dirs(cam); hd = np.hypot(d[..., 0], d[..., 1]) + 1e-4; az = np.arctan2(-d[..., 0], d[..., 1]); R0 = 2.6; rk = noise(.0045, .0030, 2, 0, .3, 5) - .5; R = R0 * (1 + .12 * np.sin(az * 3 + 1.) + .07 * np.sin(az * 7) + .03 * np.sin(az * 17 + 2)); el = d[..., 2] / hd; ppm = W / (2 * np.pi * 2.0); T = 5.
    def fall(t_): q = np.clip((t_ - .45) / (T - .7), 0, 1); return 46. * (q ** 2.0) * (1 - .45 * q ** 3)
    z0 = fall(tau); v = (fall(tau + .02) - fall(tau - .02)) / .04; vv = (z0 - el * R) * ppm; uu = (az / (2 * np.pi) + .5) * W; sp = abs(v) / 24. * .26 * ppm; key = int(round(math.log2(max(1, sp)) * 2)); blur = _st.get(('b', key))
    if blur is None: blur = cv2.blur(S_, (1, max(1, int(2 ** (key / 2)))), borderType=cv2.BORDER_REFLECT) if key > 1 else S_; [_st.pop(k) for k in [k for k in _st if isinstance(k, tuple)][:-1]]; _st[('b', key)] = blur
    vm = np.mod(vv, H * 2); vm = np.where(vm > H - 1, 2 * H - 2 - vm, vm); wall = cv2.remap(blur, np.clip(uu, 0, W - 2).astype(np.float32), np.clip(vm, 0, H - 1).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    rib = .62 + .38 * np.sin(az * 7 + .8) * np.sin(az * 3 + .2) + .25 * np.sin(az * 17 + 3.2); dist = np.sqrt(1 + el * el) * R; n = noise(.0035, .0012, 0, tau * 2.4, tau, 4); wx, wy = ctx['c']; lampd = np.exp(-(((xx - wx) / 900) ** 2 + ((yy - wy) / 620) ** 2)); arm = 1 - float(sm(.55, .74, p)); lo, hi = float(sm(.50, .93, p)), 1 - float(sm(.10, .42, p))
    li = (lampd * arm * .95 + .11)[..., None] * np.array([.70, .95, 1.15], np.float32) + (np.exp(np.clip((el - .55) * 2.6, -7, 1.2)) * hi * .9)[..., None] * np.array([1.2, 1.2, 1.05], np.float32) + (np.exp(np.clip(-(el + .62) * 2.3, -7, 1.5)) * (.05 + 1.25 * lo ** 2))[..., None] * np.array([1.05, 1.15, 1.2], np.float32); wall = wall * li * np.clip(rib, .25, 1.3)[..., None] * (.75 + .5 * n[..., None]) * 3.1
    dust = np.maximum(noise(.030, .0030, 5, -tau * 7 * (1 + 2 * p), tau * .3, 4) - .60, 0) * 3. * min(1., v / 12); wall += dust[..., None] * li * np.array([.9, .78, .62], np.float32) * .55
    jag = (noise(.0035, .0035, 1, 1, .5, 6) - .5) * 260; out = wall
    if p < .46:        # the ground gives way: the surface world is drawn up past the eye, trailing roots and soil
        a = A_.rgb * days(tau, 1.0, 9., 5.); lift = Hd * 1.75 * float(sm(.06, .40, p)) ** 2.1; ea = yy + jag - (Hd * 1.16 - lift); ah = vblur(warp(a, 0 * xx, lift * .80 * (.25 + .75 * np.clip(yy / Hd, 0, 1))), lift * .045); soil = noise(.02, .009, 3, lift * .004, .2, 5); th = 60 + 110 * soil; mA = sm(10, -14, ea)[..., None]; mS = (sm(-16, 6, ea) * sm(th + 46, th - 20, ea))[..., None]; scol = np.array([.075, .052, .034], np.float32) * (.5 + 1.5 * soil[..., None]) * (li * 1.6 + .25); scol = vblur(scol, lift * .03); out = wall * (1 - .8 * np.exp(-np.maximum(ea - th, 0) / 120.))[..., None]; out = out * (1 - mS) + scol * mS; out = out * (1 - mA) + ah * (1 - .45 * np.exp(np.minimum(ea, 0) / 60.))[..., None] * mA
    if p > .58:        # daylight from below: the floor of the shaft opens into the older world
        q = float(sm(.60, .985, p)); jg = (noise(.0032, .0032, 9, 4, 1.5, 6) - .5) * 330; rise = Hd * 1.42 * q ** 1.15; eb = (Hd * 1.16 - rise) - yy + jg; sh = (1 - q) ** 1.6 * Hd * .55; b = vblur(warp(B_.rgb, 0 * xx, -sh * np.ones_like(xx)), sh * .09 + 1); mB = sm(34, -44, eb)[..., None]; rim = np.exp(-np.maximum(eb, 0) / (70. + 60 * q)) * .9; lit = wall * (1 + 2.2 * rim[..., None]) + rim[..., None] * np.array([.30, .36, .40], np.float32) * (1 - q * .7); hz = np.exp(-np.abs(eb) / 70.)[..., None] * (1 - q); out = lit * (1 - mB) + b * mB; out = out * (1 - .5 * hz) + np.array([.62, .68, .70], np.float32) * .5 * hz
    return out
# ------------------------------------------------------------------ 3  the long exposure: suns become a band, stars become rings, the sea steams away
_sk = {}
def stars(cam, e1, e2, pole, ang, span, gain):
    """real point sources: each star is an anti-aliased arc about the celestial pole, as long as the exposure"""
    if 'n' not in _sk: r = np.random.default_rng(4); n = 5200; _sk['n'] = (r.uniform(0, 2 * np.pi, n), np.arccos(r.uniform(-1, 1, n)), (r.pareto(1.35, n).clip(0, 30) * .30 + .10), r.uniform(-1, 1, n))
    ph, th, m, T = _sk['n']; k = int(np.clip(span * 14, 2, 26)); im = [np.zeros((Hd, Wd), np.uint8) for _ in range(3)]; R = np.array(cam.R[:]).reshape(3, 3); q = ph[:, None] + ang - np.linspace(0, span, k)[None]; st_, ct = np.sin(th)[:, None], np.cos(th)[:, None]; D = (st_ * np.cos(q))[..., None] * e1 + (st_ * np.sin(q))[..., None] * e2 + np.broadcast_to(ct[..., None], (*q.shape, 1)) * pole; C_ = D @ R; z = -C_[..., 2]; X = Wd / 2 + cam.fx * C_[..., 0] / np.maximum(z, 1e-3); Y = Hd / 2 - cam.fx * C_[..., 1] / np.maximum(z, 1e-3); ok = (z > .15).all(1) & (X.max(1) > -50) & (X.min(1) < Wd + 50) & (Y.max(1) > -50) & (Y.min(1) < Hd + 50); P = np.round(np.stack([X, Y], -1) * 16).astype(np.int32)
    for i in np.where(ok)[0]:
        b = min(1., m[i] * gain); w = 1 if m[i] < 1.2 else 2
        for c, f in zip(range(3), (1 + .22 * T[i], 1., 1 - .22 * T[i])): cv2.polylines(im[c], [P[i]], False, int(min(255, 215 * b * f)), w, cv2.LINE_AA, 4)
    x = np.stack(im, -1).astype(np.float32) / 255; return x ** 1.5 * 2.2
def t_stars(p, tau, A_, B_, ctx):
    T = 6.; cam = A_.cam; d = dirs(cam); pole = np.array([.78, .10, .62]); pole /= np.linalg.norm(pole); e1 = np.cross(pole, [0, 0, 1.]); e1 /= np.linalg.norm(e1); e2 = np.cross(pole, e1); ct = d @ pole.astype(np.float32); ph = np.arctan2(d @ e2.astype(np.float32), d @ e1.astype(np.float32)); th = np.arccos(np.clip(ct, -1, 1)); span = .004 + 1.1 * float(sm(.05, .62, p)) ** 2; ang = .10 * tau + .55 * tau ** 2.1; sky = stars(cam, e1, e2, pole, ang, span, 1. - .45 * float(sm(.3, .6, p)))
    dec = math.radians(90 + 21 * math.sin(tau * 2.6)); band = np.exp(-(np.degrees(th - dec) / 1.3) ** 2) * 5. + np.exp(-np.abs(np.degrees(th - dec)) / 9.) * .55; gr = float(sm(.15, .7, p)); sunc = np.array([1.25, 1.05 - .15 * gr, .78 - .28 * gr], np.float32); day = np.array([.22, .36, .62], np.float32) * (1 - gr) + np.array([.72, .44, .24], np.float32) * gr
    k0 = float(sm(.03, .22, p)); skm = sm(8e3, 2.5e4, np.minimum(A_.z, 1e5)) * k0; D = days(tau, 1.0, 13., T); new = sky + band[..., None] * sunc * float(sm(.12, .35, p)) + day * (.10 + .95 * gr); a = A_.rgb * D; a = a * (1 - skm[..., None]) + new * skm[..., None]
    land = (1 - skm); age = float(sm(.18, .58, p)); l = lum(a)[..., None]; a = np.where(land[..., None] > .5, a * (1 - age * .75) + l * np.array([1.35, .86, .58], np.float32) * age * .85, a)                       # everything green goes; the ground oxidises
    sx = (noise(.010, .014, 3, tau * 5., tau, 3) - .5) * 26 * float(sm(.2, .55, p)) * (1 - float(sm(.8, 1., p))); a = warp(a, sx, sx * .5, .03); hz = Hd / 2 + cam.fx * math.tan(math.asin(float(np.clip(-np.array(cam.R[:])[8], -1, 1)))); up_ = (yy - hz) / Hd                # vapour: lifts off the water first, then fills the sky
    s1, s2 = noise(.0016, .0030, tau * .35, tau * 1.5, tau * .35, 6), noise(.0048, .0090, -tau * .5, tau * 3.2, tau * .6, 5); g_ = float(sm(.16, .58, p)); vap = np.clip(1.9 * g_ - .95 + .75 * s1 + .40 * s2 + .9 * np.clip(up_, -.5, .5) * (1 - g_), 0, 1) ** 1.5 * float(sm(.12, .3, p)); vc = (np.array([.78, .80, .80], np.float32) * (1 - g_) + np.array([1.45, 1.05, .72], np.float32) * g_) * (.45 + 1.1 * g_) * (.75 + .55 * s2[..., None]); sund_ = np.exp(-(np.degrees(np.arccos(np.clip(d @ np.array(sund(14, 29 - 16 * (1 - p)), np.float32), -1, 1))) / 9.) ** 2) * g_; a = a * (1 - vap[..., None] * .96) + (vc + sund_[..., None] * np.array([1.5, 1.2, .8], np.float32)) * vap[..., None]
    if p < .5: return a
    b = warp(B_.rgb, sx, sx * .5, .03); rg = np.minimum(B_.z, 2e4); n = noise(.004, .007, 7, tau * 1.4, tau * .4, 5); q = (p - .54) / .40; rev = sm(-.12, .12, q * 1.5 - .22 - .16 * np.log10(1 + rg) / 4.3 * 1.2 - (n - .5) * .9); wht = np.array([1.5, 1.12, .78], np.float32) * (1.55 - .9 * float(sm(.5, .95, p))); veil = np.exp(-max(0, q) * 3.2); base = a * (1 - float(sm(.5, .64, p))) + wht * float(sm(.5, .64, p)); return base * (1 - rev[..., None]) + (b * (1 - veil) + wht * veil) * rev[..., None]
# ------------------------------------------------------------------ 4  the survey: the city is measured out of the air, point by line by surface, as time runs backwards to it
def t_lattice(p, tau, A_, B_, ctx):
    c = ctx['c']; a = A_.rgb; n = noise(.005, .005, tau * .7, 0, tau * .7, 5); z = np.minimum(B_.z, 9e3); P = np.empty((Hd * Wd, 3), np.float32); L.wpos(A(np.ascontiguousarray(z)), C.byref(B_.cam), A(P)); P = P.reshape(Hd, Wd, 3); sky = B_.z > 2e4; r = np.linalg.norm(P - np.array(B_.cam.p[:], np.float32), axis=-1); r = np.where(sky, 1.2e4, r); lr = np.log10(r); front = -.2 + 5.2 * float(sm(.06, .80, p)) ** 1.15; s = front - lr + (n - .5) * .35
    gl = np.where(r < 14, .5, np.where(r < 70, 2., np.where(r < 400, 8., 40.))).astype(np.float32); g = np.zeros((Hd, Wd), np.float32); px = r / B_.cam.fx
    for i in range(3): f = P[..., i] / gl + .01; fr = np.abs(f - np.round(f)) * gl; gx = np.abs(cv2.Sobel(P[..., i], cv2.CV_32F, 1, 0, ksize=3)) + np.abs(cv2.Sobel(P[..., i], cv2.CV_32F, 0, 1, ksize=3)); wd = np.maximum(px * 1.1, gx * .09); g = np.maximum(g, np.exp(-(fr / wd) ** 2) * (gx * .125 < gl * .30))
    lz = np.log(np.minimum(B_.z, 3e4)); ed = np.clip(np.abs(cv2.Laplacian(lz, cv2.CV_32F, ksize=1)) * 7 - .12, 0, 1); ed = np.maximum(ed, cv2.GaussianBlur(ed, (0, 0), 1.0)); g = np.where(sky, 0, g * .55 + ed * 1.2); dots = (np.maximum(noise(.55, .55, 0, 0, 2.5, 1) - .74, 0) * 6).clip(0, 1) * (~sky); stp = np.exp(-((s - .03) / .035) ** 2)
    lit = sm(0., .12, s) * (1 - sm(.55, 1.25, s)); w = sm(.50, 1.15, s); k = 1 - float(sm(.80, .96, p)); w = np.maximum(w, float(sm(.84, .97, p))); cl = np.array([1.25, .78, .34], np.float32) * (1 - p) + np.array([.95, 1.0, .95], np.float32) * p; l = lum(B_.rgb)[..., None]; clay = l * np.array([.95, .90, .82], np.float32); b = clay * (1 - w[..., None]) + B_.rgb * w[..., None]
    dis = sm(.0, .30, s); blow = (noise(.006, .010, -tau * 1.6, 2, tau * .6, 4) - .5) * 120 * float(sm(.05, .5, p)); a = warp(zoomblur(a, c, .16 * float(sm(0, .5, p))), blow, blow * .35, .05) * (1 - .55 * float(sm(.05, .45, p))) * days(tau, .8, 7, 5.)[None, None]; body = a * (1 - dis[..., None] * .86) * (1 - w[..., None]) + b * (w * 1.0 + (1 - w) * .20 * dis)[..., None]; fl = .8 + .4 * noise(.002, .03, 0, tau * 7, tau * 3, 2); return body + ((g * .9 + dots * .55) * lit * k * fl)[..., None] * cl * 1.35 + (stp * k)[..., None] * cl * .9
# ------------------------------------------------------------------ 5  the freeze: crystals race across the eye until the whole field is ice, then it clears
_ic = {}
def crystals():
    """window frost: curved stems throw side branches at 60 degrees, those throw barbs; the film of ice between them closes afterwards.
    Returns arrival time of the front, facet normals and the brightness of the hoar ridges (precomputed, full resolution)"""
    if 'a' in _ic: return _ic['a']
    r = np.random.default_rng(33); seg = []                                                  # x0 y0 x1 y1 t width bright
    def grow(x, y, th, L_, t0, v, cu, lv):
        st = (9., 7., 6.)[lv]; n = int(L_ / st); s_ = 0.
        for i in range(n):
            th += cu * st + r.normal(0, (.012, .03, .05)[lv]); x1, y1 = x + st * math.cos(th), y + st * math.sin(th); s_ += st; seg.append((x, y, x1, y1, t0 + s_ / v, lv, 1 - .5 * s_ / L_)); x, y = x1, y1
            if lv < 2 and -60 < x < Wd + 60 and -60 < y < Hd + 60:
                rem = L_ - s_; tp = min(1., s_ / (L_ * .22)) ** .7
                for sg in (-1, 1):
                    if r.random() < (.92, .80)[lv]: grow(x, y, th + sg * r.normal(1.02, .07), (.46, .30)[lv] * rem * tp * r.uniform(.45, 1.1), t0 + s_ / v, v * (.72, .6)[lv], -sg * (.0016, .003)[lv] * r.uniform(0, 1), lv + 1)
    for _ in range(15): sd = r.choice([-1, 1]); grow(r.uniform(-20, Wd + 20), -10 if sd < 0 else Hd + 10, (math.pi / 2 if sd < 0 else -math.pi / 2) + r.normal(0, .45), r.uniform(300, 680), r.uniform(0, .22), 950., r.normal(0, .0016), 0)
    for _ in range(10): sd = r.choice([-1, 1]); grow(-10 if sd < 0 else Wd + 10, r.uniform(0, Hd), (0 if sd < 0 else math.pi) + r.normal(0, .45), r.uniform(320, 760), r.uniform(0, .22), 950., r.normal(0, .0016), 0)
    for _ in range(6):
        x, y, t0, th = r.uniform(.15, .85) * Wd, r.uniform(.15, .85) * Hd, r.uniform(.30, .55), r.uniform(0, 1)
        for k in range(6): grow(x, y, th + k * math.pi / 3, r.uniform(70, 170), t0, 620., r.normal(0, .0012), 0)
    seg.sort(key=lambda q: -q[4]); a = np.full((Hd, Wd), 9., np.float32); b8 = np.zeros((Hd, Wd), np.uint8)
    for x0, y0, x1, y1, t, lv, b in seg: cv2.line(a, (int(x0), int(y0)), (int(x1), int(y1)), float(t), 1)
    for x0, y0, x1, y1, t, lv, b in sorted(seg, key=lambda q: -q[5]): cv2.line(b8, (int(x0 * 16), int(y0 * 16)), (int(x1 * 16), int(y1 * 16)), int((235, 150, 85)[lv] * (.5 + .5 * b)), (2, 1, 1)[lv], cv2.LINE_AA, 4)
    D, lab = cv2.distanceTransformWithLabels((a > 8).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); lut = np.zeros(lab.max() + 1, np.float32); m = a <= 8; lut[lab[m]] = a[m]; nz = np.empty((Hd, Wd), np.float32); L.noise2(A(nz), Wd, Hd, F(.02), F(.02), F(0), F(0), F(0), 5)
    f = lut[lab] + .035 + np.minimum(D, 80) / 190. + (nz - .5) * .16; a = np.where(m, a, f); a = np.minimum(a, 9) / np.quantile(a, .997); a = cv2.GaussianBlur(a.astype(np.float32), (0, 0), .7)
    h_ = cv2.GaussianBlur(np.minimum(D, 12.).astype(np.float32), (0, 0), 1.3) + 3.5 * nz; fx = cv2.Sobel(h_, cv2.CV_32F, 1, 0, ksize=3) / 8; fy = cv2.Sobel(h_, cv2.CV_32F, 0, 1, ksize=3) / 8; br = b8.astype(np.float32) / 255; br = np.clip(br + .30 * cv2.GaussianBlur(br, (0, 0), 2.2) + .12 * cv2.GaussianBlur(br, (0, 0), 14), 0, 1)
    _ic['a'] = (a, np.clip(fx, -1, 1), np.clip(fy, -1, 1), br); return _ic['a']
def t_freeze(p, tau, A_, B_, ctx):
    c = ctx['c']; a0, fx, fy, br = crystals(); ux, uy, r = polar((Wd * .5, Hd * .46)); g = 1.06 * float(sm(.04, .46, p)) ** .9; fz = sm(0, .035, g - a0); age = np.clip((g - a0) * 3, 0, 1); cold = float(sm(0, .4, p)); a = A_.rgb; l = lum(a)[..., None]; a = (a * (1 - .62 * cold) + l * np.array([.62, .84, 1.12], np.float32) * .62 * cold) * days(tau, .8, 9, 5.)
    sn = noise(.0045, .0022, tau * 6., tau * 1.5, tau * 1.2, 5); sn2 = noise(.03, .008, tau * 30., tau * 6, tau * 2, 3); bl = np.clip(sn * 1.25 - .45 + .75 * float(sm(.18, .5, p)), 0, 1) * float(sm(.1, .4, p)); wh = np.array([.80, .95, 1.10], np.float32) * (.75 + .55 * sn2[..., None]); a = a * (1 - bl[..., None]) + wh * bl[..., None]
    q = float(sm(.52, .98, p)); nb = noise(.006, .006, 2, 9, 1.1, 5); clr = a0 - (1.04 - 1.16 * q) + (r / 1100. - .5) * -.22 + (nb - .5) * .10; open_ = sm(-.02, .05, clr); b = B_.rgb; bs = np.clip(sn * 1.2 - .15 - .9 * float(sm(.5, .98, p)), 0, 1) * .9; b = b * (1 - bs[..., None]) + wh * bs[..., None]
    base = a * (1 - float(sm(.42, .58, p))) + b * float(sm(.42, .58, p)); k = (fz * (1 - open_)); rf = 30 * k * (.6 + .8 * age); ref = warp(base, fx * rf, fy * rf, .10); sh = .5 + .5 * np.clip(fx * .5 - fy * .8, -1, 1); hoar = (br * .90 + .13 * age) * k; frost = np.array([.78, .93, 1.08], np.float32) * (.55 + .8 * sh[..., None]); out = ref * (1 - hoar[..., None] * .80) + frost * (hoar * 1.0)[..., None]
    edge = np.exp(-((g - a0) / .010) ** 2) * (p < .6) * (.06 + .9 * br) + np.exp(-(clr / .035) ** 2) * (1 - q) * (p > .5) * (.05 + .45 * br); return out + edge[..., None] * np.array([.8, 1.05, 1.25], np.float32) * .9
