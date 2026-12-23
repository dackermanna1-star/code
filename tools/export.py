"""Writes runtime data: geometry blobs, collision / POI / screens JSON.  export.py scene.pkl <repo>/assets"""
import sys, pickle, json, os, numpy as np
pk, out = sys.argv[1:3]; D = pickle.load(open(pk, 'rb')); os.makedirs(f'{out}/geo', exist_ok=True)
print('station', D['g'].export(f'{out}/geo/station.txt'))
for n, t in D['cars'].items(): print(n, t.export(f'{out}/geo/car{n}.txt'))
def r(x):
    if isinstance(x, (list, tuple, np.ndarray)): return [r(v) for v in x]
    if isinstance(x, dict): return {k: r(v) for k, v in x.items()}
    return round(float(x), 3) if isinstance(x, (float, np.floating)) else x if not isinstance(x, np.integer) else int(x)
F = []                                                     # fixtures: position, colour, emission, flicker
for l, y, t, c, e, fl, L, tf in D['g'].lights: p = tf @ np.array([l, y, t, 1.]); F.append([*p[:3], *c, e, fl])
J = dict(floors=D['col']['floors'], ramps=D['col']['ramps'], block=D['col']['block'], poi=D['ex']['poi'], screens=D['ex']['screens'], lights=F)
json.dump(r(J), open(f'{out}/geo/world.json', 'w'), separators=(',', ':')); print({k: len(v) for k, v in J.items()})
