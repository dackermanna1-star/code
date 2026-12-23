"""Cuts loops out of CMU motion-capture skeletons (codepawl/cmu-mocap-glb) and packs them for the runtime retargeter.

    python build_anims.py <dir of skeleton glbs> <out dir>

Output: anims.bin (int16 world-space quaternions + pelvis offsets, 30 fps) and anims.json (index).
"""
import json, struct, sys, os
import numpy as np
SRC, OUT = sys.argv[1:3]
BONES = ['root', 'lowerback', 'upperback', 'thorax', 'lowerneck', 'head', 'lclavicle', 'lhumerus', 'lradius', 'lwrist', 'rclavicle', 'rhumerus', 'rradius', 'rwrist', 'lfemur', 'ltibia', 'lfoot', 'ltoes', 'rfemur', 'rtibia', 'rfoot', 'rtoes']
# name: (source clip, kind, options)
CLIPS = {
    'walk': ('82_11', 'walk', {}), 'walk_normal': ('137_29', 'walk', {}), 'walk_relaxed': ('105_29', 'walk', {}), 'walk_slow': ('91_27', 'walk', {}),
    'walk_old': ('142_07', 'walk', {}), 'walk_rushed': ('142_14', 'walk', {}), 'walk_lady': ('137_24', 'walk', {}), 'walk_child': ('136_21', 'walk', {}),
    'walk_teen': ('137_20', 'walk', {}), 'walk_strong': ('137_42', 'walk', {}), 'walk_sad': ('82_10', 'walk', {}), 'walk_limp': ('91_16', 'walk', {}), 'walk_shy': ('142_19', 'walk', {}),
    'idle': ('137_28', 'idle', {'len': 9}), 'idle_b': ('140_06', 'idle', {'len': 9}), 'idle_lady': ('137_23', 'idle', {'len': 9}), 'idle_strong': ('137_41', 'idle', {'len': 9}),
    'idle_old': ('137_32', 'idle', {'len': 9}), 'idle_teen': ('137_19', 'idle', {'len': 9}), 'idle_bus': ('40_10', 'idle', {'len': 12}), 'stand': ('111_28', 'idle', {'len': 7}),
    'talk_a': ('18_08', 'idle', {'len': 8}), 'talk_b': ('19_08', 'idle', {'len': 8}),
}


def qmul(a, b):
    ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)


def load(path):
    f = open(path, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; j = json.loads(f[20:20 + n]); b = f[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        return np.frombuffer(b, '<f4', a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], c).astype(float)
    nodes = j['nodes']; idx = {x['name']: i for i, x in enumerate(nodes)}; par = {c: i for i, x in enumerate(nodes) for c in x.get('children', [])}
    an = j['animations'][0]; T = acc(an['samplers'][0]['input'])[:, 0]; F = len(T)
    rot = np.tile([0., 0, 0, 1], (len(nodes), F, 1)); tr = None
    for c in an['channels']:
        s = acc(an['samplers'][c['sampler']]['output']); t = c['target']
        if s.shape[0] != F: s = np.repeat(s[:1], F, 0)
        if t['path'] == 'rotation': rot[t['node']] = s
        elif t['path'] == 'translation' and nodes[t['node']]['name'] == 'root': tr = s
    W = {}
    def world(i):
        if i not in W: W[i] = qmul(world(par[i]), rot[i]) if i in par else rot[i]
        return W[i]
    Q = np.stack([world(idx[b]) for b in BONES], 1)
    # foot positions, for gait analysis
    def pos(i):
        if i not in par: return tr.copy()
        o = np.tile(np.array(nodes[i].get('translation', [0, 0, 0]), float), (F, 1)); q = world(par[i])
        t = 2 * np.cross(q[:, :3], o); return pos(par[i]) + o + q[:, 3:] * t + np.cross(q[:, :3], t)
    return Q[::2], tr[::2], pos(idx['lfoot'])[::2], pos(idx['rfoot'])[::2]


def yaw_q(a): return np.array([0, np.sin(a / 2), 0, np.cos(a / 2)])


def dist(Q, a, b): return np.sum(1 - np.abs(np.sum(Q[a] * Q[b], -1)), -1)


def loop(Q, P, a, n, fade):
    q = Q[a:a + n].copy(); p = P[a:a + n].copy()
    for k in range(fade):                       # blend the tail into the frames that precede the head
        w = (k + 1) / (fade + 1); i = n - fade + k; j = a - fade + k
        if j < 0: continue
        s = np.sign(np.sum(q[i] * Q[j], -1, keepdims=True)); s[s == 0] = 1
        m = q[i] * (1 - w) + Q[j] * s * w; q[i] = m / np.linalg.norm(m, axis=-1, keepdims=True); p[i] = p[i] * (1 - w) + P[j] * w
    return q, p


blob = bytearray(); index = {'bones': BONES, 'fps': 30, 'clips': {}}
for name, (src, kind, o) in CLIPS.items():
    Q, tr, lf, rf = load(os.path.join(SRC, src + '.glb')); hip = np.median(tr[:, 1]); F = len(Q)
    if kind == 'walk':
        v = np.gradient(tr[:, [0, 2]], axis=0); v = np.stack([np.convolve(v[:, i], np.ones(15) / 15, 'same') for i in (0, 1)], 1); sp = np.linalg.norm(v, axis=1); head = np.unwrap(np.arctan2(v[:, 0], v[:, 1]))
        sig = np.sum((lf - rf)[:, [0, 2]] * (v / np.maximum(sp, 1e-6)[:, None]), 1); best = None
        for a in range(8, F - 24, 1):
            for n in range(22, min(60, F - a - 4)):
                if sig[a - 1] < 0 <= sig[a] or True:
                    turn = abs(head[a + n] - head[a]) + np.ptp(head[a:a + n]) * .5
                    if sp[a:a + n].min() < .35 * np.median(sp): continue
                    seg = sig[a:a + n]; cross = np.sum(np.diff(np.sign(seg)) != 0)
                    if cross < 2 or cross > 3 or np.ptp(seg) < .7 * np.ptp(sig): continue
                    c = dist(Q, a, a + n) + turn * .6 + abs(sp[a] - sp[a + n]) * 3
                    if best is None or c < best[0]: best = (c, a, n)
        c, a, n = best; h = np.mean(head[a:a + n]); R = yaw_q(-h)
        Q = qmul(np.broadcast_to(R, Q.shape), Q); d = tr[a + n] - tr[a]; speed = np.hypot(d[0], d[2]) / (n / 30) / hip
        P = np.zeros((F, 3)); base = tr[a] + (np.arange(F) - a)[:, None] / n * (d * [1, 0, 1]); e = tr - base; cs, sn = np.cos(-h), np.sin(-h)
        P[:, 0] = e[:, 0] * cs + e[:, 2] * sn; P[:, 2] = -e[:, 0] * sn + e[:, 2] * cs; P[:, 1] = tr[:, 1] - hip; P /= hip
        P[:, [0, 2]] -= P[a:a + n, :][:, [0, 2]].mean(0)
        q, p = loop(Q, P, a, n, 6)
    else:
        n = min(int(o['len'] * 30), F - 40); mv = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(tr[:, [0, 2]], axis=0), axis=1))]); best = None
        for a in range(20, F - n - 2, 3):
            for m in range(max(60, n - 40), n, 4):
                c = dist(Q, a, a + m) + (mv[a + m] - mv[a]) * (1.2 if 'talk' not in name else .3)
                if best is None or c < best[0]: best = (c, a, m)
        c, a, n = best; speed = 0
        f = Q[a:a + n, 0]; fx = 2 * (f[:, 0] * f[:, 2] + f[:, 3] * f[:, 1]); fz = 1 - 2 * (f[:, 0] ** 2 + f[:, 1] ** 2); h = np.arctan2(fx.mean(), fz.mean())
        Q = qmul(np.broadcast_to(yaw_q(-h), Q.shape), Q); e = tr - tr[a:a + n].mean(0); cs, sn = np.cos(-h), np.sin(-h)
        P = np.stack([e[:, 0] * cs + e[:, 2] * sn, tr[:, 1] - hip, -e[:, 0] * sn + e[:, 2] * cs], 1) / hip
        q, p = loop(Q, P, a, n, 14)
    off = len(blob); blob += np.round(np.clip(q, -1, 1) * 32767).astype('<i2').tobytes() + np.round(np.clip(p, -1, 1) * 32767).astype('<i2').tobytes()
    index['clips'][name] = {'offset': off, 'frames': n, 'speed': round(float(speed), 4), 'loopError': round(float(c), 3)}
    print(name, 'frames', n, 'speed/hip', round(float(speed), 2), 'err', round(float(c), 3))
os.makedirs(OUT, exist_ok=True); open(os.path.join(OUT, 'anims.bin'), 'wb').write(blob); json.dump(index, open(os.path.join(OUT, 'anims.json'), 'w'))
print(len(blob))
