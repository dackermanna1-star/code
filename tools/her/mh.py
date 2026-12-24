"""MakeHuman base body without MakeHuman: base mesh, shape targets, clothes fitting, rig and weights (all CC0 data).
Everything comes out in the room's frame: metres, z up, she faces +x, her left is +y."""
import numpy as np, gzip, json, os, glob
C = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = C + '/mpfb/mpfb2-master/src/mpfb/data/'; A = C + '/mh/'
def obj(path):
    v, vt, f, ft, g, fg = [], [], [], [], '', []
    for l in open(path, errors='ignore'):
        if l.startswith('v '): v.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): vt.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): g = l[2:].strip()
        elif l.startswith('f '):
            p = [q.split('/') for q in l.split()[1:]]; f.append([int(q[0]) - 1 for q in p]); ft.append([int(q[1]) - 1 if len(q) > 1 and q[1] else -1 for q in p]); fg.append(g)
    return np.array(v), np.array(vt), f, ft, fg
V0, VT, F, FT, FG = obj(D + '3dobjs/base.obj'); NB = 13380
def target(path):
    o = gzip.open if path.endswith('.gz') else open; I, X = [], []
    for l in o(path, 'rt'):
        if l.startswith('#') or not l.strip(): continue
        a = l.split(); I.append(int(a[0])); X.append([float(x) for x in a[1:4]])
    r = np.zeros_like(V0)
    if I: r[I] = X
    return r
def find(n):
    for p in (D + 'targets/' + n + '.target.gz', D + 'targets/' + n + '.target', A + 'faceunits01/targets/faceunits/' + n + '.target'):
        if os.path.exists(p): return p
    raise KeyError(n)
def macro(muscle=.5, weight=.5, prop=.5, height=.5, cup=.5, firm=.5):
    def two(x, lo, mid, hi): return [(lo, 1 - x * 2), (mid, x * 2)] if x < .5 else [(mid, 2 - x * 2), (hi, x * 2 - 1)]
    M, W = two(muscle, 'minmuscle', 'averagemuscle', 'maxmuscle'), two(weight, 'minweight', 'averageweight', 'maxweight'); T = [('macrodetails/caucasian-female-young', 1.)]
    for m, a in M:
        for w, b in W:
            T.append((f'macrodetails/universal-female-young-{m}-{w}', a * b))
            for h, c in two(height, 'minheight', '', 'maxheight'):
                if h: T.append((f'macrodetails/height/female-young-{m}-{w}-{h}', a * b * c))
            for p, c in two(prop, 'uncommonproportions', '', 'idealproportions'):
                if p: T.append((f'macrodetails/proportions/female-young-{m}-{w}-{p}', a * b * c))
            for q, c in two(cup, 'mincup', 'averagecup', 'maxcup'):
                for r, d in two(firm, 'minfirmness', 'averagefirmness', 'maxfirmness'):
                    if (q, r) != ('averagecup', 'averagefirmness'): T.append((f'breast/female-young-{m}-{w}-{q}-{r}', a * b * c * d))
    return [(n, w) for n, w in T if w > .005]
def shape(mac, extra):
    v = V0.copy()
    for n, w in macro(**mac): v += target(find(n)) * w
    for n, w in extra.items():
        for m in ([n.replace('*', 'l'), n.replace('*', 'r')] if '*' in n else [n]): v += target(find(m)) * w
    return v
def room(v): v = np.asarray(v) * .1; return np.stack([v[..., 2], v[..., 0], v[..., 1]], -1)     # decimetres, y up, facing z  ->  room frame
class Fit:     # an asset fitted to a body
    def __init__(s, mhclo, v):
        s.mat = None; P, sc, dele, mode = [], {}, [], ''; d = os.path.dirname(mhclo); on = None
        for l in open(mhclo, errors='ignore'):
            a = l.split()
            if not a: continue
            if a[0] == 'obj_file': on = d + '/' + ' '.join(a[1:]); continue
            if a[0] == 'material': s.mat = d + '/' + ' '.join(a[1:]); continue
            if a[0] in ('x_scale', 'y_scale', 'z_scale'): sc[a[0][0]] = (int(a[1]), int(a[2]), float(a[3])); continue
            if a[0] == 'verts': mode = 'v'; continue
            if a[0] in ('delete_verts', 'weights', 'delete'): mode = a[0]; continue
            if mode == 'v':
                try: P.append([float(x) for x in a])
                except ValueError: mode = ''
        S = np.ones(3)
        for i, k in enumerate('xyz'):
            if k in sc: a, b, q = sc[k]; S[i] = abs(v[a, i] - v[b, i]) / q
        R = np.array([p if len(p) == 9 else [p[0]] * 3 + [1, 0, 0, 0, 0, 0] for p in P]); s.I = R[:, :3].astype(int); s.w = R[:, 3:6]; s.v = (v[s.I] * s.w[..., None]).sum(1) + R[:, 6:] * S; s.off = R[:, 6:] * S
        _, s.vt, s.f, s.ft, _ = obj(on); s.obj = on
def rig(v):
    r = json.load(open(D + 'rigs/standard/rig.default.json')); g = json.load(open(D + 'mesh_metadata/basemesh_vertex_groups.json')); B = {}
    def pt(h):
        s = h['strategy']
        if s == 'CUBE': return np.concatenate([v[a:b + 1] for a, b in g[h['cube_name']]]).mean(0)
        if s == 'VERTEX': return v[h['vertex_index']]
        if s == 'MEAN': return v[h['vertex_indices']].mean(0)
        raise KeyError(s)
    for n, b in r.items(): B[n] = dict(head=room(pt(b['head'])), tail=room(pt(b['tail'])), parent=b['parent'] or None)
    W = json.load(open(D + 'rigs/standard/weights.default.json'))['weights']; order = []
    def add(n):
        if n in order: return
        if B[n]['parent']: add(B[n]['parent'])
        order.append(n)
    for n in B: add(n)
    M = np.zeros((len(v), len(order)))
    for n, q in W.items():
        for i, w in q: M[i, order.index(n)] = w
    M /= np.maximum(M.sum(1, keepdims=True), 1e-9); return order, B, M
_TR = np.array([t for f, g in zip(F, FG) if g == 'body' for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))])
def vnorm(r, T=None):
    T = _TR if T is None else np.asarray(T); a, b, c = r[T[:, 0]], r[T[:, 1]], r[T[:, 2]]; n = np.cross(b - a, c - a); o = np.zeros_like(r)
    for k in range(3): np.add.at(o, T[:, k], n)
    return o / np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-12)
