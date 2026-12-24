"""Catmull-Clark as a sparse matrix, so shape, morphs and skin weights all go through the same smoothing."""
import numpy as np, scipy.sparse as sp
def subdivide(nv, F, nt=None, FT=None):
    """F: list of quads/tris -> (S: new verts from old, quads, T: new uvs from old, uv quads)"""
    ed, ef = {}, []; fe = []
    for k, f in enumerate(F):
        r = []
        for a, b in zip(f, f[1:] + f[:1]):
            e = (a, b) if a < b else (b, a); i = ed.setdefault(e, len(ed))
            if i == len(ef): ef.append([])
            ef[i].append(k); r.append(i)
        fe.append(r)
    ne, nf = len(ed), len(F); I, J, W = [], [], []
    def add(i, j, w): I.append(i); J.append(j); W.append(w)
    vf = [[] for _ in range(nv)]; ve = [[] for _ in range(nv)]; EV = list(ed.keys())
    for k, f in enumerate(F):
        for a in f: vf[a].append(k)
    for i, (a, b) in enumerate(EV): ve[a].append(i); ve[b].append(i)
    of, oe = nv, nv + nf
    for k, f in enumerate(F):
        for a in f: add(of + k, a, 1 / len(f))
    for i, (a, b) in enumerate(EV):
        if len(ef[i]) == 2:
            add(oe + i, a, .25); add(oe + i, b, .25)
            for k in ef[i]:
                for q in F[k]: add(oe + i, q, .25 / len(F[k]))
        else: add(oe + i, a, .5); add(oe + i, b, .5)
    for a in range(nv):
        n = len(vf[a])
        if not n: add(a, a, 1.); continue
        B = [i for i in ve[a] if len(ef[i]) != 2]
        if B:
            if len(B) == 2:
                add(a, a, .75)
                for i in B: add(a, EV[i][0] + EV[i][1] - a, .125)
            else: add(a, a, 1.)
            continue
        m = len(ve[a]); add(a, a, (m - 3) / m)
        for k in vf[a]:
            for q in F[k]: add(a, q, 1 / m / n / len(F[k]))
        for i in ve[a]: add(a, EV[i][0], 1 / m / m); add(a, EV[i][1], 1 / m / m)
    S = sp.csr_matrix((W, (I, J)), (nv + nf + ne, nv)); Q = []; 
    for k, f in enumerate(F):
        n = len(f)
        for c in range(n): Q.append([f[c], oe + fe[k][c], of + k, oe + fe[k][c - 1]])
    if FT is None: return S, Q
    td, I, J, W, QT = {}, list(range(nt)), list(range(nt)), [1.] * nt, []; cnt = nt
    for f in FT:
        n = len(f); m = []
        for a, b in zip(f, f[1:] + f[:1]):
            e = (a, b) if a < b else (b, a)
            if e not in td: td[e] = cnt; I += [cnt, cnt]; J += [a, b]; W += [.5, .5]; cnt += 1
            m.append(td[e])
        for a in f: I.append(cnt); J.append(a); W.append(1 / n)
        c0 = cnt; cnt += 1
        for c in range(n): QT.append([f[c], m[c], c0, m[c - 1]])
    return S, Q, sp.csr_matrix((W, (I, J)), (cnt, nt)), QT
def compact(F, *arrs):
    u = sorted({a for f in F for a in f}); m = {a: i for i, a in enumerate(u)}; return u, [[m[a] for a in f] for f in F]
