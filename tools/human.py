"""One person: MakeHuman base mesh + macro and detail targets, fitted clothes and hair, 55-bone skeleton.  Units metres, y up, facing +z.
Data: MPFB (body, targets, rig weights; CC0) and the MakeHuman asset packs (CC0 / CC BY, see CREDITS.md)."""
import os, json, gzip, glob, re, functools, numpy as np
D = os.environ.get('NPC', '.'); MP = f'{D}/mpfb/data'; MH = f'{D}/mh'
rd = lambda p: gzip.open(p, 'rt').read() if p.endswith('.gz') else open(p, errors='replace').read()

def obj(p):
    """vertices, uvs, faces as [group, [(v, vt)..]]"""
    V, T, F, g = [], [], [], ''
    for l in open(p, errors='replace'):
        a = l.split()
        if not a: continue
        if a[0] == 'v': V.append([float(x) for x in a[1:4]])
        elif a[0] == 'vt': T.append([float(x) for x in a[1:3]])
        elif a[0] in ('g', 'o'): g = a[1] if len(a) > 1 else ''
        elif a[0] == 'f': F.append((g, [tuple(int(k) - 1 if k else -1 for k in (q.split('/') + [''])[:2]) for q in a[1:]]))
    return np.array(V), np.array(T or [[0, 0]]), F
@functools.lru_cache(None)
def base(): return obj(f'{MP}/3dobjs/base.obj')
@functools.lru_cache(None)
def target(rel):
    p = f'{MP}/targets/{rel}.target.gz'
    if not os.path.exists(p): return None
    a = [l.split() for l in rd(p).splitlines() if l.strip() and l[0] != '#']
    if not a: return None
    return np.array([int(x[0]) for x in a]), np.array([[float(y) for y in x[1:4]] for x in a])
def iris(kind, seed):
    """the fibres of one scanned iris, coloured by eye type, a little different for everyone"""
    from PIL import Image
    r = np.random.default_rng(seed + 31); im = np.asarray(Image.open(f'{MH}/eyes/materials/grey_eye.png').convert('RGB')).astype(np.float32) / 255; c = np.array(dict(brown=(.150, .066, .028), hazel=(.27, .17, .07), blue=(.20, .31, .42), green=(.22, .27, .16), grey=(.30, .34, .36))[kind]) * r.uniform(.75, 1.25) * (1 + r.uniform(-.1, .1, 3)); y, x = np.mgrid[0:1024, 0:1024]; o = im.copy(); o *= [.93, .92, .90]
    for cx, cy in ((724, 300), (300, 721)): d = np.hypot(x - cx, y - cy); k = np.clip((124 - d) / 8, 0, 1)[..., None]; L = (im ** 2.2).mean(2, keepdims=True); col = np.clip(L / .42, 0, 1.6) * c * (.55 + .6 * np.clip((116 - d) / 26, 0, 1)[..., None]); o = o * (1 - k) + np.clip(col, 0, 1) ** (1 / 2.2) * k
    return np.uint8(np.clip(o, 0, 1) * 255)
def put(V, rel, w):
    if abs(w) < 1e-3: return
    t = target(rel)
    if t is None: return
    V[t[0]] += t[1] * w

def macro(V, gender=.5, age=.5, muscle=.5, weight=.5, height=.5, prop=.5, race=(1 / 3, 1 / 3, 1 / 3), cup=.5):
    G = {'female': 1 - gender, 'male': gender}; A = {'child': max(0, 1 - (age - .1875) / .3125), 'young': 1 - abs(age - .5) / (.3125 if age < .5 else .5), 'old': max(0, (age - .5) / .5)} if age > .1875 else {'child': 1}
    A = {k: v for k, v in A.items() if v > 1e-3}; tri = lambda x, n: {k: v for k, v in {'min' + n: max(0, 1 - 2 * x), 'average' + n: 1 - abs(2 * x - 1), 'max' + n: max(0, 2 * x - 1)}.items() if v > 1e-3}; M, W = tri(muscle, 'muscle'), tri(weight, 'weight')
    for g, gw in G.items():
        for a, aw in A.items():
            for r, rw in zip(('african', 'asian', 'caucasian'), race): put(V, f'macrodetails/{r}-{g}-{a}', gw * aw * rw)
            for m, mw in M.items():
                for w, ww in W.items():
                    k = gw * aw * mw * ww; put(V, f'macrodetails/universal-{g}-{a}-{m}-{w}', k)
                    put(V, f'macrodetails/height/{g}-{a}-{m}-{w}-' + ('max' if height > .5 else 'min') + 'height', k * abs(2 * height - 1)); put(V, f'macrodetails/proportions/{g}-{a}-{m}-{w}-' + ('ideal' if prop > .5 else 'uncommon') + 'proportions', k * abs(2 * prop - 1))
                    if g == 'female' and cup != .5: put(V, f'breast/{g}-{a}-{m}-{w}-' + ('max' if cup > .5 else 'min') + 'cup-averagefirmness', k * abs(2 * cup - 1))

FACE = [('nose', 'hump', .7), ('nose', 'scale-horiz', .7), ('nose', 'scale-vert', .6), ('nose', 'scale-depth', .5), ('nose', 'width1', .6), ('nose', 'width2', .6), ('nose', 'width3', .7), ('nose', 'point-width', .7), ('nose', 'flaring', .6), ('nose', 'volume', .5), ('nose', 'nostrils-width', .5), ('nose', 'greek', .4), ('nose', 'septumangle', .5),
        ('mouth', 'scale-horiz', .6), ('mouth', 'lowerlip-volume', .7), ('mouth', 'upperlip-volume', .7), ('mouth', 'lowerlip-height', .5), ('mouth', 'upperlip-height', .5), ('mouth', 'philtrum-volume', .5), ('mouth', 'cupidsbow', .6),
        ('chin', 'width', .7), ('chin', 'height', .55), ('chin', 'prominent', .6), ('chin', 'prognathism', .4), ('chin', 'jaw-drop', .5), ('chin', 'bones', .6), ('chin', 'cleft', .5),
        ('forehead', 'scale-vert', .6), ('forehead', 'temple', .6), ('forehead', 'nubian', .5), ('head', 'fat', .35), ('head', 'scale-horiz', .4), ('head', 'scale-vert', .4), ('head', 'scale-depth', .3), ('head', 'back-scale-depth', .4), ('neck', 'scale-horiz', .4), ('neck', 'double', .25)]
SYM = [('cheek', 'cheek-bones', .7), ('cheek', 'cheek-volume', .55), ('cheek', 'cheek-inner', .5), ('eyes', 'eye-scale', .35), ('eyes', 'eye-height1', .5), ('eyes', 'eye-height2', .5), ('eyes', 'eye-height3', .5), ('eyes', 'eye-bag', .5), ('ears', 'ear-scale', .5), ('ears', 'ear-wing', .7), ('ears', 'ear-lobe', .6)]
PAIR = [('nose', 'nose-base', 'down', 'up', .5), ('nose', 'nose-point', 'down', 'up', .6), ('nose', 'nose-curve', 'concave', 'convex', .6), ('mouth', 'mouth-angles', 'down', 'up', .35), ('mouth', 'mouth-trans', 'down', 'up', .35), ('eyebrows', 'eyebrows-angle', 'down', 'up', .5), ('eyebrows', 'eyebrows-trans', 'down', 'up', .5)]
SPAIR = [('eyes', 'eye-corner1', 'down', 'up', .5), ('eyes', 'eye-corner2', 'down', 'up', .5), ('eyes', 'eye-trans', 'in', 'out', .35), ('eyes', 'eye-eyefold', 'down', 'up', .5), ('eyes', 'eye-push1', 'in', 'out', .4)]
SHAPE = ['oval', 'round', 'square', 'rectangular', 'triangular', 'invertedtriangular', 'diamond']
def face(V, seed, k=1., fix={}):
    r = np.random.default_rng(seed); n = lambda a: float(np.clip(r.normal(0, .55), -1.2, 1.2)) * a * k
    def two(d, stem, w, dn='decr', up='incr'): put(V, f'{d}/{stem}-{up if w > 0 else dn}', abs(w))
    for d, s, a in FACE: two(d, f'{d}-{s}', fix.get(f'{d}-{s}', n(a)))
    for d, s, a in SYM:
        w = fix.get(s, n(a))
        for q in 'lr': two(d, f'{q}-{s}', w + n(.06))
    for d, s, dn, up, a in PAIR: two(d, s, fix.get(s, n(a)), dn, up)
    for d, s, dn, up, a in SPAIR:
        w = fix.get(s, n(a))
        for q in 'lr': two(d, f'{q}-{s}', w + n(.05), dn, up)
    a, b = r.choice(len(SHAPE), 2, replace=False); put(V, f'head/head-{SHAPE[a]}', .55 * r.random() * k); put(V, f'head/head-{SHAPE[b]}', .3 * r.random() * k)
    for s in ('brown-1', 'cheek-1', 'eye-1', 'eye-3', 'jaw-1', 'mouth-1', 'nose-1', 'nose-3', 'ear-1'): put(V, f'asym/asym-{s}-{"lr"[r.integers(2)]}', .35 * r.random())

@functools.lru_cache(None)
def mhclo(p):
    R, S, Z, dele, on, mode = [], {}, 50, [], None, None
    for l in open(p, errors='replace'):
        a = l.split()
        if not a or a[0][0] == '#': continue
        if mode is None and len(a) in (1, 9) and re.match(r'^\d+$', a[0]) and not R: mode = 'v'
        if a[0] in ('x_scale', 'y_scale', 'z_scale'): S['xyz'.index(a[0][0])] = (int(a[1]), int(a[2]), float(a[3])); mode = None
        elif a[0] == 'z_depth': Z = int(a[1]); mode = None
        elif a[0] == 'verts': mode = 'v'
        elif a[0] == 'delete_verts': mode = 'd'; dele += a[1:]
        elif a[0] in ('obj_file', 'material'): S[a[0]] = a[1]
        elif re.match(r'^[A-Za-z_]+$', a[0]): mode = None
        elif mode == 'v': R.append([int(a[0]), 0, 0, 1, 0, 0, 0, 0, 0] if len(a) == 1 else [int(x) for x in a[:3]] + [float(x) for x in a[3:9]])
        elif mode == 'd': dele += a
    X = set(); i = 0
    while i < len(dele):
        if i + 2 < len(dele) and dele[i + 1] == '-': X.update(range(int(dele[i]), int(dele[i + 2]) + 1)); i += 3
        else: X.add(int(dele[i])); i += 1
    return np.array(R, float), S, Z, X
def fit(R, S, V):
    i = R[:, :3].astype(int); w = R[:, 3:6]; d = R[:, 6:9].copy()
    for a in range(3):
        if a in S: v1, v2, den = S[a]; d[:, a] *= abs(V[v1, a] - V[v2, a]) / den
    return (V[i] * w[:, :, None]).sum(1) + d

@functools.lru_cache(None)
def rig():
    B = json.load(open(f'{MP}/rigs/standard/rig.game_engine.json')); B = B.get('bones', B); W = json.load(open(f'{MP}/rigs/standard/weights.game_engine.json')); W = W.get('weights', W)
    N = []
    def add(b):
        N.append(b)
        for c in sorted(B):
            if B[c]['parent'] == b: add(c)
    add('pelvis'); w = np.zeros((19158, len(N) + 2))
    for j, b in enumerate(N):
        for v, q in W.get(b, []): w[v, j] = q
    for v, q in W.get('Root', []): w[v, 0] += q
    s = w.sum(1, keepdims=True); w = np.where(s > 1e-4, w / np.maximum(s, 1e-4), 0); P = [-1 if b == 'pelvis' else N.index(B[b]['parent']) for b in N]; h = N.index('head')
    return N + ['eye_l', 'eye_r'], P + [h, h], w, B
@functools.lru_cache(None)
def groups():
    V, T, F = base(); g = {}
    for n, f in F: g.setdefault(n, set()).update(v for v, _ in f)
    return {k: np.array(sorted(v)) for k, v in g.items()}
def joints(V):
    N, P, w, B = rig(); G = groups()
    def at(s):
        if s['strategy'] == 'CUBE': return V[G[s['cube_name']]].mean(0)
        if s['strategy'] == 'VERTEX': return V[s['vertex_index']]
        if s['strategy'] == 'MEAN': return V[s['vertex_indices']].mean(0)
        raise KeyError(s['strategy'])
    H = np.array([at(B[b]['head']) for b in N[:-2]] + [V[G['helper-l-eye']].mean(0), V[G['helper-r-eye']].mean(0)]); T = np.array([at(B[b]['tail']) for b in N[:-2]] + [H[-2] + [0, 0, .1], H[-1] + [0, 0, .1]]); return H, T

def mat(p):
    r = {}
    if os.path.exists(p):
        for l in open(p, errors='replace'):
            a = l.split()
            if len(a) > 1 and a[0] in ('diffuseTexture', 'normalmapTexture', 'diffuseColor', 'transparent'): r[a[0]] = os.path.join(os.path.dirname(p), ' '.join(a[1:])) if 'Texture' in a[0] else a[1:]
    return r
def asset(kind, name):
    d = f'{MH}/{kind}/{name}'; c = glob.glob(f'{d}/*.mhclo')[0]; R, S, Z, X = mhclo(c); o = f'{d}/' + S.get('obj_file', ''); o = o if os.path.isfile(o) else glob.glob(f'{d}/*.obj')[0]; _, T, F = obj_(o); m = f'{d}/' + S.get('material', ''); m = m if os.path.isfile(m) else (glob.glob(f'{d}/*.mhmat') + [''])[0]; return R, S, Z, X, T, F, mat(m)
obj_ = functools.lru_cache(None)(obj)

class Part:
    def __init__(s, name, V, T, F, W, tex=None, nrm=None, kind='cloth', **k): s.name, s.V, s.T, s.F, s.W, s.tex, s.nrm, s.kind = name, V, T, F, W, tex, nrm, kind; s.k = k; s.tint = k.get('tint'); s.B = None
def person(sp):
    """sp: spec dict -> dict of parts, body vertices, joint heads/tails, bone names and parents"""
    V0, T, F = base(); B0 = dict(sp['body'])
    if 'cm' in B0:                                                                    # find the height setting that gives this stature
        cm = B0.pop('cm'); bi = groups()['body']; hs = []
        for k in (0., .5, 1.): V = V0.copy(); macro(V, **{**B0, 'height': k}); hs.append(np.ptp(V[bi][:, 1]) * 10)
        B0['height'] = float(np.interp(cm - 1, hs, (0., .5, 1.)))
    V = V0.copy(); macro(V, **B0); face(V, sp['seed'], sp.get('face_k', 1.), sp.get('fix', {}))
    for t, w in sp.get('extra', {}).items(): put(V, t, w)
    ex = {'blink': [('expression/units/caucasian/eye-left-closure', 1.), ('expression/units/caucasian/eye-right-closure', 1.)], 'talk': [('expression/units/caucasian/mouth-open', .55), ('expression/units/caucasian/mouth-protusion', .15)], 'smile': [('expression/units/caucasian/mouth-corner-puller', .55), ('expression/units/caucasian/cheek-squint', 0)]}
    for t, w in sp.get('mood', {}).items(): put(V, f'expression/units/caucasian/{t}', w)
    X = {}
    for n, L in ex.items():
        U = V.copy()
        for t, w in L: put(U, t, w)
        X[n] = U
    N, P, W, _ = rig(); H, Tl = joints(V); hide = set(); parts = []
    def wear(ak, name, k='cloth', off=0., **o):
        R, S, Z, dl, uT, uF, m = asset(ak, name); U = fit(R, S, V); i = R[:, :3].astype(int); w = (W[i] * np.abs(R[:, 3:6])[:, :, None]).sum(1); w /= np.maximum(w.sum(1, keepdims=True), 1e-6); p = Part(name, U, uT, uF, w, o.pop('tex', None) or m.get('diffuseTexture'), m.get('normalmapTexture'), k, Z=Z, col=m.get('diffuseColor'), **o)
        if k in ('skin', 'brow', 'lash', 'eye'): p.B = {n: fit(R, S, X[n]) - U for n in X}
        parts.append(p)
        if o.get('hide', True): hide.update(dl)
        return p
    for c in sp['wear']: c = dict(c); n = c.pop('n'); wear('clothes', n, c.pop('k', 'cloth'), **c)
    if sp.get('hair'): h = dict(sp['hair']); wear('hair', h.pop('n'), 'hair', **h)
    wear('eyebrows', sp.get('brow', 'eyebrow001'), 'brow', tint=sp.get('browc')); wear('eyelashes', sp.get('lash', 'eyelashes02'), 'lash')
    e = wear('eyes', 'low-poly', 'eye'); e.W[:] = 0; L = e.V[:, 0] > 0; e.W[L, -2] = 1; e.W[~L, -1] = 1; e.tex = iris(sp.get('eye', 'brown'), sp['seed']); e.B = None
    bf = [(g, f) for g, f in F if g == 'body' and not all(v in hide for v, _ in f)]; sk = [f for f in glob.glob(f'{MH}/skins/{sp["skin"]}/*.png') if 'diff' in f.lower() or 'NRM' not in f and 'SPEC' not in f.upper()]; b = Part('skin', V, T, bf, W, sk[0], None, 'skin'); b.B = {n: X[n] - V for n in X}; parts.insert(0, b)
    s = .1; f0 = V[groups()['body']][:, 1].min()                                     # decimetres to metres, soles at y 0 (shoes may go below; caller settles)
    for p in parts:
        p.V = (p.V - [0, f0, 0]) * s
        if p.B: p.B = {k: v * s for k, v in p.B.items()}
    return dict(parts=parts, V=(V - [0, f0, 0]) * s, raw=V, f0=f0, W=W, H=(H - [0, f0, 0]) * s, T=(Tl - [0, f0, 0]) * s, N=N, P=P, J={b: i for i, b in enumerate(N)})
