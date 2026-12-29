"""Retarget CMU clips to a rig-agnostic pose stream.

Each bone stores E = parentDelta^-1 * delta, where `delta` is the bone's model-space rotation away from the
character's rest pose. Identity therefore means "rest", axes are the character's own (x left, y up, z forward),
and the same clip drives both bodies. Output: clips.bin (int16 quats, 30 fps) + clips.json.
"""
import sys, json, os, numpy as np
from bvhlib import *
C, RIG, OUT = sys.argv[1:4]
R = Rig(RIG); FPS = 30
MAP = [('Hips','Hips'),('Spine','LowerBack'),('Spine1','Spine'),('Spine2','Spine1'),('Neck','Neck1'),('Head','Head')]
for s in ('Left', 'Right'): MAP += [(s+x, s+x) for x in ('Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase')]
BONES = [a for a, _ in MAP]; CH = {'Arm':'ForeArm','ForeArm':'Hand','UpLeg':'Leg','Leg':'Foot'}
def rdir(n, c): return R.GP[R.i[c]] - R.GP[R.i[n]]
ALIGN = {}
def load(clip):
    b = BVH(os.path.join(C, clip + '.bvh'))
    for n in BONES:                                   # target rest direction -> source rest (T-pose) direction
        A = np.array([0, 0, 0, 1.0])
        for s in ('Left', 'Right'):
            for k, c in CH.items():
                if n == s + k: A = qfromto(rdir(n, s + c), b.off[b.i[s + c]])
        ALIGN[n] = A
    for s in ('Left', 'Right'): ALIGN[s+'Hand'] = ALIGN[s+'ForeArm']
    st = int(round(1 / FPS / b.dt)); f0 = 1
    G = b.G[f0::st]; P = b.P[f0::st]; leg = (np.linalg.norm(b.off[b.i['LeftLeg']]) + np.linalg.norm(b.off[b.i['LeftFoot']]))
    h = P[:, b.i['Hips']] / leg; hg = G[:, b.i['Hips']]
    f = qrot(hg, np.array([0, 0, 1.0])); yaw = np.unwrap(np.arctan2(f[:, 0], f[:, 2]))
    k = np.hanning(41); k /= k.sum(); ys = np.convolve(np.pad(yaw, 20, 'edge'), k, 'valid'); unyaw = qaxis([0, 1, 0], -ys)
    D = {n: qmul(unyaw, qmul(G[:, b.i[m]], np.tile(ALIGN[n], (len(G), 1)))) for n, m in MAP}
    par = {n: R.names[R.par[R.i[n]]] if R.par[R.i[n]] >= 0 else None for n in BONES}
    E = np.stack([unflip(qnorm(D[n] if par[n] not in D else qmul(qinv(D[par[n]]), D[n]))) for n in BONES], 1)
    kk = np.hanning(91); kk /= kk.sum(); sm = np.stack([np.convolve(np.pad(h[:, i], 45, 'edge'), kk, 'valid') for i in (0, 2)], 1)
    sway = h[:, [0, 2]] - sm; vel = np.gradient(h[:, [0, 2]], axis=0) * FPS; spd = np.linalg.norm(vel, axis=1).mean()
    root = np.stack([sway[:, 0], h[:, 1], sway[:, 1]], 1)
    return E, root, spd
# name, source, start, end, tags
CLIPS = [
 ('idle_a','18_08',1.5,8.6,'idle'),('idle_b','40_10',0.2,4.6,'idle'),('idle_c','40_11',0.2,3.4,'idle'),('idle_d','22_13',4.2,7.6,'idle'),
 ('idle_e','40_10',19.5,23.0,'idle tense'),('idle_f','40_11',19.5,23.4,'idle tense'),('idle_g','40_10',39.0,42.0,'idle tense'),
 ('talk_a','18_08',8.6,13.2,'talk warm'),('talk_b','18_08',14.6,17.3,'talk warm'),('talk_c','19_08',0.4,4.4,'talk warm'),('talk_d','19_08',4.2,7.8,'talk'),
 ('talk_e','19_08',7.6,11.4,'talk'),('talk_f','19_08',11.2,14.6,'talk'),('talk_g','19_08',14.2,17.3,'talk low'),
 ('angry_a','18_10',1.6,5.2,'angry'),('angry_b','18_10',9.0,13.6,'angry'),('angry_c','19_10',0.6,4.2,'angry'),('angry_d','19_10',4.0,8.6,'angry'),
 ('angry_e','19_10',8.6,12.8,'angry'),('angry_f','19_11',0.6,4.8,'angry'),('angry_g','19_11',9.2,13.2,'angry'),('angry_h','18_11',1.4,4.6,'angry'),('angry_i','18_11',7.2,11.0,'angry'),
 ('sit_a','13_04',3.0,7.0,'sit'),('sit_b','14_30',2.0,5.6,'sit'),('sit_c','14_30',11.8,17.0,'sit'),('sit_d','13_04',33.0,37.0,'sit still'),('sit_chin','13_04',12.6,15.4,'sit still'),
 ('walk_a','07_01',0.3,2.4,'walk'),('walk_b','08_01',0.2,2.1,'walk'),('walk_c','02_01',0.2,2.6,'walk'),
 ('laugh_a','13_14',1.2,4.6,'laugh'),('laugh_b','14_17',2.0,5.5,'laugh'),
 ('face_hands','23_03',2.0,3.8,'sit low'),
]
cache = {}; blob = b''; man = dict(fps=FPS, bones=BONES, clips=[])
for name, src, a, z, tags in CLIPS:
    if src not in cache: cache[src] = load(src)
    E, root, spd = cache[src]; i, j = int(a*FPS), min(int(z*FPS), len(E)); q = np.round(E[i:j] * 32767).astype('<i2'); r = np.round(root[i:j] * 16384).astype('<i2')
    man['clips'].append(dict(name=name, src=src, tags=tags.split(), frames=j-i, q=len(blob), r=len(blob) + q.nbytes, speed=round(float(np.linalg.norm(np.gradient(root[i:j, [0,2]],axis=0),axis=1).mean()*FPS),3)))
    blob += q.tobytes() + r.tobytes()
os.makedirs(OUT, exist_ok=True); open(os.path.join(OUT, 'clips.bin'), 'wb').write(blob); json.dump(man, open(os.path.join(OUT, 'clips.json'), 'w'), separators=(',', ':'))
print(len(blob)/1e6, 'MB', len(CLIPS), 'clips', sum(c['frames'] for c in man['clips'])/FPS, 's')
