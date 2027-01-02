"""Hair shells, headwear, props and garment helpers shared by the cast."""
import numpy as np
from scipy.ndimage import gaussian_filter1d
import garments as G, paint as PT, mh
from rig import BI, BONES, unit, rot, rx, ry, rz
D = np.pi / 180


def grid_layer(P, UV, flip=False):
    """(r,c,3) points -> verts, tris, per-corner uv. Rows go down, columns toward the figure's left as seen from the front -> outward"""
    r, c = P.shape[:2]; ids = np.arange(r * c).reshape(r, c); t = G.grid_tris(ids); g = ids[t[..., 0], t[..., 1]]; u = UV[t[..., 0], t[..., 1]]
    if flip: g, u = g[:, ::-1], u[:, ::-1]
    return P.reshape(-1, 3), g, u


def lathe(profile, n=20, at=(0, 0, 0), close=True, cu=.0):
    """surface of revolution; profile = [(r, y)...] from outside bottom to top (and back down inside)"""
    pr = np.array(profile, float)[::-1]; a = np.linspace(0, 2 * np.pi, n + 1); P = np.stack([np.outer(pr[:, 0], np.sin(a)), np.repeat(pr[:, 1:2], n + 1, 1), np.outer(pr[:, 0], np.cos(a))], -1) + at
    l = np.r_[0, np.cumsum(np.hypot(*np.diff(pr, axis=0).T))]; R = pr[:, 0].max() * .8; return grid_layer(P, np.stack([np.tile(a * R, (len(pr), 1)), -np.repeat(l[:, None], n + 1, 1)], -1))


def tube(path, r, n=8, flat=1., up=(0, 1, 0)):
    """swept circle/ellipse along a polyline; r scalar or per-point"""
    p = np.array(path, float); r = np.broadcast_to(r, len(p)); T = np.gradient(p, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); a = np.linspace(0, 2 * np.pi, n + 1); rows = []
    for i in range(len(p)): s = unit(np.cross(up, T[i]) + 1e-6); u = np.cross(T[i], s); rows.append(p[i] + r[i] * (np.outer(np.cos(a), s) + flat * np.outer(np.sin(a), u)))
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; return grid_layer(np.array(rows), np.stack([np.tile(a * r.mean(), (len(p), 1)), -np.repeat(l[:, None], n + 1, 1)], -1), True)


def join(*parts):
    x, t, u, o = [], [], [], 0; 
    for a, b, c in parts: x.append(a); t.append(b + o); u.append(c); o += len(a)
    return np.concatenate(x), np.concatenate(t), np.concatenate(u)


def sidestack(parts, gap=.01):
    """lay several uv charts side by side so that one panel holds them all"""
    off = 0; out = []
    for x, t, u in parts: lo = u.reshape(-1, 2).min(0); hi = u.reshape(-1, 2).max(0); out.append((x, t, u - lo + [off, 0])); off += hi[0] - lo[0] + gap
    return join(*out)


# ------------------------------------------------------------------------------------------------- hair falling from the crown
def fall(F, yend, thick, nc=96, nr=34, sep=None, tuck=.012, wave=None, lie=.014, crown=(0, -.012), smooth=2.0, back=None, off=0.):
    """shell of hair (wig, loose hair, veil-like forms). yend(theta_deg)->end height relative to eye level; thick(theta_deg, s)->offset from the scalp.
    Returns verts, tris, uv (arc metres, length metres)."""
    b = F.bv; W = F.W[:F.nb]; L = F.lm; hc = L['hc']; sel = W[:, BI['head']] + W[:, BI['neck']] > .5; HH = G.Hull(b, sel, y0=hc[1] - .2, y1=L['top'] + .01, dy=.005, smooth=(2, 3), band=.008, cz=hc[2]); body = G.Hull(b, F.sel & (W[:, BI['head']] < .5), y0=hc[1] - .6, y1=hc[1] - .08, dy=.01, smooth=(1, 3), cz=hc[2])
    th = np.linspace(-180, 180, nc + 1); P = np.zeros((nr + 1, nc + 1, 3)); UV = np.zeros((nr + 1, nc + 1, 2)); ct = np.array([crown[0], L['top'], hc[2] + crown[1]]); ew = hc[1]
    for c, a in enumerate(th):
        ye = ew + float(yend(a)); ph = a * D
        # meridian of the skull at this azimuth, from crown downwards, then hanging
        ys = np.r_[L['top'] + .002, L['top'] - np.array([.0015, .004, .008, .014, .022, .032, .045, .06, .08, .10])]; ys = np.r_[ys, np.arange(L['top'] - .115, ew - .75, -.015)]; r = HH.r(np.full(len(ys), ph), ys); r[0] = 0
        r[1:6] = np.sqrt(np.clip(1 - ((ys[1:6] - (L['top'] - .032)) / .034)**2, 0, 1)) * HH.r(ph, L['top'] - .032)
        low = ys < ew - .01; hold = np.maximum.accumulate(np.where(low, r, 0)); rw = HH.r(ph, ew + .0); drop = ew - .01 - ys
        r = np.where(low, np.maximum(r + lie * .3, rw - np.clip(drop - .02, 0, .05) * (.35 if back is None else back)), r); bl = (ys < hc[1] - .09); rb = body.r(np.full(len(ys), ph), np.minimum(ys, hc[1] - .09)); r = np.where(bl, np.maximum(r, np.minimum(rb, 9) + lie), r)
        r = gaussian_filter1d(r, smooth, mode='nearest'); r[0] = 0; L_ = np.r_[0, np.cumsum(np.hypot(np.diff(r), np.diff(ys)))]; le = np.interp(-ye, -ys, L_); s = np.linspace(0, 1, nr + 1); l = s * le; rr = np.interp(l, L_, r); yy = np.interp(l, L_, ys); t = np.array([float(thick(a, q)) for q in s]) + off
        yy = yy + t * np.clip(1 - l / .09, 0, 1); rr = rr + t * np.clip(l / .05, 0, 1)
        if tuck: k = np.clip((l - (le - tuck)) / max(tuck, 1e-6), 0, 1); rr = rr - .5 * tuck * k**2
        P[:, c] = np.stack([np.sin(ph) * rr, yy, hc[2] + np.cos(ph) * rr], -1); P[:, c, 2] += crown[1] * np.clip(1 - l / .09, 0, 1); UV[:, c] = np.stack([np.full(nr + 1, a * D * .11), -l], -1)
    if wave is not None: P = wave(P, th, UV)
    return grid_layer(P, UV)


def long_hair_w(F, x, y0=-.06, y1=-.22):
    """hair below the nape follows neck and chest rather than the skull"""
    k = PT.ss(y0, y1, x[:, 1] - F.lm['hc'][1]); W = np.zeros((len(x), len(BONES))); W[:, BI['head']] = 1 - k; W[:, BI['neck']] = k * (1 - k) * 1.2; W[:, BI['chest']] = k * k; return W / W.sum(1, keepdims=True)


def hair_paint(color='#17110d', grey=0., tiers=None, strand=1., tint='#3a2618', rough=.6, braid=None, seed=0, sheen=.5):
    hc = PT.lin(color); hg = PT.lin('#a09c96')
    def f(c):
        q = c.q; w = q[:, 0] + .004 * np.sin(q[:, 1] * 60 + 9 * PT.noise(q, 14, 3)); s = PT.fbm(np.stack([w * 520, q[:, 1] * 16], 1), 1., 3, seed); col = hc * (.45 + 1.1 * s[:, None]); col = PT.mix(col, PT.lin(tint), .3 * PT.noise(c.P, 30, 5)); col = PT.mix(col, hg, np.clip(grey * 2 * PT.noise(np.stack([w * 300, q[:, 1] * 10], 1), 1., 8), 0, 1)) if grey else col
        def height(P, q_):
            w_ = q_[:, 0] + .004 * np.sin(q_[:, 1] * 60 + 9 * PT.noise(q_, 14, 3)); h = strand * (.004 * PT.fbm(np.stack([w_ * 330, q_[:, 1] * 14], 1), 1., 3, seed) + .005 * PT.fbm(np.stack([w_ * 90, q_[:, 1] * 9], 1), 1., 2, seed + 3))
            if tiers: a, b_, d = tiers; r = np.floor(-q_[:, 1] / a); x = ((q_[:, 0] / b_ + .5 * (r % 2)) % 1) - .5; y = (-q_[:, 1] / a) % 1; h = h * .3 + d * np.sqrt(np.clip(1 - 3.2 * x * x - 1.2 * (y - .55)**2, 0, 1)) + d * .5 * y
            if braid: a, d = braid; x = ((q_[:, 0] / a) % 1) - .5; h = h * .4 + d * np.sqrt(np.clip(1 - 4 * x * x, 0, 1)) + d * .35 * np.abs(((-q_[:, 1] / (a * .9) + np.abs(x)) % 1) - .5)
            return h
        if tiers: y = (-q[:, 1] / tiers[0]) % 1; col = col * (.45 + .75 * PT.ss(0, .5, y))[:, None]
        if braid: x = np.abs(((q[:, 0] / braid[0]) % 1) - .5); col = col * (1.1 - .8 * PT.ss(.3, .5, x))[:, None]
        return col, np.full(len(q), rough), height
    return f


# ------------------------------------------------------------------------------------------------- tunics
def belt_rows(s, yb, half=.014): return np.nonzero(np.abs(-s.q[:, 1] - yb) < half)[0]


def belt_targets(F, s, ids, y, off=.006, tilt=None, gatherback=0.):
    """ring on the body for the belted rows of a T-pattern garment; front panel spans +-90 deg about the front"""
    q = s.q[ids]; yb = -q[:, 1]; hw = np.interp(yb, s.yy, np.abs(s.X).max(1) if False else s.hwf(s.yy)); k = np.clip(q[:, 0] / hw, -1, 1); z = s.x[ids, 2] - np.interp(s.x[ids, 1], F.hull.y, F.hull.C[:, 1]); front = z >= 0
    a = np.where(front, k * 90, 180 - k * 90) * D; yy = y - (yb - yb.mean()) + (tilt(a) if tilt else 0); p = F.hull.p(a, yy, 0.); return F.snug(p, off)


def gather_fn(F, s, yb, y, width=.06, ratio=None, floor=.25):
    r = ratio or max(F.hull.girth(y, .006) / (4 * float(s.hwf(np.array(yb)))), floor); return lambda q: 1 - (1 - min(r, 1)) * np.exp(-((-q[:, 1] - yb) / width)**2)


def make_tunic(F, T, length, halfw, **k):
    h = halfw if callable(halfw) else (lambda y, a=halfw: np.full_like(np.asarray(y, float), a)); s = G.tunic(T, F.W[:F.nb], F.rig, length, h, **k); s.hwf = h; return s


def shoulder_pins(F, c, s, t=.008, step=2):
    """cloth vertices resting on top of the shoulders (kept from creeping during long loops)"""
    from scipy.spatial import cKDTree
    n = G.normals(F.bv, F.bt); d, i = cKDTree(F.bv).query(c.x); k = (d < t + .004) & (n[i][:, 1] > .55) & (F.bv[i][:, 1] > F.rig.h('uparmL')[1] - .02); return np.nonzero(k)[0][::step]


def strip(F, x0, y0, w0, w1, length, zoff=.03, ds=.0125, side=0.):
    """hanging panel (apron end, sash end): flat trapezoid in front of the body, pinned along its top row"""
    n = int(round(w1 / ds)); m = int(round(length / ds)); P = np.zeros((m + 1, n + 1, 3)); U = np.zeros((m + 1, n + 1, 2)); 
    for j in range(m + 1):
        k = j / m; w = w0 + (w1 - w0) * k; X = x0 + np.linspace(-w / 2, w / 2, n + 1); y = y0 - k * length; U[j] = np.stack([np.linspace(-w / 2, w / 2, n + 1), np.full(n + 1, -k * length)], 1)
        a = np.arctan2(X, .16); P[j] = F.hang.p(a, np.full(n + 1, y), zoff); P[j, :, 0] = X
    x, t, u = grid_layer(P, U); q = np.zeros((len(x), 2)); q[t.ravel()] = u.reshape(-1, 2); s = G.Sheet(x, t, u, np.zeros(len(t), int), q); s.ids = np.arange(len(x)).reshape(m + 1, n + 1); return s


# ------------------------------------------------------------------------------------------------- footwear
def sandals(F, color='#6b4a2c', th=.007, budget=80, name='soles'):
    """flat soles cut to the foot outline; straps are painted on the skin (see strap_paint)"""
    parts = []; N = 20; a = np.linspace(0, 2 * np.pi, N + 1)[:-1]; d = np.stack([np.sin(a), np.cos(a)], 1)
    for sd in 'LR':
        k = F.W[:F.nb][:, [BI['foot' + sd], BI['toe' + sd]]].sum(1) > .6; p = F.bv[k]; p = p[p[:, 1] < .035][:, [0, 2]]; c = (p.max(0) + p.min(0)) / 2; h = ((p - c) @ d.T).max(0)
        R = np.array([min(h[j] / (d[i] @ d[j]) for j in range(N) if d[i] @ d[j] > .2) for i in range(N)]) + .003; o = c + d * R[:, None]; x = np.r_[np.c_[o[:, 0], np.full(N, th), o[:, 1]], np.c_[o[:, 0], np.zeros(N), o[:, 1]], [[c[0], th, c[1]]]]
        t = np.array([[i, (i + 1) % N, 2 * N] for i in range(N)] + [q for i in range(N) for q in ([i, N + i, (i + 1) % N], [(i + 1) % N, N + i, N + (i + 1) % N])]); e = np.r_[d, d, [[0, 0]]] * (x[:, 1:2] < .001) * .02; uv = x[:, [0, 2]] + e; parts.append((x, t, uv[t]))
    x, t, u = sidestack(parts); return F.add(name, x, t, u, np.zeros(len(t)), PT.flat(color, .85, .2, 60), budget, kind='foot', W=F.bodyw(x), dens=.7)


def strap_paint(F, base, kind='thong', color='#5a3c24'):
    """wrap a skin painter: leather straps drawn on the feet"""
    c0 = PT.lin(color); J = {sd: (F.rig.h('foot' + sd), F.rig.h('toe' + sd)) for sd in 'LR'}
    def f(c):
        col, r, h = base(c); P = c.P; m = np.zeros(len(P)); low = P[:, 1] < .16
        for sd, g in (('L', 1), ('R', -1)):
            a, t = J[sd]; side = (P[:, 0] * g > 0) & low; ax = unit((t - a) * [1, 0, 1]); w = (P - a) @ ax; x = (P - a) @ np.array([ax[2], 0, -ax[0]]) * g; y = P[:, 1]; tl = (t - a) @ ax; k = np.full(len(P), 9.)
            if kind == 'thong':
                k = np.where((w > 0) & (w < tl + .02), np.abs(np.abs(x - .004) - .034 * PT.ss(tl + .015, .0, w) - .002) - .004, 9.); k = np.minimum(k, np.where((np.abs(y - .075) < .02) & (w < .02), np.abs(y - .07 - .15 * w) - .005, 9))
            if kind == 'krepis':
                for q in (.0, .28, .55, .82): k = np.minimum(k, np.where(w > -.02, np.abs(w - q * tl - .006 * np.cos(x * 40)) - .0045, 9))
                k = np.minimum(k, np.where(w > 0, np.abs(x) - .004, 9)); k = np.minimum(k, np.abs(y - .085) - .005); k = np.minimum(k, np.abs(y - .115) - .0045)
            k = np.where(y < .012, -.01, k); m = np.maximum(m, side * PT.ss(.0015, -.0015, k))
        col = PT.mix(col, c0 * (.8 + .4 * PT.noise(P, 60, 3))[:, None], m); return col, np.where(m > .5, .75, r), lambda P_, q_: h(P_, q_) + .002 * m
    return f


def shoe_shape(top=.085, point=.0, thick=.0035):
    """turn the bare foot into a soft leather shoe: toes merged, slight offset, optional pointed toe"""
    def f(x, t, F):
        W = F.W; k = (W[:, [BI[a + s] for a in ('foot', 'toe') for s in 'LR']].sum(1) > .3) & (x[:, 1] < top + .02); y = G.smooth(x, t, 30, .55, ~k); y = G.smooth(y, t, 1, .4); n = G.normals(y, t); m = k * PT.ss(top + .004, top - .006, x[:, 1]); z = y + n * (thick + .003 * PT.ss(.03, .0, x[:, 1]))[:, None]
        for sd, g in (('L', 1), ('R', -1)):
            a = F.rig.h('toe' + sd); q = m * (x[:, 0] * g > 0) * PT.ss(a[2] - .01, a[2] + .07, x[:, 2]); z[:, 2] += q * (.012 + point); z[:, 0] += q * (a[0] + .004 * g - z[:, 0]) * .35
        z[:, 1] = np.maximum(z[:, 1], .0); return x * (1 - m[:, None]) + z * m[:, None]
    return f


def leg_paint(F, base, shoe=None, hose=None, top=.085, hose_top=9., sole='#3a2a1c'):
    """leather shoe below `top`, woollen hose above it"""
    def f(c):
        col, r, h = base(c); P = c.P; leg = (P[:, 1] < hose_top) & (c.panel != 9) & (P[:, 1] < 1.0) & (np.abs(P[:, 0]) < .32); n = PT.fbm(P, 40, 4, 6); s = np.zeros(len(P))
        if hose: hc = hose if isinstance(hose, (list, tuple)) else (hose, hose); q = np.where((P[:, 0] > 0)[:, None], PT.lin(hc[0]), PT.lin(hc[1])) * (.82 + .36 * n[:, None]); col = np.where(leg[:, None], q, col); r = np.where(leg, .95, r)
        if shoe: s = PT.ss(top + .003, top - .003, P[:, 1]); q = PT.lin(shoe) * (.7 + .6 * n[:, None]); q = PT.mix(q, PT.lin(sole), PT.ss(.012, .008, P[:, 1])); col = PT.mix(col, q, s); r = np.where(s > .5, .7, r)
        return col, r, lambda P_, q_: np.where(leg, .0005 * PT.fbm(P_, 180, 2, 3), h(P_, q_)) + .002 * s
    return f


# ------------------------------------------------------------------------------------------------- hair and beards grown on the head mesh
def beard_mask(F, soft=.009, low=.0, cheek=.0, full=1.):
    """signed field for a full beard with moustache over the head vertices (positive inside)"""
    x = F.v; L = F.lm; e = (L['eyeL'] + L['eyeR']) / 2; m = L['mouth']; ax = np.abs(x[:, 0]); y = x[:, 1]; z = x[:, 2]; ear = L['hc'][2] + .004
    line = m[1] + .004 + cheek + np.interp(z, [ear, ear + .035, m[2] - .03, m[2]], [.055, .018, .002, .008]); top = (line - y) / soft; bot = (y - (L['chin'][1] - .034 - low + .55 * np.clip(m[2] - .03 - z, 0, .07))) / soft; back = (z - ear) / soft
    md = F.kd_mouth.query(x)[0]; lip = (md - np.where(y > m[1], .0065, .0095) * np.sqrt(np.clip(1 - (ax / .026)**2, 0, 1))) / .003; b = np.minimum.reduce([top, bot, back, lip]); mou = np.minimum.reduce([(.0125 - np.abs(y - m[1] - .0145)) / .004, (.034 - ax) / .005, (z - m[2] + .03) / .01, lip]); r = np.maximum(b, mou); r[y < L['chin'][1] - .08] = -9; return np.clip(r, -1, 1)


def grown(F, t=.014, beard=None, bt=.016, lump=.004, lf=70, line=None, front=1., sides=.8, chin=0., soft=.012, seed=3, curlz=.0, recede=0.):
    """hair (and optional beard) as displacement of a subdivided scalp: returns the dict skin_layer expects"""
    ln = line
    if recede and line is None: ln = ([0, 14, 27, 42, 54, 64, 74, 84, 92, 100, 112, 128, 150, 180], [.072, .078 + recede, .082 + recede, .066 + recede * .6, .044, .020, -.018, -.022, .030, .034, -.014, -.058, -.078, -.084])
    hm = F.hairmask(line=ln, soft=soft) if t else np.full(len(F.v), -1.); m = hm if beard is None else np.maximum(hm, beard); bm = np.full(len(hm), -1.) if beard is None else beard; isb = (bm > hm).astype(float); L = F.lm
    from scipy.spatial import cKDTree
    kd = cKDTree(F.v[:F.nb]); b0 = isb[:F.nb]
    def thick(P, m_, n, s):
        k = b0[kd.query(P)[1]]; d = P - L['hc']; up = PT.ss(-.02, .07, d[:, 1]); tt = t * (sides + (1 - sides) * up) * (1 - (1 - front) * PT.ss(.04, .09, d[:, 2]) * up); cb = bt * (.45 + .55 * PT.ss(.02, .06, P[:, 2] - L['hc'][2]) * PT.ss(L['mouth'][1] + .01, L['mouth'][1] - .03, P[:, 1])) + chin * PT.ss(L['mouth'][1] - .02, L['chin'][1], P[:, 1]) * PT.ss(.045, .0, np.abs(P[:, 0])); cb = np.where(P[:, 1] > L['mouth'][1], np.minimum(cb, .005 + .3 * bt), cb)
        T_ = tt * (1 - k) + cb * k; return -.0008 + (T_ + .0008) * PT.ss(-.55, .75, m_) + lump * (PT.fbm(P, lf, 2, seed) - .5) * 2 * PT.ss(0, .8, m_)
    return dict(mask=m, thick=thick, sm=1)


def bun(F, at=(0, -.01, -.105), r=(.042, .040, .036), seed=1):
    """knot of hair: a lumpy ellipsoid behind the head; position relative to the head centre"""
    n, m = 14, 18; a = np.linspace(0, np.pi, n + 1); b = np.linspace(0, 2 * np.pi, m + 1); c = F.lm['hc'] + np.array(at); P = np.stack([np.outer(np.sin(a), np.sin(b)), np.repeat(np.cos(a)[:, None], m + 1, 1), np.outer(np.sin(a), np.cos(b))], -1); w = 1 + .10 * np.sin(5 * b[None] + 3 * a[:, None]) * np.sin(a)[:, None]; P = P * (w[..., None]) * np.array(r) + c
    return grid_layer(P, np.stack([np.tile(b * r[0], (n + 1, 1)), -np.repeat(a[:, None] * r[1], m + 1, 1)], -1))


def band(F, y=.055, tilt=.35, h=.016, off=.012, sel=None, n=48, extra=None):
    """fillet / edge of a cap around the head, tilted down to the back; radius from given layers' points"""
    hc = F.lm['hc']; X = F.bv[F.W[:F.nb][:, BI['head']] > .5] if extra is None else extra; a = np.linspace(0, 2 * np.pi, n + 1); d = np.stack([np.sin(a), np.cos(a)], 1); rows = []
    for k in (-.5, -.25, .25, .5):
        R = np.zeros(n + 1)
        for i in range(n + 1): yy = hc[1] + y + k * h + tilt * 0 - tilt * .09 * (1 - np.cos(a[i])) / 1.; q = X[np.abs(X[:, 1] - yy) < .008]; p = q[:, [0, 2]] - hc[[0, 2]]; R[i] = (p @ d[i]).max()
        yy = hc[1] + y + k * h - tilt * .09 * (1 - np.cos(a)); R = np.convolve(np.r_[R[-4:-1], R, R[1:4]], np.ones(7) / 7, 'valid') + off - (.002 if abs(k) == .5 else 0); rows.append(np.stack([d[:, 0] * R, yy, hc[2] + d[:, 1] * R], 1))
    P = np.array(rows[::-1]); return grid_layer(P, np.stack([np.tile(a * .09, (4, 1)), np.array([.5, .25, -.25, -.5])[:, None].repeat(n + 1, 1) * h], -1))
