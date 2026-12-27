#!/usr/bin/env python3
"""Stage 2c - read the real road paint out of the city's 2024 aerial photographs.
For every street segment the photo is flattened into a strip that runs along the street. In that strip: the yellow centre line is
followed with a shortest-path search, white lines are found as thin bright streaks, crosswalk bars by their rhythm, stop bars as a
wide band behind the crosswalk. Sizes were checked against the NYC DOT typical drawings (May 2024).
Output: data/work/paint.pkl, one record per segment index. Nothing is invented here; lay.py decides what to do where a photo shows nothing."""
import os
for k in ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS', 'MKL_NUM_THREADS'): os.environ[k] = '1'
import functools, pickle, sys, time, multiprocessing as mp
import numpy as np, shapely
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy import ndimage as ndi
from PIL import Image
from common import *
Z = 19; DS, DT = .2, .1; HT = 13.; T = np.arange(-HT, HT+.01, DT); NT = len(T); CH = 768.; PAD = 330.; Q = 4; G = {}
@functools.lru_cache(700)
def tile(x, y):
    try: return np.asarray(Image.open(RAW/'ortho'/'19'/str(x)/f'{y}.jpg').convert('RGB'), np.float32)
    except Exception: return None
def tf(x, y):
    lon, lat = xy2ll(x, y); n = 2**Z*256; return (lon+180)/360*n-.5, (1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)/2*n-.5
def sample(x, y):
    sh = x.shape; x, y = x.ravel(), y.ravel(); X0, X1, Y0, Y1 = x.min()-1, x.max()+1, y.min()-1, y.max()+1; gx, gy = tf(np.array([X0, X1, X0, X1]), np.array([Y0, Y0, Y1, Y1])); u, v = (x-X0)/(X1-X0), (y-Y0)/(Y1-Y0); X, Y = ((1-u)*(1-v)*g[0]+u*(1-v)*g[1]+(1-u)*v*g[2]+u*v*g[3] for g in (gx, gy)); x0, x1, y0, y1 = int(X.min())//256, int(X.max()+1)//256, int(Y.min())//256, int(Y.max()+1)//256
    if (x1-x0+1)*(y1-y0+1) > 500: return None
    M = np.zeros(((y1-y0+1)*256, (x1-x0+1)*256, 3), np.float32); got = 0
    for i in range(x0, x1+1):
        for j in range(y0, y1+1):
            t = tile(i, j)
            if t is not None: M[(j-y0)*256:(j-y0+1)*256, (i-x0)*256:(i-x0+1)*256] = t; got += 1
    if not got: return None
    X -= x0*256; Y -= y0*256; a = np.clip(X.astype(int), 0, M.shape[1]-2); b = np.clip(Y.astype(int), 0, M.shape[0]-2); fx = (X-a)[:, None].astype(np.float32); fy = (Y-b)[:, None].astype(np.float32)
    return (M[b, a]*(1-fx)*(1-fy)+M[b, a+1]*fx*(1-fy)+M[b+1, a]*(1-fx)*fy+M[b+1, a+1]*fx*fy).reshape(*sh, 3)
def frame(c):
    g = np.hypot(*np.diff(c, axis=0).T); cum = np.r_[0, np.cumsum(g)]; q = np.arange(0, cum[-1], DS); k = np.clip(np.searchsorted(cum, q, 'right')-1, 0, len(g)-1); u = (c[k+1]-c[k])/np.maximum(g[k], 1e-6)[:, None]
    n = 9; u = np.c_[ndi.uniform_filter1d(u[:, 0], n, mode='nearest'), ndi.uniform_filter1d(u[:, 1], n, mode='nearest')]; u /= np.hypot(u[:, 0], u[:, 1])[:, None]; p = np.c_[np.interp(q, cum, c[:, 0]), np.interp(q, cum, c[:, 1])]
    return p[:, 0, None]+u[:, 1, None]*T, p[:, 1, None]-u[:, 0, None]*T
def shift(a, m, ax):                                       # neighbour m cells away, edge repeated
    return ndi.shift(a, [m if k == ax else 0 for k in range(a.ndim)], order=0, mode='nearest')
def sides(M):
    """offsets of the kerbs on both sides at every station; nan where the centreline is not on the roadway"""
    mid = NT//2; R = M[:, mid:]; Lf = M[:, mid::-1]; r = np.where(R[:, 0], np.argmin(np.c_[R, np.zeros(len(R), bool)], 1), 0)*DT; l = np.where(Lf[:, 0], np.argmin(np.c_[Lf, np.zeros(len(Lf), bool)], 1), 0)*DT
    ok = M[:, mid]; return np.where(ok, -l, np.nan), np.where(ok, r, np.nan)
def lines(H, W, lo, hi, s0, s1):
    """thin streaks parallel to the kerb between stations s0 and s1 -> (offset, share seen, longest-run share, contrast, from, to, phase)"""
    A = H[s0:s1]; n = len(A)
    if n < 40: return []
    f = A.mean(0); g = ndi.gaussian_filter1d(f, 1.0); out = []; pk = [k for k in range(3, NT-3) if g[k] >= g[k-3:k+4].max() and g[k] > .045 and lo+.35 < T[k] < hi-.35]
    for k in sorted(pk, key=lambda k: -g[k]):
        if any(abs(T[k]-o[0]) < .5 for o in out): continue
        h = A[:, max(0, k-1):k+2].max(1) > .5; h = ndi.binary_closing(h, np.ones(4)); lab, m = ndi.label(h)
        if not m: continue
        z = ndi.sum(h, lab, range(1, m+1))*DS; keep = z > 1.2; tot = z[keep].sum()
        if tot < 5.5 and tot < n*DS*.22: continue
        lng = z[z > 5.5].sum()/max(tot, 1e-6); ix = np.nonzero(np.isin(lab, np.nonzero(keep)[0]+1))[0]; a, b = ix[0], ix[-1]
        # 10 ft of paint, 30 ft of road: best starting point of that rhythm
        P = 12.192; ph = np.arange(0, P, .3); q = (np.arange(n)+s0)*DS; hh = h.astype(float); sc = [hh[((q-p) % P) < 3.05].sum()-hh[((q-p) % P) >= 3.05].sum()*.7 for p in ph]; b_ = int(np.argmax(sc)); c = W[s0:s1, k][h].mean()
        out.append((float(T[k]), float(h.mean()), float(lng), float(c), float((a+s0)*DS), float((b+s0+1)*DS), float(ph[b_]), float(sc[b_]/max(hh.sum(), 1))))
    return out
def read(i):
    s = G['st'][i]; x, y = frame(s['c']); n = len(x)
    if n < 25: return None
    I = sample(x, y)
    if I is None: return None
    a = ((y-G['oy'])*Q).astype(int); b = ((x-G['ox'])*Q).astype(int); N = G['road'].shape[0]; ok = (a >= 0) & (a < N) & (b >= 0) & (b < N); M = np.zeros(x.shape, bool); M[ok] = (G['road'] if s['lv'] == (13, 13) else G['deck'])[a[ok], b[ok]]
    lo, hi = sides(M); r = dict(n=n*DS); good = ~np.isnan(lo) & (hi-lo > 3)
    V = I.mean(2); C = (I[..., 0]+I[..., 1])/2-I[..., 2]; inn = M.copy()
    if good.sum() > 10: r['lo'], r['hi'] = float(np.median(lo[good])), float(np.median(hi[good])); r['w10'] = [(float(k*DS), float(lo[k]), float(hi[k])) for k in range(0, n, 25) if good[k]]
    r['div'] = float(1-good.mean()); L0, L1 = r.get('lo', -(s['w'] or 9)/2), r.get('hi', (s['w'] or 9)/2)
    # how much of the roadway can be seen: not in deep shade, not hidden
    core = M & (T > L0+2.2) & (T < L1-2.2) if L1-L0 > 7 else M; vis = V[core]; r['vis'] = float((vis > 62).mean()) if len(vis) else 0.; base = np.where(M, V, np.nan)
    with np.errstate(all='ignore'):
        import warnings; warnings.simplefilter('ignore'); bs = np.nanmedian(base, 1); cb = np.nanmedian(np.where(M, C, np.nan), 1)
    bs = np.where(np.isnan(bs), 100, bs); cb = np.where(np.isnan(cb), 5, cb); r['base'] = float(np.median(bs)); gain = np.clip(100/np.maximum(bs, 35), .7, 2.2)[:, None]
    g = 5; W = (V-np.maximum(shift(V, g, 1), shift(V, -g, 1)))*gain; Y = np.clip((C-(shift(C, 13, 1)+shift(C, -13, 1))/2)*gain, -14, 24); sat = np.abs(C-cb[:, None])
    # yellow centre line: cheapest path along the street
    if s['dir'] == 0 or r['div'] > .3:
        Ys = ndi.uniform_filter1d(Y, 21, axis=0); E = Ys+.3*np.clip(ndi.uniform_filter1d(W, 13, axis=0), 0, 20)*(Ys > 2.5); E[:, (T < L0+1.5) | (T > L1-1.5)] = -5; k0 = 5; F = E[::k0]; m = len(F); D = np.full((m, NT), -1e9); B = np.zeros((m, NT), int); D[0] = F[0]; J = range(-2, 3); pen = 5.
        for q in range(1, m):
            opts = np.stack([np.where((np.arange(NT)-j >= 0) & (np.arange(NT)-j < NT), D[q-1][np.clip(np.arange(NT)-j, 0, NT-1)], -1e9)-pen*abs(j) for j in J]); a_ = opts.argmax(0); D[q] = opts[a_, np.arange(NT)]+F[q]; B[q] = a_
        p = [int(D[-1].argmax())]
        for q in range(m-1, 0, -1): p.append(p[-1]-J[B[q][p[-1]]])
        p = np.array(p[::-1]); e = Ys[::k0][np.arange(m), p]; ew = np.clip(W, -5, 30)[::k0][np.arange(m), p]; ce = slice(m//8, m-m//8); r['ya'], r['yw'] = float(e[ce].mean()), float(ew[ce].mean()); r['yl'] = [(float(q*k0*DS), float(T[p[q]]), float(e[q])) for q in range(m)]; r['ys'] = float((e > 4).mean())
    H = ((W > 7) & (V > bs[:, None]+9) & (sat < 16) & M).astype(np.float32); H = ndi.uniform_filter1d(H, 5, axis=0)
    e0 = min(int(14/DS), n//4); r['wl'] = lines(H, W, L0, L1, e0, n-e0); r['w0'] = lines(H, W, L0, L1, int(4/DS), min(n, int(30/DS))); r['w1'] = lines(H, W, L0, L1, max(0, n-int(30/DS)), n-int(4/DS))
    # coloured lanes
    gr = I[..., 1]-(I[..., 0]+I[..., 2])/2; rd = I[..., 0]-(I[..., 1]+I[..., 2])/2; mid = slice(e0, n-e0)
    if n-2*e0 > 40:
        for k, a_ in (('green', (gr > 11)), ('red', (rd > 16) & (V < 150))): f = (a_ & M)[mid].mean(0); z = np.nonzero((f > .45) & (T > L0) & (T < L1))[0]; r[k] = (float(T[z[0]]), float(T[z[-1]])) if len(z) > 9 else None
    # crosswalks and stop bars at both ends
    P = np.array([.76, .83, .90, .97, 1.05, 1.15, 1.25]); cs = np.exp(-2j*np.pi*T[None]/P[:, None]).astype(np.complex64); Vd = V-ndi.uniform_filter1d(V, 11, axis=1)
    for e_ in (0, 1):
        U = V if e_ == 0 else V[::-1]; Ud = Vd if e_ == 0 else Vd[::-1]; Mo = M if e_ == 0 else M[::-1]; Bs = bs if e_ == 0 else bs[::-1]; m = min(n, int(34/DS)); best = None
        ks = [round(q_*.12, 2) for q_ in range(-9, 10)]; win = (T > L0+.4) & (T < L1-.4); tw = np.nonzero(win)[0]
        if len(tw) < 25: continue
        for k in ks:
            idx = np.arange(m)[:, None]+np.round(k*T[tw]/DS).astype(int); okk = (idx >= 0) & (idx < n); X = np.where(okk, Ud[np.clip(idx, 0, n-1), tw], 0); A = X@cs[:, tw].T*2/np.maximum(okk.sum(1), 40)[:, None]; S = np.abs(ndi.uniform_filter1d(A.real, 9, axis=0)+1j*ndi.uniform_filter1d(A.imag, 9, axis=0)); q = np.unravel_index(S.argmax(), S.shape); en = float((np.abs(A[max(0, q[0]-22):q[0]+23, q[1]])**2).sum())*(1 if S[q] > 9 else 1e-3)+S[q]*1e-3
            if best is None or en > best[6]: best = (float(S[q]), k, q[1], q[0], np.abs(A[:, q[1]]), A, en)
        # where the bars are, column by column across the street: the slant of the crosswalk follows from their centres
        k, ip, is_ = best[1], best[2], best[3]; Bm = np.abs(ndi.uniform_filter1d(ndi.uniform_filter1d((Ud[:m]*cs[ip][None]).real, 19, axis=1), 3, axis=0)+1j*ndi.uniform_filter1d(ndi.uniform_filter1d((Ud[:m]*cs[ip][None]).imag, 19, axis=1), 3, axis=0))*2; tc = tw[::4]; S_ = np.arange(m)*DS; pt = []
        for it in range(3):
            pt = []
            for c_ in tc:
                z_ = is_*DS+k*T[c_]; wd = np.abs(S_-z_) < (6 if it == 0 else 4); b_ = Bm[:, c_]*wd; mx_ = b_.max() if wd.any() else 0
                if mx_ > max(9, best[0]*.35): b_ = np.where(b_ > mx_*.5, 1., 0); pt.append((T[c_], (b_*S_).sum()/b_.sum(), b_.sum()*DS))
            if len(pt) < 6 or np.ptp([q_[0] for q_ in pt]) < (L1-L0)*.35: break
            pq = np.array(pt); w_ = np.ones(len(pq))
            for _ in range(4): cf = np.polyfit(pq[:, 0], pq[:, 1], 1, w=w_); er = np.abs(np.polyval(cf, pq[:, 0])-pq[:, 1]); w_ = 1/(1+(er/.5)**2)
            if abs(cf[0]) > 1.4: break
            k, is_ = float(cf[0]), int(np.clip(cf[1]/DS, 0, m-1))
        def bars(k): idx = np.arange(m)[:, None]+np.round(k*T[tw]/DS).astype(int); okk = (idx >= 0) & (idx < n); return np.where(okk, Ud[np.clip(idx, 0, n-1), tw], 0)@cs[:, tw].T*2/np.maximum(okk.sum(1), 40)[:, None]
        pw = lambda k: float((np.abs(bars(k)[max(0, is_-20):is_+21, ip])**2).sum()); e_k = pw(k)
        for v_ in G['skew'].get((i, e_), []):              # a crosswalk normally lies along the street it runs beside
            kp_ = float(np.tan(np.radians(v_)))
            if abs(kp_) < 1.3 and abs(kp_-k) > .08 and pw(kp_) > e_k*.86: k = kp_; break
        idx = np.arange(m)[:, None]+np.round(k*T[tw]/DS).astype(int); okk = (idx >= 0) & (idx < n); A = np.where(okk, Ud[np.clip(idx, 0, n-1), tw], 0)@cs[:, tw].T*2/np.maximum(okk.sum(1), 40)[:, None]; a_ = np.abs(A[:, ip]); j_ = slice(max(0, is_-12), is_+13); is_ = int(np.argmax(a_[j_]))+j_.start; v = float(ndi.uniform_filter1d(a_, 5)[is_])
        nz = float(np.median(a_)); a_ = ndi.uniform_filter1d(a_, 3); lo_, hi_ = is_, is_; th = max(v*.45, nz*1.5)
        while lo_ > 0 and a_[lo_-1] > th: lo_ -= 1
        while hi_ < m-1 and a_[hi_+1] > th: hi_ += 1
        z = A[lo_:hi_+1, ip].mean(); r[f'x{e_}'] = (v, nz, float(k), float(P[ip]), float(lo_*DS), float((hi_+1)*DS), float(np.angle(z)), float(Bs[max(0, is_-5):is_+5].mean()))
        # kerb to kerb along the crosswalk, and the stretch where bars can be made out
        ic = (lo_+hi_)/2; rw = np.clip(np.round(ic+k*T/DS).astype(int), 0, n-1); on = Mo[rw, np.arange(NT)]; c0 = NT//2; ra = rb = c0
        while ra > 0 and on[ra-1]: ra -= 1
        while rb < NT-1 and on[rb+1]: rb += 1
        r[f'k{e_}'] = (float(T[ra]), float(T[rb]), float(min([q_[0] for q_ in pt], default=0)), float(max([q_[0] for q_ in pt], default=0)))
        # brightness down the middle of each approach lane, for the words that may stand there
        yq = float(np.median([q[1] for q in r['yl']])) if r.get('ys', 0) > .4 else (L0+L1)/2; way = 1 if e_ else -1       # traffic coming in to this end travels this way along the strip
        if s['dir'] == 0: cen = (yq+L1-2.4)/2 if way > 0 else (yq+L0+2.4)/2
        else: cen = (L0+L1)/2
        jj = (np.abs(T-cen) < .95); mm = min(n, int(30/DS)); band = np.clip(U[:mm][:, jj]-Bs[:mm, None], -30, 60); r[f'b{e_}'] = (float(cen), np.round(band.mean(1), 1).astype(np.float32), np.round(band.std(1), 1).astype(np.float32))
        # stop bar: a bright band 0.6 m deep across the approach lanes, behind the crosswalk
        TH = U-np.maximum(shift(U, 5, 0), shift(U, -5, 0)); sb = []
        yc = float(np.median([q[1] for q in r['yl']])) if r.get('ys', 0) > .4 else (L0+L1)/2
        for sd in ((1, -1) if s['dir'] == 0 else (0,)):
            w_ = (T > L0+.6) & (T < L1-.6) if sd == 0 else (T > yc+.5) & (T < L1-2.3) if sd > 0 else (T < yc-.5) & (T > L0+2.3); t_ = np.nonzero(w_)[0]
            if len(t_) < 12: continue
            for kk in sorted({0., round(k, 3)}):
                idx = np.arange(m)[:, None]+np.round(kk*T[t_]/DS).astype(int); X = np.where((idx >= 0) & (idx < n), TH[np.clip(idx, 0, n-1), t_]*100/np.maximum(Bs[:m], 35)[:, None], 0) > 7; f = ndi.uniform_filter1d(X.mean(1), 3); q = int(f[2:-3].argmax())+2 if m > 8 else 0; sb.append((float(f[q]), sd, kk, float(q*DS)))
        r[f's{e_}'] = sorted(sb, reverse=True)[:4]
    return r
def job(c):
    ix = G['jobs'][c]; ox, oy = c[0]*CH-PAD, c[1]*CH-PAD; N = int((CH+2*PAD)*Q); bx = shapely.box(ox, oy, ox+N/Q, oy+N/Q); t = from_origin(ox, oy+N/Q, 1/Q, 1/Q)
    def ras(k): g = G['L'][k][G['T'][k].query(bx)]; return rasterize([(q, 1) for q in g if not q.is_empty], out_shape=(N, N), transform=t, dtype='uint8')[::-1] > 0 if len(g) else np.zeros((N, N), bool)
    G['road'] = ras('road') & ~ras('median'); G['deck'] = G['road'] | ras('deckr'); G['ox'], G['oy'] = ox, oy; out = {}
    for i in ix:
        try: out[i] = read(i)
        except Exception as e: out[i] = dict(err=repr(e))
    return out
def prep(only=None):
    st = pickle.load(open(WORK/'props.pkl', 'rb'))['st']; G['st'] = st; g, d = geoms('transport', ['feat_code']); dk = shapely.make_valid(g[np.isin(np.array(d['feat_code']), ['2300', '2350'])]); g, d = geoms('median', ['sub_code']); L = {'deckr': dk, 'road': shapely.make_valid(geoms('roadbed', [])[0]), 'median': shapely.make_valid(g[np.isin(np.array(d['sub_code']), ['360020', '360080', '360050', '360030', '360040'])])}; G['L'] = L; G['T'] = {k: shapely.STRtree(g) for k, g in L.items()}
    node = {}; ang = lambda c: np.degrees(np.arctan2(*(c[min(1, len(c)-1)]-c[0])[::-1]))
    for i, s in enumerate(st):
        if s['rt'] != 1 or s['lv'] != (13, 13): continue
        for e, c in ((0, s['c']), (1, s['c'][::-1])): node.setdefault((round(c[0][0]), round(c[0][1])), []).append((i, e, ang(c)))
    G['skew'] = {}; G['node'] = node
    for arms in node.values():                             # angle by which the cross street leans, seen from each arm
        for i, e, a in arms:
            o = [((b-a) % 180)-90 for j, f, b in arms if j != i and 25 < (b-a) % 180 < 155]; G['skew'][i, e] = [v if e == 0 else -v for v in o][:3]
    J = {}; have = {(int(p.parent.name), int(p.stem)) for p in (RAW/'ortho'/'19').glob('*/*.jpg')}
    for i, s in enumerate(st):
        if s['rt'] not in (1, 2, 3, 9, 13) or only is not None and i not in only: continue
        m = s['c'].mean(0); X, Y = tf(m[:1], m[1:])
        if (int(X[0])//256, int(Y[0])//256) in have: J.setdefault((int(m[0]//CH), int(m[1]//CH)), []).append(i)
    G['jobs'] = J; return st
if __name__ == '__main__':
    t0 = time.time(); prep(); J = sorted(G['jobs'], key=lambda c: -len(G['jobs'][c])); print(len(J), 'areas', sum(map(len, G['jobs'].values())), 'segments', f'{time.time()-t0:.0f}s', flush=True); R = {}
    with mp.get_context('fork').Pool(4, maxtasksperchild=12) as p:
        for k, o in enumerate(p.imap_unordered(job, J)):
            R.update(o)
            if k % 40 == 0: print(k, len(R), f'{time.time()-t0:.0f}s', flush=True)
    pickle.dump(R, open(WORK/'paint.pkl', 'wb')); print('done', len(R), 'bad', sum(1 for v in R.values() if not v or 'err' in v), f'{time.time()-t0:.0f}s')
