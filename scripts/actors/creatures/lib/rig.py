"""Skeletons, skin weights, leg IK, gaits, clip sampling. All bones have identity rest rotation (only offsets),
so local rotations are simply rotations about model axes: +X = pitch nose-down / leg swings back, +Y = turn to the
animal's left, +Z = roll (left side up)."""
import numpy as np
from .mesh import ss

def Rx(a): a = np.radians(a); c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def Ry(a): a = np.radians(a); c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def Rz(a): a = np.radians(a); c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def E(x=0, y=0, z=0): return Ry(y)@Rx(x)@Rz(z)

def quat(R):
    m = R; t = np.trace(m)
    if t > 0: s = np.sqrt(t+1)*2; q = [(m[2, 1]-m[1, 2])/s, (m[0, 2]-m[2, 0])/s, (m[1, 0]-m[0, 1])/s, s/4]
    else:
        i = np.argmax(np.diag(m)); j, k = (i+1) % 3, (i+2) % 3; s = np.sqrt(max(1+m[i, i]-m[j, j]-m[k, k], 1e-12))*2
        q = [0]*4; q[i] = s/4; q[j] = (m[j, i]+m[i, j])/s; q[k] = (m[k, i]+m[i, k])/s; q[3] = (m[k, j]-m[j, k])/s
    q = np.array(q); return q/np.linalg.norm(q)

class Rig:
    def __init__(s): s.names = []; s.parent = []; s.pos = []; s.ix = {}
    def bone(s, name, parent, pos):
        s.ix[name] = len(s.names); s.names.append(name); s.parent.append(-1 if parent is None else s.ix[parent]); s.pos.append(np.array(pos, float)); return name
    def pair(s, name, parent, pos):
        """left (+X) and right copies; parent may itself be a pair (suffix added when it exists)."""
        for sfx, sg in (('L', 1), ('R', -1)):
            p = parent+sfx if parent+sfx in s.ix else parent; s.bone(name+sfx, p, np.array(pos)*[sg, 1, 1])
        return name
    def local(s, i): p = s.parent[i]; return s.pos[i]-(s.pos[p] if p >= 0 else 0)
    def fk(s, pose):
        """pose: {'rot': {name: 3x3}, 'pos': {name: offset}, 'scale': {...}} -> world rotations and joint positions."""
        n = len(s.names); R = [None]*n; X = np.zeros((n, 3)); rot, pos = pose['rot'], pose.get('pos', {})
        for i, nm in enumerate(s.names):
            l = s.local(i)+pos.get(nm, 0); r = rot.get(nm, np.eye(3)); p = s.parent[i]
            if p < 0: R[i] = r; X[i] = l
            else: R[i] = R[p]@r; X[i] = X[p]+R[p]@l
        return R, X

# ---------------------------------------------------------------- weights
def chain_param(P, C):
    """arc-length parameter of points along a polyline (dense, smooth), via normal planes near the closest sample."""
    from scipy.spatial import cKDTree
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    _, j = cKDTree(C).query(P); return np.clip(d[j]+((P-C[j])*T[j]).sum(1), -1e9, 1e9), d

def chain_weights(P, joints, bones, rig, width, line=None):
    """joints: n+1 points for n bones; width: blend half-width at each of the n-1 inner joints."""
    J = np.array(joints, float); C = np.concatenate([np.linspace(J[i], J[i+1], 24, endpoint=False) for i in range(len(J)-1)]+[J[-1:]])
    for _ in range(12): C[1:-1] = (C[:-2]+2*C[1:-1]+C[2:])/4
    s, d = chain_param(P, C); from scipy.spatial import cKDTree
    a = [d[cKDTree(C).query(j)[1]] for j in J[1:-1]]
    c = [np.ones(len(P))]+[ss(a[i]-width[i], a[i]+width[i], s) for i in range(len(a))]+[np.zeros(len(P))]
    W = np.zeros((len(P), len(rig.names)))
    for i, b in enumerate(bones): W[:, rig.ix[b]] += np.clip(c[i]-c[i+1], 0, 1)
    return W/np.maximum(W.sum(1), 1e-9)[:, None]

def smooth_weights(W, V, F, it=4, lock=None):
    import scipy.sparse as sp
    k = np.round(V, 5); _, inv = np.unique(k, axis=0, return_inverse=True); inv = inv.ravel(); n = inv.max()+1; G = inv[F]
    e = np.r_[G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]]; A = sp.coo_matrix((np.ones(len(e)*2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); A.data[:] = 1
    A = sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(), 1))@A; w = np.zeros((n, W.shape[1])); w[inv] = W; w0 = w.copy(); L = np.zeros(n, bool)
    if lock is not None: L[inv[lock]] = True
    for _ in range(it): w = 0.5*w+0.5*(A@w); w[L] = w0[L]
    return w[inv]

def prune(W, k=4):
    i = np.argsort(-W, axis=1)[:, :k]; w = np.take_along_axis(W, i, 1); w[w < 0.01] = 0; w /= w.sum(1)[:, None]; i[w == 0] = 0; return i, w

# ---------------------------------------------------------------- IK
def basis(d, n):
    e1 = d/np.linalg.norm(d); e3 = n-e1*(n@e1); e3 /= np.linalg.norm(e3); return np.stack([e1, np.cross(e3, e1), e3], 1)

def two_bone(H, A, l1, l2, n):
    """knee position for hip H, ankle A, bending in the plane with normal n (bend side = n x direction)."""
    d = A-H; L = np.linalg.norm(d); Lm = (l1+l2)*0.9995; 
    if L > Lm: A = H+d/L*Lm; d = A-H; L = Lm
    L = max(L, abs(l1-l2)*1.001); u = d/np.linalg.norm(d); a = (l1*l1-l2*l2+L*L)/(2*L); h = np.sqrt(max(l1*l1-a*a, 0)); m = np.cross(n, u); m /= np.linalg.norm(m)
    return H+u*a+m*h, A

class Leg:
    """bones: [upper, lower, seg3, seg4...] with joints [J0 hip, J1 knee, J2 ankle, J3 mtp, (J4 ...), contact].
    bend=+1: knee points forward, -1: backward (elbow). contact: ground contact point (toe pad / hoof) in bind pose."""
    def __init__(s, rig, bones, contact, bend=1, side=1):
        s.r = rig; s.b = [rig.ix[b] for b in bones]; s.J = [rig.pos[i] for i in s.b]; s.contact = np.array(contact, float); s.bend = bend; s.names = bones
        s.par = rig.parent[s.b[0]]
    def solve(s, pose, contact, pitch, yaw=0.0, splay=0.0):
        """contact: desired world position of the contact point; pitch: global pitch (deg) of each distal segment
        (seg3, seg4, ...) relative to the bind pose, + = heel up."""
        R, X = s.r.fk(pose); Rp = R[s.par]; H = X[s.par]+Rp@(s.J[0]-s.r.pos[s.par]+pose.get('pos', {}).get(s.names[0], 0)); J = s.J
        G = [Ry(yaw)@Rx(p) for p in pitch]; p = np.array(contact, float); pts = J[2:]+[s.contact]
        for k in range(len(G)-1, -1, -1): p = p-G[k]@(pts[k+1]-pts[k])
        A = p; n = np.array([1.0, 0, 0])*(-s.bend); n = Ry(yaw*.5)@Rz(splay)@n
        d = A-H; n = n-d*(n@d)/(d@d); n /= np.linalg.norm(n)
        K, A2 = two_bone(H, A, np.linalg.norm(J[1]-J[0]), np.linalg.norm(J[2]-J[1]), n); s.err = np.linalg.norm(A-A2)
        n0 = np.cross(J[1]-J[0], J[2]-J[1]); n0 = n0/np.linalg.norm(n0); 
        if n0@n < 0: n0 = -n0
        Rf = basis(K-H, n)@basis(J[1]-J[0], n0).T; Rt = basis(A2-K, n)@basis(J[2]-J[1], n0).T
        W = [Rf, Rt]+G; P = Rp
        for nm, w in zip(s.names, W): pose['rot'][nm] = P.T@w; P = w
        return pose

def cyc(keys, x, period=1.0):
    """smooth periodic interpolation of (phase, value) keys."""
    from scipy.interpolate import PchipInterpolator
    k = sorted(keys); p = np.array([a for a, _ in k]); v = np.array([b for _, b in k], float)
    p = np.r_[p-period, p, p+period]; v = np.concatenate([v, v, v]); return PchipInterpolator(p, v)(np.mod(x, period))

def gait(t, phase, duty, stride, lift, c0, side_in=0.0, mid=0.0, fwd_bias=0.0):
    """contact-point path for one foot. t,phase in cycles; 0 = touchdown. returns (position, u, stance?) with u the
    fraction of stance or swing."""
    x = (t+phase) % 1.0; L = stride*duty; z0 = c0[2]+fwd_bias
    if x < duty:
        u = x/duty; return np.array([c0[0]-side_in, c0[1], z0+L/2-L*u]), u, True
    u = (x-duty)/(1-duty); a = -L/duty*(1-duty)     # slope of stance in swing-time units -> leave and land with matching velocity
    p0, p1 = -L/2, L/2; h00 = 2*u**3-3*u**2+1; h10 = u**3-2*u**2+u; h01 = -2*u**3+3*u**2; h11 = u**3-u**2
    z = h00*p0+h10*a*0.9+h01*p1+h11*a*0.9
    y = lift*(np.sin(np.pi*u**0.85)**1.5)
    return np.array([c0[0]-side_in+mid*np.sin(np.pi*u), c0[1]+y, z0+z]), u, False

def sample(rig, fn, T, keys):
    """evaluate fn(t in 0..1) -> pose at `keys`+1 times; returns clip dict of channels with constant ones collapsed."""
    ts = np.linspace(0, 1, keys+1); P = [fn(t % 1.0 if i < keys else 0.0) for i, t in enumerate(ts)]; ch = []
    for i, nm in enumerate(rig.names):
        q = np.array([quat(p['rot'].get(nm, np.eye(3))) for p in P])
        for k in range(1, len(q)):
            if q[k]@q[k-1] < 0: q[k] *= -1
        ch.append((i, 'rotation', q))
        if any(nm in p.get('pos', {}) for p in P): ch.append((i, 'translation', np.array([rig.local(i)+p.get('pos', {}).get(nm, 0) for p in P])))
        if any(nm in p.get('scale', {}) for p in P): ch.append((i, 'scale', np.array([np.ones(3)*p.get('scale', {}).get(nm, 1) for p in P])))
    return dict(times=ts*T, ch=ch, T=T)

def solve_reach(rig, make, bone, pt, y, lo=0.0, hi=1.8):
    """find k so that point `pt` (bind-space, attached to `bone`) is at height y in pose make(k) (height falls with k)."""
    i = rig.ix[bone]
    def at(k): R, X = rig.fk(make(k)); return (X[i]+R[i]@(np.asarray(pt, float)-rig.pos[i]))[1]-y
    ks = np.linspace(lo, hi, 45); v = [at(k) for k in ks]; i = next((n for n, q in enumerate(v) if q <= 0), None)
    if i is None: return ks[int(np.argmin(v))]           # cannot reach: take the lowest pose
    if i == 0: return lo
    lo, hi = ks[i-1], ks[i]
    for _ in range(20):
        m = (lo+hi)/2
        if at(m) > 0: lo = m
        else: hi = m
    return (lo+hi)/2
def mir(R): S = np.diag([-1., 1, 1]); return S@R@S
def axis_rot(a, deg):
    a = np.asarray(a, float)/np.linalg.norm(a); t = np.radians(deg); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def blinker(d, rest=14, close=82):
    """lids as built by parts.lid for an eye facing d: returns fn(pose, k) setting lidL/lidR."""
    a = np.cross([0, 1, 0], d)
    def f(pose, k): R = axis_rot(a, rest+close*min(k, 1)); pose['rot']['lidL'] = R; pose['rot']['lidR'] = mir(R)
    return f
def blinks(t, at, w=.012): return sum(np.exp(-((t-x)/w)**2) for x in at)
