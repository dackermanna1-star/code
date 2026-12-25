"""A dog, drawn from joints: the outline is a set of smooth tubes along the spine and limbs, and the legs follow the four-beat walk of a real dog.
Everything is in units of its height at the shoulder, facing right; (0, 0) is the ground under the middle of the body."""
import math, functools, numpy as np, skia, cv2
from engine import *
from engine import CLOCK, np_image, LIN
_L = lambda a, b, t: tuple(p + (q - p) * t for p, q in zip(a, b))
def _tube(pts, rad, n=9, cap=True):
    """Smooth outline around a chain of points with a radius at each."""
    P_ = np.array(pts, float); R = np.array(rad, float); m = len(P_); u = np.linspace(0, m - 1, (m - 1) * n + 1); q = np.vstack([2 * P_[0] - P_[1], P_, 2 * P_[-1] - P_[-2]]); r = np.r_[R[0], R, R[-1]]; i = np.minimum(u.astype(int), m - 2); f = (u - i)[:, None]
    def cr(a): p0, p1, p2, p3 = a[i], a[i + 1], a[i + 2], a[i + 3]; return .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f ** 2 + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)
    C = cr(q); W_ = np.maximum(.004, cr(r[:, None])); d = np.gradient(C, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9; N_ = np.stack([-d[:, 1], d[:, 0]], 1); a, b = C + N_ * W_, C - N_ * W_
    def capr(c, d0, w, s): t = np.linspace(-math.pi / 2, math.pi / 2, 9)[1:-1]; e = np.array([d0 * s, [-d0[1], d0[0]]]); return np.array([c + w * (math.cos(k) * e[0] + math.sin(k) * e[1] * s) for k in t])
    return np.vstack([a, capr(C[-1], d[-1], W_[-1], 1)[::-1], b[::-1], capr(C[0], d[0], W_[0], -1)[::-1]])
def _ik(A, D, l1, l2, side):
    dx, dy = D[0] - A[0], D[1] - A[1]; d = min(math.hypot(dx, dy), (l1 + l2) * .9995); d = max(d, abs(l1 - l2) + 1e-4); k = (l1 * l1 - l2 * l2 + d * d) / (2 * d); h = math.sqrt(max(0, l1 * l1 - k * k)); n = math.hypot(dx, dy) + 1e-9; ux, uy = dx / n, dy / n
    return (A[0] + ux * k - uy * h * side, A[1] + uy * k + ux * h * side)
SPINE = ("croup", "loin", "back", "chest", "neck0", "neck1", "skull")
BASE = dict(croup=(-.455, .805), loin=(-.20, .800), back=(.05, .775), chest=(.285, .760), neck0=(.455, .945), neck1=(.555, 1.095), skull=(.665, 1.225), nose=(.945, 1.120), tail0=(-.565, .880), tail1=(-.760, .830), tail2=(-.950, .880), tail3=(-1.070, 1.010), sho=(.375, .690), hip=(-.420, .765))
RAD = dict(croup=.155, loin=.160, back=.198, chest=.248, neck0=.172, neck1=.138, skull=.128)
FORE, HIND = (.215, .270, .190), (.345, .335, .245)          # bone lengths: upper, lower, hand / foot
STRIDE = 1.22                                                  # how far one full stride carries it
def _leg(J, k, hind, toe, ang, top=None):
    """toe: where the pad is. ang: slope of the hand/foot bone from vertical."""
    U, Lw, M = HIND if hind else FORE; A = top or J["hip" if hind else "sho"]; wrist = (toe[0] - .068 - M * math.sin(ang), toe[1] + .045 + M * math.cos(ang)); mid = _ik(A, wrist, U, Lw, 1 if hind else -1); J[k] = (A, mid, wrist, (toe[0] - .068, toe[1] + .032), toe)
def _stand(t=0.0):
    J = dict(BASE); br = .004 * math.sin(t * 1.9); J["chest"] = (J["chest"][0], J["chest"][1] - br)
    _leg(J, "fr", 0, (.420, .026), .03); _leg(J, "fl", 0, (.345, .026), .03); _leg(J, "hr", 1, (-.370, .026), .20); _leg(J, "hl", 1, (-.500, .026), .10); return J
def _walk(ph):
    J = dict(BASE); D = .62; bob = lambda o, a: a * math.cos(2 * (ph - o))
    for k in SPINE[:3] + ("hip", "tail0"): J[k] = (J[k][0], J[k][1] + bob(1.2, .012))
    for k in SPINE[3:] + ("nose", "sho"): J[k] = (J[k][0], J[k][1] + bob(2.6, .012) - .010 - (.045 if k in ("neck1", "skull", "nose") else .02 if k == "neck0" else 0) + (bob(2.9, .012) if k in ("skull", "nose") else 0))
    for k, off, hind in (("hl", 0, 1), ("fl", .25, 0), ("hr", .5, 1), ("fr", .75, 0)):
        u = (ph / (2 * math.pi) - off) % 1; x0 = -.42 if hind else .375; reach = STRIDE * D
        if u < D: q = u / D; x = x0 + reach * (.5 - q); ang = lerp(.42, -.42, q) if not hind else lerp(.40, -.40, q); y = .026 + .035 * smooth(seg(q, .82, 1)); ang -= .30 * smooth(seg(q, .82, 1))
        else:
            q = (u - D) / (1 - D); x = x0 + reach * (-.5 + smooth(q)); lift = math.sin(math.pi * q ** .8); y = .026 + (.085 if hind else .110) * lift + .035 * (1 - q) ** 3; ang = lerp(-.70, .40, smooth(q)) - (.45 if hind else .95) * lift * (1 - q) ** .6
        S_ = J["hip"] if hind else (J["sho"][0] + (x - x0) * .16, J["sho"][1]); _leg(J, k, hind, (x + .02, y), ang, S_)
    for i, k in enumerate(("tail1", "tail2", "tail3")): J[k] = (J[k][0], J[k][1] + .02 * (i + 1) * math.sin(ph - i * .7))
    return J
def _sit(t=0.0):
    br = .004 * math.sin(t * 1.9); J = dict(croup=(-.33, .215), loin=(-.25, .390), back=(-.10, .570), chest=(.06, .735 - br), neck0=(.185, .955), neck1=(.250, 1.110), skull=(.345, 1.250), nose=(.625, 1.160), tail0=(-.44, .115), tail1=(-.64, .060), tail2=(-.85, .058), tail3=(-1.02, .090), sho=(.120, .670), hip=(-.25, .260))
    _leg(J, "fr", 0, (.300, .026), .06, (.200, .650)); _leg(J, "fl", 0, (.225, .026), .06, (.180, .650))
    for k, o in (("hr", .05), ("hl", -.02)): J[k] = ((-.23 + o, .280), (.02 + o, .330), (-.25 + o, .085), (-.05 + o, .050), (.05 + o, .028))
    return J
def _low(t, y, **k):
    br = .008 * math.sin(t * 1.35); J = dict(croup=(-.42, .180), loin=(-.20, .205 + br), back=(.03, .225 + br), chest=(.24, .245 + br), tail0=(-.53, .110), tail1=(-.70, .050), tail2=(-.86, .045), tail3=(-.99, .060), sho=(.28, .190), hip=(-.38, .165)); J.update(k)
    for q, o in (("fr", .06), ("fl", -.01)): J[q] = ((.28 + o, .185), (.18 + o, .070), (.42 + o, .050), (.60 + o, .034), (.68 + o, .026))
    for q, o in (("hr", .04), ("hl", -.02)): J[q] = ((-.37 + o, .190), (-.12 + o, .190), (-.36 + o, .055), (-.17 + o, .038), (-.07 + o, .026))
    return J
def _lie(t=0.0): return _low(t, 0, neck0=(.395, .445), neck1=(.465, .590), skull=(.560, .725), nose=(.840, .650))
def _sleep(t=0.0): return _low(t, 0, chest=(.24, .220), neck0=(.420, .245), neck1=(.520, .215), skull=(.655, .185), nose=(.935, .105))
def joints(pose, ph=0.0, t=0.0): return _walk(ph) if pose == "walk" else {"stand": _stand, "sit": _sit, "lie": _lie, "sleep": _sleep}[pose](t)
def blend(A, B, u): return {k: (_L(A[k], B[k], u) if not isinstance(A[k][0], tuple) else tuple(_L(p, q, u) for p, q in zip(A[k], B[k]))) for k in A}
def outline(J, wag=0.0, look=0.0, t=0.0):
    """-> (far legs, body, near legs) as lists of outlines"""
    J = dict(J); sk, no, n1 = np.array(J["skull"]), np.array(J["nose"]), np.array(J["neck1"]); c_, s_ = math.cos(look), math.sin(look); rot = lambda v: np.array([v[0] * c_ - v[1] * s_, v[0] * s_ + v[1] * c_]); sk2 = n1 + rot(sk - n1); no2 = sk2 + rot(no - sk); J["skull"], J["nose"] = tuple(sk2), tuple(no2)
    d = (no2 - sk2) / np.linalg.norm(no2 - sk2); up = np.array([-d[1], d[0]])
    body = [_tube([J[k] for k in SPINE], [RAD[k] for k in SPINE], 10)]
    body.append(_tube([J["croup"], J["loin"], J["back"]], [.165, .120, .10])); body.append(_tube([sk2 + up * .002, sk2 + d * .100 - up * .014, sk2 + d * .17 - up * .032, no2 - up * .010], [.122, .100, .072, .052], 8))
    body.append(_tube([no2 + up * .022 - d * .012, no2 + up * .024 + d * .014], [.026, .022], 4))                                      # nose
    body.append(_tube([J["chest"], _L(J["chest"], J["neck0"], .55), J["neck0"]], [.235, .195, .165], 8))
    ci = lambda p, q: np.stack([p[0] + q * np.cos(np.linspace(0, 2 * math.pi, 24, False)), p[1] + q * np.sin(np.linspace(0, 2 * math.pi, 24, False))], 1); w_ = _L(J["back"], J["neck0"], .5); body.append(ci((w_[0], w_[1] + .012), .128))      # withers
    low = seg(.55, J["loin"][1], J["loin"][1] + .15); body += [ci((J["hip"][0] + .13, .17), .135 * low)] if low > .3 and J["hip"][1] < .5 else []      # folded thigh
    e0 = sk2 + up * .070 - d * .050; body.append(np.array([e0 + up * .035 + d * .030, e0 + up * .075 - d * .035, e0 + up * .055 - d * .110, e0 - up * .045 - d * .150, e0 - up * .100 - d * .105, e0 - up * .030 - d * .010]))     # a folded ear
    T0 = np.array(J["tail0"]); tl = [np.array(J["croup"]) * .35 + T0 * .65, T0] + [T0 + (np.array(J[k]) - T0) + np.array([.0, wag * w]) for k, w in (("tail1", .02), ("tail2", .07), ("tail3", .13))]; body.append(_tube(tl, [.080, .060, .056, .054, .022], 9))
    leg = lambda k, hind: _tube(J[k], (.160, .096, .043, .036, .032) if hind else (.130, .080, .045, .037, .032), 8)
    return [leg("hr", 1), leg("fr", 0)], body, [leg("hl", 1), leg("fl", 0)]
def gait(dist, h): return dist * 2 * math.pi / (STRIDE * h)     # stride phase for a distance in pixels, so the paws do not slide
def dog(c, x, y, h, col=(.05, .06, .07), a=1.0, pose="stand", ph=0.0, face=1, pose2=None, k2=0.0, wag=0.0, look=0.0, light=None, far=None, form=.5):
    """(x, y): ground under the body. h: height at the shoulder. wag: 0..1. look: lifts the head (radians). light as for person()."""
    if a <= .003: return
    t = CLOCK[0]; J = joints(pose, ph, t)
    if pose2 and k2 > 0: J = blend(J, joints(pose2, ph, t), k2)
    F, B, N_ = outline(J, wag * math.sin(t * 15), look + .02 * math.sin(t * .7), t); far = far or mix(col, (0, 0, 0), .22)
    m = c.getTotalMatrix(); s = max(.2, math.hypot(m.getScaleX(), m.getSkewY())); px = h * s; pad = 6; x0, y1 = -1.42, 1.62; ww, hh = int(2.84 * px) + 2 * pad, int(1.72 * px) + 2 * pad; ox, oy = -x0 * px + pad, y1 * px + pad
    def raster(L):
        M = np.zeros((hh * 2, ww * 2), np.uint8)
        for q in L: p = np.stack([(q[:, 0] * face * px + ox) * 2, (oy - q[:, 1] * px) * 2], 1); cv2.fillPoly(M, [np.round(p * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
        sg = max(.6, px * .016); M = cv2.GaussianBlur(M.astype(np.float32) / 255, (0, 0), sg); M = np.clip((M - .5) * sg * 2.2 + .5, 0, 1); return cv2.resize(M, (ww, hh), interpolation=cv2.INTER_AREA)       # joints melt into each other
    fm, bm = raster(F), raster(B + N_); im = np.zeros((hh, ww, 4), np.float32); al = np.maximum(fm, bm); H_ = cv2.GaussianBlur(bm, (0, 0), px * .075) + .5 * cv2.GaussianBlur(bm, (0, 0), px * .022); gx = -cv2.Sobel(H_, cv2.CV_32F, 1, 0, ksize=3) * px * .030; gy = -cv2.Sobel(H_, cv2.CV_32F, 0, 1, ksize=3) * px * .030
    sh = 1 - .22 * form + form * np.clip(-gy, -.5, .5) * .35
    for k in range(3): im[..., k] = (col[k] * bm + far[k] * fm * (1 - bm)) * np.where(bm > 0, sh, 1)
    if light:
        ly, lx = np.mgrid[0:hh, 0:ww].astype(np.float32); dx = (light[0] - x) * s + ox - lx; dy = (light[1] - y) * s + oy - ly; d = np.sqrt(dx * dx + dy * dy) + 1e-3; fall = light[3] / (1 + (d / (light[2] * s * .42)) ** 2); lam = np.maximum(0, (gx * dx + gy * dy) / d + .12) ** 1.3 * fall * bm + .10 * fall * fm * (1 - bm)
        for k, w in enumerate((1.0, .50, .20)): im[..., k] += lam * w * .62
    im[..., 3] = al; np.minimum(im[..., :3], al[..., None], out=im[..., :3]); im *= a; c.save(); c.translate(x, y); c.scale(1 / s, 1 / s); c.drawImageRect(np_image(im), skia.Rect.MakeXYWH(-ox, -oy, ww, hh), LIN); c.restore()
