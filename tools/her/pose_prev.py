"""pose_prev.py out view pose : the assembled mesh, bent, in plain light"""
import bpy, sys, pickle; import prev as P; import numpy as np; from base import rotm
M = pickle.load(open('../her0.pkl', 'rb')); o, B = M['o'], M['B']; ix = {n: i for i, n in enumerate(o)}
def pose(R):     # R: bone -> world rotation applied on top of the parent
    G = np.zeros((len(o), 3, 4))
    for i, n in enumerate(o):
        p = B[n]['parent']; h = np.array(B[n]['head']); r = R.get(n, np.eye(3)); A = G[ix[p]] if p else np.eye(3, 4); L = np.c_[r, h - r @ h]; G[i] = np.c_[A[:, :3] @ L[:, :3], A[:, :3] @ L[:, 3] + A[:, 3]]
    return G
D = np.pi / 180; Y = lambda a: rotm([0, 1, 0], a * D); X = lambda a: rotm([1, 0, 0], a * D); Z = lambda a: rotm([0, 0, 1], a * D)
PO = dict(rest={}, down={'upperarm01.L': X(-38) @ Y(4), 'upperarm01.R': X(38) @ Y(4), 'lowerarm01.L': Y(-12) , 'lowerarm01.R': Y(-12), 'upperleg01.L': Y(-28), 'lowerleg01.L': Y(30), 'upperleg01.R': Y(14), 'lowerleg01.R': Y(12)}, hold={'upperarm01.L': X(-32) @ Y(-30), 'upperarm01.R': X(32) @ Y(-35), 'lowerarm01.L': Y(-70), 'lowerarm01.R': Y(-80) @ Z(25), 'head': Y(18)})
G = pose(PO[sys.argv[3]]); v = np.c_[M['v'], np.ones(len(M['v']))]; Q = np.einsum('nk,nkij->nij', M['ww'], G[M['wi']]); q = np.einsum('nij,nj->ni', Q, v)
from assemble import MATS; P.reset(); f = M['f']; m = M['mat'][f[:, 0]]
C = dict(leather=((.013, .013, .014), .36), seam=((.012, .012, .013), .4), zip=((.5, .5, .5), .3), metal=((.6, .6, .6), .25), knit=((.6, .58, .54), .8), cloth=((.045, .02, .024), .8), tights=((.03, .024, .023), .5), boot=((.013, .012, .012), .33), bseam=((.012, .012, .012), .4), sole=((.01, .01, .01), .5), lining=((.05, .03, .03), .7), waist=((.012, .012, .013), .45), nail=((.10, .008, .015), .15))
import os
for i, n in enumerate(MATS):
    t = f[m == i]
    if not len(t): continue
    u = np.unique(t); mp = np.zeros(len(q), int); mp[u] = np.arange(len(u)); uv = M['uv'][u]; img = None
    mt = P.mat(n, *C[n], metal=float(n in ('metal', 'zip'))) if n in C else P.mat(n, image=os.path.abspath('../prev_hair.png' if n == 'hair' else '../her_skin.png'), alpha=n in ('hair', 'lash'), rough=.06 if n == 'eye' else .42, **({'sss': .2} if n == 'skin' else {}))
    fl = mp[t].tolist(); P.add(n, q[u], fl, mt, np.c_[uv[:, 0], 1 - uv[:, 1]], fl)
a = sys.argv[2]; c = {'t': np.array([.03, 0, 1.33]), 'w': np.array([.03, 0, .87]), 'h': np.array([.06, 0, 1.58]), 'l': np.array([.03, 0, .5])}[a[0]]; di = {'z': (.75, .45, .2), 'f': (1, 0, .05), 'q': (.8, .75, .1), 'b': (-1, -.35, .1), 's': (.1, 1, .05)}[a[1]]; Ds = {'t': 1.75, 'w': 4.4, 'h': .9, 'l': 2.}[a[0]]
P.shot(sys.argv[1], c, c + np.array(di) / np.linalg.norm(di) * Ds, 80, (520, 640) if a[0] != 'w' else (420, 860))
