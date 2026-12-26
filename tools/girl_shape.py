"""The girl's mould: proportions and surface corrections fitted to the reference
pictures by fit_girl.py and baked into her mesh by build_character.py."""
import json, os, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); PATH = os.path.join(HERE, 'girl_mold.json')
nrm = lambda q: np.sqrt((q * q).sum(-1))
# log-scales unless noted; prior width in brackets is used by the fitter
SHAPE = dict(head=.10, headz=.05, heady=.05, neckL=.35, neckR=.15, torsoL=.12, hipW=.10, clavW=.15, uarmL=.12, farmL=.12, hand=.15, thighL=.10, shinL=.10, foot=.12, footH=.10,
             tz0=.12, tz1=.12, tz2=.12, tz3=.12, ts0=.02, ts1=.02, ts2=.02, ts3=.02, tx=.08, sl0=.15, sl1=.15, sl2=.15, jn0=.12, jn1=.12, jn2=.12, cuff=.12, pony=.2)
TY = np.array([.82, .94, 1.06, 1.17])
def load():
    if not os.path.exists(PATH): return dict(shape={}, pull=[])
    return json.load(open(PATH))
def bone_frames(bones, S):
    """per bone: axis, along-scale; and the moved joints"""
    n = {b[0]: i for i, b in enumerate(bones)}; H = np.array([b[2] for b in bones], float); T = np.array([b[3] for b in bones], float); P = [b[1] for b in bones]
    A = T - H; A /= nrm(A)[:, None]; e = lambda k: np.exp(S.get(k, 0.)); L = np.ones(len(bones)); J = H.copy()
    for k, v in (('neck', 'neckL'), ('hips', 'torsoL'), ('spine1', 'torsoL'), ('spine2', 'torsoL'), ('chest', 'torsoL')): L[n[k]] = e(v)
    for sd in 'LR':
        for k, v in (('clav', 'clavW'), ('uarm', 'uarmL'), ('farm', 'farmL'), ('thigh', 'thighL'), ('shin', 'shinL')): L[n[k + sd]] = e(v)
    names = [b[0] for b in bones]
    for i in range(len(bones)):
        p = P[i]
        if p < 0: continue
        o = H[i] - H[p]; nm, pn = names[i], names[p]
        if nm[:-1] in ('hand', 'fngA', 'fngB', 'thmb') and pn[:-1] in ('hand', 'fngA', 'fngB'): o = o * e('hand')
        elif nm[:-1] == 'toe': o = o * e('foot')
        elif nm.startswith('pony'): o = o * (np.array([1, e('heady'), e('headz')]) * e('head') if nm == 'pony0' else e('pony'))
        elif nm[:-1] == 'thigh': o = o * np.array([e('hipW'), 1, 1])
        elif nm[:-1] == 'clav': o = o * np.array([e('clavW'), L[p], 1])
        else: a = A[p]; o = o + a * (o @ a) * (L[p] - 1)
        J[i] = J[p] + o
    # keep the soles on the ground
    f = n['footL']; dy = H[f][1] * e('footH') - J[f][1]; J[:, 1] += dy
    return n, H, J, A, L
def apply(v, wi, ww, part, bones, mold):
    """part: per-vertex part name array. Returns moved vertices and joints."""
    S = mold['shape']; e = lambda k: np.exp(S.get(k, 0.)); n, H, J, A, L = bone_frames(bones, S); names = [b[0] for b in bones]; T = np.array([b[3] for b in bones], float); out = np.zeros_like(v); part = np.asarray(part)
    for i, nm in enumerate(names):
        w = (ww * (wi == i)).sum(1); m = w > 0
        if not m.any(): continue
        q = v[m] - H[i]; k = nm[:-1] if nm[-1] in 'LR' else nm; pt = part[m]
        if k == 'head': s = np.array([1, e('heady'), e('headz')]) * e('head'); r = q * s
        elif k.startswith('pony'): r = q * e('pony')
        elif k in ('hand', 'fngA', 'fngB', 'thmb'): r = q * e('hand')
        elif k in ('foot', 'toe'): r = q * np.array([e('foot'), e('footH'), e('foot')])
        elif k in ('hips', 'spine1', 'spine2', 'chest', 'clav'):
            y = v[m][:, 1]; z = v[m][:, 2]; kz = np.exp(np.interp(y, TY, [S.get(f'tz{j}', 0.) for j in range(4)])); sz = np.interp(y, TY, [S.get(f'ts{j}', 0.) for j in range(4)])
            if k == 'clav': r = np.stack([q[:, 0] * e('clavW'), q[:, 1], z * kz + sz - H[i][2]], 1)
            else: r = np.stack([v[m][:, 0] * e('tx'), q[:, 1] * L[i], z * kz + sz - H[i][2]], 1)
        else:
            a = A[i]; t = q @ a; ln = nrm(T[i] - H[i]); u = np.clip(t / ln, 0, 1); c = q - t[:, None] * a
            if k == 'uarm': g = np.exp(S.get('sl0', 0) * (1 - u) + S.get('sl1', 0) * u)
            elif k == 'farm': g = np.where(pt == 'skinHand', e('hand'), np.exp(S.get('sl1', 0) * (1 - u) + S.get('sl2', 0) * u))
            elif k == 'thigh': g = np.exp(S.get('jn0', 0) * (1 - u) + S.get('jn1', 0) * u)
            elif k == 'shin': g = np.exp(S.get('jn1', 0) * (1 - u) + S.get('jn2', 0) * u); g = np.where(pt == 'cuff', e('cuff'), g)
            elif k == 'neck': g = np.full(len(q), e('neckR'))
            else: g = np.ones(len(q))
            r = a * (t * L[i])[:, None] + c * g[:, None]
        out[m] += (J[i] + r) * w[m][:, None]
    for g in mold.get('pull', []): out = pull(out, part, g)
    return out, J
def pull(v, part, g):
    """normalised gaussian displacement from control points; g: parts, s, c[], d[]"""
    m = np.isin(part, g['parts']); q = v[m]; c, d = np.array(g['c'], float), np.array(g['d'], float); s = g['s']; o = np.zeros_like(q)
    if not len(c): return v
    for i in range(0, len(q), 4000):
        r2 = ((q[i:i + 4000, None] - c[None]) ** 2).sum(-1); w = np.exp(-r2 / (2 * s * s)); o[i:i + 4000] = (w @ d) / (w.sum(1, keepdims=True) + .6)
    v = v.copy(); v[m] += o; return v
