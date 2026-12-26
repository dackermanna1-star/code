"""Writes the fitted stances and cameras for the game (src/poses.js) and installs the mould.  usage: export_pose.py <fit_dir>"""
import sys, os, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); fd = sys.argv[1]; sys.argv = ['x', os.path.join(fd, 'girl.npz'), '', fd]; sys.path[:0] = [HERE, os.path.join(HERE, '..', 'dev')]
import fit_girl as F, girl_shape as G, ref_trace as T
B = F.Body(os.path.join(fd, 'girl.npz')); m = json.load(open(os.path.join(fd, 'mold.json'))); j = json.load(open(os.path.join(fd, 'state.json'))); x = np.array(j['x']); vw, S = F.unpack(x); vs, J = B.shape(S, m['pull'])
def quat(R):
    K = np.array([[R[0, 0] - R[1, 1] - R[2, 2], 0, 0, 0], [R[0, 1] + R[1, 0], R[1, 1] - R[0, 0] - R[2, 2], 0, 0], [R[0, 2] + R[2, 0], R[1, 2] + R[2, 1], R[2, 2] - R[0, 0] - R[1, 1], 0], [R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1], R[0, 0] + R[1, 1] + R[2, 2]]]) / 3
    w, V = np.linalg.eigh(K); q = V[:, np.argmax(w)]; return [round(float(a), 4) for a in (q if q[3] >= 0 else -q)]
out = {}
for i, (ref, near) in enumerate(((T.R1, 'R'), (T.R2, 'L'))):
    v = F.View(i, ref, near); q, c = vw[i]; M = F.pose_mats(q, near); M['hips'] = F.rx(q['lean']) @ F.rz(q['roll']); P, R, Q = B.skin(vs, J, F.pose_mats(q, near)); d = float(np.exp(c['ld'])); pit = c['pitch'] * F.D; x0, y0 = ref['box'][:2]
    out['r%d' % (i + 1)] = dict(yaw=round(q['yaw'] * F.D, 4), drop=round(float(P[B.part == 'sole'][:, 1].min()), 4), q={k: quat(m_) for k, m_ in M.items()}, cam=dict(d=round(d, 4), pitch=round(pit, 4), s=round(v.base['s'] * c['s'], 3), px=round(v.base['x'] + c['tx'] + x0, 2), py=round(v.base['y'] + c['ty'] + y0, 2)))
open(os.path.join(HERE, '..', 'src', 'poses.js'), 'w').write('// Stances fitted to the reference pictures by tools/fit_girl.py; local rotations by bone.\nexport const REF = ' + json.dumps(out, separators=(',', ':')) + ';\n'); json.dump(m, open(G.PATH, 'w'), separators=(',', ':')); print({k: v['cam'] for k, v in out.items()}, os.path.getsize(G.PATH))
