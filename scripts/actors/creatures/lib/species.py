"""command line for species modules: `x.py preview out_prefix` (clay sheets) or `x.py make [out.glb]`."""
import sys, os, numpy as np
from . import mesh, quick, actor
def main(sp, scale, ctr, hctr, hscale, W=1200):
    if sys.argv[1] == 'make': print(actor.make(sp, *sys.argv[2:3])); return
    b = sp.build(); b.grid(float(os.environ.get('H', sp.META['h']*1.3))); V, F = mesh.clip_mid(*mesh.high(b)); N = mesh.Field(b).grad(V); v = np.abs((np.cross(V[F[:, 0]], V[F[:, 1]])*V[F[:, 2]]).sum()/6)*2
    V2, F2, N2 = quick.mirror(V, F, N); print('tris', len(F2), 'volume m3', round(v, 5), 'bounds', V2.min(0).round(3), V2.max(0).round(3))
    for p in sp.parts():
        for s in (1, -1): o = len(V2); V2 = np.r_[V2, p.V*[s, 1, 1]]; N2 = np.r_[N2, p.N*[s, 1, 1]]; F2 = np.r_[F2, (p.F if s > 0 else p.F[:, ::-1])+o]
    out = sys.argv[2]; h = int(W*.42); w2 = W//2
    quick.sheet(V2, F2, N2, out+'_a.png', scale, [(0, 0, (w2*2, h), ctr, 1), (0, 89.9, (w2*2, h), ctr, 1)], cols=1)
    quick.sheet(V2, F2, N2, out+'_b.png', scale, [(90, 3, (w2, h), ctr, 1), (-90, 3, (w2, h), ctr, 1), (48, 10, (w2, h), ctr, .9), (-40, 20, (w2, h), ctr, .9)], cols=2)
    quick.sheet(V2, F2, N2, out+'_h.png', hscale, [(0, 0, (w2, h), hctr, 1), (48, 10, (w2, h), hctr, 1), (90, 0, (w2, h), hctr, 1), (0, 89.9, (w2, h), hctr, 1)])
