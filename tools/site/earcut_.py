import numpy as np, mapbox_earcut as E
def tri(poly, hs):
    P = np.vstack([poly] + list(hs)); r = np.cumsum([len(poly)] + [len(h) for h in hs]).astype(np.uint32); return P, E.triangulate_float64(P.astype(np.float64), r).reshape(-1, 3).astype(int)
