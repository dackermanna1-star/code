"""Seeing in more dimensions: a camera, flat sheets in space, four-dimensional shapes and the slices they leave in our world."""
from kit import *
import numba as nb
PX = 120.0                                                                                      # picture pixels per unit; a sheet of 16 by 9 units is one full frame
class Cam:
    """Looks at a point. pitch 90 is straight down on the flat world, 0 is edge-on. At dist 15 a sheet fills the frame exactly."""
    def __init__(s, pitch=90., yaw=0., dist=15., at=(0, 0, 0), cx=W / 2, cy=H / 2, f=1800.): s.p, s.y, s.d, s.at, s.cx, s.cy, s.f = math.radians(pitch), math.radians(yaw), dist, np.array(at, float), cx, cy, f; c, n = math.cos(s.y), math.sin(s.y); s.R = np.array([[c, 0, n], [0, 1, 0], [-n, 0, c]]); s.up = np.array([0, math.cos(s.p), math.sin(s.p)]); s.fw = np.array([0, -math.sin(s.p), math.cos(s.p)])
    def __call__(s, P_): q = (np.atleast_2d(np.asarray(P_, float)) - s.at) @ s.R.T; z = np.maximum(.05, s.d + q @ s.fw); return s.cx + s.f * q[:, 0] / z, s.cy - s.f * (q @ s.up) / z, z
    def pt(s, x, y, z=0): X, Y, Z = s([(x, y, z)]); return float(X[0]), float(Y[0]), float(Z[0])
def flat(x, y, h=0): return ((x - W / 2) / PX, h, (H / 2 - y) / PX)                              # a point of the picture, h above it
class sheet:
    """with sheet(c, cam): draw an ordinary flat picture; it lands on a plane in space."""
    def __init__(s, c, cam, h=0.): s.c, s.cam, s.h = c, cam, h
    def __enter__(s):
        a = [(0, 0), (W, 0), (W, H), (0, H)]; X, Y, _ = s.cam([flat(x, y, s.h) for x, y in a]); m = skia.Matrix(); m.setPolyToPoly([skia.Point(*map(float, q)) for q in a], [skia.Point(float(x), float(y)) for x, y in zip(X, Y)]); s.c.save(); s.c.concat(m); return s.c
    def __exit__(s, *e): s.c.restore()
def edge(c, cam, h=0., col=INK, a=.5, w=2): X, Y, _ = cam([flat(x, y, h) for x, y in ((0, 0), (W, 0), (W, H), (0, H))]); c.drawPath(poly(list(zip(X.tolist(), Y.tolist())), True), P(col, a, w))
def seg3(c, cam, A, B, col=INK, a=1., w=2.): X, Y, _ = cam([A, B]); c.drawLine(float(X[0]), float(Y[0]), float(X[1]), float(Y[1]), P(col, a, w))
def path3(c, cam, pts, col=INK, a=1., w=2., close=False): X, Y, _ = cam(pts); c.drawPath(poly(list(zip(X.tolist(), Y.tolist())), close), P(col, a, w))
_BE = [(0, 1), (2, 3), (4, 5), (6, 7), (0, 2), (1, 3), (4, 6), (5, 7), (0, 4), (1, 5), (2, 6), (3, 7)]
def box3(c, cam, lo, hi, col=INK, a=.6, w=1.6, fill=0.):
    V = [(x, y, z) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]; X, Y, Z = cam(V)
    if fill: [c.drawPath(poly([(float(X[i]), float(Y[i])) for i in f], True), P(col, fill)) for f in ((0, 1, 3, 2), (4, 5, 7, 6), (0, 1, 5, 4), (2, 3, 7, 6), (0, 2, 6, 4), (1, 3, 7, 5))]
    p = skia.Path(); [(p.moveTo(float(X[i]), float(Y[i])), p.lineTo(float(X[j]), float(Y[j]))) for i, j in _BE]; c.drawPath(p, P(col, a, w))
def cube3(c, cam, ctr, s, col, a=1.):
    """A solid little cube: three visible faces."""
    x, y, z = ctr; V = np.array([(x + i * s, y + j * s, z + k * s) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)], float); X, Y, Z = cam(V); F = [((0, 1, 3, 2), .62), ((4, 5, 7, 6), .62), ((0, 1, 5, 4), .35), ((2, 3, 7, 6), 1.0), ((0, 2, 6, 4), .80), ((1, 3, 7, 5), .80)]
    for f, l in sorted(F, key=lambda q: -Z[list(q[0])].mean())[3:]: c.drawPath(poly([(float(X[i]), float(Y[i])) for i in f], True), P(mix((.02, .024, .03), col, l), a)); c.drawPath(poly([(float(X[i]), float(Y[i])) for i in f], True), P((.02, .024, .03), a * .8, 1.4))

# ------------------------------------------------------------------ four dimensions
_V4 = np.array([[(i >> k & 1) * 2 - 1 for k in range(4)] for i in range(16)], float); _E4 = [(i, i | 1 << k, k) for i in range(16) for k in range(4) if not i >> k & 1]
def rot4(P_, *turns):
    """turns: (axis, axis, angle)"""
    P_ = P_.copy()
    for a, b, q in turns: ca, sa = math.cos(q), math.sin(q); A, B = P_[:, a].copy(), P_[:, b].copy(); P_[:, a], P_[:, b] = ca * A - sa * B, sa * A + ca * B
    return P_
def proj4(P_, d=3.2): k = d / (d - P_[:, 3]); return P_[:, :3] * k[:, None]                          # the shadow it throws into our space
WCOL = lambda w: mix(mix(INK, COLD, clamp(-w)), EMBER, clamp(w))
def tesseract(c, cx, cy, s, t, a=1., ext=(1, 1, 1, 1), w=2.4, spin=.45, wcol=True, dots_=True):
    V = rot4(_V4 * np.array(ext, float), (0, 3, t * spin * (ext[3] > .01)), (1, 2, .35), (0, 2, t * .22 + .5), (1, 3, t * spin * .6 * (ext[3] > .01))); q = proj4(V); cam = Cam(18, 0, 7, cx=cx, cy=cy, f=s * 7); X, Y, Z = cam(q)
    for i, j, k in sorted(_E4, key=lambda e: -(Z[e[0]] + Z[e[1]])):
        if ext[k] < .004: continue
        m = (V[i, 3] + V[j, 3]) / 2; dp = clamp(1.25 - (Z[i] + Z[j] - 11) / 9, .3, 1); c.drawLine(float(X[i]), float(Y[i]), float(X[j]), float(Y[j]), P(WCOL(m * .8) if wcol else INK, a * dp * (.95 if k < 3 or not wcol else .6), w * dp))
    if dots_: [circle(c, float(X[i]), float(Y[i]), 3.6 * clamp(7 / Z[i]), WCOL(V[i, 3] * .8) if wcol else INK, a) for i in range(16)]
@nb.njit(cache=True, fastmath=True)
def _march(n, w0, A, B, rad, k, cr, sr, out):
    L = np.array([-.45, .78, .44])
    def sd(x, y, z):
        d = 9.
        for i in range(len(A)):
            ax, ay, az, aw = A[i]; bx, by, bz, bw = B[i][0] - ax, B[i][1] - ay, B[i][2] - az, B[i][3] - aw; px, py, pz, pw = x - ax, y - ay, z - az, w0 - aw; h = (px * bx + py * by + pz * bz + pw * bw) / (bx * bx + by * by + bz * bz + bw * bw + 1e-9); h = min(1., max(0., h)); qx, qy, qz, qw = px - h * bx, py - h * by, pz - h * bz, pw - h * bw; q = math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw) - rad[i]; e = max(k - abs(d - q), 0.) / k; d = min(d, q) - e * e * k * .25
        return d
    for j in range(n):
        for i in range(n):
            u, v = (i + .5) / n * 3.2 - 1.6, 1.6 - (j + .5) / n * 3.2; z = 1.6; hit = False; near = 9.
            for _ in range(44):
                x, y, zz = u, v * cr - z * sr, v * sr + z * cr; d = sd(x, y, zz)
                if d < near: near = d
                if d < .0025: hit = True; break
                z -= d
                if z < -1.7: break
            if hit:
                e = .003; gx = sd(x + e, y, zz) - sd(x - e, y, zz); gy = sd(x, y + e, zz) - sd(x, y - e, zz); gz = sd(x, y, zz + e) - sd(x, y, zz - e); m = math.sqrt(gx * gx + gy * gy + gz * gz) + 1e-9; gx /= m; gy /= m; gz /= m; vz = gy * -sr + gz * cr; vy = gy * cr + gz * sr
                lam = max(0., gx * L[0] + vy * L[1] + vz * L[2]); fr = (1 - max(0., vz)) ** 2.6; sp = max(0., gx * -.24 + vy * .42 + vz * .88) ** 46; ph = 2.2 * vy + 1.4 * gx + 3 * fr
                for q in range(3): out[j, i, q] = .055 + lam * (.30, .36, .42)[q] + fr * (.55 + .35 * math.sin(ph + q * 1.9)) * (.75, .85, 1.)[q] + sp * .9
                out[j, i, 3] = 1.
            elif near < .03: q = (1 - near / .03) * .5; out[j, i, 0] = q * .5; out[j, i, 1] = q * .6; out[j, i, 2] = q * .7; out[j, i, 3] = q
def _hand():
    tip = [(-.95, .10, .15, .62), (-.52, .72, .0, .20), (-.02, .92, -.05, .0), (.47, .78, .0, .16), (.88, .40, .1, .42)]; A = [q for q in tip]; B = [(x * .52, y * .42 - .12, z, 1.5) for x, y, z, _ in tip]; r = [.165, .150, .155, .148, .130]
    A += [(-.22, -.16, 0, 1.75), (.24, -.16, 0, 1.75), (0, -.30, 0, 1.9)]; B += [(-.20, -.40, 0, 2.6), (.22, -.40, 0, 2.6), (0, -.42, 0, 3.4)]; r += [.42, .40, .40]; return np.array(A, float), np.array(B, float), np.array(r, float)
_HA, _HB, _HR = _hand()
def slice4(c, x, y, size, w0, a=1., tilt=.25, turn=0., n=0, shape=None):
    """What a four-dimensional hand leaves in our space when it reaches in as far as w0 (0: fingertips, 2: the palm)"""
    A, B, R = shape or (_HA, _HB, _HR); A, B = A.copy(), B.copy(); ct, st = math.cos(turn), math.sin(turn)
    for M in (A, B): X, Z = M[:, 0].copy(), M[:, 2].copy(); M[:, 0], M[:, 2] = ct * X + st * Z, -st * X + ct * Z
    n = n or int(min(560, size * OUT())); o = np.zeros((n, n, 4), np.float32); _march(n, w0, A, B, R, .20, math.cos(tilt), math.sin(tilt), o); np.minimum(o[..., :3], o[..., 3:], out=o[..., :3]); o *= a; glow(c, x, y, size * .62, COLD, .16 * a * clamp(w0 / .6)); c.drawImageRect(np_image(o), skia.Rect.MakeXYWH(x - size / 2, y - size / 2, size, size), LIN)
BALL = lambda r=.9: (np.array([[0., 0, 0, 0]]), np.array([[0., 0, 0, .001]]), np.array([r]))
def ball(c, x, y, r, a=1.):
    """a perfect sphere with the same skin"""
    if r > 1.5: slice4(c, x, y, r * 2 * 1.6 / .9, 0., a, shape=BALL(.9), n=int(clamp(r * 3.6 * OUT(), 24, 460)))

# ------------------------------------------------------------------ the flat world
def square(c, x, y, s=46, rot=0., a=1., inside=0., t=0., look=0.):
    with xf(c, x, y, 1, rot):
        r = skia.Rect.MakeXYWH(-s, -s, 2 * s, 2 * s); c.drawRect(r, P(mix(EMBER, (.10, .05, .035), .82 * inside), a)); c.drawRect(r, P(EMBER, a, 3.2)); e = s * .62; circle(c, e, -s * .30 + 0 * look, s * .26, (1, .97, .9), a); circle(c, e + s * .10, -s * .30, s * .12, (.06, .05, .05), a)
        if inside > .01: k = inside * a; b = 1 + .10 * max(0, math.sin(t * 6.2)) ** 6; circle(c, -s * .22, -s * .18, s * .24 * b, (.92, .22, .16), k); c.drawPath(smooth_path([(-s * .6, s * .42), (-s * .3, s * .22), (0, s * .55), (s * .28, s * .24), (s * .55, s * .52), (s * .2, s * .74), (-s * .2, s * .66), (-s * .55, s * .76)]), P(GOLD, k, 3.4)); c.drawLine(-s * .22, -s * .18, s * .5, -s * .30, P((.92, .4, .3), k, 2.2))
_WALLS = [((560, 210), (1360, 210)), ((1360, 210), (1360, 860)), ((560, 860), (560, 210)), ((560, 860), (680, 860)), ((790, 860), (1360, 860)), ((560, 520), (760, 520)), ((880, 520), (1360, 520)), ((960, 210), (960, 390)), ((960, 480), (960, 520)), ((1040, 860), (1040, 650)), ((1040, 560), (1040, 520))]
def house2(c, t, k=1., door=0., goods=0., rooms=0., col=INK):
    """The square's house, drawn as he would: lines are walls."""
    if rooms: [c.drawRect(skia.Rect.MakeLTRB(*r), P(q, .16 * rooms)) for r, q in (((560, 210, 960, 520), COLD), ((960, 210, 1360, 520), EMBER), ((560, 520, 1040, 860), GOLD), ((1040, 520, 1360, 860), COLD))]
    for i, (p, q) in enumerate(_WALLS): u = clamp(k * (len(_WALLS) + 3) - i, 0, 1); c.drawLine(*p, lerp(p[0], q[0], u), lerp(p[1], q[1], u), P(col, 1, 7)) if u > 0 else None
    if k >= 1: c.save(); c.translate(680, 860); c.rotate(78 * (1 - door)); c.drawLine(0, 0, 110, 0, P(EMBER, 1, 7)); c.restore()
    if goods > 0:
        for j, (x, y, w, h) in enumerate(((1250, 235, 90, 62), (1250, 330, 90, 62), (585, 235, 62, 110), (1070, 790, 130, 48), (1230, 790, 110, 48), (585, 560, 62, 90), (880, 235, 62, 70))):
            g = S(goods * 7 - j, 0, 1.4)
            if g > 0: c.drawRect(skia.Rect.MakeXYWH(x, y, w, h), P(col, .85 * g, 3)); [(circle(c, x + w * (.25 + .5 * (i % 2)), y + h * (.3 + .4 * (i // 2)), 7, (EMBER, GOLD, COLD, INK)[(i + j) % 4], g) if (i + j) % 2 else c.drawRect(skia.Rect.MakeXYWH(x + w * (.25 + .5 * (i % 2)) - 7, y + h * (.3 + .4 * (i // 2)) - 7, 14, 14), P((EMBER, GOLD, COLD, INK)[(i * 2 + j) % 4], g))) for i in range(4)]
def paper(c, a=1., grid=.10): c.drawRect(skia.Rect.MakeWH(W, H), P((.060, .068, .084), a)); [c.drawLine(x, 0, x, H, P(INK, grid * a, 1)) for x in range(0, W + 1, 120)] if grid else None; [c.drawLine(0, y, W, y, P(INK, grid * a, 1)) for y in range(0, H + 1, 120)] if grid else None
def finger(c, cam, x, y, tip, r=.42, a=1., part="above", length=9.):
    """A finger pushed through the sheet at picture point (x, y); tip: height of its end (negative: it has gone through)"""
    d = np.array([.34, 1., .22]); d /= np.linalg.norm(d); p0 = np.array(flat(x, y, 0)); T_ = p0 + d * (tip + r); X, Y, Z = cam([T_, T_ + d * length]); s0 = r * cam.f / Z[0]; ux, uy = X[1] - X[0], Y[1] - Y[0]; L_ = math.hypot(ux, uy); ux, uy = ux / L_, uy / L_; nx, ny = -uy, ux; at = lambda u, v: (float(X[0] + (ux * u + nx * v) * s0), float(Y[0] + (uy * u + ny * v) * s0)); g = L_ / s0 / length * r * 1.08; k = (float(Z[0] / Z[1]) - 1) / (length / r)
    side = lambda s_: [at(q * g, s_ * w_ * (1 + k * q)) for q, w_ in ((-.72, .52), (-.30, .88), (.5, 1.0), (1.8, 1.05), (2.6, 1.10), (3.3, 1.13), (4.2, 1.06), (6.5, 1.10), (8.0, 1.22), (9.0, 1.24), (10, 1.18), (14, 1.24), (21, 1.42))]
    pa = smooth_path(side(1)[::-1] + [at(-1.0 * g, 0)] + side(-1)); pc = cam.pt(*p0); c.save()
    if tip < 0:
        ca = max(.25, math.sin(cam.p)); R2 = r * cam.f / pc[2] * 1.3; cut = skia.Path(); cut.addRect(skia.Rect.MakeLTRB(-500, -1900, W + 500, pc[1])); cut.addOval(skia.Rect.MakeLTRB(pc[0] - R2, pc[1] - R2 * ca, pc[0] + R2, pc[1] + R2 * ca)); cut.setFillType(skia.PathFillType.kWinding); c.clipPath(cut, skia.ClipOp.kIntersect if part == "above" else skia.ClipOp.kDifference, True)
    elif part == "below": c.restore(); return
    q0, q1 = at(0, 1.35), at(0, -1.35); c.drawPath(pa, P(shader=lgrad(q0, q1, [(.95, .64, .49), (.80, .49, .36), (.36, .19, .14)], [0, .45, 1]), a=a))
    for q in (3.0, 3.3, 8.2, 8.6): c.drawPath(smooth_path([at(q * g, .75), at((q + .10) * g, 0), at(q * g, -.8)]), P((.42, .22, .16), .45 * a, 1.6))
    c.drawPath(smooth_path([at(-.62 * g, .30), at(-.30 * g, .66), at(.75 * g, .70), at(1.15 * g, .42), at(1.15 * g, -.06), at(.75 * g, -.30), at(-.30 * g, -.26), at(-.62 * g, .02)], True), P((1, .80, .70), .62 * a)); c.restore()

# ------------------------------------------------------------------ cord
def _tref(n=90, eps=.52): q = np.linspace(math.pi - eps, -math.pi + eps, n); p = np.stack([np.sin(q) + 2 * np.sin(2 * q), np.cos(q) - 2 * np.cos(2 * q), -np.sin(3 * q)], 1); p[:, 1] -= p[0, 1]; return p
_TR = _tref()
def smoothed(p, k=9, close=False): e = np.r_[p[-k:], p, p[:k]] if close else np.r_[np.repeat(p[:1], k, 0), p, np.repeat(p[-1:], k, 0)]; w = np.hanning(2 * k + 1)[1:-1]; w /= w.sum(); return np.stack([np.convolve(e[:, j], w, "same")[k:-k] for j in range(p.shape[1])], 1)
def strand(ks, L=16., s=.52, sag=0., ph=0.):
    """A straight cord along x with len(ks) places that are knotted (1) or plain (0). Returns points (x, y, z) and how far each has left our space."""
    out, wv, m = [], [], len(ks); g = L / m
    for i, k in enumerate(ks):
        x0 = -L / 2 + g * (i + .5); n = len(_TR); half = 1.2 * s; a = np.linspace(-g / 2, -half, 30)[:-1]; b = np.linspace(half, g / 2, 30)[1:]; kk = smoother(k); plain = np.stack([np.linspace(-half, half, n), np.zeros(n), np.zeros(n)], 1); u = np.linspace(0, 1, n)
        mid = plain * (1 - kk) + _TR * [s, s, s * .42] * kk; ww = math.sin(math.pi * clamp(k)) * np.exp(-((u - .5) / .20) ** 2); pull = 1 - .0 * kk
        out += [np.stack([x0 + a * pull, a * 0, a * 0], 1), mid + [x0, 0, 0], np.stack([x0 + b * pull, b * 0, b * 0], 1)]; wv += [a * 0, ww, b * 0]
    p = np.concatenate(out); return smoothed(p, 7), np.concatenate(wv)
def round_(p, R=(4.6, 3.0), ph=0.):
    """Bend a straight cord into a closed loop."""
    L = p[:, 0].max() - p[:, 0].min(); q = (p[:, 0] - p[:, 0].min()) / L * 2 * math.pi + ph; n = np.stack([np.cos(q) / R[0], np.sin(q) / R[1]], 1); n /= np.linalg.norm(n, axis=1)[:, None]; return np.stack([R[0] * np.cos(q) - n[:, 0] * p[:, 1], R[1] * np.sin(q) - n[:, 1] * p[:, 1], p[:, 2]], 1)
def cord(c, X, Y, Z, w=16., col=INK, wv=None, a=1., close=False, bg=(.03, .03, .035), step=4, twist=True):
    """Draw a cord with what is nearer lying over what is farther. Z: larger is nearer."""
    n = len(X); idx = list(range(0, n - (0 if close else 1), step)); mid = [float(Z[min(i + step // 2, n - 1)]) for i in idx]
    for j in np.argsort(mid):
        i = idx[j]; q = [(i + r) % n if close else min(i + r, n - 1) for r in range(step + 1)]; q2 = [(i + r) % n if close else int(clamp(i + r, 0, n - 1)) for r in range(-1, step + 2)]; pa = poly([(float(X[r]), float(Y[r])) for r in q2]); wv_ = 0 if wv is None else float(wv[q[step // 2]]); cl = mix(col, EMBER, wv_)
        c.drawPath(poly([(float(X[r]), float(Y[r])) for r in q]), P(bg, a * (1 - .8 * wv_), w * 1.75, cap=False)); c.drawPath(pa, P(mix(cl, (0, 0, 0), .45), a, w)); c.drawPath(pa, P(cl, a, w * .62))
        if wv_ > .1: glow(c, float(X[q[2]]), float(Y[q[2]]), w * 2.6, EMBER, .16 * wv_ * a)
        elif twist: x0, y0, x1, y1 = (float(v) for v in (X[q[0]], Y[q[0]], X[q[-1]], Y[q[-1]])); d = math.hypot(x1 - x0, y1 - y0) + 1e-6; nx, ny = -(y1 - y0) / d * w * .34, (x1 - x0) / d * w * .34; c.drawLine(x0 + nx, y0 + ny, x1 - nx, y1 - ny, P(mix(col, (0, 0, 0), .55), a * .8, max(1, w * .11)))
def heart(c, x, y, s, t, a=1.):
    """a small beating heart"""
    b = (t * 1.12) % 1; q = 1 + .13 * math.exp(-((b - .10) / .06) ** 2) + .08 * math.exp(-((b - .34) / .07) ** 2); glow(c, x, y, s * 5.5 * q, (1, .20, .12), .55 * a * (.6 + 1.6 * (q - 1) / .13 * .4)); s *= q
    p = skia.Path(); p.moveTo(x + s * .1, y + s * 1.05); p.cubicTo(x - s * 1.35, y + s * .2, x - s * 1.05, y - s * .95, x - s * .25, y - s * .72); p.cubicTo(x - s * .02, y - s * .65, x + s * .05, y - s * .5, x + s * .08, y - s * .38); p.cubicTo(x + s * .3, y - s * .95, x + s * 1.15, y - s * .85, x + s * 1.05, y - s * .05); p.cubicTo(x + s * .95, y + s * .45, x + s * .5, y + s * .8, x + s * .1, y + s * 1.05); c.drawPath(p, P(shader=rgrad((x - s * .2, y - s * .3), s * 1.7, [(1, .40, .28), (.66, .08, .06)]), a=a)); c.drawLine(x - s * .05, y - s * .6, x - s * .12, y - s * 1.15, P((.86, .22, .16), a, s * .30)); c.drawLine(x + s * .2, y - s * .55, x + s * .42, y - s * 1.1, P((.42, .52, .72), a, s * .26))
