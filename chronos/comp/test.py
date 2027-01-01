"""test.py scene u1,u2,.. -> tests/comp_<scene>.jpg contact sheet (and timing)"""
import sys, time, cv2, numpy as np
from core import *; from looks import ENVS; from actors import CAST
n = sys.argv[1]; P = ENVS[n]; E = Env(n, P, f'{SP}/renders/{n}' + ('_draft' if '-d' in sys.argv else '')); out = []
for u in map(float, sys.argv[2].split(',')):
    t = time.time(); c, z, cam, m = E.frame(u, dyn=CAST.get(n)); t1 = time.time(); y = finish(c, P['ev'], P['wb'], int(u * 24), P.get('sat', 1.12), P.get('contrast', 1.08)); print(n, u, 'env %.2fs finish %.2fs' % (t1 - t, time.time() - t1), 'mean', round(float(y.mean()), 1)); out.append(y)
if '-1' in sys.argv: cv2.imwrite(f'{SP}/tests/comp_{n}.png', out[0][..., ::-1]); sys.exit()
out = [cv2.resize(o, (960, 540), interpolation=cv2.INTER_AREA) for o in out]; out += [np.zeros_like(out[0])] * (len(out) % 2); cv2.imwrite(f'{SP}/tests/comp_{n}.jpg', np.vstack([np.hstack(out[i:i + 2]) for i in range(0, len(out), 2)])[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 92])
