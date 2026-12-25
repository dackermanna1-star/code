"""Real human figures. The bodies come from the MakeHuman base mesh (public domain), dressed by tools/people.py; the walks and idle
movement are recordings from the CMU motion capture database. Seated, kneeling and reaching poses are built here with joint limits.
Everything is drawn as a silhouette with a little form in the clothes, so it sits in the flat, minimal pictures."""
import math, os, functools
import numpy as np, numba as nb
_D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "body")
D = {k: v for k, v in np.load(os.path.join(_D, "people.npz")).items()}; MV = {k: v for k, v in np.load(os.path.join(_D, "moves.npz")).items()}
NM = [str(x) for x in D["names"]]; PAR = D["par"].astype(int); ix = {n: i for i, n in enumerate(NM)}; NB = len(NM); _v = np.array
LEGS, TOP, SKIN, HAIR, SHOES, ROBE = 1, 2, 3, 4, 5, 6

def rx(a): c, s = math.cos(a), math.sin(a); return _v([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = math.cos(a), math.sin(a); return _v([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = math.cos(a), math.sin(a); return _v([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def rot(ax, an): K = _v([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + math.sin(an) * K + (1 - math.cos(an)) * K @ K
def unit(a): return a / (np.linalg.norm(a) + 1e-12)
def q2m(q):
    x, y, z, w = np.moveaxis(q / np.linalg.norm(q, axis=-1, keepdims=True), -1, 0)
    return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], -1), np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], -1), np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1)], -2)

# ------------------------------------------------------------------ recorded movement
def _mixq(a, b, u): s = np.sign((a * b).sum(-1, keepdims=True)); return a * (1 - u) + b * s * u
def walk(name, ph):
    """A walk loop at phase ph (2 pi = two steps, 0 = left foot furthest forward)."""
    q = MV[name].astype(float); n = len(q); f = (ph / (2 * math.pi) % 1) * n; i = int(f) % n; return q2m(_mixq(q[i], q[(i + 1) % n], f - int(f)))
def clip(name, t):
    """A recording at time t; it plays forwards and backwards so it never jumps."""
    q = MV[name].astype(float); n = len(q) - 1; f = abs(t) * 30 % (2 * n); f = f if f <= n else 2 * n - f; i = min(int(f), n - 1); return q2m(_mixq(q[i], q[i + 1], f - i))
def blend(A, B, u):
    """Mix two poses (rotation matrices) and make them rotations again."""
    if u <= 0: return A
    if u >= 1: return B
    U, _, Vt = np.linalg.svd(A * (1 - u) + B * u); return U @ Vt

# ------------------------------------------------------------------ built poses
def fk(R, who, root=None):
    J = D[who + "_J"].astype(float); P = np.zeros((NB, 3)); P[0] = J[0] if root is None else root
    for i in range(1, NB): P[i] = P[PAR[i]] + R[PAR[i]] @ (J[i] - J[PAR[i]])
    return P
def _frame(d, pole): h = unit(np.cross(d, pole)); return np.stack([d, h, np.cross(d, h)], 1)
def _limb(R, P, who, a, b, c, target, pole, pole0):
    """Two-bone reach: joints a-b-c, c goes to target, the middle joint points along pole."""
    J = D[who + "_J"].astype(float); l1, l2 = np.linalg.norm(J[ix[b]] - J[ix[a]]), np.linalg.norm(J[ix[c]] - J[ix[b]]); A = P[ix[a]]; v = target - A; d = np.linalg.norm(v); d = min(max(d, abs(l1 - l2) * 1.05 + .02), (l1 + l2) * .999); u = unit(v)
    p = unit(pole - u * (pole @ u)); x = (l1 * l1 + d * d - l2 * l2) / (2 * d); h = math.sqrt(max(0, l1 * l1 - x * x)); B = A + u * x + p * h; C = A + u * d
    for n, k, s, e in ((a, b, A, B), (b, c, B, C)): r0 = unit(J[ix[k]] - J[ix[n]]); R[ix[n]] = _frame(unit(e - s), p) @ _frame(r0, pole0).T
    P[ix[b]], P[ix[c]] = B, C; return B, C
def hands(R, curl=.55, who="you"):
    R = R.copy(); J = D[who + "_J"].astype(float); cl = curl if isinstance(curl, (tuple, list)) else (curl, curl)
    for s, cu, (h, f, g, t) in zip((1, -1), cl, (("LeftHand", "LeftFingerBase", "LeftHandFinger1", "LThumb"), ("RightHand", "RightFingerBase", "RightHandFinger1", "RThumb"))):
        a = unit(J[ix[g]] - J[ix[h]]); up = _v([0, 0, 1.]); v = unit(up - a * (up @ a)); H = R[ix[h]]; R[ix[f]] = H @ rot(v, -s * cu * .35); R[ix[g]] = H @ rot(v, -s * cu * 1.5); R[ix[t]] = H @ rot(v, -s * cu * .5) @ rot(a, s * .35)
    return R
_BACK = ("LowerBack", "Spine", "Spine1", "Neck", "Neck1", "Head")
def built(who, hip=(0, .93, 0), pelvis=0., spine=0., neck=0., head=0., twist=0., feet=None, toes=(0, 0), knees=None, wrists=None, elbows=None, palm=(0, 0), level=None, curl=.5, shrug=0., yaw=0., tuck=(0, 0)):
    """All lengths are for a person 1.70 m tall. Angles are forward bends in radians."""
    u = float(D[who + "_u"]); J = D[who + "_J"].astype(float); R = np.tile(np.eye(3), (NB, 1, 1)); H = rx(pelvis); R[0] = H; ang = pelvis
    for n, w in zip(_BACK[:3], (.30, .35, .35)): ang += spine * w; R[ix[n]] = ry(twist * (w if n == "LowerBack" else 1)) @ rx(ang)
    for n, w in zip(_BACK[3:], (.4, .6, 1)): ang += neck * w if n != "Head" else head; R[ix[n]] = ry(twist + (yaw * w)) @ rx(ang)
    for n in ("LHipJoint", "RHipJoint"): R[ix[n]] = H
    T = R[ix["Spine1"]]
    for s, n in ((1, "Left"), (-1, "Right")): R[ix[n + "Shoulder"]] = T @ rz(s * shrug) 
    root = _v(hip, float) * u; P = fk(R, who, root)
    feet = feet or ((.10, .085, 0), (-.10, .085, 0)); knees = knees or ((.10, 0, 1), (-.10, 0, 1))
    for k, (s, n) in enumerate(((1, "Left"), (-1, "Right"))):
        _limb(R, P, who, n + "UpLeg", n + "Leg", n + "Foot", _v(feet[k], float) * u, _v(knees[k], float), _v([0, 0, 1.])); R[ix[n + "Foot"]] = ry(s * .12) @ rx(toes[k]); R[ix[n + "ToeBase"]] = ry(s * .12) @ rx(toes[k] + tuck[k])
    P = fk(R, who, root); el = elbows or ((.35, -.4, -1), (-.35, -.4, -1))
    for k, (s, n) in enumerate(((1, "Left"), (-1, "Right"))):
        sh = P[ix[n + "Arm"]]; w = _v(wrists[k], float) * u if wrists and wrists[k] is not None else sh + T @ _v([s * .07, -.50, .03]) * u
        _limb(R, P, who, n + "Arm", n + "ForeArm", n + "Hand", w, _v(el[k], float), _v([0, 0, -1.])); fa = unit(J[ix[n + "Hand"]] - J[ix[n + "ForeArm"]]); R[ix[n + "Hand"]] = R[ix[n + "ForeArm"]] @ rot(fa, s * palm[k])
        if level is not None:                                # an open hand, palm up, pointing forward
            g = unit(J[ix[n + "HandFinger1"]] - J[ix[n + "Hand"]]); v = unit(_v([0, 0, 1.]) - g * g[2]); n0 = -s * np.cross(v, g); d = unit(_v([-s * .25, level, 1.])); up = unit(_v([0, 1., 0]) - d * d[1]); R[ix[n + "Hand"]] = np.stack([d, up, np.cross(d, up)], 1) @ np.stack([g, n0, np.cross(g, n0)], 1).T
    return hands(R, curl, who), root

# ------------------------------------------------------------------ skin and cloth
NT, NA = 20, 36
_DT = np.array([[i * NA + k, (i + 1) * NA + (k + 1) % NA, (i + 1) * NA + k] for i in range(NT - 1) for k in range(NA)] + [[i * NA + k, i * NA + (k + 1) % NA, (i + 1) * NA + (k + 1) % NA] for i in range(NT - 1) for k in range(NA)])
def _seg(P, t):
    d = [np.linalg.norm(P[k + 1] - P[k]) for k in range(len(P) - 1)]; x = t * sum(d); k = 0
    while k < len(d) - 1 and x > d[k]: x -= d[k]; k += 1
    u = (P[k + 1] - P[k]) / d[k]; return P[k] + u * x, u
def drape(R, P, who, hem=1.0):
    """A robe hung around both legs: rings along the legs, each the soft hull of two circles."""
    u = float(D[who + "_u"]); rb = float(D[who + "_robe"]) * hem; L = [_v([P[ix[n + "UpLeg"]], P[ix[n + "Leg"]], P[ix[n + "Foot"]]]) for n in ("Left", "Right")]; up = R[0] @ _v([0, 1., 0]); side = R[0] @ _v([1., 0, 0]); th = np.arange(NA) / NA * 2 * math.pi; V = []; dp = None
    for i in range(NT):
        t = i / (NT - 1); s = min(1.0, t * rb * .93); (c0, d0), (c1, d1) = _seg(L[0], s), _seg(L[1], s); d = unit(d0 + d1); d = d if dp is None else unit(dp * .55 + d * .45); dp = d
        lift = (1 - min(1, t / .16)) * .13 * u; c0 = c0 + up * lift; c1 = c1 + up * lift; e1 = unit(side - d * (side @ d)); e2 = np.cross(d, e1); r = (.100 + .030 * math.sin(min(1, t / .3) * math.pi / 2) + .022 * t) * u
        q = np.outer(np.cos(th), e1) + np.outer(np.sin(th), e2); w = 1 / (1 + np.exp(-np.clip((q @ (c0 - c1)) / (.05 * u), -30, 30)))[:, None]; V.append(c0 * w + c1 * (1 - w) + q * (r * (1 + .055 * np.sin(th * 7 + t * 1.5) * t))[:, None])
    return np.concatenate(V)
_MESH = {}
def mesh(who):
    if who not in _MESH:
        T = D[who + "_T"].astype(np.int64); R = D[who + "_R"]
        if float(D[who + "_robe"]) > 0: n = len(D[who + "_X"]); T = np.concatenate([T, _DT + n]); R = np.concatenate([R, np.full(len(_DT), ROBE, np.uint8)])
        _MESH[who] = (T, R)
    return _MESH[who]
@nb.njit(fastmath=True, cache=True)
def _skin(X, I, W, R, tr, out):
    for n in range(X.shape[0]):
        for k in range(4):
            w = W[n, k]
            if w == 0: continue
            b = I[n, k]
            for a in range(3): out[n, a] += w * (R[b, a, 0] * X[n, 0] + R[b, a, 1] * X[n, 1] + R[b, a, 2] * X[n, 2] + tr[b, a])
def skin(R, who, root=None, hem=1.0):
    J = D[who + "_J"].astype(float); P = fk(R, who, root); tr = P - np.einsum("bij,bj->bi", R, J); X = D[who + "_X"].astype(float); o = np.zeros_like(X); _skin(X, D[who + "_I"].astype(np.int64), D[who + "_W"].astype(float), np.ascontiguousarray(R), tr, o)
    return (np.concatenate([o, drape(R, P, who, hem)]) if float(D[who + "_robe"]) > 0 else o), P

@nb.njit(fastmath=True, cache=True)
def _normals(V, T):
    N = np.zeros_like(V)
    for f in range(T.shape[0]):
        a, b, c = T[f, 0], T[f, 1], T[f, 2]; ux, uy, uz = V[b, 0] - V[a, 0], V[b, 1] - V[a, 1], V[b, 2] - V[a, 2]; vx, vy, vz = V[c, 0] - V[a, 0], V[c, 1] - V[a, 1], V[c, 2] - V[a, 2]
        x, y, z = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
        for i in (a, b, c): N[i, 0] += x; N[i, 1] += y; N[i, 2] += z
    for i in range(N.shape[0]):
        l = math.sqrt(N[i, 0] ** 2 + N[i, 1] ** 2 + N[i, 2] ** 2) + 1e-12
        for k in range(3): N[i, k] /= l
    return N
@nb.njit(fastmath=True, cache=True)
def _raster(P, F, R, N, w, h, ss):
    """Region coverage and shade per pixel. ss x ss samples with a depth test, so edges are smooth and limbs overlap correctly."""
    W, H = w * ss, h * ss; Z = np.full((H, W), -1e9, np.float32); I = np.zeros((H, W), np.uint8); S = np.zeros((H, W, 2), np.float32)
    for f in range(F.shape[0]):
        a, b, c = F[f, 0], F[f, 1], F[f, 2]; x0, y0, x1, y1, x2, y2 = P[a, 0], P[a, 1], P[b, 0], P[b, 1], P[c, 0], P[c, 1]; A = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(A) < 1e-9: continue
        lx = max(0, int(math.floor(min(x0, x1, x2) - .5))); hx = min(W - 1, int(math.ceil(max(x0, x1, x2)))); ly = max(0, int(math.floor(min(y0, y1, y2) - .5))); hy = min(H - 1, int(math.ceil(max(y0, y1, y2))))
        for y in range(ly, hy + 1):
            for x in range(lx, hx + 1):
                px, py = x + .5, y + .5; u = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / A; v = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / A; t = 1 - u - v
                if u < -1e-4 or v < -1e-4 or t < -1e-4: continue
                z = u * P[a, 2] + v * P[b, 2] + t * P[c, 2]
                if z > Z[y, x]: Z[y, x] = z; I[y, x] = R[f]; S[y, x, 0] = u * N[a, 0] + v * N[b, 0] + t * N[c, 0]; S[y, x, 1] = u * N[a, 1] + v * N[b, 1] + t * N[c, 1]
    C = np.zeros((h, w, 7), np.float32); G = np.zeros((h, w, 7, 2), np.float32); k = 1.0 / (ss * ss)
    for y in range(H):
        for x in range(W):
            i = I[y, x]
            if i: C[y // ss, x // ss, i] += k; G[y // ss, x // ss, i, 0] += k * S[y, x, 0]; G[y // ss, x // ss, i, 1] += k * S[y, x, 1]
    return C, G

def render(X, who, yaw, scale, pitch=0.0):
    """-> coverage per region, light terms per region, and the pixel position of the ground point (0, 0, 0)."""
    M = rx(pitch) @ ry(yaw); V = X @ M.T; T, R = mesh(who); N = _normals(V, T); x0, x1 = V[:, 0].min() * scale - 3, V[:, 0].max() * scale + 3; y0, y1 = -V[:, 1].max() * scale - 3, -V[:, 1].min() * scale + 3; ox, oy = -math.floor(x0), -math.floor(y0); w, h = int(math.ceil(x1)) + ox, int(math.ceil(y1)) + oy
    ss = 4 if h < 260 else 3 if h < 620 else 2; P = np.empty_like(V); P[:, 0] = (V[:, 0] * scale + ox) * ss; P[:, 1] = (oy - V[:, 1] * scale) * ss; P[:, 2] = V[:, 2]
    C, G = _raster(P, T, R, N, w, h, ss); return C, G, ox, oy
