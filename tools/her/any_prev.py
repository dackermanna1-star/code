import bpy, sys, pickle; import prev as P; import numpy as np; from cloth import *
"""any_prev.py out view  name:pkl[:key] ...  look at pieces on a grey figure"""
P.reset(); r = rest()['r']; out, view = sys.argv[1:3]; MATS = dict(jacket=((.013, .013, .014), .36), skirt=((.05, .02, .025), .8), top=((.55, .53, .5), .8), boot=((.013, .012, .012), .33), tights=((.03, .026, .026), .6), metal=((.6, .6, .6), .25))
P.add('body', r[:NB] - vnorm(r)[:NB] * .001, [f for f, g in zip(F, FG) if g == 'body' and r[f[0], 2] > .5], P.mat('b', (.42, .33, .29), .6))
for a in sys.argv[3:]:
    n, p = a.split(':')[:2]; d = pickle.load(open(p, 'rb')); d = d[a.split(':')[2]] if a.count(':') > 1 else d; n0 = n; n = {'zip': 'metal', 'seam': 'jacket', 'leather': 'jacket'}.get(n, n); c, ro = MATS[n]; m = P.mat(n, c, ro, metal=1. if n == 'metal' else 0); P.add(n, d[0], d[1], m)
c = {'t': np.array([.03, 0, 1.27]), 'w': np.array([.03, 0, .85]), 'l': np.array([.03, 0, .45])}[view[0]]; di = {'z': (.75, .45, .2), 'f': (1, 0, .05), 'q': (.8, .75, .1), 'b': (-1, -.35, .1), 's': (.1, 1, .05), 'u': (.35, 0, 1)}[view[1]]; D = {'t': 1.75, 'w': 4.4, 'l': 2.}[view[0]] * (.62 if view[1] == 'z' else 1)
P.shot(out, c, c + np.array(di) / np.linalg.norm(di) * D, 80, (520, 640) if view[0] != 'w' else (420, 860))
