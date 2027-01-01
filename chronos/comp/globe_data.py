"""coastlines for the watch's hologram: Natural Earth (today) + GPlates Web Service reconstructions (MERDITH2021), 20..400 Ma -> globe.npz"""
import json, numpy as np, sys, glob, os
D = sys.argv[1]; out = {}
def load(p, mn):
    L = []
    for f in json.load(open(p))['features']:
        g = f['geometry']; P = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []
        for poly in P:
            r = np.radians(np.array(poly[0], float)); v = np.c_[np.cos(r[:, 1]) * np.cos(r[:, 0]), np.cos(r[:, 1]) * np.sin(r[:, 0]), np.sin(r[:, 1])]; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(v, axis=0), axis=1))]
            if d[-1] < mn: continue
            n = int(max(8, d[-1] / .022)); q = np.linspace(0, d[-1], n); v = np.stack([np.interp(q, d, v[:, i]) for i in range(3)], 1); v /= np.linalg.norm(v, axis=1)[:, None]; L.append(v)
    return np.concatenate([np.r_[v, [[np.nan] * 3]] for v in L]).astype(np.float32)
out['t0'] = load(f'{D}/ne110.json', .10)
for t in range(20, 401, 20): out[f't{t}'] = load(f'{D}/c{t}.json', .16)
np.savez_compressed(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'globe.npz'), **out); print({k: len(v) for k, v in out.items()})
