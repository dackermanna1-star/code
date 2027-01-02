"""Hand-laid atlases for arthropods: rectangular tiles, each painted by a function of metric coordinates, and a mesh assembler for the left half."""
import os, numpy as np
from . import glb
from .mesh import encode, dilate, srgb, smooth_normals, ss
from .rig import prune

class Atlas:
    def __init__(s, R, aspect=1): s.R = R; s.C = np.zeros((R, R, 3)); s.N = np.zeros((R, R, 3)); s.O = np.zeros((R, R, 3)); s.m = np.zeros((R, R), bool); s.C[:] = .05; s.N[:] = (.5, .5, 1); s.O[:] = (1, .7, 0); s.alpha = np.ones((R, R))
    def tile(s, x, y, w, h, W, H, fn, pad=2, alpha=False):
        """pixel rectangle; (u across = W metres, v down = H metres); fn(U, V) -> (rgb linear, rough, height m, ao[, alpha]). returns map(u01, v01) -> uv."""
        e = 1e-3; j, i = np.meshgrid(np.arange(w), np.arange(h)); U = ((j+.5-pad)/(w-2*pad)*W).ravel(); V = ((i+.5-pad)/(h-2*pad)*H).ravel(); du = W/(w-2*pad); dv = H/(h-2*pad); o = fn(U, V); c, r, hh, ao = o[:4]
        g = lambda a, b: fn(a, b)[2]; nx = -(g(U+du*.5, V)-g(U-du*.5, V))/du; ny = (g(U, V+dv*.5)-g(U, V-dv*.5))/dv; n = np.stack([nx, ny, np.ones(len(U))], 1); n /= np.linalg.norm(n, axis=1)[:, None]; sl = (slice(y, y+h), slice(x, x+w)); s.C[sl] = np.clip(c*(1-.4*(1-np.asarray(ao)[..., None]))if np.ndim(ao) else c, .003, 1).reshape(h, w, 3); s.N[sl] = (n*.5+.5).reshape(h, w, 3); s.O[sl] = np.stack([np.ones(len(U))*ao, np.ones(len(U))*r, np.zeros(len(U))], 1).reshape(h, w, 3)
        if alpha: s.alpha[sl] = o[4].reshape(h, w)
        return lambda u, v: np.stack([(x+pad+np.asarray(u)*(w-2*pad))/s.R, (y+pad+np.asarray(v)*(h-2*pad))/s.R], -1)
    def encode(s, q=(84, 78, 72), alpha=False):
        import io; from PIL import Image
        if alpha: b = io.BytesIO(); Image.fromarray((np.clip(np.dstack([srgb(s.C), s.alpha]), 0, 1)*255+.5).astype(np.uint8), 'RGBA').save(b, 'WEBP', quality=q[0], method=6, exact=True); c = b.getvalue()
        else: c = encode(srgb(s.C), q[0])
        return [('image/webp', c), ('image/jpeg', encode(s.N, q[1], 'JPEG')), ('image/webp', encode(s.O, q[2]))]

class Half:
    """accumulates left-half patches: grid(P (n,m,3), uv (n,m,2), weights fn or array)."""
    def __init__(s, rig): s.V, s.N, s.U, s.W, s.F, s.rig, s.n, s.mid = [], [], [], [], [], rig, 0, []
    def grid(s, P, UV, W, flip=False, close=False, both=False, N=None, mirror=True):
        P = np.asarray(P, float); n, m = P.shape[:2]; V = P.reshape(-1, 3); F = []
        for i in range(n-1):
            for j in range(m-1): a = i*m+j; F += [[a, a+1, a+m+1], [a, a+m+1, a+m]]
        F = np.array(F); A = np.linalg.norm(np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]), axis=1); F = F[A > 1e-14]
        if flip: F = F[:, ::-1]
        if N is None:
            G = F
            if close: r = np.arange(len(V)).reshape(n, m); r[:, -1] = r[:, 0]; G = r.ravel()[F]
            N = smooth_normals(V, G)
            if close: N = N.reshape(n, m, 3); N[:, -1] = N[:, 0]; N = N.reshape(-1, 3)
        U = np.asarray(UV, float).reshape(-1, 2); W = W(V) if callable(W) else np.broadcast_to(W, (len(V), len(s.rig.names))); s._put(V, N, U, W, F, mirror)
        if both: s._put(V, -N, U, W, F[:, ::-1], mirror)
    def _put(s, V, N, U, W, F, mirror): s.V.append(V); s.N.append(N); s.U.append(U); s.W.append(W); s.F.append(F+s.n); s.mid.append(np.full(len(F), mirror)); s.n += len(V)
    def finish(s, sym=True, split=None):
        V, N, U, W, F, M = [np.concatenate(x) for x in (s.V, s.N, s.U, s.W, s.F, s.mid)]; r = s.rig; N = N/np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]; J, Wq = prune(W)
        sw = np.array([r.ix[(nm[:-1]+('R' if nm[-1] == 'L' else 'L'))] if nm[-1] in 'LR' and nm[:-1]+'L' in r.ix and nm[:-1]+'R' in r.ix else i for i, nm in enumerate(r.names)]); n = len(V)
        V = np.r_[V, V*[-1, 1, 1]]; N = np.r_[N, N*[-1, 1, 1]]; U = np.r_[U, U]; F = np.r_[F, F[M][:, ::-1]+n]; J = np.r_[J, sw[J]]; Wq = np.r_[Wq, Wq]; u, inv = np.unique(F, return_inverse=True); return V[u], N[u], U[u], inv.reshape(-1, 3), J[u], Wq[u]
def one(rig, name): w = np.zeros(len(rig.names)); w[rig.ix[name]] = 1; return w
def ring(C, rad, seg, up=(0, 1, 0), a0=0, a1=2*np.pi):
    """swept elliptical tube: rad (n,2) = lateral, vertical radii; returns (n, seg+1, 3)."""
    C = np.asarray(C, float); rad = np.asarray(rad, float); rad = rad if rad.ndim == 2 else np.stack([rad, rad], 1); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; u = np.array(up, float)-T*(T@np.array(up, float))[:, None]; u /= np.linalg.norm(u, axis=1)[:, None]; r = np.cross(u, T); a = np.linspace(a0, a1, seg+1)
    return C[:, None]+np.cos(a)[None, :, None]*r[:, None]*rad[:, :1, None]+np.sin(a)[None, :, None]*u[:, None]*rad[:, 1:, None]
def publish(META, H, rig, clips, rest, enc, out=None, sym=True, prims=None):
    from . import actor
    V, N, U, F, J, W = H.finish(sym); p = out or os.path.join(actor.OUT, META['name']+'.glb'); sz = glb.write(p, V, N, U, F, J, W, rig, rest, clips, enc, META['name'], extras=dict(note=META['note']), mat=META.get('mat'), prims=prims(V, U, F) if prims else None); info = dict(tris=len(F), verts=len(V), bones=len(rig.names), kb=sz//1024, height=float(V[:, 1].max()), length=float(np.ptp(V[:, 2])))
    if out is None: actor.index(META, clips, info)
    print(p, info)
