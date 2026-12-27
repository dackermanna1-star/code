"""Acts 3-5: the sky, escalation, the black noon."""
from shots_a import *
FOLD = pose(BACK, eye=1.5, smirk=.6)
def jets(X, n, burn=1.0):
    X.M = getattr(X, 'M', None) or MD.mats(); J = Instances(MD.jet(X.M), n, 'jet'); E = Instances(exhaust(.36, 6.0), n * 2, 'burn')
    def place(i, p, fwd, bank=0.0, hide=False, ab=1.0, up=(0, 0, 1)):
        J.place(i, p, fwd, up, bank, hide=hide)
        for k, sx in enumerate((-.70, .70)):
            o = E.o[2 * i + k]; o.hide_render = bool(hide or ab < .02)
            if not hide: M_ = np.array(J.o[i].matrix_world); q = M_ @ np.array([sx, 7.0, 0, 1]); E.place(2 * i + k, q[:3], fwd, up, bank, .75 + .35 * ab); o.color = (ab,) * 3 + (1,)
    J.put = place; return J
def skyset(X, z=0, **kw):
    kw.setdefault('sky', dict(cloud=.75)); base(X, radius=kw.pop('radius', 2300), street=kw.pop('street', False), dark=.7, **kw); set_glob(power_c=(0, 0, 0), power_r=700, fog_b=(.15, .062, .034)); set_glob(fog_density=.00062); X.jl = sun(.9, (1, .52, .24), (-.25, -.55, .8), .1, 'fireglow'); return X
def city_fires(X, B, n=16, r=(150, 1500), seed=1, s=(50, 130), lim=None):
    rng = np.random.default_rng(seed)
    for _ in range(n): a = rng.uniform(0, 6.28); q = rng.uniform(*r); B.plume((math.cos(a) * q, math.sin(a) * q, 10), rng.uniform(*s), heat=1.4)
# ================================================================ ACT 3
@shot('16_jets', 4.0)
def s16(X):
    skyset(X); J = jets(X, 7); B = Blasts(24, 1); city_fires(X, B, 20, (200, 1700), 3); off = [(0, 0, 0), (-15, 13, 1.5), (15, 13, -1), (-30, 26, 2.5), (30, 26, 0), (-45, 40, 4), (46, 40, 1)]; st = Tracers(50, 30, .02, (.6, .7, .9), .7); rng = np.random.default_rng(2); sp = rng.uniform(-1, 1, (50, 3)) * [60, 90, 25]; V = 210.0
    tr = Trails([(lambda t, i=i, s=s: np.array([off[i][0] + s * 4.9, 1300 - V * t + off[i][1] + 4, 430 + off[i][2]])) for i in range(4) for s in (-1, 1)], .12, .8, .8, 14, (.55, .60, .70), .45, 0)
    def u(t, f):
        y = 1300 - V * t
        for i, o in enumerate(off): J.put(i, (o[0] + .5 * wob(t, i), y + o[1], 430 + o[2] + .6 * wob(t, i + 3)), (.0, -1, 0), .10 * wob(t, i * 2, .5) + .12 * smooth(t, 2.2, 4), ab=.8 + .3 * abs(wob(t, i, 6)))
        q = sp.copy(); q[:, 1] = (sp[:, 1] + V * t) % 180 - 90; st.update(q + [0, y, 430], np.tile([0, -1.0, 0], (50, 1)), np.full(50, .25)); B.update(t); tr.update(t)
        X.cam(t, key(t, (0, (-34, y - 40, 424)), (2, (-16, y - 27, 427)), (4, (12, y - 21, 437))), (4, y + 10, 429), 27, -.16 + .07 * t, 1.4); set_glob(time=t); X.m.update(exp=1.3, movers=[((0, y + 15, 430), 75, (0, -V, 0))])
    return u
def cockpit_rig(X, eye):
    ck = Instances(MD.cockpit(X.M), 1, 'ck'); X.ckl = point((0, 0, -500), 0, (.25, 1, .5), .05); X.ckr = point((0, 0, -500), 0, (1, .55, .25), .2); return ck
def set_cockpit(X, ck, e, fwd, bank):
    ck.place(0, e, fwd, bank=bank); M_ = np.array(ck.o[0].matrix_world); X.ckl.location = (M_ @ np.array([0, -.42, -.28, 1]))[:3]; X.ckl.data.energy = .35; X.ckr.location = (M_ @ np.array([-.7, .5, .5, 1]))[:3]; X.ckr.data.energy = 3.0; return M_
@shot('17_cockpit', 3.2)
def s17(X):
    skyset(X, sky=dict(cloud=.75, sun_dir=(-.35, -1, .42))); X.M = MD.mats(); ck = cockpit_rig(X, None); h = hero(X); h.wind = np.array([1, 5, 1.]); B = Blasts(24, 1); city_fires(X, B, 20, (100, 1500), 5); hp = np.array([0, 0, 420.0]); J = jets(X, 2); V = 165
    def u(t, f):
        y = 562 - V * t; e = np.array([3 * wob(t, 1, .4), y, 424 + 1.5 * wob(t, 2, .5)]); bank = .10 * wob(t, 3, .7); fw = nz_rows((hp + [0, 0, 6] - e)[None])[0]; M_ = set_cockpit(X, ck, e, fw, bank); p = pose(FOLD, pos=tuple(hp), yaw=180, ring=1.6, ringrot=t * 30, eye=3); h.update(p); light_hero(X, p, k=5, f=3, ring=14)
        for i, s in enumerate((-1, 1)): J.put(i, e + [s * 24, -30 - 6 * i, 2 * s], fw, bank)
        up = M_[:3, 2]; X.cam(t, e + up * .02, e + fw * 60 - up * .8, 23, bank, .5); B.update(t); set_glob(time=t); X.m.update(exp=1.2, hud=dict(t=t, target=(hp + [0, 0, 1.2]).tolist(), lock=smooth(t, .5, 1.9)), shutter=.35)
    return u
def salvo(n, seed, launch, target, spread, tl, T, side=26, up=9):
    """Curving missile paths: drop, ignite, weave, converge."""
    rng = np.random.default_rng(seed); tg = np.asarray(target, float) + rng.normal(0, 1, (n, 3)) * spread; ph = rng.uniform(0, 6.28, n); am = rng.uniform(.5, 1, n)
    def path(i, t):
        if t < tl[i]: return None
        k = (t - tl[i]) / T; p0 = np.asarray(launch(i, tl[i]), float); e = k ** 1.5 if k < 1 else k; w = math.sin(min(k, 1) * math.pi); d = tg[i] - p0; s = np.cross(d, [0, 0, 1.0]); s /= np.linalg.norm(s) + 1e-9; return p0 + d * e + s * w * side * am[i] * math.sin(ph[i] + k * 3) + np.array([0, 0, 1]) * (w * up * am[i] * math.cos(ph[i] * 1.7 + k * 4) - 5 * math.exp(-k * 9) * (1 - math.exp(-k * 30)))
    return path, tg
@shot('18_launch', 3.2)
def s18(X):
    skyset(X); J = jets(X, 5); V = 170.0; jp = lambda i, t: np.array([(i - 2) * 24.0, 900 - V * t + abs(i - 2) * 16, 430 + 3 * (i % 2)]); n = 20; tl = np.array([.35 + .085 * i for i in range(n)]); path, _ = salvo(n, 4, lambda i, t: jp(i % 5, t) + [(-2.6 if i % 2 else 2.6), 1.5, -.6], (0, 0, 432), 8, tl, 2.5, 30, 16); X.M = getattr(X, 'M', None) or MD.mats(); ms = Instances(MD.missile(X.M), n); ex = Instances(exhaust(.13, 3.4), n); tr = Trails([(lambda t, i=i: path(i, t)) for i in range(n)], .34, 1.3, 1.6, 34, (.62, .60, .62), .85, 1.6); B = Blasts(20, 1); city_fires(X, B, 16, (200, 1600), 8); X.hit(.35, .22, 1.2); L = point((0, 0, -500), 0, (1, .6, .3), .5)
    def u(t, f):
        for i in range(5): J.put(i, jp(i, t), (0, -1, 0), .04 * wob(t, i))
        for i in range(n):
            p = path(i, t); on = p is not None
            if on: q = path(i, t + .02); d = q - p; ms.place(i, p, d); ex.place(i, p - nz_rows(d[None])[0] * 1.6, d, hide=t < tl[i] + .10); ex.o[i].color = (1.4,) * 3 + (1,)
            else: ms.place(i, (0, 0, 0), hide=True); ex.place(i, (0, 0, 0), hide=True)
        k = max([i for i in range(n) if t > tl[i] + .08] or [-1]); L.data.energy = 5000 if k >= 0 else 0
        if k >= 0: L.location = path(k, t)
        tr.update(t); B.update(t); j = jp(2, t); X.cam(t, key(t, (0, j + [13, 17, 5.5]), (3.2, j + [6.5, 21, 7.5])), j + [-1, -34, -1.5], 23, -.07, 1.2); set_glob(time=t); X.m.update(exp=1.25, movers=[(jp(2, t), 60, (0, -V, 0))], shutter=.35)
    return u
@shot('19_frozen_salvo', 6.4, spp=5)
def s19(X):
    skyset(X); h = hero(X); Z = 432.0; hp = np.array([0, 0, Z]); n = 34; rng = np.random.default_rng(19); a = rng.uniform(-1.25, 1.25, n); e = rng.normal(.05, .34, n); R = rng.uniform(3.0, 10.0, n); R[:3] = (2.05, 2.7, 3.2); a[:3] = (.20, -.55, .75); e[:3] = (.08, .2, -.12); dr = np.c_[np.sin(a) * np.cos(e), np.cos(a) * np.cos(e), np.sin(e)]; rest = hp + [0, 0, 1.25] + dr * (R + 2.05)[:, None]; X.M = MD.mats(); ms = Instances(MD.missile(X.M), n); ex = Instances(exhaust(.12, 2.6), n); rp = Quads(n, m_ripple('ripple2', AMBER, 4.0)); ts = np.sort(rng.uniform(.25, 1.25, n)); ts[0] = 1.32; Tt = 4.55; To = 5.25
    def pos(i, t):
        b = t - ts[i]
        if t < Tt: return rest[i] + dr[i] * (230 * -b if b < 0 else 2.6 * math.exp(-b * 6) - 2.6 + 0) if b < 0 else rest[i] + dr[i] * (1.2 * (math.exp(-b * 5) - 1))
        q = rest[i] - dr[i] * 1.2; return q + dr[i] * (150 * max(0, t - To - .02 * (i % 6)) ** 1.6)
    tr = Trails([(lambda t, i=i: pos(i, t) + dr[i] * 1.8 if t > ts[i] - 1.6 else None) for i in range(n)], .20, 1.2, 1.5, 22, (.58, .56, .58), .75, .8); sh = Shade(); B = Blasts(20, 1); city_fires(X, B, 14, (150, 1400), 9); X.hit(1.32, .35, 4); X.hit(To, .7, 3); GL = [point((0, 0, -500), 0, (1, .55, .22), .3) for _ in range(2)]
    def u(t, f):
        s0 = pose(FOLD, pos=tuple(hp + [0, 0, .06 * math.sin(t * 1.5)]), yaw=180, head=(8, 0, 0), ringrot=t * 9, eye=1.6); touch = pose(s0, uR=(-.18, -.72, -.50), fR=(.16, -.98, .22), hR=(.10, -.98, .15), nR=(.55, .1, -.80), gR='point', head=(3, 0, -6), smirk=1.0, chest=(-2, 0, 9)); p = lerp_pose(s0, touch, smooth(t, 3.4, 4.35)); p = lerp_pose(p, pose(touch, uR=(-.55, -.80, .10), fR=(-.45, -.88, .25), hR=(-.4, -.85, .4), nR=(0, -.4, -.9), gR='open', yaw=180), smooth(t, To - .25, To)); h.wind = np.array([.8, -2.2 - 14 * math.exp(-((t - 1.3) / .3) ** 2), .5]); h.update(p); light_hero(X, p, (-1.6, -1.8, 1.2), (1.9, -1.4, .7), .75, .9, 1.3)
        fz = smooth(t, .3, 1.0); sh.update(hp + [0, 0, -.35], 12.5 * fz, 0, 0); turn = smooth(t, Tt - .05, Tt + .5)
        for i in range(n):
            q = pos(i, t); b = t - ts[i]; d = -dr[i]; th = math.pi * smooth(t, Tt + .012 * i * .5, Tt + .45 + .006 * i); ax = np.cross(d, [0, 0, 1.0]); d2 = rot(ax, math.degrees(th) * (1 if i % 2 else -1)) @ d; ms.place(i, q, d2, bank=i, hide=b < -1.6); burn = 1.0 if b < 0 else (max(.0, .9 * math.exp(-b * 1.1)) if t < To else 1.7); ex.place(i, q - d2 * 1.6, d2, scale=.6 + .4 * min(burn, 1.3), hide=b < -1.6 or burn < .04); ex.o[i].color = (burn,) * 3 + (1,)
        b = t - ts; k = np.where(b > -.02, np.exp(-np.maximum(b, 0) * .8) + .20, 0) * (1 - turn) * (R < 6.2); P = np.array([pos(i, t) for i in range(n)]); rp.update(P - dr * 2.12, -dr, np.where(b > -.02, .12 + .38 * np.minimum(1, np.maximum(b, 0) * 3), .001), k * .6, t - ts); tr.update(t); B.update(t)
        for i, g in enumerate(GL): g.location = P[i] + dr[i] * 2.4; g.data.energy = 90 * math.exp(-max(0, b[i]) * 1.1) if b[i] > -.1 else 0
        c = hp + [0, 0, 1.45]
        if t < 3.3: q = smooth(t, 0, 3.3); g = -2.15 + .95 * q; D = 6.4 - 1.4 * q; X.cam(t, c + [math.sin(g) * D, math.cos(g) * D * .55 + 1.6, 1.0 - .7 * q], c + [.0, 1.1 - .6 * q, -.1], 25 + 3 * q, .05)
        else: q = smooth(t, 3.3, 5.0); X.cam(t, c + [1.55 - .35 * q, 3.0 + .15 * q - .3 * smooth(t, 5, 6.4), .10], c + [-.05, .55, .02], 32 + 3 * q, -.03)
        set_glob(time=t); X.m.update(exp=1.15, cut=(f == int(3.3 * 24) + 1), rings=[(hp + np.array([0, 2, 1.2]), 90 * (t - To), 6, 1.4 * math.exp(-(t - To) * 3))] if To < t < To + .9 else [], flash=.30 * math.exp(-(t - To) * 10) if t > To else 0, dof=(float(np.linalg.norm(np.array(X.s.camera.location) - c)), .18))
    return u
@shot('20_returned', 3.0)
def s20(X):
    skyset(X); J = jets(X, 6); V = 150.0; jp = lambda i, t: np.array([(i - 2.5) * 26.0, 330 - V * t * .55 + abs(i - 2.5) * 14, 432 + 5 * (i % 3) + 10 * t * (i % 2)]); td = [.75, 1.0, 1.15, 1.45, 1.7, 9]; B = Blasts(26, 4); n = 18; rng = np.random.default_rng(20); jo = rng.integers(0, 5, n); tl = -.3 + .02 * np.arange(n); tgt = [jp(j, td[j]) for j in jo]; src = np.c_[rng.normal(0, 12, n), np.full(n, -60.0), 432 + rng.normal(0, 9, n)]
    def path(i, t): k = (t - tl[i]) / (td[jo[i]] + .01 * (i % 4) - tl[i]); return None if k < 0 or k > 1 else src[i] + (tgt[i] - src[i]) * k ** 1.15 + np.array([math.sin(i * 2.1), 0, math.cos(i * 1.3)]) * 16 * math.sin(k * math.pi)
    X.M = getattr(X, 'M', None) or MD.mats(); ms = Instances(MD.missile(X.M), n); ex = Instances(exhaust(.13, 3.4), n); tr = Trails([(lambda t, i=i: path(i, t)) for i in range(n)], .34, 1.3, 1.5, 26, (.60, .58, .60), .8, 1.5); deb = []; mat = m_plain('jscrap', (.05, .06, .07), .4, .5)
    for i in range(5): q = jp(i, td[i]); B.air(td[i], q, 40, 2.3, .55, (0, -45, -4)); B.air(td[i] + .12, q + [6, -8, 3], 30, 2.2, .3, (4, -55, -8)); deb.append(Ballistic(q, 90, 1.1, 55, mat, i, t0=td[i], spread=3, ground=-900, dirn=(0, -1.0, .1))); X.hit(td[i], .5, 4)
    fall = Trails([(lambda t, i=i: jp(i, td[i]) + np.array([(-1) ** i * 22 * (t - td[i]), -70 * (t - td[i]), -26 * (t - td[i]) ** 2 * 1.6]) if t > td[i] else None) for i in range(5)], 1.1, 1.1, 1.6, 22, (.10, .09, .09), .92, 1.8, 'smoke'); city_fires(X, B, 12, (200, 1500), 10)
    def u(t, f):
        for i in range(6): J.put(i, jp(i, t), (.0, -1, .06 * (i % 2)), .5 * smooth(t, td[i] - .5, td[i]) * (-1) ** i, hide=t > td[i])
        for i in range(n):
            p = path(i, t); on = p is not None; q = path(i, t + .01) if on else None; on = on and q is not None
            if on: ms.place(i, p, q - p); ex.place(i, p - nz_rows((q - p)[None])[0] * 1.6, q - p); ex.o[i].color = (1.5,) * 3 + (1,)
            else: ms.place(i, (0, 0, 0), hide=True); ex.place(i, (0, 0, 0), hide=True)
        tr.update(t); fall.update(t); B.update(t); [d.update(t) for d in deb]; X.cam(t, (62 - 6 * t, 138 - 6 * t, 422), key(t, (0, (-4, 312, 438)), (3, (-12, 176, 432))), 27, .08, 1.3); set_glob(time=t); X.m.update(exp=1.2)
    return u
@shot('21_nose', 3.2)
def s21(X):
    skyset(X, sky=dict(cloud=.75, sun_dir=(-.35, -1, .42))); X.M = MD.mats(); ck = cockpit_rig(X, None); h = hero(X); B = Blasts(20, 1); city_fires(X, B, 16, (100, 1500), 11); V = 190.0; Tb = 1.0; Tw = 2.75; X.hit(Tb, .35, 5); X.hit(Tw, 1.0, 3); st = Tracers(40, 26, .012, (.7, .8, 1.0), .8); rng = np.random.default_rng(3); sp = rng.uniform(-1, 1, (40, 3)) * [22, 60, 14]; em = Embers(140, (5, 5, 5), .02, (1, .55, .16), 14, (0, 9, 0))
    def u(t, f):
        y = 700 - V * t; e = np.array([0, y, 430.0]); bank = .16 * wob(t, 3, .9) - .22 * math.exp(-((t - Tb - .15) / .25) ** 2); fw = np.array([0, -1.0, 0]); M_ = set_cockpit(X, ck, e, fw, bank); on = t >= Tb; hp = e + [.05, -4.3 + 1.35 * smooth(t, 1.5, 2.6), -1.22]; pp = pose(FOLD, pos=tuple(hp), yaw=180, eye=1.9, smirk=1.0, head=(10, 0, 7)); hi = pose(pp, uR=(-.12, -.72, .0), fR=(.22, -.88, .40), hR=(.12, -.92, .30), nR=(.5, 0, -.8), gR='point', chest=(-2, 0, 12)); pp = lerp_pose(pp, hi, smooth(t, 1.75, 2.45))
        if on and not X.__dict__.get('on'): X.on = 1; h.first = True
        if h.first is False: h.shift(np.array([0, -V / 24, 0]))
        h.wind = np.array([1.5 * wob(t, 1, 3), 30, 3 + 2 * wob(t, 2, 3)]); h.gravity = -4; h.update(pp); h.visible(on); light_hero(X, pp, (-1.5, -1.8, .9), (1.8, -1.5, .5), .8 if on else 0, 1.0 if on else 0, 1.2 if on else 0); em.update(t, hp + [0, 0, 1], math.exp(-max(0, t - Tb) * 1.4) if on else 0)
        q = sp.copy(); q[:, 1] = (sp[:, 1] + V * t) % 120 - 70; st.update(q + e, np.tile([0, -1.0, 0], (40, 1)), np.full(40, .3)); up = M_[:3, 2]; X.cam(t, e + up * .03, e + fw * 60 - up * 1.5, 21, bank, .7); B.update(t); set_glob(time=t); w = smooth(t, Tw, 3.2)
        X.m.update(exp=1.15, hud=dict(t=t, target=None, lock=0, lost=t < 1.7, col=(.18, 1, .42) if t < Tb + .1 else (1.0, .22, .12)), shutter=.35, movers=[(e, 14, (0, -V, 0))], flash=.55 * math.exp(-abs(t - Tb) * 16) + 1.4 * w, flash_col=(1, .72, .36), rblur=.06 * math.exp(-abs(t - Tb) * 8), ca=.0012 + .006 * math.exp(-abs(t - Tb) * 6))
    return u
@shot('22_wingwalk', 5.0)
def s22(X):
    skyset(X, street=True, radius=1500); J = jets(X, 3); h = hero(X); B = Blasts(24, 3); city_fires(X, B, 10, (150, 900), 13, (40, 90)); V = 150.0; path = lambda t: np.array([16 * math.sin(t * 1.25 + .4), 560 - V * t, 96 + 16 * math.sin(t * .9)]); bk = lambda t: -.95 * math.cos(t * 1.25 + .4) * .75; TB = (.75, 1.6, 2.45); Td = 4.0; tb = [1.55, 2.4]; em = Embers(200, (9, 9, 7), .035, (1, .55, .16), 14, (0, 22, 0)); gun = Tracers(40, 5, .006, (1, .7, .3), 9); X.hit(Td, .9, 3)
    lp = lambda i, t: path(t) + np.array([-24 if i == 1 else 22, 38 + 12 * i, 10 - 5 * i])
    for i in (1, 2): B.air(tb[i - 1], lp(i, tb[i - 1]), 34, 2.2, .6, (0, -60, 0)); X.hit(tb[i - 1], .4, 4)
    B.air(Td, path(Td), 17, 2.0, .20, (0, -66, 0), .85); B.air(Td + .1, path(Td) + [3, 6, 0], 14, 2.0, .1, (3, -60, 4), .85); deb = Ballistic(path(Td), 160, .9, 60, m_plain('jscrap', (.05, .06, .07), .4, .5), 3, t0=Td, spread=3, ground=0, dirn=(0, -1.2, 0))
    def spot(t):
        """(position, forward) after each blink."""
        d = path(t + .02) - path(t); d /= np.linalg.norm(d); r = np.cross(d, up3); r /= np.linalg.norm(r); u_ = np.cross(r, d); b = bk(t); r2 = r * math.cos(b) + u_ * math.sin(b); u2 = u_ * math.cos(b) - r * math.sin(b); P = path(t)
        if t < TB[0]: return P + r2 * 6.2 - d * 1.5 + up3 * 2.0, 0
        if t < TB[1]: return P + u2 * 3.4 - d * 1.0, 1
        if t < TB[2]: return P + d * 11.5 + u2 * 1.2, 2
        return P + u2 * .72 - d * .6, 3
    def u(t, f):
        P = path(t); d = path(t + .02) - P; J.put(0, P, d, bk(t), hide=t > Td); 
        for i in (1, 2): J.put(i, lp(i, t), path(t + .02 - .1) - path(t - .1), bk(t - .15), hide=t > tb[i - 1])
        s, k = spot(t); jump = t > Td - .12
        if jump: s = path(Td - .12) + [0, -V * .35 * (t - Td + .12), 9 + 16 * (t - Td + .12)]
        if X.__dict__.get('k') != k: X.k = k; h.first = True; X.lp = s
        h.shift(s - X.lp) if not h.first else None; X.lp = s; st = pose(HOVER, uL=(.5, .5, -.7), fL=(.35, .75, -.5), uR=(-.5, .5, -.7), fR=(-.35, .75, -.5), head=(-14, 0, 0), chest=(8, 0, 0), eye=1.7, smirk=.9) if k < 3 or jump else pose(BACK, tL=(.18, -.06, -1), sL=(.05, .06, -1), tR=(-.18, .04, -1), sR=(-.05, .10, -1), foL=(.2, -1, -.38), foR=(-.2, -1, -.38), eye=1.8, smirk=1.0, head=(4, 0, 12)); yaw = math.degrees(math.atan2(d[0], -d[1])); p = pose(st, pos=tuple(s), yaw=yaw + (0 if k < 3 or jump else 180 * smooth(t, 3.0, 3.5)), roll=math.degrees(bk(t)) * .8 if k == 3 and not jump else 0, pitch=34 if k < 3 and not jump else 0, ringrot=t * 30); h.wind = np.array([2 * wob(t, 1, 3), 30, 3]); h.gravity = -3; h.update(p); light_hero(X, p, (-1.6, -1.8, 1.4), (1.9, -1.4, .7), 1.6, 1.5, 1.6); em.update(t, s + up3, max([math.exp(-(t - a) * 5) for a in TB if t >= a] or [0]))
        a = (np.arange(40) / 40 + t * 3) % 1; gd = nz_rows(np.array([d]))[0]; gun.update(P + gd * (9 + 90 * a)[:, None] + np.array([.5, 0, 0]), np.tile(gd, (40, 1)), np.where(np.arange(40) % 4 == 0, 1.0 if .2 < t < 2.4 else 0, 0)); B.update(t); deb.update(t); em_ = P if not jump else path(Td - .12) + [0, -V * .55 * (t - Td + .12), 3 * (t - Td)]
        X.cam(t, em_ + key(t, (0, (-12, 16, 4.6)), (.75, (-10, 16, 4.6)), (1.6, (9, 15, 5.2)), (2.5, (7.5, -14.5, 3.4)), (3.9, (-3.2, -11, 3.0)), (4.35, (-4.2, -21, 5.4)), (5.0, (-5, -26, 6.6))), em_ + key(t, (0, (0, -4, 1)), (2.6, (0, -2, .8)), (3.9, (0, -1, 1.4)), (5, (0, 0, 7.0))), key(t, (0, 26), (2.5, 27), (5, 32)), .10 * math.sin(t * 1.6), 1.3); set_glob(time=t); q = max([math.exp(-abs(t - a) * 14) for a in TB])
        X.m.update(exp=1.25, movers=[(em_ + np.array([0, 4, 0]), 34, (0, -V, 0))], flash=.22 * q + .25 * math.exp(-abs(t - Td) * 9), flash_col=(1, .78, .45), rblur=.03 * q, ca=.0012 + .005 * q, shutter=.45)
    return u
@shot('23_moons', 5.0)
def s23(X):
    skyset(X); MP = np.array([[-98, 40, 478.0], [95, -30, 500], [10, 150, 545]]); MR = (17, 14, 21); Mo = [Moon() for _ in MP]; n = 9; J = jets(X, n); rng = np.random.default_rng(23); j2m = np.arange(n) % 3; tc = 1.5 + .28 * np.arange(n) + rng.uniform(0, .2, n); a0 = rng.uniform(0, 6.28, n); inc = rng.uniform(-.5, .5, n); B = Blasts(26, 4); h = hero(X); hp = np.array([-2, -150, 455.0])
    def path(i, t):
        m = MP[j2m[i]]; T = 2.0; k = (t - tc[i] + T) / T
        if t > tc[i]: return None
        en = np.array([math.cos(a0[i]), math.sin(a0[i]), inc[i]]); tg = np.array([-math.sin(a0[i]), math.cos(a0[i]), .1]); R0 = 120.0
        if k < 0: return m + en * R0 + tg * k * T * 175
        an = a0[i] + 7.5 * (k ** 2.2) + k * 1.4; R = R0 * (1 - k ** 1.7) + MR[j2m[i]] * .8 * k; return m + np.array([math.cos(an) * R, math.sin(an) * R, inc[i] * R * (1 - k)])
    tr = Trails([(lambda t, i=i: path(i, t)) for i in range(n)], 1.0, 1.0, 2.6, 46, (.60, .62, .70), .85, .7); [(B.air(tc[i], path(i, tc[i] - .02), 36, 2.0, .5), X.hit(tc[i], .22, 4)) for i in range(n)]; city_fires(X, B, 14, (200, 1600), 14)
    N = 420; ca = rng.uniform(0, 6.28, N); cr = 1.3 + rng.random(N) * 3.4; ci = rng.normal(0, .18, N); cm = rng.integers(0, 3, N); ch = Chunks(N, rng.uniform(.4, 2.2, (N, 3)), m_plain('jscrap', (.05, .06, .07), .4, .5), 5)
    def u(t, f):
        for i, (o, p, r) in enumerate(zip(Mo, MP, MR)): q = smooth(t, .15 + .3 * i, 1.0 + .3 * i); o.update(p, r * q, 1.0, (.5 - .4 * i, .25 * i, t * (1.3 - .2 * i)), 1.5)
        for i in range(n):
            p = path(i, t); q = path(i, t + .01)
            if p is None or q is None: J.put(i, (0, 0, 0), (0, -1, 0), hide=True)
            else: k = max(0, (t - tc[i] + 2) / 2); J.put(i, p, q - p, 1.1 * min(1, k * 2) + 9 * max(0, k - .55), ab=1.0)
        an = ca + t * 3.2 / cr; R = np.array(MR)[cm] * (cr - .25 * t); P = MP[cm] + np.c_[np.cos(an) * R, np.sin(an) * R, ci * R]; ch.set(P, an * 4, np.where(R > np.array(MR)[cm], smooth(t, .8, 2), 0)); tr.update(t); B.update(t)
        p = pose(OPEN, pos=tuple(hp), yaw=180, eye=1.7, ringrot=t * 22); h.wind = np.array([2, 7, 2]); h.update(p); light_hero(X, p, (-1.6, 1.4, 1.2), (1.8, 1.8, .7), .7, 1.0, 1.0); X.cam(t, hp + [2.6 - .5 * t, -8.2 - .9 * t, .3], hp + [1.0, 30, 7.0 + 1.0 * t], 20 + .4 * t, .06 - .03 * t); set_glob(time=t); X.m.update(exp=1.2, lens_fx=[(p_, r_ * smooth(t, .15 + .3 * i, 1.0 + .3 * i), .6) for i, (p_, r_) in enumerate(zip(MP, MR)) if t > .3 + .3 * i], dof=None)
    return u
@shot('24_corona', 5.0)
def s24(X):
    skyset(X); hp = np.array([0, 0, 450.0]); h = hero(X); n = 12; J = jets(X, n); rng = np.random.default_rng(24); a = np.arange(n) / n * 6.283 + rng.normal(0, .12, n); el = rng.normal(.02, .16, n); D = np.c_[np.cos(a) * np.cos(el), np.sin(a) * np.cos(el), np.sin(el)]; Tf = 1.75; X.hit(Tf, 1.5, 1.5); rj = lambda i, t: 330 - 150 * t if t < Tf else 330 - 150 * Tf; Fl = Flare(200, 2); B = Blasts(30, 4); fr = lambda t: 260 * (1 - math.exp(-max(0, t - Tf) * 1.35)) + 26 * max(0, t - Tf); te = []
    for i in range(n): r = rj(i, Tf); s = Tf + -math.log(max(1e-3, 1 - r / 280)) / 1.45; te.append(s); q = hp + D[i] * r; B.air(s, q, 38, 2.4, .35, tuple(D[i] * 45)); B.air(s + .1, q + D[i] * 12, 28, 2.2, .2, tuple(D[i] * 60))
    deb = [Ballistic(hp + D[i] * rj(i, Tf), 60, 1.3, 70, m_plain('jscrap', (.05, .06, .07), .4, .5), i, t0=te[i], spread=2.5, ground=-999, dirn=tuple(D[i] * 1.6)) for i in range(n)]; tr = Trails([(lambda t, i=i: hp + D[i] * rj(i, t) if t < te[i] else None) for i in range(n)], .5, 1, 1.8, 22, (.58, .58, .62), .8, .6); gun = Tracers(120, 6, .008, (1, .7, .3), 10); gi = rng.integers(0, n, 120); gp = rng.random(120); city_fires(X, B, 16, (200, 1600), 15)
    def u(t, f):
        c = smooth(t, .3, 1.5); o = smooth(t, Tf - .12, Tf + .10); curl = pose(HOVER, uL=(.45, -.62, -.55), fL=(-.72, -.55, .35), hL=(-.7, -.2, .6), nL=(-.2, .9, .2), uR=(-.45, -.62, -.55), fR=(.72, -.55, .35), hR=(.7, -.2, .6), nR=(.2, .9, .2), gL='fist', gR='fist', chest=(18, 0, 0), head=(16, 0, 0), eye=1.5); p = lerp_pose(lerp_pose(pose(FOLD), curl, c), pose(OPEN, eye=2.4), o); p['pos'] = tuple(hp); p['yaw'] = 160 - 20 * t; p['ringrot'] = t * 12 + 160 * o; h.wind = np.array([0, 2, 2]) + np.array([0, 0, 26]) * math.exp(-max(0, t - Tf) * 2) * (t > Tf); h.update(p); light_hero(X, p, k=.8 + 1.0 * c, f=.9, ring=1.2 + 3 * c * (1 - o))
        for i in range(n): J.put(i, hp + D[i] * rj(i, t), -D[i], .2 * wob(t, i), hide=t > te[i])
        q = max(0, t - Tf); fk = (gp + t * 2.4) % 1; gun.update(hp + D[gi] * (np.array([rj(i, t) for i in gi]) * (1 - fk) - 8)[:, None].clip(9), -D[gi], np.where((t < Tf) & (fk < .95), 1.0, 0)); tr.update(t); B.update(t); [q_.update(t) for q_ in deb]
        Fl.update(hp + up3 * 1.2, max(.01, fr(t)), (.62 * math.exp(-q * .85) if t > Tf else 0), power=.0010); D_ = 7.4 - 2.2 * smooth(t, 0, Tf) + 245 * (1 - math.exp(-q * 3.4)) + 12 * q; g = .5 + .16 * t; X.cam(t, hp + [math.sin(g) * D_, math.cos(g) * D_, 1.2 + .30 * D_ * smooth(t, Tf, Tf + 1.4)], hp + [0, 0, 1.0], key(t, (0, 30), (Tf, 30), (Tf + 1, 24), (5, 24)), .05, .6 if t > Tf else 1); set_glob(time=t); R = fr(t)
        X.m.update(exp=1.15, flash=.30 * math.exp(-q * 9) if t > Tf else 0, rings=[(hp, R * 1.15, max(6, R * .10), 1.8 * math.exp(-q * 1.1))] if t > Tf else [], rays=((hp + up3).tolist(), .9 * math.exp(-q * 1.3), False) if t > Tf else None, cut=0 <= t - Tf < .05)
    return u
def blocks(rng, spots, seed=0, cell=6.0): return [Collapse(x, y, w, d, H, k, cell, seed + i, 0, inner=.15) for i, (x, y, w, d, H, k) in enumerate(spots)]
@shot('25_hand', 6.4)
def s25(X):
    spots = [(-150 + 75 * i, 250 + 55 * (i % 3), 36, 36, 150 + 25 * ((i * 7) % 4), (0, 3)[i % 2]) for i in range(8)]; skyset(X, street=True, radius=2300, clear=[(s[0], s[1], 34) for s in spots]); h = hero(X); hp = np.array([0, -70, 205.0]); rng = np.random.default_rng(25); C = blocks(rng, spots); Ha = Hand(1560, 1, 1.5, fat=3.2); B = Blasts(40, 4); a0, a1 = 2.72, .52; T0, T1 = 2.15, 4.7; ang = lambda t: a0 + (a1 - a0) * smooth(t, T0, T1); X.hit(T0, .9, 1.0); X.hit(3.2, .8, .6)
    def when(x, y): g = math.atan2(y - hp[1], x - hp[0]); k = (g - a0) / (a1 - a0); k = min(1, max(0, k)); lo, hi = T0, T1; [(lo, hi) for _ in range(1)]; 
    def cross(x, y):
        g = math.atan2(y - hp[1], x - hp[0]); ts = np.linspace(T0, T1, 200); return float(ts[np.argmin([abs(ang(q) - g) for q in ts])])
    tc = [cross(s[0], s[1]) for s in spots]
    for i, s in enumerate(spots): B.air(tc[i] + .02, (s[0], s[1] - 20, 95), 62, 2.6, .35); B.dust(tc[i] + 1.1, (s[0], s[1] - 20, 0), 95, 4, .9, .85, (0, -3, 2), .1)
    for i in range(46):
        r = rng.uniform(300, 1700); g = rng.uniform(a1, a0); x, y = hp[0] + math.cos(g) * r, hp[1] + math.sin(g) * r; t_ = cross(x, y); B.ground(t_ + rng.uniform(0, .25), (x, y, 5), rng.uniform(90, 200) * (.6 + r / 1700), 3.0, .12)
    deb = [Ballistic((s[0], s[1], 95), 90, 2.2, 38, m_plain('rubble', (.20, .19, .18), .9, noise=.5), i, t0=tc[i], spread=12, up=.9) for i, s in enumerate(spots)]; city_fires(X, B, 8, (400, 1500), 17); em = Embers(260, (14, 14, 10), .03, (1, .62, .22), 10, (0, .5, 2.0))
    def u(t, f):
        k = smooth(t, .3, 1.3); dn = smooth(t, T0 - .15, T0 + .25); sw = smooth(t, T0, T1); st = pose(HOVER, eye=1.6, smirk=.6); p = lerp_pose(st, pose(SKY, eye=2.0, gR='blade'), k); p = lerp_pose(p, pose(HOVER, uR=(-.95, -.35, .02), fR=(-.85, -.50, .05), hR=(-.8, -.55, .05), nR=(0, .1, -1), gR='blade', chest=(4, 0, 26), eye=2.2, smirk=1.0), dn); p = lerp_pose(p, pose(HOVER, uR=(.10, -.92, .05), fR=(.55, -.82, .05), hR=(.6, -.75, .05), nR=(0, .1, -1), gR='blade', chest=(4, 0, -24), eye=2.2, smirk=1.0), sw); p['pos'] = tuple(hp + [0, 0, .1 * math.sin(t)]); p['yaw'] = 180; p['ringrot'] = t * 8; h.wind = np.array([3, 3 - 10 * math.exp(-((t - T0) / .3) ** 2), 1.5]); h.update(p); light_hero(X, p, (-1.7, .3, 1.4), (1.9, 1.7, .7), .7, 1.0, .9)
        hand = h.xf('handR', h.T[h.i['handR']]); g = ang(t); q = smooth(t, 1.0, 1.5)
        if t < T0: Ha.update(hand, math.pi / 2, q)
        else: Ha.update(hand, g, 1.0 * (1 - smooth(t, T1 + .2, T1 + .9)), 1.0, -.130, 1.0, .10, 120.0)
        if t < T0: v = np.array([[0, 0, 0]] * 8, float); up_ = np.array([.0, .10, 1.0]); L_ = 3000 * q ** 3 + .01; r_ = np.array([1.0, 0, 0]); wn, wf = .014, 170.0 * q; set_verts(Ha.me, [hand - r_ * wn, hand + up_ * L_ - r_ * wf, hand + up_ * L_ + r_ * wf, hand + r_ * wn] + [[0, 0, -900]] * 4)
        for i, c in enumerate(C): c.fall(t, tc[i], 70, (.8 if i % 2 else .5, -.4), 95, 9) if t > tc[i] else (c.rest() if f == 0 else None)
        [d.update(t) for d in deb]; B.update(t); em.update(t, hp + [0, 0, 2], .3 + .7 * q); X.cam(t, hp + key(t, (0, (1.4, -4.6, -.2)), (1.4, (1.6, -5.4, -.7)), (T0 + .5, (2.4, -7.6, 2.4)), (6.4, (3.0, -10.5, 3.8))), hp + key(t, (0, (-.3, 4, 1.7)), (1.5, (-.4, 6, 3.3)), (T0 + .4, (-1.5, 30, -5.5)), (6.4, (0, 30, -7.0))), key(t, (0, 27), (1.4, 21), (6.4, 21)), .04); set_glob(time=t); X.m.update(exp=1.2, flash=.25 * math.exp(-max(0, t - T0) * 6) if t > T0 else 0, bloom=1.2)
    return u
# ================================================================ ACT 4
@shot('26_flythrough', 4.6)
def s26(X):
    base(X, dark=.8, radius=1500, sky=dict(cloud=.8)); set_glob(power_c=(0, 0, 0), power_r=60, fog_b=(.15, .062, .034)); h = hero(X); B = Blasts(44, 5); rng = np.random.default_rng(26); V = 118.0; hy = lambda t: 330 - V * t; px = lambda t: np.array([3.5 * math.sin(t * 2.1), hy(t), 13 + 5 * math.sin(t * 1.3)]); deb = []; st = Tracers(70, 14, .012, (1, .75, .5), 1.1); sp = rng.uniform(-1, 1, (70, 3)) * [13, 40, 13]
    for i in range(34): t0 = -.4 + i * .15; y = hy(t0) + 40; s = -1 if i % 2 else 1; (B.air if i % 3 else B.ground)(t0, (s * rng.uniform(14, 19), y, rng.uniform(6, 26) if i % 3 else 0), rng.uniform(20, 32), 2.0, .10, heat=.85)
    for i in range(12): t0 = -.2 + i * .42; y = hy(t0) + 30; deb.append(Ballistic((-17 if i % 2 else 17, y, 16), 110, .8, 26, m_plain('rubble', (.20, .19, .18), .9, noise=.5), i, t0=t0, spread=5, dirn=((1 if i % 2 else -1) * .8, -.6, .5)))
    cars = crowd_cars(X, rng, 34, 320, 5); fly = Pose_FLY = pose(DIVE, neck=(-28, 0, 0), head=(-46, 0, 0), eye=1.8, smirk=.9)
    def u(t, f):
        p0 = px(t); d = px(t + .02) - p0; h.shift(np.array([0, -V / 24, 0])) if not h.first else None; p = pose(fly, pos=tuple(p0), pitch=80, roll=-38 * math.cos(t * 2.1), yaw=math.degrees(math.atan2(d[0], -d[1])), ringrot=t * 90); h.wind = np.array([2 * wob(t, 1, 3), 34, 4]); h.gravity = -2; h.update(p); light_hero(X, p, (-1.6, -2.8, .5), (1.9, -2.6, .3), 2.4, 2.2, 1.4); B.update(t); [q.update(t) for q in deb]
        for i, o in enumerate(cars):
            y0 = o.get('y0'); 
            if y0 is None: o['y0'] = o.location.y; o['x0'] = o.location.x; y0 = o.location.y
            a = t - (330 - y0) / V - .06
            if a > 0: vz = 9 + (i % 5) * 2; b = min(a, 2 * vz / 9.8); o.location = (o['x0'] * (1 + b * .5), y0 - 14 * b, vz * b - 4.9 * b * b); o.rotation_euler = (b * 3, b * (2 + i % 3) * (-1) ** i, o.rotation_euler[2])
        q = sp.copy(); q[:, 1] = (sp[:, 1] + V * .5 * t) % 80 - 45; st.update(q + p0, np.tile([0, -1.0, 0], (70, 1)), np.full(70, .25)); X.cam(t, p0 + key(t, (0, (2.6, -7.5, .2)), (2.2, (-2.2, -6.2, 1.5)), (4.6, (1.4, -4.6, -.6))), p0 + [0, 3.0, 1.3], 19, .16 * math.sin(t * 1.7), 2.0); set_glob(power_r=max(20, 0), time=t); X.m.update(exp=.98, movers=[(p0 + np.array([0, 0, 1]), 4.2, (0, -V, 0))], shutter=.5, rc=(.5, .5), rblur=.018)
    return u
@shot('27_tower', 4.8)
def s27(X):
    base(X, dark=.8, radius=1600, street=False, highway=False, sky=dict(cloud=.85), clear=[(105, 212, 72), (175, 275, 80), (240, 430, 120), (170, 330, 110), (120, 640, 95), (215, 625, 95), (250, 480, 110)]); set_glob(power_c=(-900, 0, 0), power_r=900, fog_b=(.16, .064, .034)); o = X.city.tower; me = o.data; n = len(me.vertices); v = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3).astype(float); B = Blasts(34, 4); rng = np.random.default_rng(27); zc = 62.0; T0 = .5; X.hit(T0, .8, 1.2); X.hit(3.55, 1.6, 1.0); dr = nz_rows(np.array([[-1.0, -.12, 0]]))[0]
    for i in range(5): B.air(T0 + .08 * i, (TOWER[0] + rng.uniform(-22, 22), TOWER[1] - 22, 40 + 9 * i), 58, 2.6, .30)
    for i in range(16): k = i / 15; q = np.r_[np.array(TOWER) + dr[:2] * (60 + 235 * k), 0]; B.dust(3.45 + .07 * k, q, 85, 4, .95, .9, (rng.normal(0, 7), rng.normal(0, 7), 2), .22); (B.ground(3.5 + .08 * k, q, 80, 2.8, .25) if i % 2 else None)
    deb = [Ballistic((TOWER[0], TOWER[1] - 20, 60), 260, 1.7, 40, m_plain('scrap', (.06, .06, .065), .4, .6), 5, t0=T0, spread=12)]; city_fires(X, B, 14, (250, 1200), 19, (60, 150)); h = hero(X); hp = np.array([95.0, 218, 96])
    def u(t, f):
        a = max(0, t - T0); th = min(1.50, .050 * a ** 2.95); w = np.clip((v[:, 2] - zc) / 6, 0, 1); bend = .16 * th * (v[:, 2] - zc).clip(0) / 270; q = v.copy(); z = (v[:, 2] - zc); A = (th + bend * math.sin(min(a, 3) * 1.0)) * w; ax = np.cross(up3, dr); al = v[:, :2] @ dr[:2]; pe = v[:, :2] @ ax[:2]; al2 = al * np.cos(A) + z * np.sin(A); z2 = -al * np.sin(A) + z * np.cos(A); up_ = w > 0; q[up_, 0] = al2[up_] * dr[0] + pe[up_] * ax[0]; q[up_, 1] = al2[up_] * dr[1] + pe[up_] * ax[1]; q[up_, 2] = zc + z2[up_] - zc * smooth(t, 2.6, 3.6) * np.clip(z[up_] / 60, 0, 1) * .92; q[:, 2] = np.maximum(q[:, 2], .2); set_verts(me, q); B.update(t); [d.update(t) for d in deb]
        p = pose(BACK, pos=tuple(hp + [0, 0, .1 * math.sin(t)]), yaw=205, eye=1.5, ringrot=t * 8, head=(2, 0, 10)); h.wind = np.array([4, 2 - 16 * smooth(t, 3.6, 3.9) * math.exp(-max(0, t - 3.7) * 1.5), 1]); h.update(p); light_hero(X, p, (-1.7, .2, 1.4), (1.9, 1.7, .7), .7, 1.0, .9); X.cam(t, hp + [-1.0 + .15 * t, -5.4 - .12 * t, .2], hp + key(t, (0, (5.6, 14, 4.6)), (2.0, (5.2, 14, 4.2)), (4.0, (2.6, 14, 1.6)), (4.8, (2.2, 14, 1.4))), 24, .03); set_glob(time=t); X.m.update(exp=1.25, rings=[(np.r_[np.array(TOWER) + dr[:2] * 180, 0], 130 * (t - 3.55), 14, 1.2 * math.exp(-(t - 3.55) * 2))] if 3.55 < t < 4.6 else [])
    return u
@shot('28_chain', 5.4)
def s28(X):
    skyset(X, radius=3000); set_glob(fog_density=.0006, power_r=350); B = Blasts(64, 6); rng = np.random.default_rng(28); h = hero(X); hp = np.array([0, -1500.0, 640]); EV = []; X.hit(.8, .4, .3)
    for i in range(40):
        t0 = .35 + 4.2 * (i / 40) ** .85; x, y = rng.uniform(-1500, 1500), rng.uniform(-850, 1700); s = rng.uniform(230, 420) * (1 + .5 * (i > 28)); B.ground(t0, (x, y, 0), s, 3.4, .06); EV.append((t0, x, y, s)); B.dust(t0 + .1, (x, y - s * .25, 0), s * .8, 4, .5, .60, (0, -40, 2), .20) if i % 2 else None
    dk = obj('scorch', new_mesh('scorch', np.zeros((40 * 4, 3)), np.arange(160).reshape(-1, 4), [material('scorch', lambda g: (lambda r, n: g.adds(g.emit(g.scale((1.0, .28, .05), (1.0 - r.smooth(.1, .75)) * n.smooth(.45, .7) * 3.0)), g.transp(g.xyz(r.smooth(.55, 1.0), r.smooth(.55, 1.0), r.smooth(.55, 1.0)))))(g.vec('DISTANCE', g.uv(), (.5, .5, 0)) * 2.0, g.noise(g.geo(), .03, 5.0, .65)), fog=False)], None, np.tile([[0, 0], [1, 0], [1, 1], [0, 1]], (40, 1)))); wv = obj('waves', new_mesh('waves', np.zeros((160, 3)), np.arange(160).reshape(-1, 4), [material('gwave', lambda g: (lambda r: g.adds(g.emit(g.scale((1.0, .66, .32), ((r - .9).abs() * -30.0).exp() * g.sep(g.attr('c'))[0] * 1.6)), g.transp()))(g.vec('DISTANCE', g.uv(), (.5, .5, 0)) * 2.0), fog=False)], None, np.tile([[0, 0], [1, 0], [1, 1], [0, 1]], (40, 1)))); wv.data.attributes.new('c', 'FLOAT_COLOR', 'POINT'); Q = np.array([[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0.0]])
    kill = [(o, min([t0 + .12 for t0, ex, ey, s in EV if (ex - x) ** 2 + (ey - y) ** 2 < (s * .42) ** 2] or [99])) for o, x, y, w, H in X.city.b]
    def u(t, f):
        A = np.array([[(x, y, .6) + Q[k] * (s * .75 * smooth(t, t0, t0 + .3) + .001) for k in range(4)] for t0, x, y, s in EV]); set_verts(dk.data, A.reshape(-1, 3)); A = np.array([[(x, y, 1.5) + Q[k] * max(.001, 330 * (t - t0)) for k in range(4)] for t0, x, y, s in EV]); set_verts(wv.data, A.reshape(-1, 3)); c = np.repeat([math.exp(-(t - e[0]) * 1.5) if t > e[0] else 0 for e in EV], 4); set_col(wv.data, 'c', np.c_[c, c, c, c]); [setattr(o, 'hide_render', bool(t > k)) for o, k in kill if k < 99]
        B.update(t); p = pose(OPEN if t > 2.6 else BACK, pos=tuple(hp), yaw=180, eye=1.6, ringrot=t * 10); p = lerp_pose(pose(BACK, pos=tuple(hp), yaw=180, eye=1.6, ringrot=t * 10), pose(OPEN, pos=tuple(hp), yaw=180, eye=2, ringrot=t * 10), smooth(t, 1.8, 3.4)); h.wind = np.array([2, -3, 2.0]); h.update(p); light_hero(X, p, (-1.7, .2, 1.4), (1.9, 1.7, .7), .7, 1.0, .9); X.cam(t, hp + [1.5 - .2 * t, -6.8 - .5 * t, 1.6 + .2 * t], hp + [.6, 30, -6.4], 22, .04); set_glob(time=t); X.m.update(exp=1.2, bloom=1.1)
    return u
# ================================================================ ACT 5 : THE BLACK NOON
def eclipse(X, t, on, d=(0, 1, .30), r=.16, light=1.0):
    X.sky.set(ecl=on, sun_dir=d, sun_r=r, rot=t * .010, stars=.5 + .9 * on, moon=0, glow_amt=1 - on, cloud=.75 - .35 * on, cloud_lit=lerp((.03, .034, .05), (.15, .11, .07), on), zen=lerp((.004, .008, .020), (.0012, .0014, .0024), on), hor=lerp((.013, .021, .040), (.020, .014, .010), on), amb=lerp((.036, .042, .068), (.040, .031, .024), on), amb_s=1.6)
    set_glob(fog_a=lerp((.010, .019, .038), (.020, .0145, .010), on), fog_b=lerp((.15, .062, .034), (.165, .105, .058), on), glow_dir=nz_rows(np.array([d], float))[0], glow_pow=lerp([3], [9], on)[0])
def corona_light(X, d=(0, 1, .30), e=3.2): l = sun(0, (1, .80, .54), tuple(-np.asarray(d, float)), .10, 'corona'); X.cl = l; X.ce = e; return l
@shot('29_rise', 4.4)
def s29(X):
    skyset(X, radius=1500); h = hero(X); h.floor = -1e9; B = Blasts(20, 1); city_fires(X, B, 16, (120, 1300), 21, (70, 150)); em = Embers(420, (16, 16, 18), .03, (1, .60, .20), 12, (0, 0, 5)); corona_light(X); N = 260; rng = np.random.default_rng(29); a = rng.uniform(0, 6.28, N); r = rng.uniform(5, 34, N); z = rng.uniform(-30, 26, N); ch = Chunks(N, np.minimum(rng.pareto(2, N) * .5 + .3, 3)[:, None] * rng.uniform(.5, 1.2, (N, 3)), m_plain('rubble', (.20, .19, .18), .9, noise=.5), 3)
    def u(t, f):
        zc = 300 + 9 * t + 5 * t * t; k = smooth(t, .6, 2.6); hp = np.array([0, 0, zc]); p = lerp_pose(pose(HOVER, eye=1.6), pose(OPEN, eye=2.4, narrow=.1, wide=.4), k); p['pos'] = tuple(hp); p['ring'] = 1 + 2.4 * smooth(t, 1.6, 4.0); p['ringrot'] = 14 * t + 40 * t * t * .5; p['yaw'] = 8; h.wind = np.array([1.5 * wob(t, 1, 2), 1.5, -8 - 4 * t]); h.gravity = -5; h.update(p); light_hero(X, p, k=1.0 + .6 * k, f=.8, ring=1.5 + 3 * k); an = a + t * .5; ch.set(np.c_[np.cos(an) * r, np.sin(an) * r, zc + (z + 5 * t + 26) % 56 - 26], an * 3 + t); em.update(t, hp, .6 + .4 * k); B.update(t); eclipse(X, t, .45 * smooth(t, 2.2, 4.4), (.2, -1, .6), .12)
        X.cam(t, hp + key(t, (0, (1.0, -3.4, -.9)), (4.4, (.7, -5.2, -2.0))), hp + key(t, (0, (0, 0, 1.45)), (4.4, (0, 0, 1.55))), 24, .04); set_glob(time=t); X.m.update(exp=1.2, bloom=1.2)
    return u
@shot('30_black_sun', 7.0)
def s30(X):
    skyset(X, radius=3000, street=True); set_glob(fog_density=.00055, power_r=-1, power_c=(0, 2600, 0)); B = Blasts(30, 1); city_fires(X, B, 22, (250, 2000), 23, (90, 220)); h = hero(X); hp = np.array([0, -900.0, 330]); corona_light(X); em = Embers(260, (30, 60, 26), .045, (1, .70, .36), 6, (.4, -.6, .8)); X.hit(1.6, .5, .25)
    def u(t, f):
        k = smooth(t, .7, 2.6); el = -.24 + .53 * smooth(t, .6, 6.0); d = nz_rows(np.array([[0, 1, el]]))[0]; eclipse(X, t, max(k, .001), tuple(d), .175); X.cl.data.energy = 4.6 * k * smooth(el, -.12, .12); from mathutils import Vector; X.cl.rotation_quaternion = Vector(tuple(-d + np.array([0, 0, -.05]))).to_track_quat('-Z', 'Y'); X.moonlight.data.energy = 1.6 * (1 - k); X.jl.data.energy = .9 * (1 - .7 * k); set_glob(power_r=-1 if t < 1.5 else (t - 1.5) * 1500, time=min(t, 2.0) + .15 * max(0, t - 2))
        B.update(t if t < 2 else 2 + (t - 2) * .12); q = smooth(t, .8, 3.5); p = lerp_pose(pose(HOVER), pose(SKY, gR='claw'), q); p['pos'] = tuple(hp); p['yaw'] = 180; p['ringrot'] = t * 10; p['eye'] = 1.8; p['ring'] = 1.4; h.wind = np.array([1, -5 * k - 1, 1.0]); h.update(p); light_hero(X, p, (-1.7, .3, 1.4), (1.9, 1.7, .7), .5, .7, .8); em.update(t, hp + [0, 20, 4], k); X.cam(t, hp + key(t, (0, (-2.2, -9.5, 2.0)), (7, (-3.4, -15.0, 3.4))), hp + key(t, (0, (3.4, 30, -5.0)), (7, (3.6, 30, 5.2))), 20 - .3 * t, 0, .7); X.m.update(exp=1.15, rays=((d * 1000).tolist(), .55 * k, True), bloom=.9, sat=1.0, streak=1.6, high=(1.06, 1.0, .90), shadow=(1.0, 1.0, 1.02))
    return u
def dial_floor(R=1500):
    def f(g):
        x, y, _ = g.sep(g.coord()); r = g.math('SQRT', x * x + y * y); a = g.math('ARCTAN2', y, x) / (2 * math.pi) + .5; q = g.sep(g.obj('Color'))[0]; n = g.noise(g.geo(), .012, 4.0, .6); ln = lambda c, w: ((r - c).abs() < w) * 1.0; tick = (((a * 12.0).fract() - .5).abs() > .4925) * (r > .62) * (r < .96) + (((a * 60.0).fract() - .5).abs() > .475) * (r > .88) * (r < .96) + (((a * 24.0).fract() - .5).abs() > .494) * (r > .30) * (r < .55); e = (ln(.96, .004) + ln(.88, .0018) + ln(.62, .003) + ln(.55, .0014) + ln(.30, .0022) + tick) * (.5 + 1.0 * n) * q; w = r < q.max(.001) * 1.05; return g.adds(g.emit(g.scale((1.0, .60, .20), e * w * 5.5)), g.transp())
    k = 128; a = np.arange(k) / k * 2 * math.pi; v = np.vstack([[0, 0, 0], np.c_[np.cos(a), np.sin(a), a * 0]]); o = obj('dial', new_mesh('dial', v, np.array([[0, i + 1, (i + 1) % k + 1] for i in range(k)]), [material('dialfloor', f, fog=False)]), (0, 0, 0), (0, 0, 0), R); o.visible_shadow = False; return o
@shot('31_dial', 6.4)
def s31(X):
    skyset(X, radius=2300, street=True); d = (0, 1, .34); corona_light(X); eclipse(X, 0, 1, d, .17); X.cl.data.energy = 4.2; X.moonlight.data.energy = 0; X.jl.data.energy = 0; set_glob(power_c=(0, 0, 0), power_r=99999, fog_density=.00032); D = [dial_floor(1500)]; D[0].location = (0, 0, 46); Ha = Hand(1500, 1, 9); a0 = 2.55; sweep = lambda t: a0 - 3.9 * smooth(t, .9, 6.3) ** 1.05; bl = []
    ash = Cards('dust3', 90, (.34, .25, .16), (.10, .075, .05)); rng = np.random.default_rng(31); ts = np.linspace(0, 6.4, 400); sw = np.array([sweep(q) for q in ts])
    for o, x, y, w, H in X.city.b:
        if math.hypot(x, y) > 1480: continue
        g = math.atan2(y, x); g = g if g <= a0 else g - 2 * math.pi; k = np.searchsorted(-sw, -g); bl.append((o, ts[k] if k < 400 else 99.0, H, o.scale.z, x, y))
    big = [b for b in bl if b[1] < 90]; idx = rng.permutation(len(big))[:240]
    for i in idx: o, tk, H, sz, x, y = big[i]; ash.add(tk + .05, (x, y, 0), rng.uniform(90, 190), 2.6, (0, 0, 8), smoke=1.0, op=.7, anchor=.05, grow=.15, flip=i % 2 == 0)
    ash.items.sort(key=lambda q: q['t0']); em = Embers(900, (1500, 1500, 260), 1.6, (1, .62, .24), 6, (6, 4, 26)); h = hero(X); hp = np.array([0, 0, 420.0])
    def u(t, f):
        g = sweep(t); D[0].color = (smooth(t, .0, 1.3),) * 3 + (1,); Ha.update((0, 0, 50), g, smooth(t, .5, 1.1), 0.0, 9)
        c, s = math.cos(g), math.sin(g); n = np.array([-s, c, 0]); w0, w1 = 90, 1000; E = np.array([c, s, 0]) * 1500; b = np.array([0, 0, 150.0]); set_verts(Ha.me, [b - n * w0, b + E - n * w1 * .5, b + E + n * w1 * .5, b + n * w0] + [[0, 0, -900]] * 4); b2 = np.array([c, s, 0])
        for o, tk, H, sz, x, y in bl:
            if t > tk: k = min(1, (t - tk) / .85); o.scale.z = max(.002, sz * (1 - k * k)); o.hide_render = bool(k >= 1)
        ash.update(t); em.update(t, (0, 0, 130), smooth(t, 1, 3)); p = pose(SKY, pos=tuple(hp), yaw=180, eye=2, ring=2.2, ringrot=t * 20); h.wind = np.array([1, -3, 1]); h.update(p); light_hero(X, p, k=2, f=1, ring=3); q = smooth(t, 0, 6.4); X.cam(t, key(t, (0, (-620, -1560, 860)), (6.4, (420, -1500, 700))), (60, 40, 90), 24, -.03, .5); X.sky.set(rot=t * .01); set_glob(time=t); X.m.update(exp=1.2, sat=.98, bloom=1.1, rays=((nz_rows(np.array([d]))[0] * 1000).tolist(), .4, True), high=(1.06, 1.0, .90), shadow=(1.0, 1.0, 1.02))
    return u
@shot('32_stillness', 6.0, spp=5)
def s32(X):
    X.sky = Sky(); corona_light(X); d = nz_rows(np.array([[0, 1, .175]]))[0]; X.moonlight = sun(0, (1, 1, 1), (0, 0, -1)); eclipse(X, 0, 1, tuple(d), .20); X.cl.data.energy = 5.0; set_glob(fog_density=.0042, fog_height=40, fog_b=(.12, .078, .044)); rng = np.random.default_rng(32)
    def wet(g): n = g.noise(g.geo(), .35, 3.0, .5); return g.bsdf((.004, .004, .005), .045, spec=.8, normal=g.bump(n, .05, .02))
    obj('mirror', new_mesh('mirror', [[-3000, -3000, 0], [3000, -3000, 0], [3000, 3000, 0], [-3000, 3000, 0]], [[0, 1, 2, 3]], [material('mirror', wet)])); X.M = MD.mats(); J = jets(X, 5); T = tanks(X, 4); H = helis(X, 3); me = MD.car(X.M)[0]; RT = lambda *a: rot((0, 0, 1), a[2]) @ rot((1, 0, 0), a[0]) @ rot((0, 1, 0), a[1])
    for i, (x, y, z, f_, b) in enumerate(((-13, 17, 5.2, (.5, -.8, -.35), .9), (15, 30, 9, (-.6, -.7, -.5), -1.1), (-30, 52, 16, (.3, -.6, -.8), 2.2), (27, 66, 21, (-.2, -.9, .3), .4), (4, 88, 26, (.8, -.3, -.4), 1.4))): J.put(i, (x, y, z), f_, b, ab=0)
    for i, (x, y, z, r) in enumerate(((8.5, 13, 2.4, (55, 20, 30)), (-22, 34, 5, (150, 40, 80)), (24, 44, 8, (100, -30, 10)), (-9, 58, 11, (200, 10, 200)))): set_tank(T[i], (x, y, z), 0, 20, 0, RT(*r))
    for i, (x, y, z, r) in enumerate(((-7.5, 34, 8.5, (40, 25, 150)), (38, 76, 17, (-60, 40, 200)), (-46, 88, 19, (80, -20, 40)))): set_heli(H[i], (x, y, z), RT(*r), .013 * i)
    for i in range(12): obj('fc', me, (rng.uniform(-34, 34), rng.uniform(16, 90), rng.uniform(1, 18)), tuple(rng.uniform(0, 6, 3)))
    N = 700; P = np.c_[rng.uniform(-44, 44, N), rng.uniform(5, 110, N), rng.uniform(.2, 26, N)]; P = P[(np.abs(P[:, 0]) > 2.2) | (P[:, 1] > 14)]; N = len(P); ch = Chunks(N, np.minimum(rng.pareto(2.2, N) * .35 + .10, 2.2)[:, None] * rng.uniform(.5, 1.2, (N, 3)), m_plain('rubble', (.20, .19, .18), .9, noise=.5), 3); A = rng.uniform(0, 6, N); h = hero(X); h.floor = 0.; em = Embers(420, (36, 60, 14), .030, (1, .66, .30), 7, (.05, .02, .12)); rp = Quads(8, m_ripple('steps', (1, .72, .36), 1.6))
    def u(t, f):
        y = 6.6 - 1.0 * t; p = walk(t, 1.0, 1.22, .85, pose(chest=(-4, 0, 0), head=(4, 0, 0), smirk=.35 + .5 * smooth(t, 3.4, 4.6), eye=2.0, narrow=.5), pos=(0, y, 0), ringrot=t * 6, ring=1.0); h.wind = np.array([.8, 1.6, .3]); h.update(p); light_hero(X, p, (-1.7, -1.9, 1.3), (2.0, -1.5, .7), .50, .45, 1.0); ch.set(P + np.c_[np.zeros(N), np.zeros(N), .06 * np.sin(t * .6 + A)], A + t * .03); em.update(t, (0, y + 24, 6), .8)
        st = np.array([[(-.09 if i % 2 else .09), 6.6 - .61 * i, .012] for i in range(8)]); ag = t - (np.arange(8) * .61 - .1); rp.update(st, np.tile([0, 0, 1.0], (8, 1)), np.where(ag > 0, .15 + .9 * np.maximum(ag, 0), .001), np.where(ag > 0, np.exp(-np.maximum(ag, 0) * 1.4), 0), ag); X.sky.set(rot=t * .010); X.cam(t, (.55 - .10 * t, y - 4.6 + .30 * t, .42 + .16 * t), (.0, y, 1.28 + .035 * t), 27 + 2.6 * t); set_glob(time=t); X.m.update(exp=1.2, rays=((d * 1000).tolist(), .55, True), sat=.98, streak=1.2, bloom=.9, high=(1.06, 1.0, .90), shadow=(1.0, 1.0, 1.02))
    return u
def earth():
    """Night Earth patch centred on Japan: land mask + city lights painted from Natural Earth data."""
    import cv2, json, struct; fn = f'{WORK}/earth.png'; lon0, lon1, lat0, lat1 = 116.0, 156.0, 22.0, 52.0; S_ = 100; W, H = int((lon1 - lon0) * S_), int((lat1 - lat0) * S_)
    if not os.path.exists(fn):
        import glob as gl; shp = gl.glob(f'{ASSETS}/ne_10m_admin_0_countries/*.shp')[0]; b = open(shp, 'rb').read(); p = 100; land = np.zeros((H, W), np.uint8); jp = land.copy(); dbf = open(shp[:-3] + 'dbf', 'rb').read(); nr, hl, rl = struct.unpack('<IHH', dbf[4:12]); fl = []; o = 32; off = 1
        while dbf[o] != 13: nm = dbf[o:o + 11].split(b'\0')[0].decode(); ln = dbf[o + 16]; fl.append((nm, off, ln)); off += ln; o += 32
        ad = next(x for x in fl if x[0] == 'ADM0_A3'); i = 0
        while p < len(b):
            n = struct.unpack('>i', b[p + 4:p + 8])[0] * 2; q = b[p + 8:p + 8 + n]; name = dbf[hl + i * rl + ad[1]:hl + i * rl + ad[1] + ad[2]].decode().strip(); i += 1; p += 8 + n
            if struct.unpack('<i', q[:4])[0] != 5: continue
            bb = struct.unpack('<4d', q[4:36])
            if bb[2] < lon0 or bb[0] > lon1 or bb[3] < lat0 or bb[1] > lat1: continue
            np_, nt = struct.unpack('<2i', q[36:44]); parts = list(struct.unpack(f'<{np_}i', q[44:44 + 4 * np_])) + [nt]; pts = np.frombuffer(q[44 + 4 * np_:44 + 4 * np_ + 16 * nt], '<f8').reshape(-1, 2)
            for a, c in zip(parts[:-1], parts[1:]):
                P = np.c_[(pts[a:c, 0] - lon0) * S_, (lat1 - pts[a:c, 1]) * S_]; cv2.fillPoly(land, [np.round(P * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); (cv2.fillPoly(jp, [np.round(P * 16).astype(np.int32)], 255, cv2.LINE_AA, 4) if name == 'JPN' else None)
        rng = np.random.default_rng(1); L = np.zeros((H, W), np.float32); C = json.load(open(f'{ASSETS}/dl/places.geojson'))['features']
        def city(lon, lat, pop):
            x, y = (lon - lon0) * S_, (lat1 - lat) * S_; m = int(30 + 3.2 * (pop / 1e3) ** .62); sg = 3 + 1.5 * (pop / 1e6) ** .55 * 7; q = rng.normal(0, sg, (m, 2)) * rng.random((m, 1)) ** .4; X_ = np.clip((x + q[:, 0]).astype(int), 0, W - 1); Y_ = np.clip((y + q[:, 1]).astype(int), 0, H - 1); np.add.at(L, (Y_, X_), .30 * rng.random(m) + .1)
        for c in C:
            lo, la = c['geometry']['coordinates'][:2]
            if lon0 < lo < lon1 and lat0 < la < lat1: city(lo, la, max(c['properties'].get('pop_max') or 5e4, 5e4) * (1.0 if c['properties'].get('adm0_a3') == 'JPN' else .45))
        ys, xs = np.where(jp > 128); co = cv2.dilate(255 - jp, np.ones((13, 13))) > 128; w = np.where(co[ys, xs], 1.0, .22); k = rng.choice(len(ys), 26000, p=w / w.sum()); np.add.at(L, (ys[k], xs[k]), .22 * rng.random(26000) ** 2 + .03); L *= land > 90; L = L * .75 + cv2.GaussianBlur(L, (0, 0), 2.2) * 1.4 + cv2.GaussianBlur(L, (0, 0), 9) * 1.6; L = np.clip(L * .62, 0, 1); cv2.imwrite(fn, np.dstack([(L * 255).astype(np.uint8), jp, land]))   # B lights, G Japan, R land
    return fn, (lon0, lon1, lat0, lat1)
@shot('33_orbit', 8.0)
def s33(X):
    fn, (a0, a1, b0, b1) = earth(); X.sky = Sky(cloud=0., glow_amt=0., stars=1.2, zen=(.0006, .0008, .0014), hor=(.0006, .0008, .0014), under=(.0006, .0008, .0014), amb_s=.25); set_glob(fog_density=0.); R = 637.1; cl, cb = 138.6, 37.2; X.ph = None
    def ll(lon, lat, r=R): a, b = math.radians(lon - cl), math.radians(lat); p = np.array([math.cos(b) * math.sin(a), math.sin(b) * 1.0, math.cos(b) * math.cos(a)]); c, s = math.cos(math.radians(cb)), math.sin(math.radians(cb)); return np.array([p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]) * r - np.array([0, 0, R])
    nx, ny = 90, 70; V = [ll(a0 + (a1 - a0) * i / nx, b0 + (b1 - b0) * j / ny) for j in range(ny + 1) for i in range(nx + 1)]; F = [[j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i] for j in range(ny) for i in range(nx)]; U = [[(v % (nx + 1)) / nx, (v // (nx + 1)) / ny] for f_ in F for v in f_]; tk = ll(139.7, 35.68)
    def surf(g):
        q = glob(g); uv = g.uv(); im = g.img(fn, uv, 'Cubic', 'EXTEND', True); land, jp, li = g.sep(im); p = g.geo(); x, y, z = g.sep(g.vec('SUBTRACT', p, tuple(tk))); r = g.math('SQRT', x * x + y * y); an = g.math('ARCTAN2', x, y) / (2 * math.pi); an = (an + .62).fract()       # 0..1 clockwise from the west
        passed = (an < q['hand_a']) * 1.0; edge = (((an - q['hand_a']).abs() * r * -2.6).exp()) * (q['hand_a'] > .002) * (1.0 - r.smooth(30.0, 138.0)); wave = r < q['shade_r']; dead = (passed + wave).sat() * (.02 + jp).sat(); n = g.noise(p, .06, 6.0, .62); mt = g.noise(p, .35, 5.0, .6); cloud = (n.smooth(.52, .74)) * .75; base = g.mix(land, g.mix(mt, (.0022, .0046, .010), (.0035, .0066, .013)), g.mix(mt, (.0045, .0065, .0085), (.012, .013, .013))); base = g.mix(cloud, base, (.028, .033, .045))
        lights = g.mix(li, (1.0, .46, .14), (1.0, .84, .58)); e = g.vec('ADD', g.scale(base, 1.6), g.scale(lights, li * (1.0 - dead) * (1.0 - cloud * .75) * 2.6)); ember = (jp * passed) * (g.noise(p, 1.2, 5.0, .7).smooth(.56, .72)); e = g.vec('ADD', e, g.scale((1.0, .20, .03), ember * 1.3 * q['shade_c'][0] if False else ember * 1.0)); coast = 0.0; rim = (((r - q['shade_r']).abs() * -.9).exp()) * (q['shade_r'] > .5) * q['hand_on']; e = g.vec('ADD', e, g.scale((1.0, .66, .30), rim * 2.2 + edge * 4.5)); return g.emit(e)
    obj('earth', new_mesh('earth', V, np.array(F), [material('earth', surf, fog=False)], None, U, True)); sph = MB(); sph.loft([[[math.sin(a) * math.cos(b) * (R - 1.2), math.sin(a) * math.sin(b) * (R - 1.2), math.cos(a) * (R - 1.2) - R] for b in np.arange(96) / 96 * 6.2832] for a in np.linspace(.001, 3.14, 64)], 0); obj('ocean', sph.mesh('ocean', [material('ocean', lambda g: g.emit(g.mix(g.noise(g.geo(), .06, 6.0, .62).smooth(.52, .74), (.0045, .0085, .018), (.030, .036, .050))), fog=False)], True))
    def atm(g): w = S(g, g.n('ShaderNodeLayerWeight').outputs['Facing']); e = w ** 5.5 * (1.0 - w.smooth(.93, 1.0)); return g.adds(g.emit(g.scale((.16, .36, .95), e * .9)), g.transp())
    at = MB(); at.loft([[[math.sin(a) * math.cos(b) * (R + 9), math.sin(a) * math.sin(b) * (R + 9), math.cos(a) * (R + 9) - R] for b in np.arange(96) / 96 * 6.2832] for a in np.linspace(.001, 3.14, 90)], 0); obj('atm', at.mesh('atm', [material('atm', atm, fog=False)], True)); Mo = Moon(False); ha = lambda t: .97 * smooth(t, 1.9, 7.2)
    def u(t, f):
        set_glob(time=t, hand_a=ha(t), shade_r=11 * smooth(t, .5, 1.5) if t > .5 else 0, hand_on=1 - smooth(t, 1.6, 2.6)); c = tk + np.array([0, 0, 9]); Mo.update(c, 5.2 * smooth(t, .3, 1.4), 1.0, (.25, .1, t * 1.2)); X.cam(t, key(t, (0, (-30, -215, 160)), (8, (40, -262, 255))), key(t, (0, (4, 6, -4)), (8, (-4, 36, -10))), 27, .06 - .012 * t, .3); X.sky.set(rot=t * .002); X.m.update(exp=1.45, lens_fx=[(c, 5.2 * smooth(t, .3, 1.4), .6)] if t > .6 else [], bloom=1.2, sat=1.05, fade=smooth(t, 7.5, 8.0) * .85)
    return u
@shot('34_final', 5.0, spp=6)
def s34(X):
    X.sky = Sky(); corona_light(X); d = nz_rows(np.array([[.06, 1, .14]]))[0]; X.moonlight = sun(0, (1, 1, 1), (0, 0, -1)); eclipse(X, 0, 1, tuple(d), .42); X.cl.data.energy = 4.2; set_glob(fog_density=.0); h = hero(X); h.wind = np.array([2.2, 1.2, .2]); em = Embers(260, (5, 9, 4), .012, (1, .62, .26), 9, (.18, .05, .22)); T0 = 3.95
    def u(t, f):
        k = smooth(t, 2.0, 3.5); p = lerp_pose(pose(BACK, head=(13, 0, -10), neck=(3, 0, 0), eye=.7, narrow=.95, smirk=0, chest=(-2, 0, 0)), pose(BACK, head=(2, 0, 3), eye=2.0, narrow=.35, smirk=1.0, chest=(-4, 0, 0)), k); p = lerp_pose(p, pose(p, narrow=1.5, eye=.0), smooth(t, T0, T0 + .16)); p['pos'] = (0, 0, 0); p['ringrot'] = t * 5; h.update(p); light_hero(X, p, (-1.3, -1.2, .9), (1.4, -1.0, .35), .30, .22, .9); em.update(t, (0, .5, 1.6), .8); c = h.xf('head', np.array([0, -.06, 1.565]) * 1.1); X.cam(t, c + [.24 - .05 * t, -1.32 + .13 * t, -.02], c + [.02, 0, -.015], 50, .02); X.sky.set(rot=t * .012); X.m.update(exp=1.15, rays=((d * 1000).tolist(), .4, True), dof=(1.25 - .13 * t, .10), streak=1.6, sat=1.0, fade=smooth(t, T0 + .10, T0 + .22), high=(1.06, 1.0, .90), shadow=(1.0, 1.0, 1.02))
    return u
@shot('35_title', 6.0)
def s35(X):
    X.sky = Sky(cloud=0., glow_amt=0.); d = (0, 1, 1.0); eclipse(X, 0, 1, d, .078); X.sky.set(zen=(0, 0, 0), hor=(0, 0, 0), under=(0, 0, 0), stars=.0, cloud=0.); set_glob(fog_density=0.)
    def u(t, f):
        k = smooth(t, .25, 1.4) * (1 - smooth(t, 4.9, 5.8)); X.sky.set(ecl=k, rot=t * .02, sun_r=.078 + .0014 * t); X.s.camera.data.lens = 34; look_at(X.s.camera, (0, 0, 0), (0, 10, 8.80)); bpy.context.view_layer.update(); a = smooth(t, 1.1, 2.1) * (1 - smooth(t, 4.9, 5.7)); X.m.update(exp=1.1, streak=.7, bloom=.8, rays=((0, 1000, 1000), .4 * k, True), text=[dict(s='BLACK NOON', x=.5, y=.76, sz=96, a=a, track=34 + 3 * t, anchor='m', col=(1, .96, .88)), dict(s='It was noon for eleven minutes.', x=.5, y=.885, sz=27, a=smooth(t, 2.6, 3.4) * (1 - smooth(t, 4.9, 5.7)), track=4, anchor='m', col=(.95, .74, .46))])
    return u
