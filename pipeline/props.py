"""Playground, lamps, benches, fences, bins and the small clutter of a lived-in yard."""
import numpy as np
from core import *
from layout import *
from buildings import Kit, decal, icicles, bar

G = None        # ground height lookup, set by build()


def gz(x, y):
    i = int(np.clip((y - GY0) / PX, 0, GH - 1)); j = int(np.clip((x - GX0) / PX, 0, GW - 1)); return float(G[i, j])


PAINT = ['#b5432f', '#2f6a9e', '#d0a431', '#3f7f52']


def pm(t, snow=.5, mat='paintmetal'): return dict(mat=mat, tint=t, snow=snow)


def planks(K, F, s0, s1, d0, d1, z, th=.032, n=4, gap=.012, mat='woodpaint', tint='#6f8a5c', cap=.07, along=True):
    S = K.solid; w = (d1 - d0 + gap) / n
    for i in range(n):
        a = d0 + i * w; j = K.U(-.004, .004); S.bbox(F, s0 + K.U(-.01, .01), s1 + K.U(-.01, .01), a, a + w - gap, z + j, z + th + j, .005, mat, tint, rot=True, uvo=(K.U(0, 2), K.U(0, 2)))
    if cap: S.pillow(F, s0 + .01, s1 - .01, d0 + .005, d1 - .005, z + th - .004, cap, K.rng, res=.12)


def bench(K, x, y, ang, back=True, L=1.7, tint=None, disturbed=False):
    """Steel-frame entrance bench with painted boards."""
    g = gz(x, y) * .4 + .05; F = world(x, y, g, ang); S = K.solid; t = tint or K.pick(['#54735a', '#7b4a33', '#3d6285', '#9a8b45']); k = pm('#4a4e50')
    for s in (-L / 2 + .18, L / 2 - .18):
        S.tube([F.p(s, .2, -.3), F.p(s, .2, .40), F.p(s, -.18, .40), F.p(s, -.18, -.3)], .018, 7, **k)
        if back: S.tube([F.p(s, -.18, .2), F.p(s, -.20, .45), F.p(s, -.29, .88)], .017, 7, **k)
        S.rod(F.p(s, .2, .12), F.p(s, -.18, .12), .012, 6, **k)
    planks(K, F, -L / 2, L / 2, -.20, .23, .42, n=4, tint=t, cap=0 if disturbed else K.U(.10, .17))
    if disturbed: S.pillow(F, -L / 2 + .02, -.25, -.19, .22, .448, .12, K.rng, res=.1); S.pillow(F, .45, L / 2 - .02, -.19, .15, .448, .09, K.rng, res=.1)
    if back:
        for i in range(2):
            z = .60 + i * .15; d = -.235 - i * .038; B = F.at(0, d, z); S.bbox(B, -L / 2, L / 2, -.012, .016, 0, .11, .005, 'woodpaint', t, rot=True, uvo=(K.U(0, 2), K.U(0, 2)))
        S.pillow(F, -L / 2 + .01, L / 2 - .01, -.30, -.26, .855, .05, K.rng, res=.2, over=.01)
    c, s = np.cos(ang), np.sin(ang); K.col.append(('obb', x, y, L / 2 + .02, .28, ang))


def urn(K, x, y):
    """Cast-concrete bin with a rusty insert."""
    F = world(x, y, gz(x, y) * .5); S = K.solid
    S.lathe(F, [(.17, -.2), (.19, .0), (.24, .50), (.245, .56), (.215, .565), (.20, .50), (.18, .40), (0, .38)], 18, 'concrete', (.47, .47, .46)); S.lathe(F, [(0, .47), (.10, .50), (.17, .48), (.20, .44)], 14, 'snow', (.5, .5, .5))
    S.bbox(F, -.05, .09, -.04, .05, .47, .55, .01, 'smooth', '#a7483c'); K.col.append(('circle', (x, y), .28))


def lamp(K, l, near=True):
    S = K.solid; x, y = l['p']; F = world(x, y, 0, np.radians(l['arm'])); h = l['h']; hd = lamp_head(l)
    if l['kind'] == 'na':                             # reinforced-concrete SV-95 pole, cobra head
        zz = np.linspace(-.2, h - .6, 8); r = np.linspace(.135, .085, 8)
        S.tube([F.p(0, 0, z) for z in zz], r, 8, 'concrete', (.43, .43, .42), snow=.15, uvs=1)
        arm = [F.p(.0, 0, h - 1.5), F.p(.06, 0, h - 1.0), F.p(.2, 0, h - .5), F.p(.6, 0, h - .18), F.p(1.25, 0, h - .02)]
        S.tube(spline(arm, 12), .024, 7, **pm('#6d7274')); A = F.at(1.5, 0, h - .03)
        S.lathe(A.at(-.42, 0, 0), [(.0, .02), (.05, .02), (.05, .03), (0, .03)], 6, 'smooth', '#8a8d8e')
        for a, b, w, q in ((-.34, -.02, .075, .075), (-.02, .40, .135, .09)): S.bbox(A, a, b, -w, w, -.02, q, .03, 'smooth', '#8d9192')
        th = np.linspace(0, np.pi * 2, 13); u = np.linspace(0, 1, 4)[:, None]
        P = A.p(.18 + .19 * np.cos(th)[None] * np.cos(u * 1.5), .115 * np.sin(th)[None] * np.cos(u * 1.5), -.02 - .085 * np.sin(u * 1.5) * np.ones((1, 13))); K.glow.grid(P, 'smooth', (1, .52, .16), flip=True)
        S.pillow(A, -.32, .39, -.12, .12, .082, .07, K.rng, res=.1); col = (1, .50, .15); power = 1500
        for z in (1.4, 1.9): S.tube([F.p(.16 * np.cos(a), .16 * np.sin(a), z) for a in np.linspace(0, 6.28, 9)], .006, 4, 'rust', (.45, .45, .45), caps=False)
        if near: decal(K, F.at(0, .128, 0), 'pole_ad%d' % (int(abs(x)) % 3), 0, 1.55, .17, .25, .006, curl=.02); decal(K, F.at(0, .124, 0), 'pole_no', 0, 2.3, .12, .16, .006)
    else:                                            # galvanised pole with a cheap cold LED retrofit
        S.tube([F.p(0, 0, z) for z in (-.2, 1.2, 1.25, h)], [.07, .07, .045, .04], 9, 'corrzinc', '#82878a', snow=.1); S.bbox(F, -.06, .06, .05, .085, .55, .85, .005, 'paintmetal', '#80868a')
        S.tube([F.p(0, 0, h - .1), F.p(.3, 0, h + .05), F.p(.8, 0, h + .08)], .02, 7, **pm('#80868a')); A = F.at(1.1, 0, h + .02)
        S.bbox(A, -.34, .26, -.11, .11, 0, .06, .012, 'smooth', '#6d7173'); K.glow.quad([A.p(-.1, .085, -.002), A.p(-.1, -.085, -.002), A.p(.22, -.085, -.002), A.p(.22, .085, -.002)][::-1], tint=(.80, .90, 1)); S.pillow(A, -.33, .25, -.1, .1, .055, .06, K.rng, res=.1); col = (.78, .89, 1); power = 900
    K.lights.append(('street', hd, None, power, col, l['kind']))
    if near: K.col.append(('circle', (x, y), .17))


def swing_frame(K, x, y, ang):
    S = K.solid; g = .16; F = world(x, y, g, ang); h = 2.25; w = 3.3
    for s, t in ((-w / 2, PAINT[0]), (w / 2, PAINT[0])):
        for d in (-.85, .85): S.tube([F.p(s * 1.06, d, -.3), F.p(s, d * .03, h)], .030, 9, **pm(t))
        S.rod(F.p(s * 1.03, -.42, h * .5), F.p(s * 1.03, .42, h * .5), .018, 7, **pm(t))
    S.rod(F.p(-w / 2 - .12, 0, h), F.p(w / 2 + .12, 0, h), .034, 10, **pm('#d0a431')); S.pillow(F, -w / 2 - .1, w / 2 + .1, -.026, .026, h + .024, .045, K.rng, res=.2, over=.01)
    out = []
    for i, s in enumerate((-.78, .78)):             # seats are separate so they can move
        m = Mesh('swing%d' % i); P = F.at(s, 0, h); L = 1.72; kk = pm('#6a6e70', .3)
        for q in (-.24, .24):
            m.tube([P.p(q * 1.0, 0, 0), P.p(q, 0, -L * .5), P.p(q, 0, -L)], .0085, 6, **kk); m.tube([P.p(q, .035 * np.cos(a), .035 * np.sin(a)) for a in np.linspace(0, 6.28, 9)], .007, 5, **kk)
            m.tube([P.p(q, 0, -L), P.p(q, -.16, -L - .02), P.p(q, -.20, -L + .02), P.p(q, -.20, -L + .24)], .008, 5, **kk)
        for j in range(3): m.bbox(P, -.27, .27, -.17 + j * .115, -.07 + j * .115, -L - .035, -L - .005, .005, 'woodpaint', PAINT[1 + i], rot=True, uvo=(i, j * .3))
        m.bbox(P, -.27, .27, -.215, -.19, -L + .16, -L + .25, .005, 'woodpaint', PAINT[1 + i], rot=True)
        K2 = K.solid; K.solid = m; m.pillow(P, -.26, .26, -.16, .16, -L - .008, .07 if i else .03, K.rng, res=.08); K.solid = K2
        out.append((m, P.p(0, 0, 0), P.u.copy()))
    K.swings = out; K.marks['swing'] = F.p(0, 0, 1)
    for s in (-w / 2, w / 2):
        for d in (-.8, .8): K.col.append(('circle', F.p(s * 1.05, d, 0)[:2], .09))


def tower(K, F, c, w, zf, h, roof, post):
    """One deck of the slide complex: four tubes, plank deck, barrel roof in sheet steel."""
    S = K.solid; a, b = c - w / 2, c + w / 2; kk = pm(post)
    for s in (a, b):
        for d in (-w / 2, w / 2): S.rod(F.p(s, d, -.3), F.p(s, d, h), .027, 9, **kk)
    planks(K, F, a - .02, b + .02, -w / 2 - .02, w / 2 + .02, zf, n=6, tint='#7c6a52', mat='woodgrey', cap=.10, th=.035)
    for d in (-w / 2, w / 2): S.rod(F.p(a, d, zf - .03), F.p(b, d, zf - .03), .02, 7, **kk)
    for s in (a, b): S.rod(F.p(s, -w / 2, zf - .03), F.p(s, w / 2, zf - .03), .02, 7, **kk)
    th = np.linspace(0, np.pi, 15); R = w / 2 + .07; dd = np.linspace(-w / 2 - .12, w / 2 + .12, 5); T, D = np.meshgrid(th, dd)
    P = F.p(c - R * np.cos(T), D, h + R * .82 * np.sin(T)); S.grid(P, 'paintmetal', roof, flip=True, uv=np.stack([T * R, D], -1)); S.grid(P - np.array([0, 0, .006]), 'paintmetal', roof, flip=False, uv=np.stack([T * R, D], -1))
    t2 = np.linspace(.62, np.pi - .62, 13); d2 = np.linspace(0, 1, 9); T, E = np.meshgrid(t2, d2); q = np.clip(np.minimum(np.minimum(E, 1 - E) * 9, np.minimum(T - .62, np.pi - .62 - T) * 3.2), 0, 1); hs = .15 * (1 - (1 - q) ** 2.5) ** .4 * (1 + .12 * np.sin(E * 9 + T * 4))
    S.grid(F.p(c - (R + hs * .3) * np.cos(T), -w / 2 - .11 + E * (w + .22), h + (R * .82) * np.sin(T) + hs), 'snow', (.5, .5, .5), flip=True)
    for d in (-w / 2, w / 2): S.tube([F.p(c - (w / 2) * np.cos(t), d, h + (w / 2) * .82 * np.sin(t)) for t in th[::2]], .018, 6, **kk)


def rails(K, F, p, q, z0, z1, n, t, r=.011):
    S = K.solid; p, q = np.array(p, float), np.array(q, float)
    S.rod(F.p(*p, z1), F.p(*q, z1), .018, 7, **pm(t)); S.rod(F.p(*p, z0), F.p(*q, z0), .014, 6, **pm(t))
    for u in np.linspace(0, 1, n + 2)[1:-1]: m = p + (q - p) * u; S.rod(F.p(*m, z0), F.p(*m, z1), r, 5, **pm(t))


def slide_complex(K, x, y, ang):
    F = world(x, y, .14, ang); S = K.solid; w = 1.05; zf = 1.35
    tower(K, F, 0, w, zf, 2.75, '#3c5f80', '#8f9698'); tower(K, F, 2.1, w, zf + .2, 3.05, '#c9a42c', '#b9982f')
    # bridge
    planks(K, F, w / 2 + .02, 2.1 - w / 2 - .02, -.42, .42, zf + .08, n=5, tint='#7c6a52', mat='woodgrey', cap=.09)
    for d in (-.45, .45): rails(K, F, (w / 2, d), (2.1 - w / 2, d), zf + .3, zf + .95, 7, '#9aa0a2')
    rails(K, F, (-w / 2, w / 2), (w / 2, w / 2), zf + .2, zf + .85, 7, PAINT[0]); rails(K, F, (2.1 - w / 2, w / 2), (2.1 + w / 2, w / 2), zf + .4, zf + 1.05, 7, PAINT[1]); rails(K, F, (2.1 - w / 2, -w / 2), (2.1 + w / 2, -w / 2), zf + .4, zf + 1.05, 7, PAINT[1])
    # slide off the left tower: bent sheet with tube edges
    L = 3.0; t = np.linspace(0, 1, 15); sx = -w / 2 - t * L; sz = zf + .04 - (zf - .30) * (t ** 1.15 * (1.0) - .05 * np.sin(t * 6.28)); sz[-3:] = np.maximum(sz[-3:], .30); hw = .27; prof = np.array([[-hw, .16], [-hw, .03], [-hw + .04, 0], [hw - .04, 0], [hw, .03], [hw, .16]])
    P = F.p(sx[:, None], prof[None, :, 0], sz[:, None] + prof[None, :, 1]); u2 = np.stack(np.broadcast_arrays(t[:, None] * L, prof[None, :, 0] + .3), -1)
    S.grid(P, 'rust', (.60, .60, .60), flip=True, uv=u2, two=True)
    for d in (-hw, hw): S.tube([F.p(a, d, b + .165) for a, b in zip(sx, sz)], .018, 7, **pm('#2f6a9e'))
    K.solid.grid(F.p((sx[2:-1])[:, None], np.linspace(-hw + .03, hw - .03, 7)[None], sz[2:-1][:, None] + .012 + .05 * np.sin(np.linspace(0, np.pi, 7))[None] ** .6 * (.6 + .5 * np.sin(t[2:-1] * 17))[:, None]), 'snow', (.5, .5, .5), flip=True)
    for a in (.45, .8): i = int(a * 14); [S.rod(F.p(sx[i], d, sz[i]), F.p(sx[i] - .03, d * 1.1, -.3), .017, 7, **pm('#2f6a9e')) for d in (-hw, hw)]
    # steep ladder on the right tower, rails both sides
    zt = zf + .2; x1 = 2.1 + w / 2
    for d in (-.28, .28): S.tube([F.p(x1 + .95, d, -.25), F.p(x1 + .02, d, zt)], .020, 7, **pm('#b9982f')); S.tube([F.p(x1 + 1.02, d, -.2), F.p(x1 + .98, d, .75), F.p(x1 + .05, d, zt + .85), F.p(x1, d, zt + .85)], .016, 7, **pm(PAINT[3]))
    for i in range(6): u = (i + .7) / 6.4; S.bbox(F, x1 + .95 - u * .93 - .09, x1 + .95 - u * .93 + .07, -.27, .27, zt * u - .2 * (1 - u) - .02, zt * u - .2 * (1 - u) + .01, .004, 'woodgrey', (.5, .48, .45), rot=True); S.pillow(F, x1 + .95 - u * .93 - .08, x1 + .95 - u * .93 + .06, -.26, .26, zt * u - .2 * (1 - u) + .006, .035, K.rng, res=.12, rough=.35)
    # climbing ladder on the far side, in candy colours
    for i in range(6): S.rod(F.p(-w / 2 + .03, -w / 2, .2 + i * .25), F.p(w / 2 - .03, -w / 2, .2 + i * .25), .014, 7, **pm(PAINT[i % 4]))
    for s, d, r in [(-w / 2, -w / 2, .1), (w / 2, -w / 2, .1), (-w / 2, w / 2, .1), (w / 2, w / 2, .1), (2.1 - w / 2, -w / 2, .1), (2.1 + w / 2, -w / 2, .1), (2.1 - w / 2, w / 2, .1), (2.1 + w / 2, w / 2, .1)]: K.col.append(('circle', F.p(s, d, 0)[:2], r))
    c = F.p(-w / 2 - L * .55, 0, 0); K.col.append(('obb', c[0], c[1], L * .42, .32, ang)); c = F.p(x1 + .5, 0, 0); K.col.append(('obb', c[0], c[1], .42, .3, ang)); K.marks['slide'] = F.p(1, 0, 1)


def carousel(K, x, y):
    F = world(x, y, .17); S = K.solid; S.rod(F.p(0, 0, -.3), F.p(0, 0, .95), .045, 10, **pm('#8f9698')); R = .95
    S.lathe(F, [(0, .24), (R, .24), (R, .28), (0, .28)], 24, 'paintmetal', PAINT[1])
    K.solid.lathe(F, [(R - .02, .275), (R - .07, .33), (R - .3, .37), (.1, .36), (.05, .34)], 24, 'snow', (.5, .5, .5))
    for i in range(6):
        a = i * np.pi / 3; c, s = np.cos(a), np.sin(a); S.tube([F.p(.05 * c, .05 * s, .9), F.p(.5 * c, .5 * s, .9), F.p(.88 * c, .88 * s, .82), F.p(.9 * c, .9 * s, .26)], .016, 7, **pm(PAINT[i % 4]))
        b = a + np.pi / 6; S.bbox(F.at(.62 * np.cos(b), .62 * np.sin(b), .5, -b), -.16, .16, -.12, .12, 0, .03, .005, 'woodpaint', PAINT[(i + 1) % 4]); S.pillow(F.at(.62 * np.cos(b), .62 * np.sin(b), .5, -b), -.155, .155, -.115, .115, .026, .07, K.rng, res=.08); S.rod(F.p(.62 * np.cos(b), .62 * np.sin(b), .27), F.p(.62 * np.cos(b), .62 * np.sin(b), .5), .014, 6, **pm('#8f9698'))
    K.col.append(('circle', (x, y), 1.02))


def seesaw(K, x, y, ang):
    F = world(x, y, .15, ang); S = K.solid; S.tube([F.p(0, -.3, -.3), F.p(0, -.05, .55), F.p(0, .05, .55), F.p(0, .3, -.3)], .026, 8, **pm(PAINT[3])); t = np.radians(13); L = 1.35
    f = lambda s, d, z: F.p(s * np.cos(t) - z * np.sin(t), d, .58 + s * np.sin(t) + z * np.cos(t))
    S.tube([f(-L, 0, 0), f(0, 0, 0), f(L, 0, 0)], .032, 9, **pm(PAINT[0]))
    for q in (-1, 1):
        S.tube([f(q * .85, -.16, .3), f(q * .85, -.13, .02), f(q * .85, .13, .02), f(q * .85, .16, .3)], .012, 6, **pm('#8f9698'))
        P = [f(q * 1.12 + a, b, .045) for a, b in ((-.15, .13), (-.15, -.13), (.15, -.13), (.15, .13))]; S.quad(P, 'woodpaint', PAINT[2], two=True); S.quad([p - np.array([0, 0, .025]) for p in P], 'woodpaint', PAINT[2], two=True)
        c = f(q * 1.12, 0, .05); S.pillow(Frame(c, F.n), -.14, .14, -.12, .12, 0, .08, K.rng, res=.08)
    K.col.append(('obb', x, y, 1.3, .15, ang))


def sandbox(K, x, y, ang):
    """Sandpit under a tin toadstool."""
    F = world(x, y, .13, ang); S = K.solid; w = .95
    for s0, s1, d0, d1 in ((-w, w, w - .16, w), (-w, w, -w, -w + .16), (-w, -w + .16, -w + .16, w - .16), (w - .16, w, -w + .16, w - .16)): S.bbox(F, s0, s1, d0, d1, -.1, .30, .008, 'woodpaint', PAINT[2] if s1 - s0 > 1 else PAINT[0], rot=s1 - s0 > 1); S.pillow(F, s0 + .005, s1 - .005, d0 + .005, d1 - .005, .295, .13, K.rng, res=.12)
    S.pillow(F, -w + .15, w - .15, -w + .15, w - .15, .05, .20, K.rng, res=.16, p=1.6, rough=.3)
    S.rod(F.p(0, 0, 0), F.p(0, 0, 2.15), .05, 10, **pm('#cfcdc4')); th = np.linspace(0, 2 * np.pi, 25); r = np.linspace(.0, 1, 12)[:, None]; R = 1.15
    P = F.p(R * r * np.cos(th), R * r * np.sin(th), 2.55 - .55 * r ** 1.7 * np.ones((1, 25))); uv = np.stack([R * r * np.cos(th), R * r * np.sin(th)], -1); S.grid(P, 'paintmetal', '#a8382c', flip=False, uv=uv); S.grid(P - np.array([0, 0, .01]), 'paintmetal', '#8d867c', flip=True, uv=uv)
    for i in range(6): a = i * 1.047; S.rod(F.p(.05 * np.cos(a), .05 * np.sin(a), 1.75), F.p(R * .9 * np.cos(a), R * .9 * np.sin(a), 2.07), .012, 6, **pm('#cfcdc4'))
    for i in range(7):
        a = i * .9 + .3; q = R * .84; c = F.p(q * np.cos(a), q * np.sin(a), 2.55 - .55 * .84 ** 1.7); nn = unit(F.u * np.cos(a) * .75 + F.n * np.sin(a) * .75 + Z); u = unit(np.cross(Z, nn)); v = np.cross(nn, u); t2 = np.linspace(0, 6.28, 13)[:-1]
        S.add(np.vstack([c + nn * .012, c + nn * .008 + .085 * (np.cos(t2)[:, None] * u + np.sin(t2)[:, None] * v)]), nn, np.zeros((13, 2)), [[0, 1 + j, 1 + (j + 1) % 12] for j in range(12)], 'smooth', '#d8d6cf')
    hs = np.interp(r[:, 0], [0, .45, .7, .84, .93], [.15, .15, .125, .07, -.015])[:, None] * (1 + .08 * np.sin(th * 3)); m = r[:, 0] < .94
    S.grid(F.p((R * r * np.cos(th))[m], (R * r * np.sin(th))[m], (2.55 - .55 * r ** 1.7 + hs)[m]), 'snow', (.5, .5, .5), flip=False); icicles(K, F.p(-R * .7, R * .7, 2.0), F.p(R * .7, R * .7, 2.0), 6, .04, .18)
    K.col.append(('obb', x, y, w + .02, w + .02, ang))


def arch_ladder(K, x, y, ang):
    F = world(x, y, .15, ang); S = K.solid; th = np.linspace(0, np.pi, 17)
    for d in (-.45, .45): S.tube([F.p(-1.25 * np.cos(t), d, 1.75 * np.sin(t) - .05) for t in th], .022, 8, **pm(PAINT[1]))
    for i, t in enumerate(np.linspace(.22, np.pi - .22, 10)): S.rod(F.p(-1.25 * np.cos(t), -.45, 1.75 * np.sin(t) - .05), F.p(-1.25 * np.cos(t), .45, 1.75 * np.sin(t) - .05), .015, 7, **pm(PAINT[i % 4], .7))
    for s in (-1.25, 1.25): c = F.p(s, 0, 0); K.col.append(('obb', c[0], c[1], .12, .5, ang))


def bars(K, x, y, ang):
    F = world(x, y, .14, ang); S = K.solid
    for i, (s, h) in enumerate(((-1.4, 1.9), (0, 2.2), (1.4, 2.2), (1.4 + 1.2, 1.5))): S.rod(F.p(s, 0, -.3), F.p(s, 0, h), .032, 9, **pm(PAINT[3])); K.col.append(('circle', F.p(s, 0, 0)[:2], .09))
    for a, b, h in ((-1.4, 0, 1.86), (0, 1.4, 2.16), (1.4, 2.6, 1.46)): S.rod(F.p(a, 0, h), F.p(b, 0, h), .016, 8, **pm('#8f9698', .8)); S.pillow(F, a + .05, b - .05, -.012, .012, h + .012, .03, K.rng, res=.2, over=.006)


def tyres(K, pts):
    S = K.solid
    for i, (x, y, a) in enumerate(pts):           # half-buried, hand painted
        F = world(x, y, .17, a); R, r = .26, .085; u = np.linspace(-.25, np.pi + .25, 15)[:, None]; v = np.linspace(0, 2 * np.pi, 11)[None]
        rr = R + r * np.cos(v) * 1.0; P = F.p(rr * np.cos(u), 1.05 * r * np.sin(v) * np.ones_like(u), rr * np.sin(u)); S.grid(P, 'peelpaint', PAINT[i % 4], flip=True, uv=np.stack(np.broadcast_arrays(u * .3, v * .09), -1))
        w = np.linspace(.75, np.pi - .75, 9); q = np.linspace(-1, 1, 5)[None]; hh = (R + r + .002 + .05 * np.sin((w - .75) / (np.pi - 1.5) * np.pi) ** .5)[:, None] * np.ones((1, 5)) - .02 * q ** 2 - .03 * (np.abs(q) > .9); S.grid(F.p(hh * np.cos(w)[:, None], q * .075, hh * np.sin(w)[:, None]), 'snow', (.5, .5, .5), flip=True); K.col.append(('circle', (x, y), .3))


def snowman(K, x, y):
    F = world(x, y, .2, .6); S = K.solid
    def ball(z, r, sx=1, mat='snow', t=(.5, .5, .5), c=(0, 0)):
        u, v = np.meshgrid(np.linspace(0, 2 * np.pi, 21), np.linspace(-np.pi / 2, np.pi / 2, 13)); q = r * (1 + .03 * np.sin(u * 3 + z * 9) * np.cos(v * 4) + .02 * np.sin(u * 7 + v * 5)); S.grid(F.p(c[0] + q * np.cos(u) * np.cos(v) * sx, c[1] + q * np.sin(u) * np.cos(v), z + q * np.sin(v) * .94), mat, t, flip=True)
    ball(.30, .38); ball(.83, .27); ball(1.22, .19, 1.0)
    S.tube([F.p(.0, .17, 1.22), F.p(.01, .34, 1.20)], [.022, .003], 7, 'smooth', '#c9702c')
    for s in (-.065, .065): S.lathe(F.at(s, .172, 1.285), [(0, -.018), (.017, 0), (0, .018)], 7, 'bitumen', '#161616')
    for i in range(3): S.lathe(F.at(0, .262 - .01 * i, .74 + i * .1), [(0, -.016), (.015, 0), (0, .016)], 7, 'bitumen', '#1c1c1c')
    for s in (-1, 1): S.tube([F.p(s * .22, 0, .88), F.p(s * .45, .05, 1.02), F.p(s * .62, .04, 1.16)], [.009, .007, .004], 5, 'bark', (.5, .5, .5), snow=.6); S.tube([F.p(s * .5, .05, 1.06), F.p(s * .58, .1, 1.05)], [.005, .003], 4, 'bark')
    B = F.at(.01, -.02, 1.36); S.lathe(B, [(.155, -.005), (.12, .19), (0, .19)], 16, 'smooth', '#a33a2e'); S.lathe(B, [(.162, -.012), (.162, .004)], 16, 'smooth', '#8d3227'); S.lathe(B, [(.11, .186), (.07, .215), (0, .22)], 12, 'snow'); K.col.append(('circle', (x, y), .42))


def carpet_frame(K, x, y, ang):
    F = world(x, y, .12, ang); S = K.solid; kk = pm('#50665e'); w = 1.5
    for s in (-w, w): S.rod(F.p(s, 0, -.3), F.p(s, 0, 1.95), .036, 9, **kk); K.col.append(('circle', F.p(s, 0, 0)[:2], .1))
    for z in (1.95, 1.35): S.rod(F.p(-w - .05, 0, z), F.p(w + .05, 0, z), .034, 9, **kk); S.pillow(F, -w, w, -.028, .028, z + .026, .05, K.rng, res=.2, over=.01)


def washing(K, x, y, ang):
    F = world(x, y, .12, ang); S = K.solid; L = 5.2; kk = pm('#6a6257', mat='rust')
    for s in (-L / 2, L / 2):
        S.rod(F.p(s, 0, -.3), F.p(s, 0, 2.05), .034, 9, **kk); S.rod(F.p(s, -.75, 2.02), F.p(s, .75, 2.02), .022, 8, **kk); K.col.append(('circle', F.p(s, 0, 0)[:2], .1)); S.pillow(F.at(s, 0, 0, np.pi / 2), -.74, .74, -.018, .018, 2.038, .035, K.rng, res=.2, over=.006)
    for d in (-.7, -.25, .25, .7): K.wires.append((sag(F.p(-L / 2, d, 2.05), F.p(L / 2, d, 2.05), .10, 12), .0028))
    g = np.linspace(0, 1, 13); A, B = np.meshgrid(g, np.linspace(0, 1, 11))             # a bed sheet frozen like a board
    a = -1.5 + A * 1.75; zt = 2.05 - .4 * (.5 - np.abs(a / L)) ** 1 * .5 - .0; S.grid(F.p(a, .25 + .035 * np.sin(A * 15) * (.3 + B) + .05 * B, zt - .03 - B * 1.35), 'smooth', '#b9bcc2', uv=np.stack([A * 1.75, B * 1.35], -1), two=True)
    for q in (.02, .5, .97): S.bbox(F.at(-1.5 + q * 1.75, .25, 1.97), -.007, .007, -.012, .012, -.03, .05, .003, 'woodgrey', (.6, .56, .5))


def fence(K, pts, h=.52, style=0, t='#5b7a4e', step=1.9):
    S = K.solid
    for p, q in zip(pts[:-1], pts[1:]):
        p, q = np.array(p, float), np.array(q, float); L = np.linalg.norm(q - p); n = max(1, int(round(L / step))); ang = np.arctan2(*(q - p)[::-1]); F = world(*p, .10, ang); w = L / n
        for i in range(n + 1): S.rod(F.p(i * w, 0, -.3), F.p(i * w, 0, h + .05), .022, 7, **pm(t))
        for z in (h, .14): S.rod(F.p(0, 0, z), F.p(L, 0, z), .014, 6, **pm(t, .8))
        for i in range(n):
            a, b = i * w, (i + 1) * w
            if style == 0: S.rod(F.p(a, .01, .14), F.p(b, .01, h), .009, 5, **pm(t)); S.rod(F.p(a, -.01, h), F.p(b, -.01, .14), .009, 5, **pm(t))
            elif style == 1:
                for u in np.linspace(a, b, 10)[1:-1]: S.rod(F.p(u, 0, .14), F.p(u, 0, h), .007, 5, **pm(t))
            else: c = (a + b) / 2; S.tube([F.p(c + .17 * np.cos(v), 0, .33 + .17 * np.sin(v)) for v in np.linspace(0, 6.283, 15)], .008, 5, **pm(t)); S.rod(F.p(a, 0, .33), F.p(c - .17, 0, .33), .008, 5, **pm(t)); S.rod(F.p(c + .17, 0, .33), F.p(b, 0, .33), .008, 5, **pm(t))
            S.pillow(F, a + .03, b - .03, -.011, .011, h + .010, .028, K.rng, res=.3, over=.006)
        K.col.append(('obb', *((p + q) / 2), L / 2, .06, ang))


def dumpsters(K):
    """Bin enclosure beside the brick block: profiled-sheet walls, four containers, a cage for plastic."""
    S = K.solid; F = world(18.42, -21.3, .05, -np.pi / 2); L = 4.5; t = '#6b4a38'                      # s runs south, d -> west; flip
    F = Frame((18.42, -25.8, .05), (1, 0, 0)); S.box(F, 0, L, -.02, .02, .05, 1.75, 'corrpaint', t, sub=1)
    for s in (0, L): S.box(F.at(s, 0, 0, np.pi / 2), -1.35 if s == 0 else -1.35, 0, -.02, .02, .05, 1.75, 'corrpaint', t, sub=1)
    for s in (0, 1.5, 3, L): S.rod(F.p(s, -.03, -.2), F.p(s, -.03, 1.8), .03, 7, **pm('#55585a'))
    S.pillow(F, 0, L, -.02, .02, 1.745, .05, K.rng, res=.3, over=.012)
    cols = ['#3f6b4a', '#3f6b4a', '#9a6a2c', '#3b5f86']
    for i, c in enumerate(cols):
        B = F.at(.6 + i * 1.11, .66, 0, K.U(-.07, .07)); w, d, h = .50, .46, 1.0
        if i < 3:
            for a, b in ((-1, 1),):
                P = lambda s, dd, z: B.p(s * (w if z > .5 else w - .07), dd * (d if z > .5 else d - .07), z)
                for q in ([(-1, 1), (1, 1)], [(1, 1), (1, -1)], [(1, -1), (-1, -1)], [(-1, -1), (-1, 1)]): S.quad([P(*q[0], .18), P(*q[1], .18), P(*q[1], h), P(*q[0], h)], 'rust' if i == 1 else 'paintmetal', c, sub=.5, uvo=(i * .7, .2)); S.quad([P(*q[0], h), P(*q[1], h), P(*q[1], .18), P(*q[0], .18)], 'rust', (.42, .42, .42))
            for s in (-w, w): S.rod(B.p(s, -d, h), B.p(s, d, h), .022, 7, **pm(c)); S.rod(B.p(s * 1.09, -.05, .78), B.p(s * 1.09, .12, .78), .018, 6, **pm('#55585a'))
            for q in (-d, d): S.rod(B.p(-w, q, h), B.p(w, q, h), .022, 7, **pm(c))
            for s in (-.3, .3):
                for q in (-.3, .3): S.lathe(B.at(s, q, .1).at(0, 0, 0), [(.0, -.07), (.07, -.02), (.07, .04), (0, .09)], 8, 'bitumen', '#2b2b2b')
            r = K.rng; zf = .86 if i != 1 else .72
            for _ in range(8):                                 # refuse sacks heaped inside
                a, b, q = r.uniform(-.3, .3), r.uniform(-.28, .28), r.uniform(.15, .24); u, v = np.meshgrid(np.linspace(0, 6.283, 13), np.linspace(-1.5, 1.5, 8)); k = q * (1 + .12 * np.sin(u * 5 + a * 30) * np.cos(v * 3) + .07 * np.sin(u * 9 + b * 20)); zz = zf + r.uniform(-.05, .13)
                S.grid(B.p(a + k * np.cos(u) * np.cos(v), b + k * np.sin(u) * np.cos(v), zz + k * np.sin(v) * .8), 'smooth', K.pick(['#2a2c30', '#35557a', '#1f2124', '#8f9296', '#2a2c30']), flip=True, snow=.75)
            decal(K, B.at(0, d + .003), 'bin%d' % i, 0, .66, .34, .20, .004)
        else:                                                   # cage of plastic bottles
            for s in (-w, w):
                for q in (-d, d): S.rod(B.p(s, q, 0), B.p(s, q, 1.35), .018, 6, **pm(c))
            for z in (.05, .7, 1.35):
                for a, b in (((-w, -d), (w, -d)), ((w, -d), (w, d)), ((w, d), (-w, d)), ((-w, d), (-w, -d))): S.rod(B.p(*a, z), B.p(*b, z), .013, 5, **pm(c))
            for a, b in (((-w, d), (w, d)), ((w, d), (w, -d)), ((-w, -d), (-w, d))): P = [B.p(*a, .05), B.p(*b, .05), B.p(*b, 1.35), B.p(*a, 1.35)]; l = np.linalg.norm(P[1] - P[0]); K.net.quad(P, 'smooth', '#7c8387', uv=[(0, 0), (l, 0), (l, 1.3), (0, 1.3)], sub=.5, two=True)
            r = K.rng
            for _ in range(46): a = B.p(r.uniform(-.4, .4), r.uniform(-.36, .36), r.uniform(.1, .95)); dd = unit(r.normal(0, 1, 3) * [1, 1, .4]) * .13; S.tube([a - dd, a - dd * .9, a + dd * .5, a + dd * .8, a + dd], [.012, .042, .042, .018, .014], 7, 'smooth', K.pick(['#9fb0b8', '#8fae93', '#a88a5c', '#a9b6c0', '#7f9a7f']), snow=.5)
            decal(K, B.at(0, d + .018), 'plastic', 0, 1.02, .6, .24, .006)
    K.col.append(('rect', 18.3, 19.62, -25.9, -21.2)); K.marks['bins'] = F.p(2, 1.2, 1)
    for _ in range(6): a = F.p(K.U(.2, 4.3), K.U(1.3, 2.0), 0); litter(K, a[0], a[1])


def litter(K, x, y):
    S = K.solid; z = gz(x, y); r = K.rng; k = r.integers(0, 4); a = r.uniform(0, 6.28); F = world(x, y, z, a)
    if k == 0: S.tube([F.p(-.06, 0, .03), F.p(-.055, 0, .03), F.p(0, .004, .026), F.p(.055, 0, .032), F.p(.06, 0, .032)], [.022, .032, .024, .032, .022], 9, 'smooth', K.pick(['#8c2f2a', '#4b6f52', '#b5b8ba', '#2f4f86']), snow=.35)        # crushed can
    elif k == 1: S.tube([F.p(-.12, 0, .03), F.p(-.118, 0, .03), F.p(.03, 0, .03), F.p(.07, 0, .034), F.p(.12, 0, .036)], [.01, .032, .032, .014, .013], 9, 'smooth', K.pick(['#31513a', '#5b3d22', '#9fb0b8']), snow=.45)
    elif k == 2: S.bbox(F, -.045, .045, -.028, .028, .0, .022, .002, 'smooth', K.pick(['#a33a32', '#d5d5d0', '#33548c']), snow=.2)
    else: g = np.linspace(0, 1, 6); A, B = np.meshgrid(g, g); S.grid(F.p((A - .5) * .16, (B - .5) * .12, .012 + .016 * np.sin(A * 9 + x) * np.cos(B * 7)), 'smooth', K.pick(['#c8c6bf', '#b0a48c', '#c2c8ce']), flip=True, two=True)


def butts(K, x, y, n, R):
    S = K.solid; r = K.rng
    for _ in range(n):
        a, q = r.uniform(0, 6.28), R * r.random() ** .7; X, Y = x + q * np.cos(a), y + q * np.sin(a); z = gz(X, Y) + .004; t = r.uniform(0, 6.28); d = np.array([np.cos(t), np.sin(t), r.uniform(-.15, .15)]); p = np.array([X, Y, z])
        S.tube([p - d * .012, p + d * .004], .0039, 6, 'smooth', '#b0814c'); S.tube([p + d * .004, p + d * r.uniform(.008, .016)], .0036, 6, 'smooth', '#c9c6bf')


def small(K):
    S = K.solid
    # shovel, broom and ice-chipper left by the dvornik
    F = Frame((ENT1[1][0] - 1.9 - .5, 21, 0), (0, -1, 0)); z = gz(ENT1[1][0] - 2.4, 20.7)
    S.tube([F.p(0, .42, z + .25), F.p(.03, .06, z + 1.45)], .015, 7, 'woodgrey', (.62, .56, .48)); B = F.at(0, .46, z + .02); S.grid(B.p(np.linspace(-.22, .22, 7)[None], .03 * np.linspace(0, 1, 4)[:, None] - .03 * np.cos(np.linspace(-1.5, 1.5, 7))[None] - np.linspace(0, .1, 4)[:, None], np.linspace(0, .36, 4)[:, None] * np.ones((1, 7))), 'paintmetal', '#7f8a90', two=True)
    F = F.at(-.45, 0, 0); S.tube([F.p(0, .30, z + .5), F.p(.05, .05, z + 1.55)], .013, 7, 'woodgrey', (.62, .56, .48))
    for i in range(60): a = K.U(0, 6.28); q = K.U(.02, .11); S.tube([F.p(.01, .29, z + .58), F.p(.01 + q * .5 * np.cos(a), .31 + q * .4 * np.sin(a), z + .3), F.p(q * np.cos(a), .34 + q * np.sin(a), z + .02)], [.003, .0022, .0012], 3, 'woodgrey', (.5, .42, .32), caps=False)
    # grit box
    x, y = ENT1[0][0] + 3.5, 18.6; F = world(x, y, gz(x, y) * .5); S.bbox(F, -.5, .5, -.3, .3, -.1, .55, .01, 'woodpaint', '#8a5a2c', rot=True); S.bbox(F, -.54, .54, -.34, .34, .55, .59, .006, 'paintmetal', '#8a5a2c'); S.pillow(F, -.53, .53, -.33, .33, .585, .17, K.rng, res=.1); decal(K, F.at(0, .302), 'sand', 0, .3, .62, .2, .004); K.col.append(('obb', x, y, .55, .35, 0))
    # free-standing notice stand
    x, y = -12.9, 8.6; F = world(x, y, .15, -1.15)
    for s in (-.62, .62): S.rod(F.p(s, 0, -.3), F.p(s, 0, 2.05), .026, 8, **pm('#4d6a80'))
    S.bbox(F, -.66, .66, -.02, .02, .95, 1.92, .006, 'woodpaint', '#4d6a80'); S.quad([F.p(-.72, .2, 1.98), F.p(.72, .2, 1.98), F.p(.72, -.14, 2.06), F.p(-.72, -.14, 2.06)], 'corrzinc', '#7d878c', two=True); S.pillow(F, -.71, .71, -.13, .19, 2.02, .12, K.rng, res=.1)
    decal(K, F, 'stand', 0, 1.435, 1.26, .90, .0225); K.col.append(('obb', x, y, .7, .08, -1.15)); K.marks['stand'] = F.p(0, .9, 1.4)
    for i, n in enumerate(['ad_rent', 'ad_cat', 'ad_plumb', 'ad_windows', 'ad_truck']): decal(K, F, n, -.42 + i * .21 + K.U(-.02, .02), 1.25 + K.U(-.1, .28), *dict(ad_rent=(.15, .21), ad_cat=(.21, .297), ad_plumb=(.148, .21), ad_windows=(.148, .21), ad_truck=(.148, .105))[n], .024 + i * .001, K.U(-.06, .06), curl=.015)
    # "children" sign, house-number post, feeder, hemispheres, manholes
    x, y = 18.9, 4.3; F = world(x, y, .1, np.pi / 2 * 0 + .1); S.rod(F.p(0, 0, -.3), F.p(0, 0, 2.5), .025, 8, mat='corrzinc', tint='#85898b'); tri = [(-.35, 1.85), (.35, 1.85), (0, 2.46)]
    decal(K, F.at(0, .03), 'sign_kids', 0, 2.13, .74, .66, .002); S.add(np.array([F.p(a, .029, b) for a, b in tri]), F.n, np.zeros((3, 2)), [[0, 1, 2]], 'smooth', '#8a8d8e'); S.add(np.array([F.p(a, .027, b) for a, b in tri]), -F.n, np.zeros((3, 2)), [[0, 2, 1]], 'corrzinc', '#8a8d8e'); K.col.append(('circle', (x, y), .07))
    for x, y in ((27.6, 14.9), (27.7, 16.1), (27.6, 18.6), (-29.2, 8.9)):
        F = world(x, y, .06); u = np.linspace(0, np.pi / 2, 7); S.lathe(F, [(.27 * np.cos(a) + .0, .27 * np.sin(a) * .95) for a in u], 16, 'concrete', (.5, .5, .49)); S.lathe(F, [(.265 * np.cos(a), .27 * np.sin(a) * .95 + .07 * np.sin((a - .6) / .97 * 1.57) ** .6) for a in np.linspace(.62, np.pi / 2, 5)], 14, 'snow'); K.col.append(('circle', (x, y), .28))
    for (x, y), z in (((-7.9, 12.1), .010), ((-18.6, 2.6), .145)):
        F = world(x, y, z); S.lathe(F, [(.36, -.03), (.36, .0), (.31, .003), (.305, -.008), (0, -.008)], 26, 'rust', (.34, .34, .36)); [S.bbox(F, a - .035, a + .035, b - .012, b + .012, -.008, .0, .003, 'rust', (.34, .34, .36)) for a in np.arange(-.22, .23, .09) for b in np.arange(-.22, .23, .06) if a * a + b * b < .07]; K.vents.append(np.array([x, y, z + .05]))
    t = TREES[6]; c = np.array([t[0] + .55, t[1] + .1, 2.35]); K.wires.append(([c + [0, 0, .12], c + [0, .02, .9]], .002)); F = Frame(c, (0, -1, 0)); S.bbox(F, -.05, .05, -.05, .05, -.12, .10, .004, 'smooth', '#9fb7c9'); S.pillow(F, -.05, .05, -.05, .05, .098, .04, K.rng, res=.05); decal(K, F, 'milk', 0, -.01, .098, .21, .0515)
    # painted tyre flower bed
    for x, y in ((-24.2, 18.5), (-10.0, 18.4), (6.2, 18.5)): F = world(x, y, .2); u, v = np.meshgrid(np.linspace(0, 6.283, 23), np.linspace(0, 6.283, 9)); S.grid(F.p((.30 + .10 * np.cos(v)) * np.cos(u), (.30 + .10 * np.cos(v)) * np.sin(u), .10 * np.sin(v) + .05), 'peelpaint', '#c6c8c4', flip=True, uv=np.stack([u * .3, v * .1], -1)); S.lathe(F, [(.385, .10), (.33, .19), (.2, .235), (0, .24)], 20, 'snow', (.5, .5, .5))
    for x, _ in ENT1: urn(K, x + (1.5 if x != ENT1[1][0] else -1.5), 17.75); butts(K, x + .9, 18.7, 42, .8); butts(K, x, 19.0, 26, 1.1)
    for _, y in ENT2: urn(K, 26.9, y + 1.45); butts(K, 26.7, y + .7, 30, .9)
    urn(K, -26.6, -3.5); butts(K, -26.3, -2.7, 24, .8); butts(K, -20.9, -14, 48, 1.4); urn(K, -5.8, 2.9)
    for x, y in [(-19.6, -13), (-19.4, -11.3), (-10.5, 9.0), (-4.5, 2.2), (17.8, 4.2), (-26.0, .6), (24.9, -14), (2.0, 11.0), (-21.4, 18.0), (16.0, 18.2), (-13.0, 2.0), (-2.9, -12.6), (13.8, -13.3)]: litter(K, x, y)


def build(K, H):
    global G
    G = H
    for l in LAMPS: lamp(K, l)
    for l in LAMPS_OUT: lamp(K, l, False)
    slide_complex(K, -3.6, -4.6, .12); swing_frame(K, 3.6, -5.2, 1.25); carousel(K, -7.2, -.6); seesaw(K, .6, -.4, .35); sandbox(K, 4.9, .6, .2); arch_ladder(K, -8.2, -6.4, 1.0); bars(K, -3.0, -8.9, .05)
    tyres(K, [(-9.6 + i * .66, 3.1 + .10 * np.sin(i * 1.9), K.U(-.15, .15) + .05) for i in range(8)]); snowman(K, -.9, 1.9)
    bench(K, -5.2, 3.6, np.pi, L=1.6, tint='#3d6285'); bench(K, 7.0, -1.2, np.pi / 2 + .1, tint='#7b4a33'); bench(K, 1.6, -8.3, .1, back=False, tint='#6b6a62')
    for i, (x, y, a) in enumerate(BENCHES): bench(K, x + (.12 if i % 2 else -.05), 18.85, (-np.pi / 2 if i % 2 else np.pi / 2), L=1.35, disturbed=i % 3 == 0)
    for _, y in ENT2: bench(K, 27.1, y - 2.2, -np.pi / 2, L=1.5)
    carpet_frame(K, 14.4, -5.0, .25); washing(K, 11.6, -16.9 + .4, .12); washing(K, 12.6, -10.1, -.06) if False else None
    for a, b in ((-29.4, -23.1), (-18.2, -4.5), (.5, 14.2), (19.2, 25.3)): fence(K, [(a, 20.3), (a, 17.95), (b, 17.95), (b, 20.3)], style=0 if a < 0 else 1, t='#5b7a4e' if a < 0 else '#4f6f86')
    fence(K, [(-17.2, -15.6), (-10.2, -15.4), (-4.4, -14.3)], style=2, t='#8a7d3a'); fence(K, [(-.8, -14.1), (5.6, -15.0), (9.6, -14.4)], style=2, t='#8a7d3a'); fence(K, [(-24.8, 8.0), (-24.8, .2)], style=1, t='#4f6f86'); fence(K, [(-24.9, -4.2), (-24.7, -6.3)], style=1, t='#4f6f86')
    dumpsters(K); small(K)
    # overhead lines: lamp to lamp, and the cable jungle between roofs
    T = [lamp_head(l) * 0 + np.array([*l['p'], l['h'] - .7]) for l in LAMPS_OUT[1::-1] + LAMPS[:4]] + [np.array([*LAMPS_OUT[3]['p'], 7.9])]
    for a, b in zip(T[:-1], T[1:]):
        for o in (0, .28): K.wires.append((sag(a - [0, 0, o], b - [0, 0, o], .55 + o, 18), .0065))
    for a, b, d in (((-24, 21, 14.7), (-28, -4, 26.6), 1.2), ((10, 21, 14.9), (28, 6, 27.0), 1.4), ((-10, -21, 14.9), (-28, -18, 26.7), 1.3), ((12, -21, 14.9), (28, -14, 26.8), 1.0), ((-4, 21, 14.9), (-2, -21, 14.9), 1.7)):
        for o in (0, .35): K.wires.append((sag(np.array(a) + [o, 0, 0], np.array(b) + [o, 0, 0], d + o, 26), .008))
