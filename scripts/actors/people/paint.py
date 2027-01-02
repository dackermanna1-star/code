"""Procedural painters, evaluated per texel. All colours are given as sRGB hex and handled in linear light."""
import numpy as np
from scipy.spatial import cKDTree

_r = np.random.RandomState(7); _L = _r.rand(32, 32, 32).astype(np.float32)
def lin(h):
    if isinstance(h, str): h = h.lstrip('#'); h = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = np.asarray(h, float); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055)**2.4)
def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-9), 1 / 2.4) - .055)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): t = np.asarray(t)[..., None] if np.ndim(t) else t; return a * (1 - t) + b * t
def noise(p, f=1., seed=0):
    """trilinear value noise in [0,1]; p (...,2|3)"""
    p = np.asarray(p, np.float32) * f + seed * 7.31
    if p.shape[-1] == 2: p = np.concatenate([p, np.full(p.shape[:-1] + (1,), seed * 3.7 + .5, np.float32)], -1)
    i = np.floor(p).astype(int); w = p - i; w = w * w * (3 - 2 * w); out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): out = out + _L[(i[..., 0] + a) & 31, (i[..., 1] + b) & 31, (i[..., 2] + c) & 31] * (w[..., 0] if a else 1 - w[..., 0]) * (w[..., 1] if b else 1 - w[..., 1]) * (w[..., 2] if c else 1 - w[..., 2])
    return out
def fbm(p, f=1., o=4, seed=0):
    s, a, n = 0., 1., 0.
    for k in range(o): s = s + a * noise(p, f * 2**k, seed + k); n += a; a *= .5
    return s / n


class Ctx:
    """texel arrays of one layer: P bind position, N normal, q pattern coords, ao, panel, plus named extras"""
    def __init__(s, **k): s.__dict__.update(k)


def cloth(color, dirt='#8a7658', dirt_amt=.25, hem=None, weave=.0012, rough=.92, pleat=None, bands=(), fade=.12, seed=0, slub=.5, edge=None):
    """plain-weave cloth. bands: list of callables (ctx)->(mask, hex). pleat = (period, depth, mask_fn). hem=(y0,y1) dirt gradient in metres above ground."""
    base = lin(color); d = lin(dirt)
    def f(c):
        q = c.q; n = fbm(c.P, 7, 4, seed); col = base * (1 - fade + 2 * fade * n[:, None])
        # slubs: faint thread-direction streaks
        st = noise(np.stack([q[:, 0] * 420, q[:, 1] * 24], 1), 1., 3) * .5 + noise(np.stack([q[:, 0] * 24, q[:, 1] * 420], 1), 1., 5) * .5
        col = col * (1 + slub * .16 * (st[:, None] - .5))
        for b in bands: m, h = b(c); col = mix(col, lin(h) * (1 - fade + 2 * fade * n[:, None]), m)
        g = ss(.45, .8, fbm(c.P, 4.3, 4, seed + 9)) * .6
        if hem: g = np.maximum(g, ss(hem[1], hem[0], c.P[:, 1] + .05 * (n - .5)) * (.5 + .9 * n))
        col = mix(col, col * .35 + d * .65, np.clip(g * dirt_amt * 1.6, 0, .8))
        if edge: m = ss(edge[0], edge[0] * .6, c.edge); col = mix(col, lin(edge[1]), m * edge[2])
        def height(P, q_):
            h = weave * .12 * (noise(np.stack([q_[:, 0] * 300, q_[:, 1] * 300], 1), 1., 2)) + .0012 * fbm(P, 60, 2, seed + 4)
            if pleat is not None:
                w = pleat[2](q_, c) if len(pleat) > 2 and pleat[2] else 1.; ax = pleat[3] if len(pleat) > 3 else 0; x = q_[:, ax] + .0015 * noise(q_, 9., 8)
                t = (x / pleat[0]) % 1.; h = h + w * pleat[1] * (np.where(t < .7, t / .7, (1 - t) / .3))
            return h
        return col, np.full(len(q), rough), height
    return f


def skin(F, tone, hair='#15100c', lips=None, cheeks=.25, stubble=.0, brow=1., grey=0., hairfn=None, nails=True, weather=.5, eye='#2a170c', liner=0., strand=1., age=0., beard=None, sole='#6a5340', dust=0., hairtint=None, curl=0.):
    """F = figure (landmarks). tone = mid skin tone hex."""
    b = lin(tone); hc = lin(hair); hg = lin('#8d8a86'); L = F.lm
    lipc = lin(lips) if lips else b * [.86, .56, .52]
    def f(c):
        P = c.P; n = fbm(P, 22, 4, 3); n2 = fbm(P, 90, 3, 5); col = b * (.86 + .28 * n[:, None]) * (.95 + .1 * n2[:, None]); rough = np.full(len(P), .62)
        red = np.array([1.12, .84, .78]); e = (L['eyeL'] + L['eyeR']) / 2; x, y, z = P[:, 0], P[:, 1] - e[1], P[:, 2] - e[2]; head = P[:, 1] > L['chin'][1] - .03
        ax = np.abs(x); front = ss(-.02, .03, z + .0)
        ck = np.exp(-(((ax - .036) / .02)**2 + ((y + .038) / .02)**2)) * front; ns = np.exp(-((x / .016)**2 + ((y + .038) / .02)**2)) * front
        col = mix(col, col * red, np.clip(cheeks * (ck + ns), 0, 1) * head)
        # limbs: redder, darker knuckles/knees/elbows/feet, sun-darkened back of neck and forearms
        for k in F.joints_red: d = np.linalg.norm(P - k[0], axis=1); col = mix(col, col * [.86, .74, .7], .55 * np.exp(-(d / k[1])**2))
        ft = ss(.10, .0, P[:, 1]); col = mix(col, mix(col, lin(sole), .5), np.clip(ft * (.35 + dust) * (.5 + n), 0, .85)); col = mix(col, lin(sole) * 1.2, np.clip(dust * .5 * ss(.5, .1, P[:, 1]) * n, 0, .5))
        # sockets / lids
        ed = np.minimum(np.linalg.norm((P - L['eyeL']) * [1, 1.35, .6], axis=1), np.linalg.norm((P - L['eyeR']) * [1, 1.35, .6], axis=1)); col = mix(col, col * [.74, .64, .62], .55 * ss(.026, .012, ed) * head)
        ld = F.kd_lid.query(P, distance_upper_bound=.02)[0]; up = y > -.001
        col = mix(col, lin('#1a100b'), np.where(up, ss(.0034, .0014, ld), .55 * ss(.0026, .001, ld)) * head)
        if liner: col = mix(col, lin('#0d0b0b'), liner * np.maximum(ss(.0052, .0032, ld), ss(.0022, .001, np.abs(y + .0015 + .1 * (ax - .047))) * ss(.043, .046, ax) * ss(.066, .060, ax) * front))
        # lips
        md = F.kd_mouth.query(P, distance_upper_bound=.03)[0]; my = P[:, 1] - L['mouth'][1]; lim = np.where(my > 0, .0065, .0085) * np.sqrt(np.clip(1 - (ax / .027)**2, 0, 1)); lm = ss(lim + .0012, lim - .0012, md) * (ax < .027)
        col = mix(col, lipc * (.9 + .2 * n2[:, None]), .8 * lm * head); col = mix(col, lin('#2a120d'), .7 * ss(.0018, .0006, md) * (ax < .024)); rough = np.where(lm > .5, .5, rough)
        # eyebrows
        bx = ax - abs(L['eyeL'][0]); t = np.clip((bx + .018) / .046, 0, 1); by = .0195 + .0055 * np.sin(np.clip(t * 1.15, 0, 1) * np.pi * .8) - .004 * ss(.6, 1, t); th = .0058 * (1 - .6 * t) * ss(0, .06, t) + 1e-5
        bm = ss(1.25, .35, np.abs(y - by) / th) * (bx > -.0185) * (bx < .0285) * front * ss(.25, .55, noise(np.stack([x * 900 + y * 500, y * 180], 1), 1., 6) + .38); hcol = mix(hc, hg, grey); col = mix(col, hcol * 1.1, np.clip(.85 * brow * bm, 0, 1))
        # ageing lines
        if age: fl = ss(.0022, .0006, np.abs(ax - (.022 + .35 * np.clip(-(y + .045), -.01, .03)))) * ss(-.03, -.045, y) * ss(-.085, -.07, y) * front; col = mix(col, col * .72, age * .7 * fl); hl = ss(.0016, .0004, np.abs(((y - .038) % .011) - .0055)) * ss(.034, .038, y) * ss(.064, .058, y) * (ax < .04) * front; col = mix(col, col * .8, age * .6 * hl)
        # beard shadow / stubble
        jaw = ss(-.045, -.058, y - .25 * (ax - .03) * (ax > .03)) * ss(-.155, -.125, y) * ss(-.035, -.005, z + .02) * ss(.0005, .003, md - lim); jaw = np.maximum(jaw, ss(.014, .011, np.abs(y + .056)) * (ax < .03) * (my > 0) * front * ss(.0005, .003, md - lim))
        if stubble: col = mix(col, hcol, stubble * jaw * head * (.55 + .45 * ss(.35, .7, noise(P, 520, 2))))
        hm = np.zeros(len(P))
        if hasattr(c, 'hair'):                     # scalp hair / beard painted where the mesh carries the mask
            hm = ss(.3, .62, c.hair + .28 * (noise(P, 260, 9) - .5)); sv = c.flow if hasattr(c, 'flow') else P; s_ = fbm(np.stack([sv[:, 0] * 420, sv[:, 1] * 30], 1), 1., 3, 2) if not curl else .1 + 1.15 * fbm(P, 260, 3, 2)
            g2 = np.clip(grey * (1.2 * noise(P, 60, 12) + .4), 0, 1); h_ = mix(np.broadcast_to(hc, col.shape), np.broadcast_to(hg, col.shape), g2)
            if hairtint: h_ = mix(h_, lin(hairtint), .35 * noise(P, 40, 15))
            col = mix(col, h_ * (.5 + 1.1 * s_[:, None]), hm); rough = np.where(hm > .5, .9 if curl else .62, rough)
        # eyeballs (panel 9)
        ey = c.panel == 9
        if ey.any():
            p = P[ey]; ce = np.where(p[:, :1] > 0, L['eyeL'], L['eyeR']); dd = p - ce; rr = np.hypot(dd[:, 0] , dd[:, 1] + .0008); w = mix(np.broadcast_to(lin('#b9ada0'), p.shape), np.broadcast_to(lin('#8f7568'), p.shape), ss(.006, .012, np.abs(dd[:, 0]))); ir = lin(eye) * (.6 + .9 * ss(.002, .0055, rr))[:, None]
            w = mix(w, ir, ss(.0064, .0056, rr)); w = mix(w, lin('#050404'), ss(.0026, .0019, rr)); col[ey] = w * np.where(dd[:, 1:2] > .003, .55, 1.); rough[ey] = .3
        def height(P_, q_):
            h = .0006 * fbm(P_, 130, 3, 3)
            if hasattr(c, 'hair'): sv = (c.flow if hasattr(c, 'flow') else P_); h = h + (strand * hm * .0022 * fbm(P_, 300, 2, 2) if curl else 0) + (0 if curl else 1) * strand * hm * (.0035 * fbm(np.stack([sv[:, 0] * 260, sv[:, 1] * 22], 1), 1., 3, 2) + .003 * fbm(P_, 90, 3, 21))
            h = h - .0012 * ss(.0018, .0004, md) * head
            return h
        return col, rough, height
    return f


def flat(color, rough=.7, var=.15, scale=40, h=.0005, seed=0, grime=None):
    b = lin(color)
    def f(c):
        n = fbm(c.P, scale, 4, seed); col = b * (1 - var + 2 * var * n[:, None])
        if grime: col = mix(col, lin(grime), .5 * ss(.5, .75, fbm(c.P, scale * .4, 3, seed + 3)))
        return col, np.full(len(n), rough), lambda P, q: h * fbm(P, scale * 2, 3, seed + 1)
    return f
