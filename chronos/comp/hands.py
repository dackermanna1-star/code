"""First-person arms, watch, its display and hologram: composited over any world."""
from core import *
import watchpose as WP, glob
from PIL import Image, ImageDraw, ImageFont
FD = '/usr/share/fonts/opentype/inter/'; MONO = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'
@lru_cache(64)
def font(n, s): return ImageFont.truetype(FD + n + '.otf', s)
L.reprojL.restype = None
NP_ = 16
# ------------------------------------------------------------------ interface state: which year / place, per scene
NOW = 2026
PL = dict(now=(2026, 'NEW YORK', 40.71, -74.01, 'PRESENT DAY'), florida=(-3000, 'FLORIDA PENINSULA', 26.3, -80.9, 'MID-HOLOCENE'), devonian=(-4e8, 'SOUTH AFRICA', -33.5, 23.0, 'EARLY DEVONIAN'), future=(1e9, 'EARTH', 12., 20., 'SPECULATIVE MODEL'), brooklyn=(4250, 'BROOKLYN, NEW YORK', 40.703, -73.994, 'SPECULATIVE MODEL'), iceland=(-20000, 'ICELAND', 64.25, -14.97, 'LAST GLACIAL MAXIMUM'),
  rome=(-44, 'ROME', 41.9, 12.5, 'ROMAN REPUBLIC'), giza=(-2560, 'GIZA', 29.98, 31.13, 'OLD KINGDOM'), chix=(-66.04e6, 'CHICXULUB', 21.3, -89.5, 'END-CRETACEOUS'), kyoto=(1603, 'KYOTO', 35.01, 135.77, 'EDO PERIOD'), angkor=(1180, 'ANGKOR', 13.41, 103.87, 'KHMER EMPIRE'), doggr=(-8500, 'DOGGERLAND', 54.5, 2.5, 'MESOLITHIC'), nil=(None, 'ANYWHERE', 10., 30., 'SELECT DESTINATION'))
ROUTE = dict(intro=['now', 'kyoto', 'giza', 'florida'], florida=['florida', 'chix', 'devonian'], devonian=['devonian', 'now', 'future'], future=['future', 'rome', 'brooklyn'], brooklyn=['brooklyn', 'doggr', 'iceland'], iceland=['iceland', 'angkor'])
TOUR = ['angkor', 'giza', 'chix', 'doggr', 'kyoto', 'rome', 'nil']
def vis(y): d = y - NOW; return math.copysign(math.log10(1 + abs(d)), d)
def unvis(v): return NOW + math.copysign(10 ** abs(v) - 1, v)
def fmt(y):
    """year + calendar, always written out in full"""
    y = 0 if y is None else y; a = abs(y)
    if y == 0: return '\u2014 \u2014 \u2014 \u2014', ''
    if a >= 1e5: s = float('%.4g' % a); return f'{int(s):,}', 'BC' if y < 0 else 'AD'
    return (f'{int(round(a)):,}' if a >= 1e4 else str(int(round(a)))), 'BC' if y < 0 else 'AD'
def state(scene, u):
    """-> dict(year, place a/b mix, lat, lon, geological age for the globe, lock, spin, arm)"""
    R = ROUTE[scene]; W_ = WP.swipes(scene); a, p = TL.CAM[scene]['watch']; i = 0; f = 0.
    for k, (s, e, n) in enumerate(W_):
        if u >= s: i = k; f = float(WP.mj((u - s) / (e - s)))
    if scene == 'iceland' and u > 34.2:                                             # the journey is not over: the watch keeps offering other times and places
        k = (u - 34.2) / .62; j = min(int(k), len(TOUR) - 2); f = float(WP.mj(min(1., (k - j) / .55))) if k < len(TOUR) - 1 else 1.; A_, B_ = PL[TOUR[j]], PL[TOUR[j + 1]]; end = B_[0] is None; yb = NOW if end else B_[0]; v = vis(A_[0]) + (vis(yb) - vis(A_[0])) * f; nm = A_ if f < .5 else B_; dl = (B_[3] - A_[3] + 180) % 360 - 180; return dict(year=(None if end and f > .6 else B_[0] if f > .985 else unvis(v)), v=v, place=nm[1], era=nm[4] if f > .985 or f < .01 or end and f > .6 else 'SCANNING', lat=A_[2] + (B_[2] - A_[2]) * f, lon=A_[3] + dl * f + (max(0, u - 38.2) * 26 if end else 0), clat=nm[2], clon=nm[3], roll=1 - abs(2 * f - 1) if 0 < f < 1 else 0., lock=0., press=0., jump=0., on=1., idx=0)
    extra = R[len(W_) + 1:] if len(R) > len(W_) + 1 else []
    A_, B_ = (PL[R[i]], PL[R[i + 1]]) if u >= W_[0][0] else (PL[R[0]], PL[R[0]]); va, vb = vis(A_[0]), vis(B_[0])
    if abs(vb - va) > 9 or va * vb < 0: pass
    v = va + (vb - va) * f; y = B_[0] if f > .985 else A_[0] if f < .01 else unvis(v)
    la = A_[2] + (B_[2] - A_[2]) * f; dl = (B_[3] - A_[3] + 180) % 360 - 180; lo = A_[3] + dl * f; nm = A_ if f < .5 else B_; lock = WP.mj((u - W_[-1][1] - .15) / .5) if p < 90 else 0.
    return dict(year=y, v=v, place=nm[1], era=nm[4] if f < .01 or f > .985 else 'SCANNING', lat=la, lon=lo, clat=nm[2], clon=nm[3], roll=1 - abs(2 * f - 1) if 0 < f < 1 else 0., lock=float(lock), press=WP.press(scene, u), jump=float(np.clip((u - p) / 1.0, 0, 1)) if p < 90 else 0., on=float(WP.mj((u - a - .55) / .9)), idx=i)
# ------------------------------------------------------------------ drawing
CY = (150, 226, 255); AM = (255, 186, 92); WH = (236, 248, 255)
def track(d, xy, s, f, fill, sp=0, anchor='mm'):
    if not sp: d.text(xy, s, font=f, fill=fill, anchor=anchor); return
    w = sum(d.textlength(c, font=f) + sp for c in s) - sp; x = xy[0] - w / 2
    for c in s: d.text((x, xy[1]), c, font=f, fill=fill, anchor='lm'); x += d.textlength(c, font=f) + sp
def display(S_, t, n=900):
    """dial screen, n px across the 28.7 mm disc"""
    im = Image.new('RGB', (n, n)); d = ImageDraw.Draw(im); c = n / 2; col = tuple(int(a + (b - a) * S_['lock']) for a, b in zip(CY, AM)); dim = tuple(int(q * .36) for q in col); R = n * .472
    for i in range(120): a = math.radians(i * 3 - 90); r0 = R * (.94 if i % 10 else .90); d.line([c + r0 * math.cos(a), c + r0 * math.sin(a), c + R * .965 * math.cos(a), c + R * .965 * math.sin(a)], fill=dim if i % 10 else col, width=2 if i % 10 else 3)
    fr = (S_['v'] + 9.2) / 18.4; a0, a1 = -90, -90 + 180 * (S_['v'] / 9.2); d.arc([c - R * .84, c - R * .84, c + R * .84, c + R * .84], *(sorted((a0, a1))), fill=col, width=9); q = math.radians(a1); d.ellipse([c + R * .84 * math.cos(q) - 11, c + R * .84 * math.sin(q) - 11, c + R * .84 * math.cos(q) + 11, c + R * .84 * math.sin(q) + 11], fill=WH); d.arc([c - R * .84, c - R * .84, c + R * .84, c + R * .84], 0, 360, fill=dim, width=2)
    ys, cal = fmt(S_['year']); L_ = len(ys); fs = 190 if L_ <= 5 else 150 if L_ <= 6 else 100 if L_ <= 11 else 84; jit = S_['roll'] * 5; track(d, (c, c - n * .055 + jit * math.sin(t * 60)), ys, font('Inter-Medium', fs), WH, 2); track(d, (c, c + n * .075), cal, font('Inter-Medium', 62), col, 8); track(d, (c, c - n * .235), 'DESTINATION' if not S_['jump'] else 'DEPARTING', font('Inter-Medium', 27), dim if not S_['jump'] else col, 7)
    pl = S_['place']; track(d, (c, c + n * .175), pl, font('Inter-SemiBold', 44 if len(pl) < 13 else 35), WH, 3); track(d, (c, c + n * .235), f"{abs(S_['clat']):.2f}\u00b0{'N' if S_['clat'] >= 0 else 'S'}  {abs(S_['clon']):.2f}\u00b0{'E' if S_['clon'] >= 0 else 'W'}", font('Inter-Regular', 28), col, 2); track(d, (c, c + n * .295), ('LOCKED' if S_['lock'] > .5 else 'SELECT') if S_['roll'] == 0 else 'SCANNING', font('Inter-SemiBold', 24), col, 7)
    if S_['jump'] > 0: r = R * (.30 + .5 * S_['jump']); d.ellipse([c - r, c - r, c + r, c + r], outline=WH, width=6)
    x = np.asarray(im, np.float32) / 255; yy = np.arange(n)[:, None, None]; x = x * (.93 + .07 * np.sin(yy * .9)) ; g = cv2.GaussianBlur(cv2.resize(x, (n // 4, n // 4), interpolation=cv2.INTER_AREA), (0, 0), 5); return (x ** 1.6) * 1.0 + cv2.resize(g, (n, n)) * .20
def panel(S_, t, w=1500, h=470):
    """floating read-out: year, calendar, place, era"""
    im = Image.new('RGB', (w, h)); d = ImageDraw.Draw(im); col = tuple(int(a + (b - a) * S_['lock']) for a, b in zip(CY, AM)); ys, cal = fmt(S_['year']); f1, f2 = font('Inter-Medium', 210 if len(ys) < 9 else 168 if len(ys) < 12 else 140), font('Inter-Medium', 96 if len(ys) < 9 else 80); w1, w2 = d.textlength(ys, font=f1), d.textlength(cal, font=f2); x0 = (w - w1 - w2 - 34) / 2; d.text((x0, 245), ys, font=f1, fill=WH, anchor='ls'); d.text((x0 + w1 + 34, 245), cal, font=f2, fill=col, anchor='ls'); track(d, (w / 2, 316), S_['place'], font('Inter-SemiBold', 74), WH, 12); track(d, (w / 2, 392), S_['era'], font('Inter-Medium', 40), col, 14)
    hw = 430; d.line([w / 2 - hw, 436, w / 2 + hw, 436], fill=tuple(int(q * .5) for q in col), width=3); xx = w / 2 + hw * np.clip(S_['v'] / 9.2, -1, 1); d.line([w / 2, 428, w / 2, 444], fill=col, width=3); d.rectangle([xx - 7, 424, xx + 7, 448], fill=WH)
    x = np.asarray(im, np.float32) / 255; sc = .86 + .14 * np.sin(np.arange(h)[:, None, None] * 1.25 - t * 5); return x ** 1.3 * sc
GL = None
def globe_lines(age):
    """coast polylines for a given age (Ma); continents drift as the dial turns"""
    global GL
    if GL is None: GL = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'globe.npz')); GL = {int(k[1:]): GL[k] for k in GL}
    k = int(round(np.clip(age, 0, 400) / 20) * 20); return GL[k]
def proj_rig(P, T, Rw, fx, W=TL.W, H=TL.H): q = P @ Rw.T + T; z = -q[:, 2]; return np.c_[W / 2 + fx * q[:, 0] / z - .5, H / 2 - fx * q[:, 1] / z - .5], z
def quad_warp(tex, C4, W=TL.W, H=TL.H):
    h, w = tex.shape[:2]; M = cv2.getPerspectiveTransform(np.float32([[0, 0], [w, 0], [w, h], [0, h]]), np.float32(C4)); return cv2.warpPerspective(tex, M, (W, H), flags=cv2.INTER_AREA if np.linalg.norm(np.array(C4[1]) - C4[0]) < w * .7 else cv2.INTER_LINEAR)
def clean_ids(pt, k3):
    """part ids are averaged at silhouettes: snap every mixed pixel to the nearest pure id around it"""
    q = np.round(pt * 16); pure = (np.abs(pt * 16 - q) < .03) & (cv2.dilate(pt, k3) - cv2.erode(pt, k3) < .002); w = pure.astype(np.float32); ids = (q * w).astype(np.float32); out = ids.copy(); have = pure.copy()
    for _ in range(3): d = cv2.dilate(np.where(have, out + 1, 0).astype(np.float32), k3); n = ~have & (d > 0); out[n] = d[n] - 1; have |= n
    return (out / 16).astype(np.float32)
class Hands:
    def __init__(s, scene): s.n = scene; s.d = f'{SP}/renders/hands/{scene}'; s.c = {}; s.kl = [k for k in range(len(WP.SL)) if os.path.exists(f'{s.d}/Lp{k:02d}.exr')]; s.kr = [k for k in range(5) if os.path.exists(f'{s.d}/Rp{k:02d}.exr')]
    def plate(s, w, k):
        if (w, k) not in s.c:
            rgb, a, z, pt = exr(f'{s.d}/{w}p{k:02d}.exr'); gp = f'{s.d}/{w}g{k:02d}.exr'; z = np.where(z > 50, 1e9, z); k3 = np.ones((3, 3), np.uint8); ze = cv2.erode(z, k3); z = np.ascontiguousarray(np.where((a > .004) & (z > 50), np.where(ze > 50, cv2.erode(ze, k3), ze), z).astype(np.float32)); pt = np.zeros_like(a) if pt is None else clean_ids(pt, k3)
            g = np.zeros_like(rgb)
            if os.path.exists(gp): q = exr(gp)[0]; g = cv2.resize(q, (rgb.shape[1], rgb.shape[0]), interpolation=cv2.INTER_LINEAR)
            pos, R, fov, _ = WP.plate(w, s.n, k); s.c[(w, k)] = (rgb, g, a, z, np.ascontiguousarray(pt.astype(np.float32)), mkcam(pos, R, fov, rgb.shape[1], rgb.shape[0]))
        return s.c[(w, k)]
    def layer(s, w, use, t, R, M, glow, gcol, light=1.):
        C_ = R.T; cam = mkcam(C_ @ (-t), C_, math.radians(WP.FOVREF)); N = TL.W * TL.H; acc = np.zeros((N, 4), np.float32); ws = np.zeros((N, 1), np.float32); zb = np.full(N, 1e9, np.float32); wb = np.zeros(N, np.float32)
        for k, wt in use:
            rgb, g, a, z, pt, pc = s.plate(w, k); col = np.empty((*a.shape, 4), np.float32); col[..., :3] = rgb * light + g * (np.array(gcol, np.float32) * glow) if glow > 0 else rgb * light; col[..., 3] = a; o, zo, wo = np.empty(N * 4, np.float32), np.empty(N, np.float32), np.empty(N, np.float32); M_ = np.ascontiguousarray(M, np.float32); L.reprojL(A(col), A(z), A(pt), C.byref(pc), C.byref(cam), A(M_), NP_, A(o), A(zo), A(wo)); q = wo * wt; acc += o.reshape(-1, 4) * q[:, None]; ws[:, 0] += q; b = q > wb; zb = np.where(b, zo, zb); wb = np.where(b, q, wb)
        out, zb = (acc / np.maximum(ws, 1e-6) * (ws > 1e-5)).reshape(TL.H, TL.W, 4), zb.reshape(TL.H, TL.W)
        # hairline cracks where watch, cuff and glove plates part by a pixel: close them with what lies beside, or the world shines through the arm
        al = out[..., 3]; k5 = np.ones((7, 7), np.uint8); cl = cv2.morphologyEx(al, cv2.MORPH_CLOSE, k5); cr = cl > al + .03
        if cr.any():
            sol = (al > .97).astype(np.float32); n = cv2.boxFilter(sol, -1, (7, 7), normalize=False); f = cv2.boxFilter(out * sol[..., None], -1, (7, 7), normalize=False); cr &= n > 2; out[cr] += (cl - al)[cr][:, None] * f[cr] / n[cr][:, None]; zb = np.where(cr & (zb > 50), cv2.erode(zb, k5), zb)
        return out, zb, cam
    def parts(s, u):
        """moving parts: bezel detents, key travel, gear train.  Rotations wrap at the part's own symmetry so baked light stays true"""
        M = np.tile(np.eye(3, 4), (NP_, 1, 1)); b = WP.bezel(s.n, u); rz = lambda d, c=(0, 0), dz=0.: np.c_[WP.Rz(math.radians(d)), np.array([*c, dz]) - WP.Rz(math.radians(d)) @ np.array([*c, 0.])]; w = lambda d, p: (d + p / 2) % p - p / 2; M[1] = rz(w(b, 30.)); M[2] = np.c_[np.eye(3), [0, 0, -.0009 * WP.press(s.n, u)]]; spin = b * 1.0 + 14 * u + 260 * max(0, u - TL.CAM[s.n]['watch'][1] + .1) ** 1.6
        for pid, r, n, R, th in GEARS: q = math.radians(th); M[pid] = rz(w((-1) ** pid * spin * 24 / n, 72.), (R * math.cos(q) * .965e-3, R * math.sin(q) * .965e-3))
        return M
    def render(s, bg, u, t, gain=1., power=1., light=1.):
        """bg: HDR world frame (already defocused).  Returns composite HDR"""
        if WP.spath(s.n, u) < .02 or not s.kl: return bg
        tr, R, q = WP.live(s.n, u); S_ = state(s.n, u); fx = TL.W / 2 / math.tan(math.radians(WP.FOVREF) / 2); SL = np.array([WP.SL[k] for k in s.kl]); o = np.argsort(np.abs(SL - q))[:3]; d = np.abs(SL[o] - q); wt = np.maximum(1 - d / max(1e-3, d[1] + d[0] + 1e-6), .0) if len(o) > 1 else np.ones(1); use = [(s.kl[i], float(max(w, .01))) for i, w in zip(o, wt)]
        glow = power * S_['on'] * (.75 + .25 * math.sin(t * 2.1) * .2 + 1.6 * S_['roll'] + .8 * S_['lock'] + 3.5 * S_['press'] + 7 * S_['jump'] ** 2); gc = np.array([1., 1., 1.]) * (1 - S_['lock'] * .0); gcol = (gc * (1 - S_['lock']) + np.array([2.3, .95, .30]) * S_['lock']) * (1 - S_['jump']) + np.array([1.6, 1.3, 1.1]) * S_['jump']
        C1, z1, cam = s.layer('L', use, tr, R, s.parts(u), glow, gcol, light); a1 = C1[..., 3:]
        e4, _ = proj_rig(np.c_[.01935 * np.cos(np.linspace(0, 6.283, 90)), .01935 * np.sin(np.linspace(0, 6.283, 90)), np.full(90, -.0030)], tr, R, fx); dm_ = np.zeros((TL.H, TL.W), np.uint8); cv2.fillPoly(dm_, [np.round(e4).astype(np.int32)], 255); ho = (dm_ > 0) & (C1[..., 3] < .97); C1[ho] = C1[ho] + (1 - C1[ho][:, 3:]) * np.array([.030, .029, .028, 1.], np.float32); a1 = C1[..., 3:]      # movement floor glimpsed between turning wheels
        tipw, on = WP.tip(s.n, u); T2, R2, _ = WP.hand_live(s.n, u); hz = on > 0 and len(s.kr) > 0 and -T2[2] > .03
        y0, y1, x0, x1 = bbox(a1[..., 0] > .003)
        if hz:      # occlusion of the watch by the hovering finger: capsule proxy, tight and dark at contact
            c8 = (slice(y0, y1, 2), slice(x0, x1, 2)); z8 = z1[c8]; yy, xx = np.mgrid[y0:y1:2, x0:x1:2].astype(np.float32); P = np.stack([(xx - TL.W / 2 + .5) / fx * z8, -(yy - TL.H / 2 + .5) / fx * z8, -z8], -1); sh = np.zeros(z8.shape, np.float32)
            for (p0, p1, rad, k_) in (((0, 0, .004), (-.014, -.004, .085), .0085, .80), ((-.02, .01, .07), (-.04, .0, .16), .034, .5)):
                a_, b_ = R2 @ np.array(p0) + T2, R2 @ np.array(p1) + T2; ab = b_ - a_; h = np.clip(((P - a_) @ ab) / (ab @ ab), 0, 1); dd = np.linalg.norm(P - a_ - h[..., None] * ab, axis=-1); sh = 1 - (1 - sh) * (1 - k_ * np.clip(rad / np.maximum(dd, rad * .8), 0, 1) ** 2.2)
            sh = np.where(z8 < 50, sh, 0); m = np.ones((TL.H, TL.W), np.float32); m[y0:y1, x0:x1] -= cv2.GaussianBlur(cv2.resize(sh, (x1 - x0, y1 - y0)), (0, 0), 3); C1[..., :3] *= m[..., None]
        out = bg * (1 - a1) + C1[..., :3]; thru = 1 - a1                                  # how much of the world still shows
        # --- screen under the crystal
        r = .01435; c4, _ = proj_rig(np.array([[-r, r, -.0013], [r, r, -.0013], [r, -r, -.0013], [-r, -r, -.0013]]), tr, R, fx); D = quad_warp(display(S_, t), c4); out += D * 2.6 * gain * S_['on'] * a1 * np.array([.80, 1., 1.15], np.float32) * (1 if z1 is not None else 1)
        # key ring and bezel light
        kp, _ = proj_rig(np.array([[*WP.KEY, 0.]]), tr, R, fx); ring = np.zeros((TL.H, TL.W), np.uint8); k2 = np.linspace(0, 2 * np.pi, 60); pr, _ = proj_rig(np.c_[WP.KEY[0] + .00255 * np.cos(k2), WP.KEY[1] + .00255 * np.sin(k2), 0 * k2 - .0004], tr, R, fx); cv2.polylines(ring, [np.round(pr * 16).astype(np.int32)], True, 255, 5, cv2.LINE_AA, 4); pulse = S_['on'] * (.35 + .65 * S_['lock'] * (.6 + .4 * math.sin(t * 6)) + 3 * S_['press'] + 3 * S_['jump']); lc = np.array(AM if S_['lock'] > .5 else CY, np.float32) / 255; add = np.zeros_like(bg); add += (ring.astype(np.float32) / 255)[..., None] * lc * 3.2 * pulse * gain
        pr, _ = proj_rig(np.c_[.02125 * np.cos(k2), .02125 * np.sin(k2), 0 * k2 + .0007], tr, R, fx); ring2 = np.zeros((TL.H, TL.W), np.uint8); cv2.polylines(ring2, [np.round(pr * 16).astype(np.int32)], True, 255, 3, cv2.LINE_AA, 4); add += (ring2.astype(np.float32) / 255)[..., None] * lc * (1.1 * S_['roll'] + .5 * S_['lock'] + 4 * S_['jump']) * gain * S_['on']; out += add * a1
        holo, dimm = s.hologram(S_, t, tr, R, fx); hk_ = S_['on'] * (1 - S_['jump']); sh_ = 1 - dimm[..., None] * .62 * hk_; out = out * sh_ + holo * hk_ * gain; thru = thru * sh_
        if hz:
            kk = sorted(s.kr, key=lambda k: np.linalg.norm(WP.hand_live(s.n, WP.hk(s.n)[k])[0] - T2))[:2]; C2, z2, _ = s.layer('R', [(kk[0], 1.)] + [(k, .25) for k in kk[1:]], T2, R2, np.tile(np.eye(3, 4), (NP_, 1, 1)), glow * .8, gcol, light); a2 = C2[..., 3:]; out = out * (1 - a2) + C2[..., :3]; thru = thru * (1 - a2)
        # shutter: the swing of the forearm blurs the arm, never the world behind it
        h_ = .25 / TL.FPS; c0, _ = proj_rig(np.zeros((1, 3)), *WP.live(s.n, u - h_)[:2], fx); c1, _ = proj_rig(np.zeros((1, 3)), *WP.live(s.n, u + h_)[:2], fx); v = c1[0] - c0[0]; ln = float(np.hypot(*v))
        if ln > 1.5 and np.isfinite(ln):
            n = int(min(ln, 90)) | 1; K = np.zeros((n, n), np.float32); d_ = v / ln * (n - 1) / 2; cv2.line(K, tuple(np.round((n // 2 - d_) * 16).astype(int).tolist()), tuple(np.round((n // 2 + d_) * 16).astype(int).tolist()), 1., 1, cv2.LINE_AA, 4); K = K / K.sum() if K.sum() > 0 else None
            if K is not None: bl_ = lambda q: cv2.filter2D(np.ascontiguousarray(q, np.float32), -1, K, borderType=cv2.BORDER_REPLICATE); tb = bl_(thru); out = bg * (tb[..., None] if tb.ndim == 2 else tb) + bl_(out - bg * thru)
        return out.astype(np.float32)
    def hologram(s, S_, t, tr, R, fx):
        """volumetric globe (coastlines reconstructed for the dialled age) and read-out, hanging over the dial"""
        W, H = TL.W, TL.H; Y_ = S_['year'] or NOW; age = max(0., (NOW - Y_) / 1e6) if Y_ < 0 else 0.; fut = Y_ > 2e6; rg = .0105; gc = np.array([-.0005, .0030, .0230]); la, lo = math.radians(S_['lat']), math.radians(S_['lon']); 
        if age > 30: k = np.clip(age / 400, 0, 1); la, lo = math.radians(S_['lat'] * (1 - k) + k * -62.3), math.radians(S_['lon'] * (1 - k) + k * 172.7)        # where the reconstruction puts South Africa at 400 Ma
        ax_ = lambda a: WP.Rx(a); spin = lo + .0 * t; G = WP.Rx(la * .75 - .12) @ np.array([[0, 1, 0], [0, 0, 1], [1, 0, 0.]]) @ WP.Rz(-spin)                      # globe -> watch axes, pin facing the viewer
        Rt = R.T @ WP.Rx(math.radians(-6)); V = lambda P: (P @ G.T @ Rt.T) * rg + gc; view = R.T @ np.array([0, 0, 1.]); front = lambda P: (P @ G.T @ Rt.T) @ view
        a8, b8 = np.zeros((H, W), np.uint8), np.zeros((H, W), np.uint8)
        def strip(P, w, im0, im1):
            p, _ = proj_rig(V(np.nan_to_num(P)), tr, R, fx); f = front(np.nan_to_num(P)); nn = ~np.isnan(P[:, 0]); q = np.round(p * 16).astype(np.int32); seg = nn[:-1] & nn[1:]; fr = f[:-1] > -.02; F_ = np.stack([q[:-1], q[1:]], 1); cv2.polylines(im0, list(F_[seg & fr]), False, 255, w, cv2.LINE_AA, 4); cv2.polylines(im1, list(F_[seg & ~fr]), False, 255, 1, cv2.LINE_AA, 4)
        g8, h8 = np.zeros((H, W), np.uint8), np.zeros((H, W), np.uint8); th = np.linspace(0, 2 * np.pi, 73)
        for lt in range(-60, 61, 30): q = math.radians(lt); strip(np.c_[math.cos(q) * np.cos(th), math.cos(q) * np.sin(th), 0 * th + math.sin(q)], 1, g8, h8)
        for ln in range(0, 180, 30): q = math.radians(ln); strip(np.c_[np.cos(th) * math.cos(q), np.cos(th) * math.sin(q), np.sin(th)], 1, g8, h8)
        if not fut: strip(globe_lines(age), 2, a8, b8)
        else: r_ = np.random.default_rng(int(t * 3)); X = r_.normal(0, 1, (260, 3)); X /= np.linalg.norm(X, axis=1)[:, None]; p, _ = proj_rig(V(X), tr, R, fx); f = front(X); [cv2.circle(a8 if f[i] > 0 else b8, tuple(np.round(p[i] * 16).astype(int)), 18, 255, -1, cv2.LINE_AA, 4) for i in range(len(X))]        # no defensible continents a billion years out
        pn_ = np.array([[math.cos(la) * math.cos(lo), math.cos(la) * math.sin(lo), math.sin(la)]]); pin8 = np.zeros((H, W), np.uint8)
        if not fut: p0, _ = proj_rig(V(pn_), tr, R, fx); p1, _ = proj_rig(V(pn_ * 1.42), tr, R, fx); cv2.line(pin8, tuple(np.round(p0[0] * 16).astype(int)), tuple(np.round(p1[0] * 16).astype(int)), 255, 2, cv2.LINE_AA, 4); cv2.circle(pin8, tuple(np.round(p0[0] * 16).astype(int)), int(16 * (7 + 9 * ((t * .9) % 1))), int(255 * (1 - (t * .9) % 1)), 2, cv2.LINE_AA, 4); cv2.circle(pin8, tuple(np.round(p0[0] * 16).astype(int)), 16 * 4, 255, -1, cv2.LINE_AA, 4)
        col = np.array(CY, np.float32) / 255 * (1 - S_['lock'] * .55) + np.array(AM, np.float32) / 255 * S_['lock'] * .55; f = lambda a: a.astype(np.float32)[..., None] / 255; I = f(a8) * 1.5 + f(b8) * .30 + f(g8) * .22 + f(h8) * .07; X = I * col + f(pin8) * np.array([1.9, 1.15, .45], np.float32)
        # read-out panel, facing the viewer
        Pc = np.array([0., .0325, .014]); ex, ey = R.T @ np.array([1., 0, 0]), R.T @ np.array([0, 1., 0]); hw = .0355; hh = hw * 470 / 1500; c4, _ = proj_rig(np.array([Pc - ex * hw + ey * hh, Pc + ex * hw + ey * hh, Pc + ex * hw - ey * hh, Pc - ex * hw - ey * hh]), tr, R, fx); tx = quad_warp(panel(S_, t), c4); X = X + tx * np.array([1.35, 1.5, 1.6], np.float32)
        gp, _ = proj_rig(gc[None], tr, R, fx); rad = rg * fx / max(.05, -(R @ gc + tr)[2]); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); r2 = ((xx - gp[0, 0]) ** 2 + (yy - gp[0, 1]) ** 2) / rad ** 2; rim = np.exp(-((np.sqrt(r2) - 1) / .035) ** 2) * .30 + np.clip(1 - r2, 0, 1) * .05; X = X + rim[..., None] * col; dm = np.exp(-np.maximum(r2 - .8, 0) * 1.6) * .75
        pc = np.array(c4).mean(0); hw_, hh_ = np.linalg.norm(np.array(c4[1]) - c4[0]) / 2, np.linalg.norm(np.array(c4[3]) - c4[0]) / 2; d2 = (np.abs(xx - pc[0]) / (hw_ * 1.02)) ** 2.3 + (np.abs(yy - pc[1] - hh_ * .22) / (hh_ * 1.15)) ** 2; dm = 1 - (1 - dm) * (1 - .86 * np.exp(-d2))          # a soft hollow in the light behind the read-out, without an edge the eye could find
        b4 = cv2.resize(X, (W // 4, H // 4), interpolation=cv2.INTER_AREA); gl = cv2.resize(cv2.GaussianBlur(b4, (0, 0), 3) * .35 + cv2.GaussianBlur(b4, (0, 0), 12) * .30, (W, H)); fl = 1 + .03 * math.sin(t * 47) + .02 * math.sin(t * 91); return (X + gl) * 1.7 * fl, dm
def bbox(m): r, c = np.any(m, 1), np.any(m, 0); r, c = np.where(r)[0], np.where(c)[0]; return (r[0], r[-1] + 1, c[0], c[-1] + 1) if len(r) else (0, 2, 0, 2)
GEARS = [(3, 2.75, 24, 17.7, 126), (4, 1.95, 18, 18.0, 142.5), (5, 2.6, 24, 17.75, 159), (6, 2.0, 18, 18.0, 175.5), (7, 2.5, 22, 17.8, 189), (8, 2.75, 24, 17.7, 313), (9, 2.1, 18, 18.0, 330), (10, 2.55, 22, 17.75, 346.5), (11, 1.9, 16, 18.0, 2), (12, 2.3, 20, 17.9, 16), (13, 2.6, 24, 17.75, 61)]
_pano = {}
def study(u, R, fov, pos=None):
    """present-day study (CC0 HDRI, Poly Haven), seen from the same eye"""
    if 'p' not in _pano: _pano['p'] = cv2.imread(f'{SP}/dl/h8/study.hdr', cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)[..., ::-1].astype(np.float32).copy()
    P = _pano['p']; h, w = P.shape[:2]; cam = mkcam((0, 0, 0), R, fov); d = dirs(cam); a = math.radians(WP.INTRO_ROT); x, y = d[..., 0] * math.cos(a) - d[..., 1] * math.sin(a), d[..., 0] * math.sin(a) + d[..., 1] * math.cos(a); uu = (.5 - np.arctan2(y, x) / (2 * np.pi)) * w - .5; vv = (.5 - np.arcsin(np.clip(d[..., 2], -1, 1)) / np.pi) * h - .5; return cv2.remap(P, uu.astype(np.float32) % w, vv.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP) * 1.1
def defocus(x, R, seed=0):
    if R < .6: return x
    if R > 7: h = cv2.resize(x, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA); o = np.empty_like(h); L.bokeh(A(h), A(o), h.shape[1], h.shape[0], F(R / 2), 64, seed); return cv2.resize(o, (x.shape[1], x.shape[0]), interpolation=cv2.INTER_LINEAR)
    o = np.empty_like(x); L.bokeh(A(np.ascontiguousarray(x)), A(o), x.shape[1], x.shape[0], F(R), 40, seed); return o
