"""Tiny BVH + quaternion helpers (numpy only). Quaternions are xyzw."""
import numpy as np, json, struct

def qmul(a, b):
    ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw*bx+ax*bw+ay*bz-az*by, aw*by-ax*bz+ay*bw+az*bx, aw*bz+ax*by-ay*bx+az*bw, aw*bw-ax*bx-ay*by-az*bz], -1)
def qinv(q): return q * np.array([-1, -1, -1, 1.0])
def qrot(q, v):
    u = q[..., :3]; w = q[..., 3:]; t = 2 * np.cross(u, v); return v + w * t + np.cross(u, t)
def qnorm(q): return q / np.linalg.norm(q, axis=-1, keepdims=True)
def qaxis(axis, ang):
    ang = np.asarray(ang, float); s = np.sin(ang / 2)[..., None]; return np.concatenate([np.asarray(axis, float) * s, np.cos(ang / 2)[..., None]], -1)
def qfromto(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); c = np.cross(a, b); w = 1 + a @ b
    return qnorm(np.append(c, w)) if w > 1e-6 else np.array([1.0, 0, 0, 0])
def unflip(q):
    q = q.copy()
    for i in range(1, len(q)):
        s = np.sign((q[i] * q[i-1]).sum(-1, keepdims=True)); s[s == 0] = 1; q[i] *= s
    return q

class BVH:
    def __init__(self, path):
        self.names, self.par, self.off, self.ch = [], [], [], []; stack = []; it = iter(open(path)); cur = -1; end = False
        for line in it:
            t = line.split()
            if not t: continue
            if t[0] in ('ROOT', 'JOINT'):
                self.names.append(t[1]); self.par.append(cur); self.off.append([0, 0, 0]); self.ch.append([]); cur = len(self.names) - 1
            elif t[0] == 'End': end = True
            elif t[0] == '{': stack.append(('end' if end else 'j', cur)); 
            elif t[0] == 'OFFSET' and not end: self.off[cur] = [float(x) for x in t[1:4]]
            elif t[0] == 'CHANNELS': self.ch[cur] = t[2:]
            elif t[0] == '}':
                k, _ = stack.pop()
                if k == 'end': end = False
                else: cur = self.par[cur]
            elif t[0] == 'Frames:': n = int(t[1])
            elif t[0] == 'Frame': self.dt = float(t[2]); break
        d = np.array([[float(x) for x in l.split()] for l in it if l.strip()]); self.off = np.array(self.off, float)
        F = len(d); J = len(self.names); self.G = np.zeros((F, J, 4)); self.P = np.zeros((F, J, 3)); c = 0
        for j in range(J):
            q = np.tile([0, 0, 0, 1.0], (F, 1)); p = np.tile(self.off[j], (F, 1))
            for ch in self.ch[j]:
                v = d[:, c]; c += 1; ax = 'XYZ'.index(ch[0])
                if ch.endswith('position'): p[:, ax] = v
                else: q = qmul(q, qaxis(np.eye(3)[ax], np.radians(v)))
            if self.par[j] < 0: self.G[:, j] = q; self.P[:, j] = p
            else:
                pj = self.par[j]; self.G[:, j] = qmul(self.G[:, pj], q); self.P[:, j] = self.P[:, pj] + qrot(self.G[:, pj], p)
        self.G = qnorm(self.G); self.i = {n: k for k, n in enumerate(self.names)}

class Rig:
    """Rest pose of a skinned GLB."""
    def __init__(self, path):
        f = open(path, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; g = json.loads(f[20:20+n]); nd = g['nodes']
        jo = g['skins'][0]['joints']; par = {c: i for i, x in enumerate(nd) for c in x.get('children', [])}
        self.names = [nd[j]['name'] for j in jo]; self.i = {n: k for k, n in enumerate(self.names)}; ix = {j: k for k, j in enumerate(jo)}
        self.par = [ix.get(par.get(j), -1) for j in jo]
        self.lr = np.array([nd[j].get('rotation', [0, 0, 0, 1]) for j in jo], float); self.lt = np.array([nd[j].get('translation', [0, 0, 0]) for j in jo], float)
        self.order = []; done = set([-1])
        while len(self.order) < len(jo):
            for k in range(len(jo)):
                if k not in done and self.par[k] in done: self.order.append(k); done.add(k)
        self.GR = np.zeros_like(self.lr); self.GP = np.zeros_like(self.lt)
        for k in self.order:
            p = self.par[k]
            if p < 0: self.GR[k] = self.lr[k]; self.GP[k] = self.lt[k]
            else: self.GR[k] = qmul(self.GR[p], self.lr[k]); self.GP[k] = self.GP[p] + qrot(self.GR[p], self.lt[k])
