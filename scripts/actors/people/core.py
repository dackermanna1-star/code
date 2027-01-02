"""Figure assembly: dressing, hair, hidden-surface removal, LOD, atlas + baking, animation + cloth fit, GLB export."""
import os, json, struct, subprocess, io, time
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt
from scipy.spatial.transform import Rotation as Ro, Slerp
from PIL import Image
import mh, rig, anim as A, garments as G, cloth, fit as FT, paint as PT
from rig import BI, BONES, PARENT, Pose, unit, rx, ry, rz
from cloth import WORK

OUT = '/home/user/code/public/actors'; HERE = os.path.dirname(os.path.abspath(__file__)); RES = 1024
LIDS = {'expression/units/caucasian/eye-left-closure': .2, 'expression/units/caucasian/eye-right-closure': .2}


class Layer:
    def __init__(s, name, x, t, uvc, panel, paint, budget, kind='cloth', dens=1., W=None, attr=None, sim=None, eps=(.25,), lock=None):
        s.name, s.x, s.t, s.uvc, s.panel, s.paint, s.budget, s.kind, s.dens, s.W, s.attr, s.sim, s.nw, s.lock = name, np.asarray(x, float), np.asarray(t, int), np.asarray(uvc, float), np.asarray(panel, int), paint, budget, kind, dens, W, attr or {}, sim, eps[0], lock


class Figure:
    def __init__(s, name, body, arms=None, width=.1, lids=.2, extra=None, toe=0):
        ex = {k: lids for k in LIDS}; ex.update(extra or {}); s.name = name; v = mh.morph(extra=ex, **body); v0, r0 = rig.make(v)
        s.arms = {sd: {**dict(abd=20, flex=2, twist=0, elbow=12, pron=0), **(arms or {}).get(sd, {})} for sd in 'LR'}
        s.v, s.rig = rig.rebind(v0, r0, rig.stance(r0, width=width, arms=s.arms)); b = mh.base(); s.bq = b['f'][mh.body_faces()]; s.bt = np.concatenate([s.bq[:, [0, 1, 2]], s.bq[:, [0, 2, 3]]]); s.nb = s.bt.max() + 1
        s.W = s.rig.W; s.bv = s.v[:s.nb]; s.height = s.bv[:, 1].max(); s.layers = []; s.props = []; s._marks(); s.sel = G.body_part(s.W[:s.nb]); s.ct = simplify(s.bv, G.normals(s.bv, s.bt) * (1 - .8 * s.W[:s.nb, [BI['head']]] - .8 * s.W[:s.nb][:, [BI[a + b_] for a in ('hand', 'fing1', 'fing2', 'thumb', 'toe') for b_ in 'LR']].sum(1, keepdims=True)), s.bt, 7000, .06, tag=name + '_col'); s.hull = G.Hull(s.bv, s.sel); s.hang = G.Hull(s.bv, s.sel, hang=.35)
    # ---- landmarks
    def _marks(s):
        j = mh.joints(s.v); b = mh.base(); uv = b['vt']; bf = mh.body_faces(); cu = uv[b['ft'][bf]].mean(1)
        mouth = (cu[:, 0] > .75) & (cu[:, 0] < .93) & (cu[:, 1] < .145); mouth &= s.W[b['f'][bf]][:, :, BI['head']].mean(1) > .6; sock = (cu[:, 0] < .155) & (cu[:, 1] > .54) & (cu[:, 1] < .64); s.inner = mouth | sock
        face = np.unique(b['f'][bf][~s.inner]); s.kd_mouth = cKDTree(s.v[np.intersect1d(face, np.unique(b['f'][bf][mouth]))]); s.kd_lid = cKDTree(s.v[np.intersect1d(face, np.unique(b['f'][bf][sock]))])
        el, er = (s.v[np.unique(b['f'][mh.group_faces(f'helper-{k}-eye')])] for k in 'lr'); hd = s.v[:s.nb][s.W[:s.nb, BI['head']] > .8]
        mth = s.kd_mouth.data; s.lm = dict(eyeL=(el.max(0) + el.min(0)) / 2, eyeR=(er.max(0) + er.min(0)) / 2, mouth=mth.mean(0), chin=np.array([0, hd[np.abs(hd[:, 0]) < .01][:, 1].min(), 0]), top=hd[:, 1].max())
        ey = s.lm['eyeL'][1]; ring = hd[np.abs(hd[:, 1] - ey - .03) < .012]; s.lm['hc'] = np.array([0, ey, (ring[:, 2].max() + ring[:, 2].min()) / 2]); H = s.rig.h
        s.joints_red = [(H('shin' + k) + [0, 0, .045], .05) for k in 'LR'] + [(H('loarm' + k) + [0, 0, -.03], .04) for k in 'LR'] + [(H('fing1' + k), .03) for k in 'LR'] + [(H('toe' + k), .05) for k in 'LR']
    # ---- dressing
    def bodies(s, RP): return np.stack([s.rig.skin(s.bv, R, P, s.W[:s.nb]) for R, P in RP])
    def tpose(s, k):
        p = Pose(s.rig)
        if k > 1e-6:
            for sd in 'LR': a = s.arms[sd]; T = dict(abd=90, flex=0, twist=0, elbow=3, pron=0); p.arm(sd, **{q: a[q] * (1 - k) + T[q] * k for q in T})
        return p.solve()
    def collider(s, B, inner=()):
        """append other garments' surfaces (static or animated) to the body sequence"""
        t = [s.ct]; v = [B]; n = B.shape[1]
        for x, tt in inner: tt = s.coarse(x if x.ndim == 2 else x[0], tt); t.append(tt + n); v.append(np.broadcast_to(x, (len(B),) + x.shape[-2:])); n += x.shape[-2]
        return np.concatenate(v, 1), np.concatenate(t)
    def coarse(s, x, t):
        """cheaper triangulation of a garment used as a collider (same vertices), cached"""
        k = (len(x), len(t)); s._co = getattr(s, '_co', {})
        if k not in s._co: s._co[k] = simplify(x, G.normals(x, t), t, max(len(t) // 4, 400), .1, tag=s.name + '_col')
        return s._co[k]
    def drape_t(s, sheet, hold=20, lower=45, settle=70, pins=None, pintgt=None, pinc=1e-7, inner=(), sub=16, grow=20, selfr=.0095, mu=.35, damp=1.5, **k):
        """put on in T-pose, lower the arms, settle in the bind pose"""
        c = sheet.cloth(**k) if not isinstance(sheet, cloth.Cloth) else sheet; ks = np.r_[np.ones(hold), .5 + .5 * np.cos(np.linspace(0, np.pi, lower)), np.zeros(settle)]; B = s.bodies([s.tpose(q) for q in ks]); cb, ct = s.collider(B, inner)
        tg = None if pins is None else np.broadcast_to(pintgt, (len(ks),) + np.shape(pintgt)[-2:]); t0 = time.time(); c.run(cb, ct, pins=pins, pintgt=tg, pinc=pinc, grow=grow, sub=sub, selfr=selfr, mu=mu, damp=damp); print(f'  drape {len(c.x)} verts {time.time() - t0:.1f}s'); return c
    def settle(s, c, n=90, pins=None, pintgt=None, pinc=1e-7, inner=(), sub=16, grow=20, selfr=.0095, mu=.4, damp=1.5, selfon=True):
        cb, ct = s.collider(np.broadcast_to(s.bv, (n,) + s.bv.shape), inner); tg = None if pins is None else np.broadcast_to(pintgt, (n,) + np.shape(pintgt)[-2:]); t0 = time.time()
        c.run(cb, ct, pins=pins, pintgt=tg, pinc=pinc, grow=grow, sub=sub, selfr=selfr, mu=mu, damp=damp, selfon=selfon); print(f'  settle {len(c.x)} verts {time.time() - t0:.1f}s'); return c
    def bodyw(s, x, t=None, it=12, k=6, sel=None):
        """body weights carried over to garment vertices: inverse-distance over near body vertices, smoothed along the cloth"""
        ids = np.arange(s.nb) if sel is None else np.nonzero(sel)[0]; d, i = cKDTree(s.bv[ids]).query(x, k=k); w = 1 / (d + .004)**2; w /= w.sum(1, keepdims=True); W = np.einsum('ij,ijk->ik', w, s.W[ids][i])
        if t is not None: W = G.smooth(W, t, it, .6)
        return W / W.sum(1, keepdims=True)
    def tunicw(s, sheet, x, it=10):
        """weights for T-cut garments: the arm share comes from the T-pose layout, so cloth bunched in the armpit is not confused"""
        T = s.bodies([s.tpose(1)])[0]; armv = ~s.sel; d, i = cKDTree(T).query(sheet.x0, k=6); a = s.W[:s.nb][:, G.ARM].sum(1)[i].mean(1); hw = np.interp(-sheet.q[:, 1], sheet.yy, sheet.hwf(sheet.yy)); a = np.maximum(a * (np.abs(sheet.x0[:, 0]) > abs(s.rig.h('uparmL')[0]) - .03), PT.ss(.0, .05, np.abs(sheet.q[:, 0]) - hw)); a = G.smooth(a[:, None], sheet.t, it, .6)[:, 0]
        A_ = s.bodyw(x, None, sel=armv); k = np.zeros(len(BONES)); k[G.ARM] = 1; A_ = A_ * k + 1e-9 * k; A_ /= A_.sum(1, keepdims=True); B_ = s.bodyw(x, None, sel=s.sel); B_ = B_ * (1 - k); B_ /= B_.sum(1, keepdims=True); W = A_ * a[:, None] + B_ * (1 - a[:, None]); W = G.smooth(W, sheet.t, it, .6); return W / W.sum(1, keepdims=True)
    def add(s, *a, **k): l = Layer(*a, **k); s.layers.append(l); return l
    def add_cloth(s, name, sheet, c, paint, budget, pins=None, pinc=1e-6, inner=(), W=None, it=12, dens=1., sub=10, mu=.4, open=None, tack=False, **k):
        x = np.asarray(c.x, float); W = (s.tunicw(sheet, x) if hasattr(sheet, 'hwf') else s.bodyw(x, sheet.t, it)) if W is None else W; l = s.add(name, x, sheet.t, sheet.flat, sheet.panel, paint, budget, W=W, dens=dens, sim=dict(c=c, pins=pins, pinc=pinc, inner=inner, sub=sub, mu=mu), **k); l.q = sheet.q; l.open = open
        if tack: s.lap(l, tack)
        return l
    def lap(s, l, share=.35, margin=.035, reach=.07):
        """stitch the overlapping turns of a wrap together and drop the turn that is never seen"""
        x = l.x; n = G.normals(x, l.t); q = np.asarray(l.q, float); nt = l.sim['c'].tack(q, n, share=.35 if share is True else share); kd = cKDTree(x); cov = np.zeros(len(x), bool)
        for r in np.arange(.004, reach, .006):
            d, j = kd.query(x + n * r, k=8, distance_upper_bound=.011); ok = np.isfinite(d); jj = np.where(ok, j, 0); cov |= (ok & (np.linalg.norm(q[jj] - q[:, None], axis=2) > .12) & ((n[jj] * n[:, None]).sum(2) > .2)).any(1)
        bd = s.borders([l]); cov &= cKDTree(bd).query(x)[0] > margin; k = ~cov[l.t].all(1); print(f'  {l.name}: {nt} tacks, {(~k).sum()} of {len(k)} hidden faces dropped'); l.t, l.uvc, l.panel = l.t[k], l.uvc[k], l.panel[k]
    def snug(s, x, off, sel=None):
        """points pulled onto the body surface plus an offset"""
        ids = np.nonzero(s.sel if sel is None else sel)[0]; n = G.normals(s.bv, s.bt)[ids]; d, i = cKDTree(s.bv[ids]).query(x, k=5); w = 1 / (d + .003)**2; w /= w.sum(1, keepdims=True); b = np.einsum('ij,ijk->ik', w, s.bv[ids][i]); m = np.einsum('ij,ijk->ik', w, n[i]); m /= np.linalg.norm(m, axis=1, keepdims=True); r = b + m * np.reshape(off, (-1, 1)); r[:, 1] = x[:, 1]; return r
    def belt(s, name, src, y, h, paint, off=.004, prof=.004, budget=160, tilt=None, n=72, dens=1.3, ring=None):
        """closed band over the cloth of layer(s) src at height y(phi)"""
        xs = np.concatenate([l.x for l in src]); W_ = np.concatenate([l.W for l in src]); k = W_[:, G.ARM].sum(1) < .3; x = np.r_[xs[k], s.bv[s.sel]]; ph = np.arange(n + 1) / n * 2 * np.pi; yc = y + (tilt(ph) if tilt else 0 * ph); R = []
        if ring is not None:
            q = np.concatenate([l.x[r] for l, r in zip(src, ring)]); cz = np.interp(y, s.hull.y, s.hull.C[:, 1]); qa = np.arctan2(q[:, 0], q[:, 2] - cz) % (2 * np.pi); qr = np.hypot(q[:, 0], q[:, 2] - cz)
            base = np.array([(lambda d: (qr[d < .12].max() if (d < .12).any() else qr[d.argmin()]))(np.abs((qa - a + np.pi) % (2 * np.pi) - np.pi)) for a in ph[:-1]]); base = np.convolve(np.r_[base[-4:], base, base[:4]], np.ones(5) / 5, 'same')[4:-4]; base = np.r_[base, base[:1]]
        rows = [(-.5, 0.), (-.42, prof), (0., prof * 1.3), (.42, prof), (.5, 0.)]; vs = []
        if ring is None: cz = (x[np.abs(x[:, 1] - y) < .02][:, 2].max() + x[np.abs(x[:, 1] - y) < .02][:, 2].min()) / 2
        for f, o in rows:
            r = np.zeros(n + 1) if ring is None else base.copy()
            for i, a in enumerate(ph if ring is None else []):
                d = np.array([np.sin(a), np.cos(a)]); q = x[np.abs(x[:, 1] - yc[i] - f * h) < .012]; p = np.stack([q[:, 0], q[:, 2] - cz], 1); pr = p @ d; lat = np.abs(p @ [d[1], -d[0]]); r[i] = (pr - .6 * np.maximum(lat - .01, 0))[lat < .05].max() if (lat < .05).any() else pr.max()
            r[-1] = r[0]; r = np.convolve(np.r_[r[-4:-1], r, r[1:4]], np.ones(7) / 7, 'valid'); vs.append(np.stack([np.sin(ph) * (r + off + o), yc + f * h, cz + np.cos(ph) * (r + off + o)], 1))
        V = np.concatenate(vs); m = n + 1; ids = np.arange(len(V)).reshape(len(rows), m); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(vs[2], axis=0), axis=1))]; t = G.grid_tris(ids); fl = np.stack([np.tile(L, (len(rows), 1)), np.array([r_[0] * h for r_ in rows])[:, None].repeat(m, 1)], -1)
        g = ids[t[..., 0], t[..., 1]][:, ::-1]; u = fl[t[..., 0], t[..., 1]][:, ::-1]; W = s.bodyw(V); return s.add(name, V, g, u, np.zeros(len(g)), paint, budget, W=W, dens=dens)
    # ---- skin and hair
    def hairmask(s, line=None, soft=.012, ears=True):
        """signed distance-like field over head vertices: >0 inside the hair. line(theta_deg)->height above eye level"""
        x = s.v; L = s.lm; d = x - L['hc']; th = np.degrees(np.abs(np.arctan2(d[:, 0], d[:, 2]))); K = line or ([0, 25, 42, 54, 64, 74, 84, 92, 100, 112, 128, 150, 180], [.067, .066, .060, .044, .020, -.018, -.022, .030, .034, -.014, -.058, -.078, -.084]); y = np.interp(th, *K); m = (d[:, 1] - y) / soft
        m[x[:, 1] < L['chin'][1] - .06] = -9; return np.clip(m, -1, 1)
    def skin_layer(s, paint, budget=2600, hair=None, hide=True, dens=1., headscale=2.1, sub=1, covers=None, margin=.04, keep=None, lowcut=None, shrink=.011, shape=None):
        """hair: dict(mask=(n) field, thick=fn(P, mask)->metres, rough=noise amplitude)"""
        b = mh.base(); bf = mh.body_faces()[~s.inner]; q = b['f'][bf]; qt = b['ft'][bf]; t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); tt = np.concatenate([qt[:, [0, 1, 2]], qt[:, [0, 2, 3]]])
        x = s.v.copy(); W = s.W.copy(); uv = b['vt'][tt]; n0 = G.normals(x, t); at = {}
        if hide:
            cov = s.covered(x[:s.nb], n0[:s.nb], [l for l in (covers or s.layers) if l.kind in ('cloth', 'hair')], margin)
            L_ = [l for l in s.layers if l.kind in ('cloth', 'hair')]
            if L_:
                X = np.concatenate([x[:s.nb]] + [l.x for l in L_]); o = s.nb; T = [s.bt]
                for l in L_: T.append(l.t + o); o += len(l.x)
                i = np.arange(160) + .5; ph = np.arccos(1 - 1.25 * i / 160); th = np.pi * (1 + 5**.5) * i; D_ = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1); vis = cloth.ao(X, np.concatenate(T), x[:s.nb], n0[:s.nb], res=900, bias=.006, D=D_)
                cov |= (vis < .012) & (cKDTree(s.borders([l for l in (covers or L_)])).query(x[:s.nb])[0] > margin)
            if keep is not None: cov &= ~keep(x[:s.nb])
            if lowcut is not None: cov |= lowcut(x[:s.nb])
            c = np.zeros(len(x), bool); c[:s.nb] = cov; k = ~c[t].all(1); t, uv = t[k], uv[k]; Lc = [l for l in L_ if l.kind == 'cloth']
            if Lc:                                     # retained skin is drawn in under the cloth so that coarse cloth facets never cut it
                u = s.covered(x[:s.nb], n0[:s.nb], Lc, 0, .03).astype(float) * (.003 + shrink * PT.ss(.0, .03, cKDTree(s.borders([type('b', (), dict(x=l.x, t=l.t))() for l in Lc])).query(x[:s.nb])[0])); u = np.r_[u, np.zeros(len(x) - s.nb)]
                u = G.smooth(u[:, None], np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]), 2)[:, 0] * (s.W[:, BI['head']] < .3); x = x - n0 * u[:, None]
        if shape is not None: x = shape(x, t, s)
        if hair:
            m = hair['mask']; em = lambda e: (m[e] > -.99).all(1)
            for i in range(sub + 1):
                x, t, uv, ex = subdivide(x, t, uv, em, [W, m[:, None]]); W, m = ex[0], ex[1][:, 0]
            k = m > -.99; fix = ~k; x = G.smooth(x, t, 2, .5, fix); n = G.normals(x, t); th = hair['thick'](x, m, n, s); x = x + n * th[:, None]; f2 = m < -.3; x = G.smooth(x, t, hair.get('sm', 1), .5, f2) if hair.get('sm', 1) else x; at['hair'] = .5 + .5 * m
            if 'post' in hair: x = hair['post'](x, m, s)
        x, t, uv, W, at = s._cap_mouth(x, t, uv, W, at); pn = _components(uv, t) + 10
        # eyeballs: front half
        for k in 'lr':
            f = b['f'][mh.group_faces(f'helper-{k}-eye')]; ft = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); ft = ft[(ft[:, 0] != ft[:, 1]) & (ft[:, 1] != ft[:, 2]) & (ft[:, 0] != ft[:, 2])]; ce = s.lm['eye' + k.upper()]; ft = ft[s.v[ft][:, :, 2].mean(1) > ce[2] + .002]
            u = np.unique(ft); mp = np.zeros(len(s.v), int); mp[u] = np.arange(len(u)) + len(x); nx = s.v[u].copy(); nx[:, 2] -= .0006; x = np.r_[x, nx]; W = np.r_[W, np.eye(len(BONES))[np.full(len(u), BI['head'])]]; t = np.r_[t, mp[ft]]; dx = s.v[ft][:, :, :2] - ce[:2]; uv = np.r_[uv, dx]; pn = np.r_[pn, np.full(len(ft), 9 if k == 'l' else 8)]
            for a in at: at[a] = np.r_[at[a], np.zeros(len(u))]
        u, inv = np.unique(t, return_inverse=True); at = {a: at[a][u] for a in at}; l = s.add('skin', x[u], inv.reshape(t.shape), uv, pn, paint, budget, kind='skin', W=W[u], attr=at, dens=dens, eps=(.35,)); l.headscale = headscale; l.lock = s.kd_mouth.query(l.x)[0] < 1e-4; return l
    def _cap_mouth(s, x, t, uv, W, at):
        d = s.kd_mouth.query(x)[0] < 1e-4; e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); eu = np.concatenate([uv[:, [0, 1]], uv[:, [1, 2]], uv[:, [2, 0]]]); k = np.sort(e, 1); k = k[:, 0].astype(np.int64) << 32 | k[:, 1]; _, i, c = np.unique(k, return_index=True, return_counts=True); i = i[c == 1]; i = i[d[e[i]].all(1)]
        if not len(i): return x, t, uv, W, at
        n = len(x); vs = np.unique(e[i]); s.mouth_ids = vs; x = np.r_[x, (x[vs].mean(0) + [0, 0, -.004])[None]]; W = np.r_[W, W[vs].mean(0, keepdims=True)]; at = {a: np.r_[b, [0.]] for a, b in at.items()}; cu = eu[i].mean((0, 1))
        return x, np.r_[t, np.c_[e[i][:, ::-1], np.full(len(i), n)]], np.r_[uv, np.concatenate([eu[i][:, ::-1], np.broadcast_to(cu, (len(i), 1, 2))], 1)], W, at
    def covered(s, x, n, layers, margin=.05, reach=.16):
        if not layers: return np.zeros(len(x), bool)
        X = np.concatenate([l.x for l in layers]); kd = cKDTree(X); bd = s.borders(layers); cov = np.zeros(len(x), bool)
        for r in np.arange(-.014, reach, .007): cov |= kd.query(x + n * r, distance_upper_bound=.013)[0] < .013
        if margin: cov &= cKDTree(bd).query(x)[0] > margin
        return cov
    @staticmethod
    def borders(layers):
        """open edges of garments through which the body could be seen; a layer may name its own (`open` vertex ids)"""
        bd = []
        for l in layers:
            if getattr(l, 'open', None) is not None: bd.append(l.x[l.open]); continue
            e = np.sort(np.concatenate([l.t[:, [0, 1]], l.t[:, [1, 2]], l.t[:, [2, 0]]]), 1); key = e[:, 0].astype(np.int64) << 32 | e[:, 1]; u, i, c = np.unique(key, return_index=True, return_counts=True); bd.append(l.x[np.unique(e[i[c == 1]])])
        return np.concatenate(bd)
    def trim(s, inner, outer, margin=.06, reach=.10, keep=None):
        """drop faces of an inner garment that an outer one always hides"""
        n = G.normals(inner.x, inner.t); c = s.covered(inner.x, n, outer, margin, reach)
        if keep is not None: c &= ~keep(inner.x)
        inner.simt = inner.t; k = ~c[inner.t].all(1); inner.t, inner.uvc, inner.panel = inner.t[k], inner.uvc[k], inner.panel[k]
    def prop(s, name, x, t, uvc, paint, bone, at, budget=300, dens=1.):
        s.props.append(dict(name=name, bone=bone, at=np.asarray(at, float))); return s.add(name, x, t, uvc, np.zeros(len(t)), paint, budget, kind='prop', dens=dens)
    def shell(s, name, x, t, uvc, paint, budget, kind='hair', bone='head', W=None, attr=None, dens=1.4, panel=0, eps=(.25,)):
        if W is None: W = np.zeros((len(x), len(BONES))); W[:, BI[bone]] = 1
        return s.add(name, x, t, uvc, np.full(len(t), panel), paint, budget, kind=kind, W=W, attr=attr, dens=dens, eps=eps)


def _components(uv, t):
    """label triangles by connected uv islands"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    k = np.round(uv.reshape(-1, 2) * 20000).astype(np.int64); key = k[:, 0] * 1000003 + k[:, 1]; _, inv = np.unique(key, return_inverse=True); n = inv.max() + 1; i = inv.reshape(-1, 3)
    g = coo_matrix((np.ones(len(i) * 2), (np.r_[i[:, 0], i[:, 0]], np.r_[i[:, 1], i[:, 2]])), (n, n)); _, lab = connected_components(g, False); l = lab[i[:, 0]]; _, l = np.unique(l, return_inverse=True); return l


def subdivide(x, t, uv, mark, extra=()):
    """conforming midpoint subdivision of edges for which mark(e) holds; splits neighbours with templates"""
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); ue, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.ravel(); mk = mark(ue); new = np.full(len(ue), -1); new[mk] = len(x) + np.arange(mk.sum()); M = ue[mk]
    x2 = np.r_[x, (x[M[:, 0]] + x[M[:, 1]]) / 2]; ex = [np.r_[a, (a[M[:, 0]] + a[M[:, 1]]) / 2] for a in extra]; nt = len(t); m = np.stack([new[inv[:nt]], new[inv[nt:2 * nt]], new[inv[2 * nt:]]], 1); T, U = [], []
    mu = np.stack([(uv[:, 0] + uv[:, 1]) / 2, (uv[:, 1] + uv[:, 2]) / 2, (uv[:, 2] + uv[:, 0]) / 2], 1)
    V = np.c_[t, m]; VU = np.concatenate([uv, mu], 1); cnt = (m >= 0).sum(1)
    def put(sel, tri):
        for a in tri: T.append(V[sel][:, list(a)]); U.append(VU[sel][:, list(a)])
    put(cnt == 0, [(0, 1, 2)]); put(cnt == 3, [(0, 3, 5), (3, 1, 4), (5, 4, 2), (3, 4, 5)])
    for r in range(3):
        a, b, c = r, (r + 1) % 3, (r + 2) % 3; ea, eb, ec = 3 + a, 3 + b, 3 + c           # ea = mid(a,b), eb = mid(b,c), ec = mid(c,a)
        put((cnt == 1) & (m[:, a] >= 0), [(a, ea, c), (ea, b, c)]); put((cnt == 2) & (m[:, a] >= 0) & (m[:, b] >= 0), [(ea, b, eb), (a, ea, eb), (a, eb, c)])
    return x2, np.concatenate(T), np.concatenate(U), ex


# ---------------------------------------------------------------------------------------------------- bake
def simplify(x, n, t, budget, nw=.25, lock=None, flags=0, tag='s', scale=None):
    p = f'{WORK}/{tag}.in'; q = f'{WORK}/{tag}.out'; at = np.ascontiguousarray(n, np.float32); w = np.full(at.shape[1], nw, np.float32)
    px = x if scale is None else scale
    with open(p, 'wb') as f: f.write(np.array([len(x), t.size, at.shape[1], int(budget) * 3, 0 if lock is None else 1, flags], np.uint32).tobytes() + px.astype(np.float32).tobytes() + at.tobytes() + w.tobytes() + t.astype(np.uint32).tobytes() + (np.zeros(len(x), np.uint8) if lock is None else lock.astype(np.uint8)).tobytes())
    print('   ', tag, subprocess.check_output(['node', f'{HERE}/simplify.mjs', p, q]).decode().strip()); r = np.fromfile(q, np.uint32).reshape(-1, 3).astype(int); os.remove(p); os.remove(q); return r


def pack(sz, res, pad):
    """shelf packing with a skyline; returns positions or None. sz (n,2) in px; tries rotations."""
    sk = [(0, 0, res)]; pos = {}
    for i in np.argsort(-np.maximum(sz[:, 0], sz[:, 1])):
        best = None
        for ro in (0, 1):
            w, h = (sz[i] if not ro else sz[i][::-1]) + 2 * pad; w, h = int(np.ceil(w)), int(np.ceil(h))
            for k, (x, y, _) in enumerate(sk):
                if x + w > res: continue
                yy, rem, j = 0, w, k
                while rem > 0 and j < len(sk): yy = max(yy, sk[j][1]); rem -= sk[j][2] - (0 if j > k else x - sk[j][0]); j += 1
                if yy + h > res: continue
                sc = (yy + h, x)
                if best is None or sc < best[0]: best = (sc, x, yy, w, h, ro)
        if best is None: return None
        _, x, y, w, h, ro = best; pos[i] = (x + pad, y + pad, ro); n = []
        for a, b, c in sk:
            if a + c <= x or a >= x + w: n.append((a, b, c)); continue
            if a < x: n.append((a, b, x - a))
            if a + c > x + w: n.append((x + w, b, a + c - x - w))
        n.append((x, y + h, w)); sk = sorted(n)
    return pos


def build(F, clips, ng=None, res=RES, tag='', quality=(88, 90), aomix=.5, meta=None, nrm=1.):
    """layers -> low poly + textures + animated, fitted GLB"""
    ng = 40 - len(BONES) - len(F.props) if ng is None else ng
    t0 = time.time(); Ls = F.layers; off = 0; X = np.concatenate([l.x for l in Ls]); T = []
    for l in Ls: l.n = G.normals(l.x, l.t); T.append(l.t + off); off += len(l.x)
    T2 = np.concatenate([t for t, l in zip(T, Ls) if l.kind != 'prop']); N = np.concatenate([l.n for l in Ls]); ao_ = cloth.ao(X, T2, X, N, nd=128, res=900, bias=.006); o = 0
    for l in Ls: k = len(l.x); l.ao = ao_[o:o + k]; l.ao = G.smooth(l.ao[:, None], l.t, 2)[:, 0]; o += k
    for l in Ls:
        if l.kind == 'prop': l.ao = cloth.ao(l.x, l.t, l.x, l.n, nd=96, res=500, bias=.004)
    # islands
    isl = []
    for li, l in enumerate(Ls):
        for p in np.unique(l.panel):
            k = l.panel == p; u = l.uvc[k]; d1, d2 = u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]; Au = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]).sum(); a = l.x[l.t[k]]; A3 = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1).sum(); dn = l.dens
            if l.kind == 'skin':
                c = a.mean((0, 1))
                if p in (8, 9): dn *= 4.
                elif c[1] > F.lm['chin'][1] - .05: dn *= l.headscale
                elif k.sum() < 12: dn *= .5
            isl.append(dict(l=li, p=p, k=k, lo=u.reshape(-1, 2).min(0), sz=np.ptp(u.reshape(-1, 2), axis=0), s=dn * np.sqrt(A3 / max(Au, 1e-12))))
    lo, hi = 50., 3000.; sz = np.array([i['sz'] * i['s'] for i in isl])
    for _ in range(16):
        mid = (lo + hi) / 2; r = pack(sz * mid, res, 3)
        if r: lo, best = mid, r
        else: hi = mid
    print(f'  atlas {lo:.0f} px/m, {len(isl)} islands')
    for l in Ls: l.uv = np.zeros_like(l.uvc); l.rot = np.zeros(len(l.t), int)
    for i, d in enumerate(isl):
        x, y, ro = best[i]; l = Ls[d['l']]; u = (l.uvc[d['k']] - d['lo']) * d['s'] * lo; h = d['sz'] * d['s'] * lo; v = np.stack([u[..., 0], h[1] - u[..., 1]], -1)      # v down
        if ro: v = np.stack([h[1] - v[..., 1], v[..., 0]], -1)
        l.uv[d['k']] = (v + [x, y]) / res; l.rot[d['k']] = ro
    col = np.zeros((res, res, 3)); rgh = np.full((res, res), .9); occ = np.ones((res, res)); nt_ = np.zeros((res, res, 3)); nt_[..., 2] = 1; cover = np.zeros((res, res), bool); low = []
    for li, l in enumerate(Ls):
        # split vertices by uv
        key = np.c_[l.t.reshape(-1, 1), np.round(l.uv.reshape(-1, 2) * res * 8).astype(int)]; uq, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); src = uq[:, 0]; ti = inv.reshape(-1, 3); uvv = l.uv.reshape(-1, 2)[first]; x = l.x[src]
        if l.budget and l.budget < len(l.t):
            if l.kind == 'skin':
                # importance scaling: face and hands keep more triangles for the same quadric error
                P = x.copy(); imp = np.ones(len(x)); hd = PT.ss(F.lm['chin'][1] - .08, F.lm['chin'][1] - .0, P[:, 1]); fr = PT.ss(-.01, .04, P[:, 2] - F.lm['hc'][2]) * PT.ss(.07, .05, P[:, 1] - F.lm['hc'][1]); an = l.n[src] * (.35 + .25 * hd + .6 * (hd * fr))[:, None]
                lt = simplify(x, np.c_[an, l.attr['hair'][src] * 1.5 if 'hair' in l.attr else 0 * an[:, 0]], ti, l.budget, l.nw, lock=l.lock[src], tag=f'{F.name}_{l.name}')
            else: lt = simplify(x, l.n[src], ti, l.budget, l.nw, lock=None if l.lock is None else l.lock[src], tag=f'{F.name}_{l.name}')
        else: lt = ti
        u, iv = np.unique(lt, return_inverse=True); lt = iv.reshape(-1, 3); lx = x[u]; lsrc = src[u]; luv = uvv[u]
        # low-poly normals, welded by source vertex
        us, w = np.unique(lsrc, return_inverse=True); ln = G.normals(l.x[us], w[lt]); hn = l.n[us]; ln = np.where(((ln * hn).sum(1) < .2)[:, None], hn, ln)[w]; low.append(dict(x=lx, n=ln, uv=luv, src=lsrc, t=lt, l=l))
        # raster hi-res and low-res into the atlas
        at = [l.x, l.n, l.ao[:, None]] + [v_[:, None] if v_.ndim == 1 else v_ for v_ in l.attr.values()]; A_ = np.concatenate(at, 1)[l.t]; A_ = np.concatenate([A_, l.uvc], 2); im, mk = cloth.raster(l.uv, A_, res); e1, e2 = lx[lt[:, 1]] - lx[lt[:, 0]], lx[lt[:, 2]] - lx[lt[:, 0]]; s1, s2 = luv[lt[:, 1]] - luv[lt[:, 0]], luv[lt[:, 2]] - luv[lt[:, 0]]
        im2, mk2 = cloth.raster(luv[lt], ln[lt], res); m = mk > 0; I = np.nonzero(m); a = im[I]; ti_ = mk[I] - 1; k = 7; ex = {}
        for nme, v_ in l.attr.items(): w_ = 1 if v_.ndim == 1 else v_.shape[1]; ex[nme] = a[:, k] if w_ == 1 else a[:, k:k + w_]; k += w_
        q = a[:, k:k + 2]; Nh = a[:, 3:6]; Nh = Nh / (np.linalg.norm(Nh, axis=1, keepdims=True) + 1e-9); c = PT.Ctx(P=a[:, :3].astype(float), N=Nh, ao=a[:, 6], q=q.astype(float), panel=np.where(l.panel[ti_] == 8, 9, l.panel[ti_]) if l.kind == 'skin' else l.panel[ti_], F=F, **ex)
        cl, ro_, hf = l.paint(c); j = mk2[I] - 1; ok = j >= 0; Nl = im2[I]; Nl = Nl / (np.linalg.norm(Nl, axis=1, keepdims=True) + 1e-9)
        def TBN(e1, e2, s1, s2, N):
            a_, b_ = np.cross(e2, N), np.cross(N, e1); T = a_ * s1[:, :1] + b_ * s2[:, :1]; B = a_ * s1[:, 1:] + b_ * s2[:, 1:]; s_ = np.sqrt(np.maximum((T**2).sum(1), (B**2).sum(1)))[:, None] + 1e-20; return T / s_, B / s_
        Tt, Bt = TBN(e1[j], e2[j], s1[j], s2[j], Nl); n_ = np.stack([(Nh * Tt).sum(1), -(Nh * Bt).sum(1), (Nh * Nl).sum(1)], 1)       # glTF: +Y = up in the image = -v
        h1 = l.x[l.t[:, 1]] - l.x[l.t[:, 0]], l.x[l.t[:, 2]] - l.x[l.t[:, 0]]; v1 = l.uv[:, 1] - l.uv[:, 0], l.uv[:, 2] - l.uv[:, 0]; Th, Bh = TBN(h1[0][ti_], h1[1][ti_], v1[0][ti_], v1[1][ti_], Nh); Th /= np.linalg.norm(Th, axis=1, keepdims=True) + 1e-9; Bh /= np.linalg.norm(Bh, axis=1, keepdims=True) + 1e-9; de = .0012; r_ = l.rot[ti_]
        qu = np.where(r_[:, None] == 0, [[1., 0]], [[0., 1.]]) * de; qv = np.where(r_[:, None] == 0, [[0., -1.]], [[1., 0.]]) * de; h0 = hf(c.P, c.q); gu = (hf(c.P + Th * de, c.q + qu) - h0) / de; gv = (hf(c.P + Bh * de, c.q + qv) - h0) / de; n_[:, 0] -= np.clip(gu, -1.2, 1.2) * nrm; n_[:, 1] += np.clip(gv, -1.2, 1.2) * nrm
        n_[~ok] = [0, 0, 1]; n_[:, 2] = np.maximum(n_[:, 2], .15); n_ /= np.linalg.norm(n_, axis=1, keepdims=True); cav = np.clip(1 - .0 * np.abs(gu), 0, 1); aa = np.clip(c.ao, 0, 1); col[I] = cl * (1 - aomix + aomix * aa**.8)[:, None] * cav[:, None]; rgh[I] = ro_; occ[I] = aa; nt_[I] = n_; cover |= m
    d, ix = distance_transform_edt(~cover, return_indices=True); col = col[ix[0], ix[1]]; rgh = rgh[ix[0], ix[1]]; occ = occ[ix[0], ix[1]]; nt_ = nt_[ix[0], ix[1]]; far = d > 12; col[far] = col[~far].mean(0); nt_[far] = [0, 0, 1]
    I8 = lambda a: np.clip(a * 255 + .5, 0, 255).astype(np.uint8)
    F.tex = dict(color=Image.fromarray(I8(PT.srgb(col))), normal=Image.fromarray(I8(nt_ * .5 + .5)), orm=Image.fromarray(I8(np.stack([occ, rgh, 0 * rgh], 2))))
    print(f'  baked {time.time() - t0:.1f}s, tris', [(d_['l'].name, len(d_['t'])) for d_ in low], sum(len(d_['t']) for d_ in low))
    F.low = low; clipd = animate(F, clips); return export(F, clipd, ng, quality, meta)


# ---------------------------------------------------------------------------------------------------- animation
def lerp_rp(F, a, b, k):
    """interpolate two solved poses through local rotations"""
    out = []; par = F.rig.par; H = F.rig.H
    def loc(R): return np.array([R[i] if par[i] < 0 else R[par[i]].T @ R[i] for i in range(len(R))])
    la, lb = Ro.from_matrix(loc(a[0])), Ro.from_matrix(loc(b[0])); d = (la.inv() * lb).as_rotvec()
    for q in k:
        L = (la * Ro.from_rotvec(d * q)).as_matrix(); R = np.zeros_like(L); P = np.zeros_like(a[1])
        for i in range(len(L)):
            p = par[i]; R[i] = L[i] if p < 0 else R[p] @ L[i]; P[i] = a[1][i] * (1 - q) + b[1][i] * q if p < 0 else P[p] + R[p] @ (H[i] - H[p])
        out.append((R, P))
    return out


def animate(F, clips, fps=30):
    """clips: dict name -> dict(fn=u->Pose, dur, keys, loops, enter). Simulates every cloth layer, returns per-key poses + cloth targets"""
    out = {}; bind = Pose(F.rig).solve()
    for name, c in clips.items():
        t0 = time.time(); nf = max(8, int(round(c['dur'] * fps / c.get('speed', 1.)))); loops = c.get('loops', 2); ent = c.get('enter', 24); K = c['keys']; cyc = [c['fn'](i / nf).solve() for i in range(nf)]; RP = lerp_rp(F, bind, cyc[0], A.sm(0, 1, np.arange(ent) / ent)) + cyc * loops + [cyc[0]]; st = ent + nf * (loops - 1)
        B = F.bodies(RP); tr = {}
        for l in F.layers:
            if l.sim is None: continue
            s = l.sim; k = s['c']; x0, v0 = k.x.copy(), k.v.copy(); k.v[:] = 0; k.thick += .004; inner = [(tr[i.name], i.t) for i in s['inner']]; cb, ct = F.collider(B, inner); pn = s['pins']; tg = None if pn is None else np.stack([F.rig.skin(l.x[pn], R, P, l.W[pn]) for R, P in RP])
            tr[l.name] = k.run(cb, ct, pins=pn, pintgt=tg, pinc=s['pinc'], grow=0, sub=s['sub'], mu=s['mu'], selfr=.0085, selfon=c.get('selfon', False), damp=c.get('damp', 2.), keep=True).copy(); k.x[:] = x0; k.v[:] = v0; k.thick -= .004
        fr = np.arange(K) / K * nf; i0 = np.floor(fr).astype(int); w = fr - i0; keys = [c['fn'](u).solve() for u in np.arange(K) / K]; tg = {}
        for n, y in tr.items():
            y = y[st:st + nf + 1].astype(float); gap = y[-1] - y[0]; y = y + (gap[None] * (-np.arange(nf + 1)[:, None, None] / nf)) + gap[None] * .5; y[-1] = y[0]; tg[n] = y[i0] * (1 - w)[:, None, None] + y[np.minimum(i0 + 1, nf)] * w[:, None, None]; print(f'    {name}/{n}: loop gap {np.linalg.norm(gap, axis=1).mean()*1e3:.1f} mm mean')
        out[name] = dict(keys=keys, tg=tg, dur=c['dur'], props=c.get('props', {}), K=K); print(f'  clip {name}: {time.time() - t0:.1f}s')
    return out


def export(F, clips, ng, quality, meta):
    low = F.low; nb = len(BONES); H = F.rig.H; names = list(clips); cl = [d for d in low if d['l'].sim is not None]; allR = np.concatenate([np.stack([k[0] for k in clips[n]['keys']]) for n in names]); allP = np.concatenate([np.stack([k[1] for k in clips[n]['keys']]) for n in names]); TB = allP - np.einsum('fbij,bj->fbi', allR, H)
    Wl = []; ng_ = ng if cl else 0
    if cl:
        X0 = np.concatenate([d['x'] for d in cl]); Y = np.concatenate([np.concatenate([clips[n]['tg'][d['l'].name][:, d['src']] for n in names]) for d in cl], 1); W0 = np.concatenate([d['l'].W[d['src']] for d in cl]); o = 0; tt = []
        # weld split vertices for smoothness
        for d in cl: tt.append(d['t'] + o); o += len(d['x'])
        W, RG, TG, err, cen = FT.fit(X0, Y, allR, TB, W0, ng_, np.concatenate(tt), N0=np.concatenate([d['n'] for d in cl]), stiff=PT.ss(.15, .5, W0[:, G.ARM].sum(1))); F.fiterr = err
        k = np.round(X0 * 1e5).astype(np.int64); _, inv = np.unique(k, axis=0, return_inverse=True); inv = inv.ravel(); cnt = np.bincount(inv); Wm = np.stack([np.bincount(inv, W[:, j]) / cnt for j in range(W.shape[1])], 1)[inv]; W = Wm
    o = 0; jn = list(BONES) + [f'cloth{i}' for i in range(ng_)] + [p['name'] for p in F.props]; nj = len(jn); pos, nor, uv, WW, tri = [], [], [], [], []; vo = 0
    for d in low:
        w = np.zeros((len(d['x']), nj))
        if d['l'].sim is not None: w[:, :nb + ng_] = W[o:o + len(w)]; o += len(w)
        elif d['l'].kind == 'prop': w[:, jn.index(d['l'].name)] = 1
        else: w[:, :nb] = d['l'].W[d['src']]
        pos.append(d['x']); nor.append(d['n']); uv.append(d['uv']); WW.append(w); tri.append(d['t'] + vo); vo += len(w)
    pos, nor, uv, WW, tri = map(np.concatenate, (pos, nor, uv, WW, tri)); J = np.argsort(-WW, 1)[:, :4]; w4 = np.take_along_axis(WW, J, 1); w4 /= w4.sum(1, keepdims=True); q8 = np.floor(w4 * 255).astype(int); q8[:, 0] += 255 - q8.sum(1); J = np.where(q8 > 0, J, 0)
    BH = np.concatenate([H, cen if cl else np.zeros((0, 3)), np.array([p['at'] for p in F.props]).reshape(-1, 3)]); par = [F.rig.par[i] for i in range(nb)] + [0] * ng_ + [BI[p['bone']] for p in F.props]
    buf = bytearray(); views, acc = [], []
    def view(b, target=None):
        while len(buf) % 4: buf.append(0)
        v = dict(buffer=0, byteOffset=len(buf), byteLength=len(b)); buf.extend(b)
        if target: v['target'] = target
        views.append(v); return len(views) - 1
    def accessor(a, ct, ty, target=None, norm=False, mm=False):
        d = dict(bufferView=view(a.tobytes(), target), componentType=ct, count=len(a), type=ty)
        if norm: d['normalized'] = True
        if mm: d['min'] = a.min(0).tolist() if a.ndim > 1 else [float(a.min())]; d['max'] = a.max(0).tolist() if a.ndim > 1 else [float(a.max())]
        acc.append(d); return len(acc) - 1
    f4 = np.float32; n8 = np.zeros((len(nor), 4), np.int8); n8[:, :3] = np.round(nor * 127)
    at = dict(POSITION=accessor(pos.astype(f4), 5126, 'VEC3', 34962, mm=True), NORMAL=None, TEXCOORD_0=accessor(uv.astype(f4), 5126, 'VEC2', 34962), JOINTS_0=accessor(J.astype(np.uint8), 5121, 'VEC4', 34962), WEIGHTS_0=accessor(q8.astype(np.uint8), 5121, 'VEC4', 34962, norm=True))
    at['NORMAL'] = accessor(nor.astype(f4), 5126, 'VEC3', 34962); ia = accessor(tri.reshape(-1).astype(np.uint16), 5123, 'SCALAR', 34963)
    nodes = [dict(name=F.name, children=[1, nj + 1])]; 
    for i, n in enumerate(jn):
        p = par[i]; d = dict(name=n, translation=(BH[i] - (BH[p] if p >= 0 and not (i == 0) else 0)).round(6).tolist())
        ch = [k + 1 for k in range(nj) if par[k] == i and k != i]
        if ch: d['children'] = ch
        if i >= nb + ng_: d['scale'] = [.001] * 3
        nodes.append(d)
    nodes.append(dict(name=F.name + '_mesh', mesh=0, skin=0)); ibm = np.tile(np.eye(4, dtype=f4), (nj, 1, 1)); ibm[:, 3, :3] = -BH
    skin = dict(joints=list(range(1, nj + 1)), skeleton=1, inverseBindMatrices=accessor(ibm.reshape(nj, 16), 5126, 'MAT4')); an = []; fo = 0
    for n in names:
        c = clips[n]; K = c['K']; R = allR[fo:fo + K]; P = allP[fo:fo + K]; tm = (np.arange(K + 1) / K * c['dur']).astype(f4); ta = accessor(tm, 5126, 'SCALAR', mm=True); t1 = accessor(tm[:1], 5126, 'SCALAR', mm=True); sa, ch = [], []
        def track(node, path, v):
            con = np.abs(v - v[0]).max() < (2e-4 if path == 'translation' else 3e-4); v = v[:1] if con else np.r_[v, v[:1]]
            if path == 'rotation':
                for i in range(1, len(v)):
                    if v[i] @ v[i - 1] < 0: v[i] = -v[i]
                o_ = accessor(np.round(v * 32767).astype(np.int16), 5122, 'VEC4', norm=True)
            else: o_ = accessor(v.astype(f4), 5126, 'VEC3')
            sa.append(dict(input=t1 if con else ta, output=o_, interpolation='LINEAR')); ch.append(dict(sampler=len(sa) - 1, target=dict(node=node, path=path)))
        for i in range(nb):
            p = par[i]; L = R[:, i] if p < 0 else np.einsum('fji,fjk->fik', R[:, p], R[:, i]); track(i + 1, 'rotation', Ro.from_matrix(L).as_quat())
            if i == 0: track(1, 'translation', P[:, 0])
        for g in range(ng_):
            Rg, Tg = RG[fo:fo + K, g], TG[fo:fo + K, g]; pw = np.einsum('fij,j->fi', Rg, cen[g]) + Tg; L = np.einsum('fji,fjk->fik', R[:, 0], Rg); track(nb + g + 1, 'rotation', Ro.from_matrix(L).as_quat()); track(nb + g + 1, 'translation', np.einsum('fji,fj->fi', R[:, 0], pw - P[:, 0]))
        for i, pr in enumerate(F.props):
            nd = nb + ng_ + i + 1; use = pr['name'] in c['props']; track(nd, 'scale', np.full((K, 3), 1. if use else .001)); o_ = c['props'].get(pr['name']) if use else None
            if callable(o_):                     # world transform (R,pos) per phase -> local to the parent bone
                W_ = [o_(k / K) for k in range(K)]; b = BI[pr['bone']]; track(nd, 'rotation', Ro.from_matrix(np.stack([R[k, b].T @ W_[k][0] for k in range(K)])).as_quat()); track(nd, 'translation', np.stack([R[k, b].T @ (W_[k][1] - P[k, b]) for k in range(K)]))
            elif use: track(nd, 'rotation', np.array([[0, 0, 0, 1.]])); track(nd, 'translation', np.array([BH[nb + ng_ + i] - H[BI[pr['bone']]]]))
        an.append(dict(name=n, samplers=sa, channels=ch)); fo += K
    def img(i, fmt, **k): b = io.BytesIO(); i.save(b, fmt, **k); return view(b.getvalue())
    ic = img(F.tex['color'], 'WEBP', quality=quality[0], method=6); ino = img(F.tex['normal'], 'JPEG', quality=quality[1], subsampling=0, optimize=True); io_ = img(F.tex['orm'].resize((512, 512), Image.BOX), 'JPEG', quality=86, subsampling=0, optimize=True)
    g = dict(asset=dict(version='2.0', generator='ttm people pipeline'), extensionsUsed=['EXT_texture_webp'], scene=0, scenes=[dict(nodes=[0])], nodes=nodes, meshes=[dict(name=F.name, primitives=[dict(attributes=at, indices=ia, material=0)])], skins=[skin], animations=an,
             materials=[dict(name=F.name, doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicRoughnessTexture=dict(index=2), metallicFactor=0., roughnessFactor=1.), normalTexture=dict(index=1), occlusionTexture=dict(index=2, strength=.7))],
             textures=[dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=0))), dict(sampler=0, source=1), dict(sampler=0, source=2)], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)], images=[dict(bufferView=ic, mimeType='image/webp'), dict(bufferView=ino, mimeType='image/jpeg'), dict(bufferView=io_, mimeType='image/jpeg')], accessors=acc, bufferViews=views, buffers=[dict(byteLength=0)])
    while len(buf) % 4: buf.append(0)
    g['buffers'][0]['byteLength'] = len(buf); js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); os.makedirs(OUT, exist_ok=True); path = f'{OUT}/{F.name}.glb'
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))
    for k, i in F.tex.items(): i.save(f'{WORK}/{F.name}_{k}.png')
    sizes = dict(color=views[ic]['byteLength'], normal=views[ino]['byteLength'], orm=views[io_]['byteLength']); print(f'  {path}: {os.path.getsize(path)/1024:.0f} KB, {len(tri)} tris, {len(pos)} verts, {nj} bones, images {sizes}')
    return path
