"""Grows her hair: guide strands leave a side parting, follow the skull, fall over neck and shoulders, gather into loose waves; cards are laid along them."""
import bpy; import numpy as np; from body import *; from mathutils.bvhtree import BVHTree; from mathutils import Vector
nrm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
class Skull:
    def __init__(s, r, eye):
        fb = [f for f, g in zip(F, FG) if g == 'body']; s.r = r; s.eye = eye; T = [t for f in fb for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))]; s.T = np.array(T); s.bvh = BVHTree.FromPolygons(r[:NB].tolist(), T)
        hp = r[:NB][r[:NB, 2] > eye[2] + .02]; s.c = np.array([(hp[:, 0].max() + hp[:, 0].min()) / 2, 0, eye[2] + .02]); s.top = hp[:, 2].max()
    def near(s, p): h = s.bvh.find_nearest(Vector(p)); return np.array(h[0]), np.array(h[1]), h[3]
    def line(s, phi):   # height of the hairline by angle from the front
        a = np.degrees(abs(phi)); return s.eye[2] + np.interp(a, [0, 14, 28, 40, 52, 64, 76, 88, 100, 118, 140, 180], [.068, .070, .066, .052, .030, .008, -.004, .016, -.008, -.036, -.052, -.058])
    def scalp(s, p): return p[..., 2] - s.line(np.arctan2(p[..., 1] - s.c[1], p[..., 0] - s.c[0]))
def roots(sk, n, rng, ears):
    P = sk.r; A_ = P[sk.T[:, 0]]; B_ = P[sk.T[:, 1]]; C_ = P[sk.T[:, 2]]; m = (A_ + B_ + C_) / 3; keep = (sk.scalp(m) > 0) & (m[:, 2] > sk.eye[2] - .07) & ~ears[sk.T].any(1); T = np.where(keep)[0]; ar = np.linalg.norm(np.cross(B_[T] - A_[T], C_[T] - A_[T]), axis=1); 
    N = n * 14; k = rng.choice(T, N, p=ar / ar.sum()); u, v = rng.random(N), rng.random(N); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]; q = A_[k] + (B_[k] - A_[k]) * u[:, None] + (C_[k] - A_[k]) * v[:, None]
    out = [0]; d = np.linalg.norm(q - q[0], axis=1)      # farthest-point: even roots, no clumps or gaps
    for _ in range(n - 1): i = int(d.argmax()); out.append(i); d = np.minimum(d, np.linalg.norm(q - q[i], axis=1))
    return q[out]
def grow(sk, coat, q, lay, rng, L, part=.022, ds=.011, wave=1., lift=0., loose=0.):
    """coat: distance to keep from the clothes below the neck"""
    n = int(L / ds); e = sk.eye; _, N0, _ = sk.near(q); side = 1. if q[1] > part else -1.; dy = abs(q[1] - part); phi = np.arctan2(q[1], q[0] - sk.c[0]); back = sm(.6, 2.2, abs(phi))
    dn = sm(.15, -.65, N0[0]); d = np.array([-.55 - .5 * back, side * (1.15 - .35 * back), .12]) * (1 - dn) + np.array([-.1, side * .25, -1.]) * dn; d = nrm(d - N0 * (d @ N0) + N0 * (.10 + lift)); P = [q - N0 * .002]; p = q + N0 * .001; low = None
    for i in range(n):
        s = i * ds; g = np.array([0, 0, -1.]) ; head = sm(e[2] - .06, e[2] + .06, p[2]); w = .10 + .26 * (1 - head) + .10 * sm(.04, .16, s); d = nrm(d * (1 - w) + g * w); 
        if p[2] > e[2] - .02: d = nrm(d + np.array([-.055 + .075 * loose, 0, 0]) * head)       # brushed back off the face
        p = p + d * ds; c, N, dist = sk.near(p); inside = (p - c) @ N < 0; off = (lay if p[2] > e[2] - .17 else lay + coat * sm(e[2] - .17, e[2] - .23, p[2])) * sm(0, .05, s) + .0015
        if inside or dist < off: p = c + N * off; d = nrm(d - N * min(0, d @ N))
        elif p[2] > e[2] + .015 and dist > off + .002: k = .42 * sm(e[2] + .015, e[2] + .05, p[2]); p = p + (c + N * (off + .002) - p) * k; d = nrm(d - N * max(0, d @ N) * k)      # weight of the hair keeps it on the skull
        # keep off the face: behind the cheekbone line until below the jaw
        fx = e[0] - .030 + .034 * loose - .030 * (1 - loose) * sm(e[2] + .06, e[2] - .02, p[2]); 
        if p[2] > e[2] - .155 and p[2] < e[2] + .07 and p[0] > fx: p[0] += (fx - p[0]) * .55
        P.append(p.copy())
    return np.array(P)
def smooth(P, k=2):
    for _ in range(k): P[1:-1] = P[1:-1] * .5 + (P[:-2] + P[2:]) * .25
    return P
def noise(rng, k=24):
    a, f, ph = rng.normal(0, 1, k), rng.normal(0, 11, (k, 3)), rng.uniform(0, 6.3, k); return lambda p: (a * np.sin(f @ p + ph)).sum() / k ** .5
def build(seed=4, count=(170, 160, 100, 70)):
    v = make(); r = room(v); up = -r[:NB, 2].min(); r = r + [0, 0, up]; o, B, W = rig(v); eye = (B['eye.L']['head'] + B['eye.R']['head']) / 2 + [0, 0, up]; rng = np.random.default_rng(seed); sk = Skull(r, eye)
    earw = np.zeros(len(r), bool); a = r[:NB]; earw[:NB] = (abs(a[:, 1]) > .0675) & (a[:, 2] > eye[2] - .045) & (a[:, 2] < eye[2] + .022) & (abs(a[:, 0] - (eye[0] - .085)) < .034)
    n1, n2, n3 = noise(rng), noise(rng), noise(rng); C = []     # cards: centre line, side vectors, half width, tile, layer
    for layer, (cnt, lay, wid, L) in enumerate(zip(count, (.003, .0065, .010, .0125), (.0125, .0120, .0095, .0050), (.40, .44, .46, .43))):
        Q = list(roots(sk, cnt, rng, earw)); edge = 0
        if layer == 1:      # a clean parting: rows of locks on both sides of it
            for x in np.arange(eye[0] - .012, sk.c[0] - .055, -.0075):
                for sd in (-1, 1): Q.append(np.append([x], [.022 + sd * .0022]))
        if layer == 2:      # fine short hair along the hairline
            for ph in np.radians(np.r_[np.arange(-62, 63, 3.2)]): Q.append(np.append([ph], [9., 0.]))
        def drop(q):
            if len(q) == 2: h = sk.bvh.ray_cast(Vector((q[0], q[1], 2.2)), Vector((0, 0, -1))); return np.array(h[0]), 1
            if q[1] == 9.: z = sk.line(q[0]) + rng.uniform(.0, .006); h = sk.bvh.ray_cast(Vector((sk.c[0] + .3 * np.cos(q[0]), .3 * np.sin(q[0]), z)), Vector((-np.cos(q[0]), -np.sin(q[0]), 0))); return np.array(h[0]), 2
            return q, 0
        Q = [drop(q) for q in Q]
        for q, kind in Q:
            ln = L * (1 + .10 * n1(q * 1.4) + rng.normal(0, .06)); ln *= 1 - .22 * sm(.6, .1, abs(np.arctan2(q[1], q[0] - sk.c[0])))       # shorter pieces round the face
            fr = 1. if layer == 3 and abs(np.arctan2(q[1], q[0] - sk.c[0])) < .55 else 0.
            if fr: ln = rng.uniform(.20, .30)
            P = smooth(grow(sk, .020, q, lay + rng.uniform(0, .003), rng, ln, lift=.05 * layer, loose=fr), 3); s = np.arange(len(P)) * .011; T = nrm(np.gradient(P, axis=0)); c = sk.c - [0, 0, .06]; O = P - c; O[:, 2] *= .3; O = nrm(O - T * (O * T).sum(1, keepdims=True)); S = nrm(np.cross(T, O))
            ph = 2.6 * n2(P[len(P) // 2] * .75) + rng.normal(0, .35); am = (.0105 + .004 * n3(q)) * sm(.10, .30, s) * (1 + .25 * layer); wl = .098 + .012 * n1(q * .8); k = 2 * np.pi * s / wl + ph; P2 = P + S * (am * np.sin(k))[:, None] + O * (am * .55 * np.cos(k) + am * .5)[:, None]
            for i in range(len(P2)):     # waves must not cut into neck or coat
                h, N, dist = sk.near(P2[i]); m = .002 if P2[i, 2] > eye[2] - .17 else .017
                if (P2[i] - h) @ N < 0 or dist < m: P2[i] = h + N * m
            P2[0] = P[0]; P2 = smooth(P2, 1); T = nrm(np.gradient(P2, axis=0)); S = nrm(np.cross(T, O) + T * 0); tw = .45 * np.sin(k * .5 + ph) * sm(.1, .3, s) + rng.normal(0, .12); Nn = nrm(np.cross(S, T)); S2 = S * np.cos(tw)[:, None] + Nn * np.sin(tw)[:, None]
            w = wid * (.62 if kind == 2 else 1) * rng.uniform(.8, 1.25) * (.55 + .45 * sm(0, .04, s)) * (1 - .45 * sm(.62, 1., s / s[-1])); tile = rng.integers(4, 6) if kind == 2 else rng.integers(0, 4) if layer < 2 else rng.integers(3, 6) if layer == 2 else rng.integers(6, 8); C.append(dict(P=P2, S=S2, w=w, tile=int(tile), layer=layer, tone=float(np.clip(.5 + .16 * n1(q * 2) + rng.normal(0, .07), 0, 1)), s=s))
    return C, sk, r, eye, dict(o=o, B=B, W=W, up=up, v=v, ears=earw)
def thin(c, tol=.00035, mx=.034):
    P, s = c['P'], c['s']; keep = [0]; i = 0
    while i < len(P) - 1:
        j = i + 1
        while j + 1 < len(P) and s[j + 1] - s[i] < mx:
            q = P[i:j + 2]; d = nrm(q[-1] - q[0]); e = q - q[0]; e = e - np.outer(e @ d, d)
            if np.linalg.norm(e, axis=1).max() > tol * 4: break
            j += 1
        keep.append(j); i = j
    k = np.array(keep); return {**c, 'P': P[k], 'S': c['S'][k], 'w': c['w'][k], 's': s[k]}
def mesh(C, curl=.0028):
    C = [thin(c) for c in C]
    V, F_, U, N, tone, lay, arc = [], [], [], [], [], [], []; b = 0
    for c in C:
        P, S, w, s = c['P'], c['S'], c['w'], c['s']; n = len(P); T = nrm(np.gradient(P, axis=0)); Nn = nrm(np.cross(S, T)); u0 = c['tile'] / 8; 
        for j, x in enumerate((-1, 0, 1)): V.append(P + S * (w * x)[:, None] + Nn * (curl * (1 - x * x) * np.minimum(1, w / .01))[:, None]); U.append(np.c_[np.full(n, u0 + (.5 + .485 * x) / 8), np.clip(s / s[-1], 0, 1) * .985 + .006]); N.append(nrm(Nn + S * .75 * x)); tone.append(np.full(n, c['tone'])); lay.append(np.full(n, c['layer'])); arc.append(s)
        for j in (0, 1):
            i = np.arange(n - 1); A_ = b + j * n + i; F_.append(np.c_[A_, A_ + n, A_ + n + 1, A_ + 1])
        b += 3 * n
    return np.vstack(V), np.vstack(F_), np.vstack(U), np.vstack(N), np.hstack(tone), np.hstack(lay), np.hstack(arc)
if __name__ == '__main__':
    import pickle; C, sk, r, eye, X = build(); M = mesh(C); print('cards', len(C), 'verts', len(M[0]), 'tris', 2 * len(M[1]), 'z', M[0][:, 2].min().round(3)); pickle.dump(dict(M=M, C=C, r=r, eye=eye, X=X), open('../hair.pkl', 'wb'))
