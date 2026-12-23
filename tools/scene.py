"""Builds everything once, packs lightmap atlases, pickles for bake + export."""
import sys, pickle, time, numpy as np; import station, unique, train, finish; from geo import *
tex, out = sys.argv[1:3]; t = time.time(); g, col, I = station.build(tex); ex = unique.build(g, I, col, tex)
for p in g.patches:
    if p[0] in 'FTU': p[0] = 'X'
print(g.pack({'S': [0, 1], 'M': [2], 'X': [3]}))
print('lifted', finish.settle(g), 'relit', finish.relight(g))
cars = {}
for n, (k, c) in train.CARS.items(): t_ = train.car(k, tex, c); print(n, t_.pack({'V': [0]})); print('lifted', finish.settle(t_, lambda p: p['chunk'] == 'body' and p['layer'] < DECAL)); cars[n] = t_
for x in [g, *cars.values()]:
    if hasattr(x, '_pc'): del x._pc
pickle.dump(dict(g=g, col=col, ex=ex, cars=cars, CH=I['CH'], tuneF=I['F']), open(out, 'wb')); print('patches', len(g.patches), round(time.time() - t, 1), 's')
