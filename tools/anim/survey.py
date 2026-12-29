"""Print a per-2s activity table for clips, to pick segments."""
import sys, numpy as np
from bvhlib import *
for p in sys.argv[1:]:
    b = BVH(p); s = 4; P = b.P[1::s]; G = b.G[1::s]; fps = 1/(b.dt*s); h = P[:, b.i['Hips']]; L = np.linalg.norm(b.off[b.i['LeftLeg']]) + np.linalg.norm(b.off[b.i['LeftFoot']]); m = 0.88 / L
    f = qrot(G[:, b.i['Hips']], np.array([0, 0, 1.0])); yaw = np.unwrap(np.arctan2(f[:, 0], f[:, 2]))
    hl, hr = [P[:, b.i[x]] * m for x in ('LeftHand', 'RightHand')]; n = int(2*fps); print(p.split('/')[-1], 'dur %.1fs' % (len(P)/fps))
    row = []
    for a in range(0, len(P) - n//2, n):
        k = slice(a, a + n); sp = lambda x: np.linalg.norm(np.diff(x[k], axis=0), axis=1).mean() * fps
        row.append('%3d| mv%.2f y%.2f turn%4.0f L%.1f/%.2f R%.1f/%.2f' % (a/fps, sp(h*m*np.array([1, 0, 1])), h[k][:, 1].mean()*m, np.degrees(yaw[k][-1]-yaw[k][0]), sp(hl - h*m), (hl[k]-h[k]*m)[:, 1].mean(), sp(hr - h*m), (hr[k]-h[k]*m)[:, 1].mean()))
    print('\n'.join(row))
