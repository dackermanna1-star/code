"""testh.py scene u1,u2 -> tests/hands_<scene>.jpg"""
import time
from hands import *
n = sys.argv[1]; H_ = Hands(n); out = []; 
for u in map(float, sys.argv[2].split(',')):
    t0 = time.time(); pos, R, fov = TL.cam(n, u); bg = study(u, R, fov) if n == 'intro' else np.full((TL.H, TL.W, 3), .3, np.float32); bg = defocus(bg, 20); t1 = time.time(); y = H_.render(bg, u, u); t2 = time.time(); y = finish(y, 0., (1, 1, 1), int(u * 24)); print(u, 'bg %.2f hands %.2f fin %.2f' % (t1 - t0, t2 - t1, time.time() - t2), state(n, u)['year']); out.append(y)
if len(out) == 1: cv2.imwrite(f'{SP}/tests/hands_{n}.jpg', out[0][..., ::-1], [1, 93])
else: out = [cv2.resize(o, (960, 540), interpolation=cv2.INTER_AREA) for o in out]; out += [out[0] * 0] * (len(out) % 2); cv2.imwrite(f'{SP}/tests/hands_{n}.jpg', np.vstack([np.hstack(out[i:i + 2]) for i in range(0, len(out), 2)])[..., ::-1], [1, 92])
