"""Acts 1-2: arrival, police, army."""
from stage import *; from city import *; from hero import *; from fx import *; import models as MD
up3 = np.array([0, 0, 1.0])
# ---------------------------------------------------------------- pose library
HOVER = pose(uL=(.42, .10, -.9), fL=(.30, -.25, -.92), hL=(.2, -.35, -.9), nL=(-.8, -.5, 0), uR=(-.42, .10, -.9), fR=(-.30, -.25, -.92), hR=(-.2, -.35, -.9), nR=(.8, -.5, 0), tL=(.10, -.10, -1), sL=(.03, .22, -.97), tR=(-.09, -.42, -.9), sR=(-.03, .52, -.86), foL=(.1, -.5, -.85), foR=(-.1, -.35, -.92), chest=(-5, 0, 0), head=(9, 0, 0), smirk=.35)
BACK = pose(HOVER, uL=(.36, .42, -.86), fL=(-.52, .46, -.60), hL=(-.9, .15, -.3), nL=(0, 1, 0), uR=(-.36, .42, -.86), fR=(.50, .52, -.62), hR=(.9, .2, -.3), nR=(0, 1, 0), chest=(-7, 0, 0))
RAISE = pose(HOVER, uR=(-.42, -.80, .22), fR=(-.10, -.85, .55), hR=(-.05, -.60, .80), nR=(.05, -.80, -.60), gR='claw', chest=(-4, 0, -14), head=(6, 0, 12), smirk=.7)
SKY = pose(HOVER, uR=(-.35, -.18, .92), fR=(.02, -.12, .99), hR=(.05, -.10, .99), nR=(0, -1, -.1), gR='open', chest=(-9, 0, -8), head=(-16, 0, 6), smirk=.5)
OPEN = pose(HOVER, uL=(.90, -.05, .18), fL=(.88, -.28, .38), hL=(.8, -.3, .5), nL=(-.2, -.9, .3), uR=(-.90, -.05, .18), fR=(-.88, -.28, .38), hR=(-.8, -.3, .5), nR=(.2, -.9, .3), gL='open', gR='open', chest=(-15, 0, 0), spine=(-6, 0, 0), head=(-12, 0, 0), smirk=.8, wide=.3, narrow=0)
DIVE = pose(uL=(.34, .55, -.80), fL=(.22, .40, -.90), hL=(.2, .4, -.9), nL=(-1, 0, 0), uR=(-.34, .55, -.80), fR=(-.22, .40, -.90), hR=(-.2, .4, -.9), nR=(1, 0, 0), gL='blade', gR='blade', tL=(.07, .10, -1), sL=(.02, .22, -.97), tR=(-.07, .02, -1), sR=(-.02, .16, -.98), foL=(.05, -.1, -1), foR=(-.05, -.1, -1), neck=(-16, 0, 0), head=(-28, 0, 0), chest=(-8, 0, 0), smirk=.4)
LAND = pose(hipo=(0, .05, -.40), chest=(28, 0, 10), spine=(14, 0, 0), head=(-12, 0, -4), uR=(-.45, -.45, -.78), fR=(.10, -.35, -.93), hR=(.15, -.55, -.80), nR=(.9, 0, -.2), gR='fist', uL=(.85, .30, -.30), fL=(.80, .40, .15), hL=(.7, .3, .4), nL=(0, -1, 0), gL='open', tL=(.38, -.88, -.25), sL=(.02, .22, -.97), tR=(-.32, .02, -.80), sR=(-.10, .92, -.42), foL=(.2, -1, -.35), foR=(-.1, -.2, -1), smirk=.2)
def army_dir(v=(0, 1, 0)): return np.asarray(v, float)
def base(X, city=True, moon=True, key=1.0, **kw):
    """Night set-up shared by most shots."""
    sk = dict(sun_dir=(-.35, 1, .42), sun_r=.045, moon=1.0 if moon else 0.0); sk.update(kw.pop('sky', {})); X.sky = Sky(**sk); X.moonlight = sun(1.15 * key, (.55, .68, 1.0), kw.pop('moon_dir', (.35, -1, -.75)), .03)
    dark = kw.pop('dark', 0); 
    if dark: X.sky.set(amb_s=1.0 + 1.1 * dark, amb=(.036, .042, .068)); X.moonlight.data.energy *= 1 + 1.1 * dark
    if city: X.city = City(**kw)
    return X
def hero(X, glow=1.0, fill=1.0, warm=(1, .66, .34)):
    h = Hero(); X.h = h; X.hl = [point((0, 0, -500), 0, warm, .35, 'hk'), point((0, 0, -500), 0, (.50, .66, 1.0), .45, 'hf'), point((0, 0, -500), 0, (1, .60, .22), .30, 'hr')]; X.hglow, X.hfill = glow, fill
    nh = bpy.data.collections.new('ring_light_receivers'); nh.objects.link(h.o['hair']); nh.collection_objects[0].light_linking.link_state = 'EXCLUDE'; X.hl[2].light_linking.receiver_collection = nh; return h      # keeps black hair black when the ring glows behind it
def light_hero(X, p, key=(-1.8, -2.4, 1.6), fill=(2.4, -1.4, .8), k=1.0, f=1.0, ring=1.0):
    o = np.asarray(p['pos'], float) + up3 * 1.2; R = rot((0, 0, 1), p['yaw']); a, b, c = X.hl; a.location = o + R @ np.array(key); a.data.energy = 135 * k * X.hglow; b.location = o + R @ np.array(fill); b.data.energy = 95 * f * X.hfill; c.location = X.h.xf('chest', np.array([0, .75, 1.62]) * 1.1); c.data.energy = 60 * ring * X.hglow
def crowd_cars(X, rng, n=26, ymax=300, avoid=26, coll=True):
    M = X.M if hasattr(X, 'M') else MD.mats(); X.M = M; cols = [(.45, .45, .46), (.05, .05, .055), (.30, .02, .02), (.02, .06, .20), (.5, .48, .42)]; me = [MD.car(M, False, c)[0] for c in cols]; out = []
    for _ in range(n):
        y = rng.uniform(avoid, ymax) * rng.choice([-1, 1]); s = rng.choice([-1, 1]); o = obj('car', me[rng.integers(5)], (s * rng.choice([2.3, 6.3, 10.6]), y, 0), (0, 0, (0 if s < 0 else math.pi) + rng.normal(0, .06))); out.append(o)
    return out
def crack_ground(R=9, seed=2, n=260):
    """Buckled asphalt slabs around an impact."""
    rng = np.random.default_rng(seed); a = rng.uniform(0, 2 * math.pi, n); r = R * (.18 + .82 * rng.random(n) ** .8); c = Chunks(n, np.c_[rng.uniform(.4, 1.15, n), rng.uniform(.3, .9, n), rng.uniform(.12, .24, n)] * (1.15 - r / R * .6)[:, None], m_plain('slab', (.055, .055, .058), .75, noise=1.2), seed, 'slabs', .4); c.ax = np.c_[-np.sin(a), np.cos(a), a * 0]; return c, np.c_[np.cos(a) * r, np.sin(a) * r, np.zeros(n)], (1 - r / R), rng.uniform(.2, .95, n)
# ================================================================ ACT 1
@shot('01_aerial', 5.5)
def s01(X):
    base(X, radius=2900, sky=dict(cloud=.9)); set_glob(fog_density=.0008); em = Embers(260, (900, 900, 300), .9, (1, .75, .45), 1.2, (4, 3, .5))
    def u(t, f):
        k = t / 5.5; p = key(t, (0, (-330, -980, 175)), (5.5, (-150, -640, 285))); X.cam(t, p, (120 + 60 * k, 500, 120 + 40 * k), 28, -.03 + .05 * k); X.sky.set(rot=t * .004); set_glob(time=t); em.update(t, p + np.array([100, 400, 0]), .7)
        X.m.update(exp=1.15, fade=1 - smooth(t, 0, 1.2), text=[dict(s='TOKYO', x=.07, y=.80, sz=54, a=smooth(t, 1.2, 2.0) * (1 - smooth(t, 4.6, 5.2)), track=22), dict(s='23:47', x=.072, y=.875, sz=34, a=smooth(t, 1.7, 2.5) * (1 - smooth(t, 4.6, 5.2)), track=9, col=(1, .72, .38))])
    return u
@shot('02_silhouette', 3.5)
def s02(X):
    base(X, radius=1500, street=False, sky=dict(sun_dir=(-.275, .955, .055), sun_r=.125, moon=1.0, cloud=.55), moon_dir=(-.16, -1, -.2), key=2.2); h = hero(X); h.wind = np.array([5.5, 1.5, .5]); set_glob(fog_density=.0007)
    def u(t, f):
        p = pose(BACK, pos=(0, 0, 345 + .12 * math.sin(t * 1.4)), yaw=6, ringrot=t * 10, eye=.25, smirk=0, narrow=.6, head=(14, 0, 0)); h.update(p); light_hero(X, p, k=.30, f=.55, ring=1.2); a = -.42 + .20 * t / 3.5; d = 9.2 - 1.0 * t; c = np.array([0, 0, 346.0]); X.cam(t, c + [math.sin(a) * -d, -math.cos(a) * d, -1.0 + .15 * t], c + [0, 0, .28], 34); set_glob(time=t); X.m.update(exp=1.1, dof=(d, 2.0), bloom=1.2)
    return u
@shot('03_eyes', 2.6, spp=6)
def s03(X):
    base(X, radius=1200, street=False, sky=dict(cloud=.6)); h = hero(X); h.wind = np.array([4.0, 2.5, .5])
    def u(t, f):
        e = smooth(t, .75, 1.15); p = pose(BACK, pos=(0, 0, 345), eye=.02 + 1.15 * e + .6 * math.exp(-((t - 1.15) / .12) ** 2), narrow=1.35 - 1.0 * smooth(t, .5, .95), smirk=.1 + .9 * smooth(t, 1.4, 2.2), head=(12 - 9 * smooth(t, .4, 1.4), 0, -3), neck=(2, 0, 0)); h.update(p); light_hero(X, p, (-1.3, -.9, .9), (1.3, -.9, .35), .30 + .10 * e, .34, 1.1); c = h.xf('head', np.array([0, -.10, 1.574]) * 1.1); X.cam(t, c + [.17 - .03 * t, -.66 + .045 * t, .015], c + [.012, 0, -.006], 62, .03); X.m.update(exp=1.15, dof=(.60 - .045 * t, .16), bloom=1.0 + e * .3, flash=.10 * math.exp(-((t - 1.15) / .06) ** 2), streak=1.5)
    return u
@shot('04_dive', 3.0)
def s04(X):
    base(X, radius=900, street=True); h = hero(X); X.hit(2.2, .5, .1); P = X.city.protos; [obj('B', P[i], (x, y, 0), (0, 0, r)) for i, x, y, r in ((0, 46, 8, 0), (3, -47, 4, 0), (4, 48, 66, 0), (7, -46, 62, 0), (8, 44, -52, 0), (11, -48, -56, 0))]
    glass = m_plain('shard', (.5, .6, .7), .05, .3, emit=(.5, .7, 1.0), estr=.35); sh = [Ballistic((sx * 27, 6 + 4 * sx, 250 - 40 * i), 90, .28, 13, glass, i, t0=.45 + .26 * i, up=-.3, spread=3.5, ground=-500, dirn=(-sx * .9, 0, -.8)) for i in range(6) for sx in (-1, 1)]; st = Tracers(60, 9, .008, (.6, .75, 1.0), 1.6); rng = np.random.default_rng(1); sp = rng.uniform(-1, 1, (60, 3)) * [9, 9, 30]; zf = lambda t: 335 - 34 * t - 24 * t * t
    def u(t, f):
        z = zf(t); v = -34 - 48 * t; h.wind = np.array([0, 0, 26 + 8 * t]); h.gravity = 0; p = pose(DIVE, pos=(0, 0, z), pitch=168 + 4 * wob(t, 3), roll=10 * math.sin(t * 1.5), yaw=t * 26, eye=1.2, ringrot=t * 60); h.update(p); light_hero(X, p, (-1.6, -2.2, -1.2), (2.2, -1.4, .4), .9, .9)
        a = .7 + t * .50; c = np.array([0, 0, z + .8]); d = 5.6 - .6 * t; X.cam(t, c + [math.sin(a) * d * .82, -math.cos(a) * d * .82, 3.3 - .9 * t], c + [0, 0, .42], 21, .25 * math.sin(t * 1.3)); [q.update(t) for q in sh]; q = sp + [0, 0, 0]; q[:, 2] = (sp[:, 2] - v * t * .2) % 60 - 30; st.update(q + c, np.tile([0, 0, -1.0], (60, 1)), np.full(60, .30)); X.m.update(exp=1.15, movers=[((0, 0, z + 1), 3.4, (0, 0, v))], shutter=.55)
    return u
@shot('05_impact', 4.0)
def s05(X):
    base(X, radius=900); rng = np.random.default_rng(5); h = hero(X); cars = crowd_cars(X, rng, 22, 130, 24); T0 = .42; X.hit(T0, 1.5, 2.2); B = Blasts(14, 1, sky=(.05, .055, .08)); sl, sp, sk, sr = crack_ground(); deb = [Ballistic((0, 0, .3), 420, .34, 17, m_plain('slab', (.055, .055, .058), .75, noise=1.2), 3, t0=T0, up=1.1, spread=2.0, spin=9)]; fl = point((0, 0, -500), 0, (1, .74, .42), .6); near = [(o, np.array(o.location), rng.uniform(.6, 1.4), rng.normal(0, 1)) for o in cars if abs(o.location.y) < 62]
    for i in range(12): a = i / 12 * 6.283; B.dust(T0 + .02 * i, (math.cos(a) * 3.0, math.sin(a) * 3.0, 0), 9, 2.9, .75, .8, (math.cos(a) * 7, math.sin(a) * 7, .2), .20)
    def u(t, f):
        a = t - T0; z = max(0.0, (T0 - t) * 150); land = a >= 0; rise = smooth(a, 1.25, 2.9); q = lerp_pose(pose(LAND, pos=(0, 0, 0), yaw=-18), pose(pos=(0, 0, 0), yaw=-14, head=(4, 0, -10), smirk=.35, eye=1.25), rise) if land else pose(DIVE, pos=(0, 0, z), pitch=172); 
        if land and not X.__dict__.get('ld'): X.ld = 1; h.first = True
        h.floor = .0; h.gravity = -9.8; h.wind = np.array([0, 3, 9.0]) * math.exp(-max(a, 0) * 1.6) if land else np.array([0, 0, 40.0]); h.update(q); h.visible(z < 60); light_hero(X, q, (-1.9, -2.2, 1.0), (2.2, -1.2, .6), .9, .9)
        g = 1 - math.exp(-max(a, 0) * 14) if land else 0; pos = sp * (1 + .10 * g) + np.array([0, 0, -.2]); pos[:, 2] += g * (.10 + .42 * np.sin(np.clip(1 - sk, 0, 1) * math.pi) * sr); sl.set(pos if land else pos - [0, 0, 4], sr * g * .62); [d.update(t) for d in deb]; B.update(t)
        for o, p0, k, s in near:
            d = np.linalg.norm(p0[:2]); w = max(0, a - d / 85); v = max(0, 1 - d / 62); T = 2 * 6.5 * v * k / 9.8; b = min(w, T); o.location = p0 + np.r_[p0[:2] / d * 8 * v * b, max(0, 6.5 * v * k * b - 4.9 * b * b)]; o.rotation_euler = (s * b * 2.2 * v, b * k * 1.6 * v * np.sign(s), o.rotation_euler[2])
        fl.location = (0, 0, 1.2); fl.data.energy = 26000 * math.exp(-max(a, 0) * 7) if land else 0; set_glob(power_c=(0, 0, 0), power_r=max(-1, (a - .7) * 58), time=t)
        X.cam(t, key(t, (0, (7.6, -11.5, 1.0)), (1.2, (6.6, -10.0, .85)), (4.0, (3.4, -5.6, 1.15))), key(t, (0, (0, 0, 2.6)), (.9, (0, 0, .9)), (4, (0, 0, 1.55))), 24 + 5 * smooth(t, 1.5, 4)); X.m.update(exp=1.12, flash=.75 * math.exp(-abs(a) * 12) if land else 0, rings=[((0, 0, .5), 95 * a, 7, 1.7 * math.exp(-a * 3))] if land and a < 1.2 else [], cut=0 <= a < 1 / 24)
    return u
@shot('06_walk', 5.0)
def s06(X):
    base(X, radius=900); rng = np.random.default_rng(6); h = hero(X); cars = crowd_cars(X, rng, 30, 220, 16); [setattr(o, 'rotation_euler', (0, 0, o.rotation_euler[2] + rng.normal(0, .7))) for o in cars]; B = Blasts(18, 1); L = []
    for x, y, s in ((-9, 26, 9), (8, 34, 12), (-4, 58, 15), (11, 72, 16), (-12, 92, 20)): B.plume((x, y, .2), s, heat=1.25); L.append(point((x, y, 2.5), 0, (1, .45, .14), .9))
    for i in range(6): B.dust(-1.0 + i * .12, (rng.uniform(-11, 11), 16 + i * 5, 0), 15, 7, .55, .50, (0, -1.5, .15), .05)
    em = Embers(420, (26, 60, 12), .026, (1, .42, .10), 10, (.6, -1.6, 1.0)); h.wind = np.array([1.0, 3.0, .4]); h.floor = 0.
    def u(t, f):
        y = 5.2 - 1.12 * t; p = walk(t, 1.12, 1.16, 1.0, pose(chest=(-3, 0, 0), head=(5, 0, 0), smirk=.25 + .55 * smooth(t, 2.6, 3.8), eye=1.3, narrow=.5), pos=(0, y, 0), yaw=0, ringrot=t * 9); h.update(p); light_hero(X, p, (-1.7, -1.8, 1.3), (2.0, -1.4, .7), .62, .60, 1.2); B.update(t); em.update(t, (0, y + 14, 5)); [setattr(l.data, 'energy', 1500 * (1 + .35 * wob(t, i, 3))) for i, l in enumerate(L)]
        X.cam(t, (.75 - .12 * t, y - 4.3 + .20 * t, .55 + .12 * t), (0, y, 1.22 + .035 * t), 35 + 2.4 * t); set_glob(power_c=(0, 0, 0), power_r=130 + 70 * t, time=t); X.m.update(exp=1.15, dof=(4.2 - .15 * t, 1.0))
    return u
# ================================================================ ACT 2
def police_line(X, y=-30, n=6, seed=3):
    X.M = getattr(X, 'M', None) or MD.mats(); b, l = MD.car(X.M); rng = np.random.default_rng(seed); out = []
    for i in range(n):
        x = -10.5 + 21 * i / (n - 1); r = math.pi + rng.uniform(-.5, .5) + (.5 if i % 2 else -.5); yy = y + rng.uniform(-1.4, 1.4); out.append((obj('pc', b, (x, yy, 0), (0, 0, r)), obj('pl', l, (x, yy, 0), (0, 0, r)), np.array([x, yy, 0]), r))
    X.pl = [point((x_[2][0], x_[2][1], 2.0), 0, (1, .05, .03), .2) for x_ in out[::2]]; return out
def police_lights(X, cars, t, q=1.0):
    for i, c in enumerate(cars): k = (.5 + .5 * math.sin(t * 17 + i * 2.1)) ** 2 * q; c[1].color = (k, k, k, 1)
    for i, l in enumerate(X.pl): l.data.energy = 620 * (.5 + .5 * math.sin(t * 17 + 2 * i * 2.1)) ** 2 * q
@shot('07_police', 3.0)
def s07(X):
    base(X, radius=900); set_glob(power_c=(0, 0, 0), power_r=160); h = hero(X); h.floor = 0.; h.wind = np.array([0, 2.0, 0]); C = police_line(X, -30, 6); rng = np.random.default_rng(8); N = 90; tr = Tracers(N, 5, .012); t0 = np.sort(rng.uniform(.5, 3.0, N)); src = np.array([C[i][2] for i in rng.integers(0, 6, N)]) + np.c_[rng.normal(0, .8, N), np.full(N, 2.0), np.full(N, 1.25)]; dst = np.c_[rng.normal(0, .35, N), np.full(N, 2.2), rng.uniform(.6, 1.9, N)]; d = nz_rows(dst - src); fl = [point((0, 0, -500), 0, (1, .72, .36), .15) for _ in range(2)]; B = Blasts(18, 1); mz = Cards('air1', 24)
    for i in range(N): mz.add(t0[i], src[i] + d[i] * .5, .9, .10, heat=1.6, smoke=.2, anchor=.5, roll=i)
    for x, y, s in ((-9, 26, 9), (8, 34, 12), (-4, 58, 15)): B.plume((x, y + 6, .2), s, heat=1.2)
    for i in range(5): B.dust(-1.2 + i * .1, (-10 + 5 * i, 20, 0), 14, 7, .55, .45, (0, -.8, .1), .05)
    def u(t, f):
        y = 6 - 1.1 * t; p = walk(t + .4, 1.1, 1.16, .8, pose(head=(5, 0, 0), eye=1.4, smirk=.5), pos=(0, y, 0), ringrot=t * 9); h.update(p); light_hero(X, p, (-1.7, -2.0, 1.6), (2.0, -1.6, .9), 3.4, 2.2, 2.6); police_lights(X, C, t, .30); a = t - t0; s = a * 190; q = src + d * s[:, None]; tr.update(q, d, (a > 0) * (s < 34) * 1.0); mz.update(t); B.update(t)
        for i, l in enumerate(fl): j = np.where((a > 0) & (a < .06))[0]; on = len(j) > i; l.location = src[j[i]] + d[j[i]] if on else (0, 0, -500); l.data.energy = 500 if on else 0
        X.cam(t, (3.1 - .30 * t, -36.6 + .9 * t, 2.25), (.75, 0, 1.45), 58 + 5 * t); set_glob(time=t); X.m.update(exp=1.25, dof=(38, 2.0))
    return u
def bullet_mesh():
    mb = MB(); mb.cyl((0, .018, 0), (0, -.006, 0), .0055, .0055, 10, 0); mb.loft([[[math.cos(a) * r, y, math.sin(a) * r] for a in np.arange(10) / 10 * 6.283] for y, r in ((-.006, .0055), (-.016, .0045), (-.024, .0022), (-.028, .0003))], 0); return mb.mesh('bullet', [m_plain('copper', (.80, .42, .20), .22, 1.0)], True)
@shot('08_shade', 7.0, spp=5)
def s08(X):
    base(X, radius=900); set_glob(power_c=(0, 0, 0), power_r=170); h = hero(X); h.floor = 0.; C = police_line(X, -30, 6); rng = np.random.default_rng(4); N = 150; sh = Shade(); fr = np.c_[rng.normal(0, .95, N), -1.15 - rng.random(N) ** 1.4 * 4.2, 1.15 + rng.normal(0, .55, N)]; fr[:, 2] = np.clip(fr[:, 2], .25, 2.7); src = np.c_[rng.uniform(-10, 10, N), np.full(N, -28.0), np.full(N, 1.2)]; d = nz_rows(fr - src); te = .55 + np.sort(rng.random(N)) * 1.9; bl = Instances(bullet_mesh(), N); rp = Quads(N, m_ripple()); tr = Tracers(N, 2.4, .006); fl = point((0, 0, -500), 0, (1, .72, .36), .2); gl = point((0, 0, -500), 0, (1, .60, .22), .25); hero_y = lambda t: -.95 * max(0, t - 3.1) if t < 5.6 else -.95 * 2.5
    fall = rng.random(N) < .0
    def u(t, f):
        y = hero_y(t); wk = smooth(t, 3.0, 3.4) * (1 - smooth(t, 5.4, 5.8)); stand = pose(pos=(0, y, 0), head=(3, 0, 0), eye=1.4, smirk=.55 + .3 * smooth(t, 5, 6), narrow=.5, ringrot=t * 7); w = walk(max(0, t - 3.1), .95, 1.25, .5, stand, pos=(0, y, 0)); p = lerp_pose(stand, w, wk); tap = smooth(t, 5.5, 6.1); p = lerp_pose(p, pose(p, uR=(-.32, -.50, -.72), fR=(.16, -.90, .42), hR=(.14, -.95, .25), nR=(.8, .1, -.55), gR='pinch', chest=(0, 0, -6)), tap); h.wind = np.array([.3, 1.2 + 6 * math.exp(-((t - .8) / .25) ** 2), .3]); h.update(p); light_hero(X, p, (-1.6, -1.7, 1.4), (1.9, -1.2, .7), .75, .8, 1.3)
        r = 6.6 * smooth(t, .45, 1.25); sh.update((0, y * .5, 0), r, 1.0, .85 * smooth(t, .5, 1.1)); police_lights(X, C, t if t < 1.0 else 1.0 + (t - 1) * .35); a = t - te; v0 = 60.0; dist = np.where(a < 0, -30 * 0 - 14, -14 * np.exp(-np.maximum(a, 0) * 5.0)); pos = fr + d * dist[:, None]; vis = a > -.02; close = np.linalg.norm(pos - [0, y, 1.1], axis=1)
        push = np.maximum(0, .62 - np.hypot(pos[:, 0], pos[:, 1] - y)); dirp = np.c_[np.sign(pos[:, 0] + 1e-3), np.zeros(N), np.zeros(N)]; pos = pos + dirp * push[:, None] * .9; jit = .002 * np.sin(t * 40 + np.arange(N))[:, None]
        for i in range(N): bl.place(i, pos[i] + jit[i], d[i], bank=i + max(0, a[i]) * 3, scale=1.55, hide=not vis[i])
        k = np.where(vis, np.exp(-np.maximum(a, 0) * .9) + .22, 0); rp.update(pos - d * .02 + d * .05, d, np.where(vis, .03 + .065 * np.minimum(1, np.maximum(a, 0) * 4), .001), k * .55, t * 1.0 - te); tr.update(pos, d, np.where(vis, np.exp(-np.maximum(a, 0) * 9), 0)); gl.location = (0, y - 1.7, 1.2); gl.data.energy = 26 * smooth(t, .8, 2.2)
        if t < 3.4: q = smooth(t, 0, 3.4); a_ = -1.35 + 1.05 * q; D = 5.6 - 2.1 * q; c = np.array([0, -1.3, 1.25]); X.cam(t, c + [math.sin(a_) * D * -1, -math.cos(a_) * D * .9 - .3, .15 - .75 * (1 - q)], c + [0, .5, .10], 27 + 6 * q)
        else: q = smooth(t, 3.4, 7); X.cam(t, (.95 - .60 * q, y - 2.75 + .85 * q, 1.42 + .10 * q), (.04, y, 1.50 + .11 * q), 34 + 10 * q)
        set_glob(time=t); X.m.update(exp=1.12, dof=(float(np.linalg.norm(np.array(X.s.camera.location) - [0, y - .2, 1.4])), .30), cut=(f == int(3.4 * 24) + 1), sat=1.0, rings=[((0, 0, .3), 22 * (t - .5), 1.4, .5)] if .5 < t < 1.1 else [])
    return u
@shot('09_return', 2.3)
def s09(X):
    base(X, radius=900); set_glob(power_c=(0, 0, 0), power_r=190); h = hero(X); h.floor = 0.; C = police_line(X, -26, 6); rng = np.random.default_rng(9); T0 = .48; X.hit(T0, .9, 2.5); N = 150; tr = Tracers(N, 7, .014); p0 = np.c_[rng.normal(0, 1.2, N), rng.uniform(-6, -3.5, N), 1.2 + rng.normal(0, .5, N)]; d = nz_rows(np.c_[rng.normal(0, .30, N), np.full(N, -1.0), rng.normal(.0, .07, N)]); B = Blasts(16, 2); fl = Flare(70, 3); deb = Ballistic((0, -24, .8), 300, .22, 22, m_plain('scrap', (.06, .06, .065), .4, .6), 5, t0=T0 + .12, spread=5, dirn=(0, -1.3, .7))
    for i, c in enumerate(C): B.ground(T0 + .13 + .05 * i, c[2] - [0, 3, 0], 9 + 2 * (i % 3), 2.2, .14, .72)
    v = [(rng.normal(0, 5), rng.uniform(-30, -20), rng.uniform(7, 13), rng.normal(0, 5), rng.normal(0, 4)) for _ in C]
    def u(t, f):
        a = t - T0; k = smooth(t, .25, T0 + .05); p = lerp_pose(pose(pos=(0, -2.4, 0), uR=(-.55, -.30, -.70), fR=(.50, -.75, .10), hR=(.6, -.7, .1), nR=(.2, .3, -.9), gR='relax', eye=1.4), pose(pos=(0, -2.4, 0), uR=(-.75, -.60, -.05), fR=(-.72, -.68, .10), hR=(-.75, -.62, .2), nR=(.3, -.9, -.2), gR='open', chest=(0, 0, 14), eye=1.8), k); h.wind = np.array([0, 2 + 26 * math.exp(-max(a, 0) * 4) * (a > 0), 2]); h.update(p); light_hero(X, p, (-1.6, .3, 1.6), (2.0, 1.4, .9), .7, .8, .8); police_lights(X, C, t, 1 if a < .1 else .5)
        A = max(0, a); tr.update(p0 + d * (A * 150)[..., None] if np.ndim(A) else p0 + d * A * 150, d, np.full(N, 1.0 if a > 0 and a < .5 else (.0 if a > 0 else .12)), np.full(N, 7.0 if a > 0 else .05))
        for c, (vx, vy, vz, sx, sy) in zip(C, v):
            b = max(0, a - .12); z = max(0, vz * b - 4.9 * b * b); q = c[2] + [vx * b, vy * b, z]
            for o in c[:2]: o.location = q; o.rotation_euler = (sx * b, sy * b * .7, c[3] + b * 2)
        B.update(t); deb.update(t); fl.update((0, -3.2, 1.2), max(.01, 42 * A), 0.5 * math.exp(-A * 6) if a > 0 else 0, power=.012)
        X.cam(t, (1.9 - .3 * t, 2.6 + .3 * t, 1.75), (-.3, -14, 1.7), 24); set_glob(time=t); X.m.update(exp=1.1, flash=.20 * math.exp(-A * 11) if a > 0 else 0, rings=[((0, -3, 1.2), 70 * A, 5, 1.6 * math.exp(-A * 3))] if 0 < a < .8 else [], rblur=.05 * math.exp(-A * 6) if a > 0 else 0)
    return u
def tanks(X, n):
    X.M = getattr(X, 'M', None) or MD.mats(); h, t = MD.tank(X.M); return [(obj('th', h), obj('tt', t)) for _ in range(n)]
def set_tank(tk, p, yaw, aim=0.0, rec=0.0, tumble=None):
    a, b = tk; R = rot((0, 0, 1), math.degrees(yaw)) if tumble is None else tumble; Rt = R @ rot((0, 0, 1), math.degrees(aim)); from_ = lambda M_, q: Matrix(np.vstack([np.c_[M_, q], [0, 0, 0, 1]]).tolist()); p = np.asarray(p, float); a.matrix_world = from_(R, p); b.matrix_world = from_(Rt, p + R @ [0, -.2, 1.55] + Rt @ [0, rec, 0])
def helis(X, n):
    X.M = getattr(X, 'M', None) or MD.mats(); b, r, q = MD.heli(X.M); return [(obj('hb', b), obj('hr', r), obj('hq', q)) for _ in range(n)]
def set_heli(H, p, R, t):
    p = np.asarray(p, float); f = lambda M_, q: Matrix(np.vstack([np.c_[M_, q], [0, 0, 0, 1]]).tolist()); H[0].matrix_world = f(R, p); H[1].matrix_world = f(R @ rot((0, 0, 1), t * 2300 % 360), p + R @ [0, -.2, 2.1]); H[2].matrix_world = f(R @ rot((1, 0, 0), t * 4100 % 360), p + R @ [.25, 8.6, 2.2])
@shot('10_army', 4.2)
def s10(X):
    base(X, dark=.9, radius=1300, sky=dict(cloud=.8)); set_glob(power_c=(0, 0, 0), power_r=330, fog_b=(.13, .055, .028)); T = tanks(X, 12); H = helis(X, 5); B = Blasts(18, 1); beams = []
    for i, (x, y, s) in enumerate(((-9, 40, 16), (10, 60, 22), (0, 95, 26), (-60, 130, 50), (70, 170, 60))): B.plume((x, y, .2), s, heat=1.3)
    L = [point((0, 0, -500), 0, (1, .93, .82), .4) for _ in range(3)]; point((-12, -60, 6), 9000, (1, .45, .16), 2.5); point((12, -95, 8), 12000, (1, .45, .16), 3); rng = np.random.default_rng(3)
    for i in range(12): B.dust(-1.5 + .35 * i, (rng.choice([-8, 0, 8]), -120 + i * 9, 0), 9, 4, .5, .35, (0, 4, .2), .12)
    def u(t, f):
        for i, k in enumerate(T): x = (-8.2, 0, 8.2)[i % 3]; y = -78 - 13 * (i // 3) - (i % 3) * 3 + 8.5 * t; set_tank(k, (x, y, .02 * math.sin(t * 19 + i)), math.pi + .01 * math.sin(t * 3 + i), .12 * math.sin(t * .8 + i))
        for i, l in enumerate(L): l.location = (-8.2 + 8.2 * i, -70 + 8.5 * t, 1.6); l.data.energy = 900
        for i, k in enumerate(H): x = (-26, 24, -6, 34, -38)[i]; set_heli(k, (x * .55, -140 - 16 * i + 27 * t, 27 + 5 * (i % 3) + .5 * math.sin(t * 2 + i)), rot((0, 0, 1), 180) @ rot((1, 0, 0), 11) @ rot((0, 1, 0), 3 * math.sin(t * 1.3 + i)), t + i)
        B.update(t); X.cam(t, (-4.1, -61.5 + 7.6 * t, 1.0 + .5 * t), (-.5, -96 + 8.5 * t, 8.2 - .6 * t), 21, .02); set_glob(time=t); X.m.update(exp=1.35)
    return u
@shot('11_fire', 2.2)
def s11(X):
    base(X, dark=.9, radius=700); set_glob(power_c=(0, 0, 0), power_r=400, fog_b=(.13, .055, .028)); T = tanks(X, 6); mz = Cards('air5', 16); mz2 = Cards('dust3', 10); fire = (.42, .95, 1.42); L = point((0, 0, -500), 0, (1, .66, .30), .5); muz = []
    for i, tf in enumerate(fire): j = (0, 2, 1)[i]; X.hit(tf, .8 if j == 0 else .4, 5); p = np.array([(-3.0, 5.2, 12.5)[j], -50 + 7.0 + (0, -4, 2)[j], 1.95]); mz.add(tf, p + [0, 1.5, 0], 9, .55, (0, 20, 0), heat=1.5, smoke=.7, anchor=.5, roll=i); mz2.add(tf, p * [1, 1, 0] + [0, 2, 0], 9, 2.2, (0, 6, 0), smoke=.7, op=.6, anchor=.05); muz.append((tf, p))
    point((-9.5, -39, 5.5), 4200, (1, .50, .20), 1.5); point((6, -36, 4), 1500, (.5, .66, 1), 1.5)
    def u(t, f):
        for i, k in enumerate(T): 
            j = i % 3; x, y = (-3.0, 5.2, 12.5)[j], -50 + (0, -4, 2)[j] - 14 * (i // 3); r = 0
            for q, tf in enumerate(fire):
                if (0, 2, 1)[q] == j and t > tf and i < 3: a = t - tf; r = .55 * math.exp(-a * 7) * min(1, a * 60)
            set_tank(k, (x, y - r * .25, 0), math.pi, .0, r)
        a = [(t - tf, p) for tf, p in muz if t >= tf]; L.data.energy = 14000 * math.exp(-a[-1][0] * 16) if a else 0
        if a: L.location = a[-1][1] + np.array([0, 1.2, .4])
        mz.update(t); mz2.update(t); X.cam(t, (-7.9 + .3 * t, -40.0 + .4 * t, 1.35), (-1.6, -46.8, 1.65), 27); set_glob(time=t); X.m.update(exp=1.2, flash=.22 * math.exp(-a[-1][0] * 18) if a else 0)
    return u
@shot('12_barrage', 6.0)
def s12(X):
    base(X, radius=800); set_glob(power_c=(0, 0, 0), power_r=420, fog_b=(.13, .055, .028)); h = hero(X); h.floor = 0.; rng = np.random.default_rng(12); B = Blasts(30, 3); sh = Shade(); X.M = MD.mats(); n = 16; ms = Instances(MD.missile(X.M), n); ex = Instances(exhaust(.09, 1.6), n); ta = np.sort(rng.uniform(.35, 2.0, n)); tg = np.c_[rng.uniform(-1, 1, n), rng.uniform(-1, 1, n)]; tg = nz_rows(tg) * rng.uniform(4.6, 9, (n, 1)); tg[tg @ np.array([.41, -.91]) > 2.5] *= -1; tg = np.c_[tg, rng.uniform(0, .6, n)]; d = nz_rows(np.c_[rng.normal(0, .25, n), np.full(n, 1.0), rng.uniform(-.5, -.25, n)]); tr = Trails([(lambda t, i=i: tg[i] - d[i] * 95 * (ta[i] - t) if ta[i] - 1.5 < t < ta[i] + .02 else None) for i in range(n)], .16, 1.4, .8, 16, (.35, .32, .32), .7)
    for i in range(n): (B.ground if i % 3 else B.air)(ta[i], tg[i] + [0, 0, .2 if i % 3 else 2.6], rng.uniform(7.5, 13), 2.4, .10, .85); X.hit(ta[i], .35, 4)
    for i in range(14): a = i / 14 * 6.28; B.dust(1.6 + .06 * i, (math.cos(a) * 6, math.sin(a) * 6, 0), 13, 4.4, .55, .85, (math.cos(a) * 1.8, math.sin(a) * 1.8, .4), .06)
    deb = Ballistic((0, 0, .5), 260, .26, 16, m_plain('slab', (.055, .055, .058), .75, noise=1.2), 3, t0=.7, up=1.0, spread=5.5, delay=1.2); em = Embers(300, (18, 18, 9), .022, (1, .45, .12), 10, (.4, .2, 1.4)); L = [point((x, y, 1.6), 0, (1, .45, .15), 1.0) for x, y in ((-5.5, 2), (5.2, 3.5), (0, 7.5))]
    def u(t, f):
        k = smooth(t, 3.4, 4.6); p = lerp_pose(pose(BACK, tL=(.08, -.02, -1), sL=(.04, .08, -1), tR=(-.08, -.05, -1), sR=(-.04, .10, -1), foL=(.12, -1, -.38), foR=(-.12, -1, -.38), pos=(0, 0, 0), head=(8, 0, 0), eye=1.5, smirk=.2), pose(BACK, tL=(.08, -.02, -1), sL=(.04, .08, -1), tR=(-.08, -.05, -1), sR=(-.04, .10, -1), foL=(.12, -1, -.38), foR=(-.12, -1, -.38), pos=(0, 0, 0), head=(-9, 0, -9), eye=1.9, smirk=1.0, narrow=.55), k); h.wind = np.array([1.5 * wob(t, 2, 2), 2 + 2 * wob(t, 1, 2), .5]); h.update(p); light_hero(X, p, (-1.5, -1.7, 1.4), (1.9, -1.2, .7), .55 + .35 * k, .6, 1.4); sh.update((0, 0, 0), 3.5, 1.0, .9); B.update(t); deb.update(t); em.update(t, (0, 0, 4), .3 + .7 * smooth(t, 1, 2.5)); tr.update(t)
        for i in range(n): v = ta[i] - 1.5 < t < ta[i]; q = tg[i] - d[i] * 95 * (ta[i] - t); ms.place(i, q, d[i], hide=not v); ex.place(i, q - d[i] * 1.6, d[i], hide=not v); ex.o[i].color = (1, 1, 1, 1)
        for i, l in enumerate(L): l.data.energy = 900 * smooth(t, 1.2, 2.2) * (1 + .4 * wob(t, i, 4))
        X.cam(t, key(t, (0, (5.2, -11.5, 1.5)), (2.4, (3.2, -10.0, 1.3)), (6.0, (.55, -3.4, 1.42))), key(t, (0, (0, 0, 2.4)), (2.4, (0, 0, 2.0)), (6, (0, 0, 1.62))), 26 + 10 * smooth(t, 2.4, 6)); set_glob(time=t); w = math.exp(-((t - 1.75) / .30) ** 2); X.m.update(exp=.72 + .38 * smooth(t, 1.8, 2.7), flash=.10 * w, dof=(float(np.linalg.norm(np.array(X.s.camera.location) - [0, -.1, 1.4])), .30) if t > 4 else None)
    return u
@shot('13_moon', 5.2)
def s13(X):
    base(X, dark=.7, radius=1000, sky=dict(cloud=.8)); set_glob(power_c=(0, 0, 0), power_r=470, fog_b=(.13, .055, .028)); h = hero(X); h.floor = 0.; T = tanks(X, 9); Mo = Moon(); mp = np.array([0, -64, 31.0]); rng = np.random.default_rng(13); cars = crowd_cars(X, rng, 12, 100, 40); cars = [o for o in cars if o.location.y < 0]; B = Blasts(16, 1); Tm = 1.35; X.hit(Tm, .7, .55)
    for i, (x, y, s) in enumerate(((-11, -92, 16), (12, -120, 22), (-60, -150, 50))): B.plume((x, y, .2), s, heat=1.2)
    N = 900; a0 = rng.uniform(0, 6.28, N); r0 = 5 + 34 * rng.random(N) ** .7; g0 = np.c_[np.cos(a0) * r0 * .55, -64 + np.sin(a0) * r0 * 1.3, rng.uniform(0, .5, N)]; ch = Chunks(N, np.c_[rng.uniform(.3, 1.5, N), rng.uniform(.3, 1.4, N), rng.uniform(.15, .6, N)], m_plain('slab', (.055, .055, .058), .75, noise=1.2), 7); td = Tm + .3 + r0 / 34 * 1.6 + rng.random(N) * .5; sp = rng.normal(0, 3, N)
    def suck(p0, t, t0, T=2.0, tw=3.2, seed=0):
        k = np.clip((t - t0) / T, 0, 1); e = np.where(k > 0, k ** 2.1, 0); v = p0 - mp; R = 1 - e; an = e * tw; c, s = np.cos(an), np.sin(an); lift = np.sin(np.minimum(1, k) * math.pi) * 3; return mp + np.stack([(v[..., 0] * c - v[..., 1] * s) * R, (v[..., 0] * s + v[..., 1] * c) * R, v[..., 2] * R + lift], -1), k
    TP = [np.array([(-8.2, 0, 8.2)[i % 3], -44 - 14 * (i // 3) - (i % 3) * 3, 0.]) for i in range(9)]; tt = [Tm + .55 + np.linalg.norm(p - mp * [1, 1, 0]) / 22 + rng.random() * .3 for p in TP]
    def u(t, f):
        k = smooth(t, .35, 1.2); p = lerp_pose(pose(pos=(0, 0, 0), eye=1.5, head=(2, 0, 0), smirk=.5), pose(RAISE, tL=(.10, -.03, -1), sL=(.05, .10, -1), tR=(-.12, .06, -1), sR=(-.05, .16, -1), foL=(.12, -1, -.38), foR=(-.12, -1, -.38), pos=(0, 0, 0), eye=1.9, uR=(-.50, -.72, .40), fR=(-.22, -.80, .62), hR=(-.1, -.55, .85)), k); cl = smooth(t, 3.9, 4.3); p = lerp_pose(p, pose(p, gR='fist'), cl); h.wind = np.array([0, -7 * smooth(t, Tm, 2.5), 2.5]); h.update(p); light_hero(X, p, (-1.7, .1, 1.5), (1.8, 1.6, .6), .6, .9, .7)
        r = 6.2 * smooth(t, Tm - .15, Tm + .9) * (1 + .03 * wob(t, 1, 3)) * (1 - .35 * cl); Mo.update(mp, r, 1.0, (.45, .25, t * 1.6)); 
        for i, tk in enumerate(T): q, kk = suck(TP[i], t, tt[i], 1.9, 2.6); b = float(kk); set_tank(tk, q, math.pi, .3 * math.sin(t + i), 0, rot((0, 0, 1), 180) @ rot((1, .4 * math.sin(i), .2), 260 * b ** 1.6 * (1 if i % 2 else -1))); [setattr(o, 'hide_render', b > .985) for o in tk]
        for i, o in enumerate(cars): 
            if 'p0' not in o: o['p0'] = list(o.location)
            q, kk = suck(np.array(o['p0']), t, Tm + .4 + .12 * i, 1.7, 3); o.location = q; o.rotation_euler = (4 * kk, 3 * kk, 5 * kk); o.hide_render = bool(kk > .98)
        q, kk = suck(g0, t, td, 1.9, 4.0); ch.set(q, sp * np.maximum(t - td, 0), np.where(kk > .985, 0, 1.0)); B.update(t)
        X.cam(t, key(t, (0, (1.55, 3.4, 1.35)), (5.2, (1.15, 2.7, .95))), key(t, (0, (-.6, -18, 4.5)), (1.6, (-.6, -18, 6.4)), (5.2, (-.8, -18, 7.4))), 23); set_glob(time=t); X.m.update(exp=1.15, lens_fx=[(mp, r, .6)] if r > .3 else [], rings=[(mp, 60 * (t - Tm), 6, .8 * math.exp(-(t - Tm) * 2))] if Tm < t < Tm + 1 else [])
    return u
@shot('14_helis', 3.8)
def s14(X):
    mp = np.array([0, -60, 150.0]); base(X, radius=1300, sky=dict(cloud=.8), dark=.8, clear=[(64, -52, 30), (-70, -90, 26), (-108, -218, 62), (-60, -160, 34)]); set_glob(power_c=(0, 0, 0), power_r=560, fog_b=(.14, .055, .028)); H = helis(X, 5); Mo = Moon(); B = Blasts(20, 3); C = [Collapse(64, -52, 32, 32, 170, 0, 4.6, 1), Collapse(-70, -90, 28, 28, 130, 3, 4.6, 2)]; rng = np.random.default_rng(14); a0 = rng.uniform(0, 6.28, 5); tm = [1.25, 1.9, 2.4, 2.9, 3.4]
    for i, (x, y, s) in enumerate(((-160, 60, 70), (150, -210, 80), (40, 120, 60))): B.plume((x, y, .2), s, heat=1.2)
    def path(i, t): k = np.clip((t - tm[i] + 1.9) / 1.9, 0, 1) ** 1.7; R = (62 + 9 * i) * (1 - k) + 2 * k; a = a0[i] + k * 5.5 + t * .1; return mp + np.array([math.cos(a) * R, math.sin(a) * R, (18 - 9 * i) * (1 - k)]), k
    for i in range(5): B.air(tm[i] - .06, path(i, tm[i] - .06)[0], 34, 2.0, .5); X.hit(tm[i], .35, 4)
    tr = Trails([(lambda t, i=i: path(i, t)[0] if .1 < t < tm[i] else None) for i in range(5)], .7, 1.2, 1.4, 26, (.12, .11, .12), .85)
    def u(t, f):
        r = 15 * (.85 + .15 * smooth(t, 0, 2)); Mo.update(mp, r, 1.0, (.5, .3, t * 1.4), 1.6); [c.lift(t, -.5 + .5 * i, mp, 52, 34) for i, c in enumerate(C)]
        for i, k in enumerate(H): q, e = path(i, t); q2, _ = path(i, t + .03); fw = q2 - q; y = math.degrees(math.atan2(fw[0], -fw[1])) if np.linalg.norm(fw) > .01 else 0; set_heli(k, q, rot((0, 0, 1), y) @ rot((1, .5, .2), 300 * e ** 2 + 14), t + i); [setattr(o, 'hide_render', t > tm[i]) for o in k]
        tr.update(t); B.update(t); X.cam(t, key(t, (0, (-128, -210, 118)), (3.8, (-86, -232, 96))), mp + [6, 0, -10], 25, .08 - .03 * t); set_glob(time=t); X.m.update(exp=1.15, lens_fx=[(mp, r, .6)])
    return u
@shot('15_collapse', 4.6)
def s15(X):
    tx, ty = 30.0, 84.0; base(X, radius=1000, dark=1.0, clear=[(tx, ty, 34), (22, 52, 16), (-24, 22, 22), (22, 30, 13)], sky=dict(cloud=.8)); set_glob(power_c=(0, 0, 0), power_r=600, fog_b=(.16, .064, .032)); X.hit(.35, .5, .9); X.hit(2.6, 1.2, 1.0); C = Collapse(tx, ty, 34, 34, 172, 0, 3.9, 5); B = Blasts(34, 3); B.p['dust3'].flat = True; rng = np.random.default_rng(15); cars = crowd_cars(X, rng, 20, 90, 6)
    for i in range(6): B.air(.05 + .13 * i, (tx - 16 + 6 * (i % 6), ty - 18, 58 + 6 * (i % 3)), 26, 2.4, .45)
    for i in range(10): B.dust(.6 + .16 * i, (tx + rng.uniform(-18, 18), ty - 18, 62 - i * 6), 34, 3.6, .8, .8, (-3, -5, -9), .10)
    for i in range(20): B.dust(2.1 + .07 * i, (rng.uniform(-10, 34), ty - 22 - 3.4 * i, 0), 30, 3.6, .9, .92, (rng.uniform(-3, 1), -17, .8), .15)
    for x, y, s in ((-9, 60, 20), (8, 120, 30), (-60, 170, 80), (90, 210, 90)): B.plume((x, y, .2), s, heat=1.3)
    L = [point((-10, 58, 9), 26000, (1, .46, .16), 4), point((8, 44, 5), 9000, (1, .46, .16), 3), point((tx - 30, ty - 40, 70), 60000, (1, .50, .20), 8)]
    deb = Ballistic(np.c_[rng.uniform(tx - 18, tx + 18, 600), np.full(600, ty - 18.0), rng.uniform(30, 130, 600)], 600, 1.0, 11, m_plain('rubble', (.20, .19, .18), .9, noise=.5), 4, t0=.3, delay=1.8, dirn=(-.5, -1, 0)); gl = Ballistic(np.c_[rng.uniform(tx - 18, tx + 18, 400), np.full(400, ty - 18.0), rng.uniform(40, 165, 400)], 400, .4, 12, m_plain('shard', (.5, .6, .7), .05, .3, emit=(.5, .7, 1.0), estr=.35), 5, t0=.2, delay=1.4, dirn=(-.4, -1, 0))
    def u(t, f):
        C.fall(t, .15, 52, (-.62, -.9), 58, 7); B.update(t); deb.update(t); gl.update(t); X.cam(t, (-11.5, -22 - 1.2 * t, 5.5 + .5 * t), key(t, (0, (17, ty, 78)), (1.6, (13, ty, 62)), (4.6, (4, ty - 20, 22))), 18, -.05); set_glob(time=t); X.m.update(exp=1.3)
    return u
