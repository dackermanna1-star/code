"""Bare winter trees: swept tubes for wood you can see, camera-facing ribbons for twigs."""
import numpy as np
from core import *

SP = dict(
    linden=dict(h=8.6, r=.150, lv=4, first=.24, n=(24, 13, 9, 7), ang=(52, 42, 40, 38), lr=(.50, .46, .42, .40), up=(.16, .10, .06, .03), wob=.10, seg=(12, 8, 5, 3), bark='bark', tint=(.50, .49, .48)),
    birch=dict(h=10.8, r=.118, lv=4, first=.30, n=(34, 13, 8, 5), ang=(38, 42, 36, 30), lr=(.34, .46, .62, .62), up=(.10, -.03, -.20, -.34), wob=.07, seg=(14, 7, 6, 4), bark='birch', tint=(.53, .53, .52)),
    rowan=dict(h=4.6, r=.055, lv=4, first=.22, n=(14, 9, 7, 5), ang=(42, 40, 40, 38), lr=(.55, .46, .44, .40), up=(.16, .10, .02, .0), wob=.10, seg=(9, 6, 4, 3), bark='bark', tint=(.56, .55, .53)),
    bush=dict(h=1.5, r=.010, lv=3, first=.15, n=(8, 6, 4), ang=(34, 36, 36), lr=(.55, .5, .45), up=(.06, .04, 0), wob=.085, seg=(12, 7, 4), bark='bark', tint=(.52, .46, .42)),
)


def rot(v, ax, a):
    ax = ax / np.linalg.norm(ax); return v * np.cos(a) + np.cross(ax, v) * np.sin(a) + ax * np.dot(ax, v) * (1 - np.cos(a))


def grow(sp, seed):
    """Returns (mesh of thick wood, ribbon array [x0 y0 z0 x1 y1 z1 r0 r1])."""
    q = SP[sp]; r = np.random.default_rng(seed * 101 + len(sp)); wood = Mesh(sp); rib = []; tips = []
    stems = [(np.zeros(3) + [0, 0, -.15], np.array([r.normal(0, .04), r.normal(0, .04), 1.]), q['h'], q['r'])]
    if sp == 'rowan': stems += [(np.array([.1, .05, -.1]), np.array([.28, .1, 1.]), 3.9, .042), (np.array([-.08, .06, -.1]), np.array([-.24, .22, 1.]), 3.6, .038)]
    if sp == 'bush': stems = [(np.array([r.normal(0, .10), r.normal(0, .10), -.05]), np.array([r.normal(0, .5), r.normal(0, .5), 1.]), q['h'] * r.uniform(.6, 1.1), q['r'] * r.uniform(.7, 1.2)) for _ in range(11)]

    def branch(p, d, L, R, lv, ph):
        n = q['seg'][lv]; d = unit(d); P = [p]; D = [d]; st = L / n; w = q['wob'] * (1 + lv * .5)
        for k in range(n):
            d = unit(d + r.normal(0, w, 3) + np.array([0, 0, q['up'][lv]]) * (1 if lv == 0 else (k + 1) / n * 1.6)); P.append(P[-1] + d * st); D.append(d)
        P = np.array(P); t = np.linspace(0, 1, n + 1); end = .12 if lv == 0 else .30; rr = R * (1 - (1 - end) * t ** (.85 if lv == 0 else 1)); rr = np.maximum(rr, .0011)
        if lv == 0 and sp != 'bush': rr[0] *= 1.55; rr[1] *= 1.05
        if R > .0125:
            dark = sp == 'birch' and R < .03; nn = 20 if R > .08 else 9 if R > .03 else 6
            PP, RR = (spline(P, n * 3), np.interp(np.linspace(0, 1, n * 3), t, rr)) if R > .04 else (P, rr)
            wood.tube(PP, RR, nn, 'bark' if dark else q['bark'], (.34, .30, .29) if dark else q['tint'], snow=.9, caps=False, uvs=1)
            for a in range(len(PP) - 1):           # ridge of snow on anything flat enough to hold it
                dd = unit(PP[a + 1] - PP[a]); hz = np.hypot(dd[0], dd[1])
                if hz > .5 and r.random() < .9:
                    s = unit(np.cross(dd, Z)); u = np.cross(s, dd); ww = np.array([-.92, -.55, 0, .55, .92]); hh = np.array([.35, 1.0, 1.25, 1.0, .35]); k = min(1, (hz - .5) / .25)
                    Q = np.array([[PP[a + e] + s * RR[a + e] * ww[j] + u * (RR[a + e] * np.sqrt(1 - ww[j] ** 2 * .98) + k * (.010 + RR[a + e] * .35) * hh[j]) for j in range(5)] for e in (0, 1)]); wood.grid(Q, 'snow', (.5, .5, .5), flip=True)
        else:
            for a in range(n): rib.append([*P[a], *P[a + 1], rr[a], rr[a + 1]])
        if lv == q['lv'] - 1: tips.append(P[-1]); return
        m = q['n'][lv]; m = max(2, int(m * (L / (q['h'] * [1, .5, .22, .1][lv])) ** .5)) if lv else m
        f0 = q['first'] if lv == 0 else .18
        for i in range(m):
            f = f0 + (1 - f0) * ((i + r.uniform(.1, .9)) / m); k = min(int(f * n), n - 1); u = f * n - k; b = P[k] * (1 - u) + P[k + 1] * u; dd = D[k]
            ax = unit(np.cross(dd, [.3, .1, 1.]) if abs(dd[2]) < .95 else np.cross(dd, [1., 0, 0])); ax = rot(ax, dd, ph + i * 2.39996 + r.normal(0, .25)); nd = rot(dd, ax, np.radians(q['ang'][lv] * (1.12 - .35 * f) + r.normal(0, 7)))
            shape = (np.sin(np.pi * (f - f0) / (1 - f0) * .8 + .62)) if lv == 0 else (1.05 - .55 * f)
            Ln = L * q['lr'][lv] * shape * r.uniform(.75, 1.2); Rn = min(np.interp(f, t, rr) * .62, R * .5 * r.uniform(.7, 1.1)) if lv else np.interp(f, t, rr) * r.uniform(.34, .58)
            if sp == 'birch' and lv >= 1: Rn = min(Rn, .006)
            if Ln > .06: branch(b, nd, Ln, Rn, lv + 1, r.uniform(0, 6.28))
        if lv: tips.append(P[-1])

    for p, d, L, R in stems: branch(p, d, L, R, 0, r.uniform(0, 6.28))
    if sp == 'rowan':                                # berries survive the winter, each bunch with a cap of snow
        for c in np.array(tips)[r.choice(len(tips), 62, replace=False)]:
            if c[2] < 1.7: continue
            pts = c + r.normal(0, 1, (11, 3)) * [.032, .032, .018] - [0, 0, .05]
            for a in pts:
                o = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], float); f = [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]
                wood.add(a + o * .0068, o, np.zeros((6, 2)), f, 'smooth', (.60, .10, .05), .0)
            u, v = np.meshgrid(np.linspace(0, 6.283, 8), np.linspace(.0, 1.5, 4)); wood.grid(c - [0, 0, .035] + np.stack([.045 * np.cos(u) * np.cos(v), .045 * np.sin(u) * np.cos(v), .034 * np.sin(v)], -1), 'snow', (.5, .5, .5), flip=True)
    return wood.done(), np.array(rib, np.float32) if rib else np.zeros((0, 8), np.float32)


def fir(K, x, y, z, sc, seed):
    """Spruce under load: needle cards bend beneath separate pads of snow."""
    r = np.random.default_rng(seed + 5); S = K.solid; H = 5.6 * sc; S.tube([(x, y, z - .2), (x, y, z + H * .5), (x + .03, y, z + H)], [.085 * sc, .05 * sc, .006], 8, 'bark', (.42, .38, .35)); n = int(19 * sc ** .5); ph = 0
    for i in range(n):
        f = (i + .3) / n; h0 = z + .38 + (H - .5) * f; R = (1.62 * (1 - f) ** .85 + .10) * sc; m = int(8 - 3 * f)
        for j in range(m):
            ph += 2.4; a = ph + r.normal(0, .15); L = R * r.uniform(.66, 1.2); h = h0 + r.normal(0, .10) * sc; w = L * .46; d = np.array([np.cos(a), np.sin(a), 0]); s = np.array([-d[1], d[0], 0]); u = np.linspace(0, 1, 5)[:, None]; v = np.linspace(-1, 1, 3)[None]
            zz = h + L * (.10 * u - .62 * u ** 1.7 * (1 - .55 * f)) - .22 * w * np.abs(v) ** 1.5 + 0 * u; P = np.array([x, y, 0]) + d * (L * u)[..., None] + s * (w * v * np.ones_like(u))[..., None]; P[..., 2] += zz
            K.net.grid(P, 'smooth', (.5, .5, .5), uv=np.stack(np.broadcast_arrays((v + 1) / 2, u), -1), two=True); K.net.X[-1][:, 0] = 1; K.net.X[-2][:, 0] = 1
            g = np.linspace(.10, .97, 7)[:, None]; e = np.linspace(-1, 1, 5)[None]; ww = w * .64 * np.sin(np.pi * np.clip(g * .86 + .10, 0, 1)) ** .6 * (1 + .20 * np.sin(g * 19 + j * 2.1 + i) * np.sign(e) ** 2 + .12 * np.sin(g * 31 + e * 4 + i * 1.7)); hh = .115 * sc * (1 - e ** 2) ** .6 * np.sin(np.pi * g) ** .45 * (1 + .3 * np.sin(g * 17 + j)) * r.uniform(.5, 1.25)
            gz = h + L * (.10 * g - .62 * g ** 1.7 * (1 - .55 * f)) - .22 * w * np.abs(e * ww / w) ** 1.5 + hh + .004; Q = np.array([x, y, 0]) + d * (L * g * np.ones_like(e))[..., None] + s * (ww * e)[..., None]; Q[..., 2] += gz; S.grid(Q, 'snow', (.5, .5, .85), flip=True, uv=np.stack(np.broadcast_arrays(e * np.ones_like(g), g * np.ones_like(e)), -1))
    K.col.append(('circle', (x, y), 1.05 * sc))


if __name__ == '__main__':
    for s in SP:
        w, r = grow(s, 0); print(s, 'wood', len(w['v']) if w else 0, len(w['i']) if w else 0, 'rib', len(r), 'z', r[:, 5].max())
