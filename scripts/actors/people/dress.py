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
