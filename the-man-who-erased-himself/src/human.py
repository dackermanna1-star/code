"""A walking figure without a face: MakeHuman's CC0 body and clothes, posed here with a gait cycle.  python human.py -> /opt/m/work/human_*.npz"""
import numpy as np, json, gzip, sys, os
M = '/opt/m/human/'; OUT = '/opt/m/work/'
def obj(p):
    V, F, g, G = [], [], '', []
    for l in open(p, encoding='utf-8', errors='ignore'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): g = l.split()[1]
        elif l.startswith('f '):
            i = [int(x.split('/')[0]) - 1 for x in l.split()[1:]]
            for k in range(1, len(i) - 1): F.append([i[0], i[k], i[k + 1]]); G.append(g)
    return np.array(V, np.float64), np.array(F), np.array(G)
def target(V, name, k):
    for l in gzip.open(M + 'mp/data/targets/macrodetails/' + name + '.target.gz', 'rt'):
        if l[0] != '#' and l.strip(): a = l.split(); V[int(a[0])] += k * np.array([float(x) for x in a[1:4]])
def body(age=.55, weight=-.25):
    V, F, G = obj(M + 'mp/data/3dobjs/base.obj')
    for a, k in (('young', 1 - age), ('old', age)):
        target(V, f'caucasian-male-{a}', k); target(V, f'universal-male-{a}-averagemuscle-averageweight', k * (1 - abs(weight))); target(V, f'universal-male-{a}-averagemuscle-' + ('minweight' if weight < 0 else 'maxweight'), k * abs(weight))
    return V, F, G
def clothes(p, B):
    """Fit a MakeHuman garment: every vertex hangs on three body vertices."""
    n = p.split('/')[-1]; sc = [1, 1, 1]; rows = []; dele = set(); mode = ''
    for l in open(f'{M}sys/{p}/{n}.mhclo', encoding='utf-8'):
        a = l.split()
        if not a or a[0] == '#': continue
        if a[0] in ('x_scale', 'y_scale', 'z_scale'): i = 'xyz'.index(a[0][0]); sc[i] = abs(B[int(a[1])][i] - B[int(a[2])][i]) / float(a[3])
        elif a[0] == 'verts': mode = 'v'
        elif a[0] == 'delete_verts': mode = 'd'
        elif mode == 'v' and a[0].lstrip('-').isdigit():
            if len(a) == 1: rows.append([int(a[0])] * 3 + [1, 0, 0, 0, 0, 0])
            elif len(a) >= 9: rows.append([int(x) for x in a[:3]] + [float(x) for x in a[3:9]])
        elif mode == 'd':
            t = l.replace('-', ' - ').split(); i = 0
            while i < len(t):
                if i + 2 < len(t) and t[i + 1] == '-': dele |= set(range(int(t[i]), int(t[i + 2]) + 1)); i += 3
                else: dele.add(int(t[i])); i += 1
    R = np.array(rows); I = R[:, :3].astype(int); w = R[:, 3:6]; V = (B[I] * w[..., None]).sum(1) + R[:, 6:9] * np.array(sc)
    _, F, _ = obj(f'{M}sys/{p}/{n}.obj'); return V, F, I, w, dele
def rot(ax, d):
    a = np.radians(d); c, s = np.cos(a), np.sin(a); return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax])

def about(a, d):
    a = np.asarray(a, float) / np.linalg.norm(a); k = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); r = np.radians(d); return np.eye(3) + np.sin(r) * k + (1 - np.cos(r)) * k @ k
def faceless(b, c, m):
    """Smooth the features away: nobody knows who he was, so the figure must not suggest anyone."""
    q = np.where(m > 0)[0]; d = b[q] - c; r = np.linalg.norm(d, axis=1); u = d / r[:, None]; X = b.copy(); s = np.cos(np.radians(1)); R_ = np.zeros(len(q))
    for i in range(0, len(q), 500): w = np.exp((u[i:i + 500] @ u.T - 1) / (np.radians(15) ** 2)) * r ** 2; R_[i:i + 500] = (w * r).sum(1) / w.sum(1)
    X[q] = c + u * (r + (R_ - r) * m[q])[:, None]; return X
class Figure:
    PARTS = ('skin', 'suit', 'shoes', 'hair')
    def __init__(self, suit='male_casualsuit05', shoes='shoes04', hair='short04', age=.55, weight=-.25):
        B, F, G = body(age, weight); self.J = {}; rig = json.load(open(M + 'mp/data/rigs/standard/rig.game_engine.json')); rig = rig.get('bones', rig); self.parent = {k: v['parent'] for k, v in rig.items()}
        cube = {g: B[np.unique(F[G == g])].mean(0) for g in set(G) if g.startswith('joint')}
        for k, v in rig.items():
            h = v['head']; self.J[k] = cube[h['cube_name']] if h['strategy'] == 'CUBE' else B[h['vertex_indices']].mean(0) if 'vertex_indices' in h else B[h['vertex_index']]
        W = json.load(open(M + 'mp/data/rigs/standard/weights.game_engine.json'))['weights']; self.bones = list(rig); wb = np.zeros((len(B), len(self.bones)))
        for k, r in W.items():
            for i, x in r: wb[int(i), self.bones.index(k)] = x
        wb /= np.maximum(wb.sum(1, keepdims=True), 1e-6)
        Vs, Fs, Ws, Ps = [], [], [], []; n = 0; dele = set()
        for part, p in (('suit', 'clothes/' + suit), ('shoes', 'clothes/' + shoes), ('hair', 'hair/' + hair)):
            if p.endswith('/'): continue
            V, f, I, w, d = clothes(p, B); dele |= d; ww = (wb[I] * w[..., None]).sum(1); ww = np.clip(ww, 0, None); ww /= np.maximum(ww.sum(1, keepdims=True), 1e-6)
            Vs.append(V); Fs.append(f + n); Ws.append(ww); Ps.append(np.full(len(V), self.PARTS.index(part))); n += len(V)
        keep = (G == 'body') & ~np.isin(F, list(dele)).any(1); f = F[keep]; u, inv = np.unique(f, return_inverse=True)
        Vs.append(B[u]); Fs.append(inv.reshape(f.shape) + n); Ws.append(wb[u]); Ps.append(np.zeros(len(u)))
        b = B[u]; hd = self.J['head']; top = b[:, 1].max(); c = np.array([0, hd[1] + (top - hd[1]) * .46, hd[2] + .35]); m = np.clip((b[:, 1] - hd[1] + 1.25) / .5, 0, 1) * np.clip((b[:, 2] - hd[2] - .1) / .5, 0, 1); Vs[-1] = faceless(b, c, m)
        self.V = np.vstack(Vs); self.F = np.vstack(Fs).astype(np.int32); self.W = np.vstack(Ws).astype(np.float32); self.part = np.concatenate(Ps).astype(np.int8); self.scale = 1.785 / (self.V[:, 1].max() - self.V[:, 1].min())
    def pose(self, R, move=(0, 0, 0)):
        """R: bone -> 3x3 rotation about its own joint, in the figure's axes (x to his left, y up, z forward). Returns metres."""
        T = {}
        def get(b):
            if b in T: return T[b]
            r = R.get(b, np.eye(3)); j = self.J[b]; m = np.eye(4); m[:3, :3] = r; m[:3, 3] = j - r @ j; p = self.parent[b]; T[b] = get(p) @ m if p else m; return T[b]
        A = np.stack([get(b) for b in self.bones]); X = np.einsum('vb,bij->vij', self.W, A[:, :3].astype(np.float32)); v = np.einsum('vij,vj->vi', X[..., :3], self.V) + X[..., 3]; self.T = T; return (v * self.scale + np.array(move)).astype(np.float32)
    def joint(self, b, end=None):
        p = np.append(self.J[end or b], 1); return (self.T[b] @ p)[:3] * self.scale
AX = {}
def base(arm=1.):
    """Arms brought down from the T-like rest pose."""
    R = {}
    for s, k in (('l', 1), ('r', -1)): R['upperarm_' + s] = rot('z', -40 * k * arm); R['lowerarm_' + s] = rot('z', -4 * k) @ rot('x', -14); R['hand_' + s] = about((k * .707, -.707, 0), 58 * k)
    for f in ('index', 'middle', 'ring', 'pinky'):
        for n in ('01', '02', '03'):
            for s, k in (('l', 1), ('r', -1)): R[f'{f}_{n}_{s}'] = rot('z', -13 * k)
    return R
C = lambda p, t, v: np.interp(p % 1, t, v)
T_ = np.array([0, .07, .15, .3, .5, .6, .72, .85, .95, 1])
HIP = np.array([24, 23, 18, 4, -11, -5, 14, 25, 25, 24.]); KNEE = np.array([4, 13, 17, 7, 9, 34, 57, 28, 5, 4.]); ANK = np.array([0, -6, 0, 6, 10, -14, -4, 1, 1, 0.])
from scipy.interpolate import CubicSpline
sp = lambda v: CubicSpline(T_, v, bc_type='periodic')
HIP, KNEE, ANK = sp(HIP), sp(KNEE), sp(ANK)
def walk(p, stride=1., carry=None, stoop=4.):
    """One moment of the walk; p in 0..1 is a full cycle, starting as the left heel comes down."""
    R = base(); p = p % 1
    for s, q in (('l', p), ('r', (p + .5) % 1)):
        h, k, a = HIP(q) * stride, KNEE(q) * (.55 + .45 * stride), ANK(q) * stride
        R['thigh_' + s] = rot('x', -h); R['calf_' + s] = rot('x', k); R['foot_' + s] = rot('x', -a); R['ball_' + s] = rot('x', -max(0, 26 * np.exp(-((q - .56) / .06) ** 2)) * stride)
        sw = -18 * np.cos(2 * np.pi * q) * stride; el = -7 - 11 * (1 - np.cos(2 * np.pi * (q - .5))) * .5
        if carry == s: sw *= .35; el = -4
        R['upperarm_' + s] = rot('x', -sw) @ R['upperarm_' + s]; R['lowerarm_' + s] = rot('z', -4 * (1 if s == 'l' else -1)) @ rot('x', el)
    y = 5 * np.cos(2 * np.pi * p) * stride; R['pelvis'] = rot('y', -y) @ rot('z', 2.2 * np.sin(2 * np.pi * p)); R['spine_02'] = rot('y', y * 1.7) @ rot('x', stoop); R['spine_03'] = rot('x', stoop * .6); R['neck_01'] = rot('x', stoop * .4) @ rot('y', -y * .6); return R
def cycle(fig, n=48, **k):
    """n frames of one stride (two steps) with the feet planted: vertices relative to the ground under the pelvis, and how far he has come at each frame."""
    P, foot = [], []
    for i in range(n):
        v = fig.pose(walk(i / n, **k)); lo = v[fig.part == 2]; v[:, 1] -= lo[:, 1].min(); P.append(v); foot.append([fig.joint('foot_l')[2], fig.joint('foot_r')[2]])
    foot = np.array(foot); d = []
    for i in range(n): s = 0 if i / n < .5 else 1; d.append(foot[i, s] - foot[(i + 1) % n, s])
    d = np.clip(np.array(d), .004, None); d = np.convolve(np.r_[d[-3:], d, d[:3]], np.ones(7) / 7, 'valid'); pos = np.r_[0, np.cumsum(d)]; return np.stack(P), pos
def normals(v, f):
    n = np.zeros_like(v); a = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3): np.add.at(n, f[:, k], a)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def build(name, n=48, **k):
    kw = {a: k.pop(a) for a in ('suit', 'shoes', 'hair', 'age', 'weight') if a in k}; fig = Figure(**kw); P, pos = cycle(fig, n, **k); N = np.stack([normals(v, fig.F) for v in P])
    st = fig.pose(base()); st[:, 1] -= st[:, 1].min(); hand = []
    for i in range(n): v = fig.pose(walk(i / n, **k)); hand.append(fig.joint('middle_01_r') - np.array([0, v[fig.part == 2][:, 1].min(), 0]))
    np.savez(OUT + f'human_{name}.npz', P=P.astype(np.float16), N=N.astype(np.float16), F=fig.F, part=fig.part, pos=pos.astype(np.float32), stand=st, standN=normals(st, fig.F), hand=np.array(hand, np.float32)); print(name, P.shape, fig.F.shape, 'stride', pos[-1], 'height', st[:, 1].max(), {p: int((fig.part == i).sum()) for i, p in enumerate(fig.PARTS)})
if __name__ == '__main__':
    build('man', carry='r', stride=.85, stoop=5); build('free', stride=.85, stoop=5); build('runner', suit='male_casualsuit04', shoes='shoes06', hair='short01', age=.2, stride=1.0, stoop=6, n=32); build('other', suit='male_casualsuit02', shoes='shoes01', hair='short02', age=.4, weight=.1, stride=.8, n=32)
