"""Apartment blocks, shop and transformer booth."""
import numpy as np
from core import *
from layout import *

WH = '#c9c8c2'      # aged white paint on window joinery
PVC = '#d9dcdd'
ZN = '#8b9194'
MASTIC = '#4a4a49'


class Kit:
    """Meshes being filled plus the running RNG, so every module can add to the same buckets."""

    def __init__(self, seed=3):
        self.rng = np.random.default_rng(seed)
        self.solid = Mesh('solid'); self.wall = Mesh('wall'); self.glass = Mesh('glass'); self.decal = Mesh('decal')
        self.glow = Mesh('glow'); self.net = Mesh('net'); self.atlas = Atlas(2048, 23.0)
        self.wires = []        # polylines: (points, radius)
        self.col = []          # colliders
        self.lights = []       # bake lights: (kind, pos, dir, power, rgb)
        self.paint = []        # wall painting instructions: (plane, op, args)
        self.vents = []        # steam emitters
        self.marks = {}        # named points of interest

    def U(self, a, b): return float(self.rng.uniform(a, b))
    def P(self, p): return self.rng.random() < p
    def pick(self, L, w=None): return L[int(self.rng.choice(len(L), p=None if w is None else np.array(w) / np.sum(w)))]


def decal(K, F, name, s, z, w, h, d=.004, tilt=0.0, curl=0.0):
    """Printed matter. `name` is resolved against the decal atlas at export."""
    c, k = np.cos(tilt), np.sin(tilt)
    q = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    if curl:
        n = 5; a = np.linspace(0, 1, n); b = np.linspace(0, 1, 4); A, B = np.meshgrid(a, b)
        lift = d + curl * (np.clip(.35 - B, 0, 1) * 2.2) ** 2 * (.5 + .8 * np.abs(A - .4)) + .002 * np.sin(A * 9 + s * 7)
        x = (A - .5) * w; y = (B - .5) * h
        P = F.p(s + x * c - y * k, lift, z + x * k + y * c)
        K.decal.grid(P, 'smooth', (.5, .5, .5), uv=np.stack([A, B], -1))
        K.decal.X[-1][:] = K_reg(name)
        return
    P = [F.p(s + x * c - y * k, d, z + x * k + y * c) for x, y in q]
    K.decal.quad(P, uv=[(0, 0), (1, 0), (1, 1), (0, 1)], x=K_reg(name))


_names = {}


def K_reg(name):
    if name not in _names: _names[name] = len(_names)
    return (_names[name], 0, 0, 0)


# ------------------------------------------------------------------------------------- windows
def glass(K, F, s0, s1, z0, z1, d, win, tilt=True):
    """One pane. x = (room id, seed, lit seed, style). uv spans the WHOLE window so panes share one room."""
    W0, W1, H0, H1, room, sd, lit, style = win
    a, b = (K.U(-.005, .005), K.U(-.005, .005)) if tilt else (0, 0)
    P = [F.p(s0, d + a + b, z0), F.p(s1, d - a + b, z0), F.p(s1, d - a - b, z1), F.p(s0, d + a - b, z1)]
    uv = [((s - W0) / (W1 - W0), (z - H0) / (H1 - H0)) for s, z in ((s0, z0), (s1, z0), (s1, z1), (s0, z1))]
    K.glass.quad(P, uv=uv, x=(room, sd, lit, style), tint=((W1 - W0) / 8, (H1 - H0) / 8, K.U(0, 1)))


def sill(K, F, s0, s1, z, d0=0.0, out=.065, snow=.045, tint=ZN):
    """Sheet-metal drip sill with settled snow and sometimes icicles."""
    K.solid.quad([F.p(s0 - .03, d0 + out, z - .018), F.p(s1 + .03, d0 + out, z - .018), F.p(s1 + .03, d0 - .10, z + .008), F.p(s0 - .03, d0 - .10, z + .008)], 'paintmetal', tint)
    K.solid.quad([F.p(s0 - .03, d0 + out, z - .045), F.p(s1 + .03, d0 + out, z - .045), F.p(s1 + .03, d0 + out, z - .018), F.p(s0 - .03, d0 + out, z - .018)], 'paintmetal', tint)
    if snow:
        K.solid.pillow(F, s0 - .01, s1 + .01, d0 - .095, d0 + out + .006, z - .006, snow * K.U(.7, 1.5), K.rng, res=.34, slump=.25, over=.006)


def icicle(K, p, L, r=.011):
    K.solid.tube([p + np.array([0, 0, .01]), p - np.array([0, 0, L * .4]), p - np.array([K.U(-.004, .004), 0, L * .8]), p - np.array([0, 0, L])], [r, r * .72, r * .34, .0012], 5, 'smooth', (.80, .86, .92), caps=False)


def icicles(K, a, b, n, lo=.06, hi=.35):
    a, b = np.asarray(a), np.asarray(b)
    for t in np.sort(K.rng.random(n)):
        L = lo + (hi - lo) * K.rng.random() ** 3
        icicle(K, a + (b - a) * t, L, .006 + L * .03)


def bar(K, F, s0, s1, d0, d1, z0, z1, mat, tint, rot=False, snow=0):
    K.solid.box(F, s0, s1, d0, d1, z0, z1, mat, tint, faces='lrftu', rot=rot, uvo=(K.U(0, 1), K.U(0, 1)), snow=snow)


def window(K, F, s0, s1, z0, z1, style=None, rec=.13, floor=3, wallmat='plaster', walltint=(.5, .5, .5), sillsnow=.045, lit=None, near=False):
    """Recessed window: reveals, joinery, panes sharing one parallax room, sill."""
    w, h = s1 - s0, z1 - z0
    style = style or K.pick(['old', 'pvc', 'pvc2'], [.42, .38, .2])
    R = K.solid
    R.quad([F.p(s0, 0, z0), F.p(s0, -rec, z0), F.p(s0, -rec, z1), F.p(s0, 0, z1)], wallmat, walltint)
    R.quad([F.p(s1, -rec, z0), F.p(s1, 0, z0), F.p(s1, 0, z1), F.p(s1, -rec, z1)], wallmat, walltint)
    R.quad([F.p(s0, -rec, z1), F.p(s1, -rec, z1), F.p(s1, 0, z1), F.p(s0, 0, z1)], wallmat, walltint)
    R.quad([F.p(s0, 0, z0), F.p(s1, 0, z0), F.p(s1, -rec, z0), F.p(s0, -rec, z0)], wallmat, walltint)
    win = (s0, s1, z0, z1, int(K.rng.integers(0, 16)), K.U(0, 1), K.U(0, 1) if lit is None else lit, 0)
    d = -rec
    if style == 'old':
        m, t = 'woodpaint', K.pick([WH, '#b9b5a8', '#a8b0ae', '#8c6b4b'], [.55, .25, .12, .08]); fw = .052; f = .03
    else:
        m, t = 'smooth', PVC if K.P(.9) else '#6b4a33'; fw = .062; f = .045
    bar(K, F, s0, s1, d, d + f, z0, z0 + fw, m, t, True); bar(K, F, s0, s1, d, d + f, z1 - fw, z1, m, t, True)
    bar(K, F, s0, s0 + fw, d, d + f, z0 + fw, z1 - fw, m, t); bar(K, F, s1 - fw, s1, d, d + f, z0 + fw, z1 - fw, m, t)
    n = 3 if w > 1.75 else (2 if w > .8 else 1)
    e = np.linspace(s0 + fw, s1 - fw, n + 1)
    for i in range(1, n): bar(K, F, e[i] - fw * .62, e[i] + fw * .62, d, d + f + .004, z0 + fw, z1 - fw, m, t)
    fort = K.rng.integers(0, n) if style == 'old' else -1
    for i in range(n):
        a, b = e[i] + (fw * .62 if i else 0), e[i + 1] - (fw * .62 if i < n - 1 else 0)
        if i == fort:                                       # fortochka: little vent casement at the top
            zt = z1 - fw - h * .30
            bar(K, F, a, b, d, d + f - .004, zt - .03, zt + .03, m, t, True)
            glass(K, F, a, b, z0 + fw, zt - .03, d + .012, win); glass(K, F, a, b, zt + .03, z1 - fw, d + .012, win)
        else:
            glass(K, F, a, b, z0 + fw, z1 - fw, d + .012, win)
            if style == 'pvc' and i == n - 1: bar(K, F, b - .016, b - .001, d + f, d + f + .03, z0 + h * .42, z0 + h * .42 + .11, m, t)
    sill(K, F, s0, s1, z0, snow=sillsnow, tint=K.pick([ZN, '#a9adad', '#77706a', '#8f9a9c']))
    if near and K.P(.35): icicles(K, F.p(s0 + .05, .06, z0 - .045), F.p(s1 - .05, .06, z0 - .045), 5, .03, .14)


def grille(K, F, s0, s1, z0, z1, kind=0, tint='#3c3a38'):
    """Ground-floor burglar bars: sunray, diamond or plain."""
    S = K.solid; d = .05; r = .0065
    k = dict(mat='paintmetal', tint=tint, snow=.5)
    for a, b in (((s0, z0), (s1, z0)), ((s1, z0), (s1, z1)), ((s1, z1), (s0, z1)), ((s0, z1), (s0, z0))): S.rod(F.p(a[0], d, a[1]), F.p(b[0], d, b[1]), .009, 5, **k)
    w, h = s1 - s0, z1 - z0
    if kind == 0:
        for a in np.linspace(0, np.pi / 2, 8)[1:-1]:
            L = min(w / max(np.cos(a), 1e-3), h / max(np.sin(a), 1e-3)); S.rod(F.p(s0 + .22 * w * np.cos(a), d, z0 + .22 * w * np.sin(a)), F.p(s0 + L * np.cos(a), d, z0 + L * np.sin(a)), r, 5, **k)
        th = np.linspace(0, np.pi / 2, 7)
        for q in (.22, .5): S.tube([F.p(s0 + q * w * np.cos(a), d, z0 + q * w * np.sin(a)) for a in th], r, 5, **k)
    elif kind == 1:
        for x in np.arange(s0 + .13, s1 - .05, .13): S.rod(F.p(x, d, z0), F.p(x, d, z1), r, 5, **k)
        for z in (z0 + h * .33, z0 + h * .66): S.rod(F.p(s0, d + .008, z), F.p(s1, d + .008, z), r, 5, **k)
    else:
        n = max(2, int(w / .24)); q = w / n; m = max(2, int(h / .3)); g = h / m
        for i in range(n):
            for j in range(m):
                c = (s0 + (i + .5) * q, z0 + (j + .5) * g)
                P = [(c[0], c[1] - g / 2), (c[0] + q / 2, c[1]), (c[0], c[1] + g / 2), (c[0] - q / 2, c[1])]
                for a, b in zip(P, P[1:] + P[:1]): S.rod(F.p(a[0], d, a[1]), F.p(b[0], d, b[1]), r, 4, caps=False, **k)
    for s, z in ((s0, z0), (s1, z0), (s0, z1), (s1, z1)): S.rod(F.p(s, -.02, z), F.p(s, d, z), .008, 5, **k)


def ac(K, F, s, z):
    """Split-system outdoor unit on brackets, with drip stain."""
    S = K.solid; t = K.pick(['#c9c9c1', '#b6b5a9', '#d3d4d0'])
    S.bbox(F, s - .39, s + .39, .10, .36, z, z + .54, .018, 'smooth', t)
    th = np.linspace(0, 2 * np.pi, 25); c = (s - .09, z + .27)
    S.tube([F.p(c[0] + .205 * np.cos(a), .364, c[1] + .205 * np.sin(a)) for a in th], .009, 5, 'smooth', '#9a9a95')
    for r in (.06, .11, .16): S.tube([F.p(c[0] + r * np.cos(a), .368, c[1] + r * np.sin(a)) for a in th[::2]], .0035, 4, 'smooth', '#6c6c69')
    S.quad([F.p(c[0] - .17, .3615, c[1] - .17), F.p(c[0] + .17, .3615, c[1] - .17), F.p(c[0] + .17, .3615, c[1] + .17), F.p(c[0] - .17, .3615, c[1] + .17)], 'bitumen', '#3a3a3a')
    for q in (-.28, .28): bar(K, F, s + q - .015, s + q + .015, 0, .4, z - .035, z - .003, 'paintmetal', '#7a7a78'); S.rod(F.p(s + q, .36, z - .03), F.p(s + q, .01, z - .28), .01, 4, mat='paintmetal', tint='#7a7a78')
    S.pillow(F, s - .385, s + .385, .105, .355, z + .535, K.U(.07, .13), K.rng, res=.12)
    S.tube([F.p(s + .38, .2, z + .1), F.p(s + .47, .12, z + .05), F.p(s + .5, .03, z - .05), F.p(s + .5, .02, z - K.U(.4, 1.4))], .014, 5, 'smooth', '#b9b8ae')
    K.paint.append(('stain', F, s, z, .25, 1.6))


def dish(K, F, s, z):
    S = K.solid; c = F.p(s, .35, z); ax = unit(F.n * .8 + F.u * K.U(-.5, .5) + Z * .35); a = unit(np.cross(Z, ax)); b = np.cross(ax, a)
    th, r = np.meshgrid(np.linspace(0, 2 * np.pi, 17), np.linspace(.0, .36, 5))
    P = c + (r * np.cos(th))[..., None] * a + (r * np.sin(th) * 1.06)[..., None] * b + (.35 * r * r)[..., None] * ax * 1.2
    S.grid(P, 'smooth', '#b4b5b2', flip=False, two=True, snow=.25)
    S.rod(c - b * .34, c + ax * .33, .007, 5, mat='paintmetal', tint='#8a8a88'); S.bbox(F.at(0, 0, 0), *(lambda q: (q[0] - .03, q[0] + .03, q[1] - .03, q[1] + .05, q[2] - .03, q[2] + .03))((np.dot(c + ax * .34 - F.o, F.u), np.dot(c + ax * .34 - F.o, F.n), (c + ax * .34 - F.o)[2])), .008, 'smooth', '#77787a')
    S.tube([F.p(s, 0, z - .1), F.p(s, .16, z - .1), c - ax * .02], .016, 6, 'paintmetal', '#7e7f7d')


# ------------------------------------------------------------------------------------- balconies
CLAD = ['#3f6ea1', '#2f5788', '#5f8f6a', '#6b4636', '#8e9093', '#b0a58c', '#49779e', '#7c8a90']


def balcony(K, F, s0, s1, z, dep=.95, kind=None, h=2.62, clad=None, near=False, slab=.14):
    """A hung balcony. kinds: open rail / sheet-clad / old timber glazing / PVC glazing / profnastil box."""
    S = K.solid; kind = kind or K.pick(['open', 'clad', 'wood', 'pvc', 'prof'], [.16, .22, .30, .22, .10])
    clad = clad or K.pick(CLAD)
    S.box(F, s0, s1, 0, dep, z - slab, z, 'concrete', (.46, .46, .45), sub=.9, uvo=(K.U(0, 2), K.U(0, 2)), faces='lrftu')
    K.paint.append(('under', F, s0, s1, z - slab, .9))
    ps = np.linspace(s0 + .03, s1 - .03, 5); top = z + 1.02
    rt = dict(mat='paintmetal', tint=K.pick(['#4b5358', '#3f5d78', '#5a6a5a', '#6e6a64']), snow=.55)
    for p in ps: S.rod(F.p(p, dep - .03, z), F.p(p, dep - .03, top), .013, 5, **rt)
    for p in (s0 + .03, s1 - .03): S.rod(F.p(p, .02, top), F.p(p, dep - .03, top), .016, 5, **rt); S.rod(F.p(p, .02, z + .12), F.p(p, dep - .03, z + .12), .012, 5, **rt)
    S.rod(F.p(s0 + .03, dep - .03, top), F.p(s1 - .03, dep - .03, top), .018, 6, **rt); S.rod(F.p(s0 + .03, dep - .03, z + .12), F.p(s1 - .03, dep - .03, z + .12), .012, 5, **rt)
    if kind == 'open':
        for p in np.arange(s0 + .1, s1 - .05, .115): S.rod(F.p(p, dep - .03, z + .12), F.p(p, dep - .03, top), .006, 4, caps=False, **rt)
        for q in np.arange(.12, dep - .05, .12):
            for p in (s0 + .03, s1 - .03): S.rod(F.p(p, q, z + .12), F.p(p, q, top), .006, 4, caps=False, **rt)
        S.pillow(F, s0 + .05, s1 - .05, .04, dep - .05, z, K.U(.10, .22), K.rng, res=.3); S.pillow(F, s0 + .02, s1 - .02, dep - .05, dep - .008, top + .015, .045, K.rng, res=.25, over=.008)
    else:
        mat = 'corrpaint' if kind == 'prof' else K.pick(['paintmetal', 'rust', 'paintmetal', 'woodpaint'], [.5, .15, .2, .15])
        o = (K.U(0, 2), K.U(0, 2)); k = dict(mat=mat, tint=clad, uvo=o)
        S.quad([F.p(s0, dep, z - .03), F.p(s1, dep, z - .03), F.p(s1, dep, top), F.p(s0, dep, top)], sub=1.2, **k)
        S.quad([F.p(s0, 0, z - .03), F.p(s0, dep, z - .03), F.p(s0, dep, top), F.p(s0, 0, top)], sub=1.2, **k); S.quad([F.p(s1, dep, z - .03), F.p(s1, 0, z - .03), F.p(s1, 0, top), F.p(s1, dep, top)], sub=1.2, **k)
        S.quad([F.p(s0, dep - .012, z), F.p(s0, dep - .012, top), F.p(s1, dep - .012, top), F.p(s1, dep - .012, z)], 'paintmetal', '#5b5f60')
        if mat == 'paintmetal':
            for p in np.arange(s0 + K.U(.5, .8), s1 - .2, K.U(.6, .95)): bar(K, F, p - .012, p + .012, dep, dep + .006, z - .02, top, 'paintmetal', clad)
        bar(K, F, s0 - .01, s1 + .01, dep - .04, dep + .02, top, top + .03, 'paintmetal', clad, True)
    if kind in ('wood', 'pvc', 'prof'):
        zt = z + h - slab - .02; old = kind == 'wood'
        m, t = ('woodpaint', K.pick([WH, '#a9a79c', '#7d9196', '#8a6a4e'], [.5, .25, .15, .1])) if old else ('smooth', PVC)
        fw = .04 if old else .055; f = .04; z0 = top + .03; win = (s0, s1, z0, zt, int(K.rng.integers(0, 4)), K.U(0, 1), K.U(0, 1), 1)
        def run(G, a, b, n):
            e = np.linspace(a, b, n + 1); tr = K.P(.6) and old; zr = zt - .36
            bar(K, G, a, b, -f, 0, z0, z0 + fw, m, t, True); bar(K, G, a, b, -f, 0, zt - fw, zt, m, t, True)
            for i, q in enumerate(e): bar(K, G, q - (fw * .6 if 0 < i < n else 0 if i == 0 else fw), q + (fw * .6 if 0 < i < n else fw if i == 0 else 0), -f, .002, z0 + fw, zt - fw, m, t)
            if tr: bar(K, G, a, b, -f, -.002, zr - .02, zr + .02, m, t, True)
            for i in range(n):
                x0, x1 = e[i] + fw * .6, e[i + 1] - fw * .6
                w = (win[0], win[1], z0, zt) + win[4:] if G is F2 else (a, b, z0, zt) + win[4:]
                if tr: glass(K, G, x0, x1, z0 + fw, zr - .02, -.02, w); glass(K, G, x0, x1, zr + .02, zt - fw, -.02, w)
                else: glass(K, G, x0, x1, z0 + fw, zt - fw, -.02, w)
        F2 = F.at(0, dep); run(F2, s0, s1, 5 if old else 4)
        FL = F.at(s0, 0, 0, -np.pi / 2); FR = F.at(s1, 0, 0, np.pi / 2)       # side returns
        run(FL, -dep + .0, -.01, 2) if np.dot(FL.u, F.n) < 0 else run(FL, .01, dep, 2)
        run(FR, -dep, -.01, 2) if np.dot(FR.u, F.n) < 0 else run(FR, .01, dep, 2)
    return kind


def balcony_back(K, F, s0, s1, z, wm, wt, glazed):
    """Balcony door + window behind (only built where it can be seen)."""
    c = (s0 + s1) / 2
    hs = [(c - 1.05, c + .35, z + .85, z + 2.2), (c + .42, c + 1.12, z + .06, z + 2.2)]
    for h in hs: window(K, F, *h, wallmat=wm, walltint=wt, sillsnow=0 if glazed else .04)
    return hs


def clutter(K, F, s0, s1, z, dep):
    """What ends up on an open balcony: skis, a sledge, jars, a basin."""
    S = K.solid
    if K.P(.6):
        for q in (0, .07): S.bbox(F, s0 + .15 + q, s0 + .20 + q, .05, .07, z + .1, z + 1.9, .006, 'woodpaint', K.pick(['#a8382f', '#3b6ba5', '#c9a13f']))
    if K.P(.5): S.bbox(F, s1 - .55, s1 - .12, .1, .45, z + .05, z + .5, .01, 'woodgrey', (.45, .4, .36)); S.pillow(F, s1 - .54, s1 - .13, .11, .44, z + .495, .08, K.rng)
    for d in (.35, .6): S.rod(F.p(s0 + .05, d, z + 2.2), F.p(s1 - .05, d, z + 2.2), .0025, 4, mat='smooth', tint='#9a9a94')
    if K.P(.5):
        for i in range(3):
            a = s0 + .6 + i * .5 + K.U(-.05, .05); w = K.U(.3, .45); L = K.U(.45, .9)
            g = np.linspace(0, 1, 7); A, B = np.meshgrid(g, np.linspace(0, 1, 5))
            S.grid(F.p(a + A * w, .6 + .018 * np.sin(A * 11 + i) * B, z + 2.19 - B * L), 'smooth', K.pick(['#8a93a5', '#b8b3a6', '#8c4a48', '#5d6f86', '#c4c2bb']), uv=np.stack([A * w, B * L], -1), two=True)


# ------------------------------------------------------------------------------------- facade shell
def strip(K, F, a, b, w, d, mat, tint, vertical=True, n=None, jit=.25):
    """Irregular hand-applied joint mastic."""
    L = b - a; n = n or max(3, int(L / .35)); t = np.linspace(a, b, n)
    return t, w * (1 + K.rng.uniform(-jit, jit, n)), w * (1 + K.rng.uniform(-jit, jit, n))


def joint_v(K, F, s, z0, z1, w=.05, d=.006, tint=MASTIC, mat='bitumen'):
    t, a, b = strip(K, F, z0, z1, w / 2, d, mat, tint)
    P = np.stack([F.p(s - a, d, t), F.p(s + b, d, t)], 1)
    K.solid.grid(P.transpose(0, 1, 2), mat, tint, uv=np.stack([np.stack([-a, t], 1), np.stack([b, t], 1)], 1))


def joint_h(K, F, z, s0, s1, w=.05, d=.007, tint=MASTIC, mat='bitumen', holes=()):
    t, a, b = strip(K, F, s0, s1, w / 2, d, mat, tint)
    P = np.stack([F.p(t, d, z + b), F.p(t, d, z - a)], 1)
    K.solid.grid(P, mat, tint, uv=np.stack([np.stack([t, b], 1), np.stack([t, -a], 1)], 1))


def shell(K, B, H, mats, ztop, name):
    """Unseen sides and roof deck."""
    F = Frame((*B['o'], 0), B['n']); L, D = B['L'], B['D']; S = K.solid
    S.quad([F.p(L, -D, 0), F.p(0, -D, 0), F.p(0, -D, ztop), F.p(L, -D, ztop)], *mats)
    S.quad([F.p(0, .0, ztop), F.p(L, .0, ztop), F.p(L, -D, ztop), F.p(0, -D, ztop)], 'snow', (.5, .5, .5), sub=4)
    return F


def roof_edge(K, F, s0, s1, z, over=.45, th=.14, mat='concrete', tint=(.45, .45, .44), snow=.22, ice=True):
    S = K.solid
    S.box(F, s0 - over, s1 + over, -.5, over, z, z + th, mat, tint, sub=2.0)
    n = max(1, int((s1 - s0) / 7))
    e = np.linspace(s0 - over, s1 + over, n + 1)
    for a, b in zip(e[:-1], e[1:]): S.pillow(F, a - .02, b + .02, -1.4, over + .02, z + th - .01, snow * K.U(.85, 1.2), K.rng, res=.28, over=.05)
    if ice:
        for _ in range(int((s1 - s0) / 2.2)):
            a = K.U(s0, s1 - .6); icicles(K, F.p(a, over - .02, z), F.p(a + K.U(.3, 1.6), over - .02, z), int(K.U(3, 9)), .06, .75)


def bulb(K, F, s, z, d=.16, power=18, rgb=(1, .62, .30), kind='plafond'):
    """Entrance lamp: glass jar in a wire guard."""
    S = K.solid
    S.lathe(F.at(s, d).at(0, 0, z), [(.0, .10), (.055, .10), (.055, .03), (.045, .02)], 12, 'paintmetal', '#55585a')
    K.glow.lathe(F.at(s, d).at(0, 0, z), [(.0, -.115), (.025, -.108), (.044, -.07), (.046, .0), (.042, .02)], 12, 'smooth', rgb)
    for a in np.linspace(0, np.pi, 4)[:-1]:
        t = np.linspace(-np.pi * .5, np.pi * 1.5, 13); G = F.at(s, d); P = [G.p(np.cos(a) * .062 * np.cos(q), np.sin(a) * .062 * np.cos(q), z - .03 + (.10 * np.sin(q))) for q in t]
        S.tube(P, .0028, 4, 'paintmetal', '#4c4e4f', caps=False)
    bar(K, F, s - .02, s + .02, 0, d, z + .09, z + .125, 'paintmetal', '#55585a')
    K.lights.append(('point', F.p(s, d + .03, z - .05), None, power, rgb))


def door(K, F, s, z, w=.96, h=2.04, tint='#5b4636', dep=.10, leaf2=.0, num=1, seed=0):
    """Welded steel entrance door with intercom, handle, closer, kick wear, leaflets."""
    S = K.solid; G = F.at(s, -dep, z)
    W = w + leaf2; x0 = -W / 2
    for a, b in ((x0 - .06, x0), (W / 2, W / 2 + .06)): S.bbox(G, a, b, -.02, .035, -.02, h + .06, .005, 'paintmetal', tint)
    S.bbox(G, x0 - .06, W / 2 + .06, -.02, .035, h, h + .06, .005, 'paintmetal', tint, rot=True)
    S.bbox(G, x0 + .004, x0 + w - .004, -.02, .022, .012, h - .004, .006, 'paintmetal', tint, uvo=(seed * .37, seed * .61))
    if leaf2: S.bbox(G, x0 + w + .004, W / 2 - .004, -.02, .018, .012, h - .004, .006, 'paintmetal', tint, uvo=(seed * .2, .3))
    for zz in (.25, 1.02, 1.8): S.rod(G.p(x0 - .004, .03, zz - .06), G.p(x0 - .004, .03, zz + .06), .011, 7, mat='paintmetal', tint=tint)
    hx = x0 + w - .10                                     # pull handle
    S.tube([G.p(hx, .02, .92), G.p(hx, .07, .925), G.p(hx, .078, .96), G.p(hx, .078, 1.20), G.p(hx, .07, 1.235), G.p(hx, .02, 1.24)], .010, 8, 'smooth', '#8d8f8f')
    S.bbox(G, x0 + .32, x0 + .62, .02, .075, h - .12, h - .045, .008, 'smooth', '#6a6d6e')        # closer
    S.tube([G.p(x0 + .6, .06, h - .05), G.p(x0 + .35, .17, h - .03), G.p(x0 + .18, .04, h + .02)], .007, 5, 'smooth', '#6a6d6e')
    ix = x0 + w - .19 if not leaf2 else x0 + w + leaf2 / 2; iz = 1.42
    S.bbox(G, ix - .055, ix + .055, .018, .042, iz - .115, iz + .115, .006, 'smooth', '#7d8083'); decal(K, G, 'intercom', ix, iz, .104, .222, .0425)
    K.marks['door%d' % num] = G.p(0, .4, 1.3)
    # threshold worn to metal
    S.bbox(G, x0 - .02, W / 2 + .02, -.05, .10, -.03, .012, .006, 'rust', (.5, .5, .5), rot=True)
    return G, x0, W


def porch(K, F, s, top=.42, w=2.3, dep=1.9, n=2, tint=(.47, .47, .46), rail=True, side=1):
    """Concrete landing with two steps, grille scraper, a handrail; snow kicked to the edges."""
    S = K.solid; r = top / (n + 1)
    S.bbox(F, s - w / 2, s + w / 2, -.05, dep, -.25, top, .022, 'concrete', tint, uvo=(s % 3, 0))
    for i in range(n): S.bbox(F, s - w / 2 + .12, s + w / 2 - .12, dep - .05, dep + .30 * (n - i), -.3, r * (i + 1), .018, 'concrete', tint, rot=True, uvo=(s % 2, i * .4))
    for a, b in ((s - w / 2 + .03, s - w / 2 + .42), (s + w / 2 - .42, s + w / 2 - .03)): S.pillow(F, a, b, .15, dep - .04, top - .012, K.U(.07, .13), K.rng, res=.14, rough=.35)
    for i in range(n):
        for a, b in ((s - w / 2 + .14, s - w / 2 + .46), (s + w / 2 - .5, s + w / 2 - .14)): S.pillow(F, a, b, dep + .30 * (n - i - 1) + .02, dep + .30 * (n - i) - .01, r * (i + 1) - .01, K.U(.04, .08), K.rng, res=.14, rough=.3)
    S.bbox(F, s - .45, s + .45, .25, .75, top - .012, top + .006, .004, 'rust', (.42, .42, .42))       # grate mat
    for q in np.arange(-.42, .43, .035): S.box(F, s + q - .004, s + q + .004, .26, .74, top + .006, top + .018, 'rust', (.4, .4, .4), faces='lrft')
    if rail:
        q = s + side * (w / 2 - .06); k = dict(mat='paintmetal', tint='#4f6f63', snow=.5)
        S.tube([F.p(q, .15, top - .02), F.p(q, .15, top + .86), F.p(q, .22, top + .93), F.p(q, dep - .1, top + .93), F.p(q, dep + .30 * n, top + .93 - r * n * .9), F.p(q, dep + .30 * n + .05, top + .5 - r * n), F.p(q, dep + .30 * n + .05, -.1)], .021, 8, **k)
        S.rod(F.p(q, dep - .12, top - .02), F.p(q, dep - .12, top + .92), .017, 7, **k); S.rod(F.p(q, .15, top + .48), F.p(q, dep - .12, top + .48), .012, 6, **k)
    K.col.append(('ramp', F.p(s, 0, 0)[:2], F.n[:2], w / 2, dep, .30 * n, top))


def canopy(K, F, s, z, w=2.9, dep=1.7, th=.13, posts=True, tint='#5b6266', snow=.26):
    S = K.solid
    S.bbox(F, s - w / 2, s + w / 2, -.02, dep, z, z + th, .015, 'concrete', (.44, .44, .43), uvo=(s % 2, 1))
    S.pillow(F, s - w / 2 + .01, s + w / 2 - .01, .0, dep - .01, z + th - .01, snow, K.rng, res=.16, over=.04)
    icicles(K, F.p(s - w / 2, dep - .03, z), F.p(s + w / 2, dep - .03, z), 11, .05, .42)
    if posts:
        k = dict(mat='paintmetal', tint=tint)
        for q in (-w / 2 + .14, w / 2 - .14): S.bbox(F, s + q - .04, s + q + .04, dep - .22, dep - .14, -.1, z, .006, **k)
        S.bbox(F, s - w / 2 + .1, s + w / 2 - .1, dep - .22, dep - .14, z - .09, z, .006, rot=True, **k)
        for q in (-w / 2 + .14, w / 2 - .14): K.col.append(('circle', F.p(s + q, dep - .18, 0)[:2], .07))


def pipe_run(K, F, pts, r, tint, mat='paintmetal', clamp=1.8):
    P = [F.p(*p) for p in pts]; K.solid.tube(P, r, 9, mat, tint, snow=.35)
    for a, b in zip(pts[:-1], pts[1:]):
        a, b = np.array(a), np.array(b); L = np.linalg.norm(b - a)
        for t in np.arange(clamp / 2, L, clamp):
            q = a + (b - a) * t / L; K.solid.rod(F.p(q[0], -.01, q[2]), F.p(q[0], q[1], q[2]), .007, 4, mat='paintmetal', tint='#777777', caps=False)


def downpipe(K, F, s, z1, tint='#8e9496'):
    S = K.solid; d = .11
    S.tube([F.p(s, d + .25, z1 + .1), F.p(s, d + .2, z1 - .1), F.p(s, d, z1 - .5), F.p(s, d, z1 - .8), F.p(s, d, .55), F.p(s, d + .05, .36), F.p(s, d + .22, .24)], .055, 9, 'corrzinc', tint)
    for z in np.arange(1.2, z1 - 1, 2.1): S.tube([F.p(s + .06 * np.cos(a), d + .06 * np.sin(a), z) for a in np.linspace(0, 6.28, 9)], .008, 4, 'rust', (.5, .5, .5)); S.rod(F.p(s, 0, z), F.p(s, d - .05, z), .006, 4, mat='rust')
    p = F.p(s, d + .25, .22); S.tube([p, p + F.n * .05 - Z * .05, p + F.n * .10 - Z * .12], [.05, .04, .018], 7, 'smooth', (.80, .86, .92))  # frozen outflow


# ------------------------------------------------------------------------------------- the four blocks
def block1(K):
    """Five-storey panel khrushchyovka with exposed-pebble panels and everybody's own balcony."""
    B = B1; F = Frame((*B['o'], 0), B['n']); S = K.solid; L = B['L']; fh = 2.65; z1 = 1.0; zt = z1 + 5 * fh + .55
    bays = [('w', 2.9), ('b', 3.1), ('k', 2.1), ('s', 2.4667), ('k', 2.1), ('b', 3.1), ('w', 2.9)] * 3
    pl = K.atlas.plane(F, 0, L, -.3, zt, 'B1'); holes = []; wm, wt = 'pebble', (.54, .535, .52)
    edge = [0.0]; s = 0.0; bal = []
    for i, (t, w) in enumerate(bays):
        c = s + w / 2; sec = i // 7
        for f in range(5):
            z = z1 + f * fh; near = f == 0
            if t == 'w': holes.append((c - .78, c + .78, z + .85, z + 2.25, f, t))
            if t == 'k': holes.append((c - .60, c + .60, z + .85, z + 2.25, f, t))
            if t == 'b':
                if f == 0: holes.append((c - .95, c + .95, z + .85, z + 2.25, f, t))
                else: bal.append((c - 1.48, c + 1.48, z, f))
            if t == 's' and f < 4: holes.append((c - .62, c + .62, z + 1.75, z + 2.75, f, t))
            if t == 's' and f == 0: holes.append((c - .74, c + .74, .40, 2.56, f, 'door'))
        s += w; edge.append(s)
    for a, b, z, f in bal: holes += [(*h, f, 'bal') for h in [((a + b) / 2 - 1.05, (a + b) / 2 + .35, z + .85, z + 2.2), ((a + b) / 2 + .42, (a + b) / 2 + 1.12, z + .06, z + 2.2)]]
    for h in holes:
        if h[5] == 'door': continue
        if h[5] == 'bal': continue
        st = 'old' if h[5] == 's' else None
        window(K, F, *h[:4], style=st, wallmat='plaster', walltint=(.52, .51, .49), near=h[4] < 2)
        if h[4] == 0 and h[5] in 'wkb' and K.P(.55): grille(K, F, h[0] - .04, h[1] + .04, h[2] - .03, h[3] + .03, int(K.rng.integers(0, 3)), K.pick(['#3c3a38', '#5c6a70', '#6f4a38', '#e0e0dc']))
        elif h[4] > 0 and h[5] in 'wk' and K.P(.13): ac(K, F, h[1] + .5 if h[5] == 'w' else h[0] - .45, h[2] - .1)
        elif h[4] > 0 and h[5] == 'w' and K.P(.10): dish(K, F, h[0] - .3, h[3] - .2)
    for a, b, z, f in bal:
        k = balcony(K, F, a, b, z, .92, near=f < 2)
        balcony_back(K, F, a, b, z, 'plaster', (.5, .49, .47), k not in ('open', 'clad'))
        if k in ('open', 'clad'): clutter(K, F, a, b, z, .92)
        if f == 4 or K.P(.25):      # top floor gets a home-made lid
            S.quad([F.p(a - .1, 1.1, z + 2.52), F.p(b + .1, 1.1, z + 2.52), F.p(b + .1, 0, z + 2.74), F.p(a - .1, 0, z + 2.74)], 'corrzinc', '#85898b', sub=1, two=True); S.pillow(F, a - .08, b + .08, .02, 1.08, z + 2.58, .16, K.rng, res=.2)
    wall(K.wall, K.atlas, pl, [h[:4] for h in holes], wm, wt, bands=[(-.3, .92, 'peelpaint', '#77716b')])
    S.box(F, 0, L, 0, .035, .88, .93, 'concrete', (.42, .42, .41), faces='ft', sub=1.5)
    for i, e in enumerate(edge):
        if 0 < e < L: joint_v(K, F, e, .95, zt - .02, K.U(.06, .10), tint=K.pick(['#3f3f3f', '#4e4d4b', '#6d6c68', '#565a5c']))
    for f in range(1, 6):
        for i in range(len(bays)):
            if not (bays[i][0] == 'b' and f < 5) : joint_h(K, F, z1 + f * fh - .02, edge[i] + .02, edge[i + 1] - .02, K.U(.05, .09), tint=K.pick(['#3f3f3f', '#4e4d4b', '#6d6c68', '#565a5c']))
    K.paint.append(('panels', F, pl, edge, [z1 + f * fh - .02 for f in range(6)], dict(var=.085, patch=.10)))
    roof_edge(K, F, 0, L, zt, .5)
    shell(K, B, zt, ('plaster', (.45, .45, .44)), zt + .1, 'B1')
    for e, (o, n) in enumerate((((-30, 33), (-1, 0, 0)), ((26, 21), (1, 0, 0)))): gable(K, Frame((*o, 0), n), 12, zt, wm, wt, 'B1g%d' % e, z1, fh, 5, n=4)
    gas = '#c9a227'      # the yellow gas main every khrushchyovka wears
    for k in range(3):
        a, b = edge[k * 7] + .25, edge[k * 7 + 7] - .25; c = (a + b) / 2
        pipe_run(K, F, [(a, .09, 3.52), (c - 1.5, .09, 3.52)], .027, gas); pipe_run(K, F, [(c + 1.5, .09, 3.52), (b, .09, 3.52)], .027, gas)
        pipe_run(K, F, [(c - 1.5, .09, 3.52), (c - 1.5, .09, 3.78), (c + 1.5, .09, 3.78), (c + 1.5, .09, 3.52)], .027, gas)
        for q in (edge[k * 7 + 2] + .2, edge[k * 7 + 5] - .2): pipe_run(K, F, [(q, .09, 3.52), (q, .09, zt - .6)], .016, gas)
    K.solid.tube([F.p(.5, .09, .0), F.p(.5, .09, 3.45), F.p(.56, .09, 3.52), F.p(.8, .09, 3.52)], .03, 9, 'paintmetal', gas)
    for k in range(3):
        c = 18.6667 * (k + .5); entrance(K, F, c, k + 1, ['#5a4334', '#4d5a61', '#3f5a4c'][k], flats=(k * 20 + 1, k * 20 + 20), fsplit=.40)
    for s in (1.6, 20.2, 35.9, 54.7): downpipe(K, F, s, zt - .1)
    for s in np.arange(2.5, L, 6.2):                        # basement vents, breathing warm air
        S.bbox(F, s - .22, s + .22, 0, .03, .42, .68, .006, 'rust', (.45, .45, .45)); [S.box(F, s - .2, s + .2, .03, .045, .44 + q, .46 + q, 'rust', (.4, .4, .4), faces='ftu') for q in np.arange(0, .22, .045)]
    K.vents.append(F.p(8.7, .15, .55)); K.vents.append(F.p(39.7, .15, .55))
    for s in (6.1, 24.5, 44.2): chimney(K, F.at(s, -3.5, zt + .1))
    for s in (12.0, 31.5, 49.0): aerial(K, F.at(s, -2.0, zt + .1))
    decal(K, F, 'street1', 2.6, 3.05, .95, .24, .02); decal(K, F, 'house1', 3.42, 3.05, .30, .30, .022)
    return F


def entrance(K, F, c, num, tint, flats, fsplit=.4, top=.42, canz=2.78, wm='plaster', wt=(.47, .46, .43), dw=.96, posts=True):
    """A podyezd: recess, door, side panel, lamp, number plate, notice board and its strata of paper."""
    S = K.solid; rec = .24; a, b = c - .74, c + .74; z0, z1 = .40, 2.56
    porch(K, F, c, top=top, side=1 if num % 2 else -1); canopy(K, F, c, canz, posts=posts, tint=['#54646b', '#5d6a58', '#6b5c50'][num % 3])
    G = F.at(c, -rec)
    for x, sg in ((a, 1), (b, -1)):
        P = [F.p(x, 0, z0), F.p(x, -rec - .05, z0), F.p(x, -rec - .05, z1), F.p(x, 0, z1)]; S.quad(P if sg > 0 else P[::-1], wm, wt, sub=.6)
    S.quad([F.p(a, -rec - .05, z1), F.p(b, -rec - .05, z1), F.p(b, 0, z1), F.p(a, 0, z1)], wm, wt); S.quad([F.p(a, 0, top), F.p(b, 0, top), F.p(b, -rec - .1, top), F.p(a, -rec - .1, top)], 'concrete', (.42, .42, .42))
    D, x0, W = door(K, G, 0, top + .01, dw, 2.02, tint, .0, leaf2=.38, num=num, seed=num)
    h = z1 - top; S.quad([G.p(-.78, -.03, top - .02), G.p(.78, -.03, top - .02), G.p(.78, -.03, z1 + .03), G.p(-.78, -.03, z1 + .03)], 'paintmetal', tint)
    bulb(K, F, c + .02, canz - .16, .32, 16, [(1, .60, .27), (1, .66, .34), (.86, .93, 1)][num % 3])
    decal(K, F, 'pod%d' % num, c - 1.02, 2.30, .40, .28, .012)
    # notice board and paper strata
    S.bbox(F, c + .86, c + 1.34, .0, .022, 1.32, 2.0, .005, 'woodpaint', '#6f7f86'); decal(K, F, 'board%d' % num, c + 1.10, 1.66, .44, .64, .0235)
    D2 = D; names = ['ad_rent', 'ad_internet', 'ad_plumb', 'ad_cat', 'ad_buy', 'ad_fridge', 'ad_hair', 'ad_truck', 'ad_windows', 'note_noise', 'note_water', 'note_hot', 'scrap1', 'scrap2', 'scrap3', 'stick1', 'stick2', 'stick3']
    r = K.rng; order = list(r.permutation(len(names)))
    for i in range(9):                                    # on the leaf
        nm = names[order[i]]; w, hh = PAPER.get(nm, (.15, .21)); x = r.uniform(x0 + .10 + w / 2, x0 + dw - .24 - w / 2 + .1); z = r.uniform(1.0, 1.72)
        decal(K, D2, nm, x, z, w, hh, .0235 + i * .0009, r.normal(0, .05), curl=.0 if nm.startswith('stick') else .012 * r.random())
    decal(K, D2, 'nosmoke', x0 + .17, 1.83, .15, .15, .0245); decal(K, D2, 'closedoor', x0 + .50, 1.80, .26, .10, .0245)
    for i in range(7):                                    # around it, on the wall
        nm = names[order[(i + 9) % len(names)]]; w, hh = PAPER.get(nm, (.15, .21)); sd = -1 if i % 2 else 1
        x = c + sd * r.uniform(.90, 1.25) if sd < 0 else c + r.uniform(.9, 1.3); z = r.uniform(.98, 1.24) if sd > 0 else r.uniform(1.15, 1.95)
        decal(K, F, nm, x, z, w, hh, .006 + i * .0008, r.normal(0, .06), curl=.014 * r.random())
    decal(K, F, 'icewarn', c - 1.05, .98, .30, .21, .006, K.U(-.03, .03))
    decal(K, F, 'flats%d' % num, c, canz + .065, .62, .12, 1.702)
    # meter cabinet and cable spaghetti
    x = c - 1.62; S.bbox(F, x - .24, x + .24, 0, .16, 1.05, 1.75, .008, 'paintmetal', '#7f8788'); S.bbox(F, x - .22, x + .22, .16, .17, 1.07, 1.73, .004, 'paintmetal', '#868e8f'); decal(K, F, 'volt', x, 1.52, .13, .12, .1715); decal(K, F, 'meter', x, 1.25, .20, .12, .1715)
    S.rod(F.p(x + .17, .175, 1.38), F.p(x + .17, .19, 1.38), .012, 8, mat='smooth', tint='#444'.replace('#444', '#444444')); S.pillow(F, x - .235, x + .235, .005, .155, 1.745, .06, K.rng)
    for q in range(3): S.tube([F.p(x - .1 + q * .06, .04, 1.74), F.p(x - .1 + q * .06, .035, 2.2 + q * .05), F.p(x + .05 + q * .1, .03, 2.66 + q * .03), F.p(c - .3, .03, 2.72 + q * .025), F.p(c + .9 + q * .1, .03, 2.68 + q * .03), F.p(c + 1.3 + q * .1, .03, 3.3)], .006 + .002 * q, 5, 'bitumen', '#2c2c2c', caps=False)
    # letterboxes that were moved outside when the lobby was refitted
    if num == 2:
        y = c + 1.95
        for i in range(2):
            for j in range(5):
                S.bbox(F, y - .30 + i * .30, y - .005 + i * .30, 0, .19, 1.0 + j * .135, 1.13 + j * .135, .005, 'paintmetal', '#45668a', uvo=(i * .7, j * .4)); S.box(F, y - .25 + i * .30, y - .06 + i * .30, .19, .192, 1.095 + j * .135, 1.103 + j * .135, 'bitumen', '#1c1c1c', faces='f')
        decal(K, F, 'mail', y, 1.337, .60, .675, .1925); S.pillow(F, y - .3, y + .3, .005, .185, 1.67, .07, K.rng)
    K.lights_ent = True


PAPER = dict(ad_rent=(.15, .21), ad_internet=(.21, .148), ad_plumb=(.148, .21), ad_cat=(.21, .297), ad_buy=(.21, .10), ad_fridge=(.148, .105), ad_hair=(.105, .148), ad_truck=(.148, .105), ad_windows=(.148, .21), note_noise=(.21, .148),
             note_water=(.21, .297), note_hot=(.21, .297), scrap1=(.12, .09), scrap2=(.10, .13), scrap3=(.16, .07), stick1=(.09, .05), stick2=(.07, .07), stick3=(.10, .035))


def chimney(K, G):
    S = K.solid; S.box(G, -.6, .6, -.45, .45, -.2, 1.5, 'redbrick', (.5, .48, .46)); S.bbox(G, -.72, .72, -.57, .57, 1.9, 1.98, .01, 'concrete', (.45, .45, .44))
    for a in (-.5, .5):
        for b in (-.35, .35): S.box(G, a - .06, a + .06, b - .06, b + .06, 1.5, 1.9, 'redbrick', (.5, .48, .46))
    S.pillow(G, -.72, .72, -.57, .57, 1.97, .2, K.rng, res=.2); K.vents.append(G.p(0, 0, 1.7))


def aerial(K, G):
    S = K.solid; k = dict(mat='rust', tint=(.45, .45, .45)); S.rod(G.p(0, 0, -.2), G.p(0, 0, 3.4), .018, 5, **k); S.rod(G.p(-.6, 0, 3.2), G.p(.6, 0, 3.2), .01, 4, **k)
    for q in np.linspace(-.55, .55, 7): S.rod(G.p(q, -.35 + .05 * q, 3.21), G.p(q, .35 - .05 * q, 3.21), .005, 4, **k)
    for a in (0, 2.1, 4.2): K.wires.append(([G.p(0, 0, 2.4), G.p(1.6 * np.cos(a), 1.6 * np.sin(a), 0)], .003))


def gable(K, F, L, zt, wm, wt, name, z1, fh, nf, n=3, cable=True, tone=MASTIC):
    """Blind end wall: big panels, tarred joints, one vertical cable."""
    pl = K.atlas.plane(F, 0, L, -.3, zt, name); e = np.linspace(0, L, n + 1)
    wall(K.wall, K.atlas, pl, [], wm, wt, bands=[(-.3, z1 - .08, 'peelpaint', '#77716b')])
    for q in e[1:-1]: joint_v(K, F, q, z1, zt, K.U(.07, .12), tint=tone)
    for f in range(nf + 1): joint_h(K, F, z1 + f * fh - .02, 0, L, K.U(.07, .13), tint=tone)
    K.paint.append(('panels', F, pl, list(e), [z1 + f * fh - .02 for f in range(nf + 1)], dict(var=.07, patch=.16)))
    if cable: s = L * K.U(.3, .7); K.solid.tube([F.p(s, .03, .3), F.p(s, .03, zt * .5), F.p(s + .03, .03, zt)], .022, 6, 'bitumen', '#2e2e2e'); [K.solid.rod(F.p(s, 0, z), F.p(s, .05, z), .012, 4, mat='rust') for z in np.arange(1, zt, 1.5)]
    roof_edge(K, F, 0, L, zt, .25, ice=False, snow=.18)
    return pl


def block9(K, B, secs, wm, wt, par, name, gables, doors, skip=None):
    """Nine-storey panel block. secs: bay list. par: loggia parapet tint."""
    F = Frame((*B['o'], 0), B['n']); S = K.solid; L = B['L']; fh = 2.75; z1 = 1.1; nf = 9; zt = z1 + nf * fh + 1.35
    pl = K.atlas.plane(F, 0, L, -.3, zt, name); holes = []; edge = [0.]; s = 0; no = 0; ld = 1.15
    for i, (t, w) in enumerate(secs):
        c = s + w / 2
        for f in range(nf):
            z = z1 + f * fh
            if skip and skip(s, s + w, z): continue
            if t == 'W': holes.append((c - 1.02, c + 1.02, z + .85, z + 2.27, f, t))
            if t == 'w': holes.append((c - .72, c + .72, z + .85, z + 2.27, f, t))
            if t == 'L': holes.append((s + .16, s + w - .16, z + .02, z + 2.60, f, t))
            if t == 'S' and f > 0: holes.append((s + .18, s + w - .18, z + .02, z + 2.60, f, t))
        if t == 'S': no += 1; holes.append((c - .74, c + .74, .40, 2.56, 0, 'door')); doors[no - 1](F, c)
        s += w; edge.append(s)
    for h in holes:
        f, t = h[4], h[5]
        if t in 'Ww':
            window(K, F, *h[:4], wallmat='plaster', walltint=(.53, .53, .52), near=f < 2)
            if f == 0 and K.P(.7): grille(K, F, h[0] - .04, h[1] + .04, h[2] - .03, h[3] + .03, int(K.rng.integers(0, 3)), K.pick(['#3c3a38', '#5c6a70', '#dcdcd8']))
            elif f > 0 and K.P(.12): ac(K, F, h[1] + .5, h[2] - .2)
            elif f > 0 and K.P(.05): dish(K, F, h[0] - .3, h[3] - .3)
        if t in 'LS': loggia(K, F, h[0], h[1], h[2], h[3], ld, par if t == 'L' else par, t == 'S', f)
    wall(K.wall, K.atlas, pl, [h[:4] for h in holes], wm, wt, bands=[(-.3, 1.0, 'peelpaint', '#6f6e6c')])
    S.box(F, 0, L, 0, .04, .96, 1.02, 'concrete', (.42, .42, .41), faces='ft', sub=1.5)
    for e in edge[1:-1]: joint_v(K, F, e, 1.05, zt - .02, K.U(.05, .08), tint=K.pick(['#555655', '#6a6b6a', '#474747']))
    for f in range(1, nf + 1):
        for i in range(len(secs)): joint_h(K, F, z1 + f * fh - .03, edge[i] + .02, edge[i + 1] - .02, K.U(.04, .07), tint=K.pick(['#555655', '#6a6b6a', '#474747']))
    K.paint.append(('panels', F, pl, edge, [z1 + f * fh - .03 for f in range(nf + 1)], dict(var=.06, patch=.07)))
    roof_edge(K, F, 0, L, zt, .22, ice=False)
    shell(K, B, zt, ('plaster', (.45, .45, .44)), zt + .1, name)
    for q in np.arange(5, L, 11): S.box(F.at(q, -5, zt), -1.6, 1.6, -1.5, 1.5, 0, 2.3, 'silicate', (.5, .5, .5)); S.pillow(F.at(q, -5, zt), -1.6, 1.6, -1.5, 1.5, 2.29, .25, K.rng, res=.4); K.vents.append(F.p(q, -5, zt + 2.5)); aerial(K, F.at(q + 2.6, -1.5, zt))
    for k, (o, n, w) in enumerate(gables): gable(K, Frame((*o, 0), n), w, zt, wm, wt, '%sg%d' % (name, k), z1, fh, nf, 4, tone='#3b3b3a')
    return F


def loggia(K, F, s0, s1, z0, z1, dep, par, stair, f):
    """Recessed loggia: parapet slab, glazing by whoever lives there, a back wall with door and window."""
    S = K.solid; k = dict(mat='plaster', tint=(.5, .5, .49)); ph = 1.0
    S.quad([F.p(s0, 0, z0), F.p(s0, -dep, z0), F.p(s0, -dep, z1), F.p(s0, 0, z1)], sub=.9, **k); S.quad([F.p(s1, -dep, z0), F.p(s1, 0, z0), F.p(s1, 0, z1), F.p(s1, -dep, z1)], sub=.9, **k)
    S.quad([F.p(s0, -dep, z1), F.p(s1, -dep, z1), F.p(s1, 0, z1), F.p(s0, 0, z1)], sub=1.2, **k); S.quad([F.p(s0, 0, z0), F.p(s1, 0, z0), F.p(s1, -dep, z0), F.p(s0, -dep, z0)], 'concrete', (.45, .45, .45), sub=1.2)
    S.quad([F.p(s0, -dep, z0), F.p(s1, -dep, z0), F.p(s1, -dep, z1), F.p(s0, -dep, z1)], sub=.9, **k)
    c = (s0 + s1) / 2; G = F.at(0, -dep + .004)
    S.bbox(F, s0 - .10, s1 + .10, .0, .07, z0 - .10, z0 + ph, .008, 'mosaic' if not stair else 'peelpaint', par, uvo=(K.U(0, 1), K.U(0, 1)))
    S.pillow(F, s0 - .08, s1 + .08, .005, .068, z0 + ph - .006, .04, K.rng, res=.3, over=.008)
    gl = 0 if stair else K.pick([0, 1, 2], [.25, .35, .4])
    if gl == 0:
        for a, b, x, y in ((c - .95, c + .25, .85, 2.15), (c + .35, c + 1.0, .05, 2.15)): window(K, G, a, b, z0 + x, z0 + y, rec=.05, sillsnow=0, wallmat='plaster')
        if not stair: clutter(K, F.at(0, -dep), s0, s1, z0, dep)
    else:
        m, t = ('woodpaint', K.pick([WH, '#a9a79c', '#8a6a4e'])) if gl == 1 else ('smooth', PVC); fw = .05; n = max(2, int((s1 - s0) / .62)); e = np.linspace(s0, s1, n + 1); a0 = z0 + ph
        win = (s0, s1, a0, z1, int(K.rng.integers(0, 4)), K.U(0, 1), K.U(0, 1), 1)
        bar(K, F, s0, s1, -.05, 0, a0, a0 + fw, m, t, True); bar(K, F, s0, s1, -.05, 0, z1 - fw, z1, m, t, True)
        for i, q in enumerate(e): bar(K, F, max(s0, q - fw / 2), min(s1, q + fw / 2), -.05, .003, a0 + fw, z1 - fw, m, t)
        for i in range(n): glass(K, F, e[i] + fw / 2, e[i + 1] - fw / 2, a0 + fw, z1 - fw, -.02, win)


def block4(K):
    """Five-storey silicate brick, rear elevation: no doors, barred ground floor, rag-tag balconies."""
    B = B4; F = Frame((*B['o'], 0), B['n']); S = K.solid; L = B['L']; fh = 2.7; z1 = 1.0; zt = z1 + 5 * fh + .6; pat = 'WBWWBWWBWWBW'
    pl = K.atlas.plane(F, 0, L, -.3, zt, 'B4'); holes = []; w = 3.0; wm, wt = 'silicate', (.56, .55, .53)
    for i, t in enumerate(pat):
        c = (i + .5) * w
        for f in range(5):
            z = z1 + f * fh
            if t == 'W' or f == 0: holes.append((c - .72, c + .72, z + .85, z + 2.25, f, 'w'))
            else:
                k = balcony(K, F, c - 1.42, c + 1.42, z, .95); balcony_back(K, F, c - 1.42, c + 1.42, z, wm, wt, k not in ('open', 'clad')); holes += [(c - 1.05, c + .35, z + .85, z + 2.2, f, 'b'), (c + .42, c + 1.12, z + .06, z + 2.2, f, 'b')]
                if k in ('open', 'clad'): clutter(K, F, c - 1.42, c + 1.42, z, .95)
    for h in holes:
        if h[5] == 'b': continue
        window(K, F, *h[:4], wallmat=wm, walltint=wt, near=h[4] < 2)
        if h[4] == 0: grille(K, F, h[0] - .04, h[1] + .04, h[2] - .03, h[3] + .03, int(K.rng.integers(0, 3)), K.pick(['#3c3a38', '#5c6a70', '#6f4a38']))
        elif K.P(.12): ac(K, F, h[1] + .5, h[2] - .2)
        S.box(F, h[0] - .12, h[1] + .12, 0, .012, h[3], h[3] + .22, 'redbrick', (.5, .47, .45), faces='lrftu')
    wall(K.wall, K.atlas, pl, [h[:4] for h in holes], wm, wt, bands=[(-.3, .92, 'plaster', '#6c6862')])
    S.box(F, 0, L, 0, .05, .88, .95, 'concrete', (.42, .42, .41), faces='ft', sub=1.5); S.box(F, 0, L, 0, .06, zt - .42, zt - .28, 'redbrick', (.5, .47, .45), faces='ftu', sub=2)
    K.paint.append(('panels', F, pl, list(np.arange(0, L + .1, 6)), [z1, zt], dict(var=.03, patch=0)))
    roof_edge(K, F, 0, L, zt, .5); shell(K, B, zt, (wm, wt), zt + .1, 'B4')
    for o, n in (((18, -33), (1, 0, 0)), ((-18, -21), (-1, 0, 0))):
        G = Frame((*o, 0), n); p = K.atlas.plane(G, 0, 12, -.3, zt, 'B4g'); wall(K.wall, K.atlas, p, [], wm, wt, bands=[(-.3, .92, 'plaster', '#6c6862')]); K.paint.append(('panels', G, p, [0, 12], [z1, zt], dict(var=.03, patch=0))); roof_edge(K, G, 0, 12, zt, .3, ice=False)
    for s in (.3, 12.0, 24.0, 35.7): downpipe(K, F, s, zt - .1)
    for s in (7.5, 19.5, 30): chimney(K, F.at(s, -3.5, zt + .1))
    for s in np.arange(1.5, L, 6): S.bbox(F, s - .22, s + .22, 0, .03, .42, .68, .006, 'rust', (.45, .45, .45))
    decal(K, F, 'house4', 34.9, 3.1, .34, .34, .02)
    return F


def store(K):
    """ПРОДУКТЫ: a panelled annexe against the nine-storey block."""
    q = STORE; S = K.solid; h = q['h']; F = Frame((q['x1'], q['y0'], 0), (1, 0, 0)); L = q['y1'] - q['y0']; W = q['x1'] - q['x0']
    wm, wt = 'plaster', '#9c9a8f'; pl = K.atlas.plane(F, 0, L, -.3, h, 'store', 40)
    d0, d1 = 5.3, 6.7; wins = [(1.0, 2.9, .95, 2.45), (3.1, 4.7, .95, 2.45), (7.3, 9.2, .95, 2.45), (9.5, 11.2, .95, 2.45)]
    wall(K.wall, K.atlas, pl, wins + [(d0, d1, .24, 2.55)], wm, wt, bands=[(-.3, .6, 'mosaic', '#6d5a50'), (2.62, h, 'corrpaint', '#2d5b8c')])
    K.paint.append(('panels', F, pl, [0, L], [0, h], dict(var=.02, patch=0)))
    for i, w in enumerate(wins):
        a, b, z0, z1 = w; rec = .12
        for P in ([(a, 0, z0), (a, -rec, z0), (a, -rec, z1), (a, 0, z1)], [(b, -rec, z0), (b, 0, z0), (b, 0, z1), (b, -rec, z1)], [(a, -rec, z1), (b, -rec, z1), (b, 0, z1), (a, 0, z1)], [(a, 0, z0), (b, 0, z0), (b, -rec, z0), (a, -rec, z0)]): S.quad([F.p(*p) for p in P], wm, wt)
        m = (a + b) / 2; t = '#c4c7c8'
        for x in ((a, b, z0, z0 + .06), (a, b, z1 - .06, z1), (a, a + .06, z0 + .06, z1 - .06), (b - .06, b, z0 + .06, z1 - .06), (m - .035, m + .035, z0 + .06, z1 - .06)): bar(K, F, x[0], x[1], -rec, -rec + .05, x[2], x[3], 'smooth', t)
        for c, e in ((a + .06, m - .035), (m + .035, b - .06)): glass(K, F, c, e, z0 + .06, z1 - .06, -rec + .015, (a, b, z0, z1, i, .5, .0, 2))
        sill(K, F, a, b, z0, snow=.05); grille(K, F, a - .03, b + .03, z0 - .02, z1 + .02, 1, '#c9cbca') if i in (0, 3) else None
    decal(K, F.at(0, -.105), 'poster_sale', 3.5, 1.55, .56, .78, .004); decal(K, F.at(0, -.105), 'poster_ice', 4.3, 1.6, .56, .78, .004); decal(K, F.at(0, -.105), 'poster_bread', 7.75, 1.62, .56, .78, .004); decal(K, F.at(0, -.105), 'poster_tel', 8.75, 1.45, .50, .70, .004)
    # door set
    G = F.at((d0 + d1) / 2, -.16, .24); w = d1 - d0
    for P in ([(d0, 0, .24), (d0, -.2, .24), (d0, -.2, 2.55), (d0, 0, 2.55)], [(d1, -.2, .24), (d1, 0, .24), (d1, 0, 2.55), (d1, -.2, 2.55)], [(d0, -.2, 2.55), (d1, -.2, 2.55), (d1, 0, 2.55), (d0, 0, 2.55)]): S.quad([F.p(*p) for p in P], wm, wt)
    for a, b, z0, z1 in ((-w / 2, -w / 2 + .07, 0, 2.31), (w / 2 - .07, w / 2, 0, 2.31), (-w / 2, w / 2, 2.24, 2.31), (-w / 2, w / 2, 0, .30), (.18, .26, .3, 2.24), (-w / 2 + .07, .18, 1.0, 1.08), (.26, w / 2 - .07, 1.0, 1.08)): bar(K, G, a, b, 0, .05, z0, z1, 'smooth', '#b9bdbf')
    for a, b in ((-w / 2 + .07, .18), (.26, w / 2 - .07)):
        for z0, z1 in ((.3, 1.0), (1.08, 2.24)): glass(K, G, a, b, z0, z1, .02, (-w / 2, w / 2, 0, 2.31, 2, .5, .0, 2))
    S.tube([G.p(.08, .05, .85), G.p(.08, .11, .87), G.p(.08, .11, 1.33), G.p(.08, .05, 1.35)], .012, 8, 'smooth', '#9fa3a5')
    decal(K, G, 'open', -.28, 1.5, .30, .20, .024); decal(K, G, 'hours', -.28, 1.86, .28, .36, .024); decal(K, G, 'pull', .08 + .0, 1.5, .09, .05, .052); decal(K, G, 'visa', .44, 1.75, .16, .09, .024); decal(K, G, 'nodogs', .44, 1.55, .12, .12, .024)
    K.marks['store'] = G.p(0, .6, 1.3)
    # platform, ramp rail, awning, fascia sign
    S.bbox(F, d0 - .9, d1 + .9, 0, 1.55, -.2, .24, .02, 'concrete', (.47, .47, .46)); S.bbox(F, d0 - .7, d1 + .7, 1.5, 1.86, -.2, .12, .02, 'concrete', (.47, .47, .46), rot=True)
    S.bbox(F, 5.45, 6.55, .25, 1.0, .235, .252, .004, 'bitumen', '#26282a'); K.col.append(('ramp', F.p(6, 0, 0)[:2], F.n[:2], 1.6, 1.52, .36, .24))
    for a in (d0 - .86, d1 + .5): S.pillow(F, a, a + .36, .1, 1.5, .23, .10, K.rng, res=.12, rough=.35)
    k = dict(mat='smooth', tint='#9aa0a2', snow=.5); S.tube([F.p(d1 + .84, .1, 1.18), F.p(d1 + .84, 1.5, 1.18), F.p(d1 + .84, 1.9, 1.0), F.p(d1 + .84, 1.9, 0)], .02, 8, **k); S.rod(F.p(d1 + .84, .9, .2), F.p(d1 + .84, .9, 1.17), .016, 7, **k)
    S.quad([F.p(d0 - .7, 1.3, 2.62), F.p(d1 + .7, 1.3, 2.62), F.p(d1 + .7, 0, 2.86), F.p(d0 - .7, 0, 2.86)], 'corrpaint', '#2d5b8c', sub=.6, two=True); S.pillow(F, d0 - .7, d1 + .7, .02, 1.28, 2.70, .17, K.rng, res=.15)
    for a in (d0 - .66, d1 + .66): S.rod(F.p(a, 0, 2.3), F.p(a, 1.2, 2.62), .014, 6, mat='paintmetal', tint='#7b8083')
    icicles(K, F.p(d0 - .7, 1.3, 2.62), F.p(d1 + .7, 1.3, 2.62), 12, .05, .4)
    S.bbox(F, 1.6, 10.4, .04, .22, 2.92, 3.56, .01, 'smooth', '#c9cccd'); decal(K, F, 'sign_main', 6.0, 3.24, 8.66, .56, .2225); S.pillow(F, 1.6, 10.4, .03, .22, 3.555, .09, K.rng, res=.3)
    K.lights.append(('area', F.p(6, .45, 3.2), F.n * .6 - Z * .8, 62, (.72, .86, 1.0), 8.2, .5))
    S.bbox(F, .25, .85, .02, .10, 2.05, 2.45, .006, 'bitumen', '#222222'); decal(K, F, 'led24', .55, 2.25, .56, .36, .102)
    for s in (4.9, 7.1): S.bbox(F, s - .16, s + .16, .0, .16, 2.66, 2.74, .01, 'smooth', '#8a8d8f'); K.glow.quad([F.p(s + .14, .15, 2.655), F.p(s - .14, .15, 2.655), F.p(s - .14, .02, 2.655), F.p(s + .14, .02, 2.655)], tint=(.85, .93, 1)); K.lights.append(('point', F.p(s, .2, 2.56), None, 15, (.85, .93, 1)))
    for a, b in ((1.0, 4.7), (7.3, 11.2)): K.lights.append(('area', F.p((a + b) / 2, .03, 1.7), F.n - Z * .25, 46, (1, .93, .80), b - a, 1.3))
    K.lights.append(('area', F.p(6, .0, 1.4), F.n - Z * .2, 20, (1, .93, .80), 1.1, 1.8))
    # roof and blind sides
    roof_edge(K, F, 0, L, h, .18, th=.1, mat='paintmetal', tint='#6e7376', ice=True, snow=.24); S.quad([F.p(0, 0, h + .1), F.p(L, 0, h + .1), F.p(L, -W, h + .1), F.p(0, -W, h + .1)], 'snow', sub=1.5)
    for o, n in (((q['x0'], q['y0']), (0, -1, 0)), ((q['x1'], q['y1']), (0, 1, 0))):
        G2 = Frame((*o, 0), n); p = K.atlas.plane(G2, 0, W, -.3, h, 'storeside', 30); wall(K.wall, K.atlas, p, [], wm, wt, bands=[(-.3, .6, 'mosaic', '#6d5a50'), (2.62, h, 'corrpaint', '#2d5b8c')]); roof_edge(K, G2, 0, W, h, .12, th=.1, mat='paintmetal', tint='#6e7376', ice=False, snow=.24)
    G3 = Frame((q['x1'], q['y1'], 0), (0, 1, 0)); ac(K, G3, 2.0, 2.1); ac(K, G3, 3.1, 2.1); decal(K, G3, 'graf1', 4.2, 1.45, 1.9, .9, .004)
    S.bbox(F, 11.35, 11.75, .1, .5, .0, .72, .02, 'concrete', (.46, .46, .45)); S.lathe(F.at(11.55, .3), [(.16, .60), (.16, .73)], 12, 'bitumen', '#333333'); K.col.append(('circle', F.p(11.55, .3, 0)[:2], .3))
    K.col.append(('rect', q['x0'], q['x1'], q['y0'], q['y1']))
    return F


def booth(K):
    """ТП: brick transformer kiosk, steel doors, skull plate, graffiti."""
    q = TP; S = K.solid; h = q['h']; c = (q['x0'], q['x1'], q['y0'], q['y1']); wm, wt = 'redbrick', (.5, .47, .45)
    for o, n, L in (((c[1], c[3]), (0, 1, 0), c[1] - c[0]), ((c[1], c[2]), (1, 0, 0), c[3] - c[2]), ((c[0], c[3]), (-1, 0, 0), c[3] - c[2]), ((c[0], c[2]), (0, -1, 0), c[1] - c[0])):
        F = Frame((*o, 0), n); p = K.atlas.plane(F, 0, L, -.3, h, 'tp', 30); wall(K.wall, K.atlas, p, [], wm, wt, bands=[(-.3, .35, 'plaster', '#77736c')]); roof_edge(K, F, 0, L, h, .22, th=.16, snow=.3, ice=n == (0, 1, 0))
        if n == (0, 1, 0):
            for a in (.55, 2.35):
                S.bbox(F, a, a + 1.5, 0, .05, .2, 2.45, .006, 'paintmetal', '#56685c'); S.bbox(F, a + .74, a + .76, .05, .06, .22, 2.43, .002, 'bitumen', '#222222'); decal(K, F, 'volt', a + .38, 1.72, .24, .21, .054)
                for z in np.arange(.5, 1.0, .07): S.box(F, a + .15, a + .6, .05, .065, z, z + .025, 'paintmetal', '#56685c', faces='ftu')
                S.bbox(F, a + .69, a + .81, .05, .09, 1.18, 1.26, .01, 'rust', (.45, .45, .45))
            decal(K, F, 'tp', 2.2, 2.78, .70, .22, .006); decal(K, F, 'graf2', 3.2, 1.2, 1.5, .8, .058)
        if n == (1, 0, 0): decal(K, F, 'graf3', 2.9, 1.35, 2.3, 1.1, .005); decal(K, F, 'ad_buy', 4.9, 1.5, .3, .2, .006)
    S.quad([(c[0], c[2], h + .1), (c[1], c[2], h + .1), (c[1], c[3], h + .1), (c[0], c[3], h + .1)], 'snow', sub=1.5); K.col.append(('rect', *c))


def build(K):
    block1(K)
    e2 = lambda num, tint: (lambda F, c: entrance(K, F, c, num, tint, None, posts=False, wm='plaster'))
    sec2 = [('W', 3.2), ('L', 3.2), ('w', 2.6), ('S', 3.4), ('w', 2.6), ('L', 3.2), ('W', 3.8)]
    block9(K, B2, sec2 * 2, 'plaster', (.60, .60, .59), '#3f5148', 'B2', [((40, 14), (0, 1, 0), 12), ((28, -30), (0, -1, 0), 12)], [e2(4, '#4a4f52'), e2(5, '#5b3c33')])
    sec3 = [(t, 3.2) for t in 'LWWLWLwSWL']; sk = lambda a, b, z: (a < 18.2 and b > 5.8 and z < 4.6)
    block9(K, B3, sec3, 'concrete', (.57, .565, .55), '#6a3f35', 'B3', [((-28, 6), (0, 1, 0), 12), ((-40, -26), (0, -1, 0), 12)], [e2(6, '#4d5a61')], sk)
    block4(K); store(K); booth(K)
    for b in (B1, B2, B3, B4):
        F = Frame((*b['o'], 0), b['n']); p, q = F.p(0, 0, 0), F.p(b['L'], -b['D'], 0); K.col.append(('rect', min(p[0], q[0]), max(p[0], q[0]), min(p[1], q[1]), max(p[1], q[1])))
