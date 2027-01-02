"""Fit simulated cloth with a few extra bones + sparse weights (smooth skinning decomposition, Le & Deng 2012)."""
import numpy as np
from scipy.sparse import coo_matrix


def _nnls1(A, B, w0, lam, prior, it=60):
    """batched min |A w - b|^2 + lam|w - prior|^2, w>=0, sum w=1. A (m,K,K) normal matrices, B (m,K)"""
    K = A.shape[1]; A = A + lam[:, None, None] * np.eye(K); B = B + lam[:, None] * prior; L = np.trace(A, axis1=1, axis2=2)[:, None] + 1e-12; w = w0.copy(); y = w; t = 1.
    for _ in range(it):
        g = np.einsum('mij,mj->mi', A, y) - B; z = y - g / L
        # projection onto the simplex
        u = -np.sort(-z, 1); c = np.cumsum(u, 1) - 1; r = np.arange(1, K + 1); k = (u - c / r > 0).sum(1); th = c[np.arange(len(z)), k - 1] / k; n = np.maximum(z - th[:, None], 0)
        t2 = (1 + np.sqrt(1 + 4 * t * t)) / 2; y = n + (t - 1) / t2 * (n - w); w, t = n, t2
    return w


def kabsch(x, y, w):
    """rigid (R,T): R x + T ~ y, weights w"""
    s = w.sum() + 1e-12; cx = (w[:, None] * x).sum(0) / s; cy = (w[:, None] * y).sum(0) / s; U, S, Vt = np.linalg.svd(((x - cx) * w[:, None]).T @ (y - cy)); D = np.diag([1, 1, np.sign(np.linalg.det(Vt.T @ U.T))]); R = Vt.T @ D @ U.T
    return R, cy - R @ cx


def fit(X0, Y, RB, TB, W0, ng, tris, iters=10, maxw=4, lam=2e-3, seed=0, verbose=True, stiff=None, N0=None, blur=5):
    """X0 (m,3) bind verts; Y (F,m,3) targets; RB (F,nb,3,3), TB (F,nb,3) body bones as x' = R x + T; W0 (m,nb) body weights.
    Returns W (m, nb+ng), RG (F,ng,3,3), TG (F,ng,3), rms, centres"""
    F, m, _ = Y.shape; nb = W0.shape[1]
    e = np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]]); Ad = coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (m, m)).tocsr(); Ad.data[:] = 1; dg = np.maximum(np.asarray(Ad.sum(1)).ravel(), 1)
    Gs = None
    if N0 is not None:                      # neighbours in space, across garment layers: stacked layers share their weights and so cannot pass through each other
        from scipy.spatial import cKDTree
        d_, j_ = cKDTree(X0).query(X0, k=28, distance_upper_bound=.045); i_ = np.arange(m)[:, None].repeat(28, 1); ok = np.isfinite(d_); i_, j_, d_ = i_[ok], j_[ok], d_[ok]; g_ = np.exp(-(d_ / .022)**2) * np.clip((N0[i_] * N0[j_]).sum(1) * 1.4, 0, 1) + (i_ == j_) * .05
        Gs = coo_matrix((g_, (i_, j_)), (m, m)).tocsr(); Gs = Gs.multiply(1 / np.maximum(np.asarray(Gs.sum(1)).ravel(), 1e-9)[:, None]).tocsr()
    def lbs(W, R, T):                       # (F,m,3)
        out = np.zeros_like(Y)
        for b in range(W.shape[1]):
            k = np.nonzero(W[:, b] > 1e-6)[0]
            if len(k): out[:, k] += W[k, b][None, :, None] * (np.einsum('fij,mj->fmi', R[:, b], X0[k]) + T[:, b][:, None])
        return out
    base = lbs(W0, RB, TB); res = np.sqrt(((Y - base)**2).sum(2).mean(0)); gam = np.clip((res - .006) / .02, 0, 1)
    for _ in range(3): gam = .5 * gam + .5 * (Ad @ gam) / dg
    if stiff is not None: gam = gam * (1 - stiff)
    if verbose: print(f'  body-skinning residual: mean {res.mean()*1e3:.1f} mm, max {res.max()*1e3:.1f} mm')
    if ng == 0: return W0, np.zeros((F, 0, 3, 3)), np.zeros((F, 0, 3)), res, np.zeros((0, 3))
    # cluster: farthest-point seeds then k-means on [bind position, trajectory deviations]
    fs = np.linspace(0, F - 1, min(F, 12)).astype(int); feat = np.concatenate([X0 * [1, .8, 1]] + [(Y[f] - base[f]) * .25 for f in fs], 1); act = np.nonzero(gam > .25)[0]
    if len(act) < ng * 4: act = np.argsort(-res)[:max(ng * 8, 40)]
    fa = feat[act]; c = [int(np.argmax(res[act]))]; d = ((fa - fa[c[0]])**2).sum(1)
    for _ in range(ng - 1): c.append(int(np.argmax(d))); d = np.minimum(d, ((fa - fa[c[-1]])**2).sum(1))
    C = fa[c]
    for _ in range(25):
        l = ((fa[:, None] - C[None])**2).sum(2).argmin(1)
        C = np.array([fa[l == k].mean(0) if (l == k).any() else C[k] for k in range(ng)])
    cen = np.array([X0[act][l == k].mean(0) if (l == k).any() else X0[act].mean(0) for k in range(ng)])
    RG, TG = np.zeros((F, ng, 3, 3)), np.zeros((F, ng, 3))
    for k in range(ng):
        q = act[l == k]
        for f in range(F): RG[f, k], TG[f, k] = kabsch(X0[q], Y[f, q], np.ones(len(q)))
    dc = np.linalg.norm(X0[:, None] - cen[None], axis=2); near = np.argsort(dc, 1)[:, :min(5, ng)]; topb = np.argsort(-W0, 1)[:, :3]
    cand = np.c_[topb, nb + near]; K = cand.shape[1]; ii = np.arange(m)[:, None]
    sg = np.exp(-(np.take_along_axis(dc, near, 1) / (np.sort(dc, 1)[:, :1] + .02))**2); sg /= sg.sum(1, keepdims=True); wb = np.take_along_axis(W0, topb, 1); wb = wb / np.maximum(wb.sum(1, keepdims=True), 1e-9)
    w = np.c_[wb * (1 - gam)[:, None], sg * gam[:, None]]
    def full(w): W = np.zeros((m, nb + ng)); np.add.at(W, (ii, cand), w); return W
    def refit(k, W, cur):
        wk = W[:, nb + k]; q = np.nonzero(wk > 1e-3)[0]
        if len(q) < 4: return cur
        wq = wk[q]; x = X0[q]; w2 = wq**2; s2 = w2.sum(); px = (w2[:, None] * x).sum(0) / s2; own = np.einsum('fij,mj->fmi', RG[:, k], x) + TG[:, k][:, None]; old = own * wq[None, :, None]; q_ = Y[:, q] - cur[:, q] + old
        qc = (wq[None, :, None] * q_).sum(1) / s2; M = np.einsum('m,mi,fmj->fij', wq, x - px, q_ - wq[None, :, None] * qc[:, None]); M += 1e-4 * s2 * np.transpose(RG[:, k], (0, 2, 1))
        U, S, Vt = np.linalg.svd(M); V = np.transpose(Vt, (0, 2, 1)); dt = np.sign(np.linalg.det(V @ np.transpose(U, (0, 2, 1)))); DD = np.zeros((F, 3, 3)); DD[:, 0, 0] = DD[:, 1, 1] = 1; DD[:, 2, 2] = dt
        RG[:, k] = V @ DD @ np.transpose(U, (0, 2, 1)); TG[:, k] = qc - np.einsum('fij,j->fi', RG[:, k], px)
        cur[:, q] += wq[None, :, None] * (np.einsum('fij,mj->fmi', RG[:, k], x) + TG[:, k][:, None]) - old
        return cur
    for it in range(iters + 1):
        R, T = np.concatenate([RB, RG], 1), np.concatenate([TB, TG], 1)
        # weights
        P = np.zeros((F, m, K, 3))
        for k in range(K):
            b = cand[:, k]; P[:, :, k] = np.einsum('fmij,mj->fmi', R[:, b], X0) + T[:, b]
        D = P - Y[:, :, None]; A = np.einsum('fmki,fmli->mkl', D, D) / F
        if stiff is not None: A = A + (stiff * .01)[:, None, None] * np.diag((np.arange(K) >= topb.shape[1]).astype(float))[None]
        W = full(w); pr = np.take_along_axis((Ad @ W) / dg[:, None], cand, 1); s = pr.sum(1, keepdims=True); pr = np.where(s > .2, pr / np.maximum(s, 1e-9), w)
        L = np.full(m, lam * 1e-1 if it < iters else lam * .05) + (0 if stiff is None else stiff * .004); pr = pr if stiff is None else pr * (1 - stiff)[:, None] + np.c_[wb, 0 * sg] * stiff[:, None]; w = _nnls1(A, np.zeros((m, K)), w, L * (1 + 0 * res), pr)
        if it >= iters - 1:                   # enforce the 4-influence limit
            r = np.argsort(np.argsort(-w, 1), 1); mk = r < maxw; w = w * mk; w /= w.sum(1, keepdims=True)
            A2 = A + 1e3 * np.eye(K)[None] * (~mk)[:, None, :]; w = _nnls1(A2, np.zeros((m, K)), w, L, np.where(mk, pr, 0)) * mk; w /= w.sum(1, keepdims=True)
        W = full(w)
        if it == iters: break
        cur = lbs(W, R, T)
        for k in range(ng): cur = refit(k, W, cur)
    if Gs is not None and blur:
        for rnd in range(3):
            for _ in range(blur if rnd == 0 else 1): W = .4 * W + .6 * (Gs @ W)
            th = -np.sort(-W, 1)[:, maxw - 1:maxw + 1].mean(1); W = np.where(W >= th[:, None], W, 0); W /= W.sum(1, keepdims=True)
            cur = lbs(W, np.concatenate([RB, RG], 1), np.concatenate([TB, TG], 1))
            for _ in range(2):
                for k in range(ng): cur = refit(k, W, cur)
    err = np.sqrt(((lbs(W, np.concatenate([RB, RG], 1), np.concatenate([TB, TG], 1)) - Y)**2).sum(2))
    if verbose: print(f'  fitted {ng} garment bones: rms {np.sqrt((err**2).mean())*1e3:.1f} mm, p99 {np.percentile(err, 99)*1e3:.1f} mm')
    return W, RG, TG, err, cen
